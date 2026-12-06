'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { LiveBatter, ReplayBall, ReplayMatch } from '@/lib/matchReplay';
import { buildReplayBalls, computeReplayState, oversLimit, powerplayAt } from '@/lib/matchReplay';
import type { CommentaryLang, CommentaryTag } from '@/lib/replayCommentary';
import { ballTag, chipLabel, commentaryFor, milestoneAt, chaseMessage, powerplayIntro, deliveryDetail } from '@/lib/replayCommentary';
import styles from './MatchHighlightsModal.module.css';

type Props = { match: ReplayMatch; open: boolean; onClose: () => void };
type PlayMode = 'full' | 'highlights';
type ScoreTab = 'all' | 'bat' | 'bowl' | 'fow';
type ViewInnings = 'live' | 0 | 1;
type FeedFilter = 'all' | 'key' | 'special';

const AWARD_COLORS = {"light": [["#fff8e7", "#f9e8bd", "#b78526", "#f0d58e", "#563700", "#754500", "#53452c"], ["#effbff", "#d5eff7", "#2189a8", "#bce5f2", "#08465d", "#075b78", "#284e60"]], "dark": [["#302719", "#151e2c", "#cda64c", "#59421f", "#fff0bc", "#ffda75", "#f2e4c5"], ["#103446", "#0a2137", "#37b9da", "#164d65", "#d2f7ff", "#75e7ff", "#c6e8f2"]]};
const DEFAULT_SPEED = 0.20;
const SPEEDS = [DEFAULT_SPEED, 0.5, 1, 2, 4];
const isKey = (b: ReplayBall) => !!b.wicket || b.runs >= 4;
const norm = (s: string) => s.replace(/\*/g, '').replace(/\((?:c|vc|wk|c\/wk)\)/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
const sameName = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const tx = x.split(' '), ty = y.split(' ');
  const [small, big] = tx.length <= ty.length ? [tx, ty] : [ty, tx];
  return small.length >= 2 && small.every(t => big.includes(t));
};
const two = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '0.00');

function dismissalShort(ball: ReplayBall, match: ReplayMatch) {
  if (!ball.wicket || !ball.simulated || ball.commentary || ball.runs || !ball.legal) return '';
  const info = deliveryDetail(ball, match);
  const fielder = info.fielder?.replace(/\((?:c|vc|wk|c\/wk)\)/gi,'').trim() || 'fielder not recorded';
  switch (info.dismissal) {
    case 'bowled': return `b ${ball.bowler}`;
    case 'caught': return `c ${fielder} b ${ball.bowler}`;
    case 'caught & bowled': return `c & b ${ball.bowler}`;
    case 'lbw': return `lbw b ${ball.bowler}`;
    case 'stumped': return `st ${fielder} b ${ball.bowler}`;
    default: return `b ${ball.bowler}`;
  }
}

type FloatLayout = { x?: number; y?: number; w?: number; h?: number; collapsed?: boolean; size?: "S" | "M" | "L"; glass?: boolean };
function FloatingStagePanel({ title, className, layout, update, children }: { title: string; className: string; layout: FloatLayout; update: (v: FloatLayout) => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const isCommentary = className === styles.stageCommentary;
  useEffect(() => {
    const body=bodyRef.current, el=panel.current; if(!isCommentary||!body||!el||layout.collapsed||layout.h!==undefined)return;
    const measure=()=>{const phone=window.matchMedia("(pointer: coarse), (max-width:700px)").matches; const count=phone?(layout.size=== "L"?3:2):(layout.size==="S"?2:layout.size==="L"?4:3); const rows=Array.from(body.children).slice(0,count) as HTMLElement[]; const height=rows.reduce((sum,row)=>sum+row.getBoundingClientRect().height,0); /* offsetHeight also works when the stage is rotated */ const natural=rows.reduce((sum,row)=>sum+row.offsetHeight,0); body.style.setProperty("--comment-height",`${Math.max(28,natural||height)+2}px`);};
    measure(); const observer=new ResizeObserver(measure); observer.observe(el); Array.from(body.children).slice(0,4).forEach(row=>observer.observe(row)); return()=>observer.disconnect();
  },[children,isCommentary,layout.collapsed,layout.h,layout.size]);
  const drag = useRef<{ id:number; x:number; y:number; left:number; top:number; w:number; h:number; pw:number; ph:number; rotated:boolean; resize:boolean } | null>(null);
  const clamp = (v:number,min:number,max:number) => Math.min(Math.max(min,max),Math.max(min,v));
  const start = (e:ReactPointerEvent<HTMLElement>, resize=false) => {
    if(e.button!==0 || !panel.current || (e.target as HTMLElement).closest('button')) return;
    const el=panel.current, parent=el.offsetParent as HTMLElement | null;
    if(!parent)return;
    const r=parent.getBoundingClientRect();
    const rotated=parent.clientWidth>parent.clientHeight && r.height>r.width && parent.classList.contains(styles.stageFull);
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:el.offsetLeft,top:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,pw:parent.clientWidth,ph:parent.clientHeight,rotated,resize};
    e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault();
  };
  const move = (e:ReactPointerEvent<HTMLElement>) => {
    const d=drag.current; if(!d || d.id!==e.pointerId)return;
    const dx=d.rotated?e.clientY-d.y:e.clientX-d.x,dy=d.rotated?d.x-e.clientX:e.clientY-d.y;
    if(d.resize){const w=clamp(d.w+dx,Math.min(120,d.pw-d.left),d.pw-d.left-4),h=clamp(d.h+dy,Math.min(65,d.ph-d.top),d.ph-d.top-4);update({...layout,x:d.left/d.pw,y:d.top/d.ph,w:w/d.pw,h:h/d.ph});}
    else update({...layout,x:clamp(d.left+dx,0,d.pw-d.w)/d.pw,y:clamp(d.top+dy,0,d.ph-d.h)/d.ph});
  };
  const stop=()=>{drag.current=null;};
  // Re-clamp after orientation or viewport changes, without resetting preferences.
  useEffect(()=>{const el=panel.current;const parent=el?.offsetParent as HTMLElement|null;if(!el||!parent||typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(()=>{if(drag.current)return;const pw=parent.clientWidth,ph=parent.clientHeight;if(!pw||!ph)return;const x=clamp(el.offsetLeft,0,pw-el.offsetWidth)/pw,y=clamp(el.offsetTop,0,ph-el.offsetHeight)/ph;if(el.offsetLeft+el.offsetWidth>pw+1||el.offsetTop+el.offsetHeight>ph+1)update({...layout,x,y});});observer.observe(parent);observer.observe(el);return()=>observer.disconnect();},[layout,update]);
  return <div ref={panel} className={`${className} ${styles.floatPanel} ${layout.collapsed?styles.floatCollapsed:''}`} data-collapsed={!!layout.collapsed} data-custom-height={layout.h!==undefined} data-size={layout.size||"M"} data-glass={!!layout.glass} style={{...(layout.x!==undefined?{left:`${layout.x*100}%`,right:'auto'}:{}),...(layout.y!==undefined?{top:`${layout.y*100}%`,bottom:'auto'}:{}),...(layout.w!==undefined&&!layout.collapsed?{width:`${layout.w*100}%`}:{}),...(layout.h!==undefined&&!layout.collapsed?{height:`${layout.h*100}%`}:{})}}>
    <div className={styles.floatHeader} onPointerDown={e=>start(e)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
      <span title="Drag to move">⠿ {title}</span><button type="button" onClick={()=>{const el=panel.current;const parent=el?.offsetParent as HTMLElement|null; if(el&&parent&&parent.clientWidth&&parent.clientHeight){const w=layout.collapsed?Math.max(el.offsetWidth,layout.w?layout.w*parent.clientWidth:parent.clientWidth*.28):el.offsetWidth;const h=layout.collapsed?Math.max(70,layout.h?layout.h*parent.clientHeight:parent.clientHeight*.35):32;update({...layout,x:clamp(el.offsetLeft,0,parent.clientWidth-w)/parent.clientWidth,y:clamp(el.offsetTop,0,parent.clientHeight-h)/parent.clientHeight,collapsed:!layout.collapsed});}else update({...layout,collapsed:!layout.collapsed});}} aria-expanded={!layout.collapsed} aria-label={`${layout.collapsed?'Restore':'Minimize'} ${title}`}>{layout.collapsed?'+':'−'}</button><button type="button" title="Reset position and size" aria-label={`Reset ${title}`} onClick={()=>update({collapsed:layout.collapsed,size:layout.size,glass:layout.glass})}>↺</button>
    </div>
    {!layout.collapsed&&<>{isCommentary&&<div className={styles.commentOptions}><span>SIZE</span>{(["S","M","L"] as const).map(size=><button key={size} type="button" aria-pressed={(layout.size||"M")===size} onClick={()=>update({...layout,size,w:undefined,h:undefined})}>{size}</button>)}<button type="button" aria-pressed={!!layout.glass} onClick={()=>update({...layout,glass:!layout.glass})}>◇ Glass</button></div>}<div ref={bodyRef} className={styles.floatBody}>{children}</div><div className={styles.floatResize} role="presentation" title="Drag to resize" onPointerDown={e=>start(e,true)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>◢</div></>}
  </div>;
}

function scorecardFilename(match: ReplayMatch) {
  const raw=match.date||''; const slash=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const day=slash?Number(slash[1]):iso?Number(iso[3]):0, month=slash?Number(slash[2]):iso?Number(iso[2]):0;
  const date=day>0&&day<=31&&month>0&&month<=12?`${day} ${months[month-1]}`:dateText(raw);
  return `${date} ${match.innings[0].team} vs ${match.innings[1].team}`.replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim()+'.png';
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
function playSfx(ctx: AudioContext, tag: CommentaryTag, v: number) {
  if (tag === 'dot') return;
  if (tag === 'wicket') { thump(ctx, 0.5 * v); roar(ctx, 0.16 * v, 1.5, 320); return; }
  click(ctx, 0.35 * v);
  if (tag === 'four') roar(ctx, 0.22 * v, 1.7, 900);
  if (tag === 'six') { roar(ctx, 0.38 * v, 2.8, 750); window.setTimeout(() => roar(ctx, 0.2 * v, 1.6, 1200), 450); }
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
  return <div className={`fcl-coin-flight ${flipping?"fcl-flipping":landed?"fcl-still fcl-landed":"fcl-still"}`} style={{animationPlayState:playing?'running':'paused'}}><div className={`fcl-coin ${face==="TAILS"?"fcl-land-tails":""}`} style={{animationPlayState:playing?'running':'paused'}}>
    {['HEADS','TAILS'].map((face,i)=><div key={face} className={`fcl-silver-face fcl-face-${i}`}><svg viewBox="0 0 200 200" aria-label={face}>
      <defs><linearGradient id={`${id}metal${i}`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f9fcff"/><stop offset=".28" stopColor="#8d98a5"/><stop offset=".48" stopColor="#eef2f6"/><stop offset=".76" stopColor="#89939f"/><stop offset="1" stopColor="#dfe5eb"/></linearGradient><path id={`${id}top${i}`} d="M 19,100 A 81,81 0 0,1 181,100"/><path id={`${id}bottom${i}`} d="M 19,100 A 81,81 0 0,0 181,100"/></defs>
      <circle cx="100" cy="100" r="97" fill={`url(#${id}metal${i})`} stroke="#eaf0f5" strokeWidth="3"/><circle cx="100" cy="100" r="91" fill="none" stroke="#535e6b" strokeWidth="3" strokeDasharray="1.5 2"/><circle cx="100" cy="100" r="69" fill="none" stroke="#67717c" strokeWidth="1.8"/>
      <g fill="#35414d" fontSize="10" fontWeight="900" letterSpacing=".8"><text><textPath href={`#${id}top${i}`} startOffset="50%" textAnchor="middle">FACEBOOK CRICKET LEAGUE</textPath></text><text><textPath href={`#${id}bottom${i}`} startOffset="50%" textAnchor="middle">OFFICIAL FCL COIN</textPath></text></g>
      <image href="/fcl-coin-logo.webp" x="66" y="37" width="68" height="68" style={{filter:'grayscale(1) contrast(1.2) drop-shadow(1px 1px 0 #fff) drop-shadow(-1px -1px 0 #46515d)'}}/>
      {i===0?<path d="M91 108H109V117Q109 125 100 126Q91 125 91 117ZM91 110H84V114Q84 120 91 120M109 110H116V114Q116 120 109 120M100 126V131M92 132H108" fill="none" stroke="#46515d" strokeWidth="2.5"/>:<g stroke="#46515d" strokeWidth="4" strokeLinecap="round"><path d="M88 108L112 132M112 108L88 132"/><circle cx="100" cy="107" r="3" fill="#46515d"/></g>}
      <text x="100" y="151" textAnchor="middle" fill="#35414d" stroke="#eff3f6" strokeWidth=".35" fontSize="20" fontWeight="900">{face}</text>
    </svg></div>)}
  </div></div>;
}

// Display the actual auto-layout PNG renderer, not a second approximation of it.
function AutoLayoutScorecardPreview({ match, theme, renderScorecard, children }: {
  match: ReplayMatch; theme: 'light' | 'dark'; renderScorecard: () => Promise<HTMLCanvasElement>; children: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const renderer = useRef(renderScorecard);
  renderer.current = renderScorecard;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    let cancelled = false;
    const element = host.current;
    setStatus('loading');
    element?.replaceChildren();
    void renderer.current().then(canvas => {
      if (cancelled || !element) return;
      canvas.style.cssText = 'display:block;width:100%;height:auto;max-width:1080px;margin:0 auto;';
      canvas.setAttribute('aria-hidden', 'true');
      element.replaceChildren(canvas);
      setStatus('ready');
    }).catch(error => {
      if (cancelled) return;
      console.error('FCL scorecard preview:', error);
      setStatus('error');
    });
    return () => { cancelled = true; element?.replaceChildren(); };
  }, [match, theme]);
  return <>
    {status === 'loading' && <p className="fcl-final-meta" role="status">Preparing scorecard preview…</p>}
    {status === 'error' && <p className="fcl-final-meta" role="status">Image preview unavailable. Recorded scorecard is shown below.</p>}
    <div ref={host} className="fcl-auto-layout-preview" style={{width:'100%',margin:'0 auto'}} />
    <div style={status === 'ready' ? {position:'absolute',width:1,height:1,padding:0,margin:-1,overflow:'hidden',clipPath:'inset(50%)',whiteSpace:'normal',border:0} : undefined}>{children}</div>
  </>;
}

export default function MatchHighlightsModal({ match, open, onClose }: Props) {
  const balls = useMemo(() => buildReplayBalls(match), [match]);
  const firstLength = useMemo(() => balls.filter(b => b.inningsIndex === 0).length, [balls]);
  const limit = useMemo(() => oversLimit(match), [match]);
  const keyIdx = useMemo(() => balls.map((b, i) => (isKey(b) || milestoneAt(b,balls,match).length ? i : -1)).filter(i => i >= 0), [balls,match]);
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
  const [mode, setMode] = useState<PlayMode>('full');
  const [lang, setLang] = useState<CommentaryLang>('en');
  const [volume, setVolume] = useState(45);
  const [muted, setMuted] = useState(false);
  const [voice, setVoice] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [commentaryLayout,setCommentaryLayout]=useState<FloatLayout>({});
  const [comparisonLayout,setComparisonLayout]=useState<FloatLayout>({});
  const [stageControlsVisible,setStageControlsVisible]=useState(false);
  const [dashboardOptions,setDashboardOptions]=useState(false);
  const [stageOptions,setStageOptions]=useState(false);
  const [stageMode, setStageMode] = useState<'normal'|'focus'|'full'>('normal');
  const [stageOrigin, setStageOrigin] = useState<'mobile'|'desktop'>('desktop');
  const stageNative = useRef(false);
  const stageElement = useRef<HTMLElement | null>(null);
  const restoreStage = useCallback(async () => {
    setStageControlsVisible(false); setStageOptions(false);
    setStageMode('normal');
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
    const changed = () => { if (stageNative.current && document.fullscreenElement !== stageElement.current) void restoreStage(); };
    document.addEventListener('fullscreenchange', changed);
    return () => { document.removeEventListener('fullscreenchange', changed); if (stageElement.current) { try { screen.orientation?.unlock?.(); } catch {} if (document.fullscreenElement === stageElement.current) void document.exitFullscreen().catch(()=>{}); } };
  }, [restoreStage]);
  const [tab, setTab] = useState<ScoreTab>('all');
  const [viewInnings, setViewInnings] = useState<ViewInnings>('live');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [milestoneProgress,setMilestoneProgress]=useState({position:-1,index:0});
  const currentMilestones=useMemo(()=>position>0&&balls[position-1]?milestoneAt(balls[position-1],balls,match):[],[position,balls,match]);
  const milestoneIndex=milestoneProgress.position===position?milestoneProgress.index:0;
  const milestoneActive=!skipResult && milestoneIndex<currentMilestones.length;
  useEffect(()=>{if(!open||!milestoneActive)return;const timer=window.setTimeout(()=>setMilestoneProgress({position,index:milestoneIndex+1}),3400);return()=>window.clearTimeout(timer);},[open,position,milestoneIndex,milestoneActive]);
  useEffect(()=>{setMilestoneProgress({position:-1,index:0});},[position,match.id]);
  // Announce before the first delivery; hold playback independently of speed.
  const startBoundary=position===0?0:position===firstLength&&firstLength>0&&firstLength<balls.length?firstLength:-1;
  const countdownTick=startCountdown.boundary===startBoundary?startCountdown.tick:3;
  const countdownActive=!!(open && playing && balls.length && tossPhase===7 && startBoundary>=0 && countdownTick>=0 && !skipResult && !milestoneActive);
  useEffect(()=>{if(!countdownActive)return;const timer=window.setTimeout(()=>setStartCountdown({boundary:startBoundary,tick:countdownTick-1}),countdownTick===0?650:1000);return()=>window.clearTimeout(timer);},[countdownActive,startBoundary,countdownTick]);
  const nextPpBall=balls[position];
  const nextPpMode=nextPpBall && powerplayAt(match,nextPpBall.overIndex,nextPpBall.inningsIndex);
  const ppKey=nextPpBall?`${nextPpBall.inningsIndex}:${nextPpBall.overIndex}`:'';
  const ppActive=!!(nextPpMode && nextPpBall.ballInOver===1 && (position===0 || balls[position-1]?.overIndex!==nextPpBall.overIndex || balls[position-1]?.inningsIndex!==nextPpBall.inningsIndex) && ppSeen!==ppKey && playing && tossPhase===7 && !skipResult && !milestoneActive && !countdownActive);
  const ppIntro=nextPpMode?powerplayIntro(nextPpMode,lang):null;
  useEffect(()=>{if(!open||!ppActive)return;const t=window.setTimeout(()=>setPpSeen(ppKey),3500);return()=>window.clearTimeout(t);},[open,ppActive,ppKey]);
  useEffect(()=>{if(!open||!ppActive||!voice||muted||!ppIntro||!('speechSynthesis' in window))return;const u=new SpeechSynthesisUtterance(ppIntro.speak);u.lang=lang==='bn'?'bn-BD':'en-IN';u.volume=volume/100;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);},[open,ppActive,ppKey,voice,muted,lang,volume]);
  const [selectedMoment,setSelectedMoment]=useState<{event:ReturnType<typeof milestoneAt>[number];pos:number;team?:string}|null>(null);
  const specialMoments=useMemo(()=>balls.flatMap((b,i)=>milestoneAt(b,balls,match).map(event=>({event,pos:i+1,team:match.innings[event.name===b.bowler?1-b.inningsIndex:b.inningsIndex].team}))),[balls,match]);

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

  const live = useMemo(() => computeReplayState(match, balls, position), [match, balls, position]);
  const shown = useMemo(
    () => (viewInnings === 'live' ? live : computeReplayState(match, balls, position, viewInnings)),
    [viewInnings, live, match, balls, position],
  );
  const finals = useMemo(
    () => [computeReplayState(match, balls, firstLength, 0), computeReplayState(match, balls, balls.length, 1)] as const,
    [match, balls, firstLength],
  );

  const makeWorm = (count: number) => {
    const W = 320, H = 132, L = 30, R = 8, T = 10, B = 20;
    const target = match.innings[0].total + 1;
    const maxRuns = Math.max(match.innings[0].total, match.innings[1].total, target, ...balls.map(b=>b.score)) + 6;
    const parseOvers=(v:string)=>{const [o,b]=v.split('.').map(Number);return o*6+b;};
    const maxBalls = Math.max(limit * 6, ...balls.map(b => b.legalBalls), ...match.innings.map(i=>parseOvers(i.overs)), 6);
    const x = (n: number) => L + (n / maxBalls) * (W - L - R);
    const y = (n: number) => H - B - (n / maxRuns) * (H - T - B);
    const lines = [0, 1].map(i => {
      const pts = [`${x(0)},${y(0)}`];
      balls.slice(0, count).forEach(b => { if (b.inningsIndex === i) pts.push(`${x(b.legalBalls).toFixed(1)},${y(b.score).toFixed(1)}`); });
      if(summaryOnly){const inn=match.innings[i];for(const f of inn.fallOfWickets??[])pts.push(`${x(parseOvers(f.over)).toFixed(1)},${y(f.score).toFixed(1)}`);pts.push(`${x(parseOvers(inn.overs)).toFixed(1)},${y(inn.total).toFixed(1)}`);}
      return pts.join(' ');
    });
    const wk = summaryOnly ? match.innings.flatMap((inn,i)=>(inn.fallOfWickets??[]).map(f=>({i,cx:x(parseOvers(f.over)),cy:y(f.score)}))) : balls.slice(0, count).filter(b => b.wicket).map(b => ({ i: b.inningsIndex, cx: x(b.legalBalls), cy: y(b.score) }));
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(maxRuns * f));
    const xTicks = Array.from({ length: Math.floor(maxBalls / 6) + 1 }, (_, o) => o);
    return { W, H, L, R, B, x, y, lines, wk, yTicks, xTicks, targetY: y(target), target };
  };
  const worm = makeWorm(position);
  const finalWorm = makeWorm(balls.length);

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
    setPpSeen('');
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
      if (mode === 'highlights') {
        const n = keyIdx.find(i => i >= p);
        const stop=balls.findIndex((b,i)=>i>p && i<=(n??balls.length-1) && (i===firstLength || (b.ballInOver===1 && !!powerplayAt(match,b.overIndex,b.inningsIndex))));
        return stop>=0?stop:n === undefined ? balls.length : n + 1;
      }
      return p + 1;
    });
  }, [balls, keyIdx, mode, match, firstLength]);

  const togglePlay = useCallback(() => {
    setSelectedMoment(null);
    ensureAudio();
    if (!balls.length) return;
    if (position >= balls.length && balls.length) { setPosition(0); setPpSeen(''); setStartCountdown({boundary:-1,tick:3}); setSkipResult(false); randomCall(); setTossPhase(1); setSummaryClosed(false); setPlaying(true); return; }
    if (position === 0 && tossPhase === 0) { randomCall(); setTossPhase(1); }
    setPlaying(p => !p);
  }, [balls.length, ensureAudio, position, tossPhase]);

  const endMatch = () => { go(balls.length, false, true); setTossPhase(7); setSkipResult(true); setSummaryClosed(false); };
  const endInnings = () => {
    if (!balls.length || position >= balls.length) return;
    if (position < firstLength) { go(firstLength,false,true); }
    else endMatch();
  };
  const nextOver = () => { const e = overEnds.find(v => v > position); go(e ?? balls.length); };
  const prevOver = () => { const e = [...overEnds].reverse().find(v => v < position); go(e ?? 0); };
  const nextKey = () => { const n = keyIdx.find(i => i >= position); go(n === undefined ? balls.length : n + 1); };
  const prevKey = () => { const n = [...keyIdx].reverse().find(i => i < position - 1); go(n === undefined ? 0 : n + 1); };
  const toggleFullScreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await boxRef.current?.requestFullscreen();
    } catch { /* unsupported */ }
  }, []);

  const act = useRef({ toggle: () => {}, next: () => {}, prev: () => {}, nOver: () => {}, pOver: () => {}, full: () => {}, mute: () => {} });
  useEffect(() => {
    act.current = {
      toggle: togglePlay,
      next: () => go(position + 1),
      prev: () => go(position - 1),
      nOver: () => { const e = overEnds.find(v => v > position); go(e ?? balls.length); },
      pOver: () => { const e = [...overEnds].reverse().find(v => v < position); go(e ?? 0); },
      full: () => { void toggleFullScreen(); },
      mute: () => setMuted(m => !m),
    };
  });

  /* ---------------- effects ---------------- */
  useEffect(() => {
    setSelectedMoment(null); setPpSeen(''); setStartCountdown({boundary:-1,tick:3}); setPosition(0); setPlaying(false); setTossPhase(0); setSkipResult(summaryOnly); setSummaryClosed(false); setSpeed(DEFAULT_SPEED); setViewInnings('live'); setTab('all'); fxPos.current = 0;
  }, [match.id, open, summaryOnly]);

  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (stageMode !== 'normal') { void restoreStage(); return; } if (document.fullscreenElement) void document.exitFullscreen(); else onClose(); return; }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === ' ') { if (tag === 'BUTTON') return; e.preventDefault(); act.current.toggle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (e.shiftKey) act.current.nOver(); else act.current.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (e.shiftKey) act.current.pOver(); else act.current.prev(); }
      else if (e.key === 'f' || e.key === 'F') { if(stageMode!=='normal') void restoreStage(); else act.current.full(); }
      else if (e.key === 'm' || e.key === 'M') act.current.mute();
    };
    window.addEventListener('keydown', key);
    const fs = () => setFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fs);
    return () => { document.body.style.overflow = old; window.removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', fs); };
  }, [open, onClose, stageMode, restoreStage]);

  useEffect(() => {
    if (!open || !playing || position !== 0 || tossPhase < 1 || tossPhase > 6) return;
    const timer = window.setTimeout(() => setTossPhase(p => p + 1), [0,9000,2000,2600,3200,3800,1500][tossPhase]);
    return () => window.clearTimeout(timer);
  }, [open, playing, position, tossPhase]);

  useEffect(() => {
    if (!open || !playing || !balls.length || ppActive || countdownActive || milestoneActive || (position === 0 && tossPhase !== 7)) return;
    if (position >= balls.length) { setPlaying(false); return; }
    const cur = position ? balls[position - 1] : undefined;
    let base = !cur ? 1500 : cur.wicket ? 3700 : cur.runs === 6 ? 3500 : cur.runs === 4 ? 3100 : cur.runs >= 2 ? 2300 : 1950;
    if (position === firstLength && firstLength > 0) base = 4600;
    if (mode === 'highlights') base = Math.max(base, 2800);
    const milestoneDelay=position===firstLength && startCountdown.boundary!==firstLength ? 4000 : 0;
    const t = window.setTimeout(stepForward, Math.max(milestoneDelay, Math.min(base, position === firstLength ? 1800 : 1000) / speed));
    return () => window.clearTimeout(t);
  }, [open, playing, position, speed, mode, balls, firstLength, stepForward, tossPhase, match, milestoneActive, ppActive, countdownActive, startCountdown.boundary]);

  const lastCoinSound = useRef(0);
  useEffect(()=>{
    if(!open || position!==0 || tossPhase===0){lastCoinSound.current=0;return;}
    if(!playing || ![4,5].includes(tossPhase) || lastCoinSound.current===tossPhase)return;
    lastCoinSound.current=tossPhase;
    if(!muted && volume>0 && audioRef.current)coinTossSound(audioRef.current,volume/100,tossPhase===5);
  },[open,position,tossPhase,playing,muted,volume]);

  useEffect(() => {
    if (!open || !playing || !voice || muted || position !== 0 || ![1,3,5].includes(tossPhase) || !('speechSynthesis' in window)) return;
    const [a,b] = match.innings.map(i=>i.team);
    const message = tossPhase === 3 ? `${match.innings[coinCall.caller].team} calls ${coinCall.face}. Virtual toss call.` : tossPhase === 5 ? (match.toss || 'Toss result not recorded') : lang === 'bn' ? `স্বাগতম এফসিএল লাইভ টিভিতে। আজ ${a} বনাম ${b}। উপভোগ করুন প্রতিটি বলের উত্তেজনা।` : `Ladies and gentlemen, welcome to FCL Live TV! Today, ${a} take on ${b}. Get ready for an exciting contest. Enjoy every ball!`;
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
    if (!muted && volume > 0 && audioRef.current) playSfx(audioRef.current, ballTag(ball), volume / 100);
    if (voice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(commentaryFor(ball, lang, match, balls, limit).speak);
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
  const photoFor=useMemo(()=>{
    const cache=new Map<string,string>();
    const placeholder='/FCL Cricket Avatar Placeholder.jpg';
    const clean=(v:string)=>norm(v.normalize('NFKC')).replace(/[^\p{L}\p{M}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
    const aliases:Record<string,string>={'আশিকুর':'ashikur','রহমান':'rahman','তন্ময়':'tonmoy','তন্ময়':'tonmoy','আরিফ':'arif','জিয়াদ':'jiad','জিয়াদ':'jiad','রাশেদ':'rashed','শাকিল':'shakil','শোভন':'shovon','সিয়াম':'siyam','সিয়াম':'siyam','রাকিবুল':'rakibul','ইসলাম':'islam','মোঃ':'md','মো':'md','মোহাম্মদ':'mohammad'};
    const consonants:Record<string,string>={'ক':'k','খ':'kh','গ':'g','ঘ':'gh','ঙ':'ng','চ':'ch','ছ':'ch','জ':'j','ঝ':'jh','ঞ':'n','ট':'t','ঠ':'th','ড':'d','ঢ':'dh','ণ':'n','ত':'t','থ':'th','দ':'d','ধ':'dh','ন':'n','প':'p','ফ':'f','ব':'b','ভ':'bh','ম':'m','য':'y','র':'r','ল':'l','শ':'sh','ষ':'sh','স':'s','হ':'h','য়':'y','য়':'y','ড়':'r','ঢ়':'rh'};
    const vowels:Record<string,string>={'া':'a','ি':'i','ী':'i','ু':'u','ূ':'u','ে':'e','ৈ':'oi','ো':'o','ৌ':'ou','অ':'o','আ':'a','ই':'i','ঈ':'i','উ':'u','ঊ':'u','এ':'e','ঐ':'oi','ও':'o','ঔ':'ou','ং':'ng','ঃ':'','ঁ':'n'};
    const translit=(v:string)=>clean(v).split(' ').map(word=>{if(aliases[word])return aliases[word];if(!/[\u0980-\u09ff]/.test(word))return word;let out='';const chars=Array.from(word);for(let i=0;i<chars.length;i++){const ch=chars[i],next=chars[i+1];if(consonants[ch]){out+=consonants[ch];if(next==='্')i++;else if(next&&!(next in vowels))out+='o';}else out+=vowels[ch]??ch;}return out;}).join(' ');
    const variants=(v:string)=>[...new Set([clean(v),translit(v)].filter(Boolean))];
    const sim=(a:string,b:string)=>{if(!a||!b)return 0;if(a===b)return 1;const aa=Array.from(a),bb=Array.from(b);let row=Array.from({length:bb.length+1},(_,i)=>i);for(let i=0;i<aa.length;i++){const next=[i+1];for(let j=0;j<bb.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(aa[i]===bb[j]?0:1)));row=next;}return 1-row[bb.length]/Math.max(aa.length,bb.length);};
    const score=(a:string,b:string)=>Math.max(0,...variants(a).flatMap(x=>variants(b).map(y=>{if(x===y)return 1;const xx=x.split(' '),yy=y.split(' ');const common=xx.filter(t=>t.length>=4&&yy.includes(t));if(common.length>=2)return .95;if(common.length===1 && (xx.length===1||yy.length===1||xx.some(t=>t.length<=2)||yy.some(t=>t.length<=2)))return .89;if(common.length===1)return Math.max(.74,sim(x,y));return sim(x,y);}))); 
    return (name:string,team?:string)=>{const key=team+'|'+name;if(cache.has(key))return cache.get(key)!;const squads=Object.entries(match.squads??{}).filter(([k])=>!team||clean(k)===clean(team));const candidates=squads.flatMap(([,v])=>v).map(n=>({n,s:score(name,n)})).sort((a,b)=>b.s-a.s);const full=candidates[0]&&candidates[0].s>=.70&&(!candidates[1]||candidates[0].s-candidates[1].s>=.06)?candidates[0].n:name;
      const ranked=directory.map(p=>({p,s:Math.max(score(full,p.name),score(full,p.nickName||''),score(name,p.name)*.96,score(name,p.nickName||'')*.96)})).sort((a,b)=>b.s-a.s);const best=ranked[0];let result=placeholder;if(best&&best.s>=.70&&(!ranked[1]||best.s-ranked[1].s>=.06)){const raw=(best.p.photo||best.p.photoUrl||'').trim();if(raw&&raw!=='—')result=/^(\/|https?:\/\/|data:)/i.test(raw)?raw:`/players/${raw}`;}cache.set(key,result);return result;};
  },[directory,match.squads]);
  const naturalEnd=balls.length>0&&position>=balls.length&&!skipResult&&!milestoneActive&&!selectedMoment;
  useEffect(()=>{if(open&&naturalEnd&&!muted&&audioRef.current&&volume>0)roar(audioRef.current,.25*volume/100,2.6,850);},[open,naturalEnd]);
  useEffect(()=>{setFinishPhase(0);if(!open||!naturalEnd)return;const timers=[window.setTimeout(()=>setFinishPhase(1),3300),window.setTimeout(()=>setFinishPhase(2),6500),window.setTimeout(()=>setFinishPhase(3),9800)];return()=>timers.forEach(t=>window.clearTimeout(t));},[open,naturalEnd,match.id]);
  useEffect(()=>{if(!open||!naturalEnd||!voice||muted||!('speechSynthesis' in window))return;const a=finishPhase===1?match.mom:finishPhase===2?match.cpom:undefined;const message=finishPhase===0?(match.result||'Match complete'):a?`${finishPhase===1?'Man of the match':'Cool player of the match'}: ${a.name}. Congratulations!`:'';if(!message)return;const u=new SpeechSynthesisUtterance(message);u.lang=lang==='bn'?'bn-BD':'en-IN';u.volume=volume/100;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);return()=>window.speechSynthesis.cancel();},[open,naturalEnd,finishPhase,voice,muted,match,lang,volume]);
  if (!open) return null;

  /* ---------------- derived view data ---------------- */
  const ended = summaryOnly || skipResult || (balls.length > 0 && position >= balls.length);
  const idx = live.inningsIndex;
  const innings = match.innings[idx];
  const cur = live.current;
  const atBreak = !ended && firstLength > 0 && position === firstLength;
  const chasing = idx === 1 && position > firstLength;
  const target = match.innings[0].total + 1;
  const firstBalls = balls.filter(b=>b.inningsIndex===0);
  const firstEnd = firstBalls[firstBalls.length-1]?.legalBalls ?? 0;
  const sameStage = firstBalls.find(b=>b.legal && b.legalBalls===live.legalBalls);
  const comparable = chasing && firstBalls.length > 0 && live.legalBalls <= firstEnd && (live.legalBalls===0 || !!sameStage);
  const previousScore = sameStage?.score ?? 0, previousWickets = sameStage?.wickets ?? 0;
  const delta = live.score-previousScore;
  const cm = cur ? commentaryFor(cur, lang, match, balls, limit) : undefined;
  const tag = cur ? ballTag(cur) : undefined;
  const milestones=currentMilestones;
  const situation=cur?chaseMessage(cur,match,lang,limit):'';
  const award=finishPhase===1?match.mom:finishPhase===2?match.cpom:undefined;
  const celebration=selectedMoment?.event ?? (milestoneActive?currentMilestones[milestoneIndex]:ended && award?{title:finishPhase===1?'MAN OF THE MATCH':'COOL PLAYER OF THE MATCH',name:award.name,stat:award.impact||'',detailEn:'Congratulations on an outstanding performance!',detailBn:'অসাধারণ পারফরম্যান্সের জন্য অভিনন্দন!',estimated:false}:undefined);

  const striker: LiveBatter | undefined = live.batters[live.strikerIndex];
  const activeBowler = live.bowlers.find(b => b.active);
  const thisOver = live.overList.length ? live.overList[live.overList.length - 1] : undefined;
  const shortTeam = (name: string) => {
    const words = name.replace(/\bteam\b/gi, '').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
    return (words.length === 1 ? Array.from(words[0]).slice(0, 4).join('') : words.map(w => Array.from(w)[0]).join('').slice(0, 4)).toUpperCase() || '—';
  };
  const shortTeams = match.innings.map(i => shortTeam(i.team));
  if (shortTeams[0] === shortTeams[1]) { shortTeams[0] += '1'; shortTeams[1] += '2'; }
  const nextBatter = ended || atBreak ? undefined : live.batters.find(b => b.status === 'yet' && b.index !== live.strikerIndex);


  const teamScore = (i: 0 | 1) => {
    const inn = match.innings[i];
    if (ended || i < idx || (i === 0 && position >= firstLength && firstLength > 0)) return { text: `${inn.total}/${inn.wickets}`, overs: inn.overs };
    if (i > idx) return { text: '0/0', overs: '0.0' };
    return { text: `${live.score}/${live.wickets}`, overs: live.oversText };
  };
  const s0 = teamScore(0);
  const s1 = teamScore(1);

  const heroTitle = ended ? match.result || 'MATCH COMPLETE'
    : atBreak ? 'INNINGS BREAK'
    : chasing ? `${innings.team} NEED ${live.need} FROM ${live.ballsLeft} BALLS`
    : 'FCL VIRTUAL REPLAY';
  const heroSub = ended ? `TARGET ${target}`
    : atBreak ? `TARGET ${target}`
    : chasing ? `TARGET ${target} · REQ. RATE ${live.rrr !== null ? two(live.rrr) : '—'}`
    : position === 0 ? 'PRESS PLAY TO START' : `1ST INNINGS · RUN RATE ${two(live.crr)}`;

  const squadOf = (team: string, i: number) => {
    const found = match.squads?.[team.toUpperCase()];
    return found?.length ? found : match.innings[i].batters.map(b => b.name.replace(/\*$/, ''));
  };
  const posOf = (b: ReplayBall) => (b.inningsIndex === 0 ? 0 : firstLength) + b.ballInInnings;
  const badgeClass = (b: string) => (b === '4' ? styles.badge4 : b === '6' ? styles.badge6 : styles.badgeW);

  const feedBalls = live.overList.flatMap(o => o.balls);
  const visibleMoments=[...specialMoments.filter(m=>m.pos<=position),...(ended?([['MAN OF THE MATCH',match.mom],['COOL PLAYER OF THE MATCH',match.cpom]] as const).flatMap(([title,a])=>a?[{pos:balls.length,team:undefined,event:{title,name:a.name,stat:a.impact||'',detailEn:'Congratulations on an outstanding performance!',detailBn:'অসাধারণ পারফরম্যান্সের জন্য অভিনন্দন!',estimated:false}}]:[]):[])];
  const keyFeed = feedBalls.filter(b=>isKey(b)||milestoneAt(b,balls,match).length).reverse();
  const stageFeed = [...feedBalls].reverse();
  const dismissalByInnings = [new Map<number,string>(),new Map<number,string>()];
  for(const b of balls){if(b.wicket && b.batterIndex>=0){const d=dismissalShort(b,match);if(d) dismissalByInnings[b.inningsIndex].set(b.batterIndex,d);}}

  const top = (i: 0 | 1) => {
    const bat = [...match.innings[i].batters].sort((a, b) => b.runs - a.runs)[0];
    const bowl = [...(match.innings[1-i].bowlingFigures?.length ? match.innings[1-i].bowlingFigures! : [])].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
    return { bat, bowl };
  };

  const recordedToss = (match.toss || '').replace(/^TOSS\s*[:~-]\s*/i,'');
  const shortToss = (()=>{const m=recordedToss.match(/^(.+?)\s+won\s+(?:the\s+)?toss\s*(?:&|and)?\s*(?:chose|elected|opted)\s+to\s+(bat|bowl)\b/i);if(!m)return recordedToss||'Not recorded';const i=match.innings.findIndex(x=>norm(x.team)===norm(m[1]));return `${i>=0?shortTeams[i]:m[1]} & ${m[2].toLowerCase()==='bowl'?'Ball':'Bat'} First`;})();
  const shortResult = (()=>{const m=(match.result||'').match(/^(.+?)\s+won\s+by\s+(\d+)\s+(wickets?|runs?)\b/i);if(!m)return match.result||'Not recorded';const i=match.innings.findIndex(x=>norm(x.team)===norm(m[1]));return `${i>=0?shortTeams[i]:m[1]} Win By ${m[2]} ${m[3][0].toUpperCase()+m[3].slice(1).toLowerCase()}!`;})();
  const shortFormat = match.maxOvers && match.maxWickets ? `${match.maxOvers} Overs - ${match.maxWickets} Wickets` : [match.maxOvers?`${match.maxOvers} Overs`:null,match.maxWickets?`${match.maxWickets} Wickets`:null,match.format].filter(Boolean).join(' - ') || 'Not recorded';
  const shortSummary = [
    `🌟 ${match.seriesTitle || match.title || 'FCL MATCH'} 🌟`,
    ...(match.season?[`📍 Season ${match.season.replace(/^season\s*/i,'')}`]:[]), '',
    `🎲 Match No : ${match.matchNumber || 'Not recorded'}`,
    `🗓 Match Date : ${dateText(match.date)}`, `🕘 Match Time : ${match.startTime||'Not recorded'}`,
    `🏏 Match Format : ${shortFormat}`, '⛳ Venue : https://fcl-online.vercel.app', '👨 Umpire : FCL ONLINE APP', '',
    `${match.innings[0].team} (${shortTeams[0]})`, '----------- 🆚 ---------', `${match.innings[1].team} (${shortTeams[1]})`, '',
    `🔘 Toss : ${shortToss}`, 'Short Score :', ...match.innings.map((inn,i)=>`${shortTeams[i]} : ${inn.total}/${inn.wickets} (${inn.overs.replace(/\.0$/,'')} Over)`),
    `#Results : ${shortResult}`, `#Match Link : ${match.matchLink||'Not recorded'}`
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
  const commentaryBody = (c: ReturnType<typeof commentaryFor>) => <span className={`${styles.ballText} ${theme==='light'?'v84-light':''}`}>
    <b>{c.lead}</b><strong className={`v84-headline ${c.tag==='wicket'?'v84-wicket':''}`}>{c.headline}</strong>
    <span className="v84-detail">{c.detail}</span>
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
  const bowlingTeamName = (i: number) => match.innings[1 - i]?.team || 'OPPOSITION';
  const reportTitle = `${match.innings[0].team} vs ${match.innings[1].team}`;
  const titleKey = (v:string) => norm(v).replace(/[^\p{L}\p{N}]/gu,'');
  const rawTitle = match.title?.trim() || '';
  const reverseTitle = `${match.innings[1].team} vs ${match.innings[0].team}`;
  const specialTitle = rawTitle && ![reportTitle,reverseTitle].some(v=>titleKey(v)===titleKey(rawTitle)) ? rawTitle.replace(/\s*[:–-]\s*.+\s+vs\.?\s+.+$/i,'').trim() : '';
  const scoreTextOf = (inn: ReplayMatch['innings'][number]) => `${inn.total}/${inn.wickets} (${inn.overs} OV)`;
  const fitFinalTeamSize = (value: string) => { const len = Array.from(value).length; return len > 22 ? 'clamp(16px,1.8vw,24px)' : len > 16 ? 'clamp(18px,2vw,27px)' : 'clamp(20px,2.2vw,30px)'; };
  const fitFinalScoreSize = (value: string) => { const len = Array.from(value).length; return len > 18 ? 'clamp(13px,1.5vw,20px)' : len > 14 ? 'clamp(15px,1.7vw,23px)' : 'clamp(17px,1.9vw,26px)'; };
  const ppSource = (match.powerplay || '').trim();
  const ppParts = ppSource.split(/\s*(?:&|;|\band\b)\s*/i).filter(Boolean);
  const ppCards = ppParts.length && ppParts.every(part=>/^\d+(?:st|nd|rd|th)?\s+over\s+(?:bat(?:ting)?|bowl(?:ing)?)\s+(?:super\s*(?:power\s*play|pp)|spp|power\s*play|pp)(?:\s*\((?:0\.5|2)\s*[x×]\))?!?$/i.test(part)) ? Array.from({length:limit},(_,i)=>({over:i+1,mode:powerplayAt(match,i)})).filter(x=>x.mode) : [];
  const showPpCards = ppCards.length===ppParts.length && ppCards.length>0;
  const ppLabel = (mode?:string) => ({'bat-pp':'BAT PP','bowl-pp':'BOWL PP','bat-spp':'BAT SPP · 2×','bowl-spp':'BOWL SPP · 0.5×'} as Record<string,string>)[mode||'']||'';
  const inningsHighlights = (i:number) => {
    const inn=match.innings[i], balls=inn.overs.split('.').map(Number), legal=(balls[0]||0)*6+(balls[1]||0);
    return [['FOURS',String(inn.batters.reduce((n,b)=>n+b.fours,0))],['SIXES',String(inn.batters.reduce((n,b)=>n+b.sixes,0))],['RUN RATE',legal?(inn.total*6/legal).toFixed(2):'—']];
  };
  const renderScorecard = async (): Promise<HTMLCanvasElement> => {
      if (document.fonts) await document.fonts.ready;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      const outputW = 1080, outputH = 1350;
      const light = theme === 'light';
      const palette: Record<string,string> = light ? {'#f4faff':'#142e45','#ffffff':'#142e45','#76e5ff':'#075779','#83dff5':'#075779','#9feaff':'#075779','#ffe18b':'#805000','#a9c9dc':'#334e65','#164661':'#d3e8f5','#a9e9ff':'#075779','#9ee6fa':'#075779','#0b2843':'#f3f8ff','#102f4b':'#e2eef9','#fff':'#142e45'} : {};
      const colorFor = (c:string) => palette[c] || (c==='#0b2843'?'#071f3c':c==='#102f4b'?'#102f53':c);
      const loadImage = (src:string) => new Promise<HTMLImageElement|null>(resolve=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=src;});
      const [photo, logo] = await Promise.all([loadImage('/fcl-summary-stadium.webp'), loadImage('/fcl-logo.png')]);
      const layout = (W: number, scale: number) => {
      const pad = 28 / scale, gap = 10 / scale, col = (W - 2*pad-gap)/2;
      const tasks: (() => void)[] = [];
      const rect = (x:number,y:number,w:number,h:number,color:string) => tasks.push(() => {ctx.fillStyle=colorFor(color);ctx.fillRect(x,y,w,h);});
      const panel = (x:number,y:number,w:number,h:number,color:string,r=8,border=light?'#92b2c9':'#527a99',gradient?:string) => tasks.push(()=>{
        ctx.beginPath();ctx.roundRect(x,y,w,h,r);
        if(gradient){const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,color);g.addColorStop(1,gradient);ctx.fillStyle=g;}else if(color==='#0b2843'||color==='#164661'){const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,colorFor(color));g.addColorStop(1,light?'#dbeaf8':'#103b61');ctx.fillStyle=g;}else ctx.fillStyle=colorFor(color);
        ctx.fill();ctx.save();ctx.strokeStyle=light?border:(border==='#527a99'?'#36a9d6':border);ctx.lineWidth=1.4;ctx.shadowColor=light?'#47a6c344':'#27dfff88';ctx.shadowBlur=light?3:9;ctx.stroke();ctx.shadowBlur=0;ctx.clip();const shine=ctx.createLinearGradient(x,y,x+w,y);shine.addColorStop(0,'#ffffff00');shine.addColorStop(.28,light?'#ffffffb0':'#66eaffaa');shine.addColorStop(.65,'#ffffff00');shine.addColorStop(1,'#ffffff00');ctx.fillStyle=shine;ctx.fillRect(x+4,y+1,w-8,2);ctx.restore();
      });
      const font = (size:number,bold=false) => `${bold?'800':'400'} ${size}px Arial, "Noto Sans Bengali", sans-serif`;
      const wrap = (value:string,width:number,size:number,bold=false) => {
        ctx.font=font(size,bold); const lines:string[]=[]; let line='';
        for(const word of value.split(/\s+/)) {
          const trial=line?`${line} ${word}`:word;
          if(ctx.measureText(trial).width<=width){line=trial;continue;}
          if(line){lines.push(line);line='';}
          for(const char of Array.from(word)){if(line && ctx.measureText(line+char).width>width){lines.push(line);line='';}line+=char;}
        }
        if(line)lines.push(line); return lines.length?lines:['—'];
      };
      const fitSize = (value:string,width:number,start:number,min:number,bold=false,maxLines=1) => { let size=start; while(size>min && wrap(value,width,size,bold).length>maxLines) size-=1; while(size>min){ ctx.font=font(size,bold); const lines=wrap(value,width,size,bold); if(lines.every(line=>ctx.measureText(line).width<=width)) break; size-=1; } return size; };
      const text = (v:string,x:number,y:number,w:number,size=22,color='#f4faff',bold=false,center=false) => {
        const lines=wrap(v,w,size,bold), step=Math.ceil(size*1.18);
        tasks.push(()=>{ctx.font=font(size,bold);ctx.fillStyle=colorFor(color);ctx.textBaseline='top';ctx.textAlign=center?'center':'left';lines.forEach((l,i)=>ctx.fillText(l,center?x+w/2:x,y+i*step));});
        return lines.length*step;
      };
      let y=0;
      const heroW=W-2*pad, headerY=y;
      panel(pad,y,heroW,74,'#061a34',9,'#5b9fc5','#103b60');
      if(logo) tasks.push(()=>{const scale=Math.min(62/logo.width,62/logo.height);ctx.drawImage(logo,pad+12,headerY+6,logo.width*scale,logo.height*scale);});
      tasks.push(()=>{ctx.textAlign='left';ctx.textBaseline='middle';ctx.font='italic 900 36px Arial';ctx.fillStyle='#ffffff';ctx.fillText('FCL',pad+83,headerY+29);ctx.fillStyle='#46e9ff';ctx.shadowColor='#38dfff';ctx.shadowBlur=8;ctx.fillText('LIVE TV',pad+160,headerY+29);ctx.shadowBlur=0;ctx.font='bold 15px Arial';ctx.fillStyle='#bfe9ff';ctx.fillText('FINAL MATCH SCORECARD',pad+84,headerY+54);});
      const liveBadgeY=y+19; panel(W-pad-155,liveBadgeY,140,35,'#831b35',8,'#f37588','#b72d45');
      tasks.push(()=>{ctx.beginPath();ctx.arc(W-pad-139,liveBadgeY+17,5,0,Math.PI*2);ctx.fillStyle='#ff9bac';ctx.fill();});
      text('LIVE TV',W-pad-125,liveBadgeY+8,100,16,'#fffffe',true,true);
      y+=80;
      const specialSize=specialTitle?fitSize(specialTitle,heroW-40,28,18,true,2):0;
      const specialH=specialTitle?wrap(specialTitle,heroW-40,specialSize,true).length*Math.ceil(specialSize*1.18)+3:0;
      const titleSize=fitSize(reportTitle,heroW-40,32,19,true,2);
      const titleBlockH=wrap(reportTitle,heroW-40,titleSize,true).length*Math.ceil(titleSize*1.18);
      const heroH=specialH+titleBlockH+24;
      panel(pad,y,heroW,heroH,'#0b2843',8);
      let heroY=y+11;
      if(specialTitle)heroY+=text(specialTitle,pad+20,heroY,heroW-40,specialSize,'#9feaff',true,true)+4;
      text(reportTitle,pad+20,heroY,heroW-40,titleSize,'#ffffff',true,true);y+=heroH+5;
      const infoCol=(W-2*pad-2*gap)/3;
      for(let i=0;i<6;i+=3){
        const rowH=Math.max(...finalMeta.slice(i,i+3).map(([,value])=>25+wrap(value,infoCol-24,18).length*22));
        finalMeta.slice(i,i+3).forEach(([label,value],j)=>{const x=pad+j*(infoCol+gap);panel(x,y,infoCol,rowH+10,'#0b2843',8);text(label,x+12,y+6,infoCol-24,14,'#83dff5',true);return 25+text(value,x+12,y+25,infoCol-24,18);});
        y+=rowH+17;
      }
      for(const [label,value] of finalMeta.slice(6)){
        if(label==='POWERPLAY' && showPpCards){
          const full=W-2*pad, n=Math.min(4,ppCards.length), cw=(full-(n-1)*8)/n;
          for(let j=0;j<ppCards.length;j+=n){const group=ppCards.slice(j,j+n);const h=58;group.forEach((pp,k)=>{const x=pad+k*(cw+8);panel(x,y,cw,h,'#0b2843',9,pp.mode?.includes('spp')?'#d9ae4e':'#39badc');text(ppLabel(pp.mode),x+10,y+8,cw-20,16,'#83dff5',true,true);text(`OVER ${pp.over}`,x+10,y+30,cw-20,19,'#ffe18b',true,true);});y+=h+7;}
          continue;
        }
        const labelW=146, valueW=W-2*pad-labelW-32, valueSize=19, h=Math.max(44,wrap(value,valueW,valueSize,true).length*23+20);
        panel(pad,y,W-2*pad,h,'#0b2843',9,'#bba15c');panel(pad+8,y+6,labelW,h-12,'#164661',8);text(label,pad+16,y+(h-18)/2,labelW-16,15,'#ffe18b',true,true);text(value,pad+labelW+22,y+10,valueW,valueSize,'#ffe18b',true,true);y+=h+7;
      }
      const start=y+5;
      const batWidths=[col-176,44,44,44,44], bowlWidths=[col-156,56,50,50];
      const batting=match.innings.map((inn,i)=>inn.batters.map((b,j)=>[b.name.replace(/\*$/,'')+(b.out===false?'*':'')+(b.out!==false && dismissalByInnings[i].get(j)?`\n${dismissalByInnings[i].get(j)}`:''),String(b.runs),String(b.balls),String(b.fours),String(b.sixes)]));
      const bowling=match.innings.map((_,i)=>finalBowling(i).length?finalBowling(i).map(b=>[b.name+(b.remark?` (${b.remark})`:""),b.overs,String(b.runs),String(b.wickets)]):[['Not recorded','—','—','—']]);
      const bodySize=Math.max(...batting.map(a=>a.length),...bowling.map(a=>a.length))>11?20:23;
      const inlineDismissal=(main:string,sub:string|undefined,w:number,size:number)=>{if(!sub)return false;ctx.font=font(size,true);const a=ctx.measureText(main).width;ctx.font=font(14,false);return a+14+ctx.measureText(sub).width<=w;};
      const cellHeight=(v:string,w:number,size:number)=>{const [main,sub]=v.split('\n');if(inlineDismissal(main,sub,w,size))return Math.ceil(size*1.18);return wrap(main,w,size,true).length*Math.ceil(size*1.18)+(sub?2+wrap(sub,w,14,false).length*Math.ceil(14*1.18):0);};
      const rowHeight=(row:string[],widths:number[],head:boolean)=>Math.max(...row.map((v,j)=>cellHeight(v,widths[j]-16,head?16:bodySize)))+5;
      const bh=['BATTER','R','B','4s','6s'], oh=['BOWLER','O','R','W'];
      const tableHeight=(headers:string[],rows:string[][],widths:number[])=>30+[headers,...rows].reduce((n,row,i)=>n+rowHeight(row,widths,i===0),0);
      let cursor=start;
      match.innings.forEach((inn,i)=>{
        const full=W-2*pad, headerH=50, x=pad, top=cursor;
        const batH=tableHeight(bh,batting[i],batWidths), bowlH=tableHeight(oh,bowling[i],bowlWidths);
        const teamH=headerH+Math.max(batH,bowlH)+12;
        panel(x,top,full,teamH,'#0b2843',12,i===0?'#39c5f7':'#ef668e');
        panel(x+1,top+1,full-2,headerH-2,i===0?'#05265e':'#760c36',9,i===0?'#6eeaff':'#ff8caf',i===0?'#079ed8':'#ec3263');
        const nameSize=fitSize(inn.team,full*.63-36,34,14,true,1), scoreSize=fitSize(scoreTextOf(inn),full*.37-16,32,14,true,1);
        text(inn.team,x+18,top+(headerH-nameSize*1.18)/2,full*.63-36,nameSize,'#fffffe',true);
        text(scoreTextOf(inn),x+full*.63,top+(headerH-scoreSize*1.18)/2,full*.37-12,scoreSize,'#fffffe',true,true);
        const table=(tx:number,label:string,headers:string[],rows:string[][],widths:number[])=>{
          let cy=top+headerH+3;
          panel(tx+3,cy,col-6,28,'#164661',5);text(label,tx+12,cy+5,col-24,fitSize(label,col-24,17,10,true,1),'#a9e9ff',true);cy+=30;
          [headers,...rows].forEach((row,ri)=>{const size=ri===0?16:bodySize,h=rowHeight(row,widths,ri===0);rect(tx+3,cy,col-6,h,ri%2?'#0b2843':'#102f4b');let xx=tx;row.forEach((v,j)=>{const th=cellHeight(v,widths[j]-16,size), [main,sub]=v.split('\n'), yy=cy+(h-th)/2;const mh=text(main,xx+8,yy,widths[j]-16,size,ri===0?'#9ee6fa':'#fff',true,j>0);if(sub){if(inlineDismissal(main,sub,widths[j]-16,size)){ctx.font=font(size,true);const dx=ctx.measureText(main).width+14;text(sub,xx+8+dx,yy+(mh-17)/2,widths[j]-16-dx,14,'#a9c9dc',false);}else text(sub,xx+8,yy+mh+2,widths[j]-16,14,'#a9c9dc',false);}xx+=widths[j];});cy+=h;});
        };
        table(x,'BATTING',bh,batting[i],batWidths);table(x+col+gap,'BOWLING · '+bowlingTeamName(i),oh,bowling[i],bowlWidths);
        const spare=batH-bowlH;
        if(spare>=84){const hx=x+col+gap+10, hy=top+headerH+bowlH+10, hw=col-20, hh=Math.min(spare-12,88);panel(hx,hy,hw,hh,'#0b2843',8,'#36a9d6');text('INNINGS HIGHLIGHTS',hx+10,hy+6,hw-20,13,'#83dff5',true,true);inningsHighlights(i).forEach(([label,value],j)=>{const cw=hw/3;text(label,hx+j*cw+5,hy+25,cw-10,12,'#83dff5',true,true);text(value,hx+j*cw+5,hy+40,cw-10,19,'#ffe18b',true,true);});}
        cursor+=teamH+8;
        const entries=fowEntries(i), fullW=W-2*pad;
        panel(pad,cursor,fullW,30,'#164661',7);text('FALL OF WICKETS',pad+12,cursor+6,fullW-24,15,'#ffe18b',true);cursor+=35;
        const ncols=Math.max(1,Math.min(entries.length,Math.max(6,Math.min(11,Math.floor(fullW/150))))), tileW=(fullW-(ncols-1)*4)/ncols;
        for(let k=0;k<entries.length;k+=ncols){const group=entries.slice(k,k+ncols),sz=14;
          const tileH=53+Math.max(...group.map(e=>wrap(e.batter,tileW-16,sz,true).length*Math.ceil(sz*1.18)));
          group.forEach((e,j)=>{const xx=pad+j*(tileW+4);panel(xx,cursor,tileW,tileH,'#0b2843',7,wicketTone(e.wicket));text(`${e.wicket}-${e.scoreText.split('/')[0]}`,xx+8,cursor+6,tileW-16,16,'#ffe18b',true,true);text(e.batter,xx+8,cursor+26,tileW-16,sz,'#f4faff',true,true);text(`${e.over} Ov`,xx+8,cursor+tileH-22,tileW-16,13,'#83dff5',true,true);});cursor+=tileH+4;}
        if(!entries.length)cursor+=text(fowText(i),pad,cursor,fullW,16,'#f4faff',true,true)+4;
        if(i===0){panel(pad+fullW*.25,cursor,fullW*.5,38,'#0b2843',16,'#48deff');text(`TARGET → ${target}`,pad+fullW*.25+12,cursor+8,fullW*.5-24,20,'#ffe18b',true,true);cursor+=45;}cursor+=5;
      });
      y=cursor;
      const resultSize=fitSize(match.result || 'MATCH COMPLETE',W-2*pad-28,36,20,true,2); const resultH=wrap(match.result || 'MATCH COMPLETE',W-2*pad-28,resultSize,true).length*Math.ceil(resultSize*1.18)+24; panel(pad,y,W-2*pad,resultH,'#0b2843',10,'#e8bb58'); text(match.result || 'MATCH COMPLETE',pad+14,y+12,W-2*pad-28,resultSize,'#ffe18b',true,true);y+=resultH+6;
      const awards=[['MAN OF THE MATCH',match.mom],['COOL PLAYER OF THE MATCH',match.cpom]] as const;
      const chartY=y, chartW=col, chartH=176, awardX=pad+col+gap;
      panel(pad,chartY,chartW,chartH,'#0b2843');
      text(`RUN PROGRESSION · ${chartLabel}`,pad+5,chartY+3,chartW-10,15,'#83dff5',true,true);
      const plotX=pad+36, plotY=chartY+30, plotW=chartW-48, plotH=99;
      tasks.push(()=>{
        const xx=(n:number)=>plotX+(n-finalWorm.L)/(finalWorm.W-finalWorm.L-finalWorm.R)*plotW;
        const yy=(n:number)=>plotY+(n-10)/(finalWorm.H-finalWorm.B-10)*plotH;
        const colors=light?['#007c9c','#a86b00']:['#2de9ff','#ffc74b'];
        ctx.font='12px Arial';ctx.textBaseline='middle';ctx.textAlign='right';
        for(const t of finalWorm.yTicks){const py=yy(finalWorm.y(t));ctx.strokeStyle=light?'#7995a8':'#58758c';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(plotX,py);ctx.lineTo(plotX+plotW,py);ctx.stroke();ctx.fillStyle=colorFor('#f4faff');ctx.fillText(String(t),plotX-4,py);}
        ctx.strokeStyle=colorFor('#ffe18b');ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(plotX,yy(finalWorm.targetY));ctx.lineTo(plotX+plotW,yy(finalWorm.targetY));ctx.stroke();ctx.setLineDash([]);
        finalWorm.lines.forEach((line,i)=>{ctx.beginPath();line.split(' ').forEach((point,j)=>{const [px,py]=point.split(',').map(Number);if(j===0)ctx.moveTo(xx(px),yy(py));else ctx.lineTo(xx(px),yy(py));});ctx.strokeStyle=colors[i];ctx.lineWidth=2.8;ctx.stroke();});
        finalWorm.wk.forEach(w=>{ctx.beginPath();ctx.arc(xx(w.cx),yy(w.cy),3,0,Math.PI*2);ctx.fillStyle='#ef4444';ctx.fill();});
        ctx.textAlign='center';ctx.fillStyle=colorFor('#f4faff');finalWorm.xTicks.filter((_,i)=>i%Math.max(1,Math.ceil(finalWorm.xTicks.length/9))===0).forEach(o=>ctx.fillText(String(o),xx(finalWorm.x(o*6)),plotY+plotH+12));
        ctx.textAlign='right';ctx.fillStyle=colorFor('#ffe18b');ctx.fillText(`TARGET ${finalWorm.target}`,plotX+plotW,Math.max(plotY+5,yy(finalWorm.targetY)-7));
      });
      text(`${shortTeams[0]} (blue) · ${shortTeams[1]} (gold) · Wicket (red) · Overs`,pad+4,chartY+153,chartW-8,13,'#f4faff',true,true);
      const awardHeights=awards.map(([label,a])=>wrap(label,col-24,18,true).length*22+wrap(a?.name||'Not provided',col-16,27,true).length*32+(a?.impact?wrap(a.impact,col-16,16).length*19:0)+22);
      const bottomH=Math.max(chartH,awardHeights[0]+awardHeights[1]+5);
      const extra=(bottomH-5-awardHeights[0]-awardHeights[1])/2;
      let ay=chartY;
      awards.forEach(([label,a],i)=>{const [bg,end,border,band,title,name,points]=AWARD_COLORS[theme][i];const h=awardHeights[i]+extra;panel(awardX,ay,col,h,bg,7,border,end);const labelH=wrap(label,col-24,18,true).length*Math.ceil(18*1.18);const nm=a?.name||'Not provided',sz=fitSize(nm,col-16,27,17,true,2);const nh=wrap(nm,col-16,sz,true).length*Math.ceil(sz*1.18);const ph=a?.impact?wrap(a.impact,col-16,16).length*Math.ceil(16*1.18):0;const bandH=labelH+4;let yy=ay+Math.max(3,(h-bandH-4-nh-(ph?ph+2:0))/2);panel(awardX+8,yy,col-16,bandH,band,10,border);text(label,awardX+12,yy+2,col-24,18,title,true,true);yy+=bandH+4;yy+=text(nm,awardX+8,yy,col-16,sz,name,true,true);if(a?.impact)text(a.impact,awardX+8,yy+2,col-16,16,points,false,true);ay+=h+5;});
      y=chartY+bottomH+6;
      if(match.warnings?.length){const warning=`DATA CHECK: ${match.warnings.join(" · ")}`;const h=wrap(warning,W-2*pad-16,14).length*17+10;panel(pad,y,W-2*pad,h,"#0b2843");text(warning,pad+8,y+5,W-2*pad-16,14,"#ffe18b",true);y+=h+4;}
      if(dismissalByInnings.some(m=>m.size)){const note='Dismissal details are simulated, not official records.';const h=wrap(note,W-2*pad-16,13).length*16+6;text(note,pad+8,y+3,W-2*pad-16,13,'#a9c9dc',false,true);y+=h;}
      const footer = `©️ FCL ONLINE`;
      const footerH=38;
      panel(pad,y,W-2*pad,footerH,'#0b2843',9,'#35cce8');text(footer,pad+14,y+8,W-2*pad-28,19,'#83dff5',true,true);y+=footerH+10;
      return {tasks,height:y};
      };
      // Reflow at a wider logical width before uniform scaling. This keeps both physical margins fixed and preserves glyph aspect ratios.
      let contentScale=1, design=layout(outputW,contentScale), upper=1;
      for(let pass=0;pass<24 && design.height*contentScale>outputH-48;pass++){
        upper=contentScale;
        contentScale*=Math.min(.96,(outputH-48)/(design.height*contentScale));
        design=layout(outputW/contentScale,contentScale);
      }
      // Recover as much type size as possible after the wider layout reduces wrapping.
      for(let pass=0;pass<12 && upper-contentScale>.0005;pass++){
        const candidate=(upper+contentScale)/2, trial=layout(outputW/candidate,candidate);
        if(trial.height*candidate<=outputH-48){contentScale=candidate;design=trial;}else upper=candidate;
      }
      if(design.height*contentScale>outputH-48)throw new Error('Scorecard cannot fit safely');
      canvas.width=outputW;canvas.height=outputH;
      const W=outputW;
      ctx.fillStyle=light?'#edf5fc':'#071b33';ctx.fillRect(0,0,W,canvas.height);
      if(photo){const scale=Math.max(W/photo.width,canvas.height/photo.height);const w=photo.width*scale,h=photo.height*scale;ctx.drawImage(photo,(W-w)/2,(canvas.height-h)/2,w,h);}
      ctx.fillStyle=light?'rgba(224,238,250,.72)':'rgba(0,13,32,.72)';ctx.fillRect(0,0,W,canvas.height);
      for(const [cx,cy,c] of [[0,0,'#009dff55'],[W,0,'#32dfff44'],[W,canvas.height,'#c3448950'],[0,canvas.height,'#00a88b44']] as const){const g=ctx.createRadialGradient(cx,cy,0,cx,cy,520);g.addColorStop(0,c);g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(0,0,W,canvas.height);}
      ctx.save();const rim=ctx.createLinearGradient(0,0,W,canvas.height);rim.addColorStop(0,'#41eaff');rim.addColorStop(.28,'#e9cc79');rim.addColorStop(.55,'#62baff');rim.addColorStop(.8,'#e9cc79');rim.addColorStop(1,'#41eaff');ctx.strokeStyle=rim;ctx.shadowColor='#31ceff';ctx.shadowBlur=12;ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(12,12,W-24,canvas.height-24,14);ctx.stroke();ctx.restore();
      const offsetY=(canvas.height-design.height*contentScale)/2;
      ctx.save();ctx.translate(0,offsetY);ctx.scale(contentScale,contentScale);design.tasks.forEach(draw=>draw());ctx.restore();
      return canvas;
  };

  const downloadSummary = async () => {
    try {
      const canvas = await renderScorecard();
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw new Error('Image export failed');
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=scorecardFilename(match);document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch { window.alert('Could not download the scorecard. Please try again.'); }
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
        <button type="button" data-tone="nav" onClick={prevOver} disabled={preToss} title="Previous over" aria-label="Previous over">⏮ <span>Over</span></button>
        <button type="button" data-tone="nav" onClick={()=>go(position-1)} disabled={preToss} title="Previous ball" aria-label="Previous ball">◀ <span>Ball</span></button>
        <button type="button" data-tone="play" onClick={togglePlay} disabled={!balls.length} title="Play / pause (Space)">{playing?'Ⅱ Pause':'▶ Play'}</button>
        <button type="button" data-tone="nav" onClick={()=>go(position+1)} disabled={preToss} title="Next ball" aria-label="Next ball"><span>Ball</span> ▶</button>
        <button type="button" data-tone="nav" onClick={nextOver} disabled={preToss} title="Next over" aria-label="Next over"><span>Over</span> ⏭</button>
        <button type="button" data-tone="innings" onClick={endInnings} disabled={!balls.length||ended} title={position<firstLength?'Finish first innings':'Finish second innings'}>⏩ Innings</button>
        <button type="button" data-tone="end" onClick={endMatch} title="End match and view result">■ End</button>
        {ended&&<button type="button" data-tone="nav" onClick={()=>{if(inStage)void restoreStage();setSummaryClosed(false);setManualSummary(false);}}>▤ Scorecard</button>}{ended&&<button type="button" data-tone="nav" onClick={()=>void copyShortSummary()}>{copyStatus||'▣ Copy'}</button>}<button type="button" data-tone="settings" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}>⚙ {expanded?'Less':'More'}</button>
      </div>
      {expanded&&<div className={styles.dockOptions}>
        <div className={styles.dockGroup}><small>NAVIGATION</small><div><button type="button" onClick={()=>go(0,false)}>↺ Restart</button><button type="button" disabled={preToss} onClick={prevKey} title="Previous highlight">⭐ ◀</button><button type="button" disabled={preToss} onClick={nextKey} title="Next highlight">⭐ ▶</button></div></div>
        <div className={styles.dockGroup}><small>PLAYBACK</small><div><label>Speed <select aria-label="Replay speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{SPEEDS.map(v=><option key={v} value={v}>{v===DEFAULT_SPEED?v.toFixed(2):v}×</option>)}</select></label><button type="button" aria-pressed={mode==='full'} onClick={()=>setMode('full')}>Full</button><button type="button" aria-pressed={mode==='highlights'} onClick={()=>setMode('highlights')}>⭐ Highlights</button></div></div>
        <div className={styles.dockGroup}><small>AUDIO</small><div><button type="button" aria-pressed={voice} onClick={()=>setVoice(v=>!v)}>🎙 Voice</button><button type="button" onClick={()=>{ensureAudio();setMuted(m=>!m);}} aria-label="Toggle sound">{muted||volume===0?'🔇':'🔊'}</button><input type="range" min={0} max={100} value={volume} onChange={e=>{ensureAudio();setVolume(Number(e.target.value));setMuted(false);}} aria-label="Volume"/></div></div>
        <div className={styles.dockGroup}><small>DISPLAY</small><div><button type="button" onClick={()=>setTheme(t=>t==='light'?'dark':'light')}>{theme==='light'?'☾ Dark':'☀ Light'}</button><button type="button" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button><button type="button" aria-pressed={lang==='bn'} onClick={()=>setLang('bn')}>বাংলা</button><button type="button" onClick={inStage?()=>void restoreStage():toggleFullScreen}>{inStage?'Restore dashboard':fullScreen?'⤢ Exit':'⛶ Full'}</button></div></div>
      </div>}
    </div>;
  };

  const stadiumView = (
    <div className={`${styles.stadium} ${tag === 'six' ? styles.stadiumSix : ''} ${stageMode==='focus'?styles.stageFocus:stageMode==='full'?styles.stageFull:''}`}>
            <div className={styles.stageWindowActions}>
              {(stageMode!=='normal'||fullScreen) && <button type="button" className={styles.dockToggle} onClick={()=>setStageControlsVisible(v=>!v)} aria-expanded={stageControlsVisible} title={stageControlsVisible?'Hide replay controls':'Show replay controls'}>{stageControlsVisible?'⌄ Hide':'⚙ Controls'}</button>}
              {stageMode !== 'normal' && <button type="button" onClick={togglePlay} disabled={!balls.length} aria-label={playing?'Pause':'Play'} title={playing?'Pause':'Play'}>{playing?'Ⅱ':'▶'}</button>}
              {stageMode !== 'normal' && <button type="button" onClick={()=>setMuted(m=>!m)} aria-label="Toggle sound" title="Toggle sound">{muted?'🔇':'🔊'}</button>}
              {stageMode === 'normal' && <button type="button" onClick={e=>{setStageOrigin(e.currentTarget.closest(`.${styles.mobileStage}`)?'mobile':'desktop');setStageMode('focus');}} title="Theater mode — screen only" aria-label="Theater mode">▣</button>}
              {stageMode !== 'full' && <button type="button" onClick={e=>{const el=e.currentTarget.closest<HTMLElement>(`.${styles.stadium}`);if(el)void expandStage(el);}} title="Fullscreen screen only" aria-label="Fullscreen screen only">⛶</button>}
              {stageMode !== 'normal' && <button type="button" onClick={()=>void restoreStage()} title="Minimize / restore dashboard" aria-label="Minimize / restore dashboard">▁</button>}
            </div>
            {(stageMode!=='normal'||fullScreen)&&stageControlsVisible&&<div className={styles.stageDock}>{replayControls(true)}</div>}
            <div className={styles.stadiumPhoto} role="img" aria-label="Photographic night cricket stadium background" />
            <div className={styles.stadiumShade} />
            <div className={styles.stadiumScan} />
            {ppActive && ppIntro && nextPpBall && <div key={ppKey} className={`${styles.ppSplash} ${nextPpMode?.startsWith('bat')?styles.ppBat:styles.ppBowl} ${nextPpMode?.endsWith('spp')?styles.ppSuper:''}`} role="status"><div className={styles.ppSweep}/><small>FCL LIVE TV · OVER {nextPpBall.overIndex+1}</small><b>{ppIntro.hype}</b><strong>{ppIntro.label}</strong><span>{ppIntro.rule}</span><em>{ppIntro.outro}</em><i className={styles.ppTimer}/></div>}
            {burstClass && <div key={`burst-${position}`} className={`${styles.burst} ${burstClass}`} />}
            <span className={styles.replayLabel}><span className={styles.liveDot} /> REPLAY · FCL LIVE TV</span>
            <span className={styles.simulatedLabel}>VIRTUAL BROADCAST · NOT LIVE FOOTAGE</span>
            {position === 0 && !ended && tossPhase === 0 && <div className={styles.introCard}>
              <span>FCL NATIONAL CRICKET GROUND</span>
              <strong>{match.innings[0].team} VS {match.innings[1].team}</strong>
              <small>PRESS PLAY TO START THE VIRTUAL REPLAY</small>
            </div>}

            {position === 0 && !ended && tossPhase >= 1 && tossPhase <= 6 && <div className={`fcl-toss fcl-opening-${tossPhase}`} role="status"><div className={styles.tossEffects} aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{left:`${8+(i*37)%85}%`,top:`${6+(i*23)%88}%`,animationDelay:`${i*.13}s`}}/>)}</div>
              {tossPhase === 1 ? <div className="v8-opening"><img src="/fcl-logo.png" alt="FCL"/><small>FCL LIVE TV · {specialTitle || 'MATCH PRESENTATION'}</small><div className="v8-faceoff"><b>{match.innings[0].team}</b><em>VS</em><b>{match.innings[1].team}</b></div><div className="v8-meta">{dateText(match.date)} · {match.startTime||'—'} · {match.format||'CRICKET'} · {limit} OVERS</div><small>{match.venue||'Venue not recorded'}</small><p>{lang==='bn'?'স্বাগতম! আজকের এই দুর্দান্ত ক্রিকেট লড়াইয়ের প্রতিটি বল উপভোগ করুন।':'Ladies and gentlemen, welcome! Two teams, one battlefield. Enjoy every thrilling moment!'}</p></div> : tossPhase <= 5 ? <>
              <small className="fcl-toss-kicker">OFFICIAL MATCH TOSS · FCL SILVER COIN</small>
              <SilverCoin key={tossPhase===4?'flight':tossPhase===5?'landed':'still'} playing={playing} flipping={tossPhase===4} landed={tossPhase===5} face={tossPhase>=4?landingFace:'HEADS'}/>
              {tossPhase===2?<strong>THE OFFICIAL FCL COIN</strong>:tossPhase===3?<strong>{match.innings[coinCall.caller].team} CALLS {coinCall.face}</strong>:tossPhase===4?<strong>COIN IN THE AIR...</strong>:<div className="fcl-toss-result"><strong>{tossWinner>=0?`${match.innings[tossWinner].team} WON THE TOSS`:'RECORDED TOSS RESULT'}</strong><p>{match.toss || 'Toss result not recorded'}</p></div>}
              <small>VIRTUAL CALL &amp; COIN · {tossPhase===5?'RECORDED RESULT':'REPLAY RECONSTRUCTION'}</small>
              </> : <><small>FCL LIVE TV</small><strong>LET THE MATCH BEGIN!</strong><small>{match.innings[0].team} BATS FIRST</small></>}
            </div>}
            {countdownActive && <div className={styles.inningsCountdown} role="status" aria-live="polite"><div className={styles.countdownRings} aria-hidden="true"/><div className={styles.countdownContent}><small>FCL LIVE TV · {startBoundary===0?'FIRST':'SECOND'} INNINGS</small><span>{match.innings[startBoundary===0?0:1].team}</span><strong key={countdownTick} className={countdownTick===0?styles.countdownStart:styles.countdownNumber}>{countdownTick===0?"LET’S START!":countdownTick}</strong><em>{countdownTick===0?'THE ACTION BEGINS':'GET READY FOR THE ACTION'}</em></div></div>}
            {position > 0 && cur && !skipResult && !celebration && !atBreak && !ended && <div key={`event-${position}`} className={`${styles.eventFlash} ${eventClass}`}>
              <span className={styles.eventMeta}>BALL {cur.over} · {cm?.lead}</span>
              <strong>{cm?.big}</strong>{cur.wicket && dismissalByInnings[idx].get(cur.batterIndex) && <span className={styles.eventSub}>{dismissalByInnings[idx].get(cur.batterIndex)} · Estimated replay</span>}
              
            </div>}

            {atBreak && !celebration && !countdownActive && <div className={styles.breakCard}>
              <b>INNINGS BREAK</b>
              <strong>{match.innings[0].team} {match.innings[0].total}/{match.innings[0].wickets}</strong>
              <span>{match.innings[1].team} NEED {target} TO WIN</span>
            </div>}

            {situation && !ended && !milestones.length && <div className="v8-pressure">{situation}</div>}
            {chasing && !ended && !ppActive && !celebration && <FloatingStagePanel title="AT THE SAME STAGE" className={styles.sameStageBox} layout={comparisonLayout} update={setComparisonLayout}><small>{comparable?(simulated?'EST.':'LIVE'):'FINAL REF.'}</small><div className={styles.sameStageGrid}><div><span>{shortTeams[0]}</span><b>{comparable?`${previousScore}/${previousWickets}`:`${match.innings[0].total}/${match.innings[0].wickets}`}</b><em>{comparable?'1ST INN':'FINAL'}</em></div><div><span>{shortTeams[1]}</span><b>{live.score}/{live.wickets}</b><em>{live.oversText} OV</em></div></div><p className={comparable?(delta>0?styles.ahead:delta<0?styles.behind:''):''}>{comparable?(delta===0?'LEVEL ON RUNS':`${Math.abs(delta)} RUNS ${delta>0?'AHEAD':'BEHIND'}`):'FINAL SCORE REFERENCE'}</p></FloatingStagePanel>}
            {(stageMode!=='normal'||fullScreen) && !preToss && !ended && !celebration && !atBreak && !ppActive && <FloatingStagePanel title={`🎙 COMMENTARY · ${simulated?'REPLAY':'LIVE'}`} className={styles.stageCommentary} layout={commentaryLayout} update={setCommentaryLayout}>{stageFeed.length ? stageFeed.map(b=>{const c=commentaryFor(b,lang,match,balls,limit);return <button type="button" key={b.ballInInnings} className={styles.stageCommentaryRow} onClick={()=>go(posOf(b),false)}><b>{b.over}</b><span>{c.lead}<strong className={styles.floatEvent} data-event={c.tag}>{c.headline}</strong>{c.detail}{c.telemetry&&<span className={styles.floatTelemetry}>{c.telemetry}</span>}{c.humor&&<span className={styles.floatHumor}>😄 {c.humor}</span>}{c.verdict&&<span className={c.verdictTone==='funny'?styles.floatHumor:styles.floatVerdict}>{c.verdictTitle} · {c.verdict}</span>}</span></button>;}):<p className={styles.stageCommentaryEmpty}>Commentary will appear here.</p>}</FloatingStagePanel>}

            {naturalEnd && !celebration && finishPhase<3 && <div className="v8-fireworks" aria-hidden="true">{Array.from({length:5},(_,j)=><div key={j} className="v8-fire-center" style={{left:`${[12,82,48,25,70][j]}%`,top:`${[22,30,12,62,55][j]}%`,animationDelay:`${j*.35}s`}}>{Array.from({length:16},(_,i)=><i key={i} style={{background:['#ffe16b','#35dfff','#ff6687','#fff'][j%4],color:['#ffe16b','#35dfff','#ff6687','#fff'][j%4],transform:`rotate(${i*22.5}deg)`,animationDelay:`${j*.35}s`}}/>)}</div>)}</div>}
            {celebration && (!skipResult || selectedMoment) && <div key={`${position}-${finishPhase}-${milestoneIndex}-${celebration.title}`} className="v8-celebration"><img src={photoFor(celebration.name,selectedMoment?.team ?? (ended&&award?undefined:celebration.name===cur?.bowler?match.innings[1-idx].team:innings.team))} alt={celebration.name} onError={e=>{if(!e.currentTarget.src.includes('Placeholder'))e.currentTarget.src='/FCL Cricket Avatar Placeholder.jpg';}}/><div><small>{celebration.estimated?'ESTIMATED REPLAY · ':''}FCL LIVE TV</small><strong>{celebration.title}</strong><b>{celebration.name}</b><em>{celebration.stat}</em><p>{lang==='bn'?celebration.detailBn:celebration.detailEn}</p></div></div>}
            {ended && !celebration && <div className={`${styles.endOverlay} ${styles.premiumResult}`}>
              <div className={styles.victoryFx} aria-hidden="true">{Array.from({length:24},(_,n)=><i key={n} style={{left:`${(n*43)%100}%`,animationDelay:`${(n%9)*.16}s`,background:['#f9d56e','#55eaff','#ffffff'][n%3]}}/>)}</div><div className={styles.resultKicker}><span className={styles.victoryTrophy}>🏆</span><div>MATCH COMPLETE <span>FINAL RESULT</span></div></div>
              <strong className={styles.resultWinner}>{match.result || 'Match finished'}</strong>
              <div className={styles.resultScores}>{([0,1] as const).map(i=>{const inn=match.innings[i],t=top(i);return <div key={i} className={styles.resultTeam} data-team={i} data-winner={norm(match.winner||'')===norm(inn.team)}><span>{inn.team}</span><strong>{inn.total}/{inn.wickets} <small>({inn.overs} OV)</small></strong>{t.bat&&<p>🏏 {t.bat.name} <b>{t.bat.runs} ({t.bat.balls})</b></p>}{t.bowl&&<p>🎯 {t.bowl.name} <b>{t.bowl.wickets}/{t.bowl.runs} ({t.bowl.overs})</b></p>}</div>;})}</div>
              <div className={styles.resultAwards}>{([['MAN OF THE MATCH',match.mom],['COOL PLAYER OF THE MATCH',match.cpom]] as const).map(([label,a],i)=><div key={label} data-award={i}><span>{i===0?'🏆':'★'} {label}</span><strong>{a?.name||'Not recorded'}</strong>{a?.impact&&<small>{a.impact}</small>}</div>)}</div>
              <div className={styles.resultBrand}><img src="/fcl-logo.png" alt=""/> ©️ FCL ONLINE</div>
            </div>}

            <div className={`fcl-tv-strip fcl-premium-strip fcl-event-${tag||'idle'} ${cur&&powerplayAt(match,cur.overIndex,cur.inningsIndex)?'fcl-strip-pp':''}`} aria-label="Replay broadcast score" style={preToss?{display:"none"}:undefined}>
              <div className={`fcl-tv-team fcl-tv-team-${idx}`} title={innings.team}><small>BATTING</small><strong>{shortTeams[idx]}</strong><small>{idx===0?'1ST INN':'2ND INN'}</small></div>
              <div className="fcl-tv-score"><strong>{live.score}/{live.wickets}</strong><small>{live.oversText} OV</small><small className="fcl-strip-rate">CRR {two(live.crr)}</small></div>
              <div className="fcl-tv-bat">
                <small className="fcl-pro-label">{cur?.wicket ? "DISMISSED BATTER" : "CURRENT BATTER"}</small>
                <div className="fcl-tv-line"><span title={striker?.name}>{cur?.wicket ? 'OUT · ' : '▸ '}{striker?.name.replace(/\*$/, '') || '—'}</span><strong>{striker ? `${striker.runs} (${striker.balls})` : '—'}</strong></div>{striker&&<div className={styles.stripBoundaries}><span>4s <b>{striker.fours}</b></span><span>6s <b>{striker.sixes}</b></span><span>SR <b>{striker.balls?two(striker.sr):'—'}</b></span></div>}
                <div className="fcl-tv-line">{cur?.wicket ? <span className={styles.stripDismissal} title={dismissalByInnings[idx].get(cur.batterIndex)||'Dismissal details not recorded'}>{dismissalByInnings[idx].get(cur.batterIndex)?`${dismissalByInnings[idx].get(cur.batterIndex)} · Est.`:'Dismissal details not recorded'}</span> : <><small>NEXT</small><span title={nextBatter?.name}>{nextBatter?.name.replace(/\*$/, '') || '—'}</span></>}</div>
              </div>
              <div className="fcl-tv-format"><strong>FCL</strong><small>{match.format || 'CRICKET'}</small></div>
              <div className={`fcl-tv-team fcl-tv-team-${1 - idx}`} title={match.innings[1 - idx].team}><small>BOWLING</small><strong>{shortTeams[1 - idx]}</strong></div>
              <div className="fcl-tv-bowl">
                <small className="fcl-pro-label">CURRENT BOWLER</small>
                <div className="fcl-tv-line"><span title={live.bowlerName}>{live.bowlerName}</span><strong>{activeBowler ? `${activeBowler.wickets}-${activeBowler.runs} (${activeBowler.overs})` : '0-0 (0.0)'}</strong></div>
                <div className="fcl-strip-economy">ECON <b>{activeBowler&&activeBowler.legalBalls?two(activeBowler.economy):'—'}</b></div>
                <div className="fcl-tv-over"><small>THIS OVER{cur&&powerplayAt(match,cur.overIndex,cur.inningsIndex)?` · ${powerplayAt(match,cur.overIndex,cur.inningsIndex)?.toUpperCase()}`:""}</small><div className="fcl-tv-balls">{(thisOver?.balls ?? []).map(b => <i key={b.ballInInnings} className={`fcl-tv-ball-${ballTag(b)}`}>{chipLabel(b)}</i>)}{Array.from({length: Math.max(0, 6 - (thisOver?.balls.filter(b => b.legal).length ?? 0))}, (_, i) => <i key={`empty-${i}`} className="fcl-tv-empty">–</i>)}</div></div>
              </div>
              {chasing && <div className="fcl-tv-chase">TARGET {target} · NEED {live.need} FROM {live.ballsLeft} BALLS · RRR {live.rrr!==null?two(live.rrr):'—'}</div>}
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
          </div>
  );

  return <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={boxRef} className={`${styles.modal} ${theme === 'light' ? styles.light : ''} ${stageMode!=='normal'?styles.stageOnly:''}`} role="dialog" aria-modal="true" aria-label={`${match.title || 'Cricket'} Virtual TV`}>
      <header className={styles.head}>
        <div className={styles.brand}><img src="/fcl-logo.png" alt="FCL official logo" /><span>FCL <em>LIVE TV</em></span></div>
        <div className={styles.matchHeading}><span className={styles.ribbon}>SPECIAL CRICKET MATCH</span><strong>{match.title || `${match.innings[0].team} vs ${match.innings[1].team}`}</strong></div>
        <div className={styles.headActions}><button type="button" className={styles.iconBtn} onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>{theme === 'light' ? '☾ Dark' : '☀ Light'}</button><span className={styles.live}><span className={styles.dot} /> VIRTUAL LIVE</span><button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close TV">✕</button></div>
      </header>

      <div className={styles.scoreHero} style={preToss?{display:"none"}:undefined}>
        <div className={`${styles.heroTeam} ${idx === 0 && !ended && !atBreak ? styles.heroOn : ''}`}>
          <span className={styles.teamIcon}>🏏</span>
          <div><span>{match.innings[0].team}</span><strong>{s0.text} <small>({s0.overs} Ov)</small></strong></div>
        </div>
        <div className={styles.heroCenter}>
          <strong>{heroTitle}</strong>
          <span>{heroSub}</span>
        </div>
        <div className={`${styles.heroTeam} ${idx === 1 && chasing && !ended ? styles.heroOn : ''}`}>
          <span className={styles.teamIcon}>🏏</span>
          <div><span>{match.innings[1].team}</span><strong>{s1.text} <small>({s1.overs} Ov)</small></strong></div>
        </div>
      </div>

      <div className={`${styles.infoBar} fcl-match-info`}>
        <span>🏆 {match.format || 'CRICKET'}</span><span>🏟️ {match.venue || 'FCL National Cricket Ground'}</span><span>📅 {dateText(match.date)}</span>
        <span>⏰ START: {match.startTime || '—'}</span><span>🏁 END: {match.endTime || '—'}</span><span>⏱ DURATION: {match.duration || '—'}</span>
        <span>🎬 {summaryOnly ? 'RECORDED SCORECARD ONLY' : simulated ? 'SIMULATED REPLAY' : 'OFFICIAL BALL-BY-BALL'}</span>
      </div>

      <div className={`${styles.mobileStage} ${stageMode!=='normal'&&stageOrigin==='mobile'?styles.stageActive:stageMode!=='normal'?styles.stageInactive:''}`}>{stadiumView}</div>
      <nav className={styles.mobileNav} aria-label="Replay details" style={preToss?{display:"none"}:undefined}>
        <button type="button" onClick={() => jumpToPanel(commentaryRef.current)}>🎙 Commentary</button>
        <button type="button" onClick={() => jumpToPanel(scorecardRef.current)}>▤ Scorecard</button>
        <button type="button" onClick={() => jumpToPanel(squadsRef.current)}>🏏 Squads</button>
      </nav>
      <div className={styles.mainGrid}>
        <aside ref={squadsRef} className={styles.squads}>
          {match.innings.map((inn, i) => <section className={styles.panel} key={inn.team}>
            <h3>🏏 {inn.team} SQUAD</h3>
            <ol>{squadOf(inn.team, i).map((name, j) => {
              const isStriker = !preToss && i === idx && !ended && !!striker && sameName(name, striker.name);
              const isBowler = i !== idx && !ended && position > 0 && sameName(name, live.bowlerName);
              return <li key={`${name}-${j}`} className={isStriker || isBowler ? styles.squadActive : ''}>{name}{isStriker && <em>🏏 BATTING</em>}{isBowler && <em>🎯 BOWLING</em>}</li>;
            })}</ol>
          </section>)}
        </aside>

        <main className={styles.center}>
          <div className={`${styles.desktopStage} ${stageMode!=='normal'&&stageOrigin==='desktop'?styles.stageActive:stageMode!=='normal'?styles.stageInactive:''}`}>{stadiumView}</div>

          <section ref={scorecardRef} className={`${styles.panel} ${styles.scorecard}`} style={preToss?{display:"none"}:undefined}>
            <h3>📋 LIVE SCORECARD
              <span className={styles.viewSwitch}>
                {(['live', 0, 1] as ViewInnings[]).map(v => <button type="button" key={String(v)} className={viewInnings === v ? styles.tabOn : ''} onClick={() => setViewInnings(v)}>{v === 'live' ? 'LIVE' : v === 0 ? 'INN 1' : 'INN 2'}</button>)}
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

        <aside className={styles.right} style={preToss?{display:"none"}:undefined}>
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
                  const c = commentaryFor(b, lang, match, balls, limit);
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
                const c = commentaryFor(b, lang, match, balls, limit);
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
              <line x1={worm.L} x2={worm.W - worm.R} y1={worm.targetY} y2={worm.targetY} className={styles.targetLine} />
              <text x={worm.W - worm.R} y={worm.targetY - 3} className={styles.axisGold} textAnchor="end">TARGET {worm.target}</text>
              <polyline points={worm.lines[0]} className={styles.lineA} />
              <polyline points={worm.lines[1]} className={styles.lineB} />
              {worm.wk.map((w, i) => <circle key={i} cx={w.cx} cy={w.cy} r={3.2} className={styles.wkDot} />)}
            </svg>
            <p className={styles.legend}><span className={styles.keyA} />{match.innings[0].team} <span className={styles.keyB} />{match.innings[1].team} <span className={styles.keyW} />Wicket</p>
          </section>

        </aside>
        <p className={`${styles.disclaimer} ${styles.mobileDisclaimer}`}>ⓘ Virtual reconstruction, not real footage. Delivery order, bowling allocation and shot descriptions may differ from recorded figures. Crowd sound is synthesised.</p>
      </div>

      <footer className={styles.controls}>{replayControls(false)}</footer>
      {ended && !summaryClosed && !selectedMoment && !milestoneActive && (summaryOnly || skipResult || finishPhase>=3) && <div className={`fcl-final-sheet fcl-final-${theme} fcl-final-instant`} role="region" aria-label="Final match scorecard">
        <div className="fcl-final-inner" style={{width:'min(100%, 1120px)'}}> 
          <div className="fcl-final-head" style={{marginBottom:8,justifyContent:'flex-end'}}><div className="fcl-final-actions" style={{width:'100%'}}><button type="button" onClick={() => setTheme(t=>t==='light'?'dark':'light')}>{theme==='light'?'☾ Dark':'☀ Light'}</button><button type="button" onClick={downloadSummary}>↓ Download PNG</button><button type="button" onClick={()=>void copyShortSummary()}>{copyStatus||"Copy Short Summary"}</button><button type="button" onClick={()=>setManualSummary(v=>!v)}>View Summary</button><button type="button" onClick={() => setSummaryClosed(true)}>✕ Close</button></div></div>
          {manualSummary&&<textarea className={styles.resultText} readOnly value={shortSummary} onFocus={e=>e.currentTarget.select()} aria-label="Short match summary"/>}
          <AutoLayoutScorecardPreview match={match} theme={theme} renderScorecard={renderScorecard}>
          <div className="fcl-final-head"><span className="fcl-final-brand"><img src="/fcl-logo.png" alt="FCL"/><span>FCL LIVE TV <em>FINAL MATCH SCORECARD</em></span></span><span className="fcl-export-live">● LIVE TV</span></div>
          <div className="fcl-final-hero">
            
            {specialTitle && <div className="fcl-special-title">{specialTitle}</div>}
            <h2>{reportTitle}</h2>
          </div>
          <div className="fcl-final-info">{finalMeta.map(([label,value])=><div key={label} className={label==='TOSS'||label==='POWERPLAY'?'fcl-final-wide':undefined}><small>{label}</small>{label==='POWERPLAY' && showPpCards ? <div className="fcl-pp-cards">{ppCards.map(pp=><span key={pp.over}><b>{ppLabel(pp.mode)}</b><small>OVER {pp.over}</small></span>)}</div>:<b>{value}</b>}</div>)}</div>
          <div className="fcl-final-teams">{match.innings.map((inn,i) => { const scoreText = scoreTextOf(inn); return <section key={i} className="fcl-final-team">
            <header style={{background:i===0?'linear-gradient(120deg,#0a3970,#078ec3)':'linear-gradient(120deg,#671a35,#c33c45)'}}><b style={{fontSize:fitFinalTeamSize(inn.team)}}>{inn.team}</b><strong style={{fontSize:fitFinalScoreSize(scoreText)}}>{scoreText}</strong></header>
            <div className="v8-innings-tables"><div><h4>BATTING</h4><table><thead><tr><th>BATTER</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead><tbody>{inn.batters.map((b,j)=><tr key={j}><td>{b.name.replace(/\*$/, '')}{b.out===false?'*':''}{b.out!==false && dismissalByInnings[i].get(j) && <span className={styles.dismissalInfo}>{dismissalByInnings[i].get(j)}</span>}</td><td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td></tr>)}</tbody></table>
            </div><div><h4>BOWLING · {bowlingTeamName(i)}</h4><table><thead><tr><th>BOWLER</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>{finalBowling(i).map((b,j)=><tr key={j}><td>{b.name}{b.remark ? ` (${b.remark})` : ""}</td><td>{b.overs}</td><td>{b.runs}</td><td>{b.wickets}</td></tr>)}</tbody></table>
            {!finalBowling(i).length && <p className="fcl-final-meta">Bowling figures not recorded</p>}{inn.batters.length>finalBowling(i).length+1 && <div className="fcl-innings-highlights"><h4>INNINGS HIGHLIGHTS</h4><div>{inningsHighlights(i).map(([label,value])=><span key={label}><small>{label}</small><b>{value}</b></span>)}</div></div>}</div></div>
          <div className="fcl-fow fcl-inline-fow"><h4>FALL OF WICKETS</h4><div className="fcl-fow-list">{fowEntries(i).map(e=><span key={e.wicket} className="fcl-fow-chip" style={{['--wicket-tone' as string]:wicketTone(e.wicket)}}><span>{e.wicket}-{e.scoreText.split('/')[0]}</span><strong>{e.batter}</strong><small>{e.over} Ov</small></span>)}{!fowEntries(i).length&&<p>{fowText(i)}</p>}</div></div>{i===0&&<div className="fcl-target-band">TARGET ~&gt; {target}</div>}
          </section>; })}</div>

          {summaryOnly && <p className="fcl-validation">A rule-consistent ball sequence could not be reconstructed. Recorded figures are shown without simulated deliveries.</p>}
          {!!match.warnings?.length && <p className="fcl-validation">Data check: {match.warnings.join(" · ")}</p>}
          <div className="fcl-final-result">🏆 {match.result || 'MATCH COMPLETE'}</div>
          <div className="fcl-final-bottom"><div className="fcl-final-chart"><h4>RUN PROGRESSION · {chartLabel}</h4><svg viewBox={`0 0 ${finalWorm.W} ${finalWorm.H}`} role="img" aria-label="Full match run progression">
            {finalWorm.yTicks.map(t=><g key={t}><line x1={finalWorm.L} x2={finalWorm.W-finalWorm.R} y1={finalWorm.y(t)} y2={finalWorm.y(t)} stroke="var(--border)" opacity=".6"/><text x={finalWorm.L-4} y={finalWorm.y(t)+3} fill="var(--fg)" fontSize="8" textAnchor="end">{t}</text></g>)}
            {finalWorm.xTicks.filter((_,i)=>i%Math.max(1,Math.ceil(finalWorm.xTicks.length/9))===0).map(o=><text key={o} x={finalWorm.x(o*6)} y={finalWorm.H-6} fontSize="8" fill="var(--fg)" textAnchor="middle">{o}</text>)}
            <line x1={finalWorm.L} x2={finalWorm.W-finalWorm.R} y1={finalWorm.targetY} y2={finalWorm.targetY} stroke="var(--accent)" strokeDasharray="4 3"/><text x={finalWorm.W-finalWorm.R} y={finalWorm.targetY-3} textAnchor="end" fontSize="8" fill="var(--accent)">TARGET {finalWorm.target}</text>
            {finalWorm.lines.map((points,i)=><polyline key={i} points={points} fill="none" stroke={theme==='light'?(i?'#a86b00':'#007c9c'):(i?'#ffc74b':'#2de9ff')} strokeWidth="2.3"/>)}{finalWorm.wk.map((w,i)=><circle key={i} cx={w.cx} cy={w.cy} r="2.7" fill="#ef4444" stroke="white" strokeWidth=".7"/>)}
          </svg><p><span style={{color:theme==='light'?'#007c9c':'#2de9ff'}}>● {shortTeams[0]}</span> · <span style={{color:theme==='light'?'#a86b00':'#ffc74b'}}>● {shortTeams[1]}</span> · <span style={{color:'#ef4444'}}>●</span> Wicket · Overs</p></div><div className="fcl-final-awards"><div><small>MAN OF THE MATCH</small><b>{match.mom?.name || 'Not provided'}</b>{match.mom?.impact && <span>{match.mom.impact}</span>}</div><div><small>COOL PLAYER OF THE MATCH</small><b>{match.cpom?.name || 'Not provided'}</b>{match.cpom?.impact && <span>{match.cpom.impact}</span>}</div></div>
          </div><>{dismissalByInnings.some(m=>m.size>0)&&<p className="fcl-dismissal-note">Dismissal details are simulated, not official records.</p>}</><p className="fcl-final-meta fcl-premium-footer">©️ FCL ONLINE{match.inferredBalls ? ' · Some balls faced inferred.' : ''}</p>
          </AutoLayoutScorecardPreview>
          {summaryOnly && <p className="fcl-final-meta">Recorded figures only; no rule-consistent replay sequence available.</p>}
          {match.inferredBalls && <p className="fcl-final-meta">Some balls faced inferred.</p>}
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
`}</style>
      <p className={`${styles.disclaimer} ${styles.desktopDisclaimer}`}>ⓘ Virtual reconstruction using the match summary: delivery order, bowling allocation and shot descriptions are generated and may differ from recorded figures. Crowd sound is synthesised, background is illustrative photography, no real player footage. Shortcuts: Space play/pause · ←/→ ball · Shift+←/→ over · F fullscreen · M mute.</p>
    </section>
  </div>;
}
