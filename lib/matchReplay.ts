export type ReplayBatter = {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dots?: number;
  out?: boolean;
};

export type ReplayExtraType = 'wide' | 'noball' | 'bye' | 'legbye';

export type ReplayPenalty = {
  overIndex?: number;
  runs: number;
  reason?: string;
};

export type ReplayDelivery = {
  batter: string;
  bowler?: string;
  /** Runs off the bat (extras go in `extras`). */
  runs: number;
  wicket?: boolean;
  /** Extra runs on this delivery (wide / no-ball / bye / leg-bye). */
  extras?: number;
  extraType?: ReplayExtraType;
  /** True when this delivery represents a non-legal penalty adjustment. */
  penaltyEvent?: boolean;
  /** Optional: real delivery event label or commentary */
  commentary?: string;
};

export type ReplayInnings = {
  team: string;
  bowlingTeam?: string;
  total: number;
  wickets: number;
  overs: string;
  declared?: boolean;
  followOn?: boolean;
  batters: ReplayBatter[];
  bowlers?: string[];
  bowlingFigures?: { name: string; overs: string; maidens?: number; runs: number; wickets: number; remark?: string; hatTrick?: boolean }[];
  /** Explicit 0-based overIndex -> bowler name map (parsed from Test "Overs Bowled:" section). */
  overBowlers?: Record<number, string>;
  maidens?: { name: string; count: number }[];
  penalties?: ReplayPenalty[];
  extras?: number;
  fallOfWickets?: { batter: string; score: number; over: string }[];
  /** When available, exact ball-by-ball events override the illustrative sequence. */
  deliveries?: ReplayDelivery[];
};

export type ReplayMatch = {
  id: string;
  title?: string;
  matchNumber?: string;
  seriesTitle?: string;
  season?: string;
  matchLink?: string;
  date?: string;
  venue?: string;
  winner?: string;
  result?: string;
  innings: ReplayInnings[];
  teams?: [string, string];
  isTest?: boolean;
  status?: string;
  currentDay?: number;
  maxDays?: number;
  oversPerDay?: number;
  stumpsText?: string;
  daySummary?: string;
  daySummaries?: string[];
  leadTrailText?: string;
  followOn?: boolean;
  format?: string;
  maxOvers?: number;
  maxWickets?: number;
  warnings?: string[];
  powerplay?: string;
  squads?: Record<string, string[]>;
  mom?: { name: string; impact?: string };
  cpom?: { name: string; impact?: string };
  specialPerformers?: { label: string; text: string }[];
  toss?: string;
  startTime?: string;
  endTime?: string;
  duration?: string;
  /** Missing balls faced reconstructed from innings totals, not verified. */
  inferredBalls?: boolean;
};

const normTeamKey = (v: string) =>
  (v || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function isTestMatch(match: ReplayMatch): boolean {
  if (match.isTest) return true;
  if (match.innings.length > 2 || match.innings.length === 1) return true;
  if (/\btest\b/i.test(match.format || '') || /\btest\b/i.test(match.title || '')) return true;
  if (match.status && /\b(?:stumps|day\s*\d+)\b/i.test(match.status)) return true;
  return false;
}

export function matchTeams(match: ReplayMatch): [string, string] {
  if (match.teams && match.teams[0] && match.teams[1]) return [match.teams[0], match.teams[1]];
  const first = match.innings[0]?.team || 'TEAM A';
  const distinct = match.innings.map(i => i.team).find(t => normTeamKey(t) !== normTeamKey(first));
  if (distinct) return [first, distinct];
  const squadKeys = Object.keys(match.squads ?? {});
  const oppSquad = squadKeys.find(k => normTeamKey(k) !== normTeamKey(first));
  if (oppSquad) return [first, oppSquad];
  const explicitBowl = match.innings[0]?.bowlingTeam;
  if (explicitBowl) return [first, explicitBowl];
  const vsMatch = (match.title || '').match(/^(.+?)\s+vs\.?\s+(.+)$/i);
  if (vsMatch) {
    const a = vsMatch[1].trim(), b = vsMatch[2].trim();
    if (normTeamKey(a) !== normTeamKey(first)) return [first, a];
    if (normTeamKey(b) !== normTeamKey(first)) return [first, b];
  }
  return [first, 'OPPOSITION'];
}

export function oppositionTeamOf(match: ReplayMatch, inningsIndex: number): string {
  const inn = match.innings[inningsIndex];
  if (inn?.bowlingTeam) return inn.bowlingTeam;
  const [t0, t1] = matchTeams(match);
  if (!inn) return t1;
  return normTeamKey(inn.team) === normTeamKey(t0) ? t1 : t0;
}

export function inningsOrdinalLabel(index: number): string {
  return ['1ST', '2ND', '3RD', '4TH'][index] ?? `${index + 1}TH`;
}

export function testBreakAt(match: ReplayMatch, overIndex: number): 'dinner' | 'tea' | null {
  if (!isTestMatch(match)) return null;
  const opd = match.oversPerDay && match.oversPerDay >= 15 ? match.oversPerDay : 20;
  const overInDay = (overIndex % opd) + 1;
  if (overInDay === 6) return 'dinner';
  if (overInDay === 13) return 'tea';
  return null;
}

export function inningsLeadTrail(
  match: ReplayMatch,
  inningsIndex: number,
  liveScore?: number,
): { team: string; diff: number; text: string; target: number | null; isChase: boolean } {
  const [t0, t1] = matchTeams(match);
  const inn = match.innings[inningsIndex];
  if (!inn) return { team: t0, diff: 0, text: '', target: null, isChase: false };
  const curScore = liveScore !== undefined ? liveScore : inn.total;
  const isTest = isTestMatch(match);

  if (!isTest) {
    if (inningsIndex === 1 && match.innings[0]) {
      const target = match.innings[0].total + 1;
      const need = Math.max(0, target - curScore);
      return { team: inn.team, diff: curScore - match.innings[0].total, text: need > 0 ? `NEED ${need}` : 'TARGET REACHED', target, isChase: true };
    }
    return { team: inn.team, diff: curScore, text: '1ST INNINGS', target: null, isChase: false };
  }

  const batKey = normTeamKey(inn.team);
  const sumTeam = (teamName: string, uptoExclusive: number) => {
    const key = normTeamKey(teamName);
    let s = 0;
    for (let i = 0; i < uptoExclusive; i++) {
      if (normTeamKey(match.innings[i].team) === key) s += match.innings[i].total;
    }
    return s;
  };
  const oppName = oppositionTeamOf(match, inningsIndex);
  const myTotal = sumTeam(inn.team, inningsIndex) + curScore;
  const oppTotal = sumTeam(oppName, inningsIndex);

  const oppInningsCount = match.innings.slice(0, inningsIndex).filter(x => normTeamKey(x.team) === normTeamKey(oppName)).length;
  const isFourthChase = inningsIndex === 3 && oppInningsCount >= 2;
  if (isFourthChase) {
    const target = Math.max(1, oppTotal - sumTeam(inn.team, inningsIndex) + 1);
    const need = Math.max(0, target - curScore);
    return {
      team: inn.team,
      diff: myTotal - oppTotal,
      text: need > 0 ? `${inn.team} NEED ${need} TO WIN` : `${inn.team} WON`,
      target,
      isChase: true,
    };
  }
  if (inningsIndex === 0) {
    return { team: inn.team, diff: curScore, text: `DAY ${match.currentDay || 1} · 1ST INNINGS`, target: null, isChase: false };
  }
  const diff = myTotal - oppTotal;
  const text = diff === 0
    ? 'SCORES LEVEL'
    : diff > 0
      ? `${batKey === normTeamKey(t0) ? t0 : t1} LEAD BY ${diff}`
      : `${batKey === normTeamKey(t0) ? t0 : t1} TRAIL BY ${Math.abs(diff)}`;
  return { team: inn.team, diff, text, target: null, isChase: false };
}

export function inningsBoundaryIndices(balls: ReplayBall[], count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = balls.findIndex(b => b.inningsIndex === i);
    out.push(idx < 0 ? balls.length : idx);
  }
  out.push(balls.length);
  return out;
}

export type ReplayBall = ReplayDelivery & {
  bowler: string;
  inningsIndex: number;
  /** 1-based delivery number inside the innings (wides included). */
  ballInInnings: number;
  /** Legal balls bowled in the innings after this delivery. */
  legalBalls: number;
  legal: boolean;
  overIndex: number;
  /** Ball number shown in the over label (1..6). */
  ballInOver: number;
  /** Runs added to the team score by this delivery (bat + extras). */
  teamRuns: number;
  score: number;
  wickets: number;
  over: string;
  simulated: boolean;
  /** Credited run value after over multiplier (raw runs remain for boundary tags). */
  creditedRuns?: number;
  /** Index into innings.batters (-1 when unknown). */
  batterIndex: number;
  /** Cumulative batter figures AFTER this delivery. */
  batterRuns: number;
  batterBalls: number;
  batterFours: number;
  batterSixes: number;
};

type Draft = ReplayDelivery & { batterIndex: number; creditedRuns?: number };

/** FCL number cricket: 0..6 except 5; matching non-zero numbers dismiss.
 * Reconstruct a possible sequence, never claim it is the actual number list.
 * Half-over rounding is allocated incrementally to preserve the over total.
 */
export function powerplayAt(match: ReplayMatch, overIndex: number, inningsIndex?: number): 'bat-pp'|'bowl-pp'|'bat-spp'|'bowl-spp'|undefined {
  if (isTestMatch(match)) return undefined;
  const rules = match.powerplay || '';
  const re = /(\d+)(?:st|nd|rd|th)?\s+over\s+(bat(?:ting)?|bowl(?:ing)?)\s+(super\s*(?:power\s*play|pp)|spp|power\s*play|pp)/gi;
  for (const m of rules.matchAll(re)) if (Number(m[1]) === overIndex+1) return `${/^bat/i.test(m[2])?'bat':'bowl'}-${/super|spp/i.test(m[3])?'spp':'pp'}` as ReturnType<typeof powerplayAt>;
  if (inningsIndex !== undefined) {
    const inn = match.innings[inningsIndex];
    let start = 0;
    for (const f of inn?.bowlingFigures ?? []) {
      const [o,b] = f.overs.split('.').map(Number);
      const end = start + o*6 + b;
      if (overIndex*6 >= start && overIndex*6 < end && start % 6 === 0 && end-start <= 6) {
        const remark = f.remark?.match(/\b(bat|bowl)\s*(spp|pp)\b/i);
        if (remark) return `${remark[1].toLowerCase()}-${remark[2].toLowerCase()}` as ReturnType<typeof powerplayAt>;
      }
      start = end;
    }
  }
  return undefined;
}

/**
 * Places each penalty BEFORE the 1st legal delivery of its over (`overIndex * 6`).
 * That way the penalty occurs at ball 1 of that over without counting as a legal ball,
 * never leaks into the next over's ball 1, and reconciles FOW score jumps automatically.
 */
function resolveStartOfOverPenalties(
  inn: ReplayInnings,
  length: number,
  checkpoints: { batter: string; score: number; over: string }[],
): Map<number, ReplayPenalty[]> {
  const penalties = inn.penalties ?? [];
  const penaltyAtPos = new Map<number, ReplayPenalty[]>();
  if (!penalties.length || length <= 0) return penaltyAtPos;

  const totalOvers = Math.ceil(length / 6);
  const addPenAt = (posIdx: number, pen: ReplayPenalty) => {
    const clamped = Math.max(0, Math.min(length - 1, posIdx));
    const arr = penaltyAtPos.get(clamped) ?? [];
    arr.push(pen);
    penaltyAtPos.set(clamped, arr);
  };

  // Detect exact FOW score jump windows (prevBall .. endBall) where a penalty changed the score
  const jumps: { prev: number; end: number; overIndex: number; runs: number }[] = [];
  if (checkpoints.length > 0) {
    let prevScore = 0, prevBall = 0, wi = 0;
    for (const bat of inn.batters) {
      const endBall = prevBall + bat.balls;
      if (bat.out && wi < checkpoints.length) {
        const cp = checkpoints[wi];
        const [co, cb = 0] = cp.over.split('.').map(Number);
        const cpBall = (co || 0) * 6 + (cb || 0);
        const delta = (cp.score - prevScore) - bat.runs;
        if (delta !== 0 && cpBall === endBall) {
          let candOver = -1;
          for (let oi = 0; oi < totalOvers; oi++) {
            const startPos = oi * 6;
            if (startPos >= prevBall && startPos < endBall) {
              candOver = oi;
              break;
            }
          }
          if (candOver < 0) {
            candOver = Math.max(0, Math.min(totalOvers - 1, Math.floor(prevBall / 6)));
          }
          jumps.push({ prev: prevBall, end: endBall, overIndex: candOver, runs: delta });
        }
        prevScore = cp.score;
        prevBall = cpBall;
        wi++;
      } else {
        prevScore += bat.runs;
        prevBall = endBall;
      }
    }
  }

  const usedJumps = new Set<number>();
  for (const pen of penalties) {
    if (pen.runs === 0) continue;
    const jIdx = jumps.findIndex((j, idx) => !usedJumps.has(idx) && j.runs === pen.runs);
    let chosenPos: number;
    if (pen.overIndex !== undefined && pen.overIndex >= 0 && pen.overIndex < totalOvers) {
      const explicitPos = pen.overIndex * 6;
      if (jIdx >= 0) {
        const j = jumps[jIdx];
        usedJumps.add(jIdx);
        // Use explicit over start if it falls cleanly inside the FOW jump window; else use the FOW-consistent over start
        chosenPos = explicitPos >= j.prev && explicitPos < j.end ? explicitPos : j.overIndex * 6;
      } else {
        chosenPos = explicitPos;
      }
    } else if (jIdx >= 0) {
      usedJumps.add(jIdx);
      chosenPos = jumps[jIdx].overIndex * 6;
    } else {
      chosenPos = Math.min(totalOvers - 1, 1) * 6;
    }
    addPenAt(chosenPos, pen);
  }
  return penaltyAtPos;
}

function solveFclInnings(inn: ReplayInnings, match: ReplayMatch, relaxed = false, enforceHatTrick = true, enforceChaseFinish = true): Draft[] | null {
  const [o,b] = inn.overs.split('.').map(Number), length=o*6+b;
  if (!length || inn.batters.reduce((n,x)=>n+x.balls,0)!==length) return null;
  const figures=inn.bowlingFigures??[], checkpoints=inn.fallOfWickets??[];
  const slots=inn.batters.flatMap((x,i)=>Array.from({length:x.balls},(_,j)=>({i,last:j===x.balls-1,wicket:j===x.balls-1&&x.out===true})));
  const count=slots.filter(x=>x.wicket).length;
  const penalties = inn.penalties ?? [];
  const netExtras = inn.extras ?? penalties.reduce((sum, p) => sum + p.runs, 0);
  if(count!==inn.wickets || inn.batters.reduce((n,x)=>n+x.runs,0) + netExtras !== inn.total) return null;
  const fullFigures=figures.length===Math.ceil(length/6)&&figures.every((f,i)=>f.overs===(i===figures.length-1&&b?`0.${b}`:'1.0'));
  // An aggregated bowling table does not establish the individual over order.
  // Do not assign it a fictitious order unless an explicit schedule is provided.
  if (!relaxed && figures.length && !fullFigures && inn.bowlers?.length !== Math.ceil(length/6)) return null;
  const inningsIndex = match.innings.indexOf(inn);
  const ltInfo = inningsIndex >= 0 ? inningsLeadTrail(match, inningsIndex) : null;
  const target = ltInfo?.isChase ? ltInfo.target : null;
  const isWinningChase = target !== null && inn.total >= target;
  const finalOverIndex = Math.floor((length - 1) / 6);
  const modes=Array.from({length:Math.ceil(length/6)},(_,i)=>powerplayAt(match,i,inningsIndex));

  // If a bowling figure is marked with (H) (hat-trick), guide wicket placement so the
  // replay shows consecutive wickets (in-over, cross-over, or cross-match opening ball).
  const mustWicket = new Set<number>();
  const singleOverHatTrickOvers = new Set<number>();
  if (!relaxed && fullFigures && enforceHatTrick) {
    figures.forEach((fig, oi) => {
      const isH = fig.hatTrick || /\b(?:h|hat[\s-]*trick)\b/i.test(fig.remark || '');
      if (!isH) return;
      const start = oi * 6;
      const end = Math.min(length, (oi + 1) * 6);
      if (fig.wickets >= 3 && end - start >= 3) {
        singleOverHatTrickOvers.add(oi);
      } else if (fig.wickets === 2 && end - start >= 2) {
        // Cross-over hat-trick: last ball of previous over by same bowler + first 2 balls of this over
        const prevOi = [...Array(oi).keys()].reverse().find(p => figures[p].name.trim().toLowerCase() === fig.name.trim().toLowerCase() && figures[p].wickets >= 1);
        if (prevOi !== undefined) {
          const prevEnd = Math.min(length, (prevOi + 1) * 6);
          if (prevEnd - 1 >= prevOi * 6) mustWicket.add(prevEnd - 1);
        }
        mustWicket.add(start);
        mustWicket.add(start + 1);
      } else if (fig.wickets === 1 && start < end) {
        // Cross-match hat-trick: 1st ball of this over continues from previous match
        mustWicket.add(start);
      }
    });
    for (const pos of mustWicket) {
      if (pos >= 0 && pos < slots.length && !slots[pos].wicket) return null;
    }
  }

  // Place penalties BEFORE the 1st legal delivery of their over (non-legal, never counted as a ball)
  const penaltyAtPos = resolveStartOfOverPenalties(inn, length, checkpoints);
  const hasNegativePenalty = penalties.some(p => p.runs < 0);
  const maxAllowedScore = inn.total + (hasNegativePenalty ? penalties.reduce((s, p) => s + (p.runs < 0 ? -p.runs : 0), 0) : 0);

  const memo=new Set<string>(); let budget=240000;
  const path:Draft[]=[];
  function visit(pos:number, br:number, f:number, s:number, raw:number, ow:number, score:number, wk:number, boundaries:number):boolean {
    if (--budget<0) return false;
    if(pos===length) return score===inn.total&&wk===inn.wickets;
    const slot=slots[pos], batter=inn.batters[slot.i], oi=Math.floor(pos/6), mode=modes[oi];
    if (mustWicket.has(pos) && !slot.wicket) return false;
    const key=[pos,br,f,s,raw,ow,score,wk,boundaries].join(','); if(memo.has(key))return false;
    const credited=(n:number)=>mode==='bat-spp'?n*2:mode==='bowl-spp'?Math.round(n/2):n;
    const penList = penaltyAtPos.get(pos);
    const penDelta = penList ? penList.reduce((sum, p) => sum + p.runs, 0) : 0;
    const candidates = slot.wicket
      ? [0]
      : (enforceChaseFinish && isWinningChase && oi === finalOverIndex && pos < length - 1)
        ? ((pos % 6 === 0 || pos % 6 === 1 || pos % 6 === 3) ? [0, 1, 2, 3, 4, 6] : [4, 3, 2, 1, 6, 0])
        : [6, 4, 3, 2, 1, 0];
    for(const n of candidates) {
      const r=credited(raw+n)-credited(raw), nr=br+r,nf=f+(n===4?1:0),ns=s+(n===6?1:0),nw=wk+(slot.wicket?1:0), no=ow+(slot.wicket?1:0), preScore=Math.max(0,score+penDelta), total=preScore+r, nb=boundaries+(n===4||n===6?1:0);
      if(nr>batter.runs||nf>batter.fours||ns>batter.sixes||total>maxAllowedScore||total<0||(mode==='bowl-pp'&&nb>3))continue;
      if(enforceChaseFinish && isWinningChase && target !== null && pos < length - 1 && total >= target && !hasNegativePenalty)continue;
      if(slot.last&&(nr!==batter.runs||nf!==batter.fours||ns!==batter.sixes))continue;
      const cp=slot.wicket?checkpoints[wk]:undefined;
      if(cp&&(cp.score!==total||Number(cp.over.split('.')[0])*6+Number(cp.over.split('.')[1])!==pos+1))continue;
      const end=(pos+1)%6===0||pos+1===length;
      if(!relaxed&&fullFigures&&(credited(raw+n)>figures[oi].runs||no>figures[oi].wickets||(end&&(credited(raw+n)!==figures[oi].runs||no!==figures[oi].wickets))))continue;
      if (end && singleOverHatTrickOvers.has(oi)) {
        const overStart = oi * 6;
        const wkPositions: number[] = [];
        for (let k = overStart; k < pos; k++) if (path[k]?.wicket) wkPositions.push(k);
        if (slot.wicket) wkPositions.push(pos);
        let maxRun = 1, curRun = 1;
        for (let k = 1; k < wkPositions.length; k++) {
          if (wkPositions[k] === wkPositions[k - 1] + 1) { curRun++; maxRun = Math.max(maxRun, curRun); }
          else curRun = 1;
        }
        if (maxRun < 3) continue;
      }
      path.push({batter:batter.name,batterIndex:slot.i,runs:n,creditedRuns:r,wicket:slot.wicket,bowler:fullFigures?figures[oi].name:inn.overBowlers?.[oi]??(relaxed?'Bowler (unverified)':undefined)});
      if(visit(pos+1,slot.last?0:nr,slot.last?0:nf,slot.last?0:ns,end?0:raw+n,end?0:no,total,nw,end?0:nb))return true;
      path.pop();
    }
    memo.add(key);return false;
  }
  if (!visit(0,0,0,0,0,0,0,0,0)) return null;
  if (!relaxed && figures.length && !fullFigures) {
    const actual = new Map<string,{runs:number;balls:number;wickets:number}>();
    path.forEach((d,pos)=>{const name=inn.bowlers![Math.floor(pos/6)];d.bowler=name;const a=actual.get(name)??{runs:0,balls:0,wickets:0};a.runs+=d.creditedRuns??d.runs;a.balls++;a.wickets+=d.wicket?1:0;actual.set(name,a);});
    const recorded = new Map<string,{runs:number;balls:number;wickets:number}>();
    for(const f of figures){const [o,b]=f.overs.split('.').map(Number);const a=recorded.get(f.name)??{runs:0,balls:0,wickets:0};a.runs+=f.runs;a.balls+=o*6+b;a.wickets+=f.wickets;recorded.set(f.name,a);}
    if (actual.size!==recorded.size || [...recorded].some(([name,r])=>{const a=actual.get(name);return !a||a.runs!==r.runs||a.balls!==r.balls||a.wickets!==r.wickets;})) return null;
  }
  if (penaltyAtPos.size > 0) {
    const withPenalties: Draft[] = [];
    path.forEach((d, pos) => {
      const pens = penaltyAtPos.get(pos);
      if (pens) {
        for (const p of pens) {
          withPenalties.push({
            batter: d.batter,
            batterIndex: d.batterIndex,
            runs: 0,
            creditedRuns: 0,
            extras: p.runs,
            extraType: p.runs > 0 ? 'wide' : 'bye',
            penaltyEvent: true,
            bowler: d.bowler,
          });
        }
      }
      withPenalties.push(d);
    });
    return withPenalties;
  }
  return path;
}

function expandCombinedOvers(inn: ReplayInnings): string[] | null {
  const figures = inn.bowlingFigures ?? [];
  if (!figures.length) return null;
  const [o, b] = inn.overs.split('.').map(Number);
  const totalOvers = Math.ceil((o * 6 + b) / 6);
  if (totalOvers <= 0) return null;

  const schedule: string[] = [];
  for (const fig of figures) {
    const [fo, fb] = String(fig.overs || '0.0').split('.').map(Number);
    const fullCount = Math.max(0, fo || 0);
    for (let k = 0; k < fullCount; k++) schedule.push(fig.name);
    if ((fb || 0) > 0) schedule.push(fig.name);
  }
  if (schedule.length !== totalOvers) return null;
  return schedule;
}


function sameMaidenName(a: string, b: string): boolean {
  const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const na = norm(a), nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(' ').filter(Boolean), tb = nb.split(' ').filter(Boolean);
  if (ta.length >= 2 && tb.length >= 2) {
    const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
    return short.every(t => long.includes(t));
  }
  return false;
}

function solveTestInnings(inn: ReplayInnings): Draft[] | null {
  const [ovWhole, ovBalls] = inn.overs.split('.').map(Number);
  const length = (ovWhole || 0) * 6 + (ovBalls || 0);
  if (!length || inn.batters.reduce((n, x) => n + x.balls, 0) !== length) return null;
  const checkpoints = inn.fallOfWickets ?? [];
  const penalties = inn.penalties ?? [];
  const netExtras = inn.extras ?? penalties.reduce((s, p) => s + p.runs, 0);
  if (inn.batters.filter(x => x.out === true).length !== inn.wickets) return null;
  if (inn.batters.reduce((n, x) => n + x.runs, 0) + netExtras !== inn.total) return null;

  const totalOvers = Math.ceil(length / 6);
  const penaltyAtPos = resolveStartOfOverPenalties(inn, length, checkpoints);

  const slotMeta: { batterIndex: number; isOut: boolean }[] = [];
  for (let bi = 0; bi < inn.batters.length; bi++) {
    const bat = inn.batters[bi];
    for (let j = 0; j < bat.balls; j++) {
      slotMeta.push({ batterIndex: bi, isOut: j === bat.balls - 1 && bat.out === true });
    }
  }
  const overWkts = Array.from({ length: totalOvers }, (_, oi) =>
    slotMeta.slice(oi * 6, Math.min(length, (oi + 1) * 6)).filter(s => s.isOut).length,
  );

  const overMin: number[] = [];
  const overMax: number[] = [];
  for (let oi = 0; oi < totalOvers; oi++) {
    const start = oi * 6, end = Math.min(length, (oi + 1) * 6);
    const counts = new Map<number, { total: number; wkts: number }>();
    for (let k = start; k < end; k++) {
      const s = slotMeta[k];
      const cur = counts.get(s.batterIndex) ?? { total: 0, wkts: 0 };
      cur.total++;
      if (s.isOut) cur.wkts++;
      counts.set(s.batterIndex, cur);
    }
    let lo = 0, hi = 0;
    for (const [bi, c] of counts) {
      const b = inn.batters[bi];
      const nwTot = b.balls - (b.out ? 1 : 0);
      const nwOv = c.total - c.wkts;
      const nwOut = nwTot - nwOv;
      const scTot = b.dots !== undefined ? Math.max(0, nwTot - b.dots) : nwTot;
      const calcMax = (nBalls: number) => {
        const use = Math.min(nBalls, scTot);
        const t6 = Math.min(b.sixes, use);
        const t4 = Math.min(b.fours, use - t6);
        const tO = Math.max(0, use - t6 - t4);
        return Math.min(b.runs, t6 * 6 + t4 * 4 + tO * 3);
      };
      lo += Math.max(0, b.runs - calcMax(nwOut));
      hi += calcMax(nwOv);
    }
    overMin.push(lo);
    overMax.push(hi);
  }

  const figs = inn.bowlingFigures ?? [];
  const overBowlers: string[] = new Array(totalOvers).fill('Bowler (unverified)');
  const bowlerTargets = figs.map(f => {
    const [fo, fb = 0] = String(f.overs || '0').split('.').map(Number);
    const mEntry = (inn.maidens ?? []).find(m => sameMaidenName(m.name, f.name));
    return {
      name: f.name,
      overs: Math.max(0, (fo || 0) + ((fb || 0) > 0 ? 1 : 0)),
      balls: (fo || 0) * 6 + (fb || 0),
      runs: f.runs,
      wickets: f.wickets,
      maidens: mEntry?.count ?? 0,
    };
  });
  // Match explicit "Overs Bowled:" names (e.g., "Md Tofayel Ahmed", "Shahriar Khan Shovon")
  // against abbreviated bowling table names (e.g., "Md Ahmed", "S. K. Shovon", "মোঃ তন্ময়")
  const matchBowlerIdx = (rawName: string): number => {
    const clean = (s: string) => s.toLowerCase().replace(/[.\-_'’]+/g, ' ').replace(/\s+/g, ' ').trim();
    const target = clean(rawName);
    if (!target) return -1;
    // 1. Exact normalized match
    let idx = bowlerTargets.findIndex(f => clean(f.name) === target);
    if (idx >= 0) return idx;
    // 2. Last-word + first-initial match (handles "S. Hossain" <-> "Shishir Hossain", "N. Saifullah" <-> "Nahid Saifullah", "Md Ahmed" <-> "Md Tofayel Ahmed", "মোঃ তন্ময়" <-> "মোঃ আশিকুর রহমান তন্ময়")
    const tParts = target.split(' ').filter(Boolean);
    const tFirst = tParts[0] || '';
    const tLast = tParts[tParts.length - 1] || '';
    idx = bowlerTargets.findIndex(f => {
      const fParts = clean(f.name).split(' ').filter(Boolean);
      if (!fParts.length) return false;
      const fFirst = fParts[0];
      const fLast = fParts[fParts.length - 1];
      if (fLast !== tLast) return false;
      if (fFirst === tFirst) return true;
      if (fFirst.length === 1 && tFirst.startsWith(fFirst)) return true;
      if (tFirst.length === 1 && fFirst.startsWith(tFirst)) return true;
      return false;
    });
    if (idx >= 0) return idx;
    // 3. Fallback: every token of shorter name appears in longer name
    idx = bowlerTargets.findIndex(f => {
      const fParts = clean(f.name).split(' ').filter(p => p.length > 1);
      const tLong = tParts.filter(p => p.length > 1);
      if (!fParts.length || !tLong.length) return false;
      const [shortP, longP] = fParts.length <= tLong.length ? [fParts, tLong] : [tLong, fParts];
      return shortP.every(p => longP.includes(p));
    });
    return idx;
  };

  const explicitMap = inn.overBowlers;
  const totalFigOvers = bowlerTargets.reduce((s, f) => s + f.overs, 0);
  const canAssignExact = bowlerTargets.length > 0 && totalFigOvers === totalOvers && bowlerTargets.every(f => f.balls % 6 === 0 || f.overs === 1);
  let assignedIdx: number[] | null = null;

  // Priority 1: Use explicit "Overs Bowled:" mapping when provided in Test summary
  if (explicitMap && Object.keys(explicitMap).length > 0 && bowlerTargets.length > 0) {
    const expAssign = new Array<number>(totalOvers).fill(-1);
    let matchedCount = 0;
    for (let oi = 0; oi < totalOvers; oi++) {
      const bName = explicitMap[oi];
      if (!bName) continue;
      const bi = matchBowlerIdx(bName);
      if (bi >= 0) {
        expAssign[oi] = bi;
        matchedCount++;
      } else {
        overBowlers[oi] = bName;
      }
    }
    if (matchedCount === totalOvers) {
      assignedIdx = expAssign;
    } else if (matchedCount > 0) {
      // Fill any remaining unspecified overs greedily from remaining bowler quotas
      const rem = bowlerTargets.map(f => f.overs);
      for (let oi = 0; oi < totalOvers; oi++) {
        if (expAssign[oi] >= 0) rem[expAssign[oi]] = Math.max(0, rem[expAssign[oi]] - 1);
      }
      for (let oi = 0; oi < totalOvers; oi++) {
        if (expAssign[oi] >= 0) continue;
        const prev = oi > 0 ? expAssign[oi - 1] : -1;
        let pick = rem.findIndex((r, bi) => r > 0 && bi !== prev);
        if (pick < 0) pick = rem.findIndex(r => r > 0);
        if (pick >= 0) { expAssign[oi] = pick; rem[pick]--; }
      }
      if (expAssign.every(x => x >= 0)) assignedIdx = expAssign;
    }
  }

  if (!assignedIdx && canAssignExact) {
    const remOv = bowlerTargets.map(f => f.overs);
    const remWk = bowlerTargets.map(f => f.wickets);
    const remRn = bowlerTargets.map(f => f.runs);
    const remMd = bowlerTargets.map(f => f.maidens);
    const assign = new Array<number>(totalOvers).fill(-1);
    const order = Array.from({ length: totalOvers }, (_, i) => i).sort(
      (a, b) => overWkts[b] - overWkts[a] || (overMax[a] - overMin[a]) - (overMax[b] - overMin[b]),
    );
    let steps = 0;
    const dfs = (k: number, strictMaiden: boolean): boolean => {
      if (++steps > 120000) return false;
      if (k === totalOvers) return remOv.every(x => x === 0) && remWk.every(x => x === 0);
      const oi = order[k];
      const w = overWkts[oi];
      const prevB = oi > 0 ? assign[oi - 1] : -1;
      const nextB = oi < totalOvers - 1 ? assign[oi + 1] : -1;
      const lo = overMin[oi], hi = overMax[oi];
      const cands: { score: number; bi: number }[] = [];
      for (let bi = 0; bi < bowlerTargets.length; bi++) {
        if (remOv[bi] <= 0 || bi === prevB || bi === nextB) continue;
        if (w > remWk[bi]) continue;
        if (remOv[bi] === 1 && remWk[bi] !== w) continue;
        if (remOv[bi] === 1 && (remRn[bi] < lo || remRn[bi] > hi)) continue;
        if (lo > remRn[bi]) continue;
        if (strictMaiden && remOv[bi] === 1 && remMd[bi] > 0 && lo > 0) continue;
        let sc = 0;
        if (remOv[bi] === 1 && remRn[bi] >= lo && remRn[bi] <= hi) sc += 10;
        if (remMd[bi] > 0 && lo === 0) sc += 8;
        if (w > 0 && remWk[bi] > 0) sc += 5;
        sc -= Math.abs(remRn[bi] / remOv[bi] - (lo + hi) / 2) * 0.12;
        cands.push({ score: sc, bi });
      }
      cands.sort((a, b) => b.score - a.score);
      for (const { bi } of cands) {
        remOv[bi]--;
        remWk[bi] -= w;
        assign[oi] = bi;
        const usedMd = remMd[bi] > 0 && lo === 0 ? 1 : 0;
        remMd[bi] -= usedMd;
        if (dfs(k + 1, strictMaiden)) return true;
        remMd[bi] += usedMd;
        assign[oi] = -1;
        remWk[bi] += w;
        remOv[bi]++;
      }
      return false;
    };
    if (dfs(0, true) || ((steps = 0), dfs(0, false))) assignedIdx = assign;
  }
  if (assignedIdx) {
    for (let oi = 0; oi < totalOvers; oi++) overBowlers[oi] = bowlerTargets[assignedIdx[oi]].name;
  } else if (bowlerTargets.length > 0) {
    const rem = bowlerTargets.map(f => f.overs);
    let prev = -1;
    for (let oi = 0; oi < totalOvers; oi++) {
      let pick = -1;
      for (let bi = 0; bi < bowlerTargets.length; bi++) {
        if (rem[bi] <= 0 || bi === prev) continue;
        if (pick < 0 || rem[bi] > rem[pick]) pick = bi;
      }
      if (pick < 0) pick = rem.findIndex(r => r > 0);
      if (pick >= 0) { overBowlers[oi] = bowlerTargets[pick].name; rem[pick]--; prev = pick; }
    }
  }

  const maidenOvers = new Set<number>();
  if (assignedIdx) {
    const usedMd = new Set<number>();
    const mdCandidates = Array.from({ length: totalOvers }, (_, oi) => oi).sort((a, b) => overMax[a] - overMax[b]);
    for (const oi of mdCandidates) {
      const bi = assignedIdx[oi];
      if (overMin[oi] === 0 && bowlerTargets[bi].maidens > 0 && !usedMd.has(bi)) {
        maidenOvers.add(oi);
        usedMd.add(bi);
      }
    }
  }

  const ballRuns = new Array<number>(length).fill(0);
  let cursor = 0;
  for (let bi = 0; bi < inn.batters.length; bi++) {
    const b = inn.batters[bi];
    const start = cursor;
    const nwCount = b.balls - (b.out ? 1 : 0);
    cursor += b.balls;
    if (nwCount <= 0) continue;
    const f4 = b.fours, s6 = b.sixes;
    const remRuns = b.runs - 4 * f4 - 6 * s6;
    if (remRuns < 0) return null;

    let dots = b.dots;
    if (dots !== undefined && b.out && dots > nwCount && dots <= b.balls) {
      // FCL App sometimes counts the wicket delivery itself inside `0s` (e.g. 00 (6) with 0s = 6)
      dots = nwCount;
    }
    if (dots === undefined) {
      const minScoring = f4 + s6 + Math.ceil(remRuns / 3);
      dots = Math.max(0, nwCount - minScoring);
    }
    let singlesCount = nwCount - dots - f4 - s6;
    if (singlesCount < 0 || remRuns < singlesCount || remRuns > singlesCount * 3) {
      // Also handle off-by-1 when wicket delivery was included in `0s` alongside scoring shots
      if (b.out && dots > 0) {
        const adjDots = dots - 1;
        const adjSingles = nwCount - adjDots - f4 - s6;
        if (adjSingles >= 0 && remRuns >= adjSingles && remRuns <= adjSingles * 3) {
          dots = adjDots;
          singlesCount = adjSingles;
        }
      }
      if (singlesCount < 0 || remRuns < singlesCount || remRuns > singlesCount * 3) {
        if (b.dots !== undefined) return null;
        const minScoring = f4 + s6 + Math.ceil(remRuns / 3);
        dots = Math.max(0, nwCount - minScoring);
      }
    }
    const scBalls = Math.max(0, nwCount - (dots ?? 0) - f4 - s6);
    const nonBd: number[] = [];
    if (scBalls > 0) {
      let extra = remRuns - scBalls;
      if (extra < 0 || extra > scBalls * 2) return null;
      for (let k = 0; k < scBalls; k++) {
        const add = Math.min(2, extra);
        nonBd.push(1 + add);
        extra -= add;
      }
    } else if (remRuns !== 0) {
      return null;
    }

    const shots = [...Array(s6).fill(6), ...Array(f4).fill(4), ...nonBd];
    const mixedShots: number[] = [];
    const copy = [...shots];
    let pickFront = true;
    while (copy.length) {
      mixedShots.push(pickFront ? copy.shift()! : copy.pop()!);
      pickFront = !pickFront;
    }

    const freeSlots: number[] = [];
    const maidenSlots: number[] = [];
    for (let k = 0; k < nwCount; k++) {
      const p = start + k;
      if (maidenOvers.has(Math.floor(p / 6))) maidenSlots.push(p);
      else freeSlots.push(p);
    }
    const targetSlots = freeSlots.length >= mixedShots.length ? freeSlots : [...freeSlots, ...maidenSlots];
    const step = targetSlots.length / Math.max(1, mixedShots.length);
    for (let s = 0; s < mixedShots.length; s++) {
      const idx = Math.min(targetSlots.length - 1, Math.floor(s * step + step * 0.45));
      let chosen = idx;
      if (ballRuns[targetSlots[chosen]] !== 0) {
        chosen = targetSlots.findIndex(ts => ballRuns[ts] === 0);
      }
      if (chosen >= 0) ballRuns[targetSlots[chosen]] = mixedShots[s];
    }
  }

  if (assignedIdx) {
    const bowlerSum = new Array<number>(bowlerTargets.length).fill(0);
    for (let k = 0; k < length; k++) bowlerSum[assignedIdx[Math.floor(k / 6)]] += ballRuns[k];
    const ranges: { start: number; nwEnd: number }[] = [];
    let c = 0;
    for (const b of inn.batters) { ranges.push({ start: c, nwEnd: c + b.balls - (b.out ? 1 : 0) }); c += b.balls; }
    for (let iter = 0; iter < 600; iter++) {
      let maxDiff = 0;
      let improved = false;
      for (const rg of ranges) {
        for (let a = rg.start; a < rg.nwEnd; a++) {
          const oa = Math.floor(a / 6), ba = assignedIdx[oa];
          const da = bowlerSum[ba] - bowlerTargets[ba].runs;
          if (Math.abs(da) > maxDiff) maxDiff = Math.abs(da);
          if (da <= 0) continue;
          for (let b = rg.start; b < rg.nwEnd; b++) {
            if (a === b) continue;
            const ob = Math.floor(b / 6), bb = assignedIdx[ob];
            if (ba === bb) continue;
            const db = bowlerSum[bb] - bowlerTargets[bb].runs;
            if (db >= 0) continue;
            const va = ballRuns[a], vb = ballRuns[b];
            const delta = va - vb;
            if (delta <= 0) continue;
            const before = Math.abs(da) + Math.abs(db);
            const after = Math.abs(da - delta) + Math.abs(db + delta);
            if (after < before) {
              ballRuns[a] = vb; ballRuns[b] = va;
              bowlerSum[ba] -= delta; bowlerSum[bb] += delta;
              improved = true;
              break;
            }
          }
          if (improved) break;
        }
        if (improved) break;
      }
      // Step 2: Non-boundary run transfer (2/3 -> 1/2) within the same batter: preserves runs, balls, 4s, 6s, and 0s!
      if (!improved && maxDiff > 0) {
        for (const rg of ranges) {
          for (let a = rg.start; a < rg.nwEnd; a++) {
            const va = ballRuns[a];
            if (va !== 2 && va !== 3) continue;
            const ba = assignedIdx[Math.floor(a / 6)];
            const da = bowlerSum[ba] - bowlerTargets[ba].runs;
            if (da <= 0) continue;
            for (let b = rg.start; b < rg.nwEnd; b++) {
              if (a === b) continue;
              const vb = ballRuns[b];
              if (vb !== 1 && vb !== 2) continue;
              const bb = assignedIdx[Math.floor(b / 6)];
              if (ba === bb) continue;
              const db = bowlerSum[bb] - bowlerTargets[bb].runs;
              if (db >= 0) continue;
              ballRuns[a] = va - 1;
              ballRuns[b] = vb + 1;
              bowlerSum[ba] -= 1;
              bowlerSum[bb] += 1;
              improved = true;
              break;
            }
            if (improved) break;
          }
          if (improved) break;
        }
      }
      // Step 3: 2-ball pair swap within the same batter (escapes 6 vs 3+2 / 3+1+1 local minima)
      if (!improved && maxDiff > 0) {
        for (const rg of ranges) {
          for (let a1 = rg.start; a1 < rg.nwEnd; a1++) {
            const ba = assignedIdx[Math.floor(a1 / 6)];
            const da = bowlerSum[ba] - bowlerTargets[ba].runs;
            if (da <= 0) continue;
            for (let a2 = a1 + 1; a2 < rg.nwEnd; a2++) {
              if (assignedIdx[Math.floor(a2 / 6)] !== ba) continue;
              const sumA = ballRuns[a1] + ballRuns[a2];
              for (let b1 = rg.start; b1 < rg.nwEnd; b1++) {
                const bb = assignedIdx[Math.floor(b1 / 6)];
                if (bb === ba) continue;
                const db = bowlerSum[bb] - bowlerTargets[bb].runs;
                if (db >= 0) continue;
                for (let b2 = b1 + 1; b2 < rg.nwEnd; b2++) {
                  if (assignedIdx[Math.floor(b2 / 6)] !== bb) continue;
                  const delta = sumA - (ballRuns[b1] + ballRuns[b2]);
                  if (delta <= 0) continue;
                  const before = Math.abs(da) + Math.abs(db);
                  const after = Math.abs(da - delta) + Math.abs(db + delta);
                  if (after < before) {
                    const t1 = ballRuns[a1], t2 = ballRuns[a2];
                    ballRuns[a1] = ballRuns[b1]; ballRuns[a2] = ballRuns[b2];
                    ballRuns[b1] = t1; ballRuns[b2] = t2;
                    bowlerSum[ba] -= delta; bowlerSum[bb] += delta;
                    improved = true;
                    break;
                  }
                }
                if (improved) break;
              }
              if (improved) break;
            }
            if (improved) break;
          }
          if (improved) break;
        }
      }
      // Step 4: 3-ball triple swap within the same batter (escapes 6+0+0 vs 3+1+1 local minima!)
      if (!improved && maxDiff > 0) {
        for (const rg of ranges) {
          const byBowler = new Map<number, number[]>();
          for (let p = rg.start; p < rg.nwEnd; p++) {
            const bi = assignedIdx[Math.floor(p / 6)];
            let arr = byBowler.get(bi);
            if (!arr) { arr = []; byBowler.set(bi, arr); }
            arr.push(p);
          }
          const bKeys = Array.from(byBowler.keys());
          for (const ba of bKeys) {
            const da = bowlerSum[ba] - bowlerTargets[ba].runs;
            if (da <= 0) continue;
            const posA = byBowler.get(ba)!;
            if (posA.length < 3) continue;
            for (const bb of bKeys) {
              if (bb === ba) continue;
              const db = bowlerSum[bb] - bowlerTargets[bb].runs;
              if (db >= 0) continue;
              const posB = byBowler.get(bb)!;
              if (posB.length < 3) continue;
              // Limit to first 12 slots per bowler in this batter range for instant speed
              const la = Math.min(posA.length, 12), lb = Math.min(posB.length, 12);
              for (let i1 = 0; i1 < la && !improved; i1++) {
                for (let i2 = i1 + 1; i2 < la && !improved; i2++) {
                  for (let i3 = i2 + 1; i3 < la && !improved; i3++) {
                    const a1 = posA[i1], a2 = posA[i2], a3 = posA[i3];
                    const sumA = ballRuns[a1] + ballRuns[a2] + ballRuns[a3];
                    for (let j1 = 0; j1 < lb && !improved; j1++) {
                      for (let j2 = j1 + 1; j2 < lb && !improved; j2++) {
                        for (let j3 = j2 + 1; j3 < lb && !improved; j3++) {
                          const b1 = posB[j1], b2 = posB[j2], b3 = posB[j3];
                          const delta = sumA - (ballRuns[b1] + ballRuns[b2] + ballRuns[b3]);
                          if (delta <= 0) continue;
                          const before = Math.abs(da) + Math.abs(db);
                          const after = Math.abs(da - delta) + Math.abs(db + delta);
                          if (after < before) {
                            const t1 = ballRuns[a1], t2 = ballRuns[a2], t3 = ballRuns[a3];
                            ballRuns[a1] = ballRuns[b1]; ballRuns[a2] = ballRuns[b2]; ballRuns[a3] = ballRuns[b3];
                            ballRuns[b1] = t1; ballRuns[b2] = t2; ballRuns[b3] = t3;
                            bowlerSum[ba] -= delta; bowlerSum[bb] += delta;
                            improved = true;
                          }
                        }
                      }
                    }
                  }
                }
              }
              if (improved) break;
            }
            if (improved) break;
          }
          if (improved) break;
        }
      }
      if (!improved || maxDiff === 0) break;
    }
  }

  const out: Draft[] = [];
  for (let pos = 0; pos < length; pos++) {
    const sm = slotMeta[pos];
    const oi = Math.floor(pos / 6);
    const bat = inn.batters[sm.batterIndex];
    const r = sm.isOut ? 0 : ballRuns[pos];
    const pens = penaltyAtPos.get(pos);
    if (pens) {
      for (const pen of pens) {
        out.push({
          batter: bat.name,
          batterIndex: sm.batterIndex,
          runs: 0,
          creditedRuns: 0,
          extras: pen.runs,
          extraType: pen.runs > 0 ? 'wide' : 'bye',
          penaltyEvent: true,
          bowler: overBowlers[oi],
        });
      }
    }
    out.push({
      batter: bat.name,
      batterIndex: sm.batterIndex,
      runs: r,
      creditedRuns: r,
      wicket: sm.isOut,
      bowler: overBowlers[oi],
    });
  }
  return out;
}

export function buildReplayBalls(match: ReplayMatch): ReplayBall[] {
  const isTest = isTestMatch(match);
  const reconstructed = match.innings.map(inn => {
    if (inn.deliveries?.length) return null;
    const [o, b = 0] = inn.overs.split('.').map(Number);
    const totalBalls = (o || 0) * 6 + (b || 0);
    if (isTest && (totalBalls > 48 || inn.batters.some(bt => bt.dots !== undefined))) {
      const solvedTest = solveTestInnings(inn);
      if (solvedTest) return solvedTest;
    }
    const direct =
      solveFclInnings(inn, match, false, true, true) ??
      solveFclInnings(inn, match, false, false, true) ??
      solveFclInnings(inn, match, false, true, false) ??
      solveFclInnings(inn, match, false, false, false) ??
      solveFclInnings(inn, match, true, false, true) ??
      solveFclInnings(inn, match, true, false, false);
    if (direct) return direct;

    // Fallback strictly for combined bowling figures (e.g., 2.0 overs in one line)
    const expanded = expandCombinedOvers(inn);
    if (!expanded) return null;
    const withBowlers: ReplayInnings = { ...inn, bowlers: expanded };
    return (
      solveFclInnings(withBowlers, match, false, true, true) ??
      solveFclInnings(withBowlers, match, false, false, true) ??
      solveFclInnings(withBowlers, match, false, true, false) ??
      solveFclInnings(withBowlers, match, false, false, false) ??
      solveFclInnings(withBowlers, match, true, false, true) ??
      solveFclInnings(withBowlers, match, true, false, false)
    );
  });
  // No invented extras or impossible balls: keep the recorded scorecard accessible.
  if (match.innings.some((inn,i)=>!inn.deliveries?.length && !reconstructed[i])) return [];
  return match.innings.flatMap((inn, inningsIndex) => {
    const exact = !!inn.deliveries?.length;
    let nextEntry = 0;
    const scripted: Draft[] = exact
      ? inn.deliveries!.map(d => { const at = inn.batters.findIndex((b,i) => i >= nextEntry && b.name.replace(/\*$/,'') === d.batter.replace(/\*$/,'')); if(d.wicket && at>=0) nextEntry=at+1; return {...d,batterIndex:at}; })
      : reconstructed[inningsIndex]!;

    let score = 0;
    let wickets = 0;
    let legalCount = 0;
    const stats = new Map<string, { runs: number; balls: number; fours: number; sixes: number }>();
    const bowlers = inn.bowlers?.length ? inn.bowlers : inn.bowlingFigures?.map(b => b.name);

    return scripted.map((delivery, index): ReplayBall => {
      const extras = delivery.extras ?? 0;
      const legal = delivery.extraType !== 'wide' && delivery.extraType !== 'noball' && !delivery.penaltyEvent;
      const overIndex = Math.floor(legalCount / 6);
      const ballInOver = (legalCount % 6) + 1;
      const teamRuns = (delivery.creditedRuns ?? delivery.runs) + extras;
      score = Math.max(0, score + teamRuns);
      if (delivery.wicket) wickets++;
      if (legal) legalCount++;

      const key = delivery.batterIndex >= 0 ? `#${delivery.batterIndex}` : `n:${delivery.batter}`;
      const st = stats.get(key) ?? { runs: 0, balls: 0, fours: 0, sixes: 0 };
      if (delivery.extraType !== 'wide' && !delivery.penaltyEvent) st.balls++;
      st.runs += delivery.creditedRuns ?? delivery.runs;
      if (delivery.runs === 4) st.fours++;
      if (delivery.runs === 6) st.sixes++;
      stats.set(key, st);

      return {
        ...delivery,
        bowler: delivery.bowler || (bowlers?.length ? bowlers[overIndex % bowlers.length] : 'Bowler'),
        inningsIndex,
        ballInInnings: index + 1,
        legalBalls: legalCount,
        legal,
        overIndex,
        ballInOver,
        teamRuns,
        score,
        wickets,
        over: `${overIndex}.${ballInOver}`,
        simulated: !exact,
        batterRuns: st.runs,
        batterBalls: st.balls,
        batterFours: st.fours,
        batterSixes: st.sixes,
      };
    });
  });
}

/* ------------------------------------------------------------------ */
/* Live state (scorecard / bowling / FOW / overs) at any replay position */
/* ------------------------------------------------------------------ */
export type LiveBatter = {
  index: number;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  sr: number;
  status: 'yet' | 'batting' | 'out';
  onStrike: boolean;
};
export type LiveBowler = {
  name: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  overs: string;
  economy: number;
  active: boolean;
};
export type LiveOver = {
  index: number;
  bowler: string;
  balls: ReplayBall[];
  runs: number;
  wickets: number;
  scoreAfter: number;
  wicketsAfter: number;
  complete: boolean;
};
export type LiveFow = { wicketNo: number; score: number; batter: string; over: string };
export type LiveState = {
  inningsIndex: number;
  team: string;
  score: number;
  wickets: number;
  legalBalls: number;
  oversText: string;
  extras: number;
  crr: number;
  target: number | null;
  need: number | null;
  ballsLeft: number | null;
  rrr: number | null;
  leadTrail?: { team: string; diff: number; text: string; target: number | null; isChase: boolean } | null;
  isTest?: boolean;
  dayNumber?: number;
  overInDay?: number;
  batters: LiveBatter[];
  bowlers: LiveBowler[];
  overList: LiveOver[];
  fow: LiveFow[];
  current?: ReplayBall;
  next?: ReplayBall;
  strikerIndex: number;
  bowlerName: string;
};

export function oversLimit(match: ReplayMatch): number {
  if (match.maxOvers && match.maxOvers > 0) return match.maxOvers;
  const fromFormat = match.format?.match(/(\d{1,2})\s*(?:ov|over)/i)?.[1];
  if (fromFormat) return Number(fromFormat);
  const parse = (o: string) => {
    const [w, b] = o.split('.').map(Number);
    return (w || 0) + ((b || 0) > 0 ? 1 : 0);
  };
  if (isTestMatch(match)) return Math.max(match.oversPerDay || 20, ...match.innings.map(i => parse(i.overs)), 1);
  return Math.max(...match.innings.map(i => parse(i.overs)), 1);
}

export const oversString = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

export function computeReplayState(
  match: ReplayMatch,
  balls: ReplayBall[],
  position: number,
  forceInnings?: number,
): LiveState {
  const innCount = Math.max(1, match.innings.length);
  const safeForce = forceInnings !== undefined ? Math.max(0, Math.min(innCount - 1, forceInnings)) : undefined;
  let derivedIdx = 0;
  if (safeForce === undefined && balls.length > 0 && position > 0) {
    const clampedPos = Math.min(position, balls.length);
    derivedIdx = Math.max(0, Math.min(innCount - 1, balls[clampedPos - 1].inningsIndex));
  }
  const idx = safeForce ?? derivedIdx;
  const inn = match.innings[idx] ?? match.innings[0];
  const pos = Math.max(0, Math.min(position, balls.length));
  const played = balls.slice(0, pos).filter(b => b.inningsIndex === idx);
  const next = balls.slice(pos).find(b => b.inningsIndex === idx);
  const current = played[played.length - 1];

  const batters: LiveBatter[] = inn.batters.map((b, i) => ({
    index: i, name: b.name, runs: 0, balls: 0, fours: 0, sixes: 0, sr: 0, status: 'yet', onStrike: false,
  }));
  const resolve = (b: ReplayBall) => {
    if (b.batterIndex >= 0 && b.batterIndex < batters.length) return b.batterIndex;
    let i = batters.findIndex(x => x.name === b.batter);
    if (i < 0) {
      batters.push({ index: batters.length, name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0, sr: 0, status: 'yet', onStrike: false });
      i = batters.length - 1;
    }
    return i;
  };

  const bowlerMap = new Map<string, LiveBowler>();
  const overMap = new Map<number, LiveOver>();
  const fow: LiveFow[] = [];
  let extras = 0;

  for (const b of played) {
    const bi = resolve(b);
    const lb = batters[bi];
    lb.runs = b.batterRuns; lb.balls = b.batterBalls; lb.fours = b.batterFours; lb.sixes = b.batterSixes;
    lb.status = b.wicket ? 'out' : 'batting';
    lb.sr = lb.balls ? (lb.runs / lb.balls) * 100 : 0;

    let bw = bowlerMap.get(b.bowler);
    if (!bw) {
      bw = { name: b.bowler, legalBalls: 0, runs: 0, wickets: 0, overs: '0.0', economy: 0, active: false };
      bowlerMap.set(b.bowler, bw);
    }
    if (b.legal) bw.legalBalls++;
    bw.runs += (b.creditedRuns ?? b.runs) + (b.extraType === 'wide' || b.extraType === 'noball' ? b.extras ?? 0 : 0);
    if (b.wicket) bw.wickets++;

    let ov = overMap.get(b.overIndex);
    if (!ov) {
      ov = { index: b.overIndex, bowler: b.bowler, balls: [], runs: 0, wickets: 0, scoreAfter: 0, wicketsAfter: 0, complete: false };
      overMap.set(b.overIndex, ov);
    }
    ov.balls.push(b);
    ov.runs += b.teamRuns;
    if (b.wicket) ov.wickets++;
    ov.scoreAfter = b.score;
    ov.wicketsAfter = b.wickets;
    extras += b.extras ?? 0;
    if (b.wicket) fow.push({ wicketNo: b.wickets, score: b.score, batter: b.batter, over: oversString(b.legalBalls) });
  }

  const focus = current ?? next;
  const strikerIndex = focus ? resolve(focus) : -1;
  if (strikerIndex >= 0) batters[strikerIndex].onStrike = true;

  const bowlerName = (current ?? next)?.bowler ?? '—';
  const bowlers = [...bowlerMap.values()].map(bw => ({
    ...bw,
    overs: oversString(bw.legalBalls),
    economy: bw.legalBalls ? (bw.runs / bw.legalBalls) * 6 : 0,
    active: bw.name === bowlerName,
  }));
  const overList = [...overMap.values()].map(o => ({ ...o, complete: o.balls.filter(b => b.legal).length >= 6 }));

  const finished = played.length > 0 && !next;
  if (finished) inn.batters.forEach((b,i)=>{Object.assign(batters[i],{runs:b.runs,balls:b.balls,fours:b.fours,sixes:b.sixes,sr:b.balls?100*b.runs/b.balls:0,status:b.out===true?'out':'batting'});});
  // Summary rows can represent separate spells by the same bowler.
  // Keep the final delivery's bowler active and aggregate recorded spells.
  const finalBowlers = new Map<string, LiveBowler>();
  if (finished && inn.bowlingFigures?.length) {
    for (const f of inn.bowlingFigures) {
      const [o, b = 0] = f.overs.split('.').map(Number);
      const row = finalBowlers.get(f.name) ?? {name:f.name, legalBalls:0, runs:0, wickets:0, overs:'0.0', economy:0, active:false};
      row.legalBalls += o * 6 + b;
      row.runs += f.runs;
      row.wickets += f.wickets;
      row.overs = oversString(row.legalBalls);
      row.economy = row.legalBalls ? row.runs * 6 / row.legalBalls : 0;
      row.active = row.name === bowlerName;
      finalBowlers.set(f.name, row);
    }
  }
  // If a recorded name cannot be matched, retain the simulated active row
  // rather than silently resetting its figure to zero.
  const displayBowlers = finalBowlers.size ? [...finalBowlers.values()] : bowlers;
  if (finalBowlers.size && !displayBowlers.some(b => b.active)) {
    const last = bowlers.find(b => b.active);
    if (last && !/unverified/i.test(last.name)) displayBowlers.push(last);
  }
  const score = finished ? inn.total : current?.score ?? 0;
  const legalBalls = finished ? inn.overs.split('.').map(Number).reduce((a,b)=>a*6+b) : current?.legalBalls ?? 0;
  const testMode = isTestMatch(match);
  const lt = inningsLeadTrail(match, idx, score);
  const chasing = lt.isChase;
  const target = lt.target;
  const opd = match.oversPerDay && match.oversPerDay >= 15 ? match.oversPerDay : 20;
  const maxTestBalls = (match.maxDays || 5) * opd * 6;
  const priorBalls = match.innings.slice(0, idx).reduce((sum, prevInn) => {
    const [po, pb = 0] = prevInn.overs.split('.').map(Number);
    return sum + (po || 0) * 6 + (pb || 0);
  }, 0);
  const ballsLeft = chasing
    ? Math.max(0, testMode ? maxTestBalls - priorBalls - legalBalls : oversLimit(match) * 6 - legalBalls)
    : null;
  const need = target !== null ? Math.max(0, target - score) : null;
  const totalElapsedOvers = Math.floor((priorBalls + legalBalls) / 6);
  const dayNumber = testMode ? Math.min(match.maxDays || 5, Math.floor(totalElapsedOvers / opd) + 1) : undefined;
  const overInDay = testMode ? (totalElapsedOvers % opd) : undefined;

  return {
    inningsIndex: idx,
    team: inn.team,
    score,
    wickets: finished ? inn.wickets : current?.wickets ?? 0,
    legalBalls,
    oversText: oversString(legalBalls),
    extras,
    crr: legalBalls ? (score / legalBalls) * 6 : 0,
    target,
    need,
    ballsLeft,
    rrr: need !== null && ballsLeft ? (need / ballsLeft) * 6 : null,
    leadTrail: lt,
    isTest: testMode,
    dayNumber,
    overInDay,
    batters,
    bowlers: displayBowlers,
    overList,
    fow: finished && inn.fallOfWickets?.length ? inn.fallOfWickets.map((f,i)=>({...f,wicketNo:i+1})) : fow,
    current,
    next,
    strikerIndex,
    bowlerName,
  };
}

/* ------------------------------------------------------------------ */
export const demo7upMojo: ReplayMatch = {
  id: 'team-7up-vs-team-mojo-2026-11-04',
  title: 'TEAM 7UP vs TEAM MOJO',
  maxOvers: 5, format: 'T20+',
  mom: {name:'Asif Iqbal Khan',impact:'344 pts'}, cpom:{name:'Sayed Anwar Shanto',impact:'211 pts'},
  date: '04/11/2026',
  venue: 'FCL National Cricket Ground',
  winner: 'TEAM 7UP',
  result: 'TEAM 7UP won by 3 wickets',
  innings: [
    {
      team: 'TEAM MOJO', total: 92, wickets: 5, overs: '5.0',
      bowlingFigures: [{name:'আরিফ জিয়াদ',overs:'1.0',runs:16,wickets:1},{name:'Rakibul Islam',overs:'1.0',runs:16,wickets:1},{name:'Asif Iqbal Khan',overs:'1.0',runs:13,wickets:2},{name:'Raian Jabir',overs:'1.0',runs:28,wickets:0},{name:'Shahriar Shovon',overs:'1.0',runs:19,wickets:1}],
      fallOfWickets: [{batter:'M R Shakil',score:16,over:'1.0'},{batter:'Hetlar Shohag',score:32,over:'2.0'},{batter:'Md Siyam Islam',score:32,over:'2.1'},{batter:'মোঃ আশিকুর রহমান তন্ময়',score:45,over:'3.0'},{batter:'Sayed Anwar Shanto',score:85,over:'4.4'}],
      bowlers: ['আরিফ জিয়াদ', 'Rakibul Islam', 'Asif Iqbal Khan', 'Raian Jabir', 'Shahriar Shovon'],
      batters: [
        { name: 'M R Shakil', runs: 16, balls: 6, fours: 1, sixes: 1, out: true },
        { name: 'Hetlar Shohag', runs: 16, balls: 6, fours: 1, sixes: 1, out: true },
        { name: 'Md Siyam Islam', runs: 0, balls: 1, fours: 0, sixes: 0, out: true },
        { name: 'মোঃ আশিকুর রহমান তন্ময়', runs: 13, balls: 5, fours: 2, sixes: 0, out: true },
        { name: 'Sayed Anwar Shanto', runs: 40, balls: 10, fours: 5, sixes: 3, out: true },
        { name: 'M R Shakil*', runs: 7, balls: 2, fours: 1, sixes: 0 },
      ],
    },
    {
      team: 'TEAM 7UP', total: 93, wickets: 4, overs: '4.5',
      bowlingFigures: [{name:'মোঃ আশিকুর রহমান তন্ময়',overs:'1.5',runs:27,wickets:2},{name:'Sayed Anwar Shanto',overs:'1.0',runs:16,wickets:1},{name:'Hetlar Shohag',overs:'1.0',runs:20,wickets:1},{name:'M R Shakil',overs:'1.0',runs:30,wickets:0}],
      fallOfWickets: [{batter:'Shahriar Shovon',score:0,over:'0.1'},{batter:'Raian Jabir',score:2,over:'0.3'},{batter:'আরিফ জিয়াদ',score:19,over:'1.4'},{batter:'Rakibul Islam',score:36,over:'2.4'}],
      bowlers: ['মোঃ আশিকুর রহমান তন্ময়', 'Sayed Anwar Shanto', 'Hetlar Shohag', 'M R Shakil', 'মোঃ আশিকুর রহমান তন্ময়'],
      batters: [
        { name: 'Shahriar Shovon', runs: 0, balls: 1, fours: 0, sixes: 0, out: true },
        { name: 'Raian Jabir', runs: 2, balls: 2, fours: 0, sixes: 0, out: true },
        { name: 'আরিফ জিয়াদ', runs: 17, balls: 7, fours: 0, sixes: 1, out: true },
        { name: 'Rakibul Islam', runs: 17, balls: 6, fours: 0, sixes: 2, out: true },
        { name: 'Asif Iqbal Khan*', runs: 57, balls: 13, fours: 5, sixes: 5 },
      ],
    },
  ],
};
