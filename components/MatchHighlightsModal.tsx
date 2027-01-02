'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { LiveBatter, ReplayBall, ReplayMatch } from '@/lib/matchReplay';
import { buildReplayBalls, computeReplayState, inningsBoundaryIndices, inningsLeadTrail, inningsOrdinalLabel, isTestMatch, matchTeams, oppositionTeamOf, oversLimit, powerplayAt, testBreakAt } from '@/lib/matchReplay';
import type { CommentaryLang, CommentaryTag } from '@/lib/replayCommentary';
import { ballTag, chipLabel, commentaryFor, milestoneAt, chaseMessage, powerplayIntro, testBreakIntro, deliveryDetail, replayRandom } from '@/lib/replayCommentary';
import styles from './MatchHighlightsModal.module.css';
import HighlightsMusicPlayer from './HighlightsMusicPlayer';
import dynamic from 'next/dynamic';
const LivingStadium3D = dynamic(() => import('./LivingStadium3D'), { ssr: false });
import { renderHighlightsVideo, type RenderVideoResult } from '@/lib/highlightsVideoRenderer';
import { stripDiacritics } from '@/lib/nameNormalize';

type Props = { match: ReplayMatch; open: boolean; onClose: () => void };
type PlayMode = 'full' | 'highlights';
type ScoreTab = 'all' | 'bat' | 'bowl' | 'fow';
type ViewInnings = 'live' | number;
type FeedFilter = 'all' | 'key' | 'special';
type ScoreLayout = 'layout1' | 'layout2';
type SectorView = 'broadcast' | 'fcltube';
type DockLayout = 'bar' | 'square' | 'portrait' | 'pill';
type StageRecStatus = 'idle' | 'countdown' | 'recording' | 'paused' | 'ready';
type StageRecFormat = 'auto' | 'mp4' | 'webm';
type StageRecQuality = 3000000 | 5000000 | 8000000;
type StageRecSegment = {
  id: number;
  innings: number;
  startOver: string;
  endOver?: string;
  startSec: number;
  endSec?: number;
};
type StageRecResult = {
  url: string;
  filename: string;
  ext: string;
  sizeBytes: number;
  durationSec: number;
  segments: StageRecSegment[];
};

const TEAM_SHAPES = [
  { img: '/team-shape-1.png', bg0: '#009652', bg1: '#006134', dark: '#004222', accent: '#f7d046', border: '#5cf09d' },
  { img: '/team-shape-2.png', bg0: '#1062c4', bg1: '#073578', dark: '#041f4a', accent: '#42e8ff', border: '#75d4ff' },
  { img: '/team-shape-3.png', bg0: '#bc1f3a', bg1: '#701022', dark: '#480814', accent: '#ffd35a', border: '#ff8a9c' },
  { img: '/team-shape-4.png', bg0: '#642bb3', bg1: '#37146e', dark: '#210a47', accent: '#36f1cd', border: '#b894ff' },
] as const;

function teamShapeIndex(name: string, avoid = -1): number {
  let h = 2166136261;
  for (const ch of (name || 'FCL').toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let idx = (h >>> 0) % TEAM_SHAPES.length;
  if (idx === avoid) idx = (idx + 1) % TEAM_SHAPES.length;
  return idx;
}

type ScoringZone = { id: number; label: string; runs: number; pct: number; top: boolean };
function computeScoringAreas(
  batterName: string,
  inningsIndex: number,
  playedBalls: ReplayBall[],
  match: ReplayMatch,
  allBalls: ReplayBall[],
  limit: number,
): ScoringZone[] {
  const labels = ['Fine Leg', 'Square Leg', 'Mid-Wicket / Long-On', 'Long-Off / Straight', 'Cover / Point', 'Third Man'];
  const runs = [0, 0, 0, 0, 0, 0];
  const mine = playedBalls.filter(b => b.inningsIndex === inningsIndex && b.batter.replace(/\*$/, '') === batterName.replace(/\*$/, ''));
  for (const b of mine) {
    const r = b.creditedRuns ?? b.runs;
    if (r <= 0) continue;
    const detail = commentaryFor(b, 'en', match, allBalls, limit).detail.toLowerCase();
    let zone = -1;
    if (/fine leg|down the leg|pads|behind square/.test(detail)) zone = 0;
    else if (/mid-wicket|pull|heave|leg side|flick/.test(detail)) zone = 1;
    else if (/long-on|mid-on|straight down/.test(detail)) zone = 2;
    else if (/long-off|extra cover|drives it|lofts it/.test(detail)) zone = 3;
    else if (/cover|point|punch|cut|off side/.test(detail)) zone = 4;
    else if (/third man|behind point|guides it|steers it|dabs it/.test(detail)) zone = 5;
    if (zone < 0) zone = Math.floor(replayRandom(b, 77, match.id) * 6);
    runs[zone] += r;
  }
  const total = runs.reduce((a, b) => a + b, 0) || 1;
  const rawPcts = runs.map(r => (r / total) * 100);
  const ints = rawPcts.map(v => Math.floor(v));
  let rem = 100 - ints.reduce((a, b) => a + b, 0);
  const order = rawPcts.map((v, i) => ({ i, frac: v - ints[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem; k++) ints[order[k % 6].i] += 1;
  const ranked = ints.map((pct, i) => ({ i, pct })).filter(x => x.pct > 0).sort((a, b) => b.pct - a.pct);
  const topSet = new Set(ranked.slice(0, 2).map(x => x.i));
  return ints.map((pct, id) => ({ id, label: labels[id], runs: runs[id], pct, top: topSet.has(id) }));
}

/* 3D Stadium: same commentary-zone logic as scoring areas, per ball */
function ballZone(b: ReplayBall, match: ReplayMatch, allBalls: ReplayBall[], limit: number): number {
  const detail = commentaryFor(b, 'en', match, allBalls, limit).detail.toLowerCase();
  if (/fine leg|down the leg|pads|behind square/.test(detail)) return 0;
  if (/mid-wicket|pull|heave|leg side|flick/.test(detail)) return 1;
  if (/long-on|mid-on|straight down/.test(detail)) return 2;
  if (/long-off|extra cover|drives it|lofts it/.test(detail)) return 3;
  if (/cover|point|punch|cut|off side/.test(detail)) return 4;
  if (/third man|behind point|guides it|steers it|dabs it/.test(detail)) return 5;
  return Math.floor(replayRandom(b, 77, match.id) * 6);
}

function computeWinPredictor(
  match: ReplayMatch,
  live: ReturnType<typeof computeReplayState>,
  limit: number,
): [number, number] {
  const maxW = match.maxWickets || (isTestMatch(match) ? 11 : Math.max(match.innings[0]?.batters.length || 5, 5));
  const wLeft = Math.max(0, maxW - live.wickets);
  const testMode = isTestMatch(match);
  if (testMode) {
    const lt = inningsLeadTrail(match, live.inningsIndex, live.score);
    const [t0] = matchTeams(match);
    const batIsT0 = match.innings[live.inningsIndex]?.team.trim().toLowerCase() === t0.trim().toLowerCase();
    if (lt.isChase && lt.target !== null) {
      const need = Math.max(0, lt.target - live.score);
      const bl = live.ballsLeft ?? 0;
      if (need === 0) return batIsT0 ? [100, 0] : [0, 100];
      if (bl === 0 || wLeft === 0) return batIsT0 ? [0, 100] : [100, 0];
      const rrr = (need / Math.max(1, bl)) * 6;
      const pBat = Math.round(Math.max(8, Math.min(92, 50 + (6.2 - rrr) * 4 + ((wLeft / maxW) - 0.4) * 36)));
      return batIsT0 ? [pBat, 100 - pBat] : [100 - pBat, pBat];
    }
    const parRpo = 5.8;
    const leadBias = live.inningsIndex >= 1 ? Math.max(-28, Math.min(28, lt.diff * 0.25)) : 0;
    const pBat = Math.round(Math.max(15, Math.min(85, 50 + (live.crr - parRpo) * 2.5 + ((wLeft / maxW) - 0.45) * 24 + leadBias)));
    return batIsT0 ? [pBat, 100 - pBat] : [100 - pBat, pBat];
  }
  const totalBalls = Math.max(6, limit * 6);
  if (live.inningsIndex === 0) {
    const parRpo = limit <= 6 ? 15 : limit <= 10 ? 12.5 : 9.5;
    const crrDiff = (live.crr - parRpo) * 2.4;
    const wBonus = ((wLeft / maxW) - 0.45) * 26;
    const p0 = Math.round(Math.max(12, Math.min(88, 50 + crrDiff + wBonus)));
    return [p0, 100 - p0];
  }
  const target = (match.innings[0]?.total ?? 0) + 1;
  const need = Math.max(0, target - live.score);
  const ballsLeft = Math.max(0, totalBalls - live.legalBalls);
  if (need === 0) return [0, 100];
  if (ballsLeft === 0 || wLeft === 0) return [100, 0];
  const rrr = (need / ballsLeft) * 6;
  const baseCrr = live.crr > 0 ? live.crr : ((match.innings[0]?.total ?? 0) / limit);
  const rateEdge = (baseCrr - rrr) * 3.8;
  const wEdge = ((wLeft / maxW) - 0.35) * 34;
  const progressPressure = need <= 12 && wLeft >= 2 ? 14 : 0;
  const p1 = Math.round(Math.max(5, Math.min(95, 50 + rateEdge + wEdge + progressPressure)));
  return [100 - p1, p1];
}

// Adaptive graphics only: never change replay timing, recorded data or export resolution.
type PerformanceLevel = 'lite' | 'balanced' | 'high' | 'ultra';
type PerformanceMode = 'auto' | PerformanceLevel;
type TVPreference = 'auto' | 'on' | 'off';
type DeviceInfo = { kind: 'Smart TV' | 'Phone' | 'Tablet' | 'PC / Laptop' | 'Unknown'; ram?: number; cores?: number; storage?: number; initial: PerformanceLevel; };
const LEVELS: PerformanceLevel[] = ['lite', 'balanced', 'high', 'ultra'];
function detectReplayDevice(): DeviceInfo {
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { mobile?: boolean; platform?: string } };
  const ua = nav.userAgent || '';
  const tv = /smart[- ]?tv|smarttv|hbbtv|tizen|webos|web0s|netcast|viera|bravia|android tv|google tv|googletv|aft[a-z0-9]+\b|fire tv|roku|appletv|shield android tv|tv safari|vidaa|hisense|inettv|opera tv|vizio|ce-html|(?:^|[; (])tv(?:[; )]|$)/i.test(ua);
  const tablet = /ipad|tablet|kindle|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua)) || (/macintosh/i.test(ua) && nav.maxTouchPoints > 1);
  const phone = /mobi|iphone|ipod|windows phone/i.test(ua) || nav.userAgentData?.mobile;
  const kind = tv ? 'Smart TV' : tablet ? 'Tablet' : phone ? 'Phone' : /windows|macintosh|linux|cros/i.test(ua) ? 'PC / Laptop' : 'Unknown';
  const ram = typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0 ? nav.deviceMemory : undefined;
  const cores = nav.hardwareConcurrency > 0 ? nav.hardwareConcurrency : undefined;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pixels = screen.width * screen.height * Math.pow(window.devicePixelRatio || 1, 2);
  let initial: PerformanceLevel = 'high';
  if (tv || reduced || (ram !== undefined && ram <= 2) || (cores !== undefined && cores <= 2)) initial = 'lite';
  else if (kind === 'Unknown' || kind === 'Phone' || kind === 'Tablet' || (ram !== undefined && ram <= 4) || (cores !== undefined && cores <= 4) || pixels >= 8000000) initial = 'balanced';
  else if (ram !== undefined && ram >= 8 && cores !== undefined && cores >= 8) initial = 'ultra';
  return { kind, ram, cores, initial };
}
function useAdaptiveReplay(open: boolean, playing: boolean) {
  const [device, setDevice] = useState<DeviceInfo>({kind:'Unknown', initial:'high'});
  const [profile, setProfile] = useState<PerformanceMode>('auto');
  const [tvPreference, setTVPreference] = useState<TVPreference>('auto');
  const [autoLevel, setAutoLevel] = useState<PerformanceLevel>('high');
  const [fps, setFps] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [reason, setReason] = useState('Device assessment');
  const cap = useRef<PerformanceLevel>('high');
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const info = detectReplayDevice();
    cap.current = info.initial; setDevice(info); setAutoLevel(info.initial); setFps(null); setReason('Device assessment');
    try {
      const p = localStorage.getItem('fcl-replay-performance-v1');
      const t = localStorage.getItem('fcl-replay-tv-v1');
      setProfile(p === 'auto' || LEVELS.includes(p as PerformanceLevel) ? p as PerformanceMode : 'auto');
      setTVPreference(t === 'auto' || t === 'on' || t === 'off' ? t : 'auto');
    } catch { /* privacy mode */ }
    setReady(true);
    // This is an origin quota estimate, NOT the device's physical ROM capacity.
    try { navigator.storage?.estimate?.().then(e => { if (alive && typeof e.quota === 'number') setDevice(d => ({...d,storage:e.quota})); }).catch(()=>{}); } catch { /* unsupported */ }
    return () => { alive = false; };
  }, [open]);
  useEffect(() => { if (ready && open) try { localStorage.setItem('fcl-replay-performance-v1',profile); localStorage.setItem('fcl-replay-tv-v1',tvPreference); } catch {} }, [ready,open,profile,tvPreference]);
  // Sample real frames in short windows; no per-frame React state updates.
  useEffect(() => {
    if (!open || !ready || !playing || profile !== 'auto' || typeof requestAnimationFrame !== 'function') return;
    let raf = 0, timer = 0, start = 0, prev = 0, frames = 0, slow = 0, bad = 0, good = 0;
    let cancelled = false;
    const sample = () => { if (cancelled || document.hidden) return; start=0; prev=0; frames=0; slow=0; raf=requestAnimationFrame(frame); };
    const frame = (now: number) => {
      if (cancelled || document.hidden) return;
      if (!start) { start=now; prev=now; } else { frames++; if(now-prev>70) slow++; prev=now; }
      if (now-start < 2200) { raf=requestAnimationFrame(frame); return; }
      const measured = Math.round(frames*1000/Math.max(1,now-start));
      setFps(measured);
      const poor = measured < 27 || (frames>0 && slow/frames > .18);
      const healthy = measured >= 50 && slow/Math.max(1,frames)<.03;
      bad = poor ? bad+1 : 0; good = healthy ? good+1 : 0;
      if (bad>=2) { bad=0; good=0; setAutoLevel(l=>LEVELS[Math.max(0,LEVELS.indexOf(l)-1)]); setReason('Sustained slow rendering'); }
      else if (good>=5) { good=0; setAutoLevel(l=>LEVELS[Math.min(LEVELS.indexOf(cap.current),LEVELS.indexOf(l)+1)]); setReason('Stable rendering'); }
      timer=window.setTimeout(sample,3500);
    };
    const visibility=()=>{cancelAnimationFrame(raf);window.clearTimeout(timer);bad=0;good=0;if(!document.hidden)timer=window.setTimeout(sample,1500);};
    document.addEventListener('visibilitychange',visibility); visibility();
    return()=>{cancelled=true;cancelAnimationFrame(raf);window.clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);};
  },[open,ready,playing,profile]);
  const level=profile==='auto'?autoLevel:profile;
  const tvMode=tvPreference==='on'||(tvPreference==='auto'&&device.kind==='Smart TV');
  return {device,profile,setProfile,tvPreference,setTVPreference,level,tvMode,fps,reason};
}

const DEFAULT_SPEED = 0.20;
const SPEEDS = [DEFAULT_SPEED, 0.5, 1, 2, 4];
const isKey = (b: ReplayBall) => !!b.wicket || b.runs >= 4;
const norm = (s: string) => stripDiacritics(s).replace(/\*/g, '').replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
const sameName = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const tx = x.split(' '), ty = y.split(' ');
  const [small, big] = tx.length <= ty.length ? [tx, ty] : [ty, tx];
  return small.length >= 2 && small.every(t => big.includes(t));
};
const two = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '0.00');

function dismissalShort(
  ball: ReplayBall,
  match: ReplayMatch,
  nickFn?: (name: string, team?: string) => string
) {
  if (!ball.wicket || !ball.simulated || ball.commentary || ball.runs || !ball.legal) return '';
  const info = deliveryDetail(ball, match);
  const bowlTeam = oppositionTeamOf(match, ball.inningsIndex);
  const rawFielder = info.fielder?.replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').trim() || '';
  const bowler = nickFn ? nickFn(ball.bowler, bowlTeam) : ball.bowler;
  const fielder = rawFielder ? (nickFn ? nickFn(rawFielder, bowlTeam) : rawFielder) : 'fielder';
  switch (info.dismissal) {
    case 'bowled': return `b ${bowler}`;
    case 'caught': return `c ${fielder} b ${bowler}`;
    case 'caught & bowled': return `c & b ${bowler}`;
    case 'lbw': return `lbw b ${bowler}`;
    case 'stumped': return `st ${fielder} b ${bowler}`;
    default: return `b ${bowler}`;
  }
}

function AutoScrollBox({
  className,
  role,
  startDelayMs = 750,
  endPauseMs = 1300,
  speedPxPerSec = 26,
  fitDurationMs,
  loop = true,
  children,
}: {
  className?: string;
  role?: string;
  startDelayMs?: number;
  endPauseMs?: number;
  speedPxPerSec?: number;
  fitDurationMs?: number;
  loop?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.scrollTop = 0;

    let raf = 0;
    let lastTs = 0;
    let startTs = performance.now() + startDelayMs;
    let pausedUntil = 0;
    let holding = false;
    let atEndSince = 0;
    let virtualTop = 0;

    const pauseUser = () => {
      pausedUntil = performance.now() + 2600;
      virtualTop = el.scrollTop;
      atEndSince = 0;
    };
    const onDown = () => { holding = true; pauseUser(); };
    const onUp = () => { holding = false; pauseUser(); };
    const onWheel = () => pauseUser();
    const onTouchStart = () => { holding = true; pauseUser(); };
    const onTouchEnd = () => { holding = false; pauseUser(); };

    el.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (!lastTs) { lastTs = now; return; }
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      const maxScroll = el.scrollHeight - el.clientHeight;
      // Only auto-scroll when the content genuinely overflows the visible box
      if (maxScroll <= 2) {
        atEndSince = 0;
        return;
      }

      if (holding || now < startTs || now < pausedUntil) {
        virtualTop = el.scrollTop;
        return;
      }

      if (Math.abs(el.scrollTop - virtualTop) > 4) {
        virtualTop = el.scrollTop;
      }

      if (virtualTop >= maxScroll - 0.5) {
        if (!atEndSince) atEndSince = now;
        if (loop && now - atEndSince >= endPauseMs) {
          el.scrollTop = 0;
          virtualTop = 0;
          atEndSince = 0;
          startTs = now + startDelayMs;
        }
        return;
      }

      atEndSince = 0;
      const dynamicSpeed = fitDurationMs
        ? Math.max(speedPxPerSec, Math.min(72, maxScroll / (fitDurationMs / 1000)))
        : speedPxPerSec;
      virtualTop = Math.min(maxScroll, virtualTop + dynamicSpeed * dt);
      el.scrollTop = virtualTop;
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, [startDelayMs, endPauseMs, speedPxPerSec, fitDurationMs, loop]);

  return <div ref={ref} className={className} role={role}>{children}</div>;
}

type FloatLayout = { x?: number; y?: number; w?: number; h?: number; collapsed?: boolean; size?: "S" | "M" | "L"; glass?: boolean; pinned?: boolean };
function FloatingStagePanel({ title, className, layout, update, extraOptions, headerActions, showPin, dockLayout, activeWake, onInteract, children }: { title: string; className: string; layout: FloatLayout; update: (v: FloatLayout) => void; extraOptions?: ReactNode; headerActions?: ReactNode; showPin?: boolean; dockLayout?: DockLayout; activeWake?: boolean; onInteract?: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const isCommentary = className === styles.stageCommentary;
  const isDockPanel = className === styles.stageDockPanel;
  useEffect(()=>{const el=panel.current;if(!el||className!==styles.sameStageBox||typeof ResizeObserver==='undefined')return;const measure=()=>{el.style.setProperty('--compare-font',`${Math.max(7,Math.min(28,el.clientWidth/17,layout.h!==undefined?el.clientHeight/9:Infinity))}px`);};measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();},[className,layout.h]);
  useEffect(() => {
    const body=bodyRef.current, el=panel.current; if(!isCommentary||!body||!el||layout.collapsed||layout.h!==undefined)return;
    const measure=()=>{const phone=window.matchMedia("(pointer: coarse), (max-width:700px)").matches; const count=phone?(layout.size=== "L"?3:2):(layout.size==="S"?2:layout.size==="L"?4:3); const rows=Array.from(body.children).slice(0,count) as HTMLElement[]; const height=rows.reduce((sum,row)=>sum+row.getBoundingClientRect().height,0); /* offsetHeight also works when the stage is rotated */ const natural=rows.reduce((sum,row)=>sum+row.offsetHeight,0); body.style.setProperty("--comment-height",`${Math.max(28,natural||height)+2}px`);};
    measure(); if(typeof ResizeObserver==='undefined')return; const observer=new ResizeObserver(measure); observer.observe(el); Array.from(body.children).slice(0,4).forEach(row=>observer.observe(row)); return()=>observer.disconnect();
  },[children,isCommentary,layout.collapsed,layout.h,layout.size]);
  const drag = useRef<{ id:number; x:number; y:number; left:number; top:number; w:number; h:number; pw:number; ph:number; rotated:boolean; resize:boolean } | null>(null);
  const clamp = (v:number,min:number,max:number) => Math.min(Math.max(min,max),Math.max(min,v));
  const start = (e:ReactPointerEvent<HTMLElement>, resize=false) => {
    if(e.button!==0 || !panel.current || (e.target as HTMLElement).closest('button')) return;
    onInteract?.();
    const el=panel.current, parent=el.offsetParent as HTMLElement | null;
    if(!parent)return;
    const r=parent.getBoundingClientRect();
    const rotated=parent.clientWidth>parent.clientHeight && r.height>r.width && parent.classList.contains(styles.stageFull);
    const startLeft=layout.x===undefined && getComputedStyle(el).transform!=='none' ? el.offsetLeft - el.offsetWidth/2 : el.offsetLeft;
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:startLeft,top:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,pw:parent.clientWidth,ph:parent.clientHeight,rotated,resize};
    e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault();
  };
  const move = (e:ReactPointerEvent<HTMLElement>) => {
    const d=drag.current; if(!d || d.id!==e.pointerId)return;
    onInteract?.();
    const dx=d.rotated?e.clientY-d.y:e.clientX-d.x,dy=d.rotated?d.x-e.clientX:e.clientY-d.y;
    if(d.resize){const w=clamp(d.w+dx,Math.min(140,d.pw-d.left),d.pw-d.left-4),h=clamp(d.h+dy,Math.min(72,d.ph-d.top),d.ph-d.top-4);update({...layout,x:d.left/d.pw,y:d.top/d.ph,w:w/d.pw,h:h/d.ph});}
    else update({...layout,x:clamp(d.left+dx,0,d.pw-d.w)/d.pw,y:clamp(d.top+dy,0,d.ph-d.h)/d.ph});
  };
  const stop=()=>{drag.current=null;};
  // Re-clamp after orientation or viewport changes, without resetting preferences.
  useEffect(()=>{const el=panel.current;const parent=el?.offsetParent as HTMLElement|null;if(!el||!parent||typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(()=>{if(drag.current||(layout.x===undefined&&layout.y===undefined))return;const pw=parent.clientWidth,ph=parent.clientHeight;if(!pw||!ph)return;const x=clamp(el.offsetLeft,0,pw-el.offsetWidth)/pw,y=clamp(el.offsetTop,0,ph-el.offsetHeight)/ph;if(el.offsetLeft+el.offsetWidth>pw+1||el.offsetTop+el.offsetHeight>ph+1)update({...layout,x,y});});observer.observe(parent);observer.observe(el);return()=>observer.disconnect();},[layout,update]);
  return <div ref={panel} onPointerDown={()=>onInteract?.()} className={`${className} ${styles.floatPanel} ${layout.collapsed?styles.floatCollapsed:''}`} data-collapsed={!!layout.collapsed} data-custom-height={layout.h!==undefined} data-size={layout.size||"M"} data-glass={!!layout.glass} data-pinned={!!layout.pinned} data-wake={!!activeWake} data-dock-layout={dockLayout||undefined} style={{...(layout.x!==undefined?{left:`${layout.x*100}%`,right:'auto',transform:'none'}:{}),...(layout.y!==undefined?{top:`${layout.y*100}%`,bottom:'auto'}:{}),...(layout.w!==undefined&&!layout.collapsed?{width:`${layout.w*100}%`}:{}),...(layout.h!==undefined&&!layout.collapsed?{height:`${layout.h*100}%`}:{})}}>
    <div className={styles.floatHeader} onPointerDown={e=>start(e)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
      <span title="Drag to move">⠿ {title}</span>
      {headerActions}
      {showPin && <button type="button" className={styles.pinBtn} aria-pressed={!!layout.pinned} onClick={()=>{onInteract?.();update({...layout,pinned:!layout.pinned});}} title={layout.pinned?'Pinned (stays open) — click to auto-collapse after 5.5s':'Unpinned (auto-collapses after 5.5s) — click to keep open'} aria-label={layout.pinned?'Unpin controls':'Pin controls open'}>{layout.pinned?'📌':'📍'}</button>}
      <button type="button" onClick={()=>{onInteract?.();const el=panel.current;const parent=el?.offsetParent as HTMLElement|null; if(el&&parent&&parent.clientWidth&&parent.clientHeight){const w=layout.collapsed?Math.max(el.offsetWidth,layout.w?layout.w*parent.clientWidth:parent.clientWidth*.28):el.offsetWidth;const h=layout.collapsed?Math.max(70,layout.h?layout.h*parent.clientHeight:parent.clientHeight*.35):32;update({...layout,x:clamp(el.offsetLeft,0,parent.clientWidth-w)/parent.clientWidth,y:clamp(el.offsetTop,0,parent.clientHeight-h)/parent.clientHeight,collapsed:!layout.collapsed});}else update({...layout,collapsed:!layout.collapsed});}} aria-expanded={!layout.collapsed} aria-label={`${layout.collapsed?'Expand':'Collapse'} ${title}`} title={layout.collapsed?'Expand controls':'Collapse to top pill'}>{layout.collapsed?'+':'−'}</button>
      <button type="button" title="Reset position to top center" aria-label={`Reset ${title}`} onClick={()=>{onInteract?.();update({collapsed:layout.collapsed,size:layout.size,glass:layout.glass,pinned:layout.pinned});}}>↺</button>
    </div>
    {!layout.collapsed&&<>{(isCommentary||className===styles.sameStageBox||isDockPanel)&&<div className={styles.commentOptions}><span>SIZE</span>{(["S","M","L"] as const).map(size=><button key={size} type="button" aria-pressed={(layout.size||"M")===size} onClick={()=>update({...layout,size,w:undefined,h:undefined})}>{size}</button>)}<button type="button" aria-pressed={!!layout.glass} onClick={()=>update({...layout,glass:!layout.glass})}>◇ Glass</button>{extraOptions}</div>}<div ref={bodyRef} className={styles.floatBody}>{children}</div><div className={styles.floatResize} role="presentation" title="Drag to resize" onPointerDown={e=>start(e,true)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>◢</div></>}
  </div>;
}

type ScorecardView = 'full' | 'hybrid' | 'nick';

function cleanDisplayName(raw: string): string {
  let s = String(raw || '').replace(/^\s*\d+[.)]\s*/, '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const tagMatch = s.match(/(\s*\((?:c|vc|wk|c\/wk|captain|vice[- ]?captain)\))$/i);
  let tag = '';
  if (tagMatch) {
    const rawTag = tagMatch[1].trim().replace(/^\(|\)$/g, '').toLowerCase();
    if (rawTag === 'c' || rawTag === 'captain') tag = ' (C)';
    else if (rawTag === 'vc' || rawTag.startsWith('vice')) tag = ' (VC)';
    else if (rawTag === 'wk') tag = ' (WK)';
    else if (rawTag === 'c/wk') tag = ' (C/WK)';
    else tag = ` (${rawTag.toUpperCase()})`;
    s = s.slice(0, s.length - tagMatch[1].length).trim();
  }
  const words = s.split(' ').filter(Boolean);
  // Drop accidental trailing duplicate word (e.g., "Md Kamal Hossain kamal" -> "Md Kamal Hossain")
  if (words.length >= 3) {
    const last = words[words.length - 1].toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, '');
    if (last.length >= 3 && words.slice(0, -1).some(w => w.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, '') === last)) {
      words.pop();
    }
  }
  const formatted = words.map((w) => {
    if (/[\u0980-\u09ff]/.test(w)) return w; // Keep Bangla untouched
    if (/^md\.?$/i.test(w)) return 'Md';
    if (/^[a-z]{2,}$/.test(w)) return w[0].toUpperCase() + w.slice(1);
    if (/^[A-Z]{3,}$/.test(w)) return w[0] + w.slice(1).toLowerCase();
    return w;
  });
  return formatted.join(' ') + tag;
}

function scorecardFilename(match: ReplayMatch, view: ScorecardView = 'hybrid') {
  const raw=match.date||''; const slash=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const day=slash?Number(slash[1]):iso?Number(iso[3]):0, month=slash?Number(slash[2]):iso?Number(iso[2]):0;
  const date=day>0&&day<=31&&month>0&&month<=12?`${day} ${months[month-1]}`:dateText(raw);
  const viewTag = view === 'hybrid' ? 'V1-Hybrid' : view === 'full' ? 'V2-Full' : 'V3-Nick';
  const [t0, t1] = matchTeams(match);
  const dayTag = isTestMatch(match) && !match.result && match.currentDay ? `Day${match.currentDay}-` : '';
  return `${date} ${t0} vs ${t1} (${dayTag}${viewTag})`.replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim()+'.png';
}

function dateText(value?: string) {
  if (!value) return 'Date unavailable';
  const iso = /^\d{4}-\d\d-\d\d(?:T|$)/.test(value);
  const slash = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) return `${slash[1].padStart(2, '0')}/${slash[2].padStart(2, '0')}/${slash[3]}`;
  if (!iso) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(d);
}

function chipClass(tag: CommentaryTag): string {
  switch (tag) {
    case 'four': return styles.chip4;
    case 'six': return styles.chip6;
    case 'wicket': return styles.chipW;
    case 'wide': case 'noball': case 'bye': case 'legbye': return styles.chipX;
    case 'dot': return styles.chip0;
    default: return styles.chip1;
  }
}

/* ---------- tiny synthesised sound effects (no audio files needed) ---------- */
function getAudioCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}
function noiseBuffer(ctx: AudioContext, seconds: number) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
function roar(ctx: AudioContext, level: number, seconds: number, freq: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, seconds);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.7;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(level, 0.0002), t + seconds * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start(t); src.stop(t + seconds);
}
function click(ctx: AudioContext, level: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.05);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 1800;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(Math.max(level, 0.0002), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(hp).connect(g).connect(ctx.destination);
  src.start(t); src.stop(t + 0.06);
}
function thump(ctx: AudioContext, level: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime;
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(50, t + 0.35);
  g.gain.setValueAtTime(Math.max(level, 0.0002), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + 0.42);
}
function playSfx(ctx: AudioContext, tag: CommentaryTag, v: number, lightweight = false) {
  if (lightweight) { if (tag === 'wicket') thump(ctx, .35*v); else if (tag !== 'dot') click(ctx,.25*v); return; }
  if (tag === 'dot') return;
  if (tag === 'wicket') { thump(ctx, 0.5 * v); roar(ctx, 0.16 * v, 1.5, 320); return; }
  click(ctx, 0.35 * v);
  if (tag === 'four') roar(ctx, 0.22 * v, 1.7, 900);
  if (tag === 'six') { roar(ctx, 0.38 * v, 2.8, 750); window.setTimeout(() => { if (ctx.state === 'running') roar(ctx, 0.2 * v, 1.6, 1200); }, 450); }
}

function coinTossSound(ctx: AudioContext, volume: number, landing: boolean) {
  if (ctx.state !== 'running' || volume <= 0) return;
  const start=ctx.currentTime;
  const hits=landing?[0,.075,.14]:[0,.11,.24];
  hits.forEach((delay,i)=>{
    [1850,2840,4290].forEach((hz,j)=>{
      const tone=ctx.createOscillator(), gain=ctx.createGain();
      const t=start+delay, duration=landing?.26:.18;
      tone.type='sine';tone.frequency.setValueAtTime(hz*(1-i*.07),t);tone.frequency.exponentialRampToValueAtTime(hz*.87,t+duration);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*.095/(1+i+j)),t+.005);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      tone.connect(gain).connect(ctx.destination);tone.start(t);tone.stop(t+duration+.01);
    });
  });
}

function SilverCoin({ playing, flipping, landed, face }: { playing: boolean; flipping: boolean; landed: boolean; face: "HEADS" | "TAILS" }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const CoinFace = ({ side, index,  }: { side: "HEADS" | "TAILS"; index: number }) => <div className={`fcl-silver-face fcl-face-${index}`} style={{animationPlayState:playing?'running':'paused'}}><svg viewBox="0 0 200 200" aria-label={side}>
      <defs>
        <linearGradient id={`${id}metal${index}`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#efd8af"/><stop offset=".22" stopColor="#8b6a43"/><stop offset=".48" stopColor="#c2a276"/><stop offset=".75" stopColor="#5b432c"/><stop offset="1" stopColor="#d2b187"/></linearGradient>
        <radialGradient id={`${id}field${index}`} cx="34%" cy="24%" r="84%"><stop stopColor="#bfa177"/><stop offset=".58" stopColor="#836646"/><stop offset="1" stopColor="#4a3727"/></radialGradient>
        <filter id={`${id}grain${index}`}><feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="2" seed="8"/><feColorMatrix type="saturate" values="0"/></filter>
        <filter id={`${id}relief${index}`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="-.7" dy="-.85" stdDeviation=".35" floodColor="#f8e6be" floodOpacity=".85"/><feDropShadow dx="1.25" dy="1.5" stdDeviation=".7" floodColor="#1f150d" floodOpacity=".96"/></filter>
        <clipPath id={`${id}clip${index}`}><circle cx="100" cy="100" r="91"/></clipPath>
        <path id={`${id}top${index}`} d="M 25,100 A 75,75 0 0,1 175,100"/>
        <path id={`${id}bottom${index}`} d="M 18,101 A 82,82 0 0,0 182,101"/>
      </defs>
      <circle cx="100" cy="100" r="97" fill={`url(#${id}metal${index})`} stroke="#3c2c1d" strokeWidth="2.2"/>
      <circle cx="100" cy="100" r="94.5" fill="none" stroke="#f0d9ae" strokeWidth="2"/>
      <circle cx="100" cy="100" r="91" fill={`url(#${id}field${index})`} stroke="#342518" strokeWidth="2"/>
      <rect width="200" height="200" clipPath={`url(#${id}clip${index})`} filter={`url(#${id}grain${index})`} opacity=".14" style={{mixBlendMode:'soft-light'}}/>
      <circle cx="100" cy="100" r="88.7" fill="none" stroke="#dcb98a" strokeWidth="1.9" strokeDasharray="1.1 2.2"/>
      <circle cx="100" cy="100" r="67" fill="none" stroke="#432f21" strokeWidth="2.1"/>
      <circle cx="100" cy="100" r="65.2" fill="none" stroke="#cbab80" strokeWidth=".9"/>
      <g fill="#e6cca2" fontFamily="Georgia,serif" fontWeight="700" letterSpacing=".28" filter={`url(#${id}relief${index})`}>
        <text fontSize="12.8"><textPath href={`#${id}top${index}`} startOffset="50%" textAnchor="middle" textLength="220" lengthAdjust="spacingAndGlyphs">FACEBOOK CRICKET LEAGUE</textPath></text>
        <text fontSize="10.5"><textPath href={`#${id}bottom${index}`} startOffset="50%" textAnchor="middle" textLength="180" lengthAdjust="spacingAndGlyphs">OFFICIAL FCL COIN</textPath></text>
      </g>
      <image href="/fcl-coin-logo.webp" x="78" y="40" width="44" height="44" style={{filter:'grayscale(1) sepia(.9) contrast(1.25) brightness(1.04) drop-shadow(.8px .8px 1px #1f150d)'}}/>
      <g transform="translate(14 20) scale(.86)" fill="#d5ba90" stroke="#ecd6ac" strokeWidth=".75" filter={`url(#${id}relief${index})`}>
      {side==='HEADS' ? <>
        <circle cx="92" cy="79" r="6.4"/>
        <path d="M89 88 Q98 84 102 91 L107 106 L100 111 L95 99 L90 113 L78 129 L71 126 L82 108 L83 95 Z"/>
        <path d="M95 93 L110 87 L119 74 L124 77 L114 92 L101 99 Z"/>
        <path d="M115 80 L127 66 Q131 63 134 66 L137 69 L121 84 Z"/>
        <path d="M96 106 L105 120 L118 126 L115 132 L101 127 L92 114 Z"/>
      </> : <>
        <rect x="82" y="79" width="5.5" height="51" rx="2"/>
        <rect x="96" y="79" width="5.5" height="51" rx="2"/>
        <rect x="110" y="79" width="5.5" height="51" rx="2"/>
        <rect x="80" y="75" width="21" height="3.8" rx="1.9"/>
        <rect x="101" y="75" width="18" height="3.8" rx="1.9"/>
        <path d="M78 126 L108 93 L113 88 L117 91 L112 97 L86 132 Z"/>
        <circle cx="122" cy="113" r="11.8"/>
        <path d="M116 103 Q128 111 126 122 M119 102 Q131 110 129 120" fill="none" stroke="#664d32" strokeWidth="1.6"/>
      </>}
      </g>
      <text x="100" y="151" textAnchor="middle" fill="#efd8ac" fontFamily="Georgia,serif" fontSize="17" fontWeight="700" letterSpacing="1.35" filter={`url(#${id}relief${index})`}>{side}</text>
    </svg></div>;

  if (!flipping) {
    return <div className={`fcl-coin-flight ${landed ? 'fcl-still fcl-landed' : 'fcl-still'} fcl-static-coin`} style={{animationPlayState:playing?'running':'paused'}}><div className={`fcl-coin ${face==='TAILS'?'fcl-land-tails':''}`} style={{animationPlayState:playing?'running':'paused'}}><CoinFace side={face} index={0} /></div></div>;
  }

  return <div className="fcl-coin-flight fcl-flipping" style={{animationPlayState:playing?'running':'paused'}}><div className={`fcl-coin ${face==='TAILS'?'fcl-land-tails':''}`} style={{animationPlayState:playing?'running':'paused'}}>
    <CoinFace side="HEADS" index={0} />
    <CoinFace side="TAILS" index={1} />
  </div></div>;
}


/* ---------- Premium PNG scorecard (3 selectable views: Full Auto-Height, Hybrid 4:5, Nickname 4:5) ---------- */
type ScFig = { name: string; overs: string; maidens?: number; runs: number; wickets: number; remark?: string };
type ScFow = { wicket: number; score: number; over: string; batter: string };
type ScWorm = {
  W: number; H: number; L: number; R: number; B: number;
  lines: string[]; wk: { i: number; cx: number; cy: number }[];
  yTicks: number[]; xTicks: number[]; target: number | null;
  x: (n: number) => number; y: (n: number) => number;
};
type ScorecardInput = {
  theme: 'light' | 'dark';
  view: ScorecardView;
  match: ReplayMatch;
  shortTeams: string[];
  specialTitle: string;
  target: number | null;
  statusBanner?: string;
  meta: { date: string; start: string; end?: string; venue: string; format: string; formatSub: string; duration: string; powerplay?: string };
  toss: string;
  squads: [string[], string[]];
  battingNames: string[][];
  rebatFlags: boolean[][];
  maidens: string[][];
  specialPerformers: { label: string; text: string }[];
  result: string;
  worm: ScWorm;
  chartLabel: string;
  bowling: ScFig[][];
  bowlingTeams: string[];
  fow: ScFow[][];
  dismissals: Map<number, string>[];
  nickVersion: number;
  footer: string;
  assets: { logo: string; stadium: string };
};

const SC_FONT = `"Segoe UI","Inter","Roboto","Noto Sans Bengali","Nirmala UI","Hind Siliguri","Helvetica Neue",Arial,sans-serif`;

async function renderScorecardPng(d: ScorecardInput): Promise<{ blob: Blob; width: number; height: number }> {
  const S = 2, W = 1080, X0 = 28, IW = W - 56;
  const isTestSc = isTestMatch(d.match);
  const innCount = d.match.innings.length;
  const [scTeam0, scTeam1] = matchTeams(d.match);
  const isFullView = d.view === 'full' || innCount !== 2;
  const dark = d.theme === 'dark';
  const P = dark ? {
    bg0: '#030d22', bg1: '#06214a', veil0: 'rgba(2,10,30,.58)', veil1: 'rgba(3,16,44,.78)', glowA: 'rgba(32,120,255,.34)', glowB: 'rgba(0,200,170,.20)',
    panel: 'rgba(6,26,58,.82)', panel2: 'rgba(10,42,86,.88)', line: 'rgba(70,190,255,.60)', text: '#ffffff', muted: '#9fd8ff', dim: 'rgba(255,255,255,.42)',
    gold: '#ffd54a', gold2: '#ffb300', cyan: '#2de9ff', red: '#ff4d5e', rowAlt: 'rgba(120,190,255,.10)', rowTop: 'rgba(255,213,74,.16)',
    frame: '#3fd0ff', ribbon: 'rgba(4,18,44,.86)'
  } : {
    bg0: '#d9eaf7', bg1: '#f3f9fe', veil0: 'rgba(238,247,255,.62)', veil1: 'rgba(224,238,250,.80)', glowA: 'rgba(60,160,255,.26)', glowB: 'rgba(0,190,160,.16)',
    panel: 'rgba(255,255,255,.88)', panel2: 'rgba(214,234,248,.95)', line: 'rgba(40,130,190,.60)', text: '#10304a', muted: '#0a6a91', dim: 'rgba(16,48,74,.50)',
    gold: '#8a5600', gold2: '#b57a00', cyan: '#007c9c', red: '#c42b3f', rowAlt: 'rgba(30,110,170,.08)', rowTop: 'rgba(214,150,0,.20)',
    frame: '#1a9bc8', ribbon: 'rgba(255,255,255,.90)'
  };
  const font = (size: number, weight: number | string = 700, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px ${SC_FONT}`;

  // Offscreen measurement canvas first so View 1 can compute exact auto-height before locking canvas size
  const measureCanvas = document.createElement('canvas');
  const mc = measureCanvas.getContext('2d');
  if (!mc) throw new Error('Canvas unavailable');

  const m = d.match;
  const sq0 = d.squads[0] ?? [];
  const sq1 = d.squads[1] ?? [];
  const hasSquads = sq0.length > 0 || sq1.length > 0;
  const squadGap = 10;
  const squadColW = (IW - squadGap) / 2;
  const squadInnerW = squadColW - 22;

  type SquadToken = { num: string; name: string; tag: string; comma: string };
  const parseSquadTokens = (list: string[]): SquadToken[] =>
    list.map((raw, idx) => {
      const cleaned = cleanDisplayName(raw);
      const tagMatch = cleaned.match(/(\s*\((?:C|VC|WK|C\/WK)\))$/i);
      const tag = tagMatch ? tagMatch[1] : '';
      const name = tag ? cleaned.slice(0, cleaned.length - tag.length).trim() : cleaned;
      return { num: `${idx + 1}. `, name, tag, comma: idx < list.length - 1 ? ', ' : '' };
    });

  const wrapSquadTokens = (tokens: SquadToken[], fs: number, maxW: number): SquadToken[][] => {
    if (!tokens.length) return [];
    const linesOut: SquadToken[][] = [];
    let curLine: SquadToken[] = [];
    let curW = 0;
    const tokWidth = (tk: SquadToken) => {
      mc.font = font(fs, 900); const wNum = mc.measureText(tk.num).width;
      mc.font = font(fs, 700); const wName = mc.measureText(tk.name).width;
      mc.font = font(fs, 900); const wTag = tk.tag ? mc.measureText(tk.tag).width : 0;
      mc.font = font(fs, 700); const wComma = tk.comma ? mc.measureText(tk.comma).width : 0;
      return wNum + wName + wTag + wComma;
    };
    for (const tk of tokens) {
      const tw = tokWidth(tk);
      if (curLine.length > 0 && curW + tw > maxW) {
        linesOut.push(curLine);
        curLine = [tk];
        curW = tw;
      } else {
        curLine.push(tk);
        curW += tw;
      }
    }
    if (curLine.length) linesOut.push(curLine);
    return linesOut;
  };

  const sqTokens0 = parseSquadTokens(sq0);
  const sqTokens1 = parseSquadTokens(sq1);

  const measureSquadsLayout = (scale: number) => {
    if (!hasSquads) return { h: 0, fs: 11, lh: 15, hdrH: 0, lines0: [] as SquadToken[][], lines1: [] as SquadToken[][] };
    const maxCount = Math.max(sqTokens0.length, sqTokens1.length);
    const targetMaxLines = maxCount <= 4 ? 2 : maxCount <= 7 ? 3 : maxCount <= 10 ? 4 : 5;
    let fs = isFullView
      ? (maxCount <= 7 ? 13.0 : maxCount <= 10 ? 12.6 : 12.3)
      : (maxCount <= 4 ? 13.4 : maxCount <= 7 ? 12.8 : maxCount <= 10 ? 12.2 : 11.5);
    fs = Math.max(10.6, fs * (0.93 + 0.07 * scale));
    let lines0 = wrapSquadTokens(sqTokens0, fs, squadInnerW);
    let lines1 = wrapSquadTokens(sqTokens1, fs, squadInnerW);
    while (Math.max(lines0.length, lines1.length) > targetMaxLines && fs > 10.4) {
      fs = Math.round((fs - 0.3) * 10) / 10;
      lines0 = wrapSquadTokens(sqTokens0, fs, squadInnerW);
      lines1 = wrapSquadTokens(sqTokens1, fs, squadInnerW);
    }
    const lineCount = Math.max(1, lines0.length, lines1.length);
    const lh = fs * 1.32;
    const hdrH = Math.max(18, 20.5 * scale);
    const h = hdrH + lineCount * lh + Math.max(8, 10 * scale);
    return { h, fs, lh, hdrH, lines0, lines1 };
  };

  /* ---------- sizing plan (supports 1–4 innings + auto-height for Test matches) ---------- */
  const rowCounts = m.innings.map((inn, i) => Math.max(inn.batters.length, (d.bowling[i] ?? []).length, 1));
  const rows = Math.max(2, rowCounts.reduce((a, b) => a + b, 0));
  const hasPP = !!d.meta.powerplay;
  const hasSP = d.specialPerformers.length > 0;
  const showMaidenCol = m.innings.map((inn, i) => isTestSc || (d.bowling[i] ?? []).some(b => b.maidens !== undefined) || (inn.maidens?.length ?? 0) > 0);
  const extraMaidens = m.innings.map((_, i) => !showMaidenCol[i] && (d.maidens[i]?.length ?? 0) > 0 && (d.bowling[i]?.length ?? 0) >= rowCounts[i]);
  const bandCount = Math.max(0, innCount - 1);
  // Pre-wrap Special Performers lines so nothing is ever cut off in Test matches
  const spWrapLines = (() => {
    if (!hasSP) return [] as string[];
    const items = d.specialPerformers.map(sp => {
      const lbl = sp.label.replace(/\s*\(An Inngs\)/i, '');
      return `${lbl}: ${sp.text}`;
    });
    mc.font = font(12.2, 800);
    const maxW = IW - 34;
    const out: string[] = [];
    let cur = '';
    for (const it of items) {
      const cand = cur ? `${cur}  ·  ${it}` : it;
      if (cur && mc.measureText(cand).width > maxW) {
        out.push(cur);
        cur = it;
      } else {
        cur = cand;
      }
    }
    if (cur) out.push(cur);
    return out.slice(0, 4);
  })();

  const spBaseH = !hasSP ? 0 : (spWrapLines.length <= 1 ? (isFullView ? 30 : 27) : (24 + spWrapLines.length * 17.5));
  const base = isTestSc
    ? { hdr: 46, kick: 22, teams: 40, meta: 38, pp: 20, toss: 25, innHdr: 33, th: 19, fow1: 52, fow2: 74, fow0: 24, target: 23, result: 40, bottom: 132, sp: Math.min(spBaseH, 54), foot: 16, gap: 3.6, bodyPad: 4.0, maidenStrip: 15 }
    : isFullView
    ? { hdr: 54, kick: 26, teams: 46, meta: 44, pp: 24, toss: 29, innHdr: 38, th: 22, fow1: 64, fow2: 100, fow0: 28, target: 28, result: 48, bottom: 156, sp: spBaseH, foot: 20, gap: 6.5, bodyPad: 6, maidenStrip: 18 }
    : { hdr: 48, kick: 23, teams: 42, meta: 40, pp: 22, toss: 26, innHdr: 35, th: 20, fow1: 62, fow2: 92, fow0: 26, target: 25, result: 43, bottom: 140, sp: spBaseH, foot: 18, gap: 5.2, bodyPad: 5.0, maidenStrip: 17 };

  const fowH = (i: number, sc: number) => {
    const cnt = d.fow[i]?.length ?? 0;
    if (!cnt && !m.innings[i].wickets) return base.fow0 * sc;
    return (cnt >= 9 ? base.fow2 : base.fow1) * sc;
  };
  const groupCount = 6 + innCount * 2 + bandCount + (hasPP ? 1 : 0) + (hasSquads ? 1 : 0) + (hasSP ? 1 : 0);

  const fixedFor = (sc: number) => {
    const sqPlan = measureSquadsLayout(sc);
    const innFixed = m.innings.reduce(
      (s, _, i) => s + (base.innHdr * sc + base.th * sc + base.bodyPad * sc * 2 + 5.5 * sc) + (extraMaidens[i] ? base.maidenStrip * sc : 0) + fowH(i, sc),
      0,
    );
    const fixed = base.hdr * sc + base.kick * sc + base.teams * sc + base.meta * sc
      + (hasPP ? base.pp * sc : 0) + base.toss * sc + sqPlan.h
      + innFixed + bandCount * base.target * sc + base.result * sc + base.bottom * sc
      + (hasSP ? base.sp * sc : 0) + base.foot * sc;
    const gaps = groupCount * base.gap * sc + 18 + 16;
    return { fixed, gaps, sqPlan };
  };

  let H = 1350;
  let f = 1;
  let rowH = 26;
  let squadLayout = measureSquadsLayout(1);

  if (isTestSc) {
    f = 0.96;
    const { fixed, gaps, sqPlan } = fixedFor(f);
    squadLayout = sqPlan;
    const targetRowH = rows > 36 ? 21.5 : rows > 24 ? 24.5 : 28;
    const rawH = fixed + gaps + rows * targetRowH;
    H = Math.max(1180, Math.min(3400, Math.ceil((rawH + 12) / 20) * 20));
    rowH = Math.max(17.5, Math.min(32, (H - fixed - gaps) / rows));
  } else if (isFullView) {
    f = 1;
    const { fixed, gaps, sqPlan } = fixedFor(1);
    squadLayout = sqPlan;
    const targetRowH = 34;
    const needed = fixed + gaps + rows * targetRowH;
    H = Math.max(1350, Math.ceil((needed + 10) / 20) * 20);
    rowH = Math.max(30, Math.min(40, (H - fixed - gaps) / rows));
  } else {
    H = 1350;
    const MIN_ROW = 21.8, MAX_ROW = 35;
    let plan = fixedFor(1);
    let calcRow = (H - plan.fixed - plan.gaps) / rows;
    while (calcRow < MIN_ROW && f > 0.72) {
      f = Math.round((f - 0.02) * 100) / 100;
      plan = fixedFor(f);
      calcRow = (H - plan.fixed - plan.gaps) / rows;
    }
    squadLayout = plan.sqPlan;
    rowH = Math.max(16.5, Math.min(MAX_ROW, calcRow));
  }

  const sz = (v: number) => v * f;
  const hHdr = sz(base.hdr), hKick = sz(base.kick), hTeams = sz(base.teams), hMeta = sz(base.meta), hPP = sz(base.pp), hToss = sz(base.toss);
  const hSquads = squadLayout.h;
  const hInnHdr = sz(base.innHdr), hTh = sz(base.th), pad = sz(base.bodyPad);
  const hMaidenStrip = sz(base.maidenStrip);
  const bodyH = (nr: number, extraM: boolean) => hTh + nr * rowH + pad * 2 + (extraM ? hMaidenStrip : 0);
  const hFows = m.innings.map((_, i) => fowH(i, f));
  const hTarget = sz(base.target), hResult = sz(base.result), hSP = sz(base.sp), hFoot = sz(base.foot);
  let hBottom = sz(base.bottom);
  const innH = (nr: number, hf: number, extraM: boolean) => hInnHdr + bodyH(nr, extraM) + sz(5.5) + hf;
  const allInnH = m.innings.reduce((s, _, i) => s + innH(rowCounts[i], hFows[i], extraMaidens[i]), 0);
  const used = 18 + hHdr + hKick + hTeams + hMeta + (hasPP ? hPP : 0) + hToss + hSquads
    + allInnH + bandCount * hTarget
    + hResult + hBottom + (hasSP ? hSP : 0) + hFoot + 16;
  let left = H - used - groupCount * sz(base.gap);
  const extraBottom = Math.max(0, Math.min(left * 0.55, 95)); hBottom += extraBottom; left -= extraBottom;
  const G = sz(base.gap) + Math.max(0, left) / groupCount;
  let y = 18;

  // Create actual target canvas with final computed W x H
  const canvas = document.createElement('canvas');
  canvas.width = W * S; canvas.height = H * S;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas unavailable');
  c.scale(S, S);
  c.textBaseline = 'alphabetic';

  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    const k = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + k, y); c.arcTo(x + w, y, x + w, y + h, k); c.arcTo(x + w, y + h, x, y + h, k); c.arcTo(x, y + h, x, y, k); c.arcTo(x, y, x + w, y, k); c.closePath();
  };
  const para = (x: number, y: number, w: number, h: number, sk: number, side: 'l' | 'r' | 'both' = 'both') => {
    const a = side === 'r' ? 0 : sk, b = side === 'l' ? 0 : sk;
    c.beginPath(); c.moveTo(x + a, y); c.lineTo(x + w, y); c.lineTo(x + w - b, y + h); c.lineTo(x, y + h); c.closePath();
  };
  const lin = (x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  type TO = { size: number; w?: number | string; color?: string | CanvasGradient; align?: CanvasTextAlign; max?: number; min?: number; italic?: boolean; alpha?: number; glow?: string; blur?: number };
  const T = (txt: string, x: number, y: number, o: TO): number => {
    let s = o.size; const wt = o.w ?? 700;
    c.font = font(s, wt, o.italic);
    let str = String(txt ?? '');
    if (o.max) {
      const mn = o.min ?? 8;
      while (c.measureText(str).width > o.max && s > mn) { s -= 0.5; c.font = font(s, wt, o.italic); }
      if (c.measureText(str).width > o.max) { const ch = Array.from(str); while (ch.length > 1 && c.measureText(ch.join('') + '…').width > o.max) ch.pop(); str = ch.join('') + '…'; }
    }
    c.save();
    c.textAlign = o.align ?? 'left'; c.fillStyle = o.color ?? P.text; c.globalAlpha = o.alpha ?? 1;
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = o.blur ?? 10; }
    c.fillText(str, x, y);
    c.restore();
    c.font = font(s, wt, o.italic);
    return c.measureText(str).width;
  };
  const loadImg = (src: string) => new Promise<HTMLImageElement | null>(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  const [logo, stadium] = await Promise.all([loadImg(d.assets.logo), loadImg(d.assets.stadium)]);

  /* ---------- background ---------- */
  c.fillStyle = lin(0, 0, 0, H, [[0, P.bg0], [1, P.bg1]]); c.fillRect(0, 0, W, H);
  if (stadium) {
    const r = Math.max(W / stadium.width, H / stadium.height), iw = stadium.width * r, ih = stadium.height * r;
    c.save(); c.globalAlpha = dark ? .62 : .38; c.drawImage(stadium, (W - iw) / 2, (H - ih) / 2, iw, ih); c.restore();
  }
  c.fillStyle = lin(0, 0, 0, H, [[0, P.veil0], [.5, P.veil1], [1, P.veil0]]); c.fillRect(0, 0, W, H);
  let rg = c.createRadialGradient(0, 0, 10, 0, 0, 760); rg.addColorStop(0, P.glowA); rg.addColorStop(1, 'transparent'); c.fillStyle = rg; c.fillRect(0, 0, W, H);
  rg = c.createRadialGradient(W, H, 10, W, H, 720); rg.addColorStop(0, P.glowB); rg.addColorStop(1, 'transparent'); c.fillStyle = rg; c.fillRect(0, 0, W, H);
  if (dark) {
    c.save(); c.globalAlpha = .10; c.fillStyle = '#9fe3ff';
    for (const [ax, bx] of [[80, 240], [300, 420], [760, 640], [980, 860]]) { c.beginPath(); c.moveTo(ax, 0); c.lineTo(ax + 60, 0); c.lineTo(bx + 120, 330); c.lineTo(bx - 120, 330); c.closePath(); c.fill(); }
    c.restore();
  }
  // frame
  c.save(); c.shadowColor = P.frame; c.shadowBlur = 18; c.lineWidth = 3; c.strokeStyle = lin(0, 0, W, H, [[0, P.frame], [.5, dark ? '#7a8cff' : '#3aa6d8'], [1, P.frame]]);
  rr(7, 7, W - 14, H - 14, 24); c.stroke(); c.restore();

  /* ---------- 1. header (compact broadcast bar) ---------- */
  {
    const h = hHdr, ls = Math.min(h - 4, 52);
    if (logo) { const r = Math.min(ls / logo.width, ls / logo.height); c.save(); c.shadowColor = P.cyan; c.shadowBlur = 12; c.drawImage(logo, X0 + 2, y + (h - logo.height * r) / 2, logo.width * r, logo.height * r); c.restore(); }
    const tx = X0 + 2 + ls + 10;
    const w1 = T('FCL', tx, y + h * .58, { size: h * .60, w: 900, italic: true, color: P.text, glow: dark ? P.cyan : undefined, blur: 12 });
    const w2 = T('ONLINE', tx + w1 + 8, y + h * .58, { size: h * .54, w: 800, italic: true, color: P.cyan, glow: dark ? P.cyan : undefined, blur: 10 });
    const brandW = w1 + 8 + w2;
    const w3 = T('OFFICIAL FACEBOOK CRICKET LEAGUE APP', tx + 2, y + h * .85, { size: h * .18, w: 700, color: P.muted, max: Math.min(340, brandW), min: 6.5 });
    const pw = Math.min(148, h * 2.7), ph = Math.min(34, h * .64), px = X0 + IW - pw - 2, py = y + (h - ph) / 2;
    const dx = tx + Math.max(brandW, 2 + w3) + 14;
    c.save(); c.strokeStyle = dark ? '#4196c8' : '#237ca7'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(dx, y + h * .18); c.lineTo(dx, y + h * .82); c.stroke(); c.restore();
    const sx = dx + 12, sloganMax = Math.max(30, px - sx - 14);
    c.font = font(h * .29, 800, true);
    const sloganW = Math.min(sloganMax, Math.max(c.measureText('Same Passion').width, c.measureText('New Era').width));
    const sloganCenter = sx + sloganW / 2;
    T('Same Passion', sloganCenter, y + h * .46, { size: h * .29, w: 800, italic: true, color: dark ? '#ffffff' : P.text, align: 'center', max: sloganMax, min: 9 });
    T('New Era', sloganCenter, y + h * .77, { size: h * .29, w: 800, italic: true, color: dark ? '#35e6ef' : P.cyan, align: 'center', max: sloganMax, min: 9 });
    // ● Status pill: DAY X STUMPS for ongoing Test, FINAL when completed
    const isOngoingTest = isTestSc && !d.match.result;
    const pillText = isOngoingTest ? `DAY ${d.match.currentDay || 1} STUMPS` : 'FINAL';
    const effPw = isOngoingTest ? Math.min(204, Math.max(pw + 44, h * 3.5)) : pw;
    const effPx = X0 + IW - effPw - 2;
    c.save();
    c.shadowColor = isOngoingTest ? 'rgba(245,158,11,.72)' : 'rgba(255,60,80,.75)';
    c.shadowBlur = 14;
    c.fillStyle = isOngoingTest
      ? lin(effPx, py, effPx, py + ph, [[0, '#f59e0b'], [1, '#b45309']])
      : lin(effPx, py, effPx, py + ph, [[0, '#ff4d5e'], [1, '#b3122a']]);
    rr(effPx, py, effPw, ph, 8); c.fill(); c.restore();
    c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,.55)'; rr(effPx, py, effPw, ph, 8); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(effPx + ph * .48, py + ph / 2, ph * .13, 0, 7); c.fill();
    T(pillText, effPx + effPw / 2 + ph * .18, py + ph * .67, { size: ph * (isOngoingTest ? .46 : .54), w: 900, color: '#fff', align: 'center', max: effPw - ph * .95, min: 10 });
    y += h + G;
  }

  /* ---------- 2. kicker (series / tournament title) ---------- */
  {
    const h = hKick, cy = y + h / 2;
    const label = (d.specialTitle || 'FINAL MATCH SCORECARD');
    c.font = font(h * .82, 800, true);
    const tw = Math.min(IW - 180, c.measureText(label).width);
    const tg = lin(0, y, 0, y + h, [[0, '#ffffff'], [1, P.cyan]]);
    T(label, W / 2, y + h * .78, { size: h * .82, w: 900, italic: true, color: dark ? tg : P.cyan, align: 'center', max: IW - 180, min: 13, glow: dark ? P.cyan : undefined, blur: 12 });
    const lx0 = X0 + 6, lx1 = W / 2 - tw / 2 - 16, rx0 = W / 2 + tw / 2 + 16, rx1 = X0 + IW - 6;
    c.fillStyle = lin(lx0, 0, lx1, 0, [[0, 'transparent'], [1, P.cyan]]); c.fillRect(lx0, cy - 1.3, Math.max(0, lx1 - lx0), 2.6);
    c.fillStyle = lin(rx0, 0, rx1, 0, [[0, P.cyan], [1, 'transparent']]); c.fillRect(rx0, cy - 1.3, Math.max(0, rx1 - rx0), 2.6);
    c.fillStyle = P.cyan; for (const dx of [lx1 + 4, rx0 - 4]) { c.beginPath(); c.moveTo(dx, cy - 5); c.lineTo(dx + 5, cy); c.lineTo(dx, cy + 5); c.lineTo(dx - 5, cy); c.closePath(); c.fill(); }
    y += h + G;
  }

  /* ---------- 3. teams banner (compact) ---------- */
  {
    const h = hTeams, mid = W / 2, vs = h * 1.02, sk = h * .34, gap = 4;
    const lw = mid - X0 - vs / 2 + 4, rw = X0 + IW - mid - vs / 2 + 4;
    const draw = (x: number, w: number, side: 'l' | 'r', g0: string, g1: string, bd: string, name: string) => {
      c.save(); c.shadowColor = bd; c.shadowBlur = 12;
      c.fillStyle = lin(x, 0, x + w, 0, side === 'l' ? [[0, g0], [1, g1]] : [[0, g1], [1, g0]]); para(x, y, w, h, sk, side === 'l' ? 'r' : 'l'); c.fill(); c.restore();
      c.lineWidth = 1.8; c.strokeStyle = bd; para(x, y, w, h, sk, side === 'l' ? 'r' : 'l'); c.stroke();
      const inner = w - sk - 28;
      T(name.toUpperCase(), x + w / 2, y + h * .68, { size: h * .54, w: 900, italic: true, color: '#fff', align: 'center', max: inner, min: 13, glow: 'rgba(0,0,0,.45)', blur: 5 });
    };
    draw(X0, lw - gap, 'l', '#082f6d', '#0b9ad4', '#6fe3ff', scTeam0);
    draw(mid + vs / 2 - 4 + gap, rw - gap, 'r', '#5e1330', '#d4414b', '#ffa1a8', scTeam1);
    // VS shield
    c.save(); const sx = mid, sy = y + h / 2, sw = vs * .46, sh = h * .52;
    c.shadowColor = P.cyan; c.shadowBlur = 14; c.fillStyle = lin(0, sy - sh, 0, sy + sh, [[0, '#1d7ad8'], [1, '#062a63']]);
    c.beginPath(); c.moveTo(sx - sw, sy - sh * .85); c.lineTo(sx, sy - sh); c.lineTo(sx + sw, sy - sh * .85); c.lineTo(sx + sw, sy + sh * .15); c.quadraticCurveTo(sx + sw * .9, sy + sh * .75, sx, sy + sh); c.quadraticCurveTo(sx - sw * .9, sy + sh * .75, sx - sw, sy + sh * .15); c.closePath(); c.fill(); c.restore();
    c.lineWidth = 2.2; c.strokeStyle = '#8fe9ff'; c.beginPath(); c.moveTo(sx - sw, sy - sh * .85); c.lineTo(sx, sy - sh); c.lineTo(sx + sw, sy - sh * .85); c.lineTo(sx + sw, sy + sh * .15); c.quadraticCurveTo(sx + sw * .9, sy + sh * .75, sx, sy + sh); c.quadraticCurveTo(sx - sw * .9, sy + sh * .75, sx - sw, sy + sh * .15); c.closePath(); c.stroke();
    T('VS', sx, sy + h * .14, { size: h * .42, w: 900, italic: true, color: '#fff', align: 'center' });
    y += h + G;
  }

  /* ---------- 4. meta tiles (compact, with Start + Closing time) ---------- */
  {
    const h = hMeta;
    const hasEnd = !!(d.meta.end && d.meta.end !== '—');
    const tiles: { k: string; v: string; sub?: string; w: number; icon: 'cal' | 'clock' | 'pin' | 'gear' | 'glass' }[] = [
      { k: 'DATE', v: d.meta.date, w: .175, icon: 'cal' },
      { k: hasEnd ? 'MATCH TIME' : 'START TIME', v: d.meta.start, sub: hasEnd ? `End: ${d.meta.end}` : undefined, w: .195, icon: 'clock' },
      { k: 'VENUE', v: d.meta.venue, w: .25, icon: 'pin' },
      { k: 'FORMAT', v: d.meta.format, sub: d.meta.formatSub, w: .225, icon: 'gear' },
      { k: 'DURATION', v: d.meta.duration, w: .155, icon: 'glass' }
    ];
    const gap = 6, tot = tiles.reduce((a, t) => a + t.w, 0), avail = IW - gap * (tiles.length - 1);
    let x = X0;
    for (const t of tiles) {
      const w = avail * t.w / tot;
      c.fillStyle = P.panel; rr(x, y, w, h, 9); c.fill(); c.lineWidth = 1.4; c.strokeStyle = P.line; rr(x, y, w, h, 9); c.stroke();
      const ix = x + 10 + h * .20, iy = y + h / 2, ir = h * .21;
      c.save(); c.strokeStyle = P.cyan; c.fillStyle = P.cyan; c.lineWidth = 1.8; c.lineCap = 'round'; c.lineJoin = 'round';
      if (t.icon === 'cal') { rr(ix - ir, iy - ir * .85, ir * 2, ir * 1.85, 3); c.stroke(); c.beginPath(); c.moveTo(ix - ir, iy - ir * .2); c.lineTo(ix + ir, iy - ir * .2); c.moveTo(ix - ir * .5, iy - ir * 1.15); c.lineTo(ix - ir * .5, iy - ir * .6); c.moveTo(ix + ir * .5, iy - ir * 1.15); c.lineTo(ix + ir * .5, iy - ir * .6); c.stroke(); }
      if (t.icon === 'clock') { c.beginPath(); c.arc(ix, iy, ir, 0, 7); c.stroke(); c.beginPath(); c.moveTo(ix, iy - ir * .6); c.lineTo(ix, iy); c.lineTo(ix + ir * .5, iy + ir * .3); c.stroke(); }
      if (t.icon === 'pin') { c.beginPath(); c.moveTo(ix, iy + ir * 1.15); c.bezierCurveTo(ix - ir * 1.5, iy - ir * .1, ix - ir, iy - ir * 1.1, ix, iy - ir * 1.1); c.bezierCurveTo(ix + ir, iy - ir * 1.1, ix + ir * 1.5, iy - ir * .1, ix, iy + ir * 1.15); c.stroke(); c.beginPath(); c.arc(ix, iy - ir * .25, ir * .38, 0, 7); c.stroke(); }
      if (t.icon === 'gear') { c.beginPath(); c.arc(ix, iy, ir * .55, 0, 7); c.stroke(); for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4; c.beginPath(); c.moveTo(ix + Math.cos(an) * ir * .8, iy + Math.sin(an) * ir * .8); c.lineTo(ix + Math.cos(an) * ir * 1.2, iy + Math.sin(an) * ir * 1.2); c.stroke(); } }
      if (t.icon === 'glass') { c.beginPath(); c.moveTo(ix - ir * .8, iy - ir); c.lineTo(ix + ir * .8, iy - ir); c.lineTo(ix, iy); c.lineTo(ix + ir * .8, iy + ir); c.lineTo(ix - ir * .8, iy + ir); c.lineTo(ix, iy); c.closePath(); c.stroke(); }
      c.restore();
      const tx = x + 10 + h * .20 + ir + 6, tw = w - (tx - x) - 7;
      T(t.k, tx, y + h * .31, { size: h * .24, w: 900, color: P.muted, max: tw });
      if (t.sub) {
        T(t.v, tx, y + h * .61, { size: h * .32, w: 900, color: P.text, max: tw, min: 9 });
        T(t.sub, tx, y + h * .90, { size: h * .24, w: 800, color: P.text, max: tw, min: 8, alpha: .88 });
      } else T(t.v, tx, y + h * .77, { size: h * .39, w: 900, color: P.text, max: tw, min: 9 });
      x += w + gap;
    }
    y += h + (hasPP ? 5 * f : G);
    if (hasPP) {
      c.fillStyle = P.panel; rr(X0, y, IW, hPP, 8); c.fill(); c.lineWidth = 1.3; c.strokeStyle = P.gold; rr(X0, y, IW, hPP, 8); c.stroke();
      const ppLabelW = T('POWERPLAY', X0 + 12, y + hPP * .71, { size: hPP * .52, w: 900, color: P.gold });
      T(d.meta.powerplay as string, X0 + 12 + ppLabelW + 14, y + hPP * .71, { size: hPP * .56, w: 900, color: P.text, max: IW - ppLabelW - 38, min: 9 });
      y += hPP + G;
    }
  }

  /* ---------- 5. toss ---------- */
  {
    const h = hToss;
    c.save(); c.shadowColor = P.gold; c.shadowBlur = 8; c.fillStyle = P.ribbon; rr(X0, y, IW, h, 9); c.fill(); c.restore();
    c.lineWidth = 1.6; c.strokeStyle = P.gold; rr(X0, y, IW, h, 9); c.stroke();
    const cw = 104 * f;
    c.fillStyle = lin(X0, 0, X0 + cw, 0, [[0, P.gold2], [1, dark ? '#e7a400' : '#cf9300']]); para(X0 + 1, y + 1, cw, h - 2, h * .3, 'r'); c.fill();
    T('TOSS', X0 + cw / 2 - 4, y + h * .70, { size: h * .54, w: 900, color: dark ? '#10243f' : '#fff', align: 'center' });
    T((d.toss || 'NOT RECORDED').toUpperCase() + (/[!.]$/.test(d.toss) ? '' : '!!'), X0 + cw + (IW - cw) / 2, y + h * .70, { size: h * .64, w: 900, color: P.gold, align: 'center', max: IW - cw - 26, min: 10, glow: dark ? P.gold2 : undefined, blur: 6 });
    y += h + G;
  }

  /* ---------- 5b. team squads (side-by-side, larger focus font, Title Case full names) ---------- */
  if (hasSquads) {
    const h = hSquads;
    const drawSquadCard = (
      sx: number,
      sw: number,
      teamName: string,
      shortCode: string,
      count: number,
      wrapped: SquadToken[][],
      isSecond: boolean
    ) => {
      const g0 = isSecond ? '#5e1330' : '#082f6d';
      const g1 = isSecond ? '#d4414b' : '#0b9ad4';
      const bd = isSecond ? (dark ? 'rgba(255,150,160,.62)' : 'rgba(195,55,75,.55)') : (dark ? 'rgba(90,210,255,.62)' : 'rgba(14,135,195,.55)');
      const numCol = isSecond ? (dark ? '#ff9aa4' : '#b2253a') : P.cyan;

      c.fillStyle = P.panel; rr(sx, y, sw, h, 10); c.fill();
      c.lineWidth = 1.5; c.strokeStyle = bd; rr(sx, y, sw, h, 10); c.stroke();

      const hh = squadLayout.hdrH;
      c.save();
      rr(sx + 1, y + 1, sw - 2, hh, 8);
      c.fillStyle = lin(sx, 0, sx + sw, 0, [[0, g0], [1, g1]]);
      c.fill();
      c.restore();

      const hdrTitle = `${teamName.toUpperCase()} SQUAD`;
      const countBadge = `${count} PLAYERS`;
      const bwBadge = T(countBadge, sx + sw - 10, y + hh * .74, { size: Math.max(9, hh * .52), w: 900, color: '#ffe694', align: 'right' });
      T(`${shortCode} · ${hdrTitle}`, sx + 10, y + hh * .74, { size: Math.max(10, hh * .58), w: 900, color: '#ffffff', max: sw - bwBadge - 26, min: 8.5 });

      const fs = squadLayout.fs;
      const lh = squadLayout.lh;
      const bodyTop = y + hh + Math.max(3, (h - hh - wrapped.length * lh) / 2);
      wrapped.forEach((lineTokens, li) => {
        let lx = sx + 11;
        const ly = bodyTop + li * lh + fs * .88;
        for (const tk of lineTokens) {
          lx += T(tk.num, lx, ly, { size: fs, w: 900, color: numCol });
          lx += T(tk.name, lx, ly, { size: fs, w: 700, color: P.text });
          if (tk.tag) {
            lx += T(tk.tag, lx, ly, { size: fs, w: 900, color: P.gold });
          }
          if (tk.comma) {
            lx += T(tk.comma, lx, ly, { size: fs, w: 700, color: P.muted });
          }
        }
      });
    };

    drawSquadCard(X0, squadColW, scTeam0, d.shortTeams[0], sq0.length, squadLayout.lines0, false);
    drawSquadCard(X0 + squadColW + squadGap, squadColW, scTeam1, d.shortTeams[1] || 'OPP', sq1.length, squadLayout.lines1, true);
    y += h + G;
  }

  /* ---------- 6. innings ---------- */
  const inningsBlock = (i: number, nr: number, hf: number, extraM: boolean) => {
    const inn = m.innings[i], red = i % 2 === 1;
    const g0 = red ? '#5e1330' : '#082f6d', g1 = red ? '#d4414b' : '#0b9ad4', bd = red ? '#ffa1a8' : '#6fe3ff';
    // header bar
    const h = hInnHdr;
    c.save(); c.shadowColor = bd; c.shadowBlur = 10; c.fillStyle = lin(X0, 0, X0 + IW, 0, [[0, g0], [1, g1]]); rr(X0, y, IW, h, 10); c.fill(); c.restore();
    c.lineWidth = 1.8; c.strokeStyle = bd; rr(X0, y, IW, h, 10); c.stroke();
    // badge
    const bx = X0 + 12 + h * .44, by = y + h / 2, br = h * .40;
    c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 6; c.fillStyle = lin(0, by - br, 0, by + br, [[0, '#ffffff'], [1, '#bfd9ee']]); c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); c.restore();
    c.lineWidth = 2.2; c.strokeStyle = g0; c.beginPath(); c.arc(bx, by, br - 2.5, 0, 7); c.stroke();
    T((d.shortTeams[norm(inn.team) === norm(scTeam0) ? 0 : 1] || inn.team).slice(0, 4), bx, by + br * .28, { size: br * .84, w: 900, color: g0, align: 'center', max: br * 1.55, min: 7 });

    // Innings ordinal badge + team name + innings summary strip (4s/6s/RR)
    const scoreTxt = `${inn.total}/${inn.wickets}${inn.declared ? 'd' : ''}`, ovTxt = `(${String(inn.overs).replace(/\.0$/, '.0')} Ov)`;
    const sw = Math.min(285, IW * .30);
    const px = X0 + IW - sw - 6, py = y + 4.5, ph = h - 9;

    const innTag = inningsOrdinalLabel(i);
    const tagX = X0 + 12 + h * .88 + 8;
    const tagW = Math.max(30, h * .95);
    c.fillStyle = 'rgba(255,255,255,.18)'; rr(tagX, y + h * .20, tagW, h * .60, 5); c.fill();
    T(innTag, tagX + tagW / 2, y + h * .64, { size: Math.max(8.5, h * .34), w: 900, color: '#ffe694', align: 'center' });

    const foursTot = inn.batters.reduce((sum, b) => sum + b.fours, 0);
    const sixesTot = inn.batters.reduce((sum, b) => sum + b.sixes, 0);
    const [ovW, ovB] = String(inn.overs).split('.').map(Number);
    const innLegal = (ovW || 0) * 6 + (ovB || 0);
    const rrTxt = innLegal ? (inn.total * 6 / innLegal).toFixed(2) : '—';
    const extPart = inn.extras && inn.extras > 0 ? `Ext:${inn.extras} · ` : '';
    const metaChip = `${extPart}4s:${foursTot} · 6s:${sixesTot} · RR ${rrTxt}`;
    c.font = font(Math.max(8.5, h * .30), 800);
    const metaChipW = c.measureText(metaChip).width + 14;
    const metaChipX = px - metaChipW - 10;
    c.fillStyle = 'rgba(2,12,34,.35)'; rr(metaChipX, y + h * .22, metaChipW, h * .56, 5); c.fill();
    T(metaChip, metaChipX + metaChipW / 2, y + h * .63, { size: Math.max(8.5, h * .30), w: 800, color: '#e2f4ff', align: 'center' });

    const teamX = tagX + tagW + 8;
    T(inn.team.toUpperCase(), teamX, y + h * .68, { size: h * .56, w: 900, italic: true, color: '#fff', max: Math.max(80, metaChipX - teamX - 10), min: 11, glow: 'rgba(0,0,0,.45)', blur: 5 });

    // score pill
    c.fillStyle = 'rgba(2,12,34,.62)'; para(px, py, sw, ph, ph * .45, 'l'); c.fill(); c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,.55)'; para(px, py, sw, ph, ph * .45, 'l'); c.stroke();
    c.font = font(ph * .80, 900); const wScore = c.measureText(scoreTxt).width; c.font = font(ph * .50, 800); const wOv = c.measureText(ovTxt).width;
    const sc = Math.min(1, (sw - ph * .85) / (wScore + wOv + 8));
    const total = (wScore + wOv + 8) * sc, sx0 = px + sw / 2 + ph * .14 - total / 2;
    T(scoreTxt, sx0, py + ph * .77, { size: ph * .80 * sc, w: 900, color: '#fff', glow: 'rgba(255,255,255,.35)', blur: 6 });
    T(ovTxt, sx0 + wScore * sc + 8 * sc, py + ph * .74, { size: ph * .50 * sc, w: 800, color: '#fff', alpha: .92 });
    y += h;

    // body panel
    const bh = bodyH(nr, extraM);
    c.fillStyle = P.panel; rr(X0, y, IW, bh, 9); c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.line; rr(X0, y, IW, bh, 9); c.stroke();
    const colGap = 14;
    const batRatio = isFullView ? 0.56 : d.view === 'hybrid' ? 0.575 : 0.575;
    const bw = Math.round((IW - pad * 2 - colGap) * batRatio), ow = IW - pad * 2 - colGap - bw;
    const bxL = X0 + pad, bxR = bxL + bw + colGap;
    const fs = isFullView ? Math.max(12.5, Math.min(rowH * .44, 16.5)) : Math.max(10.5, Math.min(rowH * .62, 18.5));
    const hs = Math.max(9.5, Math.min(hTh * .54, 13));

    const head = (x: number, w: number, title: string, cols: { k: string; w: number }[], tone: string) => {
      c.fillStyle = P.panel2; rr(x, y + pad * .6, w, hTh, 6); c.fill();
      let cr = x + w - 8; const edges: number[] = [];
      for (let k = cols.length - 1; k >= 0; k--) { edges[k] = cr; cr -= cols[k].w; }
      T(title, x + 10, y + pad * .6 + hTh * .72, { size: hs + 1, w: 900, color: tone, max: edges[0] - cols[0].w - x - 14, min: 8 });
      cols.forEach((col, k) => T(col.k, edges[k], y + pad * .6 + hTh * .72, { size: hs, w: 800, color: P.muted, align: 'right' }));
      return edges;
    };
    c.font = font(fs, 800);
    const numGap = Math.max(11, Math.round(fs * 0.78));
    const colW = (sample: string, minW: number, extra = 0) =>
      Math.max(minW, Math.ceil(c.measureText(sample).width) + numGap + extra);
    const bCols = [
      { k: 'R', w: colW('199', 44) },
      { k: 'B', w: colW('99', 40) },
      { k: '4s', w: colW('19', 38) },
      { k: '6s', w: colW('19', 38) },
      { k: 'SR', w: colW('600.00', 68, 4) },
    ];
    const hasMCol = showMaidenCol[i];
    const oCols = hasMCol
      ? [
          { k: 'O', w: colW('10.0', 40) },
          { k: 'M', w: colW('9', 28) },
          { k: 'R', w: colW('99', 38) },
          { k: 'W', w: colW('10', 32) },
          { k: 'ECON', w: colW('36.00', 54, 2) },
        ]
      : [
          { k: 'O', w: colW('10.0', 46) },
          { k: 'R', w: colW('99', 44) },
          { k: 'W', w: colW('10', 36) },
          { k: 'ECON', w: colW('36.00', 62, 4) },
        ];
    const bE = head(bxL, bw, 'BATTING', bCols, P.cyan);
    const oE = head(bxR, ow, `BOWLING · ${d.bowlingTeams[i]}`.toUpperCase(), oCols, P.gold);
    const ry0 = y + pad * .6 + hTh + pad * .4;
    const bat = inn.batters, bowl = d.bowling[i];
    const topRuns = Math.max(-1, ...bat.map(b => b.runs));
    const topIdx = bat.findIndex(b => b.runs === topRuns && topRuns > 0);
    const topW = Math.max(0, ...bowl.map(b => b.wickets));
    const topBowl = topW > 0 ? bowl.reduce((bi, b, k) => (b.wickets > bowl[bi].wickets || (b.wickets === bowl[bi].wickets && b.runs < bowl[bi].runs) ? k : bi), 0) : -1;

    for (let k = 0; k < nr; k++) {
      const ry = ry0 + k * rowH, tb = ry + rowH * .5 + fs * .35;
      if (k % 2 === 1) { c.fillStyle = P.rowAlt; c.fillRect(bxL, ry, bw, rowH); c.fillRect(bxR, ry, ow, rowH); }
      const b = bat[k];
      if (b) {
        if (k === topIdx) { c.fillStyle = P.rowTop; c.fillRect(bxL, ry, bw, rowH); }
        const notOut = b.out === false || (b.out === undefined && /\*\s*$/.test(b.name));
        const isRebat = !!d.rebatFlags[i]?.[k];
        const dismissal = notOut ? 'Not Out' : d.dismissals[i].get(k);
        const displayBase = (d.battingNames[i]?.[k] || b.name).replace(/\*\s*$/, '').trim();
        const nm = displayBase + (notOut ? '*' : '');
        const rebatTxt = isRebat ? ' (2nd)' : '';
        const nameX = bxL + 10;
        const nameRoom = bE[0] - bCols[0].w - nameX - 8;
        const nameWeight = k === topIdx ? 900 : 800;

        if (isFullView) {
          // VIEW 1: 2-line spacious batting row (Line 1: Full Name + (2nd), Line 2: Nickname Dismissal)
          const line1Size = Math.min(16.5, Math.max(12.5, rowH * .44));
          const line2Size = Math.min(12.2, Math.max(10, rowH * .32));
          const y1 = dismissal ? ry + rowH * .44 : tb;
          const y2 = ry + rowH * .84;
          c.font = font(line2Size, 800);
          const rebatW = rebatTxt ? c.measureText(rebatTxt).width : 0;
          const drawnW = T(nm, nameX, y1, { size: line1Size, w: nameWeight, color: P.text, max: Math.max(40, nameRoom - rebatW), min: 10 });
          if (rebatTxt) {
            T(rebatTxt, nameX + drawnW, y1, { size: Math.max(9.5, line1Size * .72), w: 800, color: P.gold });
          }
          if (dismissal) {
            T(dismissal, nameX, y2, { size: line2Size, w: 700, color: notOut ? P.cyan : P.muted, max: nameRoom, min: 9 });
          }
        } else {
          // VIEW 2 (Hybrid) & VIEW 3 (Nick): Crisp 1-line layout
          const nameSize = Math.min(18.5, Math.max(11.2, rowH * .64));
          const detailSize = Math.min(13, Math.max(9.2, rowH * .46));
          c.font = font(detailSize, 800);
          const rebatW = rebatTxt ? c.measureText(rebatTxt).width : 0;
          if (dismissal) {
            const gap = 5;
            const sep = '·';
            c.font = font(detailSize, 700);
            const sepW = c.measureText(sep).width;
            const detailW = c.measureText(dismissal).width;
            c.font = font(nameSize, nameWeight);
            const naturalName = c.measureText(nm).width + rebatW;
            const available = nameRoom - gap * 2 - sepW;
            const minNameShare = d.view === 'hybrid' ? 0.50 : 0.42;
            const nameBudget = Math.min(naturalName, Math.max(available * minNameShare, available - detailW));
            const pureBudget = Math.max(24, nameBudget - rebatW);
            const nw = notOut ? (() => {
              c.font = font(nameSize, nameWeight);
              const starW = c.measureText('*').width;
              const fitted = T(nm.slice(0, -1), nameX, tb, { size: nameSize, w: nameWeight, color: P.text, max: Math.max(1, pureBudget - starW), min: 8.5 });
              return fitted + T('*', nameX + fitted, tb, { size: nameSize, w: nameWeight, color: P.text });
            })() : T(nm, nameX, tb, { size: nameSize, w: nameWeight, color: P.text, max: pureBudget, min: 8.5 });
            const rw = rebatTxt ? T(rebatTxt, nameX + nw, tb, { size: Math.max(8.5, detailSize * .92), w: 800, color: P.gold }) : 0;
            const sepX = nameX + nw + rw + gap;
            T(sep, sepX, tb, { size: detailSize, w: 700, color: P.muted });
            const detailX = sepX + sepW + gap;
            T(dismissal, detailX, tb, { size: detailSize, w: 700, color: notOut ? P.cyan : P.muted, max: Math.max(20, nameX + nameRoom - detailX), min: 8 });
          } else {
            const nw = T(nm, nameX, tb, { size: nameSize, w: nameWeight, color: P.text, max: Math.max(24, nameRoom - rebatW), min: 8.5 });
            if (rebatTxt) T(rebatTxt, nameX + nw, tb, { size: Math.max(8.5, detailSize * .92), w: 800, color: P.gold });
          }
        }
        const vals = [b.runs, b.balls, b.fours, b.sixes, b.balls ? two(b.runs * 100 / b.balls) : '—'];
        vals.forEach((v, q) => T(String(v), bE[q], tb, { size: fs, w: q === 0 ? 900 : 700, color: q === 0 && k === topIdx ? P.gold : P.text, align: 'right', alpha: q > 1 && !v ? .45 : 1, max: Math.max(20, bCols[q].w - numGap + 2), min: 9 }));
      }
      const o = bowl[k];
      if (o) {
        if (k === topBowl) { c.fillStyle = P.rowTop; c.fillRect(bxR, ry, ow, rowH); }
        const bNameSize = isFullView ? Math.min(16.5, Math.max(12.2, rowH * .44)) : Math.min(18.5, Math.max(11.2, rowH * .64));
        const bRemark = o.remark ? ` (${o.remark})` : '';
        const bowlMaxW = oE[0] - oCols[0].w - bxR - 12;
        if (isFullView && bRemark) {
          const y1 = ry + rowH * .44;
          const y2 = ry + rowH * .84;
          T(o.name, bxR + 10, y1, { size: bNameSize, w: k === topBowl ? 900 : 800, color: P.text, max: bowlMaxW, min: 10 });
          T(o.remark!.toUpperCase(), bxR + 10, y2, { size: Math.min(11.5, Math.max(9.5, rowH * .30)), w: 800, color: P.gold, max: bowlMaxW, min: 8.5 });
        } else if (bRemark) {
          c.font = font(bNameSize, k === topBowl ? 900 : 800);
          const nw = T(o.name, bxR + 10, tb, { size: bNameSize, w: k === topBowl ? 900 : 800, color: P.text, max: bowlMaxW * .66, min: 8.5 });
          T(bRemark, bxR + 10 + nw, tb, { size: Math.min(12.5, Math.max(8.8, rowH * .44)), w: 800, color: P.gold, max: Math.max(20, bowlMaxW - nw), min: 8 });
        } else {
          T(o.name, bxR + 10, tb, { size: bNameSize, w: k === topBowl ? 900 : 800, color: P.text, max: bowlMaxW, min: 8.5 });
        }
        const [whole, part] = String(o.overs).split('.').map(Number);
        const legal = (whole || 0) * 6 + (part || 0);
        const econTxt = legal ? two(o.runs * 6 / legal) : '—';
        if (hasMCol) {
          const lastTok = (s: string) => norm(s).split(' ').pop() || '';
          const mVal = o.maidens !== undefined
            ? o.maidens
            : ((inn.maidens ?? []).find(md => norm(md.name) === norm(o.name) || lastTok(md.name) === lastTok(o.name))?.count ?? 0);
          [o.overs, mVal, o.runs, o.wickets, econTxt].forEach((v, q) => T(String(v), oE[q], tb, {
            size: fs,
            w: q === 3 ? 900 : (q === 1 && Number(v) > 0 ? 900 : 700),
            color: q === 3 && o.wickets > 0 ? P.gold : (q === 1 && Number(v) > 0 ? P.cyan : P.text),
            align: 'right',
            alpha: q === 1 && Number(v) === 0 ? .45 : 1,
            max: Math.max(18, oCols[q].w - numGap + 2),
            min: 8.5,
          }));
        } else {
          [o.overs, o.runs, o.wickets, econTxt].forEach((v, q) => T(String(v), oE[q], tb, { size: fs, w: q === 2 ? 900 : 700, color: q === 2 && o.wickets > 0 ? P.gold : P.text, align: 'right', max: Math.max(20, oCols[q].w - numGap + 2), min: 9 }));
        }
      }
    }
    if (!bowl.length) T('Bowling figures not recorded', bxR + 10, ry0 + rowH * .7, { size: fs * .8, w: 600, color: P.dim, italic: true, max: ow - 20 });

    // MAIDENS strip inside bowling panel (reuses empty row if bowl.length < nr, else dedicated bottom strip)
    if (!hasMCol && d.maidens[i].length > 0) {
      const mStripH = Math.min(rowH - 2, Math.max(15, hMaidenStrip - 2));
      const mY = extraM
        ? ry0 + nr * rowH + 2
        : ry0 + bowl.length * rowH + Math.max(1, (rowH - mStripH) / 2);
      c.fillStyle = dark ? 'rgba(14, 165, 233, .16)' : 'rgba(14, 116, 144, .12)';
      rr(bxR + 4, mY, ow - 8, mStripH, 5); c.fill();
      c.lineWidth = 1; c.strokeStyle = dark ? 'rgba(56, 189, 248, .45)' : 'rgba(14, 116, 144, .35)';
      rr(bxR + 4, mY, ow - 8, mStripH, 5); c.stroke();
      const mFs = Math.max(9, Math.min(12, mStripH * .64));
      const mBaseY = mY + mStripH * .5 + mFs * .34;
      const mLblW = T('MAIDENS:', bxR + 11, mBaseY, { size: mFs, w: 900, color: P.cyan });
      T(d.maidens[i].join(' · '), bxR + 11 + mLblW + 6, mBaseY, { size: mFs, w: 800, color: P.text, max: ow - mLblW - 26, min: 8 });
    }

    y += bh + sz(5.5);

    // FOW (broadcast-grade chips with accent bar, score pill & prominent batter name)
    const fw = d.fow[i];
    c.fillStyle = P.panel; rr(X0, y, IW, hf, 9); c.fill(); c.lineWidth = 1.3; c.strokeStyle = P.line; rr(X0, y, IW, hf, 9); c.stroke();
    const tab = 'FALL OF WICKETS', tabH = Math.max(13, 17 * f), tabW = 142 * f + 26;
    c.save(); c.shadowColor = dark ? 'rgba(45,233,255,.28)' : 'rgba(10,76,112,.18)'; c.shadowBlur = 6;
    c.fillStyle = dark ? lin(X0 + 16, 0, X0 + 16 + tabW, 0, [[0, '#0a3a72'], [1, '#0e6499']]) : lin(X0 + 16, 0, X0 + 16 + tabW, 0, [[0, '#b9def4'], [1, '#d7effd']]);
    para(X0 + 16, y - tabH * .5, tabW, tabH, tabH * .5); c.fill(); c.restore();
    c.lineWidth = 1.2; c.strokeStyle = P.cyan; para(X0 + 16, y - tabH * .5, tabW, tabH, tabH * .5); c.stroke();
    T(tab, X0 + 16 + tabW / 2, y + tabH * .23, { size: tabH * .62, w: 900, color: dark ? '#fff' : '#083f5e', align: 'center' });

    const fowPalette = [
      { stroke: '#06b6d4', darkFill: 'rgba(8,46,72,.94)', lightFill: '#ecfeff', pillBg: dark ? 'rgba(34,211,238,.20)' : '#cffafe', pillText: dark ? '#67e8f9' : '#0e7490' },
      { stroke: '#3b82f6', darkFill: 'rgba(12,38,78,.94)', lightFill: '#eff6ff', pillBg: dark ? 'rgba(59,130,246,.24)' : '#dbeafe', pillText: dark ? '#93c5fd' : '#1d4ed8' },
      { stroke: '#f59e0b', darkFill: 'rgba(56,36,12,.92)', lightFill: '#fffbeb', pillBg: dark ? 'rgba(245,158,11,.24)' : '#fef3c7', pillText: dark ? '#fcd34d' : '#b45309' },
      { stroke: '#f43f5e', darkFill: 'rgba(60,18,36,.92)', lightFill: '#fff1f2', pillBg: dark ? 'rgba(244,63,94,.24)' : '#ffe4e6', pillText: dark ? '#fda4af' : '#be123c' },
      { stroke: '#8b5cf6', darkFill: 'rgba(40,22,74,.92)', lightFill: '#f5f3ff', pillBg: dark ? 'rgba(139,92,246,.24)' : '#ede9fe', pillText: dark ? '#c4b5fd' : '#6d28d9' },
      { stroke: '#10b981', darkFill: 'rgba(8,50,42,.92)', lightFill: '#ecfdf5', pillBg: dark ? 'rgba(16,185,129,.22)' : '#d1fae5', pillText: dark ? '#6ee7b7' : '#047857' },
    ];

    const drawFowChip = (x: number, cy0: number, cwid: number, chH: number, e: ScFow, palIdx: number, compact: boolean) => {
      const pal = fowPalette[palIdx % fowPalette.length];
      const rad = compact ? 6.5 : 7.5;
      // Soft tinted card with subtle elevation shadow
      c.save();
      c.shadowColor = dark ? 'rgba(0,0,0,.38)' : 'rgba(15,45,75,.10)';
      c.shadowBlur = 5;
      c.shadowOffsetY = 1.5;
      c.fillStyle = lin(x, cy0, x, cy0 + chH, [
        [0, dark ? pal.darkFill : pal.lightFill],
        [1, dark ? 'rgba(4,16,38,.96)' : '#ffffff'],
      ]);
      rr(x, cy0, cwid, chH, rad);
      c.fill();
      c.restore();

      // Clipped crisp left accent stripe
      c.save();
      rr(x, cy0, cwid, chH, rad);
      c.clip();
      c.fillStyle = pal.stroke;
      c.fillRect(x, cy0, 4, chH);
      c.restore();

      // Crisp colored outline
      c.lineWidth = 1.3;
      c.strokeStyle = pal.stroke;
      rr(x, cy0, cwid, chH, rad);
      c.stroke();

      // Top bar: Standard-size Wicket-Score pill (left) + high-contrast Over label (right)
      const fsTop = compact ? Math.max(11.4, Math.min(13.6, chH * .36)) : Math.max(12.0, Math.min(14.2, chH * .31));
      const pillH = fsTop + (compact ? 3.2 : 3.8);
      const pillY = cy0 + (compact ? 2.0 : 3.0);
      const scoreTxtChip = `${e.wicket}-${e.score}`;
      c.font = font(fsTop, 900);
      const pillPadX = compact ? 5.5 : 6.5;
      const pillW = Math.min(cwid * .50, c.measureText(scoreTxtChip).width + pillPadX * 2);
      const pillX = x + 7.5;
      c.fillStyle = pal.pillBg;
      rr(pillX, pillY, pillW, pillH, pillH * .42);
      c.fill();
      T(scoreTxtChip, pillX + pillW / 2, pillY + pillH * .77, { size: fsTop, w: 900, color: pal.pillText, align: 'center', max: pillW - 4, min: 9.5 });

      const ovColor = dark ? '#cbeeff' : '#164566';
      T(`${e.over} Ov`, x + cwid - 6.5, pillY + pillH * .78, { size: fsTop * .96, w: 800, color: ovColor, align: 'right', max: Math.max(34, cwid - pillW - 18), min: 9 });

      // Bottom centerpiece: Bold, clear Batter Name
      const fsBat = compact ? Math.max(13.0, Math.min(16.8, chH * .42)) : Math.max(14.5, Math.min(18.2, chH * .40));
      const batBaseY = cy0 + chH * (compact ? .90 : .86);
      T(e.batter, x + 2 + cwid / 2, batBaseY, { size: fsBat, w: 900, color: dark ? '#ffffff' : '#08233b', align: 'center', max: cwid - 14, min: 10 });
    };

    if (!fw.length) {
      T(inn.wickets ? 'Fall of wickets not recorded' : 'No wickets fell', X0 + IW / 2, y + hf * .65, { size: hf * .38, w: 700, color: P.muted, align: 'center', italic: true });
    } else if (fw.length >= 9) {
      const capped = fw.slice(0, 12);
      const r1Count = Math.ceil(capped.length / 2);
      const fowRows = [capped.slice(0, r1Count), capped.slice(r1Count)];
      const rowGap = 4.5;
      const topPad = tabH * .5 + 4.0 * f;
      const botPad = 3.5 * f;
      const chH = Math.max(29, (hf - topPad - botPad - rowGap) / 2);
      const cg = 6;
      const maxPerRow = Math.max(fowRows[0].length, fowRows[1].length);
      const cwid = Math.min(194, (IW - 18 - cg * (maxPerRow - 1)) / maxPerRow);

      fowRows.forEach((rItems, rIdx) => {
        const totalW = cwid * rItems.length + cg * (rItems.length - 1);
        const cx0 = X0 + (IW - totalW) / 2;
        const cy0 = y + topPad + rIdx * (chH + rowGap);
        rItems.forEach((e, k) => {
          const gi = rIdx === 0 ? k : r1Count + k;
          drawFowChip(cx0 + k * (cwid + cg), cy0, cwid, chH, e, gi, true);
        });
      });
    } else {
      const per = Math.min(fw.length, 8), cg = 6;
      const cwid = Math.min(184, (IW - 18 - cg * (per - 1)) / per);
      const totalW = cwid * per + cg * (per - 1);
      const topPad = tabH * .5 + 4.0 * f;
      const botPad = 3.5 * f;
      const cx0 = X0 + (IW - totalW) / 2, chH = Math.max(38, hf - topPad - botPad), cy0 = y + topPad;
      fw.slice(0, 8).forEach((e, k) => {
        drawFowChip(cx0 + k * (cwid + cg), cy0, cwid, chH, e, k, false);
      });
    }
    y += hf + G;
  };
  m.innings.forEach((_, ii) => {
    inningsBlock(ii, rowCounts[ii], hFows[ii], extraMaidens[ii]);
    if (ii < innCount - 1) {
      const nextLt = inningsLeadTrail(m, ii + 1, 0);
      const bandLabel = isTestSc
        ? (ii === 2 && nextLt.isChase && nextLt.target ? `4TH INN TARGET → ${nextLt.target}` : `${inningsOrdinalLabel(ii + 1)} INNINGS${m.innings[ii + 1].followOn ? ' · FOLLOW-ON' : ''}`)
        : `TARGET → ${d.target ?? (m.innings[0].total + 1)}`;
      const h = hTarget, cy = y + h / 2, w = isTestSc ? 320 : 240;
      c.fillStyle = lin(X0, 0, W / 2 - w / 2, 0, [[0, 'transparent'], [1, P.gold]]); c.fillRect(X0, cy - 1, W / 2 - w / 2 - X0 - 8, 2);
      c.fillStyle = lin(W / 2 + w / 2, 0, X0 + IW, 0, [[0, P.gold], [1, 'transparent']]); c.fillRect(W / 2 + w / 2 + 8, cy - 1, X0 + IW - W / 2 - w / 2 - 8, 2);
      c.save(); c.shadowColor = P.gold; c.shadowBlur = 10; c.fillStyle = P.ribbon; para(W / 2 - w / 2, y + 2, w, h - 4, h * .3); c.fill(); c.restore();
      c.lineWidth = 1.8; c.strokeStyle = P.gold; para(W / 2 - w / 2, y + 2, w, h - 4, h * .3); c.stroke();
      T(bandLabel, W / 2, y + h * .71, { size: h * .54, w: 900, color: P.gold, align: 'center', glow: dark ? P.gold2 : undefined, blur: 7 });
      y += h + G;
    }
  });

  /* ---------- 7. result ---------- */
  {
    const h = hResult;
    const rawBaseRes = (d.statusBanner || d.result || 'MATCH COMPLETE').toUpperCase();
    const ltSuffix = (isTestSc && !d.match.result && d.match.leadTrailText && !rawBaseRes.includes(d.match.leadTrailText.toUpperCase()))
      ? `  ·  ${d.match.leadTrailText.toUpperCase()}`
      : '';
    const baseRes = rawBaseRes + ltSuffix;
    const txt = baseRes + (/STUMPS|PROGRESS/i.test(rawBaseRes) || /[!]$/.test(baseRes) ? '' : '!!');
    c.save(); c.shadowColor = P.gold; c.shadowBlur = 14; c.fillStyle = lin(X0, 0, X0 + IW, 0, [[0, P.ribbon], [.5, dark ? 'rgba(40,30,6,.78)' : 'rgba(255,244,214,.95)'], [1, P.ribbon]]); rr(X0, y, IW, h, 12); c.fill(); c.restore();
    c.lineWidth = 2.2; c.strokeStyle = lin(X0, 0, X0 + IW, 0, [[0, P.gold2], [.5, dark ? '#ffe9a0' : '#d99a00'], [1, P.gold2]]); rr(X0, y, IW, h, 12); c.stroke();
    const chev = (cx: number, dir: 1 | -1) => { c.save(); c.strokeStyle = P.gold; c.lineWidth = h * .09; c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = P.gold; c.shadowBlur = 6; for (const o of [0, h * .22]) { c.beginPath(); c.moveTo(cx + dir * (o + h * .09), y + h * .28); c.lineTo(cx - dir * (h * .02) + dir * o, y + h * .5); c.lineTo(cx + dir * (o + h * .09), y + h * .72); c.stroke(); } c.restore(); };
    chev(X0 + 54, 1); chev(X0 + IW - 54 - h * .22, -1);
    T(txt, W / 2, y + h * .69, { size: h * .58, w: 900, italic: true, color: lin(0, y, 0, y + h, [[0, dark ? '#fff3b8' : '#a86800'], [1, P.gold2]]), align: 'center', max: IW - 200, min: 14, glow: dark ? 'rgba(255,200,0,.50)' : undefined, blur: 10 });
    y += h + G;
  }

  /* ---------- 8. bottom: chart + awards (MOM & CPOM in full names) ---------- */
  {
    const h = hBottom, cw = Math.round(IW * .545), ax = X0 + cw + 10, aw = IW - cw - 10;
    c.fillStyle = P.panel; rr(X0, y, cw, h, 11); c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.line; rr(X0, y, cw, h, 11); c.stroke();
    T(`RUN PROGRESSION - ${d.chartLabel}`, X0 + 14, y + Math.min(24, h * .15), { size: Math.min(15, h * .098), w: 900, color: P.text, max: cw - 28 });
    const wm = d.worm, px = X0 + 42, py = y + Math.min(36, h * .22), pw = cw - 42 - 16, ph = h - (py - y) - Math.min(46, h * .30);
    const top = wm.y(wm.yTicks[wm.yTicks.length - 1]), bot = wm.y(0);
    const mx = (v: number) => px + (v - wm.L) / (wm.W - wm.L - wm.R) * pw, my = (v: number) => py + (v - top) / (bot - top) * ph;
    const gs = Math.max(9, Math.min(12, h * .076));
    for (const t of wm.yTicks) { const yy = my(wm.y(t)); c.strokeStyle = P.line; c.globalAlpha = .35; c.lineWidth = 1; c.beginPath(); c.moveTo(px, yy); c.lineTo(px + pw, yy); c.stroke(); c.globalAlpha = 1; T(String(t), px - 6, yy + gs * .35, { size: gs, w: 700, color: P.muted, align: 'right' }); }
    const step = Math.max(1, Math.ceil(wm.xTicks.length / 9));
    wm.xTicks.forEach((o, k) => { if (k % step === 0) T(String(o), mx(wm.x(o * 6)), py + ph + gs + 3, { size: gs, w: 700, color: P.muted, align: 'center' }); });
    if (wm.target !== null) {
      const ty = my(wm.y(wm.target)); c.save(); c.setLineDash([7, 5]); c.strokeStyle = P.gold; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px, ty); c.lineTo(px + pw, ty); c.stroke(); c.restore();
      T(`TARGET ${wm.target}`, px + pw, ty - 4, { size: gs, w: 900, color: P.gold, align: 'right' });
    }
    const cols = dark ? [P.cyan, '#ffc74b', '#34d399', '#f472b6'] : ['#007c9c', '#a86b00', '#047857', '#be185d'];
    wm.lines.forEach((pts, k) => {
      const arr = pts.split(' ').map(s => s.split(',').map(Number)).filter(a => a.length === 2 && isFinite(a[0]) && isFinite(a[1]));
      if (arr.length < 2) return;
      c.save(); c.lineWidth = 2.8; c.lineJoin = 'round'; c.lineCap = 'round'; if (k >= 2) c.setLineDash([6, 4]); c.strokeStyle = cols[k % cols.length]; c.shadowColor = cols[k % cols.length]; c.shadowBlur = dark ? 6 : 0;
      c.beginPath(); arr.forEach((a, q) => (q ? c.lineTo(mx(a[0]), my(a[1])) : c.moveTo(mx(a[0]), my(a[1])))); c.stroke(); c.restore();
    });
    wm.wk.forEach(w => { c.fillStyle = '#ef4444'; c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.beginPath(); c.arc(mx(w.cx), my(w.cy), 3.6, 0, 7); c.fill(); c.stroke(); });
    const ly = y + h - Math.min(11, h * .065), ls = Math.max(8.5, Math.min(11.5, h * .072));
    let lx = X0 + 16;
    const leg = (col: string, t: string) => { c.fillStyle = col; c.beginPath(); c.arc(lx + 4, ly - ls * .35, 3.6, 0, 7); c.fill(); lx += 11; lx += T(t, lx, ly, { size: ls, w: 800, color: col, max: 145, min: 7.5 }) + 10; };
    d.match.innings.forEach((inn, k) => leg(cols[k % cols.length], isTestSc ? `${d.shortTeams[norm(inn.team) === norm(scTeam0) ? 0 : 1] || 'INN'} ${k + 1}` : inn.team.toUpperCase()));
    leg('#ef4444', 'WICKET');

    // awards
    const gapA = 10, ah = (h - gapA) / 2;
    const award = (ay: number, kind: 'gold' | 'cyan', label: string, a?: { name: string; impact?: string }) => {
      const tone = kind === 'gold' ? P.gold : P.cyan, bd = kind === 'gold' ? (dark ? '#e7b53a' : '#b78526') : (dark ? '#37c9e6' : '#2189a8');
      const g0 = kind === 'gold' ? (dark ? 'rgba(72,52,8,.90)' : 'rgba(255,246,222,.96)') : (dark ? 'rgba(6,52,72,.90)' : 'rgba(228,247,253,.96)');
      c.save(); c.shadowColor = bd; c.shadowBlur = 12; c.fillStyle = lin(ax, ay, ax + aw, ay, [[0, g0], [1, P.panel]]); rr(ax, ay, aw, ah, 11); c.fill(); c.restore();
      c.lineWidth = 2; c.strokeStyle = bd; rr(ax, ay, aw, ah, 11); c.stroke();
      const name = a?.name ? cleanDisplayName(a.name) : 'Not provided';
      const points = a?.impact?.trim();
      const pointText = points ? `(${points.replace(/^\((.*)\)$/, '$1')})` : '';
      const titleY = ay + ah * .30;
      const lineY = ay + ah * .77;
      const ir = Math.min(16, ah * .21), iconW = ir * 2.75, gap = 8;
      const available = aw - 22 - iconW - gap;
      let nameSize = Math.min(38, ah * .42), pointSize = Math.min(24, ah * .26);
      const measure = (text: string, size: number, weight: number, italic = false) => { c.font = font(size, weight, italic); return c.measureText(text).width; };
      const pointGap = pointText ? gap : 0;
      while (measure(name, nameSize, 900, true) + measure(pointText, pointSize, 800) + pointGap > available && nameSize > 13) { nameSize -= .5; pointSize = Math.max(9.5, pointSize - .18); }
      const pointW = pointText ? Math.min(available * .44, measure(pointText, pointSize, 800)) : 0;
      const nameW = Math.min(available - pointW - pointGap, measure(name, nameSize, 900, true));
      const groupW = iconW + gap + nameW + pointGap + pointW;
      const groupX = ax + (aw - groupW) / 2;
      const ix = groupX + iconW / 2, iy = lineY - nameSize * .36;
      T(label, ax + aw / 2, titleY, { size: Math.max(9.5, Math.min(ah * .20, 20)), w: 900, color: tone, align: 'center', max: aw - 22, min: 9 });
      c.save(); c.fillStyle = tone; c.strokeStyle = tone; c.lineWidth = 1.9; c.shadowColor = tone; c.shadowBlur = dark ? 8 : 0;
      if (kind === 'gold') { c.beginPath(); c.moveTo(ix - ir * .8, iy - ir); c.lineTo(ix + ir * .8, iy - ir); c.quadraticCurveTo(ix + ir * .8, iy + ir * .35, ix, iy + ir * .4); c.quadraticCurveTo(ix - ir * .8, iy + ir * .35, ix - ir * .8, iy - ir); c.closePath(); c.fill(); c.beginPath(); c.arc(ix - ir * .95, iy - ir * .45, ir * .38, Math.PI * .5, Math.PI * 1.5); c.stroke(); c.beginPath(); c.arc(ix + ir * .95, iy - ir * .45, ir * .38, -Math.PI * .5, Math.PI * .5); c.stroke(); c.fillRect(ix - ir * .12, iy + ir * .35, ir * .24, ir * .5); c.fillRect(ix - ir * .55, iy + ir * .85, ir * 1.1, ir * .2); }
      else { c.beginPath(); for (let q = 0; q < 10; q++) { const rad = q % 2 ? ir * .45 : ir * 1.05, an = -Math.PI / 2 + q * Math.PI / 5; c.lineTo(ix + Math.cos(an) * rad, iy + Math.sin(an) * rad); } c.closePath(); c.fill(); }
      c.restore();
      const nameX = groupX + iconW + gap;
      const drawnNameW = T(name, nameX, lineY, { size: nameSize, w: 900, italic: true, color: P.text, max: nameW, min: 11 });
      if (pointText) T(pointText, nameX + drawnNameW + pointGap, lineY, { size: pointSize, w: 800, color: P.muted, max: pointW, min: 8 });
    };
    const showTestDayPanel = isTestSc && !d.match.result && !d.match.mom && !d.match.cpom;
    if (showTestDayPanel) {
      c.save();
      c.shadowColor = dark ? '#37c9e6' : '#2189a8'; c.shadowBlur = 12;
      c.fillStyle = lin(ax, y, ax + aw, y + h, [[0, dark ? 'rgba(8,36,72,.92)' : 'rgba(232,246,254,.96)'], [1, P.panel]]);
      rr(ax, y, aw, h, 11); c.fill(); c.restore();
      c.lineWidth = 2; c.strokeStyle = dark ? '#37c9e6' : '#2189a8'; rr(ax, y, aw, h, 11); c.stroke();

      // Header strip
      const dHdrH = Math.min(30, h * .21);
      c.fillStyle = dark ? 'rgba(45,233,255,.14)' : 'rgba(0,124,156,.12)';
      rr(ax + 6, y + 6, aw - 12, dHdrH, 7); c.fill();
      T('📅 TEST MATCH · DAY-BY-DAY', ax + 14, y + 6 + dHdrH * .68, { size: Math.min(13, dHdrH * .48), w: 900, color: P.cyan, max: aw - 110 });
      T(`${d.match.maxDays || 5}D · ${d.match.oversPerDay || 20} OV/D`, ax + aw - 14, y + 6 + dHdrH * .67, { size: Math.min(10.5, dHdrH * .38), w: 800, color: P.muted, align: 'right' });

      const dayLogs = (d.match.daySummaries && d.match.daySummaries.length)
        ? d.match.daySummaries
        : (d.match.daySummary ? [d.match.daySummary] : [`Day ${d.match.currentDay || 1} · In progress`]);
      const ltLine = d.match.leadTrailText || '';
      const footH = ltLine ? Math.min(28, h * .19) : 0;
      const bodyTop = y + 6 + dHdrH + 6;
      const bodyAvail = Math.max(24, h - (bodyTop - y) - footH - 8);
      const rowStep = Math.min(26, bodyAvail / Math.max(1, dayLogs.length));
      const dFs = Math.max(10.5, Math.min(13.2, rowStep * .58));

      dayLogs.slice(0, 5).forEach((dl, di) => {
        const cleanDl = dl.replace(/[🏏]/g, '').replace(/\s+/g, ' ').trim();
        const dm = cleanDl.match(/^(Day\s*\d+)\s*[·•\-:]\s*(.+)$/i);
        const ry = bodyTop + di * rowStep;
        if (di % 2 === 1) { c.fillStyle = P.rowAlt; rr(ax + 8, ry, aw - 16, rowStep - 2, 5); c.fill(); }
        if (dm) {
          const pillW = 54;
          c.fillStyle = dark ? 'rgba(255,213,74,.18)' : 'rgba(181,122,0,.15)';
          rr(ax + 12, ry + 2, pillW, rowStep - 5, 4); c.fill();
          T(dm[1].toUpperCase(), ax + 12 + pillW / 2, ry + rowStep * .66, { size: Math.min(11, dFs * .88), w: 900, color: P.gold, align: 'center' });
          T(dm[2], ax + 12 + pillW + 8, ry + rowStep * .67, { size: dFs, w: 800, color: P.text, max: aw - pillW - 32, min: 9 });
        } else {
          T(cleanDl, ax + 14, ry + rowStep * .67, { size: dFs, w: 800, color: P.text, max: aw - 28, min: 9 });
        }
      });

      if (ltLine) {
        const fy = y + h - footH - 6;
        c.fillStyle = dark ? 'rgba(255,213,74,.16)' : 'rgba(255,244,214,.95)';
        rr(ax + 8, fy, aw - 16, footH, 6); c.fill();
        c.lineWidth = 1.2; c.strokeStyle = P.gold; rr(ax + 8, fy, aw - 16, footH, 6); c.stroke();
        T(ltLine.toUpperCase(), ax + aw / 2, fy + footH * .68, { size: Math.min(12.5, footH * .48), w: 900, italic: true, color: P.gold, align: 'center', max: aw - 28, min: 9 });
      }
    } else {
      award(y, 'gold', 'MAN OF THE MATCH', d.match.mom);
      award(y + ah + gapA, 'cyan', 'COOL PLAYER OF THE MATCH', d.match.cpom);
    }
    y += h + G;
  }

  /* ---------- 8b. special performers banner (multi-line wrapped, zero cut-off) ---------- */
  if (hasSP) {
    const h = hSP;
    c.save(); c.fillStyle = dark ? 'rgba(72, 48, 8, .82)' : 'rgba(255, 246, 218, .96)'; rr(X0, y, IW, h, 9); c.fill(); c.restore();
    c.lineWidth = 1.5; c.strokeStyle = P.gold; rr(X0, y, IW, h, 9); c.stroke();
    if (spWrapLines.length <= 1) {
      const spFs = Math.max(10.5, Math.min(13, h * .46));
      const spLabelW = T('🌟 SPECIAL PERFORMERS:', X0 + 14, y + h * .67, { size: spFs, w: 900, color: P.gold });
      T(spWrapLines[0] || '', X0 + 14 + spLabelW + 8, y + h * .67, { size: spFs, w: 800, color: P.text, max: IW - spLabelW - 34, min: 9 });
    } else {
      const hdrFs = 11.2;
      T('🌟 SPECIAL PERFORMERS', X0 + 14, y + 16, { size: hdrFs, w: 900, color: P.gold });
      const lineStep = Math.max(15, (h - 24) / spWrapLines.length);
      const lineFs = Math.min(12.2, lineStep * .70);
      spWrapLines.forEach((ln, li) => {
        T(ln, X0 + 14, y + 20 + (li + 0.72) * lineStep, { size: lineFs, w: 800, color: P.text, max: IW - 28, min: 9 });
      });
    }
    y += h + G;
  }

  /* ---------- 9. footer ---------- */
  {
    const fy = Math.min(H - 16, y + hFoot * .62);
    c.fillStyle = lin(X0, 0, X0 + IW, 0, [[0, 'transparent'], [.5, P.line], [1, 'transparent']]); c.fillRect(X0, fy - hFoot * .62, IW, 1.4);
    T(d.footer, W / 2, fy + hFoot * .04, { size: Math.max(10.5, hFoot * .50), w: 800, color: P.muted, align: 'center', max: IW - 20 });
  }

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed');
  return { blob, width: W * S, height: H * S };
}

// Preview and export deliberately share the same Canvas renderer and data.
function ScorecardPreview({ input, children }: { input: ScorecardInput; children: ReactNode }) {
  const [image, setImage] = useState<{ url: string; width: number; height: number; match: ReplayMatch; theme: ScorecardInput['theme']; view: ScorecardView; nickVersion: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const latestInput = useRef(input);
  useEffect(() => { latestInput.current = input; }, [input]);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;
    const snapshot = latestInput.current;
    setFailed(false);
    (async () => {
      try {
        if (document.fonts) await document.fonts.ready;
        if (cancelled) return;
        const { blob, width, height } = await renderScorecardPng(snapshot);
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ url: objectUrl, width, height, match: snapshot.match, theme: snapshot.theme, view: snapshot.view, nickVersion: snapshot.nickVersion });
      } catch (error) {
        if (!cancelled) { console.error('FCL scorecard preview:', error); setFailed(true); }
      }
    })();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [input.match, input.theme, input.view, input.nickVersion]);
  if (failed) return <><p className="fcl-shared-loading" role="status">PNG preview unavailable. Showing the recorded scorecard instead.</p>{children}</>;
  if (!image || image.match !== input.match || image.theme !== input.theme || image.view !== input.view || image.nickVersion !== input.nickVersion) return <p className="fcl-shared-loading" role="status">Preparing scorecard…</p>;
  return <img className="fcl-shared-preview" src={image.url} onError={() => setFailed(true)} width={image.width} height={image.height} alt={`Final scorecard: ${matchTeams(input.match).join(' vs ')}. ${input.result}`} />;
}

export default function MatchHighlightsModal({ match, open, onClose }: Props) {
  const testMode = useMemo(() => isTestMatch(match), [match]);
  const [teamA, teamB] = useMemo(() => matchTeams(match), [match]);
  const balls = useMemo(() => buildReplayBalls(match), [match]);
  const innStarts = useMemo(() => inningsBoundaryIndices(balls, match.innings.length), [balls, match.innings.length]);
  const firstLength = useMemo(() => balls.filter(b => b.inningsIndex === 0).length, [balls]);
  const limit = useMemo(() => oversLimit(match), [match]);
  const [testBreakSeen, setTestBreakSeen] = useState('');
  const keyIdx = useMemo(() => balls.map((b, i) => (isKey(b) || milestoneAt(b,balls,match).length ? i : -1)).filter(i => i >= 0), [balls,match]);
  const wicketIdx = useMemo(() => balls.map((b, i) => (b.wicket ? i : -1)).filter(i => i >= 0), [balls]);
  const overEnds = useMemo(() => {
    const m = new Map<string, number>();
    balls.forEach((b, i) => m.set(`${b.inningsIndex}:${b.overIndex}`, i + 1));
    return [...m.values()].sort((a, b) => a - b);
  }, [balls]);
  const simulated = useMemo(() => balls.some(b => b.simulated), [balls]);
  const summaryOnly = !balls.length;
  const chartLabel = summaryOnly ? 'RECORDED CHECKPOINTS' : simulated ? 'ESTIMATED' : 'BALL-BY-BALL';

  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [restartEpoch, setRestartEpoch] = useState(0);
  const [ppSeen,setPpSeen]=useState('');
  const [startCountdown,setStartCountdown]=useState({boundary:-1,tick:3});
  const [tossPhase, setTossPhase] = useState(0); // 0 ready, 1 intro, 2 coin, 3 call, 4 flip, 5 result, 6 splash, 7 complete
  const [coinCall, setCoinCall] = useState<{caller: number; face: 'HEADS' | 'TAILS'}>({caller:0,face:'HEADS'});
  const tossWinner = useMemo(() => {
    const recorded = (match.toss || '').replace(/^\s*TOSS\s*[:~>–-]\s*/i,'');
    const winnerText = recorded.match(/^(.+?)\s+won\s+(?:the\s+)?toss\b/i)?.[1] ?? recorded.match(/^winner\s*[:–-]\s*(.+?)(?:\s+(?:chose|elected|opted)\b|$)/i)?.[1];
    if (!winnerText) return -1;
    return match.innings.findIndex(inn=>norm(inn.team)===norm(winnerText));
  }, [match]);
  const landingFace = tossWinner < 0 || tossWinner === coinCall.caller ? coinCall.face : coinCall.face === 'HEADS' ? 'TAILS' : 'HEADS';
  const randomCall = () => setCoinCall({caller:Math.random()<.5?0:1,face:Math.random()<.5?'HEADS':'TAILS'});
  const preToss = position === 0 && tossPhase < 7;
  const [summaryClosed, setSummaryClosed] = useState(false);
  const [copyStatus,setCopyStatus] = useState('');
  const [manualSummary,setManualSummary] = useState(false);
  useEffect(()=>{setCopyStatus('');setManualSummary(false);},[match.id,open]);
  const [skipResult, setSkipResult] = useState(false);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [scorecardView, setScorecardView] = useState<ScorecardView>('hybrid');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('fcl-sc-view-v2');
      if (saved === 'full' || saved === 'hybrid' || saved === 'nick') setScorecardView(saved);
    } catch {}
  }, []);
  const changeScorecardView = useCallback((v: ScorecardView) => {
    setScorecardView(v);
    try { localStorage.setItem('fcl-sc-view-v2', v); } catch {}
  }, []);
  const adaptive = useAdaptiveReplay(open, playing);
  const {tvMode, level: performanceLevel, profile: performanceProfile} = adaptive;
  const lightweight = performanceLevel === 'lite' || performanceLevel === 'balanced';
  const toggleOptimize = () => adaptive.setProfile(performanceProfile === 'lite' ? 'auto' : 'lite');
  const toggleTV = () => adaptive.setTVPreference(tvMode ? 'off' : 'on');
  const [mode, setMode] = useState<PlayMode>('full');
  const [lang, setLang] = useState<CommentaryLang>('en');
  const [volume, setVolume] = useState(45);
  const [muted, setMuted] = useState(false);
  const [voice, setVoice] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [commentaryLayout,setCommentaryLayout]=useState<FloatLayout>({});
  const [comparisonLayout,setComparisonLayout]=useState<FloatLayout>({});
  const [dockPanelLayout,setDockPanelLayout]=useState<FloatLayout>({ collapsed: true });
  const [dockLayout,setDockLayout]=useState<DockLayout>('bar');
  const [dockLayoutReady,setDockLayoutReady]=useState(false);
  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem('fcl-replay-dock-layout-v1');
      if (saved === 'bar' || saved === 'square' || saved === 'portrait' || saved === 'pill') setDockLayout(saved);
    } catch { /* privacy mode */ }
    setDockLayoutReady(true);
  }, [open]);
  useEffect(() => {
    if (dockLayoutReady && open) {
      try { localStorage.setItem('fcl-replay-dock-layout-v1', dockLayout); } catch { /* privacy mode */ }
    }
  }, [dockLayout, dockLayoutReady, open]);
  const [stageControlsVisible,setStageControlsVisible]=useState(false);
  const stageHudTimer = useRef<number | null>(null);
  const dockPinnedRef = useRef(false);
  dockPinnedRef.current = !!dockPanelLayout.pinned;
  const pingStageHud = useCallback((forceShow = true) => {
    if (stageHudTimer.current) { window.clearTimeout(stageHudTimer.current); stageHudTimer.current = null; }
    if (forceShow) setStageControlsVisible(true);
    if (dockPinnedRef.current) return;
    stageHudTimer.current = window.setTimeout(() => {
      if (dockPinnedRef.current) return;
      setStageControlsVisible(false);
      setStageOptions(false);
      setDockPanelLayout(prev => (prev.collapsed ? prev : { ...prev, collapsed: true }));
      stageHudTimer.current = null;
    }, 5500);
  }, []);
  const [dashboardOptions,setDashboardOptions]=useState(false);
  const [ytSheet,setYtSheet]=useState<'none'|'settings'|'more'>('none');
  const [view3d,setView3d]=useState(false);
  const [view3dError,setView3dError]=useState('');
  const [fieldStyle,setFieldStyle]=useState<'classic'|'checker'|'night'>('classic');
  useEffect(()=>{try{setView3d(localStorage.getItem('fcl-view3d')==='1');}catch{}},[]);
  const toggleView3d=useCallback(()=>{setView3dError('');setView3d(v=>{try{localStorage.setItem('fcl-view3d',v?'0':'1');}catch{} return !v;});},[]);
  const [ytHud,setYtHud]=useState(true);
  const ytHudTimer=useRef<number|null>(null);
  const pingYtHud=useCallback(()=>{setYtHud(true);if(ytHudTimer.current)window.clearTimeout(ytHudTimer.current);ytHudTimer.current=window.setTimeout(()=>setYtHud(false),3000);},[]);
  const [squadOpen,setSquadOpen]=useState(true);
  const [commentaryOpen,setCommentaryOpen]=useState(true);
  const layoutId=useId();
  const [stageOptions,setStageOptions]=useState(false);
  const [railPopout, setRailPopout] = useState<'none' | 'playback' | 'audio' | 'settings'>('none');
  const [recPopoutOpen, setRecPopoutOpen] = useState(false);
  const [railMinimized, setRailMinimized] = useState(false);
  const [railPos, setRailPos] = useState<{ x: number; y: number } | null>(null);
  const railDragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    parentW: number;
    parentH: number;
    elW: number;
    elH: number;
  } | null>(null);
  const stageLeftDockRef = useRef<HTMLDivElement | null>(null);
  const [stageMode, setStageMode] = useState<'normal'|'focus'|'full'>('normal');
  const [stageOrigin, setStageOrigin] = useState<'mobile'|'desktop'>('desktop');
  const stageNative = useRef(false);
  const stageElement = useRef<HTMLElement | null>(null);
  const restoreStage = useCallback(async () => {
    setStageControlsVisible(false); setStageOptions(false); setRailPopout('none'); setRecPopoutOpen(false); setRailMinimized(false); setRailPos(null);
    setStageMode('normal'); setFullScreen(false);
    stageNative.current = false;
    const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
    try { orientation?.unlock?.(); } catch { /* unsupported */ }
    if (stageElement.current && document.fullscreenElement === stageElement.current) {
      try { await document.exitFullscreen(); } catch { /* unsupported */ }
    }
    stageElement.current = null;
  }, []);
  const expandStage = async (element: HTMLElement) => {
    stageElement.current = element;
    setStageOrigin(element.closest(`.${styles.mobileStage}`) ? 'mobile' : 'desktop');
    setStageMode('full');
    try {
      if (element.requestFullscreen && !document.fullscreenElement) {
        await element.requestFullscreen();
        stageNative.current = true;
      }
      if (matchMedia('(pointer: coarse)').matches && document.fullscreenElement === element) {
        const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
        await orientation?.lock?.('landscape');
      }
    } catch { /* CSS fullscreen and portrait rotation fallback */ }
  };
  useEffect(() => {
    if (stageMode === 'normal' && !fullScreen) {
      if (stageHudTimer.current) { window.clearTimeout(stageHudTimer.current); stageHudTimer.current = null; }
      return;
    }
    if (stageOptions || dockPanelLayout.pinned) {
      if (stageHudTimer.current) { window.clearTimeout(stageHudTimer.current); stageHudTimer.current = null; }
      setStageControlsVisible(true);
      return;
    }
    pingStageHud(true);
    return () => { if (stageHudTimer.current) { window.clearTimeout(stageHudTimer.current); stageHudTimer.current = null; } };
  }, [stageMode, fullScreen, stageOptions, dockPanelLayout.pinned, pingStageHud]);

  const recPickingTabRef = useRef(false);
  useEffect(() => {
    const changed = () => {
      if (recPickingTabRef.current) {
        // Tab capture picker may exit OS fullscreen; stay in edge-to-edge full-viewport stageMode='full'!
        stageNative.current = false;
        return;
      }
      if (stageNative.current && document.fullscreenElement !== stageElement.current) void restoreStage();
    };
    document.addEventListener('fullscreenchange', changed);
    return () => { document.removeEventListener('fullscreenchange', changed); if (stageElement.current) { try { screen.orientation?.unlock?.(); } catch {} if (document.fullscreenElement === stageElement.current) void document.exitFullscreen().catch(()=>{}); } };
  }, [restoreStage]);
  const [scoreLayout, setScoreLayout] = useState<ScoreLayout>('layout2');
  const [scoreLayoutReady, setScoreLayoutReady] = useState(false);
  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem('fcl-replay-score-layout-v1');
      if (saved === 'layout1' || saved === 'layout2') setScoreLayout(saved);
    } catch { /* privacy mode */ }
    setScoreLayoutReady(true);
  }, [open]);
  useEffect(() => {
    if (scoreLayoutReady && open) {
      try { localStorage.setItem('fcl-replay-score-layout-v1', scoreLayout); } catch { /* privacy mode */ }
    }
  }, [scoreLayout, scoreLayoutReady, open]);
  const [sectorView, setSectorView] = useState<SectorView>('broadcast');
  const [sectorViewReady, setSectorViewReady] = useState(false);
  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem('fcl-replay-sector-view-v1');
      if (saved === 'broadcast' || saved === 'fcltube') setSectorView(saved);
    } catch { /* privacy mode */ }
    setSectorViewReady(true);
  }, [open]);
  useEffect(() => {
    if (sectorViewReady && open) {
      try { localStorage.setItem('fcl-replay-sector-view-v1', sectorView); } catch { /* privacy mode */ }
    }
  }, [sectorView, sectorViewReady, open]);
  const [tickerIdx, setTickerIdx] = useState(0);
  useEffect(() => {
    if (!open || scoreLayout !== 'layout2') return;
    const t = window.setInterval(() => setTickerIdx(v => (v + 1) % 4), 3800);
    return () => window.clearInterval(t);
  }, [open, scoreLayout]);
  const [scoringAreaDoneAt, setScoringAreaDoneAt] = useState(-1);
  const [batterPopDoneAt, setBatterPopDoneAt] = useState(-1);
  const [bowlCardDoneAt, setBowlCardDoneAt] = useState(-1);
  const [winPredDoneAt, setWinPredDoneAt] = useState(-1);
  const [overCardDoneAt, setOverCardDoneAt] = useState(-1);
  const [tab, setTab] = useState<ScoreTab>('all');
  const [viewInnings, setViewInnings] = useState<ViewInnings>('live');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  // Each delivery owns its presentation. Finish it before any boundary overlay.
  const [eventDoneAt,setEventDoneAt]=useState(-1);
  const [hypeDoneAt,setHypeDoneAt]=useState(-1);
  const [milestoneProgress,setMilestoneProgress]=useState({position:-1,index:0});
  const [breakReady,setBreakReady]=useState(false);
  const [openingReady,setOpeningReady]=useState(false);
  const [hypeEnabled,setHypeEnabled]=useState(true);
  useEffect(()=>{setEventDoneAt(-1);setHypeDoneAt(-1);setMilestoneProgress({position:-1,index:0});setScoringAreaDoneAt(-1);setBatterPopDoneAt(-1);setBowlCardDoneAt(-1);setWinPredDoneAt(-1);setOverCardDoneAt(-1);setBreakReady(false);setOpeningReady(false);},[position,match.id,open]);
  const eventPending=position>0 && !skipResult && eventDoneAt!==position;
  const currentMilestones=useMemo(()=>position>0&&balls[position-1]?milestoneAt(balls[position-1],balls,match):[],[position,balls,match]);
  const milestoneIndex=milestoneProgress.position===position?milestoneProgress.index:0;
  const milestoneActive=!skipResult && !eventPending && milestoneIndex<currentMilestones.length;
  useEffect(()=>{if(!open||!playing||!eventPending)return;const t=window.setTimeout(()=>setEventDoneAt(position),2600);return()=>window.clearTimeout(t);},[open,playing,eventPending,position]);
  useEffect(()=>{if(!open||!playing||!milestoneActive)return;const timer=window.setTimeout(()=>setMilestoneProgress({position,index:milestoneIndex+1}),3400);return()=>window.clearTimeout(timer);},[open,playing,position,milestoneIndex,milestoneActive]);
  const scoringAreaBall = position > 0 ? balls[position - 1] : undefined;
  const scoringAreaEligible = !!(scoringAreaBall && !skipResult && (scoringAreaBall.creditedRuns ?? scoringAreaBall.runs) > 0 && scoringAreaBall.batterRuns >= 30 && Math.floor((scoringAreaBall.batterRuns - (scoringAreaBall.creditedRuns ?? scoringAreaBall.runs)) / 10) < Math.floor(scoringAreaBall.batterRuns / 10));
  const scoringAreaActive = scoringAreaEligible && !eventPending && !milestoneActive && scoringAreaDoneAt !== position;
  useEffect(() => { if (!open || !playing || !scoringAreaActive) return; const t = window.setTimeout(() => setScoringAreaDoneAt(position), 4200); return () => window.clearTimeout(t); }, [open, playing, scoringAreaActive, position]);
  const batterPopEligible = !!(scoringAreaBall && !skipResult && (scoringAreaBall.creditedRuns ?? scoringAreaBall.runs) > 0 && scoringAreaBall.batterRuns >= 15 && Math.floor((scoringAreaBall.batterRuns - (scoringAreaBall.creditedRuns ?? scoringAreaBall.runs)) / 15) < Math.floor(scoringAreaBall.batterRuns / 15));
  const batterPopActive = batterPopEligible && !eventPending && !milestoneActive && !scoringAreaActive && batterPopDoneAt !== position;
  useEffect(() => { if (!open || !playing || !batterPopActive) return; const t = window.setTimeout(() => setBatterPopDoneAt(position), 3600); return () => window.clearTimeout(t); }, [open, playing, batterPopActive, position]);
  const bowlCardEligible = !!(scoringAreaBall && !skipResult && scoringAreaBall.legal && scoringAreaBall.legalBalls >= 12 && scoringAreaBall.legalBalls % 12 === 0 && !scoringAreaBall.wicket);
  const bowlCardActive = bowlCardEligible && !eventPending && !milestoneActive && !scoringAreaActive && !batterPopActive && bowlCardDoneAt !== position;
  useEffect(() => { if (!open || !playing || !bowlCardActive) return; const t = window.setTimeout(() => setBowlCardDoneAt(position), 3800); return () => window.clearTimeout(t); }, [open, playing, bowlCardActive, position]);
  const midBall = Math.max(6, Math.floor((limit * 6) / 2));
  const isMidInnings = !!(scoringAreaBall && scoringAreaBall.legal && scoringAreaBall.legalBalls === midBall);
  const innBreakIdx = match.innings.length > 1 ? innStarts.slice(1, -1).findIndex(b => b > 0 && b < balls.length && position === b) : -1;
  const atInnBoundary = innBreakIdx >= 0;
  const isEndInn1 = atInnBoundary;
  const isFinalOverStartInn2 = !!(!testMode && scoringAreaBall && scoringAreaBall.inningsIndex === 1 && scoringAreaBall.legal && scoringAreaBall.legalBalls === Math.max(6, (limit - 1) * 6) && position < balls.length);
  const winPredReason = isEndInn1 ? `END OF ${inningsOrdinalLabel(innBreakIdx)} INNINGS` : isFinalOverStartInn2 ? 'FINAL OVER PREDICTOR' : isMidInnings ? 'MID INNINGS' : '';
  const winPredEligible = !!(!skipResult && winPredReason && balls.length > 0);
  const winPredActive = winPredEligible && !eventPending && !milestoneActive && !scoringAreaActive && !batterPopActive && !bowlCardActive && winPredDoneAt !== position;
  useEffect(() => { if (!open || !playing || !winPredActive) return; const t = window.setTimeout(() => setWinPredDoneAt(position), 3800); return () => window.clearTimeout(t); }, [open, playing, winPredActive, position]);

  const overCardEligible = !!(scoringAreaBall && !skipResult && scoringAreaBall.legal && scoringAreaBall.legalBalls > 0 && scoringAreaBall.legalBalls % 6 === 0 && position < balls.length && !atInnBoundary);
  const overCardActive = overCardEligible && !eventPending && !milestoneActive && !scoringAreaActive && !batterPopActive && !bowlCardActive && !winPredActive && overCardDoneAt !== position;
  // Reading time scales with how many rows the card shows: a short card is
  // gone in ~3s, a full XI card stays ~3s longer so it can actually be read.
  const overCardRows = scoringAreaBall
    ? (Math.floor(scoringAreaBall.legalBalls / 6) % 2 === 0
        ? new Set(balls.slice(0, position).filter(b => b.inningsIndex === scoringAreaBall.inningsIndex).map(b => b.bowler)).size
        : (match.innings[scoringAreaBall.inningsIndex]?.batters.length ?? 0))
    : 0;
  const overCardMs = overCardRows <= 4 ? 3000 : overCardRows <= 6 ? 4200 : overCardRows <= 8 ? 5200 : overCardRows <= 10 ? 6000 : 6800;
  useEffect(() => { if (!open || !playing || !overCardActive) return; const t = window.setTimeout(() => setOverCardDoneAt(position), overCardMs); return () => window.clearTimeout(t); }, [open, playing, overCardActive, position, overCardMs]);
  const completedTestBreakKind = testMode && scoringAreaBall && scoringAreaBall.legal && scoringAreaBall.ballInOver === 6 && position < balls.length ? testBreakAt(match, scoringAreaBall.overIndex) : null;
  const testBreakKey = completedTestBreakKind && scoringAreaBall ? `${scoringAreaBall.inningsIndex}:${scoringAreaBall.overIndex}` : '';
  const testBreakActive = !!(completedTestBreakKind && testBreakKey && testBreakSeen !== testBreakKey && playing && !skipResult && !eventPending && !milestoneActive && !winPredActive);
  useEffect(() => { if (!open || !testBreakActive) return; const t = window.setTimeout(() => setTestBreakSeen(testBreakKey), 3600); return () => window.clearTimeout(t); }, [open, testBreakActive, testBreakKey]);
  const startBoundary = position === 0 ? 0 : atInnBoundary ? position : -1;
  const breakWaiting = atInnBoundary && !breakReady && !eventPending && !milestoneActive && !winPredActive && !skipResult;
  useEffect(()=>{if(!open||!playing||!breakWaiting)return;const t=window.setTimeout(()=>setBreakReady(true),4600);return()=>window.clearTimeout(t);},[open,playing,breakWaiting]);
  const openingWaiting=atInnBoundary && breakReady && !openingReady && !skipResult;
  useEffect(()=>{if(!open||!playing||!openingWaiting)return;const t=window.setTimeout(()=>setOpeningReady(true),3200);return()=>window.clearTimeout(t);},[open,playing,openingWaiting]);
  const countdownTick=startCountdown.boundary===startBoundary?startCountdown.tick:3;
  const countdownActive=!!(open && playing && balls.length && tossPhase===7 && (startBoundary===0 || (atInnBoundary && breakReady && openingReady && !eventPending && !milestoneActive)) && countdownTick>=0 && !skipResult);
  useEffect(()=>{if(!countdownActive)return;const timer=window.setTimeout(()=>setStartCountdown({boundary:startBoundary,tick:countdownTick-1}),countdownTick===0?650:1000);return()=>window.clearTimeout(timer);},[countdownActive,startBoundary,countdownTick]);
  const nextPpBall=balls[position];
  const hypeBall=position>firstLength?balls[position-1]:undefined;
  const hypeText=hypeBall&&position<balls.length?chaseMessage(hypeBall,match,lang,oversLimit(match)):'';
  const hypeEligible=!!(hypeEnabled && hypeText && !skipResult);
  const hypeActive=hypeEligible && !eventPending && !milestoneActive && !scoringAreaActive && !batterPopActive && !bowlCardActive && !winPredActive && !overCardActive && hypeDoneAt!==position;
  useEffect(()=>{if(!open||!playing||!hypeActive)return;const t=window.setTimeout(()=>setHypeDoneAt(position),4800);return()=>window.clearTimeout(t);},[open,playing,hypeActive,position]);
  const nextPpMode=nextPpBall && powerplayAt(match,nextPpBall.overIndex,nextPpBall.inningsIndex);
  const ppKey=nextPpBall?`${nextPpBall.inningsIndex}:${nextPpBall.overIndex}`:'';
  const ppActive=!!(nextPpMode && nextPpBall.ballInOver===1 && (position===0 || balls[position-1]?.overIndex!==nextPpBall.overIndex || balls[position-1]?.inningsIndex!==nextPpBall.inningsIndex) && ppSeen!==ppKey && playing && tossPhase===7 && !skipResult && !eventPending && !hypeActive && !milestoneActive && !scoringAreaActive && !batterPopActive && !bowlCardActive && !winPredActive && !overCardActive && !countdownActive && !breakWaiting && !openingWaiting);
  const ppIntro=nextPpMode?powerplayIntro(nextPpMode,lang):null;
  useEffect(()=>{if(!open||!ppActive)return;const t=window.setTimeout(()=>setPpSeen(ppKey),3500);return()=>window.clearTimeout(t);},[open,ppActive,ppKey]);
  useEffect(()=>{if(!open||!ppActive||!voice||muted||!ppIntro||!('speechSynthesis' in window))return;const u=new SpeechSynthesisUtterance(ppIntro.speak);u.lang=lang==='bn'?'bn-BD':'en-IN';u.volume=volume/100;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);},[open,ppActive,ppKey,voice,muted,lang,volume]);
  const [selectedMoment,setSelectedMoment]=useState<{event:ReturnType<typeof milestoneAt>[number];pos:number;team?:string}|null>(null);
  const specialMoments=useMemo(()=>balls.flatMap((b,i)=>milestoneAt(b,balls,match).map(event=>({event,pos:i+1,team:event.name===b.bowler?oppositionTeamOf(match,b.inningsIndex):match.innings[b.inningsIndex]?.team || teamA}))),[balls,match,teamA]);

  const boxRef = useRef<HTMLElement>(null);
  const commentaryRef = useRef<HTMLElement>(null);
  const scorecardRef = useRef<HTMLElement>(null);
  const squadsRef = useRef<HTMLElement>(null);
  const jumpToPanel = (panel: HTMLElement | null) => panel?.scrollIntoView({ block: "start", behavior: "auto" });
  const audioRef = useRef<AudioContext | null>(null);
  const lastCountdownSound=useRef('');
  useEffect(()=>{
    if(!countdownActive){if(startBoundary<0||tossPhase!==7)lastCountdownSound.current='';return;}
    const key=`${startBoundary}:${countdownTick}`;
    if(lastCountdownSound.current===key)return;
    lastCountdownSound.current=key;
    const audio=audioRef.current;
    if(muted||!volume||!audio||audio.state!=='running')return;
    const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
    osc.type='sine';osc.frequency.setValueAtTime(countdownTick===0?880:440+((3-countdownTick)*110),t);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,.13*volume/100),t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.24);
    osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.25);
  },[countdownActive,startBoundary,countdownTick,tossPhase,muted,volume]);
  const manualRef = useRef(false);
  const fxPos = useRef(0);

  const live = useMemo(() => computeReplayState(match, balls, position, atInnBoundary && breakReady ? innBreakIdx + 1 : undefined), [match, balls, position, atInnBoundary, breakReady, innBreakIdx]);
  const shown = useMemo(
    () => (viewInnings === 'live' ? live : computeReplayState(match, balls, position, viewInnings)),
    [viewInnings, live, match, balls, position],
  );
  const finals = useMemo(
    () => match.innings.map((_, i) => computeReplayState(match, balls, innStarts[i + 1] ?? balls.length, i)),
    [match, balls, innStarts],
  );

  const makeWorm = (count: number) => {
    const W = 320, H = 132, L = 30, R = 8, T = 10, B = 20;
    const fourthInfo = match.innings.length === 4 ? inningsLeadTrail(match, 3) : null;
    const target: number | null = testMode
      ? (fourthInfo?.isChase ? fourthInfo.target : null)
      : (match.innings[0]?.total ?? 0) + 1;
    const rawMaxRuns = Math.max(...match.innings.map(i => i.total), target ?? 0, ...balls.map(b => b.score), 10) + 4;
    const yStep = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100].find(st => {
      const iv = Math.ceil(rawMaxRuns / st);
      return iv >= 3 && iv <= 5;
    }) || Math.max(10, Math.ceil(rawMaxRuns / 4 / 10) * 10);
    const yIntervals = Math.max(3, Math.ceil(rawMaxRuns / yStep));
    const maxRuns = yIntervals * yStep;
    const parseOvers = (v: string) => { const [o, b = 0] = String(v).split('.').map(Number); return (o || 0) * 6 + (b || 0); };
    const maxBalls = Math.max(limit * 6, ...balls.map(b => b.legalBalls), ...match.innings.map(i => parseOvers(i.overs)), 6);
    const x = (n: number) => L + (n / maxBalls) * (W - L - R);
    const y = (n: number) => H - B - (n / maxRuns) * (H - T - B);
    const lines = match.innings.map((inn, i) => {
      const pts = [`${x(0)},${y(0)}`];
      balls.slice(0, count).forEach(b => { if (b.inningsIndex === i) pts.push(`${x(b.legalBalls).toFixed(1)},${y(b.score).toFixed(1)}`); });
      if (summaryOnly) { for (const f of inn.fallOfWickets ?? []) pts.push(`${x(parseOvers(f.over)).toFixed(1)},${y(f.score).toFixed(1)}`); pts.push(`${x(parseOvers(inn.overs)).toFixed(1)},${y(inn.total).toFixed(1)}`); }
      return pts.join(' ');
    });
    const wk = summaryOnly
      ? match.innings.flatMap((inn, i) => (inn.fallOfWickets ?? []).map(f => ({ i, cx: x(parseOvers(f.over)), cy: y(f.score) })))
      : balls.slice(0, count).filter(b => b.wicket).map(b => ({ i: b.inningsIndex, cx: x(b.legalBalls), cy: y(b.score) }));
    const yTicks = Array.from({ length: yIntervals + 1 }, (_, k) => k * yStep);
    const xTicks = Array.from({ length: Math.floor(maxBalls / 6) + 1 }, (_, o) => o);
    return { W, H, L, R, B, x, y, lines, wk, yTicks, xTicks, targetY: target !== null ? y(target) : -99, target };
  };
  const worm = useMemo(() => makeWorm(position), [position, match, balls, limit, summaryOnly]);
  const finalWorm = useMemo(() => makeWorm(balls.length), [match, balls, limit, summaryOnly]);

  /* ---------------- actions ---------------- */
  const ensureAudio = useCallback(() => {
    const Ctor = getAudioCtor();
    if (!Ctor) return null;
    if (!audioRef.current) audioRef.current = new Ctor();
    if (audioRef.current.state === 'suspended') void audioRef.current.resume();
    return audioRef.current;
  }, []);

  const go = useCallback((n: number, manual = true, bypass = false) => {
    if (preToss && n > 0 && !bypass) return;
    setSelectedMoment(null);
    setEventDoneAt(-1);setHypeDoneAt(-1);setMilestoneProgress({position:-1,index:0});setBreakReady(false);setOpeningReady(false);
    setPpSeen(''); setTestBreakSeen('');
    setStartCountdown({boundary:-1,tick:3});
    manualRef.current = manual;
    if (manual) ensureAudio();
    setPlaying(false);
    setSkipResult(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setTossPhase(n <= 0 ? 0 : 7);
    setSummaryClosed(false);
    setPosition(Math.max(0, Math.min(n, balls.length)));
  }, [balls.length, ensureAudio, preToss]);

  const stepForward = useCallback(() => {
    setPosition(p => {
      if (p >= balls.length) return p;
      if (p === 0 || p === firstLength || p === firstLength - 1) return p + 1;
      if (mode === 'highlights') {
        const n = balls.findIndex((b,i) => i >= p && (isKey(b) || (b.legal && b.legalBalls % 6 === 0)));
        const nextKey = n < 0 ? undefined : n;
        const stop=balls.findIndex((b,i)=>i>p && i<=(nextKey??balls.length-1) && (i===firstLength-1 || i===firstLength || (b.ballInOver===1 && !!powerplayAt(match,b.overIndex,b.inningsIndex))));
        return stop>=0?stop:nextKey === undefined ? balls.length : nextKey + 1;
      }
      return p + 1;
    });
  }, [balls, mode, match, firstLength]);

  const togglePlay = useCallback(() => {
    setSelectedMoment(null);
    ensureAudio();
    if (!balls.length) return;
    if (position >= balls.length && balls.length) { setPosition(0); setPpSeen(''); setTestBreakSeen(''); setStartCountdown({boundary:-1,tick:3}); setSkipResult(false); randomCall(); setTossPhase(1); setSummaryClosed(false); setPlaying(true); return; }
    if (position === 0 && tossPhase === 0) { randomCall(); setTossPhase(1); }
    setPlaying(p => !p);
  }, [balls.length, ensureAudio, position, tossPhase]);

  const restartMatch = () => {
    if (!balls.length) return;
    ensureAudio();
    go(0, false, true);
    setRestartEpoch(v => v + 1);
    randomCall();
    setTossPhase(1);
    setPlaying(true);
    setManualSummary(false); setCopyStatus('');
    setStageControlsVisible(false); setStageOptions(false);
  };
  const endMatch = () => {
    go(balls.length, false, true);
    setTossPhase(7); setSkipResult(true); setSummaryClosed(false);
    setStageControlsVisible(false); setStageOptions(false);
  };
  const endInnings = () => {
    if (!balls.length) return;
    // Jump to the final delivery of this innings, but keep the normal presentation running.
    // In the chase, this must NOT set skipResult (that is reserved for End).
    ensureAudio();
    const nextEnd = innStarts.slice(1).find(b => b > position) ?? balls.length;
    go(nextEnd, false, true);
    setPlaying(true);
    setStageControlsVisible(false); setStageOptions(false);
  };
  const nextOver = () => { const e = overEnds.find(v => v > position); go(e ?? balls.length); };
  const prevOver = () => { const e = [...overEnds].reverse().find(v => v < position); go(e ?? 0); };
  const nextKey = () => { const n = keyIdx.find(i => i >= position); go(n === undefined ? balls.length : n + 1); };
  const prevKey = () => { const n = [...keyIdx].reverse().find(i => i < position - 1); go(n === undefined ? 0 : n + 1); };
  const nextWicket = () => { const n = wicketIdx.find(i => i >= position); go(n === undefined ? balls.length : n + 1); };
  const prevWicket = () => { const n = [...wicketIdx].reverse().find(i => i < position - 1); go(n === undefined ? 0 : n + 1); };
  const toggleFullScreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await boxRef.current?.requestFullscreen();
    } catch { /* unsupported */ }
  }, []);

  const act = useRef({
    toggle: () => {},
    next: () => {},
    prev: () => {},
    nOver: () => {},
    pOver: () => {},
    full: () => {},
    mute: () => {},
    recToggle: () => {},
    recStop: () => {},
  });
  const recShortcutRef = useRef({ toggle: () => {}, stop: () => {} });
  useEffect(() => {
    act.current = {
      toggle: togglePlay,
      next: () => go(position + 1),
      prev: () => go(position - 1),
      nOver: () => { const e = overEnds.find(v => v > position); go(e ?? balls.length); },
      pOver: () => { const e = [...overEnds].reverse().find(v => v < position); go(e ?? 0); },
      full: () => { void toggleFullScreen(); },
      mute: () => setMuted(m => !m),
      recToggle: () => recShortcutRef.current.toggle(),
      recStop: () => recShortcutRef.current.stop(),
    };
  });

  /* ---------------- effects ---------------- */
  useEffect(() => {
    setSelectedMoment(null); setPpSeen(''); setTestBreakSeen(''); setStartCountdown({boundary:-1,tick:3}); setPosition(0); setPlaying(false); setTossPhase(0); setSkipResult(summaryOnly); setSummaryClosed(false); setSpeed(DEFAULT_SPEED); setViewInnings('live'); setTab('all'); fxPos.current = 0;
  }, [match.id, open, summaryOnly]);

  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (stageMode !== 'normal') { void restoreStage(); return; } if (document.fullscreenElement) void document.exitFullscreen(); else onClose(); return; }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((adaptive.device.kind === 'Smart TV' || tvMode) && /^Arrow(Left|Right|Up|Down)$/.test(e.key) && !e.shiftKey && tag === 'BUTTON') {
        const root = document.fullscreenElement || boxRef.current;
        const current = e.target as HTMLElement;
        const a = current.getBoundingClientRect();
        const x = a.left+a.width/2, y=a.top+a.height/2;
        const candidates = Array.from(root?.querySelectorAll<HTMLElement>('button:not(:disabled), select, input:not(:disabled), a[href]') || []).filter(el=>el!==current && el.getClientRects().length>0 && getComputedStyle(el).visibility!=='hidden');
        const horizontal = e.key==='ArrowLeft'||e.key==='ArrowRight';
        const sign = e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
        let best: HTMLElement | undefined, score=Infinity;
        for(const el of candidates){const r=el.getBoundingClientRect();const dx=r.left+r.width/2-x,dy=r.top+r.height/2-y;const forward=(horizontal?dx:dy)*sign;const cross=Math.abs(horizontal?dy:dx);if(forward>2&&forward+cross*3<score){score=forward+cross*3;best=el;}}
        e.preventDefault(); if(best)best.focus(); return;
      }
      if (e.key === ' ') { if (tag === 'BUTTON') return; e.preventDefault(); act.current.toggle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (e.shiftKey) act.current.nOver(); else act.current.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (e.shiftKey) act.current.pOver(); else act.current.prev(); }
      else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { if(stageMode!=='normal') void restoreStage(); else act.current.full(); }
      else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) act.current.mute();
      else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); act.current.recToggle(); }
      else if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) { act.current.recStop(); }
    };
    window.addEventListener('keydown', key);
    const fs = () => setFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    return () => { document.body.style.overflow = old; window.removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', fs); };
  }, [open, onClose, stageMode, restoreStage, adaptive.device.kind, tvMode]);

  useEffect(() => {
    if (!open || !playing || position !== 0 || tossPhase < 1 || tossPhase > 6) return;
    const timer = window.setTimeout(() => setTossPhase(p => p + 1), [0,9000,2000,2600,3200,3800,1500][tossPhase]);
    return () => window.clearTimeout(timer);
  }, [open, playing, position, tossPhase, restartEpoch]);

  useEffect(() => {
    if (!open || !playing || !balls.length || breakWaiting || openingWaiting || ppActive || testBreakActive || countdownActive || milestoneActive || scoringAreaActive || batterPopActive || bowlCardActive || winPredActive || overCardActive || eventPending || hypeActive || (position === 0 && tossPhase !== 7)) return;
    if (position >= balls.length) { setPlaying(false); return; }
    const cur = position ? balls[position - 1] : undefined;
    let base = !cur ? 1500 : cur.wicket ? 3700 : cur.runs === 6 ? 3500 : cur.runs === 4 ? 3100 : cur.runs >= 2 ? 2300 : 1950;
    if (position === firstLength && firstLength > 0) base = 1200;
    if (mode === 'highlights') base = Math.max(base, 2800);
    const t = window.setTimeout(stepForward, hypeEligible ? 100 : position===firstLength ? 100 : Math.min(base, 1000) / speed);
    return () => window.clearTimeout(t);
  }, [open, playing, position, speed, mode, balls, firstLength, stepForward, tossPhase, match, milestoneActive, scoringAreaActive, batterPopActive, bowlCardActive, winPredActive, overCardActive, ppActive, countdownActive, breakWaiting, openingWaiting, hypeActive, hypeEligible, eventPending]);

  const lastCoinSound = useRef(0);
  useEffect(()=>{
    if(!open || position!==0 || tossPhase===0){lastCoinSound.current=0;return;}
    if(!playing || ![4,5].includes(tossPhase) || lastCoinSound.current===tossPhase)return;
    lastCoinSound.current=tossPhase;
    if(!muted && volume>0 && audioRef.current && !lightweight)coinTossSound(audioRef.current,volume/100,tossPhase===5);
  },[open,position,tossPhase,playing,muted,volume]);

  useEffect(() => {
    if (!open || !playing || !voice || muted || position !== 0 || ![1,3,5].includes(tossPhase) || !('speechSynthesis' in window)) return;
    const [a,b] = [teamA, teamB];
    const message = tossPhase === 3 ? `${(coinCall.caller === 0 ? teamA : teamB)} calls ${coinCall.face}. Virtual toss call.` : tossPhase === 5 ? (match.toss || 'Toss result not recorded') : lang === 'bn' ? `স্বাগতম এফসিএল লাইভ টিভিতে। আজ ${a} বনাম ${b}। উপভোগ করুন প্রতিটি বলের উত্তেজনা।` : `Ladies and gentlemen, welcome to FCL Live TV! Today, ${a} take on ${b}. Get ready for an exciting contest. Enjoy every ball!`;
    const u = new SpeechSynthesisUtterance(message); u.lang=lang==='bn'?'bn-BD':'en-IN'; u.volume=volume/100; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    return ()=>window.speechSynthesis.cancel();
  }, [open,playing,voice,muted,position,tossPhase,match,lang,volume,coinCall]);

  // sound effects + optional voice commentary when a new ball is revealed
  useEffect(() => {
    if (!open || fxPos.current === position) return;
    fxPos.current = position;
    const ball = position > 0 ? balls[position - 1] : undefined;
    const fire = playing || manualRef.current;
    manualRef.current = false;
    if (!ball || !fire) return;
    if (!muted && volume > 0 && audioRef.current) playSfx(audioRef.current, ballTag(ball), volume / 100, lightweight);
    if (voice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(commentaryFor(ball, lang, match, balls, limit, nickFor).speak);
      u.lang = lang === 'bn' ? 'bn-BD' : 'en-IN';
      u.rate = Math.min(1.8, 1 + (speed - 1) * 0.25);
      u.volume = muted ? 0 : volume / 100;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  }, [open, position, balls, playing, muted, volume, voice, lang, speed]);

  useEffect(() => {
    if (!voice && typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, [voice]);

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    void audioRef.current?.close();
    audioRef.current = null;
  }, []);

  const [directory,setDirectory] = useState<{name:string;nickName?:string;photo?:string;photoUrl?:string}[]>([]);
  const [finishPhase,setFinishPhase] = useState(0);
  useEffect(()=>{if(!open)return;const controller=new AbortController();fetch('/api/fcl-data',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('Player API');return r.json();}).then(d=>{const list=Array.isArray(d)?d:d.players;if(Array.isArray(list))setDirectory(list.filter(p=>p&&typeof p.name==='string'));}).catch(()=>{});return()=>controller.abort();},[open]);
  const findPlayer = useMemo(() => {
    const cache = new Map<string, { name: string; nickName?: string; photo?: string; photoUrl?: string } | null>();
    const PREFIXES = new Set(['md', 'mohd', 'mohammad', 'mohammed', 'muhammad', 'muhammed', 'mohamad', 'mahammad', 'mr', 'sk', 'sheikh', 'dr']);
    const GENERIC_SURNAMES = new Set([
      'khan', 'ahmed', 'islam', 'hossain', 'rahman', 'hasan', 'alam',
      'mia', 'miah', 'uddin', 'ali', 'sheikh', 'chowdhury', 'sarkar', 'sarker',
      'mahmud', 'karim', 'ab', 'paul', 'roy', 'das', 'sen', 'dey', 'saha', 'bose', 'nath', 'deb', 'barua', 'ghosh', 'biswas',
    ]);
    const CANON: Record<string, string> = {
      ziad: 'jiad', jiad: 'jiad',
      siam: 'siyam', siyam: 'siyam',
      zahid: 'zaheed', zaheed: 'zaheed',
      shakib: 'sakib', sakib: 'sakib',
      shovon: 'shovon', shuvon: 'shovon', shobhon: 'shovon',
      tofael: 'tofayel', tofayel: 'tofayel', tufayel: 'tofayel',
      tonmay: 'tonmoy', tonmoy: 'tonmoy', tanmoy: 'tonmoy',
      hasan: 'hasan', hassan: 'hasan',
      hossen: 'hossain', hossin: 'hossain', husain: 'hossain', hussain: 'hossain', hossain: 'hossain',
      ahmad: 'ahmed', ahammed: 'ahmed', ahammad: 'ahmed', ahmed: 'ahmed',
      mahmud: 'mahmud', mahmood: 'mahmud',
      faisal: 'foysal', foysal: 'foysal', foysol: 'foysal', faysal: 'foysal',
      nayem: 'naieem', naeem: 'naieem', nayim: 'naieem', naieem: 'naieem',
      ridoy: 'ridoy', hridoy: 'ridoy',
      rakib: 'rakib', raqib: 'rakib',
      rakibul: 'rakibul', rokibul: 'rakibul',
      mahabubur: 'mahabubur', mahbubur: 'mahabubur',
      raiyan: 'raian', raian: 'raian',
      rayhan: 'raihan', raihan: 'raihan',
      jobayer: 'zobayer', jubayer: 'zobayer', zubayer: 'zobayer', zobayer: 'zobayer',
      sohag: 'shohag', shohag: 'shohag',
      shishir: 'shishir', sisir: 'shishir',
      sagar: 'sagar', sagor: 'sagar', shagor: 'sagar',
      sumon: 'sumon', shumon: 'sumon',
      susmoy: 'susmoy', shusmoy: 'susmoy',
      niamul: 'niamul', neyamul: 'niamul',
      noor: 'nur', nur: 'nur',
      ashik: 'ashik', ashiq: 'ashik',
      ashikur: 'ashikur', ashiqur: 'ashikur',
      tanvir: 'tanvir', tanveer: 'tanvir',
      shahriar: 'shahriar', sahriar: 'shahriar',
      saifullah: 'saifullah', saifulla: 'saifullah',
      sayed: 'sayed', syed: 'sayed',
      akash: 'akash', aakash: 'akash', akashh: 'akash',
    };
    const clean = (v: string) =>
      norm(v.normalize('NFC'))
        .replace(/[ঃ:.]/g, ' ')
        .replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const aliases: Record<string, string> = {
      'আশিকুর': 'ashikur', 'আশিক': 'ashik', 'রহমান': 'rahman', 'তন্ময়': 'tonmoy', 'তন্ময়': 'tonmoy',
      'আরিফ': 'arif', 'জিয়াদ': 'jiad', 'জিয়াদ': 'jiad', 'রাশেদ': 'rashed', 'শাকিল': 'shakil',
      'শোভন': 'shovon', 'সিয়াম': 'siyam', 'সিয়াম': 'siyam', 'রাকিবুল': 'rakibul', 'রাকিব': 'rakib',
      'ইসলাম': 'islam', 'মো': 'md', 'মোঃ': 'md', 'মোহাম্মদ': 'mohammad', 'মোহাম্মাদ': 'mohammad', 'মোহাম্মেদ': 'mohammad', 'মুহাম্মদ': 'mohammad', 'মহাম্মদ': 'mohammad', 'মাহাম্মদ': 'mohammad',
      'নাহিদ': 'nahid', 'সাইফুল্লাহ': 'saifullah', 'সুস্ময়': 'susmoy', 'সুস্ময়': 'susmoy', 'পল': 'paul',
      'জাহিদ': 'zaheed', 'হাসান': 'hasan', 'রাইয়ান': 'raian', 'রাইয়ান': 'raian', 'জাবির': 'jabir',
      'শাহরিয়ার': 'shahriar', 'শাহরিয়ার': 'shahriar', 'খান': 'khan', 'আসিফ': 'asif', 'ইকবাল': 'iqbal',
      'সাদরুল': 'sadrul', 'আনাম': 'anam', 'কামিল': 'kamil', 'আহমেদ': 'ahmed', 'তারেক': 'tarek',
      'প্রিন্স': 'prince', 'সোহেল': 'sohel', 'সোহান': 'sohan', 'সোহাগ': 'shohag', 'হিটলার': 'hetlar',
      'ফয়সাল': 'foysal', 'ফয়সাল': 'foysal', 'জুমন': 'jumon', 'তোফায়েল': 'tofayel', 'তোফায়েল': 'tofayel',
      'সুমন': 'sumon', 'কামাল': 'kamal', 'হোসেন': 'hossain', 'শিশির': 'shishir', 'জোবায়ের': 'zobayer',
      'জোবায়ের': 'zobayer', 'সৈয়দ': 'sayed', 'সৈয়দ': 'sayed', 'আনোয়ার': 'anwar', 'আনোয়ার': 'anwar',
      'শান্ত': 'shanto', 'তানভীর': 'tanvir', 'জাহিন': 'jahin', 'চৌধুরী': 'chowdhury', 'খোকন': 'khokon',
      'সানি': 'sunny', 'সাকিব': 'sakib', 'মাহবুবুর': 'mahabubur', 'আকাশ': 'akash', 'নূর': 'nur',
    };
    const consonants: Record<string, string> = {
      'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng', 'চ': 'ch', 'ছ': 'ch', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
      'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n', 'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
      'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm', 'য': 'y', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh',
      'স': 's', 'হ': 'h', 'য়': 'y', 'য়': 'y', 'ড়': 'r', 'ড়': 'r', 'ঢ়': 'rh', 'ঢ়': 'rh', 'ৎ': 't',
    };
    const vowels: Record<string, string> = {
      'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
      'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
      'ং': 'ng', 'ঃ': '', 'ঁ': 'n', '়': '',
    };
    const translit = (v: string) =>
      clean(v)
        .split(' ')
        .map(word => {
          const wNfc = word.normalize('NFC');
          if (aliases[wNfc]) return aliases[wNfc];
          if (!/[\u0980-\u09ff]/.test(wNfc)) return wNfc;
          let out = '';
          const chars = Array.from(wNfc);
          for (let i = 0; i < chars.length; i++) {
            const ch = chars[i], next = chars[i + 1];
            if (consonants[ch]) {
              out += consonants[ch];
              if (next === '্') i++;
              else if (next && !(next in vowels)) out += 'o';
            } else {
              out += vowels[ch] ?? ch;
            }
          }
          return out.replace(/\u09bc/g, '');
        })
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    const canon = (t: string) => CANON[t] || t;
    const meaningfulTokens = (v: string) => {
      const out: string[] = [];
      for (const rawT of translit(v).split(' ')) {
        if (rawT.length >= 2 && !PREFIXES.has(rawT)) {
          const c = canon(rawT);
          if (c && !out.includes(c)) out.push(c);
        }
      }
      return out;
    };
    const sim = (a: string, b: string) => {
      if (!a || !b) return 0;
      if (a === b) return 1;
      const aa = Array.from(a), bb = Array.from(b);
      let row = Array.from({ length: bb.length + 1 }, (_, i) => i);
      for (let i = 0; i < aa.length; i++) {
        const next = [i + 1];
        for (let j = 0; j < bb.length; j++) next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (aa[i] === bb[j] ? 0 : 1)));
        row = next;
      }
      return 1 - row[bb.length] / Math.max(aa.length, bb.length);
    };
    const strictTokEq = (a: string, b: string) => {
      const ca = canon(a), cb = canon(b);
      if (!ca || !cb) return false;
      if (ca === cb) return true;
      return ca.length >= 7 && cb.length >= 7 && ca[0] === cb[0] && sim(ca, cb) >= 0.87;
    };
    const initialLastMatch = (shortStr: string, fullStr: string): boolean => {
      const ws = translit(shortStr).split(' ').filter(Boolean);
      const wf = translit(fullStr).split(' ').filter(Boolean);
      if (ws.length < 2 || wf.length < 2) return false;
      const sLast = canon(ws[ws.length - 1]);
      const fLast = canon(wf[wf.length - 1]);
      if (!sLast || !fLast || !strictTokEq(sLast, fLast)) return false;
      // Prefix + Surname match (e.g. "Md Ahmed" <-> "Md Tofayel Ahmed")
      if (PREFIXES.has(ws[0]) && PREFIXES.has(wf[0]) && wf.length >= 3) return true;
      // Initial + Surname match (e.g. "S. Hossain" <-> "Shishir Hossain", "S. K. Shovon" <-> "Shahriar Khan Shovon")
      const sInit = ws[0][0];
      if (!sInit || ws[0].length > 2) return false;
      return wf.slice(0, -1).some(w => !PREFIXES.has(w) && w[0] === sInit);
    };
    const nameScore = (a: string, b: string) => {
      if (initialLastMatch(a, b) || initialLastMatch(b, a)) return 0.95;
      const ta = meaningfulTokens(a), tb = meaningfulTokens(b);
      if (!ta.length || !tb.length) {
        const xa = translit(a), xb = translit(b);
        return xa && xb && xa === xb ? 1 : 0;
      }
      const hitA = ta.filter(t => tb.some(u => strictTokEq(t, u))).length;
      const hitB = tb.filter(t => ta.some(u => strictTokEq(t, u))).length;
      const da = ta.filter(t => !GENERIC_SURNAMES.has(t));
      const db = tb.filter(t => !GENERIC_SURNAMES.has(t));
      const distHit = da.filter(t => db.some(u => strictTokEq(t, u))).length;
      if (hitA === ta.length && hitB === tb.length) return 1;
      if (distHit === 0) return 0;
      if (hitA === ta.length || hitB === tb.length) return ta.length >= 2 && tb.length >= 2 ? 0.95 : 0.91;
      if (distHit >= 2 && hitA === da.length) return 0.92;
      return 0;
    };

    const prepared = directory
      .filter(p => p && typeof p.name === 'string' && p.name.trim())
      .map(p => {
        const pToks = meaningfulTokens(p.name);
        const pDist = pToks.filter(t => !GENERIC_SURNAMES.has(t));
        const pNickToks = meaningfulTokens(p.nickName || '');
        const pNickDist = pNickToks.filter(t => !GENERIC_SURNAMES.has(t));
        const canonKey = pToks.join(' ') || translit(p.name);
        return { p, pToks, pDist, pNickToks, pNickDist, canonKey };
      });

    return (name: string, team?: string) => {
      const rawName = (name || '').replace(/\*$/, '').replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').trim();
      if (!rawName) return null;
      const key = (team || '') + '|' + rawName;
      if (cache.has(key)) return cache.get(key) ?? null;

      const allSquadEntries = Object.entries(match.squads ?? {});
      const teamSquads = allSquadEntries.filter(([k]) => !team || clean(k) === clean(team));
      const searchSquads = teamSquads.length ? teamSquads : allSquadEntries;
      let squadCands = searchSquads.flatMap(([, v]) => v).map(n => ({ n, s: nameScore(rawName, n) })).sort((a, b) => b.s - a.s);
      if ((!squadCands[0] || squadCands[0].s < 0.90) && teamSquads.length && teamSquads.length < allSquadEntries.length) {
        squadCands = allSquadEntries.flatMap(([, v]) => v).map(n => ({ n, s: nameScore(rawName, n) })).sort((a, b) => b.s - a.s);
      }
      const full = squadCands[0] && squadCands[0].s >= 0.90 ? squadCands[0].n : rawName;
      const qToks = [...new Set([...meaningfulTokens(rawName), ...meaningfulTokens(full)])];
      const qDist = qToks.filter(t => !GENERIC_SURNAMES.has(t));

      const hasRealPhoto = (p: { photo?: string; photoUrl?: string }) => {
        const raw = (p.photo || p.photoUrl || '').trim();
        return !!raw && raw !== '—';
      };
      const ranked: { entry: (typeof prepared)[number]; score: number; distHitAll: number; distConflict: number; qInP: number; hasPhoto: number }[] = [];
      if (qToks.length > 0) {
        for (const entry of prepared) {
          const { pToks, pDist, pNickToks, pNickDist } = entry;
          if (!pToks.length) continue;
          const qInP = qToks.filter(t => pToks.some(u => strictTokEq(t, u))).length;
          const pInQ = pToks.filter(t => qToks.some(u => strictTokEq(t, u))).length;
          const distHitName = qDist.filter(t => pDist.some(u => strictTokEq(t, u))).length;
          const distHitAll = qDist.filter(t => pDist.some(u => strictTokEq(t, u)) || pNickDist.some(u => strictTokEq(t, u))).length;
          const distConflict = qDist.filter(t => !pDist.some(u => strictTokEq(t, u)) && !pNickDist.some(u => strictTokEq(t, u))).length;

          const exactNick =
            pNickToks.length > 0 &&
            pNickDist.length > 0 &&
            qToks.length === pNickToks.length &&
            qToks.every(t => pNickToks.some(u => strictTokEq(t, u)));
          const nickInQ =
            pNickDist.length > 0 &&
            pNickDist.every(u => qToks.some(t => strictTokEq(u, t)));

          let s = 0;
          if (qToks.length === pToks.length && qInP === qToks.length && pInQ === pToks.length) {
            s = 1.0;
          } else if (exactNick) {
            s = 0.98;
          } else if (qInP === qToks.length && distHitName >= 1) {
            s = qToks.length >= 2 ? 0.96 : 0.92;
          } else if (pInQ === pToks.length && distHitName >= 1 && distConflict === 0) {
            s = pToks.length >= 2 ? 0.95 : 0.89;
          } else if (nickInQ && distConflict === 0) {
            s = qToks.length >= 2 ? 0.96 : 0.94;
          } else if (distHitAll >= 2 && distConflict === 0) {
            s = 0.93;
          } else if (nickInQ && distHitAll >= 1) {
            s = 0.91;
          } else if (qDist.length === 1 && distHitAll === 1) {
            s = 0.90;
          } else if (initialLastMatch(rawName, entry.p.name)) {
            s = 0.93;
          }

          if (s > 0) ranked.push({ entry, score: s, distHitAll, distConflict, qInP, hasPhoto: hasRealPhoto(entry.p) ? 1 : 0 });
        }
      }

      ranked.sort((a, b) => b.score - a.score || b.hasPhoto - a.hasPhoto || b.distHitAll - a.distHitAll || a.distConflict - b.distConflict || b.qInP - a.qInP);
      const best = ranked[0] || null;
      const second = ranked[1] || null;
      const photoBreaksTie = !!best && !!second && best.hasPhoto > second.hasPhoto;
      const isAmbiguous =
        !!best &&
        !!second &&
        !photoBreaksTie &&
        best.score < 0.98 &&
        best.score - second.score < 0.025 &&
        best.entry.canonKey !== second.entry.canonKey;
      const matched = best && best.score >= 0.88 && !isAmbiguous ? best.entry.p : null;

      cache.set(key, matched);
      return matched;
    };
  }, [directory, match.squads]);

  const photoFor = useCallback((name: string, team?: string) => {
    const placeholder = '/FCL Cricket Avatar Placeholder.jpg';
    const matched = findPlayer(name, team);
    if (matched) {
      const raw = (matched.photo || matched.photoUrl || '').trim();
      if (raw && raw !== '—') return /^(\/|https?:\/\/|data:)/i.test(raw) ? raw : `/players/${raw}`;
    }
    return placeholder;
  }, [findPlayer]);

  const nickFor = useCallback((name: string, team?: string) => {
    const rawName = (name || '').replace(/\*$/, '').replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').trim();
    if (!rawName) return '—';
    const genericSurnames = /^(?:khan|ahmed|ahmad|islam|hossain|hossen|hossin|rahman|hasan|hassan|alam|mia|miah|uddin|ali|sheikh|chowdhury|sarkar|sarker|mahmud|karim|ab|paul|roy|das|sen|dey|saha|bose|nath|deb|barua|ghosh|biswas|খান|আহমেদ|ইসলাম|হোসেন|রহমান|হাসান|আলম|মিয়া|মিয়া|উদ্দিন|আলী|শেখ|চৌধুরী|সরকার|পল|রায়|দাস|সেন|দে|সাহা|বড়ুয়া)$/i;
    const pickBestPart = (src: string) => {
      const parts = src.trim().split(/\s+/).filter(w => !/^(?:md|mohammad|mohammed|muhammad|mr|sk|sheikh|dr|মোঃ?|মোহাম্মদ|মুহাম্মদ)\.?$/i.test(w));
      if (!parts.length) return cleanDisplayName(src);
      const nonGeneric = parts.filter(w => !genericSurnames.test(w));
      const pool = nonGeneric.length ? nonGeneric : parts;
      const last = pool[pool.length - 1];
      const chosen = last && Array.from(last).length >= 3 ? last : pool[0];
      return cleanDisplayName(chosen);
    };
    const matched = findPlayer(rawName, team);
    if (matched) {
      const nk = (matched.nickName || '').trim();
      if (nk && nk !== '—' && Array.from(nk).length >= 2) return nk;
      if (matched.name && !/[\u0980-\u09ff]/.test(matched.name)) {
        return pickBestPart(matched.name);
      }
    }
    return pickBestPart(rawName);
  }, [findPlayer]);
  const isMatchInProgress = testMode && !match.result;
  const naturalEnd=balls.length>0&&position>=balls.length&&!skipResult&&!eventPending&&!milestoneActive&&!selectedMoment&&!isMatchInProgress;
  const presentationActive = naturalEnd && finishPhase > 0 && finishPhase < 5;
  const presentationSequenceActive = !selectedMoment && (naturalEnd || (skipResult && summaryClosed));
  useEffect(()=>{if(open&&naturalEnd&&!muted&&audioRef.current&&volume>0&&!lightweight)roar(audioRef.current,.25*volume/100,2.6,850);},[open,naturalEnd]);
  useEffect(()=>{
    setFinishPhase(0);
  },[open,naturalEnd,match.id]);
  // Each presentation card gets its own full viewing interval. In particular,
  // phase 4 is the short summary (with auto-scroll on compact screens) and phase 5 is the visual match summary.
  useEffect(()=>{
    if(!open || !naturalEnd || finishPhase >= 6) return;
    const durations = [2400,2300,3200,3200,6600,4800];
    const timer = window.setTimeout(()=>setFinishPhase(p=>Math.min(6,p+1)),durations[finishPhase]);
    return()=>window.clearTimeout(timer);
  },[open,naturalEnd,match.id,finishPhase]);
  useEffect(()=>{
    if(!open||!naturalEnd||!voice||muted||!('speechSynthesis' in window)) return;
    const a=finishPhase===2?match.mom:finishPhase===3?match.cpom:undefined;
    const message = finishPhase===0
      ? (match.result||'Match complete')
      : finishPhase===1
        ? "Let's start the presentation area."
        : a
          ? `${finishPhase===2?'Man of the match':'Cool player of the match'}: ${a.name}. Congratulations!`
          : finishPhase===4
            ? 'Short match summary.'
            : '';
    if(!message) return;
    const u=new SpeechSynthesisUtterance(message);
    u.lang=lang==='bn'?'bn-BD':'en-IN';
    u.volume=volume/100;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return()=>window.speechSynthesis.cancel();
  },[open,naturalEnd,finishPhase,voice,muted,match,lang,volume]);
  const summaryReady = summaryOnly || skipResult || (isMatchInProgress && balls.length > 0 && position >= balls.length && !eventPending && !milestoneActive) || (naturalEnd && finishPhase >= 6);
  useEffect(() => {
    if (open && summaryReady && !summaryClosed && !selectedMoment && stageMode !== 'normal') void restoreStage();
  }, [open, summaryReady, summaryClosed, selectedMoment, stageMode, restoreStage]);
  if (!open) return null;

  /* ---------------- derived view data ---------------- */
  const ended = summaryOnly || skipResult || (balls.length > 0 && position >= balls.length && !eventPending && !milestoneActive);
  const idx = live.inningsIndex;
  const innings = match.innings[idx] ?? match.innings[0];
  const oppTeam = oppositionTeamOf(match, idx);
  const cur = atInnBoundary && breakReady ? undefined : live.current;
  const atBreak = !ended && breakWaiting;
  const ltLive = inningsLeadTrail(match, idx, live.score);
  const chasing = ltLive.isChase;
  const target = ltLive.target;
  const finalStatusLabel = match.result || match.status || 'MATCH COMPLETE';
  const firstBalls = balls.filter(b => b.inningsIndex === 0);
  const firstEnd = firstBalls[firstBalls.length - 1]?.legalBalls ?? 0;
  const sameStage = firstBalls.find(b => b.legal && b.legalBalls === live.legalBalls);
  const comparable = !testMode && chasing && firstBalls.length > 0 && live.legalBalls <= firstEnd && (live.legalBalls === 0 || !!sameStage);
  const previousScore = sameStage?.score ?? 0, previousWickets = sameStage?.wickets ?? 0;
  const delta = live.score - previousScore;
  const cm = cur ? commentaryFor(cur, lang, match, balls, limit, nickFor) : undefined;
  const tag = cur ? ballTag(cur) : undefined;
  const milestones = currentMilestones;
  const situation = cur ? chaseMessage(cur, match, lang, limit) : '';
  const award = finishPhase === 2 ? match.mom : finishPhase === 3 ? match.cpom : undefined;
  const celebration = selectedMoment?.event ?? (milestoneActive ? currentMilestones[milestoneIndex] : ended && !isMatchInProgress && award ? { title: finishPhase === 2 ? 'MAN OF THE MATCH' : 'COOL PLAYER OF THE MATCH', name: award.name, stat: award.impact || '', detailEn: 'Congratulations on an outstanding performance!', detailBn: 'অসাধারণ পারফরম্যান্সের জন্য অভিনন্দন!', estimated: false } : undefined);

  const striker: LiveBatter | undefined = live.batters[live.strikerIndex];
  const activeBowler = live.bowlers.find(b => b.active);
  const thisOver = live.overList.length ? live.overList[live.overList.length - 1] : undefined;
  const shortTeam = (name: string) => {
    const words = name.replace(/\bteam\b/gi, '').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
    return (words.length === 1 ? Array.from(words[0]).slice(0, 4).join('') : words.map(w => Array.from(w)[0]).join('').slice(0, 4)).toUpperCase() || '—';
  };
  const pairShortTeams: [string, string] = [shortTeam(teamA), shortTeam(teamB)];
  if (pairShortTeams[0] === pairShortTeams[1]) { pairShortTeams[0] += '1'; pairShortTeams[1] += '2'; }
  const shortOfTeam = (teamName: string) => norm(teamName) === norm(teamA) ? pairShortTeams[0] : pairShortTeams[1];
  const shortTeams = match.innings.map(i => shortOfTeam(i.team));
  const nextBatter = ended || atBreak ? undefined : live.batters.find(b => b.status === 'yet' && b.index !== live.strikerIndex);

  const teamScoreForSide = (sideName: string) => {
    const sideInns = match.innings.map((inn, i) => ({ inn, i })).filter(x => norm(x.inn.team) === norm(sideName));
    if (!sideInns.length) return { text: 'Yet to bat', overs: '—' };
    const parts = sideInns.map(({ inn, i }) => {
      if (ended || i < idx || (i === idx && position >= (innStarts[i + 1] ?? balls.length) && balls.length > 0)) {
        return `${inn.total}/${inn.wickets}${inn.declared ? 'd' : ''}`;
      }
      if (i > idx) return null;
      return `${live.score}/${live.wickets}`;
    }).filter(Boolean) as string[];
    if (!parts.length) return { text: 'Yet to bat', overs: '—' };
    const activePart = sideInns[sideInns.length - 1];
    const ovStr = (ended || activePart.i < idx) ? activePart.inn.overs : (activePart.i === idx ? live.oversText : sideInns[0].inn.overs);
    return { text: parts.join(' & '), overs: ovStr };
  };
  const s0 = teamScoreForSide(teamA);
  const s1 = teamScoreForSide(teamB);

  const heroTitle = ended
    ? finalStatusLabel
    : atBreak
      ? 'INNINGS BREAK'
      : chasing && target !== null
        ? `${innings.team} NEED ${live.need} FROM ${live.ballsLeft} ${live.ballsLeft === 1 ? 'BALL' : 'BALLS'}`
        : testMode
          ? `DAY ${live.dayNumber || match.currentDay || 1} · ${inningsOrdinalLabel(idx)} INNINGS`
          : 'FCL VIRTUAL REPLAY';
  const heroSub = ended
    ? (match.daySummary || (target !== null ? `TARGET ${target}` : `${match.innings.length} INNINGS PLAYED`))
    : atBreak
      ? (target !== null ? `TARGET ${target}` : ltLive.text || 'INNINGS COMPLETE')
      : chasing && target !== null
        ? `TARGET ${target} · REQ. RATE ${live.rrr !== null ? two(live.rrr) : '—'}`
        : testMode
          ? (ltLive.text && idx > 0 ? `${ltLive.text} · CRR ${two(live.crr)}` : `RUN RATE ${two(live.crr)} · ${match.oversPerDay || 20} OV/DAY`)
          : position === 0 ? 'PRESS PLAY TO START' : `1ST INNINGS · RUN RATE ${two(live.crr)}`;

  const squadOf = (team: string, i: number) => {
    const found = Object.entries(match.squads ?? {}).find(([k]) => norm(k) === norm(team))?.[1] ?? match.squads?.[team.toUpperCase()];
    if (found?.length) return found;
    const seen = new Set<string>();
    const list: string[] = [];
    const add = (raw: string) => {
      const cleaned = raw.replace(/\*$/, '').trim();
      const key = norm(cleaned);
      if (cleaned && key && !seen.has(key)) { seen.add(key); list.push(cleaned); }
    };
    match.innings.filter(x => norm(x.team) === norm(team)).forEach(x => x.batters.forEach(b => add(b.name)));
    match.innings.filter((_, xi) => norm(oppositionTeamOf(match, xi)) === norm(team)).forEach(x => (x.bowlingFigures ?? []).forEach(b => add(b.name)));
    void i;
    return list;
  };
  const captainOf = (team: string, i: number) => {
    const cap = squadOf(team, i).find(n => /\(\s*c\s*\)|\bcaptain\b/i.test(n));
    return cap ? cap.replace(/\s*\([^)]*\)\s*/g, '').replace(/\*$/, '').trim() : '';
  };
  const posOf = (b: ReplayBall) => (innStarts[b.inningsIndex] ?? 0) + b.ballInInnings;
  const badgeClass = (b: string) => (b === '4' ? styles.badge4 : b === '6' ? styles.badge6 : styles.badgeW);

  const feedBalls = live.overList.flatMap(o => o.balls);
  const visibleMoments = [...specialMoments.filter(m => m.pos <= position), ...(ended && !isMatchInProgress ? ([['MAN OF THE MATCH', match.mom], ['COOL PLAYER OF THE MATCH', match.cpom]] as const).flatMap(([title, a]) => a ? [{ pos: balls.length, team: undefined, event: { title, name: a.name, stat: a.impact || '', detailEn: 'Congratulations on an outstanding performance!', detailBn: 'অসাধারণ পারফরম্যান্সের জন্য অভিনন্দন!', estimated: false } }] : []) : [])];
  const keyFeed = feedBalls.filter(b => isKey(b) || milestoneAt(b, balls, match).length).reverse();
  const stageFeed = [...feedBalls].reverse();
  const dismissalByInnings = match.innings.map(() => new Map<number, string>());
  for (const b of balls) {
    if (b.wicket && b.batterIndex >= 0 && dismissalByInnings[b.inningsIndex]) {
      const d = dismissalShort(b, match, nickFor);
      if (d) dismissalByInnings[b.inningsIndex].set(b.batterIndex, d);
    }
  }

  const top = (i: number) => {
    const inn = match.innings[i];
    if (!inn) return { bat: undefined, bowl: undefined };
    const bat = [...inn.batters].sort((a, b) => b.runs - a.runs)[0];
    const bowl = [...(inn.bowlingFigures ?? [])].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
    return { bat, bowl };
  };

  const recordedToss = (match.toss || '').replace(/^TOSS\s*[:~-]\s*/i, '');
  const shortToss = (() => {
    const m = recordedToss.match(/^(.+?)\s+won\s+(?:the\s+)?toss\s*(?:&|and)?\s*(?:chose|elected|opted)\s+to\s+(bat|bowl)\b/i);
    if (!m) return recordedToss || 'Not recorded';
    return `${shortOfTeam(m[1])} & ${m[2].toLowerCase() === 'bowl' ? 'Ball' : 'Bat'} First`;
  })();
  const shortResult = (() => {
    if (!match.result) return match.status || 'In Progress';
    const m = match.result.match(/^(.+?)\s+won\s+by\s+(\d+)\s+(wickets?|runs?)\b/i);
    if (!m) return match.result;
    return `${shortOfTeam(m[1])} Win By ${m[2]} ${m[3][0].toUpperCase() + m[3].slice(1).toLowerCase()}!`;
  })();
  const shortFormat = testMode
    ? `${match.maxDays || 5} Days · ${match.oversPerDay || 20} Overs/Day · ${match.maxWickets || 11} Wickets`
    : match.maxOvers && match.maxWickets
      ? `${match.maxOvers} Overs - ${match.maxWickets} Wickets`
      : [match.maxOvers ? `${match.maxOvers} Overs` : null, match.maxWickets ? `${match.maxWickets} Wickets` : null, match.format].filter(Boolean).join(' - ') || 'Not recorded';
  const shortSummary = [
    `🌟 ${match.seriesTitle || match.title || 'FCL MATCH'} 🌟`,
    ...(match.season ? [`📍 Season ${match.season.replace(/^season\s*/i, '')}`] : []), '',
    `🎲 Match No : ${match.matchNumber || 'Not recorded'}`,
    `🗓 Match Date : ${dateText(match.date)}`, `🕘 Match Time : ${match.startTime || 'Not recorded'}`,
    `🏏 Match Format : ${shortFormat}`, `⛳ Venue : ${match.venue || 'https://fcl-online.vercel.app'}`, '👨 Umpire : FCL ONLINE APP', '',
    `${teamA} (${pairShortTeams[0]})`, '----------- 🆚 ---------', `${teamB} (${pairShortTeams[1]})`, '',
    `🔘 Toss : ${shortToss}`, 'Short Score :', ...match.innings.map((inn, i) => `${inningsOrdinalLabel(i)} · ${shortOfTeam(inn.team)} : ${inn.total}/${inn.wickets}${inn.declared ? 'd' : ''} (${inn.overs.replace(/\.0$/, '')} Over)`),
    `#Status : ${shortResult}`, `#Match Link : ${match.matchLink || 'Not recorded'}`
  ].join('\n');
  const copyShortSummary = async () => {
    try { if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(shortSummary);setCopyStatus('Copied ✓');setManualSummary(false); }
    catch {setCopyStatus('Select and copy below');setManualSummary(true);}
  };
  const eventClass = !cur ? '' : tag === 'wicket' ? styles.wicket : tag === 'six' ? styles.six : tag === 'four' ? styles.four : styles.other;
  const burstClass = tag === 'six' ? styles.burstSix : tag === 'four' ? styles.burstFour : tag === 'wicket' ? styles.burstWicket : '';

  // Final report uses recorded scorecard data, not reconstructed wicket timings.
  const finalMeta = [
    ['DATE', dateText(match.date)], ['VENUE', match.venue || 'Not provided'],
    ['FORMAT / OVERS', `${match.format || 'CRICKET'} · ${match.maxOvers ? `${match.maxOvers} overs${match.maxWickets ? ` & ${match.maxWickets} wickets` : ""}` : 'Limit not recorded'}`],
    ['START TIME', match.startTime || '—'], ['CLOSING TIME', match.endTime || '—'],
    ['DURATION', match.duration || '—'], ['TOSS', match.toss?.replace(/^TOSS:\s*/i,'') || 'Not provided'],
    ...(match.powerplay ? [['POWERPLAY', match.powerplay]] : []),
  ];
  const renderRichText = (txt: string, darkBg = false) => {
    if (!txt) return null;
    const parts = txt.split(/(\*\*[^*]+\*\*|!![^!]+!!)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} style={{ fontWeight: 900, color: darkBg ? '#ffffff' : (theme === 'light' ? '#090e1a' : '#ffffff') }}>
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('!!') && part.endsWith('!!') && part.length > 4) {
        return (
          <strong key={idx} style={{ fontWeight: 900, color: '#ef4444' }}>
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };
  const commentaryBody = (c: ReturnType<typeof commentaryFor>) => <span className={`${styles.ballText} ${theme==='light'?'v84-light':''}`}>
    <b>{c.lead}</b><strong className={`v84-headline ${c.tag==='wicket'?'v84-wicket':''}`}>{c.headline}</strong>
    <span className="v84-detail">{renderRichText(c.detail)}</span>
    {c.telemetry && <strong className={`v84-telemetry ${c.tag==='wicket'?'v84-speed':''}`}>{c.telemetry}</strong>}
    {c.humor && <span className="v84-humor">{c.humor}</span>}
    {c.verdict && <span className={`v84-verdict v84-${c.verdictTone||'support'}`}><strong>{c.verdictTitle}</strong><span>{c.verdict}</span></span>}
  </span>;
  const finalFow = (i: number) => match.innings[i].fallOfWickets ?? [];
  const fowText = (i: number) => finalFow(i).length ? finalFow(i).map((f,j)=>`${f.score}/${j+1} (${f.over})`).join(', ') : match.innings[i].wickets ? 'Not recorded' : 'No wickets fell';
  const fowEntries = (i: number) => finalFow(i).map((f,j)=>({ wicket: j + 1, scoreText: `${f.score}/${j+1}`, over: String(f.over), batter: f.batter }));
  const wicketTone = (n: number) => ['#22d3ee','#38bdf8','#f59e0b','#fb7185','#a78bfa','#34d399'][Math.max(0,(n-1)%6)];
  // Bowling figures are stored under the innings in which the opposition bowled.
  const finalBowling = (i: number) => match.innings[i].bowlingFigures ?? [];
  const bowlingTeamName = (i: number) => oppositionTeamOf(match, i);
  const reportTitle = `${teamA} vs ${teamB}`;
  const titleKey = (v:string) => norm(v).replace(/[^\p{L}\p{N}]/gu,'');
  const rawTitle = match.title?.trim() || '';
  const strippedRawTitle = rawTitle.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  const reverseTitle = `${teamB} vs ${teamA}`;
  const isJustTeamMatchup = [reportTitle, reverseTitle].some(v => titleKey(v) === titleKey(strippedRawTitle));
  const seriesKicker = match.seriesTitle?.trim()
    ? `${match.seriesTitle.trim()}${match.matchNumber && !/\bmatch\b/i.test(match.seriesTitle) ? ` • MATCH ${match.matchNumber}` : ''}`
    : '';
  const specialTitle = seriesKicker
    ? seriesKicker
    : (rawTitle && !isJustTeamMatchup ? rawTitle.replace(/\s*[:–-]\s*.+\s+vs\.?\s+.+$/i, '').trim() : '');
  const scoreTextOf = (inn: ReplayMatch['innings'][number]) => `${inn.total}/${inn.wickets}${inn.declared ? 'd' : ''} (${inn.overs} OV)`;
  const fitFinalTeamSize = (value: string) => { const len = Array.from(value).length; return len > 22 ? 'clamp(16px,1.8vw,24px)' : len > 16 ? 'clamp(18px,2vw,27px)' : 'clamp(20px,2.2vw,30px)'; };
  const fitFinalScoreSize = (value: string) => { const len = Array.from(value).length; return len > 18 ? 'clamp(13px,1.5vw,20px)' : len > 14 ? 'clamp(15px,1.7vw,23px)' : 'clamp(17px,1.9vw,26px)'; };
  const ppSource = (match.powerplay || '').trim();
  const ppParts = ppSource.split(/\s*(?:&|;|\band\b)\s*/i).filter(Boolean);
  const ppCards = ppParts.length && ppParts.every(part=>/^\d+(?:st|nd|rd|th)?\s+over\s+(?:bat(?:ting)?|bowl(?:ing)?)\s+(?:super\s*(?:power\s*play|pp)|spp|power\s*play|pp)(?:\s*\((?:0\.5|2)\s*[x×]\))?!?$/i.test(part)) ? Array.from({length:limit},(_,i)=>({over:i+1,mode:powerplayAt(match,i)})).filter(x=>x.mode) : [];
  const showPpCards = ppCards.length===ppParts.length && ppCards.length>0;
  const ppLabel = (mode?:string) => ({'bat-pp':'BAT PP','bowl-pp':'BOWL PP','bat-spp':'BAT SPP (2×)','bowl-spp':'BOWL SPP (0.5×)'} as Record<string,string>)[mode||'']||'';
  const inningsHighlights = (i:number) => {
    const inn=match.innings[i], balls=inn.overs.split('.').map(Number), legal=(balls[0]||0)*6+(balls[1]||0);
    const maidenCount = (inn.maidens ?? []).reduce((n, m) => n + (m.count || 0), 0);
    return [
      ['FOURS',String(inn.batters.reduce((n,b)=>n+b.fours,0))],
      ['SIXES',String(inn.batters.reduce((n,b)=>n+b.sixes,0))],
      ['RUN RATE',legal?(inn.total*6/legal).toFixed(2):'—'],
      ...(maidenCount > 0 ? [['MAIDENS', String(maidenCount)]] : []),
    ];
  };
  const fullNameFor = (rawName: string, team: string, teamIdx: number): string => {
    const cleaned = rawName.replace(/\*$/, '').trim();
    const sq = squadOf(team, teamIdx);
    const inSq = sq.find(s => sameName(s.replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').trim(), cleaned));
    if (inSq) return cleanDisplayName(inSq.replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').trim());
    const dir = findPlayer(cleaned, team);
    if (dir?.name) return cleanDisplayName(dir.name);
    return cleanDisplayName(cleaned);
  };

  const nameForView = (rawName: string, team: string, teamIdx: number, view: ScorecardView): string => {
    const cleaned = rawName.replace(/\*$/, '').trim();
    if (view === 'nick') return nickFor(cleaned, team);
    if (view === 'full') return fullNameFor(cleaned, team, teamIdx);
    return cleanDisplayName(cleaned);
  };

  const computeRebatFlags = (i: number): boolean[] => {
    const seen = new Set<string>();
    return match.innings[i].batters.map(b => {
      const k = norm(nickFor(b.name, match.innings[i].team)) || norm(b.name.replace(/\*$/, ''));
      const dup = !!k && seen.has(k);
      if (k) seen.add(k);
      return dup;
    });
  };

  const scorecardInput = (): ScorecardInput => {
      const formatSub = match.maxOvers && match.maxWickets ? `${match.maxOvers} Over & ${match.maxWickets} Wickets` : match.maxOvers ? `${match.maxOvers} Over` : match.maxWickets ? `${match.maxWickets} Wickets` : '';
      const powerplayText = showPpCards ? ppCards.map(pp => `Over ${pp.over}: ${ppLabel(pp.mode)}`).join('  ·  ') : (match.powerplay || '').trim();
      const viewBowling = (i: number): ScFig[] =>
        finalBowling(i).map(b => ({ ...b, name: nameForView(b.name, bowlingTeamName(i), norm(bowlingTeamName(i)) === norm(teamA) ? 0 : 1, scorecardView) }));
      const viewMaidens = (i: number): string[] =>
        (match.innings[i]?.maidens ?? []).map(md => `${nameForView(md.name, bowlingTeamName(i), norm(bowlingTeamName(i)) === norm(teamA) ? 0 : 1, scorecardView)} (${md.count})`);
      return {
        theme, view: scorecardView, match, shortTeams: pairShortTeams, specialTitle, target,
        statusBanner: match.result || match.status || undefined,
        meta: { date: dateText(match.date), start: match.startTime || '—', end: match.endTime || undefined, venue: match.venue || 'Not provided', format: match.format || (testMode ? 'Official Test' : 'CRICKET'), formatSub, duration: match.duration || (testMode ? `${match.maxDays || 5} Days · ${match.oversPerDay || 20} Ov/Day` : '—'), powerplay: powerplayText || undefined },
        toss: recordedToss || 'Not recorded',
        squads: [squadOf(teamA, 0), squadOf(teamB, 1)],
        battingNames: match.innings.map((inn, i) => inn.batters.map(b => nameForView(b.name, inn.team, i, scorecardView))),
        rebatFlags: match.innings.map((_, i) => computeRebatFlags(i)),
        maidens: match.innings.map((_, i) => viewMaidens(i)),
        specialPerformers: match.specialPerformers ?? [],
        result: match.result || match.status || 'MATCH COMPLETE',
        worm: finalWorm, chartLabel,
        bowling: match.innings.map((_, i) => viewBowling(i)),
        bowlingTeams: match.innings.map((_, i) => bowlingTeamName(i)),
        fow: match.innings.map((inn, i) => finalFow(i).map((f, j) => ({ wicket: j + 1, score: f.score, over: String(f.over), batter: nickFor(f.batter, inn.team) }))),
        dismissals: dismissalByInnings,
        nickVersion: directory.length,
        footer: `© FCL ONLINE${dismissalByInnings.some(m => m.size) ? ' · Dismissals estimated' : ''}${match.inferredBalls ? ' · Some balls faced inferred' : ''}`,
        assets: { logo: '/fcl-logo.png', stadium: '/fcl-summary-stadium.webp' },
      };
  };
  const downloadSummary = async () => {
    try {
      if (document.fonts) await document.fonts.ready;
      const { blob } = await renderScorecardPng(scorecardInput());
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = scorecardFilename(match, scorecardView);
      document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      console.error('FCL scorecard export:', error);
      window.alert('Could not download the scorecard. ' + (error instanceof Error ? error.message : 'Please try again.'));
    }
  };

  // V75: Broadcast Highlights Video Renderer (MP4 / WebM) in Final Summary Preview
  const [videoRendering, setVideoRendering] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoStage, setVideoStage] = useState('');
  const [videoResult, setVideoResult] = useState<RenderVideoResult | null>(null);
  const [videoError, setVideoError] = useState('');
  const videoAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open && videoResult?.url) {
      URL.revokeObjectURL(videoResult.url);
      setVideoResult(null);
    }
    if (!open && videoAbortRef.current) {
      videoAbortRef.current.abort();
      videoAbortRef.current = null;
      setVideoRendering(false);
    }
  }, [open, videoResult]);

  const startVideoRender = async () => {
    if (videoRendering) return;
    if (videoResult?.url) {
      URL.revokeObjectURL(videoResult.url);
      setVideoResult(null);
    }
    setVideoError('');
    setVideoProgress(2);
    setVideoStage('Preparing scorecard & highlights...');
    setVideoRendering(true);
    const ac = new AbortController();
    videoAbortRef.current = ac;
    let scUrl: string | undefined;
    try {
      if (document.fonts) await document.fonts.ready;
      try {
        const { blob } = await renderScorecardPng(scorecardInput());
        scUrl = URL.createObjectURL(blob);
      } catch {
        /* continue without embedded scorecard PNG */
      }
      const res = await renderHighlightsVideo({
        match,
        balls,
        lang,
        scorecardImageUrl: scUrl,
        onProgress: (pct, stg) => {
          setVideoProgress(pct);
          setVideoStage(stg);
        },
        signal: ac.signal,
      });
      setVideoResult(res);
    } catch (err) {
      if (!ac.signal.aborted) {
        setVideoError(err instanceof Error ? err.message : 'Video render failed');
      }
    } finally {
      if (scUrl) URL.revokeObjectURL(scUrl);
      videoAbortRef.current = null;
      setVideoRendering(false);
    }
  };

  // V108: Dedicated Live Stage Recording Studio (Record / Pause / Resume / Stop / Separate Save + Customize)
  const [stageRecStatus, setStageRecStatus] = useState<StageRecStatus>('idle');
  const [stageRecSec, setStageRecSec] = useState(0);
  const [stageRecCountdown, setStageRecCountdown] = useState(0);
  const [stageRecResult, setStageRecResult] = useState<StageRecResult | null>(null);
  const [stageRecError, setStageRecError] = useState('');
  const [stageRecSavedToast, setStageRecSavedToast] = useState(false);
  const [stageRecSegments, setStageRecSegments] = useState<StageRecSegment[]>([]);
  const [stageRecPanelOpen, setStageRecPanelOpen] = useState(true);
  const [stageRecCustomizeOpen, setStageRecCustomizeOpen] = useState(false);
  const [stageRecPreviewOpen, setStageRecPreviewOpen] = useState(false);

  // Recording Studio customization preferences (persisted locally)
  const [recCustomName, setRecCustomName] = useState('');
  const [recFormat, setRecFormat] = useState<StageRecFormat>('auto');
  const [recQuality, setRecQuality] = useState<StageRecQuality>(5000000);
  const [recFps, setRecFps] = useState<30 | 60>(30);
  const [recIncludeAudio, setRecIncludeAudio] = useState(true);
  const [recCountdownEnabled, setRecCountdownEnabled] = useState(false);
  const [recAutoPlay, setRecAutoPlay] = useState(false);
  const [recAutoSave, setRecAutoSave] = useState(false);
  const [recCleanMode, setRecCleanMode] = useState(true);
  const [recCaptureArea, setRecCaptureArea] = useState<'tv' | 'full'>('tv');
  const [recCleanHide, setRecCleanHide] = useState(false);
  const [recHudTempWake, setRecHudTempWake] = useState(false);

  const stageRecording = stageRecStatus === 'recording';
  const stageRecPaused = stageRecStatus === 'paused';
  const stageRecActive = stageRecStatus === 'recording' || stageRecStatus === 'paused' || stageRecStatus === 'countdown';
  const stageInFullscreenOrTheater = stageMode !== 'normal' || fullScreen;
  const cleanHideStage = stageInFullscreenOrTheater && recCleanMode && (recCleanHide || stageRecording) && !recHudTempWake;

  const stageRecRef = useRef<MediaRecorder | null>(null);
  const stageStreamRef = useRef<MediaStream | null>(null);
  const stageTimerRef = useRef<number | null>(null);
  const stageCountdownRef = useRef<number | null>(null);
  const stageSavedToastTimerRef = useRef<number | null>(null);
  const recDelayTimerRef = useRef<number | null>(null);
  const recWakeTimerRef = useRef<number | null>(null);
  const stageRecSecRef = useRef(0);
  const stageRecUrlRef = useRef<string | null>(null);
  const stageRecSegmentsRef = useRef<StageRecSegment[]>([]);
  const recAutoSaveRef = useRef(false);
  const recCleanModeRef = useRef(true);
  const stageExpandedRef = useRef(false);
  const recCustomNameRef = useRef('');
  const liveRecMetaRef = useRef({ over: '0.0', innings: 1, preToss: true });

  recCleanModeRef.current = recCleanMode;
  stageExpandedRef.current = stageInFullscreenOrTheater;

  liveRecMetaRef.current = {
    over: preToss ? 'Intro' : live.oversText,
    innings: idx + 1,
    preToss,
  };
  recAutoSaveRef.current = recAutoSave;
  recCustomNameRef.current = recCustomName;

  useEffect(() => {
    try {
      const raw = localStorage.getItem('fcl-rec-studio-prefs-v1');
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<{
        recFormat: StageRecFormat;
        recQuality: StageRecQuality;
        recFps: 30 | 60;
        recIncludeAudio: boolean;
        recCountdownEnabled: boolean;
        recAutoPlay: boolean;
        recAutoSave: boolean;
        recCleanMode: boolean;
        recCaptureArea: 'tv' | 'full';
      }>;
      if (p.recFormat === 'auto' || p.recFormat === 'mp4' || p.recFormat === 'webm') setRecFormat(p.recFormat);
      if (p.recQuality === 3000000 || p.recQuality === 5000000 || p.recQuality === 8000000) setRecQuality(p.recQuality);
      if (p.recFps === 30 || p.recFps === 60) setRecFps(p.recFps);
      if (typeof p.recIncludeAudio === 'boolean') setRecIncludeAudio(p.recIncludeAudio);
      if (typeof p.recCountdownEnabled === 'boolean') setRecCountdownEnabled(p.recCountdownEnabled);
      if (typeof p.recAutoPlay === 'boolean') setRecAutoPlay(p.recAutoPlay);
      if (typeof p.recAutoSave === 'boolean') setRecAutoSave(p.recAutoSave);
      if (typeof p.recCleanMode === 'boolean') setRecCleanMode(p.recCleanMode);
      if (p.recCaptureArea === 'tv' || p.recCaptureArea === 'full') setRecCaptureArea(p.recCaptureArea);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'fcl-rec-studio-prefs-v1',
        JSON.stringify({
          recFormat,
          recQuality,
          recFps,
          recIncludeAudio,
          recCountdownEnabled,
          recAutoPlay,
          recAutoSave,
          recCleanMode,
          recCaptureArea,
        })
      );
    } catch {
      /* ignore storage errors */
    }
  }, [recFormat, recQuality, recFps, recIncludeAudio, recCountdownEnabled, recAutoPlay, recAutoSave, recCleanMode, recCaptureArea]);

  const formatRecTime = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const formatRecSize = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const defaultRecBaseName = useMemo(() => {
    const safe = `${teamA}-vs-${teamB}`.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
    return `FCL-Highlights-${safe || 'Match'}`;
  }, [teamA, teamB]);

  const buildRecFilename = useCallback(
    (ext: string) => {
      const raw = (recCustomNameRef.current || '').trim() || defaultRecBaseName;
      const cleaned = raw
        .replace(/\.(mp4|webm)$/i, '')
        .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_')
        .replace(/\s+/g, '-')
        .replace(/^[-_.]+|[-_.]+$/g, '')
        .slice(0, 72);
      return `${cleaned || defaultRecBaseName}.${ext}`;
    },
    [defaultRecBaseName]
  );

  const clearRecTimers = useCallback(() => {
    if (stageTimerRef.current !== null) {
      window.clearInterval(stageTimerRef.current);
      stageTimerRef.current = null;
    }
    if (stageCountdownRef.current !== null) {
      window.clearInterval(stageCountdownRef.current);
      stageCountdownRef.current = null;
    }
    if (recDelayTimerRef.current !== null) {
      window.clearTimeout(recDelayTimerRef.current);
      recDelayTimerRef.current = null;
    }
    if (recWakeTimerRef.current !== null) {
      window.clearTimeout(recWakeTimerRef.current);
      recWakeTimerRef.current = null;
    }
  }, []);

  const hideControlsForCleanCapture = useCallback(() => {
    if (stageHudTimer.current !== null) {
      window.clearTimeout(stageHudTimer.current);
      stageHudTimer.current = null;
    }
    if (recWakeTimerRef.current !== null) {
      window.clearTimeout(recWakeTimerRef.current);
      recWakeTimerRef.current = null;
    }
    setRecHudTempWake(false);
    setStageControlsVisible(false);
    setStageOptions(false);
    setRailPopout('none');
    setRecPopoutOpen(false);
    setDockPanelLayout(prev => ({ ...prev, collapsed: true, pinned: false }));
    setRecCleanHide(true);
  }, []);

  const revealFullscreenRecControls = useCallback((expandPanel = true) => {
    setRecCleanHide(false);
    setRecHudTempWake(false);
    if (!stageExpandedRef.current) return;
    setStageRecPanelOpen(true);
    setStageControlsVisible(true);
    if (expandPanel) {
      setRecPopoutOpen(true);
      setRailPopout('none');
    }
  }, []);

  const wakeCleanRecHudBriefly = useCallback(() => {
    if (!recCleanModeRef.current) return;
    setRecHudTempWake(true);
    setStageControlsVisible(true);
    if (recWakeTimerRef.current !== null) window.clearTimeout(recWakeTimerRef.current);
    recWakeTimerRef.current = window.setTimeout(() => {
      setRecHudTempWake(false);
      setStageControlsVisible(false);
      setDockPanelLayout(prev => (prev.collapsed ? prev : { ...prev, collapsed: true }));
      recWakeTimerRef.current = null;
    }, 4000);
  }, []);

  const clearStageRecClip = useCallback(() => {
    if (stageRecUrlRef.current) {
      URL.revokeObjectURL(stageRecUrlRef.current);
      stageRecUrlRef.current = null;
    }
    setStageRecResult(null);
    setStageRecPreviewOpen(false);
    setStageRecSavedToast(false);
    stageRecSegmentsRef.current = [];
    setStageRecSegments([]);
    stageRecSecRef.current = 0;
    setStageRecSec(0);
    setStageRecStatus(prev => (prev === 'ready' ? 'idle' : prev));
  }, []);

  const triggerReplayAutoPlay = useCallback(() => {
    if (!recAutoPlay || !balls.length || playing) return;
    ensureAudio();
    if (position === 0 && tossPhase === 0) {
      randomCall();
      setTossPhase(1);
    }
    setPlaying(true);
  }, [recAutoPlay, balls.length, playing, ensureAudio, position, tossPhase]);

  const stopLiveStageRecord = useCallback(() => {
    clearRecTimers();
    setStageRecCountdown(0);
    const rec = stageRecRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        if (stageStreamRef.current) {
          stageStreamRef.current.getTracks().forEach(t => t.stop());
          stageStreamRef.current = null;
        }
        setStageRecStatus('idle');
      }
      return;
    }
    if (stageStreamRef.current) {
      stageStreamRef.current.getTracks().forEach(t => t.stop());
      stageStreamRef.current = null;
    }
    setStageRecStatus(prev => (prev === 'ready' ? 'ready' : 'idle'));
  }, [clearRecTimers]);

  useEffect(() => {
    if (!open) {
      clearRecTimers();
      setStageRecCountdown(0);
      const rec = stageRecRef.current;
      if (rec) {
        rec.onstop = null;
        if (rec.state !== 'inactive') {
          try { rec.stop(); } catch { /* ignore */ }
        }
        stageRecRef.current = null;
      }
      if (stageStreamRef.current) {
        stageStreamRef.current.getTracks().forEach(t => t.stop());
        stageStreamRef.current = null;
      }
      if (stageRecUrlRef.current) {
        URL.revokeObjectURL(stageRecUrlRef.current);
        stageRecUrlRef.current = null;
      }
      if (stageSavedToastTimerRef.current !== null) {
        window.clearTimeout(stageSavedToastTimerRef.current);
        stageSavedToastTimerRef.current = null;
      }
      stageRecSegmentsRef.current = [];
      stageRecSecRef.current = 0;
      setStageRecResult(null);
      setStageRecSegments([]);
      setStageRecSec(0);
      setStageRecStatus('idle');
      setStageRecError('');
      setStageRecPreviewOpen(false);
      setStageRecSavedToast(false);
      setRecCleanHide(false);
      setRecHudTempWake(false);
      recPickingTabRef.current = false;
    }
  }, [open, clearRecTimers]);

  const pauseLiveStageRecord = useCallback(() => {
    const rec = stageRecRef.current;
    if (!rec || rec.state !== 'recording') return;
    if (typeof rec.pause !== 'function') {
      setStageRecError('Your browser does not support pausing live recordings.');
      return;
    }
    try {
      // Freeze MediaRecorder FIRST before revealing any UI, so 0 frames of buttons enter the video!
      rec.pause();
      if (stageTimerRef.current !== null) {
        window.clearInterval(stageTimerRef.current);
        stageTimerRef.current = null;
      }
      const meta = liveRecMetaRef.current;
      const updated = stageRecSegmentsRef.current.map((seg, i, arr) =>
        i === arr.length - 1 && !seg.endOver
          ? { ...seg, endOver: meta.over, endSec: stageRecSecRef.current }
          : seg
      );
      stageRecSegmentsRef.current = updated;
      setStageRecSegments(updated);
      setStageRecStatus('paused');
      revealFullscreenRecControls(true);
    } catch (err) {
      setStageRecError(err instanceof Error ? err.message : 'Could not pause recording.');
    }
  }, [revealFullscreenRecControls]);

  const resumeLiveStageRecord = useCallback(() => {
    const rec = stageRecRef.current;
    if (!rec || rec.state !== 'paused') return;
    if (typeof rec.resume !== 'function') {
      setStageRecError('Your browser does not support resuming live recordings.');
      return;
    }
    const doResume = () => {
      const activeRec = stageRecRef.current;
      if (!activeRec || activeRec.state !== 'paused') return;
      try {
        activeRec.resume();
        const meta = liveRecMetaRef.current;
        const nextSeg: StageRecSegment = {
          id: stageRecSegmentsRef.current.length + 1,
          innings: meta.innings,
          startOver: meta.over,
          startSec: stageRecSecRef.current,
        };
        const updated = [...stageRecSegmentsRef.current, nextSeg];
        stageRecSegmentsRef.current = updated;
        setStageRecSegments(updated);
        setStageRecStatus('recording');
        if (stageTimerRef.current !== null) window.clearInterval(stageTimerRef.current);
        stageTimerRef.current = window.setInterval(() => {
          stageRecSecRef.current += 1;
          setStageRecSec(stageRecSecRef.current);
        }, 1000);
        triggerReplayAutoPlay();
      } catch (err) {
        setRecCleanHide(false);
        setStageRecError(err instanceof Error ? err.message : 'Could not resume recording.');
      }
    };

    if (recCleanModeRef.current && stageExpandedRef.current) {
      // Hide all fullscreen HUD buttons FIRST, wait for clean composite frame, THEN resume capture!
      hideControlsForCleanCapture();
      if (recDelayTimerRef.current !== null) window.clearTimeout(recDelayTimerRef.current);
      recDelayTimerRef.current = window.setTimeout(() => {
        recDelayTimerRef.current = null;
        doResume();
      }, 220);
    } else {
      doResume();
    }
  }, [triggerReplayAutoPlay, hideControlsForCleanCapture]);

  const saveLiveStageRecord = useCallback(() => {
    if (!stageRecResult) return;
    const filename = buildRecFilename(stageRecResult.ext);
    const a = document.createElement('a');
    a.href = stageRecResult.url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStageRecResult(prev => (prev ? { ...prev, filename } : prev));
    setStageRecSavedToast(true);
    if (stageSavedToastTimerRef.current !== null) window.clearTimeout(stageSavedToastTimerRef.current);
    stageSavedToastTimerRef.current = window.setTimeout(() => {
      setStageRecSavedToast(false);
      stageSavedToastTimerRef.current = null;
    }, 2600);
  }, [stageRecResult, buildRecFilename]);

  const startLiveStageRecord = async () => {
    if (stageRecStatus === 'paused') {
      resumeLiveStageRecord();
      return;
    }
    if (stageRecStatus === 'recording' || stageRecStatus === 'countdown') {
      return;
    }
    setStageRecPanelOpen(true);
    setStageRecError('');
    setStageRecSavedToast(false);
    setStageRecPreviewOpen(false);
    if (stageRecUrlRef.current) {
      URL.revokeObjectURL(stageRecUrlRef.current);
      stageRecUrlRef.current = null;
      setStageRecResult(null);
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
      setStageRecError(
        'ফোনের ব্রাউজার/PWA-তে লাইভ ট্যাব রেকর্ডিং (getDisplayMedia) সাপোর্ট করে না। নিচের "🎬 Export Video (Phone)" বাটনে ক্লিক করে সরাসরি ভিডিও ডাউনলোড করুন, অথবা ফোনের বিল্ট-ইন Screen Recorder ব্যবহার করুন।'
      );
      return;
    }
    try {
      recPickingTabRef.current = true;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            displaySurface: 'browser',
            frameRate: { ideal: recFps, max: recFps },
          },
          audio: recIncludeAudio,
          preferCurrentTab: true,
        } as DisplayMediaStreamOptions);
      } finally {
        window.setTimeout(() => {
          recPickingTabRef.current = false;
        }, 450);
      }

      stageStreamRef.current = stream;

      // V125: Region Capture API — crop live stream strictly to TV screen even when zoomed out!
      if (recCaptureArea === 'tv') {
        try {
          const CropTargetCtor = (
            window as unknown as {
              CropTarget?: { fromElement: (el: Element) => Promise<unknown> };
            }
          ).CropTarget;
          const vTrack = stream.getVideoTracks()[0] as
            | (MediaStreamTrack & { cropTo?: (target: unknown) => Promise<void> })
            | undefined;
          if (CropTargetCtor?.fromElement && vTrack && typeof vTrack.cropTo === 'function') {
            const stages = Array.from(
              boxRef.current?.querySelectorAll<HTMLElement>(`.${styles.stadium}`) || []
            );
            const visibleStage = stages.find((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 40 && r.height > 40;
            });
            if (visibleStage) {
              const cropTarget = await CropTargetCtor.fromElement(visibleStage);
              await vTrack.cropTo(cropTarget);
            }
          }
        } catch {
          /* Graceful fallback to full tab capture if Region Capture is unsupported */
        }
      }

      const mp4Candidates = [
        { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
      ];
      const webmCandidates = [
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
      ];
      const ordered =
        recFormat === 'webm'
          ? [...webmCandidates, ...mp4Candidates]
          : [...mp4Candidates, ...webmCandidates];

      const chosen = ordered.find(c => MediaRecorder.isTypeSupported(c.mime)) || { mime: '', ext: 'webm' };
      const recorder = new MediaRecorder(stream, {
        ...(chosen.mime ? { mimeType: chosen.mime } : {}),
        videoBitsPerSecond: recQuality,
      });
      stageRecRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        clearRecTimers();
        if (stageStreamRef.current) {
          stageStreamRef.current.getTracks().forEach(t => t.stop());
          stageStreamRef.current = null;
        }
        stageRecRef.current = null;

        const meta = liveRecMetaRef.current;
        const finalizedSegments = stageRecSegmentsRef.current.map((seg, i, arr) =>
          i === arr.length - 1 && !seg.endOver
            ? { ...seg, endOver: meta.over, endSec: stageRecSecRef.current }
            : seg
        );
        stageRecSegmentsRef.current = finalizedSegments;
        setStageRecSegments(finalizedSegments);

        if (!chunks.length) {
          setRecCleanHide(false);
          setRecHudTempWake(false);
          setStageRecStatus('idle');
          return;
        }
        const blob = new Blob(chunks, { type: chosen.mime || `video/${chosen.ext}` });
        const url = URL.createObjectURL(blob);
        stageRecUrlRef.current = url;
        const filename = buildRecFilename(chosen.ext);
        const resultObj: StageRecResult = {
          url,
          filename,
          ext: chosen.ext,
          sizeBytes: blob.size,
          durationSec: stageRecSecRef.current,
          segments: finalizedSegments,
        };
        setStageRecResult(resultObj);
        setStageRecStatus('ready');
        setRecCleanHide(false);
        setRecHudTempWake(false);
        setStageRecPanelOpen(true);
        if (stageExpandedRef.current) {
          // Zoom out smoothly to dashboard so the full bottom REC STUDIO (Save / Preview / Customize) is ready
          void restoreStage();
        }

        if (recAutoSaveRef.current) {
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setStageRecSavedToast(true);
          if (stageSavedToastTimerRef.current !== null) window.clearTimeout(stageSavedToastTimerRef.current);
          stageSavedToastTimerRef.current = window.setTimeout(() => {
            setStageRecSavedToast(false);
            stageSavedToastTimerRef.current = null;
          }, 2600);
        }
      };

      // If user clicks browser's native "Stop sharing" bar, finalize cleanly without losing clip
      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => stopLiveStageRecord();
      }

      const beginMediaRecording = () => {
        if (!stageStreamRef.current || !stageRecRef.current) return;
        const launchRecorder = () => {
          if (!stageStreamRef.current || !stageRecRef.current) return;
          const meta = liveRecMetaRef.current;
          stageRecSecRef.current = 0;
          setStageRecSec(0);
          const initialSeg: StageRecSegment = {
            id: 1,
            innings: meta.innings,
            startOver: meta.over,
            startSec: 0,
          };
          stageRecSegmentsRef.current = [initialSeg];
          setStageRecSegments([initialSeg]);
          setStageRecStatus('recording');
          stageRecRef.current.start(250);
          if (stageTimerRef.current !== null) window.clearInterval(stageTimerRef.current);
          stageTimerRef.current = window.setInterval(() => {
            stageRecSecRef.current += 1;
            setStageRecSec(stageRecSecRef.current);
          }, 1000);
          triggerReplayAutoPlay();
        };

        if (recCleanModeRef.current && stageExpandedRef.current) {
          // Hide ALL fullscreen buttons & overlays FIRST so frame 0 is 100% pure TV broadcast!
          hideControlsForCleanCapture();
          if (recDelayTimerRef.current !== null) window.clearTimeout(recDelayTimerRef.current);
          recDelayTimerRef.current = window.setTimeout(() => {
            recDelayTimerRef.current = null;
            launchRecorder();
          }, 220);
        } else {
          launchRecorder();
        }
      };

      if (recCountdownEnabled) {
        let count = 3;
        setStageRecCountdown(count);
        setStageRecStatus('countdown');
        stageCountdownRef.current = window.setInterval(() => {
          count -= 1;
          if (count <= 0) {
            if (stageCountdownRef.current !== null) {
              window.clearInterval(stageCountdownRef.current);
              stageCountdownRef.current = null;
            }
            setStageRecCountdown(0);
            beginMediaRecording();
          } else {
            setStageRecCountdown(count);
          }
        }, 1000);
      } else {
        beginMediaRecording();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!/cancel|denied|abort|dismiss/i.test(msg)) {
        setStageRecError(msg || 'Could not start Live Stage recording.');
      }
    }
  };

  recShortcutRef.current = {
    toggle: () => {
      if (stageRecStatus === 'recording') pauseLiveStageRecord();
      else if (stageRecStatus === 'paused') resumeLiveStageRecord();
      else if (stageRecStatus === 'idle' || stageRecStatus === 'ready') void startLiveStageRecord();
    },
    stop: () => {
      if (stageRecActive) stopLiveStageRecord();
    },
  };

  const startRailDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = stageLeftDockRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return;
    const pRect = parent.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const origX = railPos ? railPos.x : Math.max(8, eRect.left - pRect.left);
    const origY = railPos ? railPos.y : Math.max(8, eRect.top - pRect.top);
    railDragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
      parentW: pRect.width,
      parentH: pRect.height,
      elW: eRect.width,
      elH: eRect.height,
    };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    pingStageHud(true);
  };

  const moveRailDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const d = railDragRef.current;
    if (!d || !d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    const maxX = Math.max(8, d.parentW - d.elW - 8);
    const maxY = Math.max(8, d.parentH - d.elH - 8);
    const nx = Math.min(maxX, Math.max(8, d.origX + dx));
    const ny = Math.min(maxY, Math.max(8, d.origY + dy));
    setRailPos({ x: nx, y: ny });
  };

  const endRailDrag = (e?: ReactPointerEvent<HTMLElement>) => {
    const d = railDragRef.current;
    if (e && d && d.pointerId === e.pointerId) {
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    railDragRef.current = null;
  };

  const renderRecStudio = (inStage: boolean) => {
    const canRecordOrResume = stageRecStatus === 'idle' || stageRecStatus === 'ready' || stageRecStatus === 'paused';
    const canPause = stageRecStatus === 'recording';
    const canStop = stageRecStatus === 'recording' || stageRecStatus === 'paused' || stageRecStatus === 'countdown';
    const canSave = stageRecStatus === 'ready' && !!stageRecResult;
    const statusLabel =
      stageRecStatus === 'recording'
        ? `REC · ${formatRecTime(stageRecSec)}`
        : stageRecStatus === 'paused'
          ? `PAUSED · ${formatRecTime(stageRecSec)}`
          : stageRecStatus === 'countdown'
            ? `STARTING IN ${stageRecCountdown}s...`
            : stageRecStatus === 'ready' && stageRecResult
              ? `READY · ${formatRecTime(stageRecResult.durationSec)} · ${formatRecSize(stageRecResult.sizeBytes)} · .${stageRecResult.ext.toUpperCase()}`
              : 'STANDBY';

    return (
      <section
        className={`${styles.recStudio} ${inStage ? styles.recStudioStage : ''} ${
          stageRecording
            ? styles.recStudioLive
            : stageRecPaused
              ? styles.recStudioPaused
              : stageRecStatus === 'ready'
                ? styles.recStudioReady
                : ''
        }`}
        aria-label="Live Match Recording Studio"
      >
        <div className={styles.recStudioTop}>
          <div className={styles.recStudioBrand}>
            <span className={styles.recStudioTitle}>🎬 REC STUDIO</span>
            <span
              className={`${styles.recStatusBadge} ${
                stageRecording
                  ? styles.recBadgeLive
                  : stageRecPaused
                    ? styles.recBadgePaused
                    : stageRecStatus === 'countdown'
                      ? styles.recBadgeCount
                      : stageRecStatus === 'ready'
                        ? styles.recBadgeReady
                        : styles.recBadgeIdle
              }`}
            >
              <i className={styles.recStatusDot} aria-hidden="true" />
              {statusLabel}
            </span>
            {stageRecPaused && (
              <span className={styles.recPauseHint}>Skip overs freely · Press Resume to continue</span>
            )}
          </div>

          <div className={styles.recStudioActions}>
            <button
              type="button"
              className={`${styles.recBtn} ${stageRecPaused ? styles.recBtnResume : styles.recBtnRecord}`}
              onClick={() => void startLiveStageRecord()}
              disabled={!canRecordOrResume}
              title={
                stageRecPaused
                  ? 'Resume recording into the same video clip'
                  : stageRecStatus === 'ready'
                    ? 'Start a brand new recording'
                    : 'Start recording Live TV Stage (select this tab + Share tab audio)'
              }
            >
              {stageRecPaused
                ? '▶ Resume'
                : stageRecording
                  ? '● Recording'
                  : stageRecStatus === 'countdown'
                    ? `⏱ ${stageRecCountdown}s`
                    : stageRecStatus === 'ready'
                      ? '🔴 New Rec'
                      : '🔴 Record'}
            </button>

            <button
              type="button"
              className={`${styles.recBtn} ${styles.recBtnPause}`}
              onClick={pauseLiveStageRecord}
              disabled={!canPause}
              title="Pause recording so you can skip overs and resume later in the same video"
            >
              ⏸ Pause
            </button>

            <button
              type="button"
              className={`${styles.recBtn} ${styles.recBtnStop}`}
              onClick={stopLiveStageRecord}
              disabled={!canStop}
              title="Stop recording and prepare clip to save"
            >
              ⏹ Stop
            </button>

            <button
              type="button"
              className={`${styles.recBtn} ${styles.recBtnSave} ${canSave ? styles.recBtnSaveActive : ''}`}
              onClick={saveLiveStageRecord}
              disabled={!canSave}
              title={canSave ? `Save video as ${buildRecFilename(stageRecResult?.ext || 'mp4')}` : 'Stop a recording first to enable Save'}
            >
              {stageRecSavedToast ? '✓ Saved!' : '💾 Save'}
            </button>

            {canSave && (
              <>
                <button
                  type="button"
                  className={`${styles.recBtn} ${styles.recBtnUtility}`}
                  aria-pressed={stageRecPreviewOpen}
                  onClick={() => setStageRecPreviewOpen(v => !v)}
                  title="Preview recorded clip before saving"
                >
                  {stageRecPreviewOpen ? '✕ Preview' : '👁 Preview'}
                </button>
                <button
                  type="button"
                  className={`${styles.recBtn} ${styles.recBtnGhost}`}
                  onClick={clearStageRecClip}
                  title="Discard recorded clip"
                  aria-label="Discard recorded clip"
                >
                  🗑
                </button>
              </>
            )}

            <button
              type="button"
              className={`${styles.recBtn} ${styles.recBtnUtility}`}
              onClick={() => {
                setSummaryClosed(false);
                void startVideoRender();
              }}
              disabled={videoRendering}
              title="Works on Mobile & PC — renders highlights video directly via Canvas"
            >
              {videoRendering ? `🎬 ${videoProgress}%` : '📱 Export Video'}
            </button>

            <button
              type="button"
              className={`${styles.recBtn} ${styles.recBtnCustomize}`}
              aria-pressed={stageRecCustomizeOpen}
              onClick={() => setStageRecCustomizeOpen(v => !v)}
              title="Customize filename, video quality, format, audio, countdown & auto-save"
            >
              ⚙ Customize
            </button>

            <button
              type="button"
              className={`${styles.recBtn} ${styles.recBtnGhost}`}
              onClick={() => setStageRecPanelOpen(false)}
              title="Minimize Recording Studio sector"
              aria-label="Minimize Recording Studio sector"
            >
              ▾
            </button>
          </div>
        </div>

        {recCleanMode && (inStage || stageRecActive || stageRecStatus === 'idle') && (
          <div className={styles.recShortcutStrip}>
            <span>✨ Clean Fullscreen ON</span>
            <span className={styles.desktopOnlyHint}><b>R</b> Pause / Resume (0 UI in video)</span>
            <span className={styles.desktopOnlyHint}><b>S</b> Stop &amp; Save</span>
            <span className={styles.desktopOnlyHint}>Double-click screen: Wake HUD</span>
          </div>
        )}

        {stageRecSegments.length > 0 && (
          <div className={styles.recSegmentsBar}>
            <span className={styles.recSegmentsLabel}>CLIPS ({stageRecSegments.length}):</span>
            {stageRecSegments.map(seg => {
              const isLiveSeg = !seg.endOver && stageRecording;
              return (
                <span
                  key={seg.id}
                  className={`${styles.recSegmentChip} ${isLiveSeg ? styles.recSegmentChipLive : ''}`}
                >
                  #{seg.id} · Inn {seg.innings} · Ov {seg.startOver}
                  {seg.endOver ? ` → ${seg.endOver}` : isLiveSeg ? ' → LIVE' : ''}
                </span>
              );
            })}
          </div>
        )}

        {stageRecError && (
          <div className={styles.recErrorBar} role="alert">
            <span>⚠ {stageRecError}</span>
            <button type="button" onClick={() => setStageRecError('')} aria-label="Dismiss recording error">
              ✕
            </button>
          </div>
        )}

        {stageRecPreviewOpen && stageRecResult && (
          <div className={styles.recPreviewDrawer}>
            <video src={stageRecResult.url} controls playsInline className={styles.recPreviewVideo} />
            <div className={styles.recPreviewMeta}>
              <strong>{buildRecFilename(stageRecResult.ext)}</strong>
              <span>
                Duration {formatRecTime(stageRecResult.durationSec)} · {formatRecSize(stageRecResult.sizeBytes)} ·{' '}
                {stageRecResult.segments.length} clip{stageRecResult.segments.length === 1 ? '' : 's'} stitched
              </span>
              <div className={styles.recPreviewBtns}>
                <button type="button" className={`${styles.recBtn} ${styles.recBtnSave} ${styles.recBtnSaveActive}`} onClick={saveLiveStageRecord}>
                  💾 Save Video (.{stageRecResult.ext.toUpperCase()})
                </button>
                <button type="button" className={`${styles.recBtn} ${styles.recBtnGhost}`} onClick={() => setStageRecPreviewOpen(false)}>
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}

        {stageRecCustomizeOpen && (
          <div className={styles.recCustomizePanel}>
            <div className={styles.recCustomGrid}>
              <label className={styles.recFieldWide}>
                <span>FILE NAME</span>
                <div className={styles.recNameInputWrap}>
                  <input
                    type="text"
                    value={recCustomName}
                    onChange={e => setRecCustomName(e.target.value)}
                    placeholder={defaultRecBaseName}
                    aria-label="Custom recording filename"
                  />
                  <em>.{(stageRecResult?.ext || (recFormat === 'webm' ? 'webm' : 'mp4')).toUpperCase()}</em>
                </div>
              </label>

              <label className={styles.recField}>
                <span>FORMAT</span>
                <select
                  aria-label="Recording format"
                  value={recFormat}
                  disabled={stageRecActive}
                  onChange={e => setRecFormat(e.target.value as StageRecFormat)}
                >
                  <option value="auto">Auto (Best)</option>
                  <option value="mp4">MP4</option>
                  <option value="webm">WebM</option>
                </select>
              </label>

              <label className={styles.recField}>
                <span>QUALITY</span>
                <select
                  aria-label="Recording quality"
                  value={recQuality}
                  disabled={stageRecActive}
                  onChange={e => setRecQuality(Number(e.target.value) as StageRecQuality)}
                >
                  <option value={3000000}>HD (3 Mbps)</option>
                  <option value={5000000}>Full HD (5 Mbps)</option>
                  <option value={8000000}>Ultra (8 Mbps)</option>
                </select>
              </label>

              <label className={styles.recField}>
                <span>FRAME RATE</span>
                <select
                  aria-label="Recording frame rate"
                  value={recFps}
                  disabled={stageRecActive}
                  onChange={e => setRecFps(Number(e.target.value) as 30 | 60)}
                >
                  <option value={30}>30 FPS</option>
                  <option value={60}>60 FPS</option>
                </select>
              </label>
            </div>

            <div className={styles.recCustomToggles}>
              <button
                type="button"
                aria-pressed={recCaptureArea === 'tv'}
                disabled={stageRecActive}
                onClick={() => setRecCaptureArea(v => (v === 'tv' ? 'full' : 'tv'))}
                title="TV Screen Only crops recording to the TV stage even when zoomed out; Full View records the whole screen/tab"
              >
                {recCaptureArea === 'tv' ? '📺 Area: TV Screen Only' : '🖥 Area: Full View'}
              </button>
              <button
                type="button"
                aria-pressed={recCleanMode}
                onClick={() => setRecCleanMode(v => !v)}
                title="Hide all buttons & controls automatically in Fullscreen while recording so only the clean TV screen is captured"
              >
                ✨ Clean Fullscreen {recCleanMode ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={recIncludeAudio}
                disabled={stageRecActive}
                onClick={() => setRecIncludeAudio(v => !v)}
                title="Capture tab audio (commentary, crowd & background music)"
              >
                {recIncludeAudio ? '🔊 Tab Audio ON' : '🔇 Tab Audio OFF'}
              </button>
              <button
                type="button"
                aria-pressed={recCountdownEnabled}
                disabled={stageRecActive}
                onClick={() => setRecCountdownEnabled(v => !v)}
                title="Wait 3 seconds before recording starts after tab selection"
              >
                ⏱ 3s Countdown {recCountdownEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={recAutoPlay}
                onClick={() => setRecAutoPlay(v => !v)}
                title="Automatically start match playback when Record or Resume is pressed"
              >
                ▶ Auto-Play {recAutoPlay ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={recAutoSave}
                onClick={() => setRecAutoSave(v => !v)}
                title="Automatically download file when Stop is clicked (off = manual Save button)"
              >
                💾 Auto-Save on Stop {recAutoSave ? 'ON' : 'OFF'}
              </button>
            </div>

            <p className={styles.recCustomTip}>
              ⓘ Clean Fullscreen tip: With <b>✨ Clean Fullscreen ON</b>, all buttons hide automatically while recording.
              <span className={styles.desktopOnlyHint}> Press <b>R</b> to <b>Pause / Resume</b>, <b>S</b> to <b>Stop</b> &amp; zoom out, or <b>double-click</b> the screen to wake HUD.</span>
            </p>
          </div>
        )}
      </section>
    );
  };

  const replayControls = (inStage: boolean) => {
    const expanded=inStage?stageOptions:dashboardOptions;
    const setExpanded=inStage?setStageOptions:setDashboardOptions;
    return <div className={`${styles.replayDock} ${inStage?styles.replayDockStage:''}`}>
        <div className={styles.timeLine} style={preToss?{display:"none"}:undefined}>
          <b>OVER {live.oversText} · BALL {position}/{balls.length}</b>
          <div className={styles.sliderWrap}>
            <input type="range" min={0} max={balls.length} value={position} onChange={e => go(Number(e.target.value), false)} aria-label="Replay timeline" />
            <div className={styles.marks} aria-hidden>
              {balls.map((b, i) => isKey(b) ? <i key={i} className={b.wicket ? styles.markW : b.runs === 6 ? styles.mark6 : styles.mark4} style={{ left: `${((i + 1) / balls.length) * 100}%` }} /> : null)}
              {firstLength > 0 && firstLength < balls.length && <i className={styles.markBreak} style={{ left: `${(firstLength / balls.length) * 100}%` }} />}
            </div>
          </div>
          <b className={styles.keyCount}>⭐ {keyIdx.length}</b>
        </div>
      <div className={styles.dockPrimary}>
        <button type="button" data-tone="wicket" onClick={prevWicket} disabled={preToss || !wicketIdx.length} title="Previous wicket" aria-label="Previous wicket">◀ <span>Wkt</span></button>
        <button type="button" data-tone="nav" onClick={prevOver} disabled={preToss} title="Previous over" aria-label="Previous over">⏮ <span>Over</span></button>
        <button type="button" data-tone="nav" onClick={()=>go(position-1)} disabled={preToss} title="Previous ball" aria-label="Previous ball">◀ <span>Ball</span></button>
        <button type="button" data-tone="play" onClick={togglePlay} disabled={!balls.length} title="Play / pause (Space)">{playing?'Ⅱ Pause':'▶ Play'}</button>
        <button type="button" data-tone="nav" onClick={()=>go(position+1)} disabled={preToss} title="Next ball" aria-label="Next ball"><span>Ball</span> ▶</button>
        <button type="button" data-tone="nav" onClick={nextOver} disabled={preToss} title="Next over" aria-label="Next over"><span>Over</span> ⏭</button>
        <button type="button" data-tone="wicket" onClick={nextWicket} disabled={preToss || !wicketIdx.length} title="Next wicket" aria-label="Next wicket"><span>Wkt</span> ▶</button>
        <button type="button" data-tone="innings" onClick={endInnings} disabled={!balls.length||ended} title={match.innings.length > 1 ? `Finish ${inningsOrdinalLabel(idx)} innings` : 'Finish Day / Innings'}>⏩ Innings</button>
        <button type="button" data-tone="end" onClick={endMatch} title="End match and view result">■ End</button>
        <button type="button" data-tone="restart" onClick={restartMatch} disabled={!balls.length} title="Restart match replay from the beginning">↺ Restart</button>
        <button type="button" data-tone={stageRecording ? 'end' : stageRecPaused ? 'innings' : stageRecStatus === 'ready' ? 'layout' : 'nav'} aria-pressed={stageRecPanelOpen} onClick={() => setStageRecPanelOpen(v => !v)} title="Show / hide Dedicated Recording Studio sector">{stageRecording ? `🔴 REC ${formatRecTime(stageRecSec)}` : stageRecPaused ? `⏸ PAUSED ${formatRecTime(stageRecSec)}` : stageRecStatus === 'ready' ? '💾 Clip Ready' : '🎬 Rec Studio'}</button>
        {ended&&<button type="button" data-tone="nav" onClick={()=>{if(inStage)void restoreStage();setSummaryClosed(false);setManualSummary(false);}}>▤ Scorecard</button>}{ended&&<button type="button" data-tone="nav" onClick={()=>void copyShortSummary()}>{copyStatus||'▣ Copy'}</button>}<button type="button" data-tone="layout" aria-pressed={view3d} onClick={toggleView3d} title="Choose view: classic Highlights or living 3D Stadium">🏟 {view3d?'Classic View':'3D Stadium'}</button><button type="button" data-tone="layout" onClick={()=>setScoreLayout(l=>l==='layout2'?'layout1':'layout2')} title="Switch scoreboard layout (Layout 1 / Layout 2)">▦ {scoreLayout==='layout2'?'Layout 2':'Layout 1'}</button><button type="button" data-tone="optimize" aria-pressed={performanceProfile==='lite'} onClick={toggleOptimize} title="Optimize graphics: force Lite / return to Auto">⚡ {performanceLevel.toUpperCase()}</button><button type="button" data-tone="settings" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}>⚙ {expanded?'Less':inStage?'Settings':'More'}</button>
      </div>
      {expanded&&<div className={styles.dockOptions}>
        <div className={styles.dockGroup}><small>NAVIGATION</small><div><button type="button" onClick={restartMatch} disabled={!balls.length}>↺ Restart</button><button type="button" disabled={preToss} onClick={prevKey} title="Previous highlight">⭐ ◀</button><button type="button" disabled={preToss} onClick={nextKey} title="Next highlight">⭐ ▶</button></div></div>
        <div className={styles.dockGroup}><small>PLAYBACK</small><div><button type="button" aria-pressed={hypeEnabled} onClick={()=>setHypeEnabled(v=>!v)}>⚡ HVM {hypeEnabled?"ON":"OFF"}</button><label>Speed <select aria-label="Replay speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{SPEEDS.map(v=><option key={v} value={v}>{v===DEFAULT_SPEED?v.toFixed(2):v}×</option>)}</select></label><button type="button" aria-pressed={mode==='full'} onClick={()=>setMode('full')}>Full</button><button type="button" aria-pressed={view3d} onClick={toggleView3d}>🏟 3D Stadium {view3d?'ON':'OFF'}</button><button type="button" aria-pressed={mode==='highlights'} onClick={()=>setMode('highlights')}>⭐ Highlights</button></div></div>
        <div className={styles.dockGroup}><small>AUDIO</small><div><button type="button" aria-pressed={voice} onClick={()=>setVoice(v=>!v)}>🎙 Voice</button><button type="button" onClick={()=>{ensureAudio();setMuted(m=>!m);}} aria-label="Toggle sound">{muted||volume===0?'🔇':'🔊'}</button><input type="range" min={0} max={100} value={volume} onChange={e=>{ensureAudio();setVolume(Number(e.target.value));setMuted(false);}} aria-label="Volume"/></div></div>
        <div className={`${styles.dockGroup} ${styles.adaptiveSettings}`}><small>⚡ ADAPTIVE PERFORMANCE</small><div><label>Graphics <select aria-label="Performance profile" value={performanceProfile} onChange={e=>adaptive.setProfile(e.target.value as PerformanceMode)}><option value="auto">Auto</option><option value="ultra">Ultra</option><option value="high">High</option><option value="balanced">Balanced</option><option value="lite">Lite</option></select></label><label>TV layout <select aria-label="TV layout preference" value={adaptive.tvPreference} onChange={e=>adaptive.setTVPreference(e.target.value as TVPreference)}><option value="auto">Auto</option><option value="on">On</option><option value="off">Off</option></select></label></div><p>{adaptive.device.kind} · {adaptive.device.ram ? `~${adaptive.device.ram} GB RAM` : 'RAM unavailable'} · {adaptive.device.cores ? `${adaptive.device.cores} CPU threads` : 'CPU unavailable'}</p><p>{performanceLevel.toUpperCase()} · {adaptive.fps===null?'FPS sampling during Auto playback':`${adaptive.fps} FPS (last sample)`} · {performanceProfile==='auto'?adaptive.reason:'Manual profile'}</p><p>{adaptive.device.storage!==undefined?`Browser storage quota ~${(adaptive.device.storage/1073741824).toFixed(1)} GB (not ROM)`:'Physical ROM / GPU details unavailable'}</p><button type="button" onClick={()=>{adaptive.setProfile('auto');adaptive.setTVPreference('auto');}}>↺ Auto defaults</button></div>
        <div className={styles.dockGroup}><small>DISPLAY</small><div><button type="button" aria-pressed={scoreLayout==='layout1'} onClick={()=>setScoreLayout('layout1')}>Layout 1</button><button type="button" aria-pressed={scoreLayout==='layout2'} onClick={()=>setScoreLayout('layout2')}>Layout 2</button><button type="button" onClick={()=>setTheme(t=>t==='light'?'dark':'light')}>{theme==='light'?'☾ Dark':'☀ Light'}</button><button type="button" aria-pressed={tvMode} title="TV mode: larger text and controls for big screens" onClick={toggleTV}>📺 TV {tvMode?'ON':'OFF'}</button><button type="button" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button><button type="button" aria-pressed={lang==='bn'} onClick={()=>setLang('bn')}>বাংলা</button><button type="button" onClick={inStage?()=>void restoreStage():toggleFullScreen}>{inStage?'Restore dashboard':fullScreen?'⤢ Exit':'⛶ Full'}</button></div></div>
      </div>}
    </div>;
  };

  const shapeIdx0 = teamShapeIndex(teamA);
  const shapeIdx1 = teamShapeIndex(teamB, shapeIdx0);
  const teamShapes = [TEAM_SHAPES[shapeIdx0], TEAM_SHAPES[shapeIdx1]] as const;
  const batSideIdx = norm(innings.team) === norm(teamA) ? 0 : 1;
  const batShape = teamShapes[batSideIdx];
  const bowlShape = teamShapes[1 - batSideIdx];
  const totalFours = live.batters.reduce((n, b) => n + b.fours, 0);
  const totalSixes = live.batters.reduce((n, b) => n + b.sixes, 0);
  const recentBalls = feedBalls.slice(-13);
  const curDeliveryInfo = cur ? deliveryDetail(cur, match) : undefined;
  const curSpeedKph = cur ? (92 + replayRandom(cur, 91, match.id) * 56).toFixed(1) : undefined;
  const scoringAreas = scoringAreaActive && scoringAreaBall
    ? computeScoringAreas(scoringAreaBall.batter, scoringAreaBall.inningsIndex, balls.slice(0, position), match, balls, limit)
    : null;
  const activeOverIndex = thisOver
    ? (thisOver.complete && live.next && live.next.inningsIndex === idx ? live.next.overIndex : thisOver.index)
    : 0;
  const activeOverMode = powerplayAt(match, activeOverIndex, idx);
  const activeOverLabel = activeOverMode
    ? activeOverMode.replace('-', ' ').toUpperCase()
    : 'NORMAL OVER';
  const l2TickerModes = [
    'rates',
    ...(chasing ? ['need'] : []),
    'boundaries',
    ...(recentBalls.length >= 2 ? ['recent'] : []),
  ] as const;
  const activeTickerMode = l2TickerModes[tickerIdx % l2TickerModes.length];

  const stadiumView = (
    <div
      onClick={e => {
        if ((stageMode !== 'normal' || fullScreen) && !presentationSequenceActive) {
          if (cleanHideStage) return; // Single click never flashes HUD during Clean Fullscreen Recording
          const t = e.target as HTMLElement;
          if (!t.closest('button') && !t.closest('input') && !t.closest('select') && !t.closest(`.${styles.floatPanel}`) && !t.closest(`.${styles.stageLeftDockWrap}`)) {
            if (railPopout !== 'none' || recPopoutOpen) { setRailPopout('none'); setRecPopoutOpen(false); return; }
            if (stageControlsVisible && !stageOptions && !dockPanelLayout.pinned) {
              if (stageHudTimer.current) { window.clearTimeout(stageHudTimer.current); stageHudTimer.current = null; }
              setStageControlsVisible(false);
            } else {
              pingStageHud(true);
            }
          }
        }
        const target = e.target as HTMLElement | null;
        if (target && !target.closest('button, input, select, textarea, a, canvas, [data-float-panel], .' + styles.floatPanel) && !preToss && !ended && balls.length) togglePlay();
      }}
      onDoubleClick={e => {
        if ((stageMode !== 'normal' || fullScreen) && !presentationSequenceActive && recCleanMode && (recCleanHide || stageRecording)) {
          const t = e.target as HTMLElement;
          if (!t.closest('button') && !t.closest('input') && !t.closest('select') && !t.closest(`.${styles.floatPanel}`)) {
            if (recHudTempWake) {
              hideControlsForCleanCapture();
            } else {
              wakeCleanRecHudBriefly();
            }
          }
        }
      }}
      data-rec-clean={cleanHideStage ? 'true' : 'false'}
      data-performance={performanceLevel} data-presentation={presentationSequenceActive} data-score-layout={scoreLayout} style={scoreLayout === 'layout2' ? ({ '--l2-bg0': batShape.bg0, '--l2-bg1': batShape.bg1, '--l2-dark': batShape.dark, '--l2-accent': batShape.accent, '--l2-border': batShape.border, '--l2-bowl0': bowlShape.bg0, '--l2-bowl1': bowlShape.bg1 } as React.CSSProperties) : undefined} className={`${styles.stadium} ${tag === 'six' ? styles.stadiumSix : ''} ${stageMode==='focus'?styles.stageFocus:stageMode==='full'?styles.stageFull:''}`}>
            {cleanHideStage && (
              <div
                className={styles.recLeftHotzone}
                onMouseEnter={wakeCleanRecHudBriefly}
                onClick={wakeCleanRecHudBriefly}
                aria-hidden="true"
              />
            )}
            {!presentationSequenceActive && stageMode === 'normal' && !fullScreen && (
              <div className={styles.stageWindowActions}>
                <button type="button" onClick={e=>{setStageOrigin(e.currentTarget.closest(`.${styles.mobileStage}`)?'mobile':'desktop');setStageMode('focus');}} title="Theater mode — screen only" aria-label="Theater mode">▣</button>
                <button type="button" onClick={e=>{const el=e.currentTarget.closest<HTMLElement>(`.${styles.stadium}`);if(el)void expandStage(el);}} title="Fullscreen screen only" aria-label="Fullscreen screen only">⛶</button>
              </div>
            )}

            {!presentationSequenceActive && (
              <div className={`${styles.ytOverlay} ${ytHud||!playing||ytSheet!=='none'?styles.ytHudOn:''}`} onPointerDown={pingYtHud}>
                <button type="button" className={styles.ytTapLayer} aria-label="Show or hide controls" onClick={()=>{if(ytHud&&playing)setYtHud(false);else pingYtHud();}} onDoubleClick={e=>{const r=e.currentTarget.getBoundingClientRect();go(position+(e.clientX-r.left<r.width/2?-1:1));}} />
                <div className={styles.ytTopBar}>
                  <button type="button" onClick={onClose} aria-label="Close TV">⌄</button>
                  <img src="/fcl-logo.png" alt="" />
                  <span className={styles.ytTitle}>{match.title || `${teamA} vs ${teamB}`}<small>● VIRTUAL LIVE</small></span>
                  <button type="button" aria-pressed={!commentaryLayout.collapsed} onClick={()=>setCommentaryLayout(v=>({...v,collapsed:!v.collapsed}))} aria-label={commentaryLayout.collapsed?'Show commentary box':'Collapse commentary box'} title="Commentary box (movable)">💬</button>
                  <button type="button" aria-pressed={ytSheet==='settings'} onClick={()=>setYtSheet(v=>v==='settings'?'none':'settings')} aria-label="Settings">⚙</button>
                  <button type="button" aria-pressed={ytSheet==='more'} onClick={()=>setYtSheet(v=>v==='more'?'none':'more')} aria-label="More options">⋮</button>
                </div>
                <div className={styles.ytCenter}>
                  <button type="button" className={styles.ytWktBtn} onClick={prevWicket} disabled={preToss || !wicketIdx.length} aria-label="Previous wicket">◀<small>Wkt</small></button>
                  <button type="button" onClick={prevOver} disabled={preToss} aria-label="Previous over">⏮<small>Over</small></button>
                  <button type="button" onClick={()=>go(position-1)} disabled={preToss} aria-label="Previous ball">◀<small>Ball</small></button>
                  <button type="button" className={styles.ytPlay} onClick={togglePlay} disabled={!balls.length} aria-label={playing?'Pause':'Play'}>{playing?'Ⅱ':'▶'}</button>
                  <button type="button" onClick={()=>go(position+1)} disabled={preToss} aria-label="Next ball">▶<small>Ball</small></button>
                  <button type="button" onClick={nextOver} disabled={preToss} aria-label="Next over">⏭<small>Over</small></button>
                  <button type="button" className={styles.ytWktBtn} onClick={nextWicket} disabled={preToss || !wicketIdx.length} aria-label="Next wicket">▶<small>Wkt</small></button>
                </div>
                <div className={styles.ytBottomBar} style={preToss?{display:"none"}:undefined}>
                  <div className={styles.ytProgress}>
                    <input type="range" min={0} max={balls.length} value={position} onChange={e=>go(Number(e.target.value),false)} aria-label="Replay timeline" />
                    <div className={styles.marks} aria-hidden>{balls.map((b,i)=>isKey(b)?<i key={i} className={b.wicket?styles.markW:b.runs===6?styles.mark6:styles.mark4} style={{left:`${((i+1)/balls.length)*100}%`}}/>:null)}{firstLength>0&&firstLength<balls.length&&<i className={styles.markBreak} style={{left:`${(firstLength/balls.length)*100}%`}}/>}</div>
                  </div>
                  <div className={styles.ytBottomRow}>
                    <b>OVER {live.oversText} · BALL {position}/{balls.length} · ⭐ {keyIdx.length}</b>
                    <span>
                      <button type="button" onClick={()=>{ensureAudio();setMuted(m=>!m);}} aria-label="Toggle sound">{muted||volume===0?'🔇':'🔊'}</button>
                      <button type="button" onClick={e=>{if(stageMode!=='normal'||fullScreen){void restoreStage();return;}setStageOrigin(e.currentTarget.closest(`.${styles.mobileStage}`)?'mobile':'desktop');setStageMode('focus');}} aria-label="Theater mode">▣</button>
                      <button type="button" onClick={e=>{if(stageMode!=='normal'||fullScreen){void restoreStage();return;}const el=e.currentTarget.closest<HTMLElement>(`.${styles.stadium}`);if(el)void expandStage(el);}} aria-label={stageMode!=='normal'||fullScreen?'Exit fullscreen':'Fullscreen'}>{stageMode!=='normal'||fullScreen?'⤢':'⛶'}</button>
                    </span>
                  </div>
                </div>
                {ytSheet==='settings'&&<div className={styles.ytSheet} role="dialog" aria-label="Settings">
                  <div className={styles.ytSheetHead}><b>⚙ Settings</b><button type="button" onClick={()=>setYtSheet('none')} aria-label="Close settings">✕</button></div>
                  <label>Playback speed<select aria-label="Replay speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{SPEEDS.map(v=><option key={v} value={v}>{v===DEFAULT_SPEED?v.toFixed(2):v}×</option>)}</select></label>
                  <label>Quality / Graphics<select aria-label="Performance profile" value={performanceProfile} onChange={e=>adaptive.setProfile(e.target.value as PerformanceMode)}><option value="auto">Auto</option><option value="ultra">Ultra</option><option value="high">High</option><option value="balanced">Balanced</option><option value="lite">Lite</option></select></label>
                  <label>TV layout<select aria-label="TV layout preference" value={adaptive.tvPreference} onChange={e=>adaptive.setTVPreference(e.target.value as TVPreference)}><option value="auto">Auto</option><option value="on">On</option><option value="off">Off</option></select></label>
                  <label>Volume<input type="range" min={0} max={100} value={volume} onChange={e=>{ensureAudio();setVolume(Number(e.target.value));setMuted(false);}} aria-label="Volume" /></label>
                  <div className={styles.ytSheetGrid}>
                    <button type="button" aria-pressed={voice} onClick={()=>setVoice(v=>!v)}>🎙 Voice {voice?'ON':'OFF'}</button>
                    <button type="button" aria-pressed={hypeEnabled} onClick={()=>setHypeEnabled(v=>!v)}>⚡ HVM {hypeEnabled?'ON':'OFF'}</button>
                    <button type="button" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button>
                    <button type="button" aria-pressed={lang==='bn'} onClick={()=>setLang('bn')}>বাংলা</button>
                    <button type="button" aria-pressed={scoreLayout==='layout1'} onClick={()=>setScoreLayout('layout1')}>Layout 1</button>
                    <button type="button" aria-pressed={scoreLayout==='layout2'} onClick={()=>setScoreLayout('layout2')}>Layout 2</button>
                    <button type="button" onClick={()=>setTheme(t=>t==='light'?'dark':'light')}>{theme==='light'?'☾ Dark':'☀ Light'}</button>
                    <button type="button" aria-pressed={tvMode} onClick={toggleTV}>📺 TV {tvMode?'ON':'OFF'}</button>
                    <button type="button" aria-pressed={mode==='highlights'} onClick={()=>setMode('highlights')}>⭐ Highlights</button>
                    <button type="button" aria-pressed={mode==='full'} onClick={()=>setMode('full')}>Full Match</button>
                    <button type="button" aria-pressed={view3d} onClick={toggleView3d}>{view3d?'📺 Classic View':'🏟 3D Stadium'}</button>
                    {view3d&&<button type="button" onClick={()=>{setYtSheet('none');window.dispatchEvent(new Event('fcl-3d-controls'));}}>🎥 Camera · Field Design · Lights</button>}
                  </div>
                  <p>{adaptive.device.kind} · {performanceLevel.toUpperCase()}{adaptive.fps!==null?` · ${adaptive.fps} FPS`:''}</p>
                </div>}
                {ytSheet==='more'&&<div className={styles.ytSheet} role="dialog" aria-label="More options">
                  <div className={styles.ytSheetHead}><b>⋮ More</b><button type="button" onClick={()=>setYtSheet('none')} aria-label="Close more options">✕</button></div>
                  <div className={styles.ytSheetGrid}>
                    <button type="button" disabled={preToss} onClick={prevKey}>⭐ ◀ Prev highlight</button>
                    <button type="button" disabled={preToss} onClick={nextKey}>⭐ ▶ Next highlight</button>
                    <button type="button" onClick={restartMatch} disabled={!balls.length}>↺ Restart</button>
                    <button type="button" onClick={endInnings} disabled={!balls.length||ended}>⏩ Finish innings</button>
                    <button type="button" onClick={endMatch}>■ End match &amp; result</button>
                    <button type="button" aria-pressed={stageRecPanelOpen} onClick={()=>setStageRecPanelOpen(v=>!v)}>{stageRecording?`🔴 REC ${formatRecTime(stageRecSec)}`:stageRecPaused?`⏸ PAUSED ${formatRecTime(stageRecSec)}`:stageRecStatus==='ready'?'💾 Clip Ready':'🎬 Rec Studio'}</button>
                    {ended&&<button type="button" onClick={()=>{setSummaryClosed(false);setManualSummary(false);}}>▤ Scorecard</button>}
                    {ended&&<button type="button" onClick={()=>void copyShortSummary()}>{copyStatus||'▣ Copy summary'}</button>}
                    <button type="button" aria-pressed={performanceProfile==='lite'} onClick={toggleOptimize}>⚡ Optimize {performanceLevel.toUpperCase()}</button>
                    <button type="button" aria-expanded={squadOpen} onClick={()=>setSquadOpen(v=>!v)}>{squadOpen?'Hide Squad':'Show Squad'}</button>
                    <button type="button" aria-expanded={commentaryOpen} onClick={()=>setCommentaryOpen(v=>!v)}>{commentaryOpen?'Hide Commentary':'Show Commentary'}</button>
                    <button type="button" onClick={()=>{setSquadOpen(true);setCommentaryOpen(true);}}>↺ Restore layout</button>
                    <button type="button" onClick={()=>{adaptive.setProfile('auto');adaptive.setTVPreference('auto');}}>↺ Auto defaults</button>
                  </div>
                </div>}
              </div>
            )}
            {!presentationSequenceActive && (stageMode !== 'normal' || fullScreen) && (
              <div
                ref={stageLeftDockRef}
                className={styles.stageLeftDockWrap}
                style={railPos ? { left: railPos.x, top: railPos.y, bottom: 'auto', transform: 'none' } : undefined}
                data-wake={stageControlsVisible || railPopout !== 'none' || recPopoutOpen || stageRecPaused ? 'true' : 'false'}
                data-minimized={railMinimized ? 'true' : 'false'}
                onPointerDown={e => { e.stopPropagation(); pingStageHud(true); }}
                onClick={e => e.stopPropagation()}
              >
                {/* 1. Minimal Left Vertical Rail (Main Match Controls) */}
                <div className={styles.stageLeftRail} role="toolbar" aria-label="Fullscreen match controls">
                  <button
                    type="button"
                    className={`${styles.railBtn} ${styles.railBtnPlay}`}
                    onClick={() => { pingStageHud(true); togglePlay(); }}
                    disabled={!balls.length}
                    title={playing ? 'Pause match (Space)' : 'Play match (Space)'}
                    aria-label={playing ? 'Pause' : 'Play'}
                  >
                    {playing ? '⏸' : '▶'}
                  </button>

                  <button
                    type="button"
                    className={styles.railBtn}
                    aria-pressed={railPopout === 'playback'}
                    onClick={() => {
                      pingStageHud(true);
                      setRecPopoutOpen(false);
                      setRailPopout(v => (v === 'playback' ? 'none' : 'playback'));
                    }}
                    title="Timeline, Over & Ball navigation"
                    aria-label="Playback controls"
                  >
                    🎛
                  </button>

                  <button
                    type="button"
                    className={styles.railBtn}
                    aria-pressed={railPopout === 'audio'}
                    onClick={() => {
                      pingStageHud(true);
                      setRecPopoutOpen(false);
                      setRailPopout(v => (v === 'audio' ? 'none' : 'audio'));
                    }}
                    title="Audio, Volume & Commentary Voice"
                    aria-label="Audio controls"
                  >
                    {muted || volume === 0 ? '🔇' : '🔊'}
                  </button>

                  <button
                    type="button"
                    className={styles.railBtn}
                    aria-pressed={railPopout === 'settings'}
                    onClick={() => {
                      pingStageHud(true);
                      setRecPopoutOpen(false);
                      setRailPopout(v => (v === 'settings' ? 'none' : 'settings'));
                    }}
                    title="Speed, Layout, Theme & Display Settings"
                    aria-label="Display settings"
                  >
                    ⚙
                  </button>

                  <button
                    type="button"
                    className={`${styles.railBtn} ${styles.railBtnExit}`}
                    onClick={() => void restoreStage()}
                    title="Exit fullscreen / Zoom out to dashboard"
                    aria-label="Exit fullscreen"
                  >
                    ⤢
                  </button>
                </div>

                {/* Right-side Minimal Pop-out for Main Controls */}
                {railPopout !== 'none' && (
                  <div className={styles.stageRailPopout} role="dialog" aria-label="Quick controls">
                    <div className={styles.railPopHead}>
                      <span>
                        {railPopout === 'playback'
                          ? `🎛 PLAYBACK · OV ${live.oversText}`
                          : railPopout === 'audio'
                            ? '🔊 AUDIO & VOICE'
                            : '⚙ DISPLAY & SPEED'}
                      </span>
                      <button type="button" onClick={() => setRailPopout('none')} aria-label="Close panel">✕</button>
                    </div>

                    {railPopout === 'playback' && (
                      <div className={styles.railPopBody}>
                        {!preToss && (
                          <div className={styles.railTimeline}>
                            <div className={styles.railTimelineMeta}>
                              <b>OVER {live.oversText}</b>
                              <span>BALL {position}/{balls.length} · ⭐ {keyIdx.length}</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={balls.length}
                              value={position}
                              onChange={e => go(Number(e.target.value), false)}
                              aria-label="Replay timeline"
                            />
                          </div>
                        )}
                        <div className={styles.railBtnGrid}>
                          <button type="button" onClick={prevOver} disabled={preToss}>⏮ Over</button>
                          <button type="button" onClick={() => go(position - 1)} disabled={preToss}>◀ Ball</button>
                          <button type="button" onClick={() => go(position + 1)} disabled={preToss}>Ball ▶</button>
                          <button type="button" onClick={nextOver} disabled={preToss}>Over ⏭</button>
                        </div>
                        <div className={styles.railBtnRow}>
                          <button type="button" onClick={prevWicket} disabled={preToss || !wicketIdx.length} title="Previous wicket">◀ Wkt</button>
                          <button type="button" onClick={nextWicket} disabled={preToss || !wicketIdx.length} title="Next wicket">Wkt ▶</button>
                          <button type="button" onClick={prevKey} disabled={preToss} title="Previous highlight">⭐ ◀</button>
                          <button type="button" onClick={nextKey} disabled={preToss} title="Next highlight">⭐ ▶</button>
                          <button type="button" onClick={endInnings} disabled={!balls.length || ended}>⏩ Inn</button>
                          <button type="button" onClick={restartMatch} disabled={!balls.length}>↺</button>
                          <button type="button" data-danger="true" onClick={endMatch}>■ End</button>
                        </div>
                      </div>
                    )}

                    {railPopout === 'audio' && (
                      <div className={styles.railPopBody}>
                        <div className={styles.railBtnRow}>
                          <button type="button" aria-pressed={!muted && volume > 0} onClick={() => { ensureAudio(); setMuted(m => !m); }}>
                            {muted || volume === 0 ? '🔇 Muted' : '🔊 Sound ON'}
                          </button>
                          <button type="button" aria-pressed={voice} onClick={() => setVoice(v => !v)}>
                            🎙 Voice {voice ? 'ON' : 'OFF'}
                          </button>
                        </div>
                        <label className={styles.railSliderRow}>
                          <span>Vol {volume}%</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={volume}
                            onChange={e => { ensureAudio(); setVolume(Number(e.target.value)); setMuted(false); }}
                            aria-label="Volume"
                          />
                        </label>
                      </div>
                    )}

                    {railPopout === 'settings' && (
                      <div className={styles.railPopBody}>
                        <div className={styles.railBtnRow}>
                          <label className={styles.railSelectWrap}>
                            <span>Speed</span>
                            <select aria-label="Replay speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
                              {SPEEDS.map(v => <option key={v} value={v}>{v === DEFAULT_SPEED ? v.toFixed(2) : v}×</option>)}
                            </select>
                          </label>
                          <button type="button" aria-pressed={mode === 'full'} onClick={() => setMode('full')}>Full</button>
                          <button type="button" aria-pressed={mode === 'highlights'} onClick={() => setMode('highlights')}>⭐ High</button>
                        </div>
                        <div className={styles.railBtnRow}>
                          <button type="button" aria-pressed={scoreLayout === 'layout1'} onClick={() => setScoreLayout('layout1')}>Layout 1</button>
                          <button type="button" aria-pressed={scoreLayout === 'layout2'} onClick={() => setScoreLayout('layout2')}>Layout 2</button>
                          <button type="button" aria-pressed={hypeEnabled} onClick={() => setHypeEnabled(v => !v)}>⚡ HVM</button>
                        </div>
                        <div className={styles.railBtnRow}>
                          <button type="button" onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>{theme === 'light' ? '☾ Dark' : '☀ Light'}</button>
                          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
                          <button type="button" aria-pressed={lang === 'bn'} onClick={() => setLang('bn')}>বাংলা</button>
                          <button type="button" aria-pressed={performanceProfile === 'lite'} onClick={toggleOptimize}>⚡ {performanceLevel.toUpperCase()}</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Completely Separate Left-Side Minimal Recording Trigger + Minimize/Expand Toggle + 4-Option Pop-Out */}
                <div className={styles.stageLeftRecWrap}>
                  <button
                    type="button"
                    className={styles.railMinToggle}
                    aria-pressed={railMinimized}
                    onPointerDown={startRailDrag}
                    onPointerMove={moveRailDrag}
                    onPointerUp={e => {
                      const moved = railDragRef.current?.moved;
                      endRailDrag(e);
                      if (moved) return;
                      pingStageHud(true);
                      setRailPopout('none');
                      setRecPopoutOpen(false);
                      setRailMinimized(v => !v);
                    }}
                    onPointerCancel={endRailDrag}
                    title={railMinimized ? 'Drag to move · Click to expand controls' : 'Drag to move · Click to minimize'}
                    aria-label={railMinimized ? 'Expand left controls' : 'Minimize left controls'}
                  >
                    {railMinimized ? '⌃' : '⌄'}
                  </button>
                  <button
                    type="button"
                    className={`${styles.railBtn} ${styles.railRecTrigger} ${
                      stageRecording
                        ? styles.railRecLive
                        : stageRecPaused
                          ? styles.railRecPaused
                          : stageRecStatus === 'ready'
                            ? styles.railRecReady
                            : ''
                    }`}
                    aria-pressed={recPopoutOpen}
                    onPointerDown={startRailDrag}
                    onPointerMove={moveRailDrag}
                    onPointerUp={e => {
                      const moved = railDragRef.current?.moved;
                      endRailDrag(e);
                      if (moved) return;
                      pingStageHud(true);
                      setRailPopout('none');
                      setRecPopoutOpen(v => !v);
                    }}
                    onPointerCancel={endRailDrag}
                    title="Recording Controls (Record / Pause / Stop / Save)"
                    aria-label="Recording Controls"
                  >
                    <span>{stageRecording ? '🔴' : stageRecPaused ? '⏸' : stageRecStatus === 'ready' ? '💾' : '🔴'}</span>
                    {stageRecActive && <small>{formatRecTime(stageRecSec)}</small>}
                  </button>

                  {recPopoutOpen && (
                    <div className={styles.stageRecPopout} role="dialog" aria-label="Fullscreen Recording Controls">
                      <div className={styles.railPopHead}>
                        <span>
                          {stageRecording
                            ? `🔴 REC · ${formatRecTime(stageRecSec)}`
                            : stageRecPaused
                              ? `⏸ PAUSED · ${formatRecTime(stageRecSec)}`
                              : stageRecStatus === 'countdown'
                                ? `⏱ STARTING ${stageRecCountdown}s`
                                : stageRecStatus === 'ready'
                                  ? '✓ CLIP READY'
                                  : '🎬 RECORD STAGE'}
                        </span>
                        <button type="button" onClick={() => setRecPopoutOpen(false)} aria-label="Close recording menu">✕</button>
                      </div>
                      <div className={styles.railRecFourGrid}>
                        <button
                          type="button"
                          className={`${styles.railRecOpt} ${stageRecPaused ? styles.railRecOptResume : styles.railRecOptStart}`}
                          onClick={() => void startLiveStageRecord()}
                          disabled={stageRecording || stageRecStatus === 'countdown'}
                        >
                          {stageRecPaused ? '▶ Resume' : '🔴 Record'}
                        </button>
                        <button
                          type="button"
                          className={`${styles.railRecOpt} ${styles.railRecOptPause}`}
                          onClick={pauseLiveStageRecord}
                          disabled={!stageRecording}
                        >
                          ⏸ Pause
                        </button>
                        <button
                          type="button"
                          className={`${styles.railRecOpt} ${styles.railRecOptStop}`}
                          onClick={stopLiveStageRecord}
                          disabled={!stageRecActive}
                          title="Stop recording & zoom out to full REC STUDIO"
                        >
                          ⏹ Stop
                        </button>
                        <button
                          type="button"
                          className={`${styles.railRecOpt} ${styles.railRecOptSave}`}
                          onClick={saveLiveStageRecord}
                          disabled={stageRecStatus !== 'ready' || !stageRecResult}
                        >
                          {stageRecSavedToast ? '✓ Saved' : '💾 Save'}
                        </button>
                      </div>
                      <div className={`${styles.railRecFoot} ${styles.desktopOnlyHint}`}>
                        <span><b>R</b> Pause/Resume · <b>S</b> Stop &amp; Zoom Out</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            <button type="button" className={styles.view3dToggle} aria-pressed={view3d} onClick={toggleView3d} title="Switch between Classic Highlights and living 3D Stadium">{view3d?'📺 Classic':'🏟 3D Stadium'}</button>
            {view3d ? <LivingStadium3D lite={lightweight||tvMode} playing={playing} batColor={batShape.bg0} bowlColor={bowlShape.bg0} teams={[teamA, teamB]} captains={[captainOf(teamA, 0), captainOf(teamB, 1)]} squads={[squadOf(teamA, 0).map(n => nickFor(n, teamA)), squadOf(teamB, 1).map(n => nickFor(n, teamB))]} batTeamIndex={norm(innings.team) === norm(teamB) ? 1 : 0} atBreak={atBreak} overIndex={cur?.overIndex ?? 0} ballInOver={cur?.ballInOver ?? 0} onStageClick={()=>{if(!preToss&&!ended&&balls.length)togglePlay();}} onFail={(reason)=>{setView3d(false);try{localStorage.setItem('fcl-view3d','0');}catch{} if(reason)setView3dError(reason);}} ball={cur?(()=>{const td=deliveryDetail(cur,match);const dText=(cm?.detail||'').toLowerCase();const drama:('dropSix'|'dropCatch'|'misfield'|null)=cur.runs===6&&/(rope|সীমানা|বাউন্ডারি লাইন|পেরিয়ে|parried|leap|জাম্প|শূন্যে)/i.test(dText)?'dropSix':cur.runs===4&&/(misfield|মিসফিল্ড|পায়ের ফাঁক|ফসকে|fumbles|through the legs|slip)/i.test(dText)?'misfield':!cur.wicket&&/(dropped|ক্যাচ মিস|ক্যাচ ড্রপ|হাতছাড়া|spilled)/i.test(dText)?'dropCatch':null;return{key:position,zone:ballZone(cur,match,balls,limit),runs:cur.runs,wicket:!!cur.wicket,legal:cur.legal,bowler:nickFor(cur.bowler,oppositionTeamOf(match,cur.inningsIndex)),batter:nickFor(cur.batter,innings.team),dismissal:td.dismissal,fielder:td.fielder?nickFor(td.fielder,oppositionTeamOf(match,cur.inningsIndex)):undefined,drama};})():null} /> : <div className={`${styles.stadiumPhoto} ${styles['fieldLook_' + fieldStyle]}`} role="img" aria-label="Photographic night cricket stadium background" />}
            {view3dError && <div className={styles.view3dErrorToast} role="alert" onClick={()=>setView3dError('')}><span>⚠ {view3dError}</span><b>✕</b></div>}
            {/* TV commentary notification strip above scorebug removed at Arif's request; commentary stays in panel/voice */}
            <div className={styles.stadiumShade} />
            <div className={styles.stadiumScan} />
            {testBreakActive && completedTestBreakKind && (() => { const bi = testBreakIntro(completedTestBreakKind, lang); return <div key={`tb-${testBreakKey}`} className={`${styles.ppSplash} ${completedTestBreakKind === 'dinner' ? styles.ppBat : styles.ppBowl}`} role="status"><div className={styles.ppSweep}/><small>FCL OFFICIAL TEST · DAY {live.dayNumber || match.currentDay || 1}</small><b>{completedTestBreakKind === 'dinner' ? '🍽️ SCHEDULED INTERVAL' : '☕ SESSION BREAK'}</b><strong>{bi.label}</strong><span>{bi.rule}</span><em>{bi.outro}</em><i className={styles.ppTimer}/></div>; })()}
            {ppActive && ppIntro && nextPpBall && <div key={ppKey} className={`${styles.ppSplash} ${nextPpMode?.startsWith('bat')?styles.ppBat:styles.ppBowl} ${nextPpMode?.endsWith('spp')?styles.ppSuper:''}`} role="status"><div className={styles.ppSweep}/><small>FCL LIVE TV · OVER {nextPpBall.overIndex+1}</small><b>{ppIntro.hype}</b><strong>{ppIntro.label}</strong><span>{ppIntro.rule}</span><em>{ppIntro.outro}</em><i className={styles.ppTimer}/></div>}
            {!lightweight && burstClass && <div key={`burst-${position}`} className={`${styles.burst} ${burstClass}`} />}
            {!presentationSequenceActive && (
              scoreLayout === 'layout1' ? (
                <span className={styles.channelBug} aria-label="FCL Sports HD">
                  <b>FCL SPORTS</b>
                  <small>HD</small>
                </span>
              ) : (
                <span
                  className={styles.channelBugNew}
                  aria-label="FCL Sports HD Replay"
                >
                  {/* V113: Guaranteed 3D Red Glossy Circle behind FCL on PC & Mobile */}
                  <span className={styles.channelBugSphere} aria-hidden="true" />
                  <svg width="168" height="57" viewBox="0 0 380 128" className={styles.channelBugSvg} role="img" aria-hidden="true">
                    <defs>
                      <linearGradient id={`${layoutId}-bug-div`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0" />
                        <stop offset="14%" stopColor="#ef4444" stopOpacity="1" />
                        <stop offset="38%" stopColor="#ffffff" stopOpacity="1" />
                        <stop offset="86%" stopColor="#ffffff" stopOpacity="1" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <g>
                      {/* Red-to-White Glowing Divider Line right under SPORTS */}
                      <rect x="114" y="81" width="242" height="3.4" rx="1.7" fill={`url(#${layoutId}-bug-div)`} />
                      {/* FCL — centered inside the 3D red sphere */}
                      <text x="62" y="75" textAnchor="middle" textLength="94" lengthAdjust="spacingAndGlyphs" fill="#ffffff" fontSize="45" fontWeight="900" fontStyle="italic" fontFamily="'Arial Black', 'Segoe UI', system-ui, sans-serif">FCL</text>
                      {/* SPORTS — flush right beside the red sphere edge (x=116) */}
                      <text x="116" y="75" textLength="180" lengthAdjust="spacingAndGlyphs" fill="#ffffff" fontSize="37" fontWeight="900" fontStyle="italic" fontFamily="'Arial Black', 'Segoe UI', system-ui, sans-serif">SPORTS</text>
                      {/* Compact Premium HD Badge */}
                      <rect x="304" y="49" width="42" height="26" rx="5.5" fill="rgba(0,0,0,0.42)" stroke="#ffffff" strokeWidth="2.2" />
                      <text x="325" y="67.5" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="900" fontStyle="italic" fontFamily="'Arial Black', 'Segoe UI', system-ui, sans-serif">HD</text>
                      {/* Compact Red-Background REPLAY Pill */}
                      <rect x="172" y="90" width="128" height="26" rx="6" fill="#dc2626" stroke="rgba(255,255,255,0.38)" strokeWidth="1.2" />
                      <circle className={styles.channelBugWaves} cx="187" cy="103" r="4.6" fill="#ffffff" />
                      <text x="198" y="109.5" fill="#ffffff" fontSize="18.5" fontWeight="900" fontStyle="italic" fontFamily="'Arial Black', 'Segoe UI', system-ui, sans-serif" letterSpacing="1">REPLAY</text>
                    </g>
                  </svg>
                </span>
              )
            )}
            {position === 0 && !ended && tossPhase === 0 && <div className={styles.introCard}>
              <span>FCL NATIONAL CRICKET GROUND</span>
              <strong>{teamA} VS {teamB}</strong>
              <small>PRESS PLAY TO START THE VIRTUAL REPLAY</small>
            </div>}

            {position === 0 && !ended && tossPhase >= 1 && tossPhase <= 6 && <div className={`fcl-toss fcl-opening-${tossPhase}`} role="status"><div className={styles.tossEffects} aria-hidden="true">{Array.from({length:lightweight?0:performanceLevel==='high'?4:12},(_,i)=><i key={i} style={{left:`${8+(i*37)%85}%`,top:`${6+(i*23)%88}%`,animationDelay:`${i*.13}s`}}/>)}</div>
              {tossPhase === 1 ? <div className="v8-opening"><div className="v8-logo-stage"><span className="v8-logo-rays" aria-hidden="true" /><span className="v8-logo-ring" aria-hidden="true" /><img src="/fcl-logo.png" alt="FCL" className="v8-logo-hero" /></div><small>FCL SPORTS · {specialTitle || 'MATCH PRESENTATION'}</small><div className="v8-faceoff"><b className="v8-face-card v8-face-l"><span>{teamA}</span></b><em>VS</em><b className="v8-face-card v8-face-r"><span>{teamB}</span></b></div><div className="v8-meta">{dateText(match.date)} · {match.startTime||'—'} · {match.format||'CRICKET'} · {limit} OVERS</div><small>{match.venue||'Venue not recorded'}</small><p>{lang==='bn'?'স্বাগতম! আজকের এই দুর্দান্ত ক্রিকেট লড়াইয়ের প্রতিটি বল উপভোগ করুন।':'Ladies and gentlemen, welcome! Two teams, one battlefield. Enjoy every thrilling moment!'}</p></div> : tossPhase <= 5 ? <>
              <small className="fcl-toss-kicker">OFFICIAL MATCH TOSS · FCL GOLDEN COIN</small>
              <SilverCoin key={tossPhase===4?'flight':tossPhase===5?'landed':'still'} playing={playing} flipping={tossPhase===4} landed={tossPhase===5} face={tossPhase>=4?landingFace:'HEADS'}/>
              {tossPhase===2?<strong>THE OFFICIAL FCL COIN</strong>:tossPhase===3?<strong>{(coinCall.caller === 0 ? teamA : teamB)} CALLS {coinCall.face}</strong>:tossPhase===4?<strong>COIN IN THE AIR...</strong>:<div className="fcl-toss-result"><strong>{tossWinner>=0?`${match.innings[tossWinner].team} WON THE TOSS`:'RECORDED TOSS RESULT'}</strong><p>{match.toss || 'Toss result not recorded'}</p></div>}
              <small className="fcl-toss-footnote">VIRTUAL CALL &amp; COIN · {tossPhase===5?'RECORDED RESULT':'REPLAY RECONSTRUCTION'}</small>
              </> : <><small>FCL LIVE TV</small><strong>LET THE MATCH BEGIN!</strong><small>{match.innings[0].team} BATS FIRST</small></>}
            </div>}

            {countdownActive && <div className={styles.inningsCountdown} role="status" aria-live="polite"><div className={styles.countdownRings} aria-hidden="true"/><div className={styles.countdownContent}><small>FCL LIVE TV · {startBoundary===0?'FIRST':'SECOND'} INNINGS</small><span>{(match.innings[atInnBoundary ? innBreakIdx + 1 : 0]?.team || teamA)}</span><strong key={countdownTick} className={countdownTick===0?styles.countdownStart:styles.countdownNumber}>{countdownTick===0?"LET’S START!":countdownTick}</strong><em>{countdownTick===0?'THE ACTION BEGINS':'GET READY FOR THE ACTION'}</em></div></div>}
            {position > 0 && cur && !skipResult && !celebration && !atBreak && !ended && eventPending && !hypeActive && !ppActive && !countdownActive && <div key={`event-${position}`} className={`${styles.eventFlash} ${eventClass}`} data-playing={playing}>
              <strong className={styles.eventHero}>{cur.wicket?"W":cur.runs===4?"4":cur.runs===6?"6":cur.legal?String(cur.runs):cm?.big}</strong><span className={styles.eventMeta}>BALL {cur.over} · {cm?.lead}{(cur.wicket||cur.runs===4||cur.runs===6)?` · ${cm?.big}`:""}</span>{cur.wicket && dismissalByInnings[idx].get(cur.batterIndex) && <span className={styles.eventSub}>{dismissalByInnings[idx].get(cur.batterIndex)} · Estimated replay</span>}
              
            </div>}

            {atBreak && breakWaiting && !celebration && !countdownActive && <div className={styles.breakCard}>
              <b>INNINGS BREAK</b>
              <strong>{match.innings[0].team} {match.innings[0].total}/{match.innings[0].wickets}</strong>
              <span>{target !== null ? `${match.innings[innBreakIdx + 1]?.team || teamB} NEED ${target} TO WIN` : ltLive.text || `${inningsOrdinalLabel(innBreakIdx + 1)} INNINGS`}</span>
            </div>}

            {hypeActive && situation && !ended && !ppActive && !celebration && <div key={`hype-${position}`} className={styles.chaseHype} role="status"><small>FCL LIVE TV · HIGH VOLTAGE MOMENT</small><div className={styles.hypeNumbers}><div><strong>{live.need}</strong><span>RUNS NEEDED</span></div><i>FROM</i><div><strong>{live.ballsLeft}</strong><span>BALLS LEFT</span></div></div><b>{(()=>{const batter=nextPpBall?.batter||innings.team;const bowler=nextPpBall?.bowler&&!/unverified/i.test(nextPpBall.bowler)?nextPpBall.bowler:match.innings[0].team;const bn=lang==='bn';const options=cur?.wicket?(bn?[`${bowler} কি চাপ ধরে রাখতে পারবে?`,`${batter} কি ঘুরে দাঁড়াবে?`]:[`${bowler}: can the pressure continue?`, `Can ${batter} rebuild?`]):(bn?[`${batter} কি জয়ের পথ দেখাবে?`,`${bowler} কি ম্যাচ ঘুরিয়ে দেবে?`,`${innings.team} কি শেষ হাসি হাসবে?`]:[`Can ${batter} deliver the finish?`,`Can ${bowler} turn the game?`,`Will ${innings.team} hold their nerve?`]);return options[position%options.length];})()}</b><p>{nextPpBall?.batter && nextPpBall?.bowler && !/unverified/i.test(nextPpBall.bowler)?`${nextPpBall.batter} vs ${nextPpBall.bowler} · `:''}{situation}</p><div className={styles.hypeProgress}/></div>}
            {chasing && !ended && !ppActive && !celebration && !hypeActive && <FloatingStagePanel title="AT THE SAME STAGE" className={styles.sameStageBox} layout={comparisonLayout} update={setComparisonLayout}><small>{comparable?(simulated?'EST.':'LIVE'):'FINAL REF.'}</small><div className={styles.sameStageGrid}><div><span>1ST · {shortTeams[0]}</span><b>{comparable?`${previousScore}/${previousWickets}`:`${match.innings[0].total}/${match.innings[0].wickets}`}</b><em>{comparable?`${live.oversText} OV`:`${match.innings[0].overs} OV · FINAL`}</em></div><div><span>2ND · {shortTeams[1]}</span><b>{live.score}/{live.wickets}</b><em>{live.oversText} OV</em></div></div><p className={comparable?(delta>0?styles.ahead:delta<0?styles.behind:''):''}>{comparable?(delta===0?'LEVEL ON RUNS':`${Math.abs(delta)} RUNS ${delta>0?'AHEAD':'BEHIND'}`):'FINAL SCORE REFERENCE'}</p></FloatingStagePanel>}
            {(stageMode!=='normal'||fullScreen) && !preToss && !ended && !celebration && !atBreak && !ppActive && !hypeActive && <FloatingStagePanel title={`🎙 COMMENTARY · ${simulated?'REPLAY':'LIVE'}`} className={styles.stageCommentary} layout={commentaryLayout} update={setCommentaryLayout} extraOptions={<><button type="button" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button><button type="button" aria-pressed={lang==='bn'} onClick={()=>setLang('bn')}>বাংলা</button></>}>{stageFeed.length ? stageFeed.map(b=>{const c=commentaryFor(b,lang,match,balls,limit,nickFor);return <button type="button" key={b.ballInInnings} className={styles.stageCommentaryRow} onClick={()=>go(posOf(b),false)}><b>{b.over}</b><span>{c.lead}<strong className={styles.floatEvent} data-event={c.tag}>{c.headline}</strong>{renderRichText(c.detail, true)}{c.telemetry&&<span className={styles.floatTelemetry}>{c.telemetry}</span>}{c.humor&&<span className={styles.floatHumor}>😄 {c.humor}</span>}{c.verdict&&<span className={c.verdictTone==='funny'?styles.floatHumor:styles.floatVerdict}>{c.verdictTitle} · {c.verdict}</span>}</span></button>;}):<p className={styles.stageCommentaryEmpty}>Commentary will appear here.</p>}</FloatingStagePanel>}

            {!lightweight && presentationSequenceActive && <div className="v8-fireworks" aria-hidden="true">{Array.from({length:performanceLevel==='high'?2:5},(_,j)=><div key={j} className="v8-fire-center" style={{left:`${[12,82,48,25,70][j]}%`,top:`${[22,30,12,62,55][j]}%`,animationDelay:`${j*.35}s`}}>{Array.from({length:16},(_,i)=><i key={i} style={{background:['#ffe16b','#35dfff','#ff6687','#fff'][j%4],color:['#ffe16b','#35dfff','#ff6687','#fff'][j%4],transform:`rotate(${i*22.5}deg)`,animationDelay:`${j*.35}s`}}/>)}</div>)}</div>}
            {presentationSequenceActive && <div className={styles.presentationBackdrop} aria-hidden="true"><div className={styles.presentationBackdropInner}>{Array.from({length:lightweight?0:performanceLevel==='high'?6:18},(_,i)=><i key={i} style={{left:`${4+(i*11)%92}%`,top:`${8+(i*17)%76}%`,animationDelay:`${i*.18}s`,animationDuration:`${3.8+(i%4)*.7}s`}} />)}</div></div>}
            {naturalEnd && !selectedMoment && finishPhase===1 && <div className={styles.presentationCue} role="status"><small>FCL LIVE TV</small><strong>LET’S START THE PRESENTATION AREA</strong><p>{lang==='bn'?'এখন শুরু হচ্ছে অফিসিয়াল প্রেজেন্টেশন সেগমেন্ট।':'Now the official presentation segment begins.'}</p></div>}
            {celebration && (!skipResult || selectedMoment) && <div key={`${position}-${finishPhase}-${milestoneIndex}-${celebration.title}`} className="v8-celebration"><img src={photoFor(celebration.name,selectedMoment?.team ?? (ended&&award?undefined:celebration.name===cur?.bowler?oppTeam:innings.team))} alt={celebration.name} onError={e=>{if(!e.currentTarget.src.includes('Placeholder'))e.currentTarget.src='/FCL Cricket Avatar Placeholder.jpg';}}/><div><small>{celebration.estimated?'ESTIMATED REPLAY · ':''}FCL LIVE TV</small><strong>{celebration.title}</strong><b>{celebration.name}</b><em>{celebration.stat}</em><p>{lang==='bn'?celebration.detailBn:celebration.detailEn}</p></div></div>}
            {naturalEnd && !selectedMoment && !celebration && finishPhase===4 && <AutoScrollBox className={styles.presentationSummaryCard} role="status" startDelayMs={750} fitDurationMs={4500} endPauseMs={1200} loop={true}><small>FCL LIVE TV · SHORT MATCH SUMMARY</small><strong>{match.result || 'MATCH COMPLETE'}</strong><p>{shortSummary}</p></AutoScrollBox>}
            {ended && !celebration && (!presentationActive && finishPhase!==4) && <AutoScrollBox className={`${styles.endOverlay} ${styles.premiumResult}`} startDelayMs={900} speedPxPerSec={26} endPauseMs={1500} loop={true}>
              <div className={styles.victoryFx} aria-hidden="true">{Array.from({length:lightweight?0:performanceLevel==='high'?8:24},(_,n)=><i key={n} style={{left:`${(n*43)%100}%`,animationDelay:`${(n%9)*.16}s`,background:['#f9d56e','#55eaff','#ffffff'][n%3]}}/>)}</div><div className={styles.resultKicker}><span className={styles.victoryTrophy}>{isMatchInProgress ? '🌙' : '🏆'}</span><div>{isMatchInProgress ? (match.status || `DAY ${match.currentDay || 1} STUMPS`) : 'MATCH COMPLETE'} <span>{isMatchInProgress ? 'DAY SUMMARY' : 'FINAL RESULT'}</span></div></div>
              <strong className={styles.resultWinner}>{isMatchInProgress ? (match.daySummary || `${teamA} ${s0.text} (${s0.overs} OV)`) : (match.result || 'Match finished')}</strong>
              <div className={styles.resultScores}>{match.innings.map((inn,i)=>{const t=top(i);return <div key={i} className={styles.resultTeam} data-team={i%2} data-winner={!!match.winner && norm(match.winner)===norm(inn.team)}><span>{testMode ? `${inningsOrdinalLabel(i)} · ` : ''}{inn.team}</span><strong>{inn.total}/{inn.wickets}{inn.declared?'d':''} <small>({inn.overs} OV)</small></strong>{t.bat&&<p>🏏 {t.bat.name} <b>{t.bat.runs} ({t.bat.balls})</b></p>}{t.bowl&&<p>🎯 {t.bowl.name} <b>{t.bowl.wickets}/{t.bowl.runs} ({t.bowl.overs})</b></p>}</div>;})}</div>
              {isMatchInProgress && match.specialPerformers?.length ? <div className={styles.resultAwards}>{match.specialPerformers.slice(0,2).map((sp,i)=><div key={`${sp.label}-${i}`} data-award={i}><span>{i===0?'🏏':'🎯'} {sp.label.toUpperCase()}</span><strong>{sp.text}</strong></div>)}</div> : <div className={styles.resultAwards}>{([['MAN OF THE MATCH',match.mom],['COOL PLAYER OF THE MATCH',match.cpom]] as const).map(([label,a],i)=><div key={label} data-award={i}><span>{i===0?'🏆':'★'} {label}</span><strong>{a?.name||'Not recorded'}</strong>{a?.impact&&<small>{a.impact}</small>}</div>)}</div>}
              <div className={styles.resultBrand}><img src="/fcl-logo.png" alt=""/> ©️ FCL ONLINE</div>
            </AutoScrollBox>}

            {/* Win Predictor / Winning % Broadcast Overlay */}
            {winPredActive && !ended && !ppActive && !celebration && (() => {
              const [p0, p1] = computeWinPredictor(match, live, limit);
              const sA = teamShapes[0], sB = teamShapes[1];
              return (
                <div
                  key={`wp-${position}`}
                  className={styles.winPredOverlay}
                  onClick={() => setWinPredDoneAt(position)}
                  role="status"
                  title="Click to dismiss"
                  style={{
                    '--wp-a0': sA.bg0, '--wp-a1': sA.bg1, '--wp-aa': sA.accent,
                    '--wp-b0': sB.bg0, '--wp-b1': sB.bg1, '--wp-ba': sB.accent,
                  } as React.CSSProperties}
                >
                  <div className={styles.winPredHead}>
                    <span>WIN PREDICTOR</span>
                    <small>{winPredReason}</small>
                  </div>
                  <div className={styles.winPredTeams}>
                    <div className={styles.winPredSide}>
                      <div className={styles.winPredEmblem}>
                        <img src={sA.img} alt={teamA} />
                        <span>{pairShortTeams[0]}</span>
                      </div>
                      <div className={styles.winPredInfo}>
                        <small>{teamA}</small>
                        <strong>{p0}%</strong>
                      </div>
                    </div>
                    <div className={`${styles.winPredSide} ${styles.winPredRight}`}>
                      <div className={styles.winPredInfo}>
                        <small>{teamB}</small>
                        <strong>{p1}%</strong>
                      </div>
                      <div className={styles.winPredEmblem}>
                        <img src={sB.img} alt={teamB} />
                        <span>{pairShortTeams[1]}</span>
                      </div>
                    </div>
                  </div>
                  <div className={styles.winPredBar}>
                    <div className={styles.winPredFillA} style={{ width: `${p0}%` }} />
                    <div className={styles.winPredFillB} style={{ width: `${p1}%` }} />
                  </div>
                </div>
              );
            })()}

            {/* Full-Screen Over-End Broadcast Scorecard / Bowling Card (Champions Trophy style) */}
            {overCardActive && scoringAreaBall && !ended && !ppActive && !celebration && !atBreak && (() => {
              const completedOvers = Math.floor(scoringAreaBall.legalBalls / 6);
              const showBowling = completedOvers % 2 === 0 && live.bowlers.length > 0;
              const cardShape = showBowling ? bowlShape : batShape;
              const cardShort = showBowling ? shortOfTeam(oppTeam) : shortOfTeam(innings.team);
              const cardTeam = showBowling ? oppTeam : innings.team;
              const cardRows = Math.max(1, showBowling ? live.bowlers.length : live.batters.length);
              return (
                <div
                  key={`oc-${position}`}
                  className={styles.overCardOverlay}
                  onClick={() => setOverCardDoneAt(position)}
                  role="status"
                  title="Click to dismiss"
                  style={{
                    '--oc-bg0': cardShape.bg0,
                    '--oc-bg1': cardShape.bg1,
                    '--oc-dark': cardShape.dark,
                    '--oc-accent': cardShape.accent,
                    '--oc-rows': cardRows,
                  } as React.CSSProperties}
                >
                  <div className={styles.overCardFrame}>
                    <div className={styles.overCardBadge}>
                      <img src={cardShape.img} alt={cardTeam} />
                      <span>{cardShort}</span>
                    </div>
                    <div className={styles.overCardTop}>
                      <strong>{cardTeam.toUpperCase()}</strong>
                    </div>
                    <div className={styles.overCardSub}>
                      <span>{specialTitle || match.seriesTitle || 'FCL SPORTS · LIVE REPLAY'}</span>
                      {showBowling ? (
                        <div className={styles.overCardColsBowl}>
                          <b>OVERS</b><b>RUNS</b><b>WKTS</b><b>ECON</b>
                        </div>
                      ) : (
                        <div className={styles.overCardColsBat}>
                          <b>R</b><b>B</b><b>4s</b><b>6s</b><b>SR</b>
                        </div>
                      )}
                    </div>
                    <div className={styles.overCardBody}>
                      {showBowling ? (
                        live.bowlers.map((bw, bi) => (
                          <div key={`${bw.name}-${bi}`} className={`${styles.overCardRowBowl} ${bw.active ? styles.overCardHighlight : ''}`}>
                            <span className={styles.overCardPlayer}>
                              <img
                                src={photoFor(bw.name, oppTeam)}
                                alt=""
                                onError={e => { if (!e.currentTarget.src.includes('Placeholder')) e.currentTarget.src = '/FCL Cricket Avatar Placeholder.jpg'; }}
                              />
                              <b>{bw.name.toUpperCase()}</b>
                            </span>
                            <span>{bw.overs}</span>
                            <span>{bw.runs}</span>
                            <strong>{bw.wickets}</strong>
                            <span>{bw.legalBalls ? two(bw.economy) : '0.00'}</span>
                          </div>
                        ))
                      ) : (
                        live.batters.map((bt) => {
                          const isNotOut = bt.status === 'batting';
                          const isOut = bt.status === 'out';
                          const dism = isOut ? (dismissalByInnings[idx].get(bt.index) || 'OUT') : isNotOut ? 'NOT OUT' : '';
                          return (
                            <div key={bt.index} className={`${styles.overCardRowBat} ${isNotOut ? styles.overCardHighlight : ''}`}>
                              <b className={styles.overCardBatName}>{bt.name.replace(/\*$/, '').toUpperCase()}</b>
                              <span className={styles.overCardDism}>{dism}</span>
                              <strong>{bt.status === 'yet' ? '' : bt.runs}</strong>
                              <span>{bt.status === 'yet' ? '' : bt.balls}</span>
                              <span>{bt.status === 'yet' ? '' : bt.fours}</span>
                              <span>{bt.status === 'yet' ? '' : bt.sixes}</span>
                              <span>{bt.status === 'yet' ? '' : bt.balls ? bt.sr.toFixed(1) : '0.0'}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                    <div className={styles.overCardFoot}>
                      <span>EXTRAS <b>{live.extras}</b></span>
                      <span>OVERS <b>{live.oversText}</b></span>
                      <span className={styles.overCardTotal}>TOTAL <strong>{live.score}-{live.wickets}</strong></span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {scoringAreaActive && scoringAreaBall && scoringAreas && !ended && !ppActive && !celebration && !atBreak && (
              <div
                key={`sa-${position}`}
                className={styles.scoringAreaOverlay}
                role="status"
                onClick={() => setScoringAreaDoneAt(position)}
                title="Click to dismiss"
                style={{
                  '--sa-bg0': batShape.bg0,
                  '--sa-bg1': batShape.bg1,
                  '--sa-accent': batShape.accent,
                } as React.CSSProperties}
              >
                <img src="/fcl-scoring-ground.png" alt="Cricket ground scoring areas" className={styles.scoringGroundImg} />
                <svg className={styles.scoringSvg} viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                  {(() => {
                    const cx = 640, cy = 368, rx = 505, ry = 290;
                    // 6 sectors radiating from the pitch: 3 on Leg-Side (left: 90..270 deg), 3 on Off-Side (right: -90..90 deg)
                    const angles = [
                      [210, 270], // 0: Fine Leg (top-left)
                      [150, 210], // 1: Square Leg (mid-left)
                      [90, 150],  // 2: Mid-Wicket / Long-On (bottom-left)
                      [30, 90],   // 3: Long-Off / Straight (bottom-right)
                      [-30, 30],  // 4: Cover / Point (mid-right)
                      [-90, -30], // 5: Third Man (top-right)
                    ];
                    const pt = (deg: number, scale = 1) => {
                      const rad = (deg * Math.PI) / 180;
                      return [cx + Math.cos(rad) * rx * scale, cy + Math.sin(rad) * ry * scale];
                    };
                    return scoringAreas.map((z, i) => {
                      const [a0, a1] = angles[i];
                      const [x0, y0] = pt(a0);
                      const [x1, y1] = pt(a1);
                      const [lx, ly] = pt((a0 + a1) / 2, 0.56);
                      const d = `M ${cx} ${cy} L ${x0.toFixed(1)} ${y0.toFixed(1)} A ${rx} ${ry} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`;
                      return (
                        <g key={z.id}>
                          <path
                            d={d}
                            fill={z.top ? 'rgba(255,255,255,0.18)' : 'rgba(6,44,24,0.16)'}
                            stroke={z.top ? '#ffffff' : 'rgba(18,124,78,0.85)'}
                            strokeWidth={z.top ? 9 : 4}
                            strokeLinejoin="round"
                          />
                          <text
                            x={lx}
                            y={ly}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#ffffff"
                            fontWeight="900"
                            fontSize={z.top ? 52 : 38}
                            style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.75))' }}
                          >
                            {z.pct}%
                          </text>
                        </g>
                      );
                    });
                  })()}
                  <text x="315" y="295" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="24" letterSpacing="2" style={{ filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.85))' }}>LEG-SIDE</text>
                  <text x="965" y="425" textAnchor="middle" fill="#ffffff" fontWeight="900" fontSize="24" letterSpacing="2" style={{ filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.85))' }}>OFF-SIDE</text>
                </svg>
                <div className={styles.scoringBanner}>
                  <div className={styles.scoringEmblemBox}>
                    <img src={batShape.img} alt={innings.team} className={styles.scoringEmblem} />
                    <span className={styles.scoringEmblemCode}>{shortOfTeam(innings.team)}</span>
                  </div>
                  <div className={styles.scoringTitleBar}>
                    <strong>{scoringAreaBall.batter.replace(/\*$/, '').toUpperCase()}</strong>
                    <span>SCORING AREAS · {scoringAreaBall.batterRuns} ({scoringAreaBall.batterBalls})</span>
                  </div>
                </div>
              </div>
            )}

            {scoreLayout === 'layout2' ? (
              <div
                className={`fcl-l2-wrap fcl-l2-event-${tag || 'idle'}`}
                aria-label="Replay broadcast score layout 2"
                style={{
                  ...(preToss || atBreak || presentationSequenceActive ? { display: 'none' } : {}),
                  '--l2-bg0': batShape.bg0,
                  '--l2-bg1': batShape.bg1,
                  '--l2-dark': batShape.dark,
                  '--l2-accent': batShape.accent,
                  '--l2-border': batShape.border,
                  '--l2-bowl0': bowlShape.bg0,
                  '--l2-bowl1': bowlShape.bg1,
                } as React.CSSProperties}
              >
                {/* 1. Speed Pop-Up (only when no event banner or stat card is occupying the top rail) */}
                {position > 0 && cur && curSpeedKph && !ended && !(eventPending && (tag === 'six' || tag === 'four' || tag === 'wicket')) && !batterPopActive && !bowlCardActive && (
                  <div key={`spd-${position}`} className="fcl-l2-speed-pop" aria-hidden="true">
                    <span className="fcl-l2-speed-val">SPEED <b>{curSpeedKph}</b> KPH</span>
                    <span className="fcl-l2-speed-brand">
                      {tag === 'six' && curDeliveryInfo ? `${curDeliveryInfo.distance}m SIX` : 'FCL SPORTS'}
                    </span>
                  </div>
                )}

                {/* 2. SIX / FOUR / WICKET Broadcast Banner — docked ABOVE the bar so score animations stay visible */}
                {position > 0 && cur && eventPending && !ended && (tag === 'six' || tag === 'four' || tag === 'wicket') && (
                  <div key={`ban-${position}`} className={`fcl-l2-banner fcl-l2-banner-${tag}`} aria-hidden="true">
                    <div className="fcl-l2-banner-track">
                      {Array.from({ length: 8 }, (_, k) => (
                        <span key={k} className={k % 2 === 1 ? 'fcl-l2-outline' : ''}>
                          {tag === 'six' ? 'SIX' : tag === 'four' ? 'FOUR' : 'WICKET'}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Batter 15+ Milestone Pop-Up Card (with photo, 4s, 6s, SR) */}
                {batterPopActive && striker && !ended && (
                  <div key={`bp-${position}`} className="fcl-l2-batter-pop" onClick={() => setBatterPopDoneAt(position)} role="status">
                    <img
                      src={photoFor(striker.name, innings.team)}
                      alt={striker.name}
                      className="fcl-l2-bp-photo"
                      onError={e => { if (!e.currentTarget.src.includes('Placeholder')) e.currentTarget.src = '/FCL Cricket Avatar Placeholder.jpg'; }}
                    />
                    <div className="fcl-l2-bp-info">
                      <div className="fcl-l2-bp-head">
                        <b>{striker.name.replace(/\*$/, '').toUpperCase()}</b>
                        <span>{striker.runs} ({striker.balls})</span>
                      </div>
                      <div className="fcl-l2-bp-stats">
                        <div><small>4s</small><b>{striker.fours}</b></div>
                        <div><small>6s</small><b>{striker.sixes}</b></div>
                        <div><small>SR</small><b>{striker.balls ? two(striker.sr) : '0.00'}</b></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. Bowling Summary Pop-Up Card (slanted broadcast card on bottom-left after 2+ overs) */}
                {bowlCardActive && live.bowlers.length > 0 && !ended && (
                  <div key={`bc-${position}`} className="fcl-l2-bowl-card" onClick={() => setBowlCardDoneAt(position)} role="status">
                    <div className="fcl-l2-bc-flag">
                      <img src={bowlShape.img} alt={oppTeam} />
                      <span>{shortOfTeam(oppTeam)}</span>
                    </div>
                    <div className="fcl-l2-bc-body">
                      <div className="fcl-l2-bc-head">{oppTeam.toUpperCase()}</div>
                      <div className="fcl-l2-bc-cols">
                        <span>BOWLER</span><span>W-R</span><span>OV</span><span>ECON</span>
                      </div>
                      <div className="fcl-l2-bc-rows">
                        {live.bowlers.slice(0, 5).map((bw, bi) => (
                          <div key={`${bw.name}-${bi}`} className={`fcl-l2-bc-row ${bw.active ? 'fcl-l2-bc-active' : ''}`}>
                            <span className="fcl-l2-bc-who">
                              <img
                                src={photoFor(bw.name, oppTeam)}
                                alt=""
                                className="fcl-l2-bc-avatar"
                                onError={e => { if (!e.currentTarget.src.includes('Placeholder')) e.currentTarget.src = '/FCL Cricket Avatar Placeholder.jpg'; }}
                              />
                              <span className="fcl-l2-bc-name">{bw.name.toUpperCase()}</span>
                            </span>
                            <b className="fcl-l2-bc-fig">{bw.wickets}-{bw.runs}</b>
                            <small className="fcl-l2-bc-ov">{bw.overs}</small>
                            <small className="fcl-l2-bc-econ">{bw.legalBalls ? two(bw.economy) : '0.00'}</small>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="fcl-l2-bar">
                  {/* Left: Batting Team Shape + Score + Overs + Target */}
                  <div className="fcl-l2-left">
                    <div className="fcl-l2-emblem-box">
                      <img src={batShape.img} alt={innings.team} className="fcl-l2-shape" />
                      <span className="fcl-l2-shape-code">{shortOfTeam(innings.team)}</span>
                    </div>
                    <div className="fcl-l2-score-block">
                      <div className="fcl-l2-score-row">
                        <span className="fcl-l2-team-abbr">{shortOfTeam(innings.team)}</span>
                        <span className="fcl-l2-roll-box"><strong key={`sc-${live.score}-${live.wickets}`} className="fcl-l2-main-score fcl-l2-num-roll">
                          {live.score}-{live.wickets}
                        </strong></span>
                      </div>
                      <div className="fcl-l2-overs-row">
                        OVERS <span className="fcl-l2-roll-box"><b key={`ov-${live.oversText}`} className="fcl-l2-num-roll">{live.oversText}</b></span>
                      </div>
                      <div className={`fcl-l2-over-type ${activeOverMode ? `fcl-l2-ot-${activeOverMode}` : 'fcl-l2-ot-normal'}`}>
                        {activeOverLabel}
                      </div>
                    </div>
                    {(chasing && target !== null) ? (
                      <div className="fcl-l2-target-box">
                        <small>TARGET</small>
                        <b>{target}</b>
                      </div>
                    ) : (testMode && idx > 0 && ltLive.diff !== 0) ? (
                      <div className="fcl-l2-target-box">
                        <small>{ltLive.diff > 0 ? 'LEAD' : 'TRAIL'}</small>
                        <b>{Math.abs(ltLive.diff)}</b>
                      </div>
                    ) : null}
                  </div>

                  {/* Center: Slanted White Batters Panel + Dynamic Rotating Status Bar */}
                  <div className="fcl-l2-center">
                    <div className="fcl-l2-batters-slab">
                      <div className="fcl-l2-batter fcl-l2-striker">
                        <span className="fcl-l2-bat-ico" aria-hidden="true">🏏</span>
                        <span className="fcl-l2-bname" title={striker?.name}>
                          {striker ? nickFor(striker.name, innings.team).toUpperCase() : '—'}
                        </span>
                        <span className="fcl-l2-roll-box"><strong key={`br-${striker?.runs}-${striker?.balls}`} className="fcl-l2-bruns fcl-l2-num-roll">
                          {striker ? striker.runs : 0}
                          <small>{striker ? striker.balls : 0}</small>
                        </strong></span>
                      </div>
                      <span className="fcl-l2-slash" aria-hidden="true" />
                      <div className="fcl-l2-batter fcl-l2-partner">
                        {cur?.wicket ? (
                          <span className="fcl-l2-out-tag">OUT · {dismissalByInnings[idx].get(cur.batterIndex) || 'DISMISSED'}</span>
                        ) : (
                          <>
                            <span className="fcl-l2-next-lbl">NEXT</span>
                            <span className="fcl-l2-bname" title={nextBatter?.name}>
                              {nextBatter ? nickFor(nextBatter.name, innings.team).toUpperCase() : '—'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="fcl-l2-ticker">
                      <div key={`tk-${activeTickerMode}-${chasing ? live.need : totalFours}`} className="fcl-l2-ticker-slide">
                        {activeTickerMode === 'need' && chasing ? (
                          <span>
                            {innings.team.toUpperCase()} NEED <b>{live.need}</b> {live.need === 1 ? 'RUN' : 'RUNS'} FROM <b>{live.ballsLeft}</b> {live.ballsLeft === 1 ? 'BALL' : 'BALLS'}
                          </span>
                        ) : activeTickerMode === 'boundaries' ? (
                          <span>
                            BOUNDARIES &nbsp;&nbsp; FOURS <b>{totalFours}</b> &nbsp;&nbsp; SIXES <b>{totalSixes}</b>
                          </span>
                        ) : activeTickerMode === 'recent' ? (
                          <span className="fcl-l2-recent">
                            <small>LAST {recentBalls.length} BALLS</small>
                            <span className="fcl-l2-recent-balls">
                              {recentBalls.map((b, bi) => {
                                const prev = bi > 0 ? recentBalls[bi - 1] : null;
                                const newOver = prev && prev.overIndex !== b.overIndex;
                                const bt = ballTag(b);
                                return (
                                  <span key={b.ballInInnings} className="fcl-l2-recent-item">
                                    {newOver && <em className="fcl-l2-ov-sep">/</em>}
                                    <i className={`fcl-l2-dot fcl-l2-dot-${bt}`}>
                                      {bt === 'dot' ? '●' : chipLabel(b).toUpperCase()}
                                    </i>
                                  </span>
                                );
                              })}
                            </span>
                          </span>
                        ) : (
                          <span>
                            CURRENT RATE <b>{two(live.crr)}</b>
                            {chasing && live.rrr !== null ? <> &nbsp;&nbsp; REQUIRED RATE <b>{two(live.rrr)}</b></> : <> &nbsp;&nbsp; PROJ. <b>{Math.round(live.crr * limit)}</b></>}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Bowler + 6-Ball Circles + Bowling Team Shape */}
                  <div className="fcl-l2-right">
                    <div className="fcl-l2-bowler-block">
                      <div className="fcl-l2-bowler-top">
                        <span className="fcl-l2-bowl-name" title={live.bowlerName}>
                          {/unverified/i.test(live.bowlerName) ? 'BOWLER' : nickFor(live.bowlerName, oppTeam).toUpperCase()}
                        </span>
                        <span className="fcl-l2-roll-box"><strong key={`bw-${activeBowler?.wickets}-${activeBowler?.runs}-${activeBowler?.overs}`} className="fcl-l2-bowl-fig fcl-l2-num-roll">
                          {/unverified/i.test(live.bowlerName) ? '—' : activeBowler ? <>{activeBowler.wickets}-{activeBowler.runs} <small>{activeBowler.overs}</small></> : <>0-0 <small>0.0</small></>}
                        </strong></span>
                      </div>
                      <div className="fcl-l2-over-circles">
                        {(thisOver?.balls ?? []).map(b => {
                          const bt = ballTag(b);
                          return (
                            <i key={b.ballInInnings} className={`fcl-l2-dot fcl-l2-dot-${bt}`}>
                              {bt === 'dot' ? '●' : chipLabel(b).toUpperCase()}
                            </i>
                          );
                        })}
                        {Array.from({ length: Math.max(0, 6 - (thisOver?.balls.filter(b => b.legal).length ?? 0)) }, (_, i) => (
                          <i key={`e-${i}`} className="fcl-l2-dot fcl-l2-dot-empty" />
                        ))}
                      </div>
                    </div>
                    <div className="fcl-l2-bowl-team">
                      <span className="fcl-l2-team-abbr">{shortOfTeam(oppTeam)}</span>
                      <div className="fcl-l2-emblem-box">
                        <img src={bowlShape.img} alt={oppTeam} className="fcl-l2-shape" />
                        <span className="fcl-l2-shape-code">{shortOfTeam(oppTeam)}</span>
                      </div>
                    </div>
                  </div>


                </div>

                <style>{`
                  .fcl-l2-wrap{position:absolute;z-index:5;bottom:5px;left:5px;right:5px;font-family:"Segoe UI","Inter",Arial,sans-serif;font-variant-numeric:tabular-nums;color:#fff;user-select:none;padding-top:clamp(7px,1.1cqw,14px)}
                  .fcl-l2-wrap *{box-sizing:border-box;min-width:0}
                  .fcl-l2-bar{position:relative;z-index:2;overflow:visible;display:grid;grid-template-columns:minmax(122px,1.25fr) minmax(0,2.25fr) minmax(156px,1.65fr);align-items:stretch;background:linear-gradient(180deg,var(--l2-bg0),var(--l2-bg1) 62%,var(--l2-dark));border-top:2.5px solid var(--l2-border);border-radius:8px;box-shadow:0 8px 26px rgba(0,0,0,.68);min-height:clamp(52px,7.4cqw,86px);font-size:clamp(9px,1.22cqw,18px)}
                  .fcl-l2-bar::before,.fcl-l2-bar::after{content:'';position:absolute;top:0;bottom:0;width:16%;pointer-events:none;border-radius:8px;opacity:.45;filter:blur(10px);z-index:0}
                  .fcl-l2-bar::before{left:0;background:radial-gradient(circle at 20% 50%,var(--l2-accent),transparent 72%)}
                  .fcl-l2-bar::after{right:0;background:radial-gradient(circle at 80% 50%,var(--l2-bowl0),transparent 72%)}
                  .fcl-l2-left,.fcl-l2-center,.fcl-l2-right{position:relative;z-index:1}
                  .fcl-l2-left{display:flex;align-items:center;gap:.45em;padding:.24em .5em .24em .38em;background:linear-gradient(125deg,rgba(0,0,0,.24),transparent 70%);border-radius:8px 0 0 8px}
                  .fcl-l2-emblem-box{position:relative;width:clamp(50px,7.2cqw,94px);height:clamp(50px,7.2cqw,94px);flex:0 0 auto;display:grid;place-items:center;margin-top:clamp(-28px,-3.2cqw,-16px);z-index:4;filter:drop-shadow(0 6px 14px rgba(0,0,0,.78));animation:fclFlagWave 4.5s ease-in-out infinite;overflow:hidden;border-radius:12px}
                  .fcl-l2-emblem-box::after{content:'';position:absolute;inset:-20%;background:linear-gradient(115deg,transparent 38%,rgba(255,255,255,.55) 50%,transparent 62%);transform:translateX(-140%);animation:fclFlagShine 3.6s ease-in-out infinite;pointer-events:none}
                  .fcl-l2-shape{width:100%;height:100%;object-fit:contain}
                  .fcl-l2-shape-code{position:absolute;font-size:1.05em;font-weight:950;color:#fff;letter-spacing:.04em;text-shadow:0 2px 6px rgba(0,0,0,.98),0 0 8px rgba(0,0,0,.6);pointer-events:none;margin-top:.12em;z-index:2}
                  .fcl-l2-score-block{display:flex;flex-direction:column;justify-content:center;line-height:1.05}
                  .fcl-l2-score-row{display:flex;align-items:baseline;gap:.3em}
                  .fcl-l2-team-abbr{font-weight:950;font-size:1.22em;letter-spacing:.03em;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.5)}
                  .fcl-l2-main-score{font-size:2.1em;font-weight:950;letter-spacing:-.02em;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.5);display:inline-block}
                  .fcl-l2-overs-row{font-size:.8em;font-weight:850;color:rgba(255,255,255,.94);letter-spacing:.04em;margin-top:.08em}
                  .fcl-l2-over-type{display:inline-flex;align-items:center;justify-content:center;width:fit-content;margin-top:.22em;padding:.14em .5em;border-radius:4px;font-size:.64em;font-weight:950;letter-spacing:.07em;line-height:1.1;text-transform:uppercase;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.32);color:#eef9ff}
                  .fcl-l2-ot-bat-pp,.fcl-l2-ot-bat-spp{background:linear-gradient(90deg,rgba(255,212,72,.32),rgba(218,148,14,.38));border-color:#ffd86b;color:#fff5c2;box-shadow:0 0 8px rgba(255,210,70,.28)}
                  .fcl-l2-ot-bowl-pp,.fcl-l2-ot-bowl-spp{background:linear-gradient(90deg,rgba(46,230,255,.28),rgba(10,145,205,.36));border-color:#72eeff;color:#dcfbff;box-shadow:0 0 8px rgba(46,230,255,.28)}
                  .fcl-l2-target-box{margin-left:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 .38em;border-left:1px solid rgba(255,255,255,.28);line-height:1.1}
                  .fcl-l2-target-box small{font-size:.66em;font-weight:850;letter-spacing:.06em;opacity:.9}
                  .fcl-l2-target-box b{font-size:1.04em;font-weight:950;color:var(--l2-accent)}

                  .fcl-l2-center{display:grid;grid-template-rows:1.15fr .85fr;min-width:0}
                  .fcl-l2-batters-slab{display:grid;grid-template-columns:minmax(0,1fr) 14px minmax(0,1fr);align-items:center;background:linear-gradient(180deg,#ffffff,#eaf1f6);color:#142333;padding:.22em .85em;margin:clamp(-10px,-1.05cqw,-5px) .22em 0;clip-path:polygon(2.4% 0,100% 0,97.6% 100%,0 100%);box-shadow:0 4px 14px rgba(0,0,0,.35);position:relative;z-index:2}
                  .fcl-l2-batter{display:flex;align-items:baseline;gap:.35em;min-width:0;padding:0 .25em}
                  .fcl-l2-bat-ico{font-size:.95em;flex:none}
                  .fcl-l2-bname{flex:1;min-width:0;font-weight:900;font-size:1.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#152536}
                  .fcl-l2-bruns{flex:none;font-size:1.48em;font-weight:950;color:#0e1c2b;display:inline-flex;align-items:baseline;gap:.18em}
                  .fcl-l2-bruns small{font-size:.6em;font-weight:850;color:#475d73}
                  .fcl-l2-slash{width:9px;align-self:stretch;margin-block:-.24em;background:linear-gradient(90deg,var(--l2-bg0) 0 2.5px,transparent 2.5px 6px,var(--l2-accent) 6px 8.5px,transparent 8.5px);transform:skewX(-12deg);justify-self:center}
                  .fcl-l2-next-lbl{font-size:.68em;font-weight:900;color:#0a7c5c;background:#daf7ec;padding:.12em .42em;border-radius:4px;flex:none}
                  .fcl-l2-out-tag{font-size:.82em;font-weight:900;color:#b91c35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

                  .fcl-l2-ticker{display:flex;align-items:center;justify-content:center;padding:.14em .6em;overflow:hidden;font-size:.92em;font-weight:850;letter-spacing:.05em;color:#f3fff8;text-shadow:0 1px 3px rgba(0,0,0,.45)}
                  .fcl-l2-ticker b{color:var(--l2-accent);font-weight:950;font-size:1.1em}
                  .fcl-l2-ticker-slide{display:flex;align-items:center;justify-content:center;gap:.4em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;animation:fclL2Tick .42s cubic-bezier(.22,1,.36,1) both}
                  .fcl-l2-recent{display:inline-flex;align-items:center;gap:.45em;max-width:100%}
                  .fcl-l2-recent small{font-size:.84em;font-weight:900;opacity:.94;flex:none}
                  .fcl-l2-recent-balls{display:inline-flex;align-items:center;gap:.24em;overflow:hidden}
                  .fcl-l2-recent-item{display:inline-flex;align-items:center;gap:.24em}
                  .fcl-l2-ov-sep{font-style:normal;opacity:.78;font-weight:900;padding:0 .12em}

                  .fcl-l2-right{display:flex;align-items:center;justify-content:space-between;gap:clamp(10px,1.4cqw,22px);padding:.24em .42em .24em .65em;background:linear-gradient(235deg,rgba(0,0,0,.24),transparent 70%);border-radius:0 8px 8px 0}
                  .fcl-l2-bowler-block{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:.3em}
                  .fcl-l2-bowler-top{display:flex;align-items:baseline;justify-content:space-between;gap:.7em}
                  .fcl-l2-bowl-name{font-weight:900;font-size:1.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.03em}
                  .fcl-l2-bowl-fig{display:inline-flex;align-items:baseline;gap:.38em;font-weight:950;font-size:1.12em;white-space:nowrap;color:#fff;flex:none}
                  .fcl-l2-bowl-fig small{font-size:.74em;font-weight:850;opacity:.92;margin-left:.08em}
                  .fcl-l2-over-circles{display:flex;align-items:center;gap:.3em}
                  .fcl-l2-dot{display:inline-flex;align-items:center;justify-content:center;width:1.78em;height:1.78em;border-radius:50%;border:1.8px solid rgba(255,255,255,.84);font-style:normal;font-size:.78em;font-weight:950;line-height:1;color:#fff;background:rgba(0,0,0,.18);flex:0 0 auto;overflow:hidden;padding:0}
                  .fcl-l2-dot-dot{font-size:.7em;color:#fff}
                  .fcl-l2-dot-four{background:#0f8c54;border-color:#98ffd0}
                  .fcl-l2-dot-six{background:#6f3be8;border-color:#d7c2ff}
                  .fcl-l2-dot-wicket{background:#d9263e;border-color:#ffb0bc}
                  .fcl-l2-dot-wide,.fcl-l2-dot-noball,.fcl-l2-dot-bye,.fcl-l2-dot-legbye{background:#e5a918;color:#1c1400;border-color:#fff0b0;font-size:.58em}
                  .fcl-l2-dot-empty{background:transparent;border-color:rgba(255,255,255,.48)}
                  .fcl-l2-bowl-team{display:flex;align-items:center;gap:.55em;flex:none;padding-left:.25em}

                  /* Speed Pop-up Tab rising smoothly above the bowler section */
                  .fcl-l2-speed-pop{position:absolute;right:clamp(46px,6.2cqw,82px);bottom:calc(100% - clamp(7px,1.1cqw,14px) - 1px);z-index:2;display:inline-flex;align-items:stretch;overflow:hidden;border-radius:6px 6px 0 0;box-shadow:0 -4px 16px rgba(0,0,0,.45);font-size:clamp(8px,.98cqw,14px);font-weight:900;letter-spacing:.05em;clip-path:polygon(5% 0,96% 0,100% 100%,0 100%);animation:fclL2SpeedPop 2.55s cubic-bezier(.22,1,.36,1) both;pointer-events:none}
                  .fcl-l2-speed-val{background:linear-gradient(180deg,#ffe047,#e8b915);color:#1d1600;padding:.24em .95em .22em 1.15em;white-space:nowrap}
                  .fcl-l2-speed-val b{font-weight:950;font-size:1.08em}
                  .fcl-l2-speed-brand{background:linear-gradient(180deg,#ffffff,#e6eef6);color:#0f2a4a;padding:.24em 1.05em .22em .8em;font-style:italic;white-space:nowrap}

                  /* Full-Bar SIX / FOUR / WICKET Broadcast Banner — no text overlap */
                  .fcl-l2-banner{position:absolute;left:12%;right:12%;bottom:calc(100% - clamp(5px,.8cqw,10px));height:clamp(28px,4.2cqw,52px);z-index:6;border-radius:8px 8px 0 0;border:1.5px solid rgba(255,255,255,.45);border-bottom:0;box-shadow:0 -6px 22px rgba(0,0,0,.55);display:flex;align-items:center;overflow:hidden;background:linear-gradient(90deg,var(--l2-dark),var(--l2-bg0) 25%,var(--l2-bg1) 75%,var(--l2-dark));animation:fclL2Banner 2.4s cubic-bezier(.22,1,.36,1) both;pointer-events:none}
                  .fcl-l2-banner-six{background:linear-gradient(90deg,#035230,#009e54 28%,#067a45 72%,#035230)}
                  .fcl-l2-banner-four{background:linear-gradient(90deg,#05356e,#0b78d4 28%,#0859a8 72%,#05356e)}
                  .fcl-l2-banner-wicket{background:linear-gradient(90deg,#5c0918,#c81d38 28%,#8f1126 72%,#5c0918)}
                  .fcl-l2-banner-track{display:flex;align-items:center;gap:.75em;white-space:nowrap;font-size:clamp(22px,3.6cqw,52px);font-weight:950;font-style:italic;letter-spacing:.08em;color:#ffffff;padding-left:4%;animation:fclL2Marquee 2.4s linear both}
                  .fcl-l2-banner-track span{flex:0 0 auto;display:inline-block;padding-right:.12em}
                  .fcl-l2-outline{color:transparent;-webkit-text-stroke:1.8px rgba(255,255,255,.85)}

                  /* Number Pop-Up Flash Animation */
                  .fcl-l2-num-pop{animation:fclL2NumPop .5s cubic-bezier(.22,1.25,.36,1) both}

                  
                  /* Batter 15+ Portrait Card — rises smoothly from BEHIND the scoreboard bar */
                  .fcl-l2-batter-pop{position:absolute;left:50%;bottom:calc(100% - 14px);z-index:0;width:clamp(146px,17.5cqw,228px);display:flex;flex-direction:column;align-items:center;text-align:center;gap:clamp(5px,.7cqw,10px);padding:clamp(9px,1.2cqw,16px) clamp(10px,1.3cqw,18px) clamp(18px,2.2cqw,28px);border-radius:14px 14px 4px 4px;background:linear-gradient(170deg,var(--l2-bg0),var(--l2-bg1) 55%,var(--l2-dark));border:2px solid var(--l2-accent);border-bottom:0;box-shadow:0 -8px 30px rgba(0,0,0,.72);cursor:pointer;animation:fclL2PortraitRise 3.55s cubic-bezier(.22,1,.36,1) both}
                  .fcl-l2-bp-photo{width:clamp(68px,8.5cqw,112px);height:clamp(68px,8.5cqw,112px);border-radius:12px;object-fit:cover;border:2.5px solid var(--l2-accent);background:#07182b;box-shadow:0 6px 16px rgba(0,0,0,.55);flex:none}
                  .fcl-l2-bp-info{width:100%;display:flex;flex-direction:column;align-items:center;gap:5px}
                  .fcl-l2-bp-head{display:flex;flex-direction:column;align-items:center;gap:2px;width:100%}
                  .fcl-l2-bp-head b{font-size:clamp(11px,1.35cqw,19px);font-weight:950;color:#fff;letter-spacing:.03em;line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
                  .fcl-l2-bp-head span{font-size:clamp(12px,1.5cqw,21px);font-weight:950;color:var(--l2-accent);line-height:1.1}
                  .fcl-l2-bp-stats{width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:rgba(255,255,255,.96);color:#102233;border-radius:8px;padding:5px 6px}
                  .fcl-l2-bp-stats>div{display:flex;flex-direction:column;align-items:center;line-height:1.15}
                  .fcl-l2-bp-stats small{font-size:clamp(7.5px,.82cqw,11px);font-weight:900;color:#4a6075}
                  .fcl-l2-bp-stats b{font-size:clamp(10.5px,1.25cqw,17px);font-weight:950;color:#0e1d2c}

                  /* Bowling Summary Broadcast Card (larger, with circular bowler photos & ECON) */
                  .fcl-l2-bowl-card{position:absolute;left:clamp(6px,1cqw,14px);bottom:calc(100% + 2px);z-index:7;display:flex;align-items:center;cursor:pointer;animation:fclL2CardIn .45s cubic-bezier(.22,1,.36,1) both;filter:drop-shadow(0 12px 26px rgba(0,0,0,.75))}
                  .fcl-l2-bc-flag{position:relative;width:clamp(58px,7.8cqw,102px);height:clamp(58px,7.8cqw,102px);flex:none;display:grid;place-items:center;margin-right:clamp(-18px,-2cqw,-10px);z-index:2;animation:fclFlagWave 4.5s ease-in-out infinite}
                  .fcl-l2-bc-flag img{width:100%;height:100%;object-fit:contain}
                  .fcl-l2-bc-flag span{position:absolute;font-size:clamp(11px,1.5cqw,20px);font-weight:950;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.98);margin-top:2px}
                  .fcl-l2-bc-body{min-width:clamp(220px,30cqw,400px);background:linear-gradient(160deg,var(--l2-bowl0),var(--l2-bowl1));border:2px solid var(--l2-accent);border-radius:10px;padding:clamp(6px,.85cqw,12px) clamp(10px,1.3cqw,18px) clamp(8px,1cqw,14px) clamp(20px,2.5cqw,32px);clip-path:polygon(3.5% 0,100% 0,98% 100%,0 100%)}
                  .fcl-l2-bc-head{font-size:clamp(11px,1.5cqw,21px);font-weight:950;letter-spacing:.04em;color:#fff;margin-bottom:4px;text-shadow:0 2px 4px rgba(0,0,0,.5)}
                  .fcl-l2-bc-cols{display:grid;grid-template-columns:minmax(0,1fr) 3.2em 2.5em 3.2em;gap:6px;padding:0 7px 3px;font-size:clamp(7.5px,.82cqw,11px);font-weight:900;color:var(--l2-accent);letter-spacing:.06em;text-align:right}
                  .fcl-l2-bc-cols span:first-child{text-align:left}
                  .fcl-l2-bc-rows{display:flex;flex-direction:column;gap:3px}
                  .fcl-l2-bc-row{display:grid;grid-template-columns:minmax(0,1fr) 3.2em 2.5em 3.2em;gap:6px;align-items:center;background:#f7fafc;color:#122334;padding:3px 7px;border-radius:5px;font-size:clamp(9px,1.08cqw,15px);font-weight:850;text-align:right}
                  .fcl-l2-bc-row.fcl-l2-bc-active{background:linear-gradient(90deg,#ffe047,#f7c41b);color:#1a1300}
                  .fcl-l2-bc-who{display:flex;align-items:center;gap:6px;min-width:0;text-align:left}
                  .fcl-l2-bc-avatar{width:clamp(18px,2.2cqw,28px);height:clamp(18px,2.2cqw,28px);border-radius:50%;object-fit:cover;border:1.5px solid var(--l2-bowl0);background:#0b2038;flex:none}
                  .fcl-l2-bc-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900}
                  .fcl-l2-bc-fig{font-weight:950}
                  .fcl-l2-bc-ov,.fcl-l2-bc-econ{font-size:.86em;font-weight:850;opacity:.9}

                  /* Smooth Broadcast Odometer Number Roll (no jumpy flash) */
                  .fcl-l2-roll-box{display:inline-flex;overflow:hidden;vertical-align:bottom;line-height:1.1;flex:none;padding-right:2px}
                  .fcl-l2-num-roll{display:inline-flex;align-items:baseline;animation:fclL2NumRoll .38s cubic-bezier(.22,1,.36,1) both}

                  @keyframes fclFlagWave{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}
                  @keyframes fclFlagShine{0%,62%{transform:translateX(-140%)}88%,100%{transform:translateX(160%)}}
                  @keyframes fclL2CardIn{0%{transform:translateY(28px);opacity:0}100%{transform:none;opacity:1}}
                  @keyframes fclL2PortraitRise{0%{transform:translate(-50%,105%);opacity:0}13%{transform:translate(-50%,0);opacity:1}85%{transform:translate(-50%,0);opacity:1}100%{transform:translate(-50%,105%);opacity:0}}
                  @keyframes fclL2NumRoll{0%{transform:translateY(105%);opacity:.15}100%{transform:translateY(0);opacity:1}}
                  @keyframes fclL2Tick{0%{transform:translateY(85%);opacity:0}100%{transform:none;opacity:1}}
                  @keyframes fclL2SpeedPop{0%{transform:translateY(105%);opacity:0}14%{transform:translateY(0);opacity:1}84%{transform:translateY(0);opacity:1}100%{transform:translateY(105%);opacity:0}}
                  @keyframes fclL2Banner{0%{transform:translateY(102%);opacity:0}14%{transform:translateY(0);opacity:1}82%{transform:translateY(0);opacity:1}100%{transform:translateY(102%);opacity:0}}
                  @keyframes fclL2Marquee{0%{transform:translateX(6%)}100%{transform:translateX(-18%)}}

                  @container (max-width: 520px){
                    .fcl-l2-bar{grid-template-columns:minmax(90px,1.2fr) minmax(0,2.05fr) minmax(94px,1.25fr);font-size:8px;min-height:42px}
                    .fcl-l2-emblem-box{width:28px;height:28px;margin-top:-9px}
                    .fcl-l2-target-box{display:none}
                    .fcl-l2-batters-slab{grid-template-columns:minmax(0,1fr);padding:.16em .55em;margin-top:-6px}
                    .fcl-l2-slash,.fcl-l2-partner{display:none}
                    .fcl-l2-bowl-team .fcl-l2-team-abbr{display:none}
                    .fcl-l2-speed-pop{right:14px;font-size:7.5px}
                  }
          
        .fcl-arena-tv-overlay {
          background: radial-gradient(ellipse at 50% 0%, rgba(245, 158, 11, 0.12), rgba(7, 12, 23, 0.92) 65%) !important;
        }
        .fcl-arena-tv-overlay > section[role="dialog"]:not([data-sector-view="fcltube"]) {
          border-radius: 0 !important;
          clip-path: polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px) !important;
          border: 1.5px solid rgba(251, 191, 36, 0.45) !important;
          box-shadow: 0 28px 80px rgba(2, 6, 23, 0.78), 0 0 26px rgba(59, 130, 246, 0.16) !important;
          font-family: var(--font-arena), var(--font-body), var(--font-bengali), sans-serif !important;
        }
        .fcl-arena-tv-overlay > section[role="dialog"]:not([data-sector-view="fcltube"]) > header {
          border-bottom: 1px solid rgba(251, 191, 36, 0.25) !important;
          background: linear-gradient(90deg, rgba(11, 20, 40, 0.98), rgba(16, 31, 61, 0.96), rgba(11, 20, 40, 0.98)) !important;
        }
        .fcl-arena-tv-overlay > section[role="dialog"]:not([data-sector-view="fcltube"]) button {
          border-radius: 0 !important;
          clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
        }

      `}</style>
              </div>
            ) : (
            <div className={`fcl-tv-strip fcl-premium-strip fcl-event-${tag||'idle'} ${cur&&powerplayAt(match,cur.overIndex,cur.inningsIndex)?'fcl-strip-pp':''}`} aria-label="Replay broadcast score" style={preToss||atBreak||presentationSequenceActive?{display:"none"}:undefined}>
              <div className={`fcl-tv-team fcl-tv-team-${idx}`} title={innings.team}><small className="fcl-role">BATTING</small><strong className="fcl-short">{shortOfTeam(innings.team)}</strong><small className="fcl-full-name">{innings.team}</small><small>{`${inningsOrdinalLabel(idx)} INN`}</small></div>
              <div className="fcl-tv-score"><strong>{live.score}/{live.wickets}</strong><small>{live.oversText} OV</small><small className="fcl-strip-rate">CRR {two(live.crr)}</small></div>
              <div className="fcl-tv-bat">
                <small className="fcl-pro-label">{cur?.wicket ? "DISMISSED BATTER" : "CURRENT BATTER"}</small>
                <div className="fcl-tv-line"><span title={striker?.name}>{cur?.wicket ? 'OUT · ' : '▸ '}{striker?.name.replace(/\*$/, '') || '—'}</span><strong>{striker ? `${striker.runs} (${striker.balls})` : '—'}</strong></div>{striker&&<div className={styles.stripBoundaries}><span>4s <b>{striker.fours}</b></span><span>6s <b>{striker.sixes}</b></span><span>SR <b>{striker.balls?two(striker.sr):'—'}</b></span></div>}
                <div className="fcl-tv-line">{cur?.wicket ? <span className={styles.stripDismissal} title={dismissalByInnings[idx].get(cur.batterIndex)||'Dismissal details not recorded'}>{dismissalByInnings[idx].get(cur.batterIndex)?`${dismissalByInnings[idx].get(cur.batterIndex)} · Est.`:'Dismissal details not recorded'}</span> : <><small>NEXT</small><span title={nextBatter?.name}>{nextBatter?.name.replace(/\*$/, '') || '—'}</span></>}</div>
              </div>
              <div className="fcl-tv-format"><strong>FCL</strong><small>{match.format || 'CRICKET'}</small></div>
              <div className={`fcl-tv-team fcl-tv-team-${1 - idx}`} title={oppTeam}><small className="fcl-role">BOWLING</small><strong className="fcl-short">{shortOfTeam(oppTeam)}</strong><small className="fcl-full-name">{oppTeam}</small></div>
              <div className="fcl-tv-bowl">
                <small className="fcl-pro-label">CURRENT BOWLER</small>
                <div className="fcl-tv-line"><span title={live.bowlerName}>{/unverified/i.test(live.bowlerName)?"Bowler not recorded":nickFor(live.bowlerName, oppositionTeamOf(match, idx))}</span><strong>{/unverified/i.test(live.bowlerName)?"—":activeBowler ? `${activeBowler.wickets}-${activeBowler.runs} (${activeBowler.overs})` : '0-0 (0.0)'}</strong></div>
                <div className="fcl-strip-economy">ECON <b>{activeBowler&&activeBowler.legalBalls?two(activeBowler.economy):'—'}</b></div>
                <div className="fcl-tv-over"><small>OVER {thisOver ? thisOver.index + 1 : 1}{thisOver?.complete ? " · COMPLETE" : ""}{cur&&powerplayAt(match,cur.overIndex,cur.inningsIndex)?` · ${powerplayAt(match,cur.overIndex,cur.inningsIndex)?.toUpperCase()}`:""}</small><div className="fcl-tv-balls">{(thisOver?.balls ?? []).map(b => <i key={b.ballInInnings} className={`fcl-tv-ball-${ballTag(b)}`}>{chipLabel(b)}</i>)}{Array.from({length: Math.max(0, 6 - (thisOver?.balls.filter(b => b.legal).length ?? 0))}, (_, i) => <i key={`empty-${i}`} className="fcl-tv-empty">–</i>)}</div></div>
              </div>
              {chasing && target !== null ? <div className="fcl-tv-chase">TARGET {target} · NEED {live.need} FROM {live.ballsLeft} {live.ballsLeft === 1 ? 'BALL' : 'BALLS'} · RRR {live.rrr!==null?two(live.rrr):'—'}</div> : testMode && ltLive.text ? <div className="fcl-tv-chase">{ltLive.text} · DAY {live.dayNumber || match.currentDay || 1}</div> : null}
              <style>{`
                .fcl-tv-strip{position:absolute;z-index:4;bottom:4px;left:5px;right:5px;display:grid;grid-template-columns:minmax(32px,.65fr) minmax(48px,.9fr) minmax(0,2.5fr) minmax(30px,.55fr) minmax(32px,.65fr) minmax(0,2.6fr);align-items:stretch;gap:1px;background:#07182b;color:#fff;font-family:Arial,system-ui,sans-serif;box-shadow:0 3px 12px #0009;font-size:clamp(9px,1vw,14px);line-height:1.2;text-align:left;container-type:inline-size}
                .fcl-tv-strip *{box-sizing:border-box;min-width:0}.fcl-tv-strip small{font-size:.75em;font-weight:800;white-space:nowrap}.fcl-tv-team,.fcl-tv-score,.fcl-tv-format{display:flex;flex-direction:column;justify-content:center;align-items:center;padding:4px 2px;text-align:center}.fcl-tv-team{clip-path:polygon(0 0,100% 9%,100% 100%,0 100%);border-top:2px solid #ffffff80}.fcl-tv-team-0{background:linear-gradient(145deg,#0a3970,#078ec3)}.fcl-tv-team-1{background:linear-gradient(145deg,#671a35,#c33c45)}.fcl-tv-team strong{font-size:1.35em;overflow:hidden;max-width:100%;text-overflow:ellipsis}.fcl-tv-score{background:linear-gradient(135deg,#ffe19a,#d99a28);color:#142132}.fcl-tv-score strong{font-size:1.75em;white-space:nowrap}.fcl-tv-format{background:#e9eef5;color:#102c48}.fcl-tv-format small{max-width:100%;overflow:hidden;text-overflow:ellipsis}.fcl-tv-bat,.fcl-tv-bowl{background:linear-gradient(110deg,#074a79,#09253f);padding:3px 5px;display:grid;grid-template-rows:1fr 1fr;gap:2px}.fcl-tv-line,.fcl-tv-over{display:flex;align-items:center;gap:4px;min-width:0}.fcl-tv-line+ .fcl-tv-line,.fcl-tv-over{border-top:1px solid #ffffff30;padding-top:2px}.fcl-tv-line span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800}.fcl-tv-line strong{white-space:nowrap;font-size:.9em}.fcl-tv-line small,.fcl-tv-over small{color:#a9e9ff}.fcl-tv-balls{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;flex:1}.fcl-tv-balls i{flex:0 0 auto;min-width:1.25em;padding:2px 3px;text-align:center;font-style:normal;font-weight:900;background:#e2eaf3;color:#132e46}.fcl-tv-balls .fcl-tv-ball-four{background:#13834b;color:white}.fcl-tv-balls .fcl-tv-ball-six{background:#7542cb;color:white}.fcl-tv-balls .fcl-tv-ball-wicket{background:#c32b3c;color:white}.fcl-tv-balls .fcl-tv-empty{background:#ffffff18;color:#b8cddd}.fcl-tv-balls .fcl-tv-ball-wide,.fcl-tv-balls .fcl-tv-ball-noball,.fcl-tv-balls .fcl-tv-ball-bye,.fcl-tv-balls .fcl-tv-ball-legbye{background:#ffd36a;color:#332100}.fcl-tv-chase{grid-column:1/-1;text-align:center;background:#102d49;color:#ffe18a;font-size:.8em;font-weight:800;padding:2px}
                @container (max-width: 540px){.fcl-tv-bat,.fcl-tv-bowl{font-size:9px;padding:2px 3px}.fcl-tv-over{gap:2px}.fcl-tv-balls i{padding:1px 2px}}
                @media(max-width:700px){.fcl-tv-strip{left:2px;right:2px;bottom:2px;grid-template-columns:minmax(25px,.55fr) minmax(39px,.8fr) minmax(0,2fr) minmax(25px,.55fr) minmax(0,2.2fr);font-size:8px}.fcl-tv-format{display:none}.fcl-tv-bat,.fcl-tv-bowl{padding:2px 3px}.fcl-tv-line,.fcl-tv-over{gap:2px}.fcl-tv-balls i{padding:1px 2px}.fcl-tv-over small{font-size:6px}}

                .fcl-tv-strip.fcl-premium-strip{border:1px solid #53d9f7aa;border-radius:9px;padding:4px;gap:4px;background:linear-gradient(120deg,#06152c,#123a5b,#06152c);box-shadow:0 0 13px #2bcbff66,0 4px 18px #000a;grid-template-columns:minmax(42px,.7fr) minmax(60px,1fr) minmax(0,2.9fr) minmax(30px,.5fr) minmax(42px,.7fr) minmax(0,2.7fr);font-size:clamp(10px,1.05vw,16px)}
                .fcl-premium-strip .fcl-tv-team,.fcl-premium-strip .fcl-tv-score,.fcl-premium-strip .fcl-tv-format,.fcl-premium-strip .fcl-tv-bat,.fcl-premium-strip .fcl-tv-bowl{border-radius:6px;border:1px solid #78cfff45;clip-path:none;box-shadow:inset 0 1px 0 #ffffff40;min-width:0}
                .fcl-premium-strip .fcl-tv-team-0{background:linear-gradient(140deg,#06255b,#087cb5,#053b66)}.fcl-premium-strip .fcl-tv-team-1{background:linear-gradient(140deg,#631032,#bf2852,#751634)}.fcl-premium-strip .fcl-tv-team strong{font-style:italic;font-size:1.65em}.fcl-premium-strip .fcl-tv-score{background:linear-gradient(145deg,#fff4b7,#e6b84b 48%,#b67b1d);border-color:#ffe5a1}.fcl-premium-strip .fcl-tv-score strong{font-size:2em}.fcl-premium-strip .fcl-strip-rate{font-size:.64em;color:#39290c}.fcl-premium-strip .fcl-tv-format{background:linear-gradient(140deg,#e9f7ff,#8dbad6);color:#102c48}.fcl-premium-strip .fcl-tv-bat,.fcl-premium-strip .fcl-tv-bowl{background:linear-gradient(120deg,#0c3356,#071d35);padding:5px 8px;grid-template-rows:auto auto auto;align-content:center;gap:3px}.fcl-premium-strip .fcl-tv-line{min-height:1.55em;gap:6px}.fcl-premium-strip .fcl-tv-line span{white-space:normal;overflow-wrap:anywhere;overflow:visible;text-overflow:clip;line-height:1.4}.fcl-premium-strip .fcl-tv-line strong{color:#ffe39a;font-size:1.1em}.fcl-premium-strip .fcl-tv-over{flex-wrap:wrap}.fcl-premium-strip .fcl-tv-balls i{border-radius:50%;min-width:1.55em;height:1.55em;display:grid;place-items:center;padding:0;border:1px solid #ffffff35}.fcl-premium-strip .fcl-strip-economy{font-size:.74em;color:#b3eaff;text-align:right}.fcl-premium-strip .fcl-strip-economy b{color:#ffe18b}.fcl-premium-strip .fcl-tv-chase{border-radius:5px;padding:4px;background:linear-gradient(90deg,#0c3857,#07192d,#0c3857);color:#ffe394;white-space:normal}.fcl-premium-strip.fcl-strip-pp{border-color:#ffdc76;box-shadow:0 0 15px #ffd15c88}.fcl-premium-strip.fcl-event-wicket{border-color:#ff6688}.fcl-premium-strip.fcl-event-six{border-color:#bc9aff}.fcl-premium-strip.fcl-event-four{border-color:#62f4b4}
                @container (max-width: 640px){.fcl-tv-strip.fcl-premium-strip{grid-template-columns:minmax(32px,.55fr) minmax(48px,.85fr) minmax(0,2.5fr) minmax(32px,.55fr) minmax(0,2.3fr);gap:2px;padding:2px;font-size:9px}.fcl-premium-strip .fcl-tv-format{display:none}.fcl-premium-strip .fcl-tv-bat,.fcl-premium-strip .fcl-tv-bowl{padding:3px 4px;gap:1px}.fcl-premium-strip .fcl-tv-team small{font-size:.65em}.fcl-premium-strip .fcl-tv-line strong{font-size:.92em}.fcl-premium-strip .fcl-tv-score strong{font-size:1.55em}.fcl-premium-strip .fcl-tv-over small{font-size:.67em}}
                @media(max-width:700px){.fcl-tv-strip.fcl-premium-strip{left:2px;right:2px;bottom:2px;grid-template-columns:minmax(30px,.55fr) minmax(44px,.8fr) minmax(0,2.5fr) minmax(30px,.55fr) minmax(0,2.3fr);font-size:9px;gap:2px;padding:2px}.fcl-premium-strip .fcl-tv-format{display:none}.fcl-premium-strip .fcl-tv-bat,.fcl-premium-strip .fcl-tv-bowl{padding:2px 4px;gap:1px}.fcl-premium-strip .fcl-tv-line strong{font-size:.92em}}
                /* Broadcast Pro: responsive to the actual stadium, including rotated fullscreen. */
                .fcl-tv-strip.fcl-premium-strip{container-type:normal;grid-template-columns:minmax(45px,.68fr) minmax(65px,1fr) minmax(0,3.2fr) minmax(32px,.45fr) minmax(45px,.68fr) minmax(0,2.7fr);font-size:clamp(10px,1.12cqw,19px);gap:5px;padding:5px;border-radius:12px;background:linear-gradient(115deg,#07182e,#164965 45%,#07182e);box-shadow:0 0 18px #29caff66,0 5px 20px #000b}
                .fcl-premium-strip .fcl-tv-bat,.fcl-premium-strip .fcl-tv-bowl{grid-template-rows:auto auto auto auto!important;padding:7px 10px!important;gap:3px;align-content:center;background:linear-gradient(145deg,#145078,#071a33 75%);border-color:#55b9e280;box-shadow:inset 0 1px 0 #a8eaff55,0 2px 7px #0007}
                .fcl-premium-strip .fcl-pro-label{color:#9feaff;font-size:.67em;letter-spacing:.09em;line-height:1.3}.fcl-premium-strip .fcl-tv-bowl .fcl-pro-label{color:#ffc0d1}.fcl-premium-strip .fcl-tv-line{min-height:0;line-height:1.35;align-items:center}.fcl-premium-strip .fcl-tv-line span{font-weight:800;line-height:1.4;overflow:visible;white-space:normal;overflow-wrap:anywhere;padding:1px 0}.fcl-premium-strip .fcl-tv-line strong{font-size:1.2em;color:#ffe39a;font-variant-numeric:tabular-nums}.fcl-premium-strip .fcl-tv-team-0{background:linear-gradient(150deg,#0c3883,#0a9bce 48%,#06315b)}.fcl-premium-strip .fcl-tv-team-1{background:linear-gradient(150deg,#6c133c,#de3260 48%,#63132c)}.fcl-premium-strip .fcl-tv-score{box-shadow:inset 0 1px 0 #fff,0 0 10px #ffc34e55}.fcl-premium-strip .fcl-tv-balls i{min-width:1.65em;height:1.65em;box-shadow:inset 0 1px 0 #ffffff55}.fcl-premium-strip .fcl-tv-format{background:linear-gradient(145deg,#123f65,#06172d);color:#c9f5ff}.fcl-premium-strip .fcl-tv-chase{padding:5px;color:#ffe6a0;letter-spacing:.025em}.fcl-premium-strip.fcl-event-wicket{box-shadow:0 0 18px #ff526e88}.fcl-premium-strip.fcl-event-six{box-shadow:0 0 18px #bd8aff88}.fcl-premium-strip.fcl-event-four{box-shadow:0 0 18px #54e9ab88}
                @container (max-width: 760px){.fcl-tv-strip.fcl-premium-strip{grid-template-columns:minmax(28px,.55fr) minmax(44px,.85fr) minmax(0,2.9fr) minmax(28px,.55fr) minmax(0,2.5fr);font-size:clamp(9px,1.5cqw,12px);gap:2px;padding:3px}.fcl-premium-strip .fcl-tv-format{display:none}.fcl-premium-strip .fcl-tv-bat,.fcl-premium-strip .fcl-tv-bowl{padding:3px 5px!important;gap:1px}.fcl-premium-strip .fcl-pro-label{display:none}.fcl-premium-strip .fcl-tv-line strong{font-size:1em}.fcl-premium-strip .fcl-tv-score strong{font-size:1.65em}.fcl-premium-strip .fcl-tv-balls i{min-width:1.35em;height:1.35em}}
                @container (max-width: 430px){.fcl-tv-strip.fcl-premium-strip{grid-template-columns:minmax(32px,.7fr) minmax(48px,1fr) minmax(0,3.6fr);font-size:10px}.fcl-premium-strip .fcl-tv-team:has(+.fcl-tv-bowl){grid-column:1}.fcl-premium-strip .fcl-tv-bowl{grid-column:2/4;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto!important}.fcl-premium-strip .fcl-tv-over{grid-column:1/-1}.fcl-premium-strip .fcl-tv-team strong{font-size:1.3em}}
              `}</style>
            </div>
            )}
          </div>
  );

  return <div className={`${styles.overlay} fcl-arena-tv-overlay`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={boxRef} data-sector-view={sectorView} data-performance={performanceLevel} data-device={adaptive.device.kind === 'Smart TV' || tvMode ? 'tv' : 'other'} className={`${styles.modal} ${theme === 'light' ? styles.light : ''} ${tvMode ? styles.tvOn : ''} ${stageMode!=='normal'?styles.stageOnly:''}`} role="dialog" aria-modal="true" aria-label={`${match.title || 'Cricket'} Virtual TV`}>
      <header className={styles.head}>
        <div className={styles.brand}><img src="/fcl-logo.png" alt="FCL official logo" /><span>FCL <em>LIVE TV</em></span></div>
        <div className={styles.matchHeading}><span className={styles.ribbon}>{testMode ? (match.status || 'OFFICIAL TEST MATCH') : 'SPECIAL CRICKET MATCH'}</span><strong>{match.title || `${teamA} vs ${teamB}`}</strong></div>
        <div className={styles.headActions}>
          <div className={styles.sectorSwitch} role="group" aria-label="PC layout view">
            <button type="button" aria-pressed={sectorView === 'broadcast'} onClick={() => setSectorView('broadcast')} title="Classic 3-column Broadcast View">📺 Broadcast</button>
            <button type="button" aria-pressed={sectorView === 'fcltube'} onClick={() => setSectorView('fcltube')} title="Clean 2-column FclTube Watch View">▶ FclTube</button>
          </div>
          <button type="button" className={`${styles.iconBtn} ${tvMode?styles.tvBtnOn:''}`} aria-pressed={tvMode} title="TV mode: larger text and controls for big screens" onClick={toggleTV}>📺 TV</button><button type="button" className={styles.iconBtn} onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>{theme === 'light' ? '☾ Dark' : '☀ Light'}</button><span className={styles.live}><span className={styles.dot} /> VIRTUAL LIVE</span><button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close TV">✕</button></div>
      </header>

      <div className={styles.scoreHero} style={preToss?{display:"none"}:undefined}>
        <div className={`${styles.heroTeam} ${idx === 0 && !ended && !atBreak ? styles.heroOn : ''}`}>
          <span className={styles.teamIcon}>🏏</span>
          <div><span>{teamA}</span><strong>{s0.text} <small>({s0.overs} Ov)</small></strong></div>
        </div>
        <div className={styles.heroCenter}>
          <strong>{heroTitle}</strong>
          <span>{heroSub}</span>
        </div>
        <div className={`${styles.heroTeam} ${idx === 1 && chasing && !ended ? styles.heroOn : ''}`}>
          <span className={styles.teamIcon}>🏏</span>
          <div><span>{teamB}</span><strong>{s1.text} <small>({s1.overs} Ov)</small></strong></div>
        </div>
      </div>

      <div className={`${styles.infoBar} fcl-match-info`}>
        <span>🏆 {match.format || 'CRICKET'}</span><span>🏟️ {match.venue || 'FCL National Cricket Ground'}</span><span>📅 {dateText(match.date)}</span>
        <span>⏰ START: {match.startTime || '—'}</span><span>🏁 END: {match.endTime || '—'}</span><span>⏱ DURATION: {match.duration || '—'}</span>
        <span>🎬 {summaryOnly ? 'REPLAY UNAVAILABLE · RECORDED SCORECARD' : simulated ? 'SIMULATED REPLAY · BOWLING MAY BE ESTIMATED' : 'OFFICIAL BALL-BY-BALL'}</span>
      </div>

      <div className={`${styles.mobileStage} ${stageMode!=='normal'&&stageOrigin==='mobile'?styles.stageActive:stageMode!=='normal'?styles.stageInactive:''}`}>{stadiumView}</div>
      <div className={styles.ytChips} style={preToss?{display:"none"}:undefined}>
        <button type="button" onClick={prevWicket} disabled={!wicketIdx.length} aria-label="Previous wicket">◀ Wkt</button>
        <button type="button" onClick={nextWicket} disabled={!wicketIdx.length} aria-label="Next wicket">Wkt ▶</button>
        <button type="button" aria-pressed={mode==='highlights'} onClick={()=>setMode('highlights')}>⭐ Highlights</button>
        <button type="button" aria-pressed={mode==='full'} onClick={()=>setMode('full')}>Full</button>
        <button type="button" aria-pressed={stageRecPanelOpen} onClick={()=>setStageRecPanelOpen(v=>!v)}>🔴 Rec</button>
        {ended&&<button type="button" onClick={restartMatch} disabled={!balls.length} aria-label="Restart match">↺ Restart</button>}
        {ended&&<button type="button" onClick={()=>void copyShortSummary()}>{copyStatus||'▣ Copy'}</button>}
      </div>
      <nav className={styles.mobileNav} aria-label="Replay details" style={preToss?{display:"none"}:undefined}>
        <button type="button" onClick={() => jumpToPanel(commentaryRef.current)}>🎙 Commentary</button>
        <button type="button" onClick={() => jumpToPanel(scorecardRef.current)}>▤ Scorecard</button>
        <button type="button" onClick={() => jumpToPanel(squadsRef.current)}>🏏 Squads</button>
      </nav>
      {(!presentationSequenceActive || summaryClosed) && stageMode==='normal' && <nav className={styles.dashboardPanelControls} aria-label="Dashboard panel layout">
        <button type="button" aria-expanded={squadOpen} aria-controls={`${layoutId}-squads`} onClick={()=>setSquadOpen(v=>!v)} title={squadOpen?'Collapse squads':'Expand squads'}>{squadOpen?'«':'»'} <span>{squadOpen?'Hide Squad':'Show Squad'}</span></button>
        {(!squadOpen || !commentaryOpen) && <button type="button" className={styles.restorePanelLayout} onClick={()=>{setSquadOpen(true);setCommentaryOpen(true);}}>↺ Restore Layout</button>}
        {!preToss && <button type="button" aria-expanded={commentaryOpen} aria-controls={`${layoutId}-commentary`} onClick={()=>setCommentaryOpen(v=>!v)} title={commentaryOpen?'Collapse commentary':'Expand commentary'}><span>{commentaryOpen?'Hide Commentary':'Show Commentary'}</span> {commentaryOpen?'»':'«'}</button>}
      </nav>}
      <div className={styles.mainGrid} data-squad-open={squadOpen} data-commentary-open={commentaryOpen && !preToss}>
        <aside id={`${layoutId}-squads`} ref={squadsRef} className={styles.squads}>
          {[teamA, teamB].map((tName, i) => <section className={styles.panel} key={tName}>
            <h3>🏏 {tName} SQUAD</h3>
            <ol>{squadOf(tName, i).map((name, j) => {
              const isBatTeam = norm(tName) === norm(innings.team);
              const isStriker = !preToss && isBatTeam && !ended && !!striker && sameName(name, striker.name);
              const isBowler = !isBatTeam && !ended && position > 0 && sameName(name, live.bowlerName);
              return <li key={`${name}-${j}`} className={isStriker || isBowler ? styles.squadActive : ''}>{name}{isStriker && <em>🏏 BATTING</em>}{isBowler && <em>🎯 BOWLING</em>}</li>;
            })}</ol>
          </section>)}
        </aside>

        <main className={styles.center}>
          <div className={`${styles.desktopStage} ${stageMode!=='normal'&&stageOrigin==='desktop'?styles.stageActive:stageMode!=='normal'?styles.stageInactive:''}`}>{stadiumView}</div>

          {sectorView === 'fcltube' && stageMode === 'normal' && (
            <div className={styles.fclTubeWatch}>
              {/* Compact FclTube Player Transport Bar */}
              <div className={styles.fclTubePlayerBar}>
                {!preToss && (
                  <div className={styles.fclTubeScrub}>
                    <input type="range" min={0} max={balls.length} value={position} onChange={e => go(Number(e.target.value), false)} aria-label="Replay timeline" />
                    <div className={styles.marks} aria-hidden>
                      {balls.map((b, i) => isKey(b) ? <i key={i} className={b.wicket ? styles.markW : b.runs === 6 ? styles.mark6 : styles.mark4} style={{ left: `${((i + 1) / balls.length) * 100}%` }} /> : null)}
                      {firstLength > 0 && firstLength < balls.length && <i className={styles.markBreak} style={{ left: `${(firstLength / balls.length) * 100}%` }} />}
                    </div>
                  </div>
                )}
                <div className={styles.fclTubeBarRow}>
                  <div className={styles.fclTubeBarLeft}>
                    <button type="button" className={styles.fclTubePlayBtn} onClick={togglePlay} disabled={!balls.length} title="Play / Pause (Space)">{playing ? 'Ⅱ' : '▶'}</button>
                    <button type="button" onClick={prevWicket} disabled={preToss || !wicketIdx.length} title="Previous wicket">◀ Wkt</button>
                    <button type="button" onClick={prevOver} disabled={preToss} title="Previous over">⏮ Ov</button>
                    <button type="button" onClick={() => go(position - 1)} disabled={preToss} title="Previous ball">◀</button>
                    <button type="button" onClick={() => go(position + 1)} disabled={preToss} title="Next ball">▶</button>
                    <button type="button" onClick={nextOver} disabled={preToss} title="Next over">Ov ⏭</button>
                    <button type="button" onClick={nextWicket} disabled={preToss || !wicketIdx.length} title="Next wicket">Wkt ▶</button>
                    <span className={styles.fclTubeTime}>
                      {preToss ? 'PRE-MATCH' : `OV ${live.oversText} · ${position}/${balls.length}`}
                    </span>
                  </div>
                  <div className={styles.fclTubeBarRight}>
                    <select aria-label="Replay speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
                      {SPEEDS.map(v => <option key={v} value={v}>{v === DEFAULT_SPEED ? v.toFixed(2) : v}×</option>)}
                    </select>
                    <button type="button" onClick={() => { ensureAudio(); setMuted(m => !m); }} title="Mute / Unmute">{muted || volume === 0 ? '🔇' : '🔊'}</button>
                    <button type="button" onClick={() => setScoreLayout(l => l === 'layout2' ? 'layout1' : 'layout2')} title="Switch scoreboard layout">{scoreLayout === 'layout2' ? 'L2' : 'L1'}</button>
                    <button type="button" onClick={e => { const el = e.currentTarget.closest(`.${styles.center}`)?.querySelector<HTMLElement>(`.${styles.stadium}`); if (el) void expandStage(el); }} title="Fullscreen">⛶</button>
                  </div>
                </div>
              </div>

              {/* Clean FclTube Video Title + Score + Action Pills */}
              <div className={styles.fclTubeMeta}>
                <div className={styles.fclTubeTitleRow}>
                  <h2>{match.title || `${teamA} vs ${teamB}`}</h2>
                  <div className={styles.fclTubeScoreLine}>
                    <span><b>{teamA}</b> {s0.text} <small>({s0.overs})</small></span>
                    <em>vs</em>
                    <span><b>{teamB}</b> {s1.text} <small>({s1.overs})</small></span>
                    <span className={styles.fclTubeStatusPill}>{heroTitle}</span>
                  </div>
                </div>
                <div className={styles.fclTubePills}>
                  <button type="button" aria-pressed={mode === 'full'} onClick={() => setMode('full')}>Full Match</button>
                  <button type="button" aria-pressed={mode === 'highlights'} onClick={() => setMode('highlights')}>⭐ Highlights</button>
                  <button type="button" onClick={endInnings} disabled={!balls.length || ended}>⏩ Innings</button>
                  <button type="button" onClick={endMatch}>■ End</button>
                  <button type="button" onClick={restartMatch} disabled={!balls.length}>↺ Restart</button>
                  <button type="button" aria-pressed={stageRecPanelOpen} onClick={() => setStageRecPanelOpen(v => !v)}>{stageRecording ? `🔴 ${formatRecTime(stageRecSec)}` : '🎬 Rec Studio'}</button>
                  <button type="button" aria-pressed={dashboardOptions} onClick={() => setDashboardOptions(v => !v)}>⚙ Options</button>
                  {ended && <button type="button" onClick={() => { setSummaryClosed(false); setManualSummary(false); }}>▤ Scorecard</button>}
                  {ended && <button type="button" onClick={() => void copyShortSummary()}>{copyStatus || '▣ Copy'}</button>}
                </div>
                {dashboardOptions && (
                  <div className={styles.fclTubeOptsDrawer}>
                    <label>Voice <button type="button" aria-pressed={voice} onClick={() => setVoice(v => !v)}>{voice ? 'ON' : 'OFF'}</button></label>
                    <label>HVM <button type="button" aria-pressed={hypeEnabled} onClick={() => setHypeEnabled(v => !v)}>{hypeEnabled ? 'ON' : 'OFF'}</button></label>
                    <label>Lang <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button><button type="button" aria-pressed={lang === 'bn'} onClick={() => setLang('bn')}>বাংলা</button></label>
                    <label>Graphics <select aria-label="Performance profile" value={performanceProfile} onChange={e => adaptive.setProfile(e.target.value as PerformanceMode)}><option value="auto">Auto</option><option value="ultra">Ultra</option><option value="high">High</option><option value="balanced">Balanced</option><option value="lite">Lite</option></select></label>
                  </div>
                )}
              </div>
            </div>
          )}

          <section ref={scorecardRef} className={`${styles.panel} ${styles.scorecard}`} style={preToss?{display:"none"}:undefined}>
            <h3>📋 LIVE SCORECARD
              <span className={styles.viewSwitch}>
                {(['live', ...match.innings.map((_, i) => i)] as ViewInnings[]).map(v => <button type="button" key={String(v)} className={viewInnings === v ? styles.tabOn : ''} onClick={() => setViewInnings(v)}>{v === 'live' ? 'LIVE' : `INN ${Number(v) + 1}`}</button>)}
              </span>
            </h3>
            <div className={styles.tabs}>
              {(['all', 'bat', 'bowl', 'fow'] as ScoreTab[]).map(t => <button type="button" key={t} className={tab === t ? styles.tabOn : ''} onClick={() => setTab(t)}>{t === 'all' ? 'FULL SCORECARD' : t === 'bat' ? 'BATTING' : t === 'bowl' ? 'BOWLING' : 'FALL OF WICKETS'}</button>)}
              <b>{shown.team} {shown.score}/{shown.wickets} ({shown.oversText})</b>
            </div>
            <div className={styles.tableWrap}>
              {(tab === 'all' || tab === 'bat') && <table className={styles.table}>
                <thead><tr><th>BATTER</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
                <tbody>
                  {shown.batters.map(b => <tr key={b.index} className={`${b.status === 'out' ? styles.rowOut : ''} ${b.status === 'yet' ? styles.rowYet : ''} ${b.onStrike && b.status !== 'yet' && shown.inningsIndex === idx && !ended ? styles.rowActive : ''}`}>
                    <td>{b.name.replace(/\*$/, '')}{b.status === 'out' && <small>OUT</small>}{b.status==='out' && dismissalByInnings[shown.inningsIndex].get(b.index) && <span className={styles.dismissalInfo}>{dismissalByInnings[shown.inningsIndex].get(b.index)} · Est.</span>}{b.status === 'batting' && b.onStrike && shown.inningsIndex === idx && !ended && <small className={styles.live2}>BATTING</small>}{b.status === 'yet' && <small>YET TO BAT</small>}</td>
                    <td><b>{b.runs}</b></td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td><td>{b.status === 'yet' ? '—' : b.sr.toFixed(1)}</td>
                  </tr>)}
                  <tr className={styles.rowTotal}><td>EXTRAS</td><td colSpan={5}>{shown.extras}</td></tr>
                  <tr className={styles.rowTotal}><td>TOTAL</td><td colSpan={5}><b>{shown.score}/{shown.wickets}</b> ({shown.oversText} ov) · RR {two(shown.crr)}</td></tr>
                </tbody>
              </table>}
              {(tab === 'all' || tab === 'bowl') && <table className={styles.table}>
                <thead><tr><th>BOWLER</th><th>O</th><th>R</th><th>W</th><th>ECON</th></tr></thead>
                <tbody>
                  {shown.bowlers.length ? shown.bowlers.map((b,j) => <tr key={`${b.name}-${j}`} className={b.active && shown.inningsIndex === idx && !ended ? styles.rowActive : ''}>
                    <td>{b.name}</td><td>{b.overs}</td><td>{b.runs}</td><td><b>{b.wickets}</b></td><td>{two(b.economy)}</td>
                  </tr>) : <tr><td colSpan={5} className={styles.muted}>Bowling figures appear once play starts.</td></tr>}
                </tbody>
              </table>}
              {(tab === 'all' || tab === 'fow') && <table className={styles.table}>
                <thead><tr><th>WICKET</th><th>BATTER</th><th>SCORE</th><th>OVER</th></tr></thead>
                <tbody>
                  {shown.fow.length ? shown.fow.map(f => <tr key={f.wicketNo}><td>{f.wicketNo}</td><td>{f.batter.replace(/\*$/, '')}</td><td><b>{f.score}/{f.wicketNo}</b></td><td>{f.over}</td></tr>)
                    : <tr><td colSpan={4} className={styles.muted}>No wickets have fallen yet.</td></tr>}
                </tbody>
              </table>}
            </div>
          </section>

        </main>

        <aside id={`${layoutId}-commentary`} className={styles.right} style={preToss?{display:"none"}:undefined}>
          <section ref={commentaryRef} className={`${styles.panel} ${styles.feedPanel}`}>
            <h3>
              <span>🎙️ BALL-BY-BALL COMMENTARY</span>
              <span className={styles.langSwitch}>
                <button type="button" className={lang === 'en' ? styles.tabOn : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>EN</button>
                <button type="button" className={lang === 'bn' ? styles.tabOn : ''} onClick={() => setLang('bn')} aria-pressed={lang === 'bn'}>বাংলা</button>
              </span>
            </h3>
            <div className={styles.feedTabs}>
              <button type="button" className={feedFilter === 'all' ? styles.tabOn : ''} onClick={() => setFeedFilter('all')}>ALL BALLS</button>
              <button type="button" className={feedFilter === 'key' ? styles.tabOn : ''} onClick={() => setFeedFilter('key')}>⭐ KEY MOMENTS</button>
              <button type="button" className={feedFilter==='special'?styles.tabOn:''} onClick={()=>setFeedFilter('special')}>🏆 SPECIAL MOMENTS</button><small>{innings.team}</small>
            </div>
            <div className={styles.feed} role="log" aria-live="off">{ppActive && ppIntro && <div className={styles.ppFeed}>{ppIntro.hype} {ppIntro.label}! · {ppIntro.rule} · {ppIntro.outro}</div>}<small style={{padding:"4px 8px",fontSize:10,opacity:.8}}>{lang==='bn'?'ভার্চুয়াল রিপ্লে · বর্ণনা ও টেলিমেট্রি আনুমানিক':'VIRTUAL REPLAY · ILLUSTRATIVE COMMENTARY & TELEMETRY'}</small>
              {!feedBalls.length && <p className={styles.muted}>Press Play — every delivery will appear here with the bowler, the batter and the result.</p>}
              {feedFilter==='special' && (visibleMoments.length?visibleMoments.map((m,i)=><button type="button" key={`${m.pos}-${m.event.title}-${i}`} className={styles.ballRow} onClick={()=>{go(m.pos,false,true);setSelectedMoment(m);setSummaryClosed(true);}}><img className="v81-moment-photo" src={photoFor(m.event.name,m.team)} alt="" onError={e=>{if(!e.currentTarget.src.includes('Placeholder'))e.currentTarget.src='/FCL Cricket Avatar Placeholder.jpg';}}/><span><b>{m.event.title}</b><br/>{m.event.name} · {m.event.stat}{m.event.estimated?' · Estimated replay':''}</span></button>):<p className={styles.muted}>Special performances will appear here as the match unfolds.</p>)}
              {feedFilter === 'all'  && [...live.overList].reverse().map(o => <div className={styles.overGroup} key={o.index}>
                {[...o.balls].reverse().map(b => {
                  const c = commentaryFor(b, lang, match, balls, limit, nickFor);
                  const isNew = cur === b;
                  return <button type="button" key={b.ballInInnings} className={`${styles.ballRow} ${isNew ? styles.ballNew : ''}`} onClick={() => go(posOf(b), false)}>
                    <span className={styles.ballNo}><b>{b.over}</b>{c.badge && <i className={`${styles.badge} ${badgeClass(c.badge)}`}>{c.badge}</i>}</span>
                    {commentaryBody(c)}
                  </button>;
                })}
                <div className={styles.overCard}>
                  <b>Over {o.index + 1}</b>{powerplayAt(match,o.index,idx) && <span className={styles.ppFeed}>{powerplayIntro(powerplayAt(match,o.index,idx)!,lang).label} · {powerplayIntro(powerplayAt(match,o.index,idx)!,lang).rule}</span>}
                  <span className={styles.overScore}>{o.scoreAfter}-{o.wicketsAfter}</span>
                  <span className={styles.chips}>{o.balls.map(b => <i key={b.ballInInnings} className={`${styles.chip} ${styles.chipSm} ${chipClass(ballTag(b))}`}>{chipLabel(b)}</i>)}</span>
                  <em>({o.runs} runs)</em>
                  <small>{o.bowler}</small>
                </div>
              </div>)}
              {feedFilter === 'key' && (keyFeed.length ? keyFeed.map(b => {
                const c = commentaryFor(b, lang, match, balls, limit, nickFor);
                return <button type="button" key={b.ballInInnings} className={styles.ballRow} onClick={() => go(posOf(b), false)}>
                  <span className={styles.ballNo}><b>{b.over}</b>{c.badge && <i className={`${styles.badge} ${badgeClass(c.badge)}`}>{c.badge}</i>}</span>
                  {commentaryBody(c)}
                </button>;
              }) : feedBalls.length ? <p className={styles.muted}>No boundaries or wickets yet in this innings.</p> : null)}
            </div>
            <p className={styles.feedNote}>{lang==='bn'?'ⓘ ভার্চুয়াল রিপ্লে: শট, আউটের ধরন, ফিল্ডার, গতি ও দূরত্বের বর্ণনা আনুমানিক; মূল স্কোরকার্ডই রেকর্ড।':'ⓘ Virtual replay: shot descriptions, dismissals, fielders, speed and distance may be illustrative; recorded scorecard is authoritative.'}</p>
          </section>

          <section className={styles.panel}>
            <h3>📈 RUN PROGRESSION</h3>
            <svg className={styles.worm} viewBox={`0 0 ${worm.W} ${worm.H}`} role="img" aria-label="Run progression chart">
              {worm.yTicks.map(t => <g key={`y${t}`}><line x1={worm.L} x2={worm.W - worm.R} y1={worm.y(t)} y2={worm.y(t)} className={styles.grid} /><text x={worm.L - 4} y={worm.y(t) + 3} className={styles.axis} textAnchor="end">{t}</text></g>)}
              {worm.xTicks.map(o => <text key={`x${o}`} x={worm.x(o * 6)} y={worm.H - 6} className={styles.axis} textAnchor="middle">{o}</text>)}
              {worm.target !== null && <><line x1={worm.L} x2={worm.W - worm.R} y1={worm.targetY} y2={worm.targetY} className={styles.targetLine} /><text x={worm.W - worm.R} y={worm.targetY - 3} className={styles.axisGold} textAnchor="end">TARGET {worm.target}</text></>}
              {worm.lines.map((pts, i) => <polyline key={i} points={pts} className={i % 2 === 0 ? styles.lineA : styles.lineB} strokeDasharray={i >= 2 ? '4 3' : undefined} />)}
              {worm.wk.map((w, i) => <circle key={i} cx={w.cx} cy={w.cy} r={3.2} className={styles.wkDot} />)}
            </svg>
            <p className={styles.legend}>{match.innings.map((inn, i) => <span key={i}><span className={i % 2 === 0 ? styles.keyA : styles.keyB} />{testMode ? `${shortOfTeam(inn.team)} ${i + 1}` : inn.team} </span>)}<span className={styles.keyW} />Wicket</p>
          </section>

        </aside>
        <p className={`${styles.disclaimer} ${styles.mobileDisclaimer}`}>ⓘ Virtual reconstruction, not real footage. Delivery order, bowling allocation and shot descriptions may differ from recorded figures. Crowd sound is synthesised.</p>
      </div>

      <HighlightsMusicPlayer open={open} hideUi={cleanHideStage} />
      <footer className={styles.controls}>
        {stageRecPanelOpen && renderRecStudio(false)}
        {replayControls(false)}
      </footer>
      {ended && !summaryClosed && !selectedMoment && !milestoneActive && (summaryOnly || skipResult || finishPhase>=6) && stageMode==='normal' && <div className={`fcl-final-sheet fcl-final-${theme} fcl-final-instant`} role="region" aria-label="Final match scorecard">
        <div className="fcl-final-inner">
          <div className="fcl-final-head"><span className="fcl-final-brand"><img src="/fcl-logo.png" alt="FCL"/><span>FCL LIVE TV <em>FINAL MATCH SCORECARD</em></span></span><div className="fcl-final-actions"><span className="fcl-export-live">● {testMode && !match.result ? `DAY ${match.currentDay || 1} STUMPS` : "FINAL"}</span><button type="button" onClick={() => setTheme(t=>t==='light'?'dark':'light')}>{theme==='light'?'☾ Dark':'☀ Light'}</button><button type="button" onClick={downloadSummary}>↓ Download PNG</button><button type="button" onClick={()=>void startVideoRender()} disabled={videoRendering}>{videoRendering ? `🎬 Rendering ${videoProgress}%` : "🎬 Highlight Video (Mp4)"}</button><button type="button" onClick={()=>{setSummaryClosed(true);setStageRecPanelOpen(true);if(stageRecActive){stopLiveStageRecord();}else{void startLiveStageRecord();}}}>{stageRecording ? `⏹ Stop REC ${formatRecTime(stageRecSec)}` : stageRecPaused ? `⏹ Stop PAUSED ${formatRecTime(stageRecSec)}` : "🎬 Open Rec Studio"}</button><button type="button" onClick={()=>void copyShortSummary()}>{copyStatus||"Copy Short Summary"}</button><button type="button" onClick={()=>setManualSummary(v=>!v)}>View Summary</button><button type="button" onClick={restartMatch} disabled={!balls.length}>↺ Restart</button><button className="fcl-preview-close" type="button" aria-label="Close scorecard preview and return to match summary" onClick={() => {setManualSummary(false);setSummaryClosed(true);}}>✕ Close</button></div></div>
          <div className="fcl-view-switcher" role="group" aria-label="Scorecard PNG layout view">
            <span className="fcl-view-label">{testMode ? "TEST AUTO-RATIO:" : "SCORECARD VIEW:"}</span>
            {([
              ['hybrid', 'View 1 · Hybrid', 'Default: Scorecard names with nickname dismissals (4:5 PNG)'],
              ['full', 'View 2 · Full Name', 'Full names with 2-line nickname dismissals (auto-height PNG)'],
              ['nick', 'View 3 · Nickname', 'Clean nicknames everywhere for biggest text (4:5 PNG)'],
            ] as const).map(([vKey, vLabel, vTitle]) => (
              <button
                key={vKey}
                type="button"
                title={vTitle}
                aria-pressed={scorecardView === vKey}
                className={scorecardView === vKey ? 'fcl-view-on' : ''}
                onClick={() => changeScorecardView(vKey)}
              >
                {vLabel}
              </button>
            ))}
          </div>
          {manualSummary&&<textarea className={styles.resultText} readOnly value={shortSummary} onFocus={e=>e.currentTarget.select()} aria-label="Short match summary"/>}
          {summaryOnly && <p className="fcl-validation">Replay unavailable: the recorded batting, ball count, powerplay or wicket checkpoints could not be reconciled. This is not a completed playback. Recorded figures are shown unchanged.</p>}
          {!!match.warnings?.length && <p className="fcl-validation">Data check: {match.warnings.join(" · ")}</p>}
          {(videoRendering || videoResult || videoError) && (
            <div
              style={{
                margin: '10px 0 12px',
                padding: '12px 14px',
                borderRadius: 12,
                border: '1px solid rgba(56, 189, 248, 0.48)',
                background: 'linear-gradient(135deg, rgba(6, 24, 54, 0.94), rgba(10, 18, 38, 0.96))',
                color: '#f8fafc',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 13, color: '#38bdf8' }}>
                  🎬 {videoRendering ? `Rendering Highlights Video (${videoProgress}%)` : videoResult ? `Highlights Video Ready (.${videoResult.extension.toUpperCase()})` : 'Video Render Error'}
                </strong>
                {videoRendering ? (
                  <button
                    type="button"
                    onClick={() => videoAbortRef.current?.abort()}
                    style={{ border: '1px solid rgba(244,63,94,0.6)', background: 'rgba(244,63,94,0.2)', color: '#fda4af', borderRadius: 7, padding: '4px 10px', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (videoResult?.url) URL.revokeObjectURL(videoResult.url);
                      setVideoResult(null);
                      setVideoError('');
                    }}
                    style={{ border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', borderRadius: 7, padding: '3px 9px', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                  >
                    ✕ Close
                  </button>
                )}
              </div>
              {videoRendering && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 11.5, color: '#cbd5e1', marginBottom: 5 }}>{videoStage}</div>
                  <div style={{ height: 8, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                    <div style={{ width: `${videoProgress}%`, height: '100%', background: 'linear-gradient(90deg, #06b6d4, #facc15)', transition: 'width 0.15s linear' }} />
                  </div>
                </div>
              )}
              {videoError && <p style={{ marginTop: 6, fontSize: 12, color: '#fda4af' }}>{videoError}</p>}
              {videoResult && (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <video
                    src={videoResult.url}
                    controls
                    playsInline
                    style={{ width: '100%', maxHeight: 340, borderRadius: 10, background: '#000', border: '1px solid rgba(255,255,255,0.15)' }}
                  />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a
                      href={videoResult.url}
                      download={videoResult.filename}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        borderRadius: 9,
                        background: 'linear-gradient(90deg, #10b981, #06b6d4)',
                        color: '#04121f',
                        padding: '8px 16px',
                        fontSize: 12.5,
                        fontWeight: 900,
                        textDecoration: 'none',
                      }}
                    >
                      ↓ Download {videoResult.extension.toUpperCase()} Video
                    </a>
                    <button
                      type="button"
                      onClick={() => void startVideoRender()}
                      style={{ borderRadius: 9, border: '1px solid rgba(56,189,248,0.45)', background: 'rgba(56,189,248,0.14)', color: '#bae6fd', padding: '8px 14px', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                    >
                      ↻ Re-render
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          <ScorecardPreview input={scorecardInput()}>
          <div className="fcl-final-hero">
            
            {specialTitle && <div className="fcl-special-title">{specialTitle}</div>}
            <h2>{reportTitle}</h2>
          </div>
          <div className="fcl-final-info">{finalMeta.map(([label,value])=><div key={label} className={label==='TOSS'||label==='POWERPLAY'?'fcl-final-wide':undefined}><small>{label}</small>{label==='POWERPLAY' && showPpCards ? <div className="fcl-pp-cards">{ppCards.map(pp=><span key={pp.over}><b>{ppLabel(pp.mode)}</b><small>OVER {pp.over}</small></span>)}</div>:<b>{value}</b>}</div>)}</div>
          <div className="fcl-final-teams" style={{marginBottom:'8px'}}>{[teamA, teamB].map((tName,i)=>{const sq=squadOf(tName,i);return sq.length?<div key={`sq-${i}`} style={{background:'#0c2640',border:'1px solid #3c6988',borderRadius:'7px',padding:'6px 8px',fontSize:'10.5px',lineHeight:1.45}}><div style={{fontWeight:900,color:i===0?'#8fe9ff':'#ffa8b2',marginBottom:'3px'}}>{tName} SQUAD ({sq.length})</div><div>{sq.map((p,idx)=>`${idx+1}. ${p}`).join(', ')}</div></div>:null;})}</div>
          <div className="fcl-final-teams" style={match.innings.length === 1 ? { gridTemplateColumns: '1fr' } : undefined}>{match.innings.map((inn,i) => { const scoreText = scoreTextOf(inn); return <section key={i} className="fcl-final-team">
            <header style={{background:i===0?'linear-gradient(120deg,#0a3970,#078ec3)':'linear-gradient(120deg,#671a35,#c33c45)'}}><b style={{fontSize:fitFinalTeamSize(inn.team)}}>{inn.team}</b><strong style={{fontSize:fitFinalScoreSize(scoreText)}}>{scoreText}</strong></header>
            <div className="v8-innings-tables"><div><h4>BATTING</h4><table><thead><tr><th>BATTER</th><th>R</th><th>B</th><th>4s</th><th>6s</th>{testMode && inn.batters.some(x=>x.dots!==undefined) && <th>0s</th>}</tr></thead><tbody>{inn.batters.map((b,j)=><tr key={j}><td>{nickFor(b.name, inn.team)}{b.out===false?'*':''}{b.out!==false && dismissalByInnings[i]?.get(j) && <span className={styles.dismissalInfo}>{dismissalByInnings[i].get(j)}</span>}</td><td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td>{testMode && inn.batters.some(x=>x.dots!==undefined) && <td>{b.dots ?? '—'}</td>}</tr>)}</tbody></table>
            </div><div><h4>BOWLING · {bowlingTeamName(i)}</h4><table><thead><tr><th>BOWLER</th><th>O</th>{testMode && <th>M</th>}<th>R</th><th>W</th></tr></thead><tbody>{finalBowling(i).map((b,j)=><tr key={j}><td>{nickFor(b.name, bowlingTeamName(i))}{b.remark ? ` (${b.remark})` : ""}</td><td>{b.overs}</td>{testMode && <td>{b.maidens ?? 0}</td>}<td>{b.runs}</td><td>{b.wickets}</td></tr>)}</tbody></table>
            {!finalBowling(i).length && <p className="fcl-final-meta">Bowling figures not recorded</p>}{!!inn.maidens?.length && <p className="fcl-final-meta" style={{textAlign:'left',padding:'4px 6px',margin:'4px 0 0',background:'#0c2a44',borderRadius:'4px'}}><b>MAIDENS:</b> {inn.maidens.map(m => `${nickFor(m.name, bowlingTeamName(i))} (${m.count})`).join(' · ')}</p>}{inn.batters.length>finalBowling(i).length+1 && <div className="fcl-innings-highlights"><h4>INNINGS HIGHLIGHTS</h4><div>{inningsHighlights(i).map(([label,value])=><span key={label}><small>{label}</small><b>{value}</b></span>)}</div></div>}</div></div>
          <div className="fcl-fow fcl-inline-fow"><h4>FALL OF WICKETS</h4><div className="fcl-fow-list">{fowEntries(i).map(e=><span key={e.wicket} className="fcl-fow-chip" style={{['--wicket-tone' as string]:wicketTone(e.wicket)}}><span>{e.wicket}-{e.scoreText.split('/')[0]}</span><strong>{nickFor(e.batter, inn.team)}</strong><small>{e.over} Ov</small></span>)}{!fowEntries(i).length&&<p>{fowText(i)}</p>}</div></div>{i < match.innings.length - 1 && <div className="fcl-target-band">{testMode ? (i === 2 && inningsLeadTrail(match, 3).target ? `4TH INN TARGET ~> ${inningsLeadTrail(match, 3).target}` : `${inningsOrdinalLabel(i + 1)} INNINGS`) : `TARGET ~> ${target}`}</div>}
          </section>; })}</div>

          <div className="fcl-final-result">{isMatchInProgress ? '🌙' : '🏆'} {finalStatusLabel}{isMatchInProgress && match.daySummary ? ` · ${match.daySummary}` : ''}</div>
          <div className="fcl-final-bottom"><div className="fcl-final-chart"><h4>RUN PROGRESSION · {chartLabel}</h4><svg viewBox={`0 0 ${finalWorm.W} ${finalWorm.H}`} role="img" aria-label="Full match run progression">
            {finalWorm.yTicks.map(t=><g key={t}><line x1={finalWorm.L} x2={finalWorm.W-finalWorm.R} y1={finalWorm.y(t)} y2={finalWorm.y(t)} stroke="var(--border)" opacity=".6"/><text x={finalWorm.L-4} y={finalWorm.y(t)+3} fill="var(--fg)" fontSize="8" textAnchor="end">{t}</text></g>)}
            {finalWorm.xTicks.filter((_,i)=>i%Math.max(1,Math.ceil(finalWorm.xTicks.length/9))===0).map(o=><text key={o} x={finalWorm.x(o*6)} y={finalWorm.H-6} fontSize="8" fill="var(--fg)" textAnchor="middle">{o}</text>)}
            {finalWorm.target !== null && <><line x1={finalWorm.L} x2={finalWorm.W-finalWorm.R} y1={finalWorm.targetY} y2={finalWorm.targetY} stroke="var(--accent)" strokeDasharray="4 3"/><text x={finalWorm.W-finalWorm.R} y={finalWorm.targetY-3} textAnchor="end" fontSize="8" fill="var(--accent)">TARGET {finalWorm.target}</text></>}
            {finalWorm.lines.map((points,i)=><polyline key={i} points={points} fill="none" strokeDasharray={i>=2?'5 3':undefined} stroke={theme==='light'?(i%2?'#a86b00':'#007c9c'):(i%2?'#ffc74b':'#2de9ff')} strokeWidth="2.3"/>)}{finalWorm.wk.map((w,i)=><circle key={i} cx={w.cx} cy={w.cy} r="2.7" fill="#ef4444" stroke="white" strokeWidth=".7"/>)}
          </svg><p>{match.innings.map((inn,i)=><span key={i} style={{color:theme==='light'?(i%2?'#a86b00':'#007c9c'):(i%2?'#ffc74b':'#2de9ff')}}>● {testMode?`${shortOfTeam(inn.team)} ${i+1}`:inn.team} · </span>)}<span style={{color:'#ef4444'}}>●</span> Wicket · Overs</p></div><div className="fcl-final-awards fcl-inline-awards"><div><small>MAN OF THE MATCH</small><b>🏆 {match.mom?.name || 'Not provided'} {match.mom?.impact && <span>({match.mom.impact.replace(/^\((.*)\)$/, '$1')})</span>}</b></div><div><small>COOL PLAYER OF THE MATCH</small><b>★ {match.cpom?.name || 'Not provided'} {match.cpom?.impact && <span>({match.cpom.impact.replace(/^\((.*)\)$/, '$1')})</span>}</b></div>{!!match.specialPerformers?.length && <div style={{gridColumn:'1 / -1'}}><small>SPECIAL PERFORMERS</small><b>🌟 {match.specialPerformers.map(sp => `${sp.label}: ${sp.text}`).join(' · ')}</b></div>}</div>
          </div><>{dismissalByInnings.some(m=>m.size>0)&&<p className="fcl-dismissal-note">Dismissal details are simulated, not official records.</p>}</><p className="fcl-final-meta fcl-premium-footer">©️ FCL ONLINE{match.inferredBalls ? ' · Some balls faced inferred.' : ''}</p>
          </ScorecardPreview>
        </div>
      </div>}
      {ended && summaryClosed && <button type="button" className="fcl-reopen" onClick={() => {setSelectedMoment(null);setSummaryClosed(false);}}>VIEW FINAL SCORECARD</button>}
      <style>{`
        .fcl-toss{position:absolute;z-index:7;inset:18% 8% 25%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:8px;text-align:center;padding:8px;background:linear-gradient(135deg,#06182bef,#075075ef);border:1px solid #f6d170;border-radius:12px;color:white;box-shadow:0 0 24px #0008;overflow:hidden}.fcl-toss strong{font-size:clamp(14px,2.4vw,32px);color:#ffe18b}.fcl-toss small{font-size:clamp(8px,1vw,13px);font-weight:800}.fcl-coin-flight{animation:fcl-flight 2.2s ease-in-out both;perspective:300px}.fcl-coin{position:relative;width:clamp(32px,6vw,72px);aspect-ratio:1;transform-style:preserve-3d;animation:fcl-flip 2.2s ease-in-out both}.fcl-coin span{position:absolute;inset:0;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 30% 20%,#fff4b2,#df9b23 65%,#895006);border:3px double #fff2aa;border-radius:50%;font-weight:900;font-size:clamp(8px,1.2vw,14px);color:#4c2e06;backface-visibility:hidden}.fcl-coin span+span{transform:rotateY(180deg)}@keyframes fcl-flight{0%,100%{transform:translateY(0)}45%{transform:translateY(-35%)}}@keyframes fcl-flip{0%{transform:rotateY(0)}100%{transform:rotateY(1440deg)}}
        .fcl-final-sheet{position:fixed;inset:0;z-index:90;background:#001326e8;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;color:#f4faff;animation:fcl-sheet-in .45s 2.8s both}.fcl-final-inner{width:min(100%,1000px);max-height:94dvh;overflow:auto;box-sizing:border-box;background:linear-gradient(145deg,#071b33,#0b3754);border:1px solid #efd071;border-radius:12px;padding:14px;box-shadow:0 12px 50px #0008}.fcl-final-head{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#ffe18b;font-weight:900;font-size:12px}.fcl-final-head button,.fcl-reopen{background:#123954;color:white;border:1px solid #6ba8c3;border-radius:5px;padding:6px;cursor:pointer;font-size:11px}.fcl-final-inner h2{text-align:center;margin:9px 0;font-size:clamp(14px,2vw,24px)}.fcl-final-meta{text-align:center;font-size:11px;color:#cce4f5;margin:6px 0;line-height:1.5}.fcl-final-teams,.fcl-final-awards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fcl-final-team{min-width:0;border:1px solid #4a7591;border-radius:7px;overflow:hidden;background:#071e36}.fcl-final-team header{padding:8px;display:flex;flex-direction:column;text-align:center;gap:3px}.fcl-final-team header strong{font-size:24px;color:#fff}.fcl-final-team header small{font-size:11px}.fcl-final-team h4{margin:0;padding:5px;background:#153d59;color:#a9e9ff;font-size:10px}.fcl-final-team table{width:100%;border-collapse:collapse;table-layout:auto;font-size:12px;color:#fff}.fcl-final-team th,.fcl-final-team td{padding:4px;text-align:right;border-bottom:1px solid #ffffff18}.fcl-final-team th:first-child,.fcl-final-team td:first-child{text-align:left;overflow-wrap:anywhere}.fcl-final-team th{color:#a9e9ff;font-size:10px}.fcl-final-result{text-align:center;color:#ffe18b;font-size:clamp(13px,2vw,22px);font-weight:900;padding:10px}.fcl-final-awards>div{display:flex;flex-direction:column;gap:3px;text-align:center;background:#071e36;border:1px solid #4a7591;padding:8px;border-radius:6px;overflow-wrap:anywhere}.fcl-final-awards small{color:#9feaff;font-size:10px}.fcl-final-awards b{color:#ffe18b}.fcl-final-awards span{font-size:11px}.fcl-reopen{position:absolute;right:12px;top:110px;z-index:25}@keyframes fcl-sheet-in{from{opacity:0;visibility:hidden}to{opacity:1;visibility:visible}}@media(max-width:700px){.fcl-match-info{flex-wrap:wrap!important;justify-content:center!important;gap:3px 8px!important;font-size:8px!important;overflow:visible!important}.fcl-final-sheet{padding:4px}.fcl-final-inner{padding:7px;max-height:96dvh}.fcl-final-teams,.fcl-final-awards{gap:3px}.fcl-final-team table{font-size:9px}.fcl-final-team th{font-size:8px}.fcl-final-team td,.fcl-final-team th{padding:3px 2px}.fcl-final-team header{padding:4px;font-size:10px}.fcl-final-team header strong{font-size:17px}.fcl-final-meta{font-size:9px}.fcl-final-awards b{font-size:11px}.fcl-final-awards small{font-size:8px}.fcl-final-head{font-size:9px}.fcl-toss{inset:15% 5% 32%;gap:2px}.fcl-toss strong{font-size:13px}}@media(prefers-reduced-motion:reduce){.fcl-coin,.fcl-coin-flight,.fcl-final-sheet{animation:none!important}}
        .fcl-final-actions{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}.fcl-final-actions button:first-child{background:#087e72;border-color:#65e8cd;font-weight:800}.fcl-final-info{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin:10px 0}.fcl-final-info>div{background:#102e49;border:1px solid #345b76;border-radius:5px;padding:7px;min-width:0;overflow-wrap:anywhere}.fcl-final-info small{display:block;color:#9feaff;font-size:10px}.fcl-final-info b{display:block;color:#fff;font-size:12px;margin-top:3px}.fcl-final-inner{overflow-x:hidden}.fcl-final-team table{table-layout:fixed}.fcl-final-team th:first-child{width:44%}.fcl-final-team td,.fcl-final-team th{overflow-wrap:anywhere}.fcl-final-head>span{min-width:0}.fcl-final-team header b{overflow-wrap:anywhere}.fcl-final-team header strong{overflow-wrap:anywhere}@media(max-width:700px){.fcl-final-info>div{padding:4px}.fcl-final-info small{font-size:8px}.fcl-final-info b{font-size:10px}.fcl-final-actions button{font-size:9px;padding:5px}.fcl-final-team table{font-size:9px}.fcl-final-team th{font-size:7px}.fcl-final-team th:first-child{width:44%}.fcl-final-team td,.fcl-final-team th{padding:3px 1px}.fcl-final-sheet{padding:4px;overflow:hidden}.fcl-final-inner{width:100%;max-width:100%;max-height:calc(100dvh - 12px)}}

        .fcl-final-sheet{--fg:#f4faff;--muted:#a9e9ff;--accent:#ffe18b;--surface:rgba(5,24,45,.79);--sub:#153d59;--border:#4a7591;--veil:rgba(0,13,32,.40);color:var(--fg)}
        .fcl-final-light{--fg:#142e45;--muted:#075779;--accent:#805000;--surface:rgba(247,251,255,.86);--sub:#d3e8f5;--border:#a9c4d8;--veil:rgba(245,250,255,.62)}
        .fcl-final-inner{background:linear-gradient(var(--veil),var(--veil)),url('/fcl-summary-stadium.webp') center/cover no-repeat;color:var(--fg);padding:9px;border-color:var(--border)}
        .fcl-final-head,.fcl-final-result,.fcl-final-awards b{color:var(--accent)}.fcl-final-head>span{flex:1}.fcl-final-inner h2{margin:5px 0;font-size:clamp(24px,3.2vw,40px);line-height:1.05;text-shadow:0 2px 10px #0004}.fcl-final-info{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin:5px 0}.fcl-final-info>div,.fcl-final-team,.fcl-final-awards>div,.fcl-fow section{background:var(--surface);border-color:var(--border);color:var(--fg);padding:3px}.fcl-final-team{padding:0}.fcl-final-info b,.fcl-final-team table,.fcl-final-awards span{color:var(--fg)}.fcl-final-info small,.fcl-final-team th,.fcl-final-awards small,.fcl-final-meta,.fcl-fow b{color:var(--muted)}.fcl-final-team h4,.fcl-fow h4{background:var(--sub);color:var(--muted);padding:3px;margin:0;font-size:10px}.fcl-final-team header{color:white;padding:4px;gap:1px}.fcl-final-team td,.fcl-final-team th{padding:2px 3px;border-color:var(--border)}.fcl-final-teams,.fcl-final-awards{gap:5px}.fcl-final-result{padding:5px}.fcl-final-awards>div{gap:1px}.fcl-final-meta{margin:3px 0}.fcl-fow{margin-top:5px}.fcl-fow>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.fcl-fow section{min-width:0;border:1px solid var(--border);border-radius:4px;text-align:center;font-size:11px;overflow-wrap:anywhere}.fcl-fow p{margin:3px 0;line-height:1.3}.fcl-fow-list{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:4px}.fcl-fow-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px 4px 4px;border:1px solid var(--wicket-tone);border-radius:999px;background:color-mix(in srgb,var(--surface) 78%, black 10%);font-weight:800;box-shadow:inset 0 0 0 1px #ffffff10}.fcl-fow-chip i{display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:24px;padding:0 6px;border-radius:999px;background:var(--wicket-tone);color:#fff;font-style:normal;font-size:10px;letter-spacing:.04em}.fcl-fow-chip span{color:var(--fg);font-size:11px;line-height:1}.fcl-fow-chip small{display:inline-flex;align-items:center;padding:2px 6px;border-radius:999px;background:#ffffff12;color:var(--muted);font-size:10px;line-height:1}.fcl-final-actions button{background:var(--sub);color:var(--fg);border-color:var(--border)}.fcl-final-actions button:nth-child(2){background:#087e72;color:white}.fcl-final-actions button:first-child{background:var(--sub);color:var(--fg);border-color:var(--border)}
        @media(max-width:700px){.fcl-final-inner{padding:5px}.fcl-final-info{gap:2px}.fcl-final-info>div{padding:3px}.fcl-final-info b{font-size:9px;margin-top:1px}.fcl-final-info small{font-size:7px}.fcl-final-team td,.fcl-final-team th{padding:2px 1px}.fcl-final-head{flex-wrap:wrap}.fcl-final-actions{gap:3px}.fcl-fow section{font-size:9px}.fcl-fow-list{gap:4px}.fcl-fow-chip{padding:3px 6px 3px 3px;gap:4px}.fcl-fow-chip i{min-width:24px;height:20px;font-size:9px}.fcl-fow-chip span{font-size:9px}.fcl-fow-chip small{font-size:8px;padding:1px 5px}.fcl-final-result{font-size:12px}.fcl-final-team header{padding:3px}}

        .fcl-final-inner{background-position:center,center; background-size:cover; border-color:#bda05b;box-shadow:0 12px 50px #0008,0 0 20px #2dbdff30}
        .fcl-final-brand{display:flex;align-items:center;gap:12px;line-height:1.05}.fcl-final-brand img{width:56px;height:56px;object-fit:contain;filter:drop-shadow(0 0 10px #49e8ff55)}.fcl-final-brand em{display:block;font-style:normal;font-size:clamp(10px,1.05vw,14px);color:var(--muted);letter-spacing:.09em;margin-top:4px}
        .fcl-final-inner h2{font-weight:900;background:var(--surface);border-radius:5px;padding:4px;color:var(--fg)}
        .fcl-final-info .fcl-final-wide{grid-column:1/-1;display:flex;align-items:baseline;gap:8px}.fcl-final-wide small{flex-shrink:0}.fcl-final-wide b{margin:0}
        .fcl-final-team td{font-weight:600}.fcl-final-team tbody tr:nth-child(even){background:#6bb5e412}.fcl-final-team header b,.fcl-final-team header strong,.fcl-final-team header small{color:#fff}
        .fcl-final-result{background:var(--surface);border-radius:5px;margin:4px 0}.fcl-final-awards>div{position:relative;overflow:hidden}.fcl-final-awards>div:first-child{border-color:#d3ab4d;box-shadow:inset 0 0 14px #dcb44b20,0 0 10px #dcb44b24;background:linear-gradient(180deg,color-mix(in srgb,var(--surface) 86%, #c28d12 14%),color-mix(in srgb,var(--surface) 96%, #000 4%))}.fcl-final-awards>div:last-child{border-color:#34c7de;box-shadow:inset 0 0 14px #2cd9ff20,0 0 10px #2cd9ff22;background:linear-gradient(180deg,color-mix(in srgb,var(--surface) 86%, #08789c 14%),color-mix(in srgb,var(--surface) 96%, #000 4%))}.fcl-final-awards>div:first-child small{color:#ffe6a1}.fcl-final-awards>div:last-child small{color:#b9f3ff}.fcl-final-awards>div:first-child b{color:#ffd166}.fcl-final-awards>div:last-child b{color:#59e6ff}.fcl-final-awards>div:first-child span{color:color-mix(in srgb,var(--fg) 85%, #d3ab4d 15%)}.fcl-final-awards>div:last-child span{color:color-mix(in srgb,var(--fg) 85%, #34c7de 15%)}.fcl-final-awards>div:first-child small::before{content:'★ ';color:#ffd166}.fcl-final-awards>div:last-child small::before{content:'✦ ';color:#59e6ff}
        .fcl-final-meta{background:var(--surface);border-radius:3px}.fcl-final-light .fcl-final-team tbody tr:nth-child(even){background:#1855800c}
        @media(max-width:700px){.fcl-final-brand img{width:34px;height:34px}.fcl-final-brand em{font-size:8px}.fcl-final-wide{gap:4px!important}.fcl-final-actions button{padding:4px;font-size:9px}.fcl-final-hero{padding:8px 6px 7px}.fcl-final-ribbon{padding:3px 12px;font-size:9px}.fcl-special-title{font-size:clamp(14px,4.2vw,20px);margin:6px 0 4px}.fcl-final-inner h2{font-size:clamp(18px,6vw,28px)}}
        .fcl-toss{inset:12% 5% 24%;background:linear-gradient(145deg,#101b2eee,#071225f5);border-color:#aebac9;gap:5px}.fcl-toss p{margin:0;max-width:600px;font-size:clamp(10px,1.4vw,17px);line-height:1.35;color:#eef4ff}.fcl-toss em{font-style:normal;color:#b8d9f1}.fcl-coin-flight{animation:fcl-flight 2.6s ease-in-out both}.fcl-coin{width:clamp(60px,12vw,140px);animation:fcl-flip 2.6s ease-in-out both}.fcl-silver-face{position:absolute;inset:0;backface-visibility:hidden;border-radius:50%;box-shadow:0 3px 0 #69737e,0 5px 0 #45515d}.fcl-silver-face+ .fcl-silver-face{transform:rotateY(180deg)}.fcl-silver-face svg{width:100%;height:100%;display:block}@keyframes fcl-flight{0%,100%{transform:translateY(0)}42%{transform:translateY(-18%)}}@keyframes fcl-flip{0%{transform:rotateY(0) rotateZ(0)}100%{transform:rotateY(1440deg) rotateZ(0)}}
        .fcl-end-button{background:#a92b3e!important;color:#fff!important;border-color:#ef8291!important}.fcl-final-instant{animation-delay:0s!important}.fcl-compare{margin-top:6px}.fcl-compare h3 span{font-size:9px}.fcl-compare-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:5px}.fcl-compare-grid>div{text-align:center;min-width:0;border:1px solid #7799b566;border-radius:5px;padding:4px}.fcl-compare-grid small{display:block;font-size:10px;overflow-wrap:anywhere}.fcl-compare-grid b{font-size:22px;display:block}.fcl-compare p{text-align:center;margin:0;padding:5px;font-size:11px;font-weight:800}.fcl-ahead{background:#124d39;color:#baffd9}.fcl-behind{background:#702638;color:#ffe1e6}.fcl-final-bottom{display:grid;grid-template-columns:1fr 1fr;gap:5px;align-items:stretch}.fcl-final-bottom .fcl-final-awards{grid-template-columns:1fr;gap:3px}.fcl-final-chart{min-width:0;background:var(--surface);border:1px solid var(--border);border-radius:5px;color:var(--fg);padding:3px}.fcl-final-chart h4{margin:0;font-size:10px;color:var(--muted);text-align:center}.fcl-final-chart svg{width:100%;height:clamp(65px,10vw,110px);display:block}.fcl-final-chart p{margin:0;font-size:9px;text-align:center;overflow-wrap:anywhere}.fcl-final-bottom .fcl-final-awards>div{padding:3px}.fcl-final-bottom .fcl-final-awards b{font-size:clamp(11px,1.4vw,17px)}
        .fcl-final-info>div small,.fcl-fow h4,.fcl-final-chart h4,.fcl-final-awards small{font-weight:900;letter-spacing:.05em;text-transform:uppercase}
        .fcl-final-info .fcl-final-wide{background:linear-gradient(135deg,var(--surface),color-mix(in srgb, var(--sub) 65%, transparent));border-color:#d7bb6b;box-shadow:inset 0 0 0 1px #d7bb6b33}
        .fcl-final-info .fcl-final-wide small,.fcl-fow h4,.fcl-final-chart h4,.fcl-final-awards small{display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;border-radius:999px;background:var(--sub);border:1px solid var(--border);box-shadow:0 0 0 1px #ffffff10 inset}
        .fcl-fow h4,.fcl-final-chart h4{gap:6px}.fcl-fow h4::before{content:'✦';color:var(--accent)}.fcl-final-chart h4::before{content:'📈';font-size:.9em}.fcl-final-awards small::before{margin-right:4px}.fcl-final-awards>div:first-child small::before{content:'🏆';}.fcl-final-awards>div:last-child small::before{content:'⭐';}
        .fcl-final-result{text-shadow:0 2px 10px #0005}.fcl-final-team header strong{line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900}.fcl-final-team header b{line-height:1.05;display:block;font-weight:900}.fcl-final-info b{font-weight:800}.fcl-final-light .fcl-final-info .fcl-final-wide{background:linear-gradient(135deg,rgba(255,255,255,.92),rgba(220,235,247,.92))}
        @media(max-width:700px){.fcl-compare{order:0!important}.fcl-toss{inset:2% 3% 29%;gap:2px;padding:3px}.fcl-coin{width:clamp(38px,15vw,65px)}.fcl-toss p{font-size:9px;line-height:1.2}.fcl-toss strong{font-size:12px}.fcl-toss small{font-size:8px}.fcl-compare-grid b{font-size:17px}.fcl-compare-grid small,.fcl-compare p{font-size:9px}.fcl-final-chart h4,.fcl-final-chart p{font-size:7px}.fcl-final-chart svg{height:68px}.fcl-final-bottom .fcl-final-awards small{font-size:7px}.fcl-final-bottom .fcl-final-awards span{font-size:9px}.fcl-final-team header strong{white-space:normal}.fcl-final-info .fcl-final-wide small,.fcl-fow h4,.fcl-final-chart h4,.fcl-final-awards small{padding:1px 6px}}

        .fcl-toss{inset:6% 4% 10%;gap:5px;background:radial-gradient(ellipse at 50% 42%,#32465eec,#081321f5 72%)}
        .fcl-toss-kicker{color:#e4eefb;border:1px solid #aebdce80;padding:3px 10px;border-radius:20px;letter-spacing:.08em}
        .fcl-toss .fcl-coin{width:clamp(65px,15vw,155px);filter:drop-shadow(0 0 16px #c9e5ff80)}
        .fcl-still,.fcl-still .fcl-coin{animation:none!important}.fcl-still .fcl-land-tails{transform:rotateY(180deg)}
        .fcl-flipping .fcl-land-tails{animation-name:fcl-flip-tails}@keyframes fcl-flip-tails{from{transform:rotateY(0)}to{transform:rotateY(1620deg)}}
        .fcl-toss-result{border:1px solid #f5d27b;border-radius:7px;background:#071b31dd;padding:4px 12px;max-width:95%}.fcl-toss-result strong{font-size:clamp(11px,1.8vw,23px)}
        .fcl-opening-5,.fcl-opening-6{z-index:8;bottom:20%}.fcl-opening-5 .fcl-coin{width:clamp(40px,9vw,100px)}
        .fcl-export-live{display:inline-flex;align-items:center;background:#9c243d;color:#fff;border:1px solid #e9788b;border-radius:5px;padding:4px 7px;font-size:10px;font-weight:900;white-space:nowrap}
        @media(max-width:700px){.fcl-toss{inset:2% 3% 5%;gap:2px}.fcl-toss .fcl-coin{width:clamp(42px,18vw,78px)}.fcl-opening-5,.fcl-opening-6{bottom:25%}.fcl-opening-5 .fcl-coin{width:42px}.fcl-toss-result{padding:2px 4px}.fcl-toss-result p{font-size:8px}.fcl-export-live{font-size:8px}}

        .fcl-opening-1{background:linear-gradient(125deg,#03152b9c,#13629855,#04172bbd);backdrop-filter:blur(9px);border-color:#a9edff;inset:6% 4% 8%;box-shadow:inset 0 0 30px #36ddff22,0 0 25px #0009}.v8-opening{width:96%;display:flex;flex-direction:column;align-items:center;gap:7px;position:relative;animation:v8-reveal .8s cubic-bezier(.2,.8,.2,1) both}.v8-opening img{width:clamp(27px,5vw,66px);height:auto;filter:drop-shadow(0 0 12px #45dfff);animation:v8-reveal .65s both}.v8-opening>small{color:#e9faff;text-transform:uppercase}.v8-faceoff{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;width:100%;gap:5px}.v8-faceoff b{padding:8px 5px;background:linear-gradient(110deg,#07356c,#079dc8);border:1px solid #7ae8ff;clip-path:polygon(4% 0,100% 0,96% 100%,0 100%);font-size:clamp(12px,2vw,30px);overflow-wrap:anywhere;animation:v8-left .8s .3s both}.v8-faceoff b:last-child{background:linear-gradient(110deg,#6e1e3a,#d03e42);border-color:#ffb5b5;animation:v8-right .8s .3s both}.v8-faceoff em{color:#ffe08b;font-weight:900;animation:v8-reveal .5s .7s both}.v8-meta{background:#07192dcc;border:1px solid #76dfff80;padding:5px 12px;border-radius:4px;font-size:clamp(9px,1.2vw,15px);color:#ffe49b;font-weight:800}.v8-opening::after{content:none}.v8-celebration{position:absolute;inset:12% 8% 25%;z-index:9;display:flex;align-items:center;justify-content:center;gap:12px;padding:10px;background:linear-gradient(125deg,#051a32ee,#135477d9);border:1px solid #ffe08b;border-radius:10px;color:white;box-shadow:0 0 30px #ffd65a55;animation:v8-reveal .45s both;overflow:hidden}.v8-celebration img{height:90%;max-width:34%;object-fit:contain;border-radius:6px;filter:drop-shadow(0 0 10px #4ddaff)}.v8-celebration>div{min-width:0;display:grid;gap:3px}.v8-celebration strong{font-size:clamp(14px,2.4vw,32px);color:#ffe08b}.v8-celebration b{font-size:clamp(12px,1.8vw,25px);overflow-wrap:anywhere}.v8-celebration em{color:#6deaff;font-weight:900;font-style:normal}.v8-celebration p{margin:0;font-size:clamp(9px,1vw,14px)}.v8-celebration small{font-size:9px}.v8-pressure{position:absolute;z-index:6;top:22%;left:10%;right:10%;padding:5px;background:#4e260be8;border:1px solid #ffcf65;color:#fff1b6;text-align:center;font-size:clamp(9px,1vw,14px);font-weight:bold;border-radius:5px}.v8-fireworks{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}.v8-fireworks i{position:absolute;width:5px;height:5px;border-radius:50%;box-shadow:0 0 10px 3px currentColor;animation:v8-fire 1.7s ease-out infinite}.fcl-final-teams{grid-template-columns:1fr!important}.fcl-final-team header{flex-direction:row;justify-content:space-between;align-items:center;padding:5px 10px;gap:5px}.fcl-final-team header b,.fcl-final-team header strong{font-size:clamp(11px,1.7vw,21px)!important;white-space:normal;overflow-wrap:anywhere}.v8-innings-tables{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5px}.v8-innings-tables>div{min-width:0}.fcl-final-team table{table-layout:fixed}.fcl-final-team th:first-child,.fcl-final-team td:first-child{width:53%}.fcl-final-team h4{overflow-wrap:anywhere}.fcl-final-hero{border:1px solid var(--border);background:var(--surface);padding:6px;text-align:center;border-radius:6px}.fcl-final-ribbon{display:inline-block;background:linear-gradient(90deg,#07558d,#087eaa);color:#fff;padding:3px 15px;border-inline:3px solid #37ddff;font-weight:900;font-style:italic;font-size:11px}.fcl-final-hero h2{font-size:clamp(14px,2vw,24px)}
        @keyframes v8-reveal{from{opacity:0;transform:scale(.88) translateY(9px);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}@keyframes v8-left{from{opacity:0;transform:translateX(-70px);filter:blur(7px)}to{opacity:1;transform:none;filter:none}}@keyframes v8-right{from{opacity:0;transform:translateX(70px);filter:blur(7px)}to{opacity:1;transform:none;filter:none}}@keyframes v8-sweep{from{background-position:100% 0}to{background-position:-100% 0}} .v8-fire-center{position:absolute;width:0;height:0}.v8-fireworks i{left:0;top:0;width:3px;height:3px;transform-origin:0 0;animation:v8-fire 1.8s ease-out infinite}.v8-fireworks i::after{content:'';position:absolute;width:26px;height:2px;background:linear-gradient(90deg,transparent,currentColor);right:-30px;top:0;animation:v8-spark 1.8s ease-out infinite}@keyframes v8-spark{from{translate:0 0}to{translate:clamp(18px,5vw,65px) 0}}@keyframes v8-fire{0%{opacity:0;scale:.1;translate:0 0}20%{opacity:1}65%{opacity:.9;scale:1.5}100%{opacity:0;scale:2.4}}@media(max-width:700px){.v8-opening{gap:3px}.v8-opening p{font-size:8px}.v8-faceoff b{padding:4px 2px}.v8-meta{padding:2px 4px}.v8-celebration{inset:12% 4% 25%;gap:5px;padding:4px}.v8-celebration p{font-size:8px}.v8-innings-tables{gap:2px}.fcl-final-team th:first-child,.fcl-final-team td:first-child{width:48%}}@media(prefers-reduced-motion:reduce){.v8-opening,.v8-opening *, .v8-fireworks i,.v8-celebration{animation:none!important}.v8-fireworks{display:none}}

        .fcl-toss .fcl-coin-flight{perspective:650px;flex-shrink:0;filter:drop-shadow(0 0 10px #b9e8ff88)}
        .fcl-toss .fcl-coin{width:clamp(70px,13vw,145px);filter:none!important;transform-style:preserve-3d;will-change:transform;aspect-ratio:1}
        .fcl-toss .fcl-silver-face{backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:translateZ(2px)}
        .fcl-toss .fcl-face-1{transform:rotateY(180deg) translateZ(2px)}
        .fcl-toss .fcl-flipping{animation:v81-flight 3.2s ease-in-out both}
        .fcl-toss .fcl-flipping .fcl-coin{animation:v81-heads 3.2s ease-in-out both}
        .fcl-toss .fcl-flipping .fcl-land-tails{animation-name:v81-tails}
        .fcl-toss .fcl-still .fcl-coin{transform:rotateY(0deg)}.fcl-toss .fcl-still .fcl-land-tails{transform:rotateY(180deg)}
        .fcl-toss .fcl-landed{animation:v81-land .75s cubic-bezier(.2,.7,.2,1) both!important;filter:drop-shadow(0 0 18px #e5f4ff) drop-shadow(0 0 28px #56cfff)}
        .fcl-opening-4{justify-content:flex-end;padding-bottom:12px}.fcl-opening-4 .fcl-coin-flight{margin-top:8px}
        .fcl-opening-5 .fcl-coin{width:clamp(62px,11vw,115px)}
        @keyframes v81-flight{0%,100%{transform:translateY(0)}45%{transform:translateY(-45%) scale(.9)}85%{transform:translateY(-8%)}}
        @keyframes v81-heads{0%{transform:rotateY(0) rotateZ(0)}80%{transform:rotateY(1260deg) rotateZ(10deg)}100%{transform:rotateY(1440deg) rotateZ(0)}}
        @keyframes v81-tails{0%{transform:rotateY(0) rotateZ(0)}80%{transform:rotateY(1440deg) rotateZ(-10deg)}100%{transform:rotateY(1620deg) rotateZ(0)}}
        @keyframes v81-land{from{transform:scale(.84)}to{transform:scale(1.08)}}
        .v81-moment-photo{width:48px;height:48px;object-fit:cover;border-radius:5px;border:1px solid #56cfff}.fcl-final-brand{display:flex;align-items:center;gap:12px;font-size:clamp(18px,2.25vw,30px);font-style:italic;font-weight:900;letter-spacing:.03em;color:#f7feff;text-shadow:0 2px 10px #02253d,0 0 14px #1fdcff66}.fcl-final-brand img{width:56px;height:56px;filter:drop-shadow(0 0 10px #49e8ff55)}.fcl-final-brand span{display:flex;flex-direction:column;line-height:1.02}.fcl-final-brand em{font-style:normal;font-size:clamp(10px,1.05vw,14px);letter-spacing:.09em;color:#bfe9ff;text-shadow:none}.fcl-final-hero{padding:6px 4px 4px}.fcl-special-title{background:linear-gradient(135deg,color-mix(in srgb,var(--sub) 72%, transparent),transparent);font-size:clamp(18px,2.3vw,30px);font-weight:900;line-height:1.05;color:var(--accent);text-shadow:0 2px 10px #0004;border-radius:999px;padding:6px 14px;display:inline-flex;justify-content:center;align-items:center;margin:4px auto 6px;min-width:min(86%,560px);border:1px solid color-mix(in srgb,var(--accent) 35%, var(--border));box-shadow:inset 0 0 0 1px #ffffff10}.fcl-final-wide b{font-size:clamp(12px,1.65vw,18px);color:var(--accent)}.fcl-final-bottom .fcl-final-awards b{font-size:clamp(14px,2vw,24px)}.fcl-final-bottom .fcl-final-awards small{font-size:clamp(10px,1.2vw,15px)}
        @media(max-width:700px){.fcl-toss .fcl-coin{width:clamp(42px,15vw,75px)}.fcl-opening-5 .fcl-coin{width:clamp(38px,12vw,58px)}.fcl-final-brand img{width:34px;height:34px}.fcl-final-brand{font-size:15px}}
        @media(prefers-reduced-motion:reduce){.fcl-toss .fcl-coin-flight,.fcl-toss .fcl-coin{animation:none!important}.fcl-toss .fcl-land-tails{transform:rotateY(180deg)!important}}
      
        .v84-headline,.v84-detail,.v84-telemetry,.v84-humor,.v84-verdict,.v84-verdict strong,.v84-verdict span{display:block;margin-top:4px}.v84-headline{color:#8eeaff;font-weight:900}.v84-wicket{color:#ff6577}.v84-telemetry{color:#5eeaff;font-size:1.08em;font-weight:900}.v84-speed{color:#ffad72}.v84-humor,.v84-verdict{padding:6px 8px;border-radius:5px;border-left:3px solid #ffcc66;background:#3b2c17;color:#ffe19a;font-weight:700;line-height:1.45}.v84-verdict{border-color:#bd91ff;background:#302044;color:#e2caff}.v84-verdict.v84-good{border-color:#4ed8ad;background:#123c45;color:#a1f6d6}.v84-verdict.v84-support{border-color:#85b8dc;background:#183650;color:#d2eaff}
        .v84-light .v84-headline{color:#075779}.v84-light .v84-wicket{color:#b91c35}.v84-light .v84-telemetry{color:#006b87}.v84-light .v84-speed{color:#9a4311}.v84-light .v84-humor{background:#fff4db;color:#805000;border-color:#b66b08}.v84-light .v84-verdict{background:#f0e7ff;color:#59308b;border-color:#8c5dc2}.v84-light .v84-verdict.v84-good{background:#e1f5ee;color:#075e50}.v84-light .v84-verdict.v84-support{background:#e6f0f8;color:#244e71}
        .fcl-inline-fow{padding:3px 5px 6px}.fcl-inline-fow>.fcl-fow-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:4px}.fcl-inline-fow .fcl-fow-chip{display:flex;flex-direction:column;gap:3px;border-radius:8px;padding:5px 3px;text-align:center;background:var(--surface);min-width:0}.fcl-inline-fow .fcl-fow-chip span{color:var(--accent);font-weight:900;font-size:12px}.fcl-inline-fow .fcl-fow-chip strong{font-size:11px;color:var(--fg);overflow-wrap:anywhere}.fcl-target-band{text-align:center;color:var(--accent);font-weight:900;padding:4px;border-top:1px solid var(--border)}.fcl-validation{font-size:11px;color:var(--fg);border:1px solid #d29b28;padding:5px}
        .fcl-final-light .fcl-final-brand{color:#083e65;text-shadow:none}.fcl-final-light .fcl-final-brand em{color:#075779}.fcl-fow-chip i{color:#102438}.v8-celebration{background:linear-gradient(125deg,#071a31,#123d56)!important}

.fcl-final-light .fcl-final-awards>div:first-child{background:linear-gradient(145deg,#fff8e7,#f9e8bd);border-color:#b78526;box-shadow:none}.fcl-final-light .fcl-final-awards>div:first-child small{background:#f0d58e;border-color:#b78526;color:#563700;text-shadow:none}.fcl-final-light .fcl-final-awards>div:first-child small::before{color:#563700}.fcl-final-light .fcl-final-awards>div:first-child b{color:#754500;text-shadow:none}.fcl-final-light .fcl-final-awards>div:first-child span{color:#53452c}
.fcl-final-light .fcl-final-awards>div:last-child{background:linear-gradient(145deg,#effbff,#d5eff7);border-color:#2189a8;box-shadow:none}.fcl-final-light .fcl-final-awards>div:last-child small{background:#bce5f2;border-color:#2189a8;color:#08465d;text-shadow:none}.fcl-final-light .fcl-final-awards>div:last-child small::before{color:#08465d}.fcl-final-light .fcl-final-awards>div:last-child b{color:#075b78;text-shadow:none}.fcl-final-light .fcl-final-awards>div:last-child span{color:#284e60}
.fcl-final-dark .fcl-final-awards>div:first-child{background:linear-gradient(145deg,#302719,#151e2c);border-color:#cda64c;box-shadow:none}.fcl-final-dark .fcl-final-awards>div:first-child small{background:#59421f;border-color:#cda64c;color:#fff0bc;text-shadow:none}.fcl-final-dark .fcl-final-awards>div:first-child small::before{color:#fff0bc}.fcl-final-dark .fcl-final-awards>div:first-child b{color:#ffda75;text-shadow:none}.fcl-final-dark .fcl-final-awards>div:first-child span{color:#f2e4c5}
.fcl-final-dark .fcl-final-awards>div:last-child{background:linear-gradient(145deg,#103446,#0a2137);border-color:#37b9da;box-shadow:none}.fcl-final-dark .fcl-final-awards>div:last-child small{background:#164d65;border-color:#37b9da;color:#d2f7ff;text-shadow:none}.fcl-final-dark .fcl-final-awards>div:last-child small::before{color:#d2f7ff}.fcl-final-dark .fcl-final-awards>div:last-child b{color:#75e7ff;text-shadow:none}.fcl-final-dark .fcl-final-awards>div:last-child span{color:#c6e8f2}

/* Premium final scorecard: scoped to the report only. */
.fcl-final-sheet .fcl-final-inner{padding:18px; border:1px solid #46cfff; border-radius:18px; box-shadow:0 0 24px #31caff66,0 18px 55px #0008;background:radial-gradient(ellipse at 0 0,#126cba66,transparent 50%),radial-gradient(ellipse at 100% 100%,#0c786544,transparent 48%),linear-gradient(var(--veil),var(--veil)),url('/fcl-summary-stadium.webp') center/cover;}
.fcl-final-dark{--surface:#081f3c;--sub:#123d62;--border:#3783ac;--veil:#041328d9}.fcl-final-light{--surface:#f5faff;--sub:#dcecf8;--border:#8bbbd7;--veil:#e0eef9d9}
.fcl-final-sheet .fcl-final-head{padding:10px 14px;border-radius:10px;background:linear-gradient(125deg,#041b36,#10557c);border:1px solid #42c8e9;box-shadow:inset 0 1px 1px #99efff99;color:white}.fcl-final-sheet .fcl-final-brand,.fcl-final-sheet .fcl-final-brand em{color:#d8f7ff}.fcl-final-sheet .fcl-final-inner h2{padding:12px 16px;line-height:1.25;overflow-wrap:anywhere;text-shadow:none}.fcl-final-sheet .fcl-final-info{gap:7px;margin:8px 0}.fcl-final-sheet .fcl-final-info>div{padding:9px 12px;border-radius:8px;min-width:0;overflow-wrap:anywhere}.fcl-final-sheet .fcl-final-wide{align-items:center;flex-wrap:wrap}.fcl-final-sheet .fcl-final-wide small{white-space:nowrap}.fcl-pp-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:6px;flex:1;min-width:0}.fcl-pp-cards>span{padding:7px 9px;border:1px solid #39b9dd;border-radius:8px;text-align:center;background:var(--surface);display:grid;gap:3px}.fcl-pp-cards>span:nth-child(even){border-color:#d2aa50}.fcl-final-sheet .fcl-pp-cards small{background:none;border:0;box-shadow:none;padding:0;color:var(--accent)}
.fcl-final-sheet .fcl-final-teams{gap:10px}.fcl-final-sheet .fcl-final-team{border-radius:12px;box-shadow:0 0 9px #37bbec38;overflow:hidden}.fcl-final-sheet .fcl-final-team header{padding:12px 16px;gap:10px;box-shadow:inset 0 1px 2px #c9f7ff99,0 3px 8px #00172c55}.fcl-final-sheet .fcl-final-team header b,.fcl-final-sheet .fcl-final-team header strong{line-height:1.25;overflow-wrap:anywhere;white-space:normal;text-overflow:clip}.fcl-final-sheet .v8-innings-tables{gap:8px;padding:7px}.fcl-final-sheet .v8-innings-tables>div{min-width:0}.fcl-final-sheet .fcl-final-team h4{padding:7px 9px;border-radius:5px;font-size:11px;line-height:1.3}.fcl-final-sheet .fcl-final-team td,.fcl-final-sheet .fcl-final-team th{padding:5px 8px;line-height:1.3;white-space:normal;overflow-wrap:anywhere}.fcl-final-sheet .fcl-final-team td:first-child span{font-size:.83em;line-height:1.35;color:var(--muted)}.fcl-innings-highlights{margin-top:9px;border:1px solid var(--border);border-radius:8px;padding:6px;background:var(--surface)}.fcl-innings-highlights>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:8px 3px}.fcl-innings-highlights span{text-align:center;min-width:0}.fcl-innings-highlights small{display:block;color:var(--muted);font-size:9px}.fcl-innings-highlights b{display:block;font-size:17px;color:var(--accent);margin-top:4px}
.fcl-final-sheet .fcl-inline-fow{padding:7px 9px 10px}.fcl-final-sheet .fcl-fow-chip{padding:8px 6px;line-height:1.25;box-shadow:inset 0 1px 1px #ffffff44,0 0 5px #41cfff33}.fcl-final-sheet .fcl-fow-chip span{font-size:14px;line-height:1.25}.fcl-final-sheet .fcl-target-band{margin:4px auto 9px;width:fit-content;padding:8px 24px;border:1px solid #45cfee;border-radius:999px;background:var(--surface);box-shadow:0 0 10px #35c9ea55}.fcl-final-sheet .fcl-final-result{padding:12px 16px;line-height:1.3;border:1px solid #d9b34f;border-radius:9px;background:linear-gradient(110deg,var(--surface),var(--sub),var(--surface));box-shadow:0 0 10px #dcb44b44;text-shadow:none}.fcl-final-sheet .fcl-final-chart{padding:9px;border-radius:10px;box-shadow:0 0 9px #2ac9ef33}.fcl-final-sheet .fcl-final-bottom{gap:8px}.fcl-final-sheet .fcl-final-bottom .fcl-final-awards>div{padding:9px 12px;border-radius:10px;box-shadow:inset 0 1px 2px #ffffff66,0 0 9px #3dcaff33}.fcl-final-sheet .fcl-final-awards small{padding:5px 10px;line-height:1.3}.fcl-final-sheet .fcl-final-awards b{padding:3px 0;line-height:1.25;overflow-wrap:anywhere}.fcl-final-sheet .fcl-premium-footer{padding:10px 14px;margin:7px 0 0;border:1px solid var(--border);border-radius:8px;text-align:center;font-size:13px;font-weight:900;letter-spacing:.05em}.fcl-dismissal-note{font-size:10px;line-height:1.4;text-align:center;color:var(--fg);margin:8px 5px}
@media(max-width:700px){.fcl-final-sheet .fcl-final-inner{padding:9px}.fcl-final-sheet .fcl-final-info>div{padding:6px 8px}.fcl-final-sheet .fcl-final-team header{padding:8px 9px}.fcl-final-sheet .v8-innings-tables{padding:4px;gap:4px}.fcl-final-sheet .fcl-final-team td,.fcl-final-sheet .fcl-final-team th{padding:4px 3px}.fcl-final-sheet .fcl-final-team h4{padding:5px;font-size:9px}.fcl-final-sheet .fcl-final-bottom .fcl-final-awards>div{padding:6px}.fcl-final-sheet .fcl-final-awards small{padding:4px}.fcl-final-sheet .fcl-final-head{padding:7px}.fcl-final-sheet .fcl-final-info{gap:4px}.fcl-pp-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.fcl-final-sheet .fcl-final-inner h2{padding:8px}.fcl-final-sheet .fcl-fow-chip{padding:6px 4px}}

/* ===== PREMIUM v11 · final scorecard sheet & reopen button (presentation only) ===== */
.fcl-final-sheet{background:radial-gradient(900px 520px at 14% 0,rgba(46,230,255,.18),transparent 60%),radial-gradient(800px 520px at 100% 100%,rgba(157,130,255,.16),transparent 60%),rgba(1,8,20,.9);backdrop-filter:blur(14px) saturate(1.2);padding:clamp(8px,2vh,24px);font-family:var(--f-ui,"Inter","Segoe UI","Noto Sans Bengali","Hind Siliguri",system-ui,sans-serif)}
.fcl-final-sheet .fcl-final-inner{width:min(100%,1180px);max-height:calc(94dvh / var(--tv,1));border-radius:26px;border:1px solid rgba(120,225,255,.55);box-shadow:0 50px 120px -30px #000,0 0 80px -24px rgba(46,230,255,.55),inset 0 1px 0 rgba(255,255,255,.16);animation:fclSheetPop .8s cubic-bezier(.22,1,.36,1) both;scrollbar-width:thin;scrollbar-color:rgba(120,225,255,.5) transparent}
@keyframes fclSheetPop{from{opacity:0;transform:translateY(30px) scale(.965)}to{opacity:1;transform:none}}
.fcl-final-sheet .fcl-final-head{border-radius:18px;padding:12px 18px;background:linear-gradient(120deg,rgba(3,18,40,.94),rgba(10,70,112,.9));border:1px solid rgba(120,225,255,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 14px 34px -16px #000}
.fcl-final-sheet .fcl-final-brand img{border-radius:50%;box-shadow:0 0 0 2px rgba(46,230,255,.6),0 0 24px rgba(46,230,255,.55)}
.fcl-final-sheet .fcl-final-actions{gap:8px}
.fcl-final-sheet .fcl-final-actions button{position:relative;overflow:hidden;min-height:38px;padding:8px 14px;border-radius:12px;font-size:12px;font-weight:800;letter-spacing:.02em;color:#fff;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.04));border:1px solid rgba(130,225,255,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.2);cursor:pointer;transition:transform .3s cubic-bezier(.22,1,.36,1),box-shadow .3s,border-color .3s}
.fcl-final-sheet .fcl-final-actions button:hover{transform:translateY(-2px);border-color:#2ee6ff;box-shadow:0 12px 26px -12px rgba(46,230,255,.8)}
.fcl-final-sheet .fcl-final-actions button:active{transform:scale(.95)}
.fcl-final-sheet .fcl-final-actions button:focus-visible{outline:3px solid #ffd166;outline-offset:2px}
.fcl-final-sheet .fcl-final-actions button:nth-child(3){background:linear-gradient(135deg,#8bfff0,#1fe0c9 50%,#08a9c4);color:#02222a;border-color:rgba(190,255,245,.8)}
.fcl-final-sheet .fcl-export-live{border-radius:999px;padding:6px 12px;letter-spacing:.08em;background:linear-gradient(180deg,rgba(130,18,46,.9),rgba(70,10,30,.95));border-color:rgba(255,96,122,.75)}
.fcl-final-sheet .fcl-final-inner h2{border-radius:18px;border:1px solid var(--border);letter-spacing:.01em}
.fcl-final-sheet .fcl-special-title{letter-spacing:.14em}
.fcl-final-sheet .fcl-final-info>div{border-radius:14px;transition:transform .3s cubic-bezier(.22,1,.36,1),border-color .3s}
.fcl-final-sheet .fcl-final-info>div:hover{transform:translateY(-2px);border-color:rgba(46,230,255,.6)}
.fcl-final-sheet .fcl-final-info small{letter-spacing:.1em;color:var(--muted)}
.fcl-final-sheet .fcl-final-team{border-radius:20px;box-shadow:0 24px 50px -26px #000,0 0 0 1px var(--border)}
.fcl-final-sheet .fcl-final-team table{font-variant-numeric:tabular-nums}
.fcl-final-sheet .fcl-final-team tbody tr{transition:background .25s}
.fcl-final-sheet .fcl-final-team tbody tr:hover{background:rgba(46,230,255,.10)}
.fcl-final-sheet .fcl-final-result{border-radius:18px;padding:14px 22px;text-align:center;font-size:clamp(17px,2vw,30px);font-weight:900;letter-spacing:.04em;color:#fff3c4;background:linear-gradient(120deg,rgba(54,36,4,.92),rgba(142,94,16,.92),rgba(54,36,4,.92));border:1px solid rgba(255,209,102,.75);box-shadow:0 0 44px -10px rgba(255,190,70,.65),inset 0 1px 0 rgba(255,240,190,.35);position:relative;overflow:hidden}
.fcl-final-sheet .fcl-final-result::after{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.3) 50%,transparent 62%);transform:translateX(-120%);animation:fclSheen 4.5s 1s ease-in-out infinite}
.fcl-final-light.fcl-final-sheet .fcl-final-result{color:#4d3000;background:linear-gradient(120deg,#fff3cc,#ffe193,#fff3cc);border-color:#c99524;box-shadow:0 14px 34px -16px rgba(180,120,10,.55)}
@keyframes fclSheen{0%,55%{transform:translateX(-120%)}85%,100%{transform:translateX(120%)}}
.fcl-final-sheet .fcl-final-awards>div{border-radius:18px}
.fcl-final-sheet .fcl-fow-chip{border-radius:12px}
.fcl-reopen{border-radius:999px;padding:12px 24px;font-weight:850;letter-spacing:.06em;color:#02222a;background:linear-gradient(135deg,#8bfff0,#1fe0c9 50%,#08a9c4);border:1px solid rgba(190,255,245,.8);box-shadow:0 16px 36px -12px rgba(31,224,201,.8);cursor:pointer;transition:transform .3s cubic-bezier(.22,1,.36,1),box-shadow .3s}
.fcl-reopen:hover{transform:translateY(-2px) scale(1.02)}
.fcl-reopen:active{transform:scale(.96)}
@media(max-width:700px){.fcl-final-sheet .fcl-final-inner{border-radius:16px}.fcl-final-sheet .fcl-final-head{border-radius:12px;padding:6px 8px}.fcl-final-sheet .fcl-final-actions button{min-height:28px;padding:4px 8px;font-size:9px;border-radius:8px}}
@media(prefers-reduced-motion:reduce){.fcl-final-sheet .fcl-final-inner,.fcl-final-sheet .fcl-final-result::after{animation:none!important}}
/* Shared PNG preview and export: preserve the exact 4:5 scorecard design. */
.fcl-final-sheet .fcl-shared-preview{display:block;width:100%;max-width:100%;height:auto;object-fit:contain;margin:8px auto 0;border-radius:10px}
.fcl-final-sheet .fcl-view-switcher{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;margin:8px 0 4px;padding:6px 10px;border-radius:12px;background:rgba(4,22,48,.78);border:1px solid rgba(90,200,255,.32)}
.fcl-final-sheet .fcl-view-label{font-size:10px;font-weight:900;letter-spacing:.1em;color:#9feaff;margin-right:4px}
.fcl-final-sheet .fcl-view-switcher button{padding:5px 11px;border-radius:999px;font-size:11px;font-weight:850;color:#d6f0ff;background:rgba(255,255,255,.08);border:1px solid rgba(130,225,255,.35);cursor:pointer;transition:all .2s ease}
.fcl-final-sheet .fcl-view-switcher button:hover{border-color:#2ee6ff;color:#fff}
.fcl-final-sheet .fcl-view-switcher button.fcl-view-on{background:linear-gradient(135deg,#ffd54a,#f59e0b);color:#0b1c34;border-color:#fff3b0;box-shadow:0 4px 14px rgba(245,158,11,.42)}
@media(max-width:650px){.fcl-final-sheet .fcl-view-switcher{gap:4px;padding:5px 6px}.fcl-final-sheet .fcl-view-label{width:100%;text-align:center;margin:0;font-size:9px}.fcl-final-sheet .fcl-view-switcher button{font-size:9.5px;padding:4px 8px}}
.fcl-shared-loading{min-height:110px;display:grid;place-items:center;font-weight:800;color:var(--fg);text-align:center}
.fcl-final-sheet:has(.fcl-shared-preview) .fcl-final-inner{width:min(100%,1000px)}
.fcl-final-sheet .fcl-inline-awards b{font-size:clamp(16px,2.25vw,30px);font-weight:900;font-style:italic;line-height:1.15}
.fcl-final-sheet .fcl-inline-awards b span{font-size:.65em;font-weight:800;white-space:nowrap}
.fcl-final-sheet .fcl-inline-awards small::before{content:none!important}
.fcl-final-sheet .fcl-final-actions button:disabled{opacity:.45;cursor:not-allowed}

.fcl-toss .fcl-coin-flight{margin-bottom:8px;perspective:760px}
.fcl-toss .fcl-static-coin,.fcl-toss .fcl-static-coin .fcl-coin{animation:none!important;transform:none!important}
.fcl-toss .fcl-static-coin .fcl-silver-face{transform:none!important;animation:none!important}
.fcl-toss .fcl-flipping .fcl-coin{animation:none!important;transform:none!important}
.fcl-toss .fcl-flipping .fcl-face-0{animation:fclFaceHeads 3.2s linear both;backface-visibility:visible;transform:none}
.fcl-toss .fcl-flipping .fcl-face-1{animation:fclFaceTails 3.2s linear both;backface-visibility:visible;transform:none}
@keyframes fclFaceHeads{0%,25%,50%,75%,100%{transform:scaleX(1);visibility:visible}6.25%,18.75%,31.25%,43.75%,56.25%,68.75%,81.25%,93.75%{transform:scaleX(0)}12.5%,37.5%,62.5%,87.5%{transform:scaleX(0);visibility:hidden}}
@keyframes fclFaceTails{0%,25%,50%,75%,100%{transform:scaleX(0);visibility:hidden}6.25%,18.75%,31.25%,43.75%,56.25%,68.75%,81.25%,93.75%{transform:scaleX(0)}12.5%,37.5%,62.5%,87.5%{transform:scaleX(1);visibility:visible}}
.fcl-final-sheet .fcl-final-head{align-items:center;gap:12px}
.fcl-final-sheet .fcl-final-head>.fcl-final-brand{flex:1 1 auto;min-width:0}
.fcl-final-sheet .fcl-final-brand>span{white-space:nowrap;font-size:clamp(16px,2.2vw,30px)}
.fcl-final-sheet .fcl-final-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));flex:0 0 52%;gap:6px;max-width:490px}
.fcl-final-sheet .fcl-final-actions .fcl-export-live{grid-column:1/-1;justify-self:end}
.fcl-final-sheet .fcl-final-actions button{white-space:normal;padding:6px 8px;min-height:34px}
@media(max-width:650px){.fcl-final-sheet .fcl-final-head{flex-direction:column;align-items:stretch}.fcl-final-sheet .fcl-final-actions{width:100%;max-width:none;flex:auto}.fcl-final-sheet .fcl-final-brand>span{white-space:normal}}
@media(prefers-reduced-motion:reduce){.fcl-toss .fcl-flipping .fcl-face-0{animation:none!important}.fcl-toss .fcl-flipping .fcl-face-1{display:none}}
/* Keep Close reachable even while scrolling a long PNG preview. */
.fcl-final-sheet .fcl-final-head{position:sticky;top:0;z-index:5;flex-shrink:0;overflow:visible;background:linear-gradient(125deg,#041b36,#10557c)}
.fcl-final-sheet .fcl-final-actions .fcl-preview-close{display:inline-flex;align-items:center;justify-content:center;visibility:visible;opacity:1;min-width:0;color:#fff;background:linear-gradient(135deg,#a92943,#742039);border-color:#ff91a5;font-weight:900;white-space:nowrap}
@media(max-width:650px){.fcl-final-sheet .fcl-final-head{position:sticky;top:0;padding-top:42px}.fcl-final-sheet .fcl-final-actions .fcl-preview-close{position:absolute;top:5px;right:8px;min-height:30px;padding:5px 12px;font-size:11px}.fcl-final-sheet .fcl-final-brand>span{white-space:normal;overflow-wrap:anywhere}}

`}</style>
      <p className={`${styles.disclaimer} ${styles.desktopDisclaimer}`}>ⓘ Virtual reconstruction using the match summary: delivery order, bowling allocation and shot descriptions are generated and may differ from recorded figures. Crowd sound is synthesised, background is illustrative photography, no real player footage. Shortcuts: Space play/pause · ←/→ ball · Shift+←/→ over · F fullscreen · M mute · R rec/pause/resume · S stop rec.</p>
    </section>
  </div>;
}
