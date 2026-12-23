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
  return /\b(?:1st|first|2nd|second)\s*innings\b|\bbatter\b|\bbatsman\b|\bbowler\b|\bfall of wickets\b|\btotal\s*[:\-–]?\s*\d+\s*\//i.test(s);
}

type HighlightIssue = {
  match: DiagnosticMatch;
  errors: string[];
  matchNo: string;
  isNoSummary: boolean;
};

function inspectHighlights(match: DiagnosticMatch): { errors: string[]; isNoSummary: boolean } {
  const errors = new Set<string>();
  const clean = (match.summary || '').normalize('NFKC').replace(/\r\n?/g, '\n');
  const normalized = clean.split('\n').map(line => {
    const heading = line.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ');
    if (/^(?:1ST|FIRST|INNINGS 1)\s*(?:INNINGS)?$/i.test(heading)) return '1ST INNINGS';
    if (/^(?:2ND|SECOND|INNINGS 2)\s*(?:INNINGS)?$/i.test(heading)) return '2ND INNINGS';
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
    const noSum = !hasScorecardContent(match);
    return {
      errors: ['Highlights unavailable: summary could not be parsed as a supported two-innings scorecard.'],
      isNoSummary: noSum,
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
    const prefix = `${i + 1}${i === 0 ? 'st' : 'nd'} innings — ${inn.team}: `;
    const figures = inn.bowlingFigures ?? [];
    const length = legalCount(inn.overs);
    if (!figures.length) errors.add(prefix + 'Bowling figures not recorded.');
    if (figures.some(f => !Number.isFinite(legalCount(f.overs)))) errors.add(prefix + 'Invalid bowling overs.');
    if (figures.some(f => legalCount(f.overs) > 6)) errors.add(prefix + 'Combined bowling figures: over-by-over bowling order is not recorded.');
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
      for (const [name, expected] of recorded) if (!equal(actual.get(name), expected)) errors.add(prefix + `Replay bowling figures differ for ${name}.`);
      for (const name of actual.keys()) if (!recorded.has(name)) errors.add(prefix + `Replay bowler not in recorded figures: ${name}.`);
      if (figures.length === Math.ceil(length / 6) && figures.every((f, index) => legalCount(f.overs) === Math.min(6, length - index * 6))) {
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

function HighlightsErrorScanner() {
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

  const renderIssueCard = (item: HighlightIssue, index: number) => {
    const { match, errors, matchNo } = item;
    return (
      <article
        key={`${match.id}-${index}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '12px',
          background: '#ffffff',
          border: '1px solid #fecaca',
          borderTop: '3px solid #dc2626',
          borderRadius: 10,
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.05)',
          overflowWrap: 'anywhere',
        }}
      >
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
              📅 {match.date || 'No date'} · ID: {match.id}
            </span>
            {matchNo && (
              <span style={{ fontSize: 10.5, fontWeight: 800, background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', borderRadius: 999, padding: '2px 8px' }}>
                {matchNo}
              </span>
            )}
          </div>
          <strong style={{ display: 'block', color: '#991b1b', fontSize: 13.5, lineHeight: 1.35, marginBottom: 8 }}>
            {match.title || 'Untitled match'}
          </strong>
          <ul style={{ margin: '0 0 10px', paddingLeft: 16, color: '#b91c1c', fontSize: 11.5, lineHeight: 1.45 }}>
            {errors.map(error => <li key={error} style={{ marginBottom: 3 }}>{error}</li>)}
          </ul>
        </div>

        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
            <a
              href={`/matches?match=${encodeURIComponent(String(match.id))}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#0369a1', fontWeight: 700, fontSize: 12, textDecoration: 'none' }}
            >
              Open Match ↗
            </a>
            {match.summary?.trim() && (
              <button
                type="button"
                onClick={() => void copySummary(match)}
                style={{ marginLeft: 'auto', background: copied === String(match.id) ? '#059669' : '#6d28d9', color: '#fff', border: 0, borderRadius: 6, padding: '5px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
              >
                {copied === String(match.id) ? '✓ Copied' : copied === 'error:' + match.id ? 'Retry' : 'Copy Summary'}
              </button>
            )}
          </div>
          {match.summary?.trim() && (
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: 'pointer', fontSize: 11.5, color: '#475569', fontWeight: 600 }}>View original summary</summary>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 11, maxHeight: 240, overflow: 'auto', background: '#f8fafc', padding: 8, borderRadius: 6, marginTop: 6, border: '1px solid #e2e8f0' }}>
                {match.summary}
              </pre>
            </details>
          )}
        </div>
      </article>
    );
  };

  return (
    <section style={{ marginTop: 20, padding: 18, border: '1px solid #cbd5e1', borderRadius: 14, background: '#f8fafc', color: '#0f172a' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, color: '#991b1b' }}>
            🎬 Highlights Error Scanner
            {!scanning && (
              <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 700, color: summaryIssues.length ? '#dc2626' : '#059669' }}>
                ({summaryIssues.length} summary errors)
              </span>
            )}
          </h2>
          {!scanning && (
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
              Scanned {progress.total} matches · Real scorecard errors shown directly below; Home/No-Summary posts tucked in folder.
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={scanning}
          onClick={() => setRevision(v => v + 1)}
          style={{ background: '#0369a1', color: '#fff', border: 0, borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: scanning ? 'default' : 'pointer', opacity: scanning ? 0.7 : 1 }}
        >
          🔄 Rescan
        </button>
      </div>

      {scanning && <p role="status" style={{ fontSize: 13, fontWeight: 600, color: '#0369a1' }}>Scanning Highlights… {progress.total ? `${progress.done}/${progress.total}` : ''}</p>}
      {failure && <p role="alert" style={{ color: '#991b1b', fontWeight: 600 }}>{failure}</p>}

      {!scanning && !failure && summaryIssues.length === 0 && (
        <div style={{ padding: '14px 16px', background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 10, color: '#065f46', fontSize: 13, fontWeight: 700 }}>
          ✅ কোনো সামারি-যুক্ত ম্যাচে এরর পাওয়া যায়নি! সব হাইলাইটস একদম ক্লিন।
        </div>
      )}

      {!scanning && summaryIssues.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))',
            gap: 12,
          }}
        >
          {summaryIssues.map((item, idx) => renderIssueCard(item, idx))}
        </div>
      )}

      {!scanning && noSummaryIssues.length > 0 && (
        <div style={{ marginTop: 18, border: '1px solid #cbd5e1', borderRadius: 10, background: '#fff', overflow: 'hidden' }}>
          <button
            type="button"
            onClick={() => setNoSummaryOpen(v => !v)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '11px 14px',
              background: '#f1f5f9',
              border: 0,
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 800,
              color: '#334155',
            }}
          >
            <span>📁 সামারি নেই / হোম পোস্ট ({noSummaryIssues.length}টি)</span>
            <span style={{ fontSize: 12, color: '#64748b' }}>{noSummaryOpen ? '▲ বন্ধ করুন' : '▼ ফোল্ডার খুলুন'}</span>
          </button>
          {noSummaryOpen && (
            <div
              style={{
                padding: 12,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))',
                gap: 12,
              }}
            >
              {noSummaryIssues.map((item, idx) => renderIssueCard(item, idx))}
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

  const copyTournamentNames = async (group: 'played' | 'missed', names: string[]) => {
    if (!names.length) return;
    try {
      await navigator.clipboard.writeText(names.join('\n'));
      setTourCopyStatus({ group, ok: true });
    } catch {
      setTourCopyStatus({ group, ok: false });
    }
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
        const res = await fetch('/api/fcl-data');
        const data = await res.json();

        const players: any[] = data.players || [];
        const tournaments: any[] = data.tournaments || [];

        setPlayersList(players);
        setToursList(tournaments);

        const playerNamesSet = new Set(players.map((p) => (p.name || '').trim().toLowerCase()));
        const tourPlayerNamesSet = new Set(tournaments.map((t) => (t.playerName || '').trim().toLowerCase()).filter(Boolean));

        const missingInPlayers: string[] = [];
        tourPlayerNamesSet.forEach((name) => {
          if (!playerNamesSet.has(name)) missingInPlayers.push(name);
        });

        const missingInTournaments: string[] = [];
        playerNamesSet.forEach((name) => {
          if (!tourPlayerNamesSet.has(name)) missingInTournaments.push(name);
        });

        setAnalysis({
          missingInPlayers,
          missingInTournaments,
          totalPlayers: players.length,
          totalTourNames: tourPlayerNamesSet.size,
        });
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
    toursList.forEach((t) => {
      if (t.tournament) toursSet.add(t.tournament.trim());
    });
    return Array.from(toursSet).sort();
  }, [toursList]);

  const playerMissedTournaments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { playerName: '', played: [], missed: [] };

    const matchedPlayer = playersList.find(
      (p) => (p.name || '').trim().toLowerCase().includes(q) || (p.nickName || '').trim().toLowerCase().includes(q)
    );

    if (!matchedPlayer) return { playerName: searchQuery, played: [], missed: [] };

    const realName = (matchedPlayer.name || '').trim().toLowerCase();
    const playedTours = new Set<string>();
    toursList.forEach((t) => {
      if ((t.playerName || '').trim().toLowerCase() === realName && t.tournament) {
        playedTours.add(t.tournament.trim());
      }
    });

    const missed: string[] = [];
    const played: string[] = [];
    allUniqueTournaments.forEach((tourName) => {
      if (playedTours.has(tourName)) played.push(tourName);
      else missed.push(tourName);
    });

    return { playerName: matchedPlayer.name, played, missed };
  }, [searchQuery, playersList, toursList, allUniqueTournaments]);

  if (loading) {
    return <div style={{ padding: '40px', color: '#0f172a', fontFamily: 'sans-serif' }}>ডাটা এনালাইসিস করা হচ্ছে...</div>;
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1320px', margin: '0 auto', color: '#1e293b', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>🔍 FCL Data & Highlights Diagnostic Dashboard</h1>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ background: '#e0f2fe', border: '1px solid #7dd3fc', padding: '8px 14px', borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: '#0369a1', fontWeight: 700, display: 'block' }}>প্লেয়ার্স ডাটাবেজ</span>
            <strong style={{ fontSize: 18, color: '#0c4a6e' }}>{analysis?.totalPlayers}</strong>
          </div>
          <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', padding: '8px 14px', borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: '#b45309', fontWeight: 700, display: 'block' }}>টুর্নামেন্ট ইউনিক প্লেয়ার</span>
            <strong style={{ fontSize: 18, color: '#78350f' }}>{analysis?.totalTourNames}</strong>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, marginBottom: 18 }}>
        <div style={{ background: '#f8fafc', padding: 16, borderRadius: 12, border: '1px solid #cbd5e1' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 15, color: '#0284c7' }}>🎯 প্লেয়ারভিত্তিক মিসিং টুর্নামেন্ট ফাইন্ডার</h3>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setTourCopyStatus(null); }}
            placeholder="প্লেয়ারের নাম বা নিকনেম লিখুন (যেমন: Arif Ziad)..."
            style={{ width: '100%', padding: '9px 12px', fontSize: 13.5, borderRadius: 8, border: '1px solid #94a3b8', boxSizing: 'border-box', background: '#fff', color: '#000' }}
          />
          {searchQuery.trim() && (
            <div style={{ marginTop: 10 }}>
              <p style={{ margin: '0 0 8px', fontSize: 12.5 }}><strong>নির্বাচিত প্লেয়ার:</strong> {playerMissedTournaments.playerName || 'পাওয়া যায়নি'}</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={{ background: '#dcfce7', padding: 10, borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ fontSize: 12, color: '#166534' }}>খেলেছে ({playerMissedTournaments.played.length})</strong>
                    <button type="button" disabled={!playerMissedTournaments.played.length} onClick={() => void copyTournamentNames('played', playerMissedTournaments.played)} style={{ fontSize: 10.5, padding: '2px 6px', borderRadius: 5, border: '1px solid #166534', background: '#fff', color: '#166534', cursor: 'pointer' }}>
                      {tourCopyStatus?.group === 'played' && tourCopyStatus.ok ? '✓ কপি' : 'কপি'}
                    </button>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, maxHeight: 120, overflowY: 'auto' }}>
                    {playerMissedTournaments.played.map((t, idx) => <li key={idx}>{t}</li>)}
                  </ul>
                </div>
                <div style={{ background: '#fee2e2', padding: 10, borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong style={{ fontSize: 12, color: '#991b1b' }}>মিস করেছে ({playerMissedTournaments.missed.length})</strong>
                    <button type="button" disabled={!playerMissedTournaments.missed.length} onClick={() => void copyTournamentNames('missed', playerMissedTournaments.missed)} style={{ fontSize: 10.5, padding: '2px 6px', borderRadius: 5, border: '1px solid #991b1b', background: '#fff', color: '#991b1b', cursor: 'pointer' }}>
                      {tourCopyStatus?.group === 'missed' && tourCopyStatus.ok ? '✓ কপি' : 'কপি'}
                    </button>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, maxHeight: 120, overflowY: 'auto' }}>
                    {playerMissedTournaments.missed.map((t, idx) => <li key={idx}>{t}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <details open style={{ background: '#fef2f2', padding: 12, borderRadius: 12, border: '1px solid #fecaca' }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 800, color: '#991b1b' }}>
              ⚠️ প্লেয়ার্স লিস্টে নাই ({analysis?.missingInPlayers.length})
            </summary>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12, maxHeight: 130, overflowY: 'auto' }}>
              {analysis?.missingInPlayers.map((name, i) => <li key={i}>{name}</li>)}
            </ul>
          </details>

          <details style={{ background: '#f1f5f9', padding: 12, borderRadius: 12, border: '1px solid #cbd5e1' }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 800, color: '#334155' }}>
              ℹ️ টুর্নামেন্টে নাই ({analysis?.missingInTournaments.length})
            </summary>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12, maxHeight: 130, overflowY: 'auto' }}>
              {analysis?.missingInTournaments.map((name, i) => <li key={i}>{name}</li>)}
            </ul>
          </details>
        </div>
      </div>

      <HighlightsErrorScanner />
    </div>
  );
}
