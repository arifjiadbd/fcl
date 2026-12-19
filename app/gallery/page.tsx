"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";

/* ================================================================
   TYPES
================================================================ */

interface Player {
  id?: number;
  name: string;
  nickName?: string;
  role: string;
  photo?: string;
  photoUrl?: string;
}

const FALLBACK_PHOTO = "/FCL Cricket Avatar Placeholder.jpg";

/* ================================================================
   THEME DETECTION
   Compatible with FCL Home Page
================================================================ */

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

      if (dt === "dark" || dt === "light") {
        return dt === "dark";
      }

      const cls = `${h.className} ${b.className}`.toLowerCase();

      if (/\blight\b/.test(cls)) return false;
      if (/\bdark\b/.test(cls)) return true;

      const scheme = h.style.colorScheme;

      if (scheme === "light" || scheme === "dark") {
        return scheme === "dark";
      }

      try {
        const saved = localStorage.getItem("theme");

        if (saved === "light" || saved === "dark") {
          return saved === "dark";
        }
      } catch {}

      return window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
    };

    const update = () => setIsDark(read());

    update();

    const observer = new MutationObserver(update);

    const options = {
      attributes: true,
      attributeFilter: [
        "class",
        "data-theme",
        "data-mode",
        "style",
      ],
    };

    observer.observe(document.documentElement, options);
    observer.observe(document.body, options);

    window.addEventListener("storage", update);

    const media = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    media.addEventListener("change", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", update);
      media.removeEventListener("change", update);
    };
  }, []);

  return isDark;
}

/* ================================================================
   PHOTO PATH HELPER
================================================================ */

function getPhotoPath(player: Player) {
  const raw = (player.photo || player.photoUrl || "").trim();

  if (!raw || raw === "—") {
    return FALLBACK_PHOTO;
  }

  if (
    raw.startsWith("/") ||
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:")
  ) {
    return raw;
  }

  const encoded = raw
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return `/players/${encoded}`;
}

/* ================================================================
   LOADING SKELETON
================================================================ */

function GallerySkeleton() {
  return (
    <div className="gallery-photo-grid grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:gap-6">
      {Array.from({ length: 15 }).map((_, index) => (
        <div
          key={index}
          className="gallery-skeleton overflow-hidden rounded-[22px] border"
        >
          <div className="gallery-skeleton-image aspect-square w-full animate-pulse" />

          <div className="space-y-3 p-3.5">
            <div className="gallery-skeleton-line h-3 w-4/5 animate-pulse rounded-full" />

            <div className="gallery-skeleton-line h-2 w-2/3 animate-pulse rounded-full" />

            <div className="gallery-skeleton-line mt-4 h-9 w-full animate-pulse rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ================================================================
   PLAYER PHOTO CARD
================================================================ */

interface PhotoCardProps {
  player: Player;
  index: number;
  onDownload: (
    photoPath: string,
    playerName: string,
    mode: "normal" | "hd"
  ) => Promise<void>;
  downloading: string | null;
}

function PhotoCard({
  player,
  index,
  onDownload,
  downloading,
}: PhotoCardProps) {
  const photoPath = getPhotoPath(player);

  const [imageLoaded, setImageLoaded] = useState(false);

  const [imageError, setImageError] = useState(false);

  const isDownloadingNormal = downloading === `normal-${player.name}-${index}`;
  const isDownloadingHd = downloading === `hd-${player.name}-${index}`;

  return (
    <article
      className="gallery-card group relative flex flex-col overflow-hidden rounded-[22px] border transition-all duration-500 hover:-translate-y-2"
      style={
        {
          "--card-delay": `${Math.min(index, 15) * 45}ms`,
        } as React.CSSProperties
      }
    >
      {/* Top Accent Line */}

      <div className="absolute inset-x-0 top-0 z-20 h-[2px] bg-gradient-to-r from-transparent via-[#1877F2] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      {/* Photo */}

      <div className="gallery-image-bg relative aspect-square w-full overflow-hidden">
        {!imageLoaded && (
          <div className="gallery-image-placeholder absolute inset-0 animate-pulse" />
        )}

        <img
          src={imageError ? FALLBACK_PHOTO : photoPath}
          alt={`${player.name} FCL Player`}
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            if (!imageError) {
              setImageError(true);
              setImageLoaded(false);
            } else {
              setImageLoaded(true);
            }
          }}
          className={`gallery-portrait h-full w-full object-contain object-center transition-opacity duration-500 ease-out ${
            imageLoaded ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Image Gradient */}

        <div className="gallery-photo-overlay pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020617]/60 via-transparent to-transparent opacity-50 transition-opacity duration-500 group-hover:opacity-80" />

        {/* FCL Badge */}

        <div className="absolute left-2.5 top-2.5 z-10">
          <span className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-[#020617]/65 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-white backdrop-blur-md sm:text-[9px]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.9)]" />
            FCL PLAYER
          </span>
        </div>

        {/* HD Badge */}

        <div className="absolute right-2.5 top-2.5 z-10">
          <span className="rounded-lg border border-blue-400/30 bg-[#1877F2]/80 px-2 py-1 text-[8px] font-black tracking-wide text-white backdrop-blur-md">
            HD
          </span>
        </div>

        {/* Bottom Image Text */}

        <div className="absolute bottom-3 left-3 right-3 z-10 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/90">
            Official FCL Gallery
          </span>
        </div>
      </div>

      {/* Card Details */}

      <div className="gallery-card-details relative flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div className="min-w-0">
          <h3
            className="gallery-player-name gallery-heading text-[13px] font-black tracking-tight transition-colors duration-300 group-hover:text-[#1877F2] sm:text-[15px]"
            title={player.name}
          >
            {player.name}
          </h3>

          <p className="gallery-player-meta gallery-muted mt-1 text-[10px] font-medium sm:text-[11px]">
            {player.nickName
              ? `@${player.nickName}`
              : player.role || "FCL Player"}
          </p>
        </div>

        {/* Download Buttons: Normal & HD */}
        <div className="gallery-actions mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isDownloadingNormal || isDownloadingHd}
            onClick={() =>
              onDownload(photoPath, `${player.name}-${index}`, "normal")
            }
            className="gallery-download relative flex items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] font-black transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-60"
          >
            <span>{isDownloadingNormal ? "⏳" : "📥"}</span>
            <span>{isDownloadingNormal ? "..." : "Normal"}</span>
          </button>

          <button
            type="button"
            disabled={isDownloadingNormal || isDownloadingHd}
            onClick={() =>
              onDownload(photoPath, `${player.name}-${index}`, "hd")
            }
            className="gallery-download-hd relative flex items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[10px] font-black text-white transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-60 bg-blue-600 hover:bg-blue-700 border-blue-500"
          >
            <span>{isDownloadingHd ? "⏳" : "🌟"}</span>
            <span>{isDownloadingHd ? "..." : "HD"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

/* ================================================================
   MAIN PAGE
================================================================ */

export default function PhotoGalleryPage() {
  const isDark = useIsDark();

  const [players, setPlayers] = useState<Player[]>([]);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");

  const [sortBy, setSortBy] = useState<"default" | "az" | "za">("default");

  const [downloading, setDownloading] = useState<string | null>(
    null
  );

  const [error, setError] = useState(false);

  /* ================================================================
     FETCH PLAYERS
  ================================================================ */

  useEffect(() => {
    const controller = new AbortController();

    const loadPlayers = async () => {
      try {
        setLoading(true);
        setError(false);

        const response = await fetch("/api/fcl-data", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Failed to load gallery data");
        }

        const data = await response.json();

        let list: Player[] = [];

        if (data.players && Array.isArray(data.players)) {
          list = data.players;
        } else if (Array.isArray(data)) {
          list = data;
        }

        const withPhotos = list
          .map((player) => ({
            ...player,
            name: (player.name || player.nickName || "FCL Player").trim(),
          }))
          .filter((player) => {
            const raw = player.photo || player.photoUrl;

            return (
              typeof raw === "string" &&
              raw.trim() !== "" &&
              raw.trim() !== "—" &&
              raw.trim() !== FALLBACK_PHOTO
            );
          });

        setPlayers(withPhotos);
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        console.error("Gallery loading error:", err);
        setError(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadPlayers();

    return () => controller.abort();
  }, []);

  /* ================================================================
     SEARCH & SORT FILTER
  ================================================================ */

  const filteredPlayers = useMemo(() => {
    const query = search.trim().toLowerCase();

    let result = players.filter((player) => {
      const name = player.name?.toLowerCase() || "";

      const nickname =
        player.nickName?.toLowerCase() || "";

      const role = player.role?.toLowerCase() || "";

      return (
        !query ||
        name.includes(query) ||
        nickname.includes(query) ||
        role.includes(query)
      );
    });

    if (sortBy === "az") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "za") {
      result.sort((a, b) => b.name.localeCompare(a.name));
    }

    return result;
  }, [players, search, sortBy]);

  /* ================================================================
     DOWNLOAD IMAGE (NORMAL & AUTO HD UPSCALE)
  ================================================================ */

  const handleDownload = useCallback(
    async (photoPath: string, playerName: string, mode: "normal" | "hd") => {
      setDownloading(`${mode}-${playerName}`);

      let objectUrl: string | null = null;

      try {
        const response = await fetch(photoPath);

        if (!response.ok) {
          throw new Error("Image download failed");
        }

        const blob = await response.blob();

        const safeName = playerName
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "-")
          .replace(/-+/g, "-");

        const link = document.createElement("a");

        if (mode === "normal") {
          objectUrl = window.URL.createObjectURL(blob);
          link.href = objectUrl;
          link.download = `FCL-Player-${safeName}.png`;
        } else {
          const img = document.createElement("img");
          const imageUrl = window.URL.createObjectURL(blob);

          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = imageUrl;
          });

          const scale = 3;
          const canvas = document.createElement("canvas");
          canvas.width = (img.naturalWidth || 400) * scale;
          canvas.height = (img.naturalHeight || 400) * scale;

          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas context failed");

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const hdBlob = await new Promise<Blob>((resolve) => {
            canvas.toBlob((b) => resolve(b as Blob), "image/png", 1.0);
          });

          objectUrl = window.URL.createObjectURL(hdBlob);
          link.href = objectUrl;
          link.download = `FCL-Player-HD-${safeName}.png`;
          window.URL.revokeObjectURL(imageUrl);
        }

        document.body.appendChild(link);

        link.click();

        document.body.removeChild(link);
      } catch (err) {
        console.error("Download error:", err);

        window.open(
          photoPath,
          "_blank",
          "noopener,noreferrer"
        );
      } finally {
        if (objectUrl) {
          const url = objectUrl;

          window.setTimeout(() => {
            window.URL.revokeObjectURL(url);
          }, 1000);
        }

        setDownloading(null);
      }
    },
    []
  );

  /* ================================================================
     PAGE
  ================================================================ */

  return (
    <div
      className={`gallery-root ${
        isDark ? "gallery-dark" : "gallery-light"
      } min-h-screen pb-28 font-sans transition-colors duration-300 sm:pb-20`}
    >
      {/* ============================================================
          GLOBAL STYLES
      ============================================================ */}

      <style jsx global>{`

        .gallery-root {
          --gallery-bg: #ffffff;
          --gallery-bg-alt: #f1f5f9;

          --gallery-card: #ffffff;
          --gallery-card-alt: #f8fafc;

          --gallery-heading: #0f172a;
          --gallery-text: #475569;
          --gallery-muted: #64748b;

          --gallery-border: #e2e8f0;

          --gallery-blue: #1877F2;
          --gallery-blue-light: #1d4ed8;

          --gallery-amber: #b45309;

          --gallery-input: #ffffff;

          --gallery-image-bg: #e2e8f0;

          --gallery-shadow:
            0 8px 30px rgba(15, 23, 42, 0.06);

          --gallery-hover-shadow:
            0 20px 50px rgba(24, 119, 242, 0.16);

          background: var(--gallery-bg);

          color: var(--gallery-heading);

          transition:
            background 0.3s ease,
            color 0.3s ease;
        }

        .gallery-root.gallery-dark {
          --gallery-bg: #020617;
          --gallery-bg-alt: #02050b;

          --gallery-card: #0f172a;
          --gallery-card-alt: #0b1220;

          --gallery-heading: #ffffff;
          --gallery-text: #94a3b8;
          --gallery-muted: #94a3b8;

          --gallery-border: #172033;

          --gallery-blue: #1877F2;
          --gallery-blue-light: #60a5fa;

          --gallery-amber: #f59e0b;

          --gallery-input: #0b1220;

          --gallery-image-bg: #081020;

          --gallery-shadow:
            0 10px 35px rgba(0, 0, 0, 0.18);

          --gallery-hover-shadow:
            0 25px 60px rgba(24, 119, 242, 0.18);
        }

        .gallery-heading {
          color: var(--gallery-heading);
        }

        .gallery-text {
          color: var(--gallery-text);
        }

        .gallery-muted {
          color: var(--gallery-muted);
        }

        .gallery-blue {
          color: var(--gallery-blue-light);
        }

        .gallery-amber {
          color: var(--gallery-amber);
        }

        .gallery-hero {
          background: var(--gallery-bg-alt);
          border-color: var(--gallery-border);
          padding-top: 2rem; /* মোবাইলে হেডারের নিচে নিরাপদ স্পেস */
        }

        @media (min-width: 640px) {
          .gallery-hero {
            padding-top: 3rem;
          }
        }

        .gallery-grid {
          background-image:
            linear-gradient(
              to right,
              rgba(100, 116, 139, 0.08) 1px,
              transparent 1px
            ),
            linear-gradient(
              to bottom,
              rgba(100, 116, 139, 0.08) 1px,
              transparent 1px
            );

          background-size: 45px 45px;

          mask-image:
            radial-gradient(
              ellipse 75% 85% at 50% 30%,
              black 25%,
              transparent 95%
            );
        }

        .gallery-dark .gallery-grid {
          background-image:
            linear-gradient(
              to right,
              rgba(148, 163, 184, 0.045) 1px,
              transparent 1px
            ),
            linear-gradient(
              to bottom,
              rgba(148, 163, 184, 0.045) 1px,
              transparent 1px
            );
        }

        .gallery-gradient-text {
          background:
            linear-gradient(
              90deg,
              #1d4ed8,
              #1877F2,
              #7c3aed,
              #1d4ed8
            );

          background-size: 250% auto;

          -webkit-background-clip: text;
          background-clip: text;

          -webkit-text-fill-color: transparent;

          animation:
            galleryGradient 6s ease infinite;
        }

        .gallery-dark .gallery-gradient-text {
          background:
            linear-gradient(
              90deg,
              #60a5fa,
              #22d3ee,
              #a78bfa,
              #60a5fa
            );

          background-size: 250% auto;

          -webkit-background-clip: text;
          background-clip: text;
        }

        @keyframes galleryGradient {
          0%, 100% {
            background-position: 0% 50%;
          }

          50% {
            background-position: 100% 50%;
          }
        }

        @keyframes galleryFloat {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }

          50% {
            transform: translate(20px, -20px) scale(1.08);
          }
        }

        .gallery-orb {
          animation:
            galleryFloat 10s ease-in-out infinite;
        }

        .gallery-orb-delay {
          animation-delay: -5s;
        }

        .gallery-search, .gallery-select {
          background: var(--gallery-input);
          color: var(--gallery-heading);
          border-color: var(--gallery-border);
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
          transition: border-color 0.3s ease, box-shadow 0.3s ease, background 0.3s ease;
        }

        .gallery-search::placeholder {
          color: var(--gallery-muted);
          opacity: 0.75;
        }

        .gallery-search:focus, .gallery-select:focus {
          border-color: #1877F2;
          box-shadow:
            0 0 0 4px rgba(24, 119, 242, 0.10),
            0 8px 30px rgba(24, 119, 242, 0.08);
          outline: none;
        }

        .gallery-stat {
          background: var(--gallery-card);
          border-color: var(--gallery-border);
          box-shadow: var(--gallery-shadow);
        }

        .gallery-card {
          background:
            linear-gradient(
              to bottom,
              var(--gallery-card),
              var(--gallery-card-alt)
            );

          border-color: var(--gallery-border);
          box-shadow: var(--gallery-shadow);
          animation: galleryCardEnter 0.6s ease-out both;
          animation-delay: var(--card-delay);
        }

        .gallery-card:hover {
          border-color: rgba(24, 119, 242, 0.55);
          box-shadow: var(--gallery-hover-shadow);
        }

        @keyframes galleryCardEnter {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .gallery-image-bg {
          background: var(--gallery-image-bg);
        }

        .gallery-image-placeholder {
          background:
            linear-gradient(
              110deg,
              var(--gallery-card-alt) 8%,
              var(--gallery-image-bg) 18%,
              var(--gallery-card-alt) 33%
            );
          background-size: 200% 100%;
          animation: galleryShimmer 1.5s linear infinite;
        }

        @keyframes galleryShimmer {
          to {
            background-position-x: -200%;
          }
        }

        .gallery-download {
          background: rgba(24, 119, 242, 0.09);
          border-color: rgba(24, 119, 242, 0.22);
          color: #1d4ed8;
        }

        .gallery-dark .gallery-download {
          background: rgba(24, 119, 242, 0.13);
          border-color: rgba(96, 165, 250, 0.25);
          color: #93c5fd;
        }

        .gallery-download:hover {
          background: #1877F2;
          border-color: #1877F2;
          color: #ffffff;
          box-shadow: 0 10px 25px rgba(24, 119, 242, 0.25);
        }

        .gallery-skeleton {
          background: var(--gallery-card);
          border-color: var(--gallery-border);
        }

        .gallery-skeleton-image {
          background: var(--gallery-image-bg);
        }

        .gallery-skeleton-line {
          background: var(--gallery-border);
        }

        .gallery-empty {
          background: var(--gallery-card);
          border-color: var(--gallery-border);
          box-shadow: var(--gallery-shadow);
        }

        @media (prefers-reduced-motion: reduce) {
          .gallery-root *,
          .gallery-root *::before,
          .gallery-root *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }


        /* FCL Stadium / Photo Studio — scoped visual layer */
        .gallery-root {
          --gallery-bg:#f0f6fc; --gallery-bg-alt:#e8f2fa;
          --gallery-card:#fff; --gallery-card-alt:#f3f8ff;
          --gallery-border:#cbdced; --gallery-text:#334155; --gallery-muted:#52647c;
          --studio-panel:linear-gradient(155deg,#ffffffef,#edf5ffeb);
          --studio-green:#047857; --studio-lime:#4d7c0f;
          --studio-border:#b6cde6; --studio-shadow:0 8px 24px #234d8120;
          position:relative; isolation:isolate;
          background:radial-gradient(ellipse at 50% 0%,#dbeafe 0,transparent 65%),var(--gallery-bg);
        }
        .gallery-root.gallery-dark {
          --gallery-bg:#020617; --gallery-bg-alt:#071329;
          --gallery-card:#101d39; --gallery-card-alt:#09162c;
          --gallery-border:#274167; --gallery-text:#dbeafe; --gallery-muted:#b4c3db;
          --gallery-input:#0b1931; --gallery-image-bg:#08142a;
          --studio-panel:linear-gradient(155deg,rgba(17,35,68,.96),rgba(6,16,35,.98));
          --studio-green:#4ade80; --studio-lime:#a3e635;
          --studio-border:#315180; --studio-shadow:0 12px 32px #0005,inset 0 1px 0 #ffffff10;
          background:radial-gradient(ellipse at 50% 0%,#10254b 0,transparent 65%),var(--gallery-bg);
        }
        .gallery-root .gallery-hero {
          isolation:isolate; padding-top:64px; border-color:var(--studio-border);
          background:linear-gradient(90deg,rgba(239,247,255,.94),rgba(239,247,255,.69)),linear-gradient(0deg,#f0f6fc,transparent 65%),url('/fcl-header-stadium.webp') center 42% / cover no-repeat;
        }
        .gallery-root.gallery-dark .gallery-hero {
          background:linear-gradient(90deg,rgba(2,6,23,.88),rgba(5,19,42,.35)),linear-gradient(0deg,#071329,transparent 65%),url('/fcl-header-stadium.webp') center 42% / cover no-repeat;
        }
        .gallery-root .gallery-hero::before {
          content:''; position:absolute; inset:0; pointer-events:none; z-index:-1;
          background:radial-gradient(ellipse at 86% 0%,#60a5fa42,transparent 38%),radial-gradient(ellipse at 12% 0%,#34d39930,transparent 36%);
          animation:galleryStudioLight 8s ease-in-out infinite alternate;
        }
        @keyframes galleryStudioLight { from {opacity:.45} to {opacity:1} }
        .gallery-root .gallery-hero-inner,.gallery-root .gallery-main {width:100%;max-width:1800px;padding-left:clamp(12px,2.4vw,42px);padding-right:clamp(12px,2.4vw,42px);}
        .gallery-root .gallery-hero-inner {padding-top:18px;padding-bottom:24px;}
        .gallery-root .gallery-hero-badge {margin-bottom:12px;background:#fff;border-color:#93b7ea;}
        .gallery-root.gallery-dark .gallery-hero-badge {background:#071329f2;border-color:#60a5fa80;}
        .gallery-root .gallery-hero-badge .gallery-blue {font-size:11px;color:#1d4ed8;letter-spacing:.13em;}
        .gallery-root.gallery-dark .gallery-hero-badge .gallery-blue {color:#e0f2fe;}
        .gallery-root .gallery-hero h1 {font-size:clamp(32px,4vw,60px);line-height:1.14;}
        .gallery-root .gallery-hero .gallery-gradient-text {background-image:linear-gradient(90deg,var(--studio-green),var(--studio-lime),var(--studio-green));background-size:250% auto;background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none;}
        .gallery-root .gallery-hero p {font-size:15px;line-height:1.65;font-weight:600;margin-top:10px;}
        .gallery-root.gallery-dark .gallery-hero p {color:#f1f5f9;text-shadow:0 2px 8px #000;}
        .gallery-root.gallery-dark .gallery-hero h1 {text-shadow:0 2px 12px #0008;}
        .gallery-root .gallery-hero-features {margin-top:12px;}
        .gallery-root .gallery-hero-features > span {font-size:11px;background:#f8fafcf0;}
        .gallery-root.gallery-dark .gallery-hero-features > span {background:#071329eb;}
        .gallery-root.gallery-dark .gallery-hero-features > span:nth-child(1) {color:#93c5fd;}
        .gallery-root.gallery-dark .gallery-hero-features > span:nth-child(2) {color:#86efac;}
        .gallery-root.gallery-dark .gallery-hero-features > span:nth-child(3) {color:#fde68a;}
        .gallery-root .gallery-main {padding-top:18px;}
        .gallery-root .gallery-toolbar {padding:16px;gap:16px;border:1px solid var(--studio-border);border-radius:20px;background:var(--studio-panel);box-shadow:var(--studio-shadow);margin-bottom:16px;}
        .gallery-root .gallery-toolbar label {font-size:11px;margin-bottom:6px;}
        .gallery-root .gallery-toolbar p {font-size:13px;line-height:1.5;}
        .gallery-root .gallery-search,.gallery-root .gallery-select {font-size:14px;min-height:44px;}
        .gallery-root.gallery-dark .gallery-select {color-scheme:dark;}
        .gallery-root .gallery-search:focus,.gallery-root .gallery-select:focus {border-color:#22c55e;box-shadow:0 0 0 3px #22c55e30;}
        .gallery-root .gallery-stat,.gallery-root .gallery-empty,.gallery-root .gallery-skeleton,.gallery-root .gallery-card {background:var(--studio-panel);border-color:var(--studio-border);box-shadow:var(--studio-shadow);}
        .gallery-root .gallery-stat > span {font-size:13px;}
        .gallery-root .gallery-photo-grid {gap:clamp(10px,1.3vw,22px);}
        .gallery-root .gallery-card {min-width:0;border-radius:19px;animation-fill-mode:backwards;transition:transform .3s,border-color .3s,box-shadow .3s;}
        .gallery-root .gallery-card:hover {border-color:#22c55e99;box-shadow:0 16px 32px #0b476c33,0 0 18px #22c55e20;}
        .gallery-root .gallery-image-bg {isolation:isolate;border-bottom:1px solid var(--studio-border);background:radial-gradient(ellipse at 50% 32%,#ffffff 0,#e2edf9 55%,#c8d9ed 100%);}
        .gallery-root.gallery-dark .gallery-image-bg {background:radial-gradient(ellipse at 50% 32%,#34527b 0,#152b4c 50%,#071329 100%);}
        .gallery-root .gallery-image-bg::before {content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(128deg,#60a5fa30,transparent 40%),linear-gradient(232deg,#34d39924,transparent 45%);}
        .gallery-root .gallery-portrait {position:relative;object-fit:contain;object-position:center;}
        .gallery-root .gallery-photo-overlay {opacity:.22;}
        .gallery-root .gallery-card:hover .gallery-photo-overlay {opacity:.38;}
        .gallery-root .gallery-card-details {padding:13px;gap:4px;}
        .gallery-root .gallery-player-name {font-size:16px;line-height:1.35;overflow-wrap:anywhere;}
        .gallery-root .gallery-player-meta {font-size:12px;line-height:1.45;overflow-wrap:anywhere;}
        .gallery-root .gallery-actions {margin-top:11px;gap:7px;}
        .gallery-root .gallery-download,.gallery-root .gallery-download-hd {min-width:0;min-height:38px;font-size:12px;line-height:1.2;}
        .gallery-root .gallery-download-hd {background:linear-gradient(135deg,#047857,#166534);border-color:#22c55e80;color:#fff;box-shadow:0 4px 12px #16a34a30;}
        .gallery-root .gallery-download-hd:hover:not(:disabled) {background:linear-gradient(135deg,#059669,#15803d);}
        .gallery-root :is(button,a):focus-visible {outline:2px solid #22c55e;outline-offset:3px;}
        @media(max-width:639px) {
          .gallery-root .gallery-hero {padding-top:60px;background-position:center,center,center;}
          .gallery-root .gallery-hero-inner {padding-top:12px;padding-bottom:16px;}
          .gallery-root .gallery-hero h1 {font-size:clamp(29px,7vw,39px);}
          .gallery-root .gallery-hero p {font-size:13px;line-height:1.65;}
          .gallery-root .gallery-hero-inner > div:last-child {gap:12px;}
          .gallery-root .gallery-hero-badge .gallery-blue {font-size:10px;}
          .gallery-root .gallery-hero-features > span {font-size:10px;padding:5px 8px;}
          .gallery-root .gallery-main {padding-top:12px;}
          .gallery-root .gallery-toolbar {padding:12px;gap:12px;border-radius:16px;}
          .gallery-root .gallery-toolbar h2 {font-size:22px;}
          .gallery-root .gallery-card {border-radius:15px;}
          .gallery-root .gallery-card-details {padding:9px;}
          .gallery-root .gallery-player-name {font-size:14px;}
          .gallery-root .gallery-player-meta {font-size:11px;}
          .gallery-root .gallery-actions {gap:4px;margin-top:9px;}
          .gallery-root .gallery-download,.gallery-root .gallery-download-hd {font-size:11px;min-height:36px;padding:5px 3px;gap:3px;}
        }
        @media(max-width:350px) {
          .gallery-root .gallery-actions {grid-template-columns:1fr;}
          .gallery-root .gallery-player-name {font-size:13px;}
        }
        @media(hover:none) { .gallery-root .gallery-card:hover {transform:none;} }
        @media(prefers-reduced-motion:reduce) { .gallery-root .gallery-hero::before,.gallery-root .gallery-card {animation:none!important;} }

      `}</style>

      {/* ============================================================
          PREMIUM HERO HEADER
      ============================================================ */}

      <section className="gallery-hero relative overflow-hidden border-b">
        <div className="gallery-grid pointer-events-none absolute inset-0" />
        <div className="gallery-orb pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-[#1877F2]/15 blur-[100px]" />
        <div className="gallery-orb gallery-orb-delay pointer-events-none absolute -bottom-36 -left-24 h-72 w-72 rounded-full bg-purple-500/10 blur-[110px]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(24,119,242,0.08),transparent_65%)]" />

        <div className="gallery-hero-inner relative mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 sm:pb-12 sm:pt-12 lg:pb-14 lg:pt-14">
          <div className="gallery-hero-badge mb-5 inline-flex items-center gap-2 rounded-full border border-[#1877F2]/25 bg-[#1877F2]/10 px-3.5 py-2 backdrop-blur-xl">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#22c55e] shadow-[0_0_12px_rgba(34,197,94,0.8)]" />
            <span className="gallery-blue text-[9px] font-black uppercase tracking-[0.22em] sm:text-[10px]">
              FCL OFFICIAL MEDIA HUB
            </span>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1 className="gallery-heading text-[32px] font-black leading-[1.08] tracking-[-0.045em] sm:text-5xl lg:text-[56px]">
                FCL Player
                <br className="sm:hidden" />{" "}
                <span className="gallery-gradient-text">
                  Photo Gallery.
                </span>
              </h1>

              <p className="gallery-text mt-4 max-w-2xl text-xs leading-6 sm:text-sm sm:leading-7">
                ফেসবুক ক্রিকেট লীগের সকল তারকার অফিশিয়াল
                ফটো গ্যালারি। আপনার পছন্দের প্লেয়ারকে খুঁজুন,
                ছবি দেখুন এবং এক ক্লিকেই ডাউনলোড করুন
                হাই-কোয়ালিটি প্লেয়ার ফটো।
              </p>

              <div className="gallery-hero-features mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-[9px] font-bold text-blue-600 sm:text-[10px]">
                  📸 Official Photos
                </span>
                <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[9px] font-bold text-emerald-600 sm:text-[10px]">
                  ✓ HD Quality
                </span>
                <span className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-[9px] font-bold text-amber-600 sm:text-[10px]">
                  ⚡ Instant Download
                </span>
              </div>
            </div>

            <div className="flex shrink-0">
              <Link
                href="/"
                className="gallery-stat gallery-heading group inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-500/40"
              >
                <span className="text-lg transition-transform duration-300 group-hover:-translate-x-1">
                  ←
                </span>
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          MAIN CONTENT
      ============================================================ */}

      <main className="gallery-main relative mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-6 sm:pt-10">
        <div className="gallery-toolbar mb-7 flex flex-col gap-5 sm:mb-9 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-6 rounded-full bg-[#1877F2]" />
              <span className="gallery-blue text-[9px] font-black uppercase tracking-[0.25em]">
                FCL PHOTO COLLECTION
              </span>
            </div>

            <h2 className="gallery-heading text-[23px] font-black tracking-tight sm:text-[30px]">
              Explore Player Photos
            </h2>

            <p className="gallery-muted mt-1.5 text-[11px] sm:text-xs">
              আপনার প্রিয় ক্রিকেট তারকার ছবি খুঁজে নিন।
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full sm:w-48">
              <label
                htmlFor="gallery-sort"
                className="gallery-muted mb-2 block text-[10px] font-bold uppercase tracking-wider"
              >
                Sort By
              </label>
              <select
                id="gallery-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="gallery-select w-full rounded-2xl border py-3.5 px-3 text-xs font-bold outline-none sm:text-sm cursor-pointer"
              >
                <option value="default">Default Order</option>
                <option value="az">Name (A → Z)</option>
                <option value="za">Name (Z → A)</option>
              </select>
            </div>

            <div className="w-full sm:w-[280px]">
              <label
                htmlFor="gallery-search"
                className="gallery-muted mb-2 block text-[10px] font-bold uppercase tracking-wider"
              >
                Search Players
              </label>

              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base">
                  🔍
                </span>

                <input
                  id="gallery-search"
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="নাম বা নিকনেম..."
                  className="gallery-search w-full rounded-2xl border py-3.5 pl-11 pr-11 text-xs font-medium outline-none sm:text-sm"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="gallery-muted absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-xs transition hover:bg-blue-500/10 hover:text-[#1877F2]"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="gallery-stat inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5">
              <span className="text-sm">📸</span>
              <span className="gallery-heading text-[11px] font-bold">
                Total Photos:
              </span>
              <span className="gallery-blue text-xs font-black">
                {loading ? "..." : players.length}
              </span>
            </div>

            {search.trim() && !loading && (
              <div className="gallery-stat inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5">
                <span className="text-sm">🔎</span>
                <span className="gallery-muted text-[11px] font-bold">
                  Results:
                </span>
                <span className="gallery-blue text-xs font-black">
                  {filteredPlayers.length}
                </span>
              </div>
            )}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <span className="h-2 w-2 rounded-full bg-[#22c55e]" />
            <span className="gallery-muted text-[10px] font-bold uppercase tracking-wider">
              FCL Official Collection
            </span>
          </div>
        </div>

        <div className="mb-7 h-px w-full bg-gradient-to-r from-[#1877F2]/40 via-[#1877F2]/10 to-transparent" />

        {loading ? (
          <GallerySkeleton />
        ) : error ? (
          <div className="gallery-empty flex flex-col items-center justify-center rounded-[28px] border px-5 py-16 text-center sm:py-20">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-rose-500/20 bg-rose-500/10 text-4xl">
              ⚠️
            </div>

            <h3 className="gallery-heading text-xl font-black">
              Gallery Loading Failed
            </h3>

            <p className="gallery-muted mt-3 max-w-md text-xs leading-6 sm:text-sm">
              দুঃখিত, এই মুহূর্তে প্লেয়ারদের ছবি লোড করা
              যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা
              করুন।
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-[#1877F2] px-6 py-3 text-xs font-bold text-white transition hover:bg-blue-700"
            >
              🔄 Try Again
            </button>
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="gallery-empty flex flex-col items-center justify-center rounded-[28px] border px-5 py-16 text-center sm:py-20">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-blue-500/20 bg-blue-500/10 text-4xl">
              🔍
            </div>

            <h3 className="gallery-heading text-lg font-black sm:text-xl">
              {search
                ? "No Players Found"
                : "No Photos Available"}
            </h3>

            <p className="gallery-muted mt-3 max-w-md text-xs leading-6 sm:text-sm">
              {search
                ? `"${search}" নামে কোনো প্লেয়ারের ছবি পাওয়া যায়নি। অন্য কোনো নাম দিয়ে খুঁজে দেখুন।`
                : "এই মুহূর্তে গ্যালারিতে কোনো প্লেয়ারের ছবি পাওয়া যায়নি।"}
            </p>

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-6 rounded-xl bg-[#1877F2] px-6 py-3 text-xs font-bold text-white transition hover:bg-blue-700"
              >
                ✕ Clear Search
              </button>
            )}
          </div>
        ) : (
          <div className="gallery-photo-grid grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:gap-6">
            {filteredPlayers.map((player, index) => (
              <PhotoCard
                key={`${player.id ?? player.name}-${index}`}
                player={player}
                index={index}
                onDownload={handleDownload}
                downloading={downloading}
              />
            ))}
          </div>
        )}

        {!loading &&
          !error &&
          filteredPlayers.length > 0 && (
            <div className="mt-12 flex flex-col items-center justify-center gap-3 text-center">
              <div className="flex items-center gap-3">
                <div className="h-px w-12 bg-gradient-to-r from-transparent to-[#1877F2]/40" />
                <span className="text-lg">🏏</span>
                <div className="h-px w-12 bg-gradient-to-l from-transparent to-[#1877F2]/40" />
              </div>

              <p className="gallery-muted text-[10px] font-semibold uppercase tracking-[0.2em]">
                Facebook Cricket League
              </p>

              <p className="gallery-muted text-[10px]">
                Showing {filteredPlayers.length} of{" "}
                {players.length} official player photos
              </p>
            </div>
          )}
      </main>
    </div>
  );
}