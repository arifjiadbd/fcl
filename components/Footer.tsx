"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSiteTheme } from "./NewYear2027Provider";

function useIsDark() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const read = () => {
      const html = document.documentElement;
      const body = document.body;

      const theme = (
        html.getAttribute("data-theme") ||
        html.getAttribute("data-mode") ||
        body.getAttribute("data-theme") ||
        body.getAttribute("data-mode") ||
        ""
      ).toLowerCase();

      if (theme === "dark" || theme === "light") return theme === "dark";

      const classes = `${html.className} ${body.className}`.toLowerCase();
      if (/\blight\b/.test(classes)) return false;
      if (/\bdark\b/.test(classes)) return true;

      const scheme = html.style.colorScheme;
      if (scheme === "dark" || scheme === "light") return scheme === "dark";

      try {
        const saved = localStorage.getItem("theme");
        if (saved === "dark" || saved === "light") return saved === "dark";
      } catch {}

      return media.matches;
    };

    const update = () => setIsDark(read());
    update();

    const observer = new MutationObserver(update);
    const options = {
      attributes: true,
      attributeFilter: ["class", "data-theme", "data-mode", "style"],
    };

    observer.observe(document.documentElement, options);
    observer.observe(document.body, options);

    window.addEventListener("storage", update);
    media.addEventListener("change", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", update);
      media.removeEventListener("change", update);
    };
  }, []);

  return isDark;
}

function ArenaBottomIcon({ id }: { id: string }) {
  const p = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.95,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-[20px] w-[20px]",
    "aria-hidden": true as const,
  };

  switch (id) {
    case "home":
      return (
        <svg {...p}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V20h13V9.5" />
          <path d="M9.5 20v-5h5v5" />
        </svg>
      );
    case "play":
      return (
        <svg {...p}>
          <rect x="3" y="7" width="18" height="11" rx="3" />
          <path d="M8 12.5h3M9.5 11v3" />
          <circle cx="15.5" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="13.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case "players":
      return (
        <svg {...p}>
          <circle cx="9.2" cy="8.2" r="3" />
          <path d="M3.5 19.2c0-2.9 2.5-4.8 5.7-4.8s5.7 1.9 5.7 4.8" />
          <circle cx="17.2" cy="9.5" r="2.2" />
          <path d="M16.8 14.8c2.2.3 3.7 1.8 3.7 4" />
        </svg>
      );
    case "ranking":
      return (
        <svg {...p}>
          <path d="M7.5 4.5h9v4.5a4.5 4.5 0 0 1-9 0z" />
          <path d="M7.5 6.5H5a2 2 0 0 0 2.5 2.5M16.5 6.5H19A2 2 0 0 1 16.5 9" />
          <path d="M12 13.5V18M8.5 19.5h7" />
        </svg>
      );
    case "matches":
      return (
        <svg {...p}>
          <rect x="4" y="5.5" width="16" height="14" rx="2" />
          <path d="M8 3.5v3M16 3.5v3M4 9.5h16" />
          <path d="M8.5 13.5h3M8.5 16.5h7" />
        </svg>
      );
    case "records":
      return (
        <svg {...p}>
          <path d="M7 4.5h10v4.5a5 5 0 0 1-10 0z" />
          <path d="M7 6.5H4.5a2 2 0 0 0 0 4H7M17 6.5h2.5a2 2 0 0 1 0 4H17" />
          <path d="M12 14v4M9 19.5h6" />
        </svg>
      );
    case "memories":
      return (
        <svg {...p}>
          <path d="M4.5 5.5h6a2 2 0 0 1 1.5.7 2 2 0 0 1 1.5-.7h6v13h-6a2 2 0 0 0-1.5.7 2 2 0 0 0-1.5-.7h-6z" />
          <path d="M12 6.2v12.3" />
        </svg>
      );
    case "guide":
      return (
        <svg {...p}>
          <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z" />
          <path d="M9 4v14M15 6v14" />
        </svg>
      );
    case "paper":
      return (
        <svg {...p}>
          <path d="M5 4h13v16H5z" />
          <path d="M18 8h1.5A1.5 1.5 0 0 1 21 9.5V18a2 2 0 0 1-2 2" />
          <path d="M8 8h7M8 12h7M8 16h4" />
        </svg>
      );
    case "birthday":
      return (
        <svg {...p}>
          <path d="M4 21h16M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6" />
          <path d="M5 17c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 5 0" />
          <path d="M12 13V9.5M9 13V10M15 13V10" />
          <circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="9" cy="8" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="15" cy="8" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "gallery":
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="17" height="14" rx="2" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m5 17 4.5-4 3 2.5L16 12l3.5 3.5" />
        </svg>
      );
    case "rules":
      return (
        <svg {...p}>
          <path d="M7 3.5h11v17H7z" />
          <path d="M7 3.5A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5" />
          <path d="M10 8h5M10 12h5" />
        </svg>
      );
    default:
      return null;
  }
}

const items = [
  { id: "home", href: "/", en: "Home", bn: "হোম" },
  { id: "matches", href: "/matches", en: "Matches", bn: "ম্যাচ" },
  { id: "menu", href: "", en: "Menu", bn: "মেনু" },
  { id: "records", href: "/records", en: "Records", bn: "রেকর্ড" },
  { id: "memories", href: "/memories", en: "Memories", bn: "স্মৃতি" },
];

const shortcutItems = [
  { id: "guide", href: "/guide", bn: "সূচিপত্র" },
  { id: "ranking", href: "/rankings", bn: "র‍্যাংকিং" },
  { id: "paper", href: "/news", bn: "পেপার" },
  { id: "birthday", href: "/birthday", bn: "জন্মদিন" },
  { id: "gallery", href: "/gallery", bn: "গ্যালারি" },
  { id: "rules", href: "/rules", bn: "নিয়ম" },
  { id: "play", href: "/play", bn: "খেলুন" },
  { id: "players", href: "/players", bn: "প্লেয়ার" },
];

const quickLinks = [
  { href: "/matches", en: "Matches", bn: "ম্যাচ" },
  { href: "/records", en: "Records", bn: "রেকর্ড" },
  { href: "/news", en: "News", bn: "সংবাদ" },
  { href: "/guide", en: "🗺️ Guide", bn: "🗺️ সূচিপত্র" },
  { href: "/rules", en: "Rules", bn: "নিয়ম" },
  { href: "/?lang=bn", en: "বাংলা", bn: "English" },
];

export default function Footer() {
  const pathname = usePathname();
  const [langPref, setLangPref] = useState<string | null>(null);
  useEffect(() => {
    try { setLangPref(localStorage.getItem("fcl-lang")); } catch {}
    const onLang = (e: Event) => setLangPref((e as CustomEvent).detail);
    window.addEventListener("fcl-lang-change", onLang);
    return () => window.removeEventListener("fcl-lang-change", onLang);
  }, []);
  const isBangla = pathname === "/bn" || pathname.startsWith("/bn/") || (pathname === "/" && langPref === "bn");
  const isDark = useIsDark();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const { theme: evTheme, themeId, isActive: hasEventTheme, calendarGiftEnabled } = useSiteTheme();
  const show2027Year = themeId === "new_year_2027" || new Date().getFullYear() >= 2027;
  const home = isBangla ? "/?lang=bn" : "/";

  const tabCut =
    "polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)";

  return (
    <>
      <footer
        lang={isBangla ? "bn" : "en"}
        className={`relative overflow-hidden border-t px-4 pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] transition-colors duration-200 sm:px-6 sm:py-7 ${
          isDark
            ? "border-[#1d2e4f] bg-[#060b16] text-[#8fa4c8]"
            : "border-[#cbd5e1] bg-[#e5ecf5] text-[#475569]"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[2px] max-w-2xl"
          style={{
            background: isDark
              ? "linear-gradient(90deg, transparent, #f59e0b 30%, #3b82f6 70%, transparent)"
              : "linear-gradient(90deg, transparent, #1d5bd6 35%, #d97706 65%, transparent)",
          }}
        />

        {hasEventTheme && (
          <div
            className={`relative mx-auto mb-4 flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-xl border ${evTheme.footerStripBorder} bg-gradient-to-r ${evTheme.footerStripBg} px-4 py-2 text-xs`}
          >
            <span
              className={`font-extrabold tracking-[0.07em] uppercase ${
                isDark ? evTheme.footerAccentDark : evTheme.footerAccentLight
              }`}
              style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
            >
              {isBangla ? evTheme.footerTextBn : evTheme.footerTextEn}
            </span>
            {calendarGiftEnabled && (
              <Link
                href="/calendar-2027"
                className={`font-extrabold underline-offset-4 hover:underline ${
                  isDark ? "text-cyan-300" : "text-blue-700"
                }`}
              >
                🎁 {isBangla ? "আপনার ২০২৭ ক্যালেন্ডার গিফট নিন →" : "Claim Your 2027 Calendar Gift →"}
              </Link>
            )}
          </div>
        )}

        <div className="relative mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="text-center sm:text-left">
            <Link
              href={home}
              className={`text-sm sm:text-base font-bold uppercase tracking-[0.05em] transition-colors ${
                isDark
                  ? "text-[#f8fafc] hover:text-[#fbbf24]"
                  : "text-[#0b1325] hover:text-[#1d5bd6]"
              }`}
              style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
            >
              {isBangla ? "ফেসবুক ক্রিকেট লিগ" : "Facebook Cricket League"}
            </Link>
            <p className="mt-1 text-[11px] leading-relaxed sm:text-xs">
              {isBangla
                ? `© ${show2027Year ? "২০২৭" : "২০২৬"} | আরিফ জিয়াদ | সর্বস্বত্ব সংরক্ষিত।`
                : `© ${show2027Year ? "2027" : "2026"} | আরিফ জিয়াদ | All rights reserved.`}
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] font-bold uppercase tracking-[0.06em]"
            style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
          >
            {quickLinks.map((lnk) => {
              const target = lnk.href === "/?lang=bn" && isBangla ? "/?lang=en" : lnk.href;
              return (
                <Link
                  key={lnk.href}
                  href={target}
                  onClick={() => { if (lnk.href === "/?lang=bn") { const l = isBangla ? "en" : "bn"; try { localStorage.setItem("fcl-lang", l); } catch {} window.dispatchEvent(new CustomEvent("fcl-lang-change", { detail: l })); } }}
                  className={`transition-colors ${
                    isDark ? "hover:text-[#fbbf24]" : "hover:text-[#1d5bd6]"
                  }`}
                >
                  {isBangla ? lnk.bn : lnk.en}
                </Link>
              );
            })}
          </nav>
        </div>
      </footer>

      {/* Shortcut arc menu (mobile) */}
      <div
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-[58] bg-black/55 backdrop-blur-[2px] transition-opacity duration-200 sm:hidden ${
          menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div
        aria-hidden={!menuOpen}
        className="pointer-events-none fixed inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom))] z-[61] flex justify-center sm:hidden"
      >
        <div className="relative h-[205px] w-[min(96vw,390px)]">
          <span
            className={`absolute bottom-[58px] left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] font-extrabold tracking-wide text-amber-400 transition-opacity duration-200 ${
              menuOpen ? "opacity-100" : "opacity-0"
            }`}
            style={{ fontFamily: "var(--font-bengali), sans-serif", textShadow: "0 2px 10px rgba(0,0,0,0.8)" }}
          >
            শর্টকাট মেনু
          </span>
          {shortcutItems.map((item, i) => {
            const angle = Math.PI - (i * Math.PI) / (shortcutItems.length - 1);
            const x = 50 + 40 * Math.cos(angle);
            const y = 90 - 74 * Math.sin(angle);
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                tabIndex={menuOpen ? 0 : -1}
                aria-label={item.bn}
                onClick={() => setMenuOpen(false)}
                className={`absolute flex h-[62px] w-[62px] flex-col items-center justify-center gap-0.5 rounded-full border text-center shadow-[0_10px_24px_rgba(0,0,0,0.5)] transition-all duration-300 motion-safe:active:scale-95 ${
                  menuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
                } ${
                  active
                    ? "border-amber-300 text-[#0a101f]"
                    : isDark
                    ? "border-sky-400/70 text-[#e5eefc]"
                    : "border-[#1d5bd6]/60 text-[#162847]"
                }`}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: `translate(-50%, -50%) scale(${menuOpen ? 1 : 0.4})`,
                  transitionDelay: menuOpen ? `${i * 35}ms` : "0ms",
                  background: active
                    ? "linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%)"
                    : isDark
                    ? "linear-gradient(180deg, #1d3666 0%, #0d1c38 100%)"
                    : "linear-gradient(180deg, #ffffff 0%, #dbeafe 100%)",
                }}
              >
                <ArenaBottomIcon id={item.id} />
                <span
                  className="max-w-[56px] truncate text-[10px] font-bold leading-tight"
                  style={{ fontFamily: "var(--font-bengali), sans-serif" }}
                >
                  {item.bn}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Mobile Chamfered Arena Bottom Dock (matching play.fcl.online) */}
      <nav
        aria-label={isBangla ? "প্রধান নেভিগেশন" : "Main navigation"}
        lang={isBangla ? "bn" : "en"}
        className={`fixed inset-x-0 bottom-0 z-[62] border-t px-2 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur-xl transition-colors duration-200 sm:hidden ${
          isDark
            ? "border-[#1d2e52] bg-[#060c1a]/96 shadow-[0_-10px_30px_rgba(0,0,0,0.55)]"
            : "border-[#c4d3e6] bg-[#eef3fa]/96 shadow-[0_-8px_24px_rgba(15,23,42,0.12)]"
        }`}
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1.5">
          {items.map((item) => {
            if (item.id === "menu") {
              return (
                <button
                  key="menu"
                  type="button"
                  aria-expanded={menuOpen}
                  aria-label={isBangla ? "শর্টকাট মেনু" : "Shortcut menu"}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="relative flex min-h-[52px] flex-col items-center justify-end pb-1 transition-transform duration-150 motion-safe:active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <span
                    className={`absolute bottom-[19px] flex h-[54px] w-[54px] items-center justify-center rounded-full border-2 text-[#0a101f] shadow-[0_10px_24px_rgba(245,158,11,0.45)] transition-transform duration-300 ${
                      menuOpen ? "rotate-90 border-amber-200" : "border-amber-200/80"
                    }`}
                    style={{ background: "linear-gradient(180deg, #fde68a 0%, #f59e0b 100%)" }}
                  >
                    {menuOpen ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" className="h-6 w-6" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" className="h-6 w-6" aria-hidden="true">
                        <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
                      </svg>
                    )}
                  </span>
                  <span
                    className="text-[10px] font-extrabold leading-tight text-amber-500"
                    style={{ fontFamily: isBangla ? "var(--font-bengali), sans-serif" : "var(--font-arena), sans-serif" }}
                  >
                    {isBangla ? item.bn : item.en}
                  </span>
                </button>
              );
            }
            const href = item.href === "/" ? home : item.href;
            const active =
              item.href === "/"
                ? pathname === home
                : pathname === href || pathname.startsWith(href + "/");

            const shellBg = active
              ? "linear-gradient(180deg, #fde68a 0%, #f59e0b 100%)"
              : isDark
              ? "linear-gradient(180deg, rgba(59,130,246,0.52) 0%, rgba(30,58,110,0.6) 100%)"
              : "linear-gradient(180deg, rgba(29,91,214,0.35) 0%, rgba(148,163,184,0.5) 100%)";

            const innerBg = active
              ? "linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%)"
              : isDark
              ? "linear-gradient(180deg, #1d3666 0%, #122140 100%)"
              : "linear-gradient(180deg, #ffffff 0%, #eaf1fb 100%)";

            return (
              <Link
                key={item.href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="block p-[1.5px] transition-transform duration-150 motion-safe:active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                style={{
                  clipPath: tabCut,
                  background: shellBg,
                }}
              >
                <span
                  className={`flex min-h-[52px] w-full flex-col items-center justify-center gap-1 px-1 py-1.5 ${
                    active
                      ? "text-[#0a101f]"
                      : isDark
                      ? "text-[#e5eefc]"
                      : "text-[#162847]"
                  }`}
                  style={{
                    clipPath: tabCut,
                    background: innerBg,
                  }}
                >
                  <ArenaBottomIcon id={item.id} />
                  <span
                    className="max-w-full truncate text-[10px] font-bold leading-tight tracking-[0.01em]"
                    style={{
                      fontFamily: isBangla
                        ? "var(--font-bengali), sans-serif"
                        : "var(--font-arena), sans-serif",
                    }}
                  >
                    {isBangla ? item.bn : item.en}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
