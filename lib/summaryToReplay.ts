import type { ReplayBatter, ReplayInnings, ReplayMatch } from './matchReplay';

/**
 * Reads the existing /api/matches item's plain-text summary.
 * It never requests Facebook and never substitutes another match's scores.
 * Returns null if a safe, recognizable two-innings scorecard is unavailable.
 */
export function summaryToReplay(match: {
  id: number | string;
  title: string;
  summary: string;
  date?: string;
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
  const lines = match.summary
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/😎/g, '8)')
    .replace(/\\([*~=\-])/g, '$1')
    .split('\n')
    .map(line => line.replace(/\*\*/g, '').replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, '').trim());

  // A score line must unambiguously specify a TEAM, runs, wickets and overs.
  // Examples: TEAM MOJO: 92/5 (5.0 Ov) or TEAM 7UP - 93/4 (4.5 overs).
  const scorePattern = /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*(\d{1,2})\s*\(\s*(\d{1,2}\.\d)\s*(?:ov(?:ers?)?\.?)?\s*\)/i;
  // Example: Asif Iqbal Khan* 57 (13) 5 5
  const batterPattern = /^(.+?)\s+(\d{1,3})\s*\(\s*(\d{1,3})\s*\)\s+(\d{1,2})\s+(\d{1,2})\s*$/;
  // Example bowling line: আরিফ জিয়াদ 1.0 16 1 or Md Siyam Islam 1.0 16 3 (H) (bat pp)
  const bowlingPattern = /^(.+?)\s+(\d{1,2}\.\d)\s+(\d{1,3})\s+(\d{1,2})((?:\s*(?:[-–—]\s*)?\([^)]*\))*)\s*[^\p{L}\p{N}]*$/u;
  const warnings: string[] = [];
  const innings: ReplayInnings[] = [];
  const specialPerformers: { label: string; text: string }[] = [];
  let current: ReplayInnings | null = null;
  const missing = new Set<ReplayBatter>();
  let section: 'batting' | 'bowling' | 'maidens' | 'fow' | 'special' | 'penalty' | 'other' = 'other';
  const matchPenalties: { inningsIndex?: number; overIndex?: number; runs: number; reason: string }[] = [];

  for (const line of lines) {
    if (!line || /^[-=\s]+$/.test(line)) continue;
    const score = line.match(scorePattern);
    if (score && !/^total\b/i.test(score[1])) {
      if (innings.length >= 2) break;
      current = {
        team: score[1].trim(),
        total: Number(score[2]),
        wickets: Number(score[3]),
        overs: score[4],
        batters: [],
        bowlers: [], bowlingFigures: [], maidens: [], penalties: [], extras: 0, fallOfWickets: [],
      };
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
      if (/^(?:thanks|results?|mom|cpom|target|toss|[12](?:st|nd)\s+innings|>{2,}|={3,})/i.test(line)) {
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
    if (/^(?:notes?|remarks?|extras?|target|results?|mom|cpom|thanks|toss|[12](?:st|nd) innings)\b/i.test(line)) {
      section = 'other';
      continue;
    }
    if (section === 'penalty') {
      // Avoid matching "Name - 2nd Innings" as "-2"; prefer parenthesized (+/-N) or non-ordinal signed numbers
      const runsMatch =
        line.match(/\(\s*([+-]\s*\d+)(?!\s*(?:st|nd|rd|th)\b)/i) ??
        line.match(/(?:^|[\s(:])([+-]\s*\d+)(?!\s*(?:st|nd|rd|th)\b)\s*(?:runs?|pts?|to\b|for\b|penalt|add|bonus|deduct|minus|plus|\)|$)/i) ??
        line.match(/([+-]\d+)(?!\s*(?:st|nd|rd|th)\b)/i);
      if (runsMatch) {
        const val = Number(runsMatch[1].replace(/\s+/g, ''));
        const innMatch = line.match(/\b(1st|2nd|first|second)\s*innings\b/i);
        const innIdx = innMatch ? (/^(?:1st|first)$/i.test(innMatch[1]) ? 0 : 1) : (innings.length > 0 ? innings.length - 1 : undefined);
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
      const row = line.match(batterPattern) ?? (incomplete ? [line, incomplete[1], incomplete[2], '0', incomplete[3], incomplete[4]] : null);
      if (!row) { warnings.push(`Unparsed batting line: ${line}`); continue; }
      const name = row[1].trim();
      const runs = Number(row[2]);
      const balls = Number(row[3]);
      const fours = Number(row[4]);
      const sixes = Number(row[5]);
      if (!name) continue;
      if (!incomplete && balls < fours + sixes) warnings.push(`${current.team}: boundary count exceeds balls for ${name}`);
      const batter: ReplayBatter = {
        name: name.replace(/\*$/, '').trim(), runs, balls, fours, sixes,
        out: !name.endsWith('*'),
      };
      current.batters.push(batter);
      if (incomplete) missing.add(batter);
    } else if (section === 'bowling') {
      const row = line.match(bowlingPattern);
      if (!row) warnings.push(`Unparsed bowling line: ${line}`);
      if (row) {
        const rawTags = Array.from((row[5] || '').matchAll(/\(([^)]*)\)/g))
          .flatMap(m => m[1].split(/[,;|/]+/))
          .map(t => t.trim())
          .filter(Boolean);
        const hatTrick = rawTags.some(t => /^(?:h|hat[\s-]*trick)$/i.test(t));
        const cleanTags = rawTags.map(t => (/^(?:h|hat[\s-]*trick)$/i.test(t) ? 'H' : t));
        const remark = cleanTags.length ? cleanTags.join(' · ') : undefined;
        current.bowlers!.push(row[1].trim());
        current.bowlingFigures!.push({ name: row[1].trim(), overs: row[2], runs: Number(row[3]), wickets: Number(row[4]), remark, hatTrick });
      }
    } else if (section === 'maidens') {
      const mm = line.match(/^(.+?)\s*[:\-–]\s*(\d+)\s*$/);
      if (mm) {
        current.maidens!.push({ name: mm[1].trim(), count: Number(mm[2]) });
      }
    } else if (section === 'fow') {
      const f = line.match(/^\*?\s*(?:\d+)\s*[-–]\s*(\d+)\s*\((.+?),\s*(\d+\.\d)\s*(?:ov(?:ers?)?\.?)?\)/i);
      if (!f) warnings.push(`Unparsed FOW line: ${line}`);
      if (f) current.fallOfWickets!.push({score:Number(f[1]), batter:f[2].trim(), over:f[3]});
    }
  }

  if (innings.length !== 2) return null;
  for (const p of matchPenalties) {
    const targetInn = innings[p.inningsIndex ?? 1];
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
      let remaining = o*6+b-inn.batters.reduce((sum,x)=>sum+x.balls,0);
      for (const x of unknown) { x.balls = x.fours+x.sixes+Math.ceil(Math.max(0,x.runs-x.fours*4-x.sixes*6)/3); remaining -= x.balls; }
      if (remaining < 0) return null;
      unknown[unknown.length-1].balls += remaining;
    }
    const runs = inn.batters.reduce((sum, batter) => sum + batter.runs, 0);
    const balls = inn.batters.reduce((sum, batter) => sum + batter.balls, 0);
    // Require sufficiently complete aggregates; some innings contain extras.
    // Reject unsupported/inconsistent text rather than show another match's data.
    const netExtras = inn.extras ?? 0;
    const extrasTag = netExtras !== 0 ? ` + extras (${netExtras >= 0 ? `+${netExtras}` : netExtras}) = ${runs + netExtras}` : '';
    if (runs + netExtras !== inn.total) warnings.push(`${inn.team}: batting runs ${runs}${extrasTag}, recorded ${inn.total}`);
    const figs = inn.bowlingFigures ?? [];
    const sum = (key: 'runs' | 'wickets') => figs.reduce((n, f) => n + f[key], 0);
    const legal = figs.reduce((n,f)=>{const [a,b]=f.overs.split('.').map(Number);return n+a*6+b;},0);
    if (sum('runs') + netExtras !== inn.total || sum('wickets') !== inn.wickets || legal !== o*6+b) {
      warnings.push(
        netExtras !== 0
          ? `${inn.team}: bowling totals (${sum('runs')}/${sum('wickets')}, ${legal} balls) + extras (${netExtras >= 0 ? `+${netExtras}` : netExtras}) differ from recorded innings (${inn.total}/${inn.wickets}, ${o*6+b} balls)`
          : `${inn.team}: bowling totals differ from recorded innings`
      );
    }
    if (inn.fallOfWickets?.length !== inn.wickets) warnings.push(`${inn.team}: FOW count differs`);
    if (balls !== o*6+b) warnings.push(`${inn.team}: batting balls differ from recorded overs`);
    const [wholeOvers, extraBalls] = inn.overs.split('.').map(Number);
    if (extraBalls > 5 || balls > wholeOvers * 6 + extraBalls + 8) return null;
  }

  const result = lines.join('\n').match(/(?:RESULTS?|MATCH RESULT)\s*(?:~>|:|\-)?\s*([^\n]+)/i)?.[1]?.trim();
  const venue = lines.join('\n').match(/Venue\s*:\s*([^\n]+)/i)?.[1]?.trim();
  const text = lines.join('\n');
  const meta = (label: string) => {
    const found = text.split('\n').find(line => line.toLowerCase().includes(label.toLowerCase() + ':'));
    return found?.split(':').slice(1).join(':').trim();
  };
  const awards = (label: string) => {
    const line = text.split('\n').find(item => new RegExp(`(?:^|\\s)${label}\\s*:`, 'i').test(item));
    if (!line) return undefined;
    const value = line.slice(line.indexOf(':') + 1).trim();
    const name = value.replace(/\s*\(\s*Impact\s*:\s*[^)]+\)/i, '').trim();
    const impact = value.match(/Impact\s*:\s*([\d,.]+\s*(?:pts|points)?)/i)?.[1]?.trim();
    return name ? { name, impact } : undefined;
  };
  const squads: Record<string, string[]> = {};
  let activeSquad: string | null = null;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const heading = line.match(/(?:💥\s*)?(.+?)\s+SQUAD\s*:/i);
    if (heading) {
      activeSquad = heading[1].replace(/[💥♦️]/g, '').trim().toUpperCase();
      squads[activeSquad] = [];
      continue;
    }
    if (activeSquad && /(?:MATCH INFO|1ST INNINGS|TOSS|2ND INNINGS)/i.test(line)) activeSquad = null;
    if (activeSquad) {
      const name = line.replace(/^\s*\d+[.)]\s*/, '').trim();
      if (name && /\p{L}/u.test(name) && !/[:=]/.test(name)) squads[activeSquad].push(name.trim());
    }
  }
  // Preserve the recorded toss statement for the broadcast; never guess a winner.
  const toss = text.split('\n').filter(line => /\btoss\b/i.test(line)).find(line => /\b(?:won|winner|win|elected|chose|opted)\b/i.test(line))
    || text.split('\n').find(line => /^toss\s*[:~>–-]/i.test(line));
  const fb = (value?: string) => {
    if (typeof value !== 'string') return undefined;
    const candidate = value.match(/https?:\/\/(?:[\w-]+\.)?(?:facebook\.com|fb\.com|fb\.watch)\/[^\s<>]+/i)?.[0];
    if (!candidate) return undefined;
    try { const u = new URL(candidate); return /^(?:[\w-]+\.)?(?:facebook\.com|fb\.com|fb\.watch)$/i.test(u.hostname) ? u.href : undefined; } catch { return undefined; }
  };
  const heading = lines.find(l => /\b(?:series|tournament|cup|special match)\b/i.test(l) && !/^(?:format|venue|result)/i.test(l));
  const season = match.season || text.match(/\bseason\s*[: -]?\s*(\d+)/i)?.[1] || match.title.match(/\bseason\s*[: -]?\s*(\d+)/i)?.[1];
  const matchNumber = match.matchNumber != null ? String(match.matchNumber) : text.match(/\bmatch\s*(?:no\.?|number|#)\s*[: -]?\s*(\d+[^\n]*)/i)?.[1]?.trim() || text.match(/\bmatch\s+(\d+)\b/i)?.[1] || match.title.match(/\bmatch\s*(?:no\.?|number|#)?\s*[: -]?\s*(\d+)/i)?.[1];
  return {
    matchLink: [match.matchLink, match.facebookLink, match.facebookUrl, match.link, match.url, meta('Match Link')].map(fb).find(Boolean),
    matchNumber, season, seriesTitle: match.seriesTitle || heading?.replace(/\s*[•·\-–]\s*match\s*\d+.*$/i,'').replace(/[^\p{L}\p{N})]+$/u,'').replace(/\s*\(?season\s*\d+\)?/i,'').trim(),
    toss: toss?.trim(),
    id: String(match.id),
    title: match.title,
    date: text.match(/(?:^|\n)\s*(?:🗓️\s*)?Date\s*:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i)?.[1] || match.date,
    venue,
    result,
    squads,
    mom: awards('MOM'),
    cpom: awards('CPOM'),
    specialPerformers: specialPerformers.length ? specialPerformers : undefined,
    warnings,
    powerplay: lines.find(line => /\b(?:power\s*play|super\s*pp|spp|pp)\b/i.test(line) && /\d+(?:st|nd|rd|th)\s+over/i.test(line)),
    maxWickets: Number(text.match(/(\d+)\s*wickets\b/i)?.[1]) || undefined,
    format: meta('Format'),
    maxOvers: Number(text.match(/(\d+)\s*overs?\s*&/i)?.[1]) || undefined,
    winner: result?.match(/^(.+?)\s+won\b/i)?.[1],
    inferredBalls: missing.size > 0,
    startTime: meta('Start Time'),
    endTime: meta('Closing Time'),
    duration: meta('Match Duration'),
    innings: [innings[0], innings[1]],
  };
}
