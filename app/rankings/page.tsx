"use client";

import { Suspense, useState, useEffect, useMemo, useCallback } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import PlayerCardModal from "../../components/PlayerCardModal";

/* =========================================================
   FCL OFFICIAL PREMIUM RANKINGS
   Theme: FCL Home Page Official Color System
========================================================= */

interface Player {
  id?: number;
  name: string;
  nickName?: string;
  role: string;
  totalTournament?: number;
  matches: number;
  runs: number;
  wickets: number;
  innings?: number;
  notOut?: number;
  fours?: number;
  sixes?: number;
  hatTricks?: number;
  mom?: number;
  cpom?: number;
  mot?: number;
  cpot?: number;
  champion?: number;
  runnersUp?: number;
  totalFinal?: number;
  lastPlayed?: string;
  highestRunScorer?: number;
  topWicketTaker?: number;
  debutYear?: string;
  debutTournament?: string;
  debutTeam?: string;
  maxRuns?: number;
  maxWickets?: number;
  runAvg?: string;
  wkAvg?: string;
  photo?: string;
  photoUrl?: string;
}

interface TournamentRecord {
  name: string;
  playerName: string;
  tournament: string;
  team: string;
  matches: number;
  runs: number;
  wickets: number;
  innings: number;
  notOut: number;
  fours: number;
  sixes: number;
  hatTrick: number;
  mom: number;
  cpom: number;
  motCpot: string;
  chamRu: string;
  time: string;
  topScorer: number;
  topWicket: number;
}

interface RankedPlayer {
  player: Player;
  rank: number;
  points: number;
}

const PLACEHOLDER = "/FCL Cricket Avatar Placeholder.jpg";

const PAGE_SIZE = 20;

/* =========================================================
   MVP POINTS FORMULA — ORIGINAL FORMULA PRESERVED
========================================================= */

export const calculateFclPoints = (p: Player): number => {
  if (!p) return 0;

  const runs = Number(p.runs) || 0;
  const sixes = Number(p.sixes) || 0;
  const fours = Number(p.fours) || 0;
  const wickets = Number(p.wickets) || 0;
  const matches = Number(p.matches) || 0;
  const champion = Number(p.champion) || 0;
  const runnersUp = Number(p.runnersUp) || 0;

  const motCpot =
    (Number(p.mot) || 0) + (Number(p.cpot) || 0);

  const highestRuns = Number(p.highestRunScorer) || 0;
  const topWickets = Number(p.topWicketTaker) || 0;

  return Math.round(
    runs +
      sixes * 2 +
      fours +
      wickets * 20 +
      matches * 2 +
      champion * 100 +
      runnersUp * 40 +
      motCpot * 60 +
      highestRuns * 30 +
      topWickets * 30
  );
};

/* =========================================================
   AUTOMATIC PLAYER ROLE — ORIGINAL RULES PRESERVED
========================================================= */

export const getAutomaticRole = (player: Player): string => {
  const matches = Number(player.matches) || 0;

  if (matches === 0) {
    return "Promising Player";
  }

  const runs = Number(player.runs) || 0;
  const wickets = Number(player.wickets) || 0;
  const innings = Number(player.innings) || 0;
  const notOut = Number(player.notOut) || 0;

  const dismissals = innings - notOut;

  const runAvg =
    dismissals > 0
      ? runs / dismissals
      : innings > 0
      ? runs / innings
      : 0;

  const wkAvg = wickets / matches;

  if (runAvg >= 13 && wkAvg >= 1.5) {
    return "VIP All-Rounder";
  }

  if (runAvg >= 9 && wkAvg >= 1.2) {
    return "Bowling All-Rounder";
  }

  if (runAvg >= 9 && wkAvg >= 0.8) {
    return "All-Rounder";
  }

  if (runAvg > 10 && wkAvg < 0.8) {
    return "Batsman";
  }

  if (runAvg < 10 && wkAvg >= 1.0) {
    return "Bowler";
  }

  return "Promising Player";
};

/* =========================================================
   PLAYER TIER
========================================================= */

const getPlayerTier = (p: Player) => {
  const runs = Number(p.runs) || 0;
  const wickets = Number(p.wickets) || 0;

  if (runs >= 2500 && wickets >= 150) {
    return {
      name: "Diamond",
      color: "#22d3ee",
      icon: "💎",
    };
  }

  if (runs >= 2000 && wickets >= 100) {
    return {
      name: "Gold",
      color: "#f59e0b",
      icon: "🥇",
    };
  }

  if (runs >= 1000 && wickets >= 50) {
    return {
      name: "Silver",
      color: "#94a3b8",
      icon: "🥈",
    };
  }

  if (runs >= 500 && wickets >= 50) {
    return {
      name: "Bronze",
      color: "#cd7f32",
      icon: "🥉",
    };
  }

  return null;
};

/* =========================================================
   PLAYER PHOTO
========================================================= */

const getPhoto = (p: Player): string => {
  const raw = p.photo || p.photoUrl;

  if (raw && raw.trim() && raw.trim() !== "—") {
    if (
      raw.startsWith("/") ||
      raw.startsWith("http://") ||
      raw.startsWith("https://") ||
      raw.startsWith("data:")
    ) {
      return raw;
    }

    return `/players/${raw}`;
  }

  return PLACEHOLDER;
};

/* =========================================================
   ROLE FILTERS
========================================================= */

const ROLES = [
  {
    id: "VIP All-Rounder",
    label: "VIP All-Rounder",
    icon: "👑",
    color: "#f59e0b",
  },
  {
    id: "Bowling All-Rounder",
    label: "Bowling All-Rounder",
    icon: "⚡",
    color: "#a855f7",
  },
  {
    id: "All-Rounder",
    label: "All-Rounder",
    icon: "⭐",
    color: "#22c55e",
  },
  {
    id: "Batsman",
    label: "Batsman",
    icon: "🏏",
    color: "#1877F2",
  },
  {
    id: "Bowler",
    label: "Bowler",
    icon: "🎯",
    color: "#ec4899",
  },
  {
    id: "Promising Player",
    label: "Promising Player",
    icon: "🌱",
    color: "#22d3ee",
  },
];

/* =========================================================
   DARK / LIGHT THEME DETECTION
========================================================= */

function detectDarkTheme(): boolean {
  if (typeof window === "undefined") {
    return true;
  }

  const html = document.documentElement;
  const body = document.body;

  const explicitTheme = [
    html.getAttribute("data-theme"),
    html.getAttribute("data-mode"),
    body.getAttribute("data-theme"),
    body.getAttribute("data-mode"),
  ].find(
    (value) =>
      value?.toLowerCase() === "dark" ||
      value?.toLowerCase() === "light"
  );

  if (explicitTheme) {
    return explicitTheme.toLowerCase() === "dark";
  }

  if (
    html.classList.contains("dark") ||
    body.classList.contains("dark")
  ) {
    return true;
  }

  if (
    html.classList.contains("light") ||
    body.classList.contains("light")
  ) {
    return false;
  }

  const inlineScheme =
    html.style.colorScheme || body.style.colorScheme;

  if (inlineScheme === "dark") {
    return true;
  }

  if (inlineScheme === "light") {
    return false;
  }

  try {
    const saved = localStorage.getItem("theme");

    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {
    // Storage can be unavailable in restricted browsers.
  }

  return window.matchMedia(
    "(prefers-color-scheme: dark)"
  ).matches;
}

function useIsDark() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const update = () => {
      setIsDark(detectDarkTheme());
    };

    update();

    const observer = new MutationObserver(update);

    const options: MutationObserverInit = {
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

/* =========================================================
   ANIMATED COUNTER
========================================================= */

function CountUp({
  value,
  duration = 1300,
}: {
  value: number;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion) {
      setDisplay(value);
      return;
    }

    const tick = (now: number) => {
      const progress = Math.min(
        (now - start) / duration,
        1
      );

      const eased = 1 - Math.pow(1 - progress, 3);

      setDisplay(Math.round(value * eased));

      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{display.toLocaleString()}</>;
}

/* =========================================================
   IMAGE COMPONENT WITH FALLBACK
========================================================= */

function PlayerImage({
  player,
  className = "",
}: {
  player: Player;
  className?: string;
}) {
  const photo = getPhoto(player);
  const [src, setSrc] = useState(photo);

  useEffect(() => {
    setSrc(photo);
  }, [photo]);

  return (
    <img
      src={src}
      alt={player.name}
      loading="lazy"
      className={`h-full w-full object-cover ${className}`}
      onError={() => {
        if (src !== PLACEHOLDER) {
          setSrc(PLACEHOLDER);
        }
      }}
    />
  );
}

/* =========================================================
   RANK BADGE
========================================================= */

function RankBadge({
  rank,
  size = "normal",
}: {
  rank: number;
  size?: "normal" | "small";
}) {
  const rankClass =
    rank === 1
      ? "fcl-rank-gold"
      : rank === 2
      ? "fcl-rank-silver"
      : rank === 3
      ? "fcl-rank-bronze"
      : "fcl-rank-normal";

  return (
    <span
      className={`
        fcl-rank-badge
        ${rankClass}
        ${
          size === "small"
            ? "h-8 w-8 text-xs"
            : "h-9 w-9 text-xs"
        }
      `}
    >
      {rank}
    </span>
  );
}

/* =========================================================
   PREMIUM STAT
========================================================= */

function MiniStat({
  value,
  label,
  color = "var(--fcl-text)",
}: {
  value: number | string;
  label: string;
  color?: string;
}) {
  return (
    <div className="fcl-mini-stat min-w-0 rounded-xl px-1 py-2 text-center">
      <p
        className="truncate text-xs font-black sm:text-sm"
        style={{ color }}
      >
        {value}
      </p>

      <p className="mt-0.5 text-[8px] font-bold uppercase tracking-wide text-[var(--fcl-muted)] sm:text-[9px]">
        {label}
      </p>
    </div>
  );
}

/* =========================================================
   PREMIUM PODIUM CARD
========================================================= */

function PodiumCard({
  player,
  rank,
  onOpen,
}: {
  player: Player;
  rank: number;
  onOpen: (player: Player) => void;
}) {
  const points = calculateFclPoints(player);
  const accent = rank === 1 ? "#fbbf24" : rank === 2 ? "#cbd5e1" : "#fb923c";
  const title = rank === 1 ? "GOLD MVP" : rank === 2 ? "SILVER MVP" : "BRONZE MVP";
  return (
    <button type="button" onClick={() => onOpen(player)}
      aria-label={`View ${player.name}, rank ${rank}`}
      className={`fcl-portrait-card fcl-portrait-${rank}`}
      style={{ "--portrait-accent": accent } as React.CSSProperties}>
      <div className="fcl-portrait-visual">
        <PlayerImage player={player} />
        <span className="fcl-portrait-rank">#{rank}</span>
      </div>
      <div className="fcl-portrait-details">
        <div className="fcl-portrait-kicker">{rank === 1 ? "👑" : rank === 2 ? "🥈" : "🥉"} {title}</div>
        <h3>{player.name}</h3>
        {player.nickName && <p className="fcl-portrait-nick">@{player.nickName}</p>}
        <p className="fcl-portrait-role">{player.role}</p>
        <div className="fcl-portrait-rating"><strong><CountUp value={points} /></strong> <span>MVP PTS</span></div>
        <div className="fcl-portrait-stats">
          <span><b>{Number(player.runs || 0).toLocaleString()}</b><small>RUNS</small></span>
          <span><b>{player.wickets || 0}</b><small>WKTS</small></span>
          <span><b>{player.champion || 0}</b><small>TITLES</small></span>
        </div>
      </div>
    </button>
  );
}

/* =========================================================
   LOADING SKELETON
========================================================= */

function RankingsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 7 }).map((_, index) => (
        <div
          key={index}
          className="fcl-skeleton-card flex items-center gap-3 rounded-2xl p-4"
        >
          <div className="fcl-skeleton h-9 w-9 rounded-xl" />
          <div className="fcl-skeleton h-12 w-12 rounded-xl" />

          <div className="flex-1 space-y-2">
            <div className="fcl-skeleton h-4 w-36 max-w-full rounded" />
            <div className="fcl-skeleton h-3 w-24 rounded" />
          </div>

          <div className="fcl-skeleton h-7 w-20 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/* =========================================================
   MAIN RANKINGS PAGE
========================================================= */

export default function RankingsPage() {
  return <Suspense fallback={<RankingsSkeleton />}><RankingsPageContent /></Suspense>;
}

function RankingsPageContent() {
  const searchParams = useSearchParams();
  const incomingQuery = searchParams.get("player") || searchParams.get("q") || "";
  const incomingStamp = searchParams.get("s") || "";
  const isDark = useIsDark();

  const [players, setPlayers] = useState<Player[]>([]);

  const [tournamentsData, setTournamentsData] = useState<
    TournamentRecord[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedRole, setSelectedRole] = useState("All");
  const [search, setSearch] = useState("");

  const [selectedPlayer, setSelectedPlayer] =
    useState<Player | null>(null);

  const [showFormula, setShowFormula] = useState(false);

  const [visibleCount, setVisibleCount] =
    useState(PAGE_SIZE);

  useEffect(() => {
    setSearch(incomingQuery);
    setSelectedRole("All");
    setVisibleCount(PAGE_SIZE);
    setSelectedPlayer(null);
  }, [incomingQuery, incomingStamp]);

  useEffect(() => {
    if (loading || !incomingQuery) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById("fcl-ranking-search-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [loading, incomingQuery, incomingStamp]);

  /* =======================================================
     FETCH PLAYER DATA
  ======================================================= */

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/fcl-data", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(
          `Failed to load player data (${response.status})`
        );
      }

      const data = await response.json();

      let loaded: Player[] = [];

      if (Array.isArray(data)) {
        loaded = data;
      } else if (Array.isArray(data?.players)) {
        loaded = data.players;
      }

      const processed = loaded
        .filter(
          (player): player is Player =>
            !!player &&
            typeof player.name === "string" &&
            player.name.trim().length > 0
        )
        .map((player) => ({
          ...player,
          role: getAutomaticRole(player),
        }));

      setPlayers(processed);

      setTournamentsData(
        Array.isArray(data?.tournaments)
          ? data.tournaments
          : []
      );
    } catch (err) {
      console.error("Error loading FCL rankings:", err);

      setError(
        "Unable to load rankings right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  /* =======================================================
     ALL-TIME RANKINGS
  ======================================================= */

  const allRankedPlayers = useMemo<RankedPlayer[]>(() => {
    return players
      .map((player) => ({
        player,
        points: calculateFclPoints(player),
      }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          a.player.name.localeCompare(b.player.name)
      )
      .map((item, index) => ({
        ...item,
        rank: index + 1,
      }));
  }, [players]);

  /* =======================================================
     TOP 3 MVP
  ======================================================= */

  const top3Mvp = useMemo(() => {
    return allRankedPlayers.slice(0, 3);
  }, [allRankedPlayers]);

  /* =======================================================
     SEARCH + ROLE FILTER
     Filtered ranking position starts from #1.
  ======================================================= */

  const sortedAndFilteredPlayers = useMemo<
    RankedPlayer[]
  >(() => {
    const query = search.toLowerCase().trim();

    return allRankedPlayers
      .filter(({ player }) => {
        const name = player.name.toLowerCase();

        const nickname = (
          player.nickName || ""
        ).toLowerCase();

        const matchSearch =
          !query ||
          name.includes(query) ||
          nickname.includes(query);

        const matchRole =
          selectedRole === "All" ||
          player.role.toLowerCase() ===
            selectedRole.toLowerCase();

        return matchSearch && matchRole;
      })
      .map((item, index) => ({
        ...item,
        rank: query ? item.rank : index + 1,
      }));
  }, [allRankedPlayers, search, selectedRole]);

  const displayed = useMemo(() => {
    return sortedAndFilteredPlayers.slice(
      0,
      visibleCount
    );
  }, [sortedAndFilteredPlayers, visibleCount]);

  /* =======================================================
     SUMMARY STATS
  ======================================================= */

  const summary = useMemo(() => {
    return players.reduce(
      (acc, player) => {
        acc.runs += Number(player.runs) || 0;
        acc.wickets += Number(player.wickets) || 0;
        acc.matches += Number(player.matches) || 0;

        return acc;
      },
      {
        runs: 0,
        wickets: 0,
        matches: 0,
      }
    );
  }, [players]);

  /* =======================================================
     ROLE COUNTS
  ======================================================= */

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: players.length,
    };

    for (const role of ROLES) {
      counts[role.id] = players.filter(
        (player) => player.role === role.id
      ).length;
    }

    return counts;
  }, [players]);

  /* =======================================================
     HANDLERS
  ======================================================= */

  const handleRoleChange = (role: string) => {
    setSelectedRole(role);
    setVisibleCount(PAGE_SIZE);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setVisibleCount(PAGE_SIZE);
  };

  const openPlayer = (player: Player) => {
    setSelectedPlayer(player);
  };

  const closePlayer = () => {
    setSelectedPlayer(null);
  };

  const handlePlayerKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    player: Player
  ) => {
    if (
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      openPlayer(player);
    }
  };

  const remaining = Math.max(
    0,
    sortedAndFilteredPlayers.length - visibleCount
  );

  const maxFilteredPoints =
    sortedAndFilteredPlayers[0]?.points || 1;

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div
      data-fcl-theme={isDark ? "dark" : "light"}
      className="fcl-rankings relative min-h-screen overflow-x-hidden pb-24 transition-colors duration-300"
    >
      <style>{RANKINGS_STYLES}</style>

      {/* BACKGROUND EFFECTS */}

      <div className="fcl-background pointer-events-none absolute inset-0 overflow-hidden">
        <div className="fcl-stage-image absolute inset-0" />
        <div className="fcl-stage-shade absolute inset-0" />
        <div className="fcl-grid absolute inset-0" />
        <div className="fcl-orb fcl-orb-blue absolute -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full" />
        <div className="fcl-orb fcl-orb-gold absolute right-[-180px] top-[500px] h-[400px] w-[400px] rounded-full" />
        <div className="fcl-orb fcl-orb-purple absolute left-[-200px] top-[1000px] h-[420px] w-[420px] rounded-full" />
      </div>

      
      <main className="fcl-page-content relative z-10 mx-auto max-w-[1400px] px-3 pb-24 sm:px-6 lg:px-8">
        {/* =================================================
            HEADER DASHBOARD
        ================================================= */}

        <header className="fcl-compact-header">
          <div className="fcl-compact-brand">
            <div className="fcl-compact-emblem" aria-hidden="true">🏏</div>
            <div className="fcl-compact-brand-copy">
              <h1 className="fcl-main-title">Player <span className="fcl-green-text">Rankings</span></h1>
              <p>FCL Official All-Time MVP Leaderboard</p>
              <div className="fcl-compact-actions">
                <Link href={search.trim() ? `/records?player=${encodeURIComponent(search.trim())}` : "/records"} className="fcl-hall-button">🏆 Hall of Fame &amp; Records ↗</Link>
                <button type="button" onClick={() => setShowFormula(previous => !previous)} aria-expanded={showFormula} aria-controls="fcl-mvp-formula" className="fcl-formula-button">📊 MVP Formula {showFormula ? "▲" : "▼"}</button>
              </div>
            </div>
          </div>
          <section className="fcl-compact-stats">
            {[
              {
                icon: "👥",
                label: "TOTAL PLAYERS",
                value: players.length,
                color: "#60a5fa",
                gradient: "blue",
              },
              {
                icon: "🏏",
                label: "TOTAL RUNS",
                value: summary.runs,
                color: "#4ade80",
                gradient: "green",
              },
              {
                icon: "🎯",
                label: "TOTAL WICKETS",
                value: summary.wickets,
                color: "#fbbf24",
                gradient: "gold",
              },
              {
                icon: "⚡",
                label: "PLAYER MATCHES",
                value: summary.matches,
                color: "#c084fc",
                gradient: "purple",
              },
            ].map((stat, index) => (
              <div
                key={stat.label}
                className={`fcl-summary-card fcl-summary-${stat.gradient} group relative overflow-hidden rounded-[24px] p-4 sm:p-5`}
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="fcl-summary-label truncate text-[9px] font-black uppercase tracking-[0.13em] sm:text-[11px]">
                      {stat.label}
                    </p>
                    <p className="mt-2 text-2xl font-black sm:mt-3 sm:text-4xl" style={{ color: stat.color }}>
                      {loading ? (
                        <span className="fcl-skeleton inline-block h-8 w-16 rounded-lg" />
                      ) : (
                        <CountUp value={stat.value} />
                      )}
                    </p>
                  </div>

                  <div className="fcl-summary-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg sm:h-12 sm:w-12 sm:text-xl">
                    {stat.icon}
                  </div>
                </div>

                <div
                  className="absolute -bottom-10 -right-10 h-28 w-28 rounded-full opacity-10 blur-2xl transition-opacity duration-500 group-hover:opacity-25"
                  style={{ backgroundColor: stat.color }}
                />
              </div>
            ))}
          </section>
        </header>

        {/* =================================================
            COLLAPSIBLE MVP FORMULA
        ================================================= */}

        <div
          id="fcl-mvp-formula"
          className={`grid transition-all duration-500 ${
            showFormula ? "mb-6 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <section className="fcl-formula-panel rounded-[28px] p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f59e0b]/15 text-xl">
                  🏆
                </div>

                <div>
                  <h2 className="text-sm font-black text-[var(--fcl-text)] sm:text-base">
                    Official FCL MVP Points Formula
                  </h2>

                  <p className="mt-1 text-[11px] text-[var(--fcl-muted)]">
                    All-time performance based ranking system
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {[
                  {
                    icon: "🏏",
                    title: "BATTING",
                    color: "#22c55e",
                    items: ["1 Run = 1 Point", "1 Six = 2 Points", "1 Four = 1 Point"],
                  },
                  {
                    icon: "🎯",
                    title: "BOWLING",
                    color: "#f59e0b",
                    items: ["1 Wicket = 20 Points", "Each Match = 2 Points"],
                  },
                  {
                    icon: "🏆",
                    title: "HONORS",
                    color: "#a855f7",
                    items: ["Champion = 100 Points", "Runner-Up = 40 Points", "MOT / CPOT = 60 Points"],
                  },
                  {
                    icon: "👑",
                    title: "SPECIAL AWARDS",
                    color: "#22d3ee",
                    items: ["Run King = 30 Points", "Wicket King = 30 Points"],
                  },
                ].map((section) => (
                  <div key={section.title} className="fcl-formula-stat rounded-2xl p-3 sm:p-4">
                    <h3 className="text-[11px] font-black tracking-wide" style={{ color: section.color }}>
                      {section.icon} {section.title}
                    </h3>

                    <div className="mt-3 space-y-1.5">
                      {section.items.map((item) => (
                        <p key={item} className="text-[10px] leading-relaxed text-[var(--fcl-secondary-text)] sm:text-xs">
                          {item}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-[10px] leading-relaxed text-[var(--fcl-muted)] sm:text-xs">
                MVP Points = Runs + (Sixes × 2) + Fours + (Wickets × 20) + (Matches × 2) +
                (Champion × 100) + (Runner-Up × 40) + ((MOT + CPOT) × 60) +
                (Highest Run Scorer × 30) + (Top Wicket Taker × 30)
              </p>
            </section>
          </div>
        </div>

        {/* =================================================
            TOP 3 FEATURED FRAME
        ================================================= */}

        {(loading || top3Mvp.length > 0) && (
          <section className="fcl-elite-shell fcl-compact-elite">
            <div className="fcl-compact-elite-head">
              <h2>🏆 Elite <span>Top 3</span> MVP Players</h2>
              <span className="fcl-elite-tag">ALL-TIME LEADERS</span>
            </div>
            <div className="fcl-portrait-grid">
              {loading ? [1, 2, 3].map(rank => <div key={rank} className="fcl-portrait-loading fcl-skeleton" />) :
                top3Mvp.map(({ player, rank }) => <PodiumCard key={`${player.id ?? player.name}-${rank}`} player={player} rank={rank} onOpen={openPlayer} />)}
            </div>
          </section>
        )}

        {/* =================================================
            MAIN DASHBOARD
        ================================================= */}

        <section className="fcl-dashboard-layout">
          <aside className="fcl-sidebar-stack">
          <section className="fcl-compare-banner fcl-compare-spotlight" aria-labelledby="fcl-compare-title">
            <div className="fcl-compare-intro">
              <span className="fcl-compare-icon" aria-hidden="true">⚔️</span>
              <div className="min-w-0">
                <p className="fcl-compare-kicker">FCL PLAYER ANALYTICS</p>
                <h2 id="fcl-compare-title">Compare Players</h2>
                <p className="fcl-compare-short">2–4 players · Batting, Bowling, MVP &amp; Auction</p>
              </div>
            </div>
            <Link href="/players/compare" className="fcl-compare-button fcl-compare-cta">
              <span>Compare Now</span><span aria-hidden="true">↗</span>
            </Link>
          </section>
          <div className="fcl-sidebar-panel rounded-[22px] p-4">
            <div className="flex items-center gap-3">
              <div className="fcl-sidebar-icon flex h-11 w-11 items-center justify-center rounded-2xl text-xl">
                🏏
              </div>
              <div className="min-w-0">
                <h3 className="text-xl font-black text-white sm:text-2xl">Player Roles</h3>
                <p className="mt-1 text-[11px] text-[#cbd5e1]">Role filters, search & quick controls</p>
              </div>
            </div>

            <div className="mt-5 rounded-[22px] border border-white/10 bg-white/[0.03] p-3.5">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-sm">🛡️</span>
                <p className="text-sm font-black text-white">Categories</p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleRoleChange("All")}
                  aria-pressed={selectedRole === "All"}
                  className={`fcl-side-button group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-black transition-all duration-300 ${
                    selectedRole === "All" ? "fcl-side-button-active" : ""
                  }`}
                >
                  <span className="text-lg">🌐</span>
                  <span className="min-w-0 flex-1 truncate">All Players</span>
                  <span className="fcl-side-count rounded-full px-2 py-0.5 text-[10px]">{roleCounts.All || 0}</span>
                </button>

                {ROLES.map((role) => {
                  const active = selectedRole === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => handleRoleChange(role.id)}
                      aria-pressed={active}
                      className={`fcl-side-button group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-black transition-all duration-300 ${active ? "fcl-side-button-active" : ""}`}
                    >
                      <span className="text-lg">{role.icon}</span>
                      <span className="min-w-0 flex-1 leading-tight text-white/95">{role.label}</span>
                      <span className={`fcl-side-count rounded-full px-2 py-0.5 text-[10px] ${active ? "fcl-side-count-active" : ""}`}>
                        {roleCounts[role.id] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.03] p-3.5">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-sm">🔎</span>
                <p className="text-sm font-black text-white">Quick Filters</p>
              </div>

              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm">🔍</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Search player or nickname..."
                  aria-label="Search players"
                  className="fcl-search-input fcl-sidebar-input w-full rounded-2xl py-3 pl-10 pr-4 text-sm outline-none transition-all duration-300"
                />
              </div>

              {(search || selectedRole !== "All") && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedRole !== "All" && (
                    <span className="fcl-active-filter rounded-full px-3 py-1.5 text-[10px] font-bold">{selectedRole}</span>
                  )}
                  {search && (
                    <span className="fcl-active-filter rounded-full px-3 py-1.5 text-[10px] font-bold">🔍 {search}</span>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedRole("All");
                  setVisibleCount(PAGE_SIZE);
                }}
                className="fcl-reset-button mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-black text-[#04130a] transition-all duration-300 hover:-translate-y-1"
              >
                ✕ Reset Filters
              </button>
            </div>
          </div>

          </aside>

          <div className="min-w-0 space-y-5">
            <section id="fcl-ranking-search-results" className="fcl-board-panel overflow-hidden rounded-[28px] p-4 sm:p-6">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e] shadow-[0_0_15px_rgba(34,197,94,0.8)]" />
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#86efac] sm:text-xs">
                      COMPLETE RANKINGS
                    </p>
                  </div>

                  <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
                    Player Leaderboard <span className="text-[#60a5fa]">(All Time)</span>
                  </h2>

                  <p className="mt-2 text-xs text-[#cbd5e1] sm:text-sm">
                    Explore every player&apos;s all-time performance and MVP rating.
                  </p>
                </div>

                {!loading && (
                  <div className="fcl-results-badge rounded-xl px-3 py-2 text-xs font-bold">
                    <span className="text-[#86efac]">{sortedAndFilteredPlayers.length}</span> Players Found
                  </div>
                )}
              </div>

              {loading ? (
                <RankingsSkeleton />
              ) : error ? (
                <div className="fcl-empty-state rounded-3xl px-5 py-12 text-center">
                  <div className="text-4xl">⚠️</div>
                  <h3 className="mt-4 text-lg font-black text-[var(--fcl-text)]">Rankings Unavailable</h3>
                  <p className="mt-2 text-sm text-[var(--fcl-muted)]">{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="mt-5 rounded-xl bg-[#1877F2] px-6 py-3 text-xs font-black text-white transition hover:bg-[#1669d8]"
                  >
                    ↻ Try Again
                  </button>
                </div>
              ) : sortedAndFilteredPlayers.length === 0 ? (
                <div className="fcl-empty-state rounded-3xl px-5 py-14 text-center">
                  <div className="text-5xl">🔎</div>
                  <h3 className="mt-4 text-lg font-black text-[var(--fcl-text)]">No Players Found</h3>
                  <p className="mt-2 text-sm text-[var(--fcl-muted)]">Try another name or select a different role.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setSelectedRole("All");
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className="mt-5 rounded-xl bg-[#1877F2] px-6 py-3 text-xs font-black text-white transition hover:bg-[#1669d8]"
                  >
                    Show All Players
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="fcl-dashboard-cards space-y-3">
                    {displayed.map(({ player, rank, points }, index) => {
                      const tier = getPlayerTier(player);
                      return (
                        <div
                          key={`mobile-${player.id ?? player.name}-${rank}`}
                          role="button"
                          tabIndex={0}
                          onClick={() => openPlayer(player)}
                          onKeyDown={(event) => handlePlayerKeyDown(event, player)}
                          style={{ animationDelay: `${Math.min(index, 10) * 35}ms` }}
                          className="fcl-player-mobile fcl-row group cursor-pointer rounded-2xl p-3 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] sm:p-4"
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3">
                            <RankBadge rank={rank} size="small" />
                            <div className="fcl-player-avatar h-11 w-11 shrink-0 overflow-hidden rounded-xl sm:h-13 sm:w-13">
                              <PlayerImage player={player} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="fcl-player-name break-words text-[13px] font-black leading-tight sm:text-base">{player.name}</p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                <span className="fcl-role-chip rounded-md px-1.5 py-1 text-[9px] font-semibold">{player.role}</span>
                                {tier && <span className="text-[9px] font-black" style={{ color: tier.color }}>{tier.icon} {tier.name}</span>}
                              </div>
                              {player.nickName && <p className="mt-1 truncate text-[10px] text-[var(--fcl-muted)]">@{player.nickName}</p>}
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-lg font-black leading-none text-[#f59e0b] sm:text-xl">{points.toLocaleString()}</p>
                              <p className="mt-1 text-[9px] font-black uppercase tracking-wide text-[var(--fcl-muted)]">MVP PTS</p>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-5 gap-1.5">
                            <MiniStat value={player.matches || 0} label="MAT" />
                            <MiniStat value={Number(player.runs || 0).toLocaleString()} label="RUNS" color="#22c55e" />
                            <MiniStat value={player.wickets || 0} label="WKTS" color="#f59e0b" />
                            <MiniStat value={`${player.sixes || 0}/${player.fours || 0}`} label="6S / 4S" color="#a855f7" />
                            <MiniStat value={player.champion || 0} label="TITLES" color="#f59e0b" />
                          </div>

                          <div className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--fcl-progress-bg)]">
                            <div
                              className="fcl-rating-bar h-full rounded-full"
                              style={{
                                width: `${
                                  maxFilteredPoints > 0
                                    ? Math.max(0, Math.min(100, (points / maxFilteredPoints) * 100))
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="fcl-table-wrapper fcl-dashboard-table overflow-hidden rounded-2xl">
                    <div className="fcl-table-head grid grid-cols-[56px_minmax(0,2.3fr)_minmax(0,1.4fr)_repeat(5,65px)_minmax(120px,1.2fr)] items-center gap-3 px-5 py-4 text-[10px] font-black uppercase tracking-wider">
                      <div className="text-center">Rank</div>
                      <div>Player</div>
                      <div>Role & Tier</div>
                      <div className="text-center">Mat</div>
                      <div className="text-center">Runs</div>
                      <div className="text-center">Wkts</div>
                      <div className="text-center">6s</div>
                      <div className="text-center">Titles</div>
                      <div className="text-right">MVP Rating</div>
                    </div>

                    <div className="fcl-table-body">
                      {displayed.map(({ player, rank, points }, index) => {
                        const tier = getPlayerTier(player);
                        const percent = maxFilteredPoints > 0 ? Math.max(0, Math.min(100, (points / maxFilteredPoints) * 100)) : 0;
                        return (
                          <div
                            key={`desktop-${player.id ?? player.name}-${rank}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => openPlayer(player)}
                            onKeyDown={(event) => handlePlayerKeyDown(event, player)}
                            style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
                            className="fcl-table-row fcl-row group grid cursor-pointer grid-cols-[56px_minmax(0,2.3fr)_minmax(0,1.4fr)_repeat(5,65px)_minmax(120px,1.2fr)] items-center gap-3 px-5 py-3.5 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1877F2]"
                          >
                            <div className="flex justify-center"><RankBadge rank={rank} /></div>
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="fcl-player-avatar h-11 w-11 shrink-0 overflow-hidden rounded-xl"><PlayerImage player={player} /></div>
                              <div className="min-w-0">
                                <p className="fcl-player-name break-words text-sm font-black leading-tight">{player.name}</p>
                                {player.nickName && <p className="mt-1 truncate text-[11px] text-[var(--fcl-muted)]">@{player.nickName}</p>}
                              </div>
                            </div>
                            <div className="min-w-0">
                              <span className="fcl-role-chip inline-block max-w-full break-words rounded-lg px-2 py-1 text-[10px] font-semibold">{player.role}</span>
                              {tier && <p className="mt-1 text-[10px] font-black" style={{ color: tier.color }}>{tier.icon} {tier.name}</p>}
                            </div>
                            <div className="text-center text-sm font-bold text-[var(--fcl-text)]">{player.matches || 0}</div>
                            <div className="text-center text-sm font-black text-[#22c55e]">{Number(player.runs || 0).toLocaleString()}</div>
                            <div className="text-center text-sm font-black text-[#f59e0b]">{player.wickets || 0}</div>
                            <div className="text-center text-sm font-black text-[#a855f7]">{player.sixes || 0}</div>
                            <div className="text-center text-sm font-black text-[#f59e0b]">🏆{player.champion || 0}</div>
                            <div className="min-w-0">
                              <div className="flex items-baseline justify-end gap-1">
                                <span className="text-lg font-black text-[#f59e0b]">{points.toLocaleString()}</span>
                                <span className="text-[10px] font-black text-[var(--fcl-muted)]">PTS</span>
                              </div>
                              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--fcl-progress-bg)]">
                                <div className="fcl-rating-bar h-full rounded-full" style={{ width: `${percent}%` }} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {remaining > 0 && (
                    <div className="flex flex-col items-center gap-3 pt-4">
                      <p className="text-xs text-[var(--fcl-muted)]">
                        Showing <span className="font-black text-[var(--fcl-text)]">{displayed.length}</span> of <span className="font-black text-[var(--fcl-text)]">{sortedAndFilteredPlayers.length}</span> players
                      </p>

                      <button
                        type="button"
                        onClick={() => setVisibleCount((previous) => previous + PAGE_SIZE)}
                        className="fcl-load-more group flex w-full items-center justify-center gap-3 rounded-2xl px-6 py-4 text-xs font-black transition-all duration-300 hover:-translate-y-1 sm:w-auto sm:px-10 sm:text-sm"
                      >
                        <span>আরও {Math.min(PAGE_SIZE, remaining)} জন লোড করুন</span>
                        <span className="text-[10px] opacity-70">({remaining} বাকি)</span>
                        <span className="transition-transform duration-300 group-hover:translate-y-1">↓</span>
                      </button>
                      {visibleCount < 50 && sortedAndFilteredPlayers.length > visibleCount && (
                        <button
                          type="button"
                          onClick={() => setVisibleCount(Math.min(50, sortedAndFilteredPlayers.length))}
                          className="fcl-load-more rounded-xl px-5 py-2.5 text-xs font-black transition-all duration-300 hover:-translate-y-1"
                        >
                          Show {Math.min(50, sortedAndFilteredPlayers.length)} Players
                        </button>
                      )}
                    </div>
                  )}

                  {remaining === 0 && sortedAndFilteredPlayers.length > PAGE_SIZE && (
                    <div className="pt-5 text-center">
                      <p className="text-xs font-semibold text-[var(--fcl-muted)]">
                        ✓ All {sortedAndFilteredPlayers.length} players loaded
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>



            <div className="pt-1 text-center">
              <p className="text-[10px] leading-relaxed text-[var(--fcl-muted)] sm:text-xs">
                🏏 FCL Official Rankings • Based on Tournament Statistics & MVP Points
              </p>
              <p className="mt-1 text-[10px] text-[var(--fcl-muted)]">Tap any player to view their complete profile.</p>
            </div>
          </div>
        </section>
      </main>


      {/* =================================================
          CENTRALIZED PLAYER CARD MODAL
      ================================================= */}

      <PlayerCardModal
        selectedPlayer={selectedPlayer}
        onClose={closePlayer}
        tournamentsData={tournamentsData}
        allPlayers={players}
      />
    </div>
  );
}

/* =========================================================
   FCL PREMIUM CSS
   DARK / LIGHT VARIABLE SYSTEM
========================================================= */

const RANKINGS_STYLES = `

/* =========================================================
   THEME VARIABLES
========================================================= */

.fcl-rankings {
  --fcl-primary: #1877F2;
  --fcl-gold: #f59e0b;
  --fcl-green: #22c55e;
  --fcl-purple: #a855f7;
  --fcl-pink: #ec4899;
  --fcl-cyan: #22d3ee;

  --fcl-bg: #020617;
  --fcl-card: #0f172a;
  --fcl-card-secondary: #0b1220;
  --fcl-surface: #070d19;

  --fcl-text: #ffffff;
  --fcl-secondary-text: #cbd5e1;
  --fcl-muted: #94a3b8;

  --fcl-border: #172033;
  --fcl-border-hover: #1877F2;

  --fcl-input: #0b1220;
  --fcl-progress-bg: #020617;

  --fcl-filter-bg: rgba(2, 6, 23, 0.94);

  background: var(--fcl-bg);
  color: var(--fcl-text);

  color-scheme: dark;

  transition:
    background-color .3s ease,
    color .3s ease;
}

.fcl-rankings[data-fcl-theme="light"] {
  --fcl-bg: #ffffff;
  --fcl-card: #f8fafc;
  --fcl-card-secondary: #f1f5f9;
  --fcl-surface: #f1f5f9;

  --fcl-text: #0f172a;
  --fcl-secondary-text: #475569;
  --fcl-muted: #64748b;

  --fcl-border: #e2e8f0;
  --fcl-border-hover: #1877F2;

  --fcl-input: #f8fafc;
  --fcl-progress-bg: #e2e8f0;

  --fcl-filter-bg: rgba(255, 255, 255, 0.94);

  color-scheme: light;
}

/* =========================================================
   KEYFRAMES
========================================================= */

@keyframes fclRankReveal {
  from {
    opacity: 0;
    transform: translateY(24px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fclRankFloat {
  0%, 100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-7px);
  }
}

@keyframes fclRankGlow {
  0%, 100% {
    box-shadow:
      0 0 25px rgba(245, 158, 11, .16),
      0 15px 45px rgba(0, 0, 0, .13);
  }

  50% {
    box-shadow:
      0 0 55px rgba(245, 158, 11, .32),
      0 20px 55px rgba(0, 0, 0, .18);
  }
}

@keyframes fclRankShine {
  0% {
    transform: translateX(-180%) skewX(-18deg);
  }

  55%, 100% {
    transform: translateX(330%) skewX(-18deg);
  }
}

@keyframes fclRankBar {
  from {
    transform: scaleX(0);
  }

  to {
    transform: scaleX(1);
  }
}

@keyframes fclRankPulse {
  0%, 100% {
    opacity: 1;
  }

  50% {
    opacity: .45;
  }
}

@keyframes fclRankSkeleton {
  0% {
    background-position: 200% 0;
  }

  100% {
    background-position: -200% 0;
  }
}

@keyframes fclRankOrb {
  0%, 100% {
    transform: translateY(0) scale(1);
  }

  50% {
    transform: translateY(-22px) scale(1.08);
  }
}

/* =========================================================
   GENERAL ANIMATIONS
========================================================= */

.fcl-reveal {
  animation: fclRankReveal .7s
    cubic-bezier(.2,.8,.2,1) both;
}

.fcl-row {
  animation: fclRankReveal .45s ease both;
}

.fcl-podium-wrap {
  animation: fclRankReveal .7s
    cubic-bezier(.2,.8,.2,1) both;
}

.fcl-crown {
  animation: fclRankFloat 3s ease-in-out infinite;
}

.fcl-rating-bar {
  background:
    linear-gradient(
      90deg,
      #d97706,
      #f59e0b,
      #fbbf24
    );

  transform-origin: left;

  animation: fclRankBar 1.1s
    cubic-bezier(.2,.8,.2,1) both;
}

.fcl-live-dot {
  background: #f59e0b;

  box-shadow:
    0 0 12px rgba(245,158,11,.8);

  animation: fclRankPulse 1.6s infinite;
}

/* =========================================================
   BACKGROUND
========================================================= */

.fcl-background {
  z-index: 0;
}

.fcl-grid {
  opacity: .24;

  background-image:
    linear-gradient(
      rgba(24,119,242,.08) 1px,
      transparent 1px
    ),
    linear-gradient(
      90deg,
      rgba(24,119,242,.08) 1px,
      transparent 1px
    );

  background-size: 48px 48px;

  mask-image:
    linear-gradient(
      to bottom,
      black,
      transparent 85%
    );
}

.fcl-rankings[data-fcl-theme="light"] .fcl-grid {
  opacity: .38;
}

.fcl-orb {
  filter: blur(110px);
  opacity: .75;
  animation: fclRankOrb 11s ease-in-out infinite;
}

.fcl-orb-blue {
  background: rgba(24,119,242,.13);
}

.fcl-orb-gold {
  background: rgba(245,158,11,.08);
  animation-delay: -3s;
}

.fcl-orb-purple {
  background: rgba(168,85,247,.07);
  animation-delay: -6s;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-orb {
  opacity: .4;
}

/* =========================================================
   HEADER
========================================================= */

.fcl-eyebrow {
  color: #60a5fa;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-eyebrow {
  color: #1877F2;
}

.fcl-live-badge {
  color: #fbbf24;
  background: rgba(245,158,11,.1);
  border: 1px solid rgba(245,158,11,.24);
}

.fcl-rankings[data-fcl-theme="light"] .fcl-live-badge {
  color: #b45309;
  background: #fffbeb;
}

.fcl-hall-button {
  color: #fbbf24;

  background:
    linear-gradient(
      120deg,
      rgba(245,158,11,.16),
      rgba(245,158,11,.06)
    );

  border: 1px solid rgba(245,158,11,.4);

  box-shadow:
    0 8px 25px rgba(245,158,11,.1);
}

.fcl-hall-button:hover {
  border-color: #f59e0b;

  box-shadow:
    0 12px 30px rgba(245,158,11,.2);
}

.fcl-rankings[data-fcl-theme="light"] .fcl-hall-button {
  color: #92400e;
  background: #fffbeb;
}

.fcl-main-title {
  color: var(--fcl-text);
}

.fcl-gradient-text {
  background:
    linear-gradient(
      100deg,
      #1877F2 5%,
      #60a5fa 48%,
      #22d3ee 100%
    );

  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.fcl-description {
  color: var(--fcl-muted);
}

.fcl-search-input {
  color: var(--fcl-text);
  background: var(--fcl-input);

  border: 1px solid var(--fcl-border);

  box-shadow:
    0 5px 20px rgba(0,0,0,.04);
}

.fcl-search-input::placeholder {
  color: var(--fcl-muted);
}

.fcl-search-input:focus {
  border-color: #1877F2;

  box-shadow:
    0 0 0 3px rgba(24,119,242,.13),
    0 8px 25px rgba(24,119,242,.07);
}

.fcl-formula-button {
  color: #fbbf24;

  background: rgba(245,158,11,.1);

  border: 1px solid rgba(245,158,11,.3);
}

.fcl-formula-button:hover {
  color: #020617;
  background: #f59e0b;
  border-color: #f59e0b;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-formula-button {
  color: #92400e;
  background: #fffbeb;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-formula-button:hover {
  color: #020617;
  background: #f59e0b;
}

/* =========================================================
   SUMMARY CARDS
========================================================= */

.fcl-summary-card {
  background: var(--fcl-card);
  border: 1px solid var(--fcl-border);

  box-shadow:
    0 10px 35px rgba(0,0,0,.05);

  transition:
    transform .3s ease,
    border-color .3s ease,
    box-shadow .3s ease;
}

.fcl-summary-card:hover {
  transform: translateY(-5px);

  box-shadow:
    0 15px 40px rgba(24,119,242,.09);
}

.fcl-summary-blue:hover {
  border-color: rgba(24,119,242,.45);
}

.fcl-summary-green:hover {
  border-color: rgba(34,197,94,.45);
}

.fcl-summary-gold:hover {
  border-color: rgba(245,158,11,.45);
}

.fcl-summary-purple:hover {
  border-color: rgba(168,85,247,.45);
}

.fcl-summary-label {
  color: var(--fcl-muted);
}

.fcl-summary-icon {
  background: var(--fcl-card-secondary);
  border: 1px solid var(--fcl-border);
}

/* =========================================================
   FORMULA PANEL
========================================================= */

.fcl-formula-panel {
  background:
    linear-gradient(
      120deg,
      rgba(245,158,11,.09),
      var(--fcl-card),
      rgba(24,119,242,.04)
    );

  border: 1px solid rgba(245,158,11,.25);

  box-shadow:
    0 15px 40px rgba(0,0,0,.05);
}

.fcl-formula-stat {
  background: var(--fcl-card-secondary);
  border: 1px solid var(--fcl-border);
}

/* =========================================================
   PODIUM
========================================================= */

.fcl-podium-card {
  min-height: 100%;

  border: 2px solid transparent;

  box-shadow:
    0 15px 45px rgba(0,0,0,.13);
}

.fcl-podium-gold {
  border-color: rgba(245,158,11,.65);

  background:
    radial-gradient(
      ellipse at 50% 0%,
      rgba(245,158,11,.2),
      transparent 60%
    ),
    linear-gradient(
      180deg,
      #221707,
      #100d09 65%,
      #080808
    );
}

.fcl-podium-silver {
  border-color: rgba(148,163,184,.5);

  background:
    radial-gradient(
      ellipse at 50% 0%,
      rgba(148,163,184,.15),
      transparent 60%
    ),
    linear-gradient(
      180deg,
      #1b2534,
      #0c1420 65%,
      #080c12
    );
}

.fcl-podium-bronze {
  border-color: rgba(217,119,6,.5);

  background:
    radial-gradient(
      ellipse at 50% 0%,
      rgba(217,119,6,.17),
      transparent 60%
    ),
    linear-gradient(
      180deg,
      #241606,
      #140d07 65%,
      #090808
    );
}

.fcl-podium-champion {
  animation:
    fclRankGlow 4s ease-in-out infinite;
}

.fcl-podium-orb {
  background: rgba(245,158,11,.13);
}

.fcl-podium-silver .fcl-podium-orb {
  background: rgba(148,163,184,.1);
}

.fcl-podium-bronze .fcl-podium-orb {
  background: rgba(217,119,6,.1);
}

.fcl-podium-avatar {
  border: 3px solid;

  background: #020617;

  transition:
    transform .4s ease,
    box-shadow .4s ease;
}

.fcl-podium-card:hover .fcl-podium-avatar {
  transform: scale(1.07);
}

.fcl-podium-name {
  color: #ffffff;

  transition: color .3s ease;
}

.fcl-podium-card:hover .fcl-podium-name {
  color: #60a5fa;
}

.fcl-podium-points {
  background: rgba(0,0,0,.3);

  border: 1px solid rgba(255,255,255,.09);
}

.fcl-podium-card .fcl-mini-stat {
  background: rgba(0,0,0,.24);

  border: 1px solid rgba(255,255,255,.06);
}

.fcl-podium-shine::after {
  content: "";

  position: absolute;

  top: -20%;
  bottom: -20%;
  left: -60%;

  width: 45%;

  background:
    linear-gradient(
      90deg,
      transparent,
      rgba(255,255,255,.12),
      transparent
    );

  animation:
    fclRankShine 5s ease-in-out infinite;
}

.fcl-gold-dot {
  background: #f59e0b;

  box-shadow:
    0 0 14px rgba(245,158,11,.65);
}

.fcl-gold-text {
  color: #f59e0b;
}

.fcl-season-badge {
  color: #f59e0b;

  background: rgba(245,158,11,.08);
  border: 1px solid rgba(245,158,11,.25);
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-gold {
  background:
    radial-gradient(
      ellipse at 50% 0%,
      rgba(245,158,11,.18),
      transparent 65%
    ),
    linear-gradient(
      180deg,
      #fffaf0,
      #fff7e8,
      #ffffff
    );
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-silver {
  background:
    linear-gradient(
      180deg,
      #f1f5f9,
      #f8fafc,
      #ffffff
    );
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-bronze {
  background:
    linear-gradient(
      180deg,
      #fff5eb,
      #fffaf5,
      #ffffff
    );
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-name {
  color: #0f172a;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-points {
  background: rgba(255,255,255,.75);

  border-color: rgba(15,23,42,.08);
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-card .fcl-mini-stat {
  background: rgba(255,255,255,.75);
  border-color: rgba(15,23,42,.07);
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-gold .fcl-podium-points > p:nth-child(2) {
  color: #b45309 !important;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-silver .fcl-podium-points > p:nth-child(2) {
  color: #475569 !important;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-podium-bronze .fcl-podium-points > p:nth-child(2) {
  color: #b45309 !important;
}

/* =========================================================
   FILTERS
========================================================= */

.fcl-filter-sticky {
  background: var(--fcl-filter-bg);

  border: 1px solid var(--fcl-border);

  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);

  box-shadow:
    0 8px 30px rgba(0,0,0,.06);
}

.fcl-role-button {
  color: var(--fcl-secondary-text);

  background: var(--fcl-card);

  border: 1px solid var(--fcl-border);

  box-shadow:
    0 4px 14px rgba(0,0,0,.03);
}

.fcl-role-button:hover {
  color: var(--fcl-text);

  border-color: rgba(24,119,242,.55);

  background:
    linear-gradient(
      120deg,
      rgba(24,119,242,.1),
      var(--fcl-card)
    );
}

.fcl-role-active,
.fcl-role-active:hover {
  color: #ffffff !important;

  background:
    linear-gradient(
      135deg,
      #1877F2,
      #2563eb
    ) !important;

  border-color: #1877F2 !important;

  box-shadow:
    0 8px 22px rgba(24,119,242,.25);
}

.fcl-role-count {
  color: var(--fcl-muted);

  background: var(--fcl-card-secondary);

  border: 1px solid var(--fcl-border);
}

.fcl-role-active .fcl-role-count {
  color: #ffffff;

  background: rgba(255,255,255,.2);

  border-color: rgba(255,255,255,.2);
}

.fcl-results-badge {
  color: var(--fcl-secondary-text);

  background: var(--fcl-card);

  border: 1px solid var(--fcl-border);
}

.fcl-active-filter {
  color: #1877F2;

  background: rgba(24,119,242,.09);

  border: 1px solid rgba(24,119,242,.2);
}

/* =========================================================
   RANK BADGES
========================================================= */

.fcl-rank-badge {
  display: inline-flex;

  align-items: center;
  justify-content: center;

  flex-shrink: 0;

  border-radius: 11px;

  font-weight: 900;
}

.fcl-rank-gold {
  color: #020617;

  background:
    linear-gradient(
      135deg,
      #fde68a,
      #f59e0b,
      #d97706
    );

  box-shadow:
    0 5px 15px rgba(245,158,11,.2);
}

.fcl-rank-silver {
  color: #020617;

  background:
    linear-gradient(
      135deg,
      #f8fafc,
      #cbd5e1,
      #94a3b8
    );
}

.fcl-rank-bronze {
  color: #ffffff;

  background:
    linear-gradient(
      135deg,
      #f59e0b,
      #b45309,
      #92400e
    );
}

.fcl-rank-normal {
  color: var(--fcl-muted);

  background: var(--fcl-card-secondary);

  border: 1px solid var(--fcl-border);
}

/* =========================================================
   PLAYER CARDS
========================================================= */

.fcl-player-mobile {
  background: var(--fcl-card);

  border: 1px solid var(--fcl-border);

  box-shadow:
    0 5px 20px rgba(0,0,0,.035);
}

.fcl-player-mobile:hover {
  border-color: rgba(24,119,242,.45);

  background:
    linear-gradient(
      120deg,
      rgba(24,119,242,.07),
      var(--fcl-card)
    );

  transform: translateY(-2px);

  box-shadow:
    0 10px 28px rgba(24,119,242,.08);
}

.fcl-player-mobile:active {
  transform: scale(.99);
}

.fcl-player-avatar {
  background: var(--fcl-card-secondary);

  border: 1px solid var(--fcl-border);

  transition:
    border-color .3s ease,
    transform .3s ease;
}

.group:hover .fcl-player-avatar {
  border-color: rgba(24,119,242,.55);
  transform: scale(1.04);
}

.fcl-player-name {
  color: var(--fcl-text);

  transition: color .3s ease;
}

.group:hover .fcl-player-name {
  color: #1877F2;
}

.fcl-role-chip {
  color: var(--fcl-muted);

  background: var(--fcl-card-secondary);

  border: 1px solid var(--fcl-border);
}

.fcl-mini-stat {
  background: var(--fcl-card-secondary);

  border: 1px solid var(--fcl-border);
}

/* =========================================================
   DESKTOP TABLE
========================================================= */

.fcl-table-wrapper {
  background: var(--fcl-card);

  border: 1px solid var(--fcl-border);

  box-shadow:
    0 15px 50px rgba(0,0,0,.07);
}

.fcl-table-head {
  color: var(--fcl-muted);

  background: var(--fcl-surface);

  border-bottom: 1px solid var(--fcl-border);
}

.fcl-table-row {
  border-bottom: 1px solid var(--fcl-border);
}

.fcl-table-row:last-child {
  border-bottom: none;
}

.fcl-table-row:hover {
  background: rgba(24,119,242,.075);
}

/* =========================================================
   LOAD MORE
========================================================= */

.fcl-load-more {
  color: #60a5fa;

  background:
    linear-gradient(
      120deg,
      rgba(24,119,242,.12),
      rgba(24,119,242,.04)
    );

  border: 1px solid rgba(24,119,242,.35);

  box-shadow:
    0 8px 25px rgba(24,119,242,.06);
}

.fcl-load-more:hover {
  color: #ffffff;

  background: #1877F2;

  border-color: #1877F2;

  box-shadow:
    0 12px 30px rgba(24,119,242,.22);
}

.fcl-rankings[data-fcl-theme="light"] .fcl-load-more {
  color: #1877F2;
}

.fcl-rankings[data-fcl-theme="light"] .fcl-load-more:hover {
  color: #ffffff;
}

/* =========================================================
   COMPARISON BANNER
========================================================= */

.fcl-compare-banner {
  background:
    linear-gradient(
      120deg,
      rgba(24,119,242,.1),
      var(--fcl-card),
      rgba(168,85,247,.06)
    );

  border: 1px solid rgba(24,119,242,.22);

  box-shadow:
    0 15px 45px rgba(24,119,242,.06);
}

.fcl-compare-glow {
  background: rgba(24,119,242,.15);
  filter: blur(65px);
}

.fcl-compare-icon {
  background: rgba(24,119,242,.13);

  border: 1px solid rgba(24,119,242,.2);
}

.fcl-compare-button {
  color: #ffffff;

  background:
    linear-gradient(
      135deg,
      #1877F2,
      #2563eb
    );

  box-shadow:
    0 8px 24px rgba(24,119,242,.22);
}

.fcl-compare-button:hover {
  box-shadow:
    0 14px 30px rgba(24,119,242,.32);
}

/* =========================================================
   SKELETON
========================================================= */

.fcl-skeleton-card {
  background: var(--fcl-card);
  border: 1px solid var(--fcl-border);
}

.fcl-skeleton {
  background:
    linear-gradient(
      90deg,
      var(--fcl-card-secondary) 20%,
      var(--fcl-border) 50%,
      var(--fcl-card-secondary) 80%
    );

  background-size: 200% 100%;

  animation:
    fclRankSkeleton 1.5s linear infinite;
}

/* =========================================================
   EMPTY / ERROR STATES
========================================================= */

.fcl-empty-state {
  background: var(--fcl-card);

  border: 1px solid var(--fcl-border);

  box-shadow:
    0 10px 35px rgba(0,0,0,.04);
}

/* =========================================================
   MOBILE OPTIMIZATION
========================================================= */

@media (max-width: 639px) {

  .fcl-podium-grid {
    gap: 7px;
  }

  .fcl-podium-card {
    border-radius: 18px;
  }

  .fcl-podium-first .fcl-podium-card {
    padding-top: 23px;
    padding-bottom: 18px;
  }

  .fcl-podium-name {
    overflow-wrap: anywhere;
  }

  .fcl-podium-points {
    padding-top: 12px;
    padding-bottom: 12px;
  }

  .fcl-podium-card .fcl-mini-stat {
    padding-left: 1px;
    padding-right: 1px;
  }

  .fcl-filter-sticky {
    border-left: none;
    border-right: none;
    border-radius: 0;
  }

  .fcl-role-button {
    min-height: 60px;
  }

  .fcl-role-all {
    min-height: 48px;
  }

  .fcl-player-mobile {
    border-radius: 18px;
  }
}

@media (max-width: 370px) {

  .fcl-podium-card {
    padding-left: 4px;
    padding-right: 4px;
  }

  .fcl-podium-name {
    font-size: 10px;
  }

  .fcl-podium-points p:nth-child(2) {
    font-size: 14px;
  }

  .fcl-role-button {
    padding-left: 3px;
    padding-right: 3px;
  }
}

/* =========================================================
   REDUCED MOTION
========================================================= */

@media (prefers-reduced-motion: reduce) {

  .fcl-reveal,
  .fcl-row,
  .fcl-podium-wrap,
  .fcl-crown,
  .fcl-rating-bar,
  .fcl-live-dot,
  .fcl-orb,
  .fcl-skeleton,
  .fcl-podium-champion {
    animation: none !important;
  }

  .fcl-podium-shine::after {
    animation: none !important;
    display: none;
  }

  .fcl-rankings *,
  .fcl-rankings *::before,
  .fcl-rankings *::after {
    scroll-behavior: auto !important;
    transition-duration: .01ms !important;
  }
}


/* Explicit responsive layout: independent of Tailwind arbitrary grid utilities. */
.fcl-rankings .fcl-page-content {padding-top:calc(var(--fcl-navbar-height,56px) + 16px);}
.fcl-rankings .fcl-dashboard-layout {display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;}
.fcl-rankings .fcl-dashboard-layout > * {min-width:0;}
.fcl-rankings .fcl-sidebar-panel {position:relative;align-self:start;}
.fcl-rankings .fcl-dashboard-table {display:none;}
.fcl-rankings .fcl-dashboard-cards {display:block;}
.fcl-rankings .fcl-stage-image {height:100vh; background:url('/fcl-header-stadium.webp') center 42% / cover no-repeat;opacity:.88;}
.fcl-rankings .fcl-stage-shade {height:110vh;background:linear-gradient(180deg,rgba(2,6,23,.25),rgba(2,6,23,.48) 35%,var(--fcl-bg) 100%);}
.fcl-rankings .fcl-hero-panel,.fcl-rankings .fcl-sidebar-panel,.fcl-rankings .fcl-board-panel,.fcl-rankings .fcl-elite-shell {background:linear-gradient(160deg,rgba(14,28,64,.78),rgba(6,14,36,.84));border:1px solid rgba(70,120,255,.28);box-shadow:0 20px 60px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06);backdrop-filter:blur(14px);}
.fcl-rankings .fcl-green-text {background:linear-gradient(90deg,#22c55e,#a3e635,#22c55e);background-size:200% auto;background-clip:text;-webkit-background-clip:text;color:transparent;animation:fclGreenShine 5s linear infinite;}
@keyframes fclGreenShine {to{background-position:200% center;}}
.fcl-rankings .fcl-side-button {color:#cbd5e1;background:transparent;border:1px solid transparent;min-height:42px; padding:9px 10px; font-size:13px;}
.fcl-rankings .fcl-side-button:hover {background:rgba(255,255,255,.07);color:white;}
.fcl-rankings .fcl-side-button.fcl-side-button-active {background:linear-gradient(90deg,#1877f2,#2f6bff);color:white;box-shadow:0 8px 22px rgba(24,119,242,.45);}
.fcl-rankings .fcl-side-count {background:rgba(255,255,255,.1);color:inherit;}
.fcl-rankings .fcl-side-button-active .fcl-side-count {background:rgba(2,6,23,.55);}
.fcl-rankings .fcl-reset-button {background:linear-gradient(90deg,#16a34a,#22c55e,#4ade80);box-shadow:0 8px 24px rgba(34,197,94,.25);}
.fcl-rankings .fcl-sidebar-input {background:rgba(255,255,255,.05);border:1px solid rgba(120,150,255,.25);}
.fcl-rankings .fcl-sidebar-input:focus {border-color:#22c55e;}
.fcl-rankings .fcl-summary-card {--tile:#1877f2;background:linear-gradient(150deg,color-mix(in srgb,var(--tile) 20%,#07122b),rgba(6,12,30,.88));border:1px solid color-mix(in srgb,var(--tile) 40%,transparent);}
.fcl-rankings .fcl-summary-green {--tile:#22c55e;}.fcl-rankings .fcl-summary-gold {--tile:#f59e0b;}.fcl-rankings .fcl-summary-purple {--tile:#a855f7;}
.fcl-rankings .fcl-elite-panel {min-width:0;border:1px solid rgba(245,158,11,.25);background:rgba(2,6,23,.25);}
.fcl-rankings .fcl-podium-avatar {max-width:100%;aspect-ratio:1;}
.fcl-rankings .fcl-podium-wrap {min-width:0;}
.fcl-rankings .fcl-podium-card {padding-left:6px;padding-right:6px;}
.fcl-rankings .fcl-podium-points p:nth-child(2) {font-size:clamp(13px,2.1vw,32px);}
.fcl-rankings[data-fcl-theme="light"] .fcl-hero-panel,.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel,.fcl-rankings[data-fcl-theme="light"] .fcl-board-panel,.fcl-rankings[data-fcl-theme="light"] .fcl-elite-shell {background:linear-gradient(160deg,rgba(255,255,255,.95),rgba(241,245,249,.96));border-color:#cbd5e1;}
.fcl-rankings[data-fcl-theme="light"] .fcl-stage-shade {background:linear-gradient(180deg,rgba(255,255,255,.3),#fff);}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .text-white,.fcl-rankings[data-fcl-theme="light"] .fcl-board-panel .text-white,.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .text-white\/95 {color:#0f172a;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button {color:#334155;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button-active,.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button-active span {color:white;}
.fcl-rankings[data-fcl-theme="light"] .fcl-summary-card {background:color-mix(in srgb,var(--tile) 8%,white);}
.fcl-rankings[data-fcl-theme="light"] .fcl-summary-card p:nth-child(2) {color:#0f172a!important;}
@media(min-width:900px){.fcl-rankings .fcl-dashboard-layout {grid-template-columns:260px minmax(0,1fr)!important;}.fcl-rankings .fcl-sidebar-panel {position:sticky;top:calc(var(--fcl-navbar-height,56px) + 12px);}}
@media(min-width:1250px){.fcl-rankings .fcl-dashboard-table {display:block;}.fcl-rankings .fcl-dashboard-cards {display:none;}.fcl-rankings .fcl-table-head,.fcl-rankings .fcl-table-row {grid-template-columns:40px minmax(125px,2fr) minmax(90px,1.3fr) repeat(5,minmax(38px,.55fr)) minmax(85px,1fr);gap:7px;padding-left:10px;padding-right:10px;}}
@media(max-width:899px){.fcl-rankings .fcl-sidebar-panel .space-y-2 {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;}.fcl-rankings .fcl-sidebar-panel .space-y-2 > button {margin:0;}.fcl-rankings .fcl-sidebar-panel .space-y-2 > button:first-child {grid-column:1/-1;}}
@media(max-width:639px){.fcl-rankings .fcl-podium-avatar {width:clamp(48px,15vw,80px);height:auto;}.fcl-rankings .fcl-podium-first .fcl-podium-avatar {width:clamp(58px,19vw,96px);}.fcl-rankings .fcl-podium-card .fcl-mini-stat {padding:5px 0;}.fcl-rankings .fcl-podium-card .fcl-mini-stat p {font-size:8px;}}
@media(prefers-reduced-motion:reduce){.fcl-rankings .fcl-green-text{animation:none;}}

/* Compact upper dashboard — scoped independently of the existing sidebar. */
.fcl-rankings .fcl-compact-header{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:center;margin-bottom:12px;}
.fcl-compact-brand{display:flex;align-items:center;gap:12px;min-width:0;}
.fcl-compact-emblem{display:grid;place-items:center;flex:none;width:58px;height:58px;border-radius:50%;font-size:27px;border:1px solid #22c55e88;background:#0b382b;box-shadow:0 0 25px #22c55e33;}
.fcl-compact-brand-copy{min-width:0;}.fcl-compact-brand h1{font-size:clamp(25px,3vw,40px);font-weight:900;line-height:1.1;letter-spacing:-.04em;margin:0;}.fcl-compact-brand p{font-size:12px;color:var(--fcl-muted);margin:4px 0 6px;}
.fcl-compact-actions{display:flex;gap:6px;flex-wrap:wrap;}.fcl-compact-actions a,.fcl-compact-actions button{padding:5px 9px;border-radius:8px;font-size:10px;font-weight:800;white-space:nowrap;}
.fcl-compact-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;min-width:0;}.fcl-rankings .fcl-compact-stats .fcl-summary-card{padding:10px 11px;min-width:0;border-radius:14px;}.fcl-compact-stats .fcl-summary-card>div:first-child{align-items:center;gap:4px;}.fcl-compact-stats .fcl-summary-label{font-size:9px;letter-spacing:.02em;white-space:normal;}.fcl-compact-stats .fcl-summary-card p:nth-child(2){font-size:clamp(17px,2vw,27px);line-height:1.1;margin-top:4px;white-space:nowrap;}.fcl-compact-stats .fcl-summary-icon{width:32px;height:32px;font-size:16px;}
.fcl-rankings .fcl-compact-elite{padding:10px 12px 12px;margin-bottom:12px;border-radius:18px;}.fcl-compact-elite-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;}.fcl-compact-elite-head h2{font-size:17px;font-weight:900;color:var(--fcl-text);margin:0;}.fcl-compact-elite-head h2 span{color:#f59e0b;}.fcl-elite-tag{font-size:9px;font-weight:800;letter-spacing:.06em;color:#f59e0b;white-space:nowrap;}
.fcl-portrait-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;}.fcl-portrait-card{display:grid;grid-template-columns:minmax(0,42%) minmax(0,1fr);align-items:stretch;gap:10px;position:relative;overflow:hidden;min-width:0;padding:9px;text-align:left;border-radius:15px;border:1px solid color-mix(in srgb,var(--portrait-accent) 55%,transparent);background:radial-gradient(ellipse at 0 0,color-mix(in srgb,var(--portrait-accent) 20%,transparent),transparent 75%),linear-gradient(145deg,#10213d,#080f20);color:#fff;box-shadow:0 5px 18px #0003;transition:border-color .2s,box-shadow .2s;}.fcl-portrait-card:hover,.fcl-portrait-card:focus-visible{border-color:var(--portrait-accent);box-shadow:0 0 20px color-mix(in srgb,var(--portrait-accent) 30%,transparent);outline:none;}
.fcl-portrait-visual{position:relative;min-width:0;min-height:140px;aspect-ratio: .84;overflow:hidden;border-radius:11px;border:1px solid var(--portrait-accent);background:#0c1930;}.fcl-portrait-visual img{display:block;width:100%;height:100%;position:absolute;inset:0;object-fit:cover;object-position:center top;}.fcl-portrait-rank{position:absolute;left:6px;top:6px;background:var(--portrait-accent);color:#071221;font-size:13px;font-weight:900;padding:3px 7px;border-radius:7px;}
.fcl-portrait-details{display:flex;flex-direction:column;justify-content:center;min-width:0;gap:3px;}.fcl-portrait-kicker{color:var(--portrait-accent);font-size:10px;font-weight:900;letter-spacing:.03em;}.fcl-portrait-details h3{font-size:clamp(13px,1.3vw,19px);font-weight:900;line-height:1.15;overflow-wrap:anywhere;margin:0;}.fcl-portrait-role,.fcl-portrait-nick{font-size:10px;color:#cbd5e1;line-height:1.25;overflow-wrap:anywhere;margin:0;}.fcl-portrait-rating{display:flex;align-items:baseline;gap:4px;flex-wrap:wrap;margin-top:3px;color:var(--portrait-accent);}.fcl-portrait-rating strong{font-size:clamp(19px,2.1vw,29px);font-weight:900;line-height:1.1;}.fcl-portrait-rating span{font-size:9px;color:#cbd5e1;font-weight:800;}.fcl-portrait-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin-top:4px;}.fcl-portrait-stats>span{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:5px 1px;border-radius:6px;background:#ffffff09;border:1px solid #ffffff12;}.fcl-portrait-stats b{font-size:clamp(9px,1vw,13px);color:#4ade80;font-weight:900;}.fcl-portrait-stats>span:nth-child(2) b{color:#fbbf24;}.fcl-portrait-stats>span:nth-child(3) b{color:#67e8f9;}.fcl-portrait-stats small{font-size:8px;color:#cbd5e1;font-weight:700;}.fcl-portrait-loading{height:170px;border-radius:12px;}
@media(min-width:1050px){.fcl-rankings .fcl-compact-header{grid-template-columns:minmax(300px,.8fr) minmax(0,1.2fr);gap:16px;}}
@media(max-width:1050px){.fcl-portrait-card{grid-template-columns:minmax(0,1fr);gap:6px;}.fcl-portrait-visual{aspect-ratio:1.2;min-height:0;}.fcl-portrait-details{gap:3px;}.fcl-portrait-rating strong{font-size:20px;}}
@media(max-width:550px){.fcl-compact-stats{grid-template-columns:repeat(2,minmax(0,1fr));}.fcl-compact-emblem{width:42px;height:42px;font-size:21px;}.fcl-rankings .fcl-compact-elite{padding:8px;}.fcl-portrait-grid{gap:5px;}.fcl-portrait-card{padding:5px;border-radius:10px;}.fcl-portrait-visual{aspect-ratio: .95;border-radius:7px;}.fcl-portrait-details h3{font-size:12px;}.fcl-portrait-role,.fcl-portrait-nick,.fcl-portrait-kicker{font-size:9px;}.fcl-portrait-rating strong{font-size:17px;}.fcl-portrait-rating span{font-size:8px;}.fcl-portrait-stats small{font-size:7px;}.fcl-portrait-stats b{font-size:9px;}.fcl-compact-elite-head h2{font-size:14px;}.fcl-elite-tag{font-size:8px;}}

/* Phone-only density refinement. Desktop rules and all data handlers untouched. */
@media (max-width: 767px) {
  .fcl-rankings {padding-bottom:32px;}
  .fcl-rankings .fcl-page-content {padding:calc(var(--fcl-navbar-height,56px) + 8px) 9px 24px;}
  .fcl-rankings .fcl-stage-image {height: min(78svh,620px);background-size:auto 100%;background-position:center center;transform:none;opacity:.94;}
  .fcl-rankings .fcl-stage-shade {height:min(85svh,680px);background:linear-gradient(180deg,rgba(2,6,23,.16),rgba(2,6,23,.44) 50%,var(--fcl-bg) 100%);}
  .fcl-rankings[data-fcl-theme="light"] .fcl-stage-shade {background:linear-gradient(180deg,#ffffff44,#ffffff88 50%,#fff);}
  .fcl-rankings .fcl-compact-header {gap:8px;margin-bottom:8px;}
  .fcl-rankings .fcl-compact-brand {gap:8px;align-items:center;}
  .fcl-rankings .fcl-compact-emblem {width:38px;height:38px;font-size:20px;}
  .fcl-rankings .fcl-compact-brand h1 {font-size:clamp(22px,6.3vw,30px);line-height:1.12;}
  .fcl-rankings .fcl-compact-brand p {font-size:10px;line-height:1.3;margin:3px 0 4px;}
  .fcl-rankings .fcl-compact-actions {gap:5px;}
  .fcl-rankings .fcl-compact-actions a,.fcl-rankings .fcl-compact-actions button {font-size:10px;min-height:30px;padding:4px 7px;border-radius:7px;white-space:normal;line-height:1.2;}
  .fcl-rankings .fcl-compact-stats {grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}
  .fcl-rankings .fcl-compact-stats .fcl-summary-card {padding:6px 8px;min-height:48px;border-radius:11px;}
  .fcl-rankings .fcl-compact-stats .fcl-summary-card>div:first-child {gap:5px;}
  .fcl-rankings .fcl-compact-stats .fcl-summary-label {font-size:9px;line-height:1.15;letter-spacing:0;}
  .fcl-rankings .fcl-compact-stats .fcl-summary-card p:nth-child(2) {font-size:clamp(18px,5vw,24px);margin-top:2px;line-height:1.1;}
  .fcl-rankings .fcl-compact-stats .fcl-summary-icon {width:26px;height:26px;font-size:14px;border-radius:8px;}
  .fcl-rankings .fcl-compact-elite {padding:7px;margin-bottom:8px;border-radius:14px;}
  .fcl-rankings .fcl-compact-elite-head {gap:4px;margin-bottom:6px;}
  .fcl-rankings .fcl-compact-elite-head h2 {font-size:13px;line-height:1.2;}
  .fcl-rankings .fcl-elite-tag {font-size:8px;letter-spacing:0;}
  .fcl-rankings .fcl-portrait-grid {gap:5px;}
  .fcl-rankings .fcl-portrait-card {padding:4px;gap:4px;border-radius:10px;grid-template-columns:minmax(0,1fr);align-content:start;}
  .fcl-rankings .fcl-portrait-visual {aspect-ratio:1.25;min-height:0;border-radius:7px;}
  .fcl-rankings .fcl-portrait-rank {font-size:10px;left:3px;top:3px;padding:2px 5px;border-radius:5px;}
  .fcl-rankings .fcl-portrait-details {gap:2px;justify-content:start;}
  .fcl-rankings .fcl-portrait-details h3 {font-size:11px;line-height:1.2;}
  .fcl-rankings .fcl-portrait-kicker,.fcl-rankings .fcl-portrait-role,.fcl-rankings .fcl-portrait-nick {font-size:9px;line-height:1.2;}
  .fcl-rankings .fcl-portrait-rating {gap:2px;margin-top:2px;}
  .fcl-rankings .fcl-portrait-rating strong {font-size:clamp(15px,4.2vw,22px);}
  .fcl-rankings .fcl-portrait-rating span {font-size:8px;}
  .fcl-rankings .fcl-portrait-stats {gap:2px;margin-top:2px;}
  .fcl-rankings .fcl-portrait-stats>span {padding:3px 0;border-radius:4px;}
  .fcl-rankings .fcl-portrait-stats b {font-size:9px;}
  .fcl-rankings .fcl-portrait-stats small {font-size:7px;}
  .fcl-rankings .fcl-portrait-loading {height:145px;}
  .fcl-rankings .fcl-dashboard-layout {gap:8px;}
  .fcl-rankings .fcl-sidebar-panel {padding:9px;border-radius:14px;}
  .fcl-rankings .fcl-sidebar-panel>div:first-child {gap:7px;}
  .fcl-rankings .fcl-sidebar-icon {width:28px;height:28px;font-size:15px;border-radius:8px;}
  .fcl-rankings .fcl-sidebar-panel h3 {font-size:15px;line-height:1.2;}
  .fcl-rankings .fcl-sidebar-panel>div:first-child p {display:none;}
  .fcl-rankings .fcl-sidebar-panel>div:nth-child(2),.fcl-rankings .fcl-sidebar-panel>div:nth-child(3) {margin-top:7px;padding:0;border:0;background:none;border-radius:0;}
  .fcl-rankings .fcl-sidebar-panel>div:nth-child(2)>div:first-child {display:none;}
  .fcl-rankings .fcl-sidebar-panel .space-y-2 {gap:3px;grid-template-columns:repeat(2,minmax(0,1fr));}
  .fcl-rankings .fcl-side-button {min-height:34px;padding:5px 6px;gap:5px;border-radius:8px;font-size:11px;line-height:1.2;}
  .fcl-rankings .fcl-side-button>span:first-child {font-size:14px;}
  .fcl-rankings .fcl-side-count {font-size:10px;padding:2px 5px;flex-shrink:0;}
  .fcl-rankings .fcl-sidebar-panel>div:nth-child(3) {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;border-top:1px solid var(--fcl-border);padding-top:7px;}
  .fcl-rankings .fcl-sidebar-panel>div:nth-child(3)>div:first-child {display:none;}
  .fcl-rankings .fcl-sidebar-panel>div:nth-child(3)>div.mt-3 {grid-column:1/-1;grid-row:2;margin:0;}
  .fcl-rankings .fcl-sidebar-input {height:36px;padding:5px 8px 5px 30px;font-size:12px;border-radius:9px;}
  .fcl-rankings .fcl-sidebar-panel .relative>span {left:9px;font-size:12px;}
  .fcl-rankings .fcl-reset-button {width:auto;min-height:36px;margin:0;padding:5px 8px;font-size:10px;border-radius:9px;white-space:nowrap;grid-column:2;grid-row:1;}
  .fcl-rankings .fcl-board-panel {padding:9px;border-radius:14px;}
  .fcl-rankings .fcl-board-panel>div:first-child {gap:6px;margin-bottom:9px;align-items:center;}
  .fcl-rankings .fcl-board-panel>div:first-child h2 {font-size:17px;line-height:1.2;margin-top:3px;}
  .fcl-rankings .fcl-board-panel>div:first-child h2 span {font-size:11px;}
  .fcl-rankings .fcl-board-panel>div:first-child>div:first-child>p {display:none;}
  .fcl-rankings .fcl-results-badge {padding:4px 6px;font-size:10px;border-radius:7px;}
  .fcl-rankings .fcl-dashboard-cards {display:grid;grid-template-columns:minmax(0,1fr);gap:6px;}
  .fcl-rankings .fcl-dashboard-cards>div {margin:0;}
  .fcl-rankings .fcl-player-mobile {padding:7px;border-radius:11px;}
  .fcl-rankings .fcl-player-mobile>div:first-child {gap:6px;}
  .fcl-rankings .fcl-player-mobile .fcl-rank-badge {width:25px;height:25px;font-size:10px;}
  .fcl-rankings .fcl-player-mobile .fcl-player-avatar {width:36px;height:36px;border-radius:9px;}
  .fcl-rankings .fcl-player-mobile .fcl-player-name {font-size:12px;line-height:1.2;}
  .fcl-rankings .fcl-player-mobile .fcl-role-chip {padding:2px 4px;font-size:9px;line-height:1.2;}
  .fcl-rankings .fcl-player-mobile>div:first-child>div:last-child>p:first-child {font-size:16px;}
  .fcl-rankings .fcl-player-mobile>div:nth-child(2) {margin-top:5px;gap:3px;}
  .fcl-rankings .fcl-player-mobile .fcl-mini-stat {padding:4px 1px;border-radius:6px;}
  .fcl-rankings .fcl-player-mobile .fcl-mini-stat p:first-child {font-size:11px;line-height:1.15;}
  .fcl-rankings .fcl-player-mobile .fcl-mini-stat p:last-child {font-size:8px;letter-spacing:0;margin-top:2px;}
  .fcl-rankings .fcl-player-mobile>div:last-child {margin-top:5px;height:3px;}
  .fcl-rankings .fcl-load-more {min-height:36px;padding:7px 12px;border-radius:9px;font-size:11px;gap:5px;}
  .fcl-rankings .fcl-compare-banner {padding:12px;border-radius:14px;}
  .fcl-rankings .fcl-compare-banner h2 {font-size:16px;}
  .fcl-rankings .fcl-compare-icon {width:34px;height:34px;font-size:18px;}
  .fcl-rankings .fcl-compare-button {min-height:36px;padding:8px 12px;font-size:11px;border-radius:9px;}
}
@media(max-width:359px){
  .fcl-rankings .fcl-page-content {padding-left:6px;padding-right:6px;}
  .fcl-rankings .fcl-compact-emblem {width:32px;height:32px;font-size:17px;}
  .fcl-rankings .fcl-portrait-stats b {font-size:8px;}
  .fcl-rankings .fcl-side-button {font-size:10px;gap:3px;padding:4px;}
  .fcl-rankings .fcl-player-mobile .fcl-player-avatar {width:30px;height:30px;}
}

/* Compare shortcut: independent sidebar card; compact on mobile. */
.fcl-rankings .fcl-sidebar-stack {display:flex;flex-direction:column;gap:12px;min-width:0;align-self:start;}
.fcl-rankings .fcl-sidebar-stack > .fcl-sidebar-panel {position:relative;top:auto;width:100%;}
.fcl-rankings .fcl-compare-spotlight {position:relative;overflow:hidden;padding:13px;border-radius:18px;background:linear-gradient(135deg,#102b4d,#101c38 65%,#112b34);border:1px solid #397bd18c;box-shadow:0 8px 24px #1877f220,inset 0 1px 0 #ffffff12;}
.fcl-rankings .fcl-compare-intro {display:flex;align-items:center;gap:9px;min-width:0;}
.fcl-rankings .fcl-compare-spotlight .fcl-compare-icon {display:flex;align-items:center;justify-content:center;flex-shrink:0;width:38px;height:38px;border-radius:11px;font-size:19px;}
.fcl-rankings .fcl-compare-kicker {color:#86baff;font-size:9px;font-weight:900;letter-spacing:.09em;line-height:1.3;}
.fcl-rankings .fcl-compare-spotlight h2 {color:#fff;font-size:16px;font-weight:900;line-height:1.25;margin:3px 0;}
.fcl-rankings .fcl-compare-short {color:#b9c9df;font-size:10px;line-height:1.45;}
.fcl-rankings .fcl-compare-cta {display:flex;align-items:center;justify-content:center;gap:8px;margin-top:11px;min-height:36px;border-radius:10px;font-size:12px;font-weight:900;padding:7px 10px;white-space:nowrap;}
.fcl-rankings .fcl-compare-cta:focus-visible {outline:2px solid #60a5fa;outline-offset:3px;}
.fcl-rankings[data-fcl-theme="light"] .fcl-compare-spotlight {background:linear-gradient(135deg,#eaf4ff,#f0fdf4);border-color:#93c5fd;}
.fcl-rankings[data-fcl-theme="light"] .fcl-compare-spotlight h2 {color:#102344;}
.fcl-rankings[data-fcl-theme="light"] .fcl-compare-kicker {color:#1d4ed8;}
.fcl-rankings[data-fcl-theme="light"] .fcl-compare-short {color:#475569;}
@media(min-width:900px){.fcl-rankings .fcl-sidebar-stack {position:sticky;top:calc(var(--fcl-navbar-height,56px) + 12px);}}
@media(max-width:899px){.fcl-rankings .fcl-sidebar-stack {gap:8px;}.fcl-rankings .fcl-compare-spotlight {order:-1;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border-radius:13px;}.fcl-rankings .fcl-compare-intro {flex:1;gap:7px;}.fcl-rankings .fcl-compare-spotlight .fcl-compare-icon {width:32px;height:32px;font-size:16px;}.fcl-rankings .fcl-compare-spotlight h2 {font-size:13px;}.fcl-rankings .fcl-compare-kicker {font-size:8px;}.fcl-rankings .fcl-compare-short {font-size:10px;}.fcl-rankings .fcl-compare-cta {margin:0;min-height:36px;font-size:11px;padding:7px 9px;flex-shrink:0;}}

/* Full player portraits, without cropping, on desktop and mobile. */
.fcl-rankings .fcl-portrait-visual {aspect-ratio:1;min-height:0;align-self:start;}
.fcl-rankings .fcl-portrait-visual img {object-fit:contain;object-position:center;}
@media(min-width:1051px){.fcl-rankings .fcl-portrait-card {grid-template-columns:minmax(0,44%) minmax(0,1fr);align-items:center;}}
@media(max-width:767px){.fcl-rankings .fcl-portrait-visual {aspect-ratio:1;}}

/* Light-mode readability: pale dark-theme text must never sit on white panels. */
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel [class*="text-white"],
.fcl-rankings[data-fcl-theme="light"] .fcl-board-panel [class*="text-white"],
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button,
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button span {color:#1e293b !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button:hover {background:#e2e8f0 !important;color:#0f172a !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button-active,
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button-active span,
.fcl-rankings[data-fcl-theme="light"] .fcl-board-panel button[class*="bg-[#1877F2]"] {color:#ffffff !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-count {background:#e2e8f0;color:#334155 !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-panel .fcl-side-button-active .fcl-side-count {background:rgba(2,6,23,.55);color:#ffffff !important;}
.fcl-rankings[data-fcl-theme="light"] [class*="text-[#cbd5e1]"] {color:#475569 !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-board-panel [class*="text-[#86efac]"] {color:#15803d !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-board-panel [class*="text-[#60a5fa]"] {color:#1d4ed8 !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-input {background:#ffffff !important;color:#0f172a !important;border-color:#94a3b8 !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-sidebar-input::placeholder {color:#64748b !important;opacity:1;}
.fcl-rankings[data-fcl-theme="light"] .fcl-elite-tag {color:#b45309 !important;}
.fcl-rankings[data-fcl-theme="light"] .fcl-summary-label {color:#475569 !important;}
`;