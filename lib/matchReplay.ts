export type ReplayBatter = {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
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
  total: number;
  wickets: number;
  overs: string;
  batters: ReplayBatter[];
  bowlers?: string[];
  bowlingFigures?: { name: string; overs: string; runs: number; wickets: number; remark?: string; hatTrick?: boolean }[];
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
  innings: [ReplayInnings, ReplayInnings];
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
  const target = inningsIndex === 1 && match.innings[0] ? match.innings[0].total + 1 : null;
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

  // Map penalty adjustments to specific end-of-over positions so FOW checkpoints reconcile cleanly
  const totalOversCount = Math.ceil(length / 6);
  const penaltyAtPos = new Map<number, ReplayPenalty[]>();
  const addPenAt = (posIdx: number, pen: ReplayPenalty) => {
    const clamped = Math.max(0, Math.min(length - 1, posIdx));
    const arr = penaltyAtPos.get(clamped) ?? [];
    arr.push(pen);
    penaltyAtPos.set(clamped, arr);
  };
  for (const pen of penalties) {
    if (pen.overIndex !== undefined && pen.overIndex >= 0 && pen.overIndex < totalOversCount) {
      addPenAt(Math.min(length - 1, (pen.overIndex + 1) * 6 - 1), pen);
    } else if (pen.runs !== 0) {
      // Unlocated penalty (e.g. "Extras (penalty): 5"): place at end of Over 2 (or last over if shorter)
      const fallbackOver = Math.min(totalOversCount - 1, 1);
      addPenAt(Math.min(length - 1, (fallbackOver + 1) * 6 - 1), pen);
    }
  }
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
      const r=credited(raw+n)-credited(raw), nr=br+r,nf=f+(n===4?1:0),ns=s+(n===6?1:0),nw=wk+(slot.wicket?1:0), no=ow+(slot.wicket?1:0), total=score+r+penDelta, nb=boundaries+(n===4||n===6?1:0);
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
      path.push({batter:batter.name,batterIndex:slot.i,runs:n,creditedRuns:r,wicket:slot.wicket,bowler:fullFigures?figures[oi].name:relaxed?'Bowler (unverified)':undefined});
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
      withPenalties.push(d);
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

export function buildReplayBalls(match: ReplayMatch): ReplayBall[] {
  const reconstructed = match.innings.map(inn => {
    if (inn.deliveries?.length) return null;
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
      score += teamRuns;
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
  inningsIndex: 0 | 1;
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
  return Math.max(parse(match.innings[0].overs), parse(match.innings[1].overs), 1);
}

export const oversString = (legalBalls: number) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

export function computeReplayState(
  match: ReplayMatch,
  balls: ReplayBall[],
  position: number,
  forceInnings?: 0 | 1,
): LiveState {
  const firstLength = balls.reduce((n, b) => n + (b.inningsIndex === 0 ? 1 : 0), 0);
  const idx: 0 | 1 = forceInnings ?? (position > firstLength ? 1 : 0);
  const inn = match.innings[idx];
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
  const chasing = idx === 1;
  const target = chasing ? match.innings[0].total + 1 : null;
  const ballsLeft = chasing ? Math.max(0, oversLimit(match) * 6 - legalBalls) : null;
  const need = target !== null ? Math.max(0, target - score) : null;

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
