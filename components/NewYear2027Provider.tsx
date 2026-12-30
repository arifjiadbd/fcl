"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SITE_THEMES,
  defaultSiteConfig,
  normalizeSiteConfig,
  resolveEffectiveThemeId,
  type CanvasEffectKind,
  type SiteConfig,
  type SiteThemeDef,
  type SiteThemeId,
} from "@/lib/siteThemes";

type SiteThemeContextValue = {
  config: SiteConfig;
  themeId: SiteThemeId;
  theme: SiteThemeDef;
  isActive: boolean;
  calendarGiftEnabled: boolean;
  loaded: boolean;
  refresh: () => Promise<void>;
};

const FALLBACK_CONFIG = defaultSiteConfig();
const FALLBACK_ID = resolveEffectiveThemeId(FALLBACK_CONFIG);

const SiteThemeContext = createContext<SiteThemeContextValue>({
  config: FALLBACK_CONFIG,
  themeId: FALLBACK_ID,
  theme: SITE_THEMES[FALLBACK_ID],
  isActive: FALLBACK_ID !== "none",
  calendarGiftEnabled: FALLBACK_CONFIG.calendarGiftEnabled,
  loaded: false,
  refresh: async () => {},
});

/** Primary hook for Navbar, Footer, and any future themed component */
export function useSiteTheme() {
  return useContext(SiteThemeContext);
}

/** Backward-compatible alias for any legacy callers */
export function useNewYear2027() {
  const ctx = useContext(SiteThemeContext);
  return {
    enabled: ctx.isActive,
    loaded: ctx.loaded,
    refresh: ctx.refresh,
  };
}

/* ==================== OPTIMIZED MULTI-MOOD CANVAS ENGINE (~30 FPS) ==================== */

type SparkParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
  rot: number;
  vRot: number;
  kind: "dot" | "petal" | "star";
};

function ThemeCanvasEffect({
  effect,
  colors,
}: {
  effect: CanvasEffectKind;
  colors: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effect === "none" || !colors.length) return;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = 0;
    let nextSpawn = 0;
    const particles: SparkParticle[] = [];
    const palette = colors;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const isBurstMode =
      effect === "fireworks" || effect === "patriotic_sparks" || effect === "arena_sparks";
    const isPetalMode = effect === "petals" || effect === "boishakh_petals";
    const isStarMode = effect === "eid_stars";

    const spawnBurst = (forceSide?: "left" | "right") => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobile = w < 640;
      const side = forceSide ?? (Math.random() < 0.5 ? "left" : "right");
      const cx =
        side === "left"
          ? w * (isMobile ? 0.14 + Math.random() * 0.22 : 0.08 + Math.random() * 0.24)
          : w * (isMobile ? 0.64 + Math.random() * 0.22 : 0.68 + Math.random() * 0.24);
      const cy = h * (isMobile ? 0.11 + Math.random() * 0.22 : 0.12 + Math.random() * 0.28);
      const count = isMobile ? 20 : 28;
      const baseColor = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = (isMobile ? 0.9 : 1.05) + Math.random() * (isMobile ? 1.8 : 2.3);
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 0.92,
          decay: 0.013 + Math.random() * 0.011,
          color: i % 3 === 0 ? "#ffffff" : baseColor,
          size: (isMobile ? 1.5 : 1.7) + Math.random() * 1.4,
          rot: 0,
          vRot: 0,
          kind: "dot",
        });
      }
      if (particles.length > 140) particles.splice(0, particles.length - 140);
    };

    const spawnPetal = (initial = false) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const leftEdge = Math.random() < 0.5;
      const x = leftEdge ? w * (0.02 + Math.random() * 0.24) : w * (0.74 + Math.random() * 0.24);
      const y = initial ? Math.random() * h : -12;
      const color = palette[Math.floor(Math.random() * palette.length)];
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.55,
        vy: effect === "petals" ? 0.45 + Math.random() * 0.55 : 0.7 + Math.random() * 0.85,
        alpha: effect === "petals" ? 0.62 : 0.75,
        decay: 0.0012,
        color,
        size: 3.5 + Math.random() * 3.2,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.035,
        kind: "petal",
      });
      if (particles.length > 48) particles.shift();
    };

    const spawnStar = (initial = false) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const leftEdge = Math.random() < 0.5;
      const x = leftEdge ? w * (0.03 + Math.random() * 0.28) : w * (0.69 + Math.random() * 0.28);
      const y = initial ? Math.random() * h * 0.6 : h * (0.08 + Math.random() * 0.45);
      const color = palette[Math.floor(Math.random() * palette.length)];
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.15 - Math.random() * 0.25,
        alpha: 0.88,
        decay: 0.006 + Math.random() * 0.005,
        color,
        size: 3 + Math.random() * 3.5,
        rot: Math.random() * Math.PI,
        vRot: 0.015,
        kind: "star",
      });
      if (particles.length > 40) particles.shift();
    };

    if (isBurstMode) {
      spawnBurst("left");
      spawnBurst("right");
    } else if (isPetalMode) {
      for (let i = 0; i < 18; i++) spawnPetal(true);
    } else if (isStarMode) {
      for (let i = 0; i < 16; i++) spawnStar(true);
    }

    const drawFourPointStar = (x: number, y: number, r: number, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.34;
        const a = (Math.PI / 4) * i;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const loop = (ts: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (ts - lastTime < 33) return; // Cap at ~30fps
      lastTime = ts;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      if (ts >= nextSpawn) {
        if (isBurstMode) {
          spawnBurst();
          nextSpawn = ts + 1600 + Math.random() * 1600;
        } else if (isPetalMode) {
          spawnPetal(false);
          nextSpawn = ts + 420 + Math.random() * 380;
        } else if (isStarMode) {
          spawnStar(false);
          nextSpawn = ts + 360 + Math.random() * 360;
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        if (isBurstMode) {
          p.vy += 0.03;
          p.vx *= 0.985;
          p.alpha -= p.decay;
        } else if (isPetalMode) {
          p.x += Math.sin(ts * 0.0014 + i) * 0.32;
          if (p.y > h + 20) {
            particles.splice(i, 1);
            continue;
          }
        } else {
          p.alpha -= p.decay;
        }

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * 0.78));
        ctx.fillStyle = p.color;
        if (p.kind === "petal") {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "star") {
          drawFourPointStar(p.x, p.y, p.size, p.rot);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [effect, colors]);

  if (effect === "none") return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 35,
      }}
    />
  );
}

/* ==================== VECTOR DECOR BUILDING BLOCKS ==================== */

function GlossyBalloon({
  width,
  height,
  gradient,
  shadow,
  stringH = 16,
  className = "",
}: {
  width: number;
  height: number;
  gradient: string;
  shadow: string;
  stringH?: number;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        style={{
          width,
          height,
          borderRadius: "50% 50% 48% 48%",
          background: gradient,
          boxShadow: shadow,
          position: "relative",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: "18%",
            left: "22%",
            width: "22%",
            height: "28%",
            borderRadius: "50%",
            background: "rgba(255,255,255,0.45)",
            transform: "rotate(-20deg)",
          }}
        />
      </div>
      <span
        style={{
          width: 4,
          height: 3,
          marginTop: -1,
          background: "rgba(255,255,255,0.55)",
          borderRadius: "0 0 2px 2px",
        }}
      />
      <span
        style={{
          width: 1,
          height: stringH,
          background: "linear-gradient(180deg, rgba(255,255,255,0.55), transparent)",
        }}
      />
    </div>
  );
}

function ShaheedMinarMiniIcon({ className = "w-8 h-8 sm:w-10 sm:h-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
      {/* Red Sun */}
      <circle cx="32" cy="28" r="14" fill="#dc2626" opacity="0.92" />
      {/* Base */}
      <rect x="6" y="48" width="52" height="5" rx="1.5" fill="#f4f4f5" />
      {/* Left Pillars */}
      <path d="M12 48V24h6v24M20 48V18h5v30" stroke="#f4f4f5" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Center Bent Pillar */}
      <path d="M28 48V10l4-4 4 4v38M28 16h8M28 24h8" stroke="#ffffff" strokeWidth="2.8" strokeLinejoin="round" />
      {/* Right Pillars */}
      <path d="M39 48V18h5v30M46 48V24h6v24" stroke="#f4f4f5" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

function EidLanternMiniIcon({ className = "w-7 h-10 sm:w-9 sm:h-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 56" fill="none" className={className} aria-hidden="true">
      <line x1="20" y1="0" x2="20" y2="10" stroke="#fde047" strokeWidth="2" />
      <path d="M14 14 Q20 7 26 14 Z" fill="#f59e0b" />
      <rect x="11" y="14" width="18" height="24" rx="5" fill="#065f46" stroke="#fbbf24" strokeWidth="2" />
      <ellipse cx="20" cy="26" rx="4.5" ry="7" fill="#fef08a" opacity="0.9" />
      <path d="M14 38 L26 38 L22 45 L18 45 Z" fill="#d97706" />
      <circle cx="20" cy="49" r="2.2" fill="#fde047" />
    </svg>
  );
}

const RISING_BALLOONS = [
  { left: "2%", size: 15, delay: "0s", dur: "11s", color: "radial-gradient(circle at 30% 28%, #fef08a, #f59e0b 68%, #92400e)" },
  { left: "91%", size: 16, delay: "2.2s", dur: "12.5s", color: "radial-gradient(circle at 30% 28%, #bae6fd, #06b6d4 68%, #155e75)" },
  { left: "8%", size: 12, delay: "5.2s", dur: "14s", color: "radial-gradient(circle at 30% 28%, #fda4af, #e11d48 68%, #881337)" },
  { left: "86%", size: 13, delay: "7.1s", dur: "13.2s", color: "radial-gradient(circle at 30% 28%, #a7f3d0, #10b981 68%, #065f46)" },
];

function HomeThemeOverlay({
  theme,
  calendarGiftEnabled,
  onHide,
}: {
  theme: SiteThemeDef;
  calendarGiftEnabled: boolean;
  onHide: () => void;
}) {
  return (
    <>
      <style>{`
        @keyframes fclEvFloat {
          0%, 100% { transform: translateY(0px) rotate(-2.5deg); }
          50% { transform: translateY(-8px) rotate(2.5deg); }
        }
        @keyframes fclEvWave {
          0%, 100% { transform: rotate(-3deg) scale(1); }
          50% { transform: rotate(3deg) scale(1.03); }
        }
        @keyframes fclEvSlideInRight {
          from { opacity: 0; transform: translateX(28px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fclEvSlideInLeft {
          from { opacity: 0; transform: translateX(-28px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fclEvRise {
          0% { transform: translateY(108vh) translateX(0px) rotate(-4deg); opacity: 0; }
          10% { opacity: 0.72; }
          50% { transform: translateY(48vh) translateX(6px) rotate(4deg); opacity: 0.65; }
          88% { opacity: 0.48; }
          100% { transform: translateY(-12vh) translateX(-4px) rotate(-3deg); opacity: 0; }
        }
      `}</style>

      {/* Optimized Theme-Specific Canvas Effect */}
      <ThemeCanvasEffect effect={theme.canvasEffect} colors={theme.particleColors} />

      {/* Rising Edge Balloons ONLY for Festive New Year */}
      {theme.sideDecor === "balloons_flags" && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-[34]">
          {RISING_BALLOONS.map((b, idx) => (
            <div
              key={idx}
              style={{
                position: "fixed",
                left: b.left,
                bottom: 0,
                animation: `fclEvRise ${b.dur} linear ${b.delay} infinite`,
              }}
            >
              <GlossyBalloon
                width={b.size}
                height={Math.round(b.size * 1.24)}
                gradient={b.color}
                shadow="0 4px 10px rgba(0,0,0,0.22)"
                stringH={16}
              />
            </div>
          ))}
        </div>
      )}

      {/* Slim Top Center Bunting Garland (Hidden for solemn Ekushey Feb!) */}
      {theme.buntingFlags.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[56px] sm:top-[60px] z-[37] flex items-start gap-[3px] sm:gap-1"
        >
          {theme.buntingFlags.map((flag, i) => (
            <div
              key={i}
              style={{
                animation: `fclEvWave ${3.4 + (i % 3) * 0.45}s ease-in-out ${i * 0.15}s infinite`,
                transformOrigin: "top center",
              }}
            >
              <div
                className="flex items-center justify-center w-[20px] h-[22px] sm:w-[24px] sm:h-[26px] text-[9.5px] sm:text-[11px] font-black shadow-md"
                style={{
                  background: flag.bg,
                  color: flag.fg,
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  paddingBottom: 5,
                  fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
                  opacity: 0.92,
                }}
              >
                {flag.char}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Left Side Theme Pennant + Mood Ornament (Phone + Desktop) */}
      {theme.leftFlag.lines.length > 0 && (
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-1.5 sm:gap-3 pointer-events-none fixed left-1 sm:left-3 top-[60px] sm:top-24 z-[36] opacity-90 sm:opacity-100"
          style={{ animation: "fclEvSlideInLeft 0.7s ease-out both" }}
        >
          <div
            style={{
              animation: theme.sideDecor === "shaheed_tribute" ? undefined : "fclEvWave 4.2s ease-in-out infinite",
              transformOrigin: "top center",
            }}
          >
            <div
              className="w-[34px] sm:w-[46px] py-1.5 sm:py-2.5 px-0.5 sm:px-1 flex flex-col items-center gap-0.5 font-black text-center leading-tight"
              style={{
                paddingBottom: 12,
                background: theme.leftFlag.bg,
                color: theme.leftFlag.fg,
                clipPath: "polygon(0 0, 100% 0, 100% 84%, 50% 100%, 0 84%)",
                boxShadow: theme.leftFlag.shadow,
                border: "1px solid rgba(255,255,255,0.35)",
                fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
              }}
            >
              <span className="text-[9px] sm:text-[11px] leading-none">{theme.leftFlag.icon}</span>
              {theme.leftFlag.lines.map((ln, idx) => (
                <span key={idx} className="text-[7.5px] sm:text-[10px] leading-none">
                  {ln}
                </span>
              ))}
            </div>
          </div>

          {theme.sideDecor === "balloons_flags" && (
            <div className="flex gap-1" style={{ animation: "fclEvFloat 5s ease-in-out infinite" }}>
              <GlossyBalloon
                width={16}
                height={20}
                gradient="radial-gradient(circle at 32% 28%, #fef08a, #f59e0b 65%, #92400e)"
                shadow="0 6px 14px rgba(245,158,11,0.32)"
                stringH={12}
                className="sm:scale-125"
              />
              <GlossyBalloon
                width={14}
                height={17}
                gradient="radial-gradient(circle at 32% 28%, #bae6fd, #06b6d4 65%, #155e75)"
                shadow="0 6px 14px rgba(6,182,212,0.32)"
                stringH={10}
                className="mt-2 sm:scale-125"
              />
            </div>
          )}

          {theme.sideDecor === "shaheed_tribute" && (
            <div className="rounded-xl bg-zinc-950/75 border border-zinc-600/50 p-1.5 shadow-lg">
              <ShaheedMinarMiniIcon />
            </div>
          )}

          {theme.sideDecor === "eid_lanterns" && (
            <div style={{ animation: "fclEvFloat 4.6s ease-in-out infinite" }}>
              <EidLanternMiniIcon />
            </div>
          )}
        </div>
      )}

      {/* Right Side Theme Pennant + Mood Ornament (Phone + Desktop) */}
      {theme.rightFlag.lines.length > 0 && (
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-1.5 sm:gap-3 pointer-events-none fixed right-1 sm:right-3 top-[60px] sm:top-24 z-[36] opacity-90 sm:opacity-100"
          style={{ animation: "fclEvSlideInRight 0.7s ease-out both" }}
        >
          <div
            style={{
              animation: theme.sideDecor === "shaheed_tribute" ? undefined : "fclEvWave 4.6s ease-in-out infinite",
              transformOrigin: "top center",
            }}
          >
            <div
              className="w-[36px] sm:w-[48px] py-1.5 sm:py-2.5 px-0.5 sm:px-1 flex flex-col items-center gap-0.5 font-black text-center leading-tight"
              style={{
                paddingBottom: 12,
                background: theme.rightFlag.bg,
                color: theme.rightFlag.fg,
                clipPath: "polygon(0 0, 100% 0, 100% 84%, 50% 100%, 0 84%)",
                boxShadow: theme.rightFlag.shadow,
                border: "1px solid rgba(255,255,255,0.35)",
                fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
              }}
            >
              <span className="text-[9px] sm:text-[11px] leading-none">{theme.rightFlag.icon}</span>
              {theme.rightFlag.lines.map((ln, idx) => (
                <span key={idx} className="text-[7px] sm:text-[9.5px] leading-none">
                  {ln}
                </span>
              ))}
            </div>
          </div>

          {theme.sideDecor === "balloons_flags" && (
            <div className="flex gap-1" style={{ animation: "fclEvFloat 5.4s ease-in-out infinite" }}>
              <GlossyBalloon
                width={14}
                height={18}
                gradient="radial-gradient(circle at 32% 28%, #fda4af, #e11d48 65%, #881337)"
                shadow="0 6px 14px rgba(225,29,72,0.32)"
                stringH={10}
                className="mt-1.5 sm:scale-125"
              />
              <GlossyBalloon
                width={16}
                height={20}
                gradient="radial-gradient(circle at 32% 28%, #fef08a, #eab308 65%, #854d0e)"
                shadow="0 6px 14px rgba(234,179,8,0.32)"
                stringH={12}
                className="sm:scale-125"
              />
            </div>
          )}

          {theme.sideDecor === "eid_lanterns" && (
            <div style={{ animation: "fclEvFloat 5.2s ease-in-out 0.4s infinite" }}>
              <EidLanternMiniIcon />
            </div>
          )}
        </div>
      )}

      {/* Compact Floating Greeting Pill on Home (Bottom-Right) */}
      <div
        className="fixed left-3 right-3 sm:left-auto sm:right-3 bottom-[84px] sm:bottom-5 z-[55] flex justify-center sm:justify-end"
        style={{ animation: "fclEvSlideInRight 0.6s ease-out both" }}
      >
        <div
          className={`flex items-center gap-2.5 rounded-2xl border ${theme.homePillBorder} bg-gradient-to-r ${theme.homePillBg} px-3.5 py-2 sm:py-2.5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.6)] backdrop-blur-md max-w-full`}
        >
          <span className="text-lg sm:text-xl shrink-0">{theme.homePillIcon}</span>
          <div className="min-w-0">
            <div
              className={`text-[10.5px] sm:text-[11px] font-black uppercase tracking-[0.1em] leading-tight truncate ${theme.homePillTitleColor}`}
              style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
            >
              {theme.homePillTitle}
            </div>
            {calendarGiftEnabled ? (
              <Link
                href="/calendar-2027"
                className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] sm:text-[12px] font-bold text-cyan-300 hover:text-amber-200 transition whitespace-nowrap"
              >
                <span>🎁 Claim Your 2027 Calendar Gift</span>
                <span>→</span>
              </Link>
            ) : (
              <div className="mt-0.5 text-[11px] sm:text-[11.5px] font-semibold text-slate-200/90 truncate">
                {theme.homePillSubtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onHide}
            title="Hide event overlay on this screen"
            aria-label="Hide event overlay"
            className="ml-1 shrink-0 rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>
    </>
  );
}

export function SiteThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [config, setConfig] = useState<SiteConfig>(() => defaultSiteConfig());
  const [loaded, setLoaded] = useState(false);
  const [hiddenByUser, setHiddenByUser] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/site-config", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfig((prev) => normalizeSiteConfig(data, prev));
    } catch {
      /* keep current config */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onCustomUpdate = (e: Event) => {
      const detail = (e as CustomEvent<Partial<SiteConfig>>).detail;
      if (detail && typeof detail === "object") {
        setConfig((prev) => normalizeSiteConfig({ ...prev, ...detail }, prev));
        setHiddenByUser(false);
      } else {
        void refresh();
      }
    };
    window.addEventListener("fcl-site-config-changed", onCustomUpdate);
    return () => window.removeEventListener("fcl-site-config-changed", onCustomUpdate);
  }, [refresh]);

  const themeId = useMemo(() => resolveEffectiveThemeId(config), [config]);
  const theme = SITE_THEMES[themeId];
  const isActive = themeId !== "none";
  const isHomePage = pathname === "/" || pathname === "/bn";

  const ctxVal = useMemo<SiteThemeContextValue>(
    () => ({
      config,
      themeId,
      theme,
      isActive,
      calendarGiftEnabled: config.calendarGiftEnabled,
      loaded,
      refresh,
    }),
    [config, themeId, theme, isActive, loaded, refresh]
  );

  return (
    <SiteThemeContext.Provider value={ctxVal}>
      {isActive && isHomePage && !hiddenByUser && (
        <HomeThemeOverlay
          theme={theme}
          calendarGiftEnabled={config.calendarGiftEnabled}
          onHide={() => setHiddenByUser(true)}
        />
      )}
      {children}
    </SiteThemeContext.Provider>
  );
}

export default SiteThemeProvider;
