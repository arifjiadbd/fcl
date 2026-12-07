"use client";

import { useState, useEffect, useRef, useMemo, type RefObject } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import PlayerCardModal from "@/components/PlayerCardModal";
import MonthlyBirthdayPostStudio from "./MonthlyBirthdayPostStudio";

function useIsDark() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const read = () => {
      const h = document.documentElement;
      const b = document.body;
      const dt = (
        h.getAttribute("data-theme") ||
        h.getAttribute("data-mode") ||
        b.getAttribute("data-theme") ||
        ""
      ).toLowerCase();
      if (dt === "dark" || dt === "light") return dt === "dark";

      const cls = `${h.className} ${b.className}`.toLowerCase();
      if (/\blight\b/.test(cls)) return false;
      if (/\bdark\b/.test(cls)) return true;

      const scheme = h.style.colorScheme;
      if (scheme === "light" || scheme === "dark") return scheme === "dark";

      try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return saved === "dark";
      } catch {}

      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    };

    const update = () => setIsDark(read());
    update();

    const obs = new MutationObserver(update);
    const opts = { attributes: true, attributeFilter: ["class", "data-theme", "data-mode", "style"] };
    obs.observe(document.documentElement, opts);
    obs.observe(document.body, opts);
    window.addEventListener("storage", update);

    return () => {
      obs.disconnect();
      window.removeEventListener("storage", update);
    };
  }, []);

  return isDark;
}

interface Player {
  id?: number;
  name: string;
  nickName?: string;
  role: string;
  matches: number;
  runs: number;
  wickets: number;
  champion?: number;
  mom?: number;
  birthday?: string;
  photo?: string;
  photoUrl?: string;
  totalTournament?: number;
  innings?: number;
  notOut?: number;
  fours?: number;
  sixes?: number;
  hatTricks?: number;
  cpom?: number;
  mot?: number;
  cpot?: number;
  runnersUp?: number;
  teammates?: string | number;
  totalFinal?: number;
  lastPlayed?: string;
  highestRunScorer?: number;
  topWicketTaker?: number;
  debutYear?: string;
  debutTournament?: string;
  debutTeam?: string;
  runAvg?: string;
  wkAvg?: string;
}

interface BdayEntry {
  player: Player;
  month: number;
  day: number;
  text: string;
  daysLeft: number;
  daysAgo: number;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_BN = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

const FALLBACK_PHOTO = "/FCL Cricket Avatar Placeholder.jpg";

const FB_PROFILE_URL = "https://www.facebook.com/arifrockss";
const MESSENGER_URL = "https://m.me/arifrockss";

const WISH_MESSAGES = [
  (name: string) => `প্রিয় ${name}, আজ আপনার বিশেষ দিন। মাঠের প্রতিটি চার-ছক্কার মতোই আপনার জীবনও আনন্দে ভরে উঠুক। সুস্বাস্থ্য, সাফল্য ও অফুরন্ত হাসিতে কাটুক আগামীর প্রতিটি দিন। শুভ জন্মদিন!`,
  (name: string) => `শুভ জন্মদিন, ${name}! আপনার অসাধারণ খেলা ও দলের প্রতি নিষ্ঠা আমাদের সবসময় অনুপ্রাণিত করে। আজকের দিনে কামনা করি, আপনার প্রতিটি ইনিংস জয়ের বার্তা বয়ে আনুক।`,
  (name: string) => `জন্মদিনের শুভেচ্ছা, ${name}! এফসিএল পরিবারের পক্ষ থেকে আপনাকে জানাই ভালোবাসা ও অভিনন্দন। মাঠে যেমন লড়াকু, জীবনেও সব বাধা পেরিয়ে সাফল্যের শিখরে পৌঁছান—এই কামনা করি।`,
  (name: string) => `শুভ জন্মদিন ${name}! আপনার চমৎকার পারফরম্যান্স আমাদের সবসময় গর্বিত করে। আপনার জীবন হোক চার-ছক্কায় ভরপুর এক দুর্দান্ত ইনিংস। অনেক অনেক শুভকামনা রইল।`,
  (name: string) => `আশা করি আজকের দিনটি আপনার জন্য দারুণ কিছু বয়ে আনবে, ${name}। মাঠে যেমন সেরাটা দেন, জীবনের প্রতিটি ক্ষেত্রেও তেমনই জয় ছিনিয়ে আনুন—এই শুভকামনা রইল।`,
  (name: string) => `Happy Birthday, ${name}! May your special day bring you immense joy, great health, and countless wonderful moments both on and off the cricket field. Cheers to another great year!`,
  (name: string) => `Wishing a fantastic birthday to our star player, ${name}! Your passion, dedication, and fighting spirit on the pitch always inspire us. Keep shining and smashing records!`,
  (name: string) => `Happy Birthday ${name}! May this year bring you closer to all your goals and fill your life with success, happiness, and memorable victories with the team.`,
  (name: string) => `Cheers to a true champion, ${name}! Wishing you a wonderful birthday filled with love, laughter, and great achievements in every match you play.`,
  (name: string) => `Happy Birthday to our MVP, ${name}! Thank you for always giving your best performance. May your life's innings be filled with endless boundaries of success!`,
];


const CARD_FRAMES = [
  {"name":"Royal Cricket","ink":"#123c91","accent":"#00a9e8","trim":"#16a34a","image":"/birthday-frames/frame-01.webp","leftSplash":"/birthday-splashes/frame-01-left.svg","rightSplash":"/birthday-splashes/frame-01-right.svg"},
  {"name":"Emerald Gala","ink":"#075c48","accent":"#24caa2","trim":"#d6a53b","image":"/birthday-frames/frame-02.svg","leftSplash":"/birthday-splashes/frame-02-left.svg","rightSplash":"/birthday-splashes/frame-02-right.svg"},
  {"name":"Stadium Spotlight","ink":"#173e9b","accent":"#39bdf8","trim":"#92c83e","image":"/birthday-frames/frame-03.svg","leftSplash":"/birthday-splashes/frame-03-left.svg","rightSplash":"/birthday-splashes/frame-03-right.svg"},
  {"name":"Sapphire Gold","ink":"#17316e","accent":"#d2a337","trim":"#f4d77b","image":"/birthday-frames/frame-04.svg","leftSplash":"/birthday-splashes/frame-04-left.svg","rightSplash":"/birthday-splashes/frame-04-right.svg"},
  {"name":"Ice Crystal","ink":"#08738e","accent":"#55c9e8","trim":"#20b989","image":"/birthday-frames/frame-05.svg","leftSplash":"/birthday-splashes/frame-05-left.svg","rightSplash":"/birthday-splashes/frame-05-right.svg"},
  {"name":"Glossy Cricket Tribute","ink":"#123c91","accent":"#00a9e8","trim":"#16a34a","image":"/birthday-frames/frame-06-glossy-cricket.webp","leftSplash":"/birthday-splashes/frame-06-left.svg","rightSplash":"/birthday-splashes/frame-06-right.svg"},
  {"name":"Futuristic Cricket Trophy","ink":"#17316e","accent":"#d2a337","trim":"#55c9e8","image":"/birthday-frames/frame-07-futuristic-trophy.webp","leftSplash":"/birthday-splashes/frame-07-left.svg","rightSplash":"/birthday-splashes/frame-07-right.svg"},
] as const;

function getPlayerWish(player: Player, salt: number) {
  const seed = (player.id || 0) + player.name.length + salt;
  const index = seed % WISH_MESSAGES.length;
  return WISH_MESSAGES[index](player.name);
}

function parseExcelBirthday(val: string) {
  if (!val || val === "—") return { month: -1, day: 999, text: "" };
  const num = Number(val);
  if (!isNaN(num) && num > 20000 && num < 60000) {
    const utcDays = Math.floor(num - 25569);
    const dateInfo = new Date(utcDays * 86400 * 1000);
    const day = dateInfo.getUTCDate();
    const month = dateInfo.getUTCMonth();
    return { month, day, text: `${String(day).padStart(2, "0")} ${MONTH_NAMES[month]}` };
  }
  const str = String(val).trim();
  for (let i = 0; i < MONTH_NAMES.length; i++) {
    if (new RegExp(MONTH_NAMES[i], "i").test(str) || new RegExp(MONTH_NAMES[i].slice(0, 3), "i").test(str)) {
      const match = str.match(/\d+/);
      const day = match ? parseInt(match[0]) : 1;
      return { month: i, day, text: str };
    }
  }
  const matchNum = str.match(/\d+/);
  const day = matchNum ? parseInt(matchNum[0]) : 999;
  return { month: -1, day, text: str };
}

function getPhoto(p: Player) {
  const raw = p.photo || p.photoUrl;
  if (!raw || raw === "—" || raw === "") return FALLBACK_PHOTO;
  return raw.startsWith("/") ? raw : `/players/${raw}`;
}

function hasPhotoField(p: Player) {
  const raw = p.photo || p.photoUrl;
  return !!raw && raw !== "—" && String(raw).trim() !== "";
}

function pKey(p: Player) {
  return `${p.id ?? ""}|${p.name}`;
}

function playerHasPhoto(p: Player, broken: Set<string>) {
  return hasPhotoField(p) && !broken.has(pKey(p));
}

function daysUntil(month: number, day: number) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(today.getFullYear(), month, day);
  if (target < today) target = new Date(today.getFullYear() + 1, month, day);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function daysSince(month: number, day: number) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(today.getFullYear(), month, day);
  if (target > today) target = new Date(today.getFullYear() - 1, month, day);
  return Math.round((today.getTime() - target.getTime()) / 86400000);
}

function leftLabel(d: number) {
  if (d === 0) return "আজ";
  if (d === 1) return "আগামীকাল";
  return `${d} দিন বাকি`;
}

function agoLabel(d: number) {
  if (d === 0) return "আজ";
  if (d === 1) return "গতকাল";
  return `${d} দিন আগে`;
}

function FitCardText({ text, max = 12, min = 7, style }: { text: string; max?: number; min?: number; style?: React.CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    const fit = () => {
      if (!live || !box.current || !inner.current) return;
      const el = inner.current, parent = box.current;
      let size = max;
      el.style.fontSize = `${size}px`;
      while (size > min && (el.scrollHeight > parent.clientHeight || el.scrollWidth > parent.clientWidth)) {
        size = Math.max(min, size - .25); el.style.fontSize = `${size}px`;
      }
    };
    fit(); document.fonts?.ready.then(fit);
    const observer = new ResizeObserver(fit); if (box.current) observer.observe(box.current);
    return () => { live = false; observer.disconnect(); };
  }, [text, max, min]);
  return <div ref={box} style={{ width: "100%", minWidth: 0, height: "100%", display: "flex", alignItems: "center", justifyContent: "center", ...style }}><div ref={inner} style={{ width: "100%", fontSize: max, lineHeight: 1.25, overflowWrap: "anywhere", textAlign: "center" }}>{text}</div></div>;
}
function FCLBalloon({ color, dark, x, y, w, gold = false }: { color: string; dark: string; x: number; y: number; w: number; gold?: boolean }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: x, top: y, width: w, height: w * 1.65 }}>
      <div style={{
        width: w,
        height: w * 1.12,
        borderRadius: "50% 50% 46% 46%",
        background: `radial-gradient(ellipse at 28% 19%, #ffffffb0 0%, ${color} 28%, ${dark} 90%)`,
        boxShadow: "inset -2px -3px 5px #0002, 0 3px 5px #18376e26",
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }}>
        <img
          src="/fcl-logo.png"
          alt="FCL"
          crossOrigin="anonymous"
          style={{
            width: w * 0.65,
            height: w * 0.65,
            objectFit: "contain",
            borderRadius: "50%",
            opacity: 0.95,
            filter: gold ? "drop-shadow(0 1px 2px #57370055)" : "drop-shadow(0 1px 2px #0004)"
          }}
        />
      </div>
      <svg width={w} height={w * .55} viewBox="0 0 40 22">
        <path d="M20 0L17 4H23Z" fill={dark}/>
        <path d="M20 4Q10 12 20 21" fill="none" stroke={dark} strokeWidth=".9"/>
      </svg>
    </div>
  );
}
// Match PlayerCardModal's teammateHistory.count: same tournament + team,
// excluding the selected player, counting each trimmed teammate name once.
type BirthdayTournamentRow = { playerName?: string; tournament?: string; team?: string };
function countBirthdayTeammates(player: Player, tournamentsData: BirthdayTournamentRow[]): number | null {
  if (!tournamentsData.length) return null;
  const pNameLower = (player.name || "").trim().toLowerCase();
  const playerTourTeams = new Map<string, string>();
  tournamentsData.forEach((r) => {
    if ((r.playerName || "").trim().toLowerCase() === pNameLower) {
      if (r.tournament && r.team) playerTourTeams.set(r.tournament.trim(), r.team.trim());
    }
  });
  const teammateNames = new Set<string>();
  tournamentsData.forEach((r) => {
    const tour = (r.tournament || "").trim();
    const team = (r.team || "").trim();
    const rName = (r.playerName || "").trim();
    if (tour && team && rName && playerTourTeams.get(tour) === team && rName.toLowerCase() !== pNameLower) {
      teammateNames.add(rName);
    }
  });
  return teammateNames.size;
}

function WishCard({ player, dateText, salt, frameIndex = 0, tournamentsData }: { player: Player; dateText: string; salt: number; frameIndex?: number; tournamentsData: BirthdayTournamentRow[] }) {
  const teammateCount = useMemo(() => countBirthdayTeammates(player, tournamentsData), [player, tournamentsData]);
  const frame = CARD_FRAMES[frameIndex % CARD_FRAMES.length];
  const wish = getPlayerWish(player, salt);
  const present = (v: unknown) => v != null && !["", "—", "-", "0"].includes(String(v).trim());
  const display = (v: unknown) => v == null || String(v).trim() === "" ? "—" : String(v);
  const extras = [{label:"Champion",value:player.champion},{label:"Runners-up",value:player.runnersUp},{label:"MOT",value:player.mot},{label:"CPOT",value:player.cpot}].filter(x => present(x.value));
  const core = [{label:"Debut",value:player.debutYear,hl:true},{label:"Teammates",value:teammateCount,hl:true},{label:"Matches",value:player.matches},{label:"Runs",value:player.runs},{label:"Wkts",value:player.wickets}];
  const ball = [{x:20,y:105,w:31,c:frame.accent,d:frame.ink},{x:45,y:134,w:25,c:"#f9d66a",d:"#a46b0c",gold:true},{x:19,y:160,w:28,c:frame.trim,d:frame.ink},{x:42,y:188,w:24,c:"#59d5ff",d:"#0f5c87"},{x:348,y:105,w:31,c:frame.ink,d:"#102e56"},{x:323,y:136,w:25,c:"#f9d66a",d:"#a46b0c",gold:true},{x:352,y:162,w:28,c:frame.accent,d:frame.ink},{x:329,y:190,w:24,c:"#59d5ff",d:"#0f5c87"}];
  return <div style={{width:400,height:500,position:"relative",overflow:"hidden",borderRadius:18,background:"#eff7ff",fontFamily:"'Poppins','Hind Siliguri',Arial,sans-serif",color:frame.ink,boxSizing:"border-box"}}>
    <img src={frame.image} alt="" style={{position:"absolute",inset:0,width:400,height:500,objectFit:"fill"}} />
    {Array.from({length:24},(_,i)=>{const x=i%2===0?22+(i*11)%48:330+(i*13)%48; return <span key={i} aria-hidden="true" style={{position:"absolute",left:x,top:88+(i*31)%190,width:3+i%3,height:3+i%4,background:i%3===0?"#d6a63c":frame.accent,transform:`rotate(${i*37}deg)`,opacity:.6,borderRadius:i%2?1:3}}/>;})}
    {[[24,80,"#2563eb"],[54,86,"#d6a63c"],[336,82,"#2563eb"],[364,88,"#16a34a"]].map((r,i)=><span key={`r-${i}`} aria-hidden="true" style={{position:"absolute",left:r[0] as number,top:r[1] as number,fontSize:24,color:r[2] as string,fontWeight:900,transform:`rotate(${i%2===0?-8:10}deg)`,lineHeight:1}}>〰</span>)}
    {ball.map((b,i)=><FCLBalloon key={i} x={b.x} y={b.y} w={b.w} color={b.c} dark={b.d} gold={b.gold}/>)}
    <img src={frame.leftSplash} alt="" crossOrigin="anonymous" decoding="sync" style={{position:"absolute",top:222,left:12,width:108,height:42,objectFit:"contain",pointerEvents:"none"}} />
    <img src={frame.rightSplash} alt="" crossOrigin="anonymous" decoding="sync" style={{position:"absolute",top:222,right:12,width:108,height:41,objectFit:"contain",pointerEvents:"none"}} />
    <img src="/fcl-logo.png" alt="" crossOrigin="anonymous" style={{position:"absolute",right:40,top:315,width:70,height:70,objectFit:"contain",opacity:.12,filter:"blur(1.8px)",pointerEvents:"none",zIndex:1}} />
    {/* Bold, readable Happy Birthday headline in a transparent splash-style asset. */}
    <img src="/birthday-splashes/happy-birthday-user.png" alt="Happy Birthday!" crossOrigin="anonymous" decoding="sync" style={{position:"absolute",top:38,left:98,width:204,height:70,objectFit:"contain",pointerEvents:"none",zIndex:4}} />
    {/* Separate splash sticker, in the clear space beside the main heading. */}
    <img src="/birthday-frames/wonderful-birthday-splash.webp" alt="Have a Wonderful Birthday!" crossOrigin="anonymous" decoding="sync" style={{position:"absolute",top:213,left:131,width:138,height:46,objectFit:"contain",pointerEvents:"none",zIndex:4,transform:"rotate(-5deg)"}} />
    <div style={{position:"absolute",top:103,left:126,width:148,height:148,boxSizing:"border-box",padding:4,borderRadius:"50%",background:`linear-gradient(135deg,${frame.ink},${frame.accent},#e9c252,${frame.trim})`,boxShadow:"0 0 0 3px #fff,0 5px 15px #173e9b44"}}><img src={getPhoto(player)} alt={player.name} crossOrigin="anonymous" onError={e=>{if(!e.currentTarget.src.endsWith(encodeURI(FALLBACK_PHOTO)))e.currentTarget.src=FALLBACK_PHOTO;}} style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"50%",border:"3px solid white"}}/></div>
    <div style={{position:"absolute",top:260,left:35,right:35,height:27,fontWeight:800}}><FitCardText text={player.name} max={22} min={10}/></div>
    <div style={{position:"absolute",top:290,left:35,right:35,height:18,display:"flex",justifyContent:"center",gap:5,fontWeight:700,color:"white"}}><div style={{maxWidth:210,width:210,background:frame.ink,borderRadius:9,padding:"0 5px"}}><FitCardText text={`@${player.nickName || "Player"} • ${player.role}`} max={9} min={6}/></div><div style={{width:105,background:"#087b56",borderRadius:9,padding:"0 4px"}}><FitCardText text={`🎂 ${dateText}`} max={9} min={6}/></div></div>
    <div style={{position:"absolute",top:314,left:35,right:35,height:75,background:"#ffffffef",border:`1px solid ${frame.accent}`,borderRadius:12,padding:"5px 10px",boxShadow:"0 3px 8px #143d7f12",boxSizing:"border-box"}}><div style={{height:46,fontFamily:"'Hind Siliguri','Poppins',Arial,sans-serif",fontWeight:600,color:"#17335d"}}><FitCardText text={wish} max={12} min={6}/></div><div style={{height:17,display:"flex",alignItems:"center",justifyContent:"center",gap:5,textAlign:"center",fontSize:9,fontWeight:800}}><img src="/fcl-logo.png" alt="FCL" crossOrigin="anonymous" style={{width:14,height:14,objectFit:"contain",borderRadius:"50%"}}/><span>— FCL Family</span></div></div>
    {/* Reserved stats area: fixed grid tracks, no overlap with the footer. */}
    <div style={{position:"absolute",top:396,left:35,right:35,height:65,display:"grid",gridTemplateRows:extras.length?"39px 19px":"56px",rowGap:7,boxSizing:"border-box"}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(5,minmax(0,1fr))",gap:6,minHeight:0}}>
        {core.map(c=><div key={c.label} style={{boxSizing:"border-box",minWidth:0,minHeight:0,height:"100%",background:c.hl?"linear-gradient(160deg,#fff,#eaf8f4)":"linear-gradient(160deg,#fff,#eff5ff)",border:`1px solid ${c.hl?frame.trim:frame.accent}`,borderRadius:7,padding:"3px 2px",display:"grid",gridTemplateRows:"minmax(0,1fr) 10px",overflow:"hidden",boxShadow:"0 1px 3px #173e9b18"}}>
          <div style={{minHeight:0,minWidth:0,fontWeight:800}}><FitCardText text={display(c.value)} max={extras.length?13:16} min={6}/></div>
          <div style={{fontSize:7,fontWeight:700,textAlign:"center",color:c.hl?frame.ink:"#234065",lineHeight:"10px",whiteSpace:"nowrap"}}>{c.label}</div>
        </div>)}
      </div>
      {extras.length>0&&<div style={{display:"grid",gridTemplateColumns:`repeat(${extras.length},minmax(0,1fr))`,gap:6,minHeight:0}}>
        {extras.map(c=><div key={c.label} style={{boxSizing:"border-box",minWidth:0,minHeight:0,height:"100%",background:c.label==="Champion"?"#fff8df":"#fff",border:`1px solid ${c.label==="Champion"?"#d6a53b":frame.accent}`,borderRadius:6,padding:"1px 3px",fontWeight:800,overflow:"hidden"}}><FitCardText text={`${c.label}: ${display(c.value)}`} max={9} min={6}/></div>)}
      </div>}
    </div>
    <div style={{position:"absolute",left:15,right:15,bottom:7,height:25,background:`linear-gradient(180deg,${frame.ink},#092b65)`,borderTop:"2px solid #b5e736",borderRadius:"40% 40% 9px 9px / 18% 18% 9px 9px",display:"flex",alignItems:"center",justifyContent:"center",gap:5,color:"#fff",fontFamily:"'Poppins',Arial,sans-serif",fontWeight:800,fontSize:8.5,whiteSpace:"nowrap"}}><span aria-hidden="true">👥</span><span style={{color:"#d3f06b"}}>|</span><span>FCL — WHERE FRIENDSHIP BECOMES FAMILY</span><span style={{color:"#d3f06b"}}>|</span><span aria-hidden="true">🤝 ♡</span></div>
  </div>;
}

function ScaledCard({
  cardRef,
  onClick,
  children,
}: {
  cardRef: RefObject<HTMLDivElement | null>;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const update = () => setScale(Math.min(1.12, el.clientWidth / 400));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={wrap} className="mx-auto w-full max-w-[450px]" style={{ height: 500 * scale }}>
      <div
        onClick={onClick}
        className="cursor-pointer drop-shadow-[0_20px_50px_rgba(37,99,235,0.45)]"
        style={{ width: 400, height: 500, transform: `scale(${scale})`, transformOrigin: "top left" }}
      >
        <div ref={cardRef} style={{ width: 400, height: 500 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function MessengerIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.42 3.13 7.16.16.14.26.35.27.57l.05 1.78c.02.57.6.94 1.12.71l1.98-.87c.17-.07.35-.09.52-.05.91.25 1.88.38 2.93.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2Zm6 7.46-2.94 4.66c-.47.74-1.47.93-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.19-.69-.64l2.94-4.66c.47-.74 1.47-.93 2.17-.4l2.34 1.75c.21.16.5.16.72 0l3.16-2.4c.42-.32.97.19.69.64Z" />
    </svg>
  );
}

function DateTile({ month, day, hot }: { month: number; day: number; hot?: boolean }) {
  return (
    <div
      className={`w-12 shrink-0 overflow-hidden rounded-xl border text-center leading-none sm:w-14 ${
        hot ? "border-emerald-400/70 shadow-[0_0_18px_rgba(34,197,94,0.4)]" : "bd-line2"
      }`}
    >
      <div className={`py-1 text-[9px] font-bold tracking-wide ${hot ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white" : "bd-chip"}`}>
        {MONTH_NAMES[month].slice(0, 3)}
      </div>
      <div className="bd-tile-body py-1.5 text-lg font-black sm:text-xl">{String(day).padStart(2, "0")}</div>
    </div>
  );
}

function PlayerRow({
  entry,
  onOpen,
  onCard,
  hasPhoto,
  onMessenger,
}: {
  entry: BdayEntry;
  onOpen: (p: Player) => void;
  onCard: (e: BdayEntry) => void;
  hasPhoto: boolean;
  onMessenger: (name: string) => void;
}) {
  const { player: p, month, day, daysLeft } = entry;
  const isToday = daysLeft === 0;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(p)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(p);
        }
      }}
      className={`bd-player-row group flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-2.5 text-left transition active:scale-[0.99] sm:p-3 ${
        isToday ? "border-emerald-400/50 bg-gradient-to-r from-blue-500/15 to-emerald-500/5" : "bd-row"
      }`}
    >
      <DateTile month={month} day={day} hot={isToday} />
      <div className="relative shrink-0">
        <div className="bd-avatar h-11 w-11 overflow-hidden rounded-full border-2 sm:h-12 sm:w-12">
          <img
            src={getPhoto(p)}
            alt={p.name}
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-110"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = FALLBACK_PHOTO;
            }}
          />
        </div>
        {!hasPhoto && (
          <span
            title="ছবি নেই"
            className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-black text-white ring-2 ring-white/70"
          >
            !
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="bd-name truncate text-sm font-extrabold transition">{p.name}</p>
        <p className="bd-sub truncate text-[11px]">
          @{p.nickName || "Player"} • {p.role}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span
          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
            isToday ? "bg-emerald-500 text-white" : daysLeft <= 7 ? "bd-amber-pill" : "bd-chip"
          }`}
        >
          {leftLabel(daysLeft)}
        </span>
        <div className="flex gap-1">
          {!hasPhoto && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onMessenger(p.name);
              }}
              title="Messenger-এ ছবি পাঠান"
              className="inline-flex h-6 items-center gap-1 rounded-full bg-[#0084ff] px-2 text-[10px] font-bold text-white transition hover:brightness-110"
            >
              <MessengerIcon size={11} /> ছবি দিন
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCard(entry);
            }}
            title="বার্থডে কার্ড নামান"
            className="bd-chip inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10px] font-bold transition hover:brightness-110"
          >
            🎁 কার্ড
          </button>
        </div>
      </div>
    </div>
  );
}

function CardStudio({
  entry,
  tournamentsData,
  salt,
  hasPhoto,
  downloading,
  onClose,
  onNewWish,
  onChangeFrame,
  frameIndex,
  onDownload,
  onProfile,
  onMessenger,
}: {
  entry: BdayEntry;
  tournamentsData: BirthdayTournamentRow[];
  salt: number;
  hasPhoto: boolean;
  downloading: boolean;
  onClose: () => void;
  onNewWish: () => void;
  onChangeFrame: () => void;
  frameIndex: number;
  onDownload: (p: Player, ref: RefObject<HTMLDivElement | null>) => void;
  onProfile: (p: Player) => void;
  onMessenger: (name: string) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { player, month, day, daysLeft, daysAgo } = entry;
  const dateText = `${String(day).padStart(2, "0")} ${MONTH_NAMES[month]}`;
  const when = daysLeft === 0 ? "আজ" : daysAgo <= daysLeft ? agoLabel(daysAgo) : leftLabel(daysLeft);

  return (
    <div className="fixed inset-0 z-[10050] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="bd-panel bd-studio-dialog relative max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border p-4 sm:rounded-[2rem] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="bd-head text-base font-black sm:text-lg">🎁 বার্থডে কার্ড</h3>
            <p className="bd-sub mt-0.5 truncate text-xs">
              {player.name} • {day} {MONTH_BN[month]} • {when}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="bd-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold"
          >
            ✕
          </button>
        </div>

        <ScaledCard cardRef={ref} onClick={() => onProfile(player)}>
          <WishCard player={player} dateText={dateText} salt={salt} frameIndex={frameIndex} tournamentsData={tournamentsData} />
        </ScaledCard>
        <p className="bd-faint mt-2 text-center text-[10px]">কার্ডে ট্যাপ করলে প্লেয়ার প্রোফাইল খুলবে • বর্তমান ফ্রেম: {CARD_FRAMES[frameIndex].name}</p>

        {!hasPhoto && (
          <div className="bd-glass mt-3 flex items-center gap-3 rounded-2xl border p-3">
            <span className="text-2xl">📸</span>
            <p className="bd-text2 min-w-0 flex-1 text-[11px] leading-snug sm:text-xs">
              এই প্লেয়ারের ছবি নেই। ছবি দিলে কার্ড আরও সুন্দর হবে — সরাসরি Messenger-এ পাঠান।
            </p>
            <button
              onClick={() => onMessenger(player.name)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0084ff] px-3 py-2 text-[11px] font-black text-white transition hover:brightness-110"
            >
              <MessengerIcon size={13} /> ছবি দিন
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <button
            onClick={() => onDownload(player, ref)}
            disabled={downloading}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-gradient-to-r from-blue-600 to-emerald-500 px-5 py-3 text-sm font-black text-white shadow-xl shadow-blue-600/30 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            {downloading ? "⏳ তৈরি হচ্ছে..." : "📥 ডাউনলোড (PNG)"}
          </button>
          <button
            onClick={onNewWish}
            className="bd-sky-btn flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-black transition active:scale-[0.98]"
          >
            🎲 নতুন উইশ
          </button>
          <button
            onClick={onChangeFrame}
            className="bd-btn flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-black transition active:scale-[0.98]"
          >
            🖼️ ফ্রেম বদলান
          </button>
          <button
            onClick={() => onProfile(player)}
            className="bd-white-btn flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black shadow-lg transition active:scale-[0.98]"
          >
            👤 প্রোফাইল
          </button>
        </div>
      </div>
    </div>
  );
}

function BirthdayCarousel({ children, label }: { children: React.ReactNode[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(2);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const count = children.length;
  const pages = Math.max(1, Math.ceil(count / columns));
  const current = Math.min(page, pages - 1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setColumns(Math.max(1, Math.min(8, Math.floor((el.clientWidth + 12) / (el.clientWidth < 480 ? 150 : 184)))));
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches); update();
    mq.addEventListener('change', update);
    return () => { ro.disconnect(); mq.removeEventListener('change', update); };
  }, []);
  useEffect(() => { setPage(0); }, [columns, count]);
  useEffect(() => {
    if (pages <= 1 || paused || manualPause || focusWithin || reducedMotion) return;
    const timer = window.setInterval(() => setPage(p => (p + 1) % pages), 4500);
    return () => window.clearInterval(timer);
  }, [pages, paused, manualPause, focusWithin, reducedMotion, current]);
  return <div ref={ref} className="bd-carousel" aria-label={label} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setFocusWithin(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false); }}>
    <div className="bd-carousel-grid" style={{gridTemplateColumns: `repeat(${Math.min(columns, count)}, minmax(0, 1fr))`}}>
      {children.slice(current * columns, (current + 1) * columns)}
    </div>
    {pages > 1 && <div className="bd-carousel-controls">
      <span className="bd-faint">{current * columns + 1}–{Math.min(count, (current + 1) * columns)} / {count}</span>
      <div className="bd-carousel-dots">{Array.from({length: pages}, (_, i) => <button key={i} type="button" aria-label={`Page ${i+1}`} aria-current={i===current ? 'true' : undefined} onClick={() => setPage(i)} className={i===current ? 'active' : ''}/>)}</div>
      <button type="button" className="bd-btn" aria-label="Previous birthdays" onClick={() => setPage((current + pages - 1) % pages)}>‹</button>
      <button type="button" className="bd-btn" aria-label={manualPause ? 'Resume automatic birthdays' : 'Pause automatic birthdays'} onClick={() => setManualPause(v => !v)}>{manualPause ? '▶' : 'Ⅱ'}</button>
      <button type="button" className="bd-btn" aria-label="Next birthdays" onClick={() => setPage((current + 1) % pages)}>›</button>
    </div>}
  </div>;
}

export default function BirthdayPage() {
  const isDark = useIsDark();
  const [players, setPlayers] = useState<Player[]>([]);
  const [tournamentsData, setTournamentsData] = useState<any[]>([]);
  const [entries, setEntries] = useState<BdayEntry[]>([]);
  const [activeMonthTab, setActiveMonthTab] = useState<number>(new Date().getMonth());
  const [activeStar, setActiveStar] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [selectedPlayerForModal, setSelectedPlayerForModal] = useState<Player | null>(null);
  const [wishSalt, setWishSalt] = useState<number>(() => Math.floor(Math.random() * 1000));
  const [frameStyleIndex, setFrameStyleIndex] = useState(0);

  const [brokenPhotos, setBrokenPhotos] = useState<Set<string>>(new Set());
  const [cardEntry, setCardEntry] = useState<BdayEntry | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const [toast, setToast] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const calendarRef = useRef<HTMLElement | null>(null);
  const photoSectionRef = useRef<HTMLElement | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    fetch("/api/fcl-data")
      .then((res) => res.json())
      .then((data) => {
        let list: Player[] = [];
        if (data.players && Array.isArray(data.players)) list = data.players;
        else if (Array.isArray(data)) list = data;
        if (data.tournaments && Array.isArray(data.tournaments)) setTournamentsData(data.tournaments);

        setPlayers(list);

        const result: BdayEntry[] = [];
        list.forEach((p) => {
          if (!p.birthday || p.birthday === "—" || p.birthday.trim() === "") return;
          const parsed = parseExcelBirthday(p.birthday);
          if (parsed.month === -1) return;
          result.push({
            player: p,
            month: parsed.month,
            day: parsed.day,
            text: parsed.text,
            daysLeft: daysUntil(parsed.month, parsed.day),
            daysAgo: daysSince(parsed.month, parsed.day),
          });
        });
        setEntries(result);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading birthday data:", err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!players.length) return;
    let cancelled = false;
    players.forEach((p) => {
      if (!hasPhotoField(p)) return;
      const img = new Image();
      img.onerror = () => {
        if (cancelled) return;
        setBrokenPhotos((prev) => {
          const n = new Set(prev);
          n.add(pKey(p));
          return n;
        });
      };
      img.src = getPhoto(p);
    });
    return () => {
      cancelled = true;
    };
  }, [players]);

  useEffect(() => {
    if (!cardEntry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCardEntry(null);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [cardEntry]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const todayStars = useMemo(() => entries.filter((e) => e.daysLeft === 0), [entries]);
  const isGroup = todayStars.length > 1;

  const effectiveIdx = todayStars.length === 1 ? 0 : activeStar;
  const starEntry = effectiveIdx !== null ? todayStars[effectiveIdx] : undefined;
  const star = starEntry?.player;
  const dateText = starEntry ? `${String(starEntry.day).padStart(2, "0")} ${MONTH_NAMES[starEntry.month]}` : "";
  const dateBn = starEntry ? `${starEntry.day} ${MONTH_BN[starEntry.month]}` : "";

  const upcoming = useMemo(
    () => entries.filter((e) => e.daysLeft > 0).sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 8),
    [entries]
  );

  const recent = useMemo(
    () => entries.filter((e) => e.daysAgo >= 1 && e.daysAgo <= 15).sort((a, b) => a.daysAgo - b.daysAgo),
    [entries]
  );

  const monthCounts = useMemo(() => {
    const c = new Array(12).fill(0);
    entries.forEach((e) => c[e.month]++);
    return c as number[];
  }, [entries]);

  const stats = useMemo(() => {
    const total = players.length;
    const missing = players.filter((p) => !playerHasPhoto(p, brokenPhotos));
    const withPhoto = total - missing.length;
    const pct = total ? Math.round((withPhoto / total) * 100) : 0;
    const next7 = entries.filter((e) => e.daysLeft >= 1 && e.daysLeft <= 7).length;
    const maxC = Math.max(...monthCounts, 0);
    const busiest = maxC > 0 ? monthCounts.indexOf(maxC) : -1;
    return {
      total,
      withPhoto,
      missing,
      pct,
      bdayCount: entries.length,
      noBirthday: total - entries.length,
      thisMonth: monthCounts[new Date().getMonth()] || 0,
      next7,
      busiest,
      maxC,
    };
  }, [players, entries, brokenPhotos, monthCounts]);

  const listToShow = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return entries
        .filter((e) => e.player.name.toLowerCase().includes(q) || (e.player.nickName || "").toLowerCase().includes(q))
        .sort((a, b) => a.month - b.month || a.day - b.day);
    }
    return entries.filter((e) => e.month === activeMonthTab).sort((a, b) => a.day - b.day);
  }, [entries, search, activeMonthTab]);

  const toggleMusic = () => {
    if (!audioRef.current) return;
    if (isPlayingMusic) {
      audioRef.current.pause();
      setIsPlayingMusic(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlayingMusic(true);
    }
  };

  const scrollToCalendar = () => {
    const el = calendarRef.current;
    if (!el) return;
    const yOffset = -80;
    const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
    window.scrollTo({ top: y, behavior: "smooth" });
  };

  const scrollToPhotoSection = () => {
    photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  useEffect(() => {
    const update = () => setShowBackToTop(window.scrollY > 360);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const pickStar = (i: number) => {
    setActiveStar(i);
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const openMessenger = (name?: string) => {
    const text = name
      ? `আসসালামু আলাইকুম ভাই, আমি ${name}। FCL বার্থডে হাবে আমার ছবি নেই। আমার ছবিটি পাঠালাম, দয়া করে আপডেট করে দিন।`
      : `আসসালামু আলাইকুম ভাই, আমি FCL-এর একজন প্লেয়ার। আমার ছবি/তথ্য আপডেট করার জন্য মেসেজ দিচ্ছি।`;
    window.open(MESSENGER_URL, "_blank", "noopener,noreferrer");
    try {
      navigator.clipboard?.writeText(text).catch(() => {});
      setToast("📋 মেসেজ কপি হয়েছে — Messenger-এ পেস্ট করে ছবিসহ পাঠান");
    } catch {
      setToast("Messenger খোলা হচ্ছে...");
    }
  };

  const handleDownloadCard = async (
    player: Player,
    ref: RefObject<HTMLDivElement | null> = cardRef
  ) => {
    if (!ref.current) return;
    setDownloading(true);
    try {
      await document.fonts?.ready;
      const dataUrl = await toPng(ref.current, {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: "transparent",
      });
      const link = document.createElement("a");
      const safeName = (player.nickName || player.name || "player").toLowerCase().replace(/[^a-z0-9]/g, "-");
      link.download = `FCL_Birthday_${safeName}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error("Download failed:", error);
      alert("কার্ড ডাউনলোড করতে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।");
    }
    setDownloading(false);
  };

  const openProfileFromStudio = (p: Player) => {
    setCardEntry(null);
    setSelectedPlayerForModal(p);
  };

  const DownloadButtons = () =>
    star ? (
      <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        <button
          onClick={() => handleDownloadCard(star)}
          disabled={downloading}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-gradient-to-r from-blue-600 to-emerald-500 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-blue-600/30 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
        >
          {downloading ? "⏳ কার্ড তৈরি হচ্ছে..." : "📥 ডাউনলোড করুন (PNG)"}
        </button>
        <button
          onClick={() => setWishSalt((s) => s + 1)}
          className="bd-sky-btn flex items-center justify-center gap-2 rounded-2xl border px-5 py-3.5 text-sm font-black transition active:scale-[0.98]"
        >
          🎲 নতুন উইশ
        </button>
        <button
          onClick={() => setFrameStyleIndex((s) => (s + 1) % CARD_FRAMES.length)}
          className="bd-btn flex items-center justify-center gap-2 rounded-2xl border px-5 py-3.5 text-sm font-black transition active:scale-[0.98]"
        >
          🖼️ ফ্রেম বদলান
        </button>
        <button
          onClick={() => setSelectedPlayerForModal(star)}
          className="bd-white-btn flex flex-1 items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-black shadow-lg transition active:scale-[0.98]"
        >
          👤 পুরো প্রোফাইল দেখুন
        </button>
      </div>
    ) : null;

  const starHasPhoto = star ? playerHasPhoto(star, brokenPhotos) : true;

  return (
    <div className={`bd-root ${isDark ? "bd-dark" : "bd-light"} relative min-h-screen overflow-x-clip pb-24 selection:bg-blue-500/30`}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Pacifico&family=Poppins:wght@500;600;700;800&family=Hind+Siliguri:wght@500;600;700&display=swap');`}</style>
      <style>{`
        .bd-root {
          --bg: #f8fafc;
          --surface: #ffffff;
          --surface-2: #f1f5f9;
          --head: #0f172a;
          --text: #334155;
          --text2: #475569;
          --sub: #64748b;
          --faint: #64748b;
          --line: #e2e8f0;
          --line2: #cbd5e1;
          --sky: #0369a1;
          --sky2: #0284c7;
          --em: #047857;
          --em2: #059669;
          --amber: #b45309;
          --chip-bg: #e2e8f0;
          --chip-text: #475569;
          --glass-bg: rgba(255, 255, 255, 0.78);
          --glass-hover: #ffffff;
          --glass-line: #bfdbfe;
          --hover: rgba(15, 23, 42, 0.05);
          --header-bg: rgba(255, 255, 255, 0.88);
          --hline: #e2e8f0;
          --panel: linear-gradient(135deg, #eff6ff 0%, #ffffff 55%, #ecfdf5 100%);
          --panel-line: #bae6fd;
          --panel-ring: #ffffff;
          --panel-empty: linear-gradient(135deg, #ffffff 0%, #f1f5f9 100%);
          --panel-shadow: 0 20px 60px rgba(15, 23, 42, 0.10);
          --g1: #0369a1;
          --g2: #047857;
          --g3: #1d4ed8;
          --btn-bg: #0f172a;
          --btn-text: #ffffff;
          background: var(--bg);
          color: var(--head);
          transition: background 0.3s ease, color 0.3s ease;
        }
        .bd-root.bd-dark {
          --bg: #020617;
          --surface: #0b1220;
          --surface-2: #0e1730;
          --head: #ffffff;
          --text: #e2e8f0;
          --text2: #cbd5e1;
          --sub: #94a3b8;
          --faint: #64748b;
          --line: #1e293b;
          --line2: #334155;
          --sky: #7dd3fc;
          --sky2: #38bdf8;
          --em: #6ee7b7;
          --em2: #34d399;
          --amber: #fcd34d;
          --chip-bg: #1e293b;
          --chip-text: #cbd5e1;
          --glass-bg: rgba(255, 255, 255, 0.05);
          --glass-hover: rgba(255, 255, 255, 0.09);
          --glass-line: rgba(255, 255, 255, 0.1);
          --hover: rgba(255, 255, 255, 0.05);
          --header-bg: rgba(2, 6, 23, 0.8);
          --hline: rgba(255, 255, 255, 0.05);
          --panel: linear-gradient(135deg, #0d1b4a 0%, #091233 50%, #04101f 100%);
          --panel-line: rgba(56, 189, 248, 0.3);
          --panel-ring: #091233;
          --panel-empty: linear-gradient(135deg, #0b1220 0%, #04060c 100%);
          --panel-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
          --g1: #38bdf8;
          --g2: #34d399;
          --g3: #93c5fd;
          --btn-bg: #ffffff;
          --btn-text: #0b2a6f;
        }

        .bd-root .bd-head { color: var(--head); }
        .bd-root .bd-text { color: var(--text); }
        .bd-root .bd-text2 { color: var(--text2); }
        .bd-root .bd-sub { color: var(--sub); }
        .bd-root .bd-faint { color: var(--faint); }
        .bd-root .bd-sky { color: var(--sky); }
        .bd-root .bd-sky2 { color: var(--sky2); }
        .bd-root .bd-em { color: var(--em); }
        .bd-root .bd-em2 { color: var(--em2); }
        .bd-root .bd-amber { color: var(--amber); }
        .bd-root .bd-line2 { border-color: var(--line2); }
        .bd-root .bd-chip { background: var(--chip-bg); color: var(--chip-text); }
        .bd-root .bd-amber-pill { background: rgba(245, 158, 11, 0.15); color: var(--amber); }
        .bd-root .bd-tile-body { background: var(--surface); color: var(--head); }

        .bd-root .bd-gtext {
          background-image: linear-gradient(90deg, var(--g1), var(--g2));
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .bd-root .bd-gtext3 {
          background-image: linear-gradient(90deg, var(--g1), var(--g3), var(--g2));
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }

        .bd-root .bd-header { background: var(--header-bg); border-color: var(--hline); }
        .bd-root .bd-btn { background: var(--surface); border-color: var(--line); color: var(--text2); }
        .bd-root .bd-btn:hover { color: var(--head); }
        .bd-root .bd-btn-text { color: var(--sub); }
        .bd-root .bd-btn-text:hover { color: var(--head); }

        .bd-root .bd-panel { background: var(--panel); border-color: var(--panel-line); box-shadow: var(--panel-shadow); }
        .bd-root .bd-panel-empty { background: var(--panel-empty); border-color: var(--line); }
        .bd-root .bd-ring { border-color: var(--panel-ring); }

        .bd-root .bd-glass { background: var(--glass-bg); border-color: var(--glass-line); }
        .bd-root .bd-glass-btn { background: var(--glass-bg); border-color: var(--glass-line); }
        .bd-root .bd-glass-btn:hover { background: var(--glass-hover); border-color: var(--sky2); }
        .bd-root .bd-divide > :not(:first-child) { border-left: 1px solid var(--glass-line); }

        .bd-root .bd-sky-btn { color: var(--sky); border-color: rgba(56, 189, 248, 0.45); background: rgba(56, 189, 248, 0.1); }
        .bd-root .bd-sky-btn:hover { background: rgba(56, 189, 248, 0.2); }
        .bd-root .bd-white-btn { background: var(--btn-bg); color: var(--btn-text); }
        .bd-root .bd-white-btn:hover { filter: brightness(1.1); }

        .bd-root .bd-row { background: var(--surface); border-color: var(--line); }
        .bd-root .bd-row:hover { background: var(--surface-2); border-color: rgba(96, 165, 250, 0.6); }
        .bd-root .bd-avatar { border-color: var(--line2); background: var(--chip-bg); }
        .bd-root .bd-name { color: var(--head); }
        .bd-root .group:hover .bd-name { color: var(--sky); }

        .bd-root .bd-box { background: var(--surface); border-color: var(--line); }
        .bd-root .bd-input { background: var(--surface); border-color: var(--line); color: var(--head); }
        .bd-root .bd-input::placeholder { color: var(--faint); }
        .bd-root .bd-input:focus { border-color: var(--sky2); outline: none; }

        .bd-root .bd-month { background: var(--surface); border-color: var(--line); color: var(--text2); }
        .bd-root .bd-side { color: var(--sub); }
        .bd-root .bd-side:hover { background: var(--hover); color: var(--head); }

        .bd-root .bd-track { background: var(--chip-bg); }
        .bd-root .bd-scroll { scrollbar-width: thin; scrollbar-color: var(--line2) transparent; }

        .bd-root .bd-panel-frame { position: relative; isolation: isolate; }
        .bd-root .bd-panel-frame::before { content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1px; background: linear-gradient(135deg, rgba(56,189,248,0.35), rgba(16,185,129,0.22), rgba(245,158,11,0.18)); -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); -webkit-mask-composite: xor; mask-composite: exclude; pointer-events: none; }
        .bd-root .bd-festive-corners { position: absolute; inset: 0; pointer-events: none; z-index: 0; opacity: .95; }
        .bd-root .bd-festive-corners.soft { opacity: .65; }
        .bd-root .bd-confetti { position: absolute; width: 12px; height: 12px; border-radius: 4px; box-shadow: 18px 16px 0 rgba(16,185,129,.18), 40px 40px 0 rgba(37,99,235,.15), 75px 18px 0 rgba(245,158,11,.16), 100px 34px 0 rgba(14,165,233,.14), 70px 56px 0 rgba(16,185,129,.18); }
        .bd-root .bd-confetti.a { left: 16px; top: 14px; background: rgba(37,99,235,.2); transform: rotate(15deg); }
        .bd-root .bd-confetti.b { right: 26px; top: 18px; background: rgba(16,185,129,.18); transform: rotate(-15deg); }
        .bd-root .bd-confetti.c { right: 70px; bottom: 18px; background: rgba(245,158,11,.16); transform: rotate(20deg); }
        .bd-root .bd-balloon { position: absolute; width: 34px; height: 42px; border-radius: 50% 50% 48% 48%; box-shadow: inset -3px -4px 8px rgba(0,0,0,.08), 0 10px 24px rgba(15,23,42,.08); }
        .bd-root .bd-balloon::before { content: ""; position: absolute; left: 50%; bottom: -14px; width: 1.5px; height: 16px; background: rgba(71,85,105,.38); transform: translateX(-50%); }
        .bd-root .bd-balloon::after { content: ""; position: absolute; left: 50%; bottom: -3px; width: 8px; height: 7px; background: rgba(15,23,42,.16); clip-path: polygon(50% 100%, 0 0, 100% 0); transform: translateX(-50%); }
        .bd-root .bd-balloon.left { left: 18px; top: 22px; background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.88) 0 14%, #60a5fa 18%, #2563eb 78%); }
        .bd-root .bd-balloon.right { right: 18px; top: 26px; background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.88) 0 14%, #6ee7b7 18%, #059669 78%); }
        .bd-root.bd-dark .bd-balloon.left { background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.65) 0 14%, #60a5fa 18%, #1d4ed8 82%); }
        .bd-root.bd-dark .bd-balloon.right { background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.65) 0 14%, #6ee7b7 18%, #047857 82%); }
        .bd-root .bd-stat-card { box-shadow: 0 12px 28px rgba(15,23,42,.06); }
        .bd-root.bd-dark .bd-stat-card { box-shadow: 0 16px 36px rgba(0,0,0,.22); }
        .bd-root .bd-mini-card { box-shadow: 0 14px 26px rgba(15,23,42,.06); }
        .bd-root.bd-dark .bd-mini-card { box-shadow: 0 16px 34px rgba(0,0,0,.24); }

        /* FCL shared stadium visual system — Birthday Celebration Edition */
        .bd-root {--bg:#edf5fc;--surface:#fff;--surface-2:#e9f4fc;--head:#10243d;--sub:#405675;--faint:#526881;--line:#c6d8e8;--line2:#b3cde1;--glass-bg:rgba(255,255,255,.88);--glass-line:#c6dce8;--panel:linear-gradient(135deg,rgba(255,255,255,.96),rgba(235,250,242,.88));--panel-line:#b8d8d0;--g1:#047857;--g2:#15803d;--g3:#4d7c0f;--header-bg:rgba(241,249,255,.95);padding-top:64px;background:linear-gradient(180deg,rgba(238,247,255,.77),#edf5fc 760px),url('/fcl-header-stadium.webp') center top / 100% auto no-repeat,#edf5fc;}
        .bd-root.bd-dark {--bg:#050e20;--surface:#0d1f37;--surface-2:#132d47;--head:#f8fafc;--text:#e2e8f0;--text2:#d4e2f2;--sub:#b4c8dc;--faint:#9fb5cb;--line:#28435d;--line2:#34536b;--glass-bg:rgba(13,31,55,.86);--glass-line:#294c60;--panel:linear-gradient(135deg,rgba(9,28,49,.97),rgba(6,29,36,.92));--panel-line:#28604f;--g1:#86efac;--g2:#a3e635;--g3:#22d3ee;--header-bg:rgba(5,17,35,.95);background:linear-gradient(180deg,rgba(3,12,29,.35),rgba(5,14,32,.88) 620px,#050e20 1000px),url('/fcl-header-stadium.webp') center top / 100% auto no-repeat,#050e20;}
        .bd-root .bd-header {top:64px;box-shadow:0 8px 26px #03122822;}
        .bd-root .bd-header > div,.bd-root .bd-main {max-width:1720px;width:100%;margin-inline:auto;padding-inline:clamp(14px,2.4vw,36px);}
        .bd-root .bd-main {padding-top:22px;}
        .bd-root .bd-header .bd-gtext {font-size:clamp(17px,2.2vw,27px);font-weight:900;}
        .bd-root .bd-gtext,.bd-root .bd-gtext3 {background-image:linear-gradient(100deg,var(--g1),var(--g2),var(--g3),var(--g1));background-size:220% 100%;animation:bdStadiumShine 7s linear infinite;}
        @keyframes bdStadiumShine {to{background-position:220% 0;}}
        .bd-root .bd-panel-empty {overflow:hidden;background:linear-gradient(100deg,rgba(244,251,255,.95),rgba(239,250,245,.76)),url('/fcl-header-stadium.webp') center 45% / cover;border-color:var(--panel-line);min-height:220px;}
        .bd-root.bd-dark .bd-panel-empty {background:linear-gradient(100deg,rgba(3,13,31,.95),rgba(5,30,40,.55)),url('/fcl-header-stadium.webp') center 45% / cover;}
        .bd-root .bd-panel-empty > :not(.bd-festive-corners) {position:relative;z-index:1;}
        .bd-root .bd-panel-empty h1 {font-size:clamp(27px,3.6vw,50px);overflow-wrap:anywhere;}
        .bd-root .bd-panel-frame {border-radius:26px;}
        .bd-root .bd-panel-frame h2 {overflow-wrap:anywhere;}
        .bd-root .bd-festive-corners {opacity:.45;overflow:hidden;border-radius:inherit;}
        .bd-root .bd-balloon {animation:bdBalloonFloat 5s ease-in-out infinite;}
        .bd-root .bd-balloon.right {animation-delay:-2s;}
        @keyframes bdBalloonFloat {50%{transform:translateY(8px) rotate(5deg);}}
        .bd-root .bd-stat-card {border-radius:18px;min-height:104px;box-shadow:0 10px 24px #071a3014;}
        .bd-root .bd-stat-card:nth-child(2n) {border-top:2px solid #38bdf8;}
        .bd-root .bd-stat-card:nth-child(2n+1) {border-top:2px solid #34d399;}
        .bd-root .bd-stat-card:nth-child(4) {border-top-color:#fbbf24;}
        .bd-root .bd-carousel {padding:14px;border:1px solid var(--glass-line);border-radius:22px;background:var(--glass-bg);min-width:0;}
        .bd-root .bd-carousel-grid {display:grid;gap:12px;align-items:stretch;}
        .bd-root .bd-carousel-grid > .bd-mini-card {width:100%;min-width:0;border-radius:17px;display:flex;flex-direction:column;justify-content:space-between;padding:15px 9px;background:linear-gradient(145deg,var(--surface),var(--surface-2));border:1px solid var(--line2);box-shadow:none;}
        .bd-root .bd-carousel-grid > .bd-mini-card:hover {border-color:var(--em2);box-shadow:0 0 18px #22c55e22;}
        .bd-root .bd-mini-card .bd-avatar {width:80px;height:80px;max-width:100%;border-color:var(--em2);box-shadow:0 0 15px #22c55e25;}
        .bd-root .bd-mini-card .bd-head {white-space:normal;overflow-wrap:anywhere;line-height:1.4;font-size:15px;}
        .bd-root .bd-mini-card .bd-sub {font-size:12px;line-height:1.5;}
        .bd-root .bd-mini-card .bd-amber-pill {font-size:11px;white-space:normal;}
        .bd-root .bd-mini-card > div:last-child {flex-wrap:wrap;gap:5px;}
        .bd-root .bd-carousel-controls {display:flex;align-items:center;justify-content:center;gap:8px;margin-top:12px;font-size:12px;}
        .bd-root .bd-carousel-controls > button {border:1px solid var(--line2);border-radius:10px;width:36px;height:36px;font-size:19px;font-weight:800;}
        .bd-root .bd-carousel-dots {display:flex;gap:6px;flex:1;justify-content:center;}
        .bd-root .bd-carousel-dots button {width:12px;height:12px;border:1px solid var(--line2);border-radius:50%;background:var(--chip-bg);}
        .bd-root .bd-carousel-dots button.active {background:#16a34a;border-color:#86efac;}
        .bd-root .bd-calendar {padding:clamp(12px,2vw,25px);border:1px solid var(--glass-line);border-radius:24px;background:var(--glass-bg);}
        .bd-root .bd-player-row {min-height:84px;border-radius:16px;}
        .bd-root .bd-player-row .bd-name {font-size:15px;white-space:normal;overflow-wrap:anywhere;line-height:1.4;}
        .bd-root .bd-player-row .bd-sub {font-size:12px;}
        .bd-root .bd-studio-dialog {max-width:620px;max-height:94dvh;}
        .bd-root .bd-studio-dialog .bd-head {font-size:20px;}
        .bd-root .bd-studio-dialog .bd-faint {font-size:12px;}
        .bd-root button:focus-visible,.bd-root a:focus-visible {outline:2px solid var(--em2);outline-offset:3px;}
        @media(max-width:760px){.bd-root{padding-top:52px;background-size:auto,auto 580px,auto;}.bd-root .bd-header{top:52px;}.bd-root .bd-main{padding-top:14px;}.bd-root .bd-carousel{padding:9px;}.bd-root .bd-carousel-grid{gap:12px;}.bd-root .bd-mini-card .bd-avatar{width:64px;height:64px;}.bd-root .bd-mini-card .bd-head{font-size:13px;}.bd-root .bd-stat-card{min-height:86px;}.bd-root .bd-panel-empty{min-height:190px;}.bd-root .bd-player-row{gap:7px;}.bd-root .bd-player-row .bd-name{font-size:13px;}.bd-root .bd-player-row .bd-sub{font-size:10px;}.bd-root .bd-balloon{width:24px;height:30px;opacity:.65;}.bd-root .bd-studio-dialog{max-width:100%;}}
        @media(prefers-reduced-motion:reduce){.bd-root .bd-gtext,.bd-root .bd-gtext3,.bd-root .bd-balloon{animation:none;}}
      `}</style>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.18),transparent_65%)]" />
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-emerald-500/15 blur-[120px]" />

      <audio ref={audioRef} src="https://actions.google.com/sounds/v1/ambiences/birthday_party.ogg" loop />

      <header className="bd-header sticky top-[52px] z-30 border-b backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-2.5 sm:px-6">
          <Link href="/" className="bd-btn inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition">
            ← হোম
          </Link>
          <div className="flex items-center gap-2 text-sm font-black">
            <span>🎂</span>
            <span className="bd-gtext">FCL বার্থডে হাব</span>
          </div>
          <button
            onClick={toggleMusic}
            aria-label="মিউজিক চালু/বন্ধ"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              isPlayingMusic ? "border-emerald-500/60 bg-emerald-400/15 bd-em" : "bd-btn"
            }`}
          >
            {isPlayingMusic ? "🎵" : "🔇"}
            <span className="hidden sm:inline">{isPlayingMusic ? "মিউজিক বাজছে" : "মিউজিক"}</span>
          </button>
        </div>
      </header>

      <main className="bd-main relative mx-auto max-w-7xl px-3 pt-12 sm:px-6 sm:pt-14">
        {loading ? (
          <div className="bd-sky2 flex h-64 items-center justify-center font-bold animate-pulse">বার্থডে ডেটা লোড হচ্ছে...</div>
        ) : (
          <div className="space-y-7 sm:space-y-9">
            {todayStars.length === 0 ? (
              <section className="bd-panel-empty bd-panel-frame min-h-[250px] sm:min-h-[290px] rounded-[2rem] border p-6 sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-10">
                <div className="bd-festive-corners" aria-hidden="true">
                  <span className="bd-confetti a" />
                  <span className="bd-confetti b" />
                  <span className="bd-confetti c" />
                  <span className="bd-balloon left" />
                  <span className="bd-balloon right" />
                </div>
                <div className="text-center lg:text-left">
                  <p className="text-4xl">📅</p>
                  <h1 className="bd-head mt-3 text-3xl font-black sm:text-5xl">আজ কারো জন্মদিন নেই</h1>
                  <p className="bd-sub mt-3 max-w-lg text-sm leading-relaxed sm:text-[15px]">
                    পরের জন্মদিনগুলো নিচে দেখুন, অথবা মাস বেছে পুরো তালিকা ঘুরে আসুন।
                  </p>
                </div>
                {upcoming[0] && (
                  <button
                    onClick={() => setSelectedPlayerForModal(upcoming[0].player)}
                    className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/5 p-3 text-left transition hover:bg-emerald-500/10 lg:mt-0 lg:w-auto lg:min-w-[320px]"
                  >
                    <DateTile month={upcoming[0].month} day={upcoming[0].day} hot />
                    <div className="min-w-0">
                      <p className="bd-em text-[11px]">পরের জন্মদিন • {leftLabel(upcoming[0].daysLeft)}</p>
                      <p className="bd-head truncate text-base font-extrabold">{upcoming[0].player.name}</p>
                    </div>
                  </button>
                )}
              </section>
            ) : (
              <section className="space-y-6">
                {isGroup && (
                  <div className="bd-panel bd-panel-frame relative overflow-hidden rounded-[2rem] border p-6 sm:p-10">
                    <div className="bd-festive-corners" aria-hidden="true">
                      <span className="bd-confetti a" />
                      <span className="bd-confetti b" />
                      <span className="bd-confetti c" />
                      <span className="bd-balloon left" />
                      <span className="bd-balloon right" />
                    </div>
                    <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />

                    <div className="relative z-10 text-center">
                      <p className="text-3xl sm:text-4xl">🎉🎂🎈</p>
                      <h1 className="bd-head mt-2 text-3xl font-black leading-tight sm:text-5xl">
                        আজ <span className="bd-gtext">{todayStars.length} জনের</span> জন্মদিন!
                      </h1>
                      <p className="bd-text2 mt-1.5 text-xs sm:text-sm">নামে ট্যাপ করুন — তার স্পেশাল উইশ কার্ড দেখুন ও ডাউনলোড করুন</p>
                    </div>

                    <div className="relative z-10 mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {todayStars.map((s, i) => {
                        const on = activeStar === i;
                        const validPhoto = playerHasPhoto(s.player, brokenPhotos);
                        return (
                          <div
                            key={s.player.name + i}
                            className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                              on
                                ? "border-emerald-400 bg-gradient-to-r from-blue-600/30 to-emerald-500/25 shadow-lg shadow-blue-500/20"
                                : "bd-glass-btn"
                            }`}
                          >
                            <button onClick={() => pickStar(i)} className="flex items-center gap-3.5 w-full text-left">
                              <div className="rounded-full bg-gradient-to-tr from-blue-500 to-emerald-400 p-[3px] shrink-0">
                                <img
                                  src={getPhoto(s.player)}
                                  alt={s.player.name}
                                  className="bd-ring h-14 w-14 rounded-full border-2 object-cover sm:h-16 sm:w-16"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = FALLBACK_PHOTO;
                                  }}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="bd-head truncate text-sm font-black sm:text-base">{s.player.name}</p>
                                <p className="bd-sub truncate text-[11px]">
                                  @{s.player.nickName || "Player"} • {s.player.role}
                                </p>
                              </div>
                            </button>

                            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
                              <button
                                onClick={() => pickStar(i)}
                                className={`rounded-full px-3 py-1 text-[11px] font-black ${
                                  on ? "bg-emerald-500 text-white" : "bd-white-btn"
                                }`}
                              >
                                {on ? "✓ কার্ড দেখছেন" : "🎁 কার্ড দেখুন"}
                              </button>
                              {!validPhoto && (
                                <button
                                  onClick={() => openMessenger(s.player.name)}
                                  title="ছবি দিতে মেসেজ দিন"
                                  className="rounded-xl bg-[#0084ff] px-2.5 py-1 text-[10px] font-bold text-white shadow hover:bg-blue-600"
                                >
                                  💬 ছবি দিন
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {star && (
                  <div
                    ref={detailRef}
                    className="bd-panel bd-panel-frame relative scroll-mt-24 overflow-hidden rounded-[2rem] border p-5 sm:p-10 lg:p-14"
                  >
                    <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
                    <div className="bd-festive-corners" aria-hidden="true">
                      <span className="bd-confetti a" />
                      <span className="bd-confetti b" />
                      <span className="bd-confetti c" />
                      <span className="bd-balloon left" />
                      <span className="bd-balloon right" />
                    </div>

                    <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12 lg:gap-12">
                      <div className="text-center lg:col-span-7 lg:text-left">
                        <span className="bd-em inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-400/10 px-3 py-1 text-[11px] font-bold">
                          🏆 Happy Birthday Champion!
                        </span>
                        <span className="bd-sky ml-2 inline-flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-400/10 px-3 py-1 text-[11px] font-bold">
                          🎂 {dateBn}
                        </span>

                        <h2 className="bd-head mt-3 text-3xl font-black leading-tight sm:text-6xl lg:text-7xl">
                          শুভ জন্মদিন,
                          <br />
                          <span className="bd-gtext3">{star.name}</span> 🎉
                        </h2>

                        <div className="bd-glass relative mx-auto mt-6 max-w-2xl rounded-[1.6rem] border p-5 text-left backdrop-blur sm:p-6 lg:mx-0">
                          <span className="absolute -top-3 left-4 rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 px-3 py-0.5 text-[10px] font-black text-white">
                            💌 এফসিএল পরিবারের শুভেচ্ছা
                          </span>
                          <p className="bd-text pt-2 text-[14px] leading-7 sm:text-[16px] sm:leading-8">“{getPlayerWish(star, wishSalt)}”</p>
                          <p className="bd-sky mt-2 text-right text-xs font-black sm:text-sm">— FCL Family</p>
                        </div>

                        {!starHasPhoto && (
                          <div className="bd-glass mx-auto mt-4 flex max-w-xl items-center gap-3 rounded-2xl border p-3 text-left lg:mx-0">
                            <span className="text-2xl">📸</span>
                            <p className="bd-text2 min-w-0 flex-1 text-[11px] leading-snug sm:text-xs">
                              <b className="bd-head">{star.name}</b>-এর ছবি আমাদের কাছে নেই। ছবি দিলে কার্ডে বসিয়ে দেওয়া হবে — সরাসরি Messenger-এ পাঠান।
                            </p>
                            <button
                              onClick={() => openMessenger(star.name)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0084ff] px-3 py-2 text-[11px] font-black text-white transition hover:brightness-110"
                            >
                              <MessengerIcon size={13} /> ছবি দিন
                            </button>
                          </div>
                        )}

                        <div className="mt-7 hidden grid-cols-3 gap-4 lg:grid">
                          {[
                            { label: "ম্যাচ", value: star.matches, color: "bd-head" },
                            { label: "রান", value: star.runs, color: "bd-sky2" },
                            { label: "উইকেট", value: star.wickets, color: "bd-em2" },
                          ].map((s) => (
                            <div key={s.label} className="bd-glass rounded-[1.4rem] border p-6 backdrop-blur shadow-lg shadow-blue-900/5">
                              <p className={`text-5xl font-black ${s.color}`}>{s.value}</p>
                              <p className="bd-sub mt-1 text-xs font-semibold">{s.label}</p>
                            </div>
                          ))}
                        </div>

                        <div className="mt-6 hidden lg:block">
                          <DownloadButtons />
                        </div>
                      </div>

                      <div className="lg:col-span-5">
                        <ScaledCard cardRef={cardRef} onClick={() => setSelectedPlayerForModal(star)}>
                          <WishCard player={star} dateText={dateText} salt={wishSalt} frameIndex={frameStyleIndex} tournamentsData={tournamentsData} />
                        </ScaledCard>

                        <div className="mx-auto mt-5 max-w-[450px] space-y-3 lg:hidden">
                          <div className="bd-glass bd-divide grid grid-cols-3 rounded-[1.4rem] border py-3.5 text-center">
                            <div>
                              <p className="bd-head text-base font-black">{star.matches}</p>
                              <p className="bd-sub text-[10px]">ম্যাচ</p>
                            </div>
                            <div>
                              <p className="bd-sky2 text-base font-black">{star.runs}</p>
                              <p className="bd-sub text-[10px]">রান</p>
                            </div>
                            <div>
                              <p className="bd-em2 text-base font-black">{star.wickets}</p>
                              <p className="bd-sub text-[10px]">উইকেট</p>
                            </div>
                          </div>
                          <DownloadButtons />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

             <section aria-label="বার্থডে পরিসংখ্যান" className="space-y-2.5">
               <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6 lg:gap-4">
                 {[
                   { icon: "👥", label: "মোট প্লেয়ার", value: stats.total, color: "bd-head" },
                   { icon: "🎂", label: "জন্মদিন নথিভুক্ত", value: stats.bdayCount, color: "bd-sky2" },
                   { icon: "📸", label: "ছবি আছে", value: stats.withPhoto, color: "bd-em2" },
                   { icon: "🙈", label: "ছবি নেই", value: stats.missing.length, color: "bd-amber", onClick: scrollToPhotoSection },
                   { icon: "🗓️", label: "এই মাসে জন্মদিন", value: stats.thisMonth, color: "bd-head" },
                   { icon: "⏰", label: "আগামী ৭ দিনে", value: stats.next7, color: "bd-sky2" },
                 ].map((s) => {
                   const Tag: any = s.onClick ? "button" : "div";
                   return (
                     <Tag key={s.label} onClick={s.onClick}
                       className={`bd-glass bd-stat-card min-w-0 rounded-2xl border px-2 py-3 text-center backdrop-blur transition sm:px-3 sm:py-4 ${s.onClick ? "cursor-pointer hover:brightness-110" : ""}`}>
                       <p className="text-base leading-none sm:text-lg">{s.icon}</p>
                       <p className={`mt-1.5 text-2xl font-black leading-none sm:text-3xl ${s.color}`}>{s.value}</p>
                       <p className="bd-sub mt-1.5 text-[10px] font-semibold leading-tight sm:text-[11px]">{s.label}</p>
                     </Tag>
                   );
                 })}
               </div>
               <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/20 bg-sky-500/5 px-3 py-2">
                 <p className="bd-text2 min-w-0 text-[10px] leading-snug sm:text-xs">📸 আপনার ছবি বা জন্মতারিখ নেই? আমাদের জানাতে পারেন।</p>
                 <button onClick={scrollToPhotoSection} className="bd-sky-btn shrink-0 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition hover:brightness-110 sm:text-xs">
                   ছবি/তথ্য দিন ↓
                 </button>
               </div>
             </section>

            <MonthlyBirthdayPostStudio entries={entries} />

            {upcoming.length > 0 && (
              <section>
                <div className="mb-3 flex items-end justify-between">
                  <h2 className="bd-head text-lg font-black sm:text-2xl">⏳ আসন্ন জন্মদিন</h2>
                  <span className="bd-faint text-[11px]">পরের {upcoming.length} জন</span>
                </div>
                <BirthdayCarousel label="আসন্ন জন্মদিন">
                  {upcoming.map((e, i) => (
                    <div
                      key={e.player.name + i}
                      className="bd-row bd-mini-card group flex flex-col justify-between min-w-0 w-full rounded-[1.5rem] border p-3.5 text-center transition"
                    >
                      <button onClick={() => setSelectedPlayerForModal(e.player)} className="w-full">
                        <div className="bd-avatar mx-auto h-16 w-16 overflow-hidden rounded-full border-2 sm:h-[72px] sm:w-[72px]">
                          <img
                            src={getPhoto(e.player)}
                            alt={e.player.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition group-hover:scale-110"
                            onError={(ev) => {
                              (ev.currentTarget as HTMLImageElement).src = FALLBACK_PHOTO;
                            }}
                          />
                        </div>
                        <p className="bd-head mt-2.5 break-words text-sm font-extrabold sm:text-[15px]">{e.player.name}</p>
                        <p className="bd-sub mt-1 text-[11px] sm:text-xs">
                          {String(e.day).padStart(2, "0")} {MONTH_BN[e.month]}
                        </p>
                      </button>

                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-500/10 pt-2">
                        <span className="bd-amber-pill rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                          {leftLabel(e.daysLeft)}
                        </span>
                        {!playerHasPhoto(e.player, brokenPhotos) && (
                          <button
                            onClick={() => openMessenger(e.player.name)}
                            title="ছবি দিতে মেসেজ দিন"
                            className="text-[10px] font-bold text-blue-500 hover:underline"
                          >
                            💬 ছবি দিন
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </BirthdayCarousel>
              </section>
            )}

            {recent.length > 0 && (
              <section>
                <div className="mb-3 flex items-end justify-between">
                  <div>
                    <h2 className="bd-head text-lg font-black sm:text-2xl">🕘 সদ্য পেরিয়ে যাওয়া জন্মদিন</h2>
                    <p className="bd-sub mt-1 text-[11px] sm:text-xs">মিস করে ফেলেছেন? এখনই কার্ড নামিয়ে নিন</p>
                  </div>
                  <span className="bd-faint text-[11px]">গত ১৫ দিনে {recent.length} জন</span>
                </div>
                <BirthdayCarousel label="সদ্য পেরিয়ে যাওয়া জন্মদিন">
                  {recent.map((e, i) => (
                    <div
                      key={e.player.name + i}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedPlayerForModal(e.player)}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter") setSelectedPlayerForModal(e.player);
                      }}
                      className="bd-row bd-mini-card group min-w-0 w-full cursor-pointer rounded-[1.5rem] border p-3.5 text-center transition"
                    >
                      <div className="bd-avatar mx-auto h-16 w-16 overflow-hidden rounded-full border-2 sm:h-[72px] sm:w-[72px]">
                        <img
                          src={getPhoto(e.player)}
                          alt={e.player.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition group-hover:scale-110"
                          onError={(ev) => {
                            (ev.currentTarget as HTMLImageElement).src = FALLBACK_PHOTO;
                          }}
                        />
                      </div>
                      <p className="bd-head mt-2.5 break-words text-sm font-extrabold sm:text-[15px]">{e.player.name}</p>
                      <p className="bd-sub mt-1 text-[11px] sm:text-xs">
                        {String(e.day).padStart(2, "0")} {MONTH_BN[e.month]} • {agoLabel(e.daysAgo)}
                      </p>
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setCardEntry(e);
                        }}
                        className="mt-3 inline-block rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 px-3.5 py-1.5 text-[10px] font-black text-white transition hover:brightness-110"
                      >
                        🎁 কার্ড নামান
                      </button>
                    </div>
                  ))}
                </BirthdayCarousel>
              </section>
            )}

            {/* ক্যালেন্ডার সেকশন */}
            <section ref={calendarRef} className="bd-calendar scroll-mt-24">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="bd-head text-xl font-black sm:text-[28px]">📅 বার্থডে ক্যালেন্ডার</h2>
                  <p className="bd-sub mt-1 text-[13px] sm:text-sm">মাস বেছে নিন অথবা নাম লিখে খুঁজুন • যেকোনো প্লেয়ারের 🎁 কার্ড নামানো যাবে</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm">🔍</span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="প্লেয়ারের নাম খুঁজুন..."
                    className="bd-input w-full rounded-2xl border py-2.5 pl-9 pr-9 text-sm"
                  />
                  {search && (
                    <button
                      onClick={() => setSearch("")}
                      aria-label="সার্চ মুছুন"
                      className="bd-btn-text absolute right-3 top-1/2 -translate-y-1/2 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {!search && (
                <div className="mb-4 grid grid-cols-4 gap-2 lg:hidden">
                  {MONTH_BN.map((m, i) => {
                    const active = activeMonthTab === i;
                    const isNow = new Date().getMonth() === i;
                    return (
                      <button
                        key={m}
                        onClick={() => setActiveMonthTab(i)}
                        className={`relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border px-1 py-3 transition active:scale-95 ${
                          active
                            ? "border-white/30 bg-gradient-to-br from-blue-600 via-blue-500 to-emerald-500 text-white shadow-lg shadow-blue-600/40"
                            : "bd-month"
                        }`}
                      >
                        {active && <span className="pointer-events-none absolute -right-3 -top-3 h-10 w-10 rounded-full bg-white/25 blur-xl" />}
                        {isNow && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />}
                        <span className="text-[12px] font-extrabold leading-tight">{m}</span>
                        <span
                          className={`min-w-[22px] rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                            active ? "bg-white text-[#0b2a6f]" : "bd-chip"
                          }`}
                        >
                          {monthCounts[i]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="lg:grid lg:grid-cols-12 lg:gap-8">
                {!search && (
                  <aside className="hidden lg:col-span-3 lg:block">
                    <div className="bd-box sticky top-20 space-y-2 rounded-[1.7rem] border p-4">
                      {MONTH_BN.map((m, i) => {
                        const active = activeMonthTab === i;
                        const isNow = new Date().getMonth() === i;
                        return (
                          <button
                            key={m}
                            onClick={() => setActiveMonthTab(i)}
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-bold transition ${
                              active
                                ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-lg shadow-blue-600/25"
                                : "bd-side"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              {m}
                              {isNow && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="চলতি মাস" />}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-white text-[#0b2a6f]" : "bd-chip"}`}>
                              {monthCounts[i]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </aside>
                )}

                <div className={search ? "lg:col-span-12" : "lg:col-span-9"}>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="bd-sky text-sm font-black sm:text-base">
                      {search ? `"${search}" — ${listToShow.length} জন পাওয়া গেছে` : `${MONTH_BN[activeMonthTab]} মাস • ${listToShow.length} জন`}
                    </h3>
                  </div>

                  {listToShow.length === 0 ? (
                    <div className="bd-box bd-sub rounded-2xl border p-8 text-center text-xs">
                      {search ? "এই নামে কাউকে পাওয়া যায়নি। অন্য নাম লিখে দেখুন।" : "এই মাসে কোনো জন্মদিন নেই।"}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2">
                      {listToShow.map((e, i) => (
                        <PlayerRow
                          key={e.player.name + i}
                          entry={e}
                          onOpen={setSelectedPlayerForModal}
                          onCard={setCardEntry}
                          hasPhoto={playerHasPhoto(e.player, brokenPhotos)}
                          onMessenger={openMessenger}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

             {/* ছবি ও তথ্য জমা দেওয়ার অংশ — ক্যালেন্ডারের পরে */}
             <section ref={photoSectionRef} id="photo-submit" className="scroll-mt-24 space-y-2">

              <div className="bd-panel bd-panel-frame relative overflow-hidden rounded-[1.7rem] border p-4 sm:p-5">
                <div className="bd-festive-corners soft" aria-hidden="true">
                  <span className="bd-confetti a" />
                  <span className="bd-confetti b" />
                  <span className="bd-balloon left" />
                </div>
                <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl" />
                <div className="relative z-10">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <h2 className="bd-head text-base font-black sm:text-xl">📸 ছবি সংগ্রহ অভিযান</h2>
                      <p className="bd-text2 mt-1.5 text-[12px] leading-relaxed sm:text-[14px]">
                        মোট <b className="bd-head">{stats.total}</b> জনের মধ্যে{" "}
                        <b className="bd-em2">{stats.withPhoto} জনের</b> ছবি আছে,{" "}
                        <b className="bd-amber">{stats.missing.length} জনের</b> ছবি নেই। ছবি না থাকলে নিচের বাটনে সরাসরি Messenger-এ পাঠিয়ে দিন — আমরা কার্ডে বসিয়ে দেব।
                      </p>

                      <div className="mt-2 flex items-center gap-2">
                        <div className="bd-track h-1.5 flex-1 overflow-hidden rounded-full">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-700"
                            style={{ width: `${stats.pct}%` }}
                          />
                        </div>
                        <span className="bd-head text-xs font-black">{stats.pct}%</span>
                      </div>

                      <p className="bd-faint mt-2 text-[11px] sm:text-xs">
                        {stats.busiest >= 0 && (
                          <>
                            📊 সবচেয়ে বেশি জন্মদিন: <b className="bd-text2">{MONTH_BN[stats.busiest]}</b> মাসে ({stats.maxC} জন)
                          </>
                        )}
                        {stats.noBirthday > 0 && (
                          <>
                            {stats.busiest >= 0 ? " • " : ""}🎈 জন্মতারিখ নেই: <b className="bd-text2">{stats.noBirthday} জনের</b> — তারাও মেসেজ দিয়ে জানাতে পারেন
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:flex-nowrap">
                      <button
                        onClick={() => openMessenger()}
                        className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0084ff] to-[#a334fa] px-3 py-2 text-xs font-black text-white shadow-xl shadow-blue-600/30 transition hover:brightness-110 active:scale-[0.98]"
                      >
                        <MessengerIcon size={18} /> Messenger-এ ছবি পাঠান
                      </button>
                      <a
                        href={FB_PROFILE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bd-sky-btn flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition active:scale-[0.98]"
                      >
                        👤 Facebook প্রোফাইল
                      </a>
                    </div>
                  </div>

                  {stats.missing.length > 0 && (
                    <div className="mt-3">
                      <button
                        onClick={() => setShowMissing((v) => !v)}
                        className="bd-btn inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                      >
                        {showMissing ? "▲ তালিকা লুকান" : `▼ যাদের ছবি নেই (${stats.missing.length} জন) দেখুন`}
                      </button>

                      {showMissing && (
                        <div className="bd-scroll mt-3 max-h-60 overflow-y-auto rounded-2xl pr-1">
                          <div className="flex flex-wrap gap-2">
                            {stats.missing.map((p, i) => (
                              <div
                                key={pKey(p) + i}
                                className="bd-row flex items-center overflow-hidden rounded-full border text-[11px] font-bold"
                              >
                                <button
                                  onClick={() => setSelectedPlayerForModal(p)}
                                  title="প্লেয়ার কার্ড খুলুন"
                                  className="bd-head max-w-[170px] truncate py-1.5 pl-3 pr-2 transition hover:opacity-80"
                                >
                                  {p.name}
                                </button>
                                <button
                                  onClick={() => openMessenger(p.name)}
                                  title="Messenger-এ ছবি পাঠান"
                                  className="flex h-full items-center bg-[#0084ff] px-2.5 py-1.5 text-white transition hover:brightness-110"
                                >
                                  <MessengerIcon size={12} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
               <div className="flex justify-end">
                 <button onClick={scrollToTop} className="bd-btn inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition hover:brightness-110">↑ এক ক্লিকে উপরে যান</button>
               </div>
             </section>
          </div>
        )}
      </main>

       {/* নিচে স্ক্রল করলে ডান পাশে উপরে যাওয়ার বাটন */}
       {showBackToTop && !cardEntry && !selectedPlayerForModal && (
         <button onClick={scrollToTop} title="উপরে যান" aria-label="পেজের উপরে যান"
           className="fixed bottom-5 right-4 z-40 flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-600 px-3 py-2 text-xs font-black text-white shadow-xl transition hover:scale-105 hover:bg-sky-700 active:scale-95 sm:bottom-8 sm:right-8">
           ↑ উপরে
         </button>
       )}

      {cardEntry && (
        <CardStudio
          entry={cardEntry}
          tournamentsData={tournamentsData}
          salt={wishSalt}
          hasPhoto={playerHasPhoto(cardEntry.player, brokenPhotos)}
          downloading={downloading}
          onClose={() => setCardEntry(null)}
          onNewWish={() => setWishSalt((s) => s + 1)}
          onChangeFrame={() => setFrameStyleIndex((s) => (s + 1) % CARD_FRAMES.length)}
          frameIndex={frameStyleIndex}
          onDownload={(p, r) => handleDownloadCard(p, r)}
          onProfile={openProfileFromStudio}
          onMessenger={openMessenger}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[80] w-[92%] max-w-sm -translate-x-1/2 rounded-2xl bg-slate-900/95 px-4 py-3 text-center text-xs font-bold text-white shadow-2xl ring-1 ring-white/10">
          {toast}
        </div>
      )}

      <PlayerCardModal
        selectedPlayer={selectedPlayerForModal}
        onClose={() => setSelectedPlayerForModal(null)}
        tournamentsData={tournamentsData}
        allPlayers={players}
      />
    </div>
  );
}