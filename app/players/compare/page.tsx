"use client";

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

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

  totalTournament?: number;
  matches: number;
  runs: number;
  wickets: number;

  innings?: number;
  notOut?: number;

  fours?: number;
  sixes?: number;

  champion?: number;
  runnersUp?: number;
  totalFinal?: number;

  highestRunScorer?: number;
  topWicketTaker?: number;

  debutYear?: string;
  debutTeam?: string;

  maxRuns?: number;
  maxWickets?: number;
}

type StatKey =
  | "points"
  | "matches"
  | "tournaments"
  | "runs"
  | "battingAvg"
  | "maxRuns"
  | "wickets"
  | "bowlingAvg"
  | "maxWickets"
  | "champion"
  | "totalFinal";

type StatDefinition = {
  key: string;
  label: string;
  icon: string;
  value: (player: Player) => string | number;
  compareKey?: StatKey;
  color?: "blue" | "amber" | "green";
  highlight?: boolean;
};

/* ================================================================
   CONSTANTS
================================================================ */

const FALLBACK_PHOTO =
  "/FCL Cricket Avatar Placeholder.jpg";

const PLAYER_COLORS = [
  "#1877F2",
  "#f59e0b",
  "#22c55e",
  "#a855f7",
];

/* ================================================================
   THEME DETECTION
   FCL HOME PAGE COMPATIBLE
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
   NUMBER HELPERS
================================================================ */

function num(value: unknown): number {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value: number): string {
  return value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
}

/* ================================================================
   PERFORMANCE CALCULATIONS
================================================================ */

function calculateBattingAvg(player: Player) {
  const innings = num(player.innings);
  const notOut = num(player.notOut);
  const runs = num(player.runs);

  const dismissals = innings - notOut;

  if (dismissals > 0) {
    return Number((runs / dismissals).toFixed(2));
  }

  if (innings > 0) {
    return Number((runs / innings).toFixed(2));
  }

  return 0;
}

function calculateBowlingAvg(player: Player) {
  const matches = num(player.matches);
  const wickets = num(player.wickets);

  if (matches <= 0) return 0;

  return Number((wickets / matches).toFixed(2));
}

function calculateFclPoints(player: Player) {
  const runs = num(player.runs);
  const sixes = num(player.sixes);
  const fours = num(player.fours);
  const wickets = num(player.wickets);
  const matches = num(player.matches);

  const champion = num(player.champion);
  const runnersUp = num(player.runnersUp);

  const highestRuns = num(player.highestRunScorer);
  const topWickets = num(player.topWicketTaker);

  return Math.round(
    runs +
      sixes * 2 +
      fours +
      wickets * 20 +
      matches * 2 +
      champion * 100 +
      runnersUp * 40 +
      highestRuns * 30 +
      topWickets * 30
  );
}

/* ================================================================
   STAT VALUE HELPER
================================================================ */

function getStatValue(
  player: Player,
  key: StatKey
): number {
  switch (key) {
    case "points":
      return calculateFclPoints(player);

    case "matches":
      return num(player.matches);

    case "tournaments":
      return num(player.totalTournament);

    case "runs":
      return num(player.runs);

    case "battingAvg":
      return calculateBattingAvg(player);

    case "maxRuns":
      return num(
        player.maxRuns ??
          player.highestRunScorer
      );

    case "wickets":
      return num(player.wickets);

    case "bowlingAvg":
      return calculateBowlingAvg(player);

    case "maxWickets":
      return num(
        player.maxWickets ??
          player.topWicketTaker
      );

    case "champion":
      return num(player.champion);

    case "totalFinal":
      return num(player.totalFinal);

    default:
      return 0;
  }
}

/* ================================================================
   STAT DEFINITIONS
================================================================ */

const STAT_DEFINITIONS: StatDefinition[] = [
  {
    key: "points",
    label: "FCL Points",
    icon: "⭐",
    value: calculateFclPoints,
    compareKey: "points",
    color: "blue",
    highlight: true,
  },
  {
    key: "matches",
    label: "Matches Played",
    icon: "🏏",
    value: (p) => num(p.matches),
    compareKey: "matches",
  },
  {
    key: "tournaments",
    label: "Tournaments",
    icon: "🏆",
    value: (p) => num(p.totalTournament),
    compareKey: "tournaments",
  },
  {
    key: "runs",
    label: "Total Runs",
    icon: "🏃",
    value: (p) => num(p.runs),
    compareKey: "runs",
    color: "blue",
  },
  {
    key: "battingAvg",
    label: "Batting Average",
    icon: "📈",
    value: calculateBattingAvg,
    compareKey: "battingAvg",
    color: "blue",
  },
  {
    key: "maxRuns",
    label: "Max Runs",
    icon: "🔥",
    value: (p) =>
      num(p.maxRuns ?? p.highestRunScorer),
    compareKey: "maxRuns",
  },
  {
    key: "boundaries",
    label: "Boundaries (4s / 6s)",
    icon: "💥",
    value: (p) =>
      `${num(p.fours)} / ${num(p.sixes)}`,
  },
  {
    key: "wickets",
    label: "Total Wickets",
    icon: "🎯",
    value: (p) => num(p.wickets),
    compareKey: "wickets",
    color: "amber",
  },
  {
    key: "bowlingAvg",
    label: "Wickets Per Match",
    icon: "⚡",
    value: calculateBowlingAvg,
    compareKey: "bowlingAvg",
    color: "amber",
  },
  {
    key: "maxWickets",
    label: "Max Wickets",
    icon: "🎳",
    value: (p) =>
      num(p.maxWickets ?? p.topWicketTaker),
    compareKey: "maxWickets",
    color: "amber",
  },
  {
    key: "finals",
    label: "Finals / Champion",
    icon: "👑",
    value: (p) =>
      `${num(p.totalFinal)} / ${num(p.champion)}`,
  },
  {
    key: "runnersUp",
    label: "Runners-Up",
    icon: "🥈",
    value: (p) => num(p.runnersUp),
  },
  {
    key: "debutYear",
    label: "Debut Year",
    icon: "📅",
    value: (p) => p.debutYear || "N/A",
  },
  {
    key: "debutTeam",
    label: "Debut Team",
    icon: "🛡️",
    value: (p) => p.debutTeam || "N/A",
  },
];

/* ================================================================
   PLAYER PHOTO
================================================================ */

function getPlayerPhoto(player: Player) {
  const raw = player.photo || player.photoUrl;

  if (raw && raw.trim() && raw !== "—") {
    if (
      raw.startsWith("/") ||
      raw.startsWith("https://") ||
      raw.startsWith("http://")
    ) {
      return raw;
    }

    return `/players/${raw}`;
  }

  if (player.nickName?.trim()) {
    return `/players/${player.nickName
      .toLowerCase()
      .trim()}.jpg`;
  }

  return FALLBACK_PHOTO;
}

/* ================================================================
   PLAYER AVATAR
================================================================ */

function PlayerAvatar({
  player,
  size = "normal",
}: {
  player: Player;
  size?: "normal" | "large";
}) {
  const photoPath = getPlayerPhoto(player);

  const [imageSrc, setImageSrc] = useState(photoPath);

  useEffect(() => {
    setImageSrc(photoPath);
  }, [photoPath]);

  return (
    <div
      className={`cp-avatar relative shrink-0 overflow-hidden rounded-2xl border border-[#1877F2]/30 ${
        size === "large"
          ? "h-[76px] w-[76px]"
          : "h-12 w-12"
      }`}
    >
      <img
        src={imageSrc}
        alt={player.name}
        loading="lazy"
        className="h-full w-full object-contain"
        onError={() => {
          if (imageSrc !== FALLBACK_PHOTO) {
            setImageSrc(FALLBACK_PHOTO);
          }
        }}
      />
    </div>
  );
}

/* ================================================================
   SEARCH SELECTOR
================================================================ */

interface PlayerSelectorProps {
  index: number;
  players: Player[];
  selectedName: string;
  searchValue: string;
  selectedNames: string[];
  active: boolean;

  onSearch: (index: number, value: string) => void;

  onSelect: (index: number, player: Player) => void;

  onFocus: (index: number) => void;

  onClear: (index: number) => void;
}

function PlayerSelector({
  index,
  players,
  selectedName,
  searchValue,
  selectedNames,
  active,
  onSearch,
  onSelect,
  onFocus,
  onClear,
}: PlayerSelectorProps) {
  const color = PLAYER_COLORS[index];

  const selectedPlayer = players.find(
    (player) => player.name === selectedName
  );

  const query = searchValue.trim().toLowerCase();

  const filteredPlayers = useMemo(() => {
    const available = players.filter(
      (player) =>
        !selectedNames.includes(player.name) ||
        player.name === selectedName
    );

    if (!query) {
      return available.slice(0, 12);
    }

    return available
      .filter(
        (player) =>
          player.name
            .toLowerCase()
            .includes(query) ||
          (player.nickName || "")
            .toLowerCase()
            .includes(query) ||
          (player.role || "")
            .toLowerCase()
            .includes(query)
      )
      .slice(0, 15);
  }, [
    players,
    query,
    selectedNames,
    selectedName,
  ]);

  return (
    <div
      className={`cp-selector cp-player-selector ${active ? "cp-selector-active" : ""}`}
      style={
        {
          "--accent": color,
        } as React.CSSProperties
      }
    >
      {/* Top Accent */}

      <span
        className="absolute inset-x-5 top-0 h-[3px] rounded-b-full"
        style={{
          backgroundColor: color,
        }}
      />

      {/* Selector Heading */}

      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="cp-sub text-[10px] font-black uppercase tracking-wider">
          Player {index + 1}
        </span>

        <span
          className="rounded-lg border px-2 py-1 text-[9px] font-black"
          style={{
            color,
            borderColor: `${color}40`,
            backgroundColor: `${color}12`,
          }}
        >
          #{index + 1}
        </span>
      </div>

      {/* Selected Player Preview */}

      {selectedPlayer && (
        <div className="mb-3 flex items-center gap-2.5">
          <PlayerAvatar player={selectedPlayer} />

          <div className="min-w-0 flex-1">
            <p className="cp-head truncate text-xs font-black">
              {selectedPlayer.name}
            </p>

            <p className="cp-sub mt-0.5 truncate text-[10px]">
              {selectedPlayer.role || "FCL Player"}
            </p>
          </div>
        </div>
      )}

      {/* Search Input */}

      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm">
          🔍
        </span>

        <input
          type="text"
          value={searchValue}
          onChange={(event) =>
            onSearch(index, event.target.value)
          }
          onFocus={() => onFocus(index)}
          placeholder="Search player..."
          aria-label={`Search player ${index + 1}`}
          autoComplete="off"
          className="cp-input w-full rounded-xl border py-3 pl-9 pr-9 text-[11px] font-bold outline-none sm:text-xs"
        />

        {searchValue && (
          <button
            type="button"
            aria-label="Clear player selection"
            onClick={() => onClear(index)}
            className="cp-sub absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-xs hover:bg-[#1877F2]/10"
          >
            ✕
          </button>
        )}
      </div>

      {/* Dropdown */}

      {active && (
        <div className="cp-dropdown absolute left-3 right-3 top-[calc(100%-2px)] z-50 max-h-[240px] overflow-y-auto rounded-2xl border p-1.5 shadow-2xl sm:left-4 sm:right-4">
          {filteredPlayers.length > 0 ? (
            filteredPlayers.map((player, pIndex) => (
              <button
                key={`${player.id ?? player.name}-${pIndex}`}
                type="button"
                onClick={() =>
                  onSelect(index, player)
                }
                className="cp-dropdown-item flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors"
              >
                <PlayerAvatar player={player} />

                <div className="min-w-0 flex-1">
                  <p className="cp-head truncate text-[11px] font-black">
                    {player.name}
                  </p>

                  <p className="cp-sub mt-0.5 truncate text-[9px]">
                    {player.nickName
                      ? `@${player.nickName}`
                      : player.role || "Player"}
                  </p>
                </div>

                <span className="cp-blue text-sm font-black">
                  +
                </span>
              </button>
            ))
          ) : (
            <div className="px-3 py-5 text-center">
              <p className="cp-sub text-[11px]">
                No available players found
              </p>
            </div>
          )}
        </div>
      )}

      {/* Selection Status */}

      <div className="mt-3 flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            selectedPlayer
              ? "bg-[#22c55e]"
              : "bg-slate-400"
          }`}
        />

        <span className="cp-sub text-[9px] font-semibold">
          {selectedPlayer
            ? "Player Selected"
            : "Waiting for Selection"}
        </span>
      </div>
    </div>
  );
}

/* ================================================================
   STAT ROW
================================================================ */

function ComparisonBoard({ slots, maxValues, selectedCount }: {
  slots: (Player | null)[];
  maxValues: Record<StatKey, number>;
  selectedCount: number;
}) {
  const gridStyle = { "--cp-count": slots.length } as React.CSSProperties;
  return (
    <section className="cp-matrix" style={gridStyle} aria-label="Head to head comparison">
      <div className="cp-matrix-grid cp-matrix-header">
        <div className="cp-matrix-intro"><span>⚔️</span><strong>Head to Head</strong><small>Career statistics</small></div>
        {slots.map((player, index) => (
          <div key={index} className="cp-portrait-card" style={{ "--accent": PLAYER_COLORS[index] } as React.CSSProperties}>
            <span className="cp-slot-number">#{index + 1}</span>
            {player ? <>
              <PlayerAvatar player={player} size="large" />
              <h3 className="cp-head">{player.name}</h3>
              {player.nickName && <small className="cp-sub">@{player.nickName}</small>}
              <span className="cp-portrait-role">{player.role || "FCL Player"}</span>
              <div className="cp-portrait-points"><strong>{formatNumber(calculateFclPoints(player))}</strong><small>FCL POINTS</small></div>
            </> : <div className="cp-await"><span>👤</span><strong>Player {index + 1}</strong><small>Select above</small></div>}
          </div>
        ))}
      </div>
      <div className="cp-matrix-stats" role="table" aria-label="Career statistics">
        {STAT_DEFINITIONS.map((stat) => (
          <div className={`cp-matrix-grid cp-matrix-row ${stat.highlight ? "cp-matrix-feature" : ""}`} role="row" key={stat.key}>
            <div className="cp-metric-label" role="rowheader"><span aria-hidden="true">{stat.icon}</span><span>{stat.label}</span></div>
            {slots.map((player, index) => {
              const raw = player ? stat.value(player) : null;
              const value = player && stat.compareKey ? getStatValue(player, stat.compareKey) : 0;
              const max = stat.compareKey ? maxValues[stat.compareKey] : 0;
              const best = !!player && selectedCount > 1 && !!stat.compareKey && max > 0 && value === max;
              const pct = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
              return <div key={index} role="cell" aria-label={`${player?.name || `Player ${index + 1}`}: ${raw ?? "Not selected"}${best ? ", highest" : ""}`} className={`cp-metric-value ${best ? "cp-metric-best" : ""} ${stat.color ? `cp-metric-${stat.color}` : ""}`} style={{ "--accent": PLAYER_COLORS[index] } as React.CSSProperties}>
                <strong>{raw === null ? "—" : typeof raw === "number" ? formatNumber(raw) : raw}{best && <span className="cp-best-mark" aria-hidden="true"> ✦</span>}</strong>
                {player && stat.compareKey && <div className="cp-metric-track"><i style={{ width: `${pct}%` }} /></div>}
              </div>;
            })}
          </div>
        ))}
      </div>
      <div className="cp-matrix-footer">🏏 FCL Official Statistics <span>✦ Highest among selected players</span></div>
    </section>
  );
}

/* ================================================================
   AUCTION ANALYSIS
================================================================ */

interface AnalysisItem {
  player: Player;
  impactScore: number;
  batAvg: number;
  finals: number;
  champs: number;
  matches: number;
  runs: number;
  wickets: number;
  points: number;
}

function calculateImpact(player: Player): AnalysisItem {
  const points = calculateFclPoints(player);

  const finals = num(player.totalFinal);
  const champs = num(player.champion);

  const tournaments = Math.max(
    1,
    num(player.totalTournament)
  );

  const batAvg = calculateBattingAvg(player);

  const matches = num(player.matches);
  const runs = num(player.runs);
  const wickets = num(player.wickets);

  const impactScore =
    points +
    finals * 50 +
    champs * 80 +
    batAvg * 15 +
    (finals / tournaments) * 40;

  return {
    player,
    impactScore,
    batAvg,
    finals,
    champs,
    matches,
    runs,
    wickets,
    points,
  };
}

function AuctionAnalysis({
  selectedPlayers,
}: {
  selectedPlayers: Player[];
}) {
  const rankedPlayers = useMemo(() => {
    return selectedPlayers
      .map(calculateImpact)
      .sort(
        (a, b) =>
          b.impactScore - a.impactScore
      );
  }, [selectedPlayers]);

  if (rankedPlayers.length < 2) {
    return null;
  }

  const first = rankedPlayers[0];
  const second = rankedPlayers[1];

  const getReason = (item: AnalysisItem) => {
    return `${item.player.name} মোট ${
      item.matches
    } ম্যাচে ${formatNumber(item.runs)} রান, ${
      item.batAvg
    } ব্যাটিং এভারেজ, ${
      item.wickets
    } উইকেট, ${
      item.finals
    } ফাইনাল এবং ${
      item.champs
    } চ্যাম্পিয়নশিপ অর্জন করেছেন। FCL Points, ব্যাটিং পারফরম্যান্স এবং টুর্নামেন্ট সাফল্যের ভিত্তিতে তার Impact Score ${formatNumber(
      Math.round(item.impactScore)
    )}।`;
  };

  const recommendations = [
    {
      item: first,
      title: "Primary Auction Pick",
      subtitle: "১ম চয়েজ",
      icon: "👑",
      color: "#22c55e",
      reason: getReason(first),
    },
    {
      item: second,
      title: "Backup / Value Pick",
      subtitle: "২য় চয়েজ",
      icon: "⚡",
      color: "#1877F2",
      reason: getReason(second),
    },
  ];

  return (
    <section className="cp-analysis relative overflow-hidden rounded-[22px] border p-4 sm:p-6">
      {/* Ambient Glow */}

      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/10 blur-[90px]" />

      <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-blue-500/10 blur-[90px]" />

      <div className="relative">
        {/* Header */}

        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-2xl">
            🏆
          </div>

          <div>
            <span className="cp-amber text-[9px] font-black uppercase tracking-[0.2em]">
              FCL PERFORMANCE INTELLIGENCE
            </span>

            <h2 className="cp-head mt-1 text-[19px] font-black tracking-tight sm:text-[25px]">
              Auction Performance Analysis
            </h2>

            <p className="cp-sub mt-2 max-w-2xl text-[11px] leading-6 sm:text-xs">
              রান, উইকেট, ব্যাটিং এভারেজ, ফাইনাল ও
              চ্যাম্পিয়নশিপের পরিসংখ্যানের ভিত্তিতে
              সম্ভাব্য সেরা অকশন পছন্দ।
            </p>
          </div>
        </div>

        {/* Recommendation Cards */}

        <div className="mt-7 grid gap-4 md:grid-cols-2">
          {recommendations.map(
            (recommendation, index) => {
              const { item } = recommendation;

              return (
                <div
                  key={item.player.name}
                  className="cp-analysis-card relative overflow-hidden rounded-[22px] border p-5"
                  style={
                    {
                      "--accent": recommendation.color,
                    } as React.CSSProperties
                  }
                >
                  {/* Top Accent */}

                  <span
                    className="absolute inset-x-0 top-0 h-[3px]"
                    style={{
                      backgroundColor:
                        recommendation.color,
                    }}
                  />

                  {/* Badge */}

                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-lg px-3 py-1.5 text-[9px] font-black uppercase text-white"
                      style={{
                        backgroundColor:
                          recommendation.color,
                      }}
                    >
                      {recommendation.icon}{" "}
                      {recommendation.title}
                    </span>

                    <span className="cp-sub text-[10px] font-bold">
                      #{index + 1}
                    </span>
                  </div>

                  {/* Player */}

                  <div className="flex items-center gap-3">
                    <PlayerAvatar
                      player={item.player}
                    />

                    <div className="min-w-0">
                      <h3 className="cp-head truncate text-[16px] font-black">
                        {item.player.name}
                      </h3>

                      <p className="cp-sub mt-1 text-[10px]">
                        {recommendation.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Impact Score */}

                  <div className="cp-impact-box mt-5 rounded-xl border p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="cp-sub text-[10px] font-black uppercase tracking-wider">
                        Impact Score
                      </span>

                      <span
                        className="text-xl font-black"
                        style={{
                          color:
                            recommendation.color,
                        }}
                      >
                        {formatNumber(
                          Math.round(
                            item.impactScore
                          )
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Reason */}

                  <p className="cp-text2 mt-4 text-xs leading-7">
                    {recommendation.reason}
                  </p>
                </div>
              );
            }
          )}
        </div>

        {/* Disclaimer */}

        <div className="cp-analysis-note mt-5 rounded-xl border px-4 py-3">
          <p className="cp-sub text-[10px] leading-6">
            📊 এই বিশ্লেষণটি পূর্বনির্ধারিত
            পরিসংখ্যানভিত্তিক ফর্মুলা ব্যবহার করে তৈরি।
            এটি কোনো লাইভ AI Prediction নয়।
            খেলোয়াড়ের বর্তমান ফর্ম, দলীয় প্রয়োজন,
            বাজেট ও ভূমিকা অনুযায়ী চূড়ান্ত অকশন
            সিদ্ধান্ত পরিবর্তিত হতে পারে।
          </p>
        </div>
      </div>
    </section>
  );
}

/* ================================================================
   LOADING SKELETON
================================================================ */

function ComparisonSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="cp-skeleton h-36 animate-pulse rounded-[22px] border"
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="cp-skeleton h-[460px] animate-pulse rounded-[26px] border"
          />
        ))}
      </div>
    </div>
  );
}

/* ================================================================
   MAIN PAGE
================================================================ */

export default function PlayerComparePage() {
  const isDark = useIsDark();

  const [players, setPlayers] = useState<Player[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(false);

  const [compareCount, setCompareCount] =
    useState(2);

  const [selectedNames, setSelectedNames] =
    useState<string[]>(["", ""]);

  const [searchInputs, setSearchInputs] =
    useState<string[]>(["", ""]);

  const [
    activeDropdownIndex,
    setActiveDropdownIndex,
  ] = useState<number | null>(null);

  const searchAreaRef = useRef<HTMLDivElement>(null);

  /* ================================================================
     FETCH PLAYERS
  ================================================================ */

  useEffect(() => {
    const controller = new AbortController();

    const loadPlayers = async () => {
      try {
        setLoading(true);
        setError(false);

        const response = await fetch(
          "/api/fcl-data",
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error(
            "Failed to load player data"
          );
        }

        const data = await response.json();

        let loadedPlayers: Player[] = [];

        if (
          data.players &&
          Array.isArray(data.players)
        ) {
          loadedPlayers = data.players;
        } else if (Array.isArray(data)) {
          loadedPlayers = data;
        }

        if (!controller.signal.aborted) {
          setPlayers(loadedPlayers);
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        console.error(
          "Error loading comparison data:",
          err
        );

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
     CLOSE DROPDOWN OUTSIDE
  ================================================================ */

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        searchAreaRef.current &&
        !searchAreaRef.current.contains(
          event.target as Node
        )
      ) {
        setActiveDropdownIndex(null);
      }
    };

    const handleEscape = (
      event: KeyboardEvent
    ) => {
      if (event.key === "Escape") {
        setActiveDropdownIndex(null);
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutside
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutside
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  /* ================================================================
     CHANGE PLAYER COUNT
  ================================================================ */

  const handleCountChange = (count: number) => {
    setCompareCount(count);

    setSelectedNames((previous) => {
      const updated = [...previous];

      while (updated.length < count) {
        updated.push("");
      }

      return updated.slice(0, count);
    });

    setSearchInputs((previous) => {
      const updated = [...previous];

      while (updated.length < count) {
        updated.push("");
      }

      return updated.slice(0, count);
    });

    setActiveDropdownIndex(null);
  };

  /* ================================================================
     SEARCH CHANGE
  ================================================================ */

  const handleSearchChange = (
    index: number,
    value: string
  ) => {
    setSearchInputs((previous) => {
      const updated = [...previous];

      updated[index] = value;

      return updated;
    });

    // Clear previous selection when search changes.

    setSelectedNames((previous) => {
      const updated = [...previous];

      updated[index] = "";

      return updated;
    });

    setActiveDropdownIndex(index);
  };

  /* ================================================================
     SELECT PLAYER
  ================================================================ */

  const handleSelectPlayer = (
    index: number,
    player: Player
  ) => {
    // Prevent duplicate players.

    if (
      selectedNames.some(
        (name, selectedIndex) =>
          selectedIndex !== index &&
          name === player.name
      )
    ) {
      return;
    }

    setSelectedNames((previous) => {
      const updated = [...previous];

      updated[index] = player.name;

      return updated;
    });

    setSearchInputs((previous) => {
      const updated = [...previous];

      updated[index] = player.nickName
        ? `${player.name} (@${player.nickName})`
        : player.name;

      return updated;
    });

    setActiveDropdownIndex(null);
  };

  /* ================================================================
     CLEAR PLAYER
  ================================================================ */

  const handleClearPlayer = (index: number) => {
    setSelectedNames((previous) => {
      const updated = [...previous];

      updated[index] = "";

      return updated;
    });

    setSearchInputs((previous) => {
      const updated = [...previous];

      updated[index] = "";

      return updated;
    });

    setActiveDropdownIndex(null);
  };

  /* ================================================================
     RESET COMPARISON
  ================================================================ */

  const resetComparison = useCallback(() => {
    setSelectedNames(
      Array(compareCount).fill("")
    );

    setSearchInputs(
      Array(compareCount).fill("")
    );

    setActiveDropdownIndex(null);
  }, [compareCount]);

  /* ================================================================
     SELECTED PLAYERS
  ================================================================ */

  const selectedPlayersBySlot = useMemo(() => {
    return selectedNames.map(
      (name) =>
        players.find(
          (player) => player.name === name
        ) || null
    );
  }, [selectedNames, players]);

  const selectedPlayersList = useMemo(
    () =>
      selectedPlayersBySlot.filter(
        (player): player is Player =>
          player !== null
      ),
    [selectedPlayersBySlot]
  );

  /* ================================================================
     MAX STAT VALUES
  ================================================================ */

  const maxValues = useMemo(() => {
    const keys: StatKey[] = [
      "points",
      "matches",
      "tournaments",
      "runs",
      "battingAvg",
      "maxRuns",
      "wickets",
      "bowlingAvg",
      "maxWickets",
      "champion",
      "totalFinal",
    ];

    const result = {} as Record<
      StatKey,
      number
    >;

    keys.forEach((key) => {
      result[key] = Math.max(
        0,
        ...selectedPlayersList.map(
          (player) =>
            getStatValue(player, key)
        )
      );
    });

    return result;
  }, [selectedPlayersList]);

  /* ================================================================
     COMPARISON STATUS
  ================================================================ */

  const selectedCount =
    selectedPlayersList.length;

  const canAnalyze = selectedCount >= 2;

  /* ================================================================
     PAGE
  ================================================================ */

  return (
    <div
      className={`cp-root ${
        isDark ? "cp-dark" : "cp-light"
      } min-h-screen pb-28 font-sans selection:bg-[#1877F2]/30 sm:pb-20`}
    >
      {/* ============================================================
          PREMIUM THEME CSS
      ============================================================ */}

      <style jsx global>{`

        /* ============================================================
           FCL OFFICIAL THEME
        ============================================================ */

        .cp-root {
          --cp-bg: #ffffff;
          --cp-bg-alt: #f1f5f9;

          --cp-surface: #ffffff;
          --cp-surface2: #f8fafc;
          --cp-surface3: #f1f5f9;

          --cp-head: #0f172a;
          --cp-text: #475569;
          --cp-sub: #64748b;

          --cp-line: #e2e8f0;

          --cp-blue: #1d4ed8;
          --cp-primary: #1877F2;

          --cp-amber: #b45309;
          --cp-emerald: #047857;

          --cp-input: #ffffff;

          --cp-empty: #f8fafc;

          --cp-shadow:
            0 8px 30px rgba(15, 23, 42, 0.06);

          --cp-hover-shadow:
            0 25px 60px rgba(24, 119, 242, 0.15);

          --cp-grid:
            rgba(100, 116, 139, 0.09);

          background: var(--cp-bg);
          color: var(--cp-head);

          transition:
            background 0.3s ease,
            color 0.3s ease;
        }

        .cp-root.cp-dark {
          --cp-bg: #020617;
          --cp-bg-alt: #02050b;

          --cp-surface: #0f172a;
          --cp-surface2: #0b1220;
          --cp-surface3: #172033;

          --cp-head: #ffffff;
          --cp-text: #cbd5e1;
          --cp-sub: #94a3b8;

          --cp-line: #172033;

          --cp-blue: #60a5fa;

          --cp-amber: #f59e0b;
          --cp-emerald: #34d399;

          --cp-input: #0b1220;

          --cp-empty: rgba(11, 18, 32, 0.5);

          --cp-shadow:
            0 12px 40px rgba(0, 0, 0, 0.18);

          --cp-hover-shadow:
            0 30px 70px rgba(24, 119, 242, 0.17);

          --cp-grid:
            rgba(148, 163, 184, 0.055);
        }

        /* ============================================================
           THEME UTILITIES
        ============================================================ */

        .cp-root .cp-head {
          color: var(--cp-head);
        }

        .cp-root .cp-text2 {
          color: var(--cp-text);
        }

        .cp-root .cp-sub {
          color: var(--cp-sub);
        }

        .cp-root .cp-blue {
          color: var(--cp-blue);
        }

        .cp-root .cp-amber {
          color: var(--cp-amber);
        }

        .cp-root .cp-emerald {
          color: var(--cp-emerald);
        }

        /* ============================================================
           HERO
        ============================================================ */

        .cp-hero {
          background: var(--cp-bg-alt);
          border-color: var(--cp-line);
        }

        .cp-grid {
          background-image:
            linear-gradient(
              to right,
              var(--cp-grid) 1px,
              transparent 1px
            ),
            linear-gradient(
              to bottom,
              var(--cp-grid) 1px,
              transparent 1px
            );

          background-size: 52px 52px;

          -webkit-mask-image:
            radial-gradient(
              ellipse 80% 80% at 50% 20%,
              black 25%,
              transparent 95%
            );

          mask-image:
            radial-gradient(
              ellipse 80% 80% at 50% 20%,
              black 25%,
              transparent 95%
            );
        }

        /* ============================================================
           GRADIENT TEXT
        ============================================================ */

        .cp-gradient-text {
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
            cpGradient 6s ease infinite;
        }

        .cp-dark .cp-gradient-text {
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

        @keyframes cpGradient {
          0%, 100% {
            background-position: 0% 50%;
          }

          50% {
            background-position: 100% 50%;
          }
        }

        /* ============================================================
           FLOATING ORBS
        ============================================================ */

        @keyframes cpFloat {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }

          50% {
            transform: translate(25px, -25px) scale(1.08);
          }
        }

        .cp-orb {
          animation:
            cpFloat 12s ease-in-out infinite;
        }

        .cp-orb-delay {
          animation-delay: -6s;
        }

        /* ============================================================
           HERO BADGE
        ============================================================ */

        .cp-hero-badge {
          background: rgba(24, 119, 242, 0.09);
          border-color: rgba(24, 119, 242, 0.3);
          color: var(--cp-blue);
        }

        /* ============================================================
           COUNT SELECTOR
        ============================================================ */

        .cp-count-selector {
          background: var(--cp-surface);
          border-color: var(--cp-line);
          box-shadow: var(--cp-shadow);
        }

        .cp-count-btn {
          color: var(--cp-sub);
        }

        .cp-count-btn:hover {
          background: var(--cp-surface3);
          color: var(--cp-head);
        }

        .cp-count-active {
          background: #1877F2 !important;
          color: #ffffff !important;

          box-shadow:
            0 8px 20px rgba(24, 119, 242, 0.25);
        }

        /* ============================================================
           PLAYER SELECTORS
        ============================================================ */

        .cp-selector {
          background:
            linear-gradient(
              to bottom,
              var(--cp-surface),
              var(--cp-surface2)
            );

          border-color: var(--cp-line);
          box-shadow: var(--cp-shadow);

          transition:
            border-color 0.3s ease,
            box-shadow 0.3s ease,
            transform 0.3s ease;
        }

        .cp-selector:hover {
          border-color: var(--accent);

          box-shadow:
            0 15px 40px
            color-mix(
              in srgb,
              var(--accent) 12%,
              transparent
            );
        }

        .cp-input {
          background: var(--cp-input);
          border-color: var(--cp-line);
          color: var(--cp-head);

          transition:
            border-color 0.3s ease,
            box-shadow 0.3s ease;
        }

        .cp-input::placeholder {
          color: var(--cp-sub);
          opacity: 0.8;
        }

        .cp-input:focus {
          border-color: #1877F2;

          box-shadow:
            0 0 0 4px rgba(24, 119, 242, 0.1);
        }

        /* ============================================================
           SEARCH DROPDOWN
        ============================================================ */

        .cp-dropdown {
          background: var(--cp-surface);
          border-color: var(--cp-line);

          box-shadow:
            0 20px 60px rgba(0, 0, 0, 0.2);
        }

        .cp-dropdown-item:hover {
          background: rgba(24, 119, 242, 0.1);
        }

        /* ============================================================
           PLAYER AVATAR
        ============================================================ */

        .cp-avatar {
          background: var(--cp-surface3);

          box-shadow:
            0 5px 20px rgba(24, 119, 242, 0.1);
        }

        /* ============================================================
           COMPARISON CARDS
        ============================================================ */

        .cp-comparison-card {
          background:
            linear-gradient(
              to bottom,
              var(--cp-surface),
              var(--cp-surface2)
            );

          border-color: var(--cp-line);

          box-shadow: var(--cp-shadow);

          transition:
            border-color 0.4s ease,
            box-shadow 0.4s ease,
            transform 0.4s ease;
        }

        .cp-comparison-card:hover {
          border-color:
            color-mix(
              in srgb,
              var(--accent) 55%,
              transparent
            );

          box-shadow: var(--cp-hover-shadow);

          transform: translateY(-4px);
        }

        .cp-role {
          background: rgba(24, 119, 242, 0.1);
          border-color: rgba(24, 119, 242, 0.25);
          color: var(--cp-blue);
        }

        /* ============================================================
           POINTS BOX
        ============================================================ */

        .cp-points-box {
          background:
            linear-gradient(
              120deg,
              rgba(24, 119, 242, 0.1),
              rgba(168, 85, 247, 0.07),
              rgba(245, 158, 11, 0.05)
            );

          border-color: rgba(24, 119, 242, 0.2);
        }

        /* ============================================================
           QUICK STATS
        ============================================================ */

        .cp-quick-stat {
          background: var(--cp-surface2);
          border-color: var(--cp-line);
        }

        /* ============================================================
           STAT ROWS
        ============================================================ */

        .cp-stat-row {
          border-color: var(--cp-line);
        }

        .cp-progress-track {
          background: var(--cp-surface3);
        }

        /* ============================================================
           BEST PERFORMER
        ============================================================ */

        .cp-best {
          color: #047857;
          background: rgba(34, 197, 94, 0.12);
          border-color: rgba(34, 197, 94, 0.3);

          box-shadow:
            0 0 15px rgba(34, 197, 94, 0.08);
        }

        .cp-dark .cp-best {
          color: #4ade80;
        }

        /* ============================================================
           CARD FOOTER
        ============================================================ */

        .cp-card-footer {
          background: var(--cp-surface2);
          border-color: var(--cp-line);
        }

        /* ============================================================
           EMPTY CARD
        ============================================================ */

        .cp-empty {
          background: var(--cp-empty);

          border-color:
            color-mix(
              in srgb,
              var(--accent) 30%,
              var(--cp-line)
            );
        }

        /* ============================================================
           ANALYSIS
        ============================================================ */

        .cp-analysis {
          background:
            linear-gradient(
              120deg,
              var(--cp-surface),
              var(--cp-surface2)
            );

          border-color: rgba(245, 158, 11, 0.3);

          box-shadow: var(--cp-shadow);
        }

        .cp-analysis-card {
          background: var(--cp-surface2);

          border-color:
            color-mix(
              in srgb,
              var(--accent) 40%,
              var(--cp-line)
            );

          transition:
            transform 0.3s ease,
            box-shadow 0.3s ease;
        }

        .cp-analysis-card:hover {
          transform: translateY(-4px);

          box-shadow:
            0 15px 35px
            color-mix(
              in srgb,
              var(--accent) 10%,
              transparent
            );
        }

        .cp-impact-box {
          background: var(--cp-surface);
          border-color: var(--cp-line);
        }

        .cp-analysis-note {
          background: rgba(24, 119, 242, 0.05);
          border-color: rgba(24, 119, 242, 0.15);
        }

        /* ============================================================
           SKELETON
        ============================================================ */

        .cp-skeleton {
          background: var(--cp-surface);
          border-color: var(--cp-line);
        }

        /* ============================================================
           SCROLLBAR
        ============================================================ */

        .cp-scroll::-webkit-scrollbar {
          height: 7px;
        }

        .cp-scroll::-webkit-scrollbar-track {
          background: var(--cp-surface3);
          border-radius: 20px;
        }

        .cp-scroll::-webkit-scrollbar-thumb {
          background: rgba(24, 119, 242, 0.45);
          border-radius: 20px;
        }

        /* ============================================================
           REDUCED MOTION
        ============================================================ */

        @media (prefers-reduced-motion: reduce) {
          .cp-root *,
          .cp-root *::before,
          .cp-root *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }


        /* Rankings stadium theme and compact, aligned comparison layout. */
        .cp-root {position:relative;isolation:isolate;min-height:100vh;padding-top:calc(var(--fcl-navbar-height,56px) + 16px);padding-bottom:32px;}
        .cp-root .cp-stage {position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1;}
        .cp-root .cp-stage-image {position:absolute;inset:0 0 auto;height:100vh;background:url('/fcl-header-stadium.webp') center 42% / cover no-repeat;opacity:.88;}
        .cp-root .cp-stage-shade {position:absolute;inset:0 0 auto;height:110vh;background:linear-gradient(180deg,rgba(2,6,23,.25),rgba(2,6,23,.48) 35%,var(--cp-bg) 100%);}
        .cp-light .cp-stage-shade {background:linear-gradient(180deg,#ffffff55,#fff);}
        .cp-flood {position:absolute;top:-90px;width:380px;height:380px;border-radius:50%;background:radial-gradient(circle,#bfdbfe66,#1877f233 38%,transparent 68%);filter:blur(10px);animation:cpFlood 5s ease-in-out infinite;}
        .cp-flood-left {left:-140px;}.cp-flood-right {right:-140px;animation-delay:1.8s;}
        @keyframes cpFlood {0%,100%{opacity:.5;transform:scale(1)}50%{opacity:1;transform:scale(1.12)}}
        .cp-root .cp-shell {position:relative;width:100%;max-width:1400px;margin-inline:auto;padding-inline:24px;box-sizing:border-box;min-width:0;}
        .cp-root .cp-hero {display:flex;align-items:center;justify-content:space-between;gap:16px;background:none;border:0;margin-bottom:16px;}
        .cp-hero-title {display:flex;align-items:center;gap:14px;min-width:0;}.cp-title-copy{min-width:0;}
        .cp-emblem {display:grid;place-items:center;width:62px;height:62px;flex:none;border-radius:50%;font-size:30px;background:radial-gradient(circle at 30% 25%,#22c55e55,#081432);border:1px solid #22c55e88;box-shadow:0 0 28px #22c55e44;}
        .cp-breadcrumb {display:flex;flex-wrap:wrap;gap:5px;font-size:11px;font-weight:700;color:var(--cp-sub);}.cp-breadcrumb a{color:var(--cp-blue);}
        .cp-hero h1 {font-size:clamp(26px,3.3vw,44px);font-weight:950;line-height:1.1;letter-spacing:-.035em;margin:4px 0;}.cp-hero p{font-size:12px;font-weight:650;}
        .cp-green-title{background:linear-gradient(90deg,#22c55e,#a3e635,#22c55e);background-size:200% auto;background-clip:text;-webkit-background-clip:text;color:transparent;animation:cpGreen 5s linear infinite;}
        @keyframes cpGreen{to{background-position:200% center;}}
        .cp-light .cp-green-title{background-image:linear-gradient(90deg,#047857,#4d7c0f,#047857);}
        .cp-root .cp-count-selector,.cp-root .cp-matrix,.cp-root .cp-analysis,.cp-root .cp-selector {background:linear-gradient(160deg,rgba(14,28,64,.78),rgba(6,14,36,.84));border:1px solid rgba(70,120,255,.28);box-shadow:0 12px 32px rgba(0,0,0,.25),inset 0 1px 0 #ffffff0f;}
        .cp-root.cp-light .cp-count-selector,.cp-root.cp-light .cp-matrix,.cp-root.cp-light .cp-analysis,.cp-root.cp-light .cp-selector{background:linear-gradient(160deg,#fffffff5,#f1f5f9f5);border-color:#cbd5e1;box-shadow:0 8px 24px #0f172a0d;}
        .cp-count-selector{border-radius:14px;padding:8px 10px;flex:none;}.cp-count-label{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;margin-bottom:5px;}.cp-count-options{display:flex;gap:5px;}.cp-count-btn{border-radius:8px;padding:8px 17px;font-size:13px;font-weight:850;min-height:36px;}.cp-root .cp-count-active{background:linear-gradient(90deg,#1877f2,#2f6bff)!important;}
        .cp-section-heading{margin-bottom:10px;}.cp-section-heading h2{font-size:19px;line-height:1.2;}.cp-section-heading p{margin-top:3px;}.cp-section-heading>div>div{margin-bottom:3px;}
        .cp-reset{border-radius:9px;background:linear-gradient(90deg,#16a34a,#22c55e,#4ade80);color:#04130a;font-weight:900;font-size:11px;padding:9px 13px;box-shadow:0 6px 18px #22c55e33;}
        .cp-selector-grid{position:relative;z-index:20;display:grid;grid-template-columns:repeat(var(--cp-count),minmax(0,1fr));gap:10px;margin-bottom:14px;}
        .cp-root .cp-player-selector{position:relative;min-width:0;border-radius:14px;padding:10px;border-color:color-mix(in srgb,var(--accent) 38%,transparent);}.cp-root .cp-selector-active{z-index:60;}
        .cp-player-selector > div:first-of-type {margin-bottom:7px;}.cp-player-selector .cp-input{padding-block:9px;background:rgba(255,255,255,.05);border-color:#7896ff40;min-width:0;}.cp-light .cp-player-selector .cp-input{background:#fff;}.cp-player-selector .cp-input:focus{border-color:#22c55e;box-shadow:0 0 0 3px #22c55e22;}
        .cp-player-selector .cp-dropdown{background:#0c1731;border-color:#34558a;}.cp-light .cp-player-selector .cp-dropdown{background:white;}.cp-player-selector .cp-avatar{width:36px;height:36px;}.cp-player-selector > div:last-child{margin-top:7px;}
        .cp-status{margin-bottom:8px;}.cp-status>div:last-child{padding:5px 9px;}
        .cp-matrix{border-radius:20px;padding:12px;min-width:0;overflow:hidden;}.cp-matrix-grid{display:grid;grid-template-columns:minmax(112px,.8fr) repeat(var(--cp-count),minmax(0,1fr));gap:8px;align-items:stretch;min-width:0;}.cp-matrix-grid>*{min-width:0;}
        .cp-matrix-header{margin-bottom:10px;}.cp-matrix-intro{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:5px;padding:8px;color:var(--cp-head);}.cp-matrix-intro>span{font-size:26px;}.cp-matrix-intro strong{font-size:15px;}.cp-matrix-intro small{font-size:10px;color:var(--cp-sub);}
        .cp-portrait-card{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;padding:10px 7px 8px;border-radius:15px;border:1px solid color-mix(in srgb,var(--accent) 60%,transparent);background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 17%,#07122b),#070e22e8);text-align:center;min-width:0;}.cp-light .cp-portrait-card{background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 12%,white),#f8fafc);}
        .cp-slot-number{position:absolute;top:6px;left:6px;background:var(--accent);color:#fff;font-size:10px;font-weight:900;border-radius:5px;padding:2px 5px;z-index:1;}.cp-portrait-card .cp-avatar{width:clamp(50px,8vw,110px);height:auto;aspect-ratio:1;border-radius:14px;border:2px solid var(--accent);box-shadow:0 0 16px color-mix(in srgb,var(--accent) 30%,transparent);}.cp-portrait-card .cp-avatar img{object-fit:contain;object-position:center;}
        .cp-portrait-card h3{font-size:clamp(11px,1.35vw,17px);font-weight:900;line-height:1.2;overflow-wrap:anywhere;}.cp-portrait-card>small{font-size:10px;overflow-wrap:anywhere;}.cp-portrait-role{color:var(--cp-sub);font-size:10px;line-height:1.25;overflow-wrap:anywhere;}.cp-portrait-points{margin-top:auto;padding-top:5px;display:flex;flex-direction:column;gap:2px;color:var(--cp-amber);}.cp-portrait-points strong{font-size:clamp(16px,2vw,27px);line-height:1;font-weight:950;font-variant-numeric:tabular-nums;}.cp-portrait-points small{font-size:9px;font-weight:800;letter-spacing:.04em;}.cp-await{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:100px;color:var(--cp-sub);font-size:11px;}.cp-await>span{font-size:28px;}
        .cp-matrix-row{border-top:1px solid var(--cp-line);padding:3px 0;min-height:34px;}.cp-metric-label{display:flex;align-items:center;gap:6px;padding:4px 5px;color:var(--cp-sub);font-size:11px;font-weight:750;line-height:1.2;overflow-wrap:anywhere;}.cp-metric-label>span:first-child{flex:none;}.cp-metric-value{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;padding:5px 3px;border-radius:7px;color:var(--cp-head);background:#ffffff03;text-align:center;}.cp-light .cp-metric-value{background:#0f172a04;}.cp-metric-value strong{font-size:13px;font-weight:850;line-height:1.2;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;}.cp-metric-blue{color:var(--cp-blue);}.cp-metric-amber{color:var(--cp-amber);}.cp-metric-green{color:var(--cp-emerald);}.cp-metric-track{width:85%;height:2px;background:var(--cp-line);border-radius:10px;overflow:hidden;}.cp-metric-track i{display:block;height:100%;background:var(--accent);border-radius:10px;transition:width .4s ease;}.cp-root .cp-metric-best{color:var(--cp-emerald);background:#22c55e13;box-shadow:inset 0 0 0 1px #22c55e30;}.cp-metric-best .cp-metric-track i{background:#22c55e;}.cp-best-mark{font-size:.75em;}.cp-matrix-feature .cp-metric-value strong{font-size:16px;}.cp-matrix-footer{display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px;color:var(--cp-sub);font-size:10px;font-weight:700;padding:9px 4px 0;border-top:1px solid var(--cp-line);}
        .cp-root .cp-analysis{margin-top:16px;border-color:#f59e0b44;}.cp-analysis .cp-analysis-card{background:color-mix(in srgb,var(--accent) 7%,var(--cp-surface2));}.cp-analysis .cp-analysis-card .cp-head{white-space:normal;overflow-wrap:anywhere;}
        @media(max-width:767px){
          .cp-root{padding-top:calc(var(--fcl-navbar-height,56px) + 8px);padding-bottom:24px;}.cp-root .cp-shell{padding-inline:9px;}.cp-root .cp-stage-image{height:min(78svh,620px);background-size:auto 100%;background-position:center;opacity:.94;}.cp-root .cp-stage-shade{height:min(85svh,680px);background:linear-gradient(180deg,#02061729,#02061770 50%,var(--cp-bg));}.cp-root.cp-light .cp-stage-shade{background:linear-gradient(180deg,#ffffff44,#ffffff88 50%,#fff);}
          .cp-root .cp-hero{flex-wrap:wrap;gap:8px;margin-bottom:10px;}.cp-hero-title{gap:8px;}.cp-emblem{width:38px;height:38px;font-size:19px;}.cp-hero h1{font-size:clamp(21px,6vw,28px);margin:2px 0;}.cp-breadcrumb{font-size:10px;}.cp-hero p{font-size:10px;}.cp-count-selector{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:5px 8px;}.cp-count-label{font-size:9px;margin:0;}.cp-count-options{gap:4px;}.cp-count-btn{min-height:32px;padding:6px 13px;font-size:11px;}
          .cp-section-heading{margin-bottom:7px;}.cp-section-heading h2{font-size:16px;}.cp-section-heading p{font-size:10px;}.cp-section-heading>div>div{display:none;}.cp-reset{font-size:10px;padding:7px 9px;}.cp-selector-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:9px;}.cp-root .cp-player-selector{padding:7px;border-radius:11px;}.cp-player-selector .cp-input{font-size:12px;padding-block:7px;min-height:35px;}.cp-player-selector .cp-avatar{width:28px;height:28px;}.cp-player-selector > div:first-of-type{margin-bottom:4px;}.cp-player-selector > div:last-child{margin-top:4px;}.cp-player-selector .cp-dropdown{left:0;right:0;max-height:210px;}.cp-status{margin-bottom:6px;}.cp-status>div:last-child{padding:4px 6px;}.cp-status>div:first-child>span:last-child{font-size:9px;letter-spacing:.03em;}
          .cp-matrix{padding:5px;border-radius:13px;}.cp-matrix-grid{grid-template-columns:repeat(var(--cp-count),minmax(0,1fr));gap:4px;}.cp-matrix-intro{display:none;}.cp-matrix-header{margin-bottom:6px;}.cp-portrait-card{padding:19px 3px 5px;gap:3px;border-radius:9px;}.cp-slot-number{font-size:9px;top:4px;left:4px;padding:1px 4px;}.cp-portrait-card .cp-avatar{width:min(100%,84px);border-radius:9px;}.cp-portrait-card h3{font-size:11px;line-height:1.2;}.cp-portrait-card>small,.cp-portrait-role{font-size:9px;}.cp-portrait-points strong{font-size:clamp(13px,4vw,20px);}.cp-portrait-points small{font-size:8px;}.cp-await{font-size:10px;min-height:80px;}.cp-await>span{font-size:22px;}
          .cp-matrix-row{gap:3px;padding:4px 0;min-height:0;}.cp-metric-label{grid-column:1/-1;justify-content:center;font-size:10px;padding:0 2px;gap:4px;}.cp-metric-value{padding:4px 2px;gap:3px;min-height:24px;border-radius:5px;}.cp-metric-value strong{font-size:11px;}.cp-matrix-feature .cp-metric-value strong{font-size:12px;}.cp-matrix-footer{font-size:9px;padding:6px 2px 0;}.cp-root .cp-analysis{margin-top:10px;padding:12px;}.cp-analysis .cp-analysis-card{padding:12px;}.cp-analysis .cp-text2{line-height:1.65;}.cp-analysis .cp-analysis-note{margin-top:10px;padding:8px;}
        }
        @media(prefers-reduced-motion:reduce){.cp-root .cp-green-title,.cp-root .cp-flood{animation:none;}.cp-root .cp-metric-track i{transition:none;}}

      `}</style>

      {/* ============================================================
          PREMIUM HERO
      ============================================================ */}

      <div className="cp-stage" aria-hidden="true"><div className="cp-stage-image"/><div className="cp-stage-shade"/><div className="cp-flood cp-flood-left"/><div className="cp-flood cp-flood-right"/></div>
      <header className="cp-hero cp-shell">
        <div className="cp-hero-title">
          <div className="cp-emblem" aria-hidden="true">⚔️</div>
          <div className="cp-title-copy">
            <div className="cp-breadcrumb"><Link href="/rankings">← Rankings & MVP</Link><span> / </span><Link href="/players">Player Directory</Link></div>
            <h1 className="cp-head">Player <span className="cp-green-title">Comparison</span></h1>
            <p className="cp-sub">Head to Head · FCL Points · Auction Analysis</p>
          </div>
        </div>
        <div className="cp-count-selector">
          <span className="cp-sub cp-count-label">COMPARE PLAYERS</span>
          <div className="cp-count-options">
            {[2, 3, 4].map(count => <button key={count} type="button" aria-pressed={compareCount === count} onClick={() => handleCountChange(count)} className={`cp-count-btn ${compareCount === count ? "cp-count-active" : ""}`}>{count} জন</button>)}
          </div>
        </div>
      </header>

      {/* ============================================================
          MAIN CONTENT
      ============================================================ */}

      <main className="cp-main cp-shell">
        {/* ============================================================
            SECTION HEADING
        ============================================================ */}

        <div className="cp-section-heading flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-6 rounded-full bg-[#1877F2]" />

              <span className="cp-blue text-[9px] font-black uppercase tracking-[0.2em]">
                BUILD YOUR COMPARISON
              </span>
            </div>

            <h2 className="cp-head text-[23px] font-black tracking-tight sm:text-[30px]">
              Select Your Players
            </h2>

            <p className="cp-sub mt-1.5 text-[11px] sm:text-xs">
              নিচের সার্চ বক্স থেকে ২–৪ জন প্লেয়ার
              নির্বাচন করুন।
            </p>
          </div>

          {/* Reset */}

          {!loading && selectedCount > 0 && (
            <button
              type="button"
              onClick={resetComparison}
              className="cp-reset"
            >
              ↻ Reset Comparison
            </button>
          )}
        </div>

        {/* ============================================================
            LOADING
        ============================================================ */}

        {loading ? (
          <ComparisonSkeleton />
        ) : error ? (
          /* ==========================================================
             ERROR
          ========================================================== */

          <div className="cp-selector flex flex-col items-center justify-center rounded-[28px] border px-5 py-16 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-rose-500/20 bg-rose-500/10 text-4xl">
              ⚠️
            </div>

            <h3 className="cp-head text-xl font-black">
              Player Data Unavailable
            </h3>

            <p className="cp-sub mt-3 max-w-md text-xs leading-6">
              এই মুহূর্তে প্লেয়ারদের তথ্য লোড করা
              যাচ্ছে না। অনুগ্রহ করে আবার চেষ্টা করুন।
            </p>

            <button
              type="button"
              onClick={() =>
                window.location.reload()
              }
              className="mt-6 rounded-xl bg-[#1877F2] px-6 py-3 text-xs font-black text-white transition hover:bg-blue-700"
            >
              🔄 Try Again
            </button>
          </div>
        ) : (
          <>
            {/* ========================================================
                PLAYER SEARCH SELECTORS
            ======================================================== */}

            <div
              ref={searchAreaRef}
              className="cp-selector-grid"
              style={{ "--cp-count": compareCount } as React.CSSProperties}
            >
              {Array.from({
                length: compareCount,
              }).map((_, index) => (
                <PlayerSelector
                  key={index}
                  index={index}
                  players={players}
                  selectedName={
                    selectedNames[index] || ""
                  }
                  searchValue={
                    searchInputs[index] || ""
                  }
                  selectedNames={selectedNames}
                  active={
                    activeDropdownIndex === index
                  }
                  onSearch={handleSearchChange}
                  onSelect={handleSelectPlayer}
                  onFocus={
                    setActiveDropdownIndex
                  }
                  onClear={handleClearPlayer}
                />
              ))}
            </div>

            {/* ========================================================
                COMPARISON STATUS
            ======================================================== */}

            <div className="cp-status flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-6 rounded-full bg-[#1877F2]" />

                <span className="cp-blue text-[10px] font-black uppercase tracking-[0.18em]">
                  HEAD TO HEAD STATISTICS
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-[#1877F2]/20 bg-[#1877F2]/10 px-3.5 py-2">
                <span className="text-sm">
                  ⚔️
                </span>

                <span className="cp-blue text-[11px] font-black">
                  {selectedCount} / {compareCount} Selected
                </span>
              </div>
            </div>

            <ComparisonBoard slots={selectedPlayersBySlot} maxValues={maxValues} selectedCount={selectedCount} />

            {/* ========================================================
                BEST VALUE INFO
            ======================================================== */}

            {canAnalyze && (
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                <span className="text-base">
                  🔥
                </span>

                <p className="cp-sub text-[10px] leading-5 sm:text-xs">
                  সবুজ রঙে চিহ্নিত পরিসংখ্যানগুলো
                  নির্বাচিত প্লেয়ারদের মধ্যে সর্বোচ্চ।
                  সমান সর্বোচ্চ মান থাকলে একাধিক
                  প্লেয়ার Highlight হবে।
                </p>
              </div>
            )}

            {/* ========================================================
                AUCTION ANALYSIS
            ======================================================== */}

            {canAnalyze && (
              <AuctionAnalysis
                selectedPlayers={
                  selectedPlayersList
                }
              />
            )}

            {/* ========================================================
                WAITING FOR COMPARISON
            ======================================================== */}

            {!canAnalyze && (
              <div className="cp-selector cp-waiting mt-4 flex flex-col items-center justify-center rounded-[20px] border px-4 py-5 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-3xl">
                  ⚔️
                </div>

                <h3 className="cp-head text-base font-black">
                  Ready for Comparison?
                </h3>

                <p className="cp-sub mt-2 max-w-md text-xs leading-6">
                  অন্তত ২ জন প্লেয়ার নির্বাচন করলেই
                  বিস্তারিত Performance Analysis এবং
                  Auction Recommendation দেখতে
                  পারবেন।
                </p>
              </div>
            )}

            {/* ========================================================
                BOTTOM FOOTER
            ======================================================== */}

            <div className="mt-6 flex flex-col items-center justify-center gap-2 text-center">
              <div className="flex items-center gap-3">
                <div className="h-px w-12 bg-gradient-to-r from-transparent to-[#1877F2]/40" />

                <span className="text-lg">
                  🏏
                </span>

                <div className="h-px w-12 bg-gradient-to-l from-transparent to-[#1877F2]/40" />
              </div>

              <p className="cp-sub text-[10px] font-black uppercase tracking-[0.2em]">
                Facebook Cricket League
              </p>

              <p className="cp-sub text-[10px]">
                Official Player Comparison &
                Auction Analytics
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}