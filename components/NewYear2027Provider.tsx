"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SITE_THEMES,
  defaultSiteConfig,
  normalizeSiteConfig,
  resolveRenderedTheme,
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
  hasCustomMessage: boolean;
  calendarGiftEnabled: boolean;
  loaded: boolean;
  refresh: () => Promise<void>;
};

const FALLBACK_CONFIG = defaultSiteConfig();
const FALLBACK_RESOLVED = resolveRenderedTheme(FALLBACK_CONFIG);

const SiteThemeContext = createContext<SiteThemeContextValue>({
  config: FALLBACK_CONFIG,
  themeId: FALLBACK_RESOLVED.themeId,
  theme: FALLBACK_RESOLVED.theme,
  isActive: FALLBACK_RESOLVED.themeId !== "none",
  hasCustomMessage: false,
  calendarGiftEnabled: FALLBACK_CONFIG.calendarGiftEnabled,
  loaded: false,
  refresh: async () => {},
});

export function useSiteTheme() {
  return useContext(SiteThemeContext);
}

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
      const count = isMobile ? 20 : 30;
      const baseColor = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = (isMobile ? 0.9 : 1.1) + Math.random() * (isMobile ? 1.8 : 2.4);
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 0.94,
          decay: 0.013 + Math.random() * 0.011,
          color: i % 3 === 0 ? "#ffffff" : baseColor,
          size: (isMobile ? 1.5 : 1.8) + Math.random() * 1.5,
          rot: 0,
          vRot: 0,
          kind: "dot",
        });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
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
      if (ts - lastTime < 33) return;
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
            width: "24%",
            height: "30%",
            borderRadius: "50%",
            background: "rgba(255,255,255,0.52)",
            transform: "rotate(-20deg)",
          }}
        />
      </div>
      <span
        style={{
          width: 4,
          height: 3,
          marginTop: -1,
          background: "rgba(255,255,255,0.65)",
          borderRadius: "0 0 2px 2px",
        }}
      />
      <span
        style={{
          width: 1,
          height: stringH,
          background: "linear-gradient(180deg, rgba(255,255,255,0.65), transparent)",
        }}
      />
    </div>
  );
}

function ShaheedMinarMiniIcon({ className = "w-8 h-8 md:w-12 md:h-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="28" r="14" fill="#dc2626" opacity="0.92" />
      <rect x="6" y="48" width="52" height="5" rx="1.5" fill="#f4f4f5" />
      <path d="M12 48V24h6v24M20 48V18h5v30" stroke="#f4f4f5" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M28 48V10l4-4 4 4v38M28 16h8M28 24h8" stroke="#ffffff" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M39 48V18h5v30M46 48V24h6v24" stroke="#f4f4f5" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

function EidLanternMiniIcon({ className = "w-7 h-10 md:w-11 md:h-15" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 56" fill="none" className={className} aria-hidden="true">
      <line x1="20" y1="0" x2="20" y2="10" stroke="#fde047" strokeWidth="2" />
      <path d="M14 14 Q20 7 26 14 Z" fill="#f59e0b" />
      <rect x="11" y="14" width="18" height="24" rx="5" fill="#065f46" stroke="#fbbf24" strokeWidth="2" />
      <ellipse cx="20" cy="26" rx="4.5" ry="7" fill="#fef08a" opacity="0.92" />
      <path d="M14 38 L26 38 L22 45 L18 45 Z" fill="#d97706" />
      <circle cx="20" cy="49" r="2.2" fill="#fde047" />
    </svg>
  );
}

function TournamentMedallion({ src, glow }: { src: string; glow: string }) {
  return (
    <div
      className="hidden md:flex items-center justify-center rounded-full p-[2.5px] bg-gradient-to-br from-white/80 via-amber-300/80 to-cyan-300/80"
      style={{
        width: 58,
        height: 58,
        boxShadow: `0 0 18px ${glow}, 0 8px 20px rgba(0,0,0,0.45)`,
      }}
    >
      <img
        src={src}
        alt=""
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
        className="h-full w-full rounded-full object-cover object-top bg-slate-900"
      />
    </div>
  );
}

const RISING_BALLOONS = [
  { left: "1.5%", size: 19, delay: "0s", dur: "11.5s", color: "radial-gradient(circle at 30% 28%, #fef08a, #f59e0b 68%, #92400e)" },
  { left: "91%", size: 20, delay: "2.2s", dur: "12.8s", color: "radial-gradient(circle at 30% 28%, #bae6fd, #06b6d4 68%, #155e75)" },
  { left: "6%", size: 15, delay: "5.4s", dur: "14.2s", color: "radial-gradient(circle at 30% 28%, #fda4af, #e11d48 68%, #881337)" },
  { left: "87%", size: 16, delay: "7.2s", dur: "13.4s", color: "radial-gradient(circle at 30% 28%, #a7f3d0, #10b981 68%, #065f46)" },
];

function HomeThemeOverlay({
  theme,
  hasCustomMessage,
  calendarGiftEnabled,
  onHide,
}: {
  theme: SiteThemeDef;
  hasCustomMessage: boolean;
  calendarGiftEnabled: boolean;
  onHide: () => void;
}) {
  const isSolemn = theme.sideDecor === "shaheed_tribute";
  const showcaseImgs = theme.showcaseImages ?? [];

  return (
    <>
      <style>{`
        @keyframes fclEvFloat {
          0%, 100% { transform: translateY(0px) rotate(-2.5deg); }
          50% { transform: translateY(-9px) rotate(2.5deg); }
        }
        @keyframes fclEvWave {
          0%, 100% { transform: rotate(-2.8deg) scale(1); }
          50% { transform: rotate(2.8deg) scale(1.03); }
        }
        @keyframes fclEvNeonPulse {
          0%, 100% { filter: drop-shadow(0 0 10px var(--fcl-neon)) drop-shadow(0 6px 14px rgba(0,0,0,0.45)); }
          50% { filter: drop-shadow(0 0 22px var(--fcl-neon)) drop-shadow(0 0 36px var(--fcl-neon)); }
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
          10% { opacity: 0.66; }
          50% { transform: translateY(48vh) translateX(6px) rotate(4deg); opacity: 0.58; }
          88% { opacity: 0.42; }
          100% { transform: translateY(-12vh) translateX(-4px) rotate(-3deg); opacity: 0; }
        }
        @keyframes fclGiftWiggle {
          0%, 72%, 100% { transform: rotate(0deg) scale(1); }
          78% { transform: rotate(-14deg) scale(1.18); }
          84% { transform: rotate(12deg) scale(1.22); }
          90% { transform: rotate(-8deg) scale(1.14); }
          96% { transform: rotate(5deg) scale(1.06); }
        }
        @keyframes fclGiftGlow {
          0%, 100% { text-shadow: 0 0 4px rgba(103,232,249,0.55); filter: brightness(1); }
          50% { text-shadow: 0 0 12px rgba(251,191,36,0.95), 0 0 22px rgba(103,232,249,0.65); filter: brightness(1.22); }
        }
        @keyframes fclGiftShine {
          0% { transform: translateX(-130%) skewX(-18deg); opacity: 0; }
          12% { opacity: 1; }
          42%, 100% { transform: translateX(240%) skewX(-18deg); opacity: 0; }
        }
        .fcl-gift-cta {
          position: relative;
          overflow: hidden;
          border-radius: 6px;
          animation: fclGiftGlow 2.4s ease-in-out infinite;
        }
        .fcl-gift-cta::after {
          content: "";
          position: absolute;
          top: 0;
          bottom: 0;
          left: 0;
          width: 42%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent);
          animation: fclGiftShine 2.4s ease-in-out infinite;
          pointer-events: none;
        }
        .fcl-gift-icon {
          display: inline-block;
          transform-origin: 50% 78%;
          animation: fclGiftWiggle 2.4s ease-in-out infinite;
        }
        .fcl-gift-arrow {
          display: inline-block;
          animation: fclGiftGlow 2.4s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .fcl-gift-cta, .fcl-gift-cta::after, .fcl-gift-icon, .fcl-gift-arrow {
            animation: none !important;
          }
        }
      `}</style>

      {/* Optimized Theme-Specific Canvas Effect */}
      <ThemeCanvasEffect effect={theme.canvasEffect} colors={theme.particleColors} />

      {/* Illuminated Vertical Neon Edge Light Strands on PC (Subtle Stadium Glow Frame) */}
      {!isSolemn && (
        <div aria-hidden="true" className="hidden lg:block pointer-events-none fixed inset-0 z-[34]">
          <div
            className="fixed left-0 top-20 bottom-16 w-[3px] opacity-80"
            style={{
              backgroundImage: theme.neonEdgeGrad,
              boxShadow: `0 0 16px ${theme.neonGlowLeft}`,
            }}
          />
          <div
            className="fixed right-0 top-20 bottom-16 w-[3px] opacity-80"
            style={{
              backgroundImage: theme.neonEdgeGrad,
              boxShadow: `0 0 16px ${theme.neonGlowRight}`,
            }}
          />
        </div>
      )}

      {/* Rising Edge Balloons ONLY for Festive New Year (kept softly behind hero focus on edges) */}
      {theme.sideDecor === "balloons_flags" && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-[15]">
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
                shadow="0 0 12px rgba(251,191,36,0.45)"
                stringH={16}
                className="md:scale-150"
              />
            </div>
          ))}
        </div>
      )}

      {/* Top Center Neon-Lit Bunting Garland
          - Mobile: slim (17x18px) tucked tightly at top-[54px] so it NEVER touches Hero badge!
          - PC: bigger, brighter & neon-glowing focal bunting (28-32px)! */}
      {theme.buntingFlags.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[54px] md:top-[60px] z-[37] flex items-start gap-[2.5px] md:gap-1.5"
          style={
            {
              "--fcl-neon": theme.neonGlowLeft,
              animation: isSolemn ? undefined : "fclEvNeonPulse 3.6s ease-in-out infinite",
            } as React.CSSProperties
          }
        >
          {theme.buntingFlags.map((flag, i) => (
            <div
              key={i}
              style={{
                animation: `fclEvWave ${3.2 + (i % 3) * 0.45}s ease-in-out ${i * 0.14}s infinite`,
                transformOrigin: "top center",
              }}
            >
              <div
                className="flex items-center justify-center w-[17px] h-[18px] sm:w-[20px] sm:h-[22px] md:w-[28px] md:h-[30px] lg:w-[32px] lg:h-[34px] text-[8.5px] sm:text-[10px] md:text-[13px] lg:text-[14px] font-black shadow-lg"
                style={{
                  backgroundImage: flag.bg,
                  color: flag.fg,
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                  paddingBottom: 5,
                  fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
                  opacity: 0.96,
                }}
              >
                {flag.char}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LEFT SIDE FLAG + NEON FOCAL ORNAMENT
          - Mobile (< md): raised to bottom-[300px] so flags/balloons sit higher in the empty side space beside the MAIN MENU panel, ~25% bigger (44-50px)
          - PC (md+): top-[104px]/[112px], BIGGER (82-104px) with Neon Glow Halo! */}
      {theme.leftFlag.lines.length > 0 && (
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-1.5 md:gap-4 pointer-events-none fixed left-0.5 md:left-3 lg:left-4 bottom-[300px] md:bottom-auto md:top-[96px] lg:top-[104px] z-[36] opacity-85 md:opacity-100"
          style={{ animation: "fclEvSlideInLeft 0.7s ease-out both" }}
        >
          <div
            style={
              {
                "--fcl-neon": theme.neonGlowLeft,
                animation: isSolemn
                  ? undefined
                  : "fclEvWave 4.2s ease-in-out infinite, fclEvNeonPulse 3.2s ease-in-out infinite",
                transformOrigin: "top center",
              } as React.CSSProperties
            }
          >
            <div
              className="w-[44px] sm:w-[50px] md:w-[82px] lg:w-[98px] xl:w-[104px] py-1.5 md:py-3.5 px-0.5 md:px-1.5 flex flex-col items-center gap-0.5 md:gap-1 font-black text-center leading-tight"
              style={{
                paddingBottom: 15,
                backgroundImage: theme.leftFlag.bg,
                color: theme.leftFlag.fg,
                clipPath: "polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)",
                boxShadow: theme.leftFlag.shadow,
                border: "1.5px solid rgba(255,255,255,0.55)",
                fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
              }}
            >
              <span className="text-[12px] md:text-[22px] lg:text-[26px] leading-none">
                {theme.leftFlag.icon}
              </span>
              {theme.leftFlag.lines.map((ln, idx) => (
                <span
                  key={idx}
                  className="text-[9.5px] md:text-[14px] lg:text-[16px] tracking-[0.04em] leading-tight break-words max-w-full"
                >
                  {ln}
                </span>
              ))}
            </div>
          </div>

          {theme.sideDecor === "balloons_flags" && (
            <div
              className="flex gap-1 md:gap-2.5 md:mt-1"
              style={{ animation: "fclEvFloat 4.8s ease-in-out infinite" }}
            >
              <GlossyBalloon
                width={23}
                height={29}
                gradient="radial-gradient(circle at 32% 28%, #fef08a, #f59e0b 65%, #92400e)"
                shadow={`0 0 18px ${theme.neonGlowLeft}, 0 6px 14px rgba(245,158,11,0.45)`}
                stringH={12}
                className="md:scale-[2.05] md:origin-top"
              />
              <GlossyBalloon
                width={21}
                height={27}
                gradient="radial-gradient(circle at 32% 28%, #bae6fd, #06b6d4 65%, #155e75)"
                shadow={`0 0 18px ${theme.neonGlowRight}, 0 6px 14px rgba(6,182,212,0.45)`}
                stringH={10}
                className="mt-2 md:mt-4 md:scale-[1.95] md:origin-top"
              />
            </div>
          )}

          {theme.sideDecor === "shaheed_tribute" && (
            <div
              className="rounded-xl bg-zinc-950/85 border border-red-500/45 p-1.5 md:p-2.5 shadow-xl"
              style={{ boxShadow: `0 0 16px ${theme.neonGlowLeft}` }}
            >
              <ShaheedMinarMiniIcon />
            </div>
          )}

          {theme.sideDecor === "eid_lanterns" && (
            <div
              style={
                {
                  "--fcl-neon": theme.neonGlowRight,
                  animation: "fclEvFloat 4.6s ease-in-out infinite, fclEvNeonPulse 3.4s ease-in-out infinite",
                } as React.CSSProperties
              }
            >
              <EidLanternMiniIcon />
            </div>
          )}

          {/* Optional Tournament Photo Medallion #1 on PC (clean, zero clutter) */}
          {theme.sideDecor === "trophy_pennants" && showcaseImgs[0] && (
            <div style={{ animation: "fclEvFloat 5s ease-in-out infinite" }}>
              <TournamentMedallion src={showcaseImgs[0]} glow={theme.neonGlowLeft} />
            </div>
          )}
        </div>
      )}

      {/* RIGHT SIDE FLAG + NEON FOCAL ORNAMENT
          - Mobile (< md): raised to bottom-[300px] so flags/balloons sit higher in the empty side space beside the MAIN MENU panel, ~25% bigger (46-52px)
          - PC (md+): top-[104px]/[112px], BIGGER (84-106px) with Neon Glow Halo! */}
      {theme.rightFlag.lines.length > 0 && (
        <div
          aria-hidden="true"
          className="flex flex-col items-center gap-1.5 md:gap-4 pointer-events-none fixed right-0.5 md:right-3 lg:right-4 bottom-[300px] md:bottom-auto md:top-[96px] lg:top-[104px] z-[36] opacity-85 md:opacity-100"
          style={{ animation: "fclEvSlideInRight 0.7s ease-out both" }}
        >
          <div
            style={
              {
                "--fcl-neon": theme.neonGlowRight,
                animation: isSolemn
                  ? undefined
                  : "fclEvWave 4.6s ease-in-out infinite, fclEvNeonPulse 3.4s ease-in-out 0.5s infinite",
                transformOrigin: "top center",
              } as React.CSSProperties
            }
          >
            <div
              className="w-[46px] sm:w-[52px] md:w-[84px] lg:w-[100px] xl:w-[106px] py-1.5 md:py-3.5 px-0.5 md:px-1.5 flex flex-col items-center gap-0.5 md:gap-1 font-black text-center leading-tight"
              style={{
                paddingBottom: 15,
                backgroundImage: theme.rightFlag.bg,
                color: theme.rightFlag.fg,
                clipPath: "polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)",
                boxShadow: theme.rightFlag.shadow,
                border: "1.5px solid rgba(255,255,255,0.55)",
                fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
              }}
            >
              <span className="text-[12px] md:text-[22px] lg:text-[26px] leading-none">
                {theme.rightFlag.icon}
              </span>
              {theme.rightFlag.lines.map((ln, idx) => (
                <span
                  key={idx}
                  className="text-[9px] md:text-[13.5px] lg:text-[15.5px] tracking-[0.04em] leading-tight break-words max-w-full"
                >
                  {ln}
                </span>
              ))}
            </div>
          </div>

          {theme.sideDecor === "balloons_flags" && (
            <div
              className="flex gap-1 md:gap-2.5 md:mt-1"
              style={{ animation: "fclEvFloat 5.2s ease-in-out infinite" }}
            >
              <GlossyBalloon
                width={21}
                height={27}
                gradient="radial-gradient(circle at 32% 28%, #fda4af, #e11d48 65%, #881337)"
                shadow="0 0 18px rgba(244,63,94,0.72), 0 6px 14px rgba(225,29,72,0.45)"
                stringH={10}
                className="mt-1.5 md:mt-3.5 md:scale-[1.95] md:origin-top"
              />
              <GlossyBalloon
                width={23}
                height={29}
                gradient="radial-gradient(circle at 32% 28%, #fef08a, #eab308 65%, #854d0e)"
                shadow={`0 0 18px ${theme.neonGlowLeft}, 0 6px 14px rgba(234,179,8,0.45)`}
                stringH={12}
                className="md:scale-[2.05] md:origin-top"
              />
            </div>
          )}

          {theme.sideDecor === "eid_lanterns" && (
            <div
              style={
                {
                  "--fcl-neon": theme.neonGlowLeft,
                  animation: "fclEvFloat 5.2s ease-in-out 0.4s infinite, fclEvNeonPulse 3.6s ease-in-out infinite",
                } as React.CSSProperties
              }
            >
              <EidLanternMiniIcon />
            </div>
          )}

          {/* Optional Tournament Photo Medallion #2 on PC (clean, zero clutter) */}
          {theme.sideDecor === "trophy_pennants" && showcaseImgs[1] && (
            <div style={{ animation: "fclEvFloat 5.4s ease-in-out 0.3s infinite" }}>
              <TournamentMedallion src={showcaseImgs[1]} glow={theme.neonGlowRight} />
            </div>
          )}
        </div>
      )}

      {/* Floating Greeting / Custom Message / Tournament Pill
          - Mobile (<761px): unchanged compact card in top hero-right space
          - Desktop (>760px): lower-middle right, cleanly below right flag/balloons and slightly above bottom edge */}
      <div
        className="fixed right-2 top-[74px] z-[55] w-[min(116px,30vw)] min-[761px]:top-auto min-[761px]:right-4 lg:right-5 min-[761px]:bottom-[clamp(76px,15vh,148px)] min-[761px]:w-auto"
        style={{ animation: "fclEvSlideInRight 0.6s ease-out both" }}
      >
        <div
          className={`relative flex items-center gap-1.5 min-[761px]:gap-2.5 rounded-2xl border ${theme.homePillBorder} bg-gradient-to-r ${theme.homePillBg} px-1.5 py-1.5 pr-4 min-[761px]:px-3.5 min-[761px]:py-2.5 min-[761px]:pr-8 text-white backdrop-blur-md max-w-[440px]`}
          style={{
            boxShadow: `0 14px 34px rgba(0,0,0,0.62), 0 0 22px ${theme.neonGlowLeft}`,
          }}
        >
          {/* Tournament Mini Photo Stack OR Default Theme Icon */}
          {showcaseImgs.length > 0 ? (
            <div className="hidden min-[761px]:flex items-center -space-x-2 shrink-0">
              {showcaseImgs.slice(0, 3).map((imgUrl, idx) => (
                <img
                  key={idx}
                  src={imgUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-full object-cover object-top border-2 border-amber-300/80 bg-slate-900 shadow"
                />
              ))}
            </div>
          ) : (
            <span className="hidden min-[761px]:block text-xl shrink-0">{theme.homePillIcon}</span>
          )}

          <div className="min-w-0">
            <div
              className={`text-[8.5px] min-[761px]:text-[11.5px] font-black uppercase whitespace-nowrap tracking-[0.06em] min-[761px]:tracking-[0.08em] leading-tight min-[761px]:truncate ${theme.homePillTitleColor}`}
              style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
            >
              {theme.id === "new_year_2027" && !hasCustomMessage ? "🎆 Happy 2027!" : theme.homePillTitle}
            </div>

            {/* If custom message OR Tournament tagline is set, ALWAYS show it clearly! */}
            {(hasCustomMessage || theme.id === "fcl_special" || !calendarGiftEnabled) && (
              <div className="mt-0.5 text-[10px] min-[761px]:text-[12px] font-semibold text-slate-100/95 leading-snug line-clamp-2">
                {theme.homePillSubtitle}
              </div>
            )}

            {/* Calendar Gift CTA (shown nicely underneath if enabled) */}
            {calendarGiftEnabled && (
              <Link
                href="/calendar-2027"
                className="fcl-gift-cta mt-0.5 inline-flex items-center gap-1 px-0.5 py-1 text-[8.5px] whitespace-nowrap min-[761px]:text-[11.5px] font-bold leading-tight text-cyan-300 hover:text-amber-200 transition min-[761px]:whitespace-nowrap"
              >
                <span className="fcl-gift-icon">🎁</span>
                <span>Take Your Gift</span>
                <span className="fcl-gift-arrow">→</span>
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={onHide}
            title="Hide event overlay on this screen"
            aria-label="Hide event overlay"
            className="absolute right-1 top-1 shrink-0 rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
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

  const resolved = useMemo(() => resolveRenderedTheme(config), [config]);
  const isActive = resolved.themeId !== "none";
  const isHomePage = pathname === "/" || pathname === "/bn";

  const ctxVal = useMemo<SiteThemeContextValue>(
    () => ({
      config,
      themeId: resolved.themeId,
      theme: resolved.theme,
      isActive,
      hasCustomMessage: resolved.hasCustomMessage,
      calendarGiftEnabled: config.calendarGiftEnabled,
      loaded,
      refresh,
    }),
    [config, resolved, isActive, loaded, refresh]
  );

  return (
    <SiteThemeContext.Provider value={ctxVal}>
      {isActive && isHomePage && !hiddenByUser && (
        <HomeThemeOverlay
          theme={resolved.theme}
          hasCustomMessage={resolved.hasCustomMessage}
          calendarGiftEnabled={config.calendarGiftEnabled}
          onHide={() => setHiddenByUser(true)}
        />
      )}
      {children}
    </SiteThemeContext.Provider>
  );
}

export default SiteThemeProvider;
