'use client';

import { useState, useEffect, useMemo } from 'react';
import { summaryToReplay } from '@/lib/summaryToReplay';
import { buildReplayBalls } from '@/lib/matchReplay';

// Read-only Highlights diagnostics. Reuses the existing replay engine.
type DiagnosticMatch = Parameters<typeof summaryToReplay>[0] & { category?: string };

// Tournament and Series archive entries are landing-page links, not scorecards.
function isHighlightsMatch(match: DiagnosticMatch): boolean {
  const category = String(match.category ?? '').normalize('NFKC').trim().toLowerCase();
  return category !== 'tournament' && category !== 'series';
}
type HighlightIssue = { match: DiagnosticMatch; errors: string[] };

function inspectHighlights(match: DiagnosticMatch): string[] {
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
  if (!replay) return ['Highlights unavailable: summary could not be parsed as a supported two-innings scorecard.'];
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
    const unknown = deliveries.filter(b => !b.bowler?.trim() || /unverified|not recorded|^bowler$/i.test(b.bowler));
    if (unknown.length) errors.add(prefix + `Bowler not recorded (${unknown.length} deliveries; overs ${Array.from(new Set(unknown.map(b => b.overIndex + 1))).join(', ')}).`);
    const last = deliveries[deliveries.length - 1];
    if (!last || last.score !== inn.total || last.wickets !== inn.wickets || last.legalBalls !== length) errors.add(prefix + 'Replay final score, wickets or overs differ from the recorded scorecard.');
    // Relaxed replay may keep named bowlers but ignore their recorded figures.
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
      deliveries.forEach(b => add(actual, b.bowler, b.teamRuns, b.wicket ? 1 : 0, b.legal ? 1 : 0));
      for (const [name, expected] of recorded) if (!equal(actual.get(name), expected)) errors.add(prefix + `Replay bowling figures differ for ${name}.`);
      for (const name of actual.keys()) if (!recorded.has(name)) errors.add(prefix + `Replay bowler not in recorded figures: ${name}.`);
      if (figures.length === Math.ceil(length / 6) && figures.every((f, index) => legalCount(f.overs) === Math.min(6, length - index * 6))) {
        figures.forEach((f, index) => {
          const over = deliveries.filter(b => b.overIndex === index);
          if (over.some(b => b.bowler.trim() !== f.name.trim()) || over.reduce((n,b) => n + b.teamRuns,0) !== f.runs || over.filter(b => b.wicket).length !== f.wickets || over.filter(b => b.legal).length !== legalCount(f.overs)) errors.add(prefix + `Over ${index + 1}: replay does not match recorded bowling row (${f.name}).`);
        });
      }
    }
  });
  return Array.from(errors);
}

function HighlightsErrorScanner() {
  const [issues, setIssues] = useState<HighlightIssue[]>([]);
  const [scanning, setScanning] = useState(true);
  const [failure, setFailure] = useState('');
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [copied, setCopied] = useState('');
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
          // Yield between matches so the existing diagnostic page stays usable.
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          if (controller.signal.aborted) return;
          const match = matches[i];
          let errors: string[];
          try { errors = inspectHighlights(match); }
          catch (error) { errors = [`Highlights processing error: ${error instanceof Error ? error.message : String(error)}`]; }
          if (errors.length) found.push({ match, errors });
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
  return (
    <section style={{ marginTop: 30, padding: 20, border: '1px solid #cbd5e1', borderRadius: 12, background: '#f8fafc', color: '#0f172a' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ margin: 0, color: '#991b1b' }}>🎬 Highlights Error Scanner{issues.length > 0 ? ` (${issues.length} matches)` : ''}</h2>
        <button type="button" disabled={scanning} onClick={() => setRevision(v => v + 1)} style={{ background: '#0369a1', color: '#fff', border: 0, borderRadius: 8, padding: '9px 14px', cursor: scanning ? 'default' : 'pointer' }}>🔄 Rescan</button>
      </div>
      {scanning && <p role="status" style={{ fontSize: 13 }}>Scanning Highlights… {progress.total ? `${progress.done}/${progress.total}` : ''}</p>}
      {failure && <p role="alert" style={{ color: '#991b1b' }}>{failure}</p>}
      {!scanning && issues.map(({ match, errors }, index) => (
        <article key={`${match.id}-${index}`} style={{ marginTop: 12, padding: 14, background: '#fff', border: '1px solid #fecaca', borderRadius: 9, overflowWrap: 'anywhere' }}>
          <strong style={{ color: '#991b1b' }}>{match.title || 'Untitled match'}</strong>
          <p style={{ margin: '6px 0', fontSize: 12, color: '#475569' }}>📅 {match.date || 'Date not recorded'} · ID: {match.id}</p>
          <ul style={{ margin: '8px 0', paddingLeft: 20, color: '#991b1b', fontSize: 13 }}>{errors.map(error => <li key={error}>{error}</li>)}</ul>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <a href={`/matches?match=${encodeURIComponent(String(match.id))}`} target="_blank" rel="noopener noreferrer" style={{ color: '#0369a1', fontWeight: 'bold', fontSize: 13 }}>Open Match ↗</a>
            {match.summary?.trim() && <button type="button" onClick={() => void copySummary(match)} style={{ background: '#6d28d9', color: '#fff', border: 0, borderRadius: 6, padding: '7px 10px' }}>{copied === String(match.id) ? '✓ Copied' : copied === 'error:' + match.id ? 'Copy failed · Retry' : 'Copy Summary'}</button>}
          </div>
          <details style={{ marginTop: 10 }}><summary style={{ cursor: 'pointer', fontSize: 13 }}>View original summary</summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12, maxHeight: 400, overflow: 'auto' }}>{match.summary}</pre></details>
        </article>
      ))}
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

        // ১. প্লেয়ার্স ডাটার নামগুলোর একটি সেট তৈরি (লোয়ারকেস ও ট্রিম করে)
        const playerNamesSet = new Set(
          players.map((p) => (p.name || '').trim().toLowerCase())
        );

        // ২. টুর্নামেন্ট ডাটার প্লেয়ারের নামগুলোর একটি সেট তৈরি
        const tourPlayerNamesSet = new Set(
          tournaments.map((t) => (t.playerName || '').trim().toLowerCase()).filter(Boolean)
        );

        // ৩. ফাইন্ডিংস: টুর্নামেন্টে আছে কিন্তু প্লেয়ার্স লিস্টে নাই
        const missingInPlayers: string[] = [];
        tourPlayerNamesSet.forEach((name) => {
          if (!playerNamesSet.has(name)) {
            missingInPlayers.push(name);
          }
        });

        // ৪. ফাইন্ডিংস: প্লেয়ার্স লিস্টে আছে কিন্তু টুর্নামেন্ট রেকর্ডে নাই
        const missingInTournaments: string[] = [];
        playerNamesSet.forEach((name) => {
          if (!tourPlayerNamesSet.has(name)) {
            missingInTournaments.push(name);
          }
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

  // সব ইউনিক টুর্নামেন্টের তালিকা বের করা
  const allUniqueTournaments = useMemo(() => {
    const toursSet = new Set<string>();
    toursList.forEach((t) => {
      if (t.tournament) {
        toursSet.add(t.tournament.trim());
      }
    });
    return Array.from(toursSet).sort();
  }, [toursList]);

  // সার্চকৃত প্লেয়ার কোন কোন টুর্নামেন্ট খেলেনি তা বের করা
  const playerMissedTournaments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { playerName: '', played: [], missed: [] };

    // প্লেয়ারের আসল নাম খুঁজে বের করা
    const matchedPlayer = playersList.find(
      (p) => (p.name || '').trim().toLowerCase().includes(q) || (p.nickName || '').trim().toLowerCase().includes(q)
    );

    if (!matchedPlayer) {
      return { playerName: searchQuery, played: [], missed: [] };
    }

    const realName = (matchedPlayer.name || '').trim().toLowerCase();

    // প্লেয়ারটি যে টুর্নামেন্টগুলোতে খেলেছে তার সেট
    const playedTours = new Set<string>();
    toursList.forEach((t) => {
      if ((t.playerName || '').trim().toLowerCase() === realName && t.tournament) {
        playedTours.add(t.tournament.trim());
      }
    });

    // যা খেলেনি (মিস করেছে)
    const missed: string[] = [];
    const played: string[] = [];

    allUniqueTournaments.forEach((tourName) => {
      if (playedTours.has(tourName)) {
        played.push(tourName);
      } else {
        missed.push(tourName);
      }
    });

    return {
      playerName: matchedPlayer.name,
      played,
      missed,
    };
  }, [searchQuery, playersList, toursList, allUniqueTournaments]);

  if (loading) {
    return <div style={{ padding: '40px', color: '#fff' }}>ডাটা এনালাইসিস করা হচ্ছে...</div>;
  }

  return (
    <div style={{ padding: '30px', maxWidth: '800px', margin: '0 auto', color: '#333', fontFamily: 'sans-serif' }}>
      <h1>🔍 FCL Data Diagnostic Page</h1>
      <div style={{ display: 'flex', gap: '20px', margin: '20px 0' }}>
        <div style={{ background: '#e0f2fe', padding: '15px', borderRadius: '8px', flex: 1 }}>
          <h3>প্লেয়ার্স ডাটাবেজ মোট</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{analysis?.totalPlayers}</p>
        </div>
        <div style={{ background: '#fef3c7', padding: '15px', borderRadius: '8px', flex: 1 }}>
          <h3>টুর্নামেন্টে অনন্য প্লেয়ার (Unique)</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{analysis?.totalTourNames}</p>
        </div>
      </div>

      {/* নতুন ফিচার: প্লেয়ার সার্চ করে মিসিং টুর্নামেন্ট দেখা */}
      <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #cbd5e1', marginBottom: '30px' }}>
        <h2 style={{ marginTop: 0, color: '#0284c7' }}>🎯 প্লেয়ারভিত্তিক মিসিং টুর্নামেন্ট ফাইন্ডার</h2>
        <p style={{ fontSize: '13px', color: '#64748b' }}>প্লেয়ারের নাম বা নিকনেম লিখে সার্চ করুন:</p>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setTourCopyStatus(null); }}
          placeholder="যেমন: Arif Ziad..."
          style={{ width: '100%', padding: '12px', fontSize: '15px', borderRadius: '8px', border: '1px solid #94a3b8', boxSizing: 'border-box', background: '#fff', color: '#000' }}
        />

        {searchQuery.trim() && (
          <div style={{ marginTop: '15px' }}>
            <p><strong>নির্বাচিত প্লেয়ার:</strong> {playerMissedTournaments.playerName || 'পাওয়া যায়নি'}</p>
            <div style={{ display: 'flex', gap: '15px', marginTop: '10px' }}>
              <div style={{ flex: 1, background: '#dcfce7', padding: '12px', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '8px' }}>
                  <h4 style={{ margin: 0, color: '#166534' }}>খেলেছে ({playerMissedTournaments.played.length}টি):</h4>
                  <button type="button" title="টুর্নামেন্টের নাম কপি করুন" aria-label="খেলেছে টুর্নামেন্টের নাম কপি করুন" disabled={!playerMissedTournaments.played.length} onClick={() => void copyTournamentNames('played', playerMissedTournaments.played)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0, color: '#166534', background: '#ffffffb3', border: '1px solid currentColor', borderRadius: '6px', padding: '5px', cursor: playerMissedTournaments.played.length ? 'pointer' : 'default', opacity: playerMissedTournaments.played.length ? 1 : 0.5 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tourCopyStatus?.group === 'played' && tourCopyStatus.ok ? <path d="m5 12 4 4L19 6" /> : <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>}</svg>
                  </button>
                </div>
                {tourCopyStatus?.group === 'played' && <p role="status" style={{ margin: '0 0 5px', fontSize: '12px', color: tourCopyStatus.ok ? '#166534' : '#991b1b' }}>{tourCopyStatus.ok ? 'কপি হয়েছে!' : 'কপি হয়নি, আবার চেষ্টা করুন।'}</p>}
                <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', maxHeight: '150px', overflowY: 'auto' }}>
                  {playerMissedTournaments.played.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
              <div style={{ flex: 1, background: '#fee2e2', padding: '12px', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '8px' }}>
                  <h4 style={{ margin: 0, color: '#991b1b' }}>খেলেনি / মিস করেছে ({playerMissedTournaments.missed.length}টি):</h4>
                  <button type="button" title="টুর্নামেন্টের নাম কপি করুন" aria-label="খেলেনি / মিস করেছে টুর্নামেন্টের নাম কপি করুন" disabled={!playerMissedTournaments.missed.length} onClick={() => void copyTournamentNames('missed', playerMissedTournaments.missed)} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0, color: '#991b1b', background: '#ffffffb3', border: '1px solid currentColor', borderRadius: '6px', padding: '5px', cursor: playerMissedTournaments.missed.length ? 'pointer' : 'default', opacity: playerMissedTournaments.missed.length ? 1 : 0.5 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tourCopyStatus?.group === 'missed' && tourCopyStatus.ok ? <path d="m5 12 4 4L19 6" /> : <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>}</svg>
                  </button>
                </div>
                {tourCopyStatus?.group === 'missed' && <p role="status" style={{ margin: '0 0 5px', fontSize: '12px', color: tourCopyStatus.ok ? '#991b1b' : '#991b1b' }}>{tourCopyStatus.ok ? 'কপি হয়েছে!' : 'কপি হয়নি, আবার চেষ্টা করুন।'}</p>}
                <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', maxHeight: '150px', overflowY: 'auto' }}>
                  {playerMissedTournaments.missed.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      <h2>⚠️ টুর্নামেন্ট রেকর্ডে আছে কিন্তু প্লেয়ার্স লিস্টে নাই ({analysis?.missingInPlayers.length} জন):</h2>
      <ul style={{ background: '#fee2e2', padding: '20px', borderRadius: '8px', maxHeight: '200px', overflowY: 'auto' }}>
        {analysis?.missingInPlayers.map((name, i) => (
          <li key={i}>{name}</li>
        ))}
      </ul>

      <h2 style={{ marginTop: '20px' }}>ℹ️ প্লেয়ার্স লিস্টে আছে কিন্তু কোনো টুর্নামেন্ট রেকর্ডে নাম নাই ({analysis?.missingInTournaments.length} জন):</h2>
      <ul style={{ background: '#f1f5f9', padding: '20px', borderRadius: '8px', maxHeight: '200px', overflowY: 'auto' }}>
        {analysis?.missingInTournaments.map((name, i) => (
          <li key={i}>{name}</li>
        ))}
      </ul>
      <HighlightsErrorScanner />
    </div>
  );
}
