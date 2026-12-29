import type { ReplayBatter, ReplayInnings, ReplayMatch } from './matchReplay';

/**
 * Reads the existing /api/matches item's plain-text summary.
 * Supports both limited-overs two-innings matches (ODI/T20/T10) and
 * Official Test matches (1–4 innings, Day 1–5 Stumps, declared `d`, `0s` dot balls,
 * integer overs, Maidens, Follow-on, and progressive Penalties).
 * Never requests Facebook and never substitutes another match's scores.
 */
export function summaryToReplay(match: {
  id: number | string;
  title: string;
  summary: string;
  date?: string;
  format?: string;
  matchLink?: string;
  facebookLink?: string;
  facebookUrl?: string;
  link?: string;
  url?: string;
  matchNumber?: string | number;
  season?: string;
  seriesTitle?: string;
}): ReplayMatch | null {
  if (!match.summary?.trim()) return null;
  const rawNormalized = match.summary
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/😎/g, '8)')
    .replace(/\\([*~=\-])/g, '$1');

  const lines = rawNormalized
    .split('\n')
    .map(line => line.replace(/\*\*/g, '').replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, '').trim());

  const fullText = lines.join('\n');
  const isTest =
    /\btest\b/i.test(match.format || '') ||
    /\btest\b/i.test(match.title || '') ||
    /(?:^|\n)\s*format\s*[:：]\s*[^\n]*\btest\b/i.test(fullText) ||
    /\bday\s*\d+\s*stumps\b/i.test(fullText) ||
    /(?:^|\n)\s*stumps\s*[:：]/i.test(fullText) ||
    /\bfollow[\s-]*on\b/i.test(fullText) ||
    /\b(?:3rd|4th|third|fourth)\s+innings\b/i.test(fullText);

  const scorePattern = /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*(\d{1,2})\s*(d|dec(?:lared)?)?\s*\(\s*(\d{1,3}(?:\.\d)?)\s*(?:ov(?:ers?)?\.?)?\s*\)\s*(d|dec(?:lared)?)?/i;
  const batterPattern = /^(.+?)\s+(\d{1,3})\s*\(\s*(\d{1,3})\s*\)\s+(\d{1,2})\s+(\d{1,2})(?:\s+(\d{1,3}))?\s*$/;
  // Supports both 4-column (Bowler O M R W) and 3-column (Bowler O R W) bowling tables
  const bowlingPattern4 = /^(.+?)\s+(\d{1,2}(?:\.\d)?)\s+(\d{1,2})\s+(\d{1,3})\s+(\d{1,2})((?:\s*(?:[-–—]\s*)?\([^)]*\))*)\s*[^\p{L}\p{N}]*$/u;
  const bowlingPattern = /^(.+?)\s+(\d{1,2}(?:\.\d)?)\s+(\d{1,3})\s+(\d{1,2})((?:\s*(?:[-–—]\s*)?\([^)]*\))*)\s*[^\p{L}\p{N}]*$/u;

  const normalizeOvers = (ov: string) => (ov.includes('.') ? ov : `${ov}.0`);

  const warnings: string[] = [];
  const innings: ReplayInnings[] = [];
  const specialPerformers: { label: string; text: string }[] = [];
  let current: ReplayInnings | null = null;
  const missing = new Set<ReplayBatter>();
  let section: 'batting' | 'bowling' | 'oversBowled' | 'maidens' | 'fow' | 'special' | 'penalty' | 'other' = 'other';
  const matchPenalties: { inningsIndex?: number; overIndex?: number; runs: number; reason: string }[] = [];
  let nextFollowOn = false;

  for (const line of lines) {
    if (!line || /^[-=\s]+$/.test(line)) continue;
    if (/^(?:opening|stumps|day\s*\d+\s*stumps|day\s*\d+\s*[·•\-–:])\b/i.test(line)) {
      section = 'other';
      continue;
    }
    if (/\bfollow[\s-]*on\b/i.test(line) && !scorePattern.test(line)) {
      nextFollowOn = true;
      continue;
    }
    const score = line.match(scorePattern);
    if (score && !/^(?:total|opening|stumps|day\s*\d+)\b/i.test(score[1].trim())) {
      const maxInn = isTest ? 4 : 2;
      if (innings.length >= maxInn) break;
      const declared = !!(score[4] || score[6]);
      current = {
        team: score[1].trim(),
        total: Number(score[2]),
        wickets: Number(score[3]),
        overs: normalizeOvers(score[5]),
        declared: declared || undefined,
        followOn: nextFollowOn || undefined,
        batters: [],
        bowlers: [],
        bowlingFigures: [],
        overBowlers: {},
        maidens: [],
        penalties: [],
        extras: 0,
        fallOfWickets: [],
      };
      nextFollowOn = false;
      innings.push(current);
      section = 'batting';
      continue;
    }
    if (/^special\s*performers?\s*:?/i.test(line)) {
      section = 'special';
      const inline = line.replace(/^special\s*performers?\s*:?\s*/i, '').trim();
      if (inline) specialPerformers.push({ label: 'Special', text: inline });
      continue;
    }
    if (section === 'special') {
      if (/^(?:thanks|results?|mom|cpom|target|toss|stumps|day\s*\d+|[1-4](?:st|nd|rd|th)\s+innings|>{2,}|={3,})/i.test(line)) {
        section = 'other';
      } else {
        const sp = line.match(/^([^:]{2,36}):\s*(.+)$/);
        if (sp) specialPerformers.push({ label: sp[1].trim(), text: sp[2].trim() });
        else if (/\p{L}/u.test(line)) specialPerformers.push({ label: 'Special', text: line });
        continue;
      }
    }
    if (!current) continue;
    if (/^bowler\b/i.test(line)) { section = 'bowling'; continue; }
    if (/^batter\b|^batsman\b/i.test(line)) { section = 'batting'; continue; }
    if (/^maidens?\s*:?/i.test(line)) {
      section = 'maidens';
      const inline = line.replace(/^maidens?\s*:?\s*/i, '').trim();
      if (inline) {
        const mm = inline.match(/^(.+?)\s*[:\-–]\s*(\d+)\s*$/);
        if (mm) current.maidens!.push({ name: mm[1].trim(), count: Number(mm[2]) });
      }
      continue;
    }
    if (/^overs?\s*bowled\s*:?/i.test(line)) {
      section = 'oversBowled';
      const inline = line.replace(/^overs?\s*bowled\s*:?\s*/i, '').trim();
      if (inline && current.overBowlers) {
        for (const m of inline.matchAll(/([^,()]+?)\s*\(([^)]+)\)/g)) {
          const bName = m[1].trim();
          const nums = m[2].split(/[\s,]+/).map(Number).filter(n => Number.isInteger(n) && n >= 1);
          for (const n of nums) current.overBowlers[n - 1] = bName;
        }
      }
      continue;
    }
    if (/^(?:fall of wickets|fow)\b/i.test(line)) { section = 'fow'; continue; }
    const extrasPen = line.match(/^extras?\s*(?:\(([^)]*)\))?\s*[:\-–]\s*([+-]?\d+)/i);
    if (extrasPen && current) {
      const val = Number(extrasPen[2]);
      if (Number.isFinite(val) && val !== 0) {
        current.penalties!.push({ runs: val, reason: (extrasPen[1] || 'Penalty').trim() });
        current.extras = (current.extras ?? 0) + val;
      }
      continue;
    }
    if (/^penalt(?:y|ies)\s*:?/i.test(line)) {
      section = 'penalty';
      continue;
    }
    if (/\b(?:lead|trail)s?\s+by\s+\d+\s+runs?\b/i.test(line) || /^scores?\s+level\b/i.test(line)) {
      continue;
    }
    if (/^(?:notes?|remarks?|extras?|target|results?|mom|cpom|thanks|toss|stumps|day\s*\d+|[1-4](?:st|nd|rd|th)\s+innings)\b/i.test(line)) {
      section = 'other';
      continue;
    }
    if (section === 'penalty') {
      const runsMatch =
        line.match(/\(\s*([+-]\s*\d+)(?!\s*(?:st|nd|rd|th)\b)/i) ??
        line.match(/(?:^|[\s(:])([+-]\s*\d+)(?!\s*(?:st|nd|rd|th)\b)\s*(?:runs?|pts?|to\b|for\b|penalt|add|bonus|deduct|minus|plus|\)|$)/i) ??
        line.match(/([+-]\d+)(?!\s*(?:st|nd|rd|th)\b)/i);
      if (runsMatch) {
        const val = Number(runsMatch[1].replace(/\s+/g, ''));
        const innMatch = line.match(/\b(1st|2nd|3rd|4th|first|second|third|fourth)\s*innings\b/i);
        const innIdx = innMatch
          ? (/^(?:1st|first)$/i.test(innMatch[1]) ? 0 : /^(?:2nd|second)$/i.test(innMatch[1]) ? 1 : /^(?:3rd|third)$/i.test(innMatch[1]) ? 2 : 3)
          : (innings.length > 0 ? innings.length - 1 : undefined);
        const ovMatch = line.match(/\b(\d+)(?:st|nd|rd|th)?\s*over\b/i);
        const overIndex = ovMatch ? Math.max(0, Number(ovMatch[1]) - 1) : undefined;
        matchPenalties.push({ inningsIndex: innIdx, overIndex, runs: val, reason: line });
      }
      continue;
    }
    if (/^total\s*:/i.test(line) || /^total\s+\d+\s*\//i.test(line)) {
      section = 'other'; continue;
    }
    if (section === 'batting') {
      const incomplete = line.match(/^(.+?)\s+(\d{1,3})\s*\(\s*\)?\s*(\d{1,2})\s+(\d{1,2})$/);
      const row = line.match(batterPattern) ?? (incomplete ? [line, incomplete[1], incomplete[2], '0', incomplete[3], incomplete[4], undefined] : null);
      if (!row) { warnings.push(`Unparsed batting line: ${line}`); continue; }
      const name = row[1].trim();
      const runs = Number(row[2]);
      const balls = Number(row[3]);
      const fours = Number(row[4]);
      const sixes = Number(row[5]);
      const dots = row[6] !== undefined && row[6] !== '' ? Number(row[6]) : undefined;
      if (!name) continue;
      if (!incomplete && balls < fours + sixes) warnings.push(`${current.team}: boundary count exceeds balls for ${name}`);
      const batter: ReplayBatter = {
        name: name.replace(/\*$/, '').trim(),
        runs,
        balls,
        fours,
        sixes,
        ...(dots !== undefined && Number.isFinite(dots) ? { dots } : {}),
        out: !name.endsWith('*'),
      };
      current.batters.push(batter);
      if (incomplete) missing.add(batter);
    } else if (section === 'bowling') {
      const row4 = line.match(bowlingPattern4);
      const row3 = row4 ? null : line.match(bowlingPattern);
      if (!row4 && !row3) warnings.push(`Unparsed bowling line: ${line}`);
      if (row4 || row3) {
        const bName = (row4 ? row4[1] : row3![1]).trim();
        const bOvers = normalizeOvers(row4 ? row4[2] : row3![2]);
        const bMaidens = row4 ? Number(row4[3]) : 0;
        const bRuns = Number(row4 ? row4[4] : row3![3]);
        const bWickets = Number(row4 ? row4[5] : row3![4]);
        const rawRemarkStr = (row4 ? row4[6] : row3![5]) || '';
        const rawTags = Array.from(rawRemarkStr.matchAll(/\(([^)]*)\)/g))
          .flatMap(m => m[1].split(/[,;|/]+/))
          .map(t => t.trim())
          .filter(Boolean);
        const hatTrick = rawTags.some(t => /^(?:h|hat[\s-]*trick)$/i.test(t));
        const cleanTags = rawTags.map(t => (/^(?:h|hat[\s-]*trick)$/i.test(t) ? 'H' : t));
        const remark = cleanTags.length ? cleanTags.join(' · ') : undefined;
        current.bowlers!.push(bName);
        current.bowlingFigures!.push({
          name: bName,
          overs: bOvers,
          ...(row4 ? { maidens: bMaidens } : {}),
          runs: bRuns,
          wickets: bWickets,
          remark,
          hatTrick,
        });
        if (bMaidens > 0 && current.maidens && !current.maidens.some(m => m.name.toLowerCase() === bName.toLowerCase())) {
          current.maidens.push({ name: bName, count: bMaidens });
        }
      }
    } else if (section === 'oversBowled') {
      if (current.overBowlers) {
        for (const m of line.matchAll(/([^,()]+?)\s*\(([^)]+)\)/g)) {
          const bName = m[1].trim();
          const nums = m[2].split(/[\s,]+/).map(Number).filter(n => Number.isInteger(n) && n >= 1);
          for (const n of nums) current.overBowlers[n - 1] = bName;
        }
      }
    } else if (section === 'maidens') {
      const mm = line.match(/^(.+?)\s*[:\-–]\s*(\d+)\s*$/);
      if (mm) {
        current.maidens!.push({ name: mm[1].trim(), count: Number(mm[2]) });
      }
    } else if (section === 'fow') {
      const f = line.match(/^\*?\s*(?:\d+)\s*[-–]\s*(\d+)\s*\((.+?),\s*(\d+(?:\.\d)?)\s*(?:ov(?:ers?)?\.?)?\)/i);
      if (!f) warnings.push(`Unparsed FOW line: ${line}`);
      if (f) current.fallOfWickets!.push({ score: Number(f[1]), batter: f[2].trim(), over: normalizeOvers(f[3]) });
    }
  }

  if (isTest) {
    if (innings.length < 1 || innings.length > 4) return null;
  } else if (innings.length !== 2) {
    return null;
  }

  for (const p of matchPenalties) {
    const targetInn = innings[p.inningsIndex ?? innings.length - 1];
    if (targetInn) {
      targetInn.penalties = targetInn.penalties ?? [];
      targetInn.penalties.push({ overIndex: p.overIndex, runs: p.runs, reason: p.reason });
      targetInn.extras = (targetInn.extras ?? 0) + p.runs;
    }
  }

  if (specialPerformers.length) {
    const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    for (const sp of specialPerformers) {
      if (/hat[\s-]*trick/i.test(sp.label)) {
        const spNorm = fold(sp.text);
        for (const inn of innings) {
          for (const f of inn.bowlingFigures ?? []) {
            const bNorm = fold(f.name);
            if (bNorm && spNorm.includes(bNorm) && !f.hatTrick) {
              f.hatTrick = true;
              f.remark = f.remark ? `H · ${f.remark}` : 'H';
            }
          }
        }
      }
    }
  }

  for (const inn of innings) {
    if (!inn.team || !inn.batters.length || inn.wickets > 11 || inn.wickets < 0) return null;
    const unknown = inn.batters.filter(b => missing.has(b));
    const [o, b] = inn.overs.split('.').map(Number);
    if (unknown.length) {
      let remaining = o * 6 + b - inn.batters.reduce((sum, x) => sum + x.balls, 0);
      for (const x of unknown) {
        x.balls = x.fours + x.sixes + Math.ceil(Math.max(0, x.runs - x.fours * 4 - x.sixes * 6) / 3);
        remaining -= x.balls;
      }
      if (remaining < 0) return null;
      unknown[unknown.length - 1].balls += remaining;
    }
    const runs = inn.batters.reduce((sum, batter) => sum + batter.runs, 0);
    const balls = inn.batters.reduce((sum, batter) => sum + batter.balls, 0);
    const netExtras = inn.extras ?? 0;
    const extrasTag = netExtras !== 0 ? ` + extras (${netExtras >= 0 ? `+${netExtras}` : netExtras}) = ${runs + netExtras}` : '';
    if (runs + netExtras !== inn.total) warnings.push(`${inn.team}: batting runs ${runs}${extrasTag}, recorded ${inn.total}`);
    const figs = inn.bowlingFigures ?? [];
    const sum = (key: 'runs' | 'wickets') => figs.reduce((n, f) => n + f[key], 0);
    const legal = figs.reduce((n, f) => {
      const [a, c = 0] = f.overs.split('.').map(Number);
      return n + (a || 0) * 6 + (c || 0);
    }, 0);
    if (sum('runs') + netExtras !== inn.total || sum('wickets') !== inn.wickets || legal !== o * 6 + b) {
      warnings.push(
        netExtras !== 0
          ? `${inn.team}: bowling totals (${sum('runs')}/${sum('wickets')}, ${legal} balls) + extras (${netExtras >= 0 ? `+${netExtras}` : netExtras}) differ from recorded innings (${inn.total}/${inn.wickets}, ${o * 6 + b} balls)`
          : `${inn.team}: bowling totals differ from recorded innings`,
      );
    }
    if (inn.fallOfWickets?.length !== inn.wickets) warnings.push(`${inn.team}: FOW count differs`);
    if (balls !== o * 6 + b) warnings.push(`${inn.team}: batting balls differ from recorded overs`);
    const [wholeOvers, extraBalls] = inn.overs.split('.').map(Number);
    if (extraBalls > 5 || balls > wholeOvers * 6 + extraBalls + 8) return null;
  }

  const result = fullText.match(/(?:RESULTS?|MATCH RESULT)\s*(?:~>|:|\-)?\s*([^\n]+)/i)?.[1]?.trim();
  const venue = fullText.match(/Venue\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const meta = (label: string) => {
    const found = fullText.split('\n').find(line => line.toLowerCase().includes(label.toLowerCase() + ':'));
    return found?.split(':').slice(1).join(':').trim();
  };
  const awards = (label: string) => {
    const line = fullText.split('\n').find(item => new RegExp(`(?:^|\\s)${label}\\s*:`, 'i').test(item));
    if (!line) return undefined;
    const value = line.slice(line.indexOf(':') + 1).trim();
    const name = value.replace(/\s*\(\s*Impact\s*:\s*[^)]+\)/i, '').trim();
    const impact = value.match(/Impact\s*:\s*([\d,.]+\s*(?:pts|points)?)/i)?.[1]?.trim();
    return name ? { name, impact } : undefined;
  };

  const squads: Record<string, string[]> = {};
  let activeSquad: string | null = null;
  for (const line of rawNormalized.split('\n')) {
    const heading = line.match(/(?:💥\s*)?(.+?)\s+SQUAD\s*:/i);
    if (heading) {
      activeSquad = heading[1].replace(/[💥♦️]/g, '').trim().toUpperCase();
      squads[activeSquad] = [];
      continue;
    }
    if (activeSquad && /(?:MATCH INFO|1ST INNINGS|TOSS|2ND INNINGS|3RD INNINGS|4TH INNINGS|OPENING\s*:)/i.test(line)) {
      activeSquad = null;
    }
    if (activeSquad) {
      const name = line.replace(/^\s*\d+[.)]\s*/, '').trim();
      if (name && /\p{L}/u.test(name) && !/[:=]/.test(name)) squads[activeSquad].push(name.trim());
    }
  }

  const normKey = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const teamA = innings[0].team;
  let teamB = innings.map(i => i.team).find(t => normKey(t) !== normKey(teamA));
  if (!teamB) teamB = Object.keys(squads).find(k => normKey(k) !== normKey(teamA));
  if (!teamB) {
    const vsM = match.title.match(/^(.+?)\s+vs\.?\s+(.+)$/i);
    if (vsM) {
      if (normKey(vsM[1]) !== normKey(teamA)) teamB = vsM[1].trim();
      else if (normKey(vsM[2]) !== normKey(teamA)) teamB = vsM[2].trim();
    }
  }
  const teams: [string, string] = [teamA, teamB || 'OPPOSITION'];
  for (const inn of innings) {
    inn.bowlingTeam = normKey(inn.team) === normKey(teams[0]) ? teams[1] : teams[0];
  }

  const toss = fullText.split('\n').filter(line => /\btoss\b/i.test(line)).find(line => /\b(?:won|winner|win|elected|chose|opted)\b/i.test(line))
    || fullText.split('\n').find(line => /^toss\s*[:~>–-]/i.test(line));
  const fb = (value?: string) => {
    if (typeof value !== 'string') return undefined;
    const candidate = value.match(/https?:\/\/(?:[\w-]+\.)?(?:facebook\.com|fb\.com|fb\.watch)\/[^\s<>]+/i)?.[0];
    if (!candidate) return undefined;
    try { const u = new URL(candidate); return /^(?:[\w-]+\.)?(?:facebook\.com|fb\.com|fb\.watch)$/i.test(u.hostname) ? u.href : undefined; } catch { return undefined; }
  };

  const heading = lines.find(l => /\b(?:series|tournament|cup|special match)\b/i.test(l) && !/^(?:format|venue|result)/i.test(l));
  const season = match.season || fullText.match(/\bseason\s*[: -]?\s*(\d+)/i)?.[1] || match.title.match(/\bseason\s*[: -]?\s*(\d+)/i)?.[1];
  const matchNumber = match.matchNumber != null
    ? String(match.matchNumber)
    : fullText.match(/\bmatch\s*(?:no\.?|number|#)\s*[: -]?\s*(\d+[^\n]*)/i)?.[1]?.trim()
      || fullText.match(/\bmatch\s+(\d+)\b/i)?.[1]
      || match.title.match(/\bmatch\s*(?:no\.?|number|#)?\s*[: -]?\s*(\d+)/i)?.[1];

  const maxDays = Number(fullText.match(/(\d+)\s*days?\b/i)?.[1]) || (isTest ? 5 : undefined);
  const oversPerDay = Number(fullText.match(/(\d+)\s*overs?\s*\/\s*day/i)?.[1]) || (isTest ? 20 : undefined);
  const dayStumpsLine = lines.find(l => /^day\s*\d+\s*stumps\b/i.test(l));
  const stumpsText = lines.find(l => /^stumps\s*[:：]\s*\S/i.test(l) && !/\b(?:am|pm|bst)\b/i.test(l))?.replace(/^stumps\s*[:：]\s*/i, '').trim();
  const daySummaries = lines.filter(l => /^day\s*\d+\s*[·•]\s*/i.test(l));
  const daySummary = daySummaries.length ? daySummaries[daySummaries.length - 1] : undefined;
  const leadTrailLines = lines.filter(l => /\b(?:lead|trail)s?\s+by\s+\d+\s+runs?\b/i.test(l) || /^scores?\s+level\b/i.test(l));
  const leadTrailText = leadTrailLines.length ? leadTrailLines[leadTrailLines.length - 1].trim() : undefined;
  const dayNumMatch =
    (dayStumpsLine || daySummary || match.title || '').match(/\bday\s*(\d+)\b/i)
    ?? fullText.match(/\bday\s*(\d+)\s*start\s*time\b/i);
  const currentDay = dayNumMatch ? Number(dayNumMatch[1]) : (isTest ? 1 : undefined);
  const status = !result && isTest
    ? (dayStumpsLine || (currentDay ? `DAY ${currentDay} STUMPS` : 'IN PROGRESS'))
    : (result ? 'COMPLETE' : undefined);

  const dayStartTime = fullText.match(/Day\s*\d+\s*Start\s*Time\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const dayStumpsTime = lines.find(l => /^stumps\s*[:：].*\b(?:am|pm|bst)\b/i.test(l))?.replace(/^stumps\s*[:：]\s*/i, '').trim();
  const dateFromStart = dayStartTime?.match(/(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/)?.[1];

  return {
    matchLink: [match.matchLink, match.facebookLink, match.facebookUrl, match.link, match.url, meta('Match Link')].map(fb).find(Boolean),
    matchNumber,
    season,
    seriesTitle: match.seriesTitle || heading?.replace(/\s*[•·\-–]\s*match\s*\d+.*$/i, '').replace(/[^\p{L}\p{N})]+$/u, '').replace(/\s*\(?season\s*\d+\)?/i, '').trim(),
    toss: toss?.trim(),
    id: String(match.id),
    title: match.title,
    date: fullText.match(/(?:^|\n)\s*(?:🗓️\s*)?Date\s*:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i)?.[1] || dateFromStart || match.date,
    venue,
    result,
    squads,
    teams,
    isTest: isTest || undefined,
    status,
    currentDay,
    maxDays,
    oversPerDay,
    stumpsText,
    daySummary,
    daySummaries: daySummaries.length ? daySummaries : undefined,
    leadTrailText,
    followOn: innings.some(i => i.followOn) || undefined,
    mom: awards('MOM'),
    cpom: awards('CPOM'),
    specialPerformers: specialPerformers.length ? specialPerformers : undefined,
    warnings,
    powerplay: isTest ? undefined : lines.find(line => /\b(?:power\s*play|super\s*pp|spp|pp)\b/i.test(line) && /\d+(?:st|nd|rd|th)\s+over/i.test(line)),
    maxWickets: Number(fullText.match(/(\d+)\s*wickets\b/i)?.[1]) || (isTest ? 11 : undefined),
    format: meta('Format') || (isTest ? 'Official Test' : undefined),
    maxOvers: Number(fullText.match(/(\d+)\s*overs?\s*&/i)?.[1]) || (isTest && oversPerDay ? oversPerDay : undefined),
    winner: result?.match(/^(.+?)\s+won\b/i)?.[1],
    inferredBalls: missing.size > 0,
    startTime: meta('Start Time') || dayStartTime,
    endTime: meta('Closing Time') || dayStumpsTime,
    duration: meta('Match Duration'),
    innings,
  };
}
