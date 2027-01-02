"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
const SearchMemoryListHost = dynamic(() => import("@/components/GlobalSearch").then((m) => m.SearchMemoryListHost), { ssr: false });

import {
  LibraryDesktop,
  ContentCopyButton,
  SPEECH_STYLES,
  SpeechBar,
  useIsDesktop,
  useStorySpeech,
  type ShelfRect,
} from "./LibraryDesktop";

interface Memory {
  id: number;
  category: string;
  title: string;
  author: string;
  date: string;
  fbPostUrl: string;
  content: string;
  isSeries?: boolean;
  seriesName?: string;
  episodeNo?: number | string;
  summary?: string;
  /** রেকর্ড করা ভয়েস/mp3 লিংক (ঐচ্ছিক) — API-তে audioUrl / audio_url / audio নামে দিলেই হবে */
  audioUrl?: string;
}

interface SeriesEpisode {
  series_name?: string;
  episode_title?: string;
  episode_no?: number | string;
  Author?: string;
  publish_date?: string;
  facebook_link?: string;
  Content?: string;
  summary?: string;
  status?: string;
  /** রেকর্ড করা ভয়েস/mp3 লিংক (ঐচ্ছিক) */
  audioUrl?: string;
  audio_url?: string;
  audio?: string;
}

interface SeriesGroup {
  name: string;
  author: string;
  status: string;
  episodes: SeriesEpisode[];
  latestDate: string;
}

type ArchiveMode = "memories" | "series" | "episodes";
type SortMode = "newest" | "oldest" | "az" | "za";

type ReaderItem = {
  key: string;
  title: string;
  author: string;
  date: string;
  category: string;
  content: string;
  summary: string;
  url: string;
  number?: string;
  seriesName?: string;
  audioUrl?: string;
  kind?: "memory" | "series" | "episode";
};

const LIST_PAGE_SIZE = 30;

function normalize(value: unknown): string {
  return String(value ?? "").trim();
}

function validUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getEpisodeNumber(value: unknown): number {
  const normalized = normalize(value);
  const english = normalized.replace(
    /[০-৯]/g,
    (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit))
  );
  const number = Number(english);
  return Number.isFinite(number) ? number : 0;
}

function dateValue(value: string): number {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatDate(value: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  }
  return value;
}

function excerpt(text: string, length = 95): string {
  const cleaned = normalize(text).replace(/[*#_]/g, "").replace(/\s+/g, " ");
  if (cleaned.length <= length) return cleaned;
  return `${cleaned.slice(0, length).trim()}…`;
}

function compactCategoryLabel(category: string): string {
  const value = normalize(category);
  if (!value) return "আর্কাইভ";
  return value.replace(/\s*\([^)]*\)\s*/g, "").trim();
}

function compactAuthorName(author: string, maxWords = 3): string {
  const value = normalize(author);
  if (!value) return "অজানা লেখক";
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return value;
  return words.slice(0, maxWords).join(" ");
}

function getTone(category: string): string {
  const value = category.toLowerCase();
  if (value.includes("স্মৃতি") || value.includes("memory")) return "gold";
  if (value.includes("গান") || value.includes("song")) return "pink";
  if (value.includes("কবিতা") || value.includes("poem")) return "cyan";
  if (value.includes("গল্প") || value.includes("story")) return "green";
  if (value.includes("সিরিজ") || value.includes("নাটক") || value.includes("series")) return "purple";
  return "blue";
}

function detectDarkTheme(): boolean {
  if (typeof window === "undefined") return true;
  const html = document.documentElement;
  const body = document.body;
  const attributes = [
    html.getAttribute("data-theme"),
    html.getAttribute("data-mode"),
    body.getAttribute("data-theme"),
    body.getAttribute("data-mode"),
  ];

  for (const value of attributes) {
    if (value === "dark") return true;
    if (value === "light") return false;
  }

  if (html.classList.contains("dark")) return true;
  if (html.classList.contains("light")) return false;
  if (body.classList.contains("dark")) return true;
  if (body.classList.contains("light")) return false;

  try {
    const stored = localStorage.getItem("theme");
    if (stored === "dark") return true;
    if (stored === "light") return false;
  } catch {}

  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function useIsDark() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const update = () => setIsDark(detectDarkTheme());
    update();
    const observer = new MutationObserver(update);
    const options: MutationObserverInit = {
      attributes: true,
      attributeFilter: ["class", "data-theme", "data-mode", "style"],
    };
    observer.observe(document.documentElement, options);
    observer.observe(document.body, options);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener?.("change", update);
    window.addEventListener("storage", update);

    return () => {
      observer.disconnect();
      media.removeEventListener?.("change", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return isDark;
}

type IconName =
  | "search"
  | "arrow"
  | "left"
  | "right"
  | "close"
  | "book"
  | "list"
  | "sort"
  | "copy"
  | "external"
  | "home"
  | "plus"
  | "minus"
  | "check"
  | "refresh"
  | "layers"
  | "sparkles"
  | "volume"
  | "pause";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    left: (
      <>
        <path d="M19 12H5" />
        <path d="m11 18-6-6 6-6" />
      </>
    ),
    right: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    close: (
      <>
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </>
    ),
    book: (
      <>
        <path d="M12 7v14" />
        <path d="M3 18V5a2 2 0 0 1 2-2h3a4 4 0 0 1 4 4 4 4 0 0 1 4-4h3a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2h-3a4 4 0 0 0-4 4 4 4 0 0 0-4-4H5a2 2 0 0 0-2 2Z" />
      </>
    ),
    list: (
      <>
        <path d="M8 6h13" />
        <path d="M8 12h13" />
        <path d="M8 18h13" />
        <path d="M3 6h.01" />
        <path d="M3 12h.01" />
        <path d="M3 18h.01" />
      </>
    ),
    sort: (
      <>
        <path d="M4 7h16" />
        <path d="M7 12h10" />
        <path d="M10 17h4" />
      </>
    ),
    copy: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      </>
    ),
    external: (
      <>
        <path d="M14 4h6v6" />
        <path d="M10 14 20 4" />
        <path d="M20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5" />
      </>
    ),
    home: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v12h14V9" />
        <path d="M9 21v-7h6v7" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14" />
        <path d="M5 12h14" />
      </>
    ),
    minus: <path d="M5 12h14" />,
    check: <path d="m5 12 4 4L19 6" />,
    refresh: (
      <>
        <path d="M20 11a8 8 0 0 0-14-5L4 8" />
        <path d="M4 4v4h4" />
        <path d="M4 13a8 8 0 0 0 14 5l2-2" />
        <path d="M20 20v-4h-4" />
      </>
    ),
    layers: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 12 9 5 9-5" />
        <path d="m3 16 9 5 9-5" />
      </>
    ),
    sparkles: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 17 .7 1.3L21 19l-1.3.7L19 21l-.7-1.3L17 19l1.3-.7L19 17Z" />
      </>
    ),
    volume: (
      <>
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      </>
    ),
    pause: (
      <>
        <rect x="6" y="4" width="4" height="16" />
        <rect x="14" y="4" width="4" height="16" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function renderInline(text: string): ReactNode {
  const parts = text.split(/(\*\*[\s\S]*?\*\*|\*[^*]+\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong className="fcl-book-highlight" key={index}>
          {part.slice(2, -2).trim()}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <strong className="fcl-book-highlight" key={index}>
          {part.slice(1, -1).trim()}
        </strong>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function FormattedStory({ content, category }: { content: string; category: string }) {
  const lines = useMemo(() => {
    const cleaned = normalize(content)
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/^সারসংক্ষেপ:\s*[^\n]*(?:\n|$)/i, "");
    return cleaned.split("\n");
  }, [content]);

  if (!normalize(content)) {
    return (
      <div className="fcl-book-empty-content">
        <Icon name="book" size={30} />
        <p>এই লেখার মূল বিষয়বস্তু এখনো সংরক্ষিত হয়নি।</p>
      </div>
    );
  }

  const isDrama = /নাটক|drama|সিরিজ|series/i.test(category);

  return (
    <div className="fcl-book-story">
      {lines.map((line, index) => {
        const text = line.trim();
        if (!text) return <div key={index} className="fcl-book-space" aria-hidden="true" />;

        const heading = /^(?:[০-৯\d]{1,2}\.|পর্ব\s*[০-৯\d]+|দৃশ্য\s*[০-৯\d]+|Part\s*\d+|Scene\s*\d+)/i.test(text);
        if (heading && text.length < 90) {
          return (
            <h4 key={index} className="fcl-book-story-heading">
              {renderInline(text)}
            </h4>
          );
        }

        const dialogue = isDrama ? text.match(/^([^:\n]{1,50}):\s+(.+)$/) : null;
        if (dialogue) {
          return (
            <p key={index} className="fcl-book-dialogue">
              <strong>{dialogue[1]}:</strong> {renderInline(dialogue[2])}
            </p>
          );
        }

        return (
          <p key={index} className="fcl-book-paragraph">
            {renderInline(text)}
          </p>
        );
      })}
    </div>
  );
}

function CategoryBadge({ category }: { category: string }) {
  return (
    <span className={`fcl-book-category tone-${getTone(category)}`}>
      <span className="fcl-book-dot" />
      {category || "আর্কাইভ"}
    </span>
  );
}

function EmptyState({ title, description, onReset }: { title: string; description: string; onReset?: () => void }) {
  return (
    <div className="fcl-book-empty">
      <div className="fcl-book-empty-icon">
        <Icon name="book" size={27} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {onReset && (
        <button type="button" className="fcl-book-primary" onClick={onReset}>
          সব স্মৃতি দেখুন
          <Icon name="arrow" />
        </button>
      )}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="fcl-book-loading" aria-busy="true" aria-label="Loading archive">
      <div className="fcl-book-loading-side">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="fcl-book-loading-item">
            <span className="fcl-book-skeleton" />
            <div>
              <span className="fcl-book-skeleton" />
              <span className="fcl-book-skeleton" />
            </div>
          </div>
        ))}
      </div>
      <div className="fcl-book-loading-main">
        <span className="fcl-book-skeleton" />
        <span className="fcl-book-skeleton" />
        <span className="fcl-book-skeleton" />
        <span className="fcl-book-skeleton" />
        <span className="fcl-book-skeleton" />
      </div>
    </div>
  );
}

function MobileCarousel({ children, count, resetKey, selectedIndex }: { children: ReactNode; count: number; resetKey: string; selectedIndex?: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const sync = () => {
    const el = track.current;
    if (el) setPosition(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))));
  };
  useEffect(() => { if (track.current) track.current.scrollLeft = 0; setPosition(0); }, [resetKey]);
  useEffect(() => {
    if (selectedIndex === undefined || selectedIndex < 0 || !track.current) return;
    const el = track.current;
    el.scrollLeft = selectedIndex * el.clientWidth;
    setPosition(selectedIndex);
  }, [selectedIndex, resetKey]);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let previousWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      const nextWidth = el.clientWidth;
      if (nextWidth && previousWidth && nextWidth !== previousWidth) {
        el.scrollLeft = Math.round(el.scrollLeft / previousWidth) * nextWidth;
      }
      previousWidth = nextWidth;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const move = (delta: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(count - 1, position + delta)) * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return <div className="mem-carousel" role="region" aria-label="বইয়ের ক্যারোসেল">
    <div ref={track} className="mem-carousel-track" onScroll={sync}>{children}</div>
    <div className="mem-carousel-nav">
      <button type="button" onClick={() => move(-1)} disabled={position === 0} aria-label="আগের বই"><Icon name="left" /></button>
      <div className="mem-carousel-meter"><span aria-live="polite">{position + 1} / {count}</span><div><i style={{width: `${(position + 1) / Math.max(count,1) * 100}%`}} /></div><small>সোয়াইপ করে বই দেখুন</small></div>
      <button type="button" onClick={() => move(1)} disabled={position >= count - 1} aria-label="পরের বই"><Icon name="right" /></button>
    </div>
  </div>;
}

function CompactBook({title, author, category, detail, onClick, active = false, seriesMode = false}: {title:string; author:string; category:string; detail?:string; onClick:()=>void; active?:boolean; seriesMode?: boolean}) {
  const compactCategory = compactCategoryLabel(category);
  const shortAuthor = compactAuthorName(author);
  return <button type="button" className={`mem-mini-book mem-cover-${getTone(category)} ${active ? "active" : ""}`} onClick={onClick} aria-label={`${title} — ${author}`} aria-pressed={active}>
    <span className={`mem-mini-cover ${seriesMode ? "series-only" : ""}`}>
      <span className="mem-mini-type">{compactCategory}</span>
      <Icon name="book" size={22}/>
      {seriesMode ? (
        <b className="mem-mini-focus series">{title}</b>
      ) : (
        <>
          <b className="mem-mini-focus">{shortAuthor}</b>
          <strong>{title}</strong>
        </>
      )}
      <small>FCL • 2013</small>
    </span>
    {!seriesMode && <span className="mem-mini-author">{author || "অজানা লেখক"}</span>}
    {!seriesMode && detail && <span className="mem-mini-detail">{detail}</span>}
    {seriesMode && author && <span className="mem-mini-detail">{shortAuthor}</span>}
  </button>;
}

function LibraryItem({
  item,
  index,
  active,
  onClick,
}: {
  item: ReaderItem;
  index: number;
  active: boolean;
  onClick: () => void;
}) {
  const isSeriesPackage = item.kind === "series";
  return (
    <button
      type="button"
      className={`fcl-library-item mem-cover-${getTone(item.category)} ${active ? "active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
    >
      <span className="fcl-library-item-number"><Icon name="book" size={25} />{String(index + 1).padStart(2, "0")}</span>
      <span className="fcl-library-item-main">
        <span className="fcl-library-item-category">{compactCategoryLabel(item.category)}</span>
        <strong>{item.title}</strong>
        <small>
          {item.author || "অজানা লেখক"}
          {item.date ? ` · ${formatDate(item.date)}` : ""}
        </small>
        {!isSeriesPackage && <span className="fcl-library-item-preview">{excerpt(item.summary || item.content, 150)}</span>}
      </span>
      <span className="fcl-library-item-arrow">
        <span>{isSeriesPackage ? "সিরিজ খুলুন" : "বই খুলুন"}</span><Icon name="right" size={16} />
      </span>
    </button>
  );
}

// Mobile book entrance: a front cover moves into view, then opens to reveal paper.
function MobileBookOpening({ item }: { item: ReaderItem }) {
  const [visible, setVisible] = useState(true);
  const [cover] = useState(() => ({ title: item.title, author: item.author, category: item.category }));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(false), 1650);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div className="mem-opening-overlay" aria-hidden="true" onClick={() => setVisible(false)}>
      <div className={`mem-opening-book mem-cover-${getTone(cover.category)}`}>
        <div className="mem-opening-paper"><span>FCL MEMORY BOOK</span><b>{cover.title}</b><small>{cover.author}</small><i/><i/><i/><i/></div>
        <div className="mem-opening-cover">
          <div className="mem-opening-front"><span>THE FCL ARCHIVE</span><Icon name="book" size={32}/><small>{compactCategoryLabel(cover.category)}</small><b>{cover.title}</b><em>{cover.author || "অজানা লেখক"}</em><span>FCL • 2013</span></div>
          <div className="mem-opening-back"><Icon name="book" size={30}/><span>একটি স্মৃতি, একটি ইতিহাস।</span></div>
        </div>
      </div>
    </div>
  );
}

const BN_STOP = new Set(
  (
    "এবং কিন্তু আমি আমার আমাকে আমরা আমাদের তুমি তোমার তোমাকে তুই তোর সে তার তাকে তারা তাদের এই ওই এটা ওটা এটি সেটা " +
    "যে যা যার কি কী না নি নেই হয় হয়ে হয়েছে হলো হল হবে হচ্ছে ছিল ছিলো আছে আছি থাকে থেকে করে করা করি করেছে করেছি " +
    "করতে করবে দিয়ে দিয়েছে নিয়ে জন্য মধ্যে মাঝে পর পরে আগে সব সেই তাই তো ও আর বা তবে তখন যখন এখন কোন কোনো " +
    "একটি একটা এক দুই কেউ কিছু আরও আরো খুব শুধু যেন তবু অথচ বলে বলল বলেন বলেছে সাথে সঙ্গে হতে হলে পারে পারি " +
    "পেরে গেল গিয়ে গেছে যায় যাই যাবে এসে এল এলো আসে আসি দেখে দেখি দেখা তাহলে তাহলেও এমন এমনই ওকে ওর ওদের"
  ).split(/\s+/)
);

type Sarmom = {
  lead: string;
  text: string;
  themes: string[];
  fromSummary: boolean;
};

function sarmomLead(item: ReaderItem): string {
  switch (getTone(item.category)) {
    case "cyan":
      return "এই কবিতায় ফুটে উঠেছে";
    case "pink":
      return "এই গানে ফুটে উঠেছে";
    case "green":
      return "এই গল্পে উঠে এসেছে";
    case "purple":
      return item.number ? "এই পর্বে উঠে এসেছে" : "এই সিরিজে উঠে এসেছে";
    case "gold":
      return "এই স্মৃতিতে ধরা আছে";
    default:
      return "এই লেখায় ফুটে উঠেছে";
  }
}

function buildSarmom(item: ReaderItem): Sarmom | null {
  const lead = sarmomLead(item);
  const tone = getTone(item.category);
  const lineStyle = tone === "cyan" || tone === "pink";

  const body = normalize(item.content)
    .replace(/\r\n?/g, "\n")
    .replace(/^সারসংক্ষেপ:\s*[^\n]*(?:\n|$)/i, "")
    .replace(/[*#_]/g, "");

  const sentences = (body.match(/[^।!?\n]+[।!?]?/g) || [])
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  // শব্দ গুনে "মূল ভাব" শব্দ
  const freq = new Map<string, number>();
  const tokenize = (s: string) =>
    s
      .split(/[\s,;:"'“”‘’()[\]{}\-–—…।!?./\\|]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3 && !BN_STOP.has(w) && !/^[0-9০-৯]+$/.test(w));

  sentences.forEach((s) => tokenize(s).forEach((w) => freq.set(w, (freq.get(w) || 0) + 1)));

  const themes = Array.from(freq.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word);

  const written = normalize(item.summary).replace(/^সারসংক্ষেপ:\s*/i, "").replace(/[*#_]/g, "");
  if (written) return { lead, text: written, themes, fromSummary: true };

  if (!sentences.length) return null;

  let picked: string[];
  if (sentences.length <= 3) {
    picked = sentences;
  } else {
    const avgLen = sentences.reduce((sum, s) => sum + s.length, 0) / sentences.length;
    const count = lineStyle || avgLen < 45 ? 3 : 2;

    const scored = sentences.map((s, index) => {
      const tokens = tokenize(s);
      const total = tokens.reduce((sum, w) => sum + (freq.get(w) || 0), 0);
      const base = total / Math.pow(tokens.length || 1, 0.5);
      return { index, s, score: index === 0 ? base * 1.3 : base };
    });

    picked = scored
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
      .sort((a, b) => a.index - b.index)
      .map((x) => x.s);
  }

  let text = picked.join(lineStyle ? " / " : " ");
  if (text.length > 320) text = `${text.slice(0, 320).trim()}…`;

  return { lead, text, themes, fromSummary: false };
}


function BookReader({
  item,
  index,
  total,
  fontSize,
  progress,
  copied,
  onPrevious,
  onNext,
  onFontIncrease,
  onFontDecrease,
  onCopy,
  onProgress,
  onMobileClose,
  mobileOpen,
  fromSearchList = false,
}: {
  item: ReaderItem;
  index: number;
  total: number;
  fontSize: number;
  progress: number;
  copied: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onFontIncrease: () => void;
  onFontDecrease: () => void;
  onCopy: () => void;
  onProgress: (value: number) => void;
  onMobileClose: () => void;
  mobileOpen: boolean;
  fromSearchList?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageNumber = String(index + 1).padStart(2, "0");

  // 🔊 পড়ে শোনানো — রেকর্ড করা অডিও (audioUrl) থাকলে সেটা, নইলে ব্রাউজারের বাংলা ভয়েস
  const speech = useStorySpeech(item);
  const speaking = speech.state === "playing";
  const sarmom = useMemo(() => buildSarmom(item), [item]);
  const minutes = Math.max(1, Math.round(normalize(item.content).split(/\s+/).filter(Boolean).length / 180));

  // মোবাইলে রিডার বন্ধ করলে পড়াও থামবে
  useEffect(() => {
    if (!mobileOpen) speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileOpen]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTop = 0;
    onProgress(0);
  }, [item.key, onProgress]);

  const handleScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    const scrollable = element.scrollHeight - element.clientHeight;
    if (scrollable <= 0) {
      onProgress(100);
      return;
    }
    const nextProgress = Math.min(100, Math.round((element.scrollTop / scrollable) * 100));
    onProgress(nextProgress);
  };

  return (
    <section className={`fcl-book-reader ${mobileOpen ? "mobile-open" : ""}`} aria-label="Memory reader">
      {mobileOpen && <MobileBookOpening item={item} />}
      <div className="fcl-reader-toolbar">
        <div className="fcl-reader-toolbar-left">
          <button
            type="button"
            className={fromSearchList ? "fcl-reader-search-back" : "fcl-reader-mobile-back"}
            onClick={onMobileClose}
            aria-label={fromSearchList ? "সার্চ লিস্টে ফিরুন" : "স্মৃতির তালিকায় ফিরে যান"}
          >
            <Icon name="left" size={18} />
            {fromSearchList && <span>লিস্টে ফিরুন</span>}
          </button>
          <div className="fcl-reader-toolbar-brand">
            <span className="fcl-reader-brand-icon">
              <Icon name="book" size={17} />
            </span>
            <div>
              <strong>FCL MEMORY BOOK</strong>
              <small>THE DIGITAL ARCHIVE</small>
            </div>
          </div>
        </div>

        <div className="fcl-reader-toolbar-right">
          <span className="fcl-reader-page-count">
            {pageNumber}
            <span> / {total}</span>
          </span>

          {/* 🌟 পড়ে শোনানোর দ্রুত বাটন (কার্ডের ভেতরের প্লেয়ারের সাথে একই কন্ট্রোল) */}
          {speech.supported && (
            <button
              type="button"
              className={`fcl-reader-icon-button speech-btn ${speaking ? "speaking" : ""}`}
              onClick={speech.toggle}
              aria-label={speaking ? "পড়া বিরতি দিন" : "পড়ে শুনুন"}
              title={speaking ? "বিরতি দিন" : "পড়ে শুনুন"}
            >
              <Icon name={speaking ? "pause" : "volume"} size={16} />
            </button>
          )}

          <button
            type="button"
            className="fcl-reader-icon-button"
            onClick={onFontDecrease}
            disabled={fontSize <= 13}
            aria-label="লেখা ছোট করুন"
            title="লেখা ছোট করুন"
          >
            <Icon name="minus" size={16} />
          </button>
          <button
            type="button"
            className="fcl-reader-icon-button"
            onClick={onFontIncrease}
            disabled={fontSize >= 22}
            aria-label="লেখা বড় করুন"
            title="লেখা বড় করুন"
          >
            <Icon name="plus" size={16} />
          </button>
          <button
            type="button"
            className="fcl-reader-mobile-close"
            onClick={onMobileClose}
            aria-label="রিডার বন্ধ করুন"
          >
            <Icon name="close" size={19} />
          </button>
        </div>
      </div>

      <div className="fcl-reader-book-shell">
        <div className="fcl-reader-book-spine" />
        <div key={item.key} className="fcl-reader-page-motion">
          <div className="fcl-reader-scroll" ref={scrollRef} onScroll={handleScroll}>
            <div className="fcl-reader-paper">
              <div className="mem-reader-intro">
              <div className="fcl-reader-paper-top">
                <CategoryBadge category={item.category} />
                <span>FCL / {pageNumber}</span>
              </div>

              <div className="fcl-reader-title-section">
                <span className="fcl-reader-chapter">
                  {item.number ? `EPISODE ${item.number}` : "A PAGE FROM OUR HISTORY"}
                </span>
                <h2>{item.title}</h2>
                <div className="fcl-reader-author-row">
                  <span>✦ {item.author || "অজানা লেখক"}</span>
                  {item.date && <span>{formatDate(item.date)}</span>}
                </div>
              </div>

        <div className="fcl-reader-actions">
          {validUrl(item.url) ? (
            <>
              <button
                type="button"
                onClick={onCopy}
                className="fcl-reader-action-button mem-link-copy"
              >
                <Icon name={copied ? "check" : "copy"} size={15} />
                <span>{copied ? "কপি হয়েছে" : "লিংক কপি"}</span>
              </button>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="fcl-reader-original-link mem-facebook-link"
              >
                Facebook পোস্ট
                <Icon name="external" size={15} />
              </a>
            </>
          ) : (
            <span className="fcl-reader-archive-label">সংরক্ষিত আর্কাইভ</span>
          )}
        </div>
              <div className="fcl-reader-ornament"><span /><strong>✦</strong><span /></div>
              {sarmom && <div className="fcl-reader-summary">
                <span>✧ সারমর্ম</span>
                <p>{sarmom.fromSummary ? renderInline(sarmom.text) : <><b className="mem-summary-lead">{sarmom.lead} — </b>“{sarmom.text}”</>}</p>
                {sarmom.themes.length > 0 && <div className="mem-reader-themes"><small>মূল ভাব:</small>{sarmom.themes.map(theme => <span key={theme}>{theme}</span>)}</div>}
              </div>}
              <div className="mem-reader-minutes"><Icon name="book" size={14} /> পড়তে প্রায় {String(minutes).replace(/\d/g, n => "০১২৩৪৫৬৭৮৯"[Number(n)])} মিনিট</div>
              <div className="fcl-reader-speech"><SpeechBar speech={speech} /></div>
              </div>
              <div className="mem-reader-text-page">
                <div className="mem-reader-text-label"><Icon name="book" size={15} /> FCL MEMORY BOOK <span>{pageNumber} / {total}</span><ContentCopyButton key={item.key} item={item} /></div>
              <div
                className="fcl-reader-story-content"
                style={{ "--reader-font-size": `${fontSize}px` } as CSSProperties}
              >
                <FormattedStory content={item.content} category={item.category} />
              </div>

              <div className="fcl-reader-story-end">
                <span>✦</span>
                <p>একটি স্মৃতি, একটি ইতিহাস।</p>
                <small>FACEBOOK CRICKET LEAGUE</small>
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fcl-reader-progress">
        <span style={{ width: `${progress}%` }} />
      </div>

      <div className="fcl-reader-footer">
        <div className="fcl-reader-navigation">
          <button
            type="button"
            onClick={onPrevious}
            disabled={index === 0}
            className="fcl-reader-nav-button"
          >
            <Icon name="left" size={17} />
            <span>আগের পাতা</span>
          </button>
          <span className="fcl-reader-navigation-center">
            {index + 1} / {total}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={index >= total - 1}
            className="fcl-reader-nav-button next"
          >
            <span>পরের পাতা</span>
            <Icon name="right" size={17} />
          </button>
        </div>


      </div>
    </section>
  );
}

function MemoriesPageInner() {
  const isDark = useIsDark();
  const isDesktop = useIsDesktop();

  const [memories, setMemories] = useState<Memory[]>([]);
  const [seriesData, setSeriesData] = useState<SeriesEpisode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [selectedSeriesName, setSelectedSeriesName] = useState<string | null>(null);
  const [selectedItemKey, setSelectedItemKey] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(LIST_PAGE_SIZE);
  const [mobileReaderOpen, setMobileReaderOpen] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const [readingProgress, setReadingProgress] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"carousel" | "grid" | "list">("carousel");

  // Desktop library reader state
  const [pcOpen, setPcOpen] = useState(false);
  const [pcRect, setPcRect] = useState<ShelfRect | null>(null);

  const contentRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [fromSearchList, setFromSearchList] = useState(false);

  const searchParams = useSearchParams();
  const memoryParam = searchParams.get("memory");
  const categoryParam = searchParams.get("category");
  const queryParam = searchParams.get("q");
  const fromSearchParam = searchParams.get("fromSearch") === "1";
  const stampParam = searchParams.get("s");

  const [pendingTarget, setPendingTarget] = useState<{
    kind: "memory" | "episode";
    value: string;
  } | null>(null);
  const handledLinkRef = useRef("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadArchive() {
      setLoading(true);
      setError(null);

      try {
        const results = await Promise.allSettled([
          fetch("/api/fcl-memories", { signal: controller.signal }),
          fetch("/api/fcl-series", { signal: controller.signal }),
        ]);

        let loadedMemories: Memory[] = [];
        let loadedSeries: SeriesEpisode[] = [];
        let memoriesFailed = false;
        let seriesFailed = false;

        const memoriesResult = results[0];
        if (memoriesResult.status === "fulfilled" && memoriesResult.value.ok) {
          try {
            const data = await memoriesResult.value.json();
            const raw = Array.isArray(data)
              ? data
              : Array.isArray(data?.memories)
              ? data.memories
              : [];
            loadedMemories = raw.map(
              (item: Partial<Memory> & Record<string, unknown>, index: number) => ({
                id: Number(item.id) || index + 1,
                category: normalize(item.category),
                title: normalize(item.title),
                author: normalize(item.author),
                date: normalize(item.date),
                fbPostUrl: normalize(item.fbPostUrl),
                content: normalize(item.content),
                summary: normalize(item.summary),
                isSeries: item.isSeries,
                seriesName: normalize(item.seriesName),
                episodeNo: item.episodeNo,
                audioUrl: normalize(item.audioUrl ?? item.audio_url ?? item.audio),
              })
            );
          } catch {
            memoriesFailed = true;
          }
        } else {
          memoriesFailed = true;
        }

        const seriesResult = results[1];
        if (seriesResult.status === "fulfilled" && seriesResult.value.ok) {
          try {
            const data = await seriesResult.value.json();
            const raw = Array.isArray(data)
              ? data
              : Array.isArray(data?.series)
              ? data.series
              : [];
            loadedSeries = raw.map((item: SeriesEpisode) => ({
              ...item,
              series_name: normalize(item.series_name),
              episode_title: normalize(item.episode_title),
              Author: normalize(item.Author),
              publish_date: normalize(item.publish_date),
              facebook_link: normalize(item.facebook_link),
              Content: normalize(item.Content),
              summary: normalize(item.summary),
              status: normalize(item.status),
              audioUrl: normalize(item.audioUrl ?? item.audio_url ?? item.audio),
            }));
          } catch {
            seriesFailed = true;
          }
        } else {
          seriesFailed = true;
        }

        if (!active) return;
        setMemories(loadedMemories);
        setSeriesData(loadedSeries);

        if (memoriesFailed && seriesFailed) {
          setError("আর্কাইভের তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।");
        } else if (memoriesFailed || seriesFailed) {
          setError("আর্কাইভের কিছু তথ্য লোড করা যায়নি।");
        }
      } catch (err) {
        if (!active) return;
        console.error("FCL Archive error:", err);
        setError("আর্কাইভ লোড করতে সমস্যা হয়েছে।");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadArchive();
    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey]);

  const seriesGroups = useMemo<SeriesGroup[]>(() => {
    const groups = new Map<string, SeriesEpisode[]>();
    for (const episode of seriesData) {
      const name = normalize(episode.series_name) || "ধারাবাহিক গল্প";
      const existing = groups.get(name) || [];
      existing.push(episode);
      groups.set(name, existing);
    }

    return Array.from(groups.entries()).map(([name, episodes]) => {
      const sorted = [...episodes].sort(
        (a, b) => getEpisodeNumber(a.episode_no) - getEpisodeNumber(b.episode_no)
      );
      return {
        name,
        episodes: sorted,
        author: sorted.find((item) => item.Author)?.Author || "Unknown",
        status: sorted.find((item) => item.status)?.status || "Running",
        latestDate:
          [...sorted].sort(
            (a, b) =>
              dateValue(normalize(b.publish_date)) - dateValue(normalize(a.publish_date))
          )[0]?.publish_date || "",
      };
    });
  }, [seriesData]);

  const categories = useMemo(() => {
    const values = new Set<string>();
    memories.forEach((item) => {
      const category = normalize(item.category);
      if (category) values.add(category);
    });
    if (seriesGroups.length > 0) values.add("ধারাবাহিক সিরিজ");
    return ["All", ...Array.from(values)];
  }, [memories, seriesGroups.length]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set("All", memories.length + seriesGroups.length);
    categories.forEach((category) => {
      if (category === "All") return;
      if (category === "ধারাবাহিক সিরিজ") {
        counts.set(category, seriesGroups.length);
        return;
      }
      counts.set(
        category,
        memories.filter((item) => item.category === category).length
      );
    });
    return counts;
  }, [categories, memories, seriesData.length, seriesGroups.length]);

  const mode: ArchiveMode =
    selectedCategory === "ধারাবাহিক সিরিজ"
      ? selectedSeriesName
        ? "episodes"
        : "series"
      : "memories";

  const currentSeries = useMemo(
    () => seriesGroups.find((series) => series.name === selectedSeriesName),
    [seriesGroups, selectedSeriesName]
  );

  const query = searchQuery.trim().toLowerCase();

  const filteredMemories = useMemo(() => {
    const regular = memories.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (!query) return true;
      return [
        item.title,
        item.author,
        item.category,
        item.content,
        item.summary,
        item.seriesName,
      ].some((value) => normalize(value).toLowerCase().includes(query));
    });

    const extraSeries: Memory[] =
      selectedCategory === "All"
        ? seriesGroups.map((series, index) => ({
            id: 900000 + index,
            category: "ধারাবাহিক সিরিজ",
            title: series.name,
            author: series.author || "Unknown",
            date: series.latestDate || "",
            fbPostUrl: "",
            content: "",
            summary: "",
            isSeries: true,
            seriesName: series.name,
            audioUrl: "",
          }))
        : [];

    const matchingSeries = extraSeries.filter((item) => {
      if (!query) return true;
      return [
        item.title,
        item.author,
        item.category,
        item.seriesName,
      ].some((value) => normalize(value).toLowerCase().includes(query));
    });

    const combined = [...regular, ...matchingSeries];

    return combined.sort((a, b) => {
      if (sortMode === "newest") return dateValue(b.date) - dateValue(a.date);
      if (sortMode === "oldest") return dateValue(a.date) - dateValue(b.date);
      if (sortMode === "az") return a.title.localeCompare(b.title, "bn");
      return b.title.localeCompare(a.title, "bn");
    });
  }, [memories, seriesGroups, selectedCategory, query, sortMode]);

  const filteredSeries = useMemo(() => {
    const filtered = seriesGroups.filter((series) => {
      if (!query) return true;
      const basicMatch = [series.name, series.author, series.status].some((value) =>
        normalize(value).toLowerCase().includes(query)
      );
      const episodeMatch = series.episodes.some((episode) =>
        [
          episode.episode_title,
          episode.Author,
          episode.Content,
          episode.summary,
          episode.episode_no,
        ].some((value) => normalize(value).toLowerCase().includes(query))
      );
      return basicMatch || episodeMatch;
    });

    return filtered.sort((a, b) => {
      if (sortMode === "newest") return dateValue(b.latestDate) - dateValue(a.latestDate);
      if (sortMode === "oldest") return dateValue(a.latestDate) - dateValue(b.latestDate);
      if (sortMode === "az") return a.name.localeCompare(b.name, "bn");
      return b.name.localeCompare(a.name, "bn");
    });
  }, [seriesGroups, query, sortMode]);

  const readerItems = useMemo<ReaderItem[]>(() => {
    if (mode === "episodes") {
      return (currentSeries?.episodes || []).map((episode, index) => ({
        key: `episode-${currentSeries?.name}-${index}`,
        title: normalize(episode.episode_title) || `পর্ব ${episode.episode_no || index + 1}`,
        author: normalize(episode.Author) || currentSeries?.author || "Unknown",
        date: normalize(episode.publish_date),
        category: "ধারাবাহিক সিরিজ",
        content: normalize(episode.Content),
        summary: normalize(episode.summary),
        url: normalize(episode.facebook_link),
        number: normalize(episode.episode_no || index + 1),
        seriesName: currentSeries?.name,
        audioUrl: normalize(episode.audioUrl),
        kind: "episode" as const,
      }));
    }

    if (mode === "series") return [];

    return filteredMemories.map((memory, index) => ({
      key: `${memory.isSeries ? "series" : "memory"}-${memory.id}-${index}`,
      title: memory.title || "শিরোনামহীন স্মৃতি",
      author: memory.author || "Unknown",
      date: memory.date,
      category: memory.category || "আর্কাইভ",
      content: memory.content,
      summary: memory.summary || "",
      url: memory.fbPostUrl,
      number: memory.isSeries && memory.episodeNo ? normalize(memory.episodeNo) : undefined,
      seriesName: memory.seriesName || undefined,
      audioUrl: memory.audioUrl || undefined,
      kind: memory.isSeries ? ("series" as const) : ("memory" as const),
    }));
  }, [mode, currentSeries, filteredMemories]);

  const activeIndex = useMemo(() => {
    if (!readerItems.length) return -1;
    const found = readerItems.findIndex((item) => item.key === selectedItemKey);
    return found >= 0 ? found : 0;
  }, [readerItems, selectedItemKey]);

  const activeItem = activeIndex >= 0 ? readerItems[activeIndex] : null;
  const visibleItems = readerItems.slice(0, visibleCount);
  const hasMore = visibleCount < readerItems.length;

  const scrollToContent = useCallback(() => {
    requestAnimationFrame(() => {
      contentRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    });
  }, []);

  const openMemoryById = useCallback(
    (id: number, fromList: boolean) => {
      if (!Number.isFinite(id)) return;

      setSearchQuery("");
      setSelectedItemKey(null);
      setReadingProgress(0);
      setVisibleCount(LIST_PAGE_SIZE);

      if (id >= 900000) {
        const episode = seriesData[id - 900000];
        if (!episode) return;

        const name = normalize(episode.series_name) || "ধারাবাহিক গল্প";
        const group = seriesGroups.find((g) => g.name === name);
        const epIndex = group ? group.episodes.indexOf(episode) : -1;
        if (!group || epIndex < 0) return;

        setFromSearchList(fromList);
        if (fromList) {
          window.history.pushState({ fclMemoryFromSearch: true }, "");
        }
        setSelectedCategory("ধারাবাহিক সিরিজ");
        setSelectedSeriesName(name);
        setPendingTarget({ kind: "episode", value: `episode-${name}-${epIndex}` });
        return;
      }

      const memory = memories.find((m) => m.id === id);
      if (!memory) return;

      setFromSearchList(fromList);
      if (fromList) {
        window.history.pushState({ fclMemoryFromSearch: true }, "");
      }
      setSelectedCategory(memory.category || "All");
      setSelectedSeriesName(null);
      setPendingTarget({ kind: "memory", value: String(memory.id) });
    },
    [memories, seriesData, seriesGroups]
  );

  useEffect(() => {
    if (loading) return;
    if (!memoryParam && !categoryParam && !queryParam) return;

    const token = `${memoryParam ?? ""}|${categoryParam ?? ""}|${queryParam ?? ""}|${fromSearchParam ? "1" : "0"}|${stampParam ?? ""}`;
    if (handledLinkRef.current === token) return;
    handledLinkRef.current = token;

    if (memoryParam) {
      const id = Number(memoryParam);
      let isFromList = fromSearchParam;
      try {
        if (sessionStorage.getItem("fcl-gs-return-memory-list") === "1") {
          isFromList = true;
        }
      } catch {}

      try {
        const currentUrl = new URL(window.location.href);
        if (currentUrl.searchParams.has("fromSearch")) {
          currentUrl.searchParams.delete("fromSearch");
          window.history.replaceState(
            window.history.state,
            "",
            currentUrl.pathname + currentUrl.search + currentUrl.hash
          );
        }
      } catch {}

      openMemoryById(id, isFromList);
      return;
    }

    if (queryParam) {
      setSelectedCategory("All");
      setSelectedSeriesName(null);
      setSearchQuery(queryParam);
      setMobileReaderOpen(false);
      setPcOpen(false);
      window.setTimeout(scrollToContent, 150);
      return;
    }

    if (categoryParam) {
      setSearchQuery("");
      setSelectedItemKey(null);
      setReadingProgress(0);
      setVisibleCount(LIST_PAGE_SIZE);
      const exists = categoryParam === "All" || categories.includes(categoryParam);
      setSelectedCategory(exists ? categoryParam : "All");
      setSelectedSeriesName(null);
      setMobileReaderOpen(false);
      window.setTimeout(scrollToContent, 150);
    }
  }, [
    loading,
    memoryParam,
    categoryParam,
    queryParam,
    fromSearchParam,
    stampParam,
    categories,
    openMemoryById,
    scrollToContent,
  ]);

  // Allow GlobalSearch Memories List Popup to open another story immediately when already on /memories
  useEffect(() => {
    const onOpenMemory = (event: Event) => {
      const detail = (event as CustomEvent<{ memoryId?: number; fromSearch?: boolean }>).detail;
      if (detail?.memoryId == null) return;
      openMemoryById(Number(detail.memoryId), !!detail.fromSearch);
    };
    window.addEventListener("fcl-open-memory", onOpenMemory);
    return () => window.removeEventListener("fcl-open-memory", onOpenMemory);
  }, [openMemoryById]);

  // Browser / Phone Back button returns cleanly to the GlobalSearch Memories List Popup
  useEffect(() => {
    if (!fromSearchList) return;
    const onPopState = () => {
      setMobileReaderOpen(false);
      setPcOpen(false);
      setFromSearchList(false);
      window.dispatchEvent(new CustomEvent("fcl-reopen-search-memory-list"));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [fromSearchList]);

  useEffect(() => {
    if (!pendingTarget) return;

    const index = readerItems.findIndex((item) =>
      pendingTarget.kind === "memory"
        ? item.key.startsWith(`memory-${pendingTarget.value}-`)
        : item.key === pendingTarget.value
    );

    setPendingTarget(null);
    if (index < 0) return;

    const item = readerItems[index];
    const isMobile = window.matchMedia("(max-width: 767px)").matches;

    setSelectedItemKey(item.key);
    setReadingProgress(0);
    setVisibleCount((prev) => Math.max(prev, index + 1));
    setMobileReaderOpen(isMobile);
    setPcOpen(!isMobile);
    setPcRect(null);
    scrollToContent();

    window.setTimeout(() => {
      const list = listRef.current;
      const el = list?.querySelector<HTMLElement>(".fcl-library-item.active");
      if (list && el) {
        list.scrollTop +=
          el.getBoundingClientRect().top -
          list.getBoundingClientRect().top -
          list.clientHeight / 2 +
          el.clientHeight / 2;
      }
    }, 350);
  }, [pendingTarget, readerItems, scrollToContent]);

  const resetSelection = () => {
    setSelectedItemKey(null);
    setVisibleCount(LIST_PAGE_SIZE);
    setReadingProgress(0);
    setMobileReaderOpen(false);
    setPcOpen(false);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  const changeCategory = (category: string) => {
    setSelectedCategory(category);
    setSelectedSeriesName(null);
    setSearchQuery("");
    resetSelection();
  };

  const openSeries = (name: string) => {
    // "সব স্মৃতি" শেলফ থেকে সিরিজের বই খুললেও যেন সিরিজের পর্ব-তালিকা দেখায়
    setSelectedCategory("ধারাবাহিক সিরিজ");
    setSelectedSeriesName(name);
    setSelectedItemKey(null);
    setSearchQuery("");
    setVisibleCount(LIST_PAGE_SIZE);
    setMobileReaderOpen(false);
    setPcOpen(false);
    setReadingProgress(0);
    if (listRef.current) listRef.current.scrollTop = 0;
    scrollToContent();
  };

  const closeSeries = () => {
    setSelectedSeriesName(null);
    resetSelection();
  };

  const selectItem = (key: string) => {
    const target = readerItems.find((item) => item.key === key);
    if (target?.kind === "series" && target.seriesName) {
      openSeries(target.seriesName);
      return;
    }
    setFromSearchList(false);
    setSelectedItemKey(key);
    setReadingProgress(0);
    setMobileReaderOpen(true);
  };

  const changeReaderPage = (direction: number) => {
    if (activeIndex < 0) return;
    const next = Math.max(0, Math.min(readerItems.length - 1, activeIndex + direction));
    const nextItem = readerItems[next];
    if (!nextItem) return;
    setSelectedItemKey(nextItem.key);
    setReadingProgress(0);
    setVisibleCount((previous) => Math.max(previous, next + 1));
  };

  const handleCopy = async () => {
    if (!activeItem || !validUrl(activeItem.url)) return;
    try {
      await navigator.clipboard.writeText(activeItem.url);
      setCopiedKey(activeItem.key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const resetFilters = () => {
    setSelectedCategory("All");
    setSelectedSeriesName(null);
    setSearchQuery("");
    setSortMode("newest");
    resetSelection();
  };

  const handleRetry = () => setRefreshKey((previous) => previous + 1);
  const handleSearch = (value: string) => {
    setSearchQuery(value);
    resetSelection();
  };
  const handleSort = (value: SortMode) => {
    setSortMode(value);
    resetSelection();
  };

  const closeMobileReader = useCallback(() => {
    const shouldReopen = fromSearchList;
    setMobileReaderOpen(false);
    setFromSearchList(false);
    if (shouldReopen) {
      if (window.history.state && (window.history.state as { fclMemoryFromSearch?: boolean }).fclMemoryFromSearch) {
        window.history.replaceState({}, "");
      }
      window.dispatchEvent(new CustomEvent("fcl-reopen-search-memory-list"));
    }
  }, [fromSearchList]);

  useEffect(() => {
    if (!mobileReaderOpen && !pcOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileReaderOpen) closeMobileReader();
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [mobileReaderOpen, pcOpen, closeMobileReader]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const updateProgress = useCallback((value: number) => {
    setReadingProgress(value);
  }, []);

  // Desktop handlers
  const openPcItem = (key: string, rect: ShelfRect | null) => {
    setFromSearchList(false);
    setSelectedItemKey(key);
    setReadingProgress(0);
    setPcRect(rect);
    setPcOpen(true);
  };
  const closePc = useCallback(() => {
    const shouldReopen = fromSearchList;
    setPcOpen(false);
    setFromSearchList(false);
    if (shouldReopen) {
      if (window.history.state && (window.history.state as { fclMemoryFromSearch?: boolean }).fclMemoryFromSearch) {
        window.history.replaceState({}, "");
      }
      window.dispatchEvent(new CustomEvent("fcl-reopen-search-memory-list"));
    }
  }, [fromSearchList]);
  const changeFont = useCallback(
    (delta: number) => setFontSize((p) => Math.max(13, Math.min(22, p + delta))),
    []
  );

  const previousDesktopRef = useRef(isDesktop);
  useEffect(() => {
    if (previousDesktopRef.current === isDesktop) return;
    previousDesktopRef.current = isDesktop;
    if (isDesktop && mobileReaderOpen) { setMobileReaderOpen(false); setPcOpen(true); setPcRect(null); }
    else if (!isDesktop && pcOpen) { setPcOpen(false); setMobileReaderOpen(true); }
  }, [isDesktop, mobileReaderOpen, pcOpen]);

  const themeStyle = {
    colorScheme: isDark ? "dark" : "light",
    "--mem-bg": isDark ? "#061226" : "#f4f8f6",
    "--mem-secondary": isDark ? "#0b1d33" : "#edf5f1",
    "--mem-card": isDark ? "#10243b" : "#ffffff",
    "--mem-card-raised": isDark ? "#152e46" : "#e8f3ed",
    "--mem-heading": isDark ? "#f8fafc" : "#0f172a",
    "--mem-text": isDark ? "#cbd5e1" : "#334155",
    "--mem-muted": isDark ? "#b5c8da" : "#43596a",
    "--mem-subtle": isDark ? "#9aafc5" : "#526879",
    "--mem-border": isDark ? "#2b485a" : "#cbded6",
    "--mem-blue": "#1877F2",
    "--mem-gold": "#f59e0b",
    "--mem-blue-soft": isDark ? "rgba(24,119,242,.12)" : "rgba(24,119,242,.07)",
    "--mem-book-paper": isDark ? "#101827" : "#fffdf8",
    "--mem-book-ink": isDark ? "#d8dee9" : "#344054",
    "--mem-book-line": isDark ? "#253044" : "#eee8dc",
    "--mem-shadow": isDark ? "0 18px 55px rgba(0,0,0,.22)" : "0 16px 45px rgba(15,23,42,.07)",
  } as CSSProperties;

  const totalRegular = memories.filter((item) => !item.isSeries).length;
  const totalEpisodes = seriesData.length;
  const resultCount = mode === "series" ? filteredSeries.length : readerItems.length;

  return (
    <div
      className={`fcl-memory-book-page ${isDark ? "fcl-memory-dark" : "fcl-memory-light"}`}
      style={themeStyle}
    >
      {isDesktop ? (
        <LibraryDesktop
          loading={loading}
          error={error}
          onRetry={handleRetry}
          mode={mode}
          categories={categories}
          categoryCounts={categoryCounts}
          selectedCategory={selectedCategory}
          onCategory={changeCategory}
          searchQuery={searchQuery}
          onSearch={handleSearch}
          sortMode={sortMode}
          onSort={handleSort}
          readerItems={readerItems}
          filteredSeries={filteredSeries}
          allSeries={seriesGroups}
          currentSeries={currentSeries}
          onOpenSeries={openSeries}
          onCloseSeries={closeSeries}
          onResetFilters={resetFilters}
          stats={{ regular: totalRegular, series: seriesGroups.length, episodes: totalEpisodes }}
          contentRef={contentRef}
          onScrollToContent={scrollToContent}
          open={pcOpen}
          openRect={pcRect}
          activeIndex={activeIndex}
          onOpenItem={openPcItem}
          onCloseReader={closePc}
          onPage={changeReaderPage}
          fontSize={fontSize}
          onFontChange={changeFont}
          copiedKey={copiedKey}
          onCopy={handleCopy}
          fromSearchList={fromSearchList}
        />
      ) : (
        <>
          <header className="fcl-book-hero">
            <div className="fcl-book-hero-grid" />
            <div className="fcl-book-hero-glow glow-one" />
            <div className="fcl-book-hero-glow glow-two" />
            <div className="fcl-book-hero-square square-one" />
            <div className="fcl-book-hero-square square-two" />
            <div className="fcl-book-hero-square square-three" />

            <div className="fcl-book-container">
              <div className="fcl-book-hero-layout">
                <div className="fcl-book-hero-content">
                  <div className="fcl-book-hero-eyebrow">
                    <span className="fcl-book-live-dot" />
                    FCL DIGITAL MEMORY ARCHIVE
                  </div>

                  <h1>
                    স্মৃতির পাতায়
                    <span>Facebook Cricket League</span>
                  </h1>

                  <p>
                    বন্ধুত্ব, আবেগ, গল্প, কবিতা আর অসংখ্য স্মরণীয় মুহূর্ত। ফিরে দেখুন FCL-এর
                    ভালোবাসায় লেখা ইতিহাস।
                  </p>

                  <div className="fcl-book-hero-actions">
                    <button
                      type="button"
                      onClick={scrollToContent}
                      className="fcl-book-primary"
                    >
                      <Icon name="book" size={17} />
                      স্মৃতির বই খুলুন
                      <Icon name="arrow" size={16} />
                    </button>

                    <Link href="/" className="fcl-book-secondary">
                      <Icon name="home" size={16} />
                      FCL হোম
                    </Link>
                  </div>
                </div>

                <div className="fcl-book-hero-art">
                  <div className="fcl-book-art-orbit orbit-one" />
                  <div className="fcl-book-art-orbit orbit-two" />
                  <div className="fcl-book-art-main">
                    <div className="fcl-book-art-page page-back" />
                    <div className="fcl-book-art-page page-middle" />
                    <div className="fcl-book-art-cover">
                      <span>THE FCL ARCHIVE</span>
                      <strong>FCL</strong>
                      <div className="fcl-book-art-line" />
                      <b>2013</b>
                      <small>MEMORIES FOREVER</small>
                    </div>
                  </div>
                  <div className="fcl-book-art-caption">EVERY STORY MATTERS</div>
                </div>
              </div>
            </div>
          </header>

          <section className="fcl-book-stats-section">
            <div className="fcl-book-container">
              <div className="fcl-book-stats">
                <div className="fcl-book-stat">
                  <span className="fcl-book-stat-icon">
                    <Icon name="book" size={17} />
                  </span>
                  <div>
                    <strong>{loading ? "—" : totalRegular}</strong>
                    <span>সংরক্ষিত লেখা</span>
                  </div>
                </div>

                <div className="fcl-book-stat">
                  <span className="fcl-book-stat-icon">
                    <Icon name="layers" size={17} />
                  </span>
                  <div>
                    <strong>{loading ? "—" : seriesGroups.length}</strong>
                    <span>সাহিত্য সিরিজ</span>
                  </div>
                </div>

                <div className="fcl-book-stat">
                  <span className="fcl-book-stat-icon">
                    <Icon name="list" size={17} />
                  </span>
                  <div>
                    <strong>{loading ? "—" : totalEpisodes}</strong>
                    <span>প্রকাশিত পর্ব</span>
                  </div>
                </div>

                <div className="fcl-book-stat">
                  <span className="fcl-book-stat-icon">
                    <Icon name="sparkles" size={17} />
                  </span>
                  <div>
                    <strong>2013</strong>
                    <span>FCL প্রতিষ্ঠা</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section ref={contentRef} id="fcl-memory-workspace" className="fcl-book-workspace-section">
            <div className="fcl-book-container">
              <div className="fcl-book-section-heading">
                <div>
                  <span className="fcl-book-section-eyebrow">✦ EXPLORE THE ARCHIVE</span>
                  <h2>স্মৃতি ও সাহিত্য সংগ্রহ</h2>
                </div>

                <div className="fcl-book-section-right">
                  <span className="fcl-book-count-badge">
                    {loading ? "..." : resultCount}
                    <small>{mode === "series" ? "SERIES" : "ENTRIES"}</small>
                  </span>
                </div>
              </div>

              <div className="fcl-book-filter-panel">
                <div className="fcl-book-category-scroll">
                  {categories.map((category) => {
                    const active = selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => changeCategory(category)}
                        className={`fcl-book-category-tab ${active ? "active" : ""}`}
                        aria-pressed={active}
                      >
                        {category === "All" ? "সব স্মৃতি" : category}
                        <small>{categoryCounts.get(category) || 0}</small>
                      </button>
                    );
                  })}
                </div>

                <div className="fcl-book-filter-bottom">
                  <div className="fcl-book-search">
                    <Icon name="search" size={18} />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(event) => handleSearch(event.target.value)}
                      disabled={mode === "episodes"}
                      placeholder={
                        mode === "series"
                          ? "সিরিজ বা লেখক খুঁজুন..."
                          : mode === "episodes"
                          ? "সিরিজের পর্বসমূহ"
                          : "স্মৃতি, গল্প, লেখক খুঁজুন..."
                      }
                      aria-label="Search archive"
                    />
                    {searchQuery && (
                      <button type="button" onClick={() => handleSearch("")} aria-label="Clear search">
                        <Icon name="close" size={15} />
                      </button>
                    )}
                  </div>

                  <div className="fcl-book-sort">
                    <Icon name="sort" size={17} />
                    <select
                      value={sortMode}
                      onChange={(event) => handleSort(event.target.value as SortMode)}
                      aria-label="Sort archive"
                      disabled={mode === "episodes"}
                    >
                      <option value="newest">নতুন আগে</option>
                      <option value="oldest"> পুরোনো আগে</option>
                      <option value="az">নাম A–Z</option>
                      <option value="za">নাম Z–A</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="mem-view-switch" role="group" aria-label="বই দেখার ধরন">
                {([['carousel','book','ক্যারোসেল'],['grid','layers','বুকশেলফ'],['list','list','তালিকা']] as const).map(([view,icon,label]) => <button key={view} type="button" aria-pressed={mobileView === view} className={mobileView === view ? 'active' : ''} onClick={() => setMobileView(view)}><Icon name={icon} size={16}/>{label}</button>)}
              </div>

              {error && !loading && (
                <div className="fcl-book-error" role="alert">
                  <div>
                    <strong>আর্কাইভ নোটিশ</strong>
                    <p>{error}</p>
                  </div>
                  <button type="button" onClick={handleRetry}>
                    <Icon name="refresh" size={15} />
                    আবার চেষ্টা
                  </button>
                </div>
              )}

              {loading ? (
                <LoadingState />
              ) : mode === "series" ? (
                <div className="fcl-book-series-area">
                  <div className="fcl-book-area-heading">
                    <div>
                      <span>SERIALISED COLLECTION</span>
                      <h3>ধারাবাহিক সিরিজসমূহ</h3>
                    </div>
                    <small>{filteredSeries.length} টি সিরিজ</small>
                  </div>

                  {filteredSeries.length === 0 ? (
                    <EmptyState
                      title="কোনো সিরিজ পাওয়া যায়নি"
                      description="অন্য শব্দ দিয়ে খুঁজুন অথবা ফিল্টার পরিবর্তন করুন।"
                      onReset={resetFilters}
                    />
                  ) : mobileView !== "carousel" ? (
                    <div className={mobileView === "grid" ? "mem-mini-grid" : "mem-mini-grid mem-mini-list"}>
                      {filteredSeries.map(series => <CompactBook key={series.name} title={series.name} author={series.author} category="ধারাবাহিক সিরিজ" seriesMode onClick={() => openSeries(series.name)}/>)}
                    </div>
                  ) : (
                    <MobileCarousel count={filteredSeries.length} resetKey={`${selectedCategory}|${searchQuery}|${sortMode}`}>
                      {filteredSeries.map((series, index) => {
                        const completed = /complete|completed|শেষ|সমাপ্ত/i.test(series.status);
                        return (
                          <button
                            key={series.name}
                            type="button"
                            className="fcl-book-series-card"
                            onClick={() => openSeries(series.name)}
                          >
                            <div className="fcl-book-series-top">
                              <span>SERIES {String(index + 1).padStart(2, "0")}</span>
                              <span className={`fcl-book-series-status ${completed ? "completed" : ""}`}>
                                <span />
                                {series.status}
                              </span>
                            </div>

                            <div className="fcl-book-series-symbol">
                              <Icon name="book" size={23} />
                              <strong>{String(index + 1).padStart(2, "0")}</strong>
                            </div>

                            <h3>{series.name}</h3>
                            <p>{series.author}</p>

                            <div className="fcl-book-series-footer">
                              <span>{series.episodes.length} টি পর্ব</span>
                              <span>
                                পড়ুন
                                <Icon name="arrow" size={16} />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </MobileCarousel>
                  )}
                </div>
              ) : (
                <div className="fcl-book-main-area">
                  {mode === "episodes" && currentSeries && (
                    <div className="fcl-book-series-breadcrumb">
                      <button type="button" onClick={closeSeries}>
                        <Icon name="left" size={16} />
                        সকল সিরিজ
                      </button>
                      <span>/</span>
                      <strong>{currentSeries.name}</strong>
                      <small>{currentSeries.episodes.length} পর্ব</small>
                    </div>
                  )}

                  {readerItems.length === 0 ? (
                    <EmptyState
                      title="কোনো স্মৃতি পাওয়া যায়নি"
                      description="আপনার অনুসন্ধানের সঙ্গে কোনো লেখা মেলেনি। অন্য শব্দ দিয়ে চেষ্টা করুন।"
                      onReset={resetFilters}
                    />
                  ) : (
                    <div className="fcl-book-workspace">
                      <aside className="fcl-book-library">
                        <div className="fcl-library-header">
                          <div>
                            <span>{mode === "episodes" ? "EPISODE LIBRARY" : "MEMORY LIBRARY"}</span>
                            <h3>{mode === "episodes" ? "পর্বের তালিকা" : "স্মৃতির তালিকা"}</h3>
                          </div>
                          <span className="fcl-library-count">{readerItems.length}</span>
                        </div>

                        <div
                          ref={listRef}
                          className={`fcl-library-list ${mobileView === "list" ? "expanded" : ""}`}
                        >
                          {mobileView === "grid" ? <div className="mem-mini-grid">{readerItems.map((item,index) => <CompactBook key={item.key} title={item.title} author={item.author} category={item.category} detail={item.number ? `পর্ব ${item.number}` : formatDate(item.date)} active={selectedItemKey === item.key} seriesMode={item.kind === "series"} onClick={() => selectItem(item.key)}/>)}</div> : mobileView === "list" ? <>{visibleItems.map((item, index) => (
                            <LibraryItem
                              key={item.key}
                              item={item}
                              index={index}
                              active={activeIndex === index}
                              onClick={() => selectItem(item.key)}
                            />
                          ))}

                          {hasMore && (
                            <button
                              type="button"
                              className="fcl-library-load-more"
                              onClick={() =>
                                setVisibleCount((previous) => previous + LIST_PAGE_SIZE)
                              }
                            >
                              আরও স্মৃতি দেখুন
                              <Icon name="plus" size={16} />
                            </button>
                          )}</> : (
                            <MobileCarousel count={readerItems.length} selectedIndex={selectedItemKey ? activeIndex : undefined} resetKey={`${mode}|${selectedCategory}|${selectedSeriesName}|${searchQuery}|${sortMode}`}>
                              {readerItems.map((item, index) => <LibraryItem key={item.key} item={item} index={index} active={activeIndex === index} onClick={() => selectItem(item.key)} />)}
                            </MobileCarousel>
                          )}
                        </div>

                        <div className="fcl-library-footer">
                          <span>
                            <Icon name="book" size={15} />
                            FCL ARCHIVE
                          </span>
                          <button
                            type="button"
                            onClick={() => setMobileView(mobileView === "grid" ? "carousel" : "grid")}
                          >
                            {mobileView === "grid" ? "ক্যারোসেল দেখুন" : "বুকশেলফ দেখুন"}
                          </button>
                        </div>
                      </aside>

                      {activeItem && (
                        <BookReader
                          item={activeItem}
                          index={activeIndex}
                          total={readerItems.length}
                          fontSize={fontSize}
                          progress={readingProgress}
                          copied={copiedKey === activeItem.key}
                          onPrevious={() => changeReaderPage(-1)}
                          onNext={() => changeReaderPage(1)}
                          onFontIncrease={() =>
                            setFontSize((previous) => Math.min(22, previous + 1))
                          }
                          onFontDecrease={() =>
                            setFontSize((previous) => Math.max(13, previous - 1))
                          }
                          onCopy={handleCopy}
                          onProgress={updateProgress}
                          mobileOpen={mobileReaderOpen}
                          onMobileClose={closeMobileReader}
                          fromSearchList={fromSearchList}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="fcl-book-bottom-note">
                <div>
                  <span className="fcl-book-bottom-symbol">✦</span>
                  <p>
                    কিছু গল্প শেষ হয় না,
                    <strong> স্মৃতি হয়ে থেকে যায়।</strong>
                  </p>
                </div>
                <Link href="/">
                  FCL হোমপেজ
                  <Icon name="arrow" size={16} />
                </Link>
              </div>
            </div>
          </section>
        </>
      )}

      <SearchMemoryListHost isDark={isDark} />
    </div>
  );
}

export default function MemoriesPage() {
  return (
    <>
      {/* Render the archive CSS before the suspended content, including on reload. */}
      <style id="fcl-memory-page-styles">{PAGE_STYLES}</style>
      <Suspense fallback={<div aria-busy="true" aria-label="আর্কাইভ লোড হচ্ছে" style={{ minHeight: "100dvh", background: "#071426" }} />}>
        <MemoriesPageInner />
      </Suspense>
    </>
  );
}

const MEMORY_BOOK_STYLES = `
.fcl-memory-book-page {
  min-height: 100vh;
  width: 100%;
  overflow-x: clip;
  background: var(--mem-bg);
  color: var(--mem-text);
  font-family: inherit;
  transition: background .25s ease, color .25s ease;
}

.fcl-memory-book-page *,
.fcl-memory-book-page *::before,
.fcl-memory-book-page *::after {
  box-sizing: border-box;
}

.fcl-memory-book-page button,
.fcl-memory-book-page input,
.fcl-memory-book-page select {
  font-family: inherit;
}

.fcl-memory-book-page button {
  cursor: pointer;
}

.fcl-memory-book-page button,
.fcl-memory-book-page a {
  -webkit-tap-highlight-color: transparent;
}

.fcl-memory-book-page button:disabled {
  cursor: not-allowed;
}

.fcl-memory-book-page button:focus-visible,
.fcl-memory-book-page a:focus-visible,
.fcl-memory-book-page input:focus-visible,
.fcl-memory-book-page select:focus-visible {
  outline: 2px solid #1877F2;
  outline-offset: 3px;
}

.fcl-memory-book-page ::selection {
  background: rgba(24,119,242,.25);
}

.fcl-book-container {
  width: min(100% - 36px, 1320px);
  margin-inline: auto;
}

.fcl-book-primary,
.fcl-book-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 43px;
  padding: 10px 17px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 850;
  text-decoration: none;
  transition: transform .22s ease, box-shadow .22s ease, background .22s ease, border-color .22s ease;
}

.fcl-book-primary {
  color: #ffffff;
  border: 1px solid #1877F2;
  background: linear-gradient(135deg, #1877F2, #0866dc);
  box-shadow: 0 7px 22px rgba(24,119,242,.23);
}

.fcl-book-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 11px 28px rgba(24,119,242,.3);
}

.fcl-book-secondary {
  color: var(--mem-heading);
  border: 1px solid var(--mem-border);
  background: var(--mem-card);
}

.fcl-book-secondary:hover {
  border-color: #1877F2;
  color: #1877F2;
}

.fcl-book-hero {
  position: relative;
  overflow: hidden;
  background: var(--mem-secondary);
  border-bottom: 1px solid var(--mem-border);
  padding-top: 76px;
}

.fcl-book-hero-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: .65;
  background-image:
    linear-gradient(rgba(24,119,242,.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(24,119,242,.055) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: linear-gradient(90deg, transparent, black 17%, black 83%, transparent);
}

.fcl-book-hero-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(95px);
  pointer-events: none;
}

.fcl-book-hero-glow.glow-one {
  width: 410px;
  height: 410px;
  top: -220px;
  left: -130px;
  background: rgba(24,119,242,.15);
}

.fcl-book-hero-glow.glow-two {
  width: 380px;
  height: 380px;
  right: -130px;
  bottom: -220px;
  background: rgba(245,158,11,.12);
}

.fcl-book-hero-square {
  position: absolute;
  border: 1px solid rgba(24,119,242,.17);
  background: linear-gradient(135deg, rgba(24,119,242,.08), transparent);
  backdrop-filter: blur(7px);
  transform: rotate(24deg);
  pointer-events: none;
  animation: fclBookFloat 9s ease-in-out infinite;
}

.fcl-book-hero-square.square-one {
  width: 100px;
  height: 100px;
  top: 16%;
  right: 11%;
  border-radius: 23px;
}

.fcl-book-hero-square.square-two {
  width: 55px;
  height: 55px;
  top: 64%;
  right: 31%;
  border-radius: 15px;
  animation-delay: -3s;
}

.fcl-book-hero-square.square-three {
  width: 40px;
  height: 40px;
  bottom: 12%;
  left: 7%;
  border-radius: 12px;
  animation-delay: -5s;
}

.fcl-book-hero-layout {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0,1.35fr) minmax(220px,.65fr);
  align-items: center;
  gap: 32px;
  min-height: 300px;
  padding: 56px 0 46px;
}

.fcl-book-hero-content {
  position: relative;
  z-index: 2;
}

.fcl-book-hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #1877F2;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: .15em;
}

.fcl-book-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #1877F2;
  box-shadow: 0 0 0 5px rgba(24,119,242,.11);
  animation: fclBookPulse 2.8s ease-in-out infinite;
}

.fcl-book-hero-content h1 {
  margin: 17px 0 0;
  color: var(--mem-heading);
  font-size: clamp(33px,4vw,55px);
  line-height: 1.24;
  font-weight: 950;
  letter-spacing: -.045em;
}

.fcl-book-hero-content h1 span {
  display: block;
  margin-top: 3px;
  font-size: clamp(26px,3.2vw,43px);
  background: linear-gradient(100deg, #1877F2, #3b82f6, #22d3ee);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
}

.fcl-book-hero-content > p {
  max-width: 570px;
  margin: 16px 0 0;
  color: var(--mem-muted);
  font-size: 13px;
  line-height: 1.9;
}

.fcl-book-hero-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}

.fcl-book-hero-art {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 235px;
}

.fcl-book-art-orbit {
  position: absolute;
  border-radius: 50%;
  border: 1px dashed rgba(24,119,242,.19);
}

.fcl-book-art-orbit.orbit-one {
  width: 240px;
  height: 240px;
  animation: fclBookRotate 45s linear infinite;
}

.fcl-book-art-orbit.orbit-two {
  width: 195px;
  height: 195px;
  border-style: solid;
  opacity: .6;
}

.fcl-book-art-main {
  position: relative;
  width: 145px;
  height: 185px;
  perspective: 1000px;
  transform: rotate(-9deg);
  animation: fclBookFloat 7s ease-in-out infinite;
}

.fcl-book-art-page {
  position: absolute;
  inset: 0;
  border-radius: 6px 12px 12px 6px;
  border: 1px solid rgba(24,119,242,.3);
  background: var(--mem-card);
}

.fcl-book-art-page.page-back {
  transform: translate(13px,7px) rotate(6deg);
}

.fcl-book-art-page.page-middle {
  transform: translate(7px,3px) rotate(3deg);
}

.fcl-book-art-cover {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 6px 12px 12px 6px;
  border: 1px solid rgba(24,119,242,.5);
  background: linear-gradient(145deg, #122c52, #07152b 68%, #030a16);
  box-shadow: 12px 17px 35px rgba(0,0,0,.24), inset 5px 0 8px rgba(255,255,255,.07);
}

.fcl-book-art-cover::before {
  content: "";
  position: absolute;
  inset: 9px;
  border: 1px solid rgba(245,158,11,.35);
  border-radius: 4px;
}

.fcl-book-art-cover > span {
  color: #a8bddb;
  font-size: 7px;
  letter-spacing: .17em;
  font-weight: 900;
}

.fcl-book-art-cover > strong {
  margin-top: 15px;
  color: #ffffff;
  font-size: 47px;
  line-height: 1;
  font-weight: 950;
  letter-spacing: -.1em;
}

.fcl-book-art-line {
  width: 48px;
  height: 1px;
  margin: 14px 0 10px;
  background: #f59e0b;
}

.fcl-book-art-cover > b {
  color: #fbbf24;
  font-size: 14px;
  letter-spacing: .2em;
}

.fcl-book-art-cover > small {
  margin-top: 16px;
  color: #9db4d5;
  font-size: 6px;
  letter-spacing: .14em;
  font-weight: 900;
}

.fcl-book-art-caption {
  position: absolute;
  bottom: -6px;
  color: var(--mem-subtle);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .2em;
}

.fcl-book-stats-section {
  background: var(--mem-bg);
  border-bottom: 1px solid var(--mem-border);
}

.fcl-book-stats {
  display: grid;
  grid-template-columns: repeat(4,minmax(0,1fr));
}

.fcl-book-stat {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 17px 20px;
  min-width: 0;
}

.fcl-book-stat:first-child {
  padding-left: 0;
}

.fcl-book-stat + .fcl-book-stat {
  border-left: 1px solid var(--mem-border);
}

.fcl-book-stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 37px;
  height: 37px;
  flex-shrink: 0;
  border-radius: 11px;
  color: #1877F2;
  background: var(--mem-blue-soft);
}

.fcl-book-stat > div {
  min-width: 0;
}

.fcl-book-stat strong {
  display: block;
  color: var(--mem-heading);
  font-size: 23px;
  line-height: 1.1;
  font-weight: 950;
}

.fcl-book-stat div > span {
  display: block;
  margin-top: 5px;
  color: var(--mem-muted);
  font-size: 10px;
  font-weight: 700;
}

.fcl-book-workspace-section {
  padding: 28px 0 36px;
  background: var(--mem-bg);
  scroll-margin-top: 72px;
}

.fcl-book-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 17px;
}

.fcl-book-section-eyebrow {
  color: #1877F2;
  font-size: 9px;
  font-weight: 950;
  letter-spacing: .16em;
}

.fcl-book-section-heading h2 {
  margin: 7px 0 0;
  color: var(--mem-heading);
  font-size: clamp(22px,2.5vw,29px);
  line-height: 1.4;
  font-weight: 950;
  letter-spacing: -.035em;
}

.fcl-book-count-badge {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 9px 13px;
  border-radius: 10px;
  border: 1px solid var(--mem-border);
  background: var(--mem-card);
  color: var(--mem-heading);
  font-size: 18px;
  font-weight: 950;
}

.fcl-book-count-badge small {
  color: var(--mem-muted);
  font-size: 9px;
  font-weight: 900;
  letter-spacing: .06em;
}

.fcl-book-filter-panel {
  position: sticky;
  top: 72px;
  z-index: 30;
  padding: 13px;
  border: 1px solid var(--mem-border);
  border-radius: 15px;
  background: var(--mem-card);
  box-shadow: var(--mem-shadow);
}

.fcl-book-category-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 1px 11px;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}

.fcl-book-category-scroll::-webkit-scrollbar {
  display: none;
}

.fcl-book-category-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 8px;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  background: var(--mem-secondary);
  color: var(--mem-muted);
  font-size: 11px;
  font-weight: 850;
  white-space: nowrap;
  transition: color .2s ease, background .2s ease, border-color .2s ease, transform .2s ease;
}

.fcl-book-category-tab:hover {
  color: #1877F2;
  border-color: rgba(24,119,242,.4);
}

.fcl-book-category-tab.active {
  color: #ffffff;
  border-color: #1877F2;
  background: linear-gradient(135deg, #1877F2, #0866dc);
  box-shadow: 0 5px 13px rgba(24,119,242,.18);
}

.fcl-book-category-tab small {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 21px;
  height: 20px;
  padding: 0 5px;
  border-radius: 5px;
  color: inherit;
  background: rgba(100,116,139,.12);
  font-size: 9px;
  font-weight: 950;
}

.fcl-book-category-tab.active small {
  background: rgba(255,255,255,.2);
}

.fcl-book-filter-bottom {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 11px;
  border-top: 1px solid var(--mem-border);
}

.fcl-book-search {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.fcl-book-search > svg {
  position: absolute;
  left: 13px;
  color: var(--mem-muted);
  pointer-events: none;
}

.fcl-book-search input {
  width: 100%;
  min-height: 42px;
  padding: 10px 40px;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  outline: none;
  background: var(--mem-secondary);
  color: var(--mem-heading);
  font-size: 12px;
  transition: border-color .2s ease;
}

.fcl-book-search input:focus {
  border-color: #1877F2;
}

.fcl-book-search input::placeholder {
  color: var(--mem-subtle);
}

.fcl-book-search input:disabled {
  opacity: .6;
  cursor: not-allowed;
}

.fcl-book-search > button {
  position: absolute;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 27px;
  height: 27px;
  border: 0;
  border-radius: 7px;
  background: var(--mem-card-raised);
  color: var(--mem-muted);
}

.fcl-book-sort {
  position: relative;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.fcl-book-sort > svg {
  position: absolute;
  left: 12px;
  color: #1877F2;
  pointer-events: none;
}

.fcl-book-sort select {
  min-height: 42px;
  padding: 10px 27px 10px 37px;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  background: var(--mem-secondary);
  color: var(--mem-heading);
  font-size: 11px;
  font-weight: 850;
  cursor: pointer;
}

.fcl-book-main-area {
  margin-top: 15px;
}

.fcl-book-workspace {
  display: grid;
  grid-template-columns: minmax(280px,.82fr) minmax(0,1.6fr);
  gap: 14px;
  height: 650px;
  min-height: 0;
}

.fcl-book-library {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--mem-border);
  border-radius: 16px;
  background: var(--mem-card);
  box-shadow: var(--mem-shadow);
}

.fcl-library-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  padding: 17px 18px;
  border-bottom: 1px solid var(--mem-border);
}

.fcl-library-header > div > span {
  color: #1877F2;
  font-size: 9px;
  font-weight: 950;
  letter-spacing: .13em;
}

.fcl-library-header h3 {
  margin: 5px 0 0;
  color: var(--mem-heading);
  font-size: 17px;
  font-weight: 950;
}

.fcl-library-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 35px;
  height: 35px;
  padding: 0 8px;
  border-radius: 10px;
  background: var(--mem-blue-soft);
  color: #1877F2;
  font-size: 13px;
  font-weight: 950;
}

.fcl-library-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--mem-border) transparent;
}

.fcl-library-item {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 15px 15px;
  border: 0;
  border-bottom: 1px solid var(--mem-border);
  background: transparent;
  color: var(--mem-text);
  text-align: left;
  transition: background .2s ease;
}

.fcl-library-item:hover {
  background: var(--mem-secondary);
}

.fcl-library-item.active {
  background: var(--mem-blue-soft);
}

.fcl-library-item.active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: #1877F2;
}

.fcl-library-item-number {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 33px;
  height: 33px;
  flex-shrink: 0;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  background: var(--mem-secondary);
  color: var(--mem-subtle);
  font-size: 11px;
  font-weight: 950;
}

.fcl-library-item.active .fcl-library-item-number {
  color: #1877F2;
  border-color: rgba(24,119,242,.3);
  background: var(--mem-card);
}

.fcl-library-item-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.fcl-library-item-category {
  color: #1877F2;
  font-size: 9px;
  font-weight: 900;
}

.fcl-library-item-main > strong {
  display: -webkit-box;
  margin-top: 5px;
  color: var(--mem-heading);
  font-size: 13px;
  line-height: 1.55;
  font-weight: 900;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}

.fcl-library-item-main > small {
  margin-top: 5px;
  color: var(--mem-muted);
  font-size: 10px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.fcl-library-item-preview {
  display: -webkit-box;
  margin-top: 7px;
  color: var(--mem-subtle);
  font-size: 10px;
  line-height: 1.6;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.fcl-library-item-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  color: var(--mem-subtle);
  transition: transform .2s ease, color .2s ease;
}

.fcl-library-item:hover .fcl-library-item-arrow {
  transform: translateX(3px);
  color: #1877F2;
}

.fcl-library-item.active .fcl-library-item-arrow {
  color: #1877F2;
}

.fcl-library-load-more {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: calc(100% - 24px);
  margin: 12px;
  padding: 12px;
  border: 1px dashed rgba(24,119,242,.35);
  border-radius: 9px;
  background: var(--mem-blue-soft);
  color: #1877F2;
  font-size: 11px;
  font-weight: 900;
}

.fcl-library-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 15px;
  border-top: 1px solid var(--mem-border);
  background: var(--mem-secondary);
}

.fcl-library-footer > span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--mem-subtle);
  font-size: 9px;
  font-weight: 900;
  letter-spacing: .08em;
}

.fcl-library-footer button {
  padding: 5px;
  border: 0;
  background: transparent;
  color: #1877F2;
  font-size: 10px;
  font-weight: 850;
}

.fcl-library-list.expanded .fcl-library-item {
  padding-block: 20px;
}

.fcl-book-reader {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--mem-border);
  border-radius: 16px;
  background: var(--mem-card);
  box-shadow: var(--mem-shadow);
}

.fcl-reader-toolbar {
  position: sticky;
  top: 0;
  z-index: 15;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 61px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--mem-border);
  background: var(--mem-card);
}

.fcl-reader-toolbar-left,
.fcl-reader-toolbar-right {
  display: flex;
  align-items: center;
  gap: 9px;
}

.fcl-reader-toolbar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.fcl-reader-brand-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(135deg, #1877F2, #0755ba);
  color: white;
}

.fcl-reader-toolbar-brand strong {
  display: block;
  color: var(--mem-heading);
  font-size: 10px;
  font-weight: 950;
  letter-spacing: .06em;
}

.fcl-reader-toolbar-brand small {
  display: block;
  margin-top: 3px;
  color: var(--mem-subtle);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .12em;
}

.fcl-reader-page-count {
  margin-right: 5px;
  color: var(--mem-heading);
  font-size: 13px;
  font-weight: 950;
  white-space: nowrap;
}

.fcl-reader-page-count span {
  color: var(--mem-subtle);
}

.fcl-reader-icon-button,
.fcl-reader-mobile-back,
.fcl-reader-mobile-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  background: var(--mem-secondary);
  color: var(--mem-text);
  transition: color .2s ease, border-color .2s ease, background .2s ease;
}

.fcl-reader-icon-button:hover {
  color: #1877F2;
  border-color: rgba(24,119,242,.4);
}

.fcl-reader-icon-button.speech-btn.speaking {
  background: #1877F2;
  color: #ffffff;
  border-color: #1877F2;
  animation: fclBookPulse 1.5s infinite;
}

.fcl-reader-icon-button:disabled {
  opacity: .4;
}

.fcl-reader-mobile-back,
.fcl-reader-mobile-close {
  display: none;
}

.fcl-reader-book-shell {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: 11px;
  overflow: hidden;
  background: linear-gradient(135deg, var(--mem-secondary), var(--mem-card));
}

.fcl-reader-book-spine {
  position: absolute;
  z-index: 2;
  left: 11px;
  top: 11px;
  bottom: 11px;
  width: 8px;
  pointer-events: none;
  background: linear-gradient(90deg, rgba(0,0,0,.12), rgba(255,255,255,.04), transparent);
}

.fcl-reader-page-motion {
  height: 100%;
  transform-origin: left center;
  animation: fclBookPageTurn .42s cubic-bezier(.2,.7,.2,1) both;
}

.fcl-reader-scroll {
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--mem-book-line);
  border-radius: 8px;
  background: var(--mem-book-paper);
  scrollbar-width: thin;
  scrollbar-color: var(--mem-book-line) transparent;
}

.fcl-reader-paper {
  position: relative;
  min-height: 100%;
  padding: 30px 38px 40px;
  color: var(--mem-book-ink);
  background-image: linear-gradient(90deg, transparent, rgba(245,158,11,.012));
}

.fcl-reader-paper-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
}

.fcl-reader-paper-top > span:last-child {
  color: var(--mem-subtle);
  font-size: 9px;
  font-weight: 900;
  letter-spacing: .12em;
}

.fcl-book-category {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 100%;
  padding: 6px 9px;
  border: 1px solid;
  border-radius: 7px;
  font-size: 10px;
  font-weight: 900;
  overflow-wrap: anywhere;
}

.fcl-book-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.fcl-book-category.tone-blue {
  color: #3b82f6;
  background: rgba(24,119,242,.08);
  border-color: rgba(24,119,242,.2);
}

.fcl-book-category.tone-gold {
  color: #d97706;
  background: rgba(245,158,11,.08);
  border-color: rgba(245,158,11,.2);
}

.fcl-book-category.tone-pink {
  color: #ec4899;
  background: rgba(236,72,153,.07);
  border-color: rgba(236,72,153,.2);
}

.fcl-book-category.tone-green {
  color: #16a34a;
  background: rgba(34,197,94,.07);
  border-color: rgba(34,197,94,.2);
}

.fcl-book-category.tone-purple {
  color: #a855f7;
  background: rgba(168,85,247,.07);
  border-color: rgba(168,85,247,.2);
}

.fcl-book-category.tone-cyan {
  color: #0891b2;
  background: rgba(34,211,238,.07);
  border-color: rgba(34,211,238,.2);
}

.fcl-reader-title-section {
  margin-top: 26px;
  text-align: center;
}

.fcl-reader-chapter {
  color: #b88637;
  font-size: 9px;
  font-weight: 950;
  letter-spacing: .17em;
}

.fcl-reader-title-section h2 {
  max-width: 650px;
  margin: 12px auto 0;
  color: var(--mem-heading);
  font-size: clamp(22px,2.3vw,29px);
  line-height: 1.5;
  font-weight: 950;
  letter-spacing: -.025em;
  overflow-wrap: anywhere;
}

.fcl-reader-author-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 7px 17px;
  margin-top: 13px;
  color: var(--mem-muted);
  font-size: 11px;
  font-weight: 750;
}

.fcl-reader-speech {
  max-width: 560px;
  margin: 16px auto 0;
}

.fcl-reader-speech .sp-bar {
  margin-top: 0;
  justify-content: center;
}

.fcl-reader-speech .sp-source {
  margin-left: 0;
}

.fcl-reader-ornament {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 24px 0;
}

.fcl-reader-ornament > span {
  width: 65px;
  height: 1px;
  background: var(--mem-book-line);
}

.fcl-reader-ornament > strong {
  color: #d6a24a;
  font-size: 13px;
}

.fcl-reader-summary {
  margin-bottom: 24px;
  padding: 15px 18px;
  border-left: 3px solid #d6a24a;
  border-radius: 0 8px 8px 0;
  background: rgba(245,158,11,.055);
}

.fcl-reader-summary > span {
  color: #d6a24a;
  font-size: 11px;
  font-weight: 950;
}

.fcl-reader-summary p {
  margin: 8px 0 0;
  color: var(--mem-book-ink);
  font-size: 12px;
  line-height: 1.95;
  overflow-wrap: anywhere;
}

.fcl-reader-story-content {
  color: var(--mem-book-ink);
  font-size: var(--reader-font-size,16px);
  line-height: 2.05;
  overflow-wrap: anywhere;
}

.fcl-book-story {
  min-width: 0;
}

.fcl-book-paragraph {
  margin: 0;
  line-height: inherit;
  color: inherit;
}

.fcl-book-paragraph + .fcl-book-paragraph {
  margin-top: 10px;
}

.fcl-book-space {
  height: 15px;
}

.fcl-book-story-heading {
  margin: 23px 0 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--mem-book-line);
  color: #1877F2;
  font-size: 1.03em;
  font-weight: 950;
  line-height: 1.6;
}

.fcl-book-dialogue {
  margin: 9px 0;
  padding: 9px 12px;
  border-left: 2px solid rgba(24,119,242,.5);
  border-radius: 0 7px 7px 0;
  background: rgba(24,119,242,.055);
  line-height: inherit;
}

.fcl-book-dialogue strong {
  color: #1877F2;
  font-weight: 950;
}

.fcl-book-highlight {
  color: #d6a24a;
  font-weight: 950;
  background: rgba(245,158,11,.07);
  padding: 1px 3px;
  border-radius: 3px;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}

.fcl-book-empty-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 170px;
  color: var(--mem-muted);
  text-align: center;
}

.fcl-book-empty-content p {
  font-size: 12px;
  line-height: 1.8;
}

.fcl-reader-story-end {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 45px;
  padding-top: 22px;
  border-top: 1px solid var(--mem-book-line);
  text-align: center;
}

.fcl-reader-story-end > span {
  color: #d6a24a;
  font-size: 17px;
}

.fcl-reader-story-end p {
  margin: 0;
  color: var(--mem-muted);
  font-size: 12px;
  font-weight: 750;
}

.fcl-reader-story-end small {
  color: var(--mem-subtle);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .13em;
}

.fcl-reader-progress {
  height: 3px;
  background: var(--mem-border);
}

.fcl-reader-progress > span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #1877F2, #22d3ee);
  transition: width .12s linear;
}

.fcl-reader-footer {
  position: sticky;
  bottom: 0;
  z-index: 15;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  min-height: 64px;
  padding: 10px 15px;
  border-top: 1px solid var(--mem-border);
  background: var(--mem-card);
  box-shadow: 0 -8px 20px rgba(0,0,0,.06);
}

.fcl-reader-navigation {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.fcl-reader-nav-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 8px 11px;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  background: var(--mem-secondary);
  color: var(--mem-heading);
  font-size: 11px;
  font-weight: 850;
  transition: background .2s ease, color .2s ease, border-color .2s ease;
}

.fcl-reader-nav-button:hover:not(:disabled) {
  border-color: #1877F2;
  color: #1877F2;
}

.fcl-reader-nav-button.next {
  background: #1877F2;
  border-color: #1877F2;
  color: white;
}

.fcl-reader-nav-button.next:hover:not(:disabled) {
  background: #0866dc;
  color: white;
}

.fcl-reader-nav-button:disabled {
  opacity: .4;
}

.fcl-reader-navigation-center {
  color: var(--mem-muted);
  font-size: 10px;
  font-weight: 850;
  white-space: nowrap;
}

.fcl-reader-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 8px 10px;
  border: 1px solid var(--mem-border);
  border-radius: 9px;
  background: var(--mem-secondary);
  color: var(--mem-muted);
  font-size: 10px;
  font-weight: 850;
}

.fcl-reader-original-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 8px 11px;
  border: 1px solid rgba(24,119,242,.2);
  border-radius: 9px;
  background: var(--mem-blue-soft);
  color: #1877F2;
  font-size: 10px;
  font-weight: 900;
  text-decoration: none;
}

.fcl-reader-archive-label {
  color: var(--mem-subtle);
  font-size: 10px;
  font-weight: 750;
}

.fcl-book-series-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
  padding: 11px 14px;
  border: 1px solid var(--mem-border);
  border-radius: 11px;
  background: var(--mem-card);
}

.fcl-book-series-breadcrumb button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1877F2;
  font-size: 11px;
  font-weight: 900;
}

.fcl-book-series-breadcrumb > span {
  color: var(--mem-subtle);
}

.fcl-book-series-breadcrumb > strong {
  flex: 1;
  min-width: 0;
  color: var(--mem-heading);
  font-size: 12px;
  font-weight: 900;
}

.fcl-book-series-breadcrumb > small {
  color: var(--mem-muted);
  font-size: 10px;
}

.fcl-book-series-area {
  margin-top: 17px;
}

.fcl-book-area-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 15px;
}

.fcl-book-area-heading > div > span {
  color: #1877F2;
  font-size: 9px;
  font-weight: 950;
  letter-spacing: .13em;
}

.fcl-book-area-heading h3 {
  margin: 5px 0 0;
  color: var(--mem-heading);
  font-size: 20px;
  font-weight: 950;
}

.fcl-book-area-heading > small {
  color: var(--mem-muted);
  font-size: 11px;
  font-weight: 850;
}

.fcl-book-series-grid {
  display: grid;
  grid-template-columns: repeat(4,minmax(0,1fr));
  gap: 13px;
}

.fcl-book-series-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 225px;
  padding: 17px;
  overflow: hidden;
  border: 1px solid var(--mem-border);
  border-radius: 14px;
  background: var(--mem-card);
  color: var(--mem-text);
  text-align: left;
  box-shadow: var(--mem-shadow);
  transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
}

.fcl-book-series-card:hover {
  transform: translateY(-4px);
  border-color: rgba(24,119,242,.4);
  box-shadow: 0 18px 35px rgba(24,119,242,.08);
}

.fcl-book-series-card::before {
  content: "";
  position: absolute;
  width: 160px;
  height: 160px;
  top: -90px;
  right: -70px;
  border-radius: 50%;
  background: var(--mem-blue-soft);
  filter: blur(30px);
  pointer-events: none;
}

.fcl-book-series-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
}

.fcl-book-series-top > span:first-child {
  color: var(--mem-subtle);
  font-size: 9px;
  font-weight: 950;
  letter-spacing: .1em;
}

.fcl-book-series-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 7px;
  border-radius: 6px;
  color: #16a34a;
  background: rgba(34,197,94,.08);
  font-size: 9px;
  font-weight: 850;
}

.fcl-book-series-status.completed {
  color: #1877F2;
  background: var(--mem-blue-soft);
}

.fcl-book-series-status > span {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.fcl-book-series-symbol {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 19px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--mem-border);
  color: #1877F2;
}

.fcl-book-series-symbol strong {
  color: var(--mem-border);
  font-size: 29px;
  font-weight: 950;
}

.fcl-book-series-card h3 {
  position: relative;
  z-index: 1;
  display: -webkit-box;
  margin: 15px 0 7px;
  color: var(--mem-heading);
  font-size: 16px;
  line-height: 1.5;
  font-weight: 950;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow-wrap: anywhere;
}

.fcl-book-series-card > p {
  position: relative;
  z-index: 1;
  margin: 0;
  color: var(--mem-muted);
  font-size: 11px;
}

.fcl-book-series-footer {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  padding-top: 13px;
}

.fcl-book-series-footer > span:first-child {
  color: var(--mem-muted);
  font-size: 11px;
  font-weight: 850;
}

.fcl-book-series-footer > span:last-child {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #1877F2;
  font-size: 11px;
  font-weight: 950;
}

.fcl-book-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-top: 14px;
  padding: 13px 16px;
  border: 1px solid rgba(239,68,68,.22);
  border-radius: 11px;
  background: rgba(239,68,68,.055);
}

.fcl-book-error strong {
  color: #ef4444;
  font-size: 12px;
  font-weight: 950;
}

.fcl-book-error p {
  margin: 4px 0 0;
  color: var(--mem-text);
  font-size: 11px;
}

.fcl-book-error button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  padding: 9px 12px;
  border: 1px solid rgba(239,68,68,.25);
  border-radius: 8px;
  background: var(--mem-card);
  color: #ef4444;
  font-size: 10px;
  font-weight: 900;
}

.fcl-book-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 330px;
  margin-top: 15px;
  padding: 35px 20px;
  border: 1px dashed var(--mem-border);
  border-radius: 15px;
  background: var(--mem-secondary);
  text-align: center;
}

.fcl-book-empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 65px;
  height: 65px;
  border-radius: 17px;
  color: #1877F2;
  background: var(--mem-blue-soft);
}

.fcl-book-empty h3 {
  margin: 17px 0 0;
  color: var(--mem-heading);
  font-size: 18px;
  font-weight: 950;
}

.fcl-book-empty p {
  max-width: 420px;
  margin: 9px 0 19px;
  color: var(--mem-muted);
  font-size: 12px;
  line-height: 1.9;
}

.fcl-book-loading {
  display: grid;
  grid-template-columns: minmax(280px,.82fr) minmax(0,1.6fr);
  gap: 14px;
  height: 620px;
  margin-top: 15px;
}

.fcl-book-loading-side,
.fcl-book-loading-main {
  padding: 20px;
  border: 1px solid var(--mem-border);
  border-radius: 15px;
  background: var(--mem-card);
}

.fcl-book-loading-item {
  display: flex;
  gap: 13px;
  margin-bottom: 22px;
}

.fcl-book-loading-item > span {
  width: 37px;
  height: 37px;
  flex-shrink: 0;
}

.fcl-book-loading-item > div {
  flex: 1;
}

.fcl-book-loading-item > div > span:first-child {
  display: block;
  width: 75%;
  height: 15px;
}

.fcl-book-loading-item > div > span:last-child {
  display: block;
  width: 55%;
  height: 10px;
  margin-top: 10px;
}

.fcl-book-loading-main > span {
  display: block;
  height: 15px;
  margin: 0 auto 20px;
}

.fcl-book-loading-main > span:nth-child(1) {
  width: 28%;
  height: 22px;
  margin-top: 45px;
}

.fcl-book-loading-main > span:nth-child(2) {
  width: 65%;
  height: 35px;
  margin-bottom: 45px;
}

.fcl-book-loading-main > span:nth-child(3) {
  width: 90%;
}

.fcl-book-loading-main > span:nth-child(4) {
  width: 85%;
}

.fcl-book-loading-main > span:nth-child(5) {
  width: 92%;
}

.fcl-book-skeleton {
  border-radius: 7px;
  background: linear-gradient(90deg, var(--mem-secondary) 20%, var(--mem-card-raised) 50%, var(--mem-secondary) 80%);
  background-size: 200% 100%;
  animation: fclBookSkeleton 1.5s ease infinite;
}

.fcl-book-bottom-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-top: 22px;
  padding: 17px 19px;
  border: 1px solid var(--mem-border);
  border-radius: 13px;
  background: var(--mem-secondary);
}

.fcl-book-bottom-note > div {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.fcl-book-bottom-symbol {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 33px;
  height: 33px;
  flex-shrink: 0;
  border-radius: 10px;
  background: rgba(245,158,11,.09);
  color: #d6a24a;
  font-size: 16px;
}

.fcl-book-bottom-note p {
  margin: 0;
  color: var(--mem-muted);
  font-size: 12px;
  line-height: 1.7;
}

.fcl-book-bottom-note p strong {
  color: var(--mem-heading);
}

.fcl-book-bottom-note > a {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  flex-shrink: 0;
  color: #1877F2;
  font-size: 11px;
  font-weight: 900;
  text-decoration: none;
}

@keyframes fclBookPageTurn {
  from {
    opacity: .35;
    transform: perspective(1200px) rotateY(-7deg) translateX(13px);
    filter: blur(2px);
  }
  to {
    opacity: 1;
    transform: perspective(1200px) rotateY(0) translateX(0);
    filter: blur(0);
  }
}

@keyframes fclBookFloat {
  0%, 100% {
    transform: translateY(0) rotate(-9deg);
  }
  50% {
    transform: translateY(-9px) rotate(-6deg);
  }
}

@keyframes fclBookRotate {
  to {
    transform: rotate(360deg);
  }
}

@keyframes fclBookPulse {
  0%, 100% {
    box-shadow: 0 0 0 5px rgba(24,119,242,.1);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(24,119,242,.035);
  }
}

@keyframes fclBookSkeleton {
  to {
    background-position-x: -200%;
  }
}

@media (max-width: 1100px) {
  .fcl-book-workspace {
    grid-template-columns: minmax(250px,.9fr) minmax(0,1.4fr);
  }
  .fcl-book-series-grid {
    grid-template-columns: repeat(3,minmax(0,1fr));
  }
  .fcl-reader-footer {
    flex-wrap: wrap;
  }
  .fcl-reader-actions {
    margin-left: auto;
  }
  .fcl-reader-paper {
    padding: 26px;
  }
}

@media (max-width: 767px) {
  .fcl-book-container {
    width: min(100% - 24px, 1320px);
  }

  .fcl-book-hero {
    padding-top: 64px;
  }

  .fcl-book-hero-layout {
    display: block;
    min-height: auto;
    padding: 38px 0 30px;
  }

  .fcl-book-hero-art {
    display: none;
  }

  .fcl-book-hero-eyebrow {
    font-size: 8px;
    letter-spacing: .1em;
  }

  .fcl-book-hero-content h1 {
    margin-top: 13px;
    font-size: clamp(29px,7vw,38px);
    line-height: 1.25;
  }

  .fcl-book-hero-content h1 span {
    margin-top: 4px;
    font-size: clamp(23px,5.8vw,31px);
  }

  .fcl-book-hero-content > p {
    margin-top: 12px;
    font-size: 11px;
    line-height: 1.85;
  }

  .fcl-book-hero-actions {
    margin-top: 17px;
  }

  .fcl-book-primary,
  .fcl-book-secondary {
    min-height: 40px;
    padding: 9px 13px;
    font-size: 11px;
  }

  .fcl-book-hero-square.square-one {
    right: -40px;
  }

  .fcl-book-hero-square.square-two {
    right: 15%;
  }

  .fcl-book-stats {
    grid-template-columns: repeat(4,minmax(0,1fr));
  }

  .fcl-book-stat {
    flex-direction: column;
    justify-content: center;
    gap: 6px;
    padding: 12px 4px;
    text-align: center;
  }

  .fcl-book-stat:first-child {
    padding-left: 4px;
  }

  .fcl-book-stat-icon {
    width: 29px;
    height: 29px;
    border-radius: 9px;
  }

  .fcl-book-stat-icon svg {
    width: 15px;
    height: 15px;
  }

  .fcl-book-stat strong {
    font-size: 18px;
  }

  .fcl-book-stat div > span {
    margin-top: 4px;
    font-size: 8px;
    line-height: 1.4;
  }

  .fcl-book-workspace-section {
    padding: 21px 0 30px;
  }

  .fcl-book-section-heading {
    margin-bottom: 13px;
  }

  .fcl-book-section-eyebrow {
    font-size: 8px;
  }

  .fcl-book-section-heading h2 {
    margin-top: 5px;
    font-size: 21px;
  }

  .fcl-book-count-badge {
    padding: 7px 9px;
    font-size: 15px;
  }

  .fcl-book-count-badge small {
    font-size: 7px;
  }

  .fcl-book-filter-panel {
    padding: 10px;
    border-radius: 13px;
  }

  .fcl-book-category-scroll {
    gap: 7px;
    padding-bottom: 10px;
  }

  .fcl-book-category-tab {
    min-height: 34px;
    padding: 7px 10px;
    font-size: 10px;
  }

  .fcl-book-filter-bottom {
    gap: 8px;
    padding-top: 10px;
  }

  .fcl-book-search input {
    min-height: 40px;
    font-size: 11px;
  }

  .fcl-book-sort select {
    min-height: 40px;
    max-width: 120px;
    padding-right: 15px;
    font-size: 10px;
  }

  .fcl-book-main-area {
    margin-top: 12px;
  }

  .fcl-book-workspace {
    display: block;
    height: auto;
  }

  .fcl-book-library {
    border-radius: 14px;
  }

  .fcl-library-header {
    padding: 14px;
  }

  .fcl-library-header h3 {
    font-size: 16px;
  }

  .fcl-library-list {
    max-height: 440px;
    overflow-y: auto;
    scrollbar-width: thin;
  }

  .fcl-library-item {
    gap: 11px;
    padding: 13px;
  }

  .fcl-library-item-number {
    width: 34px;
    height: 34px;
  }

  .fcl-library-item-main > strong {
    font-size: 13px;
  }

  .fcl-library-item-main > small {
    font-size: 10px;
  }

  .fcl-library-item-preview {
    font-size: 10px;
    -webkit-line-clamp: 1;
  }

  .fcl-library-footer {
    padding: 11px 13px;
  }

  .fcl-book-reader {
    display: none;
  }

  .fcl-book-reader.mobile-open {
    position: fixed;
    z-index: 99999;
    inset: 0;
    display: flex;
    width: 100%;
    height: 100dvh;
    border: 0;
    border-radius: 0;
    background: var(--mem-card);
    animation: fclMobileReaderEnter .3s cubic-bezier(.2,.8,.2,1) both;
  }

  .fcl-reader-toolbar {
    min-height: 58px;
    padding: 9px 12px;
    padding-top: max(9px, env(safe-area-inset-top));
  }

  .fcl-reader-mobile-back,
  .fcl-reader-mobile-close {
    display: flex;
  }

  .fcl-reader-toolbar-brand {
    gap: 8px;
  }

  .fcl-reader-brand-icon {
    width: 31px;
    height: 31px;
  }

  .fcl-reader-toolbar-brand strong {
    font-size: 9px;
  }

  .fcl-reader-toolbar-brand small {
    font-size: 7px;
  }

  .fcl-reader-toolbar-right {
    gap: 5px;
  }

  .fcl-reader-page-count {
    font-size: 11px;
  }

  .fcl-reader-icon-button {
    width: 29px;
    height: 29px;
  }

  .fcl-reader-mobile-close {
    width: 30px;
    height: 30px;
  }

  .fcl-reader-book-shell {
    padding: 7px;
    min-height: 0;
  }

  .fcl-reader-book-spine {
    left: 7px;
    top: 7px;
    bottom: 7px;
    width: 5px;
  }

  .fcl-reader-paper {
    padding: 24px 19px 35px;
  }

  .fcl-reader-paper-top > span:last-child {
    font-size: 8px;
  }

  .fcl-reader-title-section {
    margin-top: 22px;
  }

  .fcl-reader-chapter {
    font-size: 8px;
  }

  .fcl-reader-title-section h2 {
    margin-top: 10px;
    font-size: 23px;
    line-height: 1.5;
  }

  .fcl-reader-author-row {
    gap: 6px 13px;
    margin-top: 11px;
    font-size: 10px;
  }

  .fcl-reader-ornament {
    margin: 20px 0;
  }

  .fcl-reader-summary {
    padding: 13px;
    margin-bottom: 20px;
  }

  .fcl-reader-summary p {
    font-size: 12px;
  }

  .fcl-reader-story-content {
    line-height: 2.05;
  }

  .fcl-reader-footer {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    min-height: auto;
    padding: 9px 12px max(10px, env(safe-area-inset-bottom));
  }

  .fcl-reader-navigation {
    justify-content: space-between;
  }

  .fcl-reader-nav-button {
    min-height: 38px;
    padding: 9px 13px;
  }

  .fcl-reader-actions {
    justify-content: center;
    margin-left: 0;
  }

  .fcl-reader-action-button,
  .fcl-reader-original-link {
    flex: 1;
    min-height: 35px;
  }

  .fcl-book-series-grid {
    grid-template-columns: repeat(2,minmax(0,1fr));
    gap: 10px;
  }

  .fcl-book-series-card {
    min-height: 205px;
    padding: 13px;
  }

  .fcl-book-series-card h3 {
    font-size: 14px;
  }

  .fcl-book-series-symbol {
    margin-top: 15px;
  }

  .fcl-book-series-symbol strong {
    font-size: 25px;
  }

  .fcl-book-series-status {
    max-width: 95px;
    font-size: 8px;
    overflow: hidden;
  }

  .fcl-book-series-footer > span:first-child {
    font-size: 10px;
  }

  .fcl-book-series-footer > span:last-child {
    font-size: 10px;
  }

  .fcl-book-series-breadcrumb {
    padding: 10px 12px;
  }

  .fcl-book-loading {
    display: block;
    height: 440px;
  }

  .fcl-book-loading-main {
    display: none;
  }

  .fcl-book-loading-side {
    height: 100%;
    overflow: hidden;
  }

  .fcl-book-bottom-note {
    gap: 10px;
    margin-top: 16px;
    padding: 13px;
  }

  .fcl-book-bottom-note p {
    font-size: 10px;
  }

  .fcl-book-bottom-note > a {
    font-size: 10px;
  }
}

@media (max-width: 767px) {
  .fcl-book-hero { padding-top: 56px; }
  .fcl-book-hero-layout { padding: 22px 0 16px; }
  .fcl-book-hero-content h1 { margin-top: 9px; line-height: 1.18; }
  .fcl-book-hero-content > p { margin-top: 8px; line-height: 1.6; }
  .fcl-book-hero-actions { margin-top: 12px; }
  .fcl-book-stat { padding: 8px 2px; }
  .fcl-book-workspace-section { padding: 14px 0 22px; }
  .fcl-book-section-heading { margin-bottom: 9px; }

  .fcl-book-filter-panel { position: static; padding: 8px; }
  .fcl-book-category-scroll { flex-wrap: wrap; overflow: visible; gap: 5px; padding: 0 0 8px; }
  .fcl-book-category-tab { min-height: 30px; padding: 5px 8px; gap: 5px; font-size: 10px; }
  .fcl-book-category-tab small { min-width: 17px; height: 16px; font-size: 8px; }
  .fcl-book-filter-bottom { gap: 6px; padding-top: 8px; width: 100%; }
  .fcl-book-search { min-width: 0; }
  .fcl-book-search input { min-width: 0; min-height: 36px; padding: 6px 30px 6px 32px; }
  .fcl-book-search > svg { left: 10px; }
  .fcl-book-sort > svg { left: 9px; }
  .fcl-book-sort select { min-height: 36px; max-width: 104px; padding: 6px 16px 6px 28px; font-size: 10px; }

  .fcl-library-list { max-height: 380px; }
  .fcl-library-item { padding: 10px 12px; }
  .fcl-library-item-main > strong { line-height: 1.4; }
  .fcl-reader-paper { padding: 18px 16px 26px; }
  .fcl-reader-title-section { margin-top: 14px; }
  .fcl-reader-title-section h2 { font-size: 21px; line-height: 1.38; }
  .fcl-reader-speech { margin-top: 12px; }
  .fcl-reader-ornament { margin: 14px 0; }
  .fcl-reader-summary { padding: 11px 13px; margin-bottom: 14px; }
  .fcl-reader-summary p { line-height: 1.7; }
  .fcl-reader-story-content { line-height: 1.75; }
  .fcl-book-paragraph + .fcl-book-paragraph { margin-top: 5px; }
  .fcl-book-space { height: 7px; }
  .fcl-book-story-heading { margin: 14px 0 8px; padding-bottom: 6px; }
  .fcl-book-dialogue { margin: 6px 0; padding: 7px 10px; }
  .fcl-reader-story-end { margin-top: 26px; padding-top: 16px; }
  .fcl-book-bottom-note { margin-top: 12px; padding: 11px; }
}

@media (max-width: 380px) {
  .fcl-book-hero-content h1 {
    font-size: 27px;
  }
  .fcl-book-hero-content h1 span {
    font-size: 21px;
  }
  .fcl-book-stat div > span {
    font-size: 7px;
  }
  .fcl-reader-toolbar-brand small {
    display: none;
  }
  .fcl-reader-toolbar-brand strong {
    font-size: 8px;
  }
  .fcl-reader-brand-icon {
    width: 28px;
    height: 28px;
  }
  .fcl-reader-page-count {
    margin-right: 0;
    font-size: 10px;
  }
  .fcl-reader-icon-button {
    width: 27px;
    height: 27px;
  }
  .fcl-book-series-grid {
    gap: 8px;
  }
  .fcl-book-series-card {
    padding: 11px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .fcl-memory-book-page *,
  .fcl-memory-book-page *::before,
  .fcl-memory-book-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

// মূল পেজের স্টাইল + পড়ে শোনানোর বারের স্টাইল (LibraryDesktop থেকে আসা)
const STADIUM_MOBILE_STYLES = `
/* FCL Stadium Archive — common palette + phone-first cover gallery */
.fcl-memory-book-page { --mem-accent:#6ee7b7; --mem-accent-ink:#a7f3d0; }
.fcl-memory-light { --mem-accent:#047857; --mem-accent-ink:#047857; }
.fcl-book-hero { background:linear-gradient(110deg,rgba(3,15,32,.94),rgba(5,27,41,.73)),url('/fcl-header-stadium.webp') center 42%/cover no-repeat; }
.fcl-book-hero-content h1,.fcl-book-hero-content > p { color:#f1f5f9; }
.fcl-book-hero-eyebrow { color:#dcfce7; background:#071c2c; border:1px solid #3a795e; padding:6px 10px; border-radius:30px; }
.fcl-book-hero-content h1 span { background-image:linear-gradient(95deg,#6ee7b7,#bef264,#34d399,#6ee7b7); background-size:220% 100%; animation:memTitleGlow 8s linear infinite; }
@keyframes memTitleGlow { to { background-position:220% 0; } }
.fcl-book-live-dot { background:#4ade80; }
.fcl-book-primary,.fcl-book-category-tab.active { background:linear-gradient(120deg,#047857,#15803d); border-color:#34d399; color:white; }
.fcl-book-section-eyebrow,.fcl-library-header > div > span { color:var(--mem-accent-ink); }
.fcl-book-filter-panel,.fcl-book-library { border-color:var(--mem-border); box-shadow:var(--mem-shadow); }
.mem-carousel { min-width:0; padding:12px; }
.mem-carousel-track { display:flex; width:100%; overflow-x:auto; overflow-y:hidden; scroll-snap-type:x mandatory; overscroll-behavior-x:contain; scrollbar-width:none; border-radius:16px; }
.mem-carousel-track::-webkit-scrollbar { display:none; }
.mem-carousel-track > button { flex:0 0 100%; width:100%; min-width:0; scroll-snap-align:start; scroll-snap-stop:always; }
.mem-carousel-nav { display:flex; align-items:center; gap:14px; padding:14px 2px 2px; }
.mem-carousel-nav > button { flex:0 0 44px; height:44px; display:grid; place-items:center; border:1px solid var(--mem-border); border-radius:14px; background:var(--mem-secondary); color:var(--mem-heading); }
.mem-carousel-nav > button:disabled { opacity:.35; }
.mem-carousel-meter { flex:1; min-width:0; text-align:center; color:var(--mem-heading); font-size:13px; font-weight:800; }
.mem-carousel-meter > div { height:4px; border-radius:5px; margin:5px 0; background:var(--mem-border); overflow:hidden; }
.mem-carousel-meter i { display:block; height:100%; background:linear-gradient(90deg,#16a34a,#84cc16); transition:width .2s; }
.mem-carousel-meter small { font-size:11px; color:var(--mem-muted); }
.mem-cover-gold { --cover-a:#533b16; --cover-b:#a87b24; }
.mem-cover-green { --cover-a:#063c32; --cover-b:#14734c; }
.mem-cover-cyan { --cover-a:#123b57; --cover-b:#1689a0; }
.mem-cover-pink { --cover-a:#54213d; --cover-b:#a34775; }
.mem-cover-purple { --cover-a:#34245c; --cover-b:#7654a1; }
.mem-cover-blue { --cover-a:#12335d; --cover-b:#326ba3; }
@media(max-width:767px) {
 .fcl-book-container { width:calc(100% - 24px); }
 .fcl-book-hero { padding-top:76px; }
 .fcl-book-hero-layout { display:grid; grid-template-columns:minmax(0,1fr); padding:18px 0 22px; gap:0; }
 .fcl-book-hero-content h1 { font-size:clamp(30px,8vw,44px); letter-spacing:0; }
 .fcl-book-hero-content h1 span { font-size:clamp(20px,5.5vw,30px); }
 .fcl-book-hero-content > p { font-size:14px; line-height:1.65; }
 .fcl-book-hero-actions { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(0,1fr); gap:8px; }
 .fcl-book-primary,.fcl-book-secondary { font-size:12px; padding:10px 8px; min-height:44px; }
 .fcl-book-stats-section { padding:12px 0 0; border:0; }
 .fcl-book-stats { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
 .fcl-book-stat,.fcl-book-stat:first-child,.fcl-book-stat + .fcl-book-stat { flex-direction:row; justify-content:flex-start; text-align:left; padding:12px 10px; border:1px solid var(--mem-border); border-radius:14px; background:var(--mem-card); gap:9px; }
 .fcl-book-stat div > span { font-size:11px; line-height:1.4; }
 .fcl-book-stat strong { font-size:22px; }
 .fcl-book-stat-icon { color:var(--mem-accent-ink); width:32px; height:32px; }
 .fcl-book-workspace-section { padding-top:22px; }
 .fcl-book-section-heading { gap:8px; }
 .fcl-book-section-heading h2 { font-size:clamp(19px,5.7vw,26px); }
 .fcl-book-section-eyebrow { font-size:10px; }
 .fcl-book-category-scroll { gap:7px; flex-wrap:wrap; }
 .fcl-book-category-tab { min-height:38px; font-size:12px; }
 .fcl-book-filter-panel { padding:10px; }
 .fcl-book-filter-bottom { display:grid; grid-template-columns:minmax(0,1fr) auto; }
 .fcl-book-search input { font-size:13px; min-height:43px; }
 .fcl-book-sort select { max-width:112px; min-height:43px; font-size:12px; }
 .fcl-library-list { max-height:none; overflow:visible; }
 .fcl-library-list.expanded { max-height:none; }
 .mem-carousel-track .fcl-library-item,.mem-carousel-track .fcl-book-series-card { position:relative; display:flex; flex-direction:column; justify-content:center; align-items:stretch; gap:12px; padding:24px 22px 24px 30px; min-height:310px; border:1px solid #c7ab70; border-radius:5px 16px 16px 5px; color:#fff; background:linear-gradient(90deg,#0005 0 5px,#fff2 6px 8px,transparent 12px),linear-gradient(145deg,var(--cover-b,#7654a1),var(--cover-a,#34245c) 75%); box-shadow:inset 0 0 0 7px #0002,inset 0 0 0 8px #f5d58e55; text-align:left; overflow-wrap:anywhere; }
 .mem-carousel-track .fcl-library-item:hover,.mem-carousel-track .fcl-library-item.active { background:linear-gradient(90deg,#0005 0 5px,#fff2 6px 8px,transparent 12px),linear-gradient(145deg,var(--cover-b),var(--cover-a) 75%); }
 .mem-carousel-track .fcl-library-item-number,.mem-carousel-track .fcl-library-item.active .fcl-library-item-number { width:auto; height:auto; display:flex; justify-content:space-between; color:#f7dda1; background:transparent; border:0; font-size:14px; }
 .mem-carousel-track .fcl-library-item-main { display:flex; flex-direction:column; gap:8px; min-width:0; }
 .mem-carousel-track .fcl-library-item-category { color:#f7dda1; font-size:12px; }
 .mem-carousel-track .fcl-library-item-main > strong { font-size:clamp(21px,6vw,30px); line-height:1.45; color:#fff; display:block; overflow:visible; white-space:normal; }
 .mem-carousel-track .fcl-library-item-main > small { font-size:13px; color:#e8edf4; white-space:normal; }
 .mem-carousel-track .fcl-library-item-preview { font-size:13px; color:#e8edf4; line-height:1.6; -webkit-line-clamp:3; }
 .mem-carousel-track .fcl-library-item-arrow,.mem-carousel-track .fcl-library-item.active .fcl-library-item-arrow,.mem-carousel-track .fcl-library-item:hover .fcl-library-item-arrow { width:100%; height:auto; padding:9px 0 0; display:flex; justify-content:space-between; border-top:1px solid #ffffff50; background:transparent; color:#fff; border-radius:0; font-size:13px; }
 .mem-carousel-track .fcl-book-series-card h3 { font-size:24px; color:#fff; overflow-wrap:anywhere; }
 .mem-carousel-track .fcl-book-series-card p,.mem-carousel-track .fcl-book-series-top,.mem-carousel-track .fcl-book-series-footer { color:#f1e8ff; }
 .mem-carousel-track .fcl-library-item.active::before { background:#86efac; }
 .fcl-library-list.expanded .fcl-library-item-arrow > span { display:none; }
 .fcl-library-list.expanded .fcl-library-item-number { height:auto; flex-direction:column; gap:4px; padding:5px; }
 .fcl-library-list.expanded .fcl-library-item-main > strong { font-size:15px; white-space:normal; }
 .fcl-reader-toolbar { flex-wrap:wrap; gap:6px; padding:8px 10px; padding-top:max(8px,env(safe-area-inset-top)); }
 .fcl-reader-toolbar-left { min-width:0; flex:1 1 auto; }
 .fcl-reader-toolbar-right { flex:0 1 auto; gap:5px; flex-wrap:wrap; }
 .fcl-reader-toolbar-brand strong { font-size:10px; }
 .fcl-reader-toolbar-brand small,.fcl-reader-brand-icon { display:none; }
 .fcl-reader-icon-button,.fcl-reader-mobile-close,.fcl-reader-mobile-back { width:36px; height:36px; flex-shrink:0; }
 .fcl-reader-paper { padding:18px 15px 28px; overflow-wrap:anywhere; }
 .fcl-reader-title-section h2 { font-size:24px; line-height:1.45; }
 .fcl-reader-author-row,.fcl-reader-summary p { font-size:13px; }
 .fcl-reader-footer { flex-shrink:0; gap:6px; }
 .fcl-reader-nav-button { padding:8px; min-height:42px; }
 .fcl-reader-navigation-center { flex-shrink:0; }
 .fcl-reader-progress > span { background:linear-gradient(90deg,#16a34a,#84cc16); }
 .fcl-book-bottom-note { flex-wrap:wrap; gap:8px; }
 .fcl-library-footer button { font-size:12px; color:var(--mem-accent-ink); min-height:40px; }
 .fcl-reader-summary p { line-height:1.8; }
 .fcl-book-reader.mobile-open { max-width:100vw; }
 .fcl-book-series-area,.fcl-book-library,.fcl-book-workspace,.fcl-book-main-area { min-width:0; }
}
`;

const MINI_SHELF_STYLES = `
.mem-view-switch {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:5px;margin:12px 0 16px;border:1px solid var(--mem-border);border-radius:14px;background:var(--mem-card);}
.mem-view-switch button {display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;min-height:44px;padding:5px 2px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--mem-muted);font-size:12px;font-weight:800;}
.mem-view-switch button.active {background:linear-gradient(135deg,#047857,#15803d);border-color:#34d399;color:white;box-shadow:0 4px 12px #05966933;}
.mem-mini-grid {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:start;gap:12px 7px;padding:12px 8px;background:var(--mem-secondary);border-radius:12px;min-width:0;}
.mem-mini-book {display:flex;flex-direction:column;align-items:stretch;gap:5px;min-width:0;width:100%;padding:0;border:0;background:transparent;color:var(--mem-heading);text-align:center;}
.mem-mini-cover {display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:6px;min-height:132px;padding:10px 6px 9px 9px;border:1px solid #c7ab70;border-radius:3px 7px 7px 3px;background:linear-gradient(90deg,#0005 0 4px,#fff3 5px,transparent 8px),linear-gradient(145deg,var(--cover-b),var(--cover-a) 75%);color:#fff;box-shadow:inset 0 0 0 3px #ffffff16,2px 4px 0 #c7ab70aa,0 6px 12px #0003;overflow-wrap:anywhere;}
.mem-mini-cover.series-only {justify-content:center;min-height:136px;}
.mem-mini-cover strong {font-size:clamp(9px,2.55vw,11px);line-height:1.38;font-weight:700;display:block;max-width:100%;overflow-wrap:anywhere;word-break:break-word;text-wrap:balance;}
.mem-mini-focus {font-size:clamp(10px,2.85vw,12px);line-height:1.35;font-weight:900;color:#ffffff;display:block;max-width:100%;overflow-wrap:anywhere;word-break:break-word;text-wrap:balance;}
.mem-mini-focus.series {font-size:clamp(11px,3vw,13px);}
.mem-mini-type {font-size:8.5px;line-height:1.3;color:#fff1c8;overflow-wrap:anywhere;font-weight:800;letter-spacing:.02em;}
.mem-mini-cover svg {color:#f7dda1;flex-shrink:0;}
.mem-mini-cover small {font-size:8px;font-weight:800;color:#f7dda1;}
.mem-mini-author,.mem-mini-detail {font-size:10px;line-height:1.38;overflow-wrap:anywhere;color:var(--mem-muted);word-break:break-word;}
.mem-mini-author {font-weight:900;color:var(--mem-heading);}
.mem-mini-book.active .mem-mini-cover {outline:2px solid #34d399;outline-offset:2px;}
.mem-mini-grid.mem-mini-list {grid-template-columns:minmax(0,1fr);}
.mem-mini-list .mem-mini-book {display:grid;grid-template-columns:85px minmax(0,1fr);align-items:center;text-align:left;gap:6px 12px;}
.mem-mini-list .mem-mini-cover {grid-row:span 2;}
@media(max-width:380px) {.mem-mini-grid {grid-template-columns:repeat(3,minmax(0,1fr));}.mem-mini-grid.mem-mini-list {grid-template-columns:minmax(0,1fr);}}
@media(min-width:520px) {.mem-mini-cover {min-height:160px;}.mem-mini-cover strong {font-size:14px;}.mem-mini-focus {font-size:15px;}.mem-mini-focus.series {font-size:16px;}.mem-mini-author,.mem-mini-detail {font-size:12px;}}
`;


const MOBILE_BOOK_OPENING_STYLES = `
@media (max-width:767px) {
 .mem-opening-overlay {position:absolute;inset:0;z-index:100;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#204943,#061326 75%);perspective:1100px;animation:memOpeningFade 1.65s linear both;cursor:pointer;}
 .mem-opening-book {position:relative;width:min(62vw,260px);height:min(44dvh,350px);min-height:180px;transform-style:preserve-3d;animation:memBookApproach 1.65s cubic-bezier(.2,.75,.22,1) both;}
 .mem-opening-paper,.mem-opening-cover,.mem-opening-front,.mem-opening-back {position:absolute;inset:0;border-radius:5px 13px 13px 5px;box-sizing:border-box;}
 .mem-opening-paper {display:flex;flex-direction:column;justify-content:center;gap:12px;padding:20px;background:linear-gradient(90deg,#d6cbb5,#fffdf4 12%,#fff9e9);color:#183c32;border:1px solid #d7c9a8;box-shadow:5px 5px 0 #c9bb9b,8px 14px 35px #0008;overflow:hidden;}
 .mem-opening-paper span,.mem-opening-paper small {font-size:10px;font-weight:800;overflow-wrap:anywhere;}.mem-opening-paper b {font-size:clamp(13px,4vw,20px);overflow-wrap:anywhere;}.mem-opening-paper i {height:2px;background:#b5bda9;display:block;width:85%;}.mem-opening-paper i:nth-child(even){width:65%;}
 .mem-opening-cover {transform-origin:left center;transform-style:preserve-3d;animation:memCoverTurn 1.65s cubic-bezier(.35,.05,.22,1) both;}
 .mem-opening-front,.mem-opening-back {backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;gap:5px;padding:14px;text-align:center;overflow:hidden;overflow-wrap:anywhere;}
 .mem-opening-front {background:linear-gradient(90deg,#0006 0 5px,#fff3 6px,transparent 11px),linear-gradient(145deg,var(--cover-b,#14734c),var(--cover-a,#063c32));border:1px solid #d9bd79;box-shadow:inset 0 0 0 6px #ffffff16,0 15px 38px #0006;color:#fff;}
 .mem-opening-front span,.mem-opening-front small {font-size:10px;font-weight:900;color:#ffe5a9;}.mem-opening-front svg {color:#ffe5a9;flex-shrink:0;}.mem-opening-front b {font-size:clamp(12px,4vw,20px);line-height:1.4;}.mem-opening-front em {font-size:11px;font-style:normal;color:#fff;}
 .mem-opening-back {transform:rotateY(180deg);background:linear-gradient(100deg,#e9ddc2,#fffbef);color:#315849;border:1px solid #cfbf98;font-size:13px;font-weight:800;}
 @keyframes memBookApproach {0%{transform:translateY(22vh) scale(.35) rotate(-9deg);opacity:0} 28%,43%{transform:translateY(0) scale(1) rotate(0);opacity:1} 82%,100%{transform:translateX(16%) scale(.98);opacity:1}}
 @keyframes memCoverTurn {0%,43%{transform:rotateY(0deg)} 82%,100%{transform:rotateY(-165deg)}}
 @keyframes memOpeningFade {0%{opacity:0} 15%,82%{opacity:1} 100%{opacity:0;visibility:hidden}}
}
@media(prefers-reduced-motion:reduce){.mem-opening-overlay{display:none!important}.fcl-book-reader.mobile-open{animation:none!important}}
`;


const READER_HERITAGE_STYLES = `
@media(max-width:767px) {
 .fcl-book-reader.mobile-open {inset:0; width:100%; height:100dvh; max-height:100dvh; background:var(--mem-secondary); border:0;}
 .fcl-reader-toolbar {flex-shrink:0; min-height:54px; background:var(--mem-card); border-bottom:1px solid var(--mem-border); padding:8px 10px; padding-top:max(8px,env(safe-area-inset-top));}
 .fcl-reader-toolbar-left,.fcl-reader-toolbar-right {min-width:0;}
 .fcl-reader-toolbar-brand strong {font-size:11px; letter-spacing:.035em;}
 .fcl-reader-book-shell {padding:8px; background:var(--mem-secondary);}
 .fcl-reader-book-spine {display:none;}
 .fcl-reader-scroll {border:0; border-radius:0; background:transparent;}
 .fcl-reader-paper {padding:0 1px 12px; background:none;}
 .mem-reader-intro,.mem-reader-text-page {min-width:0; padding:clamp(13px,4vw,22px); border:1px solid var(--mem-book-line); border-radius:14px; background:var(--mem-book-paper); box-shadow:0 4px 14px #0001; overflow-wrap:anywhere;}
 .mem-reader-intro {border-top:2px solid #ad9158;}
 .fcl-reader-paper-top {gap:8px; flex-wrap:wrap;}
 .fcl-reader-paper-top > span:last-child {font-size:10px;}
 .fcl-reader-title-section {margin-top:20px; text-align:center;}
 .fcl-reader-chapter {font-size:10px; letter-spacing:.13em; color:#ad8030;}
 .fcl-memory-dark .fcl-reader-chapter {color:#e6bb68;}
 .fcl-reader-title-section h2 {font-size:clamp(22px,6vw,30px); line-height:1.48; overflow-wrap:anywhere; letter-spacing:0;}
 .fcl-reader-author-row {justify-content:center; gap:8px 12px; font-size:12px; flex-wrap:wrap;}
 .fcl-reader-ornament {margin:17px 0;}
 .fcl-reader-summary {margin:0 0 12px; padding:13px; background:rgba(180,135,48,.09); border-left:3px solid #c5a15d;}
 .fcl-reader-summary > span,.mem-summary-lead {color:#946619; font-weight:850; font-size:13px;}
 .fcl-memory-dark .fcl-reader-summary > span,.fcl-memory-dark .mem-summary-lead {color:#e6bb68;}
 .fcl-reader-summary p {font-size:14px; line-height:1.85;}
 .mem-reader-themes {display:flex; align-items:center; flex-wrap:wrap; gap:5px; margin-top:10px; font-size:11px;}
 .mem-reader-themes span {padding:3px 8px; border:1px solid #b38c4966; border-radius:20px; color:var(--mem-heading); background:#b38c4915;}
 .mem-reader-minutes {display:inline-flex; align-items:center; gap:6px; font-size:12px; color:var(--mem-muted); padding:7px 9px; border:1px solid var(--mem-border); border-radius:8px;}
 .fcl-reader-speech .sp-bar {padding:9px; gap:7px; margin-top:10px;}
 .fcl-reader-speech .sp-main {min-height:40px; font-size:13px;}
 .fcl-reader-speech .sp-source {font-size:10px; flex-wrap:wrap; margin-left:0;}
 .mem-reader-text-page {margin-top:10px; padding-bottom:24px;}
 .mem-reader-text-label {display:flex; align-items:center; gap:7px; border-bottom:1px solid var(--mem-book-line); padding-bottom:12px; margin-bottom:16px; font-size:10px; font-weight:850; letter-spacing:.06em; color:var(--mem-muted);}
 .mem-reader-text-label span {margin-left:auto; white-space:nowrap;}
 .fcl-reader-story-content {line-height:1.95; min-width:0;}
 .fcl-book-paragraph + .fcl-book-paragraph {margin-top:12px;}
 .fcl-reader-footer {background:var(--mem-card); border-top:1px solid var(--mem-border); padding:7px 10px max(8px,env(safe-area-inset-bottom)); gap:6px;}
 .fcl-reader-navigation {display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); gap:6px;}
 .fcl-reader-nav-button {justify-content:center; font-size:12px; min-width:0; min-height:40px;}
 .fcl-reader-nav-button.next {background:linear-gradient(135deg,#047857,#15803d);color:white;border-color:#34d399;}
 .fcl-reader-actions {display:flex; justify-content:center; flex-wrap:wrap; gap:8px;}
 .fcl-reader-action-button,.fcl-reader-original-link {min-height:36px; font-size:12px;}
}
@media(max-width:359px){.fcl-reader-toolbar-brand {display:none;} .fcl-reader-toolbar-left {flex:0 0 auto;} .fcl-reader-toolbar-right {flex:1; justify-content:flex-end;} }
@media(prefers-reduced-motion:reduce){.fcl-reader-page-motion{animation:none!important;}}
`;

const READER_COPY_STYLES = `
/* Reader actions: independent content and URL copy controls. */
.fcl-memory-book-page .mem-content-copy {display:inline-flex;align-items:center;justify-content:center;gap:5px;width:auto;height:auto;min-height:32px;padding:5px 9px;border:1px solid #15803d;border-radius:8px;background:#065f46;color:#fff;font:inherit;font-size:11px;font-weight:800;white-space:nowrap;flex-shrink:0;}
.fcl-memory-book-page .mem-content-copy span {margin:0;white-space:nowrap;}
.fcl-memory-book-page .mem-content-copy:disabled {opacity:.45;}
.fcl-memory-book-page .mem-content-copy:hover:not(:disabled) {background:#047857;color:#fff;border-color:#4ade80;}
.fcl-memory-book-page .mem-link-copy {display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#92400e;color:#fff;border:1px solid #d97706;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:800;min-height:34px;}
.fcl-memory-book-page .mem-facebook-link {display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#0866dc;color:#fff;border:1px solid #3b82f6;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:800;min-height:34px;text-decoration:none;}
.fcl-memory-book-page .pc-left-actions,.fcl-memory-book-page .mem-reader-intro .fcl-reader-actions {display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:12px 0 0;}
.fcl-memory-book-page .pc-right-tools {flex-wrap:wrap;justify-content:flex-end;}
.fcl-memory-book-page .mem-reader-text-label {flex-wrap:wrap;gap:6px;letter-spacing:0;}
.fcl-memory-book-page .mem-reader-text-label > span {margin-left:auto;}
@media(max-width:359px){.fcl-memory-book-page .mem-content-copy {padding:5px 7px;font-size:10px;}.fcl-memory-book-page .mem-reader-intro .fcl-reader-actions {gap:5px;}}
.fcl-reader-search-back {display:inline-flex;align-items:center;gap:5px;min-height:34px;padding:0 11px;border:1px solid rgba(245,158,11,.55);border-radius:10px;background:rgba(245,158,11,.16);color:#fbbf24;font-size:11.5px;font-weight:900;white-space:nowrap;flex-shrink:0;}
.fcl-memory-light .fcl-reader-search-back {background:#fef3c7;border-color:#d97706;color:#92400e;}
`;

const PAGE_STYLES = MEMORY_BOOK_STYLES + SPEECH_STYLES + STADIUM_MOBILE_STYLES + MINI_SHELF_STYLES + MOBILE_BOOK_OPENING_STYLES + READER_HERITAGE_STYLES + READER_COPY_STYLES;
