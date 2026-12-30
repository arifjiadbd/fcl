"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NewYearContextValue = {
  enabled: boolean;
  loaded: boolean;
  refresh: () => Promise<void>;
};

const NewYearContext = createContext<NewYearContextValue>({
  enabled: true,
  loaded: false,
  refresh: async () => {},
});

export function useNewYear2027() {
  return useContext(NewYearContext);
}

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
};

function OptimizedFireworksCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = 0;
    let nextBurst = 0;
    const particles: Particle[] = [];
    const palette = ["#fbbf24", "#38bdf8", "#f43f5e", "#34d399", "#fde047", "#e0f2fe"];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const spawnBurst = (forceSide?: "left" | "right" | "top") => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobile = w < 640;
      const side = forceSide ?? (Math.random() < 0.5 ? "left" : "right");
      const cx =
        side === "top"
          ? w * (0.28 + Math.random() * 0.44)
          : side === "left"
          ? w * (isMobile ? 0.14 + Math.random() * 0.22 : 0.08 + Math.random() * 0.24)
          : w * (isMobile ? 0.64 + Math.random() * 0.22 : 0.68 + Math.random() * 0.24);
      const cy = h * (isMobile ? 0.11 + Math.random() * 0.22 : 0.12 + Math.random() * 0.28);
      const count = isMobile ? 22 : 30;
      const baseColor = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = (isMobile ? 0.95 : 1.1) + Math.random() * (isMobile ? 1.9 : 2.4);
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 0.95,
          decay: 0.013 + Math.random() * 0.011,
          color: i % 3 === 0 ? "#ffffff" : baseColor,
          size: (isMobile ? 1.5 : 1.7) + Math.random() * 1.5,
        });
      }
      if (particles.length > 150) particles.splice(0, particles.length - 150);
    };

    // Instant gentle welcome bursts so mobile & desktop visitors see fireworks right away
    spawnBurst("left");
    spawnBurst("right");

    const loop = (ts: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (ts - lastTime < 33) return; // Cap at ~30fps for zero lag
      lastTime = ts;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (ts >= nextBurst) {
        spawnBurst();
        nextBurst = ts + 1500 + Math.random() * 1500;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.03;
        p.vx *= 0.985;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha * 0.78);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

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

function GlossyBalloon({
  width,
  height,
  gradient,
  shadow,
  stringH = 18,
  className = "",
  style = {},
}: {
  width: number;
  height: number;
  gradient: string;
  shadow: string;
  stringH?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`flex flex-col items-center ${className}`}
      style={style}
    >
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
        {/* Subtle glossy highlight */}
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
      {/* Knot */}
      <span
        style={{
          width: 4,
          height: 3,
          marginTop: -1,
          background: "rgba(255,255,255,0.55)",
          borderRadius: "0 0 2px 2px",
        }}
      />
      {/* Delicate string */}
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

const BUNTING_FLAGS = [
  { char: "★", bg: "linear-gradient(180deg, #f59e0b, #fde047)", color: "#09101f" },
  { char: "2", bg: "linear-gradient(180deg, #0284c7, #38bdf8)", color: "#04121f" },
  { char: "0", bg: "linear-gradient(180deg, #e11d48, #fb7185)", color: "#fff" },
  { char: "2", bg: "linear-gradient(180deg, #059669, #34d399)", color: "#04121f" },
  { char: "7", bg: "linear-gradient(180deg, #d97706, #fef08a)", color: "#09101f" },
  { char: "★", bg: "linear-gradient(180deg, #0284c7, #7dd3fc)", color: "#04121f" },
];

const RISING_BALLOONS = [
  { left: "2%", size: 15, delay: "0s", dur: "11s", color: "radial-gradient(circle at 30% 28%, #fef08a, #f59e0b 68%, #92400e)" },
  { left: "91%", size: 16, delay: "2.2s", dur: "12.5s", color: "radial-gradient(circle at 30% 28%, #bae6fd, #06b6d4 68%, #155e75)" },
  { left: "8%", size: 12, delay: "5.2s", dur: "14s", color: "radial-gradient(circle at 30% 28%, #fda4af, #e11d48 68%, #881337)" },
  { left: "86%", size: 13, delay: "7.1s", dur: "13.2s", color: "radial-gradient(circle at 30% 28%, #a7f3d0, #10b981 68%, #065f46)" },
];

function HomeNewYearDecor({ onHide }: { onHide: () => void }) {
  return (
    <>
      <style>{`
        @keyframes fclNyFloat {
          0%, 100% { transform: translateY(0px) rotate(-2.5deg); }
          50% { transform: translateY(-9px) rotate(2.5deg); }
        }
        @keyframes fclNyWave {
          0%, 100% { transform: rotate(-3deg) scale(1); }
          50% { transform: rotate(3deg) scale(1.03); }
        }
        @keyframes fclNySlideInRight {
          from { opacity: 0; transform: translateX(28px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fclNySlideInLeft {
          from { opacity: 0; transform: translateX(-28px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fclNyRise {
          0% { transform: translateY(108vh) translateX(0px) rotate(-4deg); opacity: 0; }
          10% { opacity: 0.72; }
          50% { transform: translateY(48vh) translateX(6px) rotate(4deg); opacity: 0.65; }
          88% { opacity: 0.48; }
          100% { transform: translateY(-12vh) translateX(-4px) rotate(-3deg); opacity: 0; }
        }
      `}</style>

      {/* Optimized subtle fireworks (Mobile + Desktop) */}
      <OptimizedFireworksCanvas />

      {/* Subtle Rising Micro-Balloons along outer left & right screen edges (Phone + PC) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-[34]">
        {RISING_BALLOONS.map((b, idx) => (
          <div
            key={idx}
            style={{
              position: "fixed",
              left: b.left,
              bottom: 0,
              animation: `fclNyRise ${b.dur} linear ${b.delay} infinite`,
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

      {/* Slim Top Center Festive 2027 Bunting Garland (Visible on BOTH Mobile & Desktop right below Navbar!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[56px] sm:top-[60px] z-[37] flex items-start gap-[3px] sm:gap-1"
      >
        {BUNTING_FLAGS.map((flag, i) => (
          <div
            key={i}
            style={{
              animation: `fclNyWave ${3.4 + (i % 3) * 0.45}s ease-in-out ${i * 0.15}s infinite`,
              transformOrigin: "top center",
            }}
          >
            <div
              className="flex items-center justify-center w-[20px] h-[22px] sm:w-[24px] sm:h-[26px] text-[9.5px] sm:text-[11px] font-black shadow-md"
              style={{
                background: flag.bg,
                color: flag.color,
                clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                paddingBottom: 5,
                fontFamily: "var(--font-arena), sans-serif",
                opacity: 0.92,
              }}
            >
              {flag.char}
            </div>
          </div>
        ))}
      </div>

      {/* Left Side Festive Pennant Flag + Balloons (Visible on Mobile too — compact on phone!) */}
      <div
        aria-hidden="true"
        className="flex flex-col items-center gap-1.5 sm:gap-3 pointer-events-none fixed left-1 sm:left-3 top-[60px] sm:top-24 z-[36] opacity-90 sm:opacity-100"
        style={{ animation: "fclNySlideInLeft 0.7s ease-out both" }}
      >
        <div
          style={{
            animation: "fclNyWave 4.2s ease-in-out infinite",
            transformOrigin: "top center",
          }}
        >
          <div
            className="w-[32px] sm:w-[44px] py-1.5 sm:py-2.5 px-0.5 sm:px-1 flex flex-col items-center gap-0.5 sm:gap-1 text-[#09101f] font-black"
            style={{
              paddingBottom: 11,
              background: "linear-gradient(180deg, #b45309 0%, #f59e0b 45%, #fde047 100%)",
              clipPath: "polygon(0 0, 100% 0, 100% 84%, 50% 100%, 0 84%)",
              boxShadow: "0 8px 20px rgba(245,158,11,0.35)",
              border: "1px solid rgba(255,255,255,0.45)",
              letterSpacing: "0.06em",
              fontFamily: "var(--font-arena), sans-serif",
            }}
          >
            <span className="text-[9px] sm:text-[11px] leading-none">✨</span>
            <span className="text-[8px] sm:text-[10px] leading-none">FCL</span>
            <span className="text-[9.5px] sm:text-[12px] leading-none">2027</span>
          </div>
        </div>

        <div className="flex gap-1" style={{ animation: "fclNyFloat 5s ease-in-out infinite" }}>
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
      </div>

      {/* Right Side Festive Happy New Year Flag + Balloons (Visible on Mobile too — compact on phone!) */}
      <div
        aria-hidden="true"
        className="flex flex-col items-center gap-1.5 sm:gap-3 pointer-events-none fixed right-1 sm:right-3 top-[60px] sm:top-24 z-[36] opacity-90 sm:opacity-100"
        style={{ animation: "fclNySlideInRight 0.7s ease-out both" }}
      >
        <div
          style={{
            animation: "fclNyWave 4.6s ease-in-out infinite",
            transformOrigin: "top center",
          }}
        >
          <div
            className="w-[34px] sm:w-[48px] py-1.5 sm:py-2.5 px-0.5 sm:px-1 flex flex-col items-center gap-0.5 text-[#04121f] font-black text-center leading-tight"
            style={{
              paddingBottom: 12,
              background: "linear-gradient(180deg, #0284c7 0%, #06b6d4 52%, #34d399 100%)",
              clipPath: "polygon(0 0, 100% 0, 100% 84%, 50% 100%, 0 84%)",
              boxShadow: "0 8px 20px rgba(6,182,212,0.35)",
              border: "1px solid rgba(255,255,255,0.45)",
              fontFamily: "var(--font-arena), sans-serif",
            }}
          >
            <span className="text-[9px] sm:text-[11px] leading-none">🎆</span>
            <span className="text-[6.8px] sm:text-[9px] leading-none">NEW</span>
            <span className="text-[6.8px] sm:text-[9px] leading-none">YEAR</span>
            <span className="text-[9.5px] sm:text-[12px] leading-none">2027</span>
          </div>
        </div>

        <div className="flex gap-1" style={{ animation: "fclNyFloat 5.4s ease-in-out infinite" }}>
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
      </div>

      {/* Compact Floating New Year 2027 Welcome + Calendar Gift Pill (Bottom-Right on Home) */}
      <div
        className="fixed left-3 right-3 sm:left-auto sm:right-3 bottom-[84px] sm:bottom-5 z-[55] flex justify-center sm:justify-end"
        style={{ animation: "fclNySlideInRight 0.6s ease-out both" }}
      >
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-400/55 bg-gradient-to-r from-[#0a162e]/95 via-[#0f2042]/95 to-[#1a1328]/95 px-3.5 py-2 sm:py-2.5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.6),0_0_20px_rgba(251,191,36,0.24)] backdrop-blur-md max-w-full">
          <span className="text-lg sm:text-xl shrink-0">🎈</span>
          <div className="min-w-0">
            <div
              className="text-[10.5px] sm:text-[11px] font-black uppercase tracking-[0.12em] text-amber-300 leading-tight truncate"
              style={{ fontFamily: "var(--font-arena), sans-serif" }}
            >
              Happy New Year 2027!
            </div>
            <Link
              href="/calendar-2027"
              className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] sm:text-[12px] font-bold text-cyan-300 hover:text-amber-200 transition whitespace-nowrap"
            >
              <span>🎁 Claim Your 2027 Calendar Gift</span>
              <span>→</span>
            </Link>
          </div>
          <button
            type="button"
            onClick={onHide}
            title="Hide New Year effects on this screen"
            aria-label="Hide New Year overlay"
            className="ml-1 shrink-0 rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>
    </>
  );
}

export default function NewYear2027Provider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [enabled, setEnabled] = useState<boolean>(
    process.env.NEXT_PUBLIC_NEW_YEAR_2027 !== "false"
  );
  const [loaded, setLoaded] = useState(false);
  const [hiddenByUser, setHiddenByUser] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/site-config", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data?.newYear2027 === "boolean") {
        setEnabled(data.newYear2027);
      }
    } catch {
      /* keep current state */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onCustomUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ newYear2027?: boolean }>).detail;
      if (typeof detail?.newYear2027 === "boolean") {
        setEnabled(detail.newYear2027);
      } else {
        void refresh();
      }
    };
    window.addEventListener("fcl-site-config-changed", onCustomUpdate);
    return () => window.removeEventListener("fcl-site-config-changed", onCustomUpdate);
  }, [refresh]);

  const isHomePage = pathname === "/" || pathname === "/bn";

  return (
    <NewYearContext.Provider value={{ enabled, loaded, refresh }}>
      {enabled && isHomePage && !hiddenByUser && (
        <HomeNewYearDecor onHide={() => setHiddenByUser(true)} />
      )}
      {children}
    </NewYearContext.Provider>
  );
}
