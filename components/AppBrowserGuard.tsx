"use client";

import { useEffect, useState } from "react";

interface RelatedApp {
  id?: string;
  platform?: string;
  url?: string;
  version?: string;
}

declare global {
  interface Navigator {
    getInstalledRelatedApps?: () => Promise<RelatedApp[]>;
  }
}

function detectBrowserContext() {
  if (typeof window === "undefined") {
    return { isInApp: false, isStandalone: false, isAndroid: false, isIOS: false, appName: "" };
  }
  const ua = navigator.userAgent || "";
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  let appName = "";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) appName = "Facebook";
  else if (/Messenger/i.test(ua)) appName = "Messenger";
  else if (/Instagram/i.test(ua)) appName = "Instagram";
  else if (/WhatsApp/i.test(ua)) appName = "WhatsApp";
  else if (/Telegram/i.test(ua)) appName = "Telegram";
  else if (/TikTok|BytedanceWebview|musical_ly/i.test(ua)) appName = "TikTok";
  else if (/Line\//i.test(ua)) appName = "LINE";
  else if (/Snapchat/i.test(ua)) appName = "Snapchat";
  else if (/; wv\)/i.test(ua) || /WebView/i.test(ua)) appName = "In-App Browser";

  const isInApp = Boolean(appName);
  return { isInApp, isStandalone, isAndroid, isIOS, appName };
}

export default function AppBrowserGuard() {
  const [visible, setVisible] = useState(false);
  const [hasFclApp, setHasFclApp] = useState(false);
  const [ctx, setCtx] = useState({ isInApp: false, isStandalone: false, isAndroid: false, isIOS: false, appName: "" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const info = detectBrowserContext();
    setCtx(info);

    // Record if user installs the PWA so future visits know FCL App is installed
    const onInstalled = () => {
      try {
        localStorage.setItem("fcl-pwa-installed", "1");
      } catch {
        /* ignore */
      }
      setHasFclApp(true);
    };
    window.addEventListener("appinstalled", onInstalled);

    // If already running inside installed FCL PWA, never show the popup
    if (info.isStandalone) {
      try {
        localStorage.setItem("fcl-pwa-installed", "1");
      } catch {
        /* ignore */
      }
      return () => window.removeEventListener("appinstalled", onInstalled);
    }

    // Check if user already dismissed for this session
    try {
      if (sessionStorage.getItem("fcl-open-chrome-dismissed") === "1") {
        return () => window.removeEventListener("appinstalled", onInstalled);
      }
    } catch {
      /* ignore */
    }

    // Auto-detect if FCL App (PWA) is installed on this device
    const detectInstalled = async () => {
      let installed = false;
      try {
        if (localStorage.getItem("fcl-pwa-installed") === "1") {
          installed = true;
        }
      } catch {
        /* ignore */
      }
      try {
        if (typeof navigator.getInstalledRelatedApps === "function") {
          const apps = await navigator.getInstalledRelatedApps();
          if (Array.isArray(apps) && apps.length > 0) {
            installed = true;
          }
        }
      } catch {
        /* ignore */
      }
      setHasFclApp(installed);

      // Show popup automatically when opened from an in-app browser (Facebook, Messenger, etc.)
      // or when FCL App is installed and user is browsing in a regular mobile browser tab
      if (info.isInApp || (installed && (info.isAndroid || info.isIOS))) {
        setVisible(true);
      }
    };

    const timer = window.setTimeout(() => {
      void detectInstalled();
    }, 650);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!visible) return null;

  const currentUrl = typeof window !== "undefined" ? window.location.href : "https://fclbd.vercel.app";
  const strippedUrl = currentUrl.replace(/^https?:\/\//i, "");

  const dismiss = () => {
    try {
      sessionStorage.setItem("fcl-open-chrome-dismissed", "1");
    } catch {
      /* ignore */
    }
    setVisible(false);
  };

  const openInChrome = () => {
    if (ctx.isAndroid) {
      // Android Intent directly launches Google Chrome with the exact current URL
      window.location.href = `intent://${strippedUrl}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(currentUrl)};end`;
      return;
    }
    if (ctx.isIOS) {
      window.location.href = `googlechromes://${strippedUrl}`;
      window.setTimeout(() => {
        window.open(currentUrl, "_blank", "noopener,noreferrer");
      }, 700);
      return;
    }
    window.open(currentUrl, "_blank", "noopener,noreferrer");
  };

  const openInFclApp = () => {
    if (ctx.isAndroid) {
      // Launch via Android WebAPK/Chrome intent so installed PWA handles the URL directly
      window.location.href = `intent://${strippedUrl}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(currentUrl)};end`;
      return;
    }
    window.open(currentUrl, "_blank", "noopener,noreferrer");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Open in Chrome or FCL App"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-cyan-400/40 bg-gradient-to-b from-[#0b1730] via-[#091225] to-[#060b18] text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Top glowing accent */}
        <div className="h-1 w-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400" />

        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/10 shadow-[0_0_18px_rgba(34,211,238,0.28)]">
                <img src="/fcl-logo.png" alt="FCL" className="h-9 w-9 object-contain" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  {ctx.appName ? `${ctx.appName} Detected` : "Best Experience"}
                </span>
                <h3
                  className="mt-1 text-base font-extrabold tracking-wide text-white"
                  style={{ fontFamily: "var(--font-arena), sans-serif" }}
                >
                  {hasFclApp ? "Open in FCL App / Chrome" : "Open in Google Chrome"}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close popup"
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-300 hover:bg-white/15 hover:text-white transition"
            >
              ✕
            </button>
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-slate-300">
            {hasFclApp
              ? "আপনার ডিভাইসে FCL অ্যাপ ইনস্টল করা আছে! ফুল স্ক্রিন ম্যাচ হাইলাইটস, স্মুথ স্কোরবোর্ড ও ডাউনলোডের জন্য FCL App বা Chrome-এ ওপেন করুন।"
              : "ম্যাচ হাইলাইটস, PNG/MP4 ডাউনলোড এবং ফাস্ট এক্সপেরিয়েন্সের জন্য সাইটটি Google Chrome ব্রাউজারে ওপেন করুন।"}
          </p>

          {/* Action Buttons */}
          <div className="mt-4 flex flex-col gap-2.5">
            {hasFclApp && (
              <button
                type="button"
                onClick={openInFclApp}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_8px_22px_rgba(16,185,129,0.38)] hover:brightness-110 active:scale-[0.99] transition cursor-pointer"
              >
                <span>📱</span>
                <span>Open in FCL App</span>
              </button>
            )}

            <button
              type="button"
              onClick={openInChrome}
              className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition active:scale-[0.99] cursor-pointer ${
                hasFclApp
                  ? "border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                  : "bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 shadow-[0_8px_22px_rgba(34,211,238,0.35)] hover:brightness-110"
              }`}
            >
              <span>🌐</span>
              <span>Open in Chrome</span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void copyLink()}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition cursor-pointer"
              >
                {copied ? "✓ Link Copied" : "📋 Copy Link"}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-xl border border-white/10 bg-transparent px-3 py-2 text-xs font-semibold text-slate-400 hover:bg-white/5 hover:text-slate-200 transition cursor-pointer"
              >
                Continue Here
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
