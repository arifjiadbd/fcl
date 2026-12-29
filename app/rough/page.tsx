'use client';

import { useState, useEffect, useMemo } from 'react';
import { summaryToReplay } from '@/lib/summaryToReplay';
import { buildReplayBalls } from '@/lib/matchReplay';

type DiagnosticMatch = Parameters<typeof summaryToReplay>[0] & { category?: string };

function isHighlightsMatch(match: DiagnosticMatch): boolean {
  const category = String(match.category ?? '').normalize('NFKC').trim().toLowerCase();
  return category !== 'tournament' && category !== 'series';
}

function extractMatchNumber(match: DiagnosticMatch): string {
  const txt = `${match.title || ''}\n${match.summary || ''}`;
  const m =
    txt.match(/\b(?:grand\s*final|semi[\s-]*final(?:\s*\d+)?|qualifier\s*\d+|eliminator(?:\s*\d+)?|final)\b/i) ||
    txt.match(/\bmatch\s*(?:no\.?\s*[:\-–]?\s*|#)?(\d+)\b/i) ||
    txt.match(/\((?:odi|t20|t10|test)[\s-]*m(\d+)\)/i);
  if (!m) return '';
  if (m[1]) return `Match ${m[1]}`;
  return m[0].replace(/\s+/g, ' ').trim();
}

function hasScorecardContent(match: DiagnosticMatch): boolean {
  const s = (match.summary || '').trim();
  if (!s) return false;
  return /\b(?:1st|first|2nd|second|3rd|third|4th|fourth)\s*innings\b|\bday\s*\d+\s*stumps\b|\bofficial\s*test\b|\bbatter\b|\bbatsman\b|\bbowler\b|\bfall of wickets\b|\btotal\s*[:\-–]?\s*\d+\s*\//i.test(s);
}

type HighlightIssue = {
  match: DiagnosticMatch;
  errors: string[];
  matchNo: string;
  isNoSummary: boolean;
};

type ScannerStats = {
  summaryErrors: number;
  noSummaryCount: number;
  scannedTotal: number;
  scanning: boolean;
};

function inspectHighlights(match: DiagnosticMatch): { errors: string[]; isNoSummary: boolean } {
  const errors = new Set<string>();
  const clean = (match.summary || '').normalize('NFKC').replace(/\r\n?/g, '\n');
  const normalized = clean.split('\n').map(line => {
    const heading = line.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ');
    if (/^(?:1ST|FIRST|INNINGS 1)\s*(?:INNINGS)?$/i.test(heading)) return '1ST INNINGS';
    if (/^(?:2ND|SECOND|INNINGS 2)\s*(?:INNINGS)?$/i.test(heading)) return '2ND INNINGS';
    if (/^(?:3RD|THIRD|INNINGS 3)\s*(?:INNINGS)?$/i.test(heading)) return '3RD INNINGS';
    if (/^(?:4TH|FOURTH|INNINGS 4)\s*(?:INNINGS)?$/i.test(heading)) return '4TH INNINGS';
    if (/^MATCH (?:INFO|SUMMARY|INFORMATION)$/i.test(heading)) return 'MATCH INFO';
    if (/^(?:TEAM )?SQUADS?$/i.test(heading)) return 'SQUAD';
    return line;
  }).join('\n');

  let replay: ReturnType<typeof summaryToReplay> = null;
  for (const candidate of [match, { ...match, summary: normalized }]) {
    try { replay = summaryToReplay(candidate) ?? null; } catch { replay = null; }
    if (replay) break;
  }

  if (!replay) {
    return {
      errors: ['Highlights unavailable: summary could not be parsed as a supported scorecard (2-innings limited overs or 1–4 innings Test).'],
      isNoSummary: !hasScorecardContent(match),
    };
  }

  for (const warning of replay.warnings ?? []) errors.add(warning);
  if (replay.inferredBalls) errors.add('Balls faced missing: replay uses inferred ball counts.');
  const balls = buildReplayBalls(replay);
  if (!balls.length) errors.add('Replay unavailable: batting, ball count, powerplay or wicket checkpoints could not be reconciled.');

  const legalCount = (overs: string) => {
    const [o, b] = overs.split('.').map(Number);
    return Number.isInteger(o) && Number.isInteger(b) && o >= 0 && b >= 0 && b <= 5 ? o * 6 + b : NaN;
  };

  replay.innings.forEach((inn, i) => {
    const ord = ['1st', '2nd', '3rd', '4th'][i] ?? `${i + 1}th`;
    const prefix = `${ord} innings — ${inn.team}: `;
    const figures = inn.bowlingFigures ?? [];
    const length = legalCount(inn.overs);
    if (!figures.length) errors.add(prefix + 'Bowling figures not recorded.');
    if (figures.some(f => !Number.isFinite(legalCount(f.overs)))) errors.add(prefix + 'Invalid bowling overs.');
    if (!replay.isTest && figures.some(f => legalCount(f.overs) > 6)) errors.add(prefix + 'Combined bowling figures: over-by-over bowling order is not recorded.');
    if (inn.wickets && !inn.fallOfWickets?.length) errors.add(prefix + 'Fall of wickets not recorded.');
    if (!balls.length) return;

    const deliveries = balls.filter(b => b.inningsIndex === i);
    const nonPenaltyDeliveries = deliveries.filter(b => !b.penaltyEvent);
    const unknown = nonPenaltyDeliveries.filter(b => !b.bowler?.trim() || /unverified|not recorded|^bowler$/i.test(b.bowler));
    if (unknown.length) errors.add(prefix + `Bowler not recorded (${unknown.length} deliveries; overs ${Array.from(new Set(unknown.map(b => b.overIndex + 1))).join(', ')}).`);

    const last = deliveries[deliveries.length - 1];
    if (!last || last.score !== inn.total || last.wickets !== inn.wickets || last.legalBalls !== length) {
      errors.add(prefix + 'Replay final score, wickets or overs differ from the recorded scorecard.');
    }

    if (!unknown.length && figures.length) {
      type Totals = { runs: number; wickets: number; balls: number };
      const recorded = new Map<string, Totals>();
      const actual = new Map<string, Totals>();
      const add = (map: Map<string, Totals>, name: string, runs: number, wickets: number, count: number) => {
        const key = name.trim();
        const t = map.get(key) ?? { runs: 0, wickets: 0, balls: 0 };
        t.runs += runs; t.wickets += wickets; t.balls += count; map.set(key, t);
      };
      const equal = (a: Totals | undefined, b: Totals) => !!a && a.runs === b.runs && a.wickets === b.wickets && a.balls === b.balls;
      figures.forEach(f => add(recorded, f.name, f.runs, f.wickets, legalCount(f.overs)));
      nonPenaltyDeliveries.forEach(b => add(actual, b.bowler, b.teamRuns, b.wicket ? 1 : 0, b.legal ? 1 : 0));
      if (!replay.isTest) { for (const [name, expected] of recorded) if (!equal(actual.get(name), expected)) errors.add(prefix + `Replay bowling figures differ for ${name}.`); }
      for (const name of actual.keys()) if (!recorded.has(name)) errors.add(prefix + `Replay bowler not in recorded figures: ${name}.`);
      if ((!replay.isTest || !inn.overBowlers || !Object.keys(inn.overBowlers).length) && figures.length === Math.ceil(length / 6) && figures.every((f, index) => legalCount(f.overs) === Math.min(6, length - index * 6))) {
        figures.forEach((f, index) => {
          const over = nonPenaltyDeliveries.filter(b => b.overIndex === index);
          if (over.some(b => b.bowler.trim() !== f.name.trim()) || over.reduce((n, b) => n + b.teamRuns, 0) !== f.runs || over.filter(b => b.wicket).length !== f.wickets || over.filter(b => b.legal).length !== legalCount(f.overs)) {
            errors.add(prefix + `Over ${index + 1}: replay does not match recorded bowling row (${f.name}).`);
          }
        });
      }
    }
  });

  return { errors: Array.from(errors), isNoSummary: false };
}

function HighlightsErrorScanner({ onStats }: { onStats?: (s: ScannerStats) => void }) {
  const [issues, setIssues] = useState<HighlightIssue[]>([]);
  const [scanning, setScanning] = useState(true);
  const [failure, setFailure] = useState('');
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [copied, setCopied] = useState('');
  const [noSummaryOpen, setNoSummaryOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const scan = async () => {
      setScanning(true); setFailure(''); setIssues([]); setCopied(''); setProgress({ done: 0, total: 0 });
      try {
        const response = await fetch('/api/matches', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const archive: DiagnosticMatch[] = Array.isArray(data) ? data : data?.matches;
        if (!Array.isArray(archive)) throw new Error('Unexpected match archive response');
        const matches = archive.filter(isHighlightsMatch);
        const found: HighlightIssue[] = [];
        for (let i = 0; i < matches.length; i++) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          if (controller.signal.aborted) return;
          const match = matches[i];
          let res: { errors: string[]; isNoSummary: boolean };
          try { res = inspectHighlights(match); }
          catch (error) {
            res = {
              errors: [`Highlights processing error: ${error instanceof Error ? error.message : String(error)}`],
              isNoSummary: !hasScorecardContent(match),
            };
          }
          if (res.errors.length) {
            found.push({
              match,
              errors: res.errors,
              matchNo: extractMatchNumber(match),
              isNoSummary: res.isNoSummary,
            });
          }
          if (i % 10 === 0 || i === matches.length - 1) setProgress({ done: i + 1, total: matches.length });
        }
        if (!controller.signal.aborted) setIssues(found);
      } catch (error) {
        if (!controller.signal.aborted) setFailure(`Match scan failed: ${error instanceof Error ? error.message : String(error)}`);
      } finally { if (!controller.signal.aborted) setScanning(false); }
    };
    void scan();
    return () => controller.abort();
  }, [revision]);

  const copySummary = async (match: DiagnosticMatch) => {
    try { await navigator.clipboard.writeText(match.summary || ''); setCopied(String(match.id)); }
    catch { setCopied('error:' + match.id); }
  };

  const summaryIssues = useMemo(() => issues.filter(it => !it.isNoSummary), [issues]);
  const noSummaryIssues = useMemo(() => issues.filter(it => it.isNoSummary), [issues]);

  useEffect(() => {
    onStats?.({
      summaryErrors: summaryIssues.length,
      noSummaryCount: noSummaryIssues.length,
      scannedTotal: progress.total,
      scanning,
    });
  }, [summaryIssues.length, noSummaryIssues.length, progress.total, scanning, onStats]);

  const renderIssueCard = (item: HighlightIssue, index: number, variant: 'error' | 'folder') => {
    const { match, errors, matchNo } = item;
    const isErr = variant === 'error';
    return (
      <article key={`${match.id}-${index}`} className={isErr ? 'rough-err-card' : 'rough-folder-card'}>
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 8 }}>
            <span style={{ fontSize: 10.5, fontWeight: 800, background: isErr ? 'rgba(56, 189, 248, 0.16)' : 'rgba(196, 181, 253, 0.16)', color: isErr ? '#7dd3fc' : '#ddd6fe', border: `1px solid ${isErr ? 'rgba(56, 189, 248, 0.42)' : 'rgba(167, 139, 250, 0.42)'}`, borderRadius: 999, padding: '2px 8px' }}>
              📅 {match.date || 'No date'} · ID {match.id}
            </span>
            {matchNo && (
              <span style={{ fontSize: 10.5, fontWeight: 800, background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#fffbeb', borderRadius: 999, padding: '2px 9px', boxShadow: '0 2px 6px rgba(217, 119, 6, 0.35)' }}>
                {matchNo}
              </span>
            )}
          </div>
          <strong style={{ display: 'block', color: isErr ? '#fecaca' : '#e9d5ff', fontSize: 13.5, lineHeight: 1.38, marginBottom: 8 }}>
            {match.title || 'Untitled match'}
          </strong>
          <ul style={{ margin: '0 0 10px', paddingLeft: 16, color: isErr ? '#fca5a5' : '#cbd5e1', fontSize: 11.5, lineHeight: 1.48 }}>
            {errors.map(error => <li key={error} style={{ marginBottom: 4 }}>{error}</li>)}
          </ul>
        </div>
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingTop: 9, borderTop: '1px solid rgba(148, 163, 184, 0.22)' }}>
            <a href={`/matches?match=${encodeURIComponent(String(match.id))}`} target="_blank" rel="noopener noreferrer" style={{ color: '#38bdf8', fontWeight: 800, fontSize: 12, textDecoration: 'none', background: 'rgba(14, 165, 233, 0.14)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 6, padding: '4px 9px' }}>
              Open Match ↗
            </a>
            {match.summary?.trim() && (
              <button type="button" onClick={() => void copySummary(match)} style={{ marginLeft: 'auto', background: copied === String(match.id) ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #8b5cf6, #6d28d9)', color: '#fff', border: 0, borderRadius: 6, padding: '5px 10px', fontSize: 11, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 8px rgba(109, 40, 217, 0.35)' }}>
                {copied === String(match.id) ? '✓ Copied' : copied === 'error:' + match.id ? 'Retry' : 'Copy Summary'}
              </button>
            )}
          </div>
          {match.summary?.trim() && (
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: 'pointer', fontSize: 11.5, color: '#94a3b8', fontWeight: 700 }}>View original summary</summary>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 11, maxHeight: 240, overflow: 'auto', background: '#020617', color: '#e2e8f0', padding: 9, borderRadius: 8, marginTop: 6, border: '1px solid rgba(148, 163, 184, 0.28)' }}>
                {match.summary}
              </pre>
            </details>
          )}
        </div>
      </article>
    );
  };

  return (
    <section className="rough-scanner-panel">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(248, 113, 113, 0.28)' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 18, color: '#fda4af', fontWeight: 900 }}>🎬 Highlights Error Scanner</h2>
            {!scanning && (
              <span style={{ fontSize: 11.5, fontWeight: 800, borderRadius: 999, padding: '3px 10px', background: summaryIssues.length ? 'rgba(244, 63, 94, 0.22)' : 'rgba(16, 185, 129, 0.22)', color: summaryIssues.length ? '#fecdd3' : '#6ee7b7', border: `1px solid ${summaryIssues.length ? 'rgba(251, 113, 133, 0.5)' : 'rgba(52, 211, 153, 0.5)'}` }}>
                {summaryIssues.length ? `${summaryIssues.length}টি সামারি এরর` : '০টি এরর · ক্লিন!'}
              </span>
            )}
          </div>
          {!scanning && (
            <p style={{ margin: '5px 0 0', fontSize: 12, color: '#94a3b8' }}>
              মোট {progress.total}টি ম্যাচ স্ক্যান করা হয়েছে · আসল স্কোরকার্ড এররগুলো উপরে এবং হোম/সামারি ছাড়া পোস্টগুলো নিচের ফোল্ডারে রাখা আছে।
            </p>
          )}
        </div>
        <button type="button" disabled={scanning} onClick={() => setRevision(v => v + 1)} style={{ background: 'linear-gradient(135deg, #0ea5e9, #0369a1)', color: '#fff', border: '1px solid rgba(125, 211, 252, 0.45)', borderRadius: 9, padding: '8px 15px', fontSize: 12.5, fontWeight: 800, cursor: scanning ? 'default' : 'pointer', opacity: scanning ? 0.68 : 1, boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)' }}>
          🔄 Rescan
        </button>
      </div>

      {scanning && <p role="status" style={{ fontSize: 13, fontWeight: 700, color: '#38bdf8', margin: '10px 0' }}>⏳ হাইলাইটস স্ক্যান হচ্ছে… {progress.total ? `${progress.done}/${progress.total}` : ''}</p>}
      {failure && <p role="alert" style={{ color: '#fca5a5', fontWeight: 700, margin: '10px 0' }}>{failure}</p>}

      {!scanning && !failure && summaryIssues.length === 0 && (
        <div style={{ padding: '15px 18px', background: 'linear-gradient(135deg, rgba(6, 78, 59, 0.72), rgba(4, 120, 87, 0.45))', border: '1px solid rgba(52, 211, 153, 0.55)', borderRadius: 12, color: '#a7f3d0', fontSize: 13.5, fontWeight: 800 }}>
          ✅ কোনো সামারি-যুক্ত ম্যাচে এরর পাওয়া যায়নি! সব হাইলাইটস একদম ঠিক আছে।
        </div>
      )}

      {!scanning && summaryIssues.length > 0 && (
        <div className="rough-card-grid">
          {summaryIssues.map((item, idx) => renderIssueCard(item, idx, 'error'))}
        </div>
      )}

      {!scanning && noSummaryIssues.length > 0 && (
        <div style={{ marginTop: 18, border: '1px solid rgba(167, 139, 250, 0.42)', borderRadius: 12, background: 'rgba(46, 16, 101, 0.25)', overflow: 'hidden' }}>
          <button type="button" onClick={() => setNoSummaryOpen(v => !v)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'linear-gradient(90deg, rgba(91, 33, 182, 0.52), rgba(30, 27, 75, 0.65))', border: 0, cursor: 'pointer', fontSize: 13.5, fontWeight: 800, color: '#ede9fe' }}>
            <span>📁 সামারি নেই / হোম পোস্ট ({noSummaryIssues.length}টি)</span>
            <span style={{ fontSize: 11.5, fontWeight: 700, background: 'rgba(196, 181, 253, 0.18)', color: '#ddd6fe', borderRadius: 999, padding: '3px 10px', border: '1px solid rgba(196, 181, 253, 0.35)' }}>
              {noSummaryOpen ? '▲ বন্ধ করুন' : '▼ ফোল্ডার খুলুন'}
            </span>
          </button>
          {noSummaryOpen && (
            <div style={{ padding: 14 }} className="rough-card-grid">
              {noSummaryIssues.map((item, idx) => renderIssueCard(item, idx, 'folder'))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function RoughDataCheckPage() {
  const [loading, setLoading] = useState(true);
  const [playersList, setPlayersList] = useState<any[]>([]);
  const [toursList, setToursList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [tourCopyStatus, setTourCopyStatus] = useState<{ group: 'played' | 'missed'; ok: boolean } | null>(null);
  const [scanStats, setScanStats] = useState<ScannerStats>({ summaryErrors: 0, noSummaryCount: 0, scannedTotal: 0, scanning: true });

  const copyTournamentNames = async (group: 'played' | 'missed', names: string[]) => {
    if (!names.length) return;
    try { await navigator.clipboard.writeText(names.join('\n')); setTourCopyStatus({ group, ok: true }); }
    catch { setTourCopyStatus({ group, ok: false }); }
  };

  const [analysis, setAnalysis] = useState<{
    missingInPlayers: string[];
    missingInTournaments: string[];
    totalPlayers: number;
    totalTourNames: number;
  } | null>(null);

  useEffect(() => {
    async function checkData() {
      try {
        const res = await fetch('/api/fcl-data', { cache: 'no-store' });
        const data = await res.json();
        const players: any[] = data.players || [];
        const tournaments: any[] = data.tournaments || [];
        setPlayersList(players);
        setToursList(tournaments);

        const playerNamesSet = new Set(players.map((p) => (p.name || '').trim().toLowerCase()));
        const tourPlayerNamesSet = new Set(tournaments.map((t) => (t.playerName || '').trim().toLowerCase()).filter(Boolean));
        const missingInPlayers: string[] = [];
        tourPlayerNamesSet.forEach((name) => { if (!playerNamesSet.has(name)) missingInPlayers.push(name); });
        const missingInTournaments: string[] = [];
        playerNamesSet.forEach((name) => { if (!tourPlayerNamesSet.has(name)) missingInTournaments.push(name); });

        setAnalysis({ missingInPlayers, missingInTournaments, totalPlayers: players.length, totalTourNames: tourPlayerNamesSet.size });
      } catch (err) {
        console.error('Data check error:', err);
      } finally {
        setLoading(false);
      }
    }
    checkData();
  }, []);

  const allUniqueTournaments = useMemo(() => {
    const toursSet = new Set<string>();
    toursList.forEach((t) => { if (t.tournament) toursSet.add(t.tournament.trim()); });
    return Array.from(toursSet).sort();
  }, [toursList]);

  const playerMissedTournaments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { playerName: '', played: [], missed: [] };
    const matchedPlayer = playersList.find((p) => (p.name || '').trim().toLowerCase().includes(q) || (p.nickName || '').trim().toLowerCase().includes(q));
    if (!matchedPlayer) return { playerName: searchQuery, played: [], missed: [] };

    const realName = (matchedPlayer.name || '').trim().toLowerCase();
    const playedTours = new Set<string>();
    toursList.forEach((t) => { if ((t.playerName || '').trim().toLowerCase() === realName && t.tournament) playedTours.add(t.tournament.trim()); });

    const missed: string[] = [];
    const played: string[] = [];
    allUniqueTournaments.forEach((tourName) => { if (playedTours.has(tourName)) played.push(tourName); else missed.push(tourName); });
    return { playerName: matchedPlayer.name, played, missed };
  }, [searchQuery, playersList, toursList, allUniqueTournaments]);

  const pageStyles = `
    .rough-page-shell {
      box-sizing: border-box;
      max-width: 1380px;
      margin: 0 auto;
      padding: 108px 20px 44px;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif;
      color: #f1f5f9;
      min-height: 100vh;
    }
    .rough-hero {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 18px 22px;
      border-radius: 16px;
      background: linear-gradient(125deg, #0b2347 0%, #103766 55%, #0c4a6e 100%);
      border: 1px solid rgba(56, 189, 248, 0.45);
      box-shadow: 0 10px 28px rgba(2, 6, 23, 0.45);
      margin-bottom: 18px;
    }
    .rough-kpi-row { display: grid; grid-template-columns: repeat(4, minmax(112px, auto)); gap: 10px; }
    .rough-kpi { border-radius: 12px; padding: 9px 14px; min-width: 112px; border: 1px solid transparent; }
    .rough-top-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; margin-bottom: 18px; }
    .rough-finder-panel {
      border-radius: 14px; padding: 16px 18px;
      background: linear-gradient(155deg, rgba(12, 42, 78, 0.92), rgba(7, 25, 49, 0.95));
      border: 1px solid rgba(34, 211, 238, 0.45); border-top: 4px solid #06b6d4;
      box-shadow: 0 8px 22px rgba(2, 6, 23, 0.35);
    }
    .rough-mismatch-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .rough-miss-players {
      border-radius: 14px; padding: 14px 16px;
      background: linear-gradient(155deg, rgba(76, 17, 32, 0.92), rgba(40, 10, 20, 0.95));
      border: 1px solid rgba(251, 113, 133, 0.48); border-top: 4px solid #f43f5e;
      box-shadow: 0 8px 22px rgba(2, 6, 23, 0.35);
    }
    .rough-miss-tours {
      border-radius: 14px; padding: 14px 16px;
      background: linear-gradient(155deg, rgba(30, 27, 75, 0.92), rgba(20, 16, 52, 0.95));
      border: 1px solid rgba(129, 140, 248, 0.48); border-top: 4px solid #6366f1;
      box-shadow: 0 8px 22px rgba(2, 6, 23, 0.35);
    }
    .rough-scanner-panel {
      margin-top: 18px; padding: 18px 20px; border-radius: 16px;
      background: linear-gradient(170deg, rgba(15, 23, 42, 0.96), rgba(30, 15, 28, 0.94));
      border: 1px solid rgba(244, 63, 94, 0.42); border-top: 4px solid #f43f5e;
      box-shadow: 0 10px 30px rgba(2, 6, 23, 0.48);
    }
    .rough-card-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .rough-err-card {
      display: flex; flex-direction: column; justify-content: space-between; padding: 13px;
      background: linear-gradient(160deg, rgba(69, 18, 28, 0.92), rgba(24, 15, 32, 0.96));
      border: 1px solid rgba(251, 113, 133, 0.42); border-top: 3px solid #f43f5e;
      border-radius: 11px; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28); overflow-wrap: anywhere;
    }
    .rough-folder-card {
      display: flex; flex-direction: column; justify-content: space-between; padding: 13px;
      background: linear-gradient(160deg, rgba(46, 22, 86, 0.85), rgba(15, 23, 42, 0.95));
      border: 1px solid rgba(167, 139, 250, 0.36); border-top: 3px solid #a78bfa;
      border-radius: 11px; overflow-wrap: anywhere;
    }
    @media (max-width: 1180px) { .rough-card-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 960px) {
      .rough-top-grid { grid-template-columns: 1fr; }
      .rough-card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .rough-kpi-row { grid-template-columns: repeat(2, minmax(112px, 1fr)); width: 100%; }
    }
    @media (max-width: 640px) {
      .rough-page-shell { padding: 92px 12px 34px; }
      .rough-mismatch-grid { grid-template-columns: 1fr; }
      .rough-card-grid { grid-template-columns: 1fr; }
      .rough-hero { padding: 14px 16px; }
    }
  `;

  if (loading) {
    return (
      <div className="rough-page-shell">
        <style>{pageStyles}</style>
        <div style={{ padding: 28, borderRadius: 14, background: 'linear-gradient(135deg, #0b2347, #0c4a6e)', border: '1px solid rgba(56, 189, 248, 0.45)', color: '#e0f2fe', fontWeight: 700 }}>
          ⏳ ডাটা এনালাইসিস করা হচ্ছে...
        </div>
      </div>
    );
  }

  return (
    <div className="rough-page-shell">
      <style>{pageStyles}</style>
      <div className="rough-hero">
        <div>
          <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 900, letterSpacing: '0.12em', color: '#7dd3fc', background: 'rgba(14, 165, 233, 0.18)', border: '1px solid rgba(125, 211, 252, 0.4)', borderRadius: 999, padding: '3px 10px', marginBottom: 6 }}>
            FCL ADMIN DIAGNOSTIC CONSOLE
          </span>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: '#f8fafc' }}>
            🔍 FCL Data &amp; Highlights Diagnostic Dashboard
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#bae6fd' }}>
            প্লেয়ার এক্সেল ডাটাবেজ, টুর্নামেন্ট মিল-অমিল এবং সব ম্যাচের হাইলাইটস স্কোরকার্ড এক পাতায়।
          </p>
        </div>

        <div className="rough-kpi-row">
          <div className="rough-kpi" style={{ background: 'linear-gradient(135deg, #0284c7, #0369a1)', borderColor: '#7dd3fc' }}>
            <span style={{ fontSize: 10.5, color: '#e0f2fe', fontWeight: 700, display: 'block' }}>প্লেয়ার্স ডাটাবেজ</span>
            <strong style={{ fontSize: 20, color: '#fff', fontWeight: 900 }}>{analysis?.totalPlayers ?? 0}</strong>
          </div>
          <div className="rough-kpi" style={{ background: 'linear-gradient(135deg, #d97706, #b45309)', borderColor: '#fcd34d' }}>
            <span style={{ fontSize: 10.5, color: '#fef3c7', fontWeight: 700, display: 'block' }}>ইউনিক টুর্নামেন্ট</span>
            <strong style={{ fontSize: 20, color: '#fff', fontWeight: 900 }}>{analysis?.totalTourNames ?? 0}</strong>
          </div>
          <div className="rough-kpi" style={{ background: scanStats.summaryErrors > 0 ? 'linear-gradient(135deg, #e11d48, #9f1239)' : 'linear-gradient(135deg, #059669, #047857)', borderColor: scanStats.summaryErrors > 0 ? '#fda4af' : '#6ee7b7' }}>
            <span style={{ fontSize: 10.5, color: '#fff1f2', fontWeight: 700, display: 'block' }}>সামারি এরর</span>
            <strong style={{ fontSize: 20, color: '#fff', fontWeight: 900 }}>{scanStats.scanning ? '…' : scanStats.summaryErrors}</strong>
          </div>
          <div className="rough-kpi" style={{ background: 'linear-gradient(135deg, #7c3aed, #5b21b6)', borderColor: '#c4b5fd' }}>
            <span style={{ fontSize: 10.5, color: '#ede9fe', fontWeight: 700, display: 'block' }}>হোম / সামারি নেই</span>
            <strong style={{ fontSize: 20, color: '#fff', fontWeight: 900 }}>{scanStats.scanning ? '…' : scanStats.noSummaryCount}</strong>
          </div>
        </div>
      </div>

      <div className="rough-top-grid">
        <div className="rough-finder-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 900, color: '#67e8f9' }}>🎯 প্লেয়ারভিত্তিক মিসিং টুর্নামেন্ট ফাইন্ডার</h3>
            <span style={{ fontSize: 10.5, fontWeight: 800, color: '#cffafe', background: 'rgba(6, 182, 212, 0.25)', padding: '2px 8px', borderRadius: 999 }}>
              {allUniqueTournaments.length} টি টুর্নামেন্ট
            </span>
          </div>
          <input type="text" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setTourCopyStatus(null); }} placeholder="প্লেয়ারের নাম বা নিকনেম লিখুন (যেমন: Arif Ziad)..." style={{ width: '100%', padding: '10px 13px', fontSize: 13.5, borderRadius: 9, border: '1px solid #38bdf8', boxSizing: 'border-box', background: '#0f172a', color: '#f8fafc', outline: 'none' }} />
          {searchQuery.trim() && (
            <div style={{ marginTop: 12 }}>
              <p style={{ margin: '0 0 8px', fontSize: 12.5, color: '#bae6fd' }}>
                <strong style={{ color: '#fff' }}>নির্বাচিত প্লেয়ার:</strong> {playerMissedTournaments.playerName || 'পাওয়া যায়নি'}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div style={{ background: 'rgba(6, 78, 59, 0.62)', border: '1px solid rgba(52, 211, 153, 0.45)', padding: 10, borderRadius: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ fontSize: 12, color: '#6ee7b7' }}>✅ খেলেছে ({playerMissedTournaments.played.length})</strong>
                    <button type="button" disabled={!playerMissedTournaments.played.length} onClick={() => void copyTournamentNames('played', playerMissedTournaments.played)} style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 5, border: '1px solid #34d399', background: '#064e3b', color: '#a7f3d0', cursor: 'pointer' }}>
                      {tourCopyStatus?.group === 'played' && tourCopyStatus.ok ? '✓ কপি' : 'কপি'}
                    </button>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: '#d1fae5', maxHeight: 135, overflowY: 'auto', lineHeight: 1.5 }}>
                    {playerMissedTournaments.played.map((t, idx) => <li key={idx}>{t}</li>)}
                  </ul>
                </div>
                <div style={{ background: 'rgba(127, 29, 29, 0.58)', border: '1px solid rgba(251, 113, 133, 0.45)', padding: 10, borderRadius: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ fontSize: 12, color: '#fda4af' }}>❌ মিস করেছে ({playerMissedTournaments.missed.length})</strong>
                    <button type="button" disabled={!playerMissedTournaments.missed.length} onClick={() => void copyTournamentNames('missed', playerMissedTournaments.missed)} style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 5, border: '1px solid #fb7185', background: '#7f1d1d', color: '#fecdd3', cursor: 'pointer' }}>
                      {tourCopyStatus?.group === 'missed' && tourCopyStatus.ok ? '✓ কপি' : 'কপি'}
                    </button>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: '#fee2e2', maxHeight: 135, overflowY: 'auto', lineHeight: 1.5 }}>
                    {playerMissedTournaments.missed.map((t, idx) => <li key={idx}>{t}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="rough-mismatch-grid">
          <details open className="rough-miss-players">
            <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 900, color: '#fda4af' }}>⚠️ প্লেয়ার্স লিস্টে নাই ({analysis?.missingInPlayers.length})</summary>
            <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.2, color: '#fecdd3', maxHeight: 145, overflowY: 'auto', lineHeight: 1.6 }}>
              {analysis?.missingInPlayers.length ? analysis.missingInPlayers.map((name, i) => <li key={i}>{name}</li>) : <li style={{ color: '#6ee7b7' }}>কোনো মিসিং প্লেয়ার নেই!</li>}
            </ul>
          </details>
          <details open className="rough-miss-tours">
            <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 900, color: '#a5b4fc' }}>ℹ️ টুর্নামেন্টে নাই ({analysis?.missingInTournaments.length})</summary>
            <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.2, color: '#e0e7ff', maxHeight: 145, overflowY: 'auto', lineHeight: 1.6 }}>
              {analysis?.missingInTournaments.length ? analysis.missingInTournaments.map((name, i) => <li key={i}>{name}</li>) : <li style={{ color: '#6ee7b7' }}>কোনো মিসিং রেকর্ড নেই!</li>}
            </ul>
          </details>
        </div>
      </div>

      <HighlightsErrorScanner onStats={setScanStats} />
    </div>
  );
}
