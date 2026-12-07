"use client";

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

      if (theme === "dark" || theme === "light") {
        return theme === "dark";
      }

      const classes = `${html.className} ${body.className}`.toLowerCase();

      if (/\blight\b/.test(classes)) return false;
      if (/\bdark\b/.test(classes)) return true;

      const scheme = html.style.colorScheme;

      if (scheme === "dark" || scheme === "light") {
        return scheme === "dark";
      }

      try {
        const saved = localStorage.getItem("theme");

        if (saved === "dark" || saved === "light") {
          return saved === "dark";
        }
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

/** null = এখনো জানা যায়নি (প্রথম রেন্ডার), true = মোবাইল, false = পিসি/ট্যাবলেট */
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
   PRELOADER
================================================================ */
function Preloader({
  onFinish,
  isDark,
}: {
  onFinish: () => void;
  isDark: boolean;
}) {
  const [fadeOut, setFadeOut] = useState(false);
  const [pct, setPct] = useState(0);
  const [logoError, setLogoError] = useState(false);

  const finishRef = useRef(onFinish);
  const doneRef = useRef(false);
  const skipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    finishRef.current = onFinish;
  });

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    finishRef.current();
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 760px)").matches;
    const DURATION = reduced ? 700 : small ? 1500 : 3200;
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
      if (p < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    const t1 = setTimeout(() => setFadeOut(true), DURATION - 400);
    const t2 = setTimeout(finish, DURATION);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      if (skipTimer.current) clearTimeout(skipTimer.current);
    };
  }, [finish]);

  const skip = () => {
    if (fadeOut) return;
    setFadeOut(true);
    skipTimer.current = setTimeout(finish, 300);
  };

  return (
    <div
      role="status"
      aria-label="FCL লোড হচ্ছে"
      onClick={skip}
      className={`pl-root ${isDark ? "pl-dark" : "pl-light"} ${fadeOut ? "is-out" : ""}`}
    >
      <div className="pl-grid" aria-hidden="true" />
      <div className="pl-glow pl-glow-a" aria-hidden="true" />
      <div className="pl-glow pl-glow-b" aria-hidden="true" />

      <div className="pl-center">
        <div className="pl-logo-wrap">
          <div className="pl-ring" />
          <div className="pl-orbit">
            <i />
          </div>
          <div className="pl-disc">
            {logoError ? (
              <strong className="pl-fallback">FCL</strong>
            ) : (
              <img
                src="/fcl-logo.png"
                alt="এফসিএল লোগো"
                className="pl-logo"
                width={64}
                height={64}
                draggable={false}
                onError={() => setLogoError(true)}
              />
            )}
          </div>
        </div>

        <h2 className="pl-title" aria-label="এফসিএল ক্রিকেট">
          {"FCL CRICKET".split("").map((ch, i) => (
            <span
              key={i}
              className={`pl-letter ${i >= 4 ? "is-amber" : ""}`}
              style={{ "--i": i } as CSSVars}
              aria-hidden="true"
            >
              {ch === " " ? "\u00A0" : ch}
            </span>
          ))}
        </h2>

        <p className="pl-sub">প্রস্তুত হচ্ছে</p>

        <div className="pl-bar">
          <div style={{ width: `${pct}%` }} />
        </div>
        <span className="pl-pct">{pct}%</span>
        <span className="pl-skip">এড়িয়ে যেতে স্ক্রিনে যেকোনো স্থানে ট্যাপ করুন</span>
      </div>
    </div>
  );
}

/* ================================================================
   📱 MOBILE VIEW
================================================================ */
type Portal = {
  href: string;
  icon: string;
  title: string;
  english: string;
  description: string;
};

type MenuGroup = {
  id: string;
  icon: string;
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
    icon: "🏆",
    title: "তারকাদের মঞ্চ",
    short: "স্ট্যাটস",
    english: "পরিসংখ্যান ও কিংবদন্তি",
    color: "#f59e0b",
    description: "র‍্যাঙ্কিং, রেকর্ড আর আপনার প্রিয় ক্রিকেটারের পরিসংখ্যান।",
    items: [
      { href: "/rankings", icon: "👑", title: "র‍্যাঙ্কিং ও এমভিপি", english: "র‍্যাঙ্কিং ও এমভিপি", description: "সেরা খেলোয়াড়, এমভিপি রেটিং ও লিডারবোর্ড।" },
      { href: "/records", icon: "🏆", title: "রেকর্ডবুক", english: "হল অব ফেম ও রেকর্ডসমূহ", description: "সেঞ্চুরি, হ্যাটট্রিক আর ইতিহাস গড়া সব অর্জন।" },
      { href: "/players", icon: "🏏", title: "প্লেয়ার প্রোফাইল", english: "খেলোয়াড় ও পরিসংখ্যান কার্ড", description: "খেলোয়াড়দের পরিচিতি ও অফিসিয়াল স্ট্যাট কার্ড।" },
    ],
  },
  {
    id: "arena",
    icon: "⚡",
    title: "ম্যাচের দুনিয়া",
    short: "ম্যাচ",
    english: "ম্যাচের আঙিনা",
    color: "#a78bfa",
    description: "পুরোনো ম্যাচ থেকে শেষ বলের রোমাঞ্চ—সব এক জায়গায়।",
    items: [
      { href: "/matches", icon: "🏟️", title: "ম্যাচ আর্কাইভ", english: "ম্যাচ ডিরেক্টরি ও ইতিহাস", description: "টুর্নামেন্ট, সিরিজ ও ঐতিহাসিক ম্যাচের সংগ্রহ।" },
      { href: "/thrillers", icon: "⚡", title: "হাই ভোল্টেজ", english: "টানটান উত্তেজনার ম্যাচ", description: "শেষ মুহূর্তের উত্তেজনা আর অবিশ্বাস্য সব ফিনিশ।" },
      { href: "/extraordinary", icon: "💎", title: "অসাধারণ নৈপুণ্য", english: "অসাধারণ পারফরম্যান্স", description: "ম্যাচজয়ী ইনিংস ও অবিস্মরণীয় ব্যক্তিগত পারফরম্যান্স।" },
    ],
  },
  {
    id: "community",
    icon: "💙",
    title: "আমাদের এফসিএল",
    short: "কমিউনিটি",
    english: "আমাদের কমিউনিটি",
    color: "#f472b6",
    description: "খবর, জন্মদিন আর একসঙ্গে কাটানো প্রিয় মুহূর্তগুলো।",
    items: [
      { href: "/news", icon: "📰", title: "এফসিএল সংবাদ", english: "এফসিএল সংবাদ পোর্টাল", description: "টুর্নামেন্ট আপডেট, কমিউনিটি সংবাদ ও বিশেষ প্রতিবেদন।" },
      { href: "/memories", icon: "🎞️", title: "স্মৃতি ও আড্ডা", english: "এফসিএল স্মৃতি ও আড্ডা", description: "পুরোনো দিনের গল্প, হাসি আর জমে থাকা স্মৃতি।" },
      { href: "/birthday", icon: "🎂", title: "জন্মদিনের উৎসব", english: "জন্মদিন উদযাপন", description: "এফসিএল তারকাদের জন্মদিন ও শুভেচ্ছা কার্ড।" },
    ],
  },
  {
    id: "play",
    icon: "🎮",
    title: "প্লে ও এক্সপ্লোর",
    short: "এক্সপ্লোর",
    english: "খেলুন ও ঘুরে দেখুন",
    color: "#22d3ee",
    description: "মাঠে নামুন, নিয়ম জানুন অথবা ঘুরে দেখুন ফটো গ্যালারি।",
    items: [
      { href: "/play", icon: "🎮", title: "খেলা শুরু করুন", english: "এফসিএল অনলাইনে খেলুন", description: "ফেসবুক ক্রিকেট লিগের মূল গেমে প্রবেশ করুন।" },
      { href: "/gallery", icon: "📸", title: "ফটো গ্যালারি", english: "খেলোয়াড়দের ছবির গ্যালারি", description: "খেলোয়াড়দের ছবি দেখুন ও ডাউনলোড করুন।" },
      { href: "/rules", icon: "📜", title: "খেলার নিয়ম", english: "নিয়মাবলি ও ম্যাচের ধরন", description: "অফিসিয়াল গাইডলাইন ও বিভিন্ন ম্যাচ ফরম্যাট।" },
    ],
  },
];

function ArrowIcon({ back = false }: { back?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ transform: back ? "rotate(180deg)" : undefined }}
    >
      <path
        d="M5 12h14m-6-6 6 6-6 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const HERO_LIGHT = "/fcl-room.png";
const HERO_FULL = "/fcl-room.png";

function MobileHome({
  isDark,
  reducedMotion,
  ready,
}: {
  isDark: boolean;
  reducedMotion: boolean;
  ready: boolean;
}) {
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
    MENU_GROUPS.find((group) => group.id === activeGroupId) ?? null;

  const previewGroup =
    activeGroup ??
    MENU_GROUPS.find((group) => group.id === previewId) ??
    null;

  const accent = previewGroup?.color ?? "#60a5fa";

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
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
        return;
      }

      if (event.key === "Escape") {
        if (activeGroupId) {
          event.preventDefault();
          setActiveGroupId(null);
          setPreviewId(null);
          setAnnouncement("মূল মেনুতে ফিরে এসেছেন।");
          centerRef.current?.focus({ preventScroll: true });
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ready, activeGroupId]);

  function openGroup(group: MenuGroup) {
    setActiveGroupId(group.id);
    setPreviewId(null);
    setAnnouncement(`${group.title}: তিনটি অপশন খোলা হয়েছে।`);
    centerRef.current?.focus({ preventScroll: true });
  }

  function goHome() {
    setActiveGroupId(null);
    setPreviewId(null);
    setAnnouncement("মূল মেনুতে ফিরে এসেছেন।");
    centerRef.current?.focus({ preventScroll: true });
  }

  function toggleGroup(group: MenuGroup) {
    if (activeGroupId === group.id) {
      goHome();
    } else {
      openGroup(group);
    }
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
    }, 600);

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
        className={`fcl-universe ${isDark ? "fu-dark" : "fu-light"} ${
          ready ? "" : "fu-hidden"
        }`}
        style={{ "--fu-accent": accent } as CSSVars}
        onPointerDown={createSpark}
      >
        <div className="fu-background" aria-hidden="true">
          <div className="fu-grid" />
          <div className="fu-glow fu-glow-a" />
          <div className="fu-glow fu-glow-b" />
          <div className="fu-square fu-square-a" />
          <div className="fu-square fu-square-b" />
        </div>

        <div className="fu-shell">
          {/* ================= HERO — MOBILE ================= */}
          <section className="fh-hero fh-mob" aria-label="এফসিএল হোমপেজের প্রধান অংশ">
            <div className="fh-badge">
              <span className="fh-live" />
              এফসিএল • ডিজিটাল গেটওয়ে হাব
            </div>

            <h2 className="fh-title">
              <span className="fh-line">খেলার উন্মাদনা</span>
              <span className="fh-line">
                <span className="fh-grad">মাঠের সীমানা পেরিয়ে।</span>
              </span>
            </h2>

            <div className="fh-mob-art">
              <div className="fh-frame">
                <img
                  src={heroSrc}
                  alt="এফসিএল অনলাইন"
                  width={460}
                  height={175}
                  draggable={false}
                  decoding="async"
                  fetchPriority="high"
                  onError={() => {
                    if (heroSrc !== HERO_FULL) setHeroSrc(HERO_FULL);
                  }}
                />
              </div>

              <div className="fh-chip fh-chip-1">
                <span className="fh-live" />
                <div>
                  <b>এফসিএল লাইভ</b>
                  <small className="fh-c-blue">ফিনিক্স · ১৪/২</small>
                </div>
              </div>

              <div className="fh-chip fh-chip-2 fh-chip-delay">
                <span className="fh-box fh-box-rose">৬</span>
                <div>
                  <b className="fh-c-rose">আউট</b>
                  <small>বল ১</small>
                </div>
              </div>

              <div className="fh-chip fh-chip-3">
                <span className="fh-box fh-box-blue">৪</span>
                <div>
                  <b className="fh-c-blue">+৪ রান</b>
                  <small>বল ২</small>
                </div>
              </div>

              <div className="fh-chip fh-chip-4 fh-chip-delay fh-chip-col">
                <div className="fh-chip-row">
                  <span>🎯</span>
                  <b className="fh-c-amber">২৪ বলে ৫৬ রান প্রয়োজন</b>
                </div>
                <small>লক্ষ্য ৭০</small>
              </div>
            </div>

            <div className="fh-mob-actions">
              <button
                type="button"
                className="fh-btn-primary"
                data-accent="#1877F2"
                onClick={scrollToMenu}
              >
                মেনু দেখুন ↓
              </button>
              <Link
                href="/play"
                prefetch={false}
                className="fh-btn-play"
                data-accent="#22c55e"
              >
                <span className="fh-live" />
                🎮 খেলুন
              </Link>
              <Link href="/" prefetch={false} className="fh-btn-language" data-accent="#3b82f6" lang="en">
                🌐 English Version
              </Link>
            </div>
          </section>

          {/* ================= FLOWER MENU ================= */}
          <section className="fu-dashboard" aria-label="এফসিএল ইন্টারঅ্যাকটিভ নেভিগেশন">
            <div className="fu-console" id="fu-menu">
              <div className="fu-console-top">
                <div className="fu-breadcrumb">
                  <button type="button" onClick={goHome}>
                    FCL
                  </button>
                  <span>/</span>
                  <strong>{activeGroup?.title ?? "মূল মেনু"}</strong>
                </div>

                <span className="fu-mode-label">অরবিট মেনু</span>
              </div>

              <div className="fu-menu-content">
                <div
                  className="fu-flower"
                  onPointerMove={followPointer}
                  onPointerLeave={() => setPreviewId(null)}
                >
                  <div className="fu-cursor-light" aria-hidden="true" />

                  <div className="fu-orbit fu-orbit-outer" aria-hidden="true" />
                  <div className="fu-orbit fu-orbit-inner" aria-hidden="true" />
                  <div className="fu-orbit-runner" aria-hidden="true">
                    <i />
                  </div>

                  <svg className="fu-connectors" viewBox="0 0 500 500" aria-hidden="true">
                    <path d="M250 250V82 M250 250H418 M250 250V418 M250 250H82" />
                    <circle cx="250" cy="250" r="84" />
                  </svg>

                  <button
                    ref={centerRef}
                    type="button"
                    className={`fu-core ${activeGroup ? "fu-core-open" : ""}`}
                    onClick={goHome}
                    data-accent={accent}
                    aria-label={
                      activeGroup ? "মূল FCL মেনুতে ফিরে এসেছেন।" : "FCL মূল মেনু"
                    }
                  >
                    <span className="fu-core-halo" aria-hidden="true" />
                    <span className="fu-core-inner">
                      {logoError ? (
                        <strong className="fu-logo-fallback">FCL</strong>
                      ) : (
                        <img
                          src="/fcl-logo.png"
                          alt=""
                          width={62}
                          height={62}
                          onError={() => setLogoError(true)}
                          draggable={false}
                        />
                      )}
                      <span>{activeGroup ? "↩ মূল মেনু" : "অন্বেষণ করুন"}</span>
                    </span>
                  </button>

                  <nav
                    key={activeGroup?.id ?? "root"}
                    className="fu-petals"
                    aria-label={
                      activeGroup ? `${activeGroup.title} সাবমেনু` : "এফসিএল বিভাগসমূহ"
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
                                "--delay": `${index * 65}ms`,
                              } as CSSVars
                            }
                          >
                            <Link
                              href={item.href}
                              prefetch={false}
                              className="fu-petal fu-leaf"
                              data-accent={activeGroup.color}
                            >
                              <span className="fu-petal-shine" />
                              <span className="fu-petal-icon" aria-hidden="true">
                                {item.icon}
                              </span>
                              <strong>{item.title}</strong>
                              <small>প্রবেশ করুন ↗</small>
                            </Link>
                          </div>
                        ))
                      : MENU_GROUPS.map((group, index) => (
                          <div
                            key={group.id}
                            className={`fu-petal-position fu-position-${index}`}
                            style={
                              {
                                "--item-color": group.color,
                                "--delay": `${index * 65}ms`,
                              } as CSSVars
                            }
                          >
                            <button
                              type="button"
                              className="fu-petal"
                              data-accent={group.color}
                              onClick={() => openGroup(group)}
                              onPointerEnter={() => setPreviewId(group.id)}
                              onFocus={() => setPreviewId(group.id)}
                              onBlur={() => setPreviewId(null)}
                            >
                              <span className="fu-petal-shine" />
                              <span className="fu-petal-icon" aria-hidden="true">
                                {group.icon}
                              </span>
                              <strong>{group.title}</strong>
                              <small>{group.items.length}টি অপশন · খুলুন</small>
                            </button>
                          </div>
                        ))}

                    {activeGroup && (
                      <div
                        className="fu-petal-position fu-position-3"
                        style={
                          {
                            "--item-color": "#94a3b8",
                            "--delay": "195ms",
                          } as CSSVars
                        }
                      >
                        <button
                          type="button"
                          className="fu-petal fu-back-petal"
                          onClick={goHome}
                          data-accent="#94a3b8"
                        >
                          <span className="fu-petal-icon" aria-hidden="true">
                            <ArrowIcon back />
                          </span>
                          <strong>ফিরে যান</strong>
                          <small>মূল মেনু</small>
                        </button>
                      </div>
                    )}
                  </nav>
                </div>
              </div>

              <div className="fu-console-bottom">
                <span className="fu-instruction">
                  <span aria-hidden="true">{activeGroup ? "↗" : "✦"}</span>
                  {activeGroup
                    ? "অপশন বেছে নিন · মাঝখানে ট্যাপ করলে মূল মেনুতে ফিরুন"
                    : "পাপড়িতে ট্যাপ করুন · খুলবে নতুন অপশন"}
                </span>
                <span className="fu-step">{activeGroup ? "02 / 02" : "01 / 02"}</span>
              </div>
            </div>

            {/* 📱 মোবাইল ডক */}
            <nav className="fu-dock" aria-label="দ্রুত ক্যাটেগরি নেভিগেশন">
              {MENU_GROUPS.map((group) => {
                const isActive = activeGroupId === group.id;

                return (
                  <button
                    key={group.id}
                    type="button"
                    className={isActive ? "is-active" : ""}
                    data-accent={group.color}
                    style={{ "--item-color": group.color } as CSSVars}
                    aria-pressed={isActive}
                    onClick={() => toggleGroup(group)}
                  >
                    <span aria-hidden="true">{group.icon}</span>
                    <span>{group.short}</span>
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
              {Array.from({ length: 8 }, (_, index) => {
                const angle = (index / 8) * Math.PI * 2;
                const distance = 30 + (index % 3) * 13;

                return (
                  <i
                    key={index}
                    style={
                      {
                        "--dx": `${Math.cos(angle) * distance}px`,
                        "--dy": `${Math.sin(angle) * distance}px`,
                        "--turn": `${index * 45}deg`,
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
   🖥️ DESKTOP VIEW
================================================================ */
function useReveal<T extends HTMLElement>(threshold = 0.15) {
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
  badgeIcon: string;
  cornerIcon: string;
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
    color: "#1877F2",
    badgeText: "এফসিএল অনলাইন",
    badgeIcon: "🏏",
    cornerIcon: "🎮",
    title: "খেলা শুরু করুন",
    description:
      "এফসিএল অনলাইনে লগইন করুন, ম্যাচে যোগ দিন এবং ফেসবুক ক্রিকেট লিগের আসল গেমের অভিজ্ঞতা নিন।",
    footerText: "এফসিএল অনলাইনে প্রবেশ করুন",
    cat: "fun",
    size: "xl",
    featured: true,
  },
  {
    href: "/rankings",
    color: "#f59e0b",
    badgeText: "লিডারবোর্ড",
    badgeIcon: "👑",
    cornerIcon: "⭐",
    title: "র‍্যাঙ্কিং ও এমভিপি",
    description:
      "সর্বকালের খেলোয়াড় র‍্যাঙ্কিং, এমভিপি রেটিং এবং শীর্ষ চ্যাম্পিয়নশিপ লিডারবোর্ড ঘুরে দেখুন।",
    footerText: "প্রবেশ করুন",
    cat: "stats",
    size: "wide",
    featured: true,
  },
  {
    href: "/records",
    color: "#3b82f6",
    badgeText: "রেকর্ড সংগ্রহশালা",
    badgeIcon: "🏆",
    cornerIcon: "📜",
    title: "হল অব ফেম ও রেকর্ডসমূহ",
    description:
      "ঐতিহাসিক অর্জন, সর্বাধিক রান, সর্বোচ্চ উইকেট, হ্যাটট্রিক এবং স্মরণীয় মাইলফলক আবিষ্কার করুন।",
    footerText: "প্রবেশ করুন",
    cat: "stats",
    featured: true,
  },
  {
    href: "/news",
    color: "#ef4444",
    badgeText: "সংবাদপত্র",
    badgeIcon: "📰",
    cornerIcon: "🗞️",
    title: "এফসিএল সংবাদ পোর্টাল",
    description:
      "সংবাদপত্রের আদলে সাজানো প্রতিবেদন, টুর্নামেন্টের হালনাগাদ খবর, খেলোয়াড় পরিচিতি এবং কমিউনিটির বিজ্ঞপ্তি পড়ুন।",
    footerText: "সংবাদপত্র খুলুন",
    cat: "stories",
  },
  {
    href: "/thrillers",
    color: "#a855f7",
    badgeText: "রোমাঞ্চ",
    badgeIcon: "⚡",
    cornerIcon: "🔥",
    title: "টানটান উত্তেজনার ম্যাচ",
    description:
      "শ্বাসরুদ্ধকর ম্যাচ, রোমাঞ্চকর শেষ মুহূর্ত এবং টুর্নামেন্টের স্মরণীয় জয়গুলো আবার উপভোগ করুন।",
    footerText: "ম্যাচগুলো দেখুন",
    cat: "stories",
    featured: true,
  },
  {
    href: "/extraordinary",
    color: "#22d3ee",
    badgeText: "বীরত্বগাথা",
    badgeIcon: "🌟",
    cornerIcon: "💎",
    title: "অসাধারণ পারফরম্যান্স",
    description:
      "দুর্দান্ত ব্যক্তিগত নৈপুণ্য, ম্যাচজয়ী হ্যাটট্রিক এবং ঝোড়ো পঞ্চাশোর্ধ্ব ইনিংসের সাক্ষী হোন।",
    footerText: "সেরা নৈপুণ্য দেখুন",
    cat: "stories",
  },
  {
    href: "/matches",
    color: "#22c55e",
    badgeText: "ম্যাচ আর্কাইভ",
    badgeIcon: "📅",
    cornerIcon: "🏟️",
    title: "ম্যাচ ডিরেক্টরি ও ইতিহাস",
    description:
      "বিভিন্ন বছরের টুর্নামেন্ট, সিরিজ, প্রীতি ম্যাচ এবং টেস্ট ম্যাচের আর্কাইভ ঘুরে দেখুন।",
    footerText: "প্রবেশ করুন",
    cat: "stats",
  },
  {
    href: "/players",
    color: "#38bdf8",
    badgeText: "খেলোয়াড় ডিরেক্টরি",
    badgeIcon: "👥",
    cornerIcon: "🏏",
    title: "খেলোয়াড় ও পরিসংখ্যান কার্ড",
    description:
      "নিবন্ধিত সব খেলোয়াড়ের তথ্য দেখুন, অফিসিয়াল পরিসংখ্যান কার্ড পর্যালোচনা করুন এবং PNG কার্ড ডাউনলোড করুন।",
    footerText: "প্রবেশ করুন",
    cat: "stats",
  },
  {
    href: "/memories",
    color: "#f472b6",
    badgeText: "স্মৃতির পাতা",
    badgeIcon: "📖",
    cornerIcon: "🎞️",
    title: "এফসিএল স্মৃতি ও আড্ডা",
    description:
      "সোনালি দিনগুলোর গল্প, মজার মুহূর্ত, কমিউনিটির স্মৃতি এবং পুরোনো ছবির অ্যালবাম আবার উপভোগ করুন।",
    footerText: "প্রবেশ করুন",
    cat: "stories",
  },
  {
    href: "/birthday",
    color: "#ec4899",
    badgeText: "জন্মদিনের আয়োজন",
    badgeIcon: "🎂",
    cornerIcon: "🎉",
    title: "জন্মদিন উদযাপন",
    description:
      "এফসিএল তারকাদের জন্মদিন উদযাপন করুন, জন্মতারিখ দেখুন এবং স্বয়ংক্রিয়ভাবে তৈরি শুভেচ্ছা কার্ড ডাউনলোড করুন।",
    footerText: "আয়োজনটি দেখুন",
    cat: "fun",
  },
  {
    href: "/gallery",
    color: "#60a5fa",
    badgeText: "মিডিয়া হাব",
    badgeIcon: "🖼️",
    cornerIcon: "📸",
    title: "খেলোয়াড়দের ছবির গ্যালারি",
    description:
      "খেলোয়াড়দের অফিসিয়াল ছবি দেখুন, নাম দিয়ে খুঁজুন এবং উচ্চ রেজল্যুশনের ছবি ডাউনলোড করুন।",
    footerText: "গ্যালারি দেখুন",
    cat: "fun",
  },
  {
    href: "/rules",
    color: "#c084fc",
    badgeText: "নিয়মাবলি",
    badgeIcon: "📜",
    cornerIcon: "⚖️",
    title: "নিয়মাবলি ও ম্যাচের ধরন",
    description:
      "অফিসিয়াল টুর্নামেন্ট নির্দেশিকা, টি-টোয়েন্টি, ওয়ানডে ও টেস্টের নিয়ম এবং পাওয়ার-প্লে বিধিমালা পড়ুন।",
    footerText: "প্রবেশ করুন",
    cat: "stats",
  },
];

const FILTERS: { id: "all" | Cat; label: string; icon: string }[] = [
  { id: "all", label: "সব", icon: "✨" },
  { id: "stats", label: "পরিসংখ্যান", icon: "📊" },
  { id: "stories", label: "গল্প ও সংবাদ", icon: "📰" },
  { id: "fun", label: "বিনোদন ও মিডিয়া", icon: "🎮" },
];

const ROT_WORDS = [
  { t: "র‍্যাঙ্কিং", c: "#f59e0b" },
  { t: "রেকর্ড", c: "#3b82f6" },
  { t: "স্মৃতিচারণ", c: "#ec4899" },
  { t: "রোমাঞ্চকর ম্যাচ", c: "#a855f7" },
  { t: "কিংবদন্তি", c: "#22d3ee" },
  { t: "খেলা", c: "#22c55e" },
];

const FX_COLORS = ["#60a5fa", "#22d3ee", "#f59e0b", "#a855f7", "#f472b6", "#22c55e", "#fde047"];

function FxCanvas({ isDark }: { isDark: boolean }) {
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
    const mouse = { x: -999, y: -999, tx: -999, ty: -999, lx: 0, ly: 0, on: false };

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = () => FX_COLORS[(Math.random() * FX_COLORS.length) | 0];

    const makeEmbers = () => {
      const n = w < 640 ? 14 : 30;
      embers = Array.from({ length: n }, () => ({
        x: rand(0, w),
        y: rand(0, h),
        vx: rand(-0.15, 0.15),
        vy: -rand(0.12, 0.45),
        size: rand(1, 2.6),
        phase: rand(0, 6.28),
        color: pick(),
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (embers.length !== (w < 640 ? 14 : 30)) makeEmbers();
    };

    const burst = (x: number, y: number, color?: string) => {
      const n = w < 640 ? 22 : 32;
      for (let k = 0; k < n; k++) {
        if (sparks.length > 450) break;
        const a = Math.random() * Math.PI * 2;
        const s = rand(1.5, 7.5);
        sparks.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 1.2,
          life: 0,
          max: rand(34, 70),
          size: rand(1.4, 3.2),
          color: color && Math.random() < 0.7 ? color : pick(),
          g: 0.14,
        });
      }
      rings.push({ x, y, r: 6, max: 74, life: 0, lmax: 34, color: color ?? "#60a5fa" });
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 16.667, 3);
      last = now;
      ctx.clearRect(0, 0, w, h);
      const dark = darkRef.current;
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      ctx.lineCap = "round";

      if (mouse.on) {
        const k = 1 - Math.pow(0.86, dt);
        mouse.x += (mouse.tx - mouse.x) * k;
        mouse.y += (mouse.ty - mouse.y) * k;
        const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 170);
        g.addColorStop(0, dark ? "rgba(56,139,253,0.16)" : "rgba(24,119,242,0.10)");
        g.addColorStop(1, "rgba(24,119,242,0)");
        ctx.fillStyle = g;
        ctx.fillRect(mouse.x - 170, mouse.y - 170, 340, 340);
      }

      for (const e of embers) {
        e.x += (e.vx + Math.sin(e.phase) * 0.18) * dt;
        e.y += e.vy * dt;
        e.phase += 0.02 * dt;
        if (e.y < -10) {
          e.y = h + 10;
          e.x = rand(0, w);
        }
        if (e.x < -10) e.x = w + 10;
        if (e.x > w + 10) e.x = -10;
        ctx.globalAlpha = (dark ? 0.16 : 0.22) + 0.28 * ((Math.sin(e.phase * 3) + 1) / 2);
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, 6.283);
        ctx.fill();
      }

      for (let k = rings.length - 1; k >= 0; k--) {
        const r = rings[k];
        r.life += dt;
        r.r += (r.max - r.r) * 0.12 * dt;
        const a = 1 - r.life / r.lmax;
        if (a <= 0) {
          rings.splice(k, 1);
          continue;
        }
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, 6.283);
        ctx.stroke();
      }

      for (let k = sparks.length - 1; k >= 0; k--) {
        const s = sparks[k];
        s.life += dt;
        if (s.life >= s.max) {
          sparks.splice(k, 1);
          continue;
        }
        s.px = s.x;
        s.py = s.y;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += s.g * dt;
        const f = Math.pow(0.97, dt);
        s.vx *= f;
        s.vy *= f;
        ctx.globalAlpha = 1 - s.life / s.max;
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

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
      if (!mouse.on) {
        mouse.on = true;
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.lx = e.clientX;
        mouse.ly = e.clientY;
      }
      const dx = e.clientX - mouse.lx;
      const dy = e.clientY - mouse.ly;
      if (dx * dx + dy * dy > 180 && sparks.length < 450) {
        mouse.lx = e.clientX;
        mouse.ly = e.clientY;
        sparks.push({
          x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY,
          vx: rand(-0.6, 0.6), vy: rand(-0.6, 0.6),
          life: 0, max: rand(16, 28), size: rand(1, 2), color: pick(), g: 0.02,
        });
      }
    };

    const onLeave = () => {
      mouse.on = false;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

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
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[44] h-[3px]">
      <div
        ref={ref}
        className="h-full origin-left bg-gradient-to-r from-[#1877F2] via-[#22d3ee] to-[#a855f7]"
        style={{ transform: "scaleX(0)" }}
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    window.setTimeout(() => router.push(href), 260);
  };
  return (
    <Link {...rest} href={href} onClick={onClick}>
      {children}
    </Link>
  );
}

function Magnetic({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className={className}
      style={{ transition: "transform .25s cubic-bezier(.2,.8,.2,1)" }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.25;
        const y = (e.clientY - r.top - r.height / 2) * 0.35;
        ref.current.style.transform = `translate(${x}px, ${y}px)`;
      }}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
    >
      {children}
    </div>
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

function Rotator() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % ROT_WORDS.length), 2200);
    return () => clearInterval(id);
  }, []);
  const w = ROT_WORDS[i];
  return (
    <div className="mt-4 flex items-center gap-2 text-xl font-black">
      <span className="fcl-body font-bold">ঘুরে দেখুন</span>
      <span className="fcl-rot" style={{ color: w.c }}>
        <span key={i} className="fcl-rot-w">
          {w.t}
        </span>
      </span>
    </div>
  );
}

function FilterChips({
  value,
  onChange,
  counts,
}: {
  value: "all" | Cat;
  onChange: (v: "all" | Cat) => void;
  counts: Record<string, number>;
}) {
  return (
    <div className="no-sb flex gap-2 overflow-x-auto">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => onChange(f.id)}
          className={`fchip ${value === f.id ? "on" : ""}`}
        >
          <span>{f.icon}</span>
          {f.label}
          <b>{counts[f.id]}</b>
        </button>
      ))}
    </div>
  );
}

function HeroArt() {
  const [imgSrc, setImgSrc] = useState("/fcl-room.png");
  const [hasError, setHasError] = useState(false);

  return (
    <div className="relative h-[480px] w-full lg:h-[550px]">
      <div className="fcl-frame absolute inset-0 flex items-center justify-center overflow-hidden rounded-[3rem] p-4">
        {hasError ? (
          <div className="text-center p-6">
            <span className="text-4xl">🏟️</span>
            <p className="mt-2 text-sm font-bold">এফসিএল রুমের ছবি</p>
          </div>
        ) : (
          <img
            src={imgSrc}
            alt="এফসিএল রুম"
            className="h-full w-full object-contain object-center"
            decoding="async"
            onError={() => {
              if (imgSrc !== "/fcl-room.png") {
                setImgSrc("/fcl-room.png");
              } else {
                setHasError(true);
              }
            }}
          />
        )}
      </div>

      <div className="fcl-chip fcl-pill fcl-pill-line absolute -left-6 top-10 flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 backdrop-blur-xl">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#22c55e]" />
        <div>
          <span className="fcl-head block text-xs font-bold">এফসিএল লাইভ</span>
          <span className="fcl-blue1 text-[10px]">টিম ফিনিক্স · ১৪/২</span>
        </div>
      </div>

      <div className="fcl-chip fcl-chip-delay fcl-pill absolute -right-4 top-36 flex items-center gap-2 rounded-2xl border border-rose-500/40 px-4 py-2.5 backdrop-blur-xl">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500 text-xs font-black text-white">6</div>
        <div>
          <span className="fcl-rose block text-xs font-black tracking-wider">আউট</span>
          <span className="fcl-pill-sub text-[10px]">বল ১</span>
        </div>
      </div>

      <div className="fcl-chip fcl-pill absolute -left-6 bottom-20 flex items-center gap-2 rounded-2xl border border-blue-500/40 px-4 py-2.5 backdrop-blur-xl">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1877F2] text-xs font-black text-white">4</div>
        <div>
          <span className="fcl-blue2 block text-xs font-bold">+৪ রান</span>
          <span className="fcl-pill-sub text-[10px]">বল ২</span>
        </div>
      </div>

      <div className="fcl-chip fcl-chip-delay fcl-pill absolute -right-4 bottom-8 flex flex-col gap-0.5 rounded-2xl border border-amber-500/40 px-4 py-2.5 backdrop-blur-xl">
        <div className="flex items-center gap-1.5">
          <span className="text-sm">🎯</span>
          <span className="fcl-amber text-xs font-bold">২৪ বলে ৫৬ রান প্রয়োজন</span>
        </div>
        <span className="fcl-pill-sub text-[11px] font-semibold">লক্ষ্য ৭০</span>
      </div>
    </div>
  );
}

function PortalCard({ p, index, forceStd }: { p: DeskPortal; index: number; forceStd: boolean }) {
  const { ref, visible } = useReveal<HTMLDivElement>(0.08);
  const size = forceStd ? "std" : p.size ?? "std";

  const span = size === "xl" ? "sm:col-span-2 sm:row-span-2" : size === "wide" ? "sm:col-span-2" : "";

  const onMove = (e: ReactPointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const t = size === "xl" ? 4 : 7;
    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);
    el.style.setProperty("--rx", `${(y / r.height - 0.5) * -t}deg`);
    el.style.setProperty("--ry", `${(x / r.width - 0.5) * t}deg`);
  };
  const onLeave = (e: ReactPointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  };

  return (
    <div
      ref={ref}
      className={`${span} transition-all duration-700 ease-out`}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0) scale(1)" : "translateY(30px) scale(.97)",
        transitionDelay: `${Math.min(index, 8) * 70}ms`,
      }}
    >
      <SparkLink
        href={p.href}
        data-spark={p.color}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className={`pc ${size === "xl" ? "pc-xl" : ""} ${size === "wide" ? "pc-wide" : ""}`}
        style={{ "--c": p.color } as CSSVars}
      >
        {size === "xl" && (
          <div className="pc-orbit" aria-hidden>
            <i />
          </div>
        )}
        <span className="pc-water" aria-hidden>
          {p.cornerIcon}
        </span>

        <div className="pc-body">
          <div className="flex items-start justify-between gap-2">
            <span className="pc-ico">{p.badgeIcon}</span>
            <span className="pc-badge fcl-ink">{p.badgeText}</span>
          </div>

          <div className="mt-auto pt-5">
            {size === "xl" && (
              <span className="pc-online fcl-ink">
                <span className="fcl-live h-2 w-2 rounded-full bg-[#22c55e]" /> এখন অনলাইনে
              </span>
            )}
            <h4
              className={`fcl-head font-black leading-tight ${
                size === "xl" ? "mt-3 text-4xl" : size === "wide" ? "text-2xl" : "text-xl"
              }`}
            >
              {p.title}
            </h4>
            <p
              className={`fcl-body mt-1.5 leading-5 ${
                size === "std" ? "line-clamp-2 text-[13px]" : "max-w-[460px] text-sm"
              }`}
            >
              {p.description}
            </p>

            {size === "xl" ? (
              <span className="pc-cta">
                <span className="pc-cta-shine" />
                <span className="relative">{p.footerText}</span>
                <span className="pc-arrow relative">→</span>
              </span>
            ) : (
              <div className="fcl-ink mt-3 flex items-center justify-between text-xs font-bold">
                <span>{p.footerText}</span>
                <span className="pc-arrow text-base font-black">→</span>
              </div>
            )}
          </div>
        </div>
      </SparkLink>
    </div>
  );
}

function DesktopHome({ isDark, ready }: { isDark: boolean; ready: boolean }) {
  const [filter, setFilter] = useState<"all" | Cat>("all");
  const sectionHead = useReveal<HTMLDivElement>(0.2);

  const list = filter === "all" ? PORTALS : PORTALS.filter((p) => p.cat === filter);
  const counts: Record<string, number> = {
    all: PORTALS.length,
    stats: PORTALS.filter((p) => p.cat === "stats").length,
    stories: PORTALS.filter((p) => p.cat === "stories").length,
    fun: PORTALS.filter((p) => p.cat === "fun").length,
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: DESKTOP_STYLES }} />
      {ready && <FxCanvas isDark={isDark} />}
      {ready && <ScrollBar />}

      <main
        className={`fcl-root ${isDark ? "fcl-dark" : "fcl-light"} min-h-screen font-sans selection:bg-[#1877F2]/30 ${
          ready ? "block" : "hidden"
        }`}
      >
        <section
          className="fcl-hero relative overflow-hidden border-b"
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--px", String((e.clientX - r.left) / r.width - 0.5));
            e.currentTarget.style.setProperty("--py", String((e.clientY - r.top) / r.height - 0.5));
          }}
        >
          <div className="absolute inset-0 fcl-grid-bg" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_45%,rgba(37,99,235,0.12),transparent_34%)]" />
          <div className="par-a absolute right-[-15%] top-[-20%]">
            <div className="fcl-orb-a h-[650px] w-[650px] rounded-full bg-[#7c3aed]/10 blur-[130px]" />
          </div>
          <div className="par-b absolute bottom-[-20%] left-[-20%]">
            <div className="fcl-orb-b h-[500px] w-[500px] rounded-full bg-[#1877F2]/10 blur-[130px]" />
          </div>
          <div className="sq sq-1" />
          <div className="sq sq-2" />
          <div className="sq sq-3" />

          <div className="relative mx-auto flex max-w-[1500px] items-center px-6 lg:min-h-[640px]">
            <div className="grid w-full items-center gap-10 pt-20 pb-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
              <div className="relative z-30 text-center lg:text-left">
                <div
                  className="fcl-wd mb-6 inline-flex items-center gap-2 rounded-full border border-[#1877F2]/30 bg-[#1877F2]/10 px-4 py-2 backdrop-blur-xl"
                  style={{ "--i": 0 } as CSSVars}
                >
                  <span className="fcl-live h-2 w-2 rounded-full bg-[#22c55e]" />
                  <span className="fcl-blue1 text-[10px] font-bold uppercase tracking-[0.3em]">
                    এফসিএল • ডিজিটাল গেটওয়ে হাব
                  </span>
                </div>

                <h2 className="fcl-head text-5xl font-black leading-[0.95] tracking-[-0.05em] md:text-6xl lg:text-[70px]">
                  <span className="block">
                    <Words text="মাঠের সীমানা পেরিয়ে" base={1} />
                  </span>
                  <span className="block">
                    <Words text="খেলার উন্মাদনা সর্বত্র।" base={4} className="fcl-grad" />
                  </span>
                  <span className="fcl-amber mt-3 block text-[0.4em] font-bold leading-tight tracking-[-0.02em]">
                    একটি খেলা। একটি পরিবার।{" "}
                    <span className="fcl-zoom-text text-[1.45em] font-black tracking-[-0.04em]">FCL.</span>
                  </span>
                </h2>

                <div className="flex justify-center lg:justify-start">
                  <Rotator />
                </div>

                <p className="fcl-body mx-auto mt-4 max-w-[520px] text-sm leading-7 lg:mx-0">
                  ফেসবুক ক্রিকেট লিগের অফিসিয়াল ডিজিটাল প্ল্যাটফর্মে স্বাগতম। র‍্যাঙ্কিং, রেকর্ড, স্মৃতি এবং রোমাঞ্চকর ম্যাচের গল্প—সবকিছু এক জায়গায় উপভোগ করুন।
                </p>

                <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
                  <Magnetic>
                    <a
                      href="#gateways"
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById("gateways")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="btn-primary"
                    >
                      <span className="btn-shine" />
                      <span className="relative">পোর্টালগুলো ঘুরে দেখুন ↓</span>
                    </a>
                  </Magnetic>
                  <Magnetic>
                    <SparkLink href="/play" data-spark="#22c55e" className="btn-play">
                      <span className="fcl-live h-2 w-2 rounded-full bg-[#22c55e]" />
                      🎮 এখনই খেলুন
                    </SparkLink>
                  </Magnetic>
                  <Magnetic>
                    <SparkLink href="/" data-spark="#3b82f6" className="btn-ghost">
                      🌐 English Version
                    </SparkLink>
                  </Magnetic>
                </div>
              </div>

              <HeroArt />
            </div>
          </div>

          <div className="relative border-t py-3" style={{ borderColor: "var(--line)" }}>
            <div className="mq">
              <div className="mq-track">
                {[0, 1].map((copy) =>
                  PORTALS.map((p) => (
                    <SparkLink
                      key={`${copy}-${p.href}`}
                      href={p.href}
                      data-spark={p.color}
                      className="mq-item"
                      style={{ "--c": p.color } as CSSVars}
                      tabIndex={copy ? -1 : 0}
                      aria-hidden={copy ? true : undefined}
                    >
                      <span>{p.badgeIcon}</span>
                      {p.title}
                    </SparkLink>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="gateways" className="fcl-section relative scroll-mt-20 overflow-hidden px-6 py-14">
          <div className="absolute inset-0 fcl-grid-bg opacity-60" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-[150px]" />
          <div className="relative z-10 mx-auto max-w-7xl">
            <div
              ref={sectionHead.ref}
              style={{
                opacity: sectionHead.visible ? 1 : 0,
                transform: sectionHead.visible ? "translateY(0)" : "translateY(24px)",
              }}
              className="mb-7 flex flex-wrap items-end justify-between gap-4 transition-all duration-700 ease-out"
            >
              <div>
                <span className="fcl-eyebrow text-[11px] font-bold uppercase tracking-[0.35em]">
                  এফসিএল নেভিগেশন পোর্টাল
                </span>
                <h3 className="fcl-head mt-2 text-3xl font-black tracking-tight sm:text-4xl">আপনার গন্তব্য বেছে নিন</h3>
              </div>
              <FilterChips value={filter} onChange={setFilter} counts={counts} />
            </div>

            <div
              key={filter}
              className="grid auto-rows-[minmax(190px,auto)] grid-flow-dense gap-4 sm:grid-cols-2 lg:grid-cols-4"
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
export default function Home() {
  const isDark = useIsDark();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobile();

  const [phase, setPhase] = useState<"check" | "loading" | "done">("check");
  const ready = phase === "done";

  useEffect(() => {
    let seen = false;
    try {
      seen = !!sessionStorage.getItem("fcl_visited");
    } catch {}
    setPhase(seen ? "done" : "loading");
  }, []);

  const handlePreloadFinish = useCallback(() => {
    try {
      sessionStorage.setItem("fcl_visited", "true");
    } catch {}
    setPhase("done");
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PRELOADER_STYLES }} />

      {phase === "check" && (
        <div className={`pl-root ${isDark ? "pl-dark" : "pl-light"}`} aria-hidden="true" />
      )}
      {phase === "loading" && <Preloader onFinish={handlePreloadFinish} isDark={isDark} />}

      {isMobile === null ? null : isMobile ? (
        <MobileHome isDark={isDark} reducedMotion={reducedMotion} ready={ready} />
      ) : (
        <DesktopHome isDark={isDark} ready={ready} />
      )}
    </>
  );
}

/* ================================================================
   STYLES — PRELOADER
================================================================ */
const PRELOADER_STYLES = `
.pl-root {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #020617;
  color: #fff;
  cursor: pointer;
  opacity: 1;
  transition: opacity .4s ease;
  -webkit-tap-highlight-color: transparent;
}
.pl-root.pl-light { background: #f8fafc; color: #0f172a; }
.pl-root.is-out { opacity: 0; pointer-events: none; }
.pl-root *, .pl-root *::before, .pl-root *::after { box-sizing: border-box; }

.pl-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(148, 163, 184, .07) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(148, 163, 184, .07) 1px, transparent 1px);
  background-size: 44px 44px;
  -webkit-mask-image: radial-gradient(circle at center, #000 20%, transparent 70%);
  mask-image: radial-gradient(circle at center, #000 20%, transparent 70%);
}
.pl-light .pl-grid {
  background-image:
    linear-gradient(to right, rgba(100, 116, 139, .12) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(100, 116, 139, .12) 1px, transparent 1px);
}
.pl-glow { position: absolute; border-radius: 50%; pointer-events: none; }
.pl-glow-a { width: 420px; height: 420px; background: radial-gradient(circle, rgba(37, 99, 235, .28), transparent 68%); }
.pl-glow-b { width: 340px; height: 340px; right: -110px; top: -20px; background: radial-gradient(circle, rgba(147, 51, 234, .22), transparent 68%); }
.pl-light .pl-glow-a { background: radial-gradient(circle, rgba(96, 165, 250, .32), transparent 68%); }
.pl-light .pl-glow-b { background: radial-gradient(circle, rgba(167, 139, 250, .26), transparent 68%); }

.pl-center { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; padding: 0 16px; text-align: center; }
.pl-logo-wrap { position: relative; display: flex; align-items: center; justify-content: center; width: 112px; height: 112px; }
.pl-ring {
  position: absolute;
  inset: -8px;
  border-radius: 50%;
  background: conic-gradient(from 0deg, transparent, #1877f2, #22d3ee, #f59e0b, transparent);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
  animation: fu-spin 1.6s linear infinite;
}
.pl-orbit { position: absolute; inset: -24px; animation: fu-spin 2.4s linear infinite; }
.pl-orbit i { position: absolute; top: -4px; left: 50%; width: 9px; height: 9px; border-radius: 50%; background: #f59e0b; box-shadow: 0 0 14px #f59e0b; }
.pl-disc {
  display: flex; align-items: center; justify-content: center;
  width: 96px; height: 96px; border-radius: 50%;
  border: 1px solid rgba(59, 130, 246, .3);
  background: #0b1220;
  box-shadow: 0 0 40px rgba(37, 99, 235, .45);
}
.pl-light .pl-disc { background: #ffffff; border-color: rgba(59, 130, 246, .35); box-shadow: 0 0 30px rgba(37, 99, 235, .22); }
.pl-logo { width: 64px; height: 64px; object-fit: contain; filter: drop-shadow(0 0 12px rgba(255, 255, 255, .6)); animation: pl-logo-float 2.2s ease-in-out infinite; }
.pl-light .pl-logo { filter: drop-shadow(0 4px 10px rgba(37, 99, 235, .3)); }
.pl-fallback { font-size: 28px; font-style: italic; color: #3b82f6; }
.pl-title { display: flex; margin: 32px 0 0; font-size: 24px; font-weight: 900; letter-spacing: .2em; color: #fff; }
.pl-light .pl-title { color: #0f172a; }
.pl-letter { display: inline-block; opacity: 0; animation: pl-letter .5s ease-out both; animation-delay: calc(var(--i, 0) * 70ms + 200ms); }
.pl-letter.is-amber { color: #f59e0b; }
.pl-sub { margin: 4px 0 0; font-size: 11px; font-weight: 600; letter-spacing: .14em; color: #94a3b8; }
.pl-light .pl-sub { color: #64748b; }
.pl-bar { width: 208px; height: 6px; margin-top: 24px; overflow: hidden; border-radius: 999px; background: #1e293b; }
.pl-light .pl-bar { background: #e2e8f0; }
.pl-bar > div { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #3b82f6, #34d399, #fbbf24); }
.pl-pct { margin-top: 8px; font-size: 12px; font-weight: 900; font-variant-numeric: tabular-nums; color: #cbd5e1; }
.pl-light .pl-pct { color: #475569; }
.pl-skip { margin-top: 16px; font-size: 10px; font-weight: 600; color: #475569; }
.pl-light .pl-skip { color: #94a3b8; }

@keyframes fu-spin { to { transform: rotate(360deg); } }
@keyframes pl-letter { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes pl-logo-float { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-5px) scale(1.06); } }

@media (max-width: 760px) {
  .pl-title { font-size: 21px; }
  .pl-logo { filter: none; }
}

@media (prefers-reduced-motion: reduce) {
  .pl-root *, .pl-root *::before, .pl-root *::after {
    animation: none !important;
    transition: none !important;
  }
  .pl-letter { opacity: 1 !important; }
}

/* Stadium identity: preloader palette only. */
.pl-root.pl-dark { background: radial-gradient(ellipse at 50% 70%,#092c29 0%,#081731 42%,#020617 80%); }
.pl-root.pl-light { background: radial-gradient(ellipse at 50% 70%,#dcfce7,#eff6ff 55%,#f8fafc 90%); }
.pl-root .pl-glow-b { background: radial-gradient(circle,rgba(34,197,94,.24),transparent 68%); }
.pl-root .pl-ring { background: conic-gradient(from 0deg,transparent,#1877f2,#22d3ee,#22c55e,#a3e635,transparent); }
.pl-root .pl-orbit i { background:#4ade80;box-shadow:0 0 14px #4ade80; }
.pl-root.pl-dark .pl-letter.is-amber { color:#a3e635; }
.pl-root.pl-light .pl-letter.is-amber { color:#15803d; }
.pl-root .pl-bar > div { background:linear-gradient(90deg,#1877f2,#22c55e,#a3e635); }
.pl-root.pl-dark .pl-skip {color:#b4c3db;}
.pl-root.pl-light .pl-skip {color:#475569;}

`;

/* ================================================================
   STYLES — MOBILE
================================================================ */
const MOBILE_STYLES = `
.fcl-universe.fu-hidden { display: none; }

.fcl-universe {
  --site-nav-h: 76px;
  --fu-bg: #f4f7fc;
  --fu-text: #14213b;
  --fu-muted: #64748b;
  --fu-line: rgba(51, 65, 85, .12);
  --fu-panel: rgba(255, 255, 255, .94);
  --fu-petal: #ffffff;
  --fu-core: #ffffff;
  --fu-field: rgba(255, 255, 255, .86);
  --fu-shadow: 0 10px 28px -18px rgba(30, 58, 138, .24);
  --fu-grid: rgba(30, 64, 175, .055);
  --fu-accent: #60a5fa;
  --fu-blue: #1d4ed8;
  --fu-amber: #b45309;
  --fu-rose: #e11d48;
  --fu-pill: rgba(255, 255, 255, .98);
  --fu-frame: #ffffff;

  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: var(--fu-bg);
  color: var(--fu-text);
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
}

.fcl-universe.fu-dark {
  --fu-bg: #050914;
  --fu-text: #f1f5ff;
  --fu-muted: #94a3bd;
  --fu-line: rgba(148, 163, 184, .15);
  --fu-panel: rgba(10, 18, 34, .94);
  --fu-petal: #101b30;
  --fu-core: #0b1426;
  --fu-field: rgba(9, 17, 32, .9);
  --fu-shadow: 0 14px 34px -18px rgba(0, 0, 0, .65);
  --fu-grid: rgba(148, 163, 184, .045);
  --fu-blue: #93c5fd;
  --fu-amber: #f59e0b;
  --fu-rose: #fb7185;
  --fu-pill: rgba(11, 18, 32, .97);
  --fu-frame: #080d17;
}

.fcl-universe *, .fcl-universe *::before, .fcl-universe *::after { box-sizing: border-box; }
.fcl-universe button, .fcl-universe input { font: inherit; }
.fcl-universe button, .fcl-universe a { touch-action: manipulation; }
.fcl-universe button { cursor: pointer; }
.fcl-universe a { text-decoration: none; color: inherit; }

.fcl-universe button:focus-visible,
.fcl-universe a:focus-visible {
  outline: 3px solid #3b82f6;
  outline-offset: 4px;
}

.fu-background { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: -1; }

.fu-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--fu-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--fu-grid) 1px, transparent 1px);
  background-size: 44px 44px;
  opacity: .8;
}

.fu-glow { position: absolute; width: 520px; height: 520px; border-radius: 50%; opacity: .16; }
.fu-glow-a { background: radial-gradient(circle, #2563eb, transparent 68%); top: -230px; left: -80px; }
.fu-glow-b { background: radial-gradient(circle, #9333ea, transparent 68%); bottom: -280px; right: -120px; }

.fu-square {
  position: absolute;
  border: 1px solid rgba(96, 165, 250, .2);
  border-radius: 27%;
  background: linear-gradient(135deg, #3b82f626, #a855f712);
  transform: rotate(var(--rotation, 15deg));
}
.fu-square-a { width: 80px; height: 80px; top: 18%; left: -20px; --rotation: 20deg; }
.fu-square-b { width: 100px; height: 100px; right: -30px; bottom: 10%; --rotation: -22deg; }

.fu-shell {
  width: min(1220px, 100%);
  max-width: 460px;
  margin: 0 auto;
  padding: calc(64px + 12px) 12px max(12px, env(safe-area-inset-bottom));
}

.fh-hero { position: relative; margin-bottom: 14px; }

.fh-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 11px;
  border: 1px solid #1877f24d;
  border-radius: 999px;
  background: #1877f21a;
  color: var(--fu-blue);
  font-size: 8px;
  font-weight: 800;
  letter-spacing: .2em;
}

.fh-title {
  margin: 12px 0 0;
  font-size: 30px;
  line-height: .98;
  letter-spacing: -.045em;
  font-weight: 950;
  color: var(--fu-text);
}
.fh-line { display: block; }
.fh-grad {
  display: inline-block;
  background: linear-gradient(90deg, #2563eb, #1877f2, #7c3aed);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.fh-live {
  display: inline-block;
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 8px rgba(34, 197, 94, .7);
  animation: fh-pulse 1.8s ease-in-out infinite;
}

.fh-mob-art { position: relative; margin-top: 14px; }

.fh-frame {
  overflow: hidden;
  border-radius: 22px;
  border: 1px solid var(--fu-line);
  background: var(--fu-frame);
  box-shadow: 0 10px 24px -16px rgba(15, 23, 42, .3);
}
.fh-frame img { display: block; width: 100%; height: 175px; object-fit: cover; object-position: center; }

.fh-chip {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid var(--fu-line);
  border-radius: 12px;
  background: var(--fu-pill);
  box-shadow: 0 4px 12px rgba(15, 23, 42, .14);
  animation: fh-chip-float 6s ease-in-out infinite;
}
.fh-chip-delay { animation-delay: 1.4s; }
.fh-chip-1 { left: -4px; top: 14px; }
.fh-chip-2 { right: -4px; top: 48px; border-color: rgba(244, 63, 94, .4); }
.fh-chip-3 { left: -4px; bottom: 46px; border-color: rgba(59, 130, 246, .4); }
.fh-chip-4 { right: -4px; bottom: 12px; border-color: rgba(245, 158, 11, .4); }
.fh-chip-col { flex-direction: column; align-items: flex-start; gap: 2px; }
.fh-chip-row { display: flex; align-items: center; gap: 4px; font-size: 11px; }
.fh-chip b { display: block; font-size: 9px; font-weight: 800; line-height: 1.1; color: var(--fu-text); }
.fh-chip small { display: block; font-size: 8px; line-height: 1.2; color: var(--fu-muted); }
.fh-chip .fh-c-blue { color: var(--fu-blue); }
.fh-chip b.fh-c-blue { color: var(--fu-blue); }
.fh-chip b.fh-c-rose { color: var(--fu-rose); letter-spacing: .06em; }
.fh-chip b.fh-c-amber { color: var(--fu-amber); }
.fh-box {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  color: #fff;
  font-size: 10px;
  font-weight: 900;
}
.fh-box-rose { background: #f43f5e; }
.fh-box-blue { background: #1877f2; }

.fh-mob-actions { display: grid; grid-template-columns: 1.4fr 1fr; gap: 9px; margin-top: 12px; }

.fh-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 12px 10px;
  border: 0;
  border-radius: 14px;
  background: linear-gradient(135deg, #1877f2, #5b5bf0);
  color: #fff !important;
  font-size: 13px;
  font-weight: 800;
  box-shadow: 0 8px 20px -10px rgba(24, 119, 242, .6);
  transition: transform .2s;
}
.fh-btn-play {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 10px;
  border-radius: 14px;
  font-size: 13px;
  font-weight: 800;
  border: 1px solid rgba(34, 197, 94, .45);
  background: rgba(34, 197, 94, .1);
  color: var(--fu-text);
  transition: transform .2s;
}
.fh-btn-language {
  grid-column: 1 / -1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  border-radius: 14px;
  border: 1px solid rgba(59, 130, 246, .4);
  background: rgba(59, 130, 246, .08);
  color: var(--fu-text);
  font-size: 12px;
  font-weight: 800;
  transition: transform .2s;
}
.fh-btn-primary:active, .fh-btn-play:active, .fh-btn-language:active { transform: scale(.96); }

.fu-dashboard { display: block; scroll-margin-top: calc(64px + 4px); }

.fu-console {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--fu-line);
  border-radius: 24px;
  background: var(--fu-panel);
  box-shadow: var(--fu-shadow);
}

.fu-console-top, .fu-console-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fu-console-top { padding: 12px 13px; border-bottom: 1px solid var(--fu-line); }
.fu-console-bottom { padding: 10px 12px; border-top: 1px solid var(--fu-line); }

.fu-breadcrumb { display: flex; align-items: center; gap: 8px; font-size: 10px; min-width: 0; }
.fu-breadcrumb button { border: 0; padding: 2px 0; background: transparent; color: var(--fu-muted); font-size: 11px; font-weight: 850; }
.fu-breadcrumb > span { color: var(--fu-muted); opacity: .5; }
.fu-breadcrumb strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 750; }

.fu-mode-label { color: var(--fu-muted); font-size: 6px; font-weight: 850; letter-spacing: .12em; white-space: nowrap; }

.fu-menu-content { width: 100%; aspect-ratio: 1; position: relative; }

.fu-flower { --pointer-x: 50%; --pointer-y: 50%; position: relative; width: 100%; height: 100%; isolation: isolate; }

.fu-cursor-light {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: radial-gradient(170px circle at var(--pointer-x) var(--pointer-y), color-mix(in srgb, var(--fu-accent) 10%, transparent), transparent 75%);
  pointer-events: none;
}

.fu-orbit { position: absolute; border-radius: 50%; pointer-events: none; }
.fu-orbit-outer { inset: 9%; border: 1px dashed var(--fu-line); }
.fu-orbit-inner { inset: 28%; border: 1px solid var(--fu-line); }
.fu-orbit-runner { position: absolute; inset: 9%; border-radius: 50%; pointer-events: none; }
.fu-orbit-runner i {
  position: absolute; left: 50%; top: -3px; width: 6px; height: 6px; border-radius: 50%;
  background: var(--fu-accent); box-shadow: 0 0 8px var(--fu-accent);
}

.fu-connectors { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--fu-accent); stroke-width: 1; opacity: .2; pointer-events: none; }
.fu-connectors path { stroke-dasharray: 4 9; }
.fu-connectors circle { opacity: .35; }

.fu-core {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 23%;
  aspect-ratio: 1;
  z-index: 4;
  padding: 4px;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--fu-accent) 48%, transparent);
  background: var(--fu-core);
  color: var(--fu-text);
  box-shadow:
    0 0 0 8px color-mix(in srgb, var(--fu-accent) 5%, transparent),
    0 0 24px color-mix(in srgb, var(--fu-accent) 14%, transparent);
  transition: box-shadow .3s, border-color .3s;
}
.fu-core:active { transform: translate(-50%, -50%) scale(.94); }

.fu-core-halo {
  position: absolute; inset: -4px; border: 2px solid transparent;
  border-top-color: var(--fu-accent);
  border-bottom-color: color-mix(in srgb, var(--fu-accent) 35%, transparent);
  border-radius: 50%;
}
.fu-core-inner { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 2px; }
.fu-core img { display: block; width: 57%; height: auto; aspect-ratio: 1; object-fit: contain; }
.fu-core-inner > span { font-size: 6px; font-weight: 900; letter-spacing: .15em; color: var(--fu-muted); }
.fu-logo-fallback { font-size: 22px; font-style: italic; color: #3b82f6; }

.fu-petals { position: absolute; inset: 0; pointer-events: none; }
.fu-petal-position { position: absolute; width: 28%; height: 23%; transform: translate(-50%, -50%); pointer-events: auto; z-index: 2; }
.fu-position-0 { left: 50%; top: 17%; }
.fu-position-1 { left: 83%; top: 50%; }
.fu-position-2 { left: 50%; top: 83%; }
.fu-position-3 { left: 17%; top: 50%; }

.fu-petal {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  overflow: hidden;
  width: 100%;
  height: 100%;
  padding: 7px 3px;
  border: 1px solid color-mix(in srgb, var(--item-color) 38%, var(--fu-line));
  background: linear-gradient(145deg, color-mix(in srgb, var(--item-color) 13%, var(--fu-petal)), var(--fu-petal));
  color: var(--fu-text);
  box-shadow:
    0 8px 16px -14px color-mix(in srgb, var(--item-color) 70%, transparent),
    inset 0 1px 0 rgba(255,255,255,.08);
  animation: fu-bloom .5s cubic-bezier(.2,.85,.2,1) both;
  animation-delay: var(--delay);
  transition: border-color .2s, box-shadow .2s, filter .2s;
}
.fu-position-0 .fu-petal { border-radius: 35% 35% 28% 28%; --from-x: 0px; --from-y: 65px; }
.fu-position-1 .fu-petal { border-radius: 28% 38% 38% 28%; --from-x: -65px; --from-y: 0px; }
.fu-position-2 .fu-petal { border-radius: 28% 28% 35% 35%; --from-x: 0px; --from-y: -65px; }
.fu-position-3 .fu-petal { border-radius: 38% 28% 28% 38%; --from-x: 65px; --from-y: 0px; }

.fu-petal-icon {
  display: grid; place-items: center;
  font-size: clamp(23px, 6.3vw, 28px);
  line-height: 1;
  transition: transform .3s cubic-bezier(.2,1.5,.4,1);
}
.fu-petal strong { position: relative; font-size: clamp(10px, 3vw, 12px); font-weight: 850; line-height: 1.35; text-align: center; }
.fu-petal small { position: relative; font-size: 7px; font-weight: 650; color: var(--fu-muted); }

.fu-petal-shine {
  position: absolute; width: 45%; height: 180%; top: -40%; left: -80%;
  transform: rotate(25deg);
  background: linear-gradient(90deg, transparent, #ffffff16, transparent);
  transition: left .65s;
  pointer-events: none;
}

@media (hover: hover) {
  .fu-petal:hover {
    border-color: var(--item-color);
    box-shadow: 0 0 18px -9px var(--item-color), inset 0 0 20px color-mix(in srgb, var(--item-color) 9%, transparent);
    filter: brightness(1.05);
  }
  .fu-petal:hover .fu-petal-icon { transform: translateY(-3px) rotate(-8deg) scale(1.12); }
  .fu-petal:hover .fu-petal-shine { left: 145%; }
}
.fu-petal:active .fu-petal-icon { transform: scale(.82); }
.fu-petal:active { filter: brightness(1.16); }

.fu-back-petal { border-style: dashed; background: var(--fu-panel); box-shadow: none; }
.fu-back-petal .fu-petal-icon { width: 29px; height: 29px; border: 1px solid var(--fu-line); border-radius: 50%; }

.fu-instruction { display: flex; align-items: center; gap: 4px; color: var(--fu-muted); font-size: 8px; line-height: 1.5; }
.fu-instruction > span { color: #3b82f6; font-size: 12px; }
.fu-step { font-size: 7px; font-weight: 850; letter-spacing: .1em; color: var(--fu-muted); white-space: nowrap; }

.fu-dock {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: 12px;
  padding: 6px;
  border: 1px solid var(--fu-line);
  border-radius: 18px;
  background: var(--fu-panel);
  box-shadow: var(--fu-shadow);
}
.fu-dock button {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 5px; min-width: 0; min-height: 51px; padding: 6px 2px;
  border: 1px solid transparent; border-radius: 13px;
  background: transparent; color: var(--fu-muted);
  transition: background .2s, border-color .2s, transform .15s, color .2s;
}
.fu-dock button:active { transform: scale(.94); }
.fu-dock button > span:first-child { font-size: 19px; line-height: 1; transition: transform .25s cubic-bezier(.2,1.5,.4,1); }
.fu-dock button > span:last-child { font-size: 9px; font-weight: 750; white-space: nowrap; }
.fu-dock button.is-active {
  border-color: color-mix(in srgb, var(--item-color) 35%, transparent);
  background: color-mix(in srgb, var(--item-color) 10%, transparent);
  border-radius: 12px;
  color: var(--fu-text);
}
.fu-dock button.is-active > span:first-child { transform: scale(1.15); }


.fu-spark-layer { position: fixed; inset: 0; z-index: 80; pointer-events: none; overflow: hidden; }
.fu-burst { position: absolute; width: 0; height: 0; }
.fu-burst i {
  position: absolute; left: -2px; top: -2px; width: 4px; height: 7px; border-radius: 3px;
  background: var(--spark-color);
  animation: fu-spark .55s cubic-bezier(.1,.6,.3,1) both;
}
.fu-spark-ring {
  position: absolute; left: -11px; top: -11px; width: 22px; height: 22px;
  border: 1px solid var(--spark-color); border-radius: 50%;
  animation: fu-ring .5s ease-out both;
}

.fu-sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
}

@keyframes fu-bloom {
  from { opacity: 0; transform: translate(var(--from-x),var(--from-y)) scale(.38) rotate(-12deg); }
  to { opacity: 1; transform: translate(0,0) scale(1) rotate(0); }
}
@keyframes fu-spark {
  0% { opacity: 1; transform: translate(0,0) rotate(var(--turn)) scale(1); }
  100% { opacity: 0; transform: translate(var(--dx),var(--dy)) rotate(var(--turn)) scale(.1); }
}
@keyframes fu-ring { from { opacity: .8; transform: scale(.3); } to { opacity: 0; transform: scale(3.2); } }
@keyframes fh-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
@keyframes fh-chip-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }

@media (max-width: 350px) {
  .fu-shell { padding-left: 8px; padding-right: 8px; }
  .fh-title { font-size: 26px; }
  .fu-petal strong { font-size: 9px; }
  .fu-petal small { font-size: 6px; }
  .fu-petal-icon { font-size: 21px; }
  .fu-dock button > span:last-child { font-size: 8px; }
}

@media (prefers-reduced-motion: reduce) {
  .fcl-universe *, .fcl-universe *::before, .fcl-universe *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
  .fu-spark-layer { display: none; }
}

/* Shared FCL stadium identity — mobile only, orbit geometry unchanged. */
.fcl-universe.fu-dark {
  --fu-bg:#020617;--fu-text:#f8fafc;--fu-muted:#c0cde0;
  --fu-line:rgba(96,145,235,.27);--fu-panel:rgba(9,22,49,.89);
  --fu-petal:#101f3b;--fu-core:#0a1c32;--fu-field:rgba(8,20,41,.9);
  --fu-frame:#08142b;--fu-pill:rgba(6,16,37,.94);
  --fu-shadow:0 12px 32px rgba(0,0,0,.27),inset 0 1px 0 #ffffff12;
}
.fcl-universe.fu-light {
  --fu-bg:#f4f8fc;--fu-text:#14213b;--fu-muted:#475569;
  --fu-line:rgba(65,115,185,.24);--fu-panel:rgba(255,255,255,.94);
  --fu-petal:#f8fbff;--fu-core:#fff;--fu-frame:#f8fafc;
}
.fcl-universe .fu-background::before {
  content:"";position:absolute;inset:0 0 auto;height:clamp(580px,100svh,880px);
  background:linear-gradient(180deg,rgba(2,6,23,.62),rgba(2,6,23,.42) 38%,var(--fu-bg) 100%),url('/fcl-header-stadium.webp') center top / cover no-repeat;
}
.fcl-universe.fu-light .fu-background::before {
  background:linear-gradient(180deg,rgba(248,250,252,.83),rgba(248,250,252,.76) 40%,var(--fu-bg) 100%),url('/fcl-header-stadium.webp') center top / cover no-repeat;
}
.fcl-universe .fu-glow-b {background:radial-gradient(circle,#16a34a,transparent 68%);}
.fcl-universe .fu-square {background:linear-gradient(135deg,#3b82f626,#22c55e16);}
.fcl-universe .fh-grad {background:linear-gradient(100deg,#a3e635,#4ade80,#22c55e);background-clip:text;-webkit-background-clip:text;}
.fcl-universe.fu-light .fh-grad {background:linear-gradient(100deg,#3f6212,#15803d,#047857);background-clip:text;-webkit-background-clip:text;}
.fcl-universe .fh-title {font-size:clamp(26px,7.8vw,34px);line-height:1.06;}
.fcl-universe.fu-dark .fh-title {filter:drop-shadow(0 2px 7px #020617b0);}
.fcl-universe .fh-badge {font-size:9px;letter-spacing:.14em;}
.fcl-universe.fu-dark .fh-badge {background:#071329ed;color:#f0f9ff;border-color:#60a5fa70;}
.fcl-universe.fu-light .fh-badge {background:#fffffff2;color:#1d4ed8;}
.fcl-universe .fh-frame {border-color:rgba(96,145,235,.4);box-shadow:0 10px 25px #02061735,inset 0 1px 0 #ffffff18;}
.fcl-universe .fh-chip {backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}
.fcl-universe .fh-btn-primary {background:linear-gradient(135deg,#1877f2,#2563eb);}
.fcl-universe.fu-dark .fh-btn-play {background:linear-gradient(135deg,#064e3b,#14532d);color:#dcfce7;border-color:#4ade8066;}
.fcl-universe.fu-light .fh-btn-play {background:#dcfce7;color:#14532d;border-color:#16a34a66;}
.fcl-universe.fu-dark .fh-btn-language {background:#0b1c38e8;color:#dbeafe;}
.fcl-universe.fu-light .fh-btn-language {background:#eff6ff;color:#1e40af;}
.fcl-universe .fu-console,.fcl-universe .fu-dock {backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);}
.fcl-universe .fu-console {background:radial-gradient(ellipse at 50% 50%,#22c55e0b,transparent 65%),var(--fu-panel);}
.fcl-universe .fu-orbit-outer {border-color:#22c55e45;}
.fcl-universe .fu-orbit-inner {border-color:#60a5fa45;}
.fcl-universe .fu-petal {box-shadow:0 8px 18px -12px color-mix(in srgb,var(--item-color) 75%,transparent),inset 0 1px 0 #ffffff14;}
.fcl-universe .fu-mode-label,.fcl-universe .fu-step {font-size:8px;}
.fcl-universe .fu-instruction {font-size:10px;}
.fcl-universe .fu-petal small {font-size:8px;}
.fcl-universe .fu-dock button > span:last-child {font-size:10px;}
.fcl-universe .fu-dock button.is-active {box-shadow:inset 0 1px 0 #ffffff15,0 4px 12px #1877f21a;}
@media(max-width:350px){
  .fcl-universe .fu-petal small{font-size:7px;}
  .fcl-universe .fu-dock button > span:last-child{font-size:9px;}
  .fcl-universe .fh-badge{font-size:8px;}
}


/* Bengali typography refinement; original orbit layout retained. */
.fcl-universe .fh-title {line-height:1.24;letter-spacing:0;font-size:clamp(25px,7.4vw,34px);}
.fcl-universe .fh-badge {letter-spacing:.025em;line-height:1.5;}
.fcl-universe .fu-petal strong {line-height:1.4;}
.fcl-universe .fu-petal small,.fcl-universe .fu-core-inner > span {letter-spacing:0;line-height:1.35;}
.fcl-universe .fu-dock button > span:last-child {letter-spacing:0;}
`;

/* ================================================================
   STYLES — DESKTOP
================================================================ */
const DESKTOP_STYLES = `
.fcl-root {
  --bg: #ffffff;
  --bg-alt: #f1f5f9;
  --head: #0f172a;
  --text: #475569;
  --muted: #64748b;
  --line: #e2e8f0;
  --eyebrow: #0369a1;
  --blue1: #1d4ed8;
  --blue2: #1d4ed8;
  --amber: #b45309;
  --rose: #e11d48;
  --frame-bg: #ffffff;
  --frame-line: #e2e8f0;
  --frame-shadow: 0 30px 80px rgba(15, 23, 42, 0.14);
  --card-a: #ffffff;
  --card-b: #f8fafc;
  --card-shadow: 0 6px 24px rgba(15, 23, 42, 0.07);
  --pill-bg: rgba(255, 255, 255, 0.96);
  --pill-line: #e2e8f0;
  --pill-sub: #64748b;
  --grid-line: rgba(100, 116, 139, 0.12);
  background: var(--bg);
  color: var(--head);
  transition: background 0.3s ease, color 0.3s ease;
}
.fcl-root.fcl-dark {
  --bg: #020617;
  --bg-alt: #02050b;
  --head: #ffffff;
  --text: #94a3b8;
  --muted: #94a3b8;
  --line: #172033;
  --eyebrow: #38bdf8;
  --blue1: #93c5fd;
  --blue2: #60a5fa;
  --amber: #f59e0b;
  --rose: #fb7185;
  --frame-bg: #080d17;
  --frame-line: rgba(255, 255, 255, 0.08);
  --frame-shadow: 0 40px 120px rgba(0, 0, 0, 0.7);
  --card-a: #0f172a;
  --card-b: #0b1220;
  --card-shadow: none;
  --pill-bg: rgba(11, 18, 32, 0.9);
  --pill-line: rgba(255, 255, 255, 0.1);
  --pill-sub: #94a3b8;
  --grid-line: rgba(148, 163, 184, 0.06);
}

.fcl-head { color: var(--head); }
.fcl-body { color: var(--text); }
.fcl-muted { color: var(--muted); }
.fcl-eyebrow { color: var(--eyebrow); }
.fcl-blue1 { color: var(--blue1); }
.fcl-blue2 { color: var(--blue2); }
.fcl-amber { color: var(--amber); }
.fcl-rose { color: var(--rose); }
.fcl-pill-sub { color: var(--pill-sub); }
.fcl-hero { background: var(--bg-alt); border-color: var(--line); }
.fcl-section { background: var(--bg); }
.fcl-frame { background: var(--frame-bg); border: 1px solid var(--frame-line); box-shadow: var(--frame-shadow); }
.fcl-pill { background: var(--pill-bg); box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12); }
.fcl-dark .fcl-pill { box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5); }
.fcl-pill-line { border-color: var(--pill-line); }
.fcl-ink { color: color-mix(in srgb, var(--c) 58%, #0f172a); }
.fcl-dark .fcl-ink { color: var(--c); }
.no-sb { scrollbar-width: none; -ms-overflow-style: none; }
.no-sb::-webkit-scrollbar { display: none; }

@keyframes fcl-spin { to { transform: rotate(360deg); } }
@keyframes float-a { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(24px,-32px) scale(1.05); } }
@keyframes float-b { 0%,100% { transform: translate(0,0) scale(1); } 50% { transform: translate(-28px,26px) scale(1.06); } }
@keyframes chip-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
@keyframes fcl-gshift { 0%,100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
@keyframes fcl-wd {
  from { opacity: 0; transform: translateY(46px) rotate(5deg); filter: blur(8px); }
  to { opacity: 1; transform: none; filter: blur(0); }
}
@keyframes fcl-rot {
  0% { opacity: 0; transform: translateY(100%); }
  12%, 88% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-100%); }
}
@keyframes fcl-marquee { to { transform: translateX(-50%); } }
@keyframes fcl-shine {
  0% { transform: translateX(-130%) skewX(-15deg); }
  55%, 100% { transform: translateX(380%) skewX(-15deg); }
}
@keyframes fcl-live-ring {
  0% { box-shadow: 0 0 0 0 rgba(34,197,94,.6); }
  100% { box-shadow: 0 0 0 12px rgba(34,197,94,0); }
}
@keyframes fcl-zoom-pulse {
  0%,100% { transform: scale(1); filter: drop-shadow(0 0 10px rgba(34,211,238,.5)); }
  50% { transform: scale(1.14); filter: drop-shadow(0 0 22px rgba(34,211,238,.9)); }
}
@keyframes fcl-color-shift { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
@keyframes fcl-sq {
  0%,100% { transform: translate(0,0) rotate(var(--r,12deg)); }
  50% { transform: translate(18px,-26px) rotate(calc(var(--r,12deg) + 14deg)); }
}
@keyframes fcl-icon-float { 0%,100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(-12px) rotate(4deg); } }

.fcl-wd {
  display: inline-block;
  opacity: 0;
  animation: fcl-wd .8s cubic-bezier(.2,.9,.2,1) both;
  animation-delay: calc(var(--i, 0) * 90ms + 150ms);
}
.fcl-grad {
  background: linear-gradient(90deg, #2563eb, #1877F2, #7c3aed, #06b6d4, #2563eb);
  background-size: 250% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  animation: fcl-wd .8s cubic-bezier(.2,.9,.2,1) both, fcl-gshift 6s ease-in-out infinite;
  animation-delay: calc(var(--i, 0) * 90ms + 150ms), 0s;
}
.fcl-zoom-text {
  background: linear-gradient(90deg, #60a5fa, #22d3ee, #f59e0b, #8b5cf6, #60a5fa);
  background-size: 300% auto;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: fcl-color-shift 4s ease infinite, fcl-zoom-pulse 2.5s ease-in-out infinite;
  display: inline-block;
}
.fcl-light .fcl-zoom-text {
  background: linear-gradient(90deg, #1d4ed8, #0891b2, #d97706, #7c3aed, #1d4ed8);
  background-size: 300% auto;
  -webkit-background-clip: text;
  background-clip: text;
}
.fcl-rot { display: inline-block; overflow: hidden; height: 1.35em; line-height: 1.35em; vertical-align: bottom; min-width: 7.5ch; text-shadow: 0 0 22px currentColor; }
.fcl-rot-w { display: inline-block; animation: fcl-rot 2200ms both; }

.fcl-grid-bg {
  background-image:
    linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
  background-size: 56px 56px;
  -webkit-mask-image: radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 90%);
  mask-image: radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 90%);
}
.fcl-orb-a { animation: float-a 11s ease-in-out infinite; }
.fcl-orb-b { animation: float-b 13s ease-in-out infinite; }
.par-a { transform: translate3d(calc(var(--px, 0) * -34px), calc(var(--py, 0) * -22px), 0); transition: transform .4s ease-out; }
.par-b { transform: translate3d(calc(var(--px, 0) * 28px), calc(var(--py, 0) * 20px), 0); transition: transform .4s ease-out; }
.sq {
  position: absolute;
  border-radius: 32px;
  background: linear-gradient(135deg, rgba(24,119,242,.2), rgba(124,58,237,.16));
  filter: blur(14px);
  animation: fcl-sq 16s ease-in-out infinite;
  pointer-events: none;
}
.sq-1 { width: 120px; height: 120px; left: 6%; top: 14%; --r: 14deg; }
.sq-2 { width: 90px; height: 90px; right: 8%; bottom: 20%; --r: -18deg; animation-delay: -5s; }
.sq-3 { width: 70px; height: 70px; left: 46%; top: 8%; --r: 30deg; animation-delay: -9s; }

.fcl-chip { animation: chip-float 5s ease-in-out infinite; }
.fcl-chip-delay { animation-delay: 1.4s; }
.fcl-live { display: inline-block; animation: fcl-live-ring 1.6s ease-out infinite; }

.btn-primary {
  position: relative; overflow: hidden; display: inline-flex; align-items: center;
  padding: 14px 28px; border-radius: 14px; font-size: 14px; font-weight: 800; color: #fff;
  background: linear-gradient(135deg, #1877F2, #5b5bf0);
  box-shadow: 0 14px 40px -10px rgba(24,119,242,.6);
  transition: filter .2s, box-shadow .2s;
}
.btn-primary:hover { filter: brightness(1.1); box-shadow: 0 18px 48px -8px rgba(24,119,242,.75); }
.btn-shine { position: absolute; inset: 0 auto 0 0; width: 40%; background: rgba(255,255,255,.28); animation: fcl-shine 3.2s ease-in-out infinite; }
.btn-play {
  display: inline-flex; align-items: center; gap: 8px; padding: 14px 24px; border-radius: 14px;
  font-size: 14px; font-weight: 800; color: var(--head);
  border: 1px solid rgba(34,197,94,.45); background: rgba(34,197,94,.1);
  transition: background .2s, transform .2s;
}
.btn-play:hover { background: rgba(34,197,94,.22); }
.btn-ghost {
  display: inline-flex; align-items: center; gap: 8px; padding: 14px 24px; border-radius: 14px;
  font-size: 14px; font-weight: 800; color: var(--blue2);
  border: 1px solid rgba(59,130,246,.4); background: rgba(59,130,246,.1);
  transition: background .2s, color .2s;
}
.btn-ghost:hover { background: #1877F2; color: #fff; }
.btn-primary:active, .btn-play:active, .btn-ghost:active { transform: scale(.96); }

.mq {
  overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
}
.mq-track { display: flex; width: max-content; animation: fcl-marquee 48s linear infinite; }
.mq:hover .mq-track { animation-play-state: paused; }
.mq-item {
  display: inline-flex; align-items: center; gap: 8px; margin-right: 10px; padding: 7px 14px;
  border-radius: 999px; font-size: 12px; font-weight: 800; white-space: nowrap; color: var(--head);
  border: 1px solid color-mix(in srgb, var(--c) 40%, var(--line));
  background: color-mix(in srgb, var(--c) 8%, var(--card-a));
  transition: transform .2s, background .2s;
}
.mq-item:hover { transform: translateY(-2px) scale(1.05); background: color-mix(in srgb, var(--c) 22%, var(--card-a)); }

.fchip {
  display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 999px;
  font-size: 12px; font-weight: 800; white-space: nowrap; cursor: pointer;
  border: 1px solid var(--line); background: var(--card-a); color: var(--text);
  transition: all .25s;
}
.fchip:hover { transform: translateY(-1px); border-color: #1877F2; }
.fchip.on {
  background: linear-gradient(135deg, #1877F2, #7c3aed); color: #fff; border-color: transparent;
  box-shadow: 0 8px 22px -8px rgba(24,119,242,.7);
}
.fchip b { font-size: 10px; padding: 1px 6px; border-radius: 99px; background: rgba(127,127,127,.2); }

.pc {
  --rx: 0deg; --ry: 0deg;
  position: relative; display: flex; flex-direction: column; height: 100%; min-height: 190px;
  padding: 18px; border-radius: 26px; overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--c) 30%, var(--line));
  background: linear-gradient(160deg, var(--card-a), var(--card-b));
  box-shadow: var(--card-shadow);
  transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));
  transition: transform .35s cubic-bezier(.2,.8,.2,1), box-shadow .35s;
  will-change: transform;
}
.pc::before {
  content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none; opacity: 0; transition: opacity .3s;
  background: radial-gradient(420px circle at var(--mx, 50%) var(--my, 0%), color-mix(in srgb, var(--c) 22%, transparent), transparent 45%);
}
.pc::after {
  content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity .3s;
  border-radius: inherit; padding: 1.5px;
  background: radial-gradient(260px circle at var(--mx, 50%) var(--my, 0%), var(--c), transparent 60%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
@media (hover: hover) {
  .pc:hover {
    transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry)) translateY(-6px);
    box-shadow: 0 24px 50px -18px color-mix(in srgb, var(--c) 60%, transparent);
  }
  .pc:hover::before, .pc:hover::after { opacity: 1; }
  .pc:hover .pc-ico { transform: rotate(-8deg) scale(1.14); }
  .pc:hover .pc-water { transform: scale(1.18) rotate(-8deg); opacity: .2; }
  .pc:hover .pc-arrow { transform: translateX(7px); }
}
.pc:active { transform: perspective(900px) scale(.98); }
.pc-body { position: relative; z-index: 2; display: flex; flex-direction: column; flex: 1; }
.pc-water {
  position: absolute; z-index: 0; right: -6px; bottom: -16px; font-size: 96px; line-height: 1; opacity: .09;
  pointer-events: none; transition: transform .5s cubic-bezier(.2,.8,.2,1), opacity .5s;
}
.pc-ico {
  display: grid; place-items: center; width: 46px; height: 46px; border-radius: 15px; font-size: 22px;
  background: color-mix(in srgb, var(--c) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--c) 40%, transparent);
  transition: transform .4s cubic-bezier(.3,1.6,.5,1);
}
.pc-badge {
  font-size: 9px; font-weight: 900; letter-spacing: .08em; padding: 4px 9px; border-radius: 9px; white-space: nowrap;
  border: 1px solid color-mix(in srgb, var(--c) 45%, transparent);
  background: color-mix(in srgb, var(--c) 12%, transparent);
}
.pc-arrow { display: inline-block; transition: transform .3s; }
.pc-xl { padding: 26px; }
.pc-xl .pc-ico { width: 64px; height: 64px; font-size: 32px; border-radius: 21px; }
.pc-xl .pc-water { font-size: 220px; right: -10px; bottom: -30px; opacity: .1; animation: fcl-icon-float 6s ease-in-out infinite; }
.pc-wide .pc-water { font-size: 120px; }
.pc-orbit {
  position: absolute; z-index: 0; right: -70px; top: -70px; width: 260px; height: 260px; border-radius: 50%;
  border: 1px dashed color-mix(in srgb, var(--c) 45%, transparent); animation: fcl-spin 18s linear infinite; pointer-events: none;
}
.pc-orbit::after {
  content: ""; position: absolute; inset: 40px; border-radius: 50%;
  border: 1px dashed color-mix(in srgb, var(--c) 30%, transparent); animation: fcl-spin 12s linear infinite reverse;
}
.pc-orbit i {
  position: absolute; top: -5px; left: 50%; width: 10px; height: 10px; border-radius: 50%;
  background: var(--c); box-shadow: 0 0 16px var(--c);
}
.pc-online {
  display: inline-flex; align-items: center; gap: 7px; font-size: 10px; font-weight: 900; letter-spacing: .12em;
  padding: 5px 11px; border-radius: 99px; border: 1px solid color-mix(in srgb, var(--c) 40%, transparent);
  background: color-mix(in srgb, var(--c) 10%, transparent);
}
.pc-cta {
  position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: 10px; margin-top: 18px;
  padding: 12px 22px; border-radius: 15px; font-size: 13px; font-weight: 900; color: #fff;
  background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 55%, #7c3aed));
  box-shadow: 0 14px 32px -10px var(--c);
}
.pc-cta-shine { position: absolute; inset: 0 auto 0 0; width: 40%; background: rgba(255,255,255,.3); animation: fcl-shine 3s ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .fcl-root *, .fcl-root *::before, .fcl-root *::after {
    animation-duration: .001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .001ms !important;
  }
  .fcl-wd { opacity: 1; }
}

/* Shared FCL stadium identity — desktop only. Existing motion and grid retained. */
.fcl-root.fcl-dark {
  --bg:#020617;--bg-alt:#08142b;--text:#d1dbea;--muted:#b5c3da;
  --line:rgba(96,145,235,.26);--eyebrow:#86efac;
  --frame-bg:rgba(8,20,43,.87);--frame-line:rgba(96,145,235,.32);
  --frame-shadow:0 28px 80px #02061799,inset 0 1px 0 #ffffff12;
  --card-a:rgba(14,28,64,.92);--card-b:rgba(6,14,36,.94);
  --card-shadow:0 12px 32px #00000030,inset 0 1px 0 #ffffff0d;
  --pill-bg:rgba(7,19,41,.92);--pill-line:rgba(96,145,235,.3);--pill-sub:#c0cde0;
}
.fcl-root.fcl-light {
  --bg:#f8fafc;--bg-alt:#eff6ff;--line:#cbd9e9;--eyebrow:#166534;
  --frame-bg:rgba(255,255,255,.93);--frame-line:#bfdbfe;
  --card-a:rgba(255,255,255,.97);--card-b:rgba(241,247,252,.95);
  --pill-bg:rgba(255,255,255,.96);--text:#334155;
}
.fcl-root .fcl-hero {
  background:linear-gradient(90deg,rgba(2,6,23,.82),rgba(5,18,43,.48) 48%,rgba(2,6,23,.43)),linear-gradient(180deg,rgba(2,6,23,.14),rgba(2,6,23,.10) 60%,#020617 100%),url('/fcl-header-stadium.webp') center 42% / cover no-repeat;
}
.fcl-root.fcl-light .fcl-hero {
  background:linear-gradient(90deg,rgba(248,250,252,.95),rgba(248,250,252,.79) 55%,rgba(248,250,252,.68)),linear-gradient(180deg,transparent 50%,#f8fafc 100%),url('/fcl-header-stadium.webp') center 42% / cover no-repeat;
}
.fcl-root .fcl-grad {background:linear-gradient(90deg,#a3e635,#4ade80,#22c55e,#bef264,#a3e635);background-size:250% 100%;background-clip:text;-webkit-background-clip:text;}
.fcl-root.fcl-light .fcl-grad {background:linear-gradient(90deg,#3f6212,#15803d,#047857,#3f6212);background-size:250% 100%;background-clip:text;-webkit-background-clip:text;}
.fcl-root .fcl-zoom-text {background:linear-gradient(90deg,#60a5fa,#22d3ee,#4ade80,#a3e635,#60a5fa);background-size:300% auto;background-clip:text;-webkit-background-clip:text;}
.fcl-root.fcl-light .fcl-zoom-text {background:linear-gradient(90deg,#1d4ed8,#047857,#15803d,#3f6212,#1d4ed8);background-size:300% auto;background-clip:text;-webkit-background-clip:text;}
.fcl-root.fcl-dark .fcl-hero .fcl-head {text-shadow:0 3px 20px #02061770;}
/* Avoid opaque text shadow on clipped gradient lettering. */
.fcl-root .fcl-grad,.fcl-root .fcl-zoom-text {text-shadow:none;}
.fcl-root.fcl-dark .fcl-hero .fcl-wd.rounded-full {background:#071329ed;border-color:#60a5fa70;}
.fcl-root.fcl-dark .fcl-hero .fcl-wd.rounded-full .fcl-blue1 {color:#f0f9ff;}
.fcl-root.fcl-light .fcl-hero .fcl-wd.rounded-full {background:#fffffff2;border-color:#93c5fd;}
.fcl-root .fcl-frame {backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);}
.fcl-root .fcl-hero .fcl-orb-a {background:rgba(34,197,94,.14);}
.fcl-root .sq {background:linear-gradient(135deg,#1877f233,#22c55e29);}
.fcl-root .btn-primary,.fcl-root .fchip.on {background:linear-gradient(135deg,#1877f2,#2563eb);}
.fcl-root.fcl-dark .btn-play {background:linear-gradient(135deg,#064e3b,#14532d);border-color:#4ade8066;color:#dcfce7;}
.fcl-root.fcl-light .btn-play {background:#dcfce7;border-color:#16a34a66;color:#14532d;}
.fcl-root .btn-play:hover {filter:brightness(1.12);}
.fcl-root.fcl-dark .btn-ghost {background:#0b1c38e8;}
.fcl-root .fcl-section {background:radial-gradient(ellipse at 10% 0%,#1877f212,transparent 42%),radial-gradient(ellipse at 90% 40%,#22c55e0b,transparent 48%),var(--bg);}
.fcl-root .pc {background:linear-gradient(160deg,color-mix(in srgb,var(--c) 9%,var(--card-a)),var(--card-b));}
.fcl-root .pc-xl {background:radial-gradient(ellipse at 90% 12%,#22c55e17,transparent 65%),linear-gradient(160deg,var(--card-a),var(--card-b));}
.fcl-root.fcl-dark .fcl-ink {color:color-mix(in srgb,var(--c) 74%,white);}
.fcl-root .pc-cta {background:linear-gradient(135deg,#1877f2,#2563eb);}
.fcl-root .pc-badge {letter-spacing:.05em;}
/* Tablet uses the original single-column hero; reserve fixed navbar space. */
@media (min-width:761px) and (max-width:1023px){
  .fcl-root .fcl-hero > .relative.mx-auto {padding-top:16px;}
}


/* Bengali typography refinement; retain hero and bento structure. */
.fcl-root .fcl-hero h2.fcl-head {font-size:clamp(38px,4.25vw,64px);line-height:1.22;letter-spacing:0;}
.fcl-root .fcl-hero h2 .fcl-wd {padding-block:.035em;}
.fcl-root .fcl-hero .fcl-amber {letter-spacing:0;line-height:1.45;}
.fcl-root .fcl-hero .fcl-wd.rounded-full .fcl-blue1,.fcl-root .fcl-eyebrow,.fcl-root .pc-badge {letter-spacing:.025em;}
.fcl-root .pc-badge {white-space:normal;text-align:right;line-height:1.45;}
.fcl-root .pc .fcl-head {line-height:1.4;letter-spacing:0;}
.fcl-root .pc .fcl-body {line-height:1.65;}
.fcl-root .fcl-rot {height:1.6em;line-height:1.6em;}
`;