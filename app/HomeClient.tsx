"use client";

import { useFclGraphicsLevel } from "@/components/AdaptivePerformanceProvider";
import Preloader from "@/components/Preloader";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type CSSVars = CSSProperties & {
  [key: `--${string}`]: string | number;
};

/* ================================================================
   SHARED HOOKS
================================================================ */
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

function useReducedMotion() {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

function useIsMobile() {
  const [mobile, setMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => setMobile(media.matches);

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return mobile;
}

/* ================================================================
   CUSTOM ARENA VECTOR ICONS (Sharp Geometric Stroke — Zero Emojis)
================================================================ */
type ArenaIconId =
  | "play"
  | "rankings"
  | "records"
  | "news"
  | "thrillers"
  | "extraordinary"
  | "matches"
  | "players"
  | "memories"
  | "birthday"
  | "gallery"
  | "rules"
  | "all"
  | "stats"
  | "stories"
  | "fun"
  | "target"
  | "globe"
  | "arrow"
  | "back"
  | "down";

function ArenaIcon({
  id,
  size = 20,
  className = "",
}: {
  id: ArenaIconId;
  size?: number;
  className?: string;
}) {
  const p = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  switch (id) {
    case "play":
    case "fun":
      return (
        <svg {...p}>
          <rect x="2.8" y="6.8" width="18.4" height="10.8" rx="3" />
          <path d="M7.5 12.2h3.4M9.2 10.5v3.4" />
          <circle cx="15.4" cy="11.2" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="17.6" cy="13.2" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      );
    case "rankings":
    case "stats":
      return (
        <svg {...p}>
          <path d="M3.5 19.5h17" />
          <path d="M5 19.5v-7h3.8v7M10.1 19.5V5.5h3.8v14M15.2 19.5v-10H19v10" />
        </svg>
      );
    case "records":
      return (
        <svg {...p}>
          <path d="M7.5 4.5h9v4.5a4.5 4.5 0 0 1-9 0z" />
          <path d="M7.5 6.5H4.8a2.2 2.2 0 0 0 2.7 2.5M16.5 6.5h2.7a2.2 2.2 0 0 1-2.7 2.5" />
          <path d="M12 13.5V18M8.5 19.5h7" />
        </svg>
      );
    case "news":
    case "stories":
      return (
        <svg {...p}>
          <path d="M4.5 4.5h12v15h-12a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z" />
          <path d="M16.5 8.5h3a1 1 0 0 1 1 1v8a2 2 0 0 1-4 0" />
          <path d="M7.2 8.8h6.2M7.2 12.3h6.2M7.2 15.8h3.8" />
        </svg>
      );
    case "thrillers":
      return (
        <svg {...p}>
          <path d="M13 2.8 5 13h6l-1 8.2L19 11h-6z" />
        </svg>
      );
    case "extraordinary":
      return (
        <svg {...p}>
          <path d="M6.5 4.5h11l3 5L12 20 3.5 9.5z" />
          <path d="M3.5 9.5h17M9 4.5l3 15.5 3-15.5" />
        </svg>
      );
    case "matches":
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="17" height="15" rx="1.6" />
          <path d="M8 3v4M16 3v4M3.5 9.5h17" />
          <path d="M8 14h2.5M13.5 14H16M8 17h4" />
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
    case "memories":
      return (
        <svg {...p}>
          <path d="M4.5 5.5h6a2 2 0 0 1 1.5.7 2 2 0 0 1 1.5-.7h6v13h-6a2 2 0 0 0-1.5.7 2 2 0 0 0-1.5-.7h-6z" />
          <path d="M12 6.2v12.3" />
        </svg>
      );
    case "birthday":
      return (
        <svg {...p}>
          <path d="M4.5 19.5h15v-6.5a2 2 0 0 0-2-2h-11a2 2 0 0 0-2 2z" />
          <path d="M4.5 14.8c2 1.2 4 1.2 5 0 2 1.2 3 1.2 5 0 1 1.2 3 1.2 5 0" />
          <path d="M12 11V7.6M12 5v.6" />
        </svg>
      );
    case "gallery":
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="17" height="14" rx="1.6" />
          <circle cx="8.8" cy="9.5" r="1.5" />
          <path d="m4 17 5-4.8 3.6 3.5 3.1-2.8L20 17" />
        </svg>
      );
    case "rules":
      return (
        <svg {...p}>
          <path d="M12 3 4.8 6v5.8c0 4.6 3 7.9 7.2 9.2 4.2-1.3 7.2-4.6 7.2-9.2V6z" />
          <path d="M9 10.5h6M9 14h4" />
        </svg>
      );
    case "all":
      return (
        <svg {...p}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
        </svg>
      );
    case "target":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "globe":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.8 12h16.4M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5s1.2-6.1 3.6-8.5Z" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...p}>
          <path d="M5 12h14m-5.5-5.5L19 12l-5.5 5.5" />
        </svg>
      );
    case "back":
      return (
        <svg {...p}>
          <path d="M19 12H5m5.5-5.5L5 12l5.5 5.5" />
        </svg>
      );
    case "down":
      return (
        <svg {...p}>
          <path d="M12 5v14m-5.5-5.5L12 19l5.5-5.5" />
        </svg>
      );
    default:
      return null;
  }
}

/* ================================================================
   MOBILE VIEW — ORIGINAL ORBIT MENU PRESERVED WITH ARENA SHAPES,
   TACTICAL BEVEL FRAMES, CHAKRA PETCH TYPE & CUSTOM SVG ICONS
================================================================ */
type Portal = {
  href: string;
  icon: ArenaIconId;
  title: string;
  english: string;
  description: string;
};

type MenuGroup = {
  id: string;
  icon: ArenaIconId;
  title: string;
  short: string;
  english: string;
  color: string;
  description: string;
  items: Portal[];
};

type SparkBurst = {
  id: number;
  x: number;
  y: number;
  color: string;
};

const MENU_GROUPS: MenuGroup[] = [
  {
    id: "legends",
    icon: "records",
    title: "Stats & Legends",
    short: "Stats",
    english: "STATS & LEGENDS",
    color: "#f59e0b",
    description: "Rankings, records and statistics for your favorite cricketers.",
    items: [
      { href: "/rankings", icon: "rankings", title: "Rankings & MVP", english: "Rankings & MVP", description: "Top players, MVP ratings and leaderboards." },
      { href: "/records", icon: "records", title: "Record Book", english: "Hall of Fame & Records", description: "Centuries, hat-tricks and historic achievements." },
      { href: "/players", icon: "players", title: "Player Profiles", english: "Players & Stat Cards", description: "Player profiles and official stat cards." },
    ],
  },
  {
    id: "arena",
    icon: "thrillers",
    title: "Match Arena",
    short: "Matches",
    english: "MATCH ARENA",
    color: "#8b5cf6",
    description: "From historic matches to last-ball thrillers, all in one place.",
    items: [
      { href: "/matches", icon: "matches", title: "Match Archive", english: "Match Directory & History", description: "Explore tournaments, series and historic matches." },
      { href: "/thrillers", icon: "thrillers", title: "High Voltage", english: "High Voltage Matches", description: "Last-minute drama and incredible finishes." },
      { href: "/extraordinary", icon: "extraordinary", title: "Extraordinary", english: "Extraordinary Performance", description: "Match-winning innings and unforgettable individual performances." },
    ],
  },
  {
    id: "community",
    icon: "memories",
    title: "Our FCL",
    short: "Community",
    english: "THE COMMUNITY",
    color: "#f43f5e",
    description: "News, birthdays and cherished community moments.",
    items: [
      { href: "/news", icon: "news", title: "FCL News", english: "FCL News Portal", description: "Tournament updates, community news and special reports." },
      { href: "/memories", icon: "memories", title: "Memories & Adda", english: "FCL Memories & Adda", description: "Stories, laughter and memories from the past." },
      { href: "/birthday", icon: "birthday", title: "Birthdays", english: "Birthday Celebration", description: "Celebrate FCL stars with birthday greetings." },
    ],
  },
  {
    id: "play",
    icon: "play",
    title: "Play & Explore",
    short: "Explore",
    english: "PLAY & EXPLORE",
    color: "#06b6d4",
    description: "Play the game, learn the rules or explore the photo gallery.",
    items: [
      { href: "/play", icon: "play", title: "Play Now", english: "Play FCL Online", description: "Enter the original Facebook Cricket League game." },
      { href: "/gallery", icon: "gallery", title: "Photo Gallery", english: "Player Photo Gallery", description: "View and download player photos." },
      { href: "/rules", icon: "rules", title: "Match Rules", english: "Rules & Match Formats", description: "Official guidelines and match formats." },
    ],
  },
];


type Lang = "en" | "bn";

/* বাংলা dictionary — একই লেআউট, শুধু লেখা বদলায় (আগের /bn পেজের লেখা) */
const MENU_GROUPS_BN: MenuGroup[] = [
  { id: "legends", icon: "records", title: "তারকাদের মঞ্চ", short: "স্ট্যাটস", english: "পরিসংখ্যান ও কিংবদন্তি", color: "#f59e0b", description: "র‍্যাঙ্কিং, রেকর্ড আর আপনার প্রিয় ক্রিকেটারের পরিসংখ্যান।", items: [
    { href: "/rankings", icon: "rankings", title: "র‍্যাঙ্কিং ও এমভিপি", english: "লিডারবোর্ড", description: "সর্বকালের খেলোয়াড় র‍্যাঙ্কিং, এমভিপি রেটিং এবং শীর্ষ চ্যাম্পিয়নশিপ লিডারবোর্ড।" },
    { href: "/records", icon: "records", title: "হল অব ফেম ও রেকর্ডসমূহ", english: "রেকর্ড সংগ্রহশালা", description: "ঐতিহাসিক অর্জন, সর্বাধিক রান, সর্বোচ্চ উইকেট, হ্যাটট্রিক এবং স্মরণীয় মাইলফলক।" },
    { href: "/players", icon: "players", title: "খেলোয়াড় ও পরিসংখ্যান কার্ড", english: "খেলোয়াড় ডিরেক্টরি", description: "নিবন্ধিত সব খেলোয়াড়ের তথ্য ও অফিসিয়াল পরিসংখ্যান কার্ড।" },
  ]},
  { id: "arena", icon: "thrillers", title: "ম্যাচের দুনিয়া", short: "ম্যাচ", english: "ম্যাচের আঙিনা", color: "#8b5cf6", description: "পুরোনো ম্যাচ থেকে শেষ বলের রোমাঞ্চ—সব এক জায়গায়।", items: [
    { href: "/matches", icon: "matches", title: "ম্যাচ ডিরেক্টরি ও ইতিহাস", english: "ম্যাচ আর্কাইভ", description: "টুর্নামেন্ট, সিরিজ ও ঐতিহাসিক ম্যাচের সংগ্রহ।" },
    { href: "/thrillers", icon: "thrillers", title: "টানটান উত্তেজনার ম্যাচ", english: "রোমাঞ্চ", description: "শ্বাসরুদ্ধকর ম্যাচ, রোমাঞ্চকর শেষ মুহূর্ত এবং স্মরণীয় জয়।" },
    { href: "/extraordinary", icon: "extraordinary", title: "অসাধারণ পারফরম্যান্স", english: "বীরত্বগাথা", description: "দুর্দান্ত ব্যক্তিগত নৈপুণ্য, ম্যাচজয়ী হ্যাটট্রিক এবং ঝোড়ো ইনিংস।" },
  ]},
  { id: "community", icon: "memories", title: "আমাদের এফসিএল", short: "কমিউনিটি", english: "আমাদের কমিউনিটি", color: "#f43f5e", description: "খবর, জন্মদিন আর একসঙ্গে কাটানো প্রিয় মুহূর্তগুলো।", items: [
    { href: "/news", icon: "news", title: "এফসিএল সংবাদ পোর্টাল", english: "সংবাদপত্র", description: "সংবাদপত্রের আদলে প্রতিবেদন, টুর্নামেন্টের খবর ও কমিউনিটির বিজ্ঞপ্তি।" },
    { href: "/memories", icon: "memories", title: "এফসিএল স্মৃতি ও আড্ডা", english: "স্মৃতি ও আড্ডা", description: "পুরোনো দিনের গল্প, হাসি আর জমে থাকা স্মৃতি।" },
    { href: "/birthday", icon: "birthday", title: "জন্মদিন উদযাপন", english: "জন্মদিনের আয়োজন", description: "এফসিএল তারকাদের জন্মদিনের শুভেচ্ছা ও কার্ড।" },
  ]},
  { id: "play", icon: "play", title: "প্লে ও এক্সপ্লোর", short: "এক্সপ্লোর", english: "খেলুন ও ঘুরে দেখুন", color: "#06b6d4", description: "মাঠে নামুন, নিয়ম জানুন অথবা ঘুরে দেখুন ফটো গ্যালারি।", items: [
    { href: "/play", icon: "play", title: "খেলা শুরু করুন", english: "এফসিএল অনলাইন", description: "এফসিএল অনলাইনে লগইন করুন, ম্যাচে যোগ দিন।" },
    { href: "/gallery", icon: "gallery", title: "খেলোয়াড়দের ছবির গ্যালারি", english: "মিডিয়া হাব", description: "খেলোয়াড়দের অফিসিয়াল ছবি দেখুন ও ডাউনলোড করুন।" },
    { href: "/rules", icon: "rules", title: "নিয়মাবলি ও ম্যাচের ধরন", english: "নিয়মাবলি", description: "অফিসিয়াল টুর্নামেন্ট নির্দেশিকা ও ম্যাচের নিয়ম।" },
  ]},
];

function LangToggle({ lang, onChange, className = "" }: { lang: Lang; onChange: (l: Lang) => void; className?: string }) {
  return (
    <span className={className} role="group" aria-label="Language / ভাষা" style={{ display: "inline-flex", gap: 2 }}>
      {(["en", "bn"] as Lang[]).map((l) => (
        <button key={l} type="button" onClick={() => onChange(l)} aria-pressed={lang === l}
          style={{ fontWeight: lang === l ? 800 : 500, opacity: lang === l ? 1 : 0.55, padding: "0 4px" }}>
          {l === "en" ? "EN" : "বাংলা"}
        </button>
      ))}
    </span>
  );
}

const HERO_LIGHT = "/fcl-room.png";
const HERO_FULL = "/fcl-room.png";

function MobileHome({
  isDark,
  reducedMotion,
  ready,
  lang,
  onLangChange,
}: {
  isDark: boolean;
  reducedMotion: boolean;
  ready: boolean;
  lang: Lang;
  onLangChange: (l: Lang) => void;
}) {
  const bn = lang === "bn";
  const groups = bn ? MENU_GROUPS_BN : MENU_GROUPS;
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [heroSrc, setHeroSrc] = useState(HERO_LIGHT);
  const [bursts, setBursts] = useState<SparkBurst[]>([]);
  const [announcement, setAnnouncement] = useState("");

  const centerRef = useRef<HTMLButtonElement>(null);
  const burstId = useRef(0);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const activeGroup =
    groups.find((group) => group.id === activeGroupId) ?? null;

  const previewGroup =
    activeGroup ??
    groups.find((group) => group.id === previewId) ??
    null;

  const accent = previewGroup?.color ?? "#f59e0b";

  useEffect(() => {
    const pendingTimers = timers.current;
    return () => {
      pendingTimers.forEach((timer) => clearTimeout(timer));
      pendingTimers.clear();
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) setBursts([]);
  }, [reducedMotion]);

  function scrollToMenu() {
    document.getElementById("fu-menu")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  useEffect(() => {
    if (!ready) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      if (event.key === "Escape" && activeGroupId) {
        event.preventDefault();
        setActiveGroupId(null);
        setPreviewId(null);
        setAnnouncement(bn ? "মূল মেনুতে ফিরে এসেছেন।" : "Returned to the main menu.");
        centerRef.current?.focus({ preventScroll: true });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ready, activeGroupId]);

  function openGroup(group: MenuGroup) {
    setActiveGroupId(group.id);
    setPreviewId(null);
    setAnnouncement(bn ? `${group.title}: তিনটি অপশন খোলা হয়েছে।` : `${group.title}: Three options are open.`);
    centerRef.current?.focus({ preventScroll: true });
  }

  function goHome() {
    setActiveGroupId(null);
    setPreviewId(null);
    setAnnouncement(bn ? "মূল মেনুতে ফিরে এসেছেন।" : "Returned to the main menu.");
    centerRef.current?.focus({ preventScroll: true });
  }

  function toggleGroup(group: MenuGroup) {
    if (activeGroupId === group.id) goHome();
    else openGroup(group);
  }

  function createSpark(event: ReactPointerEvent<HTMLElement>) {
    if (reducedMotion || !event.isPrimary || event.button !== 0) return;

    const target = event.target as HTMLElement;
    const element = target.closest<HTMLElement>("[data-accent]");
    const color = element?.dataset.accent ?? accent;
    const id = ++burstId.current;

    setBursts((previous) => [
      ...previous.slice(-1),
      { id, x: event.clientX, y: event.clientY, color },
    ]);

    const timer = setTimeout(() => {
      setBursts((previous) => previous.filter((burst) => burst.id !== id));
      timers.current.delete(timer);
    }, 520);

    timers.current.add(timer);
  }

  function followPointer(event: ReactPointerEvent<HTMLDivElement>) {
    if (reducedMotion || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - rect.top}px`);
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: MOBILE_STYLES }} />

      <main
        className={`fcl-universe ${isDark ? "fu-dark" : "fu-light"} ${ready ? "" : "fu-hidden"}`}
        style={{ "--fu-accent": accent } as CSSVars}
        onPointerDown={createSpark}
      >
        <div className="fu-background" aria-hidden="true">
          <div className="fu-grid" />
        </div>

        <div className="fu-shell">
          {/* ================= HERO — MOBILE ================= */}
          <section className="fh-hero fh-mob" aria-label="FCL hero">
            <div className="fh-badge-shell">
              <div className="fh-badge">
                <span className="fh-live" />
                {bn ? "এফসিএল এরিনা · ডিজিটাল গেটওয়ে" : "FCL ARENA · DIGITAL GATEWAY"}
              </div>
            </div>

            <h1 className="fh-title">
              <span className="fh-line">{bn ? "খেলার উন্মাদনা" : "THE GAME LIVES"}</span>
              <span className="fh-line">
                <span className="fh-grad">{bn ? "মাঠের সীমানা পেরিয়ে।" : "BEYOND THE FIELD."}</span>
              </span>
            </h1>

            <div className="fh-mob-art">
              <div className="fh-frame-shell">
                <div className="fh-frame">
                  <img
                    src={heroSrc}
                    alt="FCL Online"
                    width={460}
                    height={180}
                    draggable={false}
                    decoding="async"
                    fetchPriority="high"
                    onError={() => {
                      if (heroSrc !== HERO_FULL) setHeroSrc(HERO_FULL);
                    }}
                  />
                </div>
              </div>

              <div className="fh-chip-shell fh-chip-1">
                <div className="fh-chip">
                  <span className="fh-live" />
                  <div>
                    <b>{bn ? "এফসিএল লাইভ" : "FCL LIVE"}</b>
                    <small className="fh-c-blue">{bn ? "ফিনিক্স · ১৪/২" : "Phoenix · 14/2"}</small>
                  </div>
                </div>
              </div>

              <div className="fh-chip-shell fh-chip-2 fh-chip-delay">
                <div className="fh-chip">
                  <span className="fh-box fh-box-rose">6</span>
                  <div>
                    <b className="fh-c-rose">{bn ? "আউট" : "OUT"}</b>
                    <small>{bn ? "বল ১" : "Ball 1"}</small>
                  </div>
                </div>
              </div>

              <div className="fh-chip-shell fh-chip-3">
                <div className="fh-chip">
                  <span className="fh-box fh-box-blue">4</span>
                  <div>
                    <b className="fh-c-blue">{bn ? "+৪ রান" : "+4 RUN"}</b>
                    <small>{bn ? "বল ২" : "Ball 2"}</small>
                  </div>
                </div>
              </div>

              <div className="fh-chip-shell fh-chip-4 fh-chip-delay">
                <div className="fh-chip fh-chip-col">
                  <div className="fh-chip-row">
                    <ArenaIcon id="target" size={12} className="fh-c-amber" />
                    <b className="fh-c-amber">{bn ? "২৪ বলে ৫৬ রান প্রয়োজন" : "Need 56 off 24"}</b>
                  </div>
                  <small>{bn ? "লক্ষ্য ৭০" : "Target 70"}</small>
                </div>
              </div>
            </div>

            <div className="fh-mob-actions">
              <Link
                href="/play"
                prefetch={false}
                className="fh-btn-play-shell"
                data-accent="#f59e0b"
              >
                <span className="fh-btn-play">
                  <ArenaIcon id="play" size={16} />
                  <span>{bn ? "খেলা শুরু করুন" : "Play Online"}</span>
                  <span className="fh-btn-arrow">
                    <ArenaIcon id="arrow" size={13} />
                  </span>
                </span>
              </Link>

              <button
                type="button"
                className="fh-btn-primary-shell"
                data-accent="#3b82f6"
                onClick={scrollToMenu}
              >
                <span className="fh-btn-primary">
                  <span>{bn ? "অরবিট মেনু" : "Orbit Menu"}</span>
                  <ArenaIcon id="down" size={14} />
                </span>
              </button>

              <span className="fh-btn-lang-shell" data-accent="#06b6d4"><span className="fh-btn-language"><ArenaIcon id="globe" size={14} /><LangToggle lang={lang} onChange={onLangChange} /></span></span>

              <Link
                href="/guide"
                prefetch={false}
                className="fh-btn-lang-shell"
                data-accent="#f59e0b"
                lang="bn"
              >
                <span className="fh-btn-language">
                  <span aria-hidden="true">🗺️</span>
                  <span>সূচিপত্র — কোথায় কী আছে</span>
                </span>
              </Link>
            </div>
          </section>

          {/* ================= CHAMFERED ARENA ORBIT MENU ================= */}
          <section className="fu-dashboard" aria-label="FCL interactive navigation">
            <div className="fu-console-shell" id="fu-menu">
              <div className="fu-console">
                <div className="fu-console-top">
                  <div className="fu-breadcrumb">
                    <button type="button" onClick={goHome}>
                      FCL
                    </button>
                    <span>/</span>
                    <strong>{activeGroup?.title ?? (bn ? "মূল মেনু" : "Main Menu")}</strong>
                  </div>

                  <span className="fu-mode-label">{bn ? "অরবিট মেনু" : "ORBIT HUD"}</span>
                </div>

                <div className="fu-menu-content">
                  <div
                    className="fu-flower"
                    onPointerMove={followPointer}
                    onPointerLeave={() => setPreviewId(null)}
                  >
                    <div className="fu-cursor-light" aria-hidden="true" />

                    {/* Geometric Octagonal / Tactical Reticle Rings */}
                    <div className="fu-orbit fu-orbit-outer" aria-hidden="true" />
                    <div className="fu-orbit fu-orbit-inner" aria-hidden="true" />
                    <div className="fu-orbit-runner" aria-hidden="true">
                      <i />
                    </div>

                    <svg className="fu-connectors" viewBox="0 0 500 500" aria-hidden="true">
                      <path d="M250 250V82 M250 250H418 M250 250V418 M250 250H82" />
                      <polygon points="250,162 312,188 338,250 312,312 250,338 188,312 162,250 188,188" />
                    </svg>

                    {/* Center Octagonal Core */}
                    <button
                      ref={centerRef}
                      type="button"
                      className={`fu-core ${activeGroup ? "fu-core-open" : ""}`}
                      onClick={goHome}
                      data-accent={accent}
                      aria-label={
                        activeGroup ? "Return to the FCL main menu" : "FCL main menu"
                      }
                    >
                      <span className="fu-core-inner">
                        {logoError ? (
                          <strong className="fu-logo-fallback">FCL</strong>
                        ) : (
                          <img
                            src="/fcl-logo.png"
                            alt=""
                            width={56}
                            height={56}
                            onError={() => setLogoError(true)}
                            draggable={false}
                          />
                        )}
                        <span>{activeGroup ? (bn ? "ফিরুন" : "RETURN") : (bn ? "এরিনা" : "ARENA")}</span>
                      </span>
                    </button>

                    {/* Chamfered Shield / Tactical Pod Petals */}
                    <nav
                      key={activeGroup?.id ?? "root"}
                      className="fu-petals"
                      aria-label={
                        activeGroup ? `${activeGroup.title} submenu` : "FCL categories"
                      }
                    >
                      {activeGroup
                        ? activeGroup.items.map((item, index) => (
                            <div
                              key={item.href}
                              className={`fu-petal-position fu-position-${index}`}
                              style={
                                {
                                  "--item-color": activeGroup.color,
                                  "--delay": `${index * 60}ms`,
                                } as CSSVars
                              }
                            >
                              <Link
                                href={item.href}
                                prefetch={false}
                                className="fu-petal-shell"
                                data-accent={activeGroup.color}
                              >
                                <span className="fu-petal fu-leaf">
                                  <span className="fu-petal-ico-box">
                                    <ArenaIcon id={item.icon} size={20} />
                                  </span>
                                  <strong>{item.title}</strong>
                                  <small>{bn ? "প্রবেশ করুন ↗" : "OPEN ↗"}</small>
                                </span>
                              </Link>
                            </div>
                          ))
                        : groups.map((group, index) => (
                            <div
                              key={group.id}
                              className={`fu-petal-position fu-position-${index}`}
                              style={
                                {
                                  "--item-color": group.color,
                                  "--delay": `${index * 60}ms`,
                                } as CSSVars
                              }
                            >
                              <button
                                type="button"
                                className="fu-petal-shell"
                                data-accent={group.color}
                                onClick={() => openGroup(group)}
                                onPointerEnter={() => setPreviewId(group.id)}
                                onFocus={() => setPreviewId(group.id)}
                                onBlur={() => setPreviewId(null)}
                              >
                                <span className="fu-petal">
                                  <span className="fu-petal-ico-box">
                                    <ArenaIcon id={group.icon} size={21} />
                                  </span>
                                  <strong>{group.title}</strong>
                                  <small>{group.items.length} {bn ? "অপশন" : "SECTIONS"}</small>
                                </span>
                              </button>
                            </div>
                          ))}

                      {activeGroup && (
                        <div
                          className="fu-petal-position fu-position-3"
                          style={
                            {
                              "--item-color": "#94a3b8",
                              "--delay": "180ms",
                            } as CSSVars
                          }
                        >
                          <button
                            type="button"
                            className="fu-petal-shell fu-back-shell"
                            onClick={goHome}
                            data-accent="#94a3b8"
                          >
                            <span className="fu-petal fu-back-petal">
                              <span className="fu-petal-ico-box">
                                <ArenaIcon id="back" size={18} />
                              </span>
                              <strong>{bn ? "ফিরে যান" : "Go Back"}</strong>
                              <small>{bn ? "মূল মেনু" : "MAIN MENU"}</small>
                            </span>
                          </button>
                        </div>
                      )}
                    </nav>
                  </div>
                </div>

                <div className="fu-console-bottom">
                  <span className="fu-instruction">
                    <span className="fu-inst-dot" aria-hidden="true" />
                    {activeGroup
                      ? (bn ? "অপশন বেছে নিন · মাঝখানে ট্যাপ করলে মূল মেনুতে ফিরুন" : "Select a section · Tap center crest to return")
                      : (bn ? "পাপড়িতে ট্যাপ করুন · খুলবে নতুন অপশন" : "Tap a tactical pod to open its sections")}
                  </span>
                  <span className="fu-step">{activeGroup ? "02 / 02" : "01 / 02"}</span>
                </div>
              </div>
            </div>

            {/* Chamfered 4-Tab Quick Category Dock */}
            <nav className="fu-dock" aria-label="Quick category navigation">
              {groups.map((group) => {
                const isActive = activeGroupId === group.id;

                return (
                  <button
                    key={group.id}
                    type="button"
                    className={`fu-dock-shell ${isActive ? "is-active" : ""}`}
                    data-accent={group.color}
                    style={{ "--item-color": group.color } as CSSVars}
                    aria-pressed={isActive}
                    onClick={() => toggleGroup(group)}
                  >
                    <span className="fu-dock-inner">
                      <ArenaIcon id={group.icon} size={17} />
                      <span>{group.short}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </section>
        </div>

        <div className="fu-sr-only" role="status" aria-live="polite">
          {announcement}
        </div>

        <div className="fu-spark-layer" aria-hidden="true">
          {bursts.map((burst) => (
            <div
              key={burst.id}
              className="fu-burst"
              style={
                {
                  left: burst.x,
                  top: burst.y,
                  "--spark-color": burst.color,
                } as CSSVars
              }
            >
              <span className="fu-spark-ring" />
              {Array.from({ length: 6 }, (_, index) => {
                const angle = (index / 6) * Math.PI * 2;
                const distance = 26 + (index % 2) * 12;
                return (
                  <i
                    key={index}
                    style={
                      {
                        "--dx": `${Math.cos(angle) * distance}px`,
                        "--dy": `${Math.sin(angle) * distance}px`,
                        "--turn": `${index * 60}deg`,
                      } as CSSVars
                    }
                  />
                );
              })}
            </div>
          ))}
        </div>
      </main>
    </>
  );
}

/* ================================================================
   DESKTOP VIEW — ORIGINAL LAYOUT & BENTO GRID PRESERVED,
   RE-ENGINEERED WITH FCL ARENA CHAMFERED FRAMES & VECTOR ICONS
================================================================ */
function useReveal<T extends HTMLElement>(threshold = 0.12) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            obs.unobserve(el);
          }
        });
      },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);

  return { ref, visible };
}

type Cat = "stats" | "stories" | "fun";
type DeskPortal = {
  href: string;
  color: string;
  badgeText: string;
  icon: ArenaIconId;
  title: string;
  description: string;
  footerText: string;
  cat: Cat;
  size?: "xl" | "wide";
  featured?: boolean;
};

const PORTALS: DeskPortal[] = [
  {
    href: "/play",
    color: "#f59e0b",
    badgeText: "MULTIPLAYER · LIVE",
    icon: "play",
    title: "Play The Game",
    description:
      "Login to FCL Online, create or join matches with a room code, and play the original Facebook Cricket League.",
    footerText: "Enter FCL Online",
    cat: "fun",
    size: "xl",
    featured: true,
  },
  {
    href: "/rankings",
    color: "#3b82f6",
    badgeText: "RANKED LEADERBOARD",
    icon: "rankings",
    title: "Rankings & MVP",
    description:
      "All-time player rankings, MVP ratings, and season-by-season championship leaderboards.",
    footerText: "Explore Standings",
    cat: "stats",
    size: "wide",
    featured: true,
  },
  {
    href: "/records",
    color: "#eab308",
    badgeText: "CHAMPIONSHIP CABINET",
    icon: "records",
    title: "Hall of Fame & Records",
    description:
      "Historical benchmarks, top run-scorers, wicket-takers, hat-tricks, and club milestones.",
    footerText: "Open Records",
    cat: "stats",
    featured: true,
  },
  {
    href: "/news",
    color: "#ef4444",
    badgeText: "FCL PRESS DESK",
    icon: "news",
    title: "FCL News Portal",
    description:
      "Daily newspaper style match reports, tournament bulletins, player spotlights, and community notices.",
    footerText: "Open Newspaper",
    cat: "stories",
  },
  {
    href: "/thrillers",
    color: "#8b5cf6",
    badgeText: "CLUTCH FINISHES",
    icon: "thrillers",
    title: "High Voltage Matches",
    description:
      "Relive nail-biting finishes, last-over chases, and single-wicket tournament victories.",
    footerText: "Explore Matches",
    cat: "stories",
    featured: true,
  },
  {
    href: "/extraordinary",
    color: "#06b6d4",
    badgeText: "MASTERCLASSES",
    icon: "extraordinary",
    title: "Extraordinary Performance",
    description:
      "Match-winning hat-tricks, five-wicket hauls, and explosive fifty-plus knocks.",
    footerText: "View Feats",
    cat: "stories",
  },
  {
    href: "/matches",
    color: "#10b981",
    badgeText: "MATCH ARCHIVE",
    icon: "matches",
    title: "Match Directory & History",
    description:
      "Browse tournament hubs, bilateral series, friendlies, and multi-day Test archives.",
    footerText: "Browse Archive",
    cat: "stats",
  },
  {
    href: "/players",
    color: "#38bdf8",
    badgeText: "SQUAD ROSTER",
    icon: "players",
    title: "Players & Stat Cards",
    description:
      "Registered squad directory with official career stat cards ready for PNG download.",
    footerText: "View Players",
    cat: "stats",
  },
  {
    href: "/memories",
    color: "#ec4899",
    badgeText: "CLUB JOURNAL",
    icon: "memories",
    title: "FCL Memories & Adda",
    description:
      "Golden-era stories, community adda, humorous tales, and club chronicles.",
    footerText: "Open Journal",
    cat: "stories",
  },
  {
    href: "/birthday",
    color: "#f43f5e",
    badgeText: "CELEBRATION",
    icon: "birthday",
    title: "Birthday Celebration",
    description:
      "Celebrate FCL players with birthday calendars and instant greeting cards.",
    footerText: "Enter Corner",
    cat: "fun",
  },
  {
    href: "/gallery",
    color: "#60a5fa",
    badgeText: "MEDIA ARCHIVE",
    icon: "gallery",
    title: "Player Photo Gallery",
    description:
      "Browse official player portraits, filter by name, and download high-res photos.",
    footerText: "Explore Gallery",
    cat: "fun",
  },
  {
    href: "/rules",
    color: "#a855f7",
    badgeText: "OFFICIAL RULEBOOK",
    icon: "rules",
    title: "Rules & Match Formats",
    description:
      "Tournament regulations covering ODI, T20, T10, Test rules, and powerplay overs.",
    footerText: "Read Rules",
    cat: "stats",
  },
];

const PORTALS_BN_TEXT: Record<string, { badgeText: string; title: string; description: string; footerText: string }> = {
  "/play": { badgeText: "এফসিএল অনলাইন", title: "খেলা শুরু করুন", description: "এফসিএল অনলাইনে লগইন করুন, ম্যাচে যোগ দিন এবং ফেসবুক ক্রিকেট লিগের আসল গেমের অভিজ্ঞতা নিন।", footerText: "এফসিএল অনলাইনে প্রবেশ করুন" },
  "/rankings": { badgeText: "লিডারবোর্ড", title: "র‍্যাঙ্কিং ও এমভিপি", description: "সর্বকালের খেলোয়াড় র‍্যাঙ্কিং, এমভিপি রেটিং এবং শীর্ষ চ্যাম্পিয়নশিপ লিডারবোর্ড ঘুরে দেখুন।", footerText: "প্রবেশ করুন" },
  "/records": { badgeText: "রেকর্ড সংগ্রহশালা", title: "হল অব ফেম ও রেকর্ডসমূহ", description: "ঐতিহাসিক অর্জন, সর্বাধিক রান, সর্বোচ্চ উইকেট, হ্যাটট্রিক এবং স্মরণীয় মাইলফলক আবিষ্কার করুন।", footerText: "প্রবেশ করুন" },
  "/news": { badgeText: "সংবাদপত্র", title: "এফসিএল সংবাদ পোর্টাল", description: "সংবাদপত্রের আদলে সাজানো প্রতিবেদন, টুর্নামেন্টের হালনাগাদ খবর, খেলোয়াড় পরিচিতি এবং কমিউনিটির বিজ্ঞপ্তি পড়ুন।", footerText: "সংবাদপত্র খুলুন" },
  "/thrillers": { badgeText: "রোমাঞ্চ", title: "টানটান উত্তেজনার ম্যাচ", description: "শ্বাসরুদ্ধকর ম্যাচ, রোমাঞ্চকর শেষ মুহূর্ত এবং টুর্নামেন্টের স্মরণীয় জয়গুলো আবার উপভোগ করুন।", footerText: "ম্যাচগুলো দেখুন" },
  "/extraordinary": { badgeText: "বীরত্বগাথা", title: "অসাধারণ পারফরম্যান্স", description: "দুর্দান্ত ব্যক্তিগত নৈপুণ্য, ম্যাচজয়ী হ্যাটট্রিক এবং ঝোড়ো পঞ্চাশোর্ধ্ব ইনিংসের সাক্ষী হোন।", footerText: "সেরা নৈপুণ্য দেখুন" },
  "/matches": { badgeText: "ম্যাচ আর্কাইভ", title: "ম্যাচ ডিরেক্টরি ও ইতিহাস", description: "বিভিন্ন বছরের টুর্নামেন্ট, সিরিজ, প্রীতি ম্যাচ এবং টেস্ট ম্যাচের আর্কাইভ ঘুরে দেখুন।", footerText: "প্রবেশ করুন" },
  "/players": { badgeText: "খেলোয়াড় ডিরেক্টরি", title: "খেলোয়াড় ও পরিসংখ্যান কার্ড", description: "নিবন্ধিত সব খেলোয়াড়ের তথ্য দেখুন, অফিসিয়াল পরিসংখ্যান কার্ড পর্যালোচনা করুন এবং PNG কার্ড ডাউনলোড করুন।", footerText: "প্রবেশ করুন" },
  "/memories": { badgeText: "স্মৃতির পাতা", title: "এফসিএল স্মৃতি ও আড্ডা", description: "সোনালি দিনগুলোর গল্প, মজার মুহূর্ত, কমিউনিটির স্মৃতি এবং পুরোনো ছবির অ্যালবাম আবার উপভোগ করুন।", footerText: "প্রবেশ করুন" },
  "/birthday": { badgeText: "জন্মদিনের আয়োজন", title: "জন্মদিন উদযাপন", description: "এফসিএল তারকাদের জন্মদিন উদযাপন করুন, জন্মতারিখ দেখুন এবং স্বয়ংক্রিয়ভাবে তৈরি শুভেচ্ছা কার্ড ডাউনলোড করুন।", footerText: "আয়োজনটি দেখুন" },
  "/gallery": { badgeText: "মিডিয়া হাব", title: "খেলোয়াড়দের ছবির গ্যালারি", description: "খেলোয়াড়দের অফিসিয়াল ছবি দেখুন, নাম দিয়ে খুঁজুন এবং উচ্চ রেজল্যুশনের ছবি ডাউনলোড করুন।", footerText: "গ্যালারি দেখুন" },
  "/rules": { badgeText: "নিয়মাবলি", title: "নিয়মাবলি ও ম্যাচের ধরন", description: "অফিসিয়াল টুর্নামেন্ট নির্দেশিকা, টি-টোয়েন্টি, ওয়ানডে ও টেস্টের নিয়ম এবং পাওয়ার-প্লে বিধিমালা পড়ুন।", footerText: "প্রবেশ করুন" },
  "/guide": { badgeText: "সূচিপত্র", title: "সূচিপত্র — কোথায় কী আছে", description: "সাইটের সব পেজ এক জায়গায়—কোথায় কী আছে বিস্তারিত জেনে সহজে খুঁজে নিন।", footerText: "সূচিপত্র খুলুন" },
};
const FILTER_LABELS_BN: Record<string, string> = { all: "সব", stats: "পরিসংখ্যান", stories: "গল্প ও সংবাদ", fun: "বিনোদন ও মিডিয়া" };
const ROT_WORDS_BN = ["র‍্যাঙ্কিং","রেকর্ড","স্মৃতিচারণ","রোমাঞ্চকর ম্যাচ","কিংবদন্তি","খেলা"];

const FILTERS: { id: "all" | Cat; label: string; icon: ArenaIconId }[] = [
  { id: "all", label: "All", icon: "all" },
  { id: "stats", label: "Stats", icon: "stats" },
  { id: "stories", label: "Stories", icon: "stories" },
  { id: "fun", label: "Fun & Media", icon: "fun" },
];

const ROT_WORDS = [
  { t: "RANKINGS", c: "#f59e0b" },
  { t: "RECORDS", c: "#3b82f6" },
  { t: "MEMORIES", c: "#ec4899" },
  { t: "THRILLERS", c: "#8b5cf6" },
  { t: "LEGENDS", c: "#06b6d4" },
  { t: "THE GAME", c: "#10b981" },
];

const FX_COLORS = ["#f59e0b", "#fbbf24", "#3b82f6", "#06b6d4", "#10b981"];

function FxCanvas({ isDark, high }: { isDark: boolean; high: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef(isDark);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; max: number; size: number; color: string; g: number };
    type Ring = { x: number; y: number; r: number; max: number; life: number; lmax: number; color: string };
    type Ember = { x: number; y: number; vx: number; vy: number; size: number; phase: number; color: string };

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    const sparks: Spark[] = [];
    const rings: Ring[] = [];
    let embers: Ember[] = [];

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = () => FX_COLORS[(Math.random() * FX_COLORS.length) | 0];

    const makeEmbers = () => {
      const n = high ? 10 : 18;
      embers = Array.from({ length: n }, () => ({
        x: rand(0, w),
        y: rand(0, h),
        vx: rand(-0.12, 0.12),
        vy: -rand(0.1, 0.34),
        size: rand(1.1, 2.1),
        phase: rand(0, 6.28),
        color: pick(),
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, high ? 1 : 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (embers.length !== (high ? 10 : 18)) makeEmbers();
    };

    const burst = (x: number, y: number, color?: string) => {
      const n = high ? 10 : 18;
      for (let k = 0; k < n; k++) {
        if (sparks.length > 140) break;
        const a = Math.random() * Math.PI * 2;
        const s = rand(1.4, 5.6);
        sparks.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 0.9,
          life: 0,
          max: rand(26, 48),
          size: rand(1.2, 2.4),
          color: color && Math.random() < 0.75 ? color : pick(),
          g: 0.12,
        });
      }
      rings.push({ x, y, r: 6, max: 52, life: 0, lmax: 24, color: color ?? "#f59e0b" });
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.667, 3);
      last = now;
      ctx.clearRect(0, 0, w, h);
      const dark = darkRef.current;
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      ctx.lineCap = "round";

      for (const e of embers) {
        e.x += (e.vx + Math.sin(e.phase) * 0.14) * dt;
        e.y += e.vy * dt;
        e.phase += 0.018 * dt;
        if (e.y < -10) { e.y = h + 10; e.x = rand(0, w); }
        if (e.x < -10) e.x = w + 10;
        if (e.x > w + 10) e.x = -10;
        ctx.globalAlpha = (dark ? 0.12 : 0.14) + 0.18 * ((Math.sin(e.phase * 2.5) + 1) / 2);
        ctx.fillStyle = e.color;
        ctx.fillRect(e.x, e.y, e.size * 1.4, e.size * 1.4);
      }

      for (let k = rings.length - 1; k >= 0; k--) {
        const r = rings[k];
        r.life += dt;
        r.r += (r.max - r.r) * 0.14 * dt;
        const a = 1 - r.life / r.lmax;
        if (a <= 0) { rings.splice(k, 1); continue; }
        ctx.globalAlpha = a * 0.55;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, 6.283);
        ctx.stroke();
      }

      for (let k = sparks.length - 1; k >= 0; k--) {
        const s = sparks[k];
        s.life += dt;
        if (s.life >= s.max) { sparks.splice(k, 1); continue; }
        s.px = s.x; s.py = s.y;
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vy += s.g * dt;
        const f = Math.pow(0.96, dt);
        s.vx *= f; s.vy *= f;
        ctx.globalAlpha = (1 - s.life / s.max) * 0.85;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x + 0.01, s.y + 0.01);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      const el = t && t.closest ? t.closest("[data-spark]") : null;
      burst(e.clientX, e.clientY, el?.getAttribute("data-spark") ?? undefined);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointerdown", onDown, { passive: true });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [high]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[45]" />;
}

function ScrollBar() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const d = document.documentElement;
        const max = d.scrollHeight - d.clientHeight;
        const p = max > 0 ? d.scrollTop / max : 0;
        if (ref.current) ref.current.style.transform = `scaleX(${p})`;
      });
    };
    window.addEventListener("scroll", on, { passive: true });
    on();
    return () => {
      window.removeEventListener("scroll", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[44] h-[2.5px]">
      <div
        ref={ref}
        className="h-full origin-left"
        style={{
          transform: "scaleX(0)",
          background: "linear-gradient(90deg, #f59e0b, #3b82f6, #10b981)",
        }}
      />
    </div>
  );
}

function SparkLink({
  href,
  children,
  ...rest
}: { href: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const router = useRouter();
  const onClick = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    rest.onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (rest.target === "_blank") return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      /^(lite|balanced)$/.test(document.documentElement.dataset.fclGlobalPerformance || "")
    ) return;
    e.preventDefault();
    window.setTimeout(() => router.push(href), 180);
  };
  return (
    <Link {...rest} href={href} onClick={onClick}>
      {children}
    </Link>
  );
}

function Words({ text, base = 0, className = "" }: { text: string; base?: number; className?: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i} className={`fcl-wd ${className}`} style={{ "--i": base + i } as CSSVars}>
          {w}
          {"\u00A0"}
        </span>
      ))}
    </>
  );
}

function Rotator({ lang = "en" }: { lang?: Lang }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % ROT_WORDS.length), 2400);
    return () => clearInterval(id);
  }, []);
  const w = ROT_WORDS[i];
  return (
    <div className="mt-4 flex items-center gap-2.5">
      <span className="fcl-body text-xs font-bold uppercase tracking-[0.14em]">{lang === "bn" ? "ঘুরে দেখুন" : "Dive into"}</span>
      <span className="fcl-rot-pill" style={{ "--rc": w.c } as CSSVars}>
        <span key={i} className="fcl-rot-w">
          {lang === "bn" ? ROT_WORDS_BN[i] : w.t}
        </span>
      </span>
    </div>
  );
}

function FilterChips({
  value,
  onChange,
  counts,
  lang = "en",
}: {
  value: "all" | Cat;
  onChange: (v: "all" | Cat) => void;
  counts: Record<string, number>;
  lang?: Lang;
}) {
  return (
    <div className="no-sb flex gap-2 overflow-x-auto pb-0.5">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => onChange(f.id)}
          className={`fchip-shell ${value === f.id ? "on" : ""}`}
        >
          <span className="fchip">
            <ArenaIcon id={f.icon} size={14} />
            <span>{lang === "bn" ? FILTER_LABELS_BN[f.id] : f.label}</span>
            <b>{counts[f.id]}</b>
          </span>
        </button>
      ))}
    </div>
  );
}

function HeroArt({ lang = "en" }: { lang?: Lang }) {
  const bn = lang === "bn";
  const [imgSrc, setImgSrc] = useState("/fcl-room.png");
  const [hasError, setHasError] = useState(false);

  return (
    <div className="relative mx-auto w-full max-w-[740px] py-2 sm:px-2">
      <div className="fcl-frame-shell relative aspect-[16/10] w-full">
        <div className="fcl-frame relative flex h-full w-full items-center justify-center overflow-hidden">
          {hasError ? (
            <div className="p-6 text-center">
              <p className="text-sm font-bold uppercase tracking-widest">{bn ? "এফসিএল অনলাইন এরিনা" : "FCL Online Arena"}</p>
            </div>
          ) : (
            <>
              <img
                src={imgSrc}
                alt="FCL Online Arena"
                className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                decoding="async"
                fetchPriority="high"
                onError={() => {
                  if (imgSrc !== "/fcl-room.png") setImgSrc("/fcl-room.png");
                  else setHasError(true);
                }}
              />
              <div className="fcl-frame-vignette pointer-events-none absolute inset-0" aria-hidden="true" />
              <div className="fcl-frame-scanline pointer-events-none absolute inset-x-0 top-0 h-[2px]" aria-hidden="true" />
            </>
          )}
        </div>
      </div>

      {/* 4 Animated Tactical HUD Chips (GPU-composited float loop active on PC + Mobile) */}
      <div className="fcl-chip-shell fcl-hud-float-a absolute -left-2 top-5 sm:-left-4 sm:top-7" style={{ "--chip-c": "#3b82f6" } as CSSVars}>
        <div className="fcl-pill flex items-center gap-2.5 px-3.5 py-2">
          <span className="fcl-live h-2 w-2 rounded-full bg-[#22c55e]" />
          <div>
            <span className="fcl-head block text-[11px] font-bold uppercase tracking-[0.08em]">{bn ? "এফসিএল লাইভ" : "FCL LIVE"}</span>
            <span className="fcl-blue1 font-mono text-[10px] font-semibold">{bn ? "টিম ফিনিক্স · ১৪/২" : "Team Phoenix · 14/2"}</span>
          </div>
        </div>
      </div>

      <div className="fcl-chip-shell fcl-hud-float-b absolute -right-2 top-16 sm:-right-4 sm:top-20" style={{ "--chip-c": "#f43f5e" } as CSSVars}>
        <div className="fcl-pill flex items-center gap-2.5 px-3.5 py-2">
          <div className="fcl-hud-num bg-rose-600 text-white">6</div>
          <div>
            <span className="fcl-rose block text-[11px] font-bold tracking-[0.1em]">{bn ? "আউট" : "OUT"}</span>
            <span className="fcl-pill-sub font-mono text-[10px]">{bn ? "বল ১" : "Ball 1"}</span>
          </div>
        </div>
      </div>

      <div className="fcl-chip-shell fcl-hud-float-c absolute -left-2 bottom-12 sm:-left-4 sm:bottom-14" style={{ "--chip-c": "#06b6d4" } as CSSVars}>
        <div className="fcl-pill flex items-center gap-2.5 px-3.5 py-2">
          <div className="fcl-hud-num bg-[#1d5bd6] text-white">4</div>
          <div>
            <span className="fcl-blue2 block text-[11px] font-bold tracking-[0.06em]">+4 RUN</span>
            <span className="fcl-pill-sub font-mono text-[10px]">{bn ? "বল ২" : "Ball 2"}</span>
          </div>
        </div>
      </div>

      <div className="fcl-chip-shell fcl-hud-float-d absolute -right-2 bottom-2 sm:-right-4 sm:bottom-3" style={{ "--chip-c": "#f59e0b" } as CSSVars}>
        <div className="fcl-pill flex flex-col gap-0.5 px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            <ArenaIcon id="target" size={13} className="fcl-amber" />
            <span className="fcl-amber font-mono text-[11px] font-bold">{bn ? "২৪ বলে ৫৬ রান প্রয়োজন" : "Need 56 off 24"}</span>
          </div>
          <span className="fcl-pill-sub font-mono text-[10px] font-semibold">{bn ? "লক্ষ্য ৭০" : "Target 70"}</span>
        </div>
      </div>
    </div>
  );
}

function PortalCard({ p, index, forceStd }: { p: DeskPortal; index: number; forceStd: boolean }) {
  const { ref, visible } = useReveal<HTMLDivElement>(0.06);
  const size = forceStd ? "std" : p.size ?? "std";
  const span = size === "xl" ? "sm:col-span-2 sm:row-span-2" : size === "wide" ? "sm:col-span-2" : "";

  return (
    <div
      ref={ref}
      className={`${span} transition-all duration-500 ease-out`}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(20px)",
        transitionDelay: `${Math.min(index, 7) * 50}ms`,
      }}
    >
      <SparkLink
        href={p.href}
        data-spark={p.color}
        className={`pc-shell ${size === "xl" ? "pc-shell-xl" : ""}`}
        style={{ "--c": p.color } as CSSVars}
      >
        <span className={`pc ${size === "xl" ? "pc-xl" : ""} ${size === "wide" ? "pc-wide" : ""}`}>
          {/* Clean Monochrome Geometric SVG Watermark (Zero Emojis) */}
          <span className="pc-water" aria-hidden="true">
            <ArenaIcon id={p.icon} size={size === "xl" ? 170 : 88} />
          </span>

          <div className="pc-body">
            <div className="flex items-start justify-between gap-2">
              <span className="pc-ico-shell">
                <span className="pc-ico">
                  <ArenaIcon id={p.icon} size={size === "xl" ? 26 : 19} />
                </span>
              </span>
              <span className="pc-badge">{p.badgeText}</span>
            </div>

            {size === "xl" && (
              <div className="pc-xl-modes mt-6">
                <span>1V1 DUELS</span>
                <span>TEAM MATCHES</span>
                <span>TOURNAMENTS</span>
              </div>
            )}

            <div className="mt-auto pt-5">
              {size === "xl" && (
                <span className="pc-online">
                  <span className="fcl-live h-2 w-2 rounded-full bg-[#09101f]" />
                  ONLINE MATCH ROOM
                </span>
              )}
              <h4
                className={`pc-title font-bold leading-tight ${
                  size === "xl" ? "mt-2.5 text-4xl" : size === "wide" ? "text-2xl" : "text-[19px]"
                }`}
              >
                {p.title}
              </h4>
              <p
                className={`pc-desc mt-1.5 leading-5 ${
                  size === "std" ? "line-clamp-2 text-[13px]" : "max-w-[440px] text-sm"
                }`}
              >
                {p.description}
              </p>

              {size === "xl" ? (
                <span className="pc-cta-wrap">
                  <span className="pc-cta">
                    <span>{p.footerText}</span>
                    <span className="pc-cta-arrow-box">
                      <ArenaIcon id="arrow" size={16} />
                    </span>
                  </span>
                </span>
              ) : (
                <div className="pc-foot mt-3.5 flex items-center justify-between text-xs font-bold uppercase tracking-[0.06em]">
                  <span>{p.footerText}</span>
                  <span className="pc-arrow">
                    <ArenaIcon id="arrow" size={15} />
                  </span>
                </div>
              )}
            </div>
          </div>
        </span>
      </SparkLink>
    </div>
  );
}

function DesktopHome({ isDark, ready, lang, onLangChange }: { isDark: boolean; ready: boolean; lang: Lang; onLangChange: (l: Lang) => void }) {
  const bn = lang === "bn";
  const portals: DeskPortal[] = bn ? PORTALS.map((p) => ({ ...p, ...PORTALS_BN_TEXT[p.href] })) : PORTALS;
  const level = useFclGraphicsLevel();
  const [filter, setFilter] = useState<"all" | Cat>("all");
  const sectionHead = useReveal<HTMLDivElement>(0.15);

  const list = filter === "all" ? portals : portals.filter((p) => p.cat === filter);
  const counts: Record<string, number> = {
    all: PORTALS.length,
    stats: PORTALS.filter((p) => p.cat === "stats").length,
    stories: PORTALS.filter((p) => p.cat === "stories").length,
    fun: PORTALS.filter((p) => p.cat === "fun").length,
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: DESKTOP_STYLES }} />
      {ready && (level === "high" || level === "ultra") && <FxCanvas isDark={isDark} high={level === "high"} />}
      {ready && <ScrollBar />}

      <main
        className={`fcl-root ${isDark ? "fcl-dark" : "fcl-light"} min-h-screen selection:bg-[#f59e0b]/30 ${
          ready ? "block" : "hidden"
        }`}
      >
        <section className="fcl-hero relative overflow-hidden border-b">
          <div className="absolute inset-0 fcl-grid-bg" />
          <div className="fcl-stadium-bg-3d" aria-hidden="true" />
          <div className="fcl-stadium-vignette" aria-hidden="true" />
          <div className="fcl-stadium-spot fcl-spot-r1" aria-hidden="true" />
          <div className="fcl-stadium-spot fcl-spot-r2" aria-hidden="true" />
          <div className="fcl-stadium-spot fcl-spot-l1" aria-hidden="true" />
          <div className="fcl-stadium-spot fcl-spot-l2" aria-hidden="true" />
          <div className="fcl-stadium-spot fcl-spot-m1" aria-hidden="true" />

          <div className="relative mx-auto flex max-w-[1440px] items-center px-6 lg:min-h-[575px]">
            <div className="grid w-full items-center gap-10 pt-20 pb-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12">
              <div className="relative z-30 text-center lg:text-left">
                <div className="fcl-wd mb-5 inline-block" style={{ "--i": 0 } as CSSVars}>
                  <span className="fcl-kicker-shell">
                    <span className="fcl-kicker-inner">
                      <span className="fcl-live h-2 w-2 rounded-full bg-[#22c55e]" />
                      <span>{bn ? "এফসিএল এরিনা · অফিসিয়াল ডিজিটাল হাব" : "FCL ARENA · OFFICIAL DIGITAL HUB"}</span>
                    </span>
                  </span>
                </div>

                <h1 className="fcl-head fcl-arena-display text-5xl font-bold uppercase leading-[0.96] tracking-[-0.02em] md:text-6xl lg:text-[68px]">
                  <span className="block">
                    <Words text={bn ? "মাঠের সীমানা পেরিয়ে" : "THE GAME LIVES"} base={1} />
                  </span>
                  <span className="block">
                    <Words text={bn ? "খেলার উন্মাদনা সর্বত্র।" : "BEYOND THE FIELD."} base={4} className="fcl-grad" />
                  </span>
                  <span className="fcl-subline mt-3 block text-[0.36em] font-bold tracking-[0.04em]">
                    {bn ? "এক খেলা · এক কমিউনিটি · " : "ONE GAME · ONE COMMUNITY · "} <span className="fcl-gold-mark">FCL</span>
                  </span>
                </h1>

                <div className="flex justify-center lg:justify-start">
                  <Rotator lang={lang} />
                </div>

                <p className="fcl-body mx-auto mt-4 max-w-[520px] text-sm leading-7 lg:mx-0">
                  {bn ? "ফেসবুক ক্রিকেট লিগের অফিসিয়াল পোর্টাল—র‍্যাঙ্কিং, রেকর্ড, স্মৃতি আর টানটান ম্যাচের গল্প, সব এক জায়গায়।" : "The official portal of Facebook Cricket League — rankings, record cabinets, memories and high-voltage match stories, all built in one place."}
                </p>

                <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
                  {/* Signature FCL Arena Gold Play CTA */}
                  <SparkLink href="/play" data-spark="#f59e0b" className="btn-gold-shell">
                    <span className="btn-gold">
                      <ArenaIcon id="play" size={17} />
                      <span>{bn ? "খেলা শুরু করুন" : "Play Online"}</span>
                      <span className="btn-gold-arrow">
                        <ArenaIcon id="arrow" size={14} />
                      </span>
                    </span>
                  </SparkLink>

                  <a
                    href="#gateways"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById("gateways")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="btn-primary-shell"
                  >
                    <span className="btn-primary">
                      <span>{bn ? "পোর্টালগুলো ঘুরে দেখুন" : "Explore Portals"}</span>
                      <ArenaIcon id="down" size={15} />
                    </span>
                  </a>

                  <span className="btn-ghost-shell"><span className="btn-ghost"><ArenaIcon id="globe" size={15} /><LangToggle lang={lang} onChange={onLangChange} /></span></span>
                  <SparkLink href="/guide" data-spark="#f59e0b" className="btn-ghost-shell"><span className="btn-ghost"><span aria-hidden="true">🗺️</span><span>{bn ? "সূচিপত্র" : "Guide — সূচিপত্র"}</span></span></SparkLink>
                </div>
              </div>

              <HeroArt lang={lang} />
            </div>
          </div>

          {/* Chamfered Portal Strip */}
          <div className="relative border-t py-3" style={{ borderColor: "var(--line)" }}>
            <div className="mq">
              <div className="mq-track">
                {[0, 1].map((copy) =>
                  portals.map((p) => (
                    <SparkLink
                      key={`${copy}-${p.href}`}
                      href={p.href}
                      data-spark={p.color}
                      className="mq-item-shell"
                      style={{ "--c": p.color } as CSSVars}
                      tabIndex={copy ? -1 : 0}
                      aria-hidden={copy ? true : undefined}
                    >
                      <span className="mq-item">
                        <ArenaIcon id={p.icon} size={13} className="mq-ico" />
                        <span>{p.title}</span>
                      </span>
                    </SparkLink>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="gateways" className="fcl-section relative scroll-mt-20 overflow-hidden px-6 py-14">
          <div className="absolute inset-0 fcl-grid-bg opacity-55" />
          <div className="relative z-10 mx-auto max-w-7xl">
            <div
              ref={sectionHead.ref}
              style={{
                opacity: sectionHead.visible ? 1 : 0,
                transform: sectionHead.visible ? "translateY(0)" : "translateY(18px)",
              }}
              className="mb-7 flex flex-wrap items-end justify-between gap-4 transition-all duration-500 ease-out"
            >
              <div>
                <span className="fcl-eyebrow text-[11px] font-bold uppercase tracking-[0.26em]">
                  {bn ? "এফসিএল নেভিগেশন পোর্টাল" : "FCL Navigation Portals"}
                </span>
                <h2 className="fcl-head fcl-arena-display mt-1.5 text-3xl font-bold uppercase tracking-[0.01em] sm:text-4xl">
                  {bn ? "আপনার গন্তব্য বেছে নিন" : "Choose Your Destination"}
                </h2>
              </div>
              <FilterChips value={filter} onChange={setFilter} counts={counts} lang={lang} />
            </div>

            <div
              key={filter}
              className="grid auto-rows-[minmax(196px,auto)] grid-flow-dense gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {list.map((p, i) => (
                <PortalCard key={p.href} p={p} index={i} forceStd={filter !== "all"} />
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

/* ================================================================
   PAGE ROOT
================================================================ */
// Shows the New Year 2027 Preloader + Greeting on EVERY fresh visit or browser reload,
// while keeping in-app SPA navigation (e.g. Matches -> Home) smooth within the same load.
let hasEnteredArenaThisLoad = false;

export default function Home() {
  const isDark = useIsDark();
  const userReducedMotion = useReducedMotion();
  const level = useFclGraphicsLevel();
  const reducedMotion = userReducedMotion || level === "lite" || level === "balanced";
  const isMobile = useIsMobile();

  const [phase, setPhase] = useState<"loading" | "done">(() =>
    hasEnteredArenaThisLoad ? "done" : "loading"
  );
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("lang");
      const saved = q === "bn" || q === "en" ? q : localStorage.getItem("fcl-lang");
      if (saved === "bn" || saved === "en") setLang(saved);
    } catch {}
    const onLang = (e: Event) => { const l = (e as CustomEvent).detail; if (l === "bn" || l === "en") setLang(l); };
    window.addEventListener("fcl-lang-change", onLang);
    return () => window.removeEventListener("fcl-lang-change", onLang);
  }, []);
  const changeLang = useCallback((l: Lang) => {
    setLang(l);
    try { localStorage.setItem("fcl-lang", l); } catch {}
    document.documentElement.lang = l === "bn" ? "bn" : "en";
    window.dispatchEvent(new CustomEvent("fcl-lang-change", { detail: l }));
  }, []);
  const ready = phase === "done";

  const handlePreloadFinish = useCallback(() => {
    hasEnteredArenaThisLoad = true;
    setPhase("done");
  }, []);

  // Safety net: the splash gate must never block the home page on slow
  // mobile data — force-open after 6s even if the preloader stalls.
  useEffect(() => {
    if (phase !== "loading") return;
    const t = setTimeout(handlePreloadFinish, 6000);
    return () => clearTimeout(t);
  }, [phase, handlePreloadFinish]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PRELOADER_STYLES }} />

      {phase === "loading" && <Preloader onFinish={handlePreloadFinish} isDark={isDark} />}

      {isMobile === null ? null : isMobile ? (
        <MobileHome isDark={isDark} reducedMotion={reducedMotion} ready={ready} lang={lang} onLangChange={changeLang} />
      ) : (
        <DesktopHome isDark={isDark} ready={ready} lang={lang} onLangChange={changeLang} />
      )}
    </>
  );
}

/* ================================================================
   SHARED KEYFRAMES (used by Mobile Orbit Menu)
================================================================ */
const PRELOADER_STYLES = `
@keyframes fu-spin { to { transform: rotate(360deg); } }
`;

/* ================================================================
   STYLES — MOBILE (ORBIT MENU PRESERVED + FCL ARENA CHAMFERED GEOMETRY)
================================================================ */
const MOBILE_STYLES = `
.fcl-universe.fu-hidden { display: none; }

.fcl-universe {
  --fu-cut-sm: polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px);
  --fu-cut-md: polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px);
  --fu-cut-lg: polygon(15px 0, calc(100% - 15px) 0, 100% 15px, 100% calc(100% - 15px), calc(100% - 15px) 100%, 15px 100%, 0 calc(100% - 15px), 0 15px);
  --fu-oct: polygon(28% 0%, 72% 0%, 100% 28%, 100% 72%, 72% 100%, 28% 100%, 0% 72%, 0% 28%);

  --fu-bg: #eef2f7;
  --fu-text: #0b1325;
  --fu-muted: #4f617c;
  --fu-line: #cbd5e1;
  --fu-panel: #ffffff;
  --fu-petal: #f8fafd;
  --fu-core: #ffffff;
  --fu-grid: rgba(29, 91, 214, .055);
  --fu-accent: #f59e0b;
  --fu-blue: #1d5bd6;
  --fu-amber: #b45309;
  --fu-rose: #e11d48;
  --fu-pill: #ffffff;
  --fu-frame: #ffffff;

  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: var(--fu-bg);
  color: var(--fu-text);
  font-family: var(--font-body), var(--font-bengali), sans-serif;
  -webkit-tap-highlight-color: transparent;
}

.fcl-universe.fu-dark {
  --fu-bg: #070c17;
  --fu-text: #f4f7fc;
  --fu-muted: #93a7c8;
  --fu-line: #213458;
  --fu-panel: #0c1427;
  --fu-petal: #0f1a31;
  --fu-core: #0a1223;
  --fu-grid: rgba(148, 163, 184, .04);
  --fu-blue: #60a5fa;
  --fu-amber: #fbbf24;
  --fu-rose: #fb7185;
  --fu-pill: #0b1325;
  --fu-frame: #091120;
}

.fcl-universe *, .fcl-universe *::before, .fcl-universe *::after { box-sizing: border-box; }
.fcl-universe button, .fcl-universe a { touch-action: manipulation; }
.fcl-universe button { cursor: pointer; font: inherit; }
.fcl-universe a { text-decoration: none; color: inherit; }
.fcl-universe button:focus-visible, .fcl-universe a:focus-visible { outline: 2px solid #f59e0b; outline-offset: 3px; }

.fu-background { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: -1; }
.fu-background::before {
  content: "";
  position: absolute;
  inset: 0 0 auto;
  height: clamp(540px, 95svh, 820px);
  background: linear-gradient(180deg, rgba(7, 12, 23, .64), rgba(7, 12, 23, .46) 36%, var(--fu-bg) 100%), url('/fcl-header-stadium.webp') center top / cover no-repeat;
}
.fu-light .fu-background::before {
  background: linear-gradient(180deg, rgba(238, 242, 247, .85), rgba(238, 242, 247, .78) 40%, var(--fu-bg) 100%), url('/fcl-header-stadium.webp') center top / cover no-repeat;
}
.fu-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--fu-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--fu-grid) 1px, transparent 1px);
  background-size: 38px 38px;
}

.fu-shell {
  width: min(460px, 100%);
  margin: 0 auto;
  padding: calc(64px + 12px) 12px max(14px, env(safe-area-inset-bottom));
}

/* Mobile Hero */
.fh-hero { position: relative; margin-bottom: 14px; }

.fh-badge-shell {
  display: inline-block;
  padding: 1.5px;
  clip-path: var(--fu-cut-sm);
  background: linear-gradient(135deg, #f59e0b, #3b82f6);
}
.fh-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  clip-path: var(--fu-cut-sm);
  background: var(--fu-pill);
  color: var(--fu-text);
  font-family: var(--font-arena), sans-serif;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .16em;
}

.fh-title {
  margin: 12px 0 0;
  font-family: var(--font-arena), sans-serif;
  font-size: clamp(27px, 8vw, 35px);
  line-height: 1.02;
  letter-spacing: -.01em;
  font-weight: 700;
  color: var(--fu-text);
}
.fh-line { display: block; }
.fh-grad {
  display: inline-block;
  background: linear-gradient(95deg, #fbbf24 0%, #f59e0b 50%, #60a5fa 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}
.fu-light .fh-grad {
  background: linear-gradient(95deg, #d97706 0%, #1d5bd6 100%);
  -webkit-background-clip: text;
  background-clip: text;
}

.fh-live {
  display: inline-block;
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  animation: fh-pulse 1.8s ease-in-out infinite;
}

.fh-mob-art { position: relative; margin-top: 14px; }

.fh-frame-shell {
  padding: 1.5px;
  clip-path: var(--fu-cut-lg);
  background: linear-gradient(135deg, rgba(245, 158, 11, .75), rgba(59, 130, 246, .55), rgba(6, 182, 212, .65));
}
.fh-frame {
  overflow: hidden;
  clip-path: var(--fu-cut-lg);
  background: var(--fu-frame);
}
.fh-frame img { display: block; width: 100%; height: 178px; object-fit: cover; object-position: center; }

.fh-chip-shell {
  position: absolute;
  padding: 1.5px;
  clip-path: var(--fu-cut-sm);
  background: linear-gradient(135deg, rgba(96, 165, 250, .75), rgba(30, 58, 110, .8));
  animation: fh-chip-float 6s ease-in-out infinite;
}
.fh-chip-delay { animation-delay: 1.4s; }
.fh-chip-1 { left: -3px; top: 12px; background: linear-gradient(135deg, #3b82f6, #06b6d4); }
.fh-chip-2 { right: -3px; top: 46px; background: linear-gradient(135deg, #f43f5e, #fb7185); }
.fh-chip-3 { left: -3px; bottom: 44px; background: linear-gradient(135deg, #3b82f6, #60a5fa); }
.fh-chip-4 { right: -3px; bottom: 10px; background: linear-gradient(135deg, #f59e0b, #fbbf24); }
.fh-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  clip-path: var(--fu-cut-sm);
  background: var(--fu-pill);
}
.fh-chip-col { flex-direction: column; align-items: flex-start; gap: 1px; }
.fh-chip-row { display: flex; align-items: center; gap: 4px; }
.fh-chip b { display: block; font-family: var(--font-arena), sans-serif; font-size: 9.5px; font-weight: 700; line-height: 1.1; color: var(--fu-text); }
.fh-chip small { display: block; font-family: var(--font-mono), monospace; font-size: 8px; line-height: 1.2; color: var(--fu-muted); }
.fh-chip .fh-c-blue { color: var(--fu-blue); }
.fh-chip .fh-c-rose { color: var(--fu-rose); letter-spacing: .06em; }
.fh-chip .fh-c-amber { color: var(--fu-amber); }
.fh-box {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  clip-path: polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px);
  color: #fff;
  font-family: var(--font-mono), monospace;
  font-size: 10px;
  font-weight: 700;
}
.fh-box-rose { background: #e11d48; }
.fh-box-blue { background: #1d5bd6; }

/* Mobile Action Buttons (Gold Play Online + Cobalt Orbit + Bangla) */
.fh-mob-actions { display: grid; grid-template-columns: 1.35fr 1fr; gap: 8px; margin-top: 12px; }

.fh-btn-play-shell {
  display: block;
  padding: 1.5px;
  clip-path: var(--fu-cut-md);
  background: linear-gradient(135deg, #fde68a, #f59e0b);
}
.fh-btn-play {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 10px 11px 10px 13px;
  clip-path: var(--fu-cut-md);
  background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 55%, #ea580c 100%);
  color: #09101f !important;
  font-family: var(--font-arena), sans-serif;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .04em;
}
.fh-btn-arrow {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  clip-path: var(--fu-cut-sm);
  background: #1d5bd6;
  color: #ffffff;
}

.fh-btn-primary-shell {
  display: block;
  padding: 1.5px;
  border: 0;
  clip-path: var(--fu-cut-md);
  background: linear-gradient(135deg, #60a5fa, #1d5bd6);
}
.fh-btn-primary {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 10px 10px;
  clip-path: var(--fu-cut-md);
  background: linear-gradient(180deg, #1d3c74, #122449);
  color: #f8fafc !important;
  font-family: var(--font-arena), sans-serif;
  font-size: 12.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .04em;
}
.fu-light .fh-btn-primary {
  background: linear-gradient(180deg, #1d5bd6, #1644a3);
}

.fh-btn-lang-shell {
  grid-column: 1 / -1;
  display: block;
  padding: 1.5px;
  clip-path: var(--fu-cut-sm);
  background: linear-gradient(90deg, rgba(6, 182, 212, .65), rgba(59, 130, 246, .55));
}
.fh-btn-language {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  padding: 9px 10px;
  clip-path: var(--fu-cut-sm);
  background: var(--fu-panel);
  color: var(--fu-text);
  font-family: var(--font-bengali), sans-serif;
  font-size: 12.5px;
  font-weight: 700;
}
.fh-btn-play-shell:active, .fh-btn-primary-shell:active, .fh-btn-lang-shell:active { transform: scale(.97); }

/* ================= CHAMFERED ARENA ORBIT CONSOLE ================= */
.fu-dashboard { display: block; scroll-margin-top: calc(64px + 4px); }

.fu-console-shell {
  padding: 1.5px;
  clip-path: var(--fu-cut-lg);
  background: linear-gradient(145deg, color-mix(in srgb, var(--fu-accent) 75%, transparent), rgba(59, 130, 246, .45), rgba(30, 58, 110, .8));
  transition: background .3s ease;
}
.fu-console {
  min-width: 0;
  overflow: hidden;
  clip-path: var(--fu-cut-lg);
  background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--fu-accent) 8%, transparent), transparent 64%), var(--fu-panel);
}

.fu-console-top, .fu-console-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fu-console-top { padding: 11px 14px; border-bottom: 1px solid var(--fu-line); }
.fu-console-bottom { padding: 10px 14px; border-top: 1px solid var(--fu-line); }

.fu-breadcrumb {
  display: flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-arena), sans-serif;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .06em;
  min-width: 0;
}
.fu-breadcrumb button {
  border: 0;
  padding: 2px 0;
  background: transparent;
  color: var(--fu-amber);
  font-weight: 700;
}
.fu-breadcrumb > span { color: var(--fu-muted); opacity: .5; }
.fu-breadcrumb strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 700; }

.fu-mode-label {
  font-family: var(--font-mono), monospace;
  color: var(--fu-muted);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: .14em;
  white-space: nowrap;
}

.fu-menu-content { width: 100%; aspect-ratio: 1; position: relative; }
.fu-flower { --pointer-x: 50%; --pointer-y: 50%; position: relative; width: 100%; height: 100%; isolation: isolate; }

.fu-cursor-light {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: radial-gradient(160px circle at var(--pointer-x) var(--pointer-y), color-mix(in srgb, var(--fu-accent) 12%, transparent), transparent 75%);
  pointer-events: none;
}

/* Octagonal / Tactical Reticle Rings */
.fu-orbit { position: absolute; pointer-events: none; }
.fu-orbit-outer {
  inset: 9%;
  border-radius: 50%;
  border: 1px dashed color-mix(in srgb, var(--fu-accent) 42%, var(--fu-line));
}
.fu-orbit-inner {
  inset: 28%;
  border-radius: 50%;
  border: 1px solid var(--fu-line);
}
.fu-orbit-runner {
  position: absolute;
  inset: 9%;
  border-radius: 50%;
  pointer-events: none;
  animation: fu-spin 18s linear infinite;
}
.fu-orbit-runner i {
  position: absolute;
  left: 50%;
  top: -3.5px;
  width: 7px;
  height: 7px;
  background: var(--fu-accent);
  transform: translateX(-50%) rotate(45deg);
}

.fu-connectors {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: var(--fu-accent);
  stroke-width: 1.1;
  opacity: .26;
  pointer-events: none;
}
.fu-connectors path { stroke-dasharray: 4 7; }
.fu-connectors polygon { opacity: .55; }

/* Octagonal Center Core */
.fu-core {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 24%;
  aspect-ratio: 1;
  z-index: 4;
  padding: 2px;
  border: 0;
  clip-path: var(--fu-oct);
  background: linear-gradient(135deg, var(--fu-accent), #3b82f6);
  color: var(--fu-text);
  transition: transform .18s ease, filter .2s ease;
}
.fu-core:active { transform: translate(-50%, -50%) scale(.93); }
.fu-core-inner {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  gap: 2px;
  clip-path: var(--fu-oct);
  background: var(--fu-core);
}
.fu-core img { display: block; width: 52%; height: auto; aspect-ratio: 1; object-fit: contain; }
.fu-core-inner > span {
  font-family: var(--font-arena), sans-serif;
  font-size: 7.5px;
  font-weight: 700;
  letter-spacing: .14em;
  color: var(--fu-amber);
}
.fu-logo-fallback { font-family: var(--font-arena), sans-serif; font-size: 20px; color: #f59e0b; }

/* Chamfered Tactical Pod Petals (Replaces Generic Rounded Blobs!) */
.fu-petals { position: absolute; inset: 0; pointer-events: none; }
.fu-petal-position {
  position: absolute;
  width: 31%;
  height: 24%;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  z-index: 2;
}
.fu-position-0 { left: 50%; top: 16.5%; }
.fu-position-1 { left: 82.5%; top: 50%; }
.fu-position-2 { left: 50%; top: 83.5%; }
.fu-position-3 { left: 17.5%; top: 50%; }

.fu-petal-shell {
  display: block;
  width: 100%;
  height: 100%;
  padding: 1.5px;
  border: 0;
  background: linear-gradient(145deg, var(--item-color), color-mix(in srgb, var(--item-color) 42%, var(--fu-line)));
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
  animation: fu-bloom .45s cubic-bezier(.2,.85,.2,1) both;
  animation-delay: var(--delay);
  transition: transform .18s ease, filter .18s ease;
}
.fu-position-0 .fu-petal-shell { --from-x: 0px; --from-y: 54px; }
.fu-position-1 .fu-petal-shell { --from-x: -54px; --from-y: 0px; }
.fu-position-2 .fu-petal-shell { --from-x: 0px; --from-y: -54px; }
.fu-position-3 .fu-petal-shell { --from-x: 54px; --from-y: 0px; }

.fu-petal {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 100%;
  padding: 6px 4px;
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
  background: linear-gradient(160deg, color-mix(in srgb, var(--item-color) 16%, var(--fu-petal)), var(--fu-petal));
  color: var(--fu-text);
}
.fu-petal-ico-box {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  clip-path: var(--fu-cut-sm);
  background: color-mix(in srgb, var(--item-color) 18%, transparent);
  color: var(--item-color);
  transition: transform .22s ease;
}
.fu-light .fu-petal-ico-box {
  color: color-mix(in srgb, var(--item-color) 75%, #0b1325);
}
.fu-petal strong {
  font-family: var(--font-arena), sans-serif;
  font-size: clamp(10px, 2.9vw, 11.8px);
  font-weight: 700;
  line-height: 1.18;
  text-align: center;
  letter-spacing: .01em;
}
.fu-petal small {
  font-family: var(--font-mono), monospace;
  font-size: 7.5px;
  font-weight: 600;
  letter-spacing: .08em;
  color: var(--fu-muted);
}

.fu-petal-shell:active { transform: scale(.94); filter: brightness(1.12); }
.fu-back-shell { background: var(--fu-line); }
.fu-back-petal { background: var(--fu-panel); }

.fu-instruction {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--fu-muted);
  font-size: 9.5px;
  font-weight: 600;
  line-height: 1.4;
}
.fu-inst-dot {
  width: 6px;
  height: 6px;
  background: var(--fu-accent);
  transform: rotate(45deg);
  flex-shrink: 0;
}
.fu-step {
  font-family: var(--font-mono), monospace;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .08em;
  color: var(--fu-amber);
  white-space: nowrap;
}

/* Chamfered 4-Tab Quick Category Dock */
.fu-dock {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  margin-top: 11px;
}
.fu-dock-shell {
  padding: 1.5px;
  border: 0;
  clip-path: var(--fu-cut-sm);
  background: linear-gradient(180deg, rgba(59, 130, 246, .48), rgba(30, 58, 110, .6));
  transition: transform .15s ease, background .2s ease;
}
.fu-light .fu-dock-shell {
  background: linear-gradient(180deg, rgba(29, 91, 214, .35), rgba(148, 163, 184, .55));
}
.fu-dock-shell.is-active {
  background: linear-gradient(180deg, var(--item-color), color-mix(in srgb, var(--item-color) 65%, #fff));
}
.fu-dock-shell:active { transform: scale(.94); }
.fu-dock-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 50px;
  width: 100%;
  padding: 6px 3px;
  clip-path: var(--fu-cut-sm);
  background: linear-gradient(180deg, #162a50, #0d1a33);
  color: #dce7fa;
  font-family: var(--font-arena), sans-serif;
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .04em;
}
.fu-light .fu-dock-inner {
  background: linear-gradient(180deg, #ffffff, #ebf1fa);
  color: #162847;
}
.fu-dock-shell.is-active .fu-dock-inner {
  background: linear-gradient(180deg, color-mix(in srgb, var(--item-color) 92%, #fff), var(--item-color));
  color: #09101f;
}

.fu-spark-layer { position: fixed; inset: 0; z-index: 80; pointer-events: none; overflow: hidden; }
.fu-burst { position: absolute; width: 0; height: 0; }
.fu-burst i {
  position: absolute; left: -2px; top: -2px; width: 3px; height: 7px;
  background: var(--spark-color);
  animation: fu-spark .48s cubic-bezier(.1,.6,.3,1) both;
}
.fu-spark-ring {
  position: absolute; left: -10px; top: -10px; width: 20px; height: 20px;
  border: 1.5px solid var(--spark-color);
  transform: rotate(45deg);
  animation: fu-ring .45s ease-out both;
}

.fu-sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
}

@keyframes fu-bloom {
  from { opacity: 0; transform: translate(var(--from-x),var(--from-y)) scale(.55); }
  to { opacity: 1; transform: translate(0,0) scale(1); }
}
@keyframes fu-spark {
  0% { opacity: 1; transform: translate(0,0) rotate(var(--turn)) scale(1); }
  100% { opacity: 0; transform: translate(var(--dx),var(--dy)) rotate(var(--turn)) scale(.1); }
}
@keyframes fu-ring { from { opacity: .8; transform: rotate(45deg) scale(.3); } to { opacity: 0; transform: rotate(45deg) scale(2.6); } }
@keyframes fh-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
@keyframes fh-chip-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }

@media (max-width: 350px) {
  .fu-shell { padding-left: 8px; padding-right: 8px; }
  .fh-title { font-size: 25px; }
  .fu-petal strong { font-size: 9px; }
  .fu-petal small { font-size: 6.5px; }
  .fu-dock-inner { font-size: 8.5px; }
}

@media (prefers-reduced-motion: reduce) {
  .fcl-universe *, .fcl-universe *::before, .fcl-universe *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
  .fu-spark-layer { display: none; }
}
`;

/* ================================================================
   STYLES — DESKTOP (FCL ARENA PRO CHAMFERED FRAMES & BROADCAST PALETTE)
================================================================ */
const DESKTOP_STYLES = `
.fcl-root {
  --cut-sm: polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px);
  --cut-md: polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px);
  --cut-lg: polygon(18px 0, calc(100% - 18px) 0, 100% 18px, 100% calc(100% - 18px), calc(100% - 18px) 100%, 18px 100%, 0 calc(100% - 18px), 0 18px);

  --bg: #eef2f7;
  --bg-alt: #e4ebf5;
  --head: #0b1325;
  --text: #3f4f6b;
  --muted: #586a87;
  --line: #cbd5e1;
  --eyebrow: #1d5bd6;
  --blue1: #1d5bd6;
  --blue2: #1d5bd6;
  --amber: #b45309;
  --rose: #e11d48;
  --frame-bg: #ffffff;
  --card-a: #ffffff;
  --card-b: #f4f7fc;
  --pill-bg: #ffffff;
  --pill-sub: #586a87;
  --grid-line: rgba(29, 91, 214, 0.065);

  background: var(--bg);
  color: var(--head);
  font-family: var(--font-body), var(--font-bengali), sans-serif;
  transition: background 0.25s ease, color 0.25s ease;
}

.fcl-root.fcl-dark {
  --bg: #070c17;
  --bg-alt: #091121;
  --head: #f8fafc;
  --text: #b7c6df;
  --muted: #8ea4c8;
  --line: #1d2e50;
  --eyebrow: #fbbf24;
  --blue1: #93c5fd;
  --blue2: #60a5fa;
  --amber: #fbbf24;
  --rose: #fb7185;
  --frame-bg: #0a1326;
  --card-a: #0f1b33;
  --card-b: #0a1224;
  --pill-bg: #0a1326;
  --pill-sub: #9eb3d4;
  --grid-line: rgba(148, 163, 184, 0.045);
}

.fcl-arena-display { font-family: var(--font-arena), var(--font-bengali), sans-serif; }
.fcl-head { color: var(--head); }
.fcl-body { color: var(--text); }
.fcl-eyebrow { font-family: var(--font-arena), sans-serif; color: var(--eyebrow); }
.fcl-blue1 { color: var(--blue1); }
.fcl-blue2 { color: var(--blue2); }
.fcl-amber { color: var(--amber); }
.fcl-rose { color: var(--rose); }
.fcl-pill-sub { color: var(--pill-sub); }
.fcl-section { background: var(--bg); }
.no-sb { scrollbar-width: none; -ms-overflow-style: none; }
.no-sb::-webkit-scrollbar { display: none; }

/* Hero Stadium Backdrop */
.fcl-hero {
  border-color: var(--line);
  background: #070c17;
  perspective: 1200px;
}
.fcl-root.fcl-light .fcl-hero {
  background: #eef2f7;
}
/* Subtle 3D-depth stadium backdrop (stays framed on towers, never drops too low) */
.fcl-stadium-bg-3d {
  position: absolute;
  inset: -4%;
  pointer-events: none;
  background: url('/fcl-header-stadium.webp') center 24% / cover no-repeat;
  transform-origin: center center;
  animation: fcl-stadium-3d-drift 18s ease-in-out infinite alternate;
  will-change: transform;
}
.fcl-root.fcl-light .fcl-stadium-bg-3d {
  opacity: 0.34;
}
@keyframes fcl-stadium-3d-drift {
  0% {
    transform: translate3d(calc(var(--px, 0) * -14px), calc(var(--py, 0) * -8px), 0) scale(1.04) rotateX(0.8deg) rotateY(-0.9deg);
  }
  50% {
    transform: translate3d(calc(var(--px, 0) * -14px + 7px), calc(var(--py, 0) * -8px - 5px), 16px) scale(1.075) rotateX(-0.6deg) rotateY(0.7deg);
  }
  100% {
    transform: translate3d(calc(var(--px, 0) * -14px - 7px), calc(var(--py, 0) * -8px + 4px), 8px) scale(1.055) rotateX(0.5deg) rotateY(0.9deg);
  }
}
/* Darker center stadium depth + clean bottom fade */
.fcl-stadium-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 46% 58% at 50% 48%, rgba(4, 9, 20, 0.78) 0%, rgba(5, 13, 29, 0.56) 52%, rgba(4, 10, 22, 0.24) 100%),
    linear-gradient(90deg, rgba(4, 9, 20, 0.68) 0%, rgba(5, 14, 32, 0.52) 48%, rgba(4, 9, 20, 0.32) 100%),
    linear-gradient(180deg, rgba(4, 9, 20, 0.14) 0%, rgba(4, 9, 20, 0.12) 64%, #070c17 100%);
}
.fcl-root.fcl-light .fcl-stadium-vignette {
  background:
    radial-gradient(ellipse 50% 58% at 50% 48%, rgba(238, 242, 247, 0.90) 0%, rgba(238, 242, 247, 0.78) 60%, rgba(238, 242, 247, 0.62) 100%),
    linear-gradient(180deg, transparent 52%, #eef2f7 100%);
}
/* Staggered subtle stadium light spots (focus & dim across right, rim, and left) */
.fcl-stadium-spot {
  position: absolute;
  border-radius: 9999px;
  pointer-events: none;
  filter: blur(26px);
  mix-blend-mode: screen;
  will-change: opacity, transform;
}
.fcl-root.fcl-light .fcl-stadium-spot {
  display: none;
}
.fcl-spot-r1 {
  right: 3%;
  top: 4%;
  width: 260px;
  height: 260px;
  background: radial-gradient(circle, rgba(254, 243, 199, 0.46), rgba(245, 158, 11, 0.18) 45%, transparent 72%);
  animation: fcl-spot-glow 6.4s ease-in-out infinite;
}
.fcl-spot-r2 {
  right: 11%;
  bottom: 18%;
  width: 220px;
  height: 220px;
  background: radial-gradient(circle, rgba(186, 230, 253, 0.38), rgba(56, 189, 248, 0.15) 46%, transparent 72%);
  animation: fcl-spot-glow 7.8s ease-in-out -2.9s infinite;
}
.fcl-spot-l1 {
  left: 2%;
  top: 5%;
  width: 250px;
  height: 250px;
  background: radial-gradient(circle, rgba(219, 234, 254, 0.40), rgba(59, 130, 246, 0.16) 46%, transparent 72%);
  animation: fcl-spot-glow 7.2s ease-in-out -4.6s infinite;
}
.fcl-spot-l2 {
  left: 8%;
  bottom: 22%;
  width: 190px;
  height: 190px;
  background: radial-gradient(circle, rgba(253, 224, 71, 0.26), rgba(245, 158, 11, 0.10) 48%, transparent 72%);
  animation: fcl-spot-glow 8.6s ease-in-out -1.4s infinite;
}
.fcl-spot-m1 {
  right: 26%;
  top: 22%;
  width: 170px;
  height: 170px;
  background: radial-gradient(circle, rgba(224, 242, 254, 0.28), rgba(56, 189, 248, 0.10) 48%, transparent 72%);
  animation: fcl-spot-glow 9.2s ease-in-out -5.8s infinite;
}
@keyframes fcl-spot-glow {
  0%, 100% { opacity: 0.08; transform: scale(0.92); }
  35% { opacity: 0.78; transform: scale(1.08); }
  62% { opacity: 0.22; transform: scale(0.97); }
  82% { opacity: 0.58; transform: scale(1.04); }
}

.fcl-grid-bg {
  background-image:
    linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
  background-size: 52px 52px;
  -webkit-mask-image: radial-gradient(ellipse 80% 60% at 50% 30%, black 35%, transparent 90%);
  mask-image: radial-gradient(ellipse 80% 60% at 50% 30%, black 35%, transparent 90%);
}

@keyframes fcl-wd {
  from { opacity: 0; transform: translateY(26px); }
  to { opacity: 1; transform: none; }
}
@keyframes fcl-rot-in {
  0% { opacity: 0; transform: translateY(55%); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes fcl-marquee { to { transform: translateX(-50%); } }
@keyframes fcl-hud-a {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -8px, 0); }
}
@keyframes fcl-hud-b {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, 7px, 0); }
}
@keyframes fcl-scan {
  0%, 100% { opacity: 0.35; transform: translateX(-18%); }
  50% { opacity: 0.9; transform: translateX(18%); }
}
@keyframes fcl-live-ring {
  0% { box-shadow: 0 0 0 0 rgba(34,197,94,.55); }
  100% { box-shadow: 0 0 0 10px rgba(34,197,94,0); }
}

.fcl-wd {
  display: inline-block;
  opacity: 0;
  animation: fcl-wd .55s cubic-bezier(.2,.9,.2,1) both;
  animation-delay: calc(var(--i, 0) * 65ms + 100ms);
}
.fcl-kicker-shell {
  display: inline-block;
  padding: 1.5px;
  clip-path: var(--cut-sm);
  background: linear-gradient(90deg, #f59e0b, #3b82f6);
}
.fcl-kicker-inner {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  clip-path: var(--cut-sm);
  background: var(--pill-bg);
  font-family: var(--font-arena), sans-serif;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: var(--head);
}
.fcl-grad {
  background: linear-gradient(95deg, #fbbf24 0%, #f59e0b 48%, #60a5fa 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}
.fcl-light .fcl-grad {
  background: linear-gradient(95deg, #d97706 0%, #1d5bd6 100%);
  -webkit-background-clip: text;
  background-clip: text;
}
.fcl-subline { color: var(--muted); }
.fcl-gold-mark { color: var(--amber); }

.fcl-rot-pill {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  min-width: 112px;
  padding: 3px 11px;
  clip-path: var(--cut-sm);
  background: color-mix(in srgb, var(--rc, #f59e0b) 16%, var(--pill-bg));
  border-left: 2.5px solid var(--rc, #f59e0b);
  font-family: var(--font-arena), sans-serif;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--rc, #fbbf24);
}
.fcl-light .fcl-rot-pill {
  color: color-mix(in srgb, var(--rc, #1d5bd6) 76%, #0b1325);
}
.fcl-rot-w {
  display: inline-block;
  animation: fcl-rot-in 360ms cubic-bezier(.2,.9,.2,1) both;
}
.fcl-live { display: inline-block; animation: fcl-live-ring 1.8s ease-out infinite; }

/* Chamfered Hero Art & HUD Telemetry */
.fcl-frame-shell {
  padding: 2px;
  clip-path: var(--cut-lg);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.78), rgba(59, 130, 246, 0.62), rgba(6, 182, 212, 0.65));
}
.fcl-frame {
  clip-path: var(--cut-lg);
  background: var(--frame-bg);
}
.fcl-chip-shell {
  padding: 1.5px;
  clip-path: var(--cut-sm);
  background: linear-gradient(135deg, var(--chip-c, #3b82f6), color-mix(in srgb, var(--chip-c, #3b82f6) 35%, var(--line)));
  filter: drop-shadow(0 12px 24px rgba(2, 6, 23, 0.35));
}
.fcl-pill {
  clip-path: var(--cut-sm);
  background: var(--pill-bg);
}
.fcl-hud-num {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
  font-family: var(--font-mono), monospace;
  font-size: 12px;
  font-weight: 700;
}
.fcl-frame-vignette {
  background:
    linear-gradient(180deg, rgba(7, 12, 23, 0.25) 0%, transparent 28%, transparent 72%, rgba(7, 12, 23, 0.52) 100%),
    linear-gradient(90deg, rgba(7, 12, 23, 0.22) 0%, transparent 18%, transparent 82%, rgba(7, 12, 23, 0.22) 100%);
}
.fcl-frame-scanline {
  background: linear-gradient(90deg, transparent, #fbbf24, #3b82f6, transparent);
  animation: fcl-scan 5s ease-in-out infinite;
}
.fcl-hud-float-a { animation: fcl-hud-a 4.8s ease-in-out infinite; will-change: transform; }
.fcl-hud-float-b { animation: fcl-hud-b 5.4s ease-in-out infinite; animation-delay: -1.2s; will-change: transform; }
.fcl-hud-float-c { animation: fcl-hud-b 5.1s ease-in-out infinite; animation-delay: -2.4s; will-change: transform; }
.fcl-hud-float-d { animation: fcl-hud-a 4.6s ease-in-out infinite; animation-delay: -0.9s; will-change: transform; }

/* Chamfered Hero CTA Buttons */
.btn-gold-shell {
  display: inline-block;
  padding: 1.5px;
  clip-path: var(--cut-md);
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  transition: transform .18s ease, filter .18s ease;
}
.btn-gold-shell:hover { transform: translateY(-2px); filter: brightness(1.06); }
.btn-gold {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px 11px 20px;
  clip-path: var(--cut-md);
  background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 55%, #ea580c 100%);
  color: #09101f !important;
  font-family: var(--font-arena), sans-serif;
  font-size: 14px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.btn-gold-arrow {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  clip-path: var(--cut-sm);
  background: #1d5bd6;
  color: #ffffff;
  transition: transform .18s ease;
}
.btn-gold-shell:hover .btn-gold-arrow { transform: translateX(3px); }

.btn-primary-shell {
  display: inline-block;
  padding: 1.5px;
  clip-path: var(--cut-md);
  background: linear-gradient(135deg, #60a5fa, #1d5bd6);
  transition: transform .18s ease, filter .18s ease;
}
.btn-primary-shell:hover { transform: translateY(-2px); filter: brightness(1.08); }
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 22px;
  clip-path: var(--cut-md);
  background: linear-gradient(180deg, #1d3c74, #122449);
  color: #ffffff !important;
  font-family: var(--font-arena), sans-serif;
  font-size: 13.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.fcl-light .btn-primary { background: linear-gradient(180deg, #1d5bd6, #1644a3); }

.btn-ghost-shell {
  display: inline-block;
  padding: 1.5px;
  clip-path: var(--cut-md);
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.7), rgba(59, 130, 246, 0.55));
  transition: transform .18s ease;
}
.btn-ghost-shell:hover { transform: translateY(-2px); }
.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  clip-path: var(--cut-md);
  background: var(--pill-bg);
  color: var(--head) !important;
  font-family: var(--font-bengali), sans-serif;
  font-size: 13.5px;
  font-weight: 700;
  transition: background .18s ease, color .18s ease;
}
.btn-ghost-shell:hover .btn-ghost { background: #162b52; color: #ffffff !important; }
.fcl-light .btn-ghost-shell:hover .btn-ghost { background: #1d5bd6; color: #ffffff !important; }

/* Chamfered Marquee Strip */
.mq {
  overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
}
.mq-track { display: flex; width: max-content; animation: fcl-marquee 48s linear infinite; }
.mq:hover .mq-track { animation-play-state: paused; }
.mq-item-shell {
  display: inline-block;
  margin-right: 10px;
  padding: 1.25px;
  clip-path: var(--cut-sm);
  background: color-mix(in srgb, var(--c) 55%, var(--line));
  transition: transform .18s ease;
}
.mq-item-shell:hover { transform: translateY(-2px); }
.mq-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 13px;
  clip-path: var(--cut-sm);
  background: var(--card-a);
  color: var(--head);
  font-family: var(--font-arena), sans-serif;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.mq-ico { color: var(--c); }

/* Chamfered Filter Tabs */
.fchip-shell {
  padding: 1.5px;
  border: 0;
  clip-path: var(--cut-sm);
  background: var(--line);
  cursor: pointer;
  transition: background .18s ease, transform .18s ease;
}
.fchip-shell:hover { transform: translateY(-1px); background: #3b82f6; }
.fchip-shell.on { background: linear-gradient(135deg, #fde68a, #f59e0b); }
.fchip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  clip-path: var(--cut-sm);
  background: var(--card-a);
  color: var(--text);
  font-family: var(--font-arena), sans-serif;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.fchip-shell.on .fchip {
  background: linear-gradient(180deg, #fbbf24, #f59e0b);
  color: #09101f;
}
.fchip b {
  font-family: var(--font-mono), monospace;
  font-size: 10px;
  padding: 1px 6px;
  background: rgba(127, 127, 127, .18);
}

/* ================= FCL ARENA CHAMFERED BENTO PORTAL CARDS ================= */
.pc-shell {
  display: block;
  height: 100%;
  padding: 1.75px;
  clip-path: var(--cut-md);
  background: linear-gradient(145deg, var(--c) 0%, color-mix(in srgb, var(--c) 45%, var(--line)) 55%, var(--c) 100%);
  transition: transform .22s ease, filter .22s ease;
}
.pc-shell-xl {
  clip-path: var(--cut-lg);
  background: linear-gradient(135deg, #fef08a 0%, #f59e0b 50%, #ea580c 100%);
}
.pc-shell:hover {
  transform: translateY(-4px);
  filter: drop-shadow(0 16px 26px color-mix(in srgb, var(--c) 26%, transparent));
}
.pc-shell:active { transform: translateY(-1px) scale(.99); }

.pc {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 198px;
  padding: 20px;
  overflow: hidden;
  clip-path: var(--cut-md);
  background:
    radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--c) 16%, transparent), transparent 60%),
    linear-gradient(160deg, color-mix(in srgb, var(--c) 10%, var(--card-a)), var(--card-b));
  color: var(--head);
}
.pc::before {
  content: "";
  position: absolute;
  top: 0;
  left: 16px;
  right: 16px;
  height: 1.5px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--c) 75%, #fff), transparent);
  opacity: 0.65;
  pointer-events: none;
}
.pc-xl::before {
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.85), transparent);
}
.pc-xl-modes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pc-xl-modes > span {
  padding: 4px 9px;
  clip-path: var(--cut-sm);
  background: rgba(9, 16, 31, 0.14);
  color: #09101f;
  font-family: var(--font-arena), sans-serif;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
}
.pc-xl {
  padding: 28px;
  clip-path: var(--cut-lg);
  background: linear-gradient(125deg, #fde68a 0%, #fbbf24 22%, #f59e0b 62%, #ea580c 100%);
  color: #09101f !important;
}

.pc-body { position: relative; z-index: 2; display: flex; flex-direction: column; flex: 1; }
.pc-water {
  position: absolute;
  z-index: 0;
  right: -8px;
  bottom: -14px;
  color: var(--c);
  opacity: .09;
  pointer-events: none;
  transition: transform .35s ease, opacity .35s ease;
}
.pc-xl .pc-water { color: #09101f; opacity: .09; right: -12px; bottom: -18px; }
.pc-shell:hover .pc-water { transform: scale(1.08); opacity: .15; }

.pc-ico-shell {
  display: inline-block;
  padding: 1.5px;
  clip-path: var(--cut-sm);
  background: color-mix(in srgb, var(--c) 80%, transparent);
}
.pc-xl .pc-ico-shell { background: rgba(9, 16, 31, 0.35); }
.pc-ico {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  clip-path: var(--cut-sm);
  background: color-mix(in srgb, var(--c) 16%, var(--card-b));
  color: var(--c);
}
.fcl-light .pc-ico { color: color-mix(in srgb, var(--c) 76%, #0b1325); }
.pc-xl .pc-ico {
  width: 56px;
  height: 56px;
  background: #0b1325;
  color: #fbbf24;
}

.pc-badge {
  font-family: var(--font-arena), sans-serif;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: .1em;
  padding: 4px 9px;
  clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
  background: color-mix(in srgb, var(--c) 16%, var(--card-b));
  color: var(--c);
  white-space: nowrap;
}
.fcl-light .pc-badge { color: color-mix(in srgb, var(--c) 72%, #0b1325); }
.pc-xl .pc-badge {
  background: rgba(9, 16, 31, 0.14);
  color: #09101f;
}

.pc-online {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-arena), sans-serif;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: .14em;
  color: #09101f;
  opacity: .85;
}
.pc-title { font-family: var(--font-arena), var(--font-bengali), sans-serif; color: var(--head); }
.pc-xl .pc-title { color: #09101f; }
.pc-desc { color: var(--text); }
.pc-xl .pc-desc { color: #1c2434; font-weight: 600; }

.pc-cta-wrap { display: inline-block; margin-top: 22px; }
.pc-cta {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px 10px 18px;
  clip-path: var(--cut-sm);
  background: #0b1325;
  color: #ffffff;
  font-family: var(--font-arena), sans-serif;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.pc-cta-arrow-box {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  clip-path: var(--cut-sm);
  background: #1d5bd6;
  color: #ffffff;
  transition: transform .2s ease;
}
.pc-shell:hover .pc-cta-arrow-box { transform: translateX(3px); }

.pc-foot {
  font-family: var(--font-arena), sans-serif;
  color: var(--c);
}
.fcl-light .pc-foot { color: color-mix(in srgb, var(--c) 72%, #0b1325); }
.pc-arrow { display: inline-flex; transition: transform .2s ease; }
.pc-shell:hover .pc-arrow { transform: translateX(4px); }

@media (min-width: 761px) and (max-width: 1023px) {
  .fcl-root .fcl-hero > .relative.mx-auto { padding-top: 16px; }
}

@media (prefers-reduced-motion: reduce) {
  .fcl-root *, .fcl-root *::before, .fcl-root *::after {
    animation-duration: .001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .001ms !important;
  }
  .fcl-wd { opacity: 1; }
}
`;
