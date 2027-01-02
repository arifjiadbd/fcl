"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * 🎆 Easy-to-edit New Year 2027 Launch Greeting Configuration
 * ভবিষ্যতে বার্তা বদলাতে বা শুভেচ্ছা স্ক্রিন অফ করতে শুধু নিচের অংশটুকু এডিট করলেই হবে।
 */
const NEW_YEAR_GREETING_ENABLED = true;

const LAUNCH_GREETING = {
  badge: "🎆 শুভ নববর্ষ ২০২৭ · FCL DIGITAL ARCHIVE",
  headline: "সবাইকে নতুন বছরের প্রাণঢালা শুভেচ্ছা!",
  message:
    "অনেক দিনের একটি ইচ্ছে আজ পূরণ হলো—আমাদের প্রিয় FCL পরিবারের জন্য নতুন এই ডিজিটাল আর্কাইভ। পুরো সাইটটি ঘুরে দেখবেন এবং ভালো-মন্দ যা-ই লাগুক অবশ্যই জানাবেন ❤️",
  signature: "— আরিফ জিয়াদ · FCL পরিবার",
  enterLabelBn: "ডিজিটাল আর্কাইভে প্রবেশ করুন",
  enterLabelEn: "ENTER FCL DIGITAL ARCHIVE",
};

interface PreloaderProps {
  onFinish: () => void;
  isDark?: boolean;
  theme?: "dark" | "light";
}

type CSSVars = CSSProperties & {
  [key: `--${string}`]: string | number;
};

const FESTIVE_SPARKS = [
  { top: "12%", left: "14%", size: 6, color: "#fbbf24", delay: "0s", dur: "2.6s" },
  { top: "18%", right: "16%", size: 7, color: "#38bdf8", delay: "0.5s", dur: "3.1s" },
  { top: "28%", left: "8%", size: 5, color: "#fb7185", delay: "1.1s", dur: "2.8s" },
  { top: "32%", right: "9%", size: 5, color: "#34d399", delay: "0.8s", dur: "3.3s" },
  { top: "68%", left: "12%", size: 6, color: "#38bdf8", delay: "0.3s", dur: "2.9s" },
  { top: "74%", right: "14%", size: 6, color: "#fbbf24", delay: "1.4s", dur: "2.7s" },
  { top: "84%", left: "22%", size: 5, color: "#34d399", delay: "0.9s", dur: "3.2s" },
  { top: "82%", right: "22%", size: 5, color: "#fb7185", delay: "1.6s", dur: "3.0s" },
];

export default function Preloader({ onFinish, isDark: isDarkProp, theme = "dark" }: PreloaderProps) {
  const [stage, setStage] = useState<"loading" | "welcome">("loading");
  const [fadeOut, setFadeOut] = useState(false);
  const [pct, setPct] = useState(0);
  const [logoError, setLogoError] = useState(false);
  const [detectedDark, setDetectedDark] = useState(theme !== "light");

  const finishRef = useRef(onFinish);
  const doneRef = useRef(false);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    finishRef.current = onFinish;
  });

  // Auto theme detection if isDark prop isn't explicitly passed
  useEffect(() => {
    if (typeof isDarkProp === "boolean") return;
    const checkTheme = () => {
      const h = document.documentElement;
      const b = document.body;
      const dt = (
        h.getAttribute("data-theme") ||
        h.getAttribute("data-mode") ||
        b.getAttribute("data-theme") ||
        ""
      ).toLowerCase();

      if (dt === "light") setDetectedDark(false);
      else if (dt === "dark") setDetectedDark(true);
      else {
        const cls = `${h.className} ${b.className}`.toLowerCase();
        if (/\blight\b/.test(cls)) setDetectedDark(false);
        else if (/\bdark\b/.test(cls)) setDetectedDark(true);
        else setDetectedDark(theme === "dark");
      }
    };

    checkTheme();
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "data-mode"],
    });
    return () => observer.disconnect();
  }, [isDarkProp, theme]);

  const isDark = typeof isDarkProp === "boolean" ? isDarkProp : detectedDark;

  const completeExit = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    finishRef.current();
  }, []);

  const handleEnterArena = useCallback(() => {
    if (fadeOut) return;
    setFadeOut(true);
    exitTimerRef.current = setTimeout(completeExit, 380);
  }, [fadeOut, completeExit]);

  // Hard cap: never trap the visitor on the splash (slow mobile data,
  // stalled rAF, or an un-tapped greeting must not block the site).
  useEffect(() => {
    const cap = setTimeout(() => {
      if (doneRef.current) return;
      setFadeOut(true);
      exitTimerRef.current = setTimeout(completeExit, 380);
    }, 5000);
    return () => clearTimeout(cap);
  }, [completeExit]);

  // Lock background scroll while preloader/welcome overlay is visible
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Stage 1: Smooth 0% -> 100% broadcast initialization
  useEffect(() => {
    if (stage !== "loading") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const small = window.matchMedia?.("(max-width: 760px)")?.matches;
    const DURATION = reduced ? 550 : small ? 1450 : 2100;
    const start = performance.now();
    let raf = 0;
    let lastPct = -1;

    const tick = (now: number) => {
      const p = Math.min((now - start) / DURATION, 1);
      const value = Math.round(p * 100);
      if (value !== lastPct) {
        lastPct = value;
        setPct(value);
      }
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else if (NEW_YEAR_GREETING_ENABLED) {
        setStage("welcome");
      } else {
        handleEnterArena();
      }
    };

    raf = requestAnimationFrame(tick);
    // Fallback if rAF stalls (background tab / slow device): advance anyway.
    const fallback = setTimeout(() => {
      setPct(100);
      if (NEW_YEAR_GREETING_ENABLED) setStage("welcome");
      else handleEnterArena();
    }, DURATION + 700);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [stage, handleEnterArena]);

  // Welcome greeting auto-enters if un-tapped, so slow-data visitors
  // are never stuck waiting on this screen.
  useEffect(() => {
    if (stage !== "welcome") return;
    const auto = setTimeout(handleEnterArena, 3500);
    return () => clearTimeout(auto);
  }, [stage, handleEnterArena]);

  // Allow pressing Enter or Space once the Enter button is ready
  useEffect(() => {
    if (stage !== "welcome") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleEnterArena();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, handleEnterArena]);

  const handleStage1Tap = () => {
    if (stage !== "loading") return;
    setPct(100);
    if (NEW_YEAR_GREETING_ENABLED) {
      setStage("welcome");
    } else {
      handleEnterArena();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FCL Digital Archive New Year 2027 Launch"
      onClick={stage === "loading" ? handleStage1Tap : undefined}
      className={`fcl-pl-root ${isDark ? "fcl-pl-dark" : "fcl-pl-light"} ${fadeOut ? "is-out" : ""}`}
    >
      {/* Tactical Arena Grid + Festive Radial Glows */}
      <div className="fcl-pl-grid" aria-hidden="true" />
      <div className="fcl-pl-glow-a" aria-hidden="true" />
      <div className="fcl-pl-glow-b" aria-hidden="true" />

      {/* Lightweight GPU-Only Twinkling New Year Sparkles */}
      <div className="fcl-pl-sparks" aria-hidden="true">
        {FESTIVE_SPARKS.map((sp, idx) => (
          <span
            key={idx}
            className="fcl-pl-spark"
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

      {/* Main Centered Showcase */}
      <div className="fcl-pl-center">
        {/* Top New Year 2027 Pill */}
        <div className="fcl-pl-ny-pill">
          <span className="fcl-pl-dot" />
          <span>HAPPY NEW YEAR 2027</span>
          <span className="fcl-pl-dot is-cyan" />
        </div>

        {/* Upgraded New Year 2027 Broadcast Spinning Crest */}
        <div className={`fcl-pl-logo-wrap ${stage === "welcome" ? "is-compact" : ""}`}>
          <div className="fcl-pl-ring" />
          <div className="fcl-pl-orbit">
            <i />
          </div>
          <div className="fcl-pl-orbit-rev">
            <i />
          </div>
          <div className="fcl-pl-disc-shell">
            <div className="fcl-pl-disc">
              {logoError ? (
                <strong className="fcl-pl-fallback">FCL</strong>
              ) : (
                <img
                  src="/fcl-logo.png"
                  alt="FCL Logo"
                  className="fcl-pl-logo"
                  width={60}
                  height={60}
                  draggable={false}
                  onError={() => setLogoError(true)}
                />
              )}
            </div>
          </div>
          <span className="fcl-pl-year-tag">2027</span>
        </div>

        {/* Title */}
        <h2 className="fcl-pl-title" aria-label="FCL DIGITAL ARCHIVE">
          {"FCL DIGITAL ARCHIVE".split("").map((ch, i) => (
            <span
              key={i}
              className={`fcl-pl-letter ${i >= 4 ? "is-amber" : ""}`}
              style={{ "--i": i } as CSSVars}
              aria-hidden="true"
            >
              {ch === " " ? "\u00A0" : ch}
            </span>
          ))}
        </h2>

        {/* STAGE 1: Broadcast Loading Progress */}
        {stage === "loading" && (
          <div className="fcl-pl-loader-block">
            <p className="fcl-pl-sub">INITIALIZING 2027 DIGITAL ARCHIVE</p>
            <div className="fcl-pl-bar">
              <div style={{ width: `${pct}%` }} />
            </div>
            <span className="fcl-pl-pct">{pct}%</span>
            <span className="fcl-pl-skip">Tap anywhere to continue</span>
          </div>
        )}

        {/* STAGE 2: Personal New Year 2027 Greeting Card + ENTER Button */}
        {stage === "welcome" && (
          <div className="fcl-pl-welcome-wrap">
            <div className="fcl-pl-card-shell">
              <div className="fcl-pl-card">
                <div className="fcl-pl-card-badge">{LAUNCH_GREETING.badge}</div>
                <h3 className="fcl-pl-card-headline">{LAUNCH_GREETING.headline}</h3>
                <p className="fcl-pl-card-msg">{LAUNCH_GREETING.message}</p>
                <div className="fcl-pl-card-sign">{LAUNCH_GREETING.signature}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleEnterArena}
              className="fcl-pl-enter-shell"
              autoFocus
            >
              <span className="fcl-pl-enter-inner">
                <span className="fcl-pl-enter-main">
                  <span>🏏</span>
                  <span>{LAUNCH_GREETING.enterLabelBn}</span>
                  <span className="fcl-pl-enter-arrow">→</span>
                </span>
                <span className="fcl-pl-enter-sub">{LAUNCH_GREETING.enterLabelEn}</span>
              </span>
            </button>
          </div>
        )}
      </div>

      <style>{`
        .fcl-pl-root {
          position: fixed;
          inset: 0;
          z-index: 9990;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 20px 14px;
          background:
            radial-gradient(ellipse 65% 55% at 50% 42%, #132852 0%, #070e1f 62%, #040812 100%);
          color: #f8fafc;
          opacity: 1;
          transition: opacity 0.38s ease, transform 0.38s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .fcl-pl-root.fcl-pl-light {
          background:
            radial-gradient(ellipse 65% 55% at 50% 42%, #ffffff 0%, #e8f1fb 62%, #dde8f6 100%);
          color: #0b1325;
        }
        .fcl-pl-root.is-out {
          opacity: 0;
          transform: scale(1.02);
          pointer-events: none;
        }
        .fcl-pl-root *, .fcl-pl-root *::before, .fcl-pl-root *::after {
          box-sizing: border-box;
        }

        .fcl-pl-grid {
          position: fixed;
          inset: 0;
          pointer-events: none;
          background-image:
            linear-gradient(to right, rgba(148, 163, 184, 0.07) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.07) 1px, transparent 1px);
          background-size: 38px 38px;
          -webkit-mask-image: radial-gradient(circle at center, #000 18%, transparent 72%);
          mask-image: radial-gradient(circle at center, #000 18%, transparent 72%);
        }
        .fcl-pl-glow-a {
          position: fixed;
          top: -80px;
          left: 12%;
          width: 340px;
          height: 340px;
          border-radius: 50%;
          pointer-events: none;
          background: radial-gradient(circle, rgba(251, 191, 36, 0.20), transparent 70%);
        }
        .fcl-pl-glow-b {
          position: fixed;
          bottom: -90px;
          right: 12%;
          width: 360px;
          height: 360px;
          border-radius: 50%;
          pointer-events: none;
          background: radial-gradient(circle, rgba(56, 189, 248, 0.22), transparent 70%);
        }

        .fcl-pl-sparks {
          position: fixed;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .fcl-pl-spark {
          position: absolute;
          border-radius: 50%;
          animation-name: fclPlTwinkle;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }

        .fcl-pl-center {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          max-width: 470px;
          text-align: center;
        }

        .fcl-pl-ny-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 5px 14px;
          margin-bottom: 18px;
          border-radius: 999px;
          border: 1px solid rgba(251, 191, 36, 0.48);
          background: rgba(251, 191, 36, 0.12);
          font-family: var(--font-arena), sans-serif;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.2em;
          color: #fde68a;
          box-shadow: 0 0 22px rgba(251, 191, 36, 0.22);
        }
        .fcl-pl-light .fcl-pl-ny-pill {
          background: rgba(251, 191, 36, 0.18);
          border-color: rgba(217, 119, 6, 0.45);
          color: #92400e;
        }
        .fcl-pl-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #fbbf24;
          box-shadow: 0 0 8px #fbbf24;
        }
        .fcl-pl-dot.is-cyan {
          background: #38bdf8;
          box-shadow: 0 0 8px #38bdf8;
        }

        .fcl-pl-logo-wrap {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 116px;
          height: 116px;
          transition: transform 0.35s ease;
        }
        .fcl-pl-logo-wrap.is-compact {
          transform: scale(0.90);
        }
        .fcl-pl-ring {
          position: absolute;
          inset: -8px;
          border-radius: 50%;
          background: conic-gradient(from 0deg, transparent 10%, #fbbf24 38%, #f43f5e 62%, #38bdf8 85%, transparent);
          -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
          mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
          animation: fclPlSpin 1.9s linear infinite;
        }
        .fcl-pl-orbit {
          position: absolute;
          inset: -20px;
          animation: fclPlSpin 2.8s linear infinite;
        }
        .fcl-pl-orbit i {
          position: absolute;
          top: -3px;
          left: 50%;
          width: 7px;
          height: 7px;
          background: #fbbf24;
          box-shadow: 0 0 10px #fbbf24;
          transform: translateX(-50%) rotate(45deg);
        }
        .fcl-pl-orbit-rev {
          position: absolute;
          inset: -14px;
          animation: fclPlSpinRev 3.6s linear infinite;
        }
        .fcl-pl-orbit-rev i {
          position: absolute;
          bottom: -3px;
          left: 50%;
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #38bdf8;
          box-shadow: 0 0 10px #38bdf8;
          transform: translateX(-50%);
        }
        .fcl-pl-disc-shell {
          width: 94px;
          height: 94px;
          padding: 2.5px;
          clip-path: polygon(28% 0%, 72% 0%, 100% 28%, 100% 72%, 72% 100%, 28% 100%, 0% 72%, 0% 28%);
          background: linear-gradient(135deg, #fbbf24, #f43f5e, #38bdf8);
          box-shadow: 0 0 28px rgba(56, 189, 248, 0.30);
        }
        .fcl-pl-disc {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          clip-path: polygon(28% 0%, 72% 0%, 100% 28%, 100% 72%, 72% 100%, 28% 100%, 0% 72%, 0% 28%);
          background: #0a1429;
        }
        .fcl-pl-light .fcl-pl-disc {
          background: #ffffff;
        }
        .fcl-pl-logo {
          width: 60px;
          height: 60px;
          object-fit: contain;
        }
        .fcl-pl-fallback {
          font-family: var(--font-arena), sans-serif;
          font-size: 24px;
          color: #fbbf24;
        }
        .fcl-pl-year-tag {
          position: absolute;
          bottom: -10px;
          left: 50%;
          transform: translateX(-50%);
          padding: 2px 10px;
          border-radius: 999px;
          background: linear-gradient(90deg, #f59e0b, #fde047);
          color: #091326;
          font-family: var(--font-arena), sans-serif;
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 0.14em;
          box-shadow: 0 4px 14px rgba(245, 158, 11, 0.5);
        }

        .fcl-pl-title {
          display: flex;
          justify-content: center;
          flex-wrap: nowrap;
          white-space: nowrap;
          margin: 22px 0 0;
          font-family: var(--font-arena), sans-serif;
          font-size: clamp(16.5px, 4.4vw, 23px);
          font-weight: 800;
          letter-spacing: 0.13em;
          color: #f8fafc;
        }
        .fcl-pl-light .fcl-pl-title {
          color: #0b1325;
        }
        .fcl-pl-letter {
          display: inline-block;
          opacity: 0;
          animation: fclPlLetter 0.38s ease-out both;
          animation-delay: calc(var(--i, 0) * 28ms + 70ms);
        }
        .fcl-pl-letter.is-amber {
          color: #fbbf24;
        }
        .fcl-pl-light .fcl-pl-letter.is-amber {
          color: #1d5bd6;
        }

        .fcl-pl-loader-block {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          cursor: pointer;
        }
        .fcl-pl-sub {
          margin: 6px 0 0;
          font-family: var(--font-arena), sans-serif;
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.18em;
          color: #93c5fd;
        }
        .fcl-pl-light .fcl-pl-sub {
          color: #475569;
        }
        .fcl-pl-bar {
          width: 224px;
          height: 7px;
          margin-top: 18px;
          overflow: hidden;
          clip-path: polygon(4px 0, calc(100% - 4px) 0, 100% 50%, calc(100% - 4px) 100%, 4px 100%, 0 50%);
          background: #172544;
        }
        .fcl-pl-light .fcl-pl-bar {
          background: #cbd5e1;
        }
        .fcl-pl-bar > div {
          height: 100%;
          background: linear-gradient(90deg, #fbbf24 0%, #f43f5e 45%, #38bdf8 80%, #34d399 100%);
        }
        .fcl-pl-pct {
          margin-top: 8px;
          font-family: var(--font-mono), monospace;
          font-size: 12px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          color: #fde68a;
        }
        .fcl-pl-light .fcl-pl-pct {
          color: #1e3a8a;
        }
        .fcl-pl-skip {
          margin-top: 12px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: #64748b;
        }

        /* Stage 2: Personal Greeting Card + Enter Arena CTA */
        .fcl-pl-welcome-wrap {
          margin-top: 16px;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          animation: fclPlFadeUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .fcl-pl-card-shell {
          width: 100%;
          padding: 1.5px;
          clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px);
          background: linear-gradient(135deg, rgba(251, 191, 36, 0.85), rgba(56, 189, 248, 0.72), rgba(244, 63, 94, 0.7));
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.48), 0 0 28px rgba(56, 189, 248, 0.18);
        }
        .fcl-pl-card {
          width: 100%;
          padding: 18px 20px;
          clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px);
          background: linear-gradient(160deg, rgba(13, 25, 50, 0.96) 0%, rgba(9, 17, 36, 0.98) 100%);
          font-family: var(--font-bengali), var(--font-body), sans-serif;
        }
        .fcl-pl-light .fcl-pl-card {
          background: linear-gradient(160deg, rgba(255, 255, 255, 0.98) 0%, rgba(241, 247, 255, 0.98) 100%);
        }
        .fcl-pl-card-badge {
          display: inline-block;
          padding: 3px 11px;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.15);
          border: 1px solid rgba(56, 189, 248, 0.42);
          font-size: 11px;
          font-weight: 800;
          color: #7dd3fc;
          letter-spacing: 0.04em;
        }
        .fcl-pl-light .fcl-pl-card-badge {
          background: rgba(2, 132, 199, 0.10);
          border-color: rgba(2, 132, 199, 0.35);
          color: #0369a1;
        }
        .fcl-pl-card-headline {
          margin: 10px 0 0;
          font-size: 19px;
          font-weight: 900;
          line-height: 1.3;
          color: #fde047;
        }
        .fcl-pl-light .fcl-pl-card-headline {
          color: #0f295c;
        }
        .fcl-pl-card-msg {
          margin: 9px 0 0;
          font-size: 14px;
          font-weight: 600;
          line-height: 1.7;
          color: #e2e8f0;
        }
        .fcl-pl-light .fcl-pl-card-msg {
          color: #334155;
        }
        .fcl-pl-card-sign {
          margin-top: 12px;
          padding-top: 9px;
          border-top: 1px solid rgba(255, 255, 255, 0.10);
          font-size: 12.5px;
          font-weight: 800;
          color: #93c5fd;
        }
        .fcl-pl-light .fcl-pl-card-sign {
          border-top-color: rgba(15, 23, 42, 0.10);
          color: #1d4ed8;
        }

        .fcl-pl-enter-shell {
          width: 100%;
          max-width: 310px;
          padding: 2px;
          border: none;
          background: linear-gradient(135deg, #fde047, #f59e0b, #38bdf8);
          clip-path: polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px);
          cursor: pointer;
          box-shadow: 0 12px 30px rgba(245, 158, 11, 0.36), 0 0 22px rgba(251, 191, 36, 0.25);
          transition: transform 0.18s ease, filter 0.18s ease;
        }
        .fcl-pl-enter-shell:hover {
          transform: translateY(-2px);
          filter: brightness(1.06);
        }
        .fcl-pl-enter-shell:active {
          transform: scale(0.98);
        }
        .fcl-pl-enter-inner {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100%;
          padding: 11px 20px;
          clip-path: polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px);
          background: linear-gradient(90deg, #f59e0b 0%, #fbbf24 50%, #f59e0b 100%);
          color: #091326;
        }
        .fcl-pl-enter-main {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-family: var(--font-bengali), var(--font-arena), sans-serif;
          font-size: 15px;
          font-weight: 900;
          line-height: 1.2;
        }
        .fcl-pl-enter-arrow {
          display: inline-block;
          transition: transform 0.2s ease;
        }
        .fcl-pl-enter-shell:hover .fcl-pl-enter-arrow {
          transform: translateX(4px);
        }
        .fcl-pl-enter-sub {
          margin-top: 2px;
          font-family: var(--font-arena), sans-serif;
          font-size: 9.5px;
          font-weight: 800;
          letter-spacing: 0.2em;
          opacity: 0.8;
        }

        @keyframes fclPlSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes fclPlSpinRev {
          to { transform: rotate(-360deg); }
        }
        @keyframes fclPlLetter {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes fclPlTwinkle {
          0%, 100% { opacity: 0.22; transform: scale(0.8); }
          50% { opacity: 0.95; transform: scale(1.3); }
        }
        @keyframes fclPlFadeUp {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to { opacity: 1; transform: none; }
        }

        @media (prefers-reduced-motion: reduce) {
          .fcl-pl-root *, .fcl-pl-root *::before, .fcl-pl-root *::after {
            animation: none !important;
            transition: none !important;
          }
          .fcl-pl-letter { opacity: 1 !important; }
        }
      `}</style>
    </div>
  );
}
