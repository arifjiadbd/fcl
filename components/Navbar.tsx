"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";
const GlobalSearch = dynamic(() => import("./GlobalSearch"), { ssr: false });
import PerformanceSettings from "./PerformanceSettings";
import ExitConfirmModal from "./ExitConfirmModal";
import { useSiteTheme } from "./NewYear2027Provider";

function ArenaNavIcon({ name, className = "h-3.5 w-3.5" }: { name: string; className?: string }) {
  const p = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "home":
      return (
        <svg {...p}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V20h13V9.5" />
          <path d="M9.5 20v-5.5h5V20" />
        </svg>
      );
    case "players":
      return (
        <svg {...p}>
          <circle cx="9.2" cy="8.2" r="3.1" />
          <path d="M3.5 19.5c0-3 2.5-5 5.7-5s5.7 2 5.7 5" />
          <circle cx="17.2" cy="9.5" r="2.2" />
          <path d="M16.8 14.8c2.2.3 3.7 1.8 3.7 4.2" />
        </svg>
      );
    case "matches":
      return (
        <svg {...p}>
          <path d="M13 3 5.5 13h5.5l-1 8 8.5-10h-5.5z" />
        </svg>
      );
    case "community":
      return (
        <svg {...p}>
          <path d="M7.5 4.5h9v4.5a4.5 4.5 0 0 1-9 0z" />
          <path d="M7.5 6.5H5a2 2 0 0 0 2.5 2.5M16.5 6.5H19A2 2 0 0 1 16.5 9" />
          <path d="M12 13.5V18M8.5 19.5h7" />
        </svg>
      );
    case "more":
      return (
        <svg {...p}>
          <path d="M5 4.5h10.5a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z" />
          <path d="M8.5 9h6M8.5 12.5h6M8.5 16h3.5" />
        </svg>
      );
    case "admin":
      return (
        <svg {...p}>
          <path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6z" />
          <path d="m9.5 12 1.8 1.8 3.4-3.6" />
        </svg>
      );
    case "search":
      return (
        <svg {...p}>
          <circle cx="11" cy="11" r="6.8" />
          <path d="m19.5 19.5-3.6-3.6" />
        </svg>
      );
    case "exit":
      return (
        <svg {...p}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      );
    case "sun":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      );
    case "moon":
      return (
        <svg {...p}>
          <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" />
        </svg>
      );
    case "menu":
      return (
        <svg {...p}>
          <path d="M4 6.5h16M4 12h12M4 17.5h16" />
        </svg>
      );
    case "close":
      return (
        <svg {...p}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case "chevron":
      return (
        <svg {...p}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    default:
      return null;
  }
}

export default function Navbar() {
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const { theme: evTheme, isActive: hasEventTheme, calendarGiftEnabled } = useSiteTheme();
  const [mounted, setMounted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (activeDropdown || mobileMenuOpen || searchOpen) {
        const trigger = dropdownRef.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
        setActiveDropdown(null);
        setMobileMenuOpen(false);
        setSearchOpen(false);
        trigger?.focus();
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [activeDropdown, mobileMenuOpen, searchOpen]);

  const isDark = mounted && resolvedTheme === "dark";

  const cutSm =
    "polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px)";

  const t = {
    header: isDark
      ? "bg-[#080e1d]/96 border-[#1f3154] shadow-[0_8px_28px_rgba(2,6,18,0.62)]"
      : "bg-[#f8fafd]/96 border-[#c8d5e8] shadow-[0_6px_22px_rgba(15,23,42,0.08)]",
    text: isDark ? "!text-[#f4f7fc]" : "!text-[#0b1325]",
    subText: isDark ? "!text-[#8aa2c8]" : "!text-[#4f617c]",
    accent: isDark ? "!text-[#fbbf24]" : "!text-[#1d5bd6]",
    logoShell: isDark
      ? "linear-gradient(135deg, #f59e0b, #3b82f6)"
      : "linear-gradient(135deg, #1d5bd6, #d97706)",
    logoInner: isDark ? "bg-[#0c162b]" : "bg-white",
    navIdle: isDark
      ? "!text-[#d4e0f4] hover:!text-white hover:bg-[#142342]"
      : "!text-[#1e2d48] hover:!text-[#0b1325] hover:bg-[#e5edf9]",
    navActiveShell: "linear-gradient(135deg, #fbbf24, #f59e0b)",
    navActiveInner: "bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] !text-[#09101f]",
    navOpen: isDark
      ? "bg-[#18294a] !text-[#fbbf24]"
      : "bg-[#dce7f7] !text-[#1d5bd6]",
    panelShell: isDark
      ? "linear-gradient(145deg, rgba(245,158,11,0.65), rgba(59,130,246,0.5), rgba(30,58,110,0.85))"
      : "linear-gradient(145deg, rgba(29,91,214,0.45), rgba(217,119,6,0.35))",
    panelInner: isDark ? "bg-[#0b1326]" : "bg-[#ffffff]",
    divider: isDark ? "border-[#1d2e4f]" : "border-[#dce5f2]",
    item: isDark
      ? "!text-[#d7e2f4] hover:bg-[#142342] hover:!text-white"
      : "!text-[#1a2842] hover:bg-[#edf3fc] hover:!text-[#0b1325]",
    itemActive: isDark
      ? "bg-[#182c52] !text-[#fbbf24]"
      : "bg-[#e3edfc] !text-[#1d5bd6]",
    mobileItem: isDark
      ? "bg-[#0e1930] !text-[#e4ecf9] hover:bg-[#16274a]"
      : "bg-[#ffffff] !text-[#132038] hover:bg-[#ebf1fa]",
    iconShell: isDark
      ? "linear-gradient(135deg, rgba(59,130,246,0.48), rgba(245,158,11,0.38))"
      : "linear-gradient(135deg, rgba(29,91,214,0.38), rgba(148,163,184,0.55))",
    iconShellActive: "linear-gradient(135deg, #fbbf24, #f59e0b)",
    iconInner: isDark
      ? "bg-[#0d182e] !text-[#dbe7fa] hover:bg-[#152647] hover:!text-[#fbbf24]"
      : "bg-[#ffffff] !text-[#162542] hover:bg-[#edf3fc] hover:!text-[#1d5bd6]",
    adminShell: isDark
      ? "linear-gradient(135deg, rgba(245,158,11,0.72), rgba(217,119,6,0.42))"
      : "linear-gradient(135deg, rgba(217,119,6,0.75), rgba(180,83,9,0.5))",
    adminInner: isDark
      ? "bg-[#1b1710] !text-[#fcd34d] hover:bg-[#2a2214]"
      : "bg-[#fef7e6] !text-[#92400e] hover:bg-[#fdecc8]",
    adminActiveInner: "bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] !text-[#09101f]",
  };

  const categories = [
    {
      name: "Players & Stats",
      shortName: "Stats",
      icon: "players",
      accent: "#f59e0b",
      items: [
        { label: "Squad & Player Data", href: "/players" },
        { label: "Rankings & MVP", href: "/rankings" },
        { label: "Hall of Fame & Records", href: "/records" },
        { label: "Player Photo Gallery", href: "/gallery" },
      ],
    },
    {
      name: "Matches & Thrills",
      shortName: "Matches",
      icon: "matches",
      accent: "#3b82f6",
      items: [
        { label: "FCL News Portal (Paper)", href: "/news" },
        { label: "Match Directory & History", href: "/matches" },
        { label: "High Voltage Matches", href: "/thrillers" },
        { label: "Extraordinary Performance", href: "/extraordinary" },
      ],
    },
    {
      name: "Community & Fun",
      shortName: "Community",
      icon: "community",
      accent: "#10b981",
      items: [
        { label: "Birthday Celebration", href: "/birthday" },
        { label: "FCL Memories & Adda", href: "/memories" },
        { label: "Play The Game (Online)", href: "/play" },
      ],
    },
    {
      name: "More",
      shortName: "More",
      icon: "more",
      accent: "#8b5cf6",
      items: [
        { label: "🗺️ সূচিপত্র — কোথায় কী আছে", href: "/guide" },
        { label: "Rules & Match Formats", href: "/rules" },
      ],
    },
  ];

  return (
    <header
      ref={dropdownRef}
      className={`fcl-global-navbar fixed top-0 left-0 right-0 z-[9999] w-full overflow-visible border-b backdrop-blur-md transition-colors duration-200 ${t.header}`}
    >
      {/* Scoped animations for Active Event Theme Navbar & Mobile Drawer */}
      {hasEventTheme && (
        <style>{`
          @keyframes fclNavBalloonBob {
            0%, 100% { transform: translateY(0px) rotate(-3deg); }
            50% { transform: translateY(-7px) rotate(3deg); }
          }
          @keyframes fclNavFlagSway {
            0%, 100% { transform: rotate(-4deg); }
            50% { transform: rotate(4deg); }
          }
        `}</style>
      )}

      {/* Dynamic Event Theme Navbar Background Watermark & Accent Dots */}
      {hasEventTheme && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-0"
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: isDark ? evTheme.navRadialDark : evTheme.navRadialLight,
            }}
          />
          <div
            className="absolute inset-0 flex items-center justify-center select-none whitespace-nowrap"
            style={{
              fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
            }}
          >
            <span
              className="font-black uppercase tracking-[0.2em] text-[18px] sm:text-[26px] lg:text-[34px]"
              style={{
                backgroundImage: isDark ? evTheme.watermarkGradientDark : evTheme.watermarkGradientLight,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
                transform: "rotate(-1.5deg)",
              }}
            >
              {evTheme.watermarkText}
            </span>
          </div>
          <div
            className="absolute bottom-0 inset-x-0 h-[2px] opacity-65"
            style={{
              backgroundImage: isDark ? evTheme.fairyLightDark : evTheme.fairyLightLight,
            }}
          />
        </div>
      )}

      {/* Top Arena Accent Trim (Adapts Automatically to Active Event Theme) */}
      <div
        aria-hidden="true"
        className={hasEventTheme ? "relative z-10 h-[3px] w-full" : "relative z-10 h-[2px] w-full"}
        style={{
          backgroundImage: hasEventTheme
            ? evTheme.topTrimGradient
            : isDark
            ? "linear-gradient(90deg, #f59e0b 0%, #3b82f6 45%, #06b6d4 78%, #10b981 100%)"
            : "linear-gradient(90deg, #1d5bd6 0%, #d97706 55%, #059669 100%)",
        }}
      />

      <div className="relative z-10 mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-5 lg:gap-3 lg:px-6">
        {/* Fluid-Scaling Chamfered Brand Lockup (never truncates on PC!) */}
        <Link href="/" className="group flex min-w-0 shrink items-center gap-2 sm:gap-2.5 lg:shrink-0">
          <div
            className="shrink-0 p-[1.5px] transition-transform duration-200 group-hover:scale-105"
            style={{
              width: "clamp(30px, 7.6vw, 36px)",
              height: "clamp(30px, 7.6vw, 36px)",
              clipPath: cutSm,
              background: t.logoShell,
            }}
          >
            <div
              className={`flex h-full w-full items-center justify-center p-1 ${t.logoInner}`}
              style={{ clipPath: cutSm }}
            >
              <img src="/fcl-logo.png" alt="FCL Logo" className="h-full w-full object-contain" />
            </div>
          </div>

          <div className="min-w-0">
            <span
              className={`block truncate font-bold uppercase tracking-[0.03em] leading-none lg:overflow-visible ${t.text}`}
              style={{
                fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
                fontSize: "clamp(11.5px, 3.1vw, 15px)",
              }}
            >
              Facebook <span className={t.accent}>Cricket League</span>
            </span>
            <span
              className={`mt-0.5 block truncate font-semibold uppercase tracking-[0.14em] leading-none ${t.subText}`}
              style={{
                fontFamily: "var(--font-arena), var(--font-body), sans-serif",
                fontSize: "clamp(7.5px, 1.85vw, 8.5px)",
              }}
            >
              {hasEventTheme ? evTheme.brandSubtext : "Official Digital Arena"}
            </span>
          </div>
        </Link>

        {/* Desktop Single-Line Navigation */}
        <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1" aria-label="Primary navigation">
          {pathname === "/" ? (
            <Link
              href="/"
              className="fcl-cut-btn-shell shrink-0 whitespace-nowrap"
              style={{ background: t.navActiveShell }}
            >
              <span
                className={`fcl-cut-btn-inner gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.04em] xl:px-3 xl:text-[12px] ${t.navActiveInner}`}
                style={{ fontFamily: "var(--font-arena), sans-serif" }}
              >
                <ArenaNavIcon name="home" className="h-3.5 w-3.5 shrink-0" />
                <span>Home</span>
              </span>
            </Link>
          ) : (
            <Link
              href="/"
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.04em] transition xl:px-3 xl:text-[12px] ${t.navIdle}`}
              style={{ clipPath: cutSm, fontFamily: "var(--font-arena), sans-serif" }}
            >
              <ArenaNavIcon name="home" className="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span>Home</span>
            </Link>
          )}

          {categories.map((cat) => {
            const isOpen = activeDropdown === cat.name;
            const hasActiveChild = cat.items.some(
              (item) => pathname === item.href || pathname.startsWith(item.href + "/")
            );

            return (
              <div key={cat.name} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveDropdown(isOpen ? null : cat.name)}
                  aria-expanded={isOpen}
                  className={`flex items-center gap-1.5 whitespace-nowrap px-2 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.03em] transition cursor-pointer xl:px-2.5 xl:text-[12px] ${
                    isOpen || hasActiveChild ? t.navOpen : t.navIdle
                  }`}
                  style={{ clipPath: cutSm, fontFamily: "var(--font-arena), sans-serif" }}
                >
                  <ArenaNavIcon name={cat.icon} className="h-3.5 w-3.5 shrink-0" />
                  <span className="2xl:hidden">{cat.shortName}</span>
                  <span className="hidden 2xl:inline">{cat.name}</span>
                  <ArenaNavIcon
                    name="chevron"
                    className={`h-3 w-3 shrink-0 opacity-70 transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {isOpen && (
                  <div
                    className="fcl-cut-panel-shell absolute left-0 mt-2 w-64 z-[10005] drop-shadow-[0_18px_36px_rgba(2,6,23,0.55)]"
                    style={{ background: t.panelShell }}
                  >
                    <div className={`fcl-cut-panel-inner p-2 ${t.panelInner}`}>
                      <div
                        className={`flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] border-b mb-1.5 ${t.subText} ${t.divider}`}
                        style={{ fontFamily: "var(--font-arena), sans-serif" }}
                      >
                        <span>{cat.name}</span>
                        <span
                          className="h-1.5 w-5"
                          style={{ background: cat.accent, clipPath: cutSm }}
                        />
                      </div>
                      <div className="space-y-0.5">
                        {cat.items.map((item) => {
                          const active = pathname === item.href;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              className={`flex items-center justify-between gap-2 px-3 py-2 text-[12.5px] font-semibold transition ${
                                active ? t.itemActive : t.item
                              }`}
                              style={{ clipPath: cutSm }}
                            >
                              <span className="flex items-center gap-2.5">
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rotate-45"
                                  style={{ background: active ? "#f59e0b" : cat.accent }}
                                />
                                <span>{item.label}</span>
                              </span>
                              <span className="text-[11px] opacity-60">›</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Chamfered Calendar Gift & Admin Controls */}
          {calendarGiftEnabled && (
            <Link
              href="/calendar-2027"
              title="Claim Your Personalized 2027 FCL Calendar Gift (4:5 HD PNG)"
              className="fcl-cut-btn-shell ml-0.5 shrink-0 whitespace-nowrap"
              style={{
                background:
                  pathname === "/calendar-2027"
                    ? "linear-gradient(135deg, #fde047, #f59e0b)"
                    : "linear-gradient(135deg, rgba(251,191,36,0.85), rgba(56,189,248,0.75))",
              }}
            >
              <span
                className={`fcl-cut-btn-inner gap-1 whitespace-nowrap px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.04em] ${
                  pathname === "/calendar-2027"
                    ? "bg-amber-400 text-[#09101f]"
                    : isDark
                    ? "bg-[#171226] text-amber-300 hover:bg-amber-500/20"
                    : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                }`}
                style={{ fontFamily: "var(--font-arena), sans-serif" }}
              >
                <span>🎁</span>
                <span>2027 Gift</span>
              </span>
            </Link>
          )}

          <Link
            href="/superadmin"
            className="fcl-cut-btn-shell ml-1 shrink-0 whitespace-nowrap"
            style={{
              background: pathname === "/superadmin" ? t.navActiveShell : t.adminShell,
            }}
          >
            <span
              className={`fcl-cut-btn-inner gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.05em] ${
                pathname === "/superadmin" ? t.adminActiveInner : t.adminInner
              }`}
              style={{ fontFamily: "var(--font-arena), sans-serif" }}
            >
              <ArenaNavIcon name="admin" className="h-3.5 w-3.5 shrink-0" />
              <span>Admin</span>
            </span>
          </Link>
        </nav>

        {/* Top-Right Controls: Search Box + Crisp Mode Badge (A/L/B/H/U) + Theme + Mobile Drawer */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden w-48 xl:block 2xl:w-60">
            <GlobalSearch isDark={isDark} hotkey />
          </div>

          {/* Search Icon — visible ONLY below xl (properly hidden on desktop!) */}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setMobileMenuOpen(false);
            }}
            aria-label="Search"
            aria-expanded={searchOpen}
            className="fcl-cut-btn-shell h-8 w-8 sm:h-[34px] sm:w-[34px] cursor-pointer xl:hidden"
            style={{ background: searchOpen ? t.iconShellActive : t.iconShell }}
          >
            <span className={`fcl-cut-btn-inner ${searchOpen ? t.navActiveInner : t.iconInner}`}>
              <ArenaNavIcon name={searchOpen ? "close" : "search"} className="h-4 w-4" />
            </span>
          </button>

          {/* Adaptive Performance Mode Switcher (Displays crisp A / L / B / H / U badge!) */}
          <PerformanceSettings />

          {/* Theme Toggle */}
          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label="Toggle Theme"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="fcl-cut-btn-shell h-8 w-8 sm:h-[34px] sm:w-[34px] cursor-pointer"
              style={{ background: t.iconShell }}
            >
              <span className={`fcl-cut-btn-inner ${t.iconInner}`}>
                <ArenaNavIcon name={isDark ? "sun" : "moon"} className="h-4 w-4" />
              </span>
            </button>
          )}

          {/* Stylish Exit App Button */}
          <button
            type="button"
            onClick={() => setExitModalOpen(true)}
            aria-label="Exit FCL App"
            title="Exit FCL"
            className="fcl-cut-btn-shell h-8 w-8 sm:h-[34px] sm:w-[34px] cursor-pointer"
            style={{ background: isDark ? "linear-gradient(135deg, rgba(244,63,94,0.65), rgba(225,29,72,0.35))" : "linear-gradient(135deg, #fb7185, #e11d48)" }}
          >
            <span className={`fcl-cut-btn-inner ${isDark ? "bg-[#1a0b14] text-rose-300 hover:bg-rose-950/80 hover:text-rose-200" : "bg-rose-50 text-rose-600 hover:bg-rose-100"}`}>
              <ArenaNavIcon name="exit" className="h-4 w-4" />
            </span>
          </button>

          {/* Mobile Menu Toggle — visible ONLY below lg (properly hidden on PC!) */}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(!mobileMenuOpen);
              setSearchOpen(false);
            }}
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
            className="fcl-cut-btn-shell h-8 w-8 sm:h-[34px] sm:w-[34px] cursor-pointer lg:hidden"
            style={{ background: mobileMenuOpen ? t.iconShellActive : t.iconShell }}
          >
            <span className={`fcl-cut-btn-inner ${mobileMenuOpen ? t.navActiveInner : t.iconInner}`}>
              <ArenaNavIcon name={mobileMenuOpen ? "close" : "menu"} className="h-4 w-4" />
            </span>
          </button>
        </div>
      </div>

      {/* Compact Screen Search Drawer */}
      {searchOpen && (
        <div className={`border-t px-3.5 py-3 xl:hidden ${t.header}`}>
          <GlobalSearch
            isDark={isDark}
            autoFocus
            onNavigate={() => setSearchOpen(false)}
          />
        </div>
      )}

      {/* Mobile Arena Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className={`relative z-10 border-t px-3.5 py-4 lg:hidden max-h-[80vh] overflow-y-auto space-y-4 ${t.header}`}
          style={
            hasEventTheme
              ? {
                  backgroundImage: isDark ? evTheme.navRadialDark : evTheme.navRadialLight,
                }
              : undefined
          }
        >
          {/* Dynamic Event Theme Mobile Drawer Hero Card */}
          {hasEventTheme && (
            <div
              className={`relative overflow-hidden rounded-2xl border px-3.5 pt-2 pb-3.5 shadow-md ${
                isDark ? evTheme.drawerCardDark : evTheme.drawerCardLight
              }`}
            >
              {/* Faint Event Watermark inside Card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
                style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
              >
                <span
                  className={`text-[48px] font-black tracking-[0.16em] ${
                    isDark ? "text-white/[0.07]" : "text-black/[0.07]"
                  }`}
                >
                  {evTheme.drawerWatermark}
                </span>
              </div>

              {/* Fluttering Mini Bunting Flags (Shown for celebratory themes, hidden for solemn Ekushey) */}
              {evTheme.buntingFlags.length > 0 && (
                <div aria-hidden="true" className="relative z-10 flex items-start justify-center gap-1 -mt-2 mb-2">
                  {evTheme.buntingFlags.slice(0, 6).map((fl, fi) => (
                    <span
                      key={fi}
                      className="inline-flex items-center justify-center w-[22px] h-[24px] text-[10.5px] font-black shadow"
                      style={{
                        backgroundImage: fl.bg,
                        color: fl.fg,
                        clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                        paddingBottom: 5,
                        fontFamily: "var(--font-arena), var(--font-bengali), sans-serif",
                        transformOrigin: "top center",
                        animation: `fclNavFlagSway ${3 + fi * 0.35}s ease-in-out infinite`,
                      }}
                    >
                      {fl.char}
                    </span>
                  ))}
                </div>
              )}

              {/* Floating Balloon Pairs ONLY when sideDecor === balloons_flags */}
              {evTheme.sideDecor === "balloons_flags" && (
                <>
                  <div aria-hidden="true" className="pointer-events-none absolute left-2.5 top-5 flex gap-1" style={{ animation: "fclNavBalloonBob 4s ease-in-out infinite" }}>
                    <div className="flex flex-col items-center">
                      <span className="h-[22px] w-[18px] rounded-[50%_50%_48%_48%] shadow" style={{ backgroundImage: "radial-gradient(circle at 32% 28%, #fef08a, #f59e0b 65%, #92400e)" }} />
                      <span className="h-3 w-[1px] bg-white/40" />
                    </div>
                    <div className="flex flex-col items-center mt-2">
                      <span className="h-[18px] w-[14px] rounded-[50%_50%_48%_48%] shadow" style={{ backgroundImage: "radial-gradient(circle at 32% 28%, #bae6fd, #06b6d4 65%, #155e75)" }} />
                      <span className="h-2.5 w-[1px] bg-white/35" />
                    </div>
                  </div>
                  <div aria-hidden="true" className="pointer-events-none absolute right-2.5 top-5 flex gap-1" style={{ animation: "fclNavBalloonBob 4.5s ease-in-out 0.4s infinite" }}>
                    <div className="flex flex-col items-center mt-2">
                      <span className="h-[18px] w-[14px] rounded-[50%_50%_48%_48%] shadow" style={{ backgroundImage: "radial-gradient(circle at 32% 28%, #fda4af, #e11d48 65%, #881337)" }} />
                      <span className="h-2.5 w-[1px] bg-white/35" />
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="h-[22px] w-[18px] rounded-[50%_50%_48%_48%] shadow" style={{ backgroundImage: "radial-gradient(circle at 32% 28%, #a7f3d0, #10b981 65%, #065f46)" }} />
                      <span className="h-3 w-[1px] bg-white/40" />
                    </div>
                  </div>
                </>
              )}

              {/* Optional Compact Tournament Mini-Photo Badges inside Mobile Drawer */}
              {evTheme.showcaseImages && evTheme.showcaseImages.length > 0 && (
                <div className="relative z-10 flex items-center justify-center gap-2 mb-2">
                  {evTheme.showcaseImages.slice(0, 3).map((imgUrl, ii) => (
                    <img
                      key={ii}
                      src={imgUrl}
                      alt=""
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                      className="h-9 w-9 rounded-full object-cover object-top border-2 border-amber-300/80 shadow-md bg-slate-900"
                    />
                  ))}
                </div>
              )}

              {/* Center Greeting + Optional Calendar Gift CTA */}
              <div className="relative z-10 text-center">
                <div
                  className={`text-[12.5px] font-black uppercase tracking-[0.1em] ${
                    isDark ? evTheme.drawerAccentDark : evTheme.drawerAccentLight
                  }`}
                  style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                >
                  {evTheme.drawerTitle}
                </div>
                <p className={`mt-0.5 text-[11px] font-semibold ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                  {evTheme.drawerSubtitle}
                </p>
                {calendarGiftEnabled && (
                  <Link
                    href="/calendar-2027"
                    onClick={() => setMobileMenuOpen(false)}
                    className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-3.5 py-1.5 text-[11.5px] font-black text-slate-950 shadow-[0_6px_16px_rgba(245,158,11,0.35)] hover:brightness-110 transition"
                  >
                    <span>🎁</span>
                    <span>2027 Calendar Gift (4:5 PNG)</span>
                    <span>→</span>
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* If event theme is OFF but Calendar Gift is independently ON, show compact Gift button in Mobile Drawer */}
          {!hasEventTheme && calendarGiftEnabled && (
            <Link
              href="/calendar-2027"
              onClick={() => setMobileMenuOpen(false)}
              className="fcl-cut-btn-shell w-full"
              style={{ backgroundImage: "linear-gradient(135deg, #fbbf24, #06b6d4)" }}
            >
              <span
                className={`fcl-cut-btn-inner !justify-start gap-2.5 px-3.5 py-2.5 text-[12.5px] font-extrabold uppercase tracking-[0.05em] ${
                  pathname === "/calendar-2027"
                    ? "bg-amber-400 text-[#09101f]"
                    : isDark
                    ? "bg-[#181326] text-amber-300"
                    : "bg-amber-50 text-amber-800"
                }`}
                style={{ fontFamily: "var(--font-arena), sans-serif" }}
              >
                <span>🎁</span>
                <span>2027 Calendar Gift (4:5 PNG)</span>
              </span>
            </Link>
          )}
          <Link
            href="/"
            className="fcl-cut-btn-shell w-full"
            style={{
              background: pathname === "/" ? t.navActiveShell : t.iconShell,
            }}
          >
            <span
              className={`fcl-cut-btn-inner !justify-start gap-2.5 px-3.5 py-2.5 text-[12.5px] font-bold uppercase tracking-[0.05em] ${
                pathname === "/" ? t.navActiveInner : t.mobileItem
              }`}
              style={{ fontFamily: "var(--font-arena), sans-serif" }}
            >
              <ArenaNavIcon name="home" className="h-4 w-4" />
              <span>Home</span>
            </span>
          </Link>

          {categories.map((cat) => (
            <div key={cat.name} className="space-y-1.5">
              <div
                className="flex items-center gap-2 px-1 text-[10.5px] font-bold uppercase tracking-[0.14em]"
                style={{
                  color: isDark ? cat.accent : "#1d5bd6",
                  fontFamily: "var(--font-arena), sans-serif",
                }}
              >
                <ArenaNavIcon name={cat.icon} className="h-3.5 w-3.5" />
                <span>{cat.name}</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {cat.items.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="fcl-cut-btn-shell w-full"
                      style={{
                        background: active
                          ? t.navActiveShell
                          : isDark
                          ? `${cat.accent}55`
                          : "#cbd5e1",
                      }}
                    >
                      <span
                        className={`fcl-cut-btn-inner !justify-between px-3.5 py-2 text-[12.5px] font-semibold ${
                          active ? t.navActiveInner : t.mobileItem
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="h-1.5 w-1.5 rotate-45"
                            style={{ background: active ? "#09101f" : cat.accent }}
                          />
                          <span>{item.label}</span>
                        </span>
                        <span className="text-xs opacity-60">›</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          <Link
            href="/superadmin"
            className="fcl-cut-btn-shell w-full"
            style={{
              background: pathname === "/superadmin" ? t.navActiveShell : t.adminShell,
            }}
          >
            <span
              className={`fcl-cut-btn-inner !justify-start gap-2.5 px-3.5 py-2.5 text-[12.5px] font-bold uppercase tracking-[0.05em] ${
                pathname === "/superadmin" ? t.adminActiveInner : t.adminInner
              }`}
              style={{ fontFamily: "var(--font-arena), sans-serif" }}
            >
              <ArenaNavIcon name="admin" className="h-4 w-4" />
              <span>Super Admin Panel</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setExitModalOpen(true);
            }}
            className="fcl-cut-btn-shell w-full cursor-pointer"
            style={{ background: "linear-gradient(135deg, rgba(244,63,94,0.75), rgba(225,29,72,0.45))" }}
          >
            <span
              className={`fcl-cut-btn-inner !justify-start gap-2.5 px-3.5 py-2.5 text-[12.5px] font-bold uppercase tracking-[0.05em] ${
                isDark ? "bg-[#1a0b14] text-rose-300" : "bg-rose-50 text-rose-600"
              }`}
              style={{ fontFamily: "var(--font-arena), sans-serif" }}
            >
              <ArenaNavIcon name="exit" className="h-4 w-4" />
              <span>Exit FCL App</span>
            </span>
          </button>
        </div>
      )}

      <ExitConfirmModal open={exitModalOpen} onClose={() => setExitModalOpen(false)} />
    </header>
  );
}
