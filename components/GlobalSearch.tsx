"use client";
import { stripDiacritics } from '@/lib/nameNormalize';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import PlayerCardModal from "@/components/PlayerCardModal";

/* =========================================================
   FCL GLOBAL SEARCH (Navbar)
========================================================= */

type Kind =
  | "player"
  | "match"
  | "story"
  | "thriller"
  | "extra"
  | "news"
  | "tour"
  | "page";

interface Entry {
  key: string;
  kind: Kind;
  title: string;
  sub: string;
  icon: string;
  photo?: string;
  href: string;
  tNorm: string;
  bNorm: string;
  words: string[];
  boost: number;
  full: string;
  links: string[];
  locate: string;
  category?: string;
  seriesName?: string;
  epNo?: number;
  rawPlayer?: any;
  rawMatch?: any;
  event?: string;
  isHomePost?: boolean;
  rawMemory?: any;
  memoryId?: number;
  author?: string;
  dateLabel?: string;
  dateTs?: number;
  bTranslit?: string;
  matchBundle?: MatchDirectoryBundle;
  memoryBundle?: MemoryDirectoryBundle;
}

interface MemoryListItem {
  entry: Entry;
  memoryId: number;
  title: string;
  author: string;
  dateLabel: string;
  dateTs: number;
  category: string;
  excerpt: string;
  isSeries: boolean;
  seriesName?: string;
  epNo?: number;
  matchRole: "author" | "title" | "content";
  matchTier: SearchMatchTier;
  matchedHint?: string;
}

type SearchMatchTier = "exact" | "related";

interface MemoryListAgg {
  totalItems: number;
  exactItems: number;
  relatedItems: number;
  authoredCount: number;
  regularCount: number;
  seriesEpisodesCount: number;
  categoryCounts: Record<string, number>;
}

interface MemoryDirectoryBundle {
  query: string;
  player: any | null;
  items: MemoryListItem[];
  agg: MemoryListAgg;
}

interface MatchTeamLine {
  team: string;
  short: string;
  score: string;
  overs: string;
}

interface MatchPlayerPerf {
  batted: boolean;
  runs: number;
  balls: number;
  notOut: boolean;
  inningsScores: string[];
  bowled: boolean;
  wickets: number;
  runsConceded: number;
  overs: string;
  hatTrick: boolean;
  isMom: boolean;
  isCpom: boolean;
}

interface MatchListItem {
  entry: Entry;
  id: string;
  title: string;
  dateLabel: string;
  dateTs: number;
  category: string;
  event?: string;
  isHomePost?: boolean;
  scores: MatchTeamLine[];
  result: string;
  perf: MatchPlayerPerf | null;
  matchTier: SearchMatchTier;
  matchedNames: string[];
}

interface MatchListAgg {
  totalMatches: number;
  exactMatches: number;
  relatedMatches: number;
  battedMatches: number;
  totalRuns: number;
  bestRuns: number;
  bestRunsNotOut: boolean;
  fifties: number;
  bowledMatches: number;
  totalWickets: number;
  bestWickets: number;
  bestBowlRuns: number;
  moms: number;
}

interface MatchDirectoryBundle {
  query: string;
  player: any | null;
  items: MatchListItem[];
  agg: MatchListAgg;
}

interface Hit {
  entry: Entry;
  score: number;
}

const PLACEHOLDER = "/FCL Cricket Avatar Placeholder.jpg";

const POPUP_DELAY_MS = 2500;

// শুধু যেসব পেইজে সরাসরি URL দিয়ে আইটেম খোলা যায় না, সেগুলোতেই locate (টেক্সট খুঁজে ক্লিক) ব্যবহার হবে
const LOCATE_KINDS: Kind[] = [];

// এই পেইজগুলো ?item=INDEX প্যারামিটার দেখেই নিজে থেকে মোডাল খুলে দেয় (মোবাইল + পিসি দুটোতেই কাজ করে)
const DIRECT_OPEN_KINDS: Kind[] = ["thriller", "extra", "tour"];

function needsLocate(e: Entry): boolean {
  return LOCATE_KINDS.includes(e.kind);
}

const KIND_PAGE: Record<Kind, { href: string; label: string }> = {
  player: { href: "/players", label: "🏏 সব প্লেয়ার" },
  match: { href: "/matches", label: "🏟️ সব ম্যাচ" },
  story: { href: "/memories", label: "🎞️ স্মৃতি ও সাহিত্য সংগ্রহ" },
  thriller: { href: "/thrillers", label: "⚡ সব হাই ভোল্টেজ ম্যাচ" },
  extra: { href: "/extraordinary", label: "💎 সব অসাধারণ নৈপুণ্য" },
  news: { href: "/news", label: "📰 সব সংবাদ" },
  tour: { href: "/records", label: "🏆 রেকর্ডবুক" },
  page: { href: "/", label: "হোম" },
};

const KIND_LABEL: Record<Kind, string> = {
  player: "প্লেয়ার",
  match: "ম্যাচ",
  story: "গল্প",
  thriller: "হাই ভোল্টেজ",
  extra: "অসাধারণ",
  news: "সংবাদ",
  tour: "টুর্নামেন্ট",
  page: "পেইজ",
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

function norm(input: unknown): string {
  return String(input ?? "")
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[*_#]/g, "")
    .replace(/(^|\s)(versus|vs\.?|v)(?=\s|$)|বনাম|ভার্সেস/gi, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function edit(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : Math.min(prev, row[j], row[j - 1]) + 1;
      prev = tmp;
    }
  }
  return row[b.length];
}

function near(word: string, token: string): boolean {
  if (token.length < 4) return false;
  return edit(word, token) <= (token.length >= 7 ? 2 : 1);
}

const GENERIC: Record<string, Kind> = {
  গল্প: "story",
  গল্পের: "story",
  story: "story",
  সিরিজ: "story",
  ম্যাচ: "match",
  match: "match",
  প্লেয়ার: "player",
  player: "player",
  খেলোয়াড়: "player",
  কার্ড: "player",
  card: "player",
  টুর্নামেন্ট: "tour",
  tournament: "tour",
  পারফরম্যান্স: "extra",
  সংবাদ: "news",
  নিউজ: "news",
  news: "news",
  newspaper: "news",
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function shortDate(val: unknown): string {
  if (!val) return "";
  const n = Number(val);
  if (Number.isFinite(n) && n > 20000 && n < 60000) {
    const d = new Date(Math.floor(n - 25569) * 86400 * 1000);
    return `${String(d.getUTCDate()).padStart(2, "0")} ${
      MONTHS[d.getUTCMonth()]
    } ${d.getUTCFullYear()}`;
  }
  const s = String(val).trim();
  const t = Date.parse(s);
  if (Number.isFinite(t) && /\d{4}/.test(s)) {
    const d = new Date(t);
    return `${String(d.getUTCDate()).padStart(2, "0")} ${
      MONTHS[d.getUTCMonth()]
    } ${d.getUTCFullYear()}`;
  }
  return s;
}

function photoPath(raw?: string): string {
  if (!raw || raw.trim() === "" || raw === "—") return PLACEHOLDER;
  if (/^(\/|https?:|data:)/.test(raw)) return raw;
  return `/players/${raw}`;
}

function newspaperPhotoPath(raw?: string): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const value = photoPath(raw);
  try {
    const url = new URL(value, "https://fcl.invalid");
    if (url.hostname === "drive.google.com") {
      const id = url.searchParams.get("id") || url.pathname.match(/\/d\/([-\w]+)/)?.[1];
      return id ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w240` : value;
    }
  } catch {
    // Keep the original image path if it is not a parseable URL.
  }
  return value;
}

const URL_RE = /(https?:\/\/[^\s<>"')\]]+)/g;

function cleanUrl(u: string): string {
  return u.replace(/[.,;:!?।]+$/, "");
}

function extractLinks(raw: any, bodyText: string): string[] {
  const found = new Set<string>();
  const scan = (s: string) => {
    const m = s.match(URL_RE);
    if (m) m.forEach((u) => found.add(cleanUrl(u)));
  };
  if (raw && typeof raw === "object") {
    Object.values(raw).forEach((v) => {
      if (typeof v === "string") scan(v);
    });
  }
  scan(bodyText);
  return Array.from(found);
}

function linkLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (/facebook\.com|fb\.com|fb\.watch/.test(host)) return "ফেসবুক পোস্ট";
    if (/youtube\.com|youtu\.be/.test(host)) return "ইউটিউব ভিডিও";
    return host;
  } catch {
    return "লিঙ্ক";
  }
}

function renderWithLinks(text: string, linkClass: string) {
  const parts = text.split(URL_RE);
  return parts.map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      const url = cleanUrl(part);
      const tail = part.slice(url.length);
      return (
        <span key={i}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={`break-all underline ${linkClass}`}
          >
            {url}
          </a>
          {tail}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function findNodeByText(keys: string[]): HTMLElement | null {
  for (const key of keys) {
    if (!key) continue;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const text = node.textContent || "";
      if (text.length < 2) continue;
      const el = node.parentElement;
      if (!el) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT)$/.test(el.tagName)) continue;
      if (el.closest("[data-fcl-search], nav, header")) continue;
      if (!norm(text).includes(key)) continue;
      if (el.getClientRects().length === 0) continue;
      return el;
    }
  }
  return null;
}

function findClickable(el: HTMLElement): HTMLElement {
  let cur: HTMLElement | null = el;
  for (let i = 0; i < 10 && cur && cur !== document.body; i++) {
    if (
      cur.tagName === "BUTTON" ||
      cur.tagName === "A" ||
      cur.getAttribute("role") === "button" ||
      window.getComputedStyle(cur).cursor === "pointer"
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return el;
}

function highlight(el: HTMLElement) {
  const prevOutline = el.style.outline;
  const prevOffset = el.style.outlineOffset;
  const prevTransition = el.style.transition;
  el.style.transition = "outline-color 0.3s";
  el.style.outline = "3px solid #facc15";
  el.style.outlineOffset = "3px";
  setTimeout(() => {
    el.style.outline = prevOutline;
    el.style.outlineOffset = prevOffset;
    el.style.transition = prevTransition;
  }, 2500);
}

function findTab(label: string): HTMLElement | null {
  const key = norm(label);
  if (!key) return null;
  const nodes = document.querySelectorAll<HTMLElement>(
    "button, [role='tab'], [role='button'], a"
  );
  for (const el of Array.from(nodes)) {
    if (el.closest("[data-fcl-search], nav, header")) continue;
    if (el.getClientRects().length === 0) continue;
    const t = norm(el.textContent || "");
    if (t.includes(key) && t.length <= key.length + 10) return el;
  }
  return null;
}

const PAGES: { href: string; title: string; en: string; icon: string }[] = [
  { href: "/rankings", title: "র‍্যাঙ্কিং ও MVP", en: "Rankings Leaderboard MVP", icon: "👑" },
  { href: "/records", title: "রেকর্ডবুক", en: "Records Hall of Fame", icon: "🏆" },
  { href: "/players", title: "প্লেয়ার প্রোফাইল", en: "Players Squad Stat Cards", icon: "🏏" },
  { href: "/matches", title: "ম্যাচ আর্কাইভ", en: "Matches Directory History", icon: "🏟️" },
  { href: "/thrillers", title: "হাই ভোল্টেজ ম্যাচ", en: "High Voltage Thrillers", icon: "⚡" },
  { href: "/extraordinary", title: "অসাধারণ নৈপুণ্য", en: "Extraordinary Performance", icon: "💎" },
  { href: "/news", title: "FCL সংবাদ", en: "News Portal Paper", icon: "📰" },
  { href: "/memories", title: "স্মৃতি ও আড্ডা", en: "Memories Adda Stories", icon: "🎞️" },
  { href: "/birthday", title: "জন্মদিনের উৎসব", en: "Birthday Celebration", icon: "🎂" },
  { href: "/play", title: "খেলা শুরু করুন", en: "Play The Game Online", icon: "🎮" },
  { href: "/gallery", title: "ফটো গ্যালারি", en: "Photo Gallery", icon: "📸" },
  { href: "/rules", title: "খেলার নিয়ম", en: "Rules Match Formats", icon: "📜" },
];

const GS_BN_ALIASES: Record<string, string> = {
  "আশিকুর": "ashikur", "আশিক": "ashik", "রহমান": "rahman", "তন্ময়": "tonmoy", "তন্ময়": "tonmoy",
  "আরিফ": "arif", "জিয়াদ": "jiad", "জিয়াদ": "jiad", "রাশেদ": "rashed", "শাকিল": "shakil",
  "শোভন": "shovon", "সিয়াম": "siyam", "সিয়াম": "siyam", "রাকিবুল": "rakibul", "রাকিব": "rakib",
  "ইসলাম": "islam", "মো": "md", "মোহাম্মদ": "mohammad", "মুহাম্মদ": "mohammad",
  "নাহিদ": "nahid", "সাইফুল্লাহ": "saifullah", "সুস্ময়": "susmoy", "সুস্ময়": "susmoy", "পল": "paul",
  "জাহিদ": "zaheed", "জাহীদ": "zaheed", "হাসান": "hasan", "রাইয়ান": "raian", "রাইয়ান": "raian", "জাবির": "jabir",
  "শাহরিয়ার": "shahriar", "শাহরিয়ার": "shahriar", "খান": "khan", "আসিফ": "asif", "ইকবাল": "iqbal",
  "সাদরুল": "sadrul", "সদরুল": "sadrul", "আনাম": "anam", "কামিল": "kamil", "আহমেদ": "ahmed", "তারেক": "tarek",
  "প্রিন্স": "prince", "সোহেল": "sohel", "সোহান": "sohan", "সোহাগ": "shohag", "হিটলার": "hetlar",
  "ফয়সাল": "foysal", "ফয়সাল": "foysal", "জুমন": "jumon", "তোফায়েল": "tofayel", "তোফায়েল": "tofayel",
  "সুমন": "sumon", "কামাল": "kamal", "হোসেন": "hossain", "শিশির": "shishir", "জোবায়ের": "zobayer",
  "জোবায়ের": "zobayer", "সৈয়দ": "sayed", "সৈয়দ": "sayed", "আনোয়ার": "anwar", "আনোয়ার": "anwar",
  "শান্ত": "shanto", "তানভীর": "tanvir", "তানভির": "tanvir", "জাহিন": "jahin", "চৌধুরী": "chowdhury", "খোকন": "khokon",
  "সানি": "sunny", "সানী": "sunny", "সান্নী": "sunny", "সাকিব": "sakib", "শাকিব": "shakib",
  "মাহবুবুর": "mahabubur", "মাহবুব": "mahabub", "আকাশ": "akash", "নূর": "nur", "নুর": "nur",
};
const GS_EN_CANON: Record<string, string> = {
  sani: "sunny", sanee: "sunny", sanny: "sunny",
  zahid: "zaheed", jahid: "zaheed", zahed: "zaheed",
  ziad: "jiad", ziyaad: "jiad", jiyaad: "jiad",
  tanmoy: "tonmoy", tanmay: "tonmoy", tonmay: "tonmoy",
  siam: "siyam", syam: "siyam",
  faisal: "foysal", faysal: "foysal",
  tofael: "tofayel", tufayel: "tofayel",
  rayan: "raian", rayhan: "raihan",
  sohag: "shohag", shohagh: "shohag",
  shobhon: "shovon", sovon: "shovon",
  sushmoy: "susmoy", sushmay: "susmoy",
  shakib: "sakib", saqib: "sakib", shaqib: "sakib",
  tanveer: "tanvir",
  ashiq: "ashik", ashiqur: "ashikur",
  raqib: "rakib",
  jobayer: "zobayer", jubayer: "zobayer",
  syed: "sayed", saiyed: "sayed",
  santo: "shanto",
  naheed: "nahid",
  mahbubur: "mahabubur", mahbub: "mahabub",
};
const GS_BN_CONS: Record<string, string> = {
  "ক": "k", "খ": "kh", "গ": "g", "ঘ": "gh", "ঙ": "ng", "চ": "ch", "ছ": "ch", "জ": "j", "ঝ": "jh", "ঞ": "n",
  "ট": "t", "ঠ": "th", "ড": "d", "ঢ": "dh", "ণ": "n", "ত": "t", "থ": "th", "দ": "d", "ধ": "dh", "ন": "n",
  "প": "p", "ফ": "f", "ব": "b", "ভ": "bh", "ম": "m", "য": "y", "র": "r", "ল": "l", "শ": "sh", "ষ": "sh",
  "স": "s", "হ": "h", "য়": "y", "য়": "y", "ড়": "r", "ড়": "r", "ঢ়": "rh", "ঢ়": "rh", "ৎ": "t",
};
const GS_BN_VOWS: Record<string, string> = {
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou",
  "অ": "o", "আ": "a", "ই": "i", "ঈ": "i", "উ": "u", "ঊ": "u", "এ": "e", "ঐ": "oi", "ও": "o", "ঔ": "ou",
  "ং": "ng", "ঃ": "", "ঁ": "n", "়": "",
};
const GS_PREFIXES = new Set(["md", "mohammad", "mohammed", "muhammad", "mr", "sk", "sheikh", "dr"]);

function gsCanonToken(token: string): string {
  return GS_EN_CANON[token] || token;
}

function gsTranslit(input: unknown): string {
  const cleaned = String(input ?? "")
    .normalize("NFC")
    .replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi, " ")
    .replace(/[ঃ:.]/g, " ")
    .replace(/[^\p{L}\p{M}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!cleaned) return "";
  return cleaned
    .split(" ")
    .map((word) => {
      const w = word.normalize("NFC");
      if (GS_BN_ALIASES[w]) return GS_BN_ALIASES[w];
      if (/[\u0980-\u09ff]/.test(w)) {
        const bnStem = w.replace(/(?:দের|ের|কে|রা|টা|টি|গুলো|গুলা|র|ও|ই)$/, "");
        if (bnStem.length >= 2 && GS_BN_ALIASES[bnStem]) return GS_BN_ALIASES[bnStem];
        let out = "";
        const chars = Array.from(w);
        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          const next = chars[i + 1];
          if (GS_BN_CONS[ch]) {
            out += GS_BN_CONS[ch];
            if (next === "্") i++;
            else if (next && !(next in GS_BN_VOWS)) out += "o";
          } else {
            out += GS_BN_VOWS[ch] ?? ch;
          }
        }
        return out.replace(/\u09bc/g, "");
      }
      return w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function gsTokens(input: string): string[] {
  return gsTranslit(input)
    .split(" ")
    .filter((t) => t.length >= 2 && !GS_PREFIXES.has(t));
}

function gsSim(a: string, b: string): number {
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

function gsTokEq(a: string, b: string): boolean {
  const ca = gsCanonToken(a);
  const cb = gsCanonToken(b);
  if (ca === cb) return true;
  return ca.length >= 5 && cb.length >= 5 && gsSim(ca, cb) >= 0.84;
}

function gsNameMatchScore(a: string, b: string): number {
  const xa = gsTranslit(a), xb = gsTranslit(b);
  if (!xa || !xb) return 0;
  if (xa === xb) return 1;
  const ta = gsTokens(a), tb = gsTokens(b);
  if (!ta.length || !tb.length) return gsSim(xa, xb);
  const hitA = ta.filter((t) => tb.some((u) => gsTokEq(t, u))).length;
  const hitB = tb.filter((t) => ta.some((u) => gsTokEq(t, u))).length;
  const cov = (hitA / ta.length + hitB / tb.length) / 2;
  const lastA = ta[ta.length - 1], lastB = tb[tb.length - 1];
  const lastMatch = gsTokEq(lastA, lastB);
  if (hitA === ta.length && hitB === tb.length) return 0.99;
  if (hitA === ta.length || hitB === tb.length) return lastMatch ? 0.96 : 0.91;
  if (hitA >= 2 && hitB >= 2) return lastMatch ? 0.95 : 0.88;
  if (hitA === 1 && ta.length > 1 && tb.length > 1) return lastMatch ? 0.72 : 0.42 + cov * 0.24;
  if (hitA === 1 && (ta.length === 1 || tb.length === 1)) return 0.9;
  return Math.max(cov * 0.84, gsSim(ta.join(" "), tb.join(" ")) * 0.88);
}

function parseMatchTimestamp(val: unknown, yearStr?: unknown): number {
  if (!val) return 0;
  const n = Number(val);
  if (Number.isFinite(n) && n > 20000 && n < 60000) {
    return Math.floor(n - 25569) * 86400 * 1000;
  }
  const s = String(val).trim();
  const t = Date.parse(s);
  if (Number.isFinite(t)) return t;
  if (yearStr) {
    const t2 = Date.parse(`${s} ${String(yearStr)}`);
    if (Number.isFinite(t2)) return t2;
  }
  return 0;
}

function shortTeamCode(name: string): string {
  const clean = name.replace(/\bteam\b/gi, "").trim();
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
  if (!words.length) return name.slice(0, 4).toUpperCase();
  if (words.length === 1) return Array.from(words[0]).slice(0, 4).join("").toUpperCase();
  return words.map((w) => Array.from(w)[0]).join("").slice(0, 4).toUpperCase();
}

function resolveQueryPlayer(query: string, players: any[]): any | null {
  const qTokens = gsTokens(query);
  if (!qTokens.length) return null;
  const qTrans = gsTranslit(query);
  const qCanon = gsCanonToken(qTrans);
  let best: any = null;
  let bestScore = 0;
  let secondScore = 0;

  for (const p of players) {
    if (!p || typeof p.name !== "string") continue;
    const pNick = gsTranslit(p.nickName || "");
    const pNickCanon = gsCanonToken(pNick);
    let s = Math.max(gsNameMatchScore(query, p.name), gsNameMatchScore(query, p.nickName || ""));
    if (
      pNickCanon &&
      pNickCanon.length >= 3 &&
      (qCanon === pNickCanon || qTokens.some((t) => gsCanonToken(t) === pNickCanon))
    ) {
      s = Math.max(s, 0.97);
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
  if (bestScore >= 0.88 && (bestScore - secondScore >= 0.05 || secondScore < 0.88)) return best;
  if (bestScore >= 0.78 && bestScore - secondScore >= 0.1) return best;
  return null;
}

/**
 * Classifies whether a scorecard/author line name is an EXACT match for the searched
 * player/query (including Bangla ↔ English transliteration) or only a RELATED/nearby match
 * (e.g. "Tanvir Shakib" sharing only the surname with "Sunny Sakib").
 */
function classifyLineMatch(
  lineName: string,
  player: any | null,
  query: string
): SearchMatchTier | null {
  const cleanLine = lineName.replace(/\*|\((?:c|vc|wk|c\/wk)\)/gi, "").trim();
  if (!cleanLine) return null;

  const lt = gsTokens(cleanLine);
  const qt = gsTokens(query);
  if (!lt.length) return null;

  const lineHasAllQ =
    qt.length > 0 && qt.every((q) => lt.some((l) => gsTokEq(l, q)));

  if (player) {
    const pt = gsTokens(String(player.name || ""));
    const nt = gsTokens(String(player.nickName || ""));
    const pAll = [...pt, ...nt];
    const hitLine = lt.filter((l) => pAll.some((p) => gsTokEq(l, p))).length;
    const hitPlayer = pt.filter((p) => lt.some((l) => gsTokEq(l, p))).length;
    const conflicts = lt.length - hitLine;
    const nickExact =
      nt.length > 0 && nt.every((n) => lt.some((l) => gsTokEq(l, n)));

    // 1. All line tokens belong to this player without conflicting first/last names
    if (conflicts === 0 && hitLine > 0) {
      if (hitLine >= 2 || lineHasAllQ || nickExact || (pt.length > 0 && hitPlayer === pt.length)) {
        return "exact";
      }
    }
    // 2. Every token of the player's full name is present in the line
    if (pt.length >= 2 && hitPlayer === pt.length) {
      return "exact";
    }
    // 3. The actual searched word(s) appear in the line AND (multi-word query, no conflict, or exact nick)
    if (lineHasAllQ && (qt.length >= 2 || conflicts === 0 || nickExact)) {
      return "exact";
    }

    // RELATED: shares a meaningful token (e.g. surname Sakib/Shakib) or close spelling
    const sharedMeaningful = lt.some(
      (l) => l.length >= 4 && pAll.some((p) => gsTokEq(l, p))
    );
    if (sharedMeaningful) return "related";

    const fuzzyQuery = qt.some(
      (q) =>
        q.length >= 4 &&
        lt.some((l) => l.length >= 4 && gsSim(gsCanonToken(l), gsCanonToken(q)) >= 0.75)
    );
    if (fuzzyQuery) return "related";

    return null;
  }

  if (lineHasAllQ) return "exact";
  const lineTrans = gsTranslit(cleanLine);
  if (qt.length > 0 && qt.every((q) => q.length >= 3 && lineTrans.includes(q))) {
    return "exact";
  }
  const fuzzyNoPlayer = qt.some(
    (q) =>
      q.length >= 4 &&
      lt.some((l) => l.length >= 4 && gsSim(gsCanonToken(l), gsCanonToken(q)) >= 0.75)
  );
  if (fuzzyNoPlayer) return "related";
  return null;
}

function textWordMatch(transText: string, token: string): boolean {
  const c = gsCanonToken(token);
  if (!c) return false;
  const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`\\b${escaped}\\b`, "i").test(transText)) return true;
  if (token !== c) {
    const escRaw = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escRaw}\\b`, "i").test(transText)) return true;
  }
  return false;
}

function classifyBodyTextMatch(
  rawText: string,
  transText: string,
  player: any | null,
  query: string
): { tier: SearchMatchTier | null; hint?: string } {
  const nText = norm(rawText);
  const qNorm = norm(query);
  const qTokensRaw = qNorm.split(" ").filter((t) => !GENERIC[t] && t.length >= 2);
  const qTokensTrans = gsTokens(query);

  // 1. Direct query match (raw Bangla/English or transliterated word match)
  if (qTokensRaw.length > 0 && qTokensRaw.every((t) => nText.includes(t))) {
    return { tier: "exact" };
  }
  if (qTokensTrans.length > 0 && qTokensTrans.every((t) => textWordMatch(transText, t))) {
    return { tier: "exact" };
  }

  // 2. Resolved player's full name or exact nickname (in English or Bangla transliteration)
  if (player) {
    const pName = String(player.name || "");
    const pNick = String(player.nickName || "").trim();
    const pNameTokens = gsTokens(pName);
    const pNickTokens = gsTokens(pNick);

    if (pNameTokens.length >= 2 && pNameTokens.every((t) => textWordMatch(transText, t))) {
      return { tier: "exact" };
    }
    if (pNickTokens.length > 0 && pNickTokens.every((t) => t.length >= 3 && textWordMatch(transText, t))) {
      return { tier: "exact" };
    }
    if (norm(pName).length >= 4 && nText.includes(norm(pName))) {
      return { tier: "exact" };
    }
    if (
      norm(pNick).length >= 3 &&
      new RegExp(`(^|\\s)${norm(pNick).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$)`, "i").test(nText)
    ) {
      return { tier: "exact" };
    }

    // 3. Related: any individual 4+ char surname/part of player's name appears
    const sharedPart = pNameTokens.find((t) => t.length >= 4 && textWordMatch(transText, t));
    if (sharedPart) {
      return { tier: "related", hint: sharedPart };
    }
  }

  // 4. Related: partial multi-word query match in transliterated body
  if (qTokensTrans.length > 1 && qTokensTrans.some((t) => t.length >= 4 && textWordMatch(transText, t))) {
    const hit = qTokensTrans.find((t) => t.length >= 4 && textWordMatch(transText, t));
    return { tier: "related", hint: hit };
  }

  return { tier: null };
}

function emptyPerfBucket() {
  return {
    batted: false,
    totalRuns: 0,
    totalBalls: 0,
    lastNotOut: false,
    inningsScores: [] as string[],
    bowled: false,
    totalWickets: 0,
    totalRunsConceded: 0,
    totalLegalBalls: 0,
    hatTrick: false,
    isMom: false,
    isCpom: false,
    mentionedInSquad: false,
    names: new Set<string>(),
  };
}

function analyzeMatchForSearch(
  entry: Entry,
  query: string,
  player: any | null
): { matched: boolean; item: MatchListItem } {
  const summary = entry.full || "";
  const raw = entry.rawMatch || {};
  const lines = summary.replace(/\r/g, "").split("\n");

  const scorePattern = /^(.+?)\s*[:\-–]\s*(\d{1,3})\s*\/\s*(\d{1,2})\s*\(\s*(\d{1,2}\.\d)\s*(?:ov(?:ers?)?\.?)?\s*\)/i;
  const batterPattern = /^(.+?)\s+(\d{1,3})\s*\(\s*(\d*)\s*\)\s+\d{1,2}\s+\d{1,2}\s*$/;
  const bowlingPattern = /^(.+?)\s+(\d{1,2}\.\d)\s+(\d{1,3})\s+(\d{1,2})((?:\s*\([^)]*\))*)\s*[^\p{L}\p{N}]*$/u;

  const scores: MatchTeamLine[] = [];
  let result = "";
  let section: "batting" | "bowling" | "squad" | "other" = "other";

  const exactB = emptyPerfBucket();
  const relB = emptyPerfBucket();

  const pickBucket = (tier: SearchMatchTier) => (tier === "exact" ? exactB : relB);

  for (const rawLine of lines) {
    const line = rawLine.replace(/\*\*/g, "").replace(/^[^\p{L}\p{N}*]+(?=[\p{L}\p{N}])/u, "").trim();
    if (!line || /^[-=\s]+$/.test(line)) continue;

    if (!result) {
      const rm = line.match(/\bresults?\s*(?:[:：]|[~=>-]+)\s*(.+)$/i);
      if (rm) result = rm[1].trim();
    }

    const momMatch = line.match(/^(?:mom|man of the match)\s*[:：]\s*(.+)$/i);
    if (momMatch) {
      const awardName = momMatch[1].replace(/\(\s*impact[^)]*\)/gi, "").trim();
      const tier = classifyLineMatch(awardName, player, query);
      if (tier) {
        const bkt = pickBucket(tier);
        bkt.isMom = true;
        bkt.names.add(awardName.replace(/\*$/, "").trim());
      }
      section = "other";
      continue;
    }

    const cpomMatch = line.match(/^(?:cpom|cool player of the match)\s*[:：]\s*(.+)$/i);
    if (cpomMatch) {
      const awardName = cpomMatch[1].replace(/\(\s*impact[^)]*\)/gi, "").trim();
      const tier = classifyLineMatch(awardName, player, query);
      if (tier) {
        const bkt = pickBucket(tier);
        bkt.isCpom = true;
        bkt.names.add(awardName.replace(/\*$/, "").trim());
      }
      section = "other";
      continue;
    }

    if (/squad\s*:/i.test(line)) {
      section = "squad";
      continue;
    }

    const sc = line.match(scorePattern);
    if (sc && !/^total\b/i.test(sc[1])) {
      const tName = sc[1].replace(/^[^\p{L}\p{N}]+/u, "").trim();
      if (scores.length < 4) {
        scores.push({
          team: tName,
          short: shortTeamCode(tName),
          score: `${sc[2]}/${sc[3]}`,
          overs: sc[4],
        });
      }
      section = "batting";
      continue;
    }

    if (/^bowler\b/i.test(line)) { section = "bowling"; continue; }
    if (/^batter\b|^batsman\b/i.test(line)) { section = "batting"; continue; }
    if (/^(?:maidens?|special\s*performers?|fall of wickets|fow|target|results?|thanks|toss|total|match info|1st innings|2nd innings)\b/i.test(line)) {
      section = "other";
      continue;
    }
    const spHt = line.match(/^hat[\s-]*trick\s*:\s*([^(]+)/i);
    if (spHt) {
      const spName = spHt[1].trim();
      const tier = classifyLineMatch(spName, player, query);
      if (tier) {
        const bkt = pickBucket(tier);
        bkt.hatTrick = true;
        bkt.names.add(spName);
      }
      continue;
    }

    if (section === "batting") {
      const bm = line.match(batterPattern);
      if (bm) {
        const cleanBat = bm[1].replace(/\*$/, "").trim();
        const tier = classifyLineMatch(cleanBat, player, query);
        if (tier) {
          const bkt = pickBucket(tier);
          const notOut = bm[1].trim().endsWith("*");
          const r = Number(bm[2]);
          const b = Number(bm[3] || 0);
          bkt.batted = true;
          bkt.totalRuns += r;
          bkt.totalBalls += b;
          bkt.lastNotOut = notOut;
          bkt.inningsScores.push(`${r}${notOut ? "*" : ""}${b > 0 ? `(${b})` : ""}`);
          bkt.names.add(cleanBat);
        }
      }
    } else if (section === "bowling") {
      const bwm = line.match(bowlingPattern);
      if (bwm) {
        const cleanBowl = bwm[1].trim();
        const tier = classifyLineMatch(cleanBowl, player, query);
        if (tier) {
          const bkt = pickBucket(tier);
          const [ovW, ovB] = bwm[2].split(".").map(Number);
          const rc = Number(bwm[3]);
          const wk = Number(bwm[4]);
          const rem = bwm[5] || "";
          bkt.bowled = true;
          bkt.totalLegalBalls += (ovW || 0) * 6 + (ovB || 0);
          bkt.totalRunsConceded += rc;
          bkt.totalWickets += wk;
          if (/\b(?:h|hat[\s-]*trick)\b/i.test(rem)) bkt.hatTrick = true;
          bkt.names.add(cleanBowl);
        }
      }
    } else if (section === "squad") {
      const sqName = line.replace(/^\s*\d+[.)]\s*/, "").replace(/\((?:c|vc|wk|c\/wk)\)/gi, "").trim();
      if (sqName) {
        const tier = classifyLineMatch(sqName, player, query);
        if (tier) {
          const bkt = pickBucket(tier);
          bkt.mentionedInSquad = true;
          bkt.names.add(sqName);
        }
      }
    }
  }

  const exactHasPerf = exactB.batted || exactB.bowled || exactB.isMom || exactB.isCpom;
  const relHasPerf = relB.batted || relB.bowled || relB.isMom || relB.isCpom;

  let matchTier: SearchMatchTier | null = null;
  let chosenBucket = exactB;
  const matchedNames: string[] = [];

  if (exactHasPerf || exactB.mentionedInSquad) {
    matchTier = "exact";
    chosenBucket = exactB;
    matchedNames.push(...Array.from(exactB.names));
  } else {
    const titleAndBodyRaw = `${entry.title} ${entry.event || ""} ${summary}`;
    const titleAndBodyTrans = `${gsTranslit(entry.title)} ${gsTranslit(entry.event || "")} ${entry.bTranslit || ""}`;
    const bodyCheck = classifyBodyTextMatch(titleAndBodyRaw, titleAndBodyTrans, player, query);

    if (bodyCheck.tier === "exact") {
      matchTier = "exact";
      chosenBucket = exactB;
    } else if (relHasPerf || relB.mentionedInSquad) {
      matchTier = "related";
      chosenBucket = relB;
      matchedNames.push(...Array.from(relB.names));
    } else if (bodyCheck.tier === "related") {
      matchTier = "related";
      chosenBucket = relB;
      if (bodyCheck.hint) matchedNames.push(bodyCheck.hint);
    }
  }

  const chosenHasPerf =
    chosenBucket.batted || chosenBucket.bowled || chosenBucket.isMom || chosenBucket.isCpom;
  const oversText = `${Math.floor(chosenBucket.totalLegalBalls / 6)}.${chosenBucket.totalLegalBalls % 6}`;

  const perf: MatchPlayerPerf | null = chosenHasPerf
    ? {
        batted: chosenBucket.batted,
        runs: chosenBucket.totalRuns,
        balls: chosenBucket.totalBalls,
        notOut: chosenBucket.lastNotOut,
        inningsScores: chosenBucket.inningsScores,
        bowled: chosenBucket.bowled,
        wickets: chosenBucket.totalWickets,
        runsConceded: chosenBucket.totalRunsConceded,
        overs: oversText,
        hatTrick: chosenBucket.hatTrick,
        isMom: chosenBucket.isMom,
        isCpom: chosenBucket.isCpom,
      }
    : null;

  return {
    matched: matchTier !== null,
    item: {
      entry,
      id: String(raw.id ?? entry.key.replace(/^match-/, "")),
      title: entry.title,
      dateLabel: shortDate(raw.date) || "",
      dateTs: entry.dateTs || 0,
      category: entry.category || "Match",
      event: entry.event,
      isHomePost: entry.isHomePost,
      scores: scores.slice(0, 2),
      result,
      perf,
      matchTier: matchTier ?? "related",
      matchedNames: Array.from(new Set(matchedNames)).slice(0, 3),
    },
  };
}

function buildMatchBundle(entries: Entry[], query: string): MatchDirectoryBundle | null {
  const nq = norm(query);
  if (nq.length < 2) return null;
  const meaningful = nq.split(" ").filter((t) => !GENERIC[t]);
  if (!meaningful.length) return null;

  const matchEntries = entries.filter((e) => e.kind === "match");
  if (!matchEntries.length) return null;

  const player = resolveQueryPlayer(meaningful.join(" "), cachedAllPlayers);
  const realItems: MatchListItem[] = [];
  const homeItems: MatchListItem[] = [];

  for (const e of matchEntries) {
    if (player && e.isHomePost) continue;
    const { matched, item } = analyzeMatchForSearch(e, meaningful.join(" "), player);
    if (!matched) continue;
    if (e.isHomePost) homeItems.push(item);
    else realItems.push(item);
  }

  const items = realItems.length > 0 ? realItems : homeItems;
  if (!items.length) return null;

  items.sort((a, b) => {
    if (a.matchTier !== b.matchTier) return a.matchTier === "exact" ? -1 : 1;
    return b.dateTs - a.dateTs;
  });

  const exactItems = items.filter((it) => it.matchTier === "exact");
  const relatedItems = items.filter((it) => it.matchTier === "related");

  // Calculate aggregate stats strictly from EXACT matches so nearby players never inflate stats
  const agg: MatchListAgg = {
    totalMatches: items.length,
    exactMatches: exactItems.length,
    relatedMatches: relatedItems.length,
    battedMatches: 0,
    totalRuns: 0,
    bestRuns: 0,
    bestRunsNotOut: false,
    fifties: 0,
    bowledMatches: 0,
    totalWickets: 0,
    bestWickets: 0,
    bestBowlRuns: 999,
    moms: 0,
  };

  for (const it of exactItems) {
    const p = it.perf;
    if (!p) continue;
    if (p.batted) {
      agg.battedMatches += 1;
      agg.totalRuns += p.runs;
      if (p.runs >= 50) agg.fifties += 1;
      if (p.runs > agg.bestRuns || (p.runs === agg.bestRuns && p.notOut && !agg.bestRunsNotOut)) {
        agg.bestRuns = p.runs;
        agg.bestRunsNotOut = p.notOut;
      }
    }
    if (p.bowled) {
      agg.bowledMatches += 1;
      agg.totalWickets += p.wickets;
      if (
        p.wickets > agg.bestWickets ||
        (p.wickets === agg.bestWickets && p.runsConceded < agg.bestBowlRuns)
      ) {
        agg.bestWickets = p.wickets;
        agg.bestBowlRuns = p.runsConceded;
      }
    }
    if (p.isMom) agg.moms += 1;
  }

  return {
    query: query.trim(),
    player,
    items,
    agg,
  };
}

function cleanMemoryExcerpt(raw: string, maxLen = 115): string {
  const cleaned = String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/^সারসংক্ষেপ:\s*/i, "")
    .replace(/[*#_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}…`;
}

function memoryCategoryToneClass(category: string, isDark: boolean): string {
  const v = category.toLowerCase();
  if (v.includes("স্মৃতি") || v.includes("memory")) {
    return isDark
      ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
      : "border-amber-300 bg-amber-50 text-amber-800";
  }
  if (v.includes("গান") || v.includes("song")) {
    return isDark
      ? "border-pink-400/40 bg-pink-500/15 text-pink-300"
      : "border-pink-300 bg-pink-50 text-pink-700";
  }
  if (v.includes("কবিতা") || v.includes("poem")) {
    return isDark
      ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-300"
      : "border-cyan-300 bg-cyan-50 text-cyan-700";
  }
  if (v.includes("গল্প") || v.includes("story")) {
    return isDark
      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
      : "border-emerald-300 bg-emerald-50 text-emerald-700";
  }
  if (v.includes("সিরিজ") || v.includes("নাটক") || v.includes("series")) {
    return isDark
      ? "border-purple-400/40 bg-purple-500/15 text-purple-300"
      : "border-purple-300 bg-purple-50 text-purple-700";
  }
  return isDark
    ? "border-sky-400/40 bg-sky-500/15 text-sky-300"
    : "border-sky-300 bg-sky-50 text-sky-700";
}

function analyzeMemoryForSearch(
  entry: Entry,
  query: string,
  player: any | null,
  isGenericStoryQuery: boolean
): { matched: boolean; item: MemoryListItem } {
  const raw = entry.rawMemory || {};
  const author = entry.author || String(raw.author ?? raw.Author ?? "").trim();
  const title = entry.title || "";
  const category = entry.category || "আর্কাইভ";
  const isSeries = Boolean(entry.seriesName);

  const titleTrans = gsTranslit(title);
  const authorTrans = gsTranslit(author);
  const catTrans = gsTranslit(category);
  const bodyTrans = entry.bTranslit || "";

  let matchTier: SearchMatchTier | null = null;
  let matchRole: "author" | "title" | "content" = "content";
  let matchedHint: string | undefined;

  const authorLineTier = author ? classifyLineMatch(author, player, query) : null;
  const authorTextCheck = author ? classifyBodyTextMatch(author, authorTrans, player, query) : { tier: null };
  const titleCheck = classifyBodyTextMatch(`${title} ${category}`, `${titleTrans} ${catTrans}`, player, query);
  const bodyCheck = classifyBodyTextMatch(entry.full, bodyTrans, player, query);

  if (authorLineTier === "exact" || authorTextCheck.tier === "exact") {
    matchTier = "exact";
    matchRole = "author";
  } else if (titleCheck.tier === "exact" || isGenericStoryQuery) {
    matchTier = "exact";
    matchRole = "title";
  } else if (bodyCheck.tier === "exact") {
    matchTier = "exact";
    matchRole = "content";
  } else if (authorLineTier === "related" || authorTextCheck.tier === "related") {
    matchTier = "related";
    matchRole = "author";
    matchedHint = author || authorTextCheck.hint;
  } else if (titleCheck.tier === "related") {
    matchTier = "related";
    matchRole = "title";
    matchedHint = titleCheck.hint;
  } else if (bodyCheck.tier === "related") {
    matchTier = "related";
    matchRole = "content";
    matchedHint = bodyCheck.hint;
  }

  const rawSummary = String(raw.summary ?? "").trim();
  const rawBody = String(raw.content ?? raw.Content ?? "").trim();

  return {
    matched: matchTier !== null,
    item: {
      entry,
      memoryId: entry.memoryId ?? 0,
      title,
      author: author || "অজানা লেখক",
      dateLabel: entry.dateLabel || shortDate(raw.date ?? raw.publish_date) || "",
      dateTs: entry.dateTs || 0,
      category,
      excerpt: cleanMemoryExcerpt(rawSummary || rawBody, 115),
      isSeries,
      seriesName: entry.seriesName,
      epNo: entry.epNo,
      matchRole,
      matchTier: matchTier ?? "related",
      matchedHint,
    },
  };
}

function buildMemoryBundle(entries: Entry[], query: string): MemoryDirectoryBundle | null {
  const nq = norm(query);
  if (nq.length < 2) return null;
  const allTokens = nq.split(" ");
  const meaningful = allTokens.filter((t) => !GENERIC[t]);
  const isGenericStoryQuery =
    meaningful.length === 0 && allTokens.some((t) => GENERIC[t] === "story");

  if (!meaningful.length && !isGenericStoryQuery) return null;

  const storyEntries = entries.filter((e) => e.kind === "story");
  if (!storyEntries.length) return null;

  const qForMatch = meaningful.length ? meaningful.join(" ") : nq;
  const player = meaningful.length ? resolveQueryPlayer(qForMatch, cachedAllPlayers) : null;
  const items: MemoryListItem[] = [];

  for (const e of storyEntries) {
    const { matched, item } = analyzeMemoryForSearch(e, qForMatch, player, isGenericStoryQuery);
    if (matched) items.push(item);
  }

  if (!items.length) return null;

  items.sort((a, b) => {
    if (a.matchTier !== b.matchTier) return a.matchTier === "exact" ? -1 : 1;
    const rank = (r: MemoryListItem["matchRole"]) => (r === "author" ? 2 : r === "title" ? 1 : 0);
    return b.dateTs - a.dateTs || rank(b.matchRole) - rank(a.matchRole);
  });

  const exactItems = items.filter((it) => it.matchTier === "exact");
  const relatedItems = items.filter((it) => it.matchTier === "related");

  const categoryCounts: Record<string, number> = {};
  for (const it of items) {
    const cat = it.category || "আর্কাইভ";
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  }

  let authoredCount = 0;
  let seriesEpisodesCount = 0;
  let regularCount = 0;
  for (const it of exactItems) {
    if (it.matchRole === "author") authoredCount += 1;
    if (it.isSeries) seriesEpisodesCount += 1;
    else regularCount += 1;
  }

  return {
    query: query.trim(),
    player,
    items,
    agg: {
      totalItems: items.length,
      exactItems: exactItems.length,
      relatedItems: relatedItems.length,
      authoredCount,
      regularCount,
      seriesEpisodesCount,
      categoryCounts,
    },
  };
}

function mk(
  partial: Omit<Entry, "tNorm" | "bNorm" | "words" | "full" | "links" | "locate"> & {
    titleText: string;
    bodyText?: string;
    raw?: any;
    locate?: string;
  }
): Entry {
  const { titleText, bodyText, raw, locate, ...rest } = partial;
  const tNorm = norm(titleText);
  const body = String(bodyText || "");
  const fullIndex = rest.kind === "match" || rest.kind === "story";
  return {
    ...rest,
    tNorm,
    bNorm: norm(fullIndex ? body : body.slice(0, 3000)),
    bTranslit: fullIndex ? gsTranslit(body) : undefined,
    words: tNorm.split(" ").filter(Boolean),
    full: body.trim(),
    links: extractLinks(raw, body),
    locate: locate ?? rest.title,
  };
}

async function getJson(url: string): Promise<any | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function toArray(data: any, key: string): any[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data[key])) return data[key];
  return [];
}

let indexPromise: Promise<Entry[]> | null = null;
let cachedTournamentsData: any[] = [];
let cachedAllPlayers: any[] = [];

function loadIndex(): Promise<Entry[]> {
  if (indexPromise) return indexPromise;

  indexPromise = (async () => {
    const [fcl, matches, memories, series, thr, newspaper] = await Promise.all([
      getJson("/api/fcl-data"),
      getJson("/api/matches"),
      getJson("/api/fcl-memories"),
      getJson("/api/fcl-series"),
      getJson("/api/thrillers-data"),
      getJson("/api/newspaper"),
    ]);

    if (!fcl && !matches && !memories && !series && !thr && !newspaper) {
      indexPromise = null;
    }

    cachedTournamentsData = toArray(fcl, "tournaments");
    cachedAllPlayers = toArray(fcl, "players");

    const out: Entry[] = [];

    PAGES.forEach((p) =>
      out.push(
        mk({
          key: `page-${p.href}`,
          kind: "page",
          title: p.title,
          sub: p.href,
          icon: p.icon,
          href: p.href,
          titleText: `${p.title} ${p.en}`,
          boost: 0,
        })
      )
    );

    // Newspaper posts: keep the same row-based ID used by /news so the
    // destination page can open the exact article directly.
    toArray(newspaper, "news").forEach((n: any, i: number) => {
      const title = String(n?.title ?? n?.Title ?? "").trim();
      if (!title) return;
      const rowId = n?.rowIndex || i;
      const category = String(n?.category ?? n?.Category ?? "").trim();
      const author = String(n?.author ?? n?.Author ?? "").trim();
      const content = String(n?.content ?? n?.Content ?? "").trim();
      const image = String(n?.imageUrl ?? n?.ImageUrl ?? "").trim();
      out.push(
        mk({
          key: `newspaper-${rowId}`,
          kind: "news",
          title,
          sub: [category || "FCL Newspaper", author].filter(Boolean).join(" • "),
          icon: "📰",
          photo: newspaperPhotoPath(image),
          href: `/news?article=${encodeURIComponent(`news-${rowId}`)}`,
          titleText: `${title} ${category} ${author} FCL Newspaper News`,
          bodyText: content,
          boost: 9,
          raw: n,
          category: category || undefined,
        })
      );
    });

    cachedAllPlayers.forEach((p: any, i: number) => {
      if (!p || typeof p.name !== "string" || !p.name.trim()) return;
      out.push(
        mk({
          key: `player-${i}`,
          kind: "player",
          title: p.name,
          sub: [p.nickName ? `@${p.nickName}` : "", p.role || ""]
            .filter(Boolean)
            .join(" • "),
          icon: "🏏",
          photo: photoPath(p.photo || p.photoUrl),
          href: `/players?player=${encodeURIComponent(p.name)}`,
          titleText: `${p.name} ${p.nickName || ""}`,
          boost: 8,
          rawPlayer: p,
        })
      );
    });

    const seenTours = new Set<string>();
    cachedTournamentsData.forEach((t: any) => {
      const name = String(t?.tournament ?? "").trim();
      if (!name || seenTours.has(name.toLowerCase())) return;
      seenTours.add(name.toLowerCase());
      out.push(
        mk({
          key: `tour-${name}`,
          kind: "tour",
          title: name,
          sub: t.time ? String(t.time) : "টুর্নামেন্ট ইতিহাস",
          icon: "🏆",
          href: `/records?tour=${encodeURIComponent(name)}`,
          titleText: name,
          boost: 2,
          raw: t,
        })
      );
    });

    toArray(matches, "matches").forEach((m: any) => {
      if (!m || !m.title) return;
      const catStr = String(m.category || "").trim();
      const evStr = String(m.event || m.Event || "").trim();
      const sumStr = String(m.summary || "");
      const hasScoreLine = /\d{1,3}\s*\/\s*\d{1,2}\s*\(\s*\d{1,2}\.\d/i.test(sumStr);
      const isHome =
        /\bhome\b/i.test(catStr) ||
        (/\b(?:series|tournament)\b/i.test(catStr) && !hasScoreLine);
      out.push(
        mk({
          key: `match-${m.id}`,
          kind: "match",
          title: String(m.title),
          sub: [evStr || catStr, shortDate(m.date)].filter(Boolean).join(" • "),
          icon: isHome ? "📌" : "🏟️",
          href: `/matches?match=${encodeURIComponent(String(m.id))}`,
          titleText: `${String(m.title)} ${evStr}`,
          bodyText: sumStr,
          boost: isHome ? 4 : 6,
          raw: m,
          rawMatch: m,
          event: evStr || undefined,
          isHomePost: isHome,
          dateTs: parseMatchTimestamp(m.date, m.year),
          category: catStr || undefined,
        })
      );
    });

    toArray(memories, "memories").forEach((m: any, i: number) => {
      const id = Number(m?.id) || i + 1;
      const title = String(m?.title ?? "").trim();
      if (!title) return;
      const author = String(m?.author ?? "").trim();
      out.push(
        mk({
          key: `story-${id}-${i}`,
          kind: "story",
          title,
          sub: [m.category, author].filter(Boolean).join(" • "),
          icon: "🎞️",
          href: `/memories?memory=${id}`,
          titleText: `${title} ${m.category || ""} ${author}`,
          bodyText: `${m.summary || ""}\n\n${m.content || ""}`,
          boost: 4,
          raw: m,
          rawMemory: m,
          memoryId: id,
          author,
          dateLabel: shortDate(m.date),
          dateTs: parseMatchTimestamp(m.date),
          category: m.category ? String(m.category) : "আর্কাইভ",
        })
      );
    });

    toArray(series, "series").forEach((e: any, i: number) => {
      const name = String(e?.series_name ?? "").trim() || "ধারাবাহিক গল্প";
      const ep = String(e?.episode_title ?? "").trim() || `পর্ব ${e?.episode_no || 1}`;
      const author = String(e?.Author ?? "").trim();
      out.push(
        mk({
          key: `series-${i}`,
          kind: "story",
          title: `${name} — ${ep}`,
          sub: ["সিরিজ", author].filter(Boolean).join(" • "),
          icon: "📚",
          href: `/memories?memory=${900000 + i}`,
          titleText: `${name} ${ep} সিরিজ ${author}`,
          bodyText: `${e.summary || ""}\n\n${e.Content || ""}`,
          boost: 4,
          seriesName: name,
          epNo: Number(e?.episode_no) || i + 1,
          raw: e,
          rawMemory: e,
          memoryId: 900000 + i,
          author,
          dateLabel: shortDate(e.publish_date),
          dateTs: parseMatchTimestamp(e.publish_date),
          category: "ধারাবাহিক সিরিজ",
        })
      );
    });

    // ⚠️ i হলো API অ্যারের আসল ইনডেক্স — পেইজের originalIndex এর সাথে হুবহু মিলতে হবে
    toArray(thr, "highVoltage").forEach((m: any, i: number) => {
      const title = String(m?.matchTitle ?? "").trim();
      if (!title) return;
      out.push(
        mk({
          key: `hv-${i}`,
          kind: "thriller",
          title,
          sub: m.tournament || "হাই ভোল্টেজ ম্যাচ",
          icon: "⚡",
          href: `/thrillers?item=${i}`,
          titleText: `${title} ${m.tournament || ""}`,
          bodyText: String(m.description || ""),
          boost: 3,
          raw: m,
          locate: title,
          category: m.tournament ? String(m.tournament) : undefined,
        })
      );
    });

    toArray(thr, "extraordinary").forEach((m: any, i: number) => {
      const title = String(m?.performanceTitle ?? "").trim();
      const player = String(m?.playerName ?? "").trim();
      if (!title && !player) return;
      out.push(
        mk({
          key: `ex-${i}`,
          kind: "extra",
          title: title || player,
          sub: [player, m.tournamentMatch].filter(Boolean).join(" • "),
          icon: "💎",
          href: `/extraordinary?item=${i}`,
          titleText: `${title} ${player} ${m.tournamentMatch || ""}`,
          bodyText: String(m.description || ""),
          boost: 3,
          raw: m,
          locate: title || player,
        })
      );
    });

    return out;
  })();

  return indexPromise;
}

function runSearch(entries: Entry[], query: string): Hit[] {
  const nq = norm(query);
  if (nq.length < 2) return [];

  const all = nq.split(" ");
  const hints = new Set<Kind>();

  let tokens = all.filter((t) => {
    if (GENERIC[t]) {
      hints.add(GENERIC[t]);
      return false;
    }
    return true;
  });

  if (tokens.length === 0) {
    tokens = all;
    hints.clear();
  }

  const hits: Hit[] = [];

  for (const e of entries) {
    if (e.kind === "match" || e.kind === "story") continue;
    let score = 0;
    let ok = true;

    for (const t of tokens) {
      if (e.tNorm.includes(t)) {
        score += e.words.includes(t) ? 30 : 22;
      } else if (e.words.some((w) => near(w, t))) {
        score += 12;
      } else if (t.length >= 2 && e.kind !== "page" && e.bNorm.includes(t)) {
        score += 4;
      } else {
        ok = false;
        break;
      }
    }

    if (!ok) continue;

    if (e.tNorm.includes(nq)) score += 60;
    if (e.tNorm.startsWith(tokens.join(" "))) score += 30;
    if (hints.has(e.kind)) score += 25;
    score += e.boost;

    hits.push({ entry: e, score });
  }

  hits.sort((a, b) => b.score - a.score);

  const perKind: Record<string, number> = {};
  const final: Hit[] = [];

  for (const h of hits) {
    const c = perKind[h.entry.kind] || 0;
    if (c >= 5) continue;
    perKind[h.entry.kind] = c + 1;
    final.push(h);
    if (final.length >= 9) break;
  }

  // Dedicated Match Directory single summary box (shows exact count + nearby count + real exact stats)
  const bundle = buildMatchBundle(entries, query);
  if (bundle) {
    const { agg, player } = bundle;
    const statBits: string[] = [];
    if (player?.name) statBits.push(player.name);
    if (agg.battedMatches > 0) {
      statBits.push(`${agg.totalRuns} রান (সেরা ${agg.bestRuns}${agg.bestRunsNotOut ? "*" : ""})`);
    }
    if (agg.bowledMatches > 0) {
      statBits.push(`${agg.totalWickets} উইকেট`);
    }
    if (agg.moms > 0) {
      statBits.push(`${agg.moms} MOM`);
    }
    if (agg.relatedMatches > 0) {
      statBits.push(`+${agg.relatedMatches} কাছাকাছি`);
    }
    const titleText =
      agg.exactMatches > 0
        ? `ম্যাচ ডিরেক্টরি — ${agg.exactMatches}টি ম্যাচ${agg.relatedMatches > 0 ? ` (+${agg.relatedMatches} কাছাকাছি)` : ""}`
        : `ম্যাচ ডিরেক্টরি — ${agg.relatedMatches}টি কাছাকাছি ম্যাচ`;
    const subText = statBits.length
      ? `${statBits.join(" • ")} — তালিকা দেখতে ক্লিক করুন`
      : `“${bundle.query}” সম্পর্কিত ম্যাচের তালিকা দেখতে ক্লিক করুন`;

    const summaryEntry: Entry = {
      key: `match-bundle-${nq}`,
      kind: "match",
      title: titleText,
      sub: subText,
      icon: "🏟️",
      href: `/matches?q=${encodeURIComponent(bundle.query)}`,
      tNorm: nq,
      bNorm: "",
      words: [],
      boost: 20,
      full: "",
      links: [],
      locate: "",
      matchBundle: bundle,
    };

    const firstNonPlayerIdx = final.findIndex((h) => h.entry.kind !== "player");
    const insertAt = firstNonPlayerIdx === -1 ? final.length : firstNonPlayerIdx;
    final.splice(insertAt, 0, { entry: summaryEntry, score: 999 });
  }

  // Dedicated Memories Archive single summary box (shows exact count + nearby count)
  const memBundle = buildMemoryBundle(entries, query);
  if (memBundle) {
    const { agg, player } = memBundle;
    const bits: string[] = [];
    if (player?.name) bits.push(player.name);
    if (agg.authoredCount > 0) bits.push(`লেখক ${agg.authoredCount}টি`);
    if (agg.relatedItems > 0) bits.push(`+${agg.relatedItems} কাছাকাছি`);
    const topCats = Object.entries(agg.categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([c, n]) => `${c.replace(/\s*\([^)]*\)\s*/g, "").trim()} ${n}`);
    if (topCats.length) bits.push(topCats.join(", "));
    const memTitleText =
      agg.exactItems > 0
        ? `স্মৃতি ও সাহিত্য — ${agg.exactItems}টি লেখা${agg.relatedItems > 0 ? ` (+${agg.relatedItems} কাছাকাছি)` : ""}`
        : `স্মৃতি ও সাহিত্য — ${agg.relatedItems}টি কাছাকাছি লেখা`;
    const subText = bits.length
      ? `${bits.join(" • ")} — তালিকা দেখতে ক্লিক করুন`
      : `“${memBundle.query}” সম্পর্কিত স্মৃতি ও সাহিত্য দেখতে ক্লিক করুন`;

    const memSummaryEntry: Entry = {
      key: `memory-bundle-${nq}`,
      kind: "story",
      title: memTitleText,
      sub: subText,
      icon: "🎞️",
      href: `/memories?q=${encodeURIComponent(memBundle.query)}`,
      tNorm: nq,
      bNorm: "",
      words: [],
      boost: 19,
      full: "",
      links: [],
      locate: "",
      memoryBundle: memBundle,
    };

    const insertIdx = final.findIndex((h) => h.entry.kind !== "player" && h.entry.kind !== "match");
    const pos = insertIdx === -1 ? final.length : insertIdx;
    final.splice(pos, 0, { entry: memSummaryEntry, score: 998 });
  }

  return final;
}

type MatchListSortKey = "newest" | "runs" | "wickets" | "oldest";

interface SharedMatchListState {
  bundle: MatchDirectoryBundle | null;
  visible: boolean;
  sort: MatchListSortKey;
  filter: string;
  scrollTop: number;
  isDark: boolean;
  closeDrawer: (() => void) | null;
}

const sharedMatchList: SharedMatchListState = {
  bundle: null,
  visible: false,
  sort: "newest",
  filter: "",
  scrollTop: 0,
  isDark: true,
  closeDrawer: null,
};

const matchListListeners = new Set<() => void>();
const matchListHosts: number[] = [];
let nextMatchListHostId = 1;
let reopenListenerBound = false;

function notifyMatchList() {
  matchListListeners.forEach((fn) => fn());
}

function bindReopenListenerOnce() {
  if (reopenListenerBound || typeof window === "undefined") return;
  reopenListenerBound = true;
  window.addEventListener("fcl-reopen-search-match-list", () => {
    if (!sharedMatchList.bundle) return;
    sharedMatchList.visible = true;
    notifyMatchList();
  });
}

function openSharedMatchList(
  bundle: MatchDirectoryBundle,
  isDark: boolean,
  closeDrawer?: () => void
) {
  sharedMatchList.bundle = bundle;
  sharedMatchList.visible = true;
  sharedMatchList.sort = "newest";
  sharedMatchList.filter = "";
  sharedMatchList.scrollTop = 0;
  sharedMatchList.isDark = isDark;
  sharedMatchList.closeDrawer = closeDrawer ?? null;
  notifyMatchList();
}

function closeSharedMatchList(alsoCloseDrawer = true) {
  const drawerCloser = sharedMatchList.closeDrawer;
  sharedMatchList.visible = false;
  sharedMatchList.bundle = null;
  sharedMatchList.closeDrawer = null;
  try {
    sessionStorage.removeItem("fcl-gs-return-list");
  } catch {
    /* ignore storage restrictions */
  }
  notifyMatchList();
  if (alsoCloseDrawer && drawerCloser) {
    drawerCloser();
  }
}

export function SearchMatchListHost({ isDark: fallbackDark = true }: { isDark?: boolean }) {
  const router = useRouter();
  const hostIdRef = useRef<number>(0);
  if (hostIdRef.current === 0) {
    hostIdRef.current = nextMatchListHostId++;
  }
  const [mounted, setMounted] = useState(false);
  const [, forceUpdate] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    bindReopenListenerOnce();
    const id = hostIdRef.current;
    if (!matchListHosts.includes(id)) matchListHosts.push(id);
    const onChange = () => forceUpdate((v) => v + 1);
    matchListListeners.add(onChange);
    // Sync immediately in case state changed before mount
    onChange();
    return () => {
      matchListListeners.delete(onChange);
      const idx = matchListHosts.indexOf(id);
      if (idx !== -1) matchListHosts.splice(idx, 1);
      // Hand off portal ownership to any remaining mounted host
      if (matchListHosts.length > 0 && sharedMatchList.visible) {
        notifyMatchList();
      }
    };
  }, []);

  const isActiveHost = mounted && matchListHosts[0] === hostIdRef.current;
  const bundle = sharedMatchList.bundle;
  const visible = sharedMatchList.visible;

  useEffect(() => {
    if (!isActiveHost || !visible) return;
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = sharedMatchList.scrollTop;
      }
    });
  }, [isActiveHost, visible, bundle]);

  useEffect(() => {
    if (!isActiveHost || !visible) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSharedMatchList(true);
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [isActiveHost, visible]);

  const openMatchFromList = useCallback(
    (item: MatchListItem) => {
      if (scrollRef.current) {
        sharedMatchList.scrollTop = scrollRef.current.scrollTop;
      }
      const drawerCloser = sharedMatchList.closeDrawer;
      sharedMatchList.visible = false;
      sharedMatchList.closeDrawer = null;
      notifyMatchList();

      if (drawerCloser) {
        drawerCloser();
      }

      try {
        sessionStorage.setItem("fcl-gs-return-list", "1");
      } catch {
        /* ignore storage restrictions */
      }

      const targetUrl = `/matches?match=${encodeURIComponent(item.id)}&fromSearch=1&s=${Date.now()}`;
      const alreadyOnMatches =
        typeof window !== "undefined" && window.location.pathname === "/matches";

      if (alreadyOnMatches) {
        window.dispatchEvent(
          new CustomEvent("fcl-open-match", {
            detail: { matchId: item.id, fromSearch: true },
          })
        );
      } else {
        router.push(targetUrl);
      }
    },
    [router]
  );

  if (!isActiveHost || !bundle || !visible) return null;

  const isDark = sharedMatchList.isDark ?? fallbackDark;
  const t = isDark
    ? {
        input: "bg-slate-900 border-slate-600 !text-white placeholder:text-slate-400 focus:border-sky-400",
        sub: "!text-slate-400",
        chip: "bg-sky-500/15 !text-sky-300 border-sky-500/30",
        icon: "bg-slate-800 border-slate-700",
        empty: "!text-slate-400",
        popupBg: "bg-[#0f172a] border-slate-700 text-white shadow-2xl",
        detailBox: "border-white/10 bg-white/5",
        linkBtn: "border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30",
        epRow: "border-white/10 bg-white/5 hover:bg-white/10 text-slate-100",
      }
    : {
        input: "bg-slate-50 border-slate-300 !text-slate-900 placeholder:text-slate-500 focus:border-blue-600",
        sub: "!text-slate-500",
        chip: "bg-blue-50 !text-blue-700 border-blue-200",
        icon: "bg-slate-100 border-slate-200",
        empty: "!text-slate-500",
        popupBg: "bg-white border-slate-200 text-slate-900 shadow-2xl",
        detailBox: "border-slate-200 bg-slate-50",
        linkBtn: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",
        epRow: "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800",
      };

  const qf = norm(sharedMatchList.filter);
  const filtered = bundle.items.filter((it) => {
    if (!qf) return true;
    return (
      norm(it.title).includes(qf) ||
      norm(it.dateLabel).includes(qf) ||
      norm(it.category).includes(qf) ||
      norm(it.event || "").includes(qf) ||
      norm(it.result).includes(qf)
    );
  });

  const sortMatchItems = (list: MatchListItem[]) =>
    [...list].sort((a, b) => {
      if (sharedMatchList.sort === "oldest") return a.dateTs - b.dateTs;
      if (sharedMatchList.sort === "runs") {
        return (b.perf?.batted ? b.perf.runs : -1) - (a.perf?.batted ? a.perf.runs : -1) || b.dateTs - a.dateTs;
      }
      if (sharedMatchList.sort === "wickets") {
        const bw = b.perf?.bowled ? b.perf.wickets : -1;
        const aw = a.perf?.bowled ? a.perf.wickets : -1;
        return bw - aw || (a.perf?.runsConceded ?? 999) - (b.perf?.runsConceded ?? 999) || b.dateTs - a.dateTs;
      }
      return b.dateTs - a.dateTs;
    });

  const exactSorted = sortMatchItems(filtered.filter((it) => it.matchTier === "exact"));
  const relatedSorted = sortMatchItems(filtered.filter((it) => it.matchTier === "related"));

  const renderMatchCard = (it: MatchListItem, idx: number, isRelated: boolean) => (
    <button
      key={`${it.matchTier}-${it.id}-${idx}`}
      type="button"
      onClick={() => openMatchFromList(it)}
      className={`group flex w-full flex-col gap-1.5 rounded-2xl border p-3 text-left transition touch-manipulation ${
        isRelated
          ? isDark
            ? "border-slate-700/80 bg-slate-900/55 hover:bg-white/10 text-slate-200"
            : "border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-700"
          : t.epRow
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span
              className={`rounded-md px-1.5 py-0.5 ${
                isRelated
                  ? "bg-slate-500/20 text-slate-300"
                  : "bg-sky-500/15 text-sky-400"
              }`}
            >
              #{idx + 1}
            </span>
            {it.dateLabel && (
              <span className={t.sub}>📅 {it.dateLabel}</span>
            )}
            {it.category && (
              <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${t.chip}`}>
                {it.isHomePost ? "📌 " : ""}{it.category}
              </span>
            )}
            {it.event && !it.isHomePost && (
              <span className={`max-w-[190px] truncate rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${
                isDark
                  ? "border-purple-400/35 bg-purple-500/15 text-purple-200"
                  : "border-purple-200 bg-purple-50 text-purple-700"
              }`}>
                📁 {it.event}
              </span>
            )}
            {isRelated && it.matchedNames.length > 0 && (
              <span className={`max-w-[200px] truncate rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${
                isDark
                  ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              }`}>
                ≈ {it.matchedNames.join(", ")}
              </span>
            )}
          </div>
          <h4 className="mt-1 line-clamp-2 text-xs font-black leading-snug sm:text-[13.5px]">
            {it.title}
          </h4>
        </div>
        <span className="mt-1 shrink-0 rounded-lg border border-sky-500/30 bg-sky-500/15 px-2 py-1 text-[10px] font-black text-sky-400 transition group-hover:bg-sky-500 group-hover:text-white">
          দেখুন ›
        </span>
      </div>

      {/* Player's Performance in THIS match */}
      {it.perf && (
        <div className="flex flex-wrap items-center gap-1.5">
          {it.perf.batted && (
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-black ${
                it.perf.runs >= 50
                  ? isDark
                    ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                    : "border-amber-400 bg-amber-50 text-amber-800"
                  : isDark
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                  : "border-emerald-300 bg-emerald-50 text-emerald-700"
              }`}
            >
              🏏{" "}
              {it.perf.inningsScores.length > 1
                ? `${it.perf.runs} রান (${it.perf.inningsScores.join(" & ")})`
                : `${it.perf.runs}${it.perf.notOut ? "*" : ""} রান${it.perf.balls > 0 ? ` (${it.perf.balls} বল)` : ""}`}
            </span>
          )}
          {it.perf.bowled && (
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-black ${
                it.perf.wickets >= 3 || it.perf.hatTrick
                  ? isDark
                    ? "border-purple-400/50 bg-purple-500/20 text-purple-200"
                    : "border-purple-300 bg-purple-50 text-purple-800"
                  : isDark
                  ? "border-sky-400/35 bg-sky-500/15 text-sky-300"
                  : "border-sky-300 bg-sky-50 text-sky-700"
              }`}
            >
              🎯 {it.perf.wickets} উইকেট / {it.perf.runsConceded} রান ({it.perf.overs} Ov)
              {it.perf.hatTrick ? " • 🎩 Hat-trick" : ""}
            </span>
          )}
          {it.perf.isMom && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
              🏆 MOM
            </span>
          )}
          {it.perf.isCpom && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2 py-0.5 text-[10px] font-black text-cyan-300">
              ⭐ CPOM
            </span>
          )}
        </div>
      )}

      {/* Short Score & Result Line */}
      {(it.scores.length > 0 || it.result) && (
        <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-1.5 text-[10.5px] ${isDark ? "border-white/10" : "border-slate-200"}`}>
          {it.scores.length > 0 && (
            <span className={`font-extrabold ${isDark ? "text-slate-200" : "text-slate-700"}`}>
              {it.scores
                .map((s) => `${s.short} ${s.score} (${s.overs})`)
                .join("  vs  ")}
            </span>
          )}
          {it.result && (
            <span className="truncate font-extrabold text-emerald-400">
              🏆 {it.result.replace(/!+$/, "")}
            </span>
          )}
        </div>
      )}
    </button>
  );

  return createPortal(
    <div
      data-fcl-search
      role="dialog"
      aria-modal="true"
      aria-label="ম্যাচ ডিরেক্টরি সার্চ ফলাফল"
      className="fixed inset-0 z-[99999] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4"
      onClick={() => closeSharedMatchList(true)}
    >
      <div
        className={`relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border sm:rounded-[28px] ${t.popupBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Bar */}
        <div className="h-1 w-full shrink-0 bg-gradient-to-r from-emerald-400 via-sky-500 to-indigo-500" />

        {/* Header */}
        <div className="shrink-0 border-b border-white/10 px-5 pb-4 pt-5 sm:px-6">
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => closeSharedMatchList(true)}
            className={`absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition ${
              isDark
                ? "bg-slate-800 text-white hover:bg-rose-500/20 hover:text-rose-300"
                : "bg-slate-100 text-slate-700 hover:bg-rose-100 hover:text-rose-600"
            }`}
          >
            ✕
          </button>

          <div className="flex items-center gap-3 pr-10">
            {bundle.player ? (
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-400/70 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPath(bundle.player.photo || bundle.player.photoUrl)}
                  alt={bundle.player.name}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = PLACEHOLDER;
                  }}
                />
              </div>
            ) : (
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-2xl ${t.icon}`}
              >
                🏟️
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${
                    isDark
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                      : "border-emerald-300 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  🏟️ ম্যাচ ডিরেক্টরি • {bundle.agg.exactMatches}টি সরাসরি ম্যাচ
                </span>
                {bundle.agg.relatedMatches > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${
                      isDark
                        ? "border-amber-400/35 bg-amber-500/15 text-amber-300"
                        : "border-amber-300 bg-amber-50 text-amber-700"
                    }`}
                  >
                    +{bundle.agg.relatedMatches} কাছাকাছি
                  </span>
                )}
                {bundle.player?.nickName && (
                  <span className="text-[11px] font-bold text-sky-400">
                    @{bundle.player.nickName}
                  </span>
                )}
              </div>
              <h3 className="mt-1 truncate text-base font-black sm:text-lg">
                {bundle.player
                  ? `${bundle.player.name} — সব ম্যাচ`
                  : `“${bundle.query}” — সব ম্যাচ`}
              </h3>
              <p className={`mt-0.5 text-[11px] font-semibold ${t.sub}`}>
                আপনি কোন ম্যাচটি দেখতে চান? যেকোনো ম্যাচে ক্লিক করলে সরাসরি ম্যাচ ডিরেক্টরিতে ওপেন হবে।
              </p>
            </div>
          </div>

          {/* Aggregate Performance Bar */}
          {(bundle.agg.battedMatches > 0 || bundle.agg.bowledMatches > 0) && (
            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
                <span className={`block text-[9.5px] font-bold ${t.sub}`}>সরাসরি ম্যাচ</span>
                <span className="text-sm font-black">{bundle.agg.exactMatches}</span>
              </div>
              <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
                <span className={`block text-[9.5px] font-bold ${t.sub}`}>মোট রান (সেরা)</span>
                <span className="text-sm font-black text-amber-400">
                  {bundle.agg.totalRuns}{" "}
                  <small className="text-[10px] opacity-85">
                    ({bundle.agg.bestRuns}
                    {bundle.agg.bestRunsNotOut ? "*" : ""})
                  </small>
                </span>
              </div>
              <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
                <span className={`block text-[9.5px] font-bold ${t.sub}`}>মোট উইকেট (সেরা)</span>
                <span className="text-sm font-black text-sky-400">
                  {bundle.agg.totalWickets}{" "}
                  {bundle.agg.bowledMatches > 0 && (
                    <small className="text-[10px] opacity-85">
                      ({bundle.agg.bestWickets}/{bundle.agg.bestBowlRuns})
                    </small>
                  )}
                </span>
              </div>
              <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
                <span className={`block text-[9.5px] font-bold ${t.sub}`}>৫০+ / MOM</span>
                <span className="text-sm font-black text-emerald-400">
                  {bundle.agg.fifties} / {bundle.agg.moms}
                </span>
              </div>
            </div>
          )}

          {/* Quick Sort & Filter Controls */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {([
              ["newest", "নতুন আগে"],
              ...(bundle.agg.battedMatches > 0 ? [["runs", "🏏 সর্বোচ্চ রান"]] : []),
              ...(bundle.agg.bowledMatches > 0 ? [["wickets", "🎯 সর্বোচ্চ উইকেট"]] : []),
              ["oldest", "পুরনো আগে"],
            ] as [MatchListSortKey, string][]).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  sharedMatchList.sort = k;
                  notifyMatchList();
                }}
                className={`rounded-lg border px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                  sharedMatchList.sort === k
                    ? "border-sky-400 bg-sky-500 text-white shadow-sm"
                    : t.epRow
                }`}
              >
                {lbl}
              </button>
            ))}

            {bundle.items.length > 6 && (
              <input
                type="search"
                value={sharedMatchList.filter}
                onChange={(e) => {
                  sharedMatchList.filter = e.target.value;
                  notifyMatchList();
                }}
                placeholder="লিস্টে খুঁজুন…"
                className={`ml-auto h-7 w-36 rounded-lg border px-2.5 text-[11px] font-semibold outline-none sm:w-44 ${t.input}`}
              />
            )}
          </div>
        </div>

        {/* Scrollable Full Match List (Exact Matches + Separate Related Section) */}
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6"
        >
          {!exactSorted.length && !relatedSorted.length ? (
            <p className={`py-8 text-center text-xs font-semibold ${t.empty}`}>
              এই ফিল্টারে কোনো ম্যাচ পাওয়া যায়নি।
            </p>
          ) : (
            <>
              {/* Part 1: Actual / Exact Matches */}
              <div className="space-y-2">
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    isDark
                      ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                      : "border-emerald-300 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  <span className="text-[11px] font-black">
                    ✅ সরাসরি মিল ({exactSorted.length}টি ম্যাচ)
                  </span>
                  <span className="text-[10px] font-bold opacity-85">
                    {bundle.player ? bundle.player.name : `“${bundle.query}”`}
                  </span>
                </div>

                {exactSorted.length > 0 ? (
                  exactSorted.map((it, idx) => renderMatchCard(it, idx, false))
                ) : (
                  <p className={`rounded-xl border px-3 py-3 text-center text-[11px] font-semibold ${t.detailBox} ${t.empty}`}>
                    সরাসরি নামের সাথে মিলে এমন কোনো ম্যাচ পাওয়া যায়নি — নিচে কাছাকাছি ফলাফল দেখুন।
                  </p>
                )}
              </div>

              {/* Part 2: Nearby / Similar Matches under Separate Heading */}
              {relatedSorted.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isDark
                        ? "border-amber-400/30 bg-amber-500/10 text-amber-200"
                        : "border-amber-300 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <span className="text-[11px] font-black">
                      🔎 কাছাকাছি / সংশ্লিষ্ট ম্যাচ ({relatedSorted.length}টি)
                    </span>
                    <span className="text-[10px] font-semibold opacity-80">
                      নামের আংশিক মিল — চাইলে খুলে দেখতে পারেন
                    </span>
                  </div>

                  {relatedSorted.map((it, idx) => renderMatchCard(it, idx, true))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              const q = bundle.query;
              closeSharedMatchList(true);
              router.push(`/matches?q=${encodeURIComponent(q)}&s=${Date.now()}`);
            }}
            className={`rounded-xl border px-3.5 py-2 text-[11px] font-extrabold transition ${t.linkBtn}`}
          >
            🏟️ ম্যাচ ডিরেক্টরি পেজে যান ↗
          </button>
          <button
            type="button"
            onClick={() => closeSharedMatchList(true)}
            className="rounded-xl bg-slate-800 px-4 py-2 text-[11px] font-extrabold text-white transition hover:bg-slate-700"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

type MemoryListSortKey = "newest" | "author" | "oldest";

interface SharedMemoryListState {
  bundle: MemoryDirectoryBundle | null;
  visible: boolean;
  sort: MemoryListSortKey;
  category: string;
  filter: string;
  scrollTop: number;
  isDark: boolean;
  closeDrawer: (() => void) | null;
}

const sharedMemoryList: SharedMemoryListState = {
  bundle: null,
  visible: false,
  sort: "newest",
  category: "All",
  filter: "",
  scrollTop: 0,
  isDark: true,
  closeDrawer: null,
};

const memoryListListeners = new Set<() => void>();
const memoryListHosts: number[] = [];
let nextMemoryListHostId = 1;
let reopenMemoryListenerBound = false;

function notifyMemoryList() {
  memoryListListeners.forEach((fn) => fn());
}

function bindReopenMemoryListenerOnce() {
  if (reopenMemoryListenerBound || typeof window === "undefined") return;
  reopenMemoryListenerBound = true;
  window.addEventListener("fcl-reopen-search-memory-list", () => {
    if (!sharedMemoryList.bundle) return;
    sharedMemoryList.visible = true;
    notifyMemoryList();
  });
}

function openSharedMemoryList(
  bundle: MemoryDirectoryBundle,
  isDark: boolean,
  closeDrawer?: () => void
) {
  sharedMemoryList.bundle = bundle;
  sharedMemoryList.visible = true;
  sharedMemoryList.sort = "newest";
  sharedMemoryList.category = "All";
  sharedMemoryList.filter = "";
  sharedMemoryList.scrollTop = 0;
  sharedMemoryList.isDark = isDark;
  sharedMemoryList.closeDrawer = closeDrawer ?? null;
  notifyMemoryList();
}

function closeSharedMemoryList(alsoCloseDrawer = true) {
  const drawerCloser = sharedMemoryList.closeDrawer;
  sharedMemoryList.visible = false;
  sharedMemoryList.bundle = null;
  sharedMemoryList.closeDrawer = null;
  try {
    sessionStorage.removeItem("fcl-gs-return-memory-list");
  } catch {
    /* ignore storage restrictions */
  }
  notifyMemoryList();
  if (alsoCloseDrawer && drawerCloser) {
    drawerCloser();
  }
}

export function SearchMemoryListHost({ isDark: fallbackDark = true }: { isDark?: boolean }) {
  const router = useRouter();
  const hostIdRef = useRef<number>(0);
  if (hostIdRef.current === 0) {
    hostIdRef.current = nextMemoryListHostId++;
  }
  const [mounted, setMounted] = useState(false);
  const [, forceUpdate] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    bindReopenMemoryListenerOnce();
    const id = hostIdRef.current;
    if (!memoryListHosts.includes(id)) memoryListHosts.push(id);
    const onChange = () => forceUpdate((v) => v + 1);
    memoryListListeners.add(onChange);
    onChange();
    return () => {
      memoryListListeners.delete(onChange);
      const idx = memoryListHosts.indexOf(id);
      if (idx !== -1) memoryListHosts.splice(idx, 1);
      if (memoryListHosts.length > 0 && sharedMemoryList.visible) {
        notifyMemoryList();
      }
    };
  }, []);

  const isActiveHost = mounted && memoryListHosts[0] === hostIdRef.current;
  const bundle = sharedMemoryList.bundle;
  const visible = sharedMemoryList.visible;

  useEffect(() => {
    if (!isActiveHost || !visible) return;
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = sharedMemoryList.scrollTop;
      }
    });
  }, [isActiveHost, visible, bundle]);

  useEffect(() => {
    if (!isActiveHost || !visible) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSharedMemoryList(true);
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [isActiveHost, visible]);

  const openMemoryFromList = useCallback(
    (item: MemoryListItem) => {
      if (scrollRef.current) {
        sharedMemoryList.scrollTop = scrollRef.current.scrollTop;
      }
      const drawerCloser = sharedMemoryList.closeDrawer;
      sharedMemoryList.visible = false;
      sharedMemoryList.closeDrawer = null;
      notifyMemoryList();

      if (drawerCloser) {
        drawerCloser();
      }

      try {
        sessionStorage.setItem("fcl-gs-return-memory-list", "1");
      } catch {
        /* ignore storage restrictions */
      }

      const targetUrl = `/memories?memory=${encodeURIComponent(String(item.memoryId))}&fromSearch=1&s=${Date.now()}`;
      const alreadyOnMemories =
        typeof window !== "undefined" && window.location.pathname === "/memories";

      if (alreadyOnMemories) {
        window.dispatchEvent(
          new CustomEvent("fcl-open-memory", {
            detail: { memoryId: item.memoryId, fromSearch: true },
          })
        );
      } else {
        router.push(targetUrl);
      }
    },
    [router]
  );

  if (!isActiveHost || !bundle || !visible) return null;

  const isDark = sharedMemoryList.isDark ?? fallbackDark;
  const t = isDark
    ? {
        input: "bg-slate-900 border-slate-600 !text-white placeholder:text-slate-400 focus:border-amber-400",
        sub: "!text-slate-400",
        chip: "bg-amber-500/15 !text-amber-300 border-amber-500/30",
        icon: "bg-slate-800 border-slate-700",
        empty: "!text-slate-400",
        popupBg: "bg-[#0f172a] border-slate-700 text-white shadow-2xl",
        detailBox: "border-white/10 bg-white/5",
        linkBtn: "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30",
        epRow: "border-white/10 bg-white/5 hover:bg-white/10 text-slate-100",
      }
    : {
        input: "bg-slate-50 border-slate-300 !text-slate-900 placeholder:text-slate-500 focus:border-amber-600",
        sub: "!text-slate-500",
        chip: "bg-amber-50 !text-amber-700 border-amber-200",
        icon: "bg-slate-100 border-slate-200",
        empty: "!text-slate-500",
        popupBg: "bg-white border-slate-200 text-slate-900 shadow-2xl",
        detailBox: "border-slate-200 bg-slate-50",
        linkBtn: "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
        epRow: "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800",
      };

  const categoryEntries = Object.entries(bundle.agg.categoryCounts).sort((a, b) => b[1] - a[1]);

  const qf = norm(sharedMemoryList.filter);
  const filtered = bundle.items.filter((it) => {
    if (sharedMemoryList.category !== "All" && it.category !== sharedMemoryList.category) {
      return false;
    }
    if (!qf) return true;
    return (
      norm(it.title).includes(qf) ||
      norm(it.author).includes(qf) ||
      norm(it.category).includes(qf) ||
      norm(it.excerpt).includes(qf) ||
      norm(it.dateLabel).includes(qf)
    );
  });

  const sortMemoryItems = (list: MemoryListItem[]) =>
    [...list].sort((a, b) => {
      if (sharedMemoryList.sort === "oldest") return a.dateTs - b.dateTs;
      if (sharedMemoryList.sort === "author") {
        const ra = a.matchRole === "author" ? 2 : a.matchRole === "title" ? 1 : 0;
        const rb = b.matchRole === "author" ? 2 : b.matchRole === "title" ? 1 : 0;
        return rb - ra || b.dateTs - a.dateTs;
      }
      return b.dateTs - a.dateTs;
    });

  const exactMemSorted = sortMemoryItems(filtered.filter((it) => it.matchTier === "exact"));
  const relatedMemSorted = sortMemoryItems(filtered.filter((it) => it.matchTier === "related"));

  const renderMemoryCard = (it: MemoryListItem, idx: number, isRelated: boolean) => (
    <button
      key={`${it.matchTier}-${it.memoryId}-${idx}`}
      type="button"
      onClick={() => openMemoryFromList(it)}
      className={`group flex w-full flex-col gap-1.5 rounded-2xl border p-3 text-left transition touch-manipulation ${
        isRelated
          ? isDark
            ? "border-slate-700/80 bg-slate-900/55 hover:bg-white/10 text-slate-200"
            : "border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-700"
          : t.epRow
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span
              className={`rounded-md px-1.5 py-0.5 ${
                isRelated
                  ? "bg-slate-500/20 text-slate-300"
                  : "bg-amber-500/15 text-amber-400"
              }`}
            >
              #{idx + 1}
            </span>
            <span
              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${memoryCategoryToneClass(
                it.category,
                isDark
              )}`}
            >
              {it.isSeries ? "📚 " : "📖 "}
              {it.category.replace(/\s*\([^)]*\)\s*/g, "").trim()}
            </span>
            {it.matchRole === "author" && !isRelated && (
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[9px] font-black ${
                  isDark
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                    : "border-emerald-300 bg-emerald-50 text-emerald-700"
                }`}
              >
                ✍️ লেখক
              </span>
            )}
            {isRelated && it.matchedHint && (
              <span
                className={`max-w-[190px] truncate rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${
                  isDark
                    ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                    : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                ≈ {it.matchedHint}
              </span>
            )}
            {it.dateLabel && <span className={t.sub}>📅 {it.dateLabel}</span>}
          </div>
          <h4 className="mt-1 line-clamp-2 text-xs font-black leading-snug sm:text-[13.5px]">
            {it.title}
          </h4>
        </div>
        <span className="mt-1 shrink-0 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2 py-1 text-[10px] font-black text-amber-400 transition group-hover:bg-amber-500 group-hover:text-slate-950">
          পড়ুন ›
        </span>
      </div>

      <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] font-bold ${t.sub}`}>
        <span>✦ {it.author}</span>
        {it.matchRole === "content" && (
          <span className="text-[9.5px] opacity-80">• লেখার ভেতরে উল্লেখ আছে</span>
        )}
      </div>

      {it.excerpt && (
        <p className={`line-clamp-2 text-[11px] leading-relaxed ${isDark ? "text-slate-300" : "text-slate-600"}`}>
          {it.excerpt}
        </p>
      )}
    </button>
  );

  return createPortal(
    <div
      data-fcl-search
      role="dialog"
      aria-modal="true"
      aria-label="স্মৃতি ও সাহিত্য সার্চ ফলাফল"
      className="fixed inset-0 z-[99999] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm animate-in fade-in duration-200 sm:items-center sm:p-4"
      onClick={() => closeSharedMemoryList(true)}
    >
      <div
        className={`relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border sm:rounded-[28px] ${t.popupBg}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Bar */}
        <div className="h-1 w-full shrink-0 bg-gradient-to-r from-amber-400 via-purple-500 to-emerald-400" />

        {/* Header */}
        <div className="shrink-0 border-b border-white/10 px-5 pb-4 pt-5 sm:px-6">
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => closeSharedMemoryList(true)}
            className={`absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition ${
              isDark
                ? "bg-slate-800 text-white hover:bg-rose-500/20 hover:text-rose-300"
                : "bg-slate-100 text-slate-700 hover:bg-rose-100 hover:text-rose-600"
            }`}
          >
            ✕
          </button>

          <div className="flex items-center gap-3 pr-10">
            {bundle.player ? (
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400/70 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPath(bundle.player.photo || bundle.player.photoUrl)}
                  alt={bundle.player.name}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = PLACEHOLDER;
                  }}
                />
              </div>
            ) : (
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-2xl ${t.icon}`}
              >
                🎞️
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${
                    isDark
                      ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
                      : "border-amber-300 bg-amber-50 text-amber-700"
                  }`}
                >
                  🎞️ স্মৃতি ও সাহিত্য • {bundle.agg.exactItems}টি সরাসরি লেখা
                </span>
                {bundle.agg.relatedItems > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${
                      isDark
                        ? "border-slate-500/40 bg-slate-700/40 text-slate-200"
                        : "border-slate-300 bg-slate-100 text-slate-700"
                    }`}
                  >
                    +{bundle.agg.relatedItems} কাছাকাছি
                  </span>
                )}
                {bundle.player?.nickName && (
                  <span className="text-[11px] font-bold text-amber-400">
                    @{bundle.player.nickName}
                  </span>
                )}
              </div>
              <h3 className="mt-1 truncate text-base font-black sm:text-lg">
                {bundle.player
                  ? `${bundle.player.name} — স্মৃতি ও সাহিত্য`
                  : `“${bundle.query}” — স্মৃতি ও সাহিত্য`}
              </h3>
              <p className={`mt-0.5 text-[11px] font-semibold ${t.sub}`}>
                কোন লেখাটি পড়তে চান? ক্লিক করলে সরাসরি স্মৃতির বইয়ে ওপেন হবে।
              </p>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="mt-3.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
            <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
              <span className={`block text-[9.5px] font-bold ${t.sub}`}>সরাসরি লেখা</span>
              <span className="text-sm font-black">{bundle.agg.exactItems}</span>
            </div>
            <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
              <span className={`block text-[9.5px] font-bold ${t.sub}`}>লেখক হিসেবে</span>
              <span className="text-sm font-black text-amber-400">{bundle.agg.authoredCount}</span>
            </div>
            <div className={`rounded-xl border px-3 py-2 ${t.detailBox}`}>
              <span className={`block text-[9.5px] font-bold ${t.sub}`}>স্মৃতি / গল্প</span>
              <span className="text-sm font-black text-emerald-400">{bundle.agg.regularCount}</span>
            </div>
            <div className={`hidden rounded-xl border px-3 py-2 sm:block ${t.detailBox}`}>
              <span className={`block text-[9.5px] font-bold ${t.sub}`}>সিরিজ পর্ব</span>
              <span className="text-sm font-black text-purple-400">{bundle.agg.seriesEpisodesCount}</span>
            </div>
          </div>

          {/* Category Filter Chips (when multiple categories exist) */}
          {categoryEntries.length > 1 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sharedMemoryList.category = "All";
                  notifyMemoryList();
                }}
                className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold transition ${
                  sharedMemoryList.category === "All"
                    ? "border-amber-400 bg-amber-500 text-slate-950 shadow-sm"
                    : t.epRow
                }`}
              >
                সব ({bundle.agg.totalItems})
              </button>
              {categoryEntries.map(([cat, cnt]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    sharedMemoryList.category = cat;
                    notifyMemoryList();
                  }}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold transition ${
                    sharedMemoryList.category === cat
                      ? "border-amber-400 bg-amber-500 text-slate-950 shadow-sm"
                      : t.epRow
                  }`}
                >
                  {cat.replace(/\s*\([^)]*\)\s*/g, "").trim()} ({cnt})
                </button>
              ))}
            </div>
          )}

          {/* Sort & Search Controls */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {([
              ["newest", "নতুন আগে"],
              ...(bundle.agg.authoredCount > 0 ? [["author", "✍️ লেখক আগে"]] : []),
              ["oldest", "পুরনো আগে"],
            ] as [MemoryListSortKey, string][]).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  sharedMemoryList.sort = k;
                  notifyMemoryList();
                }}
                className={`rounded-lg border px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                  sharedMemoryList.sort === k
                    ? "border-purple-400 bg-purple-600 text-white shadow-sm"
                    : t.epRow
                }`}
              >
                {lbl}
              </button>
            ))}

            {bundle.items.length > 6 && (
              <input
                type="search"
                value={sharedMemoryList.filter}
                onChange={(e) => {
                  sharedMemoryList.filter = e.target.value;
                  notifyMemoryList();
                }}
                placeholder="লিস্টে খুঁজুন…"
                className={`ml-auto h-7 w-36 rounded-lg border px-2.5 text-[11px] font-semibold outline-none sm:w-44 ${t.input}`}
              />
            )}
          </div>
        </div>

        {/* Scrollable Full Memories List (Exact Matches + Separate Related Section) */}
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6"
        >
          {!exactMemSorted.length && !relatedMemSorted.length ? (
            <p className={`py-8 text-center text-xs font-semibold ${t.empty}`}>
              এই ফিল্টারে কোনো লেখা পাওয়া যায়নি।
            </p>
          ) : (
            <>
              {/* Part 1: Actual / Exact Memories */}
              <div className="space-y-2">
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    isDark
                      ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                      : "border-emerald-300 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  <span className="text-[11px] font-black">
                    ✅ সরাসরি মিল ({exactMemSorted.length}টি লেখা)
                  </span>
                  <span className="text-[10px] font-bold opacity-85">
                    {bundle.player ? bundle.player.name : `“${bundle.query}”`}
                  </span>
                </div>

                {exactMemSorted.length > 0 ? (
                  exactMemSorted.map((it, idx) => renderMemoryCard(it, idx, false))
                ) : (
                  <p className={`rounded-xl border px-3 py-3 text-center text-[11px] font-semibold ${t.detailBox} ${t.empty}`}>
                    সরাসরি নামের সাথে মিলে এমন কোনো লেখা পাওয়া যায়নি — নিচে কাছাকাছি ফলাফল দেখুন।
                  </p>
                )}
              </div>

              {/* Part 2: Nearby / Similar Memories under Separate Heading */}
              {relatedMemSorted.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isDark
                        ? "border-amber-400/30 bg-amber-500/10 text-amber-200"
                        : "border-amber-300 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <span className="text-[11px] font-black">
                      🔎 কাছাকাছি / সংশ্লিষ্ট লেখা ({relatedMemSorted.length}টি)
                    </span>
                    <span className="text-[10px] font-semibold opacity-80">
                      নামের আংশিক মিল — চাইলে খুলে পড়তে পারেন
                    </span>
                  </div>

                  {relatedMemSorted.map((it, idx) => renderMemoryCard(it, idx, true))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              const q = bundle.query;
              closeSharedMemoryList(true);
              router.push(`/memories?q=${encodeURIComponent(q)}&s=${Date.now()}`);
            }}
            className={`rounded-xl border px-3.5 py-2 text-[11px] font-extrabold transition ${t.linkBtn}`}
          >
            🎞️ মেমোরি পেজে যান ↗
          </button>
          <button
            type="button"
            onClick={() => closeSharedMemoryList(true)}
            className="rounded-xl bg-slate-800 px-4 py-2 text-[11px] font-extrabold text-white transition hover:bg-slate-700"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}


/* =========================================================
   FCL OFFICIAL PLAYER IDENTITY CARD — HD PNG EXPORTER (2x)
   ========================================================= */
async function downloadPlayerIdentityCardPng(player: any, resolvedPhotoUrl: string) {
  const W = 840;
  const H = 1100;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const loadImg = (url: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });

  const [avatarImg, logoImg] = await Promise.all([
    loadImg(resolvedPhotoUrl),
    loadImg("/fcl-logo.png"),
  ]);

  const drawCutRect = (x: number, y: number, w: number, h: number, c: number) => {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  };

  // Background gradient (cyber-stadium dark)
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#050b18");
  bg.addColorStop(0.5, "#0b1833");
  bg.addColorStop(1, "#040915");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Radial stadium spotlights
  const g1 = ctx.createRadialGradient(W * 0.5, 190, 20, W * 0.5, 190, 380);
  g1.addColorStop(0, "rgba(56, 189, 248, 0.28)");
  g1.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.85, H * 0.88, 10, W * 0.85, H * 0.88, 340);
  g2.addColorStop(0, "rgba(251, 191, 36, 0.20)");
  g2.addColorStop(1, "rgba(251, 191, 36, 0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Tactical cyber grid
  ctx.strokeStyle = "rgba(56, 189, 248, 0.07)";
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= W; gx += 42) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += 42) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  // Outer chamfered neon border
  const borderGrad = ctx.createLinearGradient(0, 0, W, H);
  borderGrad.addColorStop(0, "#38bdf8");
  borderGrad.addColorStop(0.5, "#fbbf24");
  borderGrad.addColorStop(1, "#38bdf8");
  drawCutRect(22, 22, W - 44, H - 44, 30);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Top Header Strip
  drawCutRect(44, 44, W - 88, 76, 16);
  ctx.fillStyle = "rgba(15, 29, 58, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (logoImg) {
    ctx.drawImage(logoImg, 66, 56, 52, 52);
  }
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 22px 'Chakra Petch', 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("FCL OFFICIAL PLAYER ID", 132, 82);
  ctx.fillStyle = "#38bdf8";
  ctx.font = "700 14px 'Chakra Petch', 'Segoe UI', sans-serif";
  ctx.fillText("FACEBOOK CRICKET LEAGUE · EST. 2013", 132, 105);

  const playerCode = `FCL-${String(player.id ?? 1).padStart(3, "0")}`;
  drawCutRect(W - 196, 60, 132, 44, 10);
  ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#fde047";
  ctx.font = "900 20px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(playerCode, W - 130, 89);

  // Avatar frame
  const avSize = 232;
  const avX = (W - avSize) / 2;
  const avY = 158;
  ctx.save();
  drawCutRect(avX - 6, avY - 6, avSize + 12, avSize + 12, 28);
  ctx.fillStyle = borderGrad;
  ctx.fill();
  drawCutRect(avX, avY, avSize, avSize, 24);
  ctx.clip();
  ctx.fillStyle = "#0a162e";
  ctx.fillRect(avX, avY, avSize, avSize);
  if (avatarImg) {
    const scale = Math.max(avSize / avatarImg.width, avSize / avatarImg.height);
    const dw = avatarImg.width * scale;
    const dh = avatarImg.height * scale;
    ctx.drawImage(avatarImg, avX + (avSize - dw) / 2, avY + (avSize - dh) / 2, dw, dh);
  }
  ctx.restore();

  // Name & Handle
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 44px 'Hind Siliguri', 'Segoe UI', sans-serif";
  ctx.fillText(String(player.name || "FCL Player"), W / 2, 452, W - 110);

  const handle = player.nickName
    ? `@${player.nickName}`
    : `@${String(player.name || "player").toLowerCase().replace(/\s+/g, "")}`;
  ctx.fillStyle = "#38bdf8";
  ctx.font = "800 24px 'Chakra Petch', 'Segoe UI', sans-serif";
  ctx.fillText(handle, W / 2, 490);

  // Role Pill
  const roleText = String(player.role || "VIP All-Rounder").toUpperCase();
  ctx.font = "900 20px 'Chakra Petch', 'Segoe UI', sans-serif";
  const roleW = Math.min(W - 140, Math.max(240, ctx.measureText(roleText).width + 64));
  drawCutRect((W - roleW) / 2, 514, roleW, 46, 12);
  ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fde047";
  ctx.fillText(roleText, W / 2, 544);

  // 4 Core Tactical Stat Tiles (2x2)
  const statTiles = [
    { label: "MATCHES", val: String(player.matches ?? 0), accent: "#38bdf8" },
    { label: "TOTAL RUNS", val: String(player.runs ?? 0), accent: "#fbbf24" },
    { label: "TOTAL WICKETS", val: String(player.wickets ?? 0), accent: "#34d399" },
    {
      label: "BAT / BOWL AVG",
      val: `${player.runAvg ?? "0.00"} / ${player.wkAvg ?? "0.00"}`,
      accent: "#a78bfa",
    },
  ];
  const tileW = 356;
  const tileH = 112;
  const startX = 56;
  const startY = 594;
  statTiles.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = startX + col * (tileW + 16);
    const ty = startY + row * (tileH + 16);
    drawCutRect(tx, ty, tileW, tileH, 16);
    ctx.fillStyle = "rgba(15, 29, 58, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top accent bar
    ctx.fillStyle = st.accent;
    ctx.fillRect(tx + 18, ty, 76, 4);

    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 15px 'Chakra Petch', 'Segoe UI', sans-serif";
    ctx.fillText(st.label, tx + 24, ty + 38);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 36px 'Chakra Petch', 'Segoe UI', sans-serif";
    ctx.fillText(st.val, tx + 24, ty + 88, tileW - 44);
  });

  // Honors & Identity Meta Strip
  const honorsY = 856;
  drawCutRect(56, honorsY, W - 112, 92, 16);
  ctx.fillStyle = "rgba(8, 20, 44, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.30)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const honors = [
    { k: "CHAMPION", v: `${player.champion ?? 0}x` },
    { k: "MOM AWARDS", v: `${player.mom ?? 0}` },
    { k: "TOURNAMENTS", v: `${player.totalTournament ?? 0}` },
    { k: "DEBUT", v: player.debutYear && player.debutYear !== "—" ? String(player.debutYear) : "FCL" },
  ];
  const hColW = (W - 112) / 4;
  honors.forEach((h, i) => {
    const cx = 56 + hColW * i + hColW / 2;
    ctx.textAlign = "center";
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "800 13px 'Chakra Petch', 'Segoe UI', sans-serif";
    ctx.fillText(h.k, cx, honorsY + 34);
    ctx.fillStyle = "#fde047";
    ctx.font = "900 24px 'Chakra Petch', 'Segoe UI', sans-serif";
    ctx.fillText(h.v, cx, honorsY + 70, hColW - 16);
  });

  // Footer Official Verification Bar
  ctx.textAlign = "center";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "800 16px 'Chakra Petch', 'Segoe UI', sans-serif";
  ctx.fillText("VERIFIED FCL DIGITAL ARCHIVE MEMBER  ·  FCLBD.VERCEL.APP", W / 2, H - 62);

  // Trigger download
  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG export failed");
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  const safeName = (player.nickName || player.name || "player")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-");
  link.download = `fcl-id-card-${safeName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(blobUrl);
}

export default function GlobalSearch({
  isDark,
  autoFocus = false,
  hotkey = false,
  onNavigate,
  className = "",
}: {
  isDark: boolean;
  autoFocus?: boolean;
  hotkey?: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);

  const [popupPlayer, setPopupPlayer] = useState<any | null>(null);
  const [fullModalPlayer, setFullModalPlayer] = useState<any | null>(null);

  const [detailEntry, setDetailEntry] = useState<Entry | null>(null);
  const [mounted, setMounted] = useState(false);
  const popupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locateTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (popupTimer.current) clearTimeout(popupTimer.current);
      if (locateTimer.current) clearInterval(locateTimer.current);
    };
  }, []);

  const ensureLoaded = useCallback(() => {
    if (entries.length > 0) return;
    setLoading(true);
    loadIndex().then((list) => {
      setEntries(list);
      setLoading(false);
    });
  }, [entries.length]);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
      ensureLoaded();
    }
  }, [autoFocus, ensureLoaded]);

  useEffect(() => {
    if (!hotkey) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        /INPUT|TEXTAREA|SELECT/.test(target?.tagName ?? "");
      if (typing) return;
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);

  useEffect(() => {
    const onDown = (event: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, []);

  useEffect(() => {
    if (!detailEntry && !popupPlayer) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || fullModalPlayer) return;
      if (detailEntry) setDetailEntry(null);
      else if (popupPlayer) setPopupPlayer(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [detailEntry, popupPlayer, fullModalPlayer]);

  const hits = useMemo(() => runSearch(entries, query), [entries, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  const seriesEpisodes = useMemo(() => {
    if (!detailEntry?.seriesName) return [];
    return entries
      .filter((e) => e.seriesName === detailEntry.seriesName)
      .sort((a, b) => (a.epNo ?? 0) - (b.epNo ?? 0));
  }, [entries, detailEntry]);

  const withStamp = (href: string) => {
    const sep = href.includes("?") ? "&" : "?";
    return `${href}${sep}s=${Date.now()}`;
  };

  const poll = useCallback((step: () => boolean, maxTries = 25) => {
    if (locateTimer.current) clearInterval(locateTimer.current);
    let tries = 0;
    locateTimer.current = setInterval(() => {
      tries++;
      let done = false;
      try {
        done = step();
      } catch {
        done = true;
      }
      if ((done || tries >= maxTries) && locateTimer.current) {
        clearInterval(locateTimer.current);
        locateTimer.current = null;
      }
    }, 400);
  }, []);

  const startLocate = useCallback(
    (entry: Entry) => {
      const full = norm(entry.locate);
      const short = full.split(" ").slice(0, 3).join(" ");
      const keys = short && short !== full ? [full, short] : [full];

      poll(() => {
        const el = findNodeByText(keys);
        if (!el) return false;

        const target = findClickable(el);
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        highlight(target);
        setTimeout(() => target.click(), 600);
        return true;
      });
    },
    [poll]
  );

  const go = useCallback(
    (entry: Entry) => {
      if (entry.matchBundle) {
        setOpen(false);
        setQuery("");
        inputRef.current?.blur();
        if (popupTimer.current) clearTimeout(popupTimer.current);
        setDetailEntry(null);
        // Do NOT call onNavigate?.() here (that would unmount the mobile search drawer before the popup opens).
        // Instead store onNavigate so the drawer closes cleanly when picking a match or closing the popup.
        openSharedMatchList(entry.matchBundle, isDark, onNavigate);
        return;
      }

      if (entry.memoryBundle) {
        setOpen(false);
        setQuery("");
        inputRef.current?.blur();
        if (popupTimer.current) clearTimeout(popupTimer.current);
        setDetailEntry(null);
        openSharedMemoryList(entry.memoryBundle, isDark, onNavigate);
        return;
      }

      const url = entry.kind === "page" ? entry.href : withStamp(entry.href);

      setOpen(false);
      setQuery("");
      inputRef.current?.blur();
      onNavigate?.();

      if (popupTimer.current) clearTimeout(popupTimer.current);
      if (locateTimer.current) clearInterval(locateTimer.current);
      setDetailEntry(null);

      router.push(url);

      // thriller / extra পেইজ নিজেই মোডাল খুলে দেয়, তাই এখানে আলাদা পপআপ লাগবে না
      const showDetailPopup =
        entry.kind !== "page" &&
        entry.kind !== "player" &&
        entry.kind !== "news" &&
        !DIRECT_OPEN_KINDS.includes(entry.kind);

      if (showDetailPopup) {
        popupTimer.current = setTimeout(() => {
          setDetailEntry(entry);
        }, POPUP_DELAY_MS);
      }
    },
    [router, onNavigate, isDark]
  );

  // Navigate to the destination's own search, without opening a second modal.
  const openPlayerSearch = (entry: Entry, page: "records" | "rankings") => {
    go({ ...entry, href: `/${page}?player=${encodeURIComponent(entry.title)}` });
  };

  const openOriginal = useCallback(
    (entry: Entry) => {
      if (popupTimer.current) clearTimeout(popupTimer.current);
      if (locateTimer.current) clearInterval(locateTimer.current);
      setDetailEntry(null);

      if (needsLocate(entry)) {
        const path = entry.href.split("?")[0];
        const alreadyThere =
          typeof window !== "undefined" && window.location.pathname === path;
        if (!alreadyThere) router.push(withStamp(entry.href));
        startLocate(entry);
      } else {
        router.push(withStamp(entry.href));
      }
    },
    [router, startLocate]
  );

  const openCategory = useCallback(
    (entry: Entry, pageOnly = false) => {
      if (popupTimer.current) clearTimeout(popupTimer.current);
      if (locateTimer.current) clearInterval(locateTimer.current);
      setDetailEntry(null);

      if (entry.kind === "story") {
        const cat = pageOnly || !entry.category ? "All" : entry.category;
        router.push(withStamp(`/memories?category=${encodeURIComponent(cat)}`));
        return;
      }

      const page = KIND_PAGE[entry.kind];
      const alreadyThere =
        typeof window !== "undefined" && window.location.pathname === page.href;

      if (!alreadyThere) router.push(withStamp(page.href));

      if (pageOnly || !entry.category) {
        if (alreadyThere) window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      poll(() => {
        const tab = findTab(entry.category!);
        if (!tab) return false;
        tab.scrollIntoView({ behavior: "smooth", block: "center" });
        tab.click();
        return true;
      });
    },
    [router, poll]
  );

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!hits.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % hits.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i - 1 + hits.length) % hits.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(hits[active].entry);
    }
  };

  const showPanel = open && (query.trim().length >= 2 || loading);

  const t = isDark
    ? {
        input:
          "bg-[#0a1224] border-0 !text-[#f1f5f9] placeholder:text-[#7f95b8]",
        panel: "bg-[#0f172a] border-slate-700",
        row: "hover:bg-white/10",
        rowActive: "bg-white/10",
        title: "!text-white",
        sub: "!text-slate-400",
        chip: "bg-sky-500/15 !text-sky-300 border-sky-500/30",
        icon: "bg-slate-800 border-slate-700",
        kbd: "border-slate-600 !text-slate-400",
        empty: "!text-slate-400",
        cardBtn: "bg-sky-500/20 text-sky-300 border-sky-500/40 hover:bg-sky-500 hover:text-white",
        popupBg: "bg-[#0f172a] border-slate-700 text-white shadow-2xl",
        detailBody: "text-slate-200",
        detailBox: "border-white/10 bg-white/5",
        link: "text-sky-300 hover:text-sky-200",
        linkBtn: "border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30",
        epRow: "border-white/10 bg-white/5 hover:bg-white/10 text-slate-100",
        epActive: "border-sky-400 bg-sky-500/20 text-white",
      }
    : {
        input:
          "bg-[#f6f9fd] border-0 !text-[#0c1322] placeholder:text-[#64748b]",
        panel: "bg-white border-slate-200",
        row: "hover:bg-slate-100",
        rowActive: "bg-slate-100",
        title: "!text-slate-900",
        sub: "!text-slate-500",
        chip: "bg-blue-50 !text-blue-700 border-blue-200",
        icon: "bg-slate-100 border-slate-200",
        kbd: "border-slate-300 !text-slate-500",
        empty: "!text-slate-500",
        cardBtn: "bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-600 hover:text-white",
        popupBg: "bg-white border-slate-200 text-slate-900 shadow-2xl",
        detailBody: "text-slate-700",
        detailBox: "border-slate-200 bg-slate-50",
        link: "text-blue-600 hover:text-blue-800",
        linkBtn: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",
        epRow: "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800",
        epActive: "border-blue-500 bg-blue-50 text-blue-900",
      };

  return (
    <div
      ref={wrapRef}
      data-fcl-search
      className={`relative w-full ${className}`}
    >
      <div
        className="fcl-cut-search-shell relative"
        style={{
          background: showPanel
            ? "linear-gradient(135deg, #f59e0b, #3b82f6)"
            : isDark
            ? "linear-gradient(135deg, rgba(59, 130, 246, 0.45), rgba(30, 58, 110, 0.65))"
            : "linear-gradient(135deg, rgba(29, 91, 214, 0.35), rgba(148, 163, 184, 0.6))",
        }}
      >
        <div className="fcl-cut-search-inner relative">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
              showPanel
                ? isDark
                  ? "text-amber-400"
                  : "text-blue-700"
                : isDark
                ? "text-[#7fa0d1]"
                : "text-slate-500"
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.8-3.8" />
            </svg>
          </span>

          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={showPanel}
            aria-controls="fcl-global-search-list"
            aria-label="FCL সার্চ"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onFocus={() => {
              setOpen(true);
              ensureLoaded();
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
              ensureLoaded();
            }}
            onKeyDown={onKeyDown}
            placeholder="ম্যাচ, প্লেয়ার, গল্প খুঁজুন…"
            className={`h-[33px] w-full pl-9 pr-9 text-xs font-semibold outline-none transition-colors [&::-webkit-search-cancel-button]:hidden ${t.input}`}
          />

          {query ? (
            <button
              type="button"
              aria-label="সার্চ মুছুন"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className={`absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center ${t.sub} hover:opacity-100`}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          ) : (
            hotkey && (
              <kbd
                className={`pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 border px-1.5 py-0.5 font-mono text-[10px] font-bold xl:block ${
                  isDark
                    ? "border-[#2a3f66] bg-[#111d36] !text-[#8aa7d4]"
                    : "border-slate-300 bg-white !text-slate-600"
                }`}
              >
                /
              </kbd>
            )
          )}
        </div>
      </div>

      {showPanel && (
        <div
          id="fcl-global-search-list"
          role="listbox"
          style={
            isDark
              ? {
                  clipPath:
                    "polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)",
                  background:
                    "linear-gradient(165deg, rgba(7,14,30,0.98) 0%, rgba(11,22,46,0.98) 55%, rgba(5,10,22,0.99) 100%)",
                  boxShadow:
                    "0 26px 70px rgba(0,0,0,0.82), 0 0 28px rgba(56,189,248,0.18), inset 0 1px 0 rgba(56,189,248,0.28)",
                }
              : {
                  clipPath:
                    "polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)",
                }
          }
          className={`absolute right-0 z-[10000] mt-2 max-h-[68vh] w-full overflow-y-auto border p-2 xl:w-[440px] ${
            isDark
              ? "border-sky-400/35 text-slate-100"
              : "border-slate-300 bg-white/95 text-slate-900 shadow-2xl backdrop-blur-md"
          }`}
        >
          {/* Arena Tactical Search Header */}
          <div
            className={`mb-2 flex items-center justify-between border-b px-2 pb-1.5 text-[10px] font-black uppercase tracking-[0.14em] ${
              isDark ? "border-sky-400/20 text-sky-300" : "border-slate-200 text-sky-700"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
              FCL ARENA SEARCH
            </span>
            <span className={isDark ? "text-amber-300" : "text-amber-700"}>
              {loading && entries.length === 0 ? "LOADING..." : `${hits.length} RESULTS`}
            </span>
          </div>

          {loading && entries.length === 0 ? (
            <p className={`px-3 py-6 text-center text-xs font-bold ${t.empty}`}>
              ডাটা লোড হচ্ছে…
            </p>
          ) : hits.length === 0 ? (
            <p className={`px-3 py-6 text-center text-xs font-bold ${t.empty}`}>
              “{query.trim()}” নামে কিছু পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।
            </p>
          ) : (
            <div className="space-y-1.5">
              {hits.map(({ entry }, index) => {
                const isPlayer = entry.kind === "player";
                const isActive = index === active;
                const accentBorder = entry.matchBundle
                  ? "border-l-emerald-400"
                  : entry.memoryBundle
                  ? "border-l-amber-400"
                  : isPlayer
                  ? "border-l-sky-400"
                  : "border-l-violet-400";

                return (
                  <div
                    key={entry.key}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActive(index)}
                    onClick={entry.matchBundle || entry.memoryBundle ? () => go(entry) : undefined}
                    className={`group flex w-full flex-col gap-2 rounded-xl border border-l-[3px] px-2.5 py-2 text-left transition-all touch-manipulation ${accentBorder} ${
                      entry.matchBundle || entry.memoryBundle ? "cursor-pointer" : ""
                    } ${
                      isDark
                        ? isActive
                          ? "border-sky-400/50 bg-gradient-to-r from-sky-500/15 via-[#102142] to-[#0a1630] shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
                          : "border-white/10 bg-[#0b162d]/85 hover:border-sky-400/35"
                        : isActive
                        ? "border-sky-400 bg-sky-50/90 shadow-sm"
                        : "border-slate-200 bg-slate-50/80 hover:border-sky-300"
                    }`}
                  >
                    <div className="flex w-full items-center gap-2.5">
                      <div
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5"
                        onClick={entry.matchBundle || entry.memoryBundle ? undefined : () => go(entry)}
                      >
                        <span
                          style={{
                            clipPath:
                              "polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px)",
                          }}
                          className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border text-base ${
                            isPlayer
                              ? "border-sky-400/60 bg-[#0a1936] shadow-[0_0_12px_rgba(56,189,248,0.22)]"
                              : isDark
                              ? "border-white/15 bg-slate-900"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          {entry.photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={entry.photo}
                              alt=""
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = PLACEHOLDER;
                              }}
                            />
                          ) : (
                            entry.icon
                          )}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span
                            className={`block truncate text-[13px] font-black tracking-tight ${
                              isDark ? "text-white" : "text-slate-900"
                            }`}
                          >
                            {entry.title}
                          </span>
                          {entry.sub && (
                            <span
                              className={`mt-0.5 block truncate text-[10.5px] font-semibold ${
                                isDark ? "text-sky-200/75" : "text-slate-500"
                              }`}
                            >
                              {entry.sub}
                            </span>
                          )}
                        </span>
                      </div>

                      {isPlayer && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen(false);
                            const raw = entry.rawPlayer || {};
                            setPopupPlayer({
                              ...raw,
                              name: entry.title,
                              photo: entry.photo,
                              matches: raw.matches ?? 0,
                              runs: raw.runs ?? 0,
                              wickets: raw.wickets ?? 0,
                              role: raw.role || entry.sub,
                            });
                          }}
                          className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10.5px] font-black transition ${
                            isDark
                              ? "border-amber-400/55 bg-amber-400/15 text-amber-300 hover:bg-amber-400 hover:text-slate-950"
                              : "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-400 hover:text-slate-950"
                          }`}
                          title="FCL প্লেয়ার আইডি কার্ড দেখুন"
                        >
                          <span>🪪</span>
                          <span>ID কার্ড</span>
                        </button>
                      )}

                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider ${
                          entry.matchBundle
                            ? isDark
                              ? "border-emerald-400/45 bg-emerald-500/15 !text-emerald-300"
                              : "border-emerald-300 bg-emerald-50 !text-emerald-700"
                            : entry.memoryBundle
                            ? isDark
                              ? "border-amber-400/45 bg-amber-500/15 !text-amber-300"
                              : "border-amber-300 bg-amber-50 !text-amber-700"
                            : isDark
                            ? "border-sky-400/30 bg-sky-500/12 !text-sky-300"
                            : "border-sky-200 bg-sky-50 !text-sky-700"
                        }`}
                      >
                        {entry.matchBundle
                          ? entry.matchBundle.agg.exactMatches > 0
                            ? `${entry.matchBundle.agg.exactMatches} ম্যাচ ↗`
                            : `${entry.matchBundle.agg.relatedMatches} কাছাকাছি ↗`
                          : entry.memoryBundle
                          ? entry.memoryBundle.agg.exactItems > 0
                            ? `${entry.memoryBundle.agg.exactItems} লেখা ↗`
                            : `${entry.memoryBundle.agg.relatedItems} কাছাকাছি ↗`
                          : KIND_LABEL[entry.kind]}
                      </span>
                    </div>

                    {isPlayer && (
                      <div className="flex flex-wrap gap-1.5 pl-0 sm:pl-12">
                        <button
                          type="button"
                          onClick={() => openPlayerSearch(entry, "records")}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-extrabold transition ${
                            isDark
                              ? "border-sky-400/30 bg-sky-500/10 text-sky-300 hover:border-sky-400 hover:bg-sky-500/20"
                              : "border-sky-200 bg-white text-sky-700 hover:bg-sky-50"
                          }`}
                        >
                          🏆 Records ↗
                        </button>
                        <button
                          type="button"
                          onClick={() => openPlayerSearch(entry, "rankings")}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-extrabold transition ${
                            isDark
                              ? "border-amber-400/30 bg-amber-500/10 text-amber-300 hover:border-amber-400 hover:bg-amber-500/20"
                              : "border-amber-200 bg-white text-amber-700 hover:bg-amber-50"
                          }`}
                        >
                          👑 MVP Ranking ↗
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {mounted &&
        popupPlayer &&
        !fullModalPlayer &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Player preview"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2147483647,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
              overflowY: "auto",
            }}
            className="bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setPopupPlayer(null)}
          >
            <div
              style={{
                position: "relative",
                margin: "auto",
                maxHeight: "92dvh",
                overflowY: "auto",
                clipPath:
                  "polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px)",
                background:
                  "linear-gradient(135deg, rgba(56,189,248,0.85), rgba(251,191,36,0.72) 50%, rgba(56,189,248,0.85))",
                padding: "1.5px",
                boxShadow: "0 28px 80px rgba(0,0,0,0.80), 0 0 36px rgba(56,189,248,0.22)",
              }}
              className="w-full max-w-[390px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  clipPath:
                    "polygon(15px 0, calc(100% - 15px) 0, 100% 15px, 100% calc(100% - 15px), calc(100% - 15px) 100%, 15px 100%, 0 calc(100% - 15px), 0 15px)",
                  background:
                    "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(56,189,248,0.18), transparent 65%), linear-gradient(165deg, #071124 0%, #0b1832 52%, #050b18 100%)",
                }}
                className="relative overflow-hidden p-5 text-center text-white"
              >
                {/* Cyber Tactical Grid Overlay */}
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    backgroundImage:
                      "linear-gradient(rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.06) 1px, transparent 1px)",
                    backgroundSize: "26px 26px",
                    maskImage: "radial-gradient(circle at 50% 30%, #000 30%, transparent 85%)",
                  }}
                />

                {/* Top Identity Bar: Small Download ID Icon (left) + FCL ID Badge (center) + Close (right) */}
                <div className="relative z-10 flex items-center justify-between gap-2 pb-3 border-b border-sky-400/20">
                  <button
                    type="button"
                    title="পূর্ণ FCL প্লেয়ার আইডি কার্ড ডাউনলোড করুন (PNG)"
                    aria-label="Download FCL Player Identity Card"
                    onClick={async () => {
                      try {
                        await downloadPlayerIdentityCardPng(
                          popupPlayer,
                          photoPath(popupPlayer.photo || popupPlayer.photoUrl)
                        );
                      } catch {
                        alert("প্লেয়ার আইডি কার্ড ডাউনলোড করতে সমস্যা হয়েছে।");
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 text-[11px] font-black text-amber-300 hover:bg-amber-400/25 transition"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>ID</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/fcl-logo.png" alt="FCL" className="h-5 w-5 object-contain" />
                    <span className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-300">
                      FCL PLAYER ID · #{String(popupPlayer.id ?? 1).padStart(3, "0")}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPopupPlayer(null)}
                    aria-label="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-bold text-white hover:bg-rose-500/80 hover:border-rose-400 transition"
                  >
                    ✕
                  </button>
                </div>

                {/* Avatar with Chamfered Cyber-Gold Frame */}
                <div className="relative z-10 mx-auto mt-4 mb-3 w-fit">
                  <div
                    style={{
                      padding: "2.5px",
                      clipPath:
                        "polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)",
                      background: "linear-gradient(135deg, #38bdf8, #fbbf24, #38bdf8)",
                    }}
                    className="shadow-[0_0_26px_rgba(56,189,248,0.35)]"
                  >
                    <div
                      style={{
                        clipPath:
                          "polygon(12px 0, calc(100% - 12px) 0, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0 calc(100% - 12px), 0 12px)",
                      }}
                      className="h-28 w-28 overflow-hidden bg-[#0a162e]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoPath(popupPlayer.photo || popupPlayer.photoUrl)}
                        alt={popupPlayer.name}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = PLACEHOLDER;
                        }}
                      />
                    </div>
                  </div>
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-emerald-400/50 bg-[#061829] px-2.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-emerald-300 shadow">
                    ✓ FCL VERIFIED
                  </span>
                </div>

                {/* Player Name, Handle & Role */}
                <div className="relative z-10 mt-3.5">
                  <h3 className="text-xl font-black tracking-tight text-white">{popupPlayer.name}</h3>
                  <p className="mt-0.5 text-xs font-extrabold text-sky-400">
                    {popupPlayer.nickName
                      ? `@${popupPlayer.nickName}`
                      : `@${popupPlayer.name.toLowerCase().replace(/\s+/g, "")}`}
                  </p>

                  <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-400/12 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-300">
                    <span>⚡</span>
                    <span>{popupPlayer.role || "VIP All-Rounder"}</span>
                  </div>
                </div>

                {/* 4 Tactical Stat Tiles */}
                <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 text-left">
                  <div className="rounded-xl border border-sky-400/20 bg-slate-900/75 p-2.5 border-l-2 border-l-sky-400">
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">ম্যাচ</span>
                    <span className="mt-0.5 block text-lg font-black text-white">{popupPlayer.matches ?? 0}</span>
                  </div>
                  <div className="rounded-xl border border-amber-400/20 bg-slate-900/75 p-2.5 border-l-2 border-l-amber-400">
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">রান / উইকেট</span>
                    <span className="mt-0.5 block text-lg font-black text-white">
                      {popupPlayer.runs ?? 0} <span className="text-amber-300">/</span> {popupPlayer.wickets ?? 0}
                    </span>
                  </div>
                  <div className="rounded-xl border border-emerald-400/20 bg-slate-900/75 p-2.5 border-l-2 border-l-emerald-400">
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">ব্যাট / বল গড়</span>
                    <span className="mt-0.5 block text-sm font-black text-emerald-300">
                      {popupPlayer.runAvg ?? "0.00"} / {popupPlayer.wkAvg ?? "0.00"}
                    </span>
                  </div>
                  <div className="rounded-xl border border-purple-400/20 bg-slate-900/75 p-2.5 border-l-2 border-l-purple-400">
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">চ্যাম্পিয়ন / MOM</span>
                    <span className="mt-0.5 block text-sm font-black text-purple-200">
                      🏆 {popupPlayer.champion ?? 0} · ⭐ {popupPlayer.mom ?? 0}
                    </span>
                  </div>
                </div>

                {/* Extra Micro Identity Strip (Tournaments & Debut) */}
                <div className="relative z-10 mt-2.5 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10.5px] font-bold text-slate-300">
                  <span>🏟️ টুর্নামেন্ট: <b className="text-white">{popupPlayer.totalTournament ?? 0}</b></span>
                  <span>
                    🗓️ অভিষেক:{" "}
                    <b className="text-amber-300">
                      {popupPlayer.debutYear && popupPlayer.debutYear !== "—" ? popupPlayer.debutYear : "FCL"}
                    </b>
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="relative z-10 mt-4 flex flex-col gap-2">
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await downloadPlayerIdentityCardPng(
                            popupPlayer,
                            photoPath(popupPlayer.photo || popupPlayer.photoUrl)
                          );
                        } catch {
                          alert("প্লেয়ার আইডি কার্ড ডাউনলোড করতে সমস্যা হয়েছে।");
                        }
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-400 to-orange-400 py-2.5 px-3 text-xs font-black text-slate-950 shadow-[0_8px_20px_rgba(251,191,36,0.28)] hover:brightness-105 transition"
                    >
                      <span>🪪</span>
                      <span>FCL আইডি কার্ড ডাউনলোড</span>
                    </button>

                    <button
                      type="button"
                      title="শুধু প্লেয়ারের ছবি ডাউনলোড করুন"
                      aria-label="Download player photo only"
                      onClick={async () => {
                        try {
                          const imgUrl = photoPath(popupPlayer.photo || popupPlayer.photoUrl);
                          const res = await fetch(imgUrl);
                          const blob = await res.blob();
                          const blobUrl = window.URL.createObjectURL(blob);
                          const link = document.createElement("a");
                          link.href = blobUrl;
                          const safeName = (popupPlayer.nickName || popupPlayer.name || "player")
                            .toLowerCase()
                            .replace(/[^a-z0-9]/g, "-");
                          link.download = `fcl-player-${safeName}.png`;
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                          window.URL.revokeObjectURL(blobUrl);
                        } catch {
                          alert("ছবি ডাউনলোড করতে সমস্যা হয়েছে।");
                        }
                      }}
                      className="flex items-center justify-center rounded-xl border border-white/15 bg-slate-800/90 px-3.5 text-xs font-extrabold text-sky-300 hover:bg-slate-700 transition"
                    >
                      📥 ছবি
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const targetName = String(popupPlayer?.name || popupPlayer?.nickName || "").trim();
                      setPopupPlayer(null);
                      setFullModalPlayer(null);
                      setOpen(false);
                      if (targetName) {
                        router.push(withStamp(`/players?player=${encodeURIComponent(targetName)}`));
                      } else {
                        router.push("/players");
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-gradient-to-r from-sky-500 to-blue-600 py-2.5 text-xs font-black text-white shadow-[0_8px_22px_rgba(14,165,233,0.32)] hover:brightness-110 transition"
                  >
                    <span>পূর্ণ প্রোফাইল দেখুন ↗</span>
                  </button>
                </div>

                {/* Official Card Footer */}
                <p className="relative z-10 mt-3 text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  FCL DIGITAL ARCHIVE · OFFICIAL MEMBER CARD
                </p>
              </div>
            </div>
        </div>,
        document.body
      )}

      {mounted && fullModalPlayer && (
        <PlayerCardModal
          selectedPlayer={fullModalPlayer}
          onClose={() => setFullModalPlayer(null)}
          tournamentsData={cachedTournamentsData}
          allPlayers={cachedAllPlayers}
        />
      )}

      {mounted &&
        detailEntry &&
        createPortal(
          <div
            data-fcl-search
            role="dialog" aria-modal="true" aria-label="Search record details"
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setDetailEntry(null)}
          >
            <div
              className={`relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-[28px] border p-6 ${t.popupBg}`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setDetailEntry(null)}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-white transition hover:bg-slate-700"
              >
                ✕
              </button>

              <div className="pr-10">
                <span
                  className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-black ${t.chip}`}
                >
                  {detailEntry.icon} {KIND_LABEL[detailEntry.kind]}
                </span>
                <h3 className="mt-3 text-lg font-black leading-snug">
                  {detailEntry.title}
                </h3>
                {detailEntry.sub && (
                  <p className="mt-1 text-xs font-bold text-sky-400">
                    {detailEntry.sub}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {detailEntry.category && (
                    <button
                      type="button"
                      onClick={() => openCategory(detailEntry)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold transition ${t.linkBtn}`}
                      title="এই ক্যাটেগরিতে যান"
                    >
                      📂 {detailEntry.category} ↗
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openCategory(detailEntry, true)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-extrabold transition ${t.linkBtn}`}
                  >
                    {KIND_PAGE[detailEntry.kind].label} ↗
                  </button>
                </div>
              </div>

              <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
                {detailEntry.links.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {detailEntry.links.map((url, i) => (
                      <a
                        key={`${url}-${i}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-extrabold transition ${t.linkBtn}`}
                      >
                        🔗 {linkLabel(url)}
                        {detailEntry.links.length > 1 ? ` (${i + 1})` : ""} ↗
                      </a>
                    ))}
                  </div>
                )}

                <div
                  className={`rounded-2xl border p-4 text-sm leading-relaxed whitespace-pre-line ${t.detailBox} ${t.detailBody}`}
                >
                  {detailEntry.full
                    ? renderWithLinks(detailEntry.full, t.link)
                    : "এই আইটেমের বিস্তারিত তথ্য পেইজে দেখুন।"}
                </div>

                {seriesEpisodes.length > 1 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-black">
                      📚 {detailEntry.seriesName} — সব পর্ব ({seriesEpisodes.length})
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {seriesEpisodes.map((ep) => (
                        <button
                          key={ep.key}
                          type="button"
                          onClick={() => openOriginal(ep)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                            ep.key === detailEntry.key ? t.epActive : t.epRow
                          }`}
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {ep.title.split(" — ").slice(1).join(" — ") || ep.title}
                          </span>
                          <span className="shrink-0 text-[10px] opacity-70">
                            {ep.key === detailEntry.key ? "এখন দেখছেন" : "পড়ুন ↗"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const target =
                    seriesEpisodes.length > 1 ? seriesEpisodes[0] : detailEntry;
                  openOriginal(target);
                }}
                className="mt-4 flex w-full items-center justify-center rounded-2xl bg-[#0095f6] py-3 text-xs font-black text-white shadow-lg transition hover:opacity-90"
              >
                {seriesEpisodes.length > 1
                  ? "📚 পুরো সিরিজ দেখুন ↗"
                  : "পুরোটা দেখুন ↗"}
              </button>
            </div>
          </div>,
          document.body
        )}

      <SearchMatchListHost isDark={isDark} />
      <SearchMemoryListHost isDark={isDark} />
    </div>
  );
}