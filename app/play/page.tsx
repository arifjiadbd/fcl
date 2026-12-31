"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";

/* =========================================================
   FCL ONLINE — OFFICIAL ESPORTS GAMING LAUNCHPAD (/play)
   Matches FCL Arena App Visual DNA • Blazing Play CTA Focus
   Direct Bridge to https://www.playfcl.online
   ========================================================= */

type Lang = "bn" | "en";
type L = { bn: string; en: string };

const PLAY_APP_URL = "https://www.playfcl.online";
const t = (bn: string, en: string): L => ({ bn, en });

const ARENA_MODES: {
  id: string;
  kicker: L;
  title: L;
  desc: L;
  meta: L;
  icon: string;
  accent: string;
  glow: string;
  featured?: boolean;
}[] = [
  {
    id: "multiplayer",
    kicker: t("মাল্টিপ্লেয়ার · রুম কোড", "MULTIPLAYER"),
    title: t("Play Online", "Play Online"),
    desc: t(
      "রুম কোড (যেমন 4433, FCL42) দিয়ে সাথে সাথে ম্যাচ তৈরি বা জয়েন করুন—Watch Live ও MOM রেজাল্টসহ!",
      "Create or join a match instantly with a room code — Watch Live ongoing battles & MOM results!"
    ),
    meta: t("1v1 ডুয়েল · ইনভাইট · লাইভ ওয়াচ", "1v1 Duels · Invites · Watch Live"),
    icon: "⚔️",
    accent: "#fb923c",
    glow: "rgba(251, 146, 60, 0.34)",
    featured: true,
  },
  {
    id: "autobot",
    kicker: t("প্র্যাকটিস · এআই বট", "PRACTICE"),
    title: t("Practice vs Autobot", "Practice vs Autobot"),
    desc: t(
      "স্পেশাল ট্রেইনড AI বটের বিরুদ্ধে টস থেকে শেষ বল পর্যন্ত প্র্যাকটিস করে হাত পাকান ও মাসিক র‍্যাঙ্কিংয়ে উঠুন।",
      "Play against our specially trained Autobot from coin toss to finish & climb the Monthly Bot Ranking."
    ),
    meta: t("জিতলে +30 · হ্যাটট্রিক/ফিফটি +10", "Win +30 · Hat-Trick/50 +10"),
    icon: "🐯",
    accent: "#a855f7",
    glow: "rgba(168, 85, 247, 0.34)",
  },
  {
    id: "team-match",
    kicker: t("স্কোয়াড যুদ্ধ · ৫v৫ – ১১v১১", "SQUADS"),
    title: t("Team Match", "Team Match"),
    desc: t(
      "নিজের স্কোয়াড নিয়ে নামুন! অফিসিয়াল FCL স্পেশাল সিরিজ (T20–ODI Dhamaka) অথবা সবার জন্য খোলা ৩/৪ ওভারের ম্যাচ।",
      "Battle squad vs squad — Official FCL Special Series (T20 to ODI Dhamaka) or open 3/4-over matches."
    ),
    meta: t("Powerplay · Super Powerplay", "Powerplay · Super Powerplay"),
    icon: "🏟️",
    accent: "#06b6d4",
    glow: "rgba(6, 182, 212, 0.34)",
  },
  {
    id: "solo-cup",
    kicker: t("চ্যাম্পিয়নশিপ", "CHAMPIONSHIP"),
    title: t("Solo Tournaments", "Solo Tournaments"),
    desc: t(
      "একক খেলোয়াড়দের Knockout ও Round Robin কাপ—অফিসিয়াল টুর্নামেন্ট অথবা বন্ধুদের নিয়ে ৪/৮ জনের কাস্টম কাপ।",
      "Solo Knockout or Round Robin cups — join Official events or host 4 & 8-player custom tournaments."
    ),
    meta: t("নকআউট · রাউন্ড রবিন", "Knockout · Round Robin"),
    icon: "🏆",
    accent: "#eab308",
    glow: "rgba(234, 179, 8, 0.34)",
  },
  {
    id: "team-cup",
    kicker: t("লিগ ও গ্রুপ স্টেজ", "LEAGUES"),
    title: t("Team Tournaments", "Team Tournaments"),
    desc: t(
      "দলগত লিগ, গ্রুপ স্টেজ ও শিরোপার লড়াই—ফিকশ্চার, চলমান ইভেন্ট, বিজয়ী ও রানার-আপের পূর্ণ ইতিহাস।",
      "Team leagues and group stages with full fixtures, live event tracking, winners & runners-up."
    ),
    meta: t("Tournaments & Series হাব", "Tournaments & Series Hub"),
    icon: "👑",
    accent: "#14b8a6",
    glow: "rgba(20, 184, 166, 0.34)",
  },
  {
    id: "test",
    kicker: t("ক্লাসিক · বহুদিন", "CLASSIC"),
    title: t("The Test", "The Test"),
    desc: t(
      "অফিসিয়াল বহুদিনের টেস্ট ও সবার জন্য খোলা ৩ দিনের (৮/১০/১২ ওভার/দিন) আনঅফিসিয়াল টেস্ট—লাইভ Day ও Stumps-সহ!",
      "Play multi-day Official Tests or open 3-day Unofficial Tests (8/10/12 ov/day) with live Day & Stumps!"
    ),
    meta: t("মাল্টি-ডে · স্টাম্পস লাইভ", "Multi-Day · Live Stumps"),
    icon: "🛡️",
    accent: "#f43f5e",
    glow: "rgba(244, 63, 94, 0.34)",
  },
  {
    id: "auction",
    kicker: t("লাইভ নিলাম", "AUCTION"),
    title: t("AucFCL Draft", "AucFCL Draft"),
    desc: t(
      "লাইভ বিড করে নিজের ড্রিম স্কোয়াড গড়ুন! সমান পার্স, ৬০ সে. টাইমার, টিম ওনার বিডিং আর সবার জন্য লাইভ ওয়াচ।",
      "Bid live to build your squad! Equal purse, 60s bid timer, owner bidding & live viewing for every member."
    ),
    meta: t("লাইভ বিডিং · ১৫ বেসিক ধারা", "Live Bidding · Squad Draft"),
    icon: "🔨",
    accent: "#f97316",
    glow: "rgba(249, 115, 22, 0.34)",
  },
  {
    id: "rankings",
    kicker: t("র‍্যাঙ্কড · প্রোফাইল", "RANKED"),
    title: t("Player Rankings & Profile", "Player Rankings & Profile"),
    desc: t(
      "Official ও Unofficial আলাদা লিডারবোর্ড (T20, ODI, TEST) + প্রতি ম্যাচ শেষে অটো-আপডেটেড ক্যারিয়ার প্রোফাইল ও মাইলস্টোন!",
      "Separate Official/Unofficial rankings (T20, ODI, TEST) + auto-updated career stats & milestones!"
    ),
    meta: t("Batsmen · Bowlers · All-Rounders", "Batsmen · Bowlers · All-Rounders"),
    icon: "💎",
    accent: "#6366f1",
    glow: "rgba(99, 102, 241, 0.36)",
  },
];

const HYPE_PILLARS: { icon: string; stat: L; label: L }[] = [
  {
    icon: "⚡",
    stat: t("০–৬ ডিজিট", "0–6 DIGITS"),
    label: t("ডিজিট না মিললে রান, মিলে গেলে আউট!", "Different = Runs, Match = Out!"),
  },
  {
    icon: "🎙️",
    stat: t("অটো আম্পায়ার", "AUTO UMPIRE"),
    label: t("Live Comm Box ও ১-ট্যাপ স্কোরকার্ড", "Live Commentary & 1-Tap Scorecard"),
  },
  {
    icon: "🕤",
    stat: t("রাত ৯:৩০ টা", "9:30 PM LIVE"),
    label: t("৩০–৬০ মিনিটেই অফিসিয়াল ম্যাচ শেষ", "Fast 30–60 Min Official Matches"),
  },
  {
    icon: "🎁",
    stat: t("১০০% ফ্রি", "100% FREE"),
    label: t("কোনো টাকা বা ডাউনলোড লাগে না", "No Fees · Instant Browser Play"),
  },
];

const LAUNCH_STEPS: { num: string; icon: string; title: L; sub: L }[] = [
  {
    num: "01",
    icon: "🚀",
    title: t("অ্যাপে ঢুকুন", "Launch the App"),
    sub: t(
      "উপরের 'গেম খেলা শুরু করুন' বাটনে ক্লিক করে সরাসরি playfcl.online ওপেন করুন।",
      "Tap 'Start Playing Now' to jump straight into playfcl.online in your browser."
    ),
  },
  {
    num: "02",
    icon: "🎮",
    title: t("মোড বা রুম বেছে নিন", "Pick Mode or Room"),
    sub: t(
      "রুম কোডে বন্ধুর সাথে 1v1/টিম ম্যাচ খেলুন অথবা Autobot-এর সাথে প্র্যাকটিস শুরু করুন।",
      "Enter a room code for 1v1/Team matches or jump right into Practice vs Autobot."
    ),
  },
  {
    num: "03",
    icon: "🏆",
    title: t("খেলুন ও র‍্যাঙ্কিংয়ে উঠুন", "Play & Climb Ranks"),
    sub: t(
      "কয়েন টস জিতে ডিজিট চেপে রান তুলুন—আপনার প্রোফাইল ও র‍্যাঙ্কিং অটোমেটিক আপডেট হবে!",
      "Win the toss, pick your digits, score big — your profile & rankings update automatically!"
    ),
  },
];

const SPARKS = [
  { top: "8%", left: "6%", color: "#fbbf24", size: 5, delay: "0s", dur: "2.8s" },
  { top: "14%", right: "8%", color: "#00e5ff", size: 6, delay: "0.6s", dur: "3.2s" },
  { top: "28%", left: "4%", color: "#a855f7", size: 5, delay: "1.1s", dur: "3.5s" },
  { top: "42%", right: "5%", color: "#fb923c", size: 6, delay: "0.3s", dur: "2.9s" },
  { top: "62%", left: "7%", color: "#34d399", size: 5, delay: "1.5s", dur: "3.4s" },
  { top: "78%", right: "9%", color: "#f43f5e", size: 5, delay: "0.9s", dur: "3.1s" },
];

export default function PlayOnlinePage() {
  const [lang, setLang] = useState<Lang>("bn");
  const bn = lang === "bn";

  return (
    <div className="fcl-play-arena">
      {/* ==================== CYBER-STADIUM GAMING BACKDROP ==================== */}
      <div className="fcl-play-bg" aria-hidden="true">
        <div className="fcl-play-stadium" />
        <div className="fcl-play-grid" />
        <div className="fcl-play-beam is-purple" />
        <div className="fcl-play-beam is-cyan" />
        <div className="fcl-play-beam is-gold" />
        {SPARKS.map((sp, i) => (
          <span
            key={i}
            className="fcl-play-spark"
            style={{
              top: sp.top,
              left: sp.left,
              right: sp.right,
              width: sp.size,
              height: sp.size,
              backgroundColor: sp.color,
              boxShadow: `0 0 12px ${sp.color}`,
              animationDelay: sp.delay,
              animationDuration: sp.dur,
            }}
          />
        ))}
      </div>

      <div className="fcl-play-wrap">
        {/* ==================== TOP COMPACT BAR ==================== */}
        <div className="fcl-play-topbar">
          <div className="fcl-play-brand">
            <span className="fcl-play-logo-box">
              <img src="/fcl-logo.png" alt="FCL Logo" width={28} height={28} />
            </span>
            <div>
              <strong>DIGITAL · FCL ARENA</strong>
              <span>OFFICIAL FACEBOOK CRICKET LEAGUE APP</span>
            </div>
          </div>

          <div className="fcl-play-top-right">
            <Link href="/rules" className="fcl-ghost-chip">
              🏏 {bn ? "৩০ সে. ডেমো ও নিয়ম" : "30s Demo & Rules"}
            </Link>
            <div className="fcl-lang-pill" role="group" aria-label="Language toggle">
              <button
                type="button"
                onClick={() => setLang("bn")}
                className={bn ? "active" : ""}
                aria-pressed={bn}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={!bn ? "active" : ""}
                aria-pressed={!bn}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* ==================== HERO: MAGNETIC PLAY CTA + LIVE APP SCREENSHOT ==================== */}
        <section className="fcl-play-hero">
          {/* LEFT: HIGH-CONVERSION PROMO & FOCAL PLAY BUTTON */}
          <div className="fcl-hero-left">
            <div className="fcl-live-badge">
              <span className="fcl-live-ping" />
              <span>
                {bn
                  ? "লাইভ গেমিং এরিনা · এখনই খেলুন বিনামূল্যে!"
                  : "LIVE DIGITAL ARENA · PLAY FREE RIGHT NOW!"}
              </span>
            </div>

            <h1 className="fcl-hero-title">
              {bn ? (
                <>
                  FCL <span className="is-gold">ONLINE</span>{" "}
                  <span className="is-cyan">ARENA</span>
                  <small>মাঠে নামুন, ডিজিটে জিতুন!</small>
                </>
              ) : (
                <>
                  FCL <span className="is-gold">ONLINE</span>{" "}
                  <span className="is-cyan">ARENA</span>
                  <small>ENTER THE PITCH · RULE THE DIGITS!</small>
                </>
              )}
            </h1>

            <p className="fcl-hero-sub">
              {bn
                ? "1v1 ডুয়েল, ৫v৫ থেকে ১১v১১ স্কোয়াড টিম ম্যাচ, নকআউট টুর্নামেন্ট, বহুদিনের ক্লাসিক টেস্ট আর লাইভ AucFCL নিলাম—অটো আম্পায়ার ও রিয়েলিস্টিক ধারাভাষ্যসহ সরাসরি আপনার ব্রাউজারে!"
                : "1v1 Duels, 5v5 to 11v11 Team Matches, Knockout Tournaments, Multi-day Tests & Live AucFCL Auctions — with Automated Umpiring & Realistic Live Commentary right in your browser!"}
            </p>

            {/* 🔥 THE #1 FOCAL POINT: BLAZING ORANGE-GOLD ESPORTS PLAY LAUNCHER CTA */}
            <div className="fcl-cta-spotlight">
              <a
                href={PLAY_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="fcl-mega-play-btn"
              >
                <span className="fcl-mega-shine" aria-hidden="true" />
                <span className="fcl-mega-left">
                  <span className="fcl-mega-emblem">
                    <img src="/fcl-logo.png" alt="" width={34} height={34} />
                  </span>
                  <span className="fcl-mega-copy">
                    <small>
                      {bn
                        ? "⚡ MULTIPLAYER · PLAYFCL.ONLINE"
                        : "⚡ MULTIPLAYER · PLAYFCL.ONLINE"}
                    </small>
                    <strong>
                      {bn ? "গেম খেলা শুরু করুন" : "START PLAYING NOW"}
                    </strong>
                    <em>
                      {bn
                        ? "সরাসরি FCL Online অ্যাপে ঢুকে রুম তৈরি বা জয়েন করুন"
                        : "Launch FCL Online App · Create or join a match instantly"}
                    </em>
                  </span>
                </span>
                <span className="fcl-mega-arrow" aria-hidden="true">
                  →
                </span>
              </a>

              {/* Instant Trust & Urgency Micro-Perks */}
              <div className="fcl-cta-perks">
                <span>✓ {bn ? "১০০% ফ্রি" : "100% Free"}</span>
                <span>✓ {bn ? "অ্যাপ ডাউনলোড লাগবে না" : "No Download Needed"}</span>
                <span>✓ {bn ? "মোবাইল ও পিসি" : "Mobile & PC"}</span>
                <span>✓ {bn ? "অটো স্কোর ও র‍্যাঙ্ক" : "Auto Stats & Rank"}</span>
              </div>
            </div>

            {/* Secondary Fresher & Directory Actions */}
            <div className="fcl-secondary-row">
              <Link href="/rules" className="fcl-sec-btn is-cyan">
                <span>🎮</span>
                <span>
                  {bn
                    ? "নতুন খেলোয়াড়? ৩০ সেকেন্ডে ডেমো খেলুন"
                    : "New here? Try the 30-sec Demo"}
                </span>
                <b>→</b>
              </Link>
              <Link href="/matches" className="fcl-sec-btn is-purple">
                <span>📂</span>
                <span>{bn ? "ম্যাচ ডিরেক্টরি" : "Match Directory"}</span>
              </Link>
            </div>
          </div>

          {/* RIGHT: GLOWING 3D GAMING PHONE MOCKUP SHOWCASING THE UPLOADED APP SCREENSHOT */}
          <div className="fcl-hero-right">
            <div className="fcl-phone-stage">
              {/* Neon Orbit Halo behind Phone */}
              <div className="fcl-phone-halo" aria-hidden="true" />

              {/* Floating Cyber Callout Chips (PC) */}
              <div className="fcl-float-chip is-tl">
                <span>🐯</span>
                <div>
                  <small>AI PRACTICE</small>
                  <strong>Autobot Ranked</strong>
                </div>
              </div>
              <div className="fcl-float-chip is-tr">
                <span>🔨</span>
                <div>
                  <small>LIVE AUCTION</small>
                  <strong>AucFCL Draft</strong>
                </div>
              </div>
              <div className="fcl-float-chip is-bl">
                <span>🏟️</span>
                <div>
                  <small>SQUAD WAR</small>
                  <strong>5v5 – 11v11</strong>
                </div>
              </div>
              <div className="fcl-float-chip is-br">
                <span>🛡️</span>
                <div>
                  <small>CLASSIC</small>
                  <strong>Multi-Day Test</strong>
                </div>
              </div>

              {/* Realistic Neon-Bezel Gaming Phone Frame */}
              <a
                href={PLAY_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="fcl-phone-frame"
                title={bn ? "ক্লিক করে FCL Online অ্যাপ চালু করুন" : "Click to launch FCL Online App"}
              >
                <div className="fcl-phone-notch" aria-hidden="true">
                  <span />
                </div>

                <div className="fcl-phone-screen">
                  <img
                    src="/fcl-online-arena-preview.jpg"
                    alt="FCL Online Arena App Preview — Play Online, Autobot, Team Match, Tournaments, The Test, AucFCL Draft, Player Rankings"
                    className="fcl-phone-img"
                  />
                  {/* Sleek Bottom Tap-to-Launch Overlay Pill */}
                  <div className="fcl-phone-tap-bar">
                    <span>⚡ {bn ? "ট্যাপ করে লাইভ খেলুন" : "TAP TO LAUNCH LIVE"}</span>
                    <b>↗</b>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </section>

        {/* ==================== 4 HYPE PILLARS STRIP ==================== */}
        <section className="fcl-pillars-grid" aria-label="FCL Online Highlights">
          {HYPE_PILLARS.map((item, idx) => (
            <div key={idx} className="fcl-pillar-card">
              <span className="fcl-pillar-ic">{item.icon}</span>
              <div>
                <strong>{item.stat[lang]}</strong>
                <p>{item.label[lang]}</p>
              </div>
            </div>
          ))}
        </section>

        {/* ==================== ALL 8 ARENA MODES (MATCHING APP SCREENSHOT PALETTE) ==================== */}
        <section className="fcl-modes-section">
          <div className="fcl-sec-head">
            <div>
              <span className="fcl-kicker">
                🎮 {bn ? "অ্যাপের ভেতরে যা যা থাকছে" : "INSIDE FCL ONLINE ARENA"}
              </span>
              <h2>
                {bn
                  ? "একটি অ্যাপেই ৮+ ধামাকা গেমিং মোড"
                  : "8+ Action-Packed Cricket Modes in One Arena"}
              </h2>
            </div>
            <a
              href={PLAY_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="fcl-head-launch"
            >
              ⚡ {bn ? "অ্যাপে ঢুকুন" : "Open Arena"} ↗
            </a>
          </div>

          <div className="fcl-modes-grid">
            {ARENA_MODES.map((m) => (
              <a
                key={m.id}
                href={PLAY_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`fcl-mode-tile ${m.featured ? "is-featured" : ""}`}
                style={
                  {
                    "--mode-accent": m.accent,
                    "--mode-glow": m.glow,
                  } as CSSProperties
                }
              >
                <div className="fcl-mode-top">
                  <span className="fcl-mode-icon">{m.icon}</span>
                  <span className="fcl-mode-kicker">{m.kicker[lang]}</span>
                </div>
                <h3>{m.title[lang]}</h3>
                <p>{m.desc[lang]}</p>
                <div className="fcl-mode-foot">
                  <span className="fcl-mode-meta">{m.meta[lang]}</span>
                  <span className="fcl-mode-go">
                    {bn ? "খেলুন ↗" : "Play ↗"}
                  </span>
                </div>
              </a>
            ))}
          </div>

          {/* Co-Op Mode Coming Soon + App Dock Teaser Strip */}
          <div className="fcl-coop-strip">
            <div className="fcl-coop-left">
              <span className="fcl-coop-badge">🤝 PARTNERS · CO-OP MODE</span>
              <strong>
                {bn
                  ? "Co-Op Mode আসছে শীঘ্রই (Coming Soon)!"
                  : "Co-Op Partners Mode — Coming Soon!"}
              </strong>
            </div>
            <div className="fcl-dock-preview" aria-label="App Navigation Bar">
              <span className="is-hot">🏠 Home</span>
              <span>🤖 Play Bot</span>
              <span>🌐 Online</span>
              <span>🏆 Ranking</span>
              <span>👤 Profile</span>
            </div>
          </div>
        </section>

        {/* ==================== 3-STEP QUICK START + FINAL EXPLOSIVE CTA ==================== */}
        <section className="fcl-launch-footer">
          <div className="fcl-steps-row">
            {LAUNCH_STEPS.map((st) => (
              <div key={st.num} className="fcl-step-tile">
                <div className="fcl-step-num">
                  {st.icon} {st.num}
                </div>
                <h4>{st.title[lang]}</h4>
                <p>{st.sub[lang]}</p>
              </div>
            ))}
          </div>

          <div className="fcl-final-banner">
            <div className="fcl-final-copy">
              <span className="fcl-final-tag">
                🔥 {bn ? "দেরি কিসের? আজ রাতেই প্রথম ম্যাচ খেলুন!" : "DON'T WAIT — PLAY YOUR FIRST MATCH TONIGHT!"}
              </span>
              <h2>
                {bn
                  ? "সকল বন্ধু অপেক্ষা করছে FCL Online-এ — এখনই জয়েন করুন!"
                  : "Your FCL Squad Is Waiting — Jump Into PlayFCL Online!"}
              </h2>
              <p>
                {bn
                  ? "সরাসরি www.playfcl.online-এ গিয়ে ফ্রি অ্যাকাউন্টে খেলা শুরু করুন। প্রতিদিন রাত ৯:৩০-এ অফিসিয়াল সিরিজ ও টুর্নামেন্ট!"
                  : "Jump into www.playfcl.online for free. Official series & tournaments kick off around 9:30 PM daily!"}
              </p>
            </div>

            <div className="fcl-final-actions">
              <a
                href={PLAY_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="fcl-final-play-btn"
              >
                <span>🚀 {bn ? "গেম খেলা শুরু করুন" : "START PLAYING NOW"}</span>
                <b>→</b>
              </a>
              <Link href="/rules" className="fcl-final-rules-btn">
                📖 {bn ? "নিয়ম ও ১-ওভার ডেমো" : "Rules & 1-Over Demo"}
              </Link>
            </div>
          </div>
        </section>
      </div>

      <style jsx global>{PLAY_ARENA_STYLES}</style>
    </div>
  );
}

/* =========================================================
   HIGH-VOLTAGE ESPORTS CYBER-STADIUM STYLES (GPU-OPTIMIZED)
   ========================================================= */

const PLAY_ARENA_STYLES = `
.fcl-play-arena {
  position: relative;
  min-height: 100vh;
  padding: 72px 0 64px;
  overflow-x: clip;
  background: #050915;
  color: #e2e8f0;
  font-family: var(--font-bengali), var(--font-body), system-ui, sans-serif;
}

.fcl-play-arena *,
.fcl-play-arena *::before,
.fcl-play-arena *::after {
  box-sizing: border-box;
}

.fcl-play-arena a,
.fcl-play-arena button {
  -webkit-tap-highlight-color: transparent;
}

/* ==================== CYBER-STADIUM BACKDROP ==================== */

.fcl-play-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background: radial-gradient(ellipse 80% 60% at 50% 0%, #141c3d 0%, #070b1a 58%, #040711 100%);
}

.fcl-play-stadium {
  position: absolute;
  inset: 0 0 auto 0;
  height: 620px;
  opacity: 0.36;
  background-image:
    linear-gradient(180deg, rgba(6, 10, 24, 0.35) 0%, rgba(6, 10, 24, 0.72) 55%, #050915 100%),
    url('/fcl-header-stadium.webp');
  background-size: cover;
  background-position: center top;
  background-repeat: no-repeat;
}

.fcl-play-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(56, 189, 248, 0.085) 1px, transparent 1px),
    linear-gradient(90deg, rgba(168, 85, 247, 0.075) 1px, transparent 1px);
  background-size: 40px 40px;
  -webkit-mask-image: radial-gradient(ellipse 85% 75% at 50% 25%, #000 35%, transparent 90%);
  mask-image: radial-gradient(ellipse 85% 75% at 50% 25%, #000 35%, transparent 90%);
}

.fcl-play-beam {
  position: absolute;
  border-radius: 50%;
  filter: blur(110px);
  opacity: 0.42;
}

.fcl-play-beam.is-purple {
  width: 520px;
  height: 520px;
  top: -160px;
  left: -120px;
  background: radial-gradient(circle, rgba(168, 85, 247, 0.65), transparent 70%);
}

.fcl-play-beam.is-cyan {
  width: 540px;
  height: 540px;
  top: -110px;
  right: -130px;
  background: radial-gradient(circle, rgba(0, 229, 255, 0.55), transparent 70%);
}

.fcl-play-beam.is-gold {
  width: 460px;
  height: 360px;
  top: 300px;
  left: 30%;
  background: radial-gradient(circle, rgba(251, 146, 60, 0.34), transparent 72%);
}

.fcl-play-spark {
  position: absolute;
  border-radius: 50%;
  animation-name: fclPlayTwinkle;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
  will-change: transform, opacity;
}

@keyframes fclPlayTwinkle {
  0%, 100% { opacity: 0.22; transform: scale(0.8); }
  50% { opacity: 0.95; transform: scale(1.35); }
}

@keyframes fclMegaSweep {
  0% { transform: translateX(-140%) skewX(-22deg); }
  38%, 100% { transform: translateX(300%) skewX(-22deg); }
}

@keyframes fclPhoneFloat {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -8px, 0); }
}

@keyframes fclPulseRing {
  0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.65); }
  70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
}

.fcl-play-wrap {
  position: relative;
  z-index: 2;
  width: min(100% - 28px, 1220px);
  margin-inline: auto;
}

/* ==================== TOP BAR ==================== */

.fcl-play-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 18px;
}

.fcl-play-brand {
  display: flex;
  align-items: center;
  gap: 11px;
}

.fcl-play-logo-box {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.25), rgba(0, 229, 255, 0.20));
  border: 1px solid rgba(0, 229, 255, 0.48);
  box-shadow: 0 0 18px rgba(0, 229, 255, 0.25);
}

.fcl-play-logo-box img { object-fit: contain; }

.fcl-play-brand strong {
  display: block;
  font-family: var(--font-arena), sans-serif;
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: #ffffff;
}

.fcl-play-brand span {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #7dd3fc;
}

.fcl-play-top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.fcl-ghost-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid rgba(56, 189, 248, 0.36);
  background: rgba(14, 24, 48, 0.78);
  color: #bae6fd;
  font-size: 11.5px;
  font-weight: 800;
  text-decoration: none;
  transition: border-color .16s ease, color .16s ease, transform .16s ease;
}

.fcl-ghost-chip:hover {
  border-color: #fbbf24;
  color: #fde68a;
  transform: translateY(-1px);
}

.fcl-lang-pill {
  display: inline-flex;
  padding: 3px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(10, 17, 36, 0.85);
}

.fcl-lang-pill button {
  border: 0;
  background: transparent;
  color: #94a3b8;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: all .16s ease;
}

.fcl-lang-pill button.active {
  background: linear-gradient(135deg, #f59e0b, #fb923c);
  color: #081022;
}

/* ==================== HERO SHOWCASE ==================== */

.fcl-play-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  gap: 28px;
  align-items: center;
  padding: 10px 0 28px;
}

.fcl-live-badge {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 5px 13px;
  border-radius: 999px;
  border: 1px solid rgba(16, 185, 129, 0.45);
  background: rgba(16, 185, 129, 0.13);
  color: #6ee7b7;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.05em;
}

.fcl-live-ping {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  animation: fclPulseRing 2s infinite;
}

.fcl-hero-title {
  margin: 14px 0 0;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(32px, 5vw, 58px);
  font-weight: 900;
  line-height: 1.08;
  letter-spacing: 0.02em;
  color: #ffffff;
}

.fcl-hero-title .is-gold {
  background-image: linear-gradient(95deg, #fde047 0%, #fb923c 55%, #f59e0b 100%);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
}

.fcl-hero-title .is-cyan {
  background-image: linear-gradient(95deg, #38bdf8 0%, #00e5ff 55%, #a855f7 100%);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
}

.fcl-hero-title small {
  display: block;
  margin-top: 8px;
  font-size: clamp(16px, 2.2vw, 24px);
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #e2e8f0;
}

.fcl-hero-sub {
  margin: 14px 0 0;
  max-width: 600px;
  font-size: 14.5px;
  line-height: 1.78;
  color: #cbd5e1;
}

/* 🔥 HERO MAGNETIC BLAZING PLAY BUTTON (EXACT APP BANNER DNA!) */
.fcl-cta-spotlight {
  margin-top: 22px;
  max-width: 570px;
}

.fcl-mega-play-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 16px 20px;
  overflow: hidden;
  text-decoration: none;
  clip-path: polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px);
  background-image: linear-gradient(105deg, #fde047 0%, #fbbf24 22%, #fb923c 62%, #f97316 100%);
  color: #091224;
  box-shadow:
    0 18px 46px rgba(249, 115, 22, 0.48),
    0 0 34px rgba(251, 191, 36, 0.40),
    inset 0 2px 0 rgba(255, 255, 255, 0.65);
  transition: transform 0.18s ease, box-shadow 0.2s ease, filter 0.18s ease;
}

.fcl-mega-play-btn:hover {
  transform: translateY(-3px) scale(1.012);
  filter: brightness(1.05);
  box-shadow:
    0 24px 56px rgba(249, 115, 22, 0.62),
    0 0 46px rgba(251, 191, 36, 0.55),
    inset 0 2px 0 rgba(255, 255, 255, 0.8);
}

.fcl-mega-play-btn:active {
  transform: scale(0.985);
}

.fcl-mega-shine {
  position: absolute;
  inset: 0 auto 0 0;
  width: 34%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.62), transparent);
  animation: fclMegaSweep 2.8s ease-in-out infinite;
  pointer-events: none;
}

.fcl-mega-left {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.fcl-mega-emblem {
  width: 54px;
  height: 54px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: linear-gradient(145deg, #0b1938, #162e63);
  border: 2px solid rgba(255, 255, 255, 0.72);
  box-shadow: 0 8px 20px rgba(9, 18, 36, 0.35);
}

.fcl-mega-emblem img { object-fit: contain; }

.fcl-mega-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.fcl-mega-copy small {
  font-family: var(--font-arena), sans-serif;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.14em;
  color: #451a03;
}

.fcl-mega-copy strong {
  margin-top: 2px;
  font-family: var(--font-bengali), var(--font-arena), sans-serif;
  font-size: clamp(20px, 2.7vw, 27px);
  font-weight: 900;
  line-height: 1.15;
  color: #091224;
}

.fcl-mega-copy em {
  margin-top: 3px;
  font-style: normal;
  font-size: 12px;
  font-weight: 700;
  color: #291205;
  opacity: 0.9;
}

.fcl-mega-arrow {
  position: relative;
  z-index: 2;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px);
  background: linear-gradient(145deg, #2563eb, #1d4ed8);
  color: #ffffff;
  font-size: 22px;
  font-weight: 900;
  box-shadow: 0 6px 18px rgba(29, 78, 216, 0.48);
  transition: transform 0.2s ease;
}

.fcl-mega-play-btn:hover .fcl-mega-arrow {
  transform: translateX(4px);
}

.fcl-cta-perks {
  margin-top: 11px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  font-size: 12px;
  font-weight: 800;
  color: #bae6fd;
}

.fcl-secondary-row {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.fcl-sec-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 15px;
  border-radius: 11px;
  font-size: 12.5px;
  font-weight: 850;
  text-decoration: none;
  transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}

.fcl-sec-btn:hover { transform: translateY(-2px); }

.fcl-sec-btn.is-cyan {
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
}

.fcl-sec-btn.is-purple {
  border: 1px solid rgba(168, 85, 247, 0.45);
  background: rgba(168, 85, 247, 0.14);
  color: #e9d5ff;
}

/* ==================== 3D GAMING PHONE SHOWCASE (UPLOADED IMAGE) ==================== */

.fcl-hero-right {
  display: flex;
  justify-content: center;
  align-items: center;
}

.fcl-phone-stage {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 12px 38px;
}

.fcl-phone-halo {
  position: absolute;
  width: 320px;
  height: 440px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(168, 85, 247, 0.42) 0%, rgba(0, 229, 255, 0.28) 45%, transparent 72%);
  filter: blur(42px);
  pointer-events: none;
}

.fcl-phone-frame {
  position: relative;
  z-index: 2;
  display: block;
  width: 268px;
  padding: 8px;
  border-radius: 34px;
  background: linear-gradient(145deg, #38bdf8 0%, #a855f7 48%, #fb923c 100%);
  box-shadow:
    0 28px 70px rgba(0, 0, 0, 0.72),
    0 0 38px rgba(0, 229, 255, 0.28);
  text-decoration: none;
  animation: fclPhoneFloat 5.2s ease-in-out infinite;
  transition: transform 0.22s ease, box-shadow 0.22s ease;
}

.fcl-phone-frame:hover {
  box-shadow:
    0 32px 80px rgba(0, 0, 0, 0.8),
    0 0 54px rgba(251, 146, 60, 0.45);
}

.fcl-phone-notch {
  position: absolute;
  top: 13px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  width: 78px;
  height: 15px;
  border-radius: 999px;
  background: #060a16;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fcl-phone-notch span {
  width: 30px;
  height: 3.5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.35);
}

.fcl-phone-screen {
  position: relative;
  overflow: hidden;
  border-radius: 27px;
  background: #060b18;
  border: 2px solid #091124;
}

.fcl-phone-img {
  display: block;
  width: 100%;
  height: auto;
  object-fit: cover;
}

.fcl-phone-tap-bar {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 11px;
  background: linear-gradient(90deg, rgba(249, 115, 22, 0.95), rgba(251, 191, 36, 0.95));
  color: #091224;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.04em;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55);
}

/* Floating Cyber Callout Chips around Phone */
.fcl-float-chip {
  position: absolute;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px);
  background: rgba(11, 18, 38, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.48);
  backdrop-filter: blur(10px);
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.55);
  white-space: nowrap;
}

.fcl-float-chip span { font-size: 18px; }
.fcl-float-chip small {
  display: block;
  font-family: var(--font-arena), sans-serif;
  font-size: 8.5px;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: #7dd3fc;
}
.fcl-float-chip strong {
  display: block;
  font-size: 11.5px;
  font-weight: 900;
  color: #ffffff;
}

.fcl-float-chip.is-tl { top: 44px; left: -34px; border-color: rgba(168, 85, 247, 0.65); }
.fcl-float-chip.is-tr { top: 115px; right: -38px; border-color: rgba(249, 115, 22, 0.65); }
.fcl-float-chip.is-bl { bottom: 132px; left: -42px; border-color: rgba(6, 182, 212, 0.65); }
.fcl-float-chip.is-br { bottom: 54px; right: -34px; border-color: rgba(244, 63, 94, 0.65); }

/* ==================== 4 HYPE PILLARS ==================== */

.fcl-pillars-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 8px;
}

.fcl-pillar-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 15px;
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
  background: rgba(13, 22, 46, 0.88);
  border: 1px solid rgba(56, 189, 248, 0.25);
  backdrop-filter: blur(8px);
}

.fcl-pillar-ic {
  font-size: 24px;
  flex-shrink: 0;
}

.fcl-pillar-card strong {
  display: block;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 13.5px;
  font-weight: 900;
  color: #fde047;
}

.fcl-pillar-card p {
  margin: 2px 0 0;
  font-size: 11.5px;
  font-weight: 650;
  line-height: 1.45;
  color: #cbd5e1;
}

/* ==================== 8 GAMING MODE CARDS (APP DNA) ==================== */

.fcl-modes-section {
  margin-top: 38px;
}

.fcl-sec-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.fcl-kicker {
  display: inline-block;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.14em;
  color: #38bdf8;
}

.fcl-sec-head h2 {
  margin: 5px 0 0;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(22px, 3vw, 32px);
  font-weight: 900;
  color: #ffffff;
}

.fcl-head-launch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 15px;
  border-radius: 10px;
  background: linear-gradient(135deg, #f59e0b, #fb923c);
  color: #091224;
  font-size: 12px;
  font-weight: 900;
  text-decoration: none;
  box-shadow: 0 8px 20px rgba(249, 115, 22, 0.34);
  transition: transform .16s ease, filter .16s ease;
}

.fcl-head-launch:hover { transform: translateY(-2px); filter: brightness(1.06); }

.fcl-modes-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 13px;
}

.fcl-mode-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 16px;
  text-decoration: none;
  clip-path: polygon(13px 0, calc(100% - 13px) 0, 100% 13px, 100% calc(100% - 13px), calc(100% - 13px) 100%, 13px 100%, 0 calc(100% - 13px), 0 13px);
  background: linear-gradient(160deg, rgba(16, 26, 54, 0.94) 0%, rgba(8, 14, 30, 0.97) 100%);
  border: 1.5px solid var(--mode-accent);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42), inset 0 0 24px rgba(255, 255, 255, 0.02);
  transition: transform 0.18s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.fcl-mode-tile:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.55), 0 0 28px var(--mode-glow);
}

.fcl-mode-tile.is-featured {
  background: linear-gradient(155deg, rgba(251, 146, 60, 0.22) 0%, rgba(16, 24, 52, 0.96) 62%);
}

.fcl-mode-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.fcl-mode-icon {
  font-size: 24px;
  line-height: 1;
}

.fcl-mode-kicker {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--mode-accent);
  color: var(--mode-accent);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.fcl-mode-tile h3 {
  margin: 10px 0 6px;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 16px;
  font-weight: 900;
  color: #ffffff;
}

.fcl-mode-tile p {
  margin: 0;
  flex: 1;
  font-size: 12px;
  line-height: 1.65;
  color: #cbd5e1;
}

.fcl-mode-foot {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.fcl-mode-meta {
  font-size: 10.5px;
  font-weight: 750;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fcl-mode-go {
  font-size: 11px;
  font-weight: 900;
  color: var(--mode-accent);
  white-space: nowrap;
}

/* Co-Op Strip + App Bottom Dock Teaser */
.fcl-coop-strip {
  margin-top: 14px;
  padding: 13px 16px;
  border-radius: 13px;
  border: 1px solid rgba(20, 184, 166, 0.36);
  background: rgba(11, 20, 42, 0.88);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.fcl-coop-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.fcl-coop-badge {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(20, 184, 166, 0.45);
  color: #5eead4;
  font-family: var(--font-arena), sans-serif;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.fcl-coop-left strong {
  font-size: 12.5px;
  font-weight: 800;
  color: #e2e8f0;
}

.fcl-dock-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fcl-dock-preview span {
  padding: 4px 9px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #94a3b8;
  font-size: 10.5px;
  font-weight: 800;
}

.fcl-dock-preview span.is-hot {
  background: linear-gradient(135deg, #f59e0b, #fb923c);
  color: #091224;
  border-color: transparent;
}

/* ==================== 3-STEP QUICK START & FINAL BANNER ==================== */

.fcl-launch-footer {
  margin-top: 34px;
}

.fcl-steps-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}

.fcl-step-tile {
  padding: 16px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(11, 19, 40, 0.85);
}

.fcl-step-num {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-arena), sans-serif;
  font-size: 12px;
  font-weight: 900;
  color: #fbbf24;
  letter-spacing: 0.1em;
}

.fcl-step-tile h4 {
  margin: 8px 0 4px;
  font-size: 15px;
  font-weight: 900;
  color: #ffffff;
}

.fcl-step-tile p {
  margin: 0;
  font-size: 12px;
  line-height: 1.65;
  color: #94a3b8;
}

.fcl-final-banner {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  padding: 26px 28px;
  clip-path: polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px);
  background: linear-gradient(125deg, rgba(29, 78, 216, 0.34) 0%, rgba(15, 23, 48, 0.96) 52%, rgba(168, 85, 247, 0.28) 100%);
  border: 1.5px solid rgba(56, 189, 248, 0.5);
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55), 0 0 34px rgba(56, 189, 248, 0.16);
}

.fcl-final-copy {
  flex: 1;
  min-width: 260px;
}

.fcl-final-tag {
  display: inline-block;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fde047;
}

.fcl-final-copy h2 {
  margin: 6px 0 6px;
  font-size: clamp(19px, 2.5vw, 27px);
  font-weight: 900;
  color: #ffffff;
  line-height: 1.3;
}

.fcl-final-copy p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: #cbd5e1;
}

.fcl-final-actions {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 240px;
}

.fcl-final-play-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 22px;
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
  background: linear-gradient(105deg, #fde047 0%, #fbbf24 35%, #fb923c 100%);
  color: #091224;
  font-size: 15px;
  font-weight: 900;
  text-decoration: none;
  box-shadow: 0 14px 32px rgba(249, 115, 22, 0.45);
  transition: transform 0.16s ease, filter 0.16s ease;
}

.fcl-final-play-btn:hover { transform: translateY(-2px); filter: brightness(1.06); }

.fcl-final-rules-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(15, 23, 42, 0.72);
  color: #bae6fd;
  font-size: 12.5px;
  font-weight: 850;
  text-decoration: none;
  transition: border-color 0.16s ease, color 0.16s ease;
}

.fcl-final-rules-btn:hover { border-color: #fbbf24; color: #fde68a; }

/* ==================== RESPONSIVE ==================== */

@media (max-width: 1120px) {
  .fcl-modes-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fcl-float-chip { display: none; }
  .fcl-phone-stage { padding: 8px 10px; }
}

@media (max-width: 920px) {
  .fcl-play-hero { grid-template-columns: 1fr; gap: 26px; }
  .fcl-pillars-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fcl-steps-row { grid-template-columns: 1fr; }
}

@media (max-width: 640px) {
  .fcl-play-arena { padding: 58px 0 48px; }
  .fcl-play-wrap { width: min(100% - 20px, 1220px); }
  .fcl-play-brand span { display: none; }
  .fcl-mega-play-btn { padding: 14px 14px; gap: 11px; }
  .fcl-mega-emblem { width: 44px; height: 44px; }
  .fcl-mega-emblem img { width: 28px; height: 28px; }
  .fcl-mega-arrow { width: 40px; height: 40px; font-size: 18px; }
  .fcl-phone-frame { width: 244px; }
  .fcl-modes-grid { grid-template-columns: 1fr; }
  .fcl-pillars-grid { grid-template-columns: 1fr; }
  .fcl-final-banner { padding: 20px 16px; }
  .fcl-final-actions { width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .fcl-play-spark,
  .fcl-mega-shine,
  .fcl-phone-frame,
  .fcl-live-ping {
    animation: none !important;
  }
}
`;
