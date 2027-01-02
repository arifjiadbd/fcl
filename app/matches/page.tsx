"use client";
import { stripDiacritics } from '@/lib/nameNormalize';

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

import dynamic from "next/dynamic";
const MatchHighlightsModal = dynamic(() => import("@/components/MatchHighlightsModal"), { ssr: false });
const SearchMatchListHost = dynamic(() => import("@/components/GlobalSearch").then((m) => m.SearchMatchListHost), { ssr: false });
import type { ReplayMatch } from "@/lib/matchReplay";
import { summaryToReplay } from "@/lib/summaryToReplay";

/* ================================================================
   TYPES
================================================================ */

interface MatchItem {
  id: number;
  date: string;
  year: string;
  month: string;
  title: string;
  category: string;
  summary: string;
  link: string;
  format?: string; // Manual archive format (Google Sheet Column H)
  event?: string; // Series / Tournament Event name (Google Sheet Column I)
  day1?: string;
  day2?: string;
  day3?: string;
  day4?: string;
  day5?: string;
  rawDateVal?: number | string;
}

interface EventGroup {
  key: string;
  kind: "series" | "tournament";
  name: string;
  homePost: MatchItem | null;
  matches: MatchItem[];
  latestDate: string;
  latestTimestamp: number;
  year: string;
  month: string;
  hvmCount: number;
  eomCount: number;
  replayCount: number;
  formats: { name: string; count: number }[];
}

type CatKey =
  | "tournament"
  | "series"
  | "friendly"
  | "test"
  | "home"
  | "other";

/* ================================================================
   CONSTANTS
================================================================ */

// Stadium background image (put the file in /public and set its path here).
const MATCH_BG = "/fcl-header-stadium.webp";

const SIDE_LABEL: Record<string, string> = {
  all: "All Matches",
  tournament: "Tournaments",
  series: "Series",
  friendly: "Friendlies",
  test: "Test Matches",
  home: "Home Posts",
};

const TILE_LABEL: Record<string, string> = {
  all: "Total Matches",
  tournament: "Tournaments",
  series: "Series",
  friendly: "Friendlies",
  test: "Test",
  home: "Home Posts",
};

const TAG_LABEL: Record<string, string> = {
  tournament: "Tournament",
  series: "Series",
  friendly: "Friendly",
  test: "Test",
  home: "Home Post",
  other: "Match",
};

function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current - 1, current, current + 1]);
  const nums = Array.from(set)
    .filter((n) => n >= 1 && n <= total)
    .sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const CATEGORIES = [
  {
    key: "all",
    label: "All Matches",
    short: "All",
    icon: "🌐",
    color: "#1877F2",
  },
  {
    key: "tournament",
    label: "Tournament Home",
    short: "Tournament",
    icon: "🏆",
    color: "#f59e0b",
  },
  {
    key: "series",
    label: "Series Match",
    short: "Series",
    icon: "⚡",
    color: "#1877F2",
  },
  {
    key: "friendly",
    label: "Friendly Match",
    short: "Friendly",
    icon: "🤝",
    color: "#22c55e",
  },
  {
    key: "test",
    label: "Test Match",
    short: "Test",
    icon: "🛡️",
    color: "#f43f5e",
  },
] as const;

const SIDEBAR_CATEGORIES = [
  ...CATEGORIES,
  {
    key: "home",
    label: "Home Posts",
    short: "Home Posts",
    icon: "📌",
    color: "#a855f7",
  },
] as const;

/* ================================================================
   MEDIA QUERY
================================================================ */

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(query);

    const update = () => setMatches(mq.matches);

    update();

    mq.addEventListener("change", update);

    return () => {
      mq.removeEventListener("change", update);
    };
  }, [query]);

  return matches;
}

/* ================================================================
   DATE HELPERS
================================================================ */

function isExcelSerial(val: unknown): boolean {
  if (val === null || val === undefined || val === "") {
    return false;
  }

  const num = Number(val);

  return (
    Number.isFinite(num) &&
    num > 20000 &&
    num < 60000
  );
}

function parseMatchDate(
  dateStr: string | number,
  yearStr: string
): number {
  if (!dateStr) return 0;

  const num = Number(dateStr);

  if (isExcelSerial(dateStr)) {
    const utcDays = Math.floor(num - 25569);

    return utcDays * 86400 * 1000;
  }

  const parsed = Date.parse(String(dateStr));

  if (!Number.isNaN(parsed)) {
    return parsed;
  }

  const parsedWithYear = Date.parse(
    `${dateStr} ${yearStr || ""}`
  );

  if (!Number.isNaN(parsedWithYear)) {
    return parsedWithYear;
  }

  return 0;
}

function formatExcelDate(val: unknown): string {
  if (!val) return "";

  const strVal = String(val).trim();

  // যদি ISO Date string বা সাধারণ ডেট স্ট্রিং হয় (যেমন: 2026-10-29T18:00:00.000Z)
  if (strVal.includes("T") || !Number.isNaN(Date.parse(strVal))) {
    const d = new Date(strVal);
    if (!isNaN(d.getTime())) {
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = MONTHS[d.getUTCMonth()];
      const year = d.getUTCFullYear();
      return `${day} ${month} ${year}`;
    }
  }

  // যদি এক্সেল সিরিয়াল নম্বর হয়
  const num = Number(val);
  if (isExcelSerial(val)) {
    const utcDays = Math.floor(num - 25569);
    const dateInfo = new Date(utcDays * 86400 * 1000);
    const day = String(dateInfo.getUTCDate()).padStart(2, "0");
    return `${day} ${MONTHS[dateInfo.getUTCMonth()]} ${dateInfo.getUTCFullYear()}`;
  }

  return strVal;
}

function getDateParts(
  dateStr: string,
  yearStr: string
) {
  const ts = parseMatchDate(dateStr, yearStr);

  if (!ts) return null;

  const d = new Date(ts);

  if (isExcelSerial(dateStr)) {
    return {
      day: d.getUTCDate(),
      month: d.getUTCMonth(),
      year: d.getUTCFullYear(),
    };
  }

  return {
    day: d.getUTCDate(),
    month: d.getUTCMonth(),
    year: d.getUTCFullYear(),
  };
}

function getGroupLabel(match: MatchItem): string {
  const parts = getDateParts(
    match.date,
    match.year
  );

  if (parts) {
    return `${MONTHS[parts.month]} ${parts.year}`;
  }

  if (match.month && match.year) {
    return `${match.month} ${match.year}`;
  }

  return "Undated";
}

/* ================================================================
   CATEGORY HELPERS
================================================================ */

function getCategoryStyle(category: string) {
  const c = (category || "").toLowerCase();

  if (c.includes("tournament")) {
    return {
      key: "tournament" as CatKey,
      icon: "🏆",
      color: "#f59e0b",
    };
  }

  if (c.includes("series")) {
    return {
      key: "series" as CatKey,
      icon: "⚡",
      color: "#1877F2",
    };
  }

  if (c.includes("friendly")) {
    return {
      key: "friendly" as CatKey,
      icon: "🤝",
      color: "#22c55e",
    };
  }

  if (c.includes("test")) {
    return {
      key: "test" as CatKey,
      icon: "🛡️",
      color: "#f43f5e",
    };
  }

  return {
    key: "other" as CatKey,
    icon: "📌",
    color: "#64748b",
  };
}

/* ================================================================
   SUMMARY HIGHLIGHTS
================================================================ */

function renderHighlightedParts(text: string) {
  if (!text) return null;

  const parts = text.split(
    /(\*\*[\s\S]*?\*\*|\*[^*]+\*)/g
  );

  return parts.map((part, index) => {
    if (
      part.startsWith("**") &&
      part.endsWith("**") &&
      part.length >= 4
    ) {
      const clean = part.slice(2, -2).trim();

      return (
        <span
          key={index}
          className="match-highlight mx-0.5 my-0.5 inline-block rounded-md px-1.5 py-0.5 font-extrabold"
        >
          {clean}
        </span>
      );
    }

    if (
      part.startsWith("*") &&
      part.endsWith("*") &&
      !part.startsWith("**")
    ) {
      const clean = part.slice(1, -1).trim();

      return (
        <span
          key={index}
          className="match-highlight mx-0.5 my-0.5 inline-block rounded-md px-1.5 py-0.5 font-extrabold"
        >
          {clean}
        </span>
      );
    }

    return <span key={index}>{part}</span>;
  });
}

function renderTextWithHighlights(text: string) {
  if (!text) {
    return (
      <p className="match-muted">
        No match summary available.
      </p>
    );
  }

  const lines = text.split("\n");

  return lines.map((line, index) => {
    const trimmed = line.trim();

    if (!trimmed) {
      return <div key={index} className="h-3" />;
    }

    const isDialogLine =
      /^[^:\n]+:\s/.test(trimmed);

    if (isDialogLine) {
      const colonIndex = trimmed.indexOf(":");

      const speaker = trimmed.substring(
        0,
        colonIndex + 1
      );

      const dialogue = trimmed.substring(
        colonIndex + 1
      );

      return (
        <p
          key={index}
          className="my-2 break-words leading-7"
        >
          <strong className="match-highlight mr-1 inline-block rounded-md px-2 py-0.5 font-extrabold">
            {speaker}
          </strong>

          <span>
            {renderHighlightedParts(dialogue)}
          </span>
        </p>
      );
    }

    return (
      <p
        key={index}
        className="my-1.5 break-words leading-7"
      >
        {renderHighlightedParts(trimmed)}
      </p>
    );
  });
}

/* ================================================================
   CATEGORY BADGE
================================================================ */

function CatBadge({
  category,
  small = false,
}: {
  category: string;
  small?: boolean;
}) {
  const style = getCategoryStyle(category);

  return (
    <span
      className={`match-category-badge inline-flex max-w-full items-center gap-1.5 truncate rounded-lg border font-black ${
        small
          ? "px-2 py-1 text-[9px]"
          : "px-3 py-1.5 text-[10px]"
      }`}
      style={
        {
          "--accent": style.color,
          borderColor: `${style.color}55`,
          backgroundColor: `${style.color}13`,
        } as React.CSSProperties
      }
    >
      <span>{style.icon}</span>

      <span className="truncate">
        {category || "Match"}
      </span>
    </span>
  );
}

/* ================================================================
   DATE BOX
================================================================ */

function DateBox({
  match,
  size = "lg",
}: {
  match: MatchItem;
  size?: "sm" | "lg";
}) {
  const parts = getDateParts(
    match.date,
    match.year
  );

  const style = getCategoryStyle(match.category);

  return (
    <div
      className={`match-date-box flex shrink-0 flex-col items-center justify-center rounded-2xl border ${
        size === "lg"
          ? "h-[68px] w-[68px]"
          : "h-[58px] w-[58px]"
      }`}
      style={
        {
          "--accent": style.color,
          borderColor: `${style.color}40`,
          backgroundColor: `${style.color}12`,
        } as React.CSSProperties
      }
    >
      <span
        className={`font-black leading-none ${
          size === "lg"
            ? "text-[26px]"
            : "text-[22px]"
        }`}
      >
        {parts
          ? String(parts.day).padStart(2, "0")
          : "—"}
      </span>

      <span className="mt-1 text-[10px] font-black tracking-wider">
        {parts
          ? MONTHS_SHORT[parts.month]
          : (match.month || "")
              .slice(0, 3)
              .toUpperCase()}
      </span>
    </div>
  );
}

/* ================================================================
   ANIMATED NUMBER
================================================================ */

function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    const from = current.current;
    const to = value;
    const duration = 750;
    const t0 = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(from + (to - from) * eased);
      current.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{shown}</>;
}

/* ================================================================
   STATISTICS TILE
================================================================ */

function StatTile({
  category,
  count,
  active,
  onClick,
}: {
  category: (typeof CATEGORIES)[number];
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`mx-tile flex min-w-[118px] flex-1 items-center gap-3 px-3.5 py-3 text-left xl:min-w-0 ${
        active ? "mx-tile-active" : ""
      }`}
      style={{ "--accent": category.color } as React.CSSProperties}
    >
      <span
        className="mx-tile-ico"
        style={{ borderColor: `${category.color}66`, backgroundColor: `${category.color}22` }}
      >
        {category.icon}
      </span>

      <span className="relative z-10 flex min-w-0 flex-col">
        <span className="text-[26px] font-black leading-none tabular-nums text-white">
          <AnimatedNumber value={count} />
        </span>
        <span className="mt-1 truncate text-[11px] font-semibold text-slate-300">
          {TILE_LABEL[category.key]}
        </span>
      </span>
    </button>
  );
}

// Shared replay eligibility: cards and modal use exactly the same result.
const replayCache = new WeakMap<MatchItem, ReplayMatch | null>();
function getReplay(match: MatchItem): ReplayMatch | null {
  if (replayCache.has(match)) return replayCache.get(match) ?? null;
  let replay: ReplayMatch | null = null;
  const clean = (match.summary || "").normalize("NFKC").replace(/\r\n?/g, "\n");
  const normalized = clean.split("\n").map(line => {
    const heading = line.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().replace(/\s+/g, " ");
    if (/^(?:1ST|FIRST|INNINGS 1)\s*(?:INNINGS)?$/i.test(heading)) return "1ST INNINGS";
    if (/^(?:2ND|SECOND|INNINGS 2)\s*(?:INNINGS)?$/i.test(heading)) return "2ND INNINGS";
    if (/^(?:3RD|THIRD|INNINGS 3)\s*(?:INNINGS)?$/i.test(heading)) return "3RD INNINGS";
    if (/^(?:4TH|FOURTH|INNINGS 4)\s*(?:INNINGS)?$/i.test(heading)) return "4TH INNINGS";
    if (/^MATCH (?:INFO|SUMMARY|INFORMATION)$/i.test(heading)) return "MATCH INFO";
    if (/^(?:TEAM )?SQUADS?$/i.test(heading)) return "SQUAD";
    return line;
  }).join("\n");
  for (const candidate of [match, {...match, summary: normalized}]) {
    try { replay = summaryToReplay(candidate) ?? null; } catch { replay = null; }
    if (replay) break;
  }
  replayCache.set(match, replay);
  return replay;
}
function matchMeta(match: MatchItem) {
  const summary = match.summary || "";
  const format = match.format?.trim() || summary.match(/(?:match\s+)?format\s*[:：]\s*([^\r\n]+)/i)?.[1]?.trim();
  const duration = summary.match(/(?:match\s+)?duration\s*[:：]\s*([^\r\n]+)/i)?.[1]?.trim();
  const result = summary.match(/\bresults?\s*(?:[:：]|[~=>-]+)\s*([^\r\n]+)/i)?.[1]?.trim();
  return {format, duration, result};
}
/* ---------- player nickname resolver (Bengali + English directory matching) ---------- */
interface PlayerDirectoryEntry {
  name: string;
  nickName?: string;
}

const BN_ALIASES: Record<string, string> = {
  'আশিকুর': 'ashikur', 'আশিক': 'ashik', 'রহমান': 'rahman', 'তন্ময়': 'tonmoy', 'তন্ময়': 'tonmoy',
  'আরিফ': 'arif', 'জিয়াদ': 'jiad', 'জিয়াদ': 'jiad', 'রাশেদ': 'rashed', 'শাকিল': 'shakil',
  'শোভন': 'shovon', 'সিয়াম': 'siyam', 'সিয়াম': 'siyam', 'রাকিবুল': 'rakibul', 'রাকিব': 'rakib',
  'ইসলাম': 'islam', 'মো': 'md', 'মোহাম্মদ': 'mohammad', 'মুহাম্মদ': 'mohammad',
  'নাহিদ': 'nahid', 'সাইফুল্লাহ': 'saifullah', 'সুস্ময়': 'susmoy', 'সুস্ময়': 'susmoy', 'পল': 'paul',
  'জাহিদ': 'zaheed', 'হাসান': 'hasan', 'রাইয়ান': 'raian', 'রাইয়ান': 'raian', 'জাবির': 'jabir',
  'শাহরিয়ার': 'shahriar', 'শাহরিয়ার': 'shahriar', 'খান': 'khan', 'আসিফ': 'asif', 'ইকবাল': 'iqbal',
  'সাদরুল': 'sadrul', 'আনাম': 'anam', 'কামিল': 'kamil', 'আহমেদ': 'ahmed', 'তারেক': 'tarek',
  'প্রিন্স': 'prince', 'সোহেল': 'sohel', 'সোহান': 'sohan', 'সোহাগ': 'shohag', 'হিটলার': 'hetlar',
  'ফয়সাল': 'foysal', 'ফয়সাল': 'foysal', 'জুমন': 'jumon', 'তোফায়েল': 'tofayel', 'তোফায়েল': 'tofayel',
  'সুমন': 'sumon', 'কামাল': 'kamal', 'হোসেন': 'hossain', 'শিশির': 'shishir', 'জোবায়ের': 'zobayer',
  'জোবায়ের': 'zobayer', 'সৈয়দ': 'sayed', 'সৈয়দ': 'sayed', 'আনোয়ার': 'anwar', 'আনোয়ার': 'anwar',
  'শান্ত': 'shanto', 'তানভীর': 'tanvir', 'জাহিন': 'jahin', 'চৌধুরী': 'chowdhury', 'খোকন': 'khokon',
  'সানি': 'sunny', 'সাকিব': 'sakib', 'মাহবুবুর': 'mahabubur', 'আকাশ': 'akash', 'নূর': 'nur',
};
const BN_CONSONANTS: Record<string, string> = {
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng', 'চ': 'ch', 'ছ': 'ch', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n', 'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm', 'য': 'y', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh',
  'স': 's', 'হ': 'h', 'য়': 'y', 'য়': 'y', 'ড়': 'r', 'ড়': 'r', 'ঢ়': 'rh', 'ঢ়': 'rh', 'ৎ': 't',
};
const BN_VOWELS: Record<string, string> = {
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
  'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'ং': 'ng', 'ঃ': '', 'ঁ': 'n', '়': '',
};
const NAME_PREFIXES = new Set(['md', 'mohammad', 'mohammed', 'muhammad', 'mr', 'sk', 'sheikh', 'dr']);

function translitPlayerName(v: string): string {
  const cleaned = (v || '')
    .normalize('NFC')
    .replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi, ' ')
    .replace(/[ঃ:.]/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return cleaned
    .split(' ')
    .map((word) => {
      const w = word.normalize('NFC');
      if (BN_ALIASES[w]) return BN_ALIASES[w];
      if (!/[ঀ-৿]/.test(w)) return w;
      const bnStem = w.replace(/(?:দের|ের|কে|রা|টা|টি|গুলো|গুলা|র|ও|ই)$/, '');
      if (bnStem.length >= 2 && BN_ALIASES[bnStem]) return BN_ALIASES[bnStem];
      let out = '';
      const chars = Array.from(w);
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i], next = chars[i + 1];
        if (BN_CONSONANTS[ch]) {
          out += BN_CONSONANTS[ch];
          if (next === '্') i++;
          else if (next && !(next in BN_VOWELS)) out += 'o';
        } else {
          out += BN_VOWELS[ch] ?? ch;
        }
      }
      return out.replace(/়/g, '');
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function playerTokens(v: string): string[] {
  return translitPlayerName(v)
    .split(' ')
    .filter((t) => t.length >= 2 && !NAME_PREFIXES.has(t));
}

function editSim(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const aa = Array.from(a), bb = Array.from(b);
  let row = Array.from({ length: bb.length + 1 }, (_, i) => i);
  for (let i = 0; i < aa.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < bb.length; j++) {
      next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (aa[i] === bb[j] ? 0 : 1)));
    }
    row = next;
  }
  return 1 - row[bb.length] / Math.max(aa.length, bb.length);
}

const GENERIC_SURNAME_TOKENS = new Set([
  'khan', 'ahmed', 'islam', 'hossain', 'rahman', 'hasan', 'alam',
  'mia', 'miah', 'uddin', 'ali', 'sheikh', 'chowdhury', 'sarkar', 'sarker',
  'mahmud', 'karim', 'ab', 'paul', 'roy', 'das', 'sen', 'dey', 'saha', 'bose', 'nath', 'deb', 'barua', 'ghosh', 'biswas',
]);

const STRICT_NAME_CANON: Record<string, string> = {
  ziad: 'jiad', jiad: 'jiad',
  siam: 'siyam', siyam: 'siyam',
  zahid: 'zaheed', zaheed: 'zaheed',
  shakib: 'sakib', sakib: 'sakib',
  shovon: 'shovon', shuvon: 'shovon', shobhon: 'shovon',
  tofael: 'tofayel', tofayel: 'tofayel', tufayel: 'tofayel',
  tonmay: 'tonmoy', tonmoy: 'tonmoy', tanmoy: 'tonmoy',
  hasan: 'hasan', hassan: 'hasan',
  hossen: 'hossain', hossin: 'hossain', husain: 'hossain', hussain: 'hossain', hossain: 'hossain',
  ahmad: 'ahmed', ahammed: 'ahmed', ahammad: 'ahmed', ahmed: 'ahmed',
  mahmud: 'mahmud', mahmood: 'mahmud',
  faisal: 'foysal', foysal: 'foysal', foysol: 'foysal', faysal: 'foysal',
  nayem: 'naieem', naeem: 'naieem', nayim: 'naieem', naieem: 'naieem',
  ridoy: 'ridoy', hridoy: 'ridoy',
  rakib: 'rakib', raqib: 'rakib',
  rakibul: 'rakibul', rokibul: 'rakibul',
  mahabubur: 'mahabubur', mahbubur: 'mahabubur',
  raiyan: 'raian', raian: 'raian',
  rayhan: 'raihan', raihan: 'raihan',
  jobayer: 'zobayer', jubayer: 'zobayer', zubayer: 'zobayer', zobayer: 'zobayer',
  sohag: 'shohag', shohag: 'shohag',
  shishir: 'shishir', sisir: 'shishir',
  sagar: 'sagar', sagor: 'sagar', shagor: 'sagar',
  sumon: 'sumon', shumon: 'sumon',
  susmoy: 'susmoy', shusmoy: 'susmoy',
  niamul: 'niamul', neyamul: 'niamul',
  noor: 'nur', nur: 'nur',
  ashik: 'ashik', ashiq: 'ashik',
  ashikur: 'ashikur', ashiqur: 'ashikur',
  tanvir: 'tanvir', tanveer: 'tanvir',
  shahriar: 'shahriar', sahriar: 'shahriar',
  saifullah: 'saifullah', saifulla: 'saifullah',
  sayed: 'sayed', syed: 'sayed',
};

function canonStrictToken(t: string): string {
  return STRICT_NAME_CANON[t] || t;
}

/**
 * Strict token equality:
 * - Exact match after canonical Bangla/English spelling normalization
 * - NEVER fuzzy-merges 4-6 letter lookalikes (Kamil != Kamal, Nahid != Zahid, Sakib != Rakib, Sumon != Jumon, Sadrul != Badrul, Rubel != Rabel)
 * - Only allows 1-char typo on 7+ letter tokens sharing the exact same first letter
 */
function strictNameTokEq(a: string, b: string): boolean {
  const ca = canonStrictToken(a);
  const cb = canonStrictToken(b);
  if (!ca || !cb) return false;
  if (ca === cb) return true;
  return ca.length >= 7 && cb.length >= 7 && ca[0] === cb[0] && editSim(ca, cb) >= 0.87;
}

function uniqueCanonTokens(v: string): string[] {
  const out: string[] = [];
  for (const t of playerTokens(v)) {
    const c = canonStrictToken(t);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

function comparePlayerNames(a: string, b: string): number {
  const ta = uniqueCanonTokens(a);
  const tb = uniqueCanonTokens(b);
  if (!ta.length || !tb.length) {
    const xa = translitPlayerName(a), xb = translitPlayerName(b);
    return xa && xb && xa === xb ? 1 : 0;
  }
  const hitA = ta.filter((t) => tb.some((u) => strictNameTokEq(t, u))).length;
  const hitB = tb.filter((t) => ta.some((u) => strictNameTokEq(t, u))).length;
  const da = ta.filter((t) => !GENERIC_SURNAME_TOKENS.has(t));
  const db = tb.filter((t) => !GENERIC_SURNAME_TOKENS.has(t));
  const distHit = da.filter((t) => db.some((u) => strictNameTokEq(t, u))).length;
  if (hitA === ta.length && hitB === tb.length) return 1;
  if (distHit === 0) return 0;
  if (hitA === ta.length || hitB === tb.length) return ta.length >= 2 && tb.length >= 2 ? 0.95 : 0.91;
  if (distHit >= 2 && hitA === da.length) return 0.92;
  return 0;
}

function createNickResolver(directory: PlayerDirectoryEntry[]) {
  const cache = new Map<string, { key: string; nick: string }>();

  const prepared = directory
    .filter((p) => p && typeof p.name === 'string' && p.name.trim())
    .map((p) => {
      const pToks = uniqueCanonTokens(p.name);
      const pDist = pToks.filter((t) => !GENERIC_SURNAME_TOKENS.has(t));
      const pNickToks = uniqueCanonTokens(p.nickName || '');
      const pNickDist = pNickToks.filter((t) => !GENERIC_SURNAME_TOKENS.has(t));
      const canonKey = pToks.join(' ') || translitPlayerName(p.name);
      return { p, pToks, pDist, pNickToks, pNickDist, canonKey };
    });

  const genericFallbackDisplay = /^(?:khan|ahmed|ahmad|islam|hossain|hossen|hossin|rahman|hasan|hassan|alam|mia|miah|uddin|ali|sheikh|chowdhury|sarkar|sarker|mahmud|karim|ab|paul|roy|das|sen|dey|saha|bose|nath|deb|barua|ghosh|biswas|খান|আহমেদ|ইসলাম|হোসেন|রহমান|হাসান|আলম|মিয়া|মিয়া|উদ্দিন|আলী|শেখ|চৌধুরী|সরকার|পল|রায়|দাস|সেন|দে|সাহা|বড়ুয়া)$/i;

  const pickFallbackNick = (src: string) => {
    const parts = src.trim().split(/\s+/).filter((w) => !NAME_PREFIXES.has(w.toLowerCase().replace(/\./g, '')));
    if (!parts.length) return src;
    const nonGen = parts.filter((w) => !genericFallbackDisplay.test(w));
    const pool = nonGen.length ? nonGen : parts;
    const chosen = pool[pool.length - 1] || pool[0];
    return /^[a-z]{2,}$/.test(chosen) ? chosen[0].toUpperCase() + chosen.slice(1) : chosen;
  };

  return (rawName: string): { key: string; nick: string } => {
    const cleanRaw = (rawName || '').replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi, '').trim();
    if (!cleanRaw) return { key: '', nick: 'Unknown' };
    if (cache.has(cleanRaw)) return cache.get(cleanRaw)!;

    const qToks = uniqueCanonTokens(cleanRaw);
    const qDist = qToks.filter((t) => !GENERIC_SURNAME_TOKENS.has(t));

    type Candidate = {
      entry: (typeof prepared)[number];
      score: number;
      distHitAll: number;
      distConflict: number;
      qInP: number;
    };
    const candidates: Candidate[] = [];

    if (qToks.length > 0) {
      for (const entry of prepared) {
        const { pToks, pDist, pNickToks, pNickDist } = entry;
        if (!pToks.length) continue;

        const qInP = qToks.filter((t) => pToks.some((u) => strictNameTokEq(t, u))).length;
        const pInQ = pToks.filter((t) => qToks.some((u) => strictNameTokEq(t, u))).length;
        const distHitName = qDist.filter((t) => pDist.some((u) => strictNameTokEq(t, u))).length;
        const distHitAll = qDist.filter(
          (t) => pDist.some((u) => strictNameTokEq(t, u)) || pNickDist.some((u) => strictNameTokEq(t, u))
        ).length;
        const distConflict = qDist.filter(
          (t) => !pDist.some((u) => strictNameTokEq(t, u)) && !pNickDist.some((u) => strictNameTokEq(t, u))
        ).length;

        const exactNick =
          pNickToks.length > 0 &&
          pNickDist.length > 0 &&
          qToks.length === pNickToks.length &&
          qToks.every((t) => pNickToks.some((u) => strictNameTokEq(t, u)));

        const nickInQ =
          pNickDist.length > 0 &&
          pNickDist.every((u) => qToks.some((t) => strictNameTokEq(u, t)));

        let s = 0;
        if (qToks.length === pToks.length && qInP === qToks.length && pInQ === pToks.length) {
          s = 1.0;
        } else if (exactNick) {
          s = 0.98;
        } else if (qInP === qToks.length && distHitName >= 1) {
          s = qToks.length >= 2 ? 0.96 : 0.92;
        } else if (pInQ === pToks.length && distHitName >= 1 && distConflict === 0) {
          s = pToks.length >= 2 ? 0.95 : 0.89;
        } else if (nickInQ && distConflict === 0) {
          s = qToks.length >= 2 ? 0.96 : 0.94;
        } else if (distHitAll >= 2 && distConflict === 0) {
          s = 0.93;
        }

        if (s > 0) {
          candidates.push({ entry, score: s, distHitAll, distConflict, qInP });
        }
      }
    }

    candidates.sort(
      (a, b) =>
        b.score - a.score ||
        b.distHitAll - a.distHitAll ||
        a.distConflict - b.distConflict ||
        b.qInP - a.qInP
    );

    const best = candidates[0] || null;
    const second = candidates[1] || null;
    const isAmbiguous =
      !!best &&
      !!second &&
      best.score - second.score < 0.025 &&
      best.entry.canonKey !== second.entry.canonKey;

    const matched = best && best.score >= 0.88 && !isAmbiguous ? best.entry : null;

    let key = qToks.join(' ') || translitPlayerName(cleanRaw) || cleanRaw.toLowerCase();
    let nick = cleanRaw;

    if (matched) {
      key = matched.canonKey || key;
      const nk = (matched.p.nickName || '').trim();
      if (nk && nk !== '—' && Array.from(nk).length >= 2) {
        nick = nk;
      } else if (matched.p.name && !/[ঀ-৿]/.test(matched.p.name)) {
        nick = pickFallbackNick(matched.p.name);
      } else {
        nick = pickFallbackNick(cleanRaw);
      }
    } else {
      nick = pickFallbackNick(cleanRaw);
    }

    const res = { key, nick };
    cache.set(cleanRaw, res);
    return res;
  };
}

/* ---------- Dual-layer Exact vs. Related search engine (Bangla ↔ English) ---------- */
type SearchMatchTier = "exact" | "related";

const SEARCH_EN_CANON: Record<string, string> = {
  ziad: "jiad", jiad: "jiad", zia: "jiad",
  siam: "siyam", siyam: "siyam",
  zahid: "zaheed", zaheed: "zaheed",
  shakib: "sakib", sakib: "sakib",
  shovon: "shovon", shuvon: "shovon", shobhon: "shovon",
  tofael: "tofayel", tofayel: "tofayel", tufayel: "tofayel",
  tonmay: "tonmoy", tonmoy: "tonmoy", tanmoy: "tonmoy",
  hasan: "hasan", hassan: "hasan",
  hossen: "hossain", hossin: "hossain", husain: "hossain", hussain: "hossain", hossain: "hossain",
  ahmad: "ahmed", ahammed: "ahmed", ahammad: "ahmed", ahmed: "ahmed",
  mahmud: "mahmud", mahmood: "mahmud",
  faisal: "foysal", foysal: "foysal", foysol: "foysal",
  nayem: "naieem", naeem: "naieem", nayim: "naieem", naieem: "naieem",
  ridoy: "ridoy", hridoy: "ridoy",
  rakib: "rakib", raqib: "rakib",
  raiyan: "raian", raian: "raian",
  rayhan: "raihan", raihan: "raihan",
  jobayer: "zobayer", jubayer: "zobayer", zubayer: "zobayer", zobayer: "zobayer",
  sohag: "shohag", shohag: "shohag",
  sagar: "sagar", sagor: "sagar", shagor: "sagar",
  sumon: "sumon", shumon: "sumon",
  susmoy: "susmoy", shusmoy: "susmoy",
  niamul: "niamul", neyamul: "niamul",
  noor: "nur", nur: "nur",
  ashik: "ashik", ashiq: "ashik",
  ashikur: "ashikur", ashiqur: "ashikur",
  tanvir: "tanvir", tanveer: "tanvir",
  shahriar: "shahriar", sahriar: "shahriar",
  saifullah: "saifullah", saifulla: "saifullah",
};

function canonSearchToken(token: string): string {
  return SEARCH_EN_CANON[token] || token;
}

function searchTokEq(a: string, b: string): boolean {
  const ca = canonSearchToken(a);
  const cb = canonSearchToken(b);
  if (ca === cb) return true;
  return ca.length >= 7 && cb.length >= 7 && ca[0] === cb[0] && editSim(ca, cb) >= 0.87;
}

function searchQueryTokens(input: string): string[] {
  return playerTokens(input).map(canonSearchToken);
}

function resolveSearchPlayer(query: string, directory: PlayerDirectoryEntry[]): PlayerDirectoryEntry | null {
  const cleanQ = query.trim();
  if (cleanQ.length < 2 || !directory.length) return null;
  const qTokens = searchQueryTokens(cleanQ);
  if (!qTokens.length) return null;
  const qTrans = translitPlayerName(cleanQ);
  const qCanon = canonSearchToken(qTrans);

  let best: PlayerDirectoryEntry | null = null;
  let bestScore = 0;
  let secondScore = 0;

  for (const p of directory) {
    if (!p?.name) continue;
    const pNickTrans = translitPlayerName(p.nickName || "");
    const pNickTokens = searchQueryTokens(p.nickName || "");
    const pNameTokens = searchQueryTokens(p.name);
    const pNickCanon = canonSearchToken(pNickTrans);

    let s = 0;
    if (pNickCanon && pNickCanon.length >= 3 && qCanon === pNickCanon) {
      s = 0.98;
    } else if (
      pNickTokens.length > 0 &&
      pNickTokens.length === qTokens.length &&
      qTokens.every((qt) => pNickTokens.some((nt) => searchTokEq(qt, nt)))
    ) {
      s = 0.97;
    } else if (
      pNameTokens.length > 0 &&
      qTokens.every((qt) => pNameTokens.some((pt) => searchTokEq(qt, pt)))
    ) {
      s = qTokens.length === pNameTokens.length ? 0.99 : qTokens.length >= 2 ? 0.95 : 0.91;
    } else {
      const hitQ = qTokens.filter((qt) =>
        pNameTokens.some((pt) => searchTokEq(qt, pt)) || pNickTokens.some((nt) => searchTokEq(qt, nt))
      ).length;
      if (hitQ > 0) {
        s = hitQ === qTokens.length ? 0.92 : 0.45 + (hitQ / Math.max(qTokens.length, pNameTokens.length)) * 0.35;
      }
    }

    if (s > bestScore) {
      secondScore = bestScore;
      bestScore = s;
      best = p;
    } else if (s > secondScore) {
      secondScore = s;
    }
  }

  if (!best) return null;
  if (bestScore >= 0.9 && (bestScore - secondScore >= 0.04 || secondScore < 0.88)) return best;
  if (bestScore >= 0.84 && bestScore - secondScore >= 0.1) return best;
  return null;
}

interface MatchSearchRecord {
  rawLower: string;
  rawWordSet: Set<string>;
  rawWords: string[];
  bodyWordSet: Set<string>;
  bodyWords: string[];
  playerLines: { raw: string; tokens: string[] }[];
}

function buildMatchSearchRecord(match: MatchItem): MatchSearchRecord {
  const combinedRaw = `${match.title || ""} ${match.event || ""} ${match.summary || ""}`;
  const rawLower = combinedRaw.normalize("NFC").toLowerCase();
  const rawWords = rawLower.match(/[\p{L}\p{N}]+/gu) ?? [];
  const rawWordSet = new Set(rawWords);

  const bodyTrans = translitPlayerName(combinedRaw);
  const bodyWords = Array.from(
    new Set(
      bodyTrans
        .split(" ")
        .filter((w) => w.length >= 2)
        .map(canonSearchToken)
    )
  );
  const bodyWordSet = new Set(bodyWords);

  const playerLines: { raw: string; tokens: string[] }[] = [];
  const seenNames = new Set<string>();
  const addPlayerLine = (rawName: string) => {
    const cleaned = rawName
      .replace(/^\s*\d+[.)]\s*/, "")
      .replace(/\*|\((?:c|vc|wk|c\/wk|impact[^)]*)\)/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned || cleaned.length < 2) return;
    const key = cleaned.toLowerCase();
    if (seenNames.has(key)) return;
    const tokens = searchQueryTokens(cleaned);
    if (!tokens.length) return;
    seenNames.add(key);
    playerLines.push({ raw: cleaned, tokens });
  };

  const scorePattern = /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*(\d{1,2})\s*(?:d|dec(?:lared)?)?\s*\(\s*(\d{1,3}(?:\.\d)?)\s*(?:ov(?:ers?)?\.?)?\s*\)/i;
  const batterPattern = /^(.+?)\s+(\d{1,3})\s*\(\s*\d*\s*\)\s+\d{1,2}\s+\d{1,2}\s*$/;
  const bowlingPattern = /^(.+?)\s+(\d{1,2}\.\d)\s+\d{1,3}\s+\d{1,2}(?:\s*\([^)]*\))*\s*[^\p{L}\p{N}]*$/u;

  let section: "batting" | "bowling" | "squad" | "fow" | "other" = "other";
  const lines = (match.summary || "").replace(/\r/g, "").split("\n");
  for (const rawLine of lines) {
    const line = rawLine.replace(/\*\*/g, "").replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, "").trim();
    if (!line || /^[-=\s]+$/.test(line)) continue;

    const momM = line.match(/^(?:mom|man of the match|cpom|cool player of the match)\s*[:：]\s*(.+)$/i);
    if (momM) {
      addPlayerLine(momM[1]);
      section = "other";
      continue;
    }
    if (/squad\s*:/i.test(line)) { section = "squad"; continue; }
    const sc = line.match(scorePattern);
    if (sc && !/^total\b/i.test(sc[1])) { section = "batting"; continue; }
    if (/^bowler\b/i.test(line)) { section = "bowling"; continue; }
    if (/^batter\b|^batsman\b/i.test(line)) { section = "batting"; continue; }
    if (/^(?:fall of wickets|fow)\b/i.test(line)) { section = "fow"; continue; }
    if (/^(?:maidens?|special\s*performers?|target|results?|thanks|toss|total|match info|1st innings|2nd innings|penalt)/i.test(line)) {
      section = "other";
      continue;
    }

    if (section === "batting") {
      const bm = line.match(batterPattern);
      if (bm) addPlayerLine(bm[1]);
    } else if (section === "bowling") {
      const bwm = line.match(bowlingPattern);
      if (bwm) addPlayerLine(bwm[1]);
    } else if (section === "squad") {
      if (/^\d+[.)]\s*/.test(line)) addPlayerLine(line);
    } else if (section === "fow") {
      const fm = line.match(/\(\s*([^,]+?)\s*,/);
      if (fm) addPlayerLine(fm[1]);
    }
  }

  return { rawLower, rawWordSet, rawWords, bodyWordSet, bodyWords, playerLines };
}

function classifyPlayerLine(
  lt: string[],
  qTokens: string[],
  resolvedPlayer: PlayerDirectoryEntry | null
): SearchMatchTier | null {
  if (!lt.length || !qTokens.length) return null;
  const lineHasAllQ = qTokens.every((q) => lt.some((l) => searchTokEq(l, q)));

  if (resolvedPlayer) {
    const pt = searchQueryTokens(resolvedPlayer.name);
    const nt = searchQueryTokens(resolvedPlayer.nickName || "");
    const pAll = [...pt, ...nt];
    const hitLine = lt.filter((l) => pAll.some((p) => searchTokEq(l, p))).length;
    const hitPlayer = pt.filter((p) => lt.some((l) => searchTokEq(l, p))).length;
    const conflicts = lt.length - hitLine;
    const nickExact = nt.length > 0 && nt.every((n) => lt.some((l) => searchTokEq(l, n)));

    // Exact: line cleanly belongs to the resolved player
    if (conflicts === 0 && hitLine > 0) {
      if (hitLine >= 2 || lineHasAllQ || nickExact || (pt.length > 0 && hitPlayer === pt.length)) {
        return "exact";
      }
    }
    if (pt.length >= 2 && hitPlayer === pt.length) return "exact";
    if (lineHasAllQ && (qTokens.length >= 2 || conflicts === 0 || nickExact)) return "exact";

    // Related: shares a meaningful token (e.g. shared surname), substring inside longer name (e.g. Arif -> Ariful/Sharif), or close spelling
    if (lt.some((l) => l.length >= 4 && pAll.some((p) => searchTokEq(l, p)))) return "related";
    if (qTokens.some((q) => q.length >= 3 && lt.some((l) => l !== q && (l.includes(q) || q.includes(l))))) {
      return "related";
    }
    if (qTokens.some((q) => q.length >= 4 && lt.some((l) => l.length >= 4 && editSim(l, q) >= 0.72))) {
      return "related";
    }
    return null;
  }

  // No single resolved player (e.g. shared name "Shanto", or general term)
  if (lineHasAllQ) return "exact";
  if (qTokens.some((q) => q.length >= 3 && lt.some((l) => l !== q && (l.includes(q) || q.includes(l))))) {
    return "related";
  }
  if (qTokens.some((q) => q.length >= 4 && lt.some((l) => l.length >= 4 && editSim(l, q) >= 0.74))) {
    return "related";
  }
  return null;
}

function classifyMatchSearch(
  rec: MatchSearchRecord,
  query: string,
  resolvedPlayer: PlayerDirectoryEntry | null
): { tier: SearchMatchTier; hint?: string } | null {
  const qClean = query.normalize("NFC").trim().toLowerCase();
  if (!qClean) return { tier: "exact" };

  const qRawWords = qClean.match(/[\p{L}\p{N}]+/gu) ?? [];
  const qTokens = searchQueryTokens(qClean);

  // 1. Check extracted player lines first (Squad / Batting / Bowling / MOM / CPOM / FOW)
  let relatedHint: string | undefined;
  for (const pl of rec.playerLines) {
    const tier = classifyPlayerLine(pl.tokens, qTokens, resolvedPlayer);
    if (tier === "exact") return { tier: "exact" };
    if (tier === "related" && !relatedHint) relatedHint = pl.raw;
  }

  // 2. Whole-word exact check on Title / Event / Full Summary (never matches substrings like Arif inside Ariful/Sharif)
  const rawWholeHit =
    qRawWords.length > 0 &&
    qRawWords.every((w) => rec.rawWordSet.has(w));
  const transWholeHit =
    qTokens.length > 0 &&
    qTokens.every((t) => rec.bodyWordSet.has(t));

  if (resolvedPlayer) {
    const pt = searchQueryTokens(resolvedPlayer.name);
    const nt = searchQueryTokens(resolvedPlayer.nickName || "");
    const fullNameInBody = pt.length >= 2 && pt.every((t) => rec.bodyWordSet.has(t));
    const nickInBody = nt.length > 0 && nt.every((t) => t.length >= 3 && rec.bodyWordSet.has(t));

    if (fullNameInBody || nickInBody || (rawWholeHit && !relatedHint) || (transWholeHit && !relatedHint)) {
      return { tier: "exact" };
    }
  } else if (rawWholeHit || transWholeHit) {
    return { tier: "exact" };
  }

  // 3. Related / Nearby matches (separate tab & pagination)
  if (relatedHint) return { tier: "related", hint: relatedHint };

  if (qClean.length >= 2 && rec.rawLower.includes(qClean)) {
    const subWord = rec.rawWords.find((w) => w.includes(qClean) && w !== qClean);
    return { tier: "related", hint: subWord };
  }

  if (qTokens.length > 0) {
    for (const qt of qTokens) {
      if (qt.length < 3) continue;
      const subTrans = rec.bodyWords.find((bw) => bw !== qt && (bw.includes(qt) || qt.includes(bw)));
      if (subTrans) return { tier: "related", hint: subTrans };
    }
  }

  if (qTokens.length > 1) {
    const partialWord = qTokens.find((qt) => qt.length >= 4 && rec.bodyWordSet.has(qt));
    if (partialWord) return { tier: "related", hint: partialWord };
  }

  return null;
}

/* ---------- extra sort / filter helpers (read-only analysis of the summary text) ---------- */
type SortKey = "newest" | "oldest" | "hvm" | "eom" | "highest" | "lowest" | "title";
const SORT_LABEL: Record<SortKey, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  hvm: "HVM (High Voltage Match)",
  eom: "EOM (Extra Ordinary Match)",
  highest: "Highest Team Total",
  lowest: "Lowest Team Total",
  title: "Title A → Z",
};
const RESULT_TYPES = ["Chasing win", "Defending win", "Tie / Draw", "No result", "Not recorded"] as const;

function formatKeyOf(match: MatchItem): string {
  const manual = match.format?.trim();
  const raw = matchMeta(match).format || "";
  const normalize = (value: string) => {
    const compact = value.replace(/\s+/g, "").toUpperCase();
    if (/^(?:ODI|T\d+)\+?$/.test(compact)) return compact;
    if (/^(test|tournament|series)$/i.test(value)) return value[0].toUpperCase() + value.slice(1).toLowerCase();
    return value;
  };
  if (manual) return normalize(manual);
  const token = raw.match(/\b(?:ODI|T\s?\d+)\s*\+?(?![\w+])|\b(?:Test|\d{1,2}\s*-?\s*overs?)\b/i)?.[0]?.trim();
  if (!token) return raw ? "Other" : "Not recorded";
  const overs = token.replace(/\s+/g, "").match(/^(\d+)-?overs?$/i);
  return overs ? `${overs[1]} Overs` : normalize(token);
}

function formatSortRank(fmt: string): [number, number, string] {
  const low = fmt.toLowerCase().trim();
  if (low === "odi") return [0, 0, low];
  if (low === "odi+") return [0, 1, low];
  if (low.startsWith("odi")) return [0, 2, low];
  if (low === "t20") return [1, 0, low];
  if (low === "t20+") return [1, 1, low];
  if (low.startsWith("t20")) return [1, 2, low];
  if (/^t\d+/.test(low)) {
    const num = parseInt(low.slice(1), 10) || 0;
    const plus = low.endsWith("+") ? 1 : 0;
    return [2, (100 - num) * 2 + plus, low];
  }
  if (low === "test" || low.startsWith("test")) return [3, 0, low];
  if (low === "series") return [4, 0, low];
  if (low === "tournament") return [4, 1, low];
  if (low === "not recorded") return [6, 0, low];
  return [5, 0, low];
}

function sortFormatNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const ra = formatSortRank(a);
    const rb = formatSortRank(b);
    if (ra[0] !== rb[0]) return ra[0] - rb[0];
    if (ra[1] !== rb[1]) return ra[1] - rb[1];
    return ra[2].localeCompare(rb[2]);
  });
}

function formatToneOf(fmt: string): { icon: string; tone: "all" | "odi" | "t20" | "test" | "other" } {
  const low = fmt.toLowerCase().trim();
  if (low === "all") return { icon: "✨", tone: "all" };
  if (low.startsWith("odi")) return { icon: "🏏", tone: "odi" };
  if (low.startsWith("t20") || /^t\d+/.test(low)) return { icon: "🔥", tone: "t20" };
  if (low.startsWith("test")) return { icon: "🛡️", tone: "test" };
  return { icon: "🎯", tone: "other" };
}

interface MatchNumberInfo {
  label: string;
  order: number;
  knockout: boolean;
  isDay?: boolean;
}

const BN_DIGITS: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};
const toAsciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => BN_DIGITS[d] ?? d);

function matchNumberInfoOf(match: MatchItem): MatchNumberInfo | null {
  if (isHomePost(match)) return null;
  const rawLines = (match.summary || "").replace(/\r/g, "").split("\n");
  const headLines: string[] = [];
  for (const raw of rawLines) {
    const ln = raw.trim();
    if (!ln) continue;
    if (/^(?:1st|first)\s*innings\b|\bbatter\b|\bbatsman\b|\bsquad\b|\btoss\s*:/i.test(ln)) break;
    headLines.push(ln);
    if (headLines.length >= 12) break;
  }
  const headText = toAsciiDigits(headLines.join("\n"));
  const titleText = toAsciiDigits(match.title || "");

  const parseFrom = (src: string, allowBareM: boolean): MatchNumberInfo | null => {
    if (!src) return null;
    // 1. Knockout / Playoff stage badges
    const km = src.match(
      /\b(grand\s*final|super\s*final|(?:1st|2nd|first|second)\s*semi[\s-]*final|semi[\s-]*final(?:\s*\d+)?|qualifier\s*\d+|eliminator(?:\s*\d+)?|3rd\s*place(?:\s*playoff)?|final(?:\s*match)?)\b(?!\s*(?:over|ball|scorecard|summary))/i
    );
    if (km) {
      const cleaned = km[1].replace(/\s+/g, " ").trim().toUpperCase().replace(/\s+MATCH$/, "");
      if (cleaned.includes("GRAND FINAL")) return { label: "GRAND FINAL", order: 999, knockout: true };
      if (cleaned.includes("SUPER FINAL")) return { label: "SUPER FINAL", order: 999, knockout: true };
      if (cleaned === "FINAL") return { label: "FINAL", order: 998, knockout: true };
      const qm = cleaned.match(/(\d+)$/);
      return { label: cleaned, order: 900 + (qm ? Number(qm[1]) : 0), knockout: true };
    }

    // 2. Numbered matches: "MATCH 1", "Match No: 2", "1st Match", "2nd T20+", "(ODI-M3)", "ম্যাচ ২"
    const mm =
      src.match(/(?:\bmatch|ম্যাচ)\s*(?:no\.?\s*)?[:\-–#]?\s*0*(\d{1,2})\b/i) ||
      src.match(/\b0*(\d{1,2})(?:st|nd|rd|th)\s+(?:match|odi\+?|t20\+?|t\d+\+?|test)\b/i) ||
      src.match(/\((?:odi|t20|t10|test|dhamaka)[\w+\s]*[-–\s]m0*(\d{1,2})\)/i) ||
      (allowBareM ? src.match(/\bm0*(\d{1,2})\b/i) : null);

    if (mm) {
      const num = Number(mm[1]);
      if (num >= 1 && num <= 99) {
        return { label: `MATCH ${num}`, order: num, knockout: false };
      }
    }

    // 3. Test Match Day badge: "DAY 1 STUMPS", "Day 1 Start Time", "Day-1", "Day 1 ·", "দিন ১"
    const dm =
      src.match(/(?:^|\n|\s)day\s*[-–:]?\s*0*([1-9])\s*(?:stumps|start\s*time|[·•:\-–]|$|\))/im) ||
      src.match(/\bday\s*-\s*0*([1-9])\b/i) ||
      src.match(/(?:\bday|দিন)\s*[-–:]?\s*0*([1-9])\b/i);
    if (dm && (/\btest\b/i.test(match.format || "") || /\btest\b/i.test(match.category || "") || /\btest\b/i.test(src) || /\bstumps\b/i.test(src))) {
      const dayNum = Number(dm[1]);
      if (dayNum >= 1 && dayNum <= 9) {
        return { label: `DAY-${dayNum}`, order: dayNum, knockout: false, isDay: true };
      }
    }
    return null;
  };

  const fullSummaryTail = toAsciiDigits((match.summary || "").slice(-400));
  return parseFrom(headText, false) || parseFrom(titleText, true) || parseFrom(fullSummaryTail, false);
}

function cleanCardTitleOf(match: MatchItem, hasMatchNo: boolean): string {
  let t = (match.title || "").trim();
  if (hasMatchNo) {
    t = t
      .replace(/\s*\((?:odi|t20|t10|test|dhamaka|match)[^)]*[-–\s]?m?\d{1,2}\)\s*$/i, "")
      .replace(/\s*\(\s*match\s*#?\d{1,2}\s*\)\s*$/i, "")
      .trim();
  }
  return t || match.title || "";
}

function resultTypeOf(match: MatchItem): (typeof RESULT_TYPES)[number] {
  const r = (matchMeta(match).result || "").toLowerCase();
  if (!r) return "Not recorded";
  if (/\b(tie|tied|draw|drawn|super over)\b/.test(r)) return "Tie / Draw";
  if (/no result|abandon|cancel/.test(r)) return "No result";
  if (/\bwon by\s+\d+\s+wickets?\b/.test(r)) return "Chasing win";
  if (/\bwon by\s+\d+\s+runs?\b/.test(r)) return "Defending win";
  return "Not recorded";
}
function hvmMarginOf(match: MatchItem): number | null {
  const r = matchMeta(match).result || match.summary || "";
  const runWin = r.match(/\bwon by\s+(\d+)\s+runs?\b/i);
  if (runWin) {
    const runs = Number(runWin[1]);
    if (runs >= 1 && runs <= 10) return runs;
  }
  if (/\bwon by\s+1\s+wickets?\b/i.test(r)) return 1;
  return null;
}

function isHvmMatch(match: MatchItem): boolean {
  return hvmMarginOf(match) !== null;
}

function teamTotalsOf(match: MatchItem): number[] {
  const totals: number[] = [];
  const scorePattern = /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*\d{1,2}\s*\(\s*\d{1,2}\.\d\s*(?:ov(?:ers?)?\.?)?\s*\)/i;
  const lines = (match.summary || "").replace(/\r/g, "").split("\n");
  for (const raw of lines) {
    const line = raw.replace(/\*\*/g, "").replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, "").trim();
    const m = line.match(scorePattern);
    if (m && !/^(?:total|opening|stumps|day\s*\d+)\b/i.test(m[1].trim())) {
      const val = Number(m[2]);
      if (Number.isFinite(val)) totals.push(val);
    }
  }
  if (!totals.length) {
    const replay = getReplay(match);
    if (replay) {
      for (const inn of replay.innings) {
        if (Number.isFinite(inn.total)) totals.push(inn.total);
      }
    }
  }
  return totals;
}

function highestTotalOf(match: MatchItem): number {
  const totals = teamTotalsOf(match);
  return totals.length ? Math.max(...totals) : -1;
}

function lowestTotalOf(match: MatchItem): number {
  const totals = teamTotalsOf(match).filter((n) => n > 0);
  return totals.length ? Math.min(...totals) : Number.POSITIVE_INFINITY;
}

interface TeamScoreSummary {
  team: string;
  short: string;
  innings: { total: number; wickets: number; overs: string }[];
  isWinner: boolean;
}

function shortTeamLabel(name: string): string {
  const clean = name.replace(/\bteam\b/gi, "").trim();
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
  if (!words.length) return name.slice(0, 4).toUpperCase();
  if (words.length === 1) return Array.from(words[0]).slice(0, 4).join("").toUpperCase();
  return words.map((w) => Array.from(w)[0]).join("").slice(0, 4).toUpperCase();
}

function teamScoresOf(match: MatchItem): TeamScoreSummary[] {
  const scorePattern = /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*(\d{1,2})\s*(?:d|dec(?:lared)?)?\s*\(\s*(\d{1,3}(?:\.\d)?)\s*(?:ov(?:ers?)?\.?)?\s*\)/i;
  const order: string[] = [];
  const map = new Map<string, { team: string; innings: { total: number; wickets: number; overs: string }[] }>();

  const addInnings = (teamRaw: string, total: number, wickets: number, overs: string) => {
    const team = teamRaw.replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s+/g, " ").trim();
    if (!team || /^(?:total|opening|stumps|day\s*\d+)\b/i.test(team)) return;
    const key = team.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (!key) return;
    if (!map.has(key)) {
      order.push(key);
      map.set(key, { team, innings: [] });
    }
    map.get(key)!.innings.push({ total, wickets, overs });
  };

  const lines = (match.summary || "").replace(/\r/g, "").split("\n");
  for (const raw of lines) {
    const line = raw.replace(/\*\*/g, "").replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, "").trim();
    const m = line.match(scorePattern);
    if (m) {
      addInnings(m[1], Number(m[2]), Number(m[3]), m[4]);
    }
  }

  if (order.length === 0) {
    const replay = getReplay(match);
    if (replay) {
      for (const inn of replay.innings) {
        addInnings(inn.team, inn.total, inn.wickets, inn.overs);
      }
    }
  }

  const resultStr = (matchMeta(match).result || "").toLowerCase();
  const winnerName = resultStr.match(/^(.+?)\s+won\b/i)?.[1]?.replace(/[^\p{L}\p{N}]/gu, "") || "";

  return order.slice(0, 2).map((key) => {
    const item = map.get(key)!;
    const isWinner =
      !!winnerName &&
      (key === winnerName ||
        (key.length >= 4 && winnerName.includes(key)) ||
        (winnerName.length >= 4 && key.includes(winnerName)));
    return {
      team: item.team,
      short: shortTeamLabel(item.team),
      innings: item.innings,
      isWinner,
    };
  });
}

type NickResolverFn = (rawName: string) => { key: string; nick: string };
type PerfFilterKey =
  | "All"
  | "hattrick"
  | "century"
  | "fifty"
  | "maiden"
  | "wickets3"
  | "sixes4"
  | "allround"
  | "duck3"
  | "hvm";

const PERF_FILTER_LABEL: Record<PerfFilterKey, string> = {
  All: "All Performances",
  hattrick: "🎩 Hat-trick",
  century: "💯 Century (100+)",
  fifty: "🏏 Fifty (50+ / Combined)",
  maiden: "🛡️ Maiden Over",
  wickets3: "🎯 3+ Wickets (Over / 4+ Match)",
  sixes4: "💥 Power Hitting (4+ Sixes)",
  allround: "🌟 All-Rounder (20+ R & 2+ W)",
  duck3: "🦆 Bowling Collapse (3+ Ducks)",
  hvm: "🔥 High Voltage (Close Finish)",
};

interface EomTag {
  kind: "century" | "fifty" | "wickets" | "hattrick" | "maiden";
  label: string;
}

interface MatchPerfAnalysis {
  tags: EomTag[];
  hasHatTrick: boolean;
  hasCentury: boolean;
  hasFifty: boolean;
  hasMaiden: boolean;
  hasThreeWickets: boolean;
  hasPowerHitting: boolean;
  hasAllRounder: boolean;
  hasCollapse: boolean;
}

function analyzeMatchPerformance(match: MatchItem, resolveNick: NickResolverFn): MatchPerfAnalysis {
  const tags: EomTag[] = [];

  type BatRec = {
    nick: string;
    playerKey: string;
    teamKey: string;
    totalRuns: number;
    maxInningsRuns: number;
    inningsCount: number;
    singleFifties: number;
    singleHundreds: number;
    totalSixes: number;
  };
  type BowlRec = {
    nick: string;
    playerKey: string;
    teamKey: string;
    totalWickets: number;
    maxSpellWickets: number;
    legalBalls: number;
    spells: number;
    hasHatTrick: boolean;
    maidens: number;
  };

  const batMap = new Map<string, BatRec>();
  const bowlMap = new Map<string, BowlRec>();
  let totalDucks = 0;

  const normTeamKey = (t?: string) =>
    (t || "")
      .replace(/\*\*/g, "")
      .replace(/\b(?:1st|2nd|3rd|4th|first|second|third|fourth)\s*innings\b/gi, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .toLowerCase();

  const replay = getReplay(match);
  const isTestMatch =
    !!replay?.isTest ||
    /\btest\b/i.test(match.format || "") ||
    /\btest\b/i.test(match.category || "") ||
    /\btest\b/i.test(match.title || "") ||
    /\bday\s*\d+\s*stumps\b/i.test(match.summary || "");

  const addBatEntry = (
    rawName: string,
    runs: number,
    sixes: number,
    notOut: boolean,
    teamKey: string,
    seenInInnings: Set<string>
  ) => {
    if (runs === 0 && !notOut) totalDucks += 1;
    const { key, nick } = resolveNick(rawName);
    if (!key) return;
    const scopedKey = `${teamKey}|${key}`;
    // Prevent duplicate batter rows within the same single innings
    if (seenInInnings.has(scopedKey)) return;
    seenInInnings.add(scopedKey);

    const rec = batMap.get(scopedKey) ?? {
      nick,
      playerKey: key,
      teamKey,
      totalRuns: 0,
      maxInningsRuns: 0,
      inningsCount: 0,
      singleFifties: 0,
      singleHundreds: 0,
      totalSixes: 0,
    };
    rec.nick = nick;
    rec.totalRuns += runs;
    rec.maxInningsRuns = Math.max(rec.maxInningsRuns, runs);
    rec.inningsCount += 1;
    rec.totalSixes += sixes;
    if (runs >= 50) rec.singleFifties += 1;
    if (runs >= 100) rec.singleHundreds += 1;
    batMap.set(scopedKey, rec);
  };

  const getOrCreateBowl = (rawName: string, teamKey: string): { scopedKey: string; rec: BowlRec } | null => {
    const { key, nick } = resolveNick(rawName);
    if (!key) return null;
    const scopedKey = `${teamKey}|${key}`;
    const rec = bowlMap.get(scopedKey) ?? {
      nick,
      playerKey: key,
      teamKey,
      totalWickets: 0,
      maxSpellWickets: 0,
      legalBalls: 0,
      spells: 0,
      hasHatTrick: false,
      maidens: 0,
    };
    rec.nick = nick;
    bowlMap.set(scopedKey, rec);
    return { scopedKey, rec };
  };

  const markHatTrickByName = (rawName: string) => {
    const { key, nick } = resolveNick(rawName);
    if (!key) return;
    let found = false;
    for (const rec of bowlMap.values()) {
      if (rec.playerKey === key) {
        rec.hasHatTrick = true;
        found = true;
      }
    }
    if (!found) {
      bowlMap.set(`special|${key}`, {
        nick,
        playerKey: key,
        teamKey: "special",
        totalWickets: 0,
        maxSpellWickets: 0,
        legalBalls: 0,
        spells: 0,
        hasHatTrick: true,
        maidens: 0,
      });
    }
  };

  // PRIMARY SOURCE: Use battle-tested summaryToReplay (handles 1-4 Test innings, 5-col 0s batting, 4-col O M R W bowling, Maidens, Day/Stumps exclusion)
  if (replay && replay.innings.length > 0) {
    const uniqueTeams: string[] = [];
    for (const inn of replay.innings) {
      const tk = normTeamKey(inn.team);
      if (tk && !uniqueTeams.includes(tk)) uniqueTeams.push(tk);
    }

    replay.innings.forEach((inn, idx) => {
      const batTeamKey = normTeamKey(inn.team) || `team-${idx % 2}`;
      const bowlTeamKey =
        uniqueTeams.find((t) => t !== batTeamKey) || `team-${(idx + 1) % 2}`;

      const seenBatInInn = new Set<string>();
      for (const b of inn.batters) {
        addBatEntry(b.name, b.runs, b.sixes || 0, b.out === false, batTeamKey, seenBatInInn);
      }

      const innMaidensByKey = new Map<string, number>();
      for (const f of inn.bowlingFigures ?? []) {
        const entry = getOrCreateBowl(f.name, bowlTeamKey);
        if (!entry) continue;
        const { scopedKey, rec } = entry;
        const [ovWhole = 0, ovBalls = 0] = String(f.overs || "0").split(".").map(Number);
        rec.totalWickets += f.wickets;
        rec.maxSpellWickets = Math.max(rec.maxSpellWickets, f.wickets);
        rec.legalBalls += (ovWhole || 0) * 6 + (ovBalls || 0);
        rec.spells += 1;
        if (
          (f as { hatTrick?: boolean }).hatTrick ||
          /\b(?:h|hat[\s-]*trick)\b/i.test(f.remark || "")
        ) {
          rec.hasHatTrick = true;
        }
        const explicitM = typeof f.maidens === "number" && f.maidens > 0 ? f.maidens : 0;
        const inferredM = (ovWhole || 0) >= 1 && (ovBalls || 0) === 0 && f.runs === 0 ? ovWhole || 1 : 0;
        const figM = Math.max(explicitM, inferredM);
        if (figM > 0) {
          innMaidensByKey.set(scopedKey, (innMaidensByKey.get(scopedKey) || 0) + figM);
        }
      }

      for (const mEntry of inn.maidens ?? []) {
        const entry = getOrCreateBowl(mEntry.name, bowlTeamKey);
        if (!entry) continue;
        const prev = innMaidensByKey.get(entry.scopedKey) || 0;
        innMaidensByKey.set(entry.scopedKey, Math.max(prev, Number(mEntry.count) || 1));
      }

      for (const [scopedKey, mCount] of innMaidensByKey.entries()) {
        const rec = bowlMap.get(scopedKey);
        if (rec) rec.maidens += mCount;
      }
    });

    for (const sp of replay.specialPerformers ?? []) {
      const combined = `${sp.label}: ${sp.text}`;
      const ht = combined.match(/^hat[\s-]*trick\s*:\s*([^(]+)/i);
      if (ht) markHatTrickByName(ht[1].trim());
    }
  } else {
    // FALLBACK SOURCE (only when summaryToReplay cannot form a replay)
    const scorePattern =
      /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*(\d{1,2})\s*(?:d|dec(?:lared)?)?\s*\(\s*(\d{1,3}(?:\.\d)?)\s*(?:ov(?:ers?)?\.?)?\s*\)/i;
    const batterPattern =
      /^(.+?)\s+(\d{1,3})\s*\(\s*(\d*)\s*\)\s+(\d{1,2})\s+(\d{1,2})(?:\s+(\d{1,3}))?\s*$/;
    const bowlingPattern4 =
      /^(.+?)\s+(\d{1,2}(?:\.\d)?)\s+(\d{1,2})\s+(\d{1,3})\s+(\d{1,2})((?:\s*(?:[-–—]\s*)?\([^)]*\))*)\s*[^\p{L}\p{N}]*$/u;
    const bowlingPattern3 =
      /^(.+?)\s+(\d{1,2}(?:\.\d)?)\s+(\d{1,3})\s+(\d{1,2})((?:\s*(?:[-–—]\s*)?\([^)]*\))*)\s*[^\p{L}\p{N}]*$/u;

    const maxInn = isTestMatch ? 4 : 2;
    let inningsSeen = 0;
    let curBatTeam = "team-0";
    let curBowlTeam = "team-1";
    const teamList: string[] = [];
    let seenBatInInn = new Set<string>();
    let section: "batting" | "bowling" | "maidens" | "special" | "other" = "other";
    const lines = (match.summary || "").replace(/\r/g, "").split("\n");

    for (const raw of lines) {
      const line = raw.replace(/\*\*/g, "").replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, "").trim();
      if (!line || /^[-=\s]+$/.test(line)) continue;
      if (/^(?:opening|stumps|day\s*\d+\s*stumps|day\s*\d+\s*[·•\-–:])\b/i.test(line)) {
        section = "other";
        continue;
      }
      const sc = line.match(scorePattern);
      if (sc && !/^(?:total|opening|stumps|day\s*\d+)\b/i.test(sc[1].trim())) {
        if (inningsSeen >= maxInn) break;
        inningsSeen += 1;
        curBatTeam = normTeamKey(sc[1]) || `team-${(inningsSeen - 1) % 2}`;
        if (!teamList.includes(curBatTeam)) teamList.push(curBatTeam);
        curBowlTeam = teamList.find((t) => t !== curBatTeam) || `team-${inningsSeen % 2}`;
        seenBatInInn = new Set<string>();
        section = "batting";
        continue;
      }
      if (/^bowler\b/i.test(line)) { section = "bowling"; continue; }
      if (/^batter\b|^batsman\b/i.test(line)) { section = "batting"; continue; }
      if (/^maidens?\s*:?/i.test(line)) {
        section = "maidens";
        const inline = line.replace(/^maidens?\s*:?\s*/i, "").trim();
        const mm = inline.match(/^(.+?)\s*[:\-–]\s*(\d+)\s*$/);
        if (mm) {
          const entry = getOrCreateBowl(mm[1].trim(), curBowlTeam);
          if (entry) entry.rec.maidens = Math.max(entry.rec.maidens, Number(mm[2]) || 1);
        }
        continue;
      }
      if (/^special\s*performers?\s*:?/i.test(line)) { section = "special"; continue; }
      if (/^(?:fall of wickets|fow|target|results?|mom|cpom|thanks|toss|total)\b/i.test(line)) {
        section = "other";
        continue;
      }

      if (section === "maidens") {
        const mm = line.match(/^(.+?)\s*[:\-–]\s*(\d+)\s*$/);
        if (mm) {
          const entry = getOrCreateBowl(mm[1].trim(), curBowlTeam);
          if (entry) entry.rec.maidens = Math.max(entry.rec.maidens, Number(mm[2]) || 1);
        }
      } else if (section === "special") {
        const htLine = line.match(/^hat[\s-]*trick\s*:\s*([^(]+)/i);
        if (htLine) markHatTrickByName(htLine[1].trim());
      } else if (section === "batting") {
        const bm = line.match(batterPattern);
        if (bm) {
          const rawBat = bm[1].trim();
          addBatEntry(rawBat, Number(bm[2]), Number(bm[5] || 0), rawBat.endsWith("*"), curBatTeam, seenBatInInn);
        }
      } else if (section === "bowling") {
        const b4 = line.match(bowlingPattern4);
        const b3 = b4 ? null : line.match(bowlingPattern3);
        if (b4 || b3) {
          const bName = (b4 ? b4[1] : b3![1]).trim();
          const ovStr = b4 ? b4[2] : b3![2];
          const explicitM = b4 ? Number(b4[3]) : 0;
          const runsConceded = Number(b4 ? b4[4] : b3![3]);
          const wickets = Number(b4 ? b4[5] : b3![4]);
          const remarkStr = (b4 ? b4[6] : b3![5]) || "";
          const entry = getOrCreateBowl(bName, curBowlTeam);
          if (entry) {
            const [ovWhole = 0, ovBalls = 0] = ovStr.split(".").map(Number);
            entry.rec.totalWickets += wickets;
            entry.rec.maxSpellWickets = Math.max(entry.rec.maxSpellWickets, wickets);
            entry.rec.legalBalls += (ovWhole || 0) * 6 + (ovBalls || 0);
            entry.rec.spells += 1;
            if (/\b(?:h|hat[\s-]*trick)\b/i.test(remarkStr)) entry.rec.hasHatTrick = true;
            const inferredM = (ovWhole || 0) >= 1 && (ovBalls || 0) === 0 && runsConceded === 0 ? ovWhole || 1 : 0;
            entry.rec.maidens += Math.max(explicitM, inferredM);
          }
        }
      }
    }
  }

  // 1. 100+ Century & 50+ Batting (single innings OR combined across 2 innings by the SAME player on the SAME team)
  const centuryPlayers: string[] = [];
  const fiftyPlayers: string[] = [];
  let hasPowerHitting = false;
  for (const rec of batMap.values()) {
    if (rec.totalSixes >= 4) hasPowerHitting = true;
    if (rec.totalRuns >= 100) {
      centuryPlayers.push(
        rec.singleHundreds === 0 && rec.inningsCount >= 2 ? `${rec.nick} (${rec.inningsCount})` : rec.nick
      );
    } else if (rec.totalRuns >= 50) {
      if (rec.singleFifties >= 2 || (rec.singleFifties === 0 && rec.inningsCount >= 2)) {
        fiftyPlayers.push(`${rec.nick} (${rec.inningsCount})`);
      } else {
        fiftyPlayers.push(rec.nick);
      }
    }
  }
  if (centuryPlayers.length) {
    tags.push({ kind: "century", label: `100+ (${centuryPlayers.join(", ")})` });
  }
  if (fiftyPlayers.length) {
    tags.push({ kind: "fifty", label: `50+ (${fiftyPlayers.join(", ")})` });
  }

  // 2. 5W+ & 4W+ Bowling — strictly separate 5+ wicket hauls from 4-wicket hauls!
  const fiveWicketPlayers: string[] = [];
  const fourWicketPlayers: string[] = [];
  let hasThreeWickets = false;
  for (const rec of bowlMap.values()) {
    if (rec.maxSpellWickets >= 3 || rec.totalWickets >= 4) hasThreeWickets = true;
    if (rec.totalWickets >= 5) {
      const oversCount = Math.max(Math.ceil(rec.legalBalls / 6), rec.spells);
      fiveWicketPlayers.push(oversCount >= 2 ? `${rec.nick} (${oversCount} Ov)` : rec.nick);
    } else if (rec.totalWickets === 4) {
      const oversCount = Math.max(Math.ceil(rec.legalBalls / 6), rec.spells);
      fourWicketPlayers.push(oversCount >= 2 ? `${rec.nick} (${oversCount} Ov)` : rec.nick);
    }
  }
  if (fiveWicketPlayers.length) {
    tags.push({ kind: "wickets", label: `5W+ (${fiveWicketPlayers.join(", ")})` });
  }
  if (fourWicketPlayers.length && (!isTestMatch || fiveWicketPlayers.length === 0)) {
    const label4 = fiveWicketPlayers.length > 0 ? `4W (${fourWicketPlayers.join(", ")})` : `4W+ (${fourWicketPlayers.join(", ")})`;
    tags.push({ kind: "wickets", label: label4 });
  }

  // 3. Hat-trick
  const hatTrickPlayers: string[] = [];
  for (const rec of bowlMap.values()) {
    if (rec.hasHatTrick) hatTrickPlayers.push(rec.nick);
  }
  if (hatTrickPlayers.length) {
    tags.push({ kind: "hattrick", label: `Hat-trick (${hatTrickPlayers.join(", ")})` });
  }

  // 4. Maiden Over
  const maidenPlayers: string[] = [];
  for (const rec of bowlMap.values()) {
    if (rec.maidens > 0) {
      maidenPlayers.push(rec.maidens >= 2 ? `${rec.nick} (${rec.maidens}M)` : rec.nick);
    }
  }
  if (maidenPlayers.length) {
    tags.push({ kind: "maiden", label: `Maiden (${maidenPlayers.join(", ")})` });
  }

  // 5. All-Rounder (20+ runs AND 2+ wickets by the SAME player)
  let hasAllRounder = false;
  for (const bRec of batMap.values()) {
    if (bRec.totalRuns >= 20) {
      for (const bwRec of bowlMap.values()) {
        if (bwRec.playerKey === bRec.playerKey && bwRec.totalWickets >= 2) {
          hasAllRounder = true;
          break;
        }
      }
      if (hasAllRounder) break;
    }
  }

  return {
    tags,
    hasHatTrick: hatTrickPlayers.length > 0,
    hasCentury: centuryPlayers.length > 0,
    hasFifty: centuryPlayers.length > 0 || fiftyPlayers.length > 0,
    hasMaiden: maidenPlayers.length > 0,
    hasThreeWickets,
    hasPowerHitting,
    hasAllRounder,
    hasCollapse: totalDucks >= 3,
  };
}
function eomTagsOf(match: MatchItem, resolveNick: NickResolverFn): EomTag[] {
  return analyzeMatchPerformance(match, resolveNick).tags;
}

function matchesPerfFilter(match: MatchItem, perfKey: PerfFilterKey, resolveNick: NickResolverFn): boolean {
  if (perfKey === "All") return true;
  if (perfKey === "hvm") return isHvmMatch(match);
  const a = analyzeMatchPerformance(match, resolveNick);
  if (perfKey === "hattrick") return a.hasHatTrick;
  if (perfKey === "century") return a.hasCentury;
  if (perfKey === "fifty") return a.hasFifty;
  if (perfKey === "maiden") return a.hasMaiden;
  if (perfKey === "wickets3") return a.hasThreeWickets;
  if (perfKey === "sixes4") return a.hasPowerHitting;
  if (perfKey === "allround") return a.hasAllRounder;
  if (perfKey === "duck3") return a.hasCollapse;
  return true;
}

function isEomMatch(match: MatchItem, resolveNick: NickResolverFn): boolean {
  return eomTagsOf(match, resolveNick).length > 0;
}

function isHomePost(match: MatchItem): boolean {
  const cat = (match.category || "").toLowerCase();
  if (/\bhome\b/.test(cat)) return true;
  const styleKey = getCategoryStyle(match.category).key;
  if ((styleKey === "series" || styleKey === "tournament") && teamScoresOf(match).length === 0 && !getReplay(match)) {
    return true;
  }
  return false;
}

function normalizeEventKey(name: string): string {
  return (name || "")
    .toLowerCase()
    .replace(/[\s–—-]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function eventNameOf(match: MatchItem): string {
  const ev = (match.event || "").trim();
  if (ev) return ev;
  if (isHomePost(match)) return (match.title || "").trim();
  return "";
}

function specialPerformersOf(match: MatchItem): { label: string; text: string }[] {
  const out: { label: string; text: string }[] = [];
  const lines = (match.summary || "").replace(/\r/g, "").split("\n");
  let inSpecial = false;
  for (const raw of lines) {
    const line = raw.replace(/\*\*/g, "").replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, "").trim();
    if (!line || /^[-=\s>]+$/.test(line)) {
      if (/^>{2,}/.test(line)) inSpecial = false;
      continue;
    }
    if (/^special\s*performers?\s*:?/i.test(line)) {
      inSpecial = true;
      const inline = line.replace(/^special\s*performers?\s*:?\s*/i, "").trim();
      if (inline) out.push({ label: "Special", text: inline });
      continue;
    }
    if (inSpecial) {
      if (/^(?:thanks|results?|mom|cpom|target|toss|[12](?:st|nd)\s+innings)\b/i.test(line)) {
        inSpecial = false;
        continue;
      }
      const m = line.match(/^([^:]{2,36}):\s*(.+)$/);
      if (m) out.push({ label: m[1].trim(), text: m[2].trim() });
      else if (/\p{L}/u.test(line)) out.push({ label: "Special", text: line });
    }
  }
  return out;
}

function homeExcerptOf(match: MatchItem, maxLen = 135): string {
  const lines = (match.summary || "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[*#_]/g, "").trim())
    .filter((l) => l.length > 3 && !/^https?:\/\//i.test(l));
  const joined = lines.slice(0, 3).join(" · ").replace(/\s+/g, " ").trim();
  if (joined.length <= maxLen) return joined;
  return `${joined.slice(0, maxLen).trim()}…`;
}

function EventFolderCard({
  group,
  index,
  onOpen,
}: {
  group: EventGroup;
  index: number;
  onOpen: (group: EventGroup) => void;
}) {
  const isTour = group.kind === "tournament";
  const accent = isTour ? "#f59e0b" : "#1877F2";
  const icon = isTour ? "🏆" : "⚡";
  const label = isTour ? "Tournament" : "Series";
  const fakeMatchForDate = group.matches[0] || group.homePost || ({
    id: 0,
    date: group.latestDate,
    year: group.year,
    month: group.month,
    title: group.name,
    category: label,
    summary: "",
    link: "",
  } as MatchItem);
  const latestMatch = group.matches[0];
  const previewText = latestMatch
    ? `Latest: ${latestMatch.title}`
    : group.homePost
    ? homeExcerptOf(group.homePost, 120)
    : "";

  return (
    <button
      type="button"
      onClick={() => onOpen(group)}
      className="mx-card mx-folder-card group"
      style={
        {
          "--accent": accent,
          animationDelay: `${Math.min(index, 11) * 55}ms`,
        } as React.CSSProperties
      }
    >
      <div className="mx-card-top">
        <DateBox match={fakeMatchForDate} size="sm" />

        <div className="relative z-10 min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="mx-dot" />
              <span
                className="truncate text-[11px] font-extrabold"
                style={{ color: accent }}
              >
                {label} Hub
              </span>
            </div>

            <div className="mx-card-actions flex shrink-0 items-center gap-1.5">
              <span
                className="mx-tag hidden sm:inline-flex"
                style={{
                  color: accent,
                  borderColor: `${accent}66`,
                  backgroundColor: `${accent}1f`,
                }}
              >
                {icon} {label}
              </span>
              <span className="mx-go">›</span>
            </div>
          </div>

          <h3 className="mt-1 line-clamp-2 break-words text-[14.5px] font-black leading-snug text-white sm:text-[15.5px]">
            {group.name}
          </h3>
        </div>
      </div>

      <div className="relative z-10 w-full min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {group.matches.length > 0 ? (
            <span className="mx-folder-count-chip">
              🏏 {group.matches.length} {group.matches.length === 1 ? "Match" : "Matches"}
            </span>
          ) : (
            <span className="mx-home-chip">📌 Home Post Only</span>
          )}
          {group.homePost && group.matches.length > 0 && (
            <span className="mx-home-chip">📌 Home Post</span>
          )}
          {group.replayCount > 0 && (
            <span className="match-replay-chip">▶ {group.replayCount} Highlights</span>
          )}
          {group.hvmCount > 0 && (
            <span className="match-hvm-chip">🔥 {group.hvmCount} HVM</span>
          )}
          {group.eomCount > 0 && (
            <span className="mx-eom-lead">🌟 {group.eomCount} EOM</span>
          )}
          {group.formats.length > 1 &&
            group.formats.map((f) => {
              const ft = formatToneOf(f.name);
              return (
                <span key={f.name} className={`mx-folder-fmt-chip mx-fmt-${ft.tone}`}>
                  {ft.icon} {f.name} ({f.count})
                </span>
              );
            })}
        </div>

        {previewText && (
          <p className="truncate text-[11px] font-semibold text-slate-300/90" title={previewText}>
            {previewText}
          </p>
        )}
      </div>
    </button>
  );
}

function MatchMeta({
  match,
  resolveNick,
  formatShownInHeader = false,
}: {
  match: MatchItem;
  resolveNick: NickResolverFn;
  formatShownInHeader?: boolean;
}) {
  const { format, duration, result } = matchMeta(match);
  const displayFormat = match.format?.trim() ? formatKeyOf(match) : format;
  const replay = getReplay(match);
  const scores = teamScoresOf(match);
  const hvm = isHvmMatch(match);
  const eom = eomTagsOf(match, resolveNick);
  const home = isHomePost(match);
  const showFooterFormat = !formatShownInHeader && !!displayFormat;
  const hasUtilityRow = home || showFooterFormat || !!replay || hvm || !!duration;

  return (
    <div className="mx-meta-wrap mt-2 min-w-0 flex-1 flex flex-col gap-2">
      {/* Compact 2-Team Score Summary + Result */}
      {(scores.length > 0 || result) && (
        <div className="mx-score-box">
          {scores.length > 0 && (
            <div className={`mx-score-rows ${scores.length === 2 ? "mx-score-two" : ""}`}>
              {scores.map((s, idx) => (
                <div key={`${s.team}-${idx}`} className={`mx-score-team ${s.isWinner ? "mx-score-win" : "mx-score-other"}`}>
                  <span className="mx-score-tname" title={s.team}>
                    {s.isWinner && <span className="mx-win-dot" aria-hidden="true" />}
                    <span className="mx-tname-full">{s.team}</span>
                    <span className="mx-tname-short">{s.short}</span>
                  </span>
                  <span className="mx-score-vals">
                    {s.innings.map((inn, j) => (
                      <span key={j} className="mx-score-inn">
                        {j > 0 && <span className="mx-score-amp">&amp;</span>}
                        <strong>{inn.total}/{inn.wickets}</strong>
                        <small>({inn.overs})</small>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          )}
          {result && (
            <p className="mx-result-line" title={result}>
              <span aria-hidden="true">🏆</span>
              <span className="truncate">{result.replace(/!+$/, "")}</span>
            </p>
          )}
        </div>
      )}

      {/* Clean Footer: Status / Action Pills on Left, Subtle Duration on Right + Separated EOM Strip */}
      {(hasUtilityRow || eom.length > 0) && (
        <div className="mx-card-footer mt-auto space-y-1.5">
          {hasUtilityRow && (
            <div className="mx-utility-row">
              <div className="flex flex-wrap items-center gap-1.5">
                {home && <span className="mx-home-chip" title="Official Series / Tournament Home Post">📌 Home Post</span>}
                {showFooterFormat && <span className="match-meta-chip">🏏 {displayFormat}</span>}
                {replay && <span className="match-replay-chip" title="Virtual replay available">▶ Highlights</span>}
                {hvm && <span className="match-hvm-chip" title="HVM — High Voltage Match (1–10 runs or 1 wicket win)">🔥 HVM</span>}
              </div>
              {duration && (
                <span className="mx-duration-tag" title="Match duration">
                  ◷ {duration}
                </span>
              )}
            </div>
          )}

          {eom.length > 0 && (
            <div className="mx-eom-row" title="EOM — Extra Ordinary Match">
              <span className="mx-eom-lead">🌟 EOM</span>
              {eom.map((t) => (
                <span key={t.label} className={`mx-eom-chip mx-eom-${t.kind}`}>
                  {t.kind === "century" ? "💯" : t.kind === "fifty" ? "🏏" : t.kind === "wickets" ? "🎯" : t.kind === "maiden" ? "🛡️" : "🎩"} {t.label}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MatchCard({
  match,
  index,
  onOpen,
  resolveNick,
  onOpenEvent,
  hideEventChip = false,
  relatedHint,
}: {
  match: MatchItem;
  index: number;
  onOpen: (match: MatchItem) => void;
  resolveNick: NickResolverFn;
  onOpenEvent?: (match: MatchItem) => void;
  hideEventChip?: boolean;
  relatedHint?: string;
}) {
  const style = getCategoryStyle(match.category);
  const home = isHomePost(match);
  const eventLabel = !hideEventChip && !home ? (match.event || "").trim() : "";
  const matchNo = matchNumberInfoOf(match);
  const rawFormat = formatKeyOf(match);
  const focusFormat = !home && rawFormat && rawFormat !== "Not recorded" ? rawFormat : "";
  const fmtTone = focusFormat ? formatToneOf(focusFormat) : null;
  const cleanTitle = cleanCardTitleOf(match, !!matchNo);
  const vsParts = cleanTitle.match(/^(.+?)\s+vs\.?\s+(.+)$/i);

  return (
    <button
      type="button"
      onClick={() => onOpen(match)}
      className="mx-card group"
      style={
        {
          "--accent": style.color,
          animationDelay: `${Math.min(index, 11) * 55}ms`,
        } as React.CSSProperties
      }
    >
      <div className="mx-card-top">
        <DateBox match={match} size="sm" />

        <div className="relative z-10 min-w-0 flex-1">
          {/* Focus Point Row: Match Number + Format Badge (zero redundant category clutter) */}
          <div className="flex items-center justify-between gap-2">
            <div className="mx-focus-strip flex min-w-0 flex-wrap items-center gap-1.5">
              {matchNo && (
                <span className={`mx-focus-mno${matchNo.knockout ? " is-knockout" : matchNo.isDay ? " is-day" : ""}`}>
                  {matchNo.knockout ? "🏆 " : matchNo.isDay ? "📅 " : "# "}
                  {matchNo.label}
                </span>
              )}
              {focusFormat && fmtTone && (
                <span className={`mx-focus-fmt mx-fmt-${fmtTone.tone}`}>
                  {fmtTone.icon} {focusFormat}
                </span>
              )}
              {!matchNo && !focusFormat && (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="mx-dot" />
                  <span className="truncate text-[11px] font-extrabold" style={{ color: style.color }}>
                    {match.category || "Match"}
                  </span>
                </span>
              )}
            </div>

            <div className="mx-card-actions flex shrink-0 items-center gap-1.5">
              {!hideEventChip && (
                <span
                  className="mx-tag hidden sm:inline-flex"
                  style={{
                    color: style.color,
                    borderColor: `${style.color}55`,
                    backgroundColor: `${style.color}1a`,
                  }}
                >
                  {style.icon} {TAG_LABEL[style.key]}
                </span>
              )}
              <span className="mx-go">›</span>
            </div>
          </div>

          <h3 className="mx-card-title mt-1.5 line-clamp-2 break-words text-[14.5px] font-black leading-snug text-white sm:text-[15.5px]" title={match.title}>
            {vsParts ? (
              <>
                <span>{vsParts[1].trim()}</span>
                <span className="mx-vs-sep">vs</span>
                <span>{vsParts[2].trim()}</span>
              </>
            ) : (
              cleanTitle
            )}
          </h3>

          {eventLabel && (
            <div className="mt-1 flex items-center">
              <span
                role={onOpenEvent ? "button" : undefined}
                tabIndex={onOpenEvent ? 0 : undefined}
                onClick={(e) => {
                  if (!onOpenEvent) return;
                  e.stopPropagation();
                  onOpenEvent(match);
                }}
                onKeyDown={(e) => {
                  if (!onOpenEvent) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenEvent(match);
                  }
                }}
                className="mx-event-pill"
                title={`Open ${eventLabel}`}
              >
                📁 <span className="truncate">{eventLabel}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {relatedHint && (
        <div className="relative z-10 mt-0.5 flex items-center">
          <span className="mx-related-hint-pill" title={`কাছাকাছি মিল: ${relatedHint}`}>
            🔎 কাছাকাছি মিল: <strong className="truncate">{relatedHint}</strong>
          </span>
        </div>
      )}

      <div className="relative z-10 flex w-full min-w-0 flex-1 flex-col">
        <MatchMeta match={match} resolveNick={resolveNick} formatShownInHeader={!!focusFormat} />
      </div>
    </button>
  );
}

/* ================================================================
   MATCH DETAILS MODAL
================================================================ */


type TestDayTab = {
  id: string;
  label: string;
  badge?: string;
  text: string;
};

function extractTestDayTabs(match: MatchItem, replay: ReplayMatch | null): TestDayTab[] {
  // Priority 1: Direct Excel / Google Sheet Day 1..Day 5 columns (100% exact!)
  const sheetDays: TestDayTab[] = [];
  const rawDays = [match.day1, match.day2, match.day3, match.day4, match.day5];
  rawDays.forEach((val, idx) => {
    const cleaned = (val || "").replace(/\r/g, "").trim();
    if (cleaned) {
      sheetDays.push({
        id: `day-${idx + 1}`,
        label: `Day ${idx + 1}`,
        text: cleaned,
      });
    }
  });
  if (sheetDays.length > 0) return sheetDays;

  const raw = (match.summary || "").replace(/\r/g, "").trim();
  if (!raw) return [];

  const isTest =
    !!replay?.isTest ||
    /\btest\b/i.test(match.format || "") ||
    /\btest\b/i.test(match.category || "") ||
    /\bofficial\s*test\b|\bday\s*\d+\s*stumps\b/i.test(raw);
  if (!isTest) return [];

  const lines = raw.split("\n");
  const cleanLine = (s: string) => s.replace(/\*\*/g, "").trim();

  // Case A: Explicit Day blocks in summary (e.g., "=== DAY 1 ===" or "DAY 1 SUMMARY")
  const explicitBlocks: { day: number; start: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = cleanLine(lines[i]).match(/^(?:[=\-*#•·🏏📅\s]*)DAY\s*[-–:]?\s*([1-9])\s*(?:SUMMARY|REPORT|SCORECARD|UPDATE)?(?:[=\-*#•·\s]*)$/i);
    if (m && !/stumps/i.test(lines[i])) {
      const d = Number(m[1]);
      if (!explicitBlocks.some((b) => b.day === d)) {
        explicitBlocks.push({ day: d, start: i });
      }
    }
  }
  if (explicitBlocks.length >= 2) {
    explicitBlocks.sort((a, b) => a.start - b.start);
    return explicitBlocks.map((blk, idx) => {
      const end = idx + 1 < explicitBlocks.length ? explicitBlocks[idx + 1].start : lines.length;
      const body = lines.slice(blk.start, end).join("\n").trim();
      return { id: `day-${blk.day}`, label: `Day ${blk.day}`, text: body };
    });
  }

  // Case B: Auto-extract Day 1..N from cumulative Official Test summary
  const dayStatMap = new Map<number, string>();
  for (const ln of lines) {
    const cl = cleanLine(ln);
    const dm = cl.match(/^Day\s*([1-9])\s*[·•\-–:]\s*(.+)$/i);
    if (dm && /(?:runs?|wickets?|overs?)/i.test(dm[2])) {
      dayStatMap.set(Number(dm[1]), cl);
    }
  }
  const stumpsMatch = raw.match(/\bDAY\s*([1-9])\s*STUMPS\b/i);
  const maxDaySeen = Math.max(
    0,
    ...Array.from(dayStatMap.keys()),
    stumpsMatch ? Number(stumpsMatch[1]) : 0,
    replay?.currentDay ?? 0,
  );
  if (maxDaySeen < 1) return [];

  const opd = replay?.oversPerDay && replay.oversPerDay >= 10 ? replay.oversPerDay : 20;
  const parseOv = (ov: string) => {
    const [o, b = 0] = String(ov || "0").split(".").map(Number);
    return (o || 0) * 6 + (b || 0);
  };
  const fmtOv = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

  // Build cumulative ball spans per innings
  const innSpans: {
    index: number;
    team: string;
    total: number;
    wickets: number;
    overs: string;
    declared?: boolean;
    startBall: number;
    endBall: number;
    fow: { batter: string; score: number; over: string }[];
  }[] = [];
  let cursor = 0;
  for (let i = 0; i < (replay?.innings?.length ?? 0); i++) {
    const inn = replay!.innings[i];
    const len = parseOv(inn.overs);
    innSpans.push({
      index: i,
      team: inn.team,
      total: inn.total,
      wickets: inn.wickets,
      overs: inn.overs,
      declared: inn.declared,
      startBall: cursor,
      endBall: cursor + len,
      fow: inn.fallOfWickets ?? [],
    });
    cursor += len;
  }

  // Extract top header block (up to Format/Venue/Start Time)
  const headerLines: string[] = [];
  for (const ln of lines) {
    const cl = cleanLine(ln);
    if (/^(?:DAY\s*\d+\s*STUMPS|⚡|💥|MATCH\s*INFO|TOSS|===|1ST\s*INNINGS)/i.test(cl)) break;
    if (cl) headerLines.push(ln.trim());
    if (headerLines.length >= 8) break;
  }
  const leadLine = lines.map(cleanLine).find((l) => /\b(?:lead|trail)\s+by\s+\d+\s+runs?\b/i.test(l));
  const resultLine = replay?.result;

  const tabs: TestDayTab[] = [];
  for (let d = 1; d <= maxDaySeen; d++) {
    const dayStart = (d - 1) * opd * 6;
    const dayEnd = d * opd * 6;
    const statLine = dayStatMap.get(d);
    const out: string[] = [];

    if (headerLines.length) {
      out.push(...headerLines);
      out.push("");
    }
    out.push(`========================`);
    out.push(`     DAY ${d} SUMMARY`);
    out.push(`========================`);
    if (statLine) out.push(statLine);

    const activeInns = innSpans.filter((sp) => sp.endBall > dayStart && sp.startBall < dayEnd);
    if (activeInns.length) {
      out.push("");
      for (const sp of activeInns) {
        const ord = ["1ST", "2ND", "3RD", "4TH"][sp.index] ?? `${sp.index + 1}TH`;
        const localStart = Math.max(0, dayStart - sp.startBall);
        const localEnd = Math.min(sp.endBall - sp.startBall, dayEnd - sp.startBall);
        const dayOversBowled = fmtOv(localEnd - localStart);
        const finishedOnOrBefore = sp.endBall <= dayEnd;
        out.push(
          `🏏 ${ord} INNINGS — ${sp.team}: ${
            finishedOnOrBefore
              ? `${sp.total}/${sp.wickets}${sp.declared ? "d" : ""} (${sp.overs} Ov)`
              : `Overs ${fmtOv(localStart)} → ${fmtOv(localEnd)} (${dayOversBowled} Ov on Day ${d})`
          }`
        );

        const dayFow = sp.fow
          .map((f, idx) => ({ ...f, wNo: idx + 1, bPos: parseOv(f.over) }))
          .filter((f) => f.bPos > localStart && f.bPos <= localEnd);
        if (dayFow.length) {
          out.push(`Fall of Wickets (Day ${d}):`);
          for (const f of dayFow) {
            out.push(`  ${f.wNo}-${f.score} (${f.batter}, ${f.over} Ov)`);
          }
        }
      }
    }

    if (d === maxDaySeen) {
      if (leadLine) {
        out.push("");
        out.push(leadLine);
      }
      if (resultLine) {
        out.push(`RESULT: ${resultLine}`);
      } else {
        out.push(`DAY ${d} STUMPS`);
      }
    }

    tabs.push({
      id: `day-${d}`,
      label: `Day ${d}`,
      badge: statLine ? statLine.replace(/^Day\s*\d+\s*[·•\-–:]\s*/i, "").split(/[·•]/)[0]?.trim() : undefined,
      text: out.join("\n").trim(),
    });
  }

  return tabs;
}

function MatchModal({
  match,
  onClose,
  onOpenHighlights,
  resolveNick,
  fromSearchList = false,
  eventGroup = null,
  onOpenEventHub,
}: {
  match: MatchItem;
  onClose: () => void;
  onOpenHighlights: (replay: ReplayMatch) => void;
  resolveNick: NickResolverFn;
  fromSearchList?: boolean;
  eventGroup?: EventGroup | null;
  onOpenEventHub?: (group: EventGroup) => void;
}) {
  const style = getCategoryStyle(match.category);
  const home = isHomePost(match);
  const matchNo = useMemo(() => matchNumberInfoOf(match), [match]);
  const rawFormat = formatKeyOf(match);
  const focusFormat = !home && rawFormat && rawFormat !== "Not recorded" ? rawFormat : "";
  const fmtTone = focusFormat ? formatToneOf(focusFormat) : null;
  const cleanTitle = cleanCardTitleOf(match, !!matchNo);
  const vsParts = cleanTitle.match(/^(.+?)\s+vs\.?\s+(.+)$/i);

  // Parse only THIS match summary; never show a canned demo for other matches.
  const replay = useMemo(() => getReplay(match), [match]);

  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const modalRef = useRef<HTMLDivElement>(null);

  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const [activeSummaryTab, setActiveSummaryTab] = useState<string>("full");
  const testDayTabs = useMemo(() => extractTestDayTabs(match, replay), [match, replay]);

  useEffect(() => {
    setActiveSummaryTab("full");
  }, [match.id]);

  const activeDayObj = testDayTabs.find((t) => t.id === activeSummaryTab) ?? null;
  const activeSummaryText = activeDayObj ? activeDayObj.text : match.summary || "";
  const activeCopyLabel = activeDayObj ? `Copy ${activeDayObj.label}` : "Copy Summary";

  useEffect(() => {
    if (copyStatus === "idle") return;
    const timer = window.setTimeout(() => setCopyStatus("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const copySummary = async () => {
    const textToCopy = activeSummaryText.trim();
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  };

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    const previousActiveElement =
      document.activeElement as HTMLElement | null;

    document.body.style.overflow = "hidden";

    closeButtonRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "Tab" && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter(
          (element) =>
            element.getClientRects().length > 0
        );

        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusable[0];

        const last =
          focusable[focusable.length - 1];

        if (
          event.shiftKey &&
          document.activeElement === first
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        onKey
      );

      previousActiveElement?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="match-modal-overlay fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
      role="presentation"
    >
      {/* Backdrop */}

      <button
        type="button"
        aria-label="Close match details"
        onClick={onClose}
        className="absolute inset-0 bg-[#020617]/80 backdrop-blur-md"
      />

      {/* Modal */}

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-modal-title"
        tabIndex={-1}
        className="match-modal relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[28px] border shadow-[0_30px_100px_rgba(0,0,0,0.45)] sm:max-h-[90dvh] sm:max-w-[760px] sm:rounded-[30px]"
      >
        {/* Accent Line */}

        <div
          className="h-1 w-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${style.color}, #1877F2, #a855f7)`,
          }}
        />

        {/* Mobile Handle */}

        <div className="match-modal-handle mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full sm:hidden" />

        {/* Header — All Key Card Info (Date + Match Number / DAY-1 + Format + Category) */}

        <div className="match-modal-header relative flex shrink-0 items-start justify-between gap-3 px-5 pb-3 pt-4 sm:px-7 sm:pb-3.5 sm:pt-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mx-modal-date-pill">
                📅 {formatExcelDate(match.date)}
              </span>

              {matchNo && (
                <span className={`mx-focus-mno${matchNo.knockout ? " is-knockout" : matchNo.isDay ? " is-day" : ""}`}>
                  {matchNo.knockout ? "🏆 " : matchNo.isDay ? "📅 " : "# "}
                  {matchNo.label}
                </span>
              )}

              {focusFormat && fmtTone && (
                <span className={`mx-focus-fmt mx-fmt-${fmtTone.tone}`}>
                  {fmtTone.icon} {focusFormat}
                </span>
              )}

              <CatBadge category={match.category} />
            </div>
          </div>

          {/* Header Buttons */}

          <div className="flex shrink-0 items-center gap-2">
            {fromSearchList && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 text-xs font-extrabold text-sky-300 transition hover:bg-sky-500 hover:text-white"
              >
                ← লিস্টে ফিরুন
              </button>
            )}
            {/* Close */}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="match-close flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black transition-all duration-300 hover:rotate-90"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="shrink-0 px-5 pb-3 sm:px-7">
          <h2 id="match-modal-title" className="mx-modal-title match-heading text-xl font-black leading-tight sm:text-2xl">
            {vsParts ? (
              <>
                <span>{vsParts[1].trim()}</span>
                <span className="mx-vs-sep">vs</span>
                <span>{vsParts[2].trim()}</span>
              </>
            ) : (
              cleanTitle
            )}
          </h2>
          {eventGroup && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {onOpenEventHub && (
                <button
                  type="button"
                  onClick={() => onOpenEventHub(eventGroup)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-extrabold text-sky-300 transition hover:bg-sky-500 hover:text-white"
                >
                  📁 {eventGroup.name} ({eventGroup.matches.length} Matches) ↗
                </button>
              )}
              {!isHomePost(match) && eventGroup.homePost?.link && (
                <a
                  href={eventGroup.homePost.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 px-2.5 py-1 text-[11px] font-extrabold text-purple-200 transition hover:bg-purple-500 hover:text-white"
                >
                  📌 Series Home Post ↗
                </a>
              )}
            </div>
          )}
          <MatchMeta match={match} resolveNick={resolveNick} formatShownInHeader={!!focusFormat} />
          {(match.link || replay || match.summary?.trim()) && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {match.link && <a href={match.link} target="_blank" rel="noopener noreferrer" className="match-action match-facebook-btn">↗ Facebook Post</a>}
            {replay && <button type="button" onClick={() => onOpenHighlights(replay)} className="match-action match-replay-action">▶ Match Highlights</button>}
            {match.summary?.trim() && (
              <button
                type="button"
                onClick={copySummary}
                className="match-action match-copy-action col-span-2 sm:col-span-1"
                aria-label="Copy full match summary"
              >
                <span role="status" aria-live="polite">
                  {copyStatus === "copied" ? "✓ Copied!" : copyStatus === "error" ? "Copy failed · Retry" : `▣ ${activeCopyLabel}`}
                </span>
              </button>
            )}
          </div>}
          {replay && <p className="match-muted mt-2 text-[10px]">Virtual replay from match summary · Not actual footage</p>}
        </div>
        <div className="match-modal-body min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-8 sm:pb-7">
          {/* Decorative Divider */}

          <div className="my-5 flex items-center gap-3">
            <span className="h-1 w-9 rounded-full bg-[#1877F2]" />

            <span className="h-px flex-1 bg-[#1877F2]/15" />
          </div>

          {(() => {
            const specials = specialPerformersOf(match);
            if (!specials.length) return null;
            return (
              <div className="mb-4 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-amber-300">
                  <span>🌟</span> Special Performers
                </div>
                <div className="flex flex-wrap gap-2">
                  {specials.map((sp, i) => (
                    <span
                      key={`${sp.label}-${i}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-xs font-extrabold text-amber-100"
                    >
                      <strong className="text-amber-300">{sp.label}:</strong> {sp.text}
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Summary Header + Test Day Tabs */}

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📖</span>

              <span className="match-blue text-[11px] font-black uppercase tracking-[0.2em]">
                {activeDayObj ? `${activeDayObj.label} Summary` : "Match Summary"}
              </span>
            </div>

            {activeSummaryText.trim() && (
              <button
                type="button"
                onClick={copySummary}
                className="mx-tab-copy-btn"
              >
                {copyStatus === "copied" ? "✓ Copied!" : `▣ ${activeCopyLabel}`}
              </button>
            )}
          </div>

          {testDayTabs.length > 0 && (
            <div className="mx-day-tabs mb-3 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Test match day summaries">
              <button
                type="button"
                role="tab"
                aria-selected={activeSummaryTab === "full"}
                onClick={() => setActiveSummaryTab("full")}
                className={`mx-day-tab${activeSummaryTab === "full" ? " is-active" : ""}`}
              >
                📋 Full Summary
              </button>
              {testDayTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeSummaryTab === tab.id}
                  onClick={() => setActiveSummaryTab(tab.id)}
                  className={`mx-day-tab${activeSummaryTab === tab.id ? " is-active" : ""}`}
                >
                  📅 {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Summary */}

          <div className="match-summary break-words rounded-[20px] border p-4 text-[13px] leading-7 sm:p-6 sm:text-sm">
            {renderTextWithHighlights(
              activeSummaryText
            )}
          </div>

          {/* Mobile Bottom Info */}

          <div className="mt-5 flex items-center justify-center gap-2 sm:hidden">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />

            <span className="match-muted text-[10px] font-semibold">
              FCL Official Match Record
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}

/* ================================================================
   LOADING SKELETON
================================================================ */

function MatchSkeleton({
  isDesktop,
}: {
  isDesktop: boolean;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Array.from({ length: 8 }).map((_, index) => (
        <div
          key={index}
          className="match-skeleton flex h-[104px] items-center gap-3 overflow-hidden rounded-2xl border p-3"
        >
          <div className="match-skeleton-line h-[58px] w-[58px] shrink-0 animate-pulse rounded-2xl" />

          <div className="flex-1 space-y-3">
            <div className="match-skeleton-line h-3 w-1/3 animate-pulse rounded-full" />
            <div className="match-skeleton-line h-4 w-3/4 animate-pulse rounded-full" />
            <div className="match-skeleton-line h-3 w-1/2 animate-pulse rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ================================================================
   MAIN PAGE
================================================================ */

export default function MatchesPage() {
  const isDesktop = useMediaQuery(
    "(min-width: 1024px)"
  );

  const [matches, setMatches] = useState<
    MatchItem[]
  >([]);
  const [playerDirectory, setPlayerDirectory] = useState<PlayerDirectoryEntry[]>([]);
  const resolveNick = useMemo(() => createNickResolver(playerDirectory), [playerDirectory]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(false);

  const [selectedCategory, setSelectedCategory] =
    useState<string>("all");
  const [selectedEventKey, setSelectedEventKey] =
    useState<string | null>(null);

  const [selectedYear, setSelectedYear] =
    useState("All");

  const [selectedMonth, setSelectedMonth] =
    useState("All");

  const [searchQuery, setSearchQuery] =
    useState("");
  const [searchTab, setSearchTab] = useState<SearchMatchTier>("exact");

  const [selectedFormat, setSelectedFormat] = useState("All");
  const [selectedResult, setSelectedResult] = useState("All");
  const [selectedPerf, setSelectedPerf] = useState<PerfFilterKey>("All");
  const [replayOnly, setReplayOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("newest");

  const [page, setPage] = useState(1);

  const [showAll, setShowAll] = useState(false);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [selectedMatch, setSelectedMatch] =
    useState<MatchItem | null>(null);
  const [fromSearchList, setFromSearchList] = useState(false);
  const highlightsReturnMatchRef = useRef<MatchItem | null>(null);

  const [activeReplay, setActiveReplay] = useState<ReplayMatch | null>(null);

  const pageSize = 8; // 8 matches per page; remaining records continue on the next page.

  /* ================================================================
     FETCH MATCHES
  ================================================================ */

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/fcl-data", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || controller.signal.aborted) return;
        const list = Array.isArray(d) ? d : d.players;
        if (Array.isArray(list)) {
          setPlayerDirectory(list.filter((p) => p && typeof p.name === "string"));
        }
      })
      .catch(() => {});

    const loadMatches = async () => {
      try {
        setLoading(true);
        setError(false);

        const response = await fetch("/api/matches", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(
            "Failed to fetch match records"
          );
        }

        const data = await response.json();

        let list: MatchItem[] = [];

        if (
          data.matches &&
          Array.isArray(data.matches)
        ) {
          list = data.matches;
        } else if (Array.isArray(data)) {
          list = data;
        }

        if (controller.signal.aborted) return;

        setMatches(list);

        /* URL Parameters */

        try {
          const params = new URLSearchParams(
            window.location.search
          );

          const matchId = params.get("match");
          const fromSearchParam = params.get("fromSearch") === "1";
          const query = params.get("q");

          if (matchId) {
            // The Global Search match link is a one-time popup trigger.
            const currentUrl = new URL(window.location.href);
            const navigation = performance.getEntriesByType(
              "navigation"
            )[0] as PerformanceNavigationTiming | undefined;

            // Ignore a stale match parameter on an actual browser reload.
            const isReload =
              navigation?.type === "reload" &&
              navigation.name.split("#")[0] === currentUrl.href.split("#")[0];

            // Consume only match & fromSearch; preserve q, other parameters and the hash.
            currentUrl.searchParams.delete("match");
            currentUrl.searchParams.delete("fromSearch");
            window.history.replaceState(
              window.history.state,
              "",
              currentUrl.pathname + currentUrl.search + currentUrl.hash
            );

            if (!isReload) {
              const found = list.find(
                (match) => String(match.id) === matchId
              );

              if (found) {
                let isFromList = fromSearchParam;
                try {
                  if (sessionStorage.getItem("fcl-gs-return-list") === "1") isFromList = true;
                } catch {}
                setFromSearchList(isFromList);
                setSelectedMatch(found);
                if (isFromList) {
                  window.history.pushState({ fclMatchFromSearch: true }, "");
                }
              } else if (query) {
                setSearchQuery(query);
              }
            } else if (query) {
              setSearchQuery(query);
            }
          } else if (query) {
            setSearchQuery(query);
          }
        } catch {
          /* Ignore URL parsing errors */
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        console.error(
          "Error loading matches:",
          err
        );

        setError(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadMatches();

    return () => {
      controller.abort();
    };
  }, []);

  /* ================================================================
     RESET PAGINATION
  ================================================================ */

  useEffect(() => {
    setSearchTab("exact");
  }, [searchQuery]);

  useEffect(() => {
    setPage(1);
    setShowAll(false);
  }, [
    selectedCategory,
    selectedYear,
    selectedMonth,
    searchQuery,
    searchTab,
    selectedFormat,
    selectedResult,
    selectedPerf,
    replayOnly,
    sortBy,
    selectedEventKey,
  ]);

  /* ================================================================
     MODAL
  ================================================================ */

  const closeModal = useCallback(() => {
    const shouldReopen = fromSearchList;
    setSelectedMatch(null);
    setFromSearchList(false);
    highlightsReturnMatchRef.current = null;
    if (shouldReopen) {
      if (window.history.state && (window.history.state as any).fclMatchFromSearch) {
        window.history.replaceState({}, "");
      }
      window.dispatchEvent(new CustomEvent("fcl-reopen-search-match-list"));
    }
  }, [fromSearchList]);

  const openHighlights = useCallback((replay: ReplayMatch) => {
    // Replace the details modal rather than nesting two Escape/focus handlers.
    if (fromSearchList && selectedMatch) {
      highlightsReturnMatchRef.current = selectedMatch;
    }
    setSelectedMatch(null);
    setActiveReplay(replay);
  }, [fromSearchList, selectedMatch]);

  // Allow GlobalSearch Match List Popup to open another match immediately when already on /matches
  useEffect(() => {
    const onOpenMatch = (event: Event) => {
      const detail = (event as CustomEvent<{ matchId?: string; fromSearch?: boolean }>).detail;
      if (!detail?.matchId) return;
      const found = matches.find((m) => String(m.id) === String(detail.matchId));
      if (!found) return;
      setActiveReplay(null);
      const isFromList = !!detail.fromSearch;
      setFromSearchList(isFromList);
      setSelectedMatch(found);
      if (isFromList) {
        window.history.pushState({ fclMatchFromSearch: true }, "");
      }
    };
    window.addEventListener("fcl-open-match", onOpenMatch);
    return () => window.removeEventListener("fcl-open-match", onOpenMatch);
  }, [matches]);

  // Browser / Phone Back button returns cleanly to the GlobalSearch Match List Popup
  useEffect(() => {
    if (!fromSearchList) return;
    const onPopState = () => {
      if (activeReplay) {
        setActiveReplay(null);
      }
      setSelectedMatch(null);
      setFromSearchList(false);
      highlightsReturnMatchRef.current = null;
      window.dispatchEvent(new CustomEvent("fcl-reopen-search-match-list"));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [fromSearchList, activeReplay]);

  /* ================================================================
     AVAILABLE YEARS
  ================================================================ */

  const years = useMemo(() => {
    const set = new Set(
      matches
        .map((match) => match.year)
        .filter(Boolean)
    );

    return [
      "All",
      ...Array.from(set).sort().reverse(),
    ];
  }, [matches]);

  /* ================================================================
     AVAILABLE MONTHS
  ================================================================ */

  const months = useMemo(() => {
    const set = new Set(
      matches
        .map((match) => match.month)
        .filter(Boolean)
    );

    const list = Array.from(set).sort(
      (a, b) => {
        const ia = MONTHS.findIndex(
          (month) =>
            month.toLowerCase() ===
            a.toLowerCase()
        );

        const ib = MONTHS.findIndex(
          (month) =>
            month.toLowerCase() ===
            b.toLowerCase()
        );

        return (
          (ia === -1 ? 99 : ia) -
          (ib === -1 ? 99 : ib)
        );
      }
    );

    return ["All", ...list];
  }, [matches]);

  const formats = useMemo(() => {
    const counts = new Map<string, number>();
    matches.forEach((m) => {
      const k = formatKeyOf(m);
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    return ["All", ...sortFormatNames(Array.from(counts.keys()))];
  }, [matches]);

  /* ================================================================
     SERIES & TOURNAMENT EVENT GROUPS
  ================================================================ */

  const { allEventGroups, eventGroupByMatchId, ungroupedEventMatches } = useMemo(() => {
    const map = new Map<string, EventGroup>();
    const byMatchId = new Map<number, EventGroup>();
    const ungrouped: MatchItem[] = [];

    for (const match of matches) {
      const catKey = getCategoryStyle(match.category).key;
      if (catKey !== "series" && catKey !== "tournament") continue;
      const evName = eventNameOf(match);
      if (!evName) {
        ungrouped.push(match);
        continue;
      }
      const normKey = normalizeEventKey(evName);
      const groupKey = `${catKey}:${normKey}`;
      const ts = parseMatchDate(match.date, match.year);

      let group = map.get(groupKey);
      if (!group) {
        group = {
          key: groupKey,
          kind: catKey,
          name: evName,
          homePost: null,
          matches: [],
          latestDate: match.date,
          latestTimestamp: ts,
          year: match.year,
          month: match.month,
          hvmCount: 0,
          eomCount: 0,
          replayCount: 0,
          formats: [],
        };
        map.set(groupKey, group);
      }

      if (isHomePost(match)) {
        if (!group.homePost) group.homePost = match;
        if (match.event?.trim()) group.name = match.event.trim();
        else if (match.title?.trim()) group.name = match.title.trim();
      } else {
        group.matches.push(match);
        if (isHvmMatch(match)) group.hvmCount += 1;
        if (isEomMatch(match, resolveNick)) group.eomCount += 1;
        if (getReplay(match)) group.replayCount += 1;
      }

      if (ts > group.latestTimestamp) {
        group.latestTimestamp = ts;
        group.latestDate = match.date;
        group.year = match.year;
        group.month = match.month;
      }
    }

    // Also fold in Test matches that explicitly share an existing Series/Tournament event name
    for (const match of matches) {
      const catKey = getCategoryStyle(match.category).key;
      if (catKey !== "test" || isHomePost(match)) continue;
      const evName = eventNameOf(match);
      if (!evName) continue;
      const normKey = normalizeEventKey(evName);
      const parentGroup = map.get(`series:${normKey}`) ?? map.get(`tournament:${normKey}`);
      if (!parentGroup) continue;
      if (!parentGroup.matches.some((m) => m.id === match.id)) {
        parentGroup.matches.push(match);
        if (isHvmMatch(match)) parentGroup.hvmCount += 1;
        if (isEomMatch(match, resolveNick)) parentGroup.eomCount += 1;
        if (getReplay(match)) parentGroup.replayCount += 1;
        const ts = parseMatchDate(match.date, match.year);
        if (ts > parentGroup.latestTimestamp) {
          parentGroup.latestTimestamp = ts;
          parentGroup.latestDate = match.date;
          parentGroup.year = match.year;
          parentGroup.month = match.month;
        }
      }
    }

    const groups = Array.from(map.values());
    for (const g of groups) {
      g.matches.sort((a, b) => {
        const dt = parseMatchDate(b.date, b.year) - parseMatchDate(a.date, a.year);
        if (dt !== 0) return dt;
        const ma = matchNumberInfoOf(a)?.order ?? 0;
        const mb = matchNumberInfoOf(b)?.order ?? 0;
        if (ma !== mb) return mb - ma;
        return b.id - a.id;
      });
      const fMap = new Map<string, number>();
      for (const m of g.matches) {
        const fk = formatKeyOf(m);
        fMap.set(fk, (fMap.get(fk) || 0) + 1);
      }
      const rawFmtNames = Array.from(fMap.keys());
      const realFmtNames = rawFmtNames.filter((n) => n !== "Not recorded");
      const orderedFmts = sortFormatNames(realFmtNames.length > 0 ? realFmtNames : rawFmtNames);
      g.formats = orderedFmts.map((name) => ({ name, count: fMap.get(name) || 0 }));

      if (g.homePost) byMatchId.set(g.homePost.id, g);
      for (const m of g.matches) byMatchId.set(m.id, g);
    }

    return {
      allEventGroups: groups,
      eventGroupByMatchId: byMatchId,
      ungroupedEventMatches: ungrouped,
    };
  }, [matches, resolveNick]);

  const activeEventGroup = useMemo(
    () => (selectedEventKey ? allEventGroups.find((g) => g.key === selectedEventKey) ?? null : null),
    [allEventGroups, selectedEventKey]
  );

  const selectCategory = useCallback((catKey: string) => {
    setSelectedCategory(catKey);
    setSelectedEventKey(null);
    setSelectedFormat("All");
  }, []);

  const openEventHub = useCallback((group: EventGroup) => {
    setSelectedCategory(group.kind);
    setSelectedEventKey(group.key);
    setSelectedFormat("All");
    setSelectedMatch(null);
    setFromSearchList(false);
    setPage(1);
    setShowAll(false);
  }, []);

  const openEventForMatch = useCallback((match: MatchItem) => {
    const group = eventGroupByMatchId.get(match.id);
    if (group) openEventHub(group);
  }, [eventGroupByMatchId, openEventHub]);

  const isEventFolderView =
    (selectedCategory === "series" || selectedCategory === "tournament") &&
    !activeEventGroup &&
    (sortBy === "newest" || sortBy === "oldest" || sortBy === "title") &&
    !replayOnly &&
    selectedFormat === "All" &&
    selectedResult === "All" &&
    selectedPerf === "All";

  /* ================================================================
     CATEGORY COUNTS
  ================================================================ */

  const counts = useMemo(() => {
    const seriesGroupsCount = allEventGroups.filter((g) => g.kind === "series").length;
    const tourGroupsCount = allEventGroups.filter((g) => g.kind === "tournament").length;
    const ungroupedSeries = ungroupedEventMatches.filter((m) => getCategoryStyle(m.category).key === "series").length;
    const ungroupedTours = ungroupedEventMatches.filter((m) => getCategoryStyle(m.category).key === "tournament").length;

    const result: Record<string, number> = {
      all: 0,
      tournament: tourGroupsCount + ungroupedTours,
      series: seriesGroupsCount + ungroupedSeries,
      friendly: 0,
      test: 0,
      home: 0,
    };

    matches.forEach((match) => {
      if (isHomePost(match)) {
        result.home += 1;
        return;
      }
      result.all += 1;
      const key = getCategoryStyle(match.category).key;
      if (key === "friendly" || key === "test") {
        result[key] += 1;
      }
    });

    return result;
  }, [matches, allEventGroups, ungroupedEventMatches]);

  /* ================================================================
     LATEST MATCH
  ================================================================ */

  const latestLabel = useMemo(() => {
    let best: MatchItem | null = null;
    let bestTimestamp = 0;

    matches.forEach((match) => {
      if (isHomePost(match)) return;
      const timestamp = parseMatchDate(match.date, match.year);
      if (timestamp > bestTimestamp) {
        bestTimestamp = timestamp;
        best = match;
      }
    });

    const latest = best as MatchItem | null;
    return latest ? formatExcelDate(latest.date) : "";
  }, [matches]);

  /* ================================================================
     PRECOMPUTED SEARCH INDEX & RESOLVED PLAYER
  ================================================================ */

  const matchSearchIndex = useMemo(() => {
    const map = new Map<number, MatchSearchRecord>();
    for (const m of matches) {
      map.set(m.id, buildMatchSearchRecord(m));
    }
    return map;
  }, [matches]);

  const trimmedSearch = searchQuery.trim();
  const hasActiveSearch = trimmedSearch.length > 0;

  const resolvedSearchPlayer = useMemo(
    () => (hasActiveSearch ? resolveSearchPlayer(trimmedSearch, playerDirectory) : null),
    [hasActiveSearch, trimmedSearch, playerDirectory]
  );

  /* ================================================================
     FILTERED EVENT FOLDERS (Series / Tournaments Step 1)
  ================================================================ */

  const filteredEventGroups = useMemo(() => {
    if (!isEventFolderView) return [];

    const scored: { group: EventGroup; tier: SearchMatchTier }[] = [];

    for (const g of allEventGroups) {
      if (g.kind !== selectedCategory) continue;

      const allItems = [...g.matches, ...(g.homePost ? [g.homePost] : [])];
      const yearMatches =
        selectedYear === "All" ||
        g.year === selectedYear ||
        allItems.some((m) => m.year === selectedYear);

      const monthMatches =
        selectedMonth === "All" ||
        (g.month || "").toLowerCase() === selectedMonth.toLowerCase() ||
        allItems.some((m) => (m.month || "").toLowerCase() === selectedMonth.toLowerCase());

      if (!yearMatches || !monthMatches) continue;

      if (!hasActiveSearch) {
        scored.push({ group: g, tier: "exact" });
        continue;
      }

      const nameRec = buildMatchSearchRecord({
        id: -1,
        date: "",
        year: "",
        month: "",
        title: g.name,
        category: g.kind,
        summary: "",
        link: "",
      });
      const nameHit = classifyMatchSearch(nameRec, trimmedSearch, resolvedSearchPlayer);
      if (nameHit?.tier === "exact") {
        scored.push({ group: g, tier: "exact" });
        continue;
      }

      let bestTier: SearchMatchTier | null = nameHit?.tier ?? null;
      for (const m of allItems) {
        const rec = matchSearchIndex.get(m.id);
        if (!rec) continue;
        const hit = classifyMatchSearch(rec, trimmedSearch, resolvedSearchPlayer);
        if (hit?.tier === "exact") {
          bestTier = "exact";
          break;
        }
        if (hit?.tier === "related" && !bestTier) {
          bestTier = "related";
        }
      }
      if (bestTier) scored.push({ group: g, tier: bestTier });
    }

    scored.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier === "exact" ? -1 : 1;
      if (sortBy === "oldest") return a.group.latestTimestamp - b.group.latestTimestamp;
      if (sortBy === "title") return a.group.name.localeCompare(b.group.name) || b.group.latestTimestamp - a.group.latestTimestamp;
      return b.group.latestTimestamp - a.group.latestTimestamp;
    });

    return scored.map((s) => s.group);
  }, [
    isEventFolderView,
    allEventGroups,
    selectedCategory,
    selectedYear,
    selectedMonth,
    hasActiveSearch,
    trimmedSearch,
    resolvedSearchPlayer,
    matchSearchIndex,
    sortBy,
  ]);

  /* ================================================================
     FILTERED MATCHES (DUAL-LAYER: EXACT vs. RELATED)
  ================================================================ */

  const { exactMatches, relatedMatches, relatedHintById, relatedSampleNames } = useMemo(() => {
    const pool = activeEventGroup
      ? activeEventGroup.matches
      : selectedCategory === "home"
      ? matches.filter((m) => isHomePost(m))
      : matches.filter((m) => !isHomePost(m));

    const exact: MatchItem[] = [];
    const related: MatchItem[] = [];
    const hints = new Map<number, string>();
    const sampleNames: string[] = [];
    const sampleSeen = new Set<string>();

    for (const match of pool) {
      const categoryMatches =
        !!activeEventGroup ||
        selectedCategory === "all" ||
        selectedCategory === "home" ||
        getCategoryStyle(match.category).key === selectedCategory;

      if (!categoryMatches) continue;

      const yearMatches = selectedYear === "All" || match.year === selectedYear;
      if (!yearMatches) continue;

      const monthMatches =
        selectedMonth === "All" ||
        (match.month || "").toLowerCase() === selectedMonth.toLowerCase();
      if (!monthMatches) continue;

      const formatMatches = selectedFormat === "All" || formatKeyOf(match) === selectedFormat;
      if (!formatMatches) continue;

      const resultMatches = selectedResult === "All" || resultTypeOf(match) === selectedResult;
      if (!resultMatches) continue;

      const perfMatches =
        selectedPerf === "All" || matchesPerfFilter(match, selectedPerf, resolveNick);
      if (!perfMatches) continue;

      if (replayOnly && !getReplay(match)) continue;
      if (sortBy === "hvm" && !isHvmMatch(match)) continue;
      if (sortBy === "eom" && !isEomMatch(match, resolveNick)) continue;
      if ((sortBy === "highest" || sortBy === "lowest") && teamTotalsOf(match).length === 0) continue;

      if (!hasActiveSearch) {
        exact.push(match);
        continue;
      }

      const rec = matchSearchIndex.get(match.id) ?? buildMatchSearchRecord(match);
      const hit = classifyMatchSearch(rec, trimmedSearch, resolvedSearchPlayer);
      if (!hit) continue;

      if (hit.tier === "exact") {
        exact.push(match);
      } else {
        related.push(match);
        if (hit.hint) {
          hints.set(match.id, hit.hint);
          const hk = hit.hint.toLowerCase();
          if (!sampleSeen.has(hk) && sampleNames.length < 3) {
            sampleSeen.add(hk);
            sampleNames.push(hit.hint);
          }
        }
      }
    }

    const when = (m: MatchItem) => parseMatchDate(m.date, m.year);
    const mnoOrder = (m: MatchItem) => matchNumberInfoOf(m)?.order ?? 0;
    const newestCmp = (a: MatchItem, b: MatchItem) =>
      (when(b) - when(a)) || (mnoOrder(b) - mnoOrder(a)) || (b.id - a.id);
    const sortList = (arr: MatchItem[]) => {
      arr.sort((a, b) => {
        if (sortBy === "oldest") return (when(a) - when(b)) || (mnoOrder(a) - mnoOrder(b)) || (a.id - b.id);
        if (sortBy === "hvm") return (hvmMarginOf(a) ?? 99) - (hvmMarginOf(b) ?? 99) || newestCmp(a, b);
        if (sortBy === "eom") return eomTagsOf(b, resolveNick).length - eomTagsOf(a, resolveNick).length || newestCmp(a, b);
        if (sortBy === "highest") return highestTotalOf(b) - highestTotalOf(a) || newestCmp(a, b);
        if (sortBy === "lowest") return lowestTotalOf(a) - lowestTotalOf(b) || newestCmp(a, b);
        if (sortBy === "title") return (a.title || "").localeCompare(b.title || "") || newestCmp(a, b);
        return newestCmp(a, b);
      });
    };

    sortList(exact);
    sortList(related);

    return {
      exactMatches: exact,
      relatedMatches: related,
      relatedHintById: hints,
      relatedSampleNames: sampleNames,
    };
  }, [
    matches,
    activeEventGroup,
    selectedCategory,
    selectedYear,
    selectedMonth,
    hasActiveSearch,
    trimmedSearch,
    resolvedSearchPlayer,
    matchSearchIndex,
    selectedFormat,
    selectedResult,
    selectedPerf,
    replayOnly,
    sortBy,
    resolveNick,
  ]);

  const effectiveSearchTab: SearchMatchTier =
    hasActiveSearch &&
    ((searchTab === "related" && relatedMatches.length > 0) ||
      (exactMatches.length === 0 && relatedMatches.length > 0))
      ? "related"
      : "exact";

  const filteredMatches = hasActiveSearch
    ? effectiveSearchTab === "exact"
      ? exactMatches
      : relatedMatches
    : exactMatches;

  const totalSearchHits = exactMatches.length + relatedMatches.length;

  /* ================================================================
     PAGINATION (EXACT & RELATED ARE COMPLETELY SEPARATE)
  ================================================================ */

  const activeListLength = isEventFolderView ? filteredEventGroups.length : filteredMatches.length;

  const totalPages = Math.max(
    1,
    Math.ceil(activeListLength / pageSize)
  );

  const safePage = Math.min(page, totalPages);

  const visibleMatches = useMemo(
    () =>
      showAll
        ? filteredMatches
        : filteredMatches.slice(
            (safePage - 1) * pageSize,
            safePage * pageSize
          ),
    [filteredMatches, safePage, pageSize, showAll]
  );

  const visibleEventGroups = useMemo(
    () =>
      showAll
        ? filteredEventGroups
        : filteredEventGroups.slice(
            (safePage - 1) * pageSize,
            safePage * pageSize
          ),
    [filteredEventGroups, safePage, pageSize, showAll]
  );

  const rangeStart = activeListLength
    ? (showAll ? 1 : (safePage - 1) * pageSize + 1)
    : 0;

  const rangeEnd = showAll
    ? activeListLength
    : Math.min(safePage * pageSize, activeListLength);

  /* ================================================================
     ACTIVE FILTERS
  ================================================================ */

  const activeFilters: {
    label: string;
    clear: () => void;
  }[] = [];

  if (selectedCategory !== "all") {
    const category = SIDEBAR_CATEGORIES.find(
      (cat) => cat.key === selectedCategory
    );

    activeFilters.push({
      label: `${category?.icon ?? ""} ${
        category?.short ?? ""
      }`,
      clear: () => selectCategory("all"),
    });
  }

  if (activeEventGroup) {
    activeFilters.push({
      label: `📁 ${activeEventGroup.name}`,
      clear: () => setSelectedEventKey(null),
    });
  }

  if (selectedYear !== "All") {
    activeFilters.push({
      label: selectedYear,
      clear: () => setSelectedYear("All"),
    });
  }

  if (selectedMonth !== "All") {
    activeFilters.push({
      label: selectedMonth,
      clear: () => setSelectedMonth("All"),
    });
  }

  if (selectedFormat !== "All") {
    activeFilters.push({ label: `🏏 ${selectedFormat}`, clear: () => setSelectedFormat("All") });
  }

  if (selectedResult !== "All") {
    activeFilters.push({ label: `🏁 ${selectedResult}`, clear: () => setSelectedResult("All") });
  }
  if (selectedPerf !== "All") {
    activeFilters.push({ label: PERF_FILTER_LABEL[selectedPerf], clear: () => setSelectedPerf("All") });
  }

  if (replayOnly) {
    activeFilters.push({ label: "▶ Highlights only", clear: () => setReplayOnly(false) });
  }

  if (sortBy !== "newest") {
    activeFilters.push({ label: `⇅ ${SORT_LABEL[sortBy]}`, clear: () => setSortBy("newest") });
  }

  if (searchQuery.trim()) {
    activeFilters.push({
      label: `"${searchQuery.trim()}"`,
      clear: () => setSearchQuery(""),
    });
  }

  const hasFilters = activeFilters.length > 0;

  /* ================================================================
     RESET FILTERS
  ================================================================ */

  const resetAll = () => {
    setSelectedCategory("all");
    setSelectedEventKey(null);
    setSelectedYear("All");
    setSelectedMonth("All");
    setSearchQuery("");
    setSelectedFormat("All");
    setSelectedResult("All");
    setSelectedPerf("All");
    setReplayOnly(false);
    setSortBy("newest");
  };

  /* ================================================================
     PERIOD LABEL
  ================================================================ */

  const periodLabel =
    selectedMonth !== "All" || selectedYear !== "All"
      ? [
          selectedMonth !== "All" ? selectedMonth : "",
          selectedYear !== "All" ? selectedYear : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "All Time";

  const extraFilterCount =
    (selectedYear !== "All" ? 1 : 0) +
    (selectedMonth !== "All" ? 1 : 0) +
    (selectedFormat !== "All" ? 1 : 0) +
    (selectedResult !== "All" ? 1 : 0) +
    (selectedPerf !== "All" ? 1 : 0) +
    (replayOnly ? 1 : 0) +
    (sortBy !== "newest" ? 1 : 0);

  /* ================================================================
     SEARCH BOX
  ================================================================ */

  const SearchBox = (
    <div className="relative w-full">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm">
        🔍
      </span>

      <input
        type="search"
        aria-label="Search matches"
        placeholder="Search matches..."
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        className="mx-input w-full rounded-xl py-2.5 pl-10 pr-9 text-xs font-semibold outline-none"
      />

      {searchQuery && (
        <button
          type="button"
          onClick={() => setSearchQuery("")}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[11px] text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      )}
    </div>
  );

  /* ================================================================
     PAGE
  ================================================================ */

  const [isDarkMatch, setIsDarkMatch] = useState(true);
  useEffect(() => {
    const readTheme = () => {
      try {
        const root = document.documentElement;
        if (root.classList.contains('light')) return false;
        if (root.classList.contains('dark')) return true;
        const dt = root.getAttribute('data-theme');
        if (dt === 'light') return false;
        if (dt === 'dark') return true;
        const saved = localStorage.getItem('fcl-theme') || localStorage.getItem('theme');
        if (saved === 'light') return false;
        if (saved === 'dark') return true;
      } catch {}
      return true;
    };
    setIsDarkMatch(readTheme());
    const observer = new MutationObserver(() => setIsDarkMatch(readTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    const onStorage = () => setIsDarkMatch(readTheme());
    window.addEventListener('storage', onStorage);
    return () => {
      observer.disconnect();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return (
    <div
      data-match-theme={isDarkMatch ? 'dark' : 'light'}
      className={`match-root ${isDarkMatch ? 'match-dark' : 'match-light'} relative min-h-screen overflow-x-clip pb-8 font-sans`}
    >
      {/* ============================================================
          GLOBAL CSS
      ============================================================ */}

      <style jsx global>{`

        /* ============================================================
           FCL OFFICIAL THEME TOKENS
        ============================================================ */

        .match-root {
          --match-bg: #ffffff;
          --match-bg-alt: #f1f5f9;

          --match-card: #ffffff;
          --match-card-alt: #f8fafc;

          --match-heading: #0f172a;
          --match-text: #475569;
          --match-muted: #64748b;

          --match-border: #e2e8f0;

          --match-blue: #1d4ed8;
          --match-primary: #1877F2;

          --match-input: #ffffff;

          --match-summary-bg: #f8fafc;

          --match-modal-bg: #ffffff;

          --match-shadow:
            0 8px 30px rgba(15, 23, 42, 0.06);

          --match-hover-shadow:
            0 25px 60px rgba(24, 119, 242, 0.15);

          --match-grid:
            rgba(100, 116, 139, 0.09);

          background: var(--match-bg);
          color: var(--match-heading);

          transition:
            background 0.3s ease,
            color 0.3s ease;
        }

        .match-root.match-light {
          --match-bg: #f4f7fb;
          --match-bg-alt: #e8eef6;
          --match-card: #ffffff;
          --match-card-alt: #f8fafc;
          --match-heading: #0f172a;
          --match-text: #334155;
          --match-muted: #64748b;
          --match-border: #cbd5e1;
          --match-blue: #1d4ed8;
          --match-primary: #1877F2;
          --match-input: #ffffff;
          --match-summary-bg: #f8fafc;
          --match-modal-bg: #ffffff;
          --match-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
          --match-hover-shadow: 0 20px 45px rgba(24, 119, 242, 0.14);
          --match-grid: rgba(15, 23, 42, 0.045);
          background: var(--match-bg);
          color: var(--match-heading);
        }

        .match-root.match-light .match-gradient-text {
          color: #0f172a;
        }
        .match-root.match-light .match-category-badge {
          background: #eff6ff;
          color: #1d4ed8;
          border-color: #bfdbfe;
        }
        .match-root.match-light .match-date-box {
          background: #f8fafc;
          color: #0f172a;
          border-color: #cbd5e1;
        }
        .match-root.match-light .match-highlight {
          background: #fef9c3;
          color: #713f12;
        }
        .match-root.match-light .match-replay-chip {
          background: #ecfdf5;
          color: #047857;
          border-color: #a7f3d0;
        }
        .match-root.match-light .match-result {
          color: #047857;
        }
        .match-root.match-light input,
        .match-root.match-light select,
        .match-root.match-light textarea {
          background: #ffffff;
          color: #0f172a;
          border-color: #cbd5e1;
        }

        .match-root.match-dark {
          --match-bg: #020617;
          --match-bg-alt: #02050b;

          --match-card: #0f172a;
          --match-card-alt: #0b1220;

          --match-heading: #ffffff;
          --match-text: #94a3b8;
          --match-muted: #94a3b8;

          --match-border: #172033;

          --match-blue: #60a5fa;

          --match-input: #0b1220;

          --match-summary-bg: #030714;

          --match-modal-bg: #0b1220;

          --match-shadow:
            0 12px 40px rgba(0, 0, 0, 0.18);

          --match-hover-shadow:
            0 30px 70px rgba(24, 119, 242, 0.17);

          --match-grid:
            rgba(148, 163, 184, 0.055);
        }

        /* ============================================================
           THEME UTILITIES
        ============================================================ */

        .match-heading {
          color: var(--match-heading);
        }

        .match-text {
          color: var(--match-text);
        }

        .match-muted {
          color: var(--match-muted);
        }

        .match-blue {
          color: var(--match-blue);
        }

        /* ============================================================
           HERO
        ============================================================ */

        .match-hero {
          background: var(--match-bg-alt);
          border-color: var(--match-border);
        }

        .match-grid {
          background-image:
            linear-gradient(
              to right,
              var(--match-grid) 1px,
              transparent 1px
            ),
            linear-gradient(
              to bottom,
              var(--match-grid) 1px,
              transparent 1px
            );

          background-size: 50px 50px;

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

        .match-gradient-text {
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
            matchGradient 6s ease infinite;
        }

        .match-dark .match-gradient-text {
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

        @keyframes matchGradient {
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

        @keyframes matchFloat {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }

          50% {
            transform: translate(25px, -25px) scale(1.08);
          }
        }

        .match-orb {
          animation:
            matchFloat 12s ease-in-out infinite;
        }

        .match-orb-delay {
          animation-delay: -6s;
        }

        /* ============================================================
           HERO BADGES
        ============================================================ */

        .match-hero-badge {
          border-color: rgba(24, 119, 242, 0.3);
          background: rgba(24, 119, 242, 0.09);
          color: var(--match-blue);
        }

        .match-latest {
          background: var(--match-card);
          border-color: var(--match-border);
          box-shadow: var(--match-shadow);
        }

        /* ============================================================
           STATISTICS
        ============================================================ */

        .match-stat {
          background:
            linear-gradient(
              to bottom,
              var(--match-card),
              var(--match-card-alt)
            );

          border-color: var(--match-border);

          box-shadow: var(--match-shadow);
        }

        .match-stat:hover {
          border-color: var(--accent);

          box-shadow:
            0 15px 35px
            color-mix(
              in srgb,
              var(--accent) 15%,
              transparent
            );
        }

        .match-stat-active {
          border-color: var(--accent);

          box-shadow:
            0 0 0 1px var(--accent),
            0 12px 35px
            color-mix(
              in srgb,
              var(--accent) 12%,
              transparent
            );
        }

        /* ============================================================
           FILTER PANEL
        ============================================================ */

        .match-filter-panel {
          background: var(--match-card);
          border-color: var(--match-border);
          box-shadow: var(--match-shadow);
        }

        .match-input {
          background: var(--match-input);
          color: var(--match-heading);
          border-color: var(--match-border);

          transition:
            border-color 0.3s ease,
            box-shadow 0.3s ease;
        }

        .match-input::placeholder {
          color: var(--match-muted);
          opacity: 0.8;
        }

        .match-input:focus {
          border-color: #1877F2;

          box-shadow:
            0 0 0 4px rgba(24, 119, 242, 0.1);
        }

        .match-select {
          background: var(--match-input);
          color: var(--match-heading);
          border-color: var(--match-border);
        }

        .match-select:focus {
          border-color: #1877F2;
          outline: none;
        }

        /* ============================================================
           CATEGORY COLORS
        ============================================================ */

        .match-category-badge {
          color:
            color-mix(
              in srgb,
              var(--accent) 65%,
              #0f172a
            );
        }

        .match-dark .match-category-badge {
          color: var(--accent);
        }

        .match-date-box {
          color:
            color-mix(
              in srgb,
              var(--accent) 75%,
              #0f172a
            );
        }

        .match-dark .match-date-box {
          color: var(--accent);
        }

        /* ============================================================
           DESKTOP CARDS
        ============================================================ */

        .match-card {
          background:
            linear-gradient(
              to bottom,
              var(--match-card),
              var(--match-card-alt)
            );

          border-color: var(--match-border);

          box-shadow: var(--match-shadow);
        }

        .match-card:hover {
          border-color:
            color-mix(
              in srgb,
              var(--accent) 65%,
              transparent
            );

          box-shadow: var(--match-hover-shadow);
        }

        .match-card-footer {
          border-color: var(--match-border);
        }

        .match-arrow {
          background: rgba(24, 119, 242, 0.08);
          border-color: rgba(24, 119, 242, 0.2);
          color: var(--match-blue);
        }

        .match-arrow:hover {
          color: #ffffff;
        }

        /* ============================================================
           MOBILE CARDS
        ============================================================ */

        .match-mobile-card {
          background:
            linear-gradient(
              to right,
              var(--match-card),
              var(--match-card-alt)
            );

          border-color: var(--match-border);

          box-shadow: var(--match-shadow);
        }

        .match-mobile-card:hover {
          border-color:
            color-mix(
              in srgb,
              var(--accent) 55%,
              transparent
            );
        }

        /* ============================================================
           GROUP HEADER
        ============================================================ */

        .match-group-line {
          background: var(--match-border);
        }

        /* ============================================================
           MODAL
        ============================================================ */

        .match-modal-overlay {
          animation:
            matchFadeIn 0.25s ease-out;
        }

        @keyframes matchFadeIn {
          from {
            opacity: 0;
          }

          to {
            opacity: 1;
          }
        }

        .match-modal {
          background: var(--match-modal-bg);
          border-color: var(--match-border);

          animation:
            matchModalEnter 0.35s
            cubic-bezier(.2,.8,.2,1);
        }

        @keyframes matchModalEnter {
          from {
            opacity: 0;
            transform: translateY(25px) scale(0.98);
          }

          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .match-modal-handle {
          background: var(--match-border);
        }

        .match-modal-header {
          background: var(--match-modal-bg);
        }

        .match-modal-footer {
          background: var(--match-modal-bg);
          border-color: var(--match-border);
        }

        .match-close {
          background: var(--match-bg-alt);
          color: var(--match-heading);
        }

        .match-close:hover {
          background: rgba(244, 63, 94, 0.12);
          color: #f43f5e;
        }

        .match-summary {
          background: var(--match-summary-bg);
          border-color: var(--match-border);
          color: var(--match-text);
        }

        .match-highlight {
          background: rgba(245, 158, 11, 0.12);
          color: #b45309;
        }

        .match-dark .match-highlight {
          background: rgba(245, 158, 11, 0.13);
          color: #fbbf24;
        }

        .match-facebook-btn {
          background: #1877F2;

          box-shadow:
            0 10px 30px rgba(24, 119, 242, 0.25);
        }

        .match-facebook-btn:hover {
          background: #0d6fe8;
        }

        /* ============================================================
           MODAL SCROLLBAR
        ============================================================ */

        .match-modal-body::-webkit-scrollbar {
          width: 5px;
        }

        .match-modal-body::-webkit-scrollbar-track {
          background: transparent;
        }

        .match-modal-body::-webkit-scrollbar-thumb {
          background: rgba(24, 119, 242, 0.35);
          border-radius: 20px;
        }

        /* ============================================================
           LOADING SKELETON
        ============================================================ */

        .match-skeleton {
          background: var(--match-card);
          border-color: var(--match-border);
        }

        .match-skeleton-line {
          background: var(--match-border);
        }

        /* ============================================================
           EMPTY STATE
        ============================================================ */

        .match-empty {
          background: var(--match-card);
          border-color: var(--match-border);
          box-shadow: var(--match-shadow);
        }

        /* ============================================================
           BUTTONS
        ============================================================ */

        .match-primary-btn {
          background: #1877F2;
          color: #ffffff;

          box-shadow:
            0 12px 30px rgba(24, 119, 242, 0.22);
        }

        .match-primary-btn:hover {
          background: #0d6fe8;
          transform: translateY(-2px);
        }

        .match-secondary-btn {
          background: var(--match-card);
          color: var(--match-heading);
          border-color: var(--match-border);
        }

        .match-secondary-btn:hover {
          border-color: rgba(24, 119, 242, 0.5);
          color: var(--match-blue);
        }

        /* ============================================================
           STICKY MOBILE STATS
        ============================================================ */

        .match-sticky-stats {
          background:
            color-mix(
              in srgb,
              var(--match-bg) 92%,
              transparent
            );

          border-color: var(--match-border);
        }

        .match-meta-chip, .match-replay-chip { display:inline-flex; align-items:center; border:1px solid var(--match-border); border-radius:6px; padding:3px 6px; font-size:10px; font-weight:800; color:var(--match-heading); background:var(--match-card-alt); }
        .match-replay-chip { color:#047857; background:#10b98115; border-color:#10b98155; }
        .match-dark .match-replay-chip { color:#6ee7b7; }
        .match-result { color:#047857; }
        .match-dark .match-result { color:#6ee7b7; }
        .match-action { display:flex; align-items:center; justify-content:center; min-height:42px; padding:8px; border-radius:12px; color:white; font-size:12px; font-weight:800; text-align:center; transition:transform .2s, filter .2s; }
        .match-action:hover { transform:translateY(-2px); filter:brightness(1.08); }
        .match-action:focus-visible { outline:2px solid var(--match-blue); outline-offset:3px; }
        .match-replay-action { background:#047857; }
        .match-copy-action { background:#6d28d9; }
        .match-card, .match-mobile-card { animation:matchCardEnter .32s ease-out; }
        @keyframes matchCardEnter { from {opacity:0; transform:translateY(6px);} to {opacity:1; transform:translateY(0);} }
        .match-card:hover .match-replay-chip { box-shadow:0 0 12px #10b98133; }
        /* ============================================================
           REDUCED MOTION
        ============================================================ */

        @media (prefers-reduced-motion: reduce) {
          .match-root *,
          .match-root *::before,
          .match-root *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
        }


        /* ============================================================
           MX — STADIUM DASHBOARD THEME
        ============================================================ */

        .mx-stage {
          position: absolute;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 0;
          background: linear-gradient(180deg, #04102a 0%, #020617 55%, #01040d 100%);
        }

        .mx-stage-img {
          position: absolute;
          inset: -4%;
          background-size: cover;
          background-position: center top;
          background-repeat: no-repeat;
          opacity: 0.6;
          animation: mxKen 30s ease-in-out infinite alternate;
        }

        .mx-stage-shade {
          position: absolute;
          inset: 0;
          background:
            radial-gradient(ellipse at 50% 0%, rgba(24, 119, 242, 0.18), transparent 55%),
            linear-gradient(180deg, rgba(2, 6, 23, 0.3) 0%, rgba(2, 6, 23, 0.75) 40%, #020617 100%);
        }

        .mx-flood {
          position: absolute;
          top: -90px;
          width: 420px;
          height: 420px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(200, 228, 255, 0.55), rgba(56, 130, 255, 0.2) 38%, transparent 68%);
          filter: blur(10px);
          animation: mxFlood 5s ease-in-out infinite;
        }

        .mx-flood-l { left: -140px; }
        .mx-flood-r { right: -140px; animation-delay: 1.8s; }

        @keyframes mxFlood {
          0%, 100% { opacity: 0.5; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.12); }
        }

        @keyframes mxKen {
          from { transform: scale(1); }
          to { transform: scale(1.08) translateY(-1.5%); }
        }

        .mx-glass {
          background: linear-gradient(160deg, rgba(14, 28, 64, 0.78), rgba(6, 14, 36, 0.84));
          border: 1px solid rgba(70, 120, 255, 0.28);
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06);
          -webkit-backdrop-filter: blur(14px);
          backdrop-filter: blur(14px);
        }

        .mx-title-grad {
          background: linear-gradient(90deg, #22c55e, #a3e635, #22c55e);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: mxShine 5s linear infinite;
        }

        @keyframes mxShine { to { background-position: 200% center; } }

        .mx-emblem {
          position: relative;
          display: flex;
          height: 64px;
          width: 64px;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          border-radius: 9999px;
          font-size: 30px;
          background: radial-gradient(circle at 30% 25%, rgba(34, 197, 94, 0.35), rgba(8, 20, 50, 0.9));
          border: 1px solid rgba(34, 197, 94, 0.55);
          box-shadow: 0 0 28px rgba(34, 197, 94, 0.35);
          animation: mxBob 3.4s ease-in-out infinite;
        }

        .mx-emblem::after {
          content: "";
          position: absolute;
          inset: -6px;
          border-radius: 9999px;
          border: 1px dashed rgba(34, 197, 94, 0.45);
          animation: mxSpin 14s linear infinite;
        }

        @keyframes mxSpin { to { transform: rotate(360deg); } }
        @keyframes mxBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }

        /* Stat tiles */

        .mx-tile {
          position: relative;
          overflow: hidden;
          border-radius: 16px;
          border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
          background: linear-gradient(150deg, color-mix(in srgb, var(--accent) 20%, #07122b), rgba(6, 12, 30, 0.88));
          -webkit-backdrop-filter: blur(10px);
          backdrop-filter: blur(10px);
          transition: transform 0.3s, box-shadow 0.3s;
        }

        .mx-tile:hover {
          transform: translateY(-3px);
          box-shadow: 0 14px 34px color-mix(in srgb, var(--accent) 35%, transparent);
        }

        .mx-tile::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(110deg, transparent 35%, rgba(255, 255, 255, 0.16) 50%, transparent 65%);
          transform: translateX(-130%);
        }

        .mx-tile:hover::after { animation: mxSweep 0.9s ease; }
        @keyframes mxSweep { to { transform: translateX(130%); } }

        .mx-tile-active {
          box-shadow: 0 0 0 2px var(--accent), 0 12px 34px color-mix(in srgb, var(--accent) 38%, transparent);
        }

        .mx-tile-ico {
          position: relative;
          z-index: 10;
          display: flex;
          height: 44px;
          width: 44px;
          flex-shrink: 0;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          border: 1px solid;
          font-size: 22px;
        }

        /* Sidebar */

        .mx-cat {
          display: flex;
          width: auto;
          flex-shrink: 0;
          align-items: center;
          gap: 10px;
          border-radius: 12px;
          padding: 10px 12px;
          color: #cbd5e1;
          font-size: 13px;
          font-weight: 700;
          white-space: nowrap;
          transition: background 0.25s, transform 0.25s, color 0.25s;
        }

        @media (min-width: 1024px) { .mx-cat { width: 100%; } }
        .mx-cat:hover { background: rgba(255, 255, 255, 0.07); color: #fff; }
        @media (min-width: 1024px) { .mx-cat:hover { transform: translateX(3px); } }

        .mx-cat-active {
          background: linear-gradient(90deg, #1877f2, #2f6bff);
          color: #fff;
          box-shadow: 0 8px 22px rgba(24, 119, 242, 0.45);
        }

        .mx-cat-count {
          margin-left: auto;
          min-width: 26px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.1);
          padding: 2px 8px;
          text-align: center;
          font-size: 11px;
          font-weight: 900;
        }

        .mx-cat-active .mx-cat-count { background: rgba(2, 6, 23, 0.55); }

        .mx-noscroll { scrollbar-width: none; }
        .mx-noscroll::-webkit-scrollbar { display: none; }

        .mx-input, .mx-select {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(120, 150, 255, 0.25);
          color: #fff;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
        }

        .mx-input::placeholder { color: #94a3b8; }

        .mx-input:focus, .mx-select:focus {
          border-color: #22c55e;
          box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.18);
          background: rgba(255, 255, 255, 0.08);
        }

        .mx-select option { background: #0b1220; color: #fff; }

        .mx-green-btn {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border-radius: 12px;
          padding: 11px 14px;
          font-size: 13px;
          font-weight: 900;
          color: #04130a;
          background: linear-gradient(90deg, #16a34a, #22c55e, #4ade80);
          background-size: 200% auto;
          box-shadow: 0 8px 24px rgba(34, 197, 94, 0.35);
          transition: transform 0.2s, background-position 0.5s, box-shadow 0.2s;
        }

        .mx-green-btn:hover { background-position: 100% center; transform: translateY(-2px); box-shadow: 0 12px 30px rgba(34, 197, 94, 0.5); }
        .mx-green-btn:active { transform: scale(0.97); }

        /* Records panel */

        .mx-seg {
          display: inline-flex;
          border-radius: 12px;
          padding: 3px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .mx-seg button {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border-radius: 9px;
          padding: 7px 14px;
          font-size: 12px;
          font-weight: 800;
          color: #cbd5e1;
          transition: background 0.25s, color 0.25s, box-shadow 0.25s;
        }

        .mx-seg button[aria-pressed="true"] {
          background: #1877f2;
          color: #fff;
          box-shadow: 0 6px 18px rgba(24, 119, 242, 0.5);
        }

        .mx-card {
          position: relative;
          display: flex;
          width: 100%;
          align-items: center;
          gap: 14px;
          overflow: hidden;
          border-radius: 16px;
          padding: 12px 14px;
          text-align: left;
          border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
          background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 14%, #08122b), rgba(7, 14, 34, 0.92));
          transition: transform 0.3s, box-shadow 0.3s, border-color 0.3s;
          animation: mxIn 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }

        .mx-card::before {
          content: "";
          position: absolute;
          right: -50px;
          top: -50px;
          height: 150px;
          width: 150px;
          border-radius: 9999px;
          background: var(--accent);
          opacity: 0.14;
          filter: blur(40px);
          transition: opacity 0.4s;
        }

        .mx-card:hover {
          transform: translateY(-4px);
          border-color: var(--accent);
          box-shadow: 0 16px 40px color-mix(in srgb, var(--accent) 30%, transparent);
        }

        .mx-card:hover::before { opacity: 0.4; }
        .mx-card:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

        @keyframes mxIn {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .mx-card .match-date-box { color: #fff; }

        .mx-card .match-meta-chip {
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.14);
          color: #e2e8f0;
        }

        .mx-card .match-replay-chip { animation: mxGlow 2.4s ease-in-out infinite; }

        @keyframes mxGlow {
          0%, 100% { box-shadow: 0 0 0 rgba(16, 185, 129, 0); }
          50% { box-shadow: 0 0 12px rgba(16, 185, 129, 0.5); }
        }

        .mx-dot {
          height: 7px;
          width: 7px;
          flex-shrink: 0;
          border-radius: 9999px;
          background: var(--accent);
          box-shadow: 0 0 8px var(--accent);
          animation: mxPulse 1.8s ease-in-out infinite;
        }

        @keyframes mxPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.5); } }

        .mx-tag {
          align-items: center;
          gap: 4px;
          border: 1px solid;
          border-radius: 9px;
          padding: 4px 9px;
          font-size: 10px;
          font-weight: 900;
          white-space: nowrap;
        }

        .mx-go {
          display: flex;
          height: 34px;
          width: 34px;
          align-items: center;
          justify-content: center;
          border-radius: 11px;
          background: rgba(24, 119, 242, 0.25);
          border: 1px solid rgba(96, 165, 250, 0.4);
          color: #fff;
          font-size: 20px;
          font-weight: 900;
          line-height: 1;
          transition: transform 0.3s, background 0.3s;
        }

        .mx-card:hover .mx-go { transform: translateX(4px); background: #1877f2; }

        .mx-scroll {
          max-height: min(60vh, 620px);
          overflow-y: auto;
          padding-right: 6px;
          scrollbar-width: thin;
          scrollbar-color: #1877f2 transparent;
        }

        .mx-pg {
          display: inline-flex;
          height: 32px;
          min-width: 32px;
          align-items: center;
          justify-content: center;
          border-radius: 9px;
          padding: 0 8px;
          font-size: 12px;
          font-weight: 800;
          color: #cbd5e1;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          transition: background 0.2s, transform 0.2s;
        }

        .mx-pg:hover:not(:disabled) { background: rgba(24, 119, 242, 0.35); transform: translateY(-2px); }
        .mx-pg:disabled { opacity: 0.35; cursor: not-allowed; }
        .mx-pg-active { background: #1877f2; color: #fff; border-color: #1877f2; }

        .mx-viewall {
          display: flex;
          width: 100%;
          align-items: center;
          justify-content: center;
          gap: 10px;
          border-radius: 14px;
          padding: 13px;
          font-size: 13px;
          font-weight: 800;
          color: #fff;
          background: linear-gradient(90deg, rgba(24, 119, 242, 0.12), rgba(34, 197, 94, 0.14), rgba(24, 119, 242, 0.12));
          border: 1px solid rgba(96, 165, 250, 0.3);
          transition: transform 0.25s, box-shadow 0.25s, border-color 0.25s;
        }

        .mx-viewall:hover {
          transform: translateY(-2px);
          border-color: #22c55e;
          box-shadow: 0 10px 30px rgba(34, 197, 94, 0.25);
        }

        .mx-viewall span.arrow { transition: transform 0.25s; }
        .mx-viewall:hover span.arrow { transform: translateX(5px); }

        /* Navbar clearance and stadium visibility (layout-only fix). */
        .match-root .mx-page-content {
          padding-top: calc(var(--fcl-navbar-height, 56px) + 16px);
        }
        .match-root .mx-stage-img {
          opacity: .88;
          background-position: center 42%;
        }
        .match-root .mx-stage-shade {
          background: linear-gradient(180deg, rgba(2,6,23,.25), rgba(2,6,23,.48) 35%, var(--match-bg) 100%);
        }
        @media (max-width: 640px) {
          .match-root .mx-page-content {
            padding-top: calc(var(--fcl-navbar-height, 56px) + 12px);
            padding-left: 12px;
            padding-right: 12px;
          }

          /* Keep every dashboard tile inside the phone viewport. */
          .mx-stat-grid {
            min-width: 0;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .mx-stat-grid > button:last-child {
            grid-column: 1 / -1;
            width: calc(50% - 4px);
            justify-self: center;
          }
          .mx-stat-grid .mx-tile {
            min-width: 0;
            gap: 8px;
            padding: 9px 8px;
            border-radius: 13px;
          }
          .mx-stat-grid .mx-tile-ico {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            font-size: 18px;
          }
          .mx-stat-grid .mx-tile > span:last-child {
            min-width: 0;
          }
          .mx-stat-grid .mx-tile > span:last-child > span:first-child {
            font-size: 22px;
          }
          .mx-stat-grid .mx-tile > span:last-child > span:last-child {
            font-size: 9px;
          }

          /* Two-column category layout: no sideways scrolling. */
          .mx-category-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            min-width: 0;
          }
          .mx-category-grid .mx-cat {
            width: 100%;
            min-width: 0;
            gap: 6px;
            padding: 9px 7px;
            font-size: 10px;
          }
          .mx-category-grid .mx-cat > span:nth-child(2) {
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .mx-category-grid .mx-cat-count {
            min-width: 21px;
            padding: 2px 5px;
            font-size: 10px;
          }

          /* Mobile: category choices stay in the stat tiles above. */
          .match-root aside.mx-glass {
            padding: 12px;
          }
          .match-root aside.mx-glass > .mb-3 {
            margin-bottom: 10px;
          }
          .match-root aside.mx-glass .my-4 {
            margin-top: 0;
            margin-bottom: 10px;
          }

          .match-root .mx-glass {
            min-width: 0;
          }
          /* Grid mode becomes compact two-column match tiles on phones.
             List mode deliberately keeps the original full-width horizontal row. */
          .match-root .mx-records-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }
          .match-root .mx-records-grid .mx-card {
            min-width: 0;
            min-height: 166px;
            height: 100%;
            flex-direction: column;
            align-items: stretch;
            justify-content: flex-start;
            gap: 8px;
            padding: 10px;
            border-radius: 14px;
          }
          .match-root .mx-records-grid .mx-card .match-date-box {
            width: 40px;
            height: 42px;
            border-radius: 11px;
          }
          .match-root .mx-records-grid .mx-card .match-date-box span:first-child {
            font-size: 18px;
          }
          .match-root .mx-records-grid .mx-card .match-date-box span:last-child {
            margin-top: 3px;
            font-size: 8px;
          }
          .match-root .mx-records-grid .mx-card > div:nth-child(2) {
            width: 100%;
          }
          .match-root .mx-records-grid .mx-card > div:last-child {
            position: absolute;
            top: 9px;
            right: 9px;
            height: auto;
            align-self: auto;
          }
          .match-root .mx-records-grid .mx-card .mx-go {
            width: 23px;
            height: 23px;
            border-radius: 8px;
            font-size: 16px;
          }
          .match-root .mx-records-grid .mx-card h3 {
            display: -webkit-box;
            overflow: hidden;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 3;
            padding-right: 2px;
            font-size: 11px;
            line-height: 1.3;
          }
          .match-root .mx-records-grid .mx-card .match-meta-chip,
          .match-root .mx-records-grid .mx-card .match-replay-chip {
            font-size: 8px;
            padding: 2px 4px;
          }
          .match-root .mx-records-grid .mx-card .match-result {
            margin-top: 5px;
            font-size: 9px;
          }

          /* List mode: full-width, horizontal, readable rows. */
          .match-root .mx-records-list {
            grid-template-columns: minmax(0, 1fr);
          }
          .match-root .mx-records-list .mx-card {
            width: 100%;
            min-width: 0;
            flex-direction: row;
            align-items: center;
            gap: 9px;
            padding: 10px;
          }
          .match-root .mx-records-list .mx-card .match-date-box {
            width: 50px;
            height: 54px;
          }
          .match-root .mx-records-list .mx-card h3 {
            font-size: 13px;
          }
          .match-root .mx-records-list .mx-card .match-meta-chip,
          .match-root .mx-records-list .mx-card .match-replay-chip {
            font-size: 9px;
            padding: 3px 5px;
          }
          .match-root .mx-go {
            width: 28px;
            height: 28px;
          }
        }

        .mx-root-skeleton-fix .match-skeleton { background: rgba(255, 255, 255, 0.04); border-color: rgba(255, 255, 255, 0.08); }


        /* ============================================================
           PREMIUM v11 — filters, details popup, replay buttons
        ============================================================ */
        .mx-select { appearance: none; -webkit-appearance: none; cursor: pointer; padding-right: 28px;
          background-image: linear-gradient(45deg, transparent 50%, #94a3b8 50%), linear-gradient(135deg, #94a3b8 50%, transparent 50%);
          background-position: calc(100% - 15px) 50%, calc(100% - 10px) 50%; background-size: 5px 5px; background-repeat: no-repeat; }
        .mx-select:hover { border-color: rgba(34, 197, 94, .5); }
        .mx-toggle { display: flex; width: 100%; align-items: center; gap: 10px; border-radius: 12px; padding: 10px 12px; font-size: 12px; font-weight: 800;
          color: #cbd5e1; background: rgba(255,255,255,.05); border: 1px solid rgba(120,150,255,.25); transition: background .3s, border-color .3s, color .3s, transform .2s; }
        .mx-toggle:hover { border-color: rgba(34,197,94,.55); transform: translateY(-1px); }
        .mx-toggle-dot { width: 30px; height: 17px; border-radius: 999px; background: rgba(148,163,184,.35); position: relative; transition: background .3s; flex: none; }
        .mx-toggle-dot::after { content: ''; position: absolute; top: 2px; left: 2px; width: 13px; height: 13px; border-radius: 50%; background: #fff; transition: transform .3s cubic-bezier(.34,1.56,.64,1); }
        .mx-toggle[aria-pressed="true"] { color: #bbf7d0; background: rgba(34,197,94,.14); border-color: rgba(34,197,94,.6); }
        .mx-toggle[aria-pressed="true"] .mx-toggle-dot { background: #22c55e; }
        .mx-toggle[aria-pressed="true"] .mx-toggle-dot::after { transform: translateX(13px); }

        .match-modal-overlay > button { background: radial-gradient(900px 500px at 20% 10%, rgba(24,119,242,.18), transparent 60%), radial-gradient(800px 500px at 90% 90%, rgba(168,85,247,.16), transparent 60%), rgba(2,6,23,.82) !important; backdrop-filter: blur(16px) saturate(1.2) !important; }
        .match-modal { position: relative; border-radius: 28px; border: 1px solid transparent !important;
          background: linear-gradient(var(--match-modal-bg), var(--match-modal-bg)) padding-box, linear-gradient(140deg, rgba(56,189,248,.7), rgba(24,119,242,.25) 40%, rgba(168,85,247,.55)) border-box;
          box-shadow: 0 40px 120px -30px rgba(0,0,0,.7), 0 0 70px -26px rgba(56,189,248,.5);
          animation: matchModalEnter .55s cubic-bezier(.22,1,.36,1) both; }
        @media (min-width: 640px) { .match-modal { max-width: 820px; } }
        .match-modal-header::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(500px 160px at 0 0, rgba(56,189,248,.12), transparent 70%); }
        .match-close { width: 40px; height: 40px; border-radius: 14px; border: 1px solid var(--match-border); transition: transform .35s cubic-bezier(.22,1,.36,1), background .25s, color .25s; }
        .match-modal .match-heading { letter-spacing: -.01em; }
        .match-summary { border-radius: 22px; background-image: linear-gradient(180deg, rgba(56,189,248,.05), transparent 120px); }
        .match-modal-body { scroll-behavior: smooth; }

        .match-action { position: relative; overflow: hidden; min-height: 50px; padding: 10px 14px; border-radius: 15px; font-size: 13px; letter-spacing: .02em; gap: 8px;
          border: 1px solid rgba(255,255,255,.22); box-shadow: inset 0 1px 0 rgba(255,255,255,.28), 0 14px 28px -14px rgba(0,0,0,.55);
          transition: transform .35s cubic-bezier(.22,1,.36,1), box-shadow .35s, filter .25s; }
        .match-action::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(105deg, transparent 38%, rgba(255,255,255,.35) 50%, transparent 62%); transform: translateX(-130%); transition: transform .8s cubic-bezier(.22,1,.36,1); }
        .match-action:hover { transform: translateY(-3px); filter: none; }
        .match-action:hover::after { transform: translateX(130%); }
        .match-action:active { transform: scale(.96); transition-duration: .1s; }
        .match-facebook-btn { background: linear-gradient(135deg, #3b9bff, #1877F2 55%, #0f56c4); }
        .match-replay-action { background: linear-gradient(135deg, #34e8b0, #0fb98a 50%, #047857); box-shadow: inset 0 1px 0 rgba(255,255,255,.4), 0 16px 34px -12px rgba(16,185,129,.8); }
        .match-copy-action { background: linear-gradient(135deg, #9a6bff, #6d28d9 55%, #4c1d95); }
        @keyframes mxReplayPulse { 0%,100% { box-shadow: inset 0 1px 0 rgba(255,255,255,.4), 0 16px 34px -12px rgba(16,185,129,.8), 0 0 0 0 rgba(16,185,129,.45); } 50% { box-shadow: inset 0 1px 0 rgba(255,255,255,.4), 0 16px 34px -12px rgba(16,185,129,.8), 0 0 0 9px rgba(16,185,129,0); } }
        @media (min-width: 1800px) { .match-modal { max-width: 1040px; } .match-action { min-height: 60px; font-size: 16px; } }
        @media (prefers-reduced-motion: reduce) { .match-replay-action, .match-modal { animation: none !important; } .match-action::after { display: none; } }

        /* ============================================================
           V20 — STRUCTURED MATCH CARD WITH TEAM SCORES + RESULT + EOM
        ============================================================ */
        .mx-card {
          flex-direction: column;
          align-items: stretch;
          justify-content: flex-start;
          gap: 9px;
          padding: 13px 14px;
        }
        .mx-focus-strip {
          line-height: 1;
        }
        .mx-focus-mno {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border-radius: 7px;
          padding: 3.5px 8.5px;
          font-size: 10.5px;
          font-weight: 900;
          letter-spacing: 0.05em;
          color: #1c1202;
          background: linear-gradient(135deg, #fde047, #f59e0b 70%, #d97706);
          border: 1px solid rgba(254, 240, 138, 0.9);
          box-shadow: 0 3px 10px rgba(245, 158, 11, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.45);
          white-space: nowrap;
        }
        .mx-focus-mno.is-knockout {
          color: #fffbeb;
          background: linear-gradient(135deg, #f43f5e, #d97706 75%, #b45309);
          border-color: rgba(253, 224, 71, 0.85);
          box-shadow: 0 3px 12px rgba(244, 63, 94, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.35);
        }
        .mx-focus-fmt {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border-radius: 7px;
          padding: 3px 8.5px;
          font-size: 10.5px;
          font-weight: 900;
          letter-spacing: 0.02em;
          border: 1px solid rgba(148, 163, 184, 0.4);
          background: rgba(30, 41, 59, 0.8);
          color: #e2e8f0;
          white-space: nowrap;
        }
        .mx-focus-fmt.mx-fmt-odi {
          color: #a7f3d0;
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.24), rgba(6, 182, 212, 0.16));
          border-color: rgba(52, 211, 153, 0.58);
          box-shadow: 0 2px 8px rgba(16, 185, 129, 0.2);
        }
        .mx-focus-fmt.mx-fmt-t20 {
          color: #fed7aa;
          background: linear-gradient(135deg, rgba(249, 115, 22, 0.26), rgba(225, 29, 72, 0.18));
          border-color: rgba(251, 146, 60, 0.62);
          box-shadow: 0 2px 8px rgba(249, 115, 22, 0.22);
        }
        .mx-focus-fmt.mx-fmt-test {
          color: #f5d0fe;
          background: linear-gradient(135deg, rgba(168, 85, 247, 0.28), rgba(219, 39, 119, 0.18));
          border-color: rgba(192, 132, 252, 0.6);
          box-shadow: 0 2px 8px rgba(168, 85, 247, 0.22);
        }
        .mx-focus-fmt.mx-fmt-other {
          color: #bae6fd;
          background: rgba(14, 165, 233, 0.2);
          border-color: rgba(56, 189, 248, 0.5);
        }
        .mx-vs-sep {
          display: inline-block;
          margin: 0 6px;
          font-size: 0.78em;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #7dd3fc;
          opacity: 0.9;
        }
        .mx-utility-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
        }
        .mx-duration-tag {
          font-size: 10.5px;
          font-weight: 700;
          color: #94a3b8;
          letter-spacing: 0.01em;
          white-space: nowrap;
          margin-left: auto;
        }
        .mx-card-top {
          display: flex;
          align-items: center;
          gap: 11px;
          width: 100%;
          min-width: 0;
        }
        .mx-card .mx-go {
          height: 26px;
          width: 26px;
          border-radius: 8px;
          font-size: 17px;
        }
        .mx-card .mx-tag {
          padding: 3px 8px;
          font-size: 9.5px;
        }
        .mx-score-box {
          border-radius: 11px;
          border: 1px solid rgba(148, 163, 184, 0.16);
          background: linear-gradient(180deg, rgba(2, 8, 23, 0.62), rgba(4, 13, 32, 0.72));
          overflow: hidden;
        }
        .mx-score-rows {
          display: flex;
          flex-direction: column;
        }
        .mx-score-team {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 5.5px 10px;
          font-size: 11.5px;
          line-height: 1.25;
          color: #cbd5e1;
          border-bottom: 1px solid rgba(148, 163, 184, 0.1);
        }
        .mx-score-team:last-child {
          border-bottom: 0;
        }
        .mx-score-team.mx-score-other {
          color: #94a3b8;
        }
        .mx-score-team.mx-score-other .mx-score-inn strong {
          color: #cbd5e1;
          font-weight: 800;
        }
        .mx-score-team.mx-score-win {
          background: linear-gradient(90deg, rgba(16, 185, 129, 0.15), rgba(16, 185, 129, 0.03) 75%);
          box-shadow: inset 3px 0 0 #10b981;
          color: #ffffff;
        }
        .mx-score-tname {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          min-width: 0;
          flex: 1;
          font-weight: 800;
          letter-spacing: 0.01em;
        }
        .mx-tname-full {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mx-tname-short {
          display: none;
        }
        .mx-win-dot {
          width: 6px;
          height: 6px;
          border-radius: 9999px;
          flex-shrink: 0;
          background: #34d399;
          box-shadow: 0 0 8px rgba(52, 211, 153, 0.85);
        }
        .mx-score-vals {
          display: inline-flex;
          align-items: baseline;
          gap: 5px;
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
        }
        .mx-score-inn {
          display: inline-flex;
          align-items: baseline;
          gap: 3px;
        }
        .mx-score-inn strong {
          font-size: 12.5px;
          font-weight: 900;
          color: #f8fafc;
        }
        .mx-score-team.mx-score-win .mx-score-inn strong {
          color: #fde68a;
        }
        .mx-score-inn small {
          font-size: 10px;
          font-weight: 700;
          color: #94a3b8;
        }
        .mx-score-amp {
          font-size: 10px;
          color: #64748b;
          margin-right: 1px;
        }
        .mx-result-line {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 5.5px 10px;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.015em;
          color: #6ee7b7;
          background: linear-gradient(90deg, rgba(16, 185, 129, 0.14), rgba(56, 189, 248, 0.06));
          border-top: 1px solid rgba(52, 211, 153, 0.2);
        }
        .match-hvm-chip {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          border: 1px solid rgba(251, 113, 133, 0.5);
          background: rgba(244, 63, 94, 0.16);
          color: #fda4af;
          border-radius: 6px;
          padding: 3px 6px;
          font-size: 10px;
          font-weight: 800;
        }
        .mx-eom-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 5px;
          padding-top: 6px;
          border-top: 1px dashed rgba(148, 163, 184, 0.16);
        }
        .mx-eom-lead {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          border-radius: 6px;
          padding: 2.5px 6px;
          font-size: 9.5px;
          font-weight: 900;
          letter-spacing: 0.04em;
          color: #fef08a;
          background: rgba(245, 158, 11, 0.22);
          border: 1px solid rgba(251, 191, 36, 0.5);
        }
        .mx-eom-chip {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          border-radius: 6px;
          padding: 2.5px 6px;
          font-size: 9.5px;
          font-weight: 800;
          color: #fde68a;
          background: rgba(245, 158, 11, 0.09);
          border: 1px solid rgba(251, 191, 36, 0.26);
        }
        .mx-eom-chip.mx-eom-wickets {
          color: #bae6fd;
          background: rgba(56, 189, 248, 0.1);
          border-color: rgba(56, 189, 248, 0.28);
        }
        .mx-eom-chip.mx-eom-hattrick {
          color: #f5d0fe;
          background: rgba(192, 132, 252, 0.13);
          border-color: rgba(192, 132, 252, 0.34);
        }
        .mx-eom-chip.mx-eom-maiden {
          color: #a5f3fc;
          background: rgba(6, 182, 212, 0.16);
          border-color: rgba(34, 211, 238, 0.42);
        }
        .mx-eom-chip.mx-eom-century {
          color: #fef08a;
          background: rgba(234, 179, 8, 0.22);
          border-color: rgba(250, 204, 21, 0.52);
        }

        /* Desktop list mode: keep scores side-by-side cleanly */
        @media (min-width: 768px) {
          .mx-records-list .mx-score-rows.mx-score-two {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .mx-records-list .mx-score-rows.mx-score-two .mx-score-team {
            border-bottom: 0;
          }
          .mx-records-list .mx-score-rows.mx-score-two .mx-score-team:first-child {
            border-right: 1px solid rgba(148, 163, 184, 0.14);
          }
        }

        /* Mobile compact refinements for both 2-col grid and full-width list */
        @media (max-width: 640px) {
          .match-root .mx-records-grid .mx-card {
            min-height: 185px;
            padding: 9px;
            gap: 6px;
          }
          .match-root .mx-records-grid .mx-card-top {
            flex-direction: column;
            align-items: flex-start;
            gap: 6px;
          }
          .match-root .mx-records-grid .mx-card > div:last-child {
            position: static;
            top: auto;
            right: auto;
            width: 100%;
          }
          .match-root .mx-records-grid .mx-card .mx-card-actions {
            position: absolute;
            top: 8px;
            right: 8px;
          }
          .match-root .mx-records-grid .mx-tname-full {
            display: none;
          }
          .match-root .mx-records-grid .mx-tname-short {
            display: inline;
            font-weight: 900;
            font-size: 9.5px;
          }
          .match-root .mx-records-grid .mx-score-team {
            padding: 4px 6px;
            font-size: 9.5px;
            gap: 4px;
          }
          .match-root .mx-records-grid .mx-score-inn strong {
            font-size: 10px;
          }
          .match-root .mx-records-grid .mx-score-inn small {
            font-size: 8px;
          }
          .match-root .mx-records-grid .mx-result-line {
            padding: 4px 6px;
            font-size: 8.5px;
            gap: 4px;
          }
          .match-root .mx-records-grid .match-hvm-chip,
          .match-root .mx-records-grid .mx-eom-lead,
          .match-root .mx-records-grid .mx-eom-chip {
            font-size: 8px;
            padding: 2px 4px;
          }
          .match-root .mx-records-grid .mx-focus-mno,
          .match-root .mx-records-grid .mx-focus-fmt {
            font-size: 8.5px;
            padding: 2px 5.5px;
            border-radius: 5px;
          }
          .match-root .mx-records-grid .mx-duration-tag {
            font-size: 8.5px;
          }
          .match-root .mx-records-grid .mx-card-title {
            font-size: 12px;
          }

          /* Mobile list mode */
          .match-root .mx-records-list .mx-card {
            flex-direction: column;
            align-items: stretch;
            gap: 7px;
            padding: 10px 11px;
          }
          .match-root .mx-records-list .mx-card-top {
            flex-direction: row;
            align-items: center;
          }
          .match-root .mx-records-list .mx-score-team {
            padding: 5px 8px;
            font-size: 10.5px;
          }
          .match-root .mx-records-list .mx-result-line {
            padding: 5px 8px;
            font-size: 9.5px;
          }
        }

        /* ============================================================
           V26 — SERIES & TOURNAMENT EVENT HUB + HOME POST BANNER
        ============================================================ */
        .mx-event-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          max-width: 100%;
          border-radius: 7px;
          padding: 2px 7px;
          font-size: 10px;
          font-weight: 800;
          color: #93c5fd;
          background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.28);
          cursor: pointer;
          transition: background 0.2s, border-color 0.2s, color 0.2s;
        }
        .mx-event-pill:hover {
          background: rgba(56, 189, 248, 0.24);
          border-color: rgba(125, 211, 252, 0.55);
          color: #ffffff;
        }
        .mx-folder-count-chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border-radius: 6px;
          padding: 3px 7px;
          font-size: 10px;
          font-weight: 900;
          color: #e0f2fe;
          background: rgba(14, 165, 233, 0.18);
          border: 1px solid rgba(56, 189, 248, 0.42);
        }
        .mx-home-chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border-radius: 6px;
          padding: 3px 7px;
          font-size: 10px;
          font-weight: 900;
          color: #f3e8ff;
          background: rgba(168, 85, 247, 0.22);
          border: 1px solid rgba(192, 132, 252, 0.48);
        }
        .mx-hub-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 14px;
          border: 1px solid rgba(148, 163, 184, 0.2);
          background: rgba(15, 23, 42, 0.65);
        }
        .mx-hub-back {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border-radius: 10px;
          padding: 6px 12px;
          font-size: 11.5px;
          font-weight: 900;
          color: #e0f2fe;
          background: rgba(24, 119, 242, 0.24);
          border: 1px solid rgba(96, 165, 250, 0.48);
          transition: background 0.2s, transform 0.2s;
        }
        .mx-hub-back:hover {
          background: #1877f2;
          color: #ffffff;
          transform: translateX(-2px);
        }
        .mx-home-banner {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 14px 16px;
          border-radius: 16px;
          border: 1px solid rgba(192, 132, 252, 0.42);
          background: linear-gradient(135deg, rgba(88, 28, 135, 0.32), rgba(15, 23, 42, 0.88) 65%, rgba(24, 119, 242, 0.18));
          box-shadow: 0 12px 32px rgba(15, 23, 42, 0.45);
        }
        @media (min-width: 640px) {
          .mx-home-banner {
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
          }
        }
        .mx-home-fb-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border-radius: 11px;
          padding: 9px 14px;
          font-size: 11.5px;
          font-weight: 900;
          color: #ffffff;
          background: linear-gradient(135deg, #3b9bff, #1877f2 60%, #0f56c4);
          border: 1px solid rgba(147, 197, 253, 0.45);
          box-shadow: 0 8px 20px rgba(24, 119, 242, 0.35);
          text-decoration: none;
          white-space: nowrap;
          transition: transform 0.2s, filter 0.2s;
        }
        .mx-home-fb-btn:hover {
          transform: translateY(-1px);
          filter: brightness(1.08);
        }
        .mx-home-detail-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border-radius: 11px;
          padding: 8px 14px;
          font-size: 11.5px;
          font-weight: 850;
          color: #f3e8ff;
          background: rgba(168, 85, 247, 0.2);
          border: 1px solid rgba(192, 132, 252, 0.45);
          white-space: nowrap;
          transition: background 0.2s, color 0.2s;
        }
        .mx-home-detail-btn:hover {
          background: rgba(168, 85, 247, 0.38);
          color: #ffffff;
        }
        .mx-folder-fmt-chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          border-radius: 999px;
          padding: 3px 8px;
          font-size: 10px;
          font-weight: 850;
          letter-spacing: 0.01em;
          border: 1px solid rgba(148, 163, 184, 0.35);
          background: rgba(30, 41, 59, 0.65);
          color: #e2e8f0;
        }
        .mx-folder-fmt-chip.mx-fmt-odi {
          color: #a7f3d0;
          background: rgba(16, 185, 129, 0.16);
          border-color: rgba(52, 211, 153, 0.42);
        }
        .mx-folder-fmt-chip.mx-fmt-t20 {
          color: #fde68a;
          background: rgba(245, 158, 11, 0.16);
          border-color: rgba(251, 191, 36, 0.45);
        }
        .mx-folder-fmt-chip.mx-fmt-test {
          color: #f5d0fe;
          background: rgba(168, 85, 247, 0.18);
          border-color: rgba(192, 132, 252, 0.45);
        }
        .mx-hub-formats {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 12px 14px;
          border-radius: 16px;
          border: 1px solid rgba(56, 189, 248, 0.32);
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(14, 34, 68, 0.88) 55%, rgba(23, 37, 84, 0.85));
          box-shadow: 0 12px 28px rgba(2, 6, 23, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        }
        .mx-hub-formats-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .mx-hub-formats-kicker {
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 0.12em;
          color: #7dd3fc;
          text-transform: uppercase;
        }
        .mx-hub-formats-sub {
          font-size: 10.5px;
          font-weight: 700;
          color: #94a3b8;
        }
        .mx-hub-formats-row {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .mx-hub-fmt-btn {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 14px;
          border-radius: 12px;
          border: 1px solid rgba(148, 163, 184, 0.28);
          background: rgba(15, 23, 42, 0.72);
          color: #cbd5e1;
          font-size: 12.5px;
          font-weight: 850;
          cursor: pointer;
          transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
        }
        .mx-hub-fmt-btn:hover {
          transform: translateY(-2px);
          color: #ffffff;
          border-color: rgba(125, 211, 252, 0.55);
          background: rgba(30, 41, 59, 0.92);
        }
        .mx-hub-fmt-icon {
          font-size: 14px;
          line-height: 1;
        }
        .mx-hub-fmt-label {
          white-space: nowrap;
        }
        .mx-hub-fmt-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 22px;
          height: 20px;
          padding: 0 6px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 900;
          background: rgba(255, 255, 255, 0.1);
          color: #e2e8f0;
        }
        .mx-hub-fmt-btn.mx-fmt-all.is-active {
          background: linear-gradient(135deg, #2563eb, #0284c7 55%, #06b6d4);
          border-color: rgba(125, 211, 252, 0.85);
          color: #ffffff;
          box-shadow: 0 8px 22px rgba(2, 132, 199, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }
        .mx-hub-fmt-btn.mx-fmt-odi:hover {
          border-color: rgba(52, 211, 153, 0.65);
        }
        .mx-hub-fmt-btn.mx-fmt-odi.is-active {
          background: linear-gradient(135deg, #059669, #0d9488 55%, #0284c7);
          border-color: rgba(110, 231, 183, 0.85);
          color: #ffffff;
          box-shadow: 0 8px 22px rgba(16, 185, 129, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }
        .mx-hub-fmt-btn.mx-fmt-t20:hover {
          border-color: rgba(251, 191, 36, 0.65);
        }
        .mx-hub-fmt-btn.mx-fmt-t20.is-active {
          background: linear-gradient(135deg, #f59e0b, #ea580c 60%, #e11d48);
          border-color: rgba(253, 224, 71, 0.85);
          color: #ffffff;
          box-shadow: 0 8px 22px rgba(245, 158, 11, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }
        .mx-hub-fmt-btn.mx-fmt-test:hover {
          border-color: rgba(192, 132, 252, 0.65);
        }
        .mx-hub-fmt-btn.mx-fmt-test.is-active {
          background: linear-gradient(135deg, #7c3aed, #9333ea 55%, #db2777);
          border-color: rgba(233, 213, 255, 0.85);
          color: #ffffff;
          box-shadow: 0 8px 22px rgba(147, 51, 234, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }
        .mx-hub-fmt-btn.mx-fmt-other.is-active {
          background: linear-gradient(135deg, #4f46e5, #0284c7);
          border-color: rgba(165, 180, 252, 0.85);
          color: #ffffff;
          box-shadow: 0 8px 22px rgba(79, 70, 229, 0.42);
        }
        .mx-hub-fmt-btn.is-active .mx-hub-fmt-count {
          background: rgba(2, 6, 23, 0.32);
          color: #ffffff;
        }
        @media (max-width: 640px) {
          .mx-hub-formats {
            padding: 10px 10px;
            gap: 8px;
          }
          .mx-hub-formats-row {
            gap: 6px;
          }
          .mx-hub-fmt-btn {
            padding: 7px 10px;
            font-size: 11px;
            gap: 6px;
            border-radius: 10px;
            flex: 1 1 auto;
            justify-content: center;
          }
          .mx-hub-fmt-icon {
            font-size: 12px;
          }
          .mx-hub-fmt-count {
            min-width: 18px;
            height: 17px;
            font-size: 10px;
            padding: 0 5px;
          }
          .match-root .mx-records-grid .mx-folder-fmt-chip {
            font-size: 8px;
            padding: 2px 5px;
          }
        }
        @media (max-width: 640px) {
          .match-root .mx-records-grid .mx-event-pill {
            font-size: 8px;
            padding: 1.5px 5px;
          }
          .match-root .mx-records-grid .mx-folder-count-chip,
          .match-root .mx-records-grid .mx-home-chip {
            font-size: 8px;
            padding: 2px 5px;
          }
        }

        /* ============================================================
           DUAL-LAYER EXACT vs. RELATED SEARCH BAR & BRIDGE
        ============================================================ */
        .mx-search-tier-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 13px;
          border-radius: 15px;
          border: 1px solid rgba(56, 189, 248, 0.3);
          background: linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(10, 32, 62, 0.88));
          box-shadow: 0 10px 24px rgba(2, 6, 23, 0.35);
        }
        .mx-tier-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7.5px 13px;
          border-radius: 11px;
          border: 1px solid rgba(148, 163, 184, 0.28);
          background: rgba(15, 23, 42, 0.72);
          color: #cbd5e1;
          font-size: 12px;
          font-weight: 850;
          cursor: pointer;
          transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
        }
        .mx-tier-btn:hover {
          transform: translateY(-1px);
          color: #ffffff;
          border-color: rgba(125, 211, 252, 0.55);
        }
        .mx-tier-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 22px;
          height: 19px;
          padding: 0 6px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 900;
          background: rgba(255, 255, 255, 0.1);
          color: #e2e8f0;
        }
        .mx-tier-btn.mx-tier-exact.is-active {
          background: linear-gradient(135deg, #059669, #0d9488 60%, #0284c7);
          border-color: rgba(110, 231, 183, 0.88);
          color: #ffffff;
          box-shadow: 0 6px 18px rgba(16, 185, 129, 0.4);
        }
        .mx-tier-btn.mx-tier-related.is-active {
          background: linear-gradient(135deg, #d97706, #ea580c 60%, #be185d);
          border-color: rgba(253, 224, 71, 0.82);
          color: #ffffff;
          box-shadow: 0 6px 18px rgba(217, 119, 6, 0.42);
        }
        .mx-tier-btn.is-active .mx-tier-count {
          background: rgba(2, 6, 23, 0.34);
          color: #ffffff;
        }
        .mx-tier-meta {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-left: auto;
        }
        .mx-tier-player-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 850;
          color: #bae6fd;
          background: rgba(14, 165, 233, 0.16);
          border: 1px solid rgba(56, 189, 248, 0.4);
        }
        .mx-tier-query-note {
          font-size: 11px;
          font-weight: 700;
          color: #94a3b8;
        }
        .mx-related-hint-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          max-width: 100%;
          border-radius: 7px;
          padding: 2.5px 8px;
          font-size: 10px;
          font-weight: 800;
          color: #fde68a;
          background: rgba(245, 158, 11, 0.16);
          border: 1px solid rgba(251, 191, 36, 0.42);
        }
        .mx-related-bridge {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 15px;
          border-radius: 14px;
          border: 1px solid rgba(251, 191, 36, 0.42);
          background: linear-gradient(135deg, rgba(120, 53, 15, 0.38), rgba(15, 23, 42, 0.88));
        }
        .mx-related-bridge.mx-related-bridge-back {
          border-color: rgba(52, 211, 153, 0.42);
          background: linear-gradient(135deg, rgba(6, 78, 59, 0.42), rgba(15, 23, 42, 0.88));
        }
        .mx-related-bridge-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border-radius: 10px;
          padding: 8px 14px;
          font-size: 11.5px;
          font-weight: 900;
          color: #1c1202;
          background: linear-gradient(135deg, #fde047, #f59e0b);
          border: 1px solid rgba(254, 240, 138, 0.85);
          cursor: pointer;
          white-space: nowrap;
          transition: transform 0.16s ease, filter 0.16s ease;
        }
        .mx-related-bridge-btn:hover {
          transform: translateY(-1px);
          filter: brightness(1.06);
        }
        .mx-related-bridge-btn.mx-bridge-exact {
          color: #ffffff;
          background: linear-gradient(135deg, #10b981, #0284c7);
          border-color: rgba(110, 231, 183, 0.85);
        }
        @media (max-width: 640px) {
          .mx-search-tier-bar {
            padding: 9px 10px;
            gap: 8px;
          }
          .mx-tier-btn {
            padding: 6.5px 10px;
            font-size: 11px;
            flex: 1 1 auto;
            justify-content: center;
          }
          .mx-tier-meta {
            width: 100%;
            margin-left: 0;
          }
          .mx-related-hint-pill {
            font-size: 8.5px;
            padding: 2px 6px;
          }
          .mx-related-bridge-btn {
            width: 100%;
            justify-content: center;
          }
        }

        /* ============================================================
           PERFORMANCE — no live blur, no always-running paint animations
        ============================================================ */
        .mx-glass, .mx-tile { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
        .mx-glass { background: linear-gradient(160deg, rgba(14, 28, 64, 0.94), rgba(6, 14, 36, 0.96)); }
        .mx-stage-img, .mx-flood, .mx-emblem, .mx-emblem::after, .mx-title-grad, .match-gradient-text, .match-orb,
        .mx-card .match-replay-chip, .mx-dot { animation: none !important; }
        .mx-flood { filter: none; }
        .mx-card::before { filter: none; background: radial-gradient(circle, var(--accent), transparent 70%); }
        .mx-card, .mx-tile { contain: layout paint; }

        /* ============================================================
           V48 — FCL ARENA PRO DESIGN SYNC (MATCHES HOME PAGE v45/v46)
        ============================================================ */
        .match-root.match-dark {
          --match-bg: #070c17;
          --match-bg-alt: #091121;
          --match-card: #0f1b33;
          --match-card-alt: #0a1224;
          --match-heading: #f8fafc;
          --match-text: #b7c6df;
          --match-muted: #8ea4c8;
          --match-border: #1d2e50;
          --match-blue: #60a5fa;
          --match-primary: #f59e0b;
          --match-input: #0a1224;
          --match-summary-bg: #070d1c;
          --match-modal-bg: #0b1326;
          --mx-cut-sm: polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px);
          --mx-cut-md: polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px);
          --mx-cut-lg: polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px);
          font-family: var(--font-body), var(--font-bengali), system-ui, sans-serif;
        }
        .match-root .mx-stage-img {
          opacity: 0.86 !important;
          background-position: center 42% !important;
        }
        .match-root .mx-stage-shade {
          background:
            radial-gradient(ellipse at 50% 0%, rgba(56, 189, 248, 0.16), transparent 55%),
            linear-gradient(180deg, rgba(7, 12, 23, 0.22) 0%, rgba(7, 12, 23, 0.46) 36%, rgba(7, 12, 23, 0.88) 78%, #070c17 100%) !important;
        }
        .match-root .mx-flood {
          opacity: 0.55;
        }
        .match-root .mx-flood-l {
          background: radial-gradient(circle, rgba(56, 189, 248, 0.34), rgba(29, 91, 214, 0.14) 42%, transparent 70%) !important;
        }
        .match-root .mx-flood-r {
          background: radial-gradient(circle, rgba(251, 191, 36, 0.26), rgba(245, 158, 11, 0.10) 42%, transparent 70%) !important;
        }
        .mx-arena-kicker {
          display: inline-flex;
          align-items: center;
          padding: 3px 10px;
          clip-path: var(--mx-cut-sm);
          background: rgba(245, 158, 11, 0.14);
          border-left: 2.5px solid #f59e0b;
          color: #fbbf24;
          font-family: var(--font-arena), sans-serif;
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
        }
        .mx-arena-h1,
        .match-root h2,
        .match-root h3,
        .mx-card-title,
        .mx-modal-title,
        .mx-cat,
        .mx-hub-fmt-btn,
        .mx-tier-btn,
        .mx-focus-mno,
        .mx-focus-fmt,
        .mx-hub-back,
        .mx-pg,
        .mx-viewall,
        .match-action {
          font-family: var(--font-arena), var(--font-bengali), sans-serif;
        }
        .match-root .mx-title-grad {
          background: linear-gradient(95deg, #fbbf24 0%, #f59e0b 52%, #60a5fa 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          -webkit-text-fill-color: transparent;
        }
        .match-root .mx-emblem {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-md);
          background: linear-gradient(145deg, #fbbf24 0%, #f59e0b 55%, #ea580c 100%) !important;
          color: #09101f !important;
          border: 1.5px solid #fde68a !important;
          box-shadow: 0 12px 26px rgba(245, 158, 11, 0.28) !important;
        }
        .match-root .mx-emblem::after {
          display: none !important;
        }
        /* Chamfered Arena Glass Panels */
        .match-root .mx-glass {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-lg);
          background: linear-gradient(160deg, rgba(11, 22, 46, 0.80), rgba(7, 14, 30, 0.88)) !important;
          border: 1px solid rgba(56, 189, 248, 0.28) !important;
          box-shadow: inset 0 1px 0 rgba(251, 191, 36, 0.22), 0 0 24px rgba(56, 189, 248, 0.08), 0 18px 40px rgba(2, 6, 23, 0.42) !important;
        }
        /* Chamfered KPI Stat Tiles */
        .match-root .mx-tile {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-md);
          background: linear-gradient(160deg, rgba(16, 29, 58, 0.96), rgba(9, 17, 36, 0.96)) !important;
          border: 1px solid color-mix(in srgb, var(--accent, #3b82f6) 48%, #22355c) !important;
        }
        .match-root .mx-tile-active {
          background: linear-gradient(135deg, rgba(251, 191, 36, 0.2), rgba(15, 27, 51, 0.96)) !important;
          border-color: #fbbf24 !important;
          box-shadow: 0 10px 24px rgba(245, 158, 11, 0.24) !important;
        }
        .match-root .mx-tile-ico {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
        }
        /* Chamfered Sidebar Category Buttons */
        .match-root .mx-cat {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          font-weight: 700;
          letter-spacing: 0.03em;
          border: 1px solid transparent;
        }
        .match-root .mx-cat:hover {
          background: #142342 !important;
          border-color: rgba(59, 130, 246, 0.42);
        }
        .match-root .mx-cat-active {
          background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 60%, #ea580c 100%) !important;
          color: #09101f !important;
          border-color: #fde68a !important;
          box-shadow: 0 8px 20px rgba(245, 158, 11, 0.32) !important;
        }
        .match-root .mx-cat-active .mx-cat-count {
          background: rgba(9, 16, 31, 0.24) !important;
          color: #09101f !important;
        }
        .match-root .mx-select,
        .match-root .mx-search,
        .match-root .mx-toggle {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          background-color: #0a1224 !important;
          border-color: #243963 !important;
        }
        .match-root .mx-green-btn {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          font-family: var(--font-arena), sans-serif;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          background: linear-gradient(100deg, #10b981, #059669) !important;
        }
        /* View Mode Segmented Switch */
        .match-root .mx-seg {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          background: #0a1224 !important;
          border: 1px solid #243963 !important;
        }
        .match-root .mx-seg button {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          font-family: var(--font-arena), sans-serif;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .match-root .mx-seg button[aria-pressed="true"] {
          background: linear-gradient(180deg, #fbbf24, #f59e0b) !important;
          color: #09101f !important;
        }
        /* Chamfered Match Cards & DateBox & Scorebox */
        .match-root .mx-card {
          position: relative;
          overflow: hidden;
          border-radius: 0 !important;
          clip-path: var(--mx-cut-md);
          background:
            radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--accent, #3b82f6) 18%, transparent), transparent 58%),
            linear-gradient(160deg, rgba(16, 29, 56, 0.90) 0%, rgba(10, 18, 36, 0.94) 100%) !important;
          border: 1.5px solid color-mix(in srgb, var(--accent, #3b82f6) 58%, #243963) !important;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.10),
            0 0 16px color-mix(in srgb, var(--accent, #3b82f6) 14%, transparent) !important;
          transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.28s ease, box-shadow 0.28s ease !important;
        }
        .match-root .mx-card::before {
          content: "";
          position: absolute;
          right: -46px;
          top: -46px;
          width: 150px;
          height: 150px;
          border-radius: 9999px;
          background: radial-gradient(circle, color-mix(in srgb, var(--accent, #38bdf8) 70%, #fbbf24), transparent 70%);
          opacity: 0.14;
          pointer-events: none;
          transition: opacity 0.35s ease, transform 0.35s ease;
        }
        .match-root .mx-card::after {
          content: "";
          position: absolute;
          top: -35%;
          left: -75%;
          width: 58%;
          height: 170%;
          border-radius: 45% 55% 45% 55%;
          background: linear-gradient(
            105deg,
            transparent 0%,
            rgba(255, 255, 255, 0.05) 35%,
            rgba(125, 211, 252, 0.22) 50%,
            rgba(251, 191, 36, 0.18) 60%,
            transparent 100%
          );
          transform: skewX(-22deg) translateX(0);
          opacity: 0;
          pointer-events: none;
          z-index: 2;
        }
        .match-root .mx-card:hover {
          border-color: #fbbf24 !important;
          transform: translateY(-4px);
          box-shadow:
            inset 0 1px 0 rgba(251, 191, 36, 0.35),
            0 0 22px rgba(56, 189, 248, 0.20),
            0 12px 30px color-mix(in srgb, var(--accent, #3b82f6) 28%, rgba(2, 6, 23, 0.65)) !important;
        }
        .match-root .mx-card:hover::before {
          opacity: 0.36;
          transform: scale(1.12);
        }
        .match-root .mx-card:hover::after {
          animation: mxCardSplash 0.78s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @keyframes mxCardSplash {
          0% {
            opacity: 0;
            transform: skewX(-22deg) translateX(0);
          }
          18% {
            opacity: 1;
          }
          82% {
            opacity: 0.85;
          }
          100% {
            opacity: 0;
            transform: skewX(-22deg) translateX(340%);
          }
        }
        .match-root .mx-tile {
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.08),
            0 0 14px color-mix(in srgb, var(--accent, #3b82f6) 14%, transparent) !important;
        }
        .match-root .mx-tile:hover {
          border-color: #fbbf24 !important;
          box-shadow:
            inset 0 1px 0 rgba(251, 191, 36, 0.3),
            0 0 18px rgba(251, 191, 36, 0.22) !important;
        }
        .match-root .mx-card .match-date-box {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          background: linear-gradient(180deg, #132344, #0a1326) !important;
          border: 1px solid rgba(251, 191, 36, 0.35) !important;
          font-family: var(--font-mono), monospace;
        }
        .match-root .mx-card .mx-go {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          background: #1d5bd6 !important;
          border-color: rgba(96, 165, 250, 0.6) !important;
        }
        .match-root .mx-card:hover .mx-go {
          background: #fbbf24 !important;
          color: #09101f !important;
        }
        .match-root .mx-score-box {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          border-color: #213458 !important;
          background: linear-gradient(180deg, #070e1d, #0a1326) !important;
        }
        .match-root .mx-focus-mno {
          border-radius: 0 !important;
          clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
          background: linear-gradient(135deg, #fde047, #f59e0b 75%, #ea580c) !important;
          color: #09101f !important;
          font-weight: 800;
          letter-spacing: 0.06em;
        }
        .match-root .mx-focus-mno.is-day {
          background: linear-gradient(135deg, #fde68a, #f59e0b 65%, #d97706) !important;
          color: #09101f !important;
          border-color: #fef08a !important;
        }
        .match-root .mx-focus-fmt {
          border-radius: 0 !important;
          clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
        }
        /* Format Bar, Dual-Layer Search Bar & Hub Bar */
        .match-root .mx-hub-bar,
        .match-root .mx-hub-formats,
        .match-root .mx-search-tier-bar,
        .match-root .mx-home-banner,
        .match-root .mx-related-bridge {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-md);
          border-color: #243963 !important;
          background: linear-gradient(135deg, #0e1a33, #0a1224) !important;
        }
        .match-root .mx-hub-back,
        .match-root .mx-hub-fmt-btn,
        .match-root .mx-tier-btn,
        .match-root .mx-pg,
        .match-root .mx-viewall,
        .match-root .mx-related-bridge-btn {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
        }
        .match-root .mx-pg-active {
          background: linear-gradient(180deg, #fbbf24, #f59e0b) !important;
          color: #09101f !important;
          border-color: #fde68a !important;
        }
        /* Chamfered Arena MatchModal Popup */
        .match-root .match-modal {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-lg);
          background: linear-gradient(170deg, #0e1a33 0%, #081020 100%) !important;
          border: 1.5px solid rgba(251, 191, 36, 0.42) !important;
        }
        .match-root .mx-modal-date-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3.5px 9px;
          clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
          background: rgba(59, 130, 246, 0.16);
          border: 1px solid rgba(96, 165, 250, 0.45);
          color: #dbeafe;
          font-family: var(--font-mono), monospace;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }
        .match-root .match-close {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          background: #132240 !important;
          border: 1px solid #2b4270 !important;
          color: #e2e8f0 !important;
        }
        .match-root .match-close:hover {
          background: #fbbf24 !important;
          color: #09101f !important;
        }
        .match-root .match-action {
          border-radius: 0 !important;
          clip-path: var(--mx-cut-sm);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .match-root .match-replay-action {
          background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 60%, #ea580c 100%) !important;
          color: #09101f !important;
          border: 1px solid #fde68a !important;
          font-weight: 800 !important;
        }
        .match-root .match-replay-action:hover {
          filter: brightness(1.07);
        }


        /* ============================================================
           V50 — COMPACT MOBILE COMMAND BAR & 1-ROW CATEGORY STRIP
           (Matches appear immediately below search box on phones!)
        ============================================================ */
        .mx-mob-cat-grid {
          display: none;
        }
        @media (max-width: 1023px) {
          .mx-mob-cat-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 5px;
            width: 100%;
          }
        }
        .mx-pc-cat-grid {
          display: none;
        }
        @media (min-width: 1024px) {
          .mx-pc-cat-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(156px, 1fr));
            gap: 8px;
            flex-shrink: 0;
          }
          .mx-pc-cat-btn {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 10px 13px;
            clip-path: var(--mx-cut-sm);
            background: linear-gradient(155deg, rgba(16, 29, 58, 0.94), rgba(9, 17, 36, 0.96));
            border: 1.5px solid color-mix(in srgb, var(--accent, #3b82f6) 55%, #243963);
            color: #eef4ff;
            font-family: var(--font-arena), var(--font-bengali), sans-serif;
            font-size: 13.5px;
            font-weight: 800;
            letter-spacing: 0.03em;
            white-space: nowrap;
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 6px 16px rgba(2, 6, 23, 0.35);
            transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
          }
          .mx-pc-cat-btn:hover {
            transform: translateY(-2px);
            border-color: #fbbf24;
            background: linear-gradient(155deg, rgba(24, 43, 82, 0.96), rgba(13, 24, 48, 0.98));
            box-shadow: 0 8px 20px rgba(56, 189, 248, 0.22);
          }
          .mx-pc-cat-btn.is-active {
            background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 62%, #ea580c 100%);
            border-color: #fde68a;
            color: #09101f;
            box-shadow: 0 8px 22px rgba(245, 158, 11, 0.38);
          }
          .mx-pc-cat-left {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            min-width: 0;
          }
          .mx-pc-cat-ico {
            font-size: 15px;
            line-height: 1;
          }
          .mx-pc-cat-label {
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .mx-pc-cat-cnt {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 26px;
            height: 22px;
            padding: 0 6px;
            background: rgba(255, 255, 255, 0.11);
            font-family: var(--font-mono), monospace;
            font-size: 11.5px;
            font-weight: 900;
            color: #bae6fd;
          }
          .mx-pc-cat-btn.is-active .mx-pc-cat-cnt {
            background: rgba(9, 16, 31, 0.22);
            color: #09101f;
          }
        }
        /* Test Match Day Tabs & Per-Tab Copy Button inside MatchModal */
        .mx-day-tab {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 11px;
          clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
          background: rgba(15, 27, 51, 0.92);
          border: 1px solid rgba(96, 165, 250, 0.35);
          color: #cbd5e1;
          font-family: var(--font-arena), sans-serif;
          font-size: 11.5px;
          font-weight: 800;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          transition: all 0.16s ease;
        }
        .mx-day-tab:hover {
          border-color: #fbbf24;
          color: #ffffff;
        }
        .mx-day-tab.is-active {
          background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 65%, #ea580c 100%);
          border-color: #fde68a;
          color: #09101f;
          box-shadow: 0 4px 14px rgba(245, 158, 11, 0.32);
        }
        .mx-tab-copy-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 10px;
          clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
          background: rgba(59, 130, 246, 0.18);
          border: 1px solid rgba(96, 165, 250, 0.5);
          color: #dbeafe;
          font-family: var(--font-arena), sans-serif;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          transition: background 0.16s ease, color 0.16s ease;
        }
        .mx-tab-copy-btn:hover {
          background: #fbbf24;
          border-color: #fde68a;
          color: #09101f;
        }
        .mx-mob-cat-pill {
          display: inline-flex;
          align-items: center;
          justify-content: space-between;
          gap: 4px;
          min-width: 0;
          width: 100%;
          padding: 6px 7px;
          clip-path: var(--mx-cut-sm);
          background: linear-gradient(160deg, rgba(16, 29, 58, 0.94), rgba(9, 17, 36, 0.96));
          border: 1px solid color-mix(in srgb, var(--accent, #3b82f6) 50%, #243963);
          color: #dbe7fa;
          font-family: var(--font-arena), var(--font-bengali), sans-serif;
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.01em;
          white-space: nowrap;
          transition: background 0.18s ease, border-color 0.18s ease, transform 0.14s ease;
        }
        .mx-mob-cat-pill:active {
          transform: scale(0.95);
        }
        .mx-mob-cat-ico {
          font-size: 12px;
          line-height: 1;
        }
        .mx-mob-cat-cnt {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 16px;
          padding: 0 5px;
          background: rgba(255, 255, 255, 0.1);
          font-family: var(--font-mono), monospace;
          font-size: 10px;
          font-weight: 800;
          color: #bae6fd;
        }
        .mx-mob-cat-pill.is-active {
          background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 62%, #ea580c 100%);
          border-color: #fde68a;
          color: #09101f;
          box-shadow: 0 4px 14px rgba(245, 158, 11, 0.32);
        }
        .mx-mob-cat-pill.is-active .mx-mob-cat-cnt {
          background: rgba(9, 16, 31, 0.22);
          color: #09101f;
        }
        .mx-mob-filter-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          flex-shrink: 0;
          height: 36px;
          padding: 0 11px;
          clip-path: var(--mx-cut-sm);
          background: #102042;
          border: 1px solid rgba(56, 189, 248, 0.45);
          color: #e0f2fe;
          font-family: var(--font-arena), sans-serif;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .mx-mob-filter-btn.is-active {
          background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 70%);
          border-color: #fde68a;
          color: #09101f;
        }
        .mx-mob-filter-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 17px;
          height: 17px;
          padding: 0 4px;
          background: rgba(9, 16, 31, 0.25);
          font-family: var(--font-mono), monospace;
          font-size: 10px;
          font-weight: 900;
          color: #09101f;
        }
        .mx-mob-reset-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 34px;
          height: 36px;
          clip-path: var(--mx-cut-sm);
          background: rgba(244, 63, 94, 0.18);
          border: 1px solid rgba(251, 113, 133, 0.5);
          color: #fda4af;
          font-size: 12px;
          font-weight: 900;
        }
        .mx-mob-done-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          width: 100%;
          padding: 8px 10px;
          clip-path: var(--mx-cut-sm);
          background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 70%);
          border: 1px solid #fde68a;
          color: #09101f;
          font-family: var(--font-arena), sans-serif;
          font-size: 11.5px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        @media (max-width: 1023px) {
          .match-root .mx-mob-command-bar {
            clip-path: var(--mx-cut-md) !important;
            background: rgba(8, 15, 32, 0.94) !important;
            border-color: rgba(56, 189, 248, 0.36) !important;
            box-shadow: 0 10px 26px rgba(2, 6, 23, 0.55) !important;
          }
          .match-root .mx-mob-command-bar .mx-input {
            padding-top: 8px;
            padding-bottom: 8px;
            height: 36px;
          }
        }
        @media (max-width: 640px) {
          .match-root .mx-page-content {
            padding-top: calc(var(--fcl-navbar-height, 56px) + 8px);
            padding-left: 10px;
            padding-right: 10px;
          }
          .match-root .mx-emblem-resp {
            width: 36px !important;
            height: 36px !important;
          }
          .match-root .mx-emblem-resp svg {
            width: 19px;
            height: 19px;
          }
          .match-root aside.mx-glass {
            padding: 7px 8px !important;
          }
        }


        /* ============================================================
           V54 — PC VIEW: CLEAN HEADER (NO RIGHT STAT TILES),
           HIGHLIGHTED & ENLARGED LEFT SIDEBAR CATEGORIES
           (Mobile view completely unchanged!)
        ============================================================ */
        @media (min-width: 1024px) {
          .mx-mob-done-btn,
          .mx-mob-filter-btn,
          .mx-mob-reset-btn {
            display: none !important;
          }
          .match-root .mx-pc-title-glow {
            text-shadow: 0 4px 24px rgba(56, 189, 248, 0.25);
          }
          .match-root aside.mx-glass .mx-category-grid {
            gap: 8px;
          }
          .match-root aside.mx-glass .mx-cat {
            padding: 12px 14px !important;
            font-size: 14px !important;
            font-weight: 800 !important;
            border: 1px solid rgba(56, 189, 248, 0.28) !important;
            background: linear-gradient(135deg, rgba(16, 29, 58, 0.88), rgba(10, 19, 38, 0.94)) !important;
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
            transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease !important;
          }
          .match-root aside.mx-glass .mx-cat:hover {
            transform: translateX(3px);
            border-color: rgba(251, 191, 36, 0.65) !important;
            background: linear-gradient(135deg, rgba(24, 43, 82, 0.95), rgba(14, 25, 50, 0.98)) !important;
            box-shadow: 0 6px 18px rgba(56, 189, 248, 0.18) !important;
          }
          .match-root aside.mx-glass .mx-cat .mx-cat-count {
            min-width: 28px !important;
            padding: 3px 8px !important;
            font-size: 12px !important;
            font-weight: 900 !important;
            font-family: var(--font-mono), monospace !important;
          }
          .match-root aside.mx-glass .mx-cat-active {
            background: linear-gradient(100deg, #fbbf24 0%, #f59e0b 60%, #ea580c 100%) !important;
            color: #09101f !important;
            border-color: #fde68a !important;
            box-shadow: 0 8px 22px rgba(245, 158, 11, 0.38) !important;
            transform: translateX(3px);
          }
          .match-root aside.mx-glass .mx-cat-active .mx-cat-count {
            background: rgba(9, 16, 31, 0.24) !important;
            color: #09101f !important;
          }
        }

        .match-modal-overlay > button { backdrop-filter: none !important; background: rgba(2, 6, 23, .9) !important; }

        /* ===== Light mode: whole directory turns light, readable text ===== */
        .match-root.match-light .mx-stage { background: linear-gradient(180deg, #dbeafe 0%, #f4f7fb 55%, #ffffff 100%) !important; }
        .match-root.match-light .mx-stage-img { opacity: 0.22 !important; }
        .match-root.match-light .mx-stage-shade { background: radial-gradient(ellipse at 50% 0%, rgba(24,119,242,0.12), transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(244,247,251,0.82) 40%, #f4f7fb 100%) !important; }
        .match-root.match-light .mx-glass { background: linear-gradient(160deg, rgba(255,255,255,0.96), rgba(241,245,249,0.97)) !important; border-color: #cbd5e1 !important; box-shadow: 0 14px 38px rgba(15,23,42,0.10) !important; color: #0f172a; }
        .match-root.match-light .mx-tile { background: linear-gradient(150deg, color-mix(in srgb, var(--accent) 10%, #ffffff), #f8fafc) !important; border-color: color-mix(in srgb, var(--accent) 45%, #cbd5e1) !important; color: #0f172a; }
        .match-root.match-light .mx-card { background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 8%, #ffffff), #f8fafc) !important; border-color: color-mix(in srgb, var(--accent) 45%, #cbd5e1) !important; color: #0f172a; }
        .match-root.match-light .mx-card .match-date-box { color: #0f172a !important; }
        .match-root.match-light .mx-card .match-meta-chip { background: #f1f5f9 !important; border-color: #cbd5e1 !important; color: #334155 !important; }
        .match-root.match-light .mx-cat { color: #334155 !important; }
        .match-root.match-light .mx-cat:hover { background: #e2e8f0 !important; color: #0f172a !important; }
        .match-root.match-light .mx-cat-count { background: #e2e8f0 !important; color: #334155 !important; }
        .match-root.match-light .mx-cat-active, .match-root.match-light .mx-cat-active span { color: #ffffff !important; }
        .match-root.match-light .mx-cat-active .mx-cat-count { background: rgba(2,6,23,0.55) !important; color: #ffffff !important; }
        .match-root.match-light .mx-input, .match-root.match-light .mx-select { background: #ffffff !important; color: #0f172a !important; border-color: #94a3b8 !important; }
        .match-root.match-light .mx-input::placeholder { color: #64748b !important; }
        .match-root.match-light .mx-select option { background: #ffffff !important; color: #0f172a !important; }
        .match-root.match-light .mx-seg { background: #e2e8f0 !important; border-color: #cbd5e1 !important; }
        .match-root.match-light .mx-seg button { color: #334155 !important; }
        .match-root.match-light .mx-seg button[aria-pressed="true"] { color: #ffffff !important; }
        .match-root.match-light .mx-pg { color: #334155 !important; background: #ffffff !important; border-color: #cbd5e1 !important; }
        .match-root.match-light .mx-pg-active { color: #ffffff !important; background: #1877f2 !important; }
        .match-root.match-light .mx-go { color: #1d4ed8 !important; background: #dbeafe !important; border-color: #93c5fd !important; }
        .match-root.match-light .mx-card:hover .mx-go { color: #ffffff !important; background: #1877f2 !important; }
        .match-root.match-light .mx-emblem { background: radial-gradient(circle at 30% 25%, rgba(34,197,94,0.25), #ecfdf5) !important; }
        .match-root.match-light [class*="text-white"] { color: #0f172a !important; }
        .match-root.match-light [class*="text-slate-300"], .match-root.match-light [class*="text-slate-200"], .match-root.match-light [class*="text-slate-400"] { color: #475569 !important; }
        .match-root.match-light [class*="text-sky-300"] { color: #0369a1 !important; }
        .match-root.match-light [class*="text-purple-200"] { color: #7e22ce !important; }
        .match-root.match-light .mx-cat-active [class*="text-"], .match-root.match-light .mx-seg button[aria-pressed="true"] [class*="text-"] { color: #ffffff !important; }
        /* Light mode chips/badges: dark text on tinted light backgrounds (no pale-on-light) */
        .match-root.match-light .mx-card .match-date-box, .match-root.match-light .match-date-box { background: linear-gradient(180deg, #ffffff, color-mix(in srgb, var(--accent, #1877f2) 16%, #ffffff)) !important; border: 1px solid color-mix(in srgb, var(--accent, #1877f2) 55%, #94a3b8) !important; color: #0f172a !important; }
        .match-root.match-light .match-date-box span { color: #0f172a !important; }
        .match-root.match-light .match-category-badge { background: color-mix(in srgb, var(--accent, #1877f2) 14%, #ffffff) !important; border-color: color-mix(in srgb, var(--accent, #1877f2) 55%, #94a3b8) !important; color: color-mix(in srgb, var(--accent, #1877f2) 62%, #0f172a) !important; }
        .match-root.match-light .mx-tag { background: color-mix(in srgb, var(--accent, #1877f2) 14%, #ffffff) !important; border-color: color-mix(in srgb, var(--accent, #1877f2) 55%, #94a3b8) !important; color: color-mix(in srgb, var(--accent, #1877f2) 62%, #0f172a) !important; }
        .match-root.match-light .mx-event-pill { background: #eff6ff !important; border-color: #93c5fd !important; color: #1e40af !important; }
        .match-root.match-light .mx-event-pill:hover { background: #dbeafe !important; border-color: #60a5fa !important; color: #1e3a8a !important; }
        .match-root.match-light .mx-eom-lead { background: #fef3c7 !important; border-color: #f59e0b !important; color: #92400e !important; }
        .match-root.match-light .mx-eom-chip { background: #fffbeb !important; border-color: #fbbf24 !important; color: #92400e !important; }
        .match-root.match-light .mx-eom-chip.mx-eom-wickets { background: #f0f9ff !important; border-color: #38bdf8 !important; color: #075985 !important; }
        .match-root.match-light .mx-eom-chip.mx-eom-hattrick { background: #faf5ff !important; border-color: #c084fc !important; color: #6b21a8 !important; }
        .match-root.match-light .mx-eom-chip.mx-eom-maiden { background: #ecfeff !important; border-color: #22d3ee !important; color: #155e75 !important; }
        .match-root.match-light .mx-eom-chip.mx-eom-century { background: #fef9c3 !important; border-color: #eab308 !important; color: #713f12 !important; }
        .match-root.match-light .mx-eom-row { border-top-color: #cbd5e1 !important; }
        .match-root.match-light .match-hvm-chip { background: #fff1f2 !important; border-color: #fb7185 !important; color: #9f1239 !important; }
        .match-root.match-light .mx-home-chip { background: #faf5ff !important; border-color: #c084fc !important; color: #6b21a8 !important; }
        .match-root.match-light .mx-folder-count-chip { background: #f0f9ff !important; border-color: #38bdf8 !important; color: #075985 !important; }
        .match-root.match-light .mx-folder-fmt-chip { background: #f1f5f9 !important; border-color: #94a3b8 !important; color: #334155 !important; }
        .match-root.match-light .mx-folder-fmt-chip.mx-fmt-odi { background: #ecfdf5 !important; border-color: #34d399 !important; color: #065f46 !important; }
        .match-root.match-light .mx-folder-fmt-chip.mx-fmt-t20 { background: #fffbeb !important; border-color: #f59e0b !important; color: #92400e !important; }
        .match-root.match-light .mx-folder-fmt-chip.mx-fmt-test { background: #faf5ff !important; border-color: #c084fc !important; color: #6b21a8 !important; }
        .match-root.match-light .mx-duration-tag, .match-root.match-light .mx-related-hint-pill, .match-root.match-light .mx-modal-date-pill { background: #f1f5f9 !important; border-color: #cbd5e1 !important; color: #334155 !important; }
        .match-root.match-light .mx-arena-kicker { background: #fef3c7 !important; border-color: #f59e0b !important; color: #92400e !important; }
        .match-root.match-light .mx-hub-bar, .match-root.match-light .mx-home-banner, .match-root.match-light .mx-hub-formats { background: linear-gradient(160deg, #ffffff, #eff6ff) !important; border-color: #bfdbfe !important; color: #0f172a !important; box-shadow: 0 10px 28px rgba(15,23,42,0.08) !important; }
        .match-root.match-light .mx-hub-back { background: #dbeafe !important; border-color: #93c5fd !important; color: #1e40af !important; }
        .match-root.match-light .mx-home-detail-btn { background: #faf5ff !important; border-color: #c084fc !important; color: #6b21a8 !important; }
        .match-root.match-light .mx-hub-formats-kicker { color: #0369a1 !important; }
        .match-root.match-light .mx-hub-formats-sub, .match-root.match-light .mx-tier-query-note, .match-root.match-light .mx-tier-meta { color: #475569 !important; }
        .match-root.match-light .mx-hub-fmt-btn, .match-root.match-light .mx-tier-btn, .match-root.match-light .mx-day-tab { background: #ffffff !important; border-color: #cbd5e1 !important; color: #1e293b !important; }
        .match-root.match-light .mx-hub-fmt-label, .match-root.match-light .mx-tier-exact, .match-root.match-light .mx-bridge-exact { color: #0f172a !important; }
        .match-root.match-light .mx-hub-fmt-count, .match-root.match-light .mx-tier-count { background: #e2e8f0 !important; color: #334155 !important; }
        .match-root.match-light .mx-tier-player-pill { background: #eff6ff !important; border-color: #93c5fd !important; color: #1e40af !important; }
        .match-root.match-light [class*="text-amber-100"], .match-root.match-light [class*="text-amber-200"], .match-root.match-light [class*="text-amber-300"] { color: #92400e !important; }
        .match-root.match-light [class*="text-emerald-200"], .match-root.match-light [class*="text-emerald-300"] { color: #047857 !important; }
        .match-root.match-light [class*="text-sky-200"], .match-root.match-light [class*="text-sky-300"], .match-root.match-light [class*="text-sky-400"] { color: #0369a1 !important; }
        .match-root.match-light [class*="text-purple-200"] { color: #7e22ce !important; }
        .match-root.match-light [class*="border-amber-"] { border-color: #f59e0b !important; }
        .match-root.match-light [class*="bg-amber-"] { background-color: #fef3c7 !important; }
        .match-root.match-light .mx-score-box [class*="text-"] { color: #e2e8f0 !important; }
        .match-root.match-light .mx-score-box .mx-result-line, .match-root.match-light .mx-score-box .mx-result-line span { color: #6ee7b7 !important; }
        /* Match popup light mode: white popup, dark readable text/chips */
        .match-root.match-light .match-modal { background: linear-gradient(170deg,#ffffff,#f1f5f9) !important; border-color:#cbd5e1 !important; color:#0f172a !important; }
        .match-root.match-light .match-modal-header, .match-root.match-light .match-modal-footer { background:#ffffff !important; }
        .match-root.match-light .mx-modal-title, .match-root.match-light .mx-modal-title span { color:#0f172a !important; -webkit-text-fill-color:#0f172a !important; }
        .match-root.match-light .mx-modal-title .mx-vs-sep { color:#b45309 !important; -webkit-text-fill-color:#b45309 !important; }
        .match-root.match-light .match-modal .match-heading { color:#0f172a !important; }
        .match-root.match-light .match-modal .match-text, .match-root.match-light .match-modal p, .match-root.match-light .match-modal li { color:#334155 !important; }
        .match-root.match-light .match-modal .match-muted { color:#64748b !important; }
        .match-root.match-light .match-close { background:#f1f5f9 !important; border-color:#cbd5e1 !important; color:#0f172a !important; }
        .match-root.match-light .match-modal-handle { background:#cbd5e1 !important; }
        .match-root.match-light .mx-focus-fmt { color:#0f172a !important; }
        .match-root.match-light .mx-focus-fmt.mx-fmt-odi { background:#d1fae5 !important; color:#065f46 !important; }
        .match-root.match-light .mx-focus-fmt.mx-fmt-t20 { background:#fef3c7 !important; color:#92400e !important; }
        .match-root.match-light .mx-focus-fmt.mx-fmt-test { background:#ede9fe !important; color:#5b21b6 !important; }
        .match-root.match-light .mx-focus-fmt.mx-fmt-other { background:#e0f2fe !important; color:#075985 !important; }
        .match-root.match-light .match-modal [class*="text-white"], .match-root.match-light .match-modal [class*="text-slate-100"], .match-root.match-light .match-modal [class*="text-slate-200"] { color:#1e293b !important; }

      `}</style>

      {/* ============================================================
          STADIUM BACKGROUND
      ============================================================ */}

      <div className="mx-stage" aria-hidden="true">
        <div
          className="mx-stage-img"
          style={{ backgroundImage: `url("${MATCH_BG}")` }}
        />
        <div className="mx-stage-shade" />
        <div className="mx-flood mx-flood-l" />
        <div className="mx-flood mx-flood-r" />
      </div>

      <main className="mx-page-content relative z-10 mx-auto max-w-[1400px] px-4 pb-4 sm:px-6 lg:px-10">
        {/* ============================================================
            HEADER + STAT TILES
        ============================================================ */}

        <header className="mb-2.5 flex flex-col gap-2.5 lg:mb-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <div className="mx-emblem mx-emblem-resp" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3.5" y="5" width="17" height="15" rx="1.6" />
                <path d="M8 3v4M16 3v4M3.5 9.5h17" />
                <path d="M8 14h2.5M13.5 14H16M8 17h4" />
              </svg>
            </div>

            <div className="hidden h-14 w-px bg-[#24375a] sm:block" />

            <div className="min-w-0 flex-1">
              <span className="mx-arena-kicker hidden sm:inline-flex">FCL ARENA · OFFICIAL ARCHIVE</span>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 sm:block">
                <h1 className="mx-arena-h1 mx-pc-title-glow text-[21px] font-bold uppercase leading-none tracking-[0.01em] text-white sm:mt-1 sm:text-[36px] lg:text-[42px] lg:tracking-[0.02em]">
                  Match <span className="mx-title-grad">Directory</span>
                </h1>
                {latestLabel && (
                  <span className="text-[11px] font-extrabold text-emerald-300 sm:hidden">
                    ● {latestLabel}
                  </span>
                )}
              </div>

              <p className="mt-1.5 hidden text-xs font-semibold text-[#9eb3d4] sm:block sm:text-sm">
                Explore FCL Match Records, Series Hubs &amp; Virtual Replays
              </p>

              {latestLabel && (
                <p className="mt-1.5 hidden text-[13px] font-extrabold tracking-[0.02em] text-emerald-300 sm:block">
                  ● Latest match: {latestLabel}
                </p>
              )}
            </div>
          </div>

          {/* Mobile (<1024px): Compact 3x2 Grid */}
          <nav className="mx-mob-cat-grid" aria-label="Match categories">
            {SIDEBAR_CATEGORIES.map((category) => {
              const active = selectedCategory === category.key;
              return (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => selectCategory(category.key)}
                  aria-pressed={active}
                  className={`mx-mob-cat-pill${active ? " is-active" : ""}`}
                  style={{ "--accent": category.color } as React.CSSProperties}
                >
                  <span className="mx-mob-cat-ico" aria-hidden="true">{category.icon}</span>
                  <span className="truncate">{category.short}</span>
                  <span className="mx-mob-cat-cnt">{loading ? 0 : counts[category.key] ?? 0}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop (>=1024px): Focused Category Buttons aligned right beside Title */}
          <nav className="mx-pc-cat-grid" aria-label="Match categories desktop">
            {SIDEBAR_CATEGORIES.map((category) => {
              const active = selectedCategory === category.key;
              return (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => selectCategory(category.key)}
                  aria-pressed={active}
                  className={`mx-pc-cat-btn${active ? " is-active" : ""}`}
                  style={{ "--accent": category.color } as React.CSSProperties}
                >
                  <span className="mx-pc-cat-left">
                    <span className="mx-pc-cat-ico" aria-hidden="true">{category.icon}</span>
                    <span className="mx-pc-cat-label">{category.short}</span>
                  </span>
                  <span className="mx-pc-cat-cnt">{loading ? 0 : counts[category.key] ?? 0}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* ============================================================
            DASHBOARD
        ============================================================ */}

        <div className="grid gap-2.5 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-4">
          {/* ---------------- SIDEBAR (Desktop) / STICKY COMPACT SEARCH BAR (Mobile) ---------------- */}

          <aside className="mx-glass mx-mob-command-bar sticky top-[54px] z-30 rounded-[22px] p-2 lg:top-20 lg:z-10 lg:p-4">
            <div className="mb-3 hidden items-center gap-2.5 lg:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-lg">
                ⛉
              </span>

              <h2 className="text-lg font-black text-white">
                Categories
              </h2>
            </div>

            <nav className="mx-category-grid hidden grid-cols-2 gap-2 pb-1 lg:flex lg:flex-col lg:gap-1.5 lg:overflow-visible lg:pb-0">
              {SIDEBAR_CATEGORIES.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  onClick={() => selectCategory(category.key)}
                  aria-pressed={selectedCategory === category.key}
                  className={`mx-cat ${
                    selectedCategory === category.key
                      ? "mx-cat-active"
                      : ""
                  }`}
                >
                  <span className="text-lg leading-none">
                    {category.icon}
                  </span>

                  <span>{SIDE_LABEL[category.key]}</span>

                  <span className="mx-cat-count">
                    {loading ? 0 : counts[category.key] ?? 0}
                  </span>
                </button>
              ))}
            </nav>

            <div className="block">
              <div className="my-4 hidden h-px bg-white/10 lg:block" />

              <p className="mb-2.5 hidden items-center gap-2 text-xs font-black text-slate-200 lg:flex">
                <span className="text-sky-400">⛉</span> Quick Filters
              </p>

              {/* Single Compact Row on Mobile: Live Search + Filters Toggle + Quick Reset */}
              <div className="flex items-center gap-1.5 lg:block">
                <div className="min-w-0 flex-1">
                  {SearchBox}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  aria-expanded={mobileFiltersOpen}
                  className={`mx-mob-filter-btn lg:hidden${mobileFiltersOpen || extraFilterCount > 0 ? " is-active" : ""}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 6h16M7 12h10M10 18h4" />
                  </svg>
                  <span>Filters</span>
                  {extraFilterCount > 0 && (
                    <span className="mx-mob-filter-badge">{extraFilterCount}</span>
                  )}
                </button>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      resetAll();
                      setMobileFiltersOpen(false);
                    }}
                    aria-label="Reset all filters"
                    title="Reset Filters"
                    className="mx-mob-reset-btn lg:hidden"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Extra Filters: Collapsed by default on Mobile, Always Open on Desktop */}
              <div className={`${mobileFiltersOpen ? "mt-2.5 block" : "hidden"} space-y-2 lg:mt-2.5 lg:block lg:space-y-2.5`}>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    id="match-year"
                    aria-label="Year"
                    value={selectedYear}
                    onChange={(event) =>
                      setSelectedYear(event.target.value)
                    }
                    className="mx-select w-full rounded-xl px-2.5 py-2 text-xs font-bold outline-none lg:px-3 lg:py-2.5"
                  >
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year === "All" ? "All Years" : year}
                      </option>
                    ))}
                  </select>

                  <select
                    id="match-month"
                    aria-label="Month"
                    value={selectedMonth}
                    onChange={(event) =>
                      setSelectedMonth(event.target.value)
                    }
                    className="mx-select w-full rounded-xl px-2.5 py-2 text-xs font-bold outline-none lg:px-3 lg:py-2.5"
                  >
                    {months.map((month) => (
                      <option key={month} value={month}>
                        {month === "All" ? "All Months" : month}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    id="match-format"
                    aria-label="Match format"
                    value={selectedFormat}
                    onChange={(event) => setSelectedFormat(event.target.value)}
                    className="mx-select w-full rounded-xl px-2.5 py-2 text-xs font-bold outline-none lg:px-3 lg:py-2.5"
                  >
                    {formats.map((f) => (
                      <option key={f} value={f}>
                        {f === "All" ? "All Formats" : f}
                      </option>
                    ))}
                  </select>

                  <select
                    id="match-result"
                    aria-label="Result type"
                    value={selectedResult}
                    onChange={(event) => setSelectedResult(event.target.value)}
                    className="mx-select w-full rounded-xl px-2.5 py-2 text-xs font-bold outline-none lg:px-3 lg:py-2.5"
                  >
                    <option value="All">All Results</option>
                    {RESULT_TYPES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-2.5">
                  <select
                    id="match-perf"
                    aria-label="Filter by performance"
                    value={selectedPerf}
                    onChange={(event) => setSelectedPerf(event.target.value as PerfFilterKey)}
                    className="mx-select w-full rounded-xl px-2.5 py-2 text-xs font-bold outline-none lg:px-3 lg:py-2.5"
                  >
                    {(Object.keys(PERF_FILTER_LABEL) as PerfFilterKey[]).map((k) => (
                      <option key={k} value={k}>
                        {k === "All" ? "⚡ All Performances" : PERF_FILTER_LABEL[k]}
                      </option>
                    ))}
                  </select>

                  <select
                    id="match-sort"
                    aria-label="Sort matches"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as SortKey)}
                    className="mx-select w-full rounded-xl px-2.5 py-2 text-xs font-bold outline-none lg:px-3 lg:py-2.5"
                  >
                    {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
                      <option key={k} value={k}>⇅ {SORT_LABEL[k]}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-2.5">
                  <button
                    type="button"
                    aria-pressed={replayOnly}
                    onClick={() => setReplayOnly((v) => !v)}
                    className="mx-toggle"
                  >
                    <span className="mx-toggle-dot" />
                    ▶ Replay only
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="mx-mob-done-btn lg:hidden"
                  >
                    ✓ Done
                  </button>
                </div>

                <button
                  type="button"
                  onClick={resetAll}
                  disabled={!hasFilters}
                  className="mx-green-btn disabled:cursor-default disabled:opacity-60"
                >
                  ✕ Reset Filters
                </button>
              </div>
            </div>
          </aside>

          {/* ---------------- RECORDS PANEL ---------------- */}

          <section className="mx-glass min-w-0 rounded-[22px] p-3 sm:p-4 lg:p-5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3">
                <span className="hidden h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-xl sm:flex">
                  📅
                </span>

                <h2 className="text-[15px] font-black text-white sm:text-xl">
                  {activeEventGroup
                    ? activeEventGroup.name
                    : isEventFolderView
                    ? selectedCategory === "tournament"
                      ? "Tournaments"
                      : "Series"
                    : selectedCategory === "home"
                    ? "Home Posts"
                    : "Match Records"}{" "}
                  <span className="text-sm font-bold text-slate-300">
                    ({periodLabel})
                  </span>
                </h2>
              </div>

              <div className="mx-seg" role="group" aria-label="View mode">
                <button
                  type="button"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                >
                  ▦ Grid
                </button>

                <button
                  type="button"
                  aria-pressed={viewMode === "list"}
                  onClick={() => setViewMode("list")}
                >
                  ☰ List
                </button>
              </div>
            </div>

            {!loading && hasFilters && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {activeFilters.map((filter, index) => (
                  <button
                    key={`${filter.label}-${index}`}
                    type="button"
                    onClick={filter.clear}
                    className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[10px] font-black text-sky-200 transition hover:bg-sky-400/20"
                  >
                    {filter.label} <span>✕</span>
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="mx-root-skeleton-fix">
                <MatchSkeleton isDesktop={isDesktop} />
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/5 px-5 py-12 text-center">
                <div className="mb-4 text-4xl">⚠️</div>

                <h3 className="text-lg font-black text-white">
                  Match Archive Unavailable
                </h3>

                <p className="mt-2 max-w-md text-xs leading-6 text-slate-300">
                  এই মুহূর্তে ম্যাচের তথ্য লোড করা যাচ্ছে না।
                  অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।
                </p>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mx-green-btn mt-5 !w-auto px-6"
                >
                  🔄 Try Again
                </button>
              </div>
            ) : isEventFolderView ? (
              filteredEventGroups.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-sky-400/20 bg-sky-400/5 px-5 py-12 text-center">
                  <div className="mb-4 text-4xl">📭</div>
                  <h3 className="text-lg font-black text-white">
                    No {selectedCategory === "tournament" ? "Tournaments" : "Series"} Found
                  </h3>
                  <p className="mt-2 max-w-md text-xs leading-6 text-slate-300">
                    আপনার নির্বাচিত ফিল্টার অনুযায়ী কোনো {selectedCategory === "tournament" ? "টুর্নামেন্ট" : "সিরিজ"} পাওয়া যায়নি।
                  </p>
                  <button
                    type="button"
                    onClick={resetAll}
                    className="mx-green-btn mt-5 !w-auto px-6"
                  >
                    ✕ Clear All Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className={showAll ? "mx-scroll" : ""}>
                    <div
                      className={`mx-records-layout grid gap-3 ${
                        viewMode === "grid" ? "mx-records-grid md:grid-cols-2" : "mx-records-list"
                      }`}
                    >
                      {visibleEventGroups.map((group, index) => (
                        <EventFolderCard
                          key={group.key}
                          group={group}
                          index={index}
                          onOpen={openEventHub}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11px] font-semibold text-slate-300">
                      Showing{" "}
                      <span className="font-black text-white">
                        {rangeStart}–{rangeEnd}
                      </span>{" "}
                      of{" "}
                      <span className="font-black text-white">
                        {filteredEventGroups.length}
                      </span>{" "}
                      {selectedCategory === "tournament" ? "tournaments" : "series"}
                    </p>

                    {!showAll && totalPages > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          className="mx-pg"
                          disabled={safePage === 1}
                          onClick={() => setPage(safePage - 1)}
                          aria-label="Previous page"
                        >
                          ‹
                        </button>

                        {pageList(safePage, totalPages).map(
                          (item, index) =>
                            item === "…" ? (
                              <span key={`gap-ev-${index}`} className="px-1 text-slate-400">…</span>
                            ) : (
                              <button
                                key={item}
                                type="button"
                                onClick={() => setPage(item)}
                                aria-current={item === safePage ? "page" : undefined}
                                className={`mx-pg ${item === safePage ? "mx-pg-active" : ""}`}
                              >
                                {item}
                              </button>
                            )
                        )}

                        <button
                          type="button"
                          className="mx-pg"
                          disabled={safePage === totalPages}
                          onClick={() => setPage(safePage + 1)}
                          aria-label="Next page"
                        >
                          ›
                        </button>
                      </div>
                    )}
                  </div>

                  {totalPages > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowAll((value) => !value)}
                      className="mx-viewall mt-3"
                    >
                      <span>{selectedCategory === "tournament" ? "🏆" : "⚡"}</span>
                      {showAll
                        ? "Show Less"
                        : `View All ${selectedCategory === "tournament" ? "Tournaments" : "Series"} (${filteredEventGroups.length})`}
                      <span className="arrow">{showAll ? "↑" : "→"}</span>
                    </button>
                  )}
                </>
              )
            ) : (
              <>
                {/* Dedicated Event Hub Header + Pinned Official Home Post Banner */}
                {activeEventGroup && (
                  <div className="mx-hub-wrap mb-4 space-y-3">
                    <div className="mx-hub-bar">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEventKey(null);
                          setSelectedFormat("All");
                        }}
                        className="mx-hub-back"
                      >
                        ← {activeEventGroup.kind === "tournament" ? "All Tournaments" : "All Series"}
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mx-folder-count-chip">
                          🏏 {activeEventGroup.matches.length} {activeEventGroup.matches.length === 1 ? "Match" : "Matches"}
                        </span>
                        {activeEventGroup.formats.length === 1 && (
                          <span className={`mx-folder-fmt-chip mx-fmt-${formatToneOf(activeEventGroup.formats[0].name).tone}`}>
                            {formatToneOf(activeEventGroup.formats[0].name).icon} {activeEventGroup.formats[0].name}
                          </span>
                        )}
                        {activeEventGroup.replayCount > 0 && (
                          <span className="match-replay-chip">▶ {activeEventGroup.replayCount} Highlights</span>
                        )}
                        {activeEventGroup.hvmCount > 0 && (
                          <span className="match-hvm-chip">🔥 {activeEventGroup.hvmCount} HVM</span>
                        )}
                        {activeEventGroup.eomCount > 0 && (
                          <span className="mx-eom-lead">🌟 {activeEventGroup.eomCount} EOM</span>
                        )}
                      </div>
                    </div>

                    {activeEventGroup.homePost && (
                      <div className="mx-home-banner">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="mx-home-chip">📌 OFFICIAL HOME POST</span>
                            {activeEventGroup.homePost.date && (
                              <span className="text-[10.5px] font-bold text-slate-300">
                                📅 {formatExcelDate(activeEventGroup.homePost.date)}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-sm font-black text-white sm:text-base">
                            {activeEventGroup.homePost.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-300">
                            {homeExcerptOf(activeEventGroup.homePost, 180) ||
                              "এই সিরিজ/টুর্নামেন্টের ফিকচার, পয়েন্ট টেবিল, প্লেয়ার পারফরম্যান্স ও অ্যাওয়ার্ডস লিংক।"}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                          {activeEventGroup.homePost.link && (
                            <a
                              href={activeEventGroup.homePost.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mx-home-fb-btn"
                            >
                              ↗ Facebook Home Post
                            </a>
                          )}
                          {activeEventGroup.homePost.summary?.trim() && (
                            <button
                              type="button"
                              onClick={() => setSelectedMatch(activeEventGroup.homePost)}
                              className="mx-home-detail-btn"
                            >
                              📖 View Home Post
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Dynamic Multi-Format Focus Switcher Bar (auto-appears when event has 2+ formats) */}
                    {activeEventGroup.formats.length > 1 && (
                      <div className="mx-hub-formats" role="tablist" aria-label="Event format filter">
                        <div className="mx-hub-formats-head">
                          <span className="mx-hub-formats-kicker">⚡ FORMAT SERIES</span>
                          <span className="mx-hub-formats-sub">
                            {selectedFormat === "All"
                              ? `Showing all ${activeEventGroup.formats.length} formats`
                              : `Filtered: ${selectedFormat}`}
                          </span>
                        </div>
                        <div className="mx-hub-formats-row">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={selectedFormat === "All"}
                            onClick={() => {
                              setSelectedFormat("All");
                              setPage(1);
                            }}
                            className={`mx-hub-fmt-btn mx-fmt-all${selectedFormat === "All" ? " is-active" : ""}`}
                          >
                            <span className="mx-hub-fmt-icon">✨</span>
                            <span className="mx-hub-fmt-label">All Matches</span>
                            <span className="mx-hub-fmt-count">{activeEventGroup.matches.length}</span>
                          </button>

                          {activeEventGroup.formats.map((f) => {
                            const ft = formatToneOf(f.name);
                            const active = selectedFormat === f.name;
                            return (
                              <button
                                key={f.name}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => {
                                  setSelectedFormat(active ? "All" : f.name);
                                  setPage(1);
                                }}
                                className={`mx-hub-fmt-btn mx-fmt-${ft.tone}${active ? " is-active" : ""}`}
                              >
                                <span className="mx-hub-fmt-icon">{ft.icon}</span>
                                <span className="mx-hub-fmt-label">{f.name}</span>
                                <span className="mx-hub-fmt-count">{f.count}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Dual-Layer Search Bar: Exact Matches vs. Related/Nearby Matches (completely separate pages) */}
                {hasActiveSearch && totalSearchHits > 0 && (
                  <div className="mx-search-tier-bar mb-4" role="tablist" aria-label="Search match accuracy">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={effectiveSearchTab === "exact"}
                        onClick={() => {
                          setSearchTab("exact");
                          setPage(1);
                          setShowAll(false);
                        }}
                        className={`mx-tier-btn mx-tier-exact${effectiveSearchTab === "exact" ? " is-active" : ""}`}
                      >
                        <span>✅</span>
                        <span>সরাসরি মিল</span>
                        <span className="mx-tier-count">{exactMatches.length}</span>
                      </button>

                      {relatedMatches.length > 0 && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={effectiveSearchTab === "related"}
                          onClick={() => {
                            setSearchTab("related");
                            setPage(1);
                            setShowAll(false);
                          }}
                          className={`mx-tier-btn mx-tier-related${effectiveSearchTab === "related" ? " is-active" : ""}`}
                        >
                          <span>🔎</span>
                          <span>কাছাকাছি / সংশ্লিষ্ট</span>
                          <span className="mx-tier-count">{relatedMatches.length}</span>
                        </button>
                      )}
                    </div>

                    <div className="mx-tier-meta">
                      {resolvedSearchPlayer ? (
                        <span className="mx-tier-player-pill">
                          👤 {resolvedSearchPlayer.name}
                          {resolvedSearchPlayer.nickName ? ` (${resolvedSearchPlayer.nickName})` : ""}
                        </span>
                      ) : (
                        <span className="mx-tier-query-note">
                          {effectiveSearchTab === "exact"
                            ? `শুধু সরাসরি "${trimmedSearch}" মিল দেখানো হচ্ছে`
                            : `কাছাকাছি নামের ম্যাচগুলো আলাদাভাবে দেখানো হচ্ছে`}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {filteredMatches.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-sky-400/20 bg-sky-400/5 px-5 py-10 text-center">
                    <div className="mb-3 text-3xl">{activeEventGroup ? "📋" : "📭"}</div>

                    <h3 className="text-base font-black text-white sm:text-lg">
                      {activeEventGroup && activeEventGroup.matches.length === 0
                        ? "এখনো আলাদা ম্যাচ সামারি যোগ করা হয়নি"
                        : "No Match Records Found"}
                    </h3>

                    <p className="mt-1.5 max-w-md text-xs leading-6 text-slate-300">
                      {activeEventGroup && activeEventGroup.matches.length === 0
                        ? "এই সিরিজ/টুর্নামেন্টের সব তথ্য, ফিকচার ও ম্যাচ লিংক উপরের Official Home Post-এ পাবেন। পরবর্তীতে প্রতিটি ম্যাচের সামারি যোগ করলে সেগুলো এখানে দেখাবে।"
                        : "আপনার নির্বাচিত ফিল্টার অথবা সার্চ অনুযায়ী কোনো ম্যাচ রেকর্ড পাওয়া যায়নি। অন্য ক্যাটাগরি, বছর বা মাস নির্বাচন করে আবার চেষ্টা করুন।"}
                    </p>

                    {!(activeEventGroup && activeEventGroup.matches.length === 0) && (
                      <button
                        type="button"
                        onClick={resetAll}
                        className="mx-green-btn mt-5 !w-auto px-6"
                      >
                        ✕ Clear All Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                <div className={showAll ? "mx-scroll" : ""}>
                  <div
                    className={`mx-records-layout grid gap-3 ${
                      viewMode === "grid" ? "mx-records-grid md:grid-cols-2" : "mx-records-list"
                    }`}
                  >
                    {visibleMatches.map((match, index) => (
                      <MatchCard
                        key={`${effectiveSearchTab}-${match.id}`}
                        match={match}
                        index={index}
                        onOpen={setSelectedMatch}
                        resolveNick={resolveNick}
                        onOpenEvent={openEventForMatch}
                        hideEventChip={!!activeEventGroup}
                        relatedHint={
                          hasActiveSearch && effectiveSearchTab === "related"
                            ? relatedHintById.get(match.id)
                            : undefined
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold text-slate-300">
                    Showing{" "}
                    <span className="font-black text-white">
                      {rangeStart}–{rangeEnd}
                    </span>{" "}
                    of{" "}
                    <span className="font-black text-white">
                      {filteredMatches.length}
                    </span>{" "}
                    {hasActiveSearch
                      ? effectiveSearchTab === "exact"
                        ? "exact matches"
                        : "related matches"
                      : selectedCategory === "home"
                      ? "home posts"
                      : "matches"}
                  </p>

                  {!showAll && totalPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="mx-pg"
                        disabled={safePage === 1}
                        onClick={() => setPage(safePage - 1)}
                        aria-label="Previous page"
                      >
                        ‹
                      </button>

                      {pageList(safePage, totalPages).map(
                        (item, index) =>
                          item === "…" ? (
                            <span
                              key={`gap-${index}`}
                              className="px-1 text-slate-400"
                            >
                              …
                            </span>
                          ) : (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setPage(item)}
                              aria-current={
                                item === safePage ? "page" : undefined
                              }
                              className={`mx-pg ${
                                item === safePage ? "mx-pg-active" : ""
                              }`}
                            >
                              {item}
                            </button>
                          )
                      )}

                      <button
                        type="button"
                        className="mx-pg"
                        disabled={safePage === totalPages}
                        onClick={() => setPage(safePage + 1)}
                        aria-label="Next page"
                      >
                        ›
                      </button>
                    </div>
                  )}
                </div>

                {totalPages > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowAll((value) => !value)}
                    className="mx-viewall mt-3"
                  >
                    <span>🏆</span>

                    {showAll
                      ? "Show Less"
                      : `View All Matches (${filteredMatches.length})`}

                    <span className="arrow">
                      {showAll ? "↑" : "→"}
                    </span>
                  </button>
                )}

                {hasActiveSearch && effectiveSearchTab === "exact" && relatedMatches.length > 0 && (
                  <div className="mx-related-bridge mt-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-amber-200">
                        🔎 আরও {relatedMatches.length}টি কাছাকাছি / সংশ্লিষ্ট ম্যাচ আলাদা পেজে আছে
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-300">
                        {relatedSampleNames.length > 0
                          ? `যেমন: ${relatedSampleNames.join(", ")} — সরাসরি ম্যাচের সাথে মেশানো হয়নি।`
                          : "একই বা কাছাকাছি শব্দের অন্য প্লেয়ার/ম্যাচগুলো আলাদাভাবে রাখা হয়েছে।"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTab("related");
                        setPage(1);
                        setShowAll(false);
                      }}
                      className="mx-related-bridge-btn"
                    >
                      কাছাকাছি ম্যাচ দেখুন ({relatedMatches.length}) →
                    </button>
                  </div>
                )}

                {hasActiveSearch && effectiveSearchTab === "related" && exactMatches.length > 0 && (
                  <div className="mx-related-bridge mx-related-bridge-back mt-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black text-emerald-200">
                        ✅ সরাসরি মিলে {exactMatches.length}টি ম্যাচ পাওয়া গেছে
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-300">
                        আসল প্লেয়ার/কীওয়ার্ডের এক্সাক্ট ম্যাচগুলোতে ফিরে যান।
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTab("exact");
                        setPage(1);
                        setShowAll(false);
                      }}
                      className="mx-related-bridge-btn mx-bridge-exact"
                    >
                      ← সরাসরি মিল দেখুন ({exactMatches.length})
                    </button>
                  </div>
                )}
                  </>
                )}
              </>
            )}
          </section>
        </div>
      </main>


      {/* ============================================================
          MATCH DETAILS MODAL
      ============================================================ */}

      {selectedMatch && (
        <MatchModal
          match={selectedMatch}
          onClose={closeModal}
          onOpenHighlights={openHighlights}
          resolveNick={resolveNick}
          fromSearchList={fromSearchList}
          eventGroup={eventGroupByMatchId.get(selectedMatch.id) ?? null}
          onOpenEventHub={openEventHub}
        />
      )}
      {activeReplay && (
        <MatchHighlightsModal
          match={activeReplay}
          open={true}
          onClose={() => {
            setActiveReplay(null);
            if (highlightsReturnMatchRef.current) {
              setSelectedMatch(highlightsReturnMatchRef.current);
              highlightsReturnMatchRef.current = null;
            }
          }}
        />
      )}
      <SearchMatchListHost isDark={isDarkMatch} />
    </div>
  );
}