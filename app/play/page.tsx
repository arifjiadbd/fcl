"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";

/* =========================================================
   FCL ONLINE — OFFICIAL ESPORTS GAMING LAUNCHPAD (/play)
   Full Visual Audit v110:
   - Zero overlapping chips/bars on App Screenshot
   - Upgraded readable Bangla/English typography everywhere
   - Clean intact neon borders (zero clipped corner strokes)
   - Zero redundant duplicate sections (tight, high-conversion flow)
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
    kicker: t("মাল্টিপ্লেয়ার", "MULTIPLAYER"),
    title: t("Play Online", "Play Online"),
    desc: t(
      "রুম কোড (4433, FCL42) দিয়ে সাথে সাথে 1v1 বা টিম ম্যাচ খুলুন বা জয়েন করুন।",
      "Create or join 1v1 and team rooms instantly with a room code."
    ),
    meta: t("Watch Live · MOM রেজাল্ট", "Watch Live · MOM Results"),
    icon: "⚔️",
    accent: "#fb923c",
    glow: "rgba(251, 146, 60, 0.34)",
    featured: true,
  },
  {
    id: "autobot",
    kicker: t("এআই প্র্যাকটিস", "AI PRACTICE"),
    title: t("Practice vs Autobot", "Practice vs Autobot"),
    desc: t(
      "স্পেশাল ট্রেইনড AI বটের সাথে খেলে হাত পাকান ও মাসিক বট র‍্যাঙ্কিংয়ে উঠুন।",
      "Sharpen your digit game vs Autobot and climb the Monthly Bot Ranking."
    ),
    meta: t("জিতলে +30 · বোনাস +10", "Win +30 · Bonus +10"),
    icon: "🐯",
    accent: "#a855f7",
    glow: "rgba(168, 85, 247, 0.34)",
  },
  {
    id: "team-match",
    kicker: t("৫v৫ – ১১v১১", "SQUADS"),
    title: t("Team Match", "Team Match"),
    desc: t(
      "স্কোয়াড নিয়ে অফিসিয়াল স্পেশাল সিরিজ (T20–ODI Dhamaka) বা ফ্রি ৩/৪ ওভারের ম্যাচ।",
      "Official FCL Special Series (T20–ODI Dhamaka) or open 3/4-over squad matches."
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
      "একক খেলোয়াড়দের Knockout ও Round Robin কাপ—অফিসিয়াল বা ৪/৮ জনের কাস্টম কাপ।",
      "Solo Knockout or Round Robin cups — official events or 4/8-player custom cups."
    ),
    meta: t("নকআউট · রাউন্ড রবিন", "Knockout · Round Robin"),
    icon: "🏆",
    accent: "#eab308",
    glow: "rgba(234, 179, 8, 0.34)",
  },
  {
    id: "team-cup",
    kicker: t("লিগ ও গ্রুপ", "LEAGUES"),
    title: t("Team Tournaments", "Team Tournaments"),
    desc: t(
      "দলগত লিগ, গ্রুপ স্টেজ ও শিরোপার লড়াই—ফিকশ্চার, চ্যাম্পিয়ন ও রানার-আপ রেকর্ডসহ।",
      "Team leagues and group stages with fixtures, champions & runners-up records."
    ),
    meta: t("Tournaments & Series", "Tournaments & Series"),
    icon: "👑",
    accent: "#14b8a6",
    glow: "rgba(20, 184, 166, 0.34)",
  },
  {
    id: "test",
    kicker: t("ক্লাসিক টেস্ট", "CLASSIC"),
    title: t("The Test", "The Test"),
    desc: t(
      "বহুদিনের অফিসিয়াল টেস্ট বা সবার জন্য খোলা ৩ দিনের (৮/১০/১২ ওভার/দিন) টেস্ট ম্যাচ।",
      "Multi-day Official Tests or open 3-day Unofficial Tests (8/10/12 ov/day)."
    ),
    meta: t("লাইভ Day · Stumps স্ট্যাটাস", "Live Day · Stumps Status"),
    icon: "🛡️",
    accent: "#f43f5e",
    glow: "rgba(244, 63, 94, 0.34)",
  },
  {
    id: "auction",
    kicker: t("লাইভ নিলাম", "AUCTION"),
    title: t("AucFCL Draft", "AucFCL Draft"),
    desc: t(
      "লাইভ বিড করে ড্রিম স্কোয়াড গড়ুন! সমান পার্স, ৬০ সে. টাইমার আর সবার জন্য লাইভ ওয়াচ।",
      "Bid live to draft your squad! Equal purse, 60s timer & live viewing for all."
    ),
    meta: t("টিম ওনার বিডিং · লাইভ", "Owner Bidding · Live"),
    icon: "🔨",
    accent: "#f97316",
    glow: "rgba(249, 115, 22, 0.34)",
  },
  {
    id: "rankings",
    kicker: t("র‍্যাঙ্কিং ও প্রোফাইল", "RANKED"),
    title: t("Rankings & Profile", "Rankings & Profile"),
    desc: t(
      "Official/Unofficial আলাদা র‍্যাঙ্কিং (T20, ODI, TEST) ও অটো-আপডেটেড ক্যারিয়ার প্রোফাইল।",
      "Separate Official/Unofficial rankings (T20, ODI, TEST) & auto career profile."
    ),
    meta: t("Batsmen · Bowlers · All-Rounders", "Batsmen · Bowlers · All-Rounders"),
    icon: "💎",
    accent: "#6366f1",
    glow: "rgba(99, 102, 241, 0.36)",
  },
];

const HYPE_PILLARS: { icon: string; stat: L; label: L; accent: string }[] = [
  {
    icon: "⚡",
    stat: t("০–৬ ডিজিট ক্রিকেট", "0–6 DIGIT CRICKET"),
    label: t("ডিজিট না মিললে রান, মিলে গেলে আউট!", "Different = Runs, Match = Out!"),
    accent: "#fbbf24",
  },
  {
    icon: "🎙️",
    stat: t("অটো আম্পায়ার", "AUTO UMPIRE"),
    label: t("লাইভ ধারাভাষ্য ও ১-ট্যাপ স্কোরকার্ড", "Live Commentary & 1-Tap Scorecard"),
    accent: "#38bdf8",
  },
  {
    icon: "🕤",
    stat: t("রাত ৯:৩০ অফিসিয়াল", "9:30 PM OFFICIAL"),
    label: t("৩০–৬০ মিনিটেই জমে ওঠে আসল ম্যাচ", "Fast 30–60 Min Official Matches"),
    accent: "#a855f7",
  },
  {
    icon: "🎁",
    stat: t("১০০% ফ্রি · নো ডাউনলোড", "100% FREE · INSTANT"),
    label: t("মোবাইল ও পিসি ব্রাউজারেই সরাসরি খেলা", "Play Instantly on Mobile & PC"),
    accent: "#34d399",
  },
];

const SPARKS = [
  { top: "10%", left: "6%", color: "#fbbf24", size: 5, delay: "0s", dur: "2.8s" },
  { top: "18%", right: "7%", color: "#00e5ff", size: 6, delay: "0.6s", dur: "3.2s" },
  { top: "36%", left: "4%", color: "#a855f7", size: 5, delay: "1.1s", dur: "3.5s" },
  { top: "54%", right: "5%", color: "#fb923c", size: 6, delay: "0.3s", dur: "2.9s" },
  { top: "76%", left: "7%", color: "#34d399", size: 5, delay: "1.5s", dur: "3.4s" },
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
        {/* ==================== SLIM UTILITY HEADER (NO DUPLICATE NAVBAR LOGO) ==================== */}
        <div className="fcl-play-topbar">
          <div className="fcl-live-badge">
            <span className="fcl-live-ping" />
            <span>
              {bn
                ? "FCL ONLINE ARENA · লাইভ ডিজিটাল প্ল্যাটফর্ম"
                : "FCL ONLINE ARENA · LIVE DIGITAL PLATFORM"}
            </span>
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

        {/* ==================== HERO: FOCAL PLAY LAUNCHER + UNOBSTRUCTED APP PREVIEW ==================== */}
        <section className="fcl-play-hero">
          {/* LEFT: MAGNETIC PROMO & BLAZING PLAY BUTTON */}
          <div className="fcl-hero-left">
            <h1 className="fcl-hero-title">
              FCL <span className="is-gold">ONLINE</span>{" "}
              <span className="is-cyan">ARENA</span>
              <small>
                {bn ? "মাঠে নামুন, ডিজিটে জিতুন!" : "ENTER THE PITCH · RULE THE DIGITS!"}
              </small>
            </h1>

            <p className="fcl-hero-sub">
              {bn
                ? "1v1 ডুয়েল, ৫v৫ থেকে ১১v১১ স্কোয়াড টিম ম্যাচ, নকআউট টুর্নামেন্ট, বহুদিনের ক্লাসিক টেস্ট আর লাইভ AucFCL নিলাম—অটো আম্পায়ার ও রিয়েলিস্টিক ধারাভাষ্যসহ সরাসরি আপনার ব্রাউজারে!"
                : "1v1 Duels, 5v5 to 11v11 Team Matches, Knockout Tournaments, Multi-day Tests & Live AucFCL Auctions — with Automated Umpiring & Realistic Commentary right in your browser!"}
            </p>

            {/* 🔥 #1 FOCAL POINT: BLAZING ORANGE-GOLD ESPORTS PLAY CTA */}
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
                    <img src="/fcl-logo.png" alt="FCL Logo" width={36} height={36} />
                  </span>
                  <span className="fcl-mega-copy">
                    <small>⚡ MULTIPLAYER · WWW.PLAYFCL.ONLINE</small>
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
            </div>

            {/* Helpful Fresher & Archive Actions */}
            <div className="fcl-secondary-row">
              <Link href="/rules" className="fcl-sec-btn is-cyan">
                <span>🎮</span>
                <span>
                  {bn
                    ? "নতুন খেলোয়াড়? ৩০ সেকেন্ডে ডেমো খেলুন"
                    : "New here? Play the 30-sec Demo"}
                </span>
                <b>→</b>
              </Link>
              <Link href="/matches" className="fcl-sec-btn is-purple">
                <span>📂</span>
                <span>{bn ? "ম্যাচ ডিরেক্টরি" : "Match Directory"}</span>
              </Link>
            </div>
          </div>

          {/* RIGHT: CRISP, 100% UNOBSTRUCTED NEON APP PREVIEW FRAME */}
          <div className="fcl-hero-right">
            <div className="fcl-phone-stage">
              <div className="fcl-phone-halo" aria-hidden="true" />

              <a
                href={PLAY_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="fcl-phone-frame"
                title={bn ? "ক্লিক করে FCL Online অ্যাপ চালু করুন" : "Click to launch FCL Online App"}
              >
                <div className="fcl-phone-screen">
                  <img
                    src="/fcl-online-arena-preview.jpg"
                    alt="FCL Online Arena App Preview"
                    className="fcl-phone-img"
                  />
                </div>

                {/* Clean Launch Footer BELOW the image — ZERO overlap on screenshot! */}
                <div className="fcl-phone-footer-cta">
                  <span>⚡ {bn ? "ট্যাপ করে লাইভ অ্যাপ খুলুন" : "TAP TO LAUNCH LIVE APP"}</span>
                  <b>↗</b>
                </div>
              </a>
            </div>
          </div>
        </section>

        {/* ==================== 4 CRISP HYPE PILLARS (BIGGER READABLE TEXT) ==================== */}
        <section className="fcl-pillars-grid" aria-label="FCL Online Highlights">
          {HYPE_PILLARS.map((item, idx) => (
            <div
              key={idx}
              className="fcl-pillar-card"
              style={{ "--pillar-accent": item.accent } as CSSProperties}
            >
              <span className="fcl-pillar-ic">{item.icon}</span>
              <div className="min-w-0">
                <strong>{item.stat[lang]}</strong>
                <p>{item.label[lang]}</p>
              </div>
            </div>
          ))}
        </section>

        {/* ==================== ALL 8 GAMING MODES (INTACT NEON BORDERS & CRISP TYPOGRAPHY) ==================== */}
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

          {/* Slim Co-Op Coming Soon Teaser (Removed redundant bottom dock preview!) */}
          <div className="fcl-coop-strip">
            <span className="fcl-coop-badge">🤝 CO-OP MODE · COMING SOON</span>
            <p>
              {bn
                ? "পার্টনারদের সাথে একসাথে খেলার Co-Op Mode খুব শীঘ্রই FCL Online-এ যুক্ত হচ্ছে!"
                : "Team up with partners in Co-Op Mode — arriving soon inside FCL Online!"}
            </p>
          </div>
        </section>

        {/* ==================== FINAL HIGH-CONVERSION LAUNCH BANNER ==================== */}
        <section className="fcl-final-section">
          <div className="fcl-final-banner">
            <div className="fcl-final-copy">
              <span className="fcl-final-tag">
                🔥 {bn ? "দেরি কিসের? আজ রাতেই প্রথম ম্যাচ খেলুন!" : "DON'T WAIT — PLAY YOUR FIRST MATCH TONIGHT!"}
              </span>
              <h2>
                {bn
                  ? "সকল বন্ধু অপেক্ষা করছে FCL Online-এ — এখনই জয়েন করুন!"
                  : "Your FCL Squad Is Waiting — Jump Into PlayFCL Online!"}
              </h2>
              <p>
                {bn
                  ? "সরাসরি www.playfcl.online-এ গিয়ে বিনামূল্যে খেলা শুরু করুন। প্রতিদিন রাত ৯:৩০-এ অফিসিয়াল সিরিজ ও টুর্নামেন্ট!"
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
   HIGH-VOLTAGE ESPORTS CYBER-STADIUM STYLES (v110 AUDITED)
   ========================================================= */

const PLAY_ARENA_STYLES = `
.fcl-play-arena {
  position: relative;
  min-height: 100vh;
  padding: 76px 0 64px;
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
  inset: 64px 0 auto 0;
  height: 580px;
  opacity: 0.30;
  background-image:
    linear-gradient(180deg, #050915 0%, rgba(6, 10, 24, 0.35) 18%, rgba(6, 10, 24, 0.78) 65%, #050915 100%),
    url('/fcl-header-stadium.webp');
  background-size: cover;
  background-position: center top;
  background-repeat: no-repeat;
}

.fcl-play-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(56, 189, 248, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(168, 85, 247, 0.07) 1px, transparent 1px);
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
  top: -140px;
  left: -120px;
  background: radial-gradient(circle, rgba(168, 85, 247, 0.62), transparent 70%);
}

.fcl-play-beam.is-cyan {
  width: 540px;
  height: 540px;
  top: -90px;
  right: -130px;
  background: radial-gradient(circle, rgba(0, 229, 255, 0.52), transparent 70%);
}

.fcl-play-beam.is-gold {
  width: 460px;
  height: 360px;
  top: 280px;
  left: 28%;
  background: radial-gradient(circle, rgba(251, 146, 60, 0.30), transparent 72%);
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
  50% { transform: translate3d(0, -6px, 0); }
}

@keyframes fclPulseRing {
  0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.65); }
  70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
}

.fcl-play-wrap {
  position: relative;
  z-index: 2;
  width: min(100% - 32px, 1240px);
  margin-inline: auto;
}

/* ==================== SLIM TOP UTILITY BAR ==================== */

.fcl-play-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 16px;
}

.fcl-live-badge {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(16, 185, 129, 0.48);
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
}

.fcl-live-ping {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  flex-shrink: 0;
  animation: fclPulseRing 2s infinite;
}

.fcl-play-top-right {
  display: flex;
  align-items: center;
  gap: 9px;
}

.fcl-ghost-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.40);
  background: rgba(14, 24, 48, 0.84);
  color: #bae6fd;
  font-size: 13px;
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
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(10, 17, 36, 0.88);
}

.fcl-lang-pill button {
  border: 0;
  background: transparent;
  color: #cbd5e1;
  padding: 6px 12px;
  border-radius: 7px;
  font-size: 12.5px;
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
  grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.82fr);
  gap: 32px;
  align-items: center;
  padding: 4px 0 30px;
}

.fcl-hero-title {
  margin: 0;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(36px, 5vw, 60px);
  font-weight: 900;
  line-height: 1.06;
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
  margin-top: 10px;
  font-size: clamp(19px, 2.3vw, 26px);
  font-weight: 800;
  letter-spacing: 0.015em;
  color: #f1f5f9;
}

.fcl-hero-sub {
  margin: 14px 0 0;
  max-width: 610px;
  font-size: 16px;
  font-weight: 500;
  line-height: 1.78;
  color: #dbe5f2;
}

/* 🔥 HERO MAGNETIC BLAZING PLAY BUTTON (INTACT ROUNDED-ESPORTS BORDER) */
.fcl-cta-spotlight {
  margin-top: 24px;
  max-width: 590px;
}

.fcl-mega-play-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 18px 22px;
  overflow: hidden;
  border-radius: 18px;
  border: 2px solid rgba(254, 240, 138, 0.85);
  text-decoration: none;
  background-image: linear-gradient(105deg, #fde047 0%, #fbbf24 24%, #fb923c 64%, #f97316 100%);
  color: #091224;
  box-shadow:
    0 18px 46px rgba(249, 115, 22, 0.48),
    0 0 36px rgba(251, 191, 36, 0.40),
    inset 0 2px 0 rgba(255, 255, 255, 0.65);
  transition: transform 0.18s ease, box-shadow 0.2s ease, filter 0.18s ease;
}

.fcl-mega-play-btn:hover {
  transform: translateY(-3px) scale(1.012);
  filter: brightness(1.05);
  box-shadow:
    0 24px 56px rgba(249, 115, 22, 0.62),
    0 0 48px rgba(251, 191, 36, 0.55),
    inset 0 2px 0 rgba(255, 255, 255, 0.82);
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
  gap: 15px;
  min-width: 0;
}

.fcl-mega-emblem {
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 15px;
  background: linear-gradient(145deg, #0b1938, #162e63);
  border: 2px solid rgba(255, 255, 255, 0.78);
  box-shadow: 0 8px 20px rgba(9, 18, 36, 0.36);
}

.fcl-mega-emblem img { object-fit: contain; }

.fcl-mega-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.fcl-mega-copy small {
  font-family: var(--font-arena), sans-serif;
  font-size: 11.5px;
  font-weight: 900;
  letter-spacing: 0.13em;
  color: #451a03;
}

.fcl-mega-copy strong {
  margin-top: 2px;
  font-family: var(--font-bengali), var(--font-arena), sans-serif;
  font-size: clamp(22px, 2.8vw, 29px);
  font-weight: 900;
  line-height: 1.15;
  color: #091224;
}

.fcl-mega-copy em {
  margin-top: 4px;
  font-style: normal;
  font-size: 13.5px;
  font-weight: 700;
  color: #291205;
}

.fcl-mega-arrow {
  position: relative;
  z-index: 2;
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  background: linear-gradient(145deg, #2563eb, #1d4ed8);
  color: #ffffff;
  font-size: 24px;
  font-weight: 900;
  box-shadow: 0 6px 18px rgba(29, 78, 216, 0.50);
  transition: transform 0.2s ease;
}

.fcl-mega-play-btn:hover .fcl-mega-arrow {
  transform: translateX(4px);
}

.fcl-secondary-row {
  margin-top: 18px;
  display: flex;
  flex-wrap: wrap;
  gap: 11px;
}

.fcl-sec-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 17px;
  border-radius: 12px;
  font-size: 13.8px;
  font-weight: 800;
  text-decoration: none;
  transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}

.fcl-sec-btn:hover { transform: translateY(-2px); }

.fcl-sec-btn.is-cyan {
  border: 1.5px solid rgba(56, 189, 248, 0.50);
  background: rgba(56, 189, 248, 0.13);
  color: #bae6fd;
}

.fcl-sec-btn.is-purple {
  border: 1.5px solid rgba(168, 85, 247, 0.50);
  background: rgba(168, 85, 247, 0.15);
  color: #f3e8ff;
}

/* ==================== UNOBSTRUCTED NEON APP PREVIEW FRAME ==================== */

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
  padding: 8px;
}

.fcl-phone-halo {
  position: absolute;
  width: 340px;
  height: 480px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(168, 85, 247, 0.42) 0%, rgba(0, 229, 255, 0.28) 46%, transparent 72%);
  filter: blur(44px);
  pointer-events: none;
}

.fcl-phone-frame {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  width: 296px;
  padding: 8px;
  border-radius: 26px;
  background: linear-gradient(145deg, #38bdf8 0%, #a855f7 50%, #fb923c 100%);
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
    0 0 54px rgba(251, 146, 60, 0.46);
}

.fcl-phone-screen {
  position: relative;
  overflow: hidden;
  border-radius: 19px 19px 12px 12px;
  background: #060b18;
  border: 2px solid #091124;
}

.fcl-phone-img {
  display: block;
  width: 100%;
  height: auto;
  object-fit: cover;
}

.fcl-phone-footer-cta {
  margin-top: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 14px;
  background: linear-gradient(95deg, #fde047 0%, #fbbf24 35%, #f97316 100%);
  color: #091224;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.02em;
  box-shadow: 0 6px 18px rgba(9, 18, 36, 0.35);
}

/* ==================== 4 HYPE PILLARS (INTACT BORDERS, BIGGER FONTS) ==================== */

.fcl-pillars-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 6px;
}

.fcl-pillar-card {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 16px 17px;
  border-radius: 15px;
  background: rgba(13, 22, 46, 0.90);
  border: 1.5px solid rgba(56, 189, 248, 0.28);
  border-left: 3.5px solid var(--pillar-accent);
  backdrop-filter: blur(8px);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.36);
}

.fcl-pillar-ic {
  font-size: 26px;
  flex-shrink: 0;
}

.fcl-pillar-card strong {
  display: block;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 15px;
  font-weight: 900;
  color: #fde047;
  line-height: 1.25;
}

.fcl-pillar-card p {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  color: #dbe5f2;
}

/* ==================== 8 GAMING MODE CARDS (CRISP & READABLE) ==================== */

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
  font-size: 12.5px;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: #38bdf8;
}

.fcl-sec-head h2 {
  margin: 6px 0 0;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(23px, 3vw, 34px);
  font-weight: 900;
  color: #ffffff;
}

.fcl-head-launch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 17px;
  border-radius: 11px;
  background: linear-gradient(135deg, #fde047, #fb923c);
  color: #091224;
  font-size: 13.5px;
  font-weight: 900;
  text-decoration: none;
  box-shadow: 0 8px 20px rgba(249, 115, 22, 0.34);
  transition: transform .16s ease, filter .16s ease;
}

.fcl-head-launch:hover { transform: translateY(-2px); filter: brightness(1.06); }

.fcl-modes-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 15px;
}

.fcl-mode-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 18px 18px 16px;
  border-radius: 16px;
  text-decoration: none;
  background: linear-gradient(160deg, rgba(16, 26, 54, 0.95) 0%, rgba(8, 14, 30, 0.98) 100%);
  border: 1.5px solid var(--mode-accent);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42), inset 0 0 24px rgba(255, 255, 255, 0.02);
  transition: transform 0.18s ease, box-shadow 0.2s ease;
}

.fcl-mode-tile:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.56), 0 0 28px var(--mode-glow);
}

.fcl-mode-tile.is-featured {
  background: linear-gradient(155deg, rgba(251, 146, 60, 0.24) 0%, rgba(16, 24, 52, 0.96) 62%);
}

.fcl-mode-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.fcl-mode-icon {
  font-size: 26px;
  line-height: 1;
}

.fcl-mode-kicker {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid var(--mode-accent);
  color: var(--mode-accent);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 11px;
  font-weight: 850;
  letter-spacing: 0.05em;
}

.fcl-mode-tile h3 {
  margin: 12px 0 7px;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 18px;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.25;
}

.fcl-mode-tile p {
  margin: 0;
  flex: 1;
  font-size: 13.8px;
  font-weight: 500;
  line-height: 1.65;
  color: #dbe5f2;
}

.fcl-mode-foot {
  margin-top: 14px;
  padding-top: 11px;
  border-top: 1px solid rgba(255, 255, 255, 0.10);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.fcl-mode-meta {
  font-size: 12px;
  font-weight: 700;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fcl-mode-go {
  font-size: 12.5px;
  font-weight: 900;
  color: var(--mode-accent);
  white-space: nowrap;
}

/* Slim Co-Op Coming Soon Strip */
.fcl-coop-strip {
  margin-top: 16px;
  padding: 14px 18px;
  border-radius: 14px;
  border: 1.5px solid rgba(20, 184, 166, 0.40);
  background: rgba(11, 20, 42, 0.90);
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.fcl-coop-badge {
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(20, 184, 166, 0.18);
  border: 1px solid rgba(20, 184, 166, 0.48);
  color: #5eead4;
  font-family: var(--font-arena), sans-serif;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.fcl-coop-strip p {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #e2e8f0;
}

/* ==================== FINAL LAUNCH BANNER (INTACT NEON BORDER) ==================== */

.fcl-final-section {
  margin-top: 32px;
}

.fcl-final-banner {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  padding: 28px 30px;
  border-radius: 20px;
  background: linear-gradient(125deg, rgba(29, 78, 216, 0.36) 0%, rgba(15, 23, 48, 0.96) 52%, rgba(168, 85, 247, 0.30) 100%);
  border: 1.5px solid rgba(56, 189, 248, 0.52);
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55), 0 0 34px rgba(56, 189, 248, 0.16);
}

.fcl-final-copy {
  flex: 1;
  min-width: 260px;
}

.fcl-final-tag {
  display: inline-block;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 12.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: #fde047;
}

.fcl-final-copy h2 {
  margin: 8px 0 8px;
  font-size: clamp(20px, 2.6vw, 28px);
  font-weight: 900;
  color: #ffffff;
  line-height: 1.3;
}

.fcl-final-copy p {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.7;
  color: #dbe5f2;
}

.fcl-final-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 250px;
}

.fcl-final-play-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 15px 24px;
  border-radius: 13px;
  border: 1.5px solid rgba(254, 240, 138, 0.78);
  background: linear-gradient(105deg, #fde047 0%, #fbbf24 35%, #fb923c 100%);
  color: #091224;
  font-size: 16px;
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
  padding: 11px 16px;
  border-radius: 11px;
  border: 1.5px solid rgba(56, 189, 248, 0.45);
  background: rgba(15, 23, 42, 0.78);
  color: #bae6fd;
  font-size: 13.5px;
  font-weight: 850;
  text-decoration: none;
  transition: border-color 0.16s ease, color 0.16s ease;
}

.fcl-final-rules-btn:hover { border-color: #fbbf24; color: #fde68a; }

/* ==================== RESPONSIVE ==================== */

@media (max-width: 1180px) {
  .fcl-modes-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 940px) {
  .fcl-play-hero { grid-template-columns: 1fr; gap: 26px; }
  .fcl-pillars-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 640px) {
  .fcl-play-arena { padding: 62px 0 48px; }
  .fcl-play-wrap { width: min(100% - 20px, 1240px); }
  .fcl-hero-sub { font-size: 14.5px; }
  .fcl-mega-play-btn { padding: 15px 15px; gap: 12px; }
  .fcl-mega-emblem { width: 46px; height: 46px; }
  .fcl-mega-emblem img { width: 28px; height: 28px; }
  .fcl-mega-copy em { font-size: 12px; }
  .fcl-mega-arrow { width: 42px; height: 42px; font-size: 19px; }
  .fcl-phone-frame { width: 264px; }
  .fcl-modes-grid { grid-template-columns: 1fr; }
  .fcl-pillars-grid { grid-template-columns: 1fr; }
  .fcl-final-banner { padding: 22px 18px; }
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
