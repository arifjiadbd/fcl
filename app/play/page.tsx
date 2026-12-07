"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

// থিম ডিটেকশন হুক (অন্যান্য পেজের সাথে সামঞ্জস্যপূর্ণ)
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

const MODES = [
  { icon: '🤖', title: 'AI Practice', detail: 'স্মার্ট বটের সাথে অনুশীলন', color: '#60a5fa' },
  { icon: '🤝', title: 'Room Challenge', detail: 'রুম কোড দিয়ে বন্ধুদের সাথে খেলুন', color: '#34d399' },
  { icon: '🏏', title: '3v3 Single', detail: 'তিনজনের দল', color: '#a3e635' },
  { icon: '⚡', title: 'T20 • 4v4', detail: 'চারজনের দল', color: '#fbbf24' },
  { icon: '🔥', title: 'T20+ • 5v5', detail: 'পাঁচজনের দল', color: '#c084fc' },
  { icon: '🏆', title: 'ODI & Tournaments', detail: 'টিম ম্যাচ ও টুর্নামেন্ট', color: '#38bdf8' },
];

export default function PlayPage() {
  const isDark = useIsDark();
  return (
    <main className={`fplay ${isDark ? 'fplay-dark' : 'fplay-light'}`}>
      <style>{PLAY_STYLES}</style>
      <div className="fp-stadium" aria-hidden="true" />
      <div className="fp-light fp-left" aria-hidden="true" />
      <div className="fp-light fp-right" aria-hidden="true" />
      <div className="fp-shell">
        <div className="fp-top"><Link href="/">← FCL Portal</Link><span><i /> OFFICIAL GAME GATEWAY</span></div>
        <section className="fp-hero">
          <div className="fp-copy">
            <div className="fp-brand"><img src="/fcl-logo.png" alt="FCL Logo" width={52} height={52} /><div><b>FACEBOOK CRICKET LEAGUE</b><small>ONLINE BATTLE GROUND</small></div></div>
            <h1>Play Facebook<br className="fp-break" /> Cricket League <span>Online</span></h1>
            <p>স্মার্ট এআই বটের সাথে প্র্যাকটিস, রুম কোড দিয়ে বন্ধুদের সাথে অনলাইন চ্যালেঞ্জ, রোমাঞ্চকর টুর্নামেন্ট কিংবা <strong>3v3 Single, T20 (4v4), T20+ (5v5)</strong> ও ওডিআই টিম ম্যাচ—সব মোডেই এখন একসাথে খেলতে পারবেন।</p>
            <div className="fp-actions"><a className="fp-launch" href="https://fcl-online.vercel.app/" target="_blank" rel="noopener noreferrer"><span>🎮 গেম খেলা শুরু করুন<small>LAUNCH GAME</small></span><b>↗</b></a><Link className="fp-back" href="/">← পোর্টাল হাবে ফিরুন</Link></div>
            <small className="fp-note">গেমটি নতুন ট্যাবে খুলবে।</small>
          </div>
          <div className="fp-arena" aria-hidden="true">
            <div className="fp-arena-label"><span><i /> FCL ARENA</span><span>PLAY ONLINE</span></div>
            <div className="fp-field"><div className="fp-boundary"/><div className="fp-pitch"><div className="fp-crease fp-crease-a"/><div className="fp-crease fp-crease-b"/><div className="fp-stumps fp-stumps-a">Ⅲ</div><div className="fp-stumps fp-stumps-b">Ⅲ</div></div></div>
            <div className="fp-orbit"><i/></div><div className="fp-emblem"><img src="/fcl-logo.png" alt="" width={86} height={86}/></div>
            <div className="fp-float fp-bat">🏏</div><div className="fp-float fp-cup">🏆</div><div className="fp-ball"/>
            <div className="fp-arena-bottom"><b>ONE GAME. ONE COMMUNITY.</b><span>THE GAME LIVES BEYOND THE FIELD</span></div>
          </div>
        </section>
        <section className="fp-modes" aria-labelledby="fp-mode-title"><div className="fp-section-head"><div><small>EXPLORE THE ARENA</small><h2 id="fp-mode-title">Game <span>Modes</span></h2></div><span className="fp-count">06 MODES / FEATURES</span></div><div className="fp-grid">{MODES.map((mode,index)=>(<article key={mode.title} className="fp-mode" style={{borderTopColor:mode.color,animationDelay:`${index*65}ms`}}><span className="fp-mode-icon" style={{backgroundColor:`${mode.color}20`}}>{mode.icon}</span><div><h3>{mode.title}</h3><p>{mode.detail}</p></div></article>))}</div></section>
      </div>
    </main>
  );
}

const PLAY_STYLES = `
.fplay {--bg:#eef5fa;--text:#10233a;--muted:#40536b;--line:#a9c5d9;--panel:rgba(255,255,255,.88);--card:#f5faff;--green:#08783e;position:relative;isolation:isolate;overflow:hidden;min-height:80vh;padding:100px 24px 36px;background:var(--bg);color:var(--text);font-family:inherit;}
.fplay.fplay-dark{--bg:#020617;--text:#f8fafc;--muted:#bacbe0;--line:rgba(96,165,250,.27);--panel:rgba(7,20,46,.87);--card:rgba(11,30,57,.95);--green:#86efac;}
.fplay *{box-sizing:border-box}.fplay a{text-decoration:none}.fplay a:focus-visible{outline:3px solid #22c55e;outline-offset:4px}
.fp-stadium{position:absolute;inset:0;z-index:-3;pointer-events:none;background:linear-gradient(180deg,rgba(237,247,255,.76),var(--bg) 95%),url('/fcl-header-stadium.webp') center top / cover no-repeat;}
.fplay-dark .fp-stadium{background:linear-gradient(180deg,rgba(2,6,23,.38),rgba(2,6,23,.72) 54%,#020617 100%),url('/fcl-header-stadium.webp') center top / cover no-repeat;}
.fp-light{position:absolute;top:0;width:48%;height:420px;pointer-events:none;z-index:-2;background:radial-gradient(ellipse at top,rgba(147,197,253,.35),transparent 67%);animation:fp-glow 7s ease-in-out infinite;}.fp-left{left:-9%}.fp-right{right:-9%;animation-delay:-3.5s}
.fp-shell{max-width:1320px;margin:auto}.fp-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px;font-size:11px;font-weight:800;letter-spacing:.08em;}.fp-top a,.fp-top span{color:var(--text);background:var(--panel);border:1px solid var(--line);padding:8px 12px;border-radius:999px}.fp-top span,.fp-arena-label span:first-child{display:flex;align-items:center;gap:7px}.fp-top i,.fp-arena-label i{width:7px;height:7px;border-radius:50%;background:#22c55e;box-shadow:0 0 12px #22c55e;animation:fp-glow 2s infinite}
.fp-hero{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);gap:28px;padding:32px;border:1px solid var(--line);border-radius:30px;background:var(--panel);box-shadow:0 22px 65px rgba(3,15,35,.19),inset 0 1px 0 rgba(255,255,255,.12);backdrop-filter:blur(12px);align-items:center;animation:fp-enter .55s both;}
.fp-copy{min-width:0}.fp-brand{display:flex;gap:12px;align-items:center;margin-bottom:20px}.fp-brand img{object-fit:contain;background:rgba(59,130,246,.12);border:1px solid var(--line);border-radius:15px;padding:6px}.fp-brand b,.fp-brand small{display:block;font-size:11px;letter-spacing:.09em;font-weight:900}.fp-brand small{color:var(--green);margin-top:4px;font-size:10px}.fp-copy h1{font-size:clamp(32px,4.3vw,65px);line-height:1.05;letter-spacing:-.045em;font-weight:950;margin:0;overflow-wrap:break-word}.fp-copy h1 span,.fp-section-head h2 span{color:var(--green);background:linear-gradient(90deg,#08783e,#368900,#08783e);background-size:200% auto;background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;animation:fp-gradient 5s linear infinite}.fplay-dark .fp-copy h1 span,.fplay-dark .fp-section-head h2 span{background-image:linear-gradient(90deg,#4ade80,#bef264,#22d3ee,#4ade80)}
.fp-copy p{font-size:15px;line-height:1.85;color:var(--muted);margin:18px 0 22px;max-width:650px}.fp-copy strong{color:var(--green)}.fp-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:stretch}.fp-launch,.fp-back{display:flex;align-items:center;justify-content:center;gap:14px;border-radius:15px;font-weight:800;transition:transform .25s,box-shadow .25s;min-height:54px;padding:12px 18px}.fp-launch{position:relative;overflow:hidden;background:linear-gradient(110deg,#16a34a,#bef264);color:#052e16;box-shadow:0 9px 30px rgba(34,197,94,.35);font-size:15px;border:1px solid #86efac}.fp-launch:after{content:'';position:absolute;top:0;bottom:0;left:-45%;width:35%;background:linear-gradient(90deg,transparent,#ffffff65,transparent);transform:skewX(-20deg);animation:fp-shine 4s infinite;pointer-events:none}.fp-launch small{display:block;font-size:10px;letter-spacing:.12em;margin-top:3px}.fp-launch b{font-size:22px}.fp-back{border:1px solid var(--line);color:var(--text);background:var(--card);font-size:13px}.fp-note{display:block;margin-top:10px;color:var(--muted);font-size:11px}.fp-launch:hover,.fp-back:hover{transform:translateY(-3px)}.fp-launch:active,.fp-back:active{transform:scale(.98)}
.fp-arena{position:relative;min-height:345px;overflow:hidden;isolation:isolate;border:1px solid #377b85;border-radius:24px;background:radial-gradient(ellipse at 50% 45%,#174e42 0%,#082c2d 45%,#07172f 80%);box-shadow:inset 0 0 45px #02061780,0 15px 35px #02061730;color:#fff;}.fp-arena-label,.fp-arena-bottom{position:absolute;left:18px;right:18px;display:flex;justify-content:space-between;gap:8px;z-index:3;font-size:10px;letter-spacing:.13em;font-weight:900;color:#c8f5e2}.fp-arena-label{top:18px}.fp-arena-bottom{bottom:17px;flex-direction:column;text-align:center;gap:5px}.fp-arena-bottom b{font-size:13px;color:#fff}.fp-arena-bottom span{font-size:8px;color:#9dc7c9}.fp-field{position:absolute;inset:20% 7% 17%;border-radius:50%;background:repeating-linear-gradient(0deg,#18583e 0 24px,#20664a 24px 48px);border:2px solid #70c99e70;transform:perspective(450px) rotateX(35deg);box-shadow:0 0 50px #22c55e30,inset 0 0 35px #052e16}.fp-boundary{position:absolute;inset:8%;border:2px solid #d6fbd39c;border-radius:50%}.fp-pitch{position:absolute;left:43%;right:43%;top:12%;bottom:12%;background:linear-gradient(90deg,#9d8258,#d6b988,#9d8258);border:1px solid #eee2bf}.fp-crease{position:absolute;left:-18%;right:-18%;border-top:2px solid #fff}.fp-crease-a{top:14%}.fp-crease-b{bottom:14%}.fp-stumps{position:absolute;left:0;right:0;text-align:center;color:#fff;font-size:20px;font-weight:900}.fp-stumps-a{top:0}.fp-stumps-b{bottom:0}.fp-orbit{position:absolute;left:50%;top:47%;width:150px;height:150px;border:1px dashed #a3e63580;border-radius:50%;margin:-75px;animation:fp-spin 12s linear infinite}.fp-orbit i{position:absolute;top:0;left:50%;width:7px;height:7px;border-radius:50%;background:#bef264;box-shadow:0 0 14px #bef264}.fp-emblem{position:absolute;left:50%;top:47%;width:112px;height:112px;transform:translate(-50%,-50%);display:grid;place-items:center;background:#071b2eea;border:1px solid #a3e635aa;border-radius:50%;box-shadow:0 0 35px #22c55e55}.fp-emblem img{object-fit:contain}.fp-float{position:absolute;font-size:36px;animation:fp-float 4s ease-in-out infinite;filter:drop-shadow(0 8px 12px #0008)}.fp-bat{left:13%;top:24%}.fp-cup{right:13%;bottom:25%;animation-delay:-2s}.fp-ball{position:absolute;right:19%;top:23%;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 30% 25%,#fb7185,#b91c1c 65%,#450a0a);box-shadow:0 5px 15px #0007;animation:fp-float 3s ease-in-out infinite}.fp-ball:after{content:'';position:absolute;inset:3px 9px;border-right:2px dashed #fce7d0;transform:rotate(35deg)}
.fp-modes{margin-top:20px;padding:22px;border:1px solid var(--line);border-radius:24px;background:var(--panel);box-shadow:0 12px 36px #02061712;}.fp-section-head{display:flex;justify-content:space-between;align-items:end;gap:10px;margin-bottom:14px}.fp-section-head small,.fp-count{font-size:10px;font-weight:850;letter-spacing:.1em;color:var(--muted)}.fp-section-head h2{font-size:26px;font-weight:900;margin:3px 0 0;line-height:1.1}.fp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.fp-mode{min-width:0;display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-top:2px solid;padding:13px;border-radius:15px;background:var(--card);animation:fp-enter .5s both;transition:transform .25s,border-color .25s}.fp-mode-icon{display:grid;place-items:center;width:43px;height:43px;flex-shrink:0;border-radius:12px;font-size:23px}.fp-mode h3{font-size:14px;font-weight:850;margin:0;line-height:1.25}.fp-mode p{font-size:12px;line-height:1.5;color:var(--muted);margin:4px 0 0}.fp-mode:hover{transform:translateY(-3px);border-color:#22c55e}
@keyframes fp-enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes fp-glow{0%,100%{opacity:.65}50%{opacity:1}}@keyframes fp-gradient{to{background-position:200% center}}@keyframes fp-spin{to{transform:rotate(360deg)}}@keyframes fp-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}@keyframes fp-shine{0%,40%{left:-45%}75%,100%{left:130%}}
@media(max-width:900px){.fp-hero{grid-template-columns:1fr;gap:18px;padding:24px}.fp-arena{min-height:285px}.fp-break{display:none}.fp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.fplay{padding:82px 12px 22px;min-height:80vh}.fp-stadium,.fplay-dark .fp-stadium{background-size:auto,auto 650px;background-position:center,center top}.fp-top{font-size:8px;margin-bottom:9px;letter-spacing:.035em}.fp-top a,.fp-top span{padding:6px 8px}.fp-hero{padding:15px;gap:13px;border-radius:21px}.fp-brand{gap:9px;margin-bottom:12px}.fp-brand img{width:42px;height:42px}.fp-brand b{font-size:10px}.fp-brand small{font-size:9px}.fp-copy h1{font-size:clamp(28px,8vw,42px);line-height:1.08}.fp-copy p{font-size:13px;line-height:1.7;margin:11px 0 13px}.fp-actions{display:grid;grid-template-columns:1fr;gap:7px}.fp-launch{justify-content:space-between;min-height:49px;padding:9px 13px;font-size:14px}.fp-back{min-height:40px;padding:8px;font-size:12px}.fp-note{font-size:10px;margin-top:7px}.fp-arena{min-height:205px;border-radius:16px}.fp-arena-label{top:11px;left:11px;right:11px;font-size:8px}.fp-arena-bottom{bottom:10px;gap:3px}.fp-arena-bottom b{font-size:10px}.fp-arena-bottom span{font-size:7px}.fp-orbit{width:108px;height:108px;margin:-54px}.fp-emblem{width:80px;height:80px}.fp-emblem img{width:60px;height:60px}.fp-float{font-size:25px}.fp-ball{width:18px;height:18px}.fp-ball:after{inset:2px 6px}.fp-modes{margin-top:12px;padding:12px;border-radius:18px}.fp-section-head{margin-bottom:9px}.fp-section-head h2{font-size:21px}.fp-section-head small,.fp-count{font-size:8px}.fp-grid{gap:7px}.fp-mode{padding:9px 7px;gap:7px;align-items:flex-start;border-radius:12px}.fp-mode-icon{width:31px;height:31px;font-size:17px;border-radius:8px}.fp-mode h3{font-size:11px}.fp-mode p{font-size:10px;line-height:1.5}}
@media(prefers-reduced-motion:reduce){.fplay *,.fplay *:before,.fplay *:after{animation:none!important;transition:none!important}}
`;
