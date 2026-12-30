"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

type FclPlayer = {
  id: number;
  name: string;
  nickName?: string;
  role?: string;
  totalTournament?: number;
  matches: number;
  innings?: number;
  runs: number;
  wickets: number;
  fours?: number;
  sixes?: number;
  champion?: number;
  runnersUp?: number;
  totalFinal?: number;
  debutYear?: string;
  birthday?: string;
  photo?: string;
  photoUrl?: string;
};

type CalendarLayoutId =
  | "slate-gold"
  | "wish-golden-dawn"
  | "ivory-editorial"
  | "wish-azure-celebration"
  | "emerald-pavilion"
  | "wish-coral-sunrise"
  | "stadium-steel"
  | "wish-mint-breeze"
  | "burgundy-luxe"
  | "wish-royal-amber";

type WishLang = "en" | "bn";

type LayoutMeta = {
  id: CalendarLayoutId;
  name: string;
  badge: "Classic" | "Wish Pro";
  tag: string;
  swatches: [string, string, string];
  fileTag: string;
};

/**
 * 10 Layouts strictly interleaved:
 * 01 Classic -> 02 Wish Pro -> 03 Classic -> 04 Wish Pro -> ... -> 10 Wish Pro
 */
const CALENDAR_LAYOUTS: LayoutMeta[] = [
  {
    id: "slate-gold",
    name: "Royal Slate",
    badge: "Classic",
    tag: "Luminous Navy · Arch Frame",
    swatches: ["#263c63", "#f2cb6e", "#93d5ff"],
    fileTag: "01_Royal_Slate",
  },
  {
    id: "wish-golden-dawn",
    name: "Golden Dawn",
    badge: "Wish Pro",
    tag: "Gold 2027 · Unified Wish Card",
    swatches: ["#244173", "#f4c44e", "#fdf8ee"],
    fileTag: "02_Golden_Dawn_Wish",
  },
  {
    id: "ivory-editorial",
    name: "Ivory Magazine",
    badge: "Classic",
    tag: "Warm Print · Tall Right Photo",
    swatches: ["#f7f3eb", "#1d335f", "#c24141"],
    fileTag: "03_Ivory_Magazine",
  },
  {
    id: "wish-azure-celebration",
    name: "Azure Celebration",
    badge: "Wish Pro",
    tag: "Split 2027 · Sky Wish Frame",
    swatches: ["#0d66c2", "#38bdf8", "#f3f9ff"],
    fileTag: "04_Azure_Celebration_Wish",
  },
  {
    id: "emerald-pavilion",
    name: "Emerald Pavilion",
    badge: "Classic",
    tag: "Cricket Heritage · Center Crest",
    swatches: ["#1e5c4b", "#faf6ed", "#dfb052"],
    fileTag: "05_Emerald_Pavilion",
  },
  {
    id: "wish-coral-sunrise",
    name: "Coral Sunrise",
    badge: "Wish Pro",
    tag: "Serif 2027 · Polaroid Wish",
    swatches: ["#d9534f", "#f39c6b", "#fff6ee"],
    fileTag: "06_Coral_Sunrise_Wish",
  },
  {
    id: "stadium-steel",
    name: "Arena Broadcast",
    badge: "Classic",
    tag: "Sports Pro · Chamfered Frame",
    swatches: ["#234e8a", "#edf3fa", "#eba014"],
    fileTag: "07_Arena_Broadcast",
  },
  {
    id: "wish-mint-breeze",
    name: "Mint Breeze",
    badge: "Wish Pro",
    tag: "Block 2027 · Fresh Teal Wish",
    swatches: ["#0f766e", "#34d399", "#f2fbf8"],
    fileTag: "08_Mint_Breeze_Wish",
  },
  {
    id: "burgundy-luxe",
    name: "Velvet Wine",
    badge: "Classic",
    tag: "Collector Luxe · Large Portrait",
    swatches: ["#632741", "#faf4eb", "#e0b277"],
    fileTag: "09_Velvet_Wine",
  },
  {
    id: "wish-royal-amber",
    name: "Royal Amber Gala",
    badge: "Wish Pro",
    tag: "Outlined 2027 · Gala Wish Frame",
    swatches: ["#3b2f73", "#f6c95d", "#f5f3fc"],
    fileTag: "10_Royal_Amber_Wish",
  },
];

const WISH_COPY: Record<
  WishLang,
  { line1: string; line2: string; fromPrefix: string }
> = {
  en: {
    line1: "Wishing you peace, joy & unforgettable winning",
    line2: "moments throughout the brand new year!",
    fromPrefix: "WARM WISHES FROM",
  },
  bn: {
    line1: "নতুন বছর ২০২৭ বয়ে আনুক আনন্দ, সুস্থতা ও সাফল্য,",
    line2: "প্রতিটি দিন কাটুক প্রিয়জনদের সাথে জয়ের আনন্দে!",
    fromPrefix: "শুভেচ্ছান্তে ·",
  },
};

type StatItem = {
  label: string;
  val: string;
  accent?: boolean;
};

const MONTH_NAMES = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL",
  "MAY", "JUNE", "JULY", "AUGUST",
  "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];
const MONTH_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_HEADERS = ["S", "M", "T", "W", "T", "F", "S"];
const PLACEHOLDER_AVATAR = "/FCL Cricket Avatar Placeholder.jpg";
const DISPLAY_FONT = `"Segoe UI","Inter","Hind Siliguri","Noto Sans Bengali",Arial,sans-serif`;
const SERIF_FONT = `Georgia,"Times New Roman","Noto Serif Bengali",serif`;

/**
 * Core reliable career stats only (Matches, Runs, Wickets always;
 * Innings, Champion, Runner-Up only when > 0).
 */
function buildCareerStats(player: FclPlayer): StatItem[] {
  const stats: StatItem[] = [
    { label: "MATCHES", val: String(player.matches || 0) },
    { label: "RUNS", val: String(player.runs || 0), accent: true },
    { label: "WICKETS", val: String(player.wickets || 0) },
  ];
  if ((player.innings || 0) > 0) {
    stats.push({ label: "INNINGS", val: String(player.innings) });
  }
  if ((player.champion || 0) > 0) {
    stats.push({ label: "CHAMPION", val: String(player.champion), accent: true });
  }
  if ((player.runnersUp || 0) > 0) {
    stats.push({ label: "RUNNER-UP", val: String(player.runnersUp) });
  }
  return stats;
}

function parseBirthdayMonthDay(raw?: string): { month: number; day: number } | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (!s || s === "—") return null;

  let m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-/.,]+([a-z]{3,9})/);
  if (m) {
    const day = Number(m[1]);
    const mi = MONTH_SHORT.findIndex((ms) => m![2].startsWith(ms));
    if (mi >= 0 && day >= 1 && day <= 31) return { month: mi, day };
  }
  m = s.match(/^([a-z]{3,9})[\s\-/.,]+(\d{1,2})(?:st|nd|rd|th)?/);
  if (m) {
    const mi = MONTH_SHORT.findIndex((ms) => m![1].startsWith(ms));
    const day = Number(m[2]);
    if (mi >= 0 && day >= 1 && day <= 31) return { month: mi, day };
  }
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-]\d{2,4})?$/);
  if (m) {
    const day = Number(m[1]);
    const mo = Number(m[2]) - 1;
    if (mo >= 0 && mo <= 11 && day >= 1 && day <= 31) return { month: mo, day };
  }
  return null;
}

function resolvePlayerPhoto(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed || trimmed === "—") return PLACEHOLDER_AVATAR;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.hostname === "drive.google.com") {
        const id =
          url.searchParams.get("id") ||
          url.pathname.match(/\/d\/([-\w]+)/)?.[1];
        if (id) {
          return `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w600`;
        }
      }
    } catch {
      /* keep original */
    }
    return trimmed;
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("data:")) {
    return trimmed;
  }

  if (/^players\//i.test(trimmed)) {
    return `/${trimmed.split("/").map(encodeURIComponent).join("/")}`;
  }

  return `/players/${trimmed.split("/").map(encodeURIComponent).join("/")}`;
}

function loadRawImage(src: string, useCors: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (useCors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  const isExternal = /^https?:\/\//i.test(src);
  if (!isExternal) return loadRawImage(src, false);
  const direct = await loadRawImage(src, true);
  if (direct) return direct;
  return loadRawImage(`/api/newspaper?img=${encodeURIComponent(src)}`, false);
}

/* ==================== CRISP VECTOR DRAWING PRIMITIVES ==================== */

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function topArchPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bottomR = 14
) {
  const rTop = w / 2;
  const rBot = Math.min(bottomR, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x, y + rTop);
  ctx.arc(x + rTop, y + rTop, rTop, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h - rBot);
  ctx.arcTo(x + w, y + h, x + w - rBot, y + h, rBot);
  ctx.lineTo(x + rBot, y + h);
  ctx.arcTo(x, y + h, x, y + h - rBot, rBot);
  ctx.closePath();
}

function chamferRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number
) {
  const c = Math.min(cut, w / 3, h / 3);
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
}

function drawVectorStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string
) {
  const innerR = outerR * 0.36;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawVectorCake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  roundedRectPath(ctx, cx - size * 0.55, cy - size * 0.05, size * 1.1, size * 0.55, 1.8);
  ctx.fill();
  roundedRectPath(ctx, cx - size * 0.36, cy - size * 0.36, size * 0.72, size * 0.3, 1.5);
  ctx.fill();
  ctx.fillRect(cx - size * 0.06, cy - size * 0.62, size * 0.12, size * 0.25);
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.88);
  ctx.lineTo(cx + size * 0.13, cy - size * 0.70);
  ctx.lineTo(cx, cy - size * 0.58);
  ctx.lineTo(cx - size * 0.13, cy - size * 0.70);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCroppedPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackBg: string
) {
  if (!img || !img.width || !img.height) {
    ctx.fillStyle = fallbackBg;
    ctx.fillRect(x, y, w, h);
    return;
  }
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = x + (w - dw) / 2;
  const dy = dh > h ? y - (dh - h) * 0.18 : y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawDynamicBadge(
  ctx: CanvasRenderingContext2D,
  opts: {
    text: string;
    rightX?: number;
    leftX?: number;
    centerX?: number;
    y: number;
    height: number;
    fontSize: number;
    fontWeight?: number | string;
    italic?: boolean;
    bg: string | CanvasGradient;
    border?: string;
    borderWidth?: number;
    textColor: string;
    starColor?: string;
    padX?: number;
    radius?: number;
    chamfer?: number;
    fontFamily?: string;
  }
): { x: number; w: number } {
  const {
    text,
    rightX,
    leftX,
    centerX,
    y,
    height,
    fontSize,
    fontWeight = 800,
    italic = false,
    bg,
    border,
    borderWidth = 1.4,
    textColor,
    starColor,
    padX = 18,
    radius = 999,
    chamfer,
    fontFamily = DISPLAY_FONT,
  } = opts;

  ctx.font = `${italic ? "italic " : ""}${fontWeight} ${fontSize}px ${fontFamily}`;
  const textW = ctx.measureText(text).width;
  const starExtra = starColor ? 18 : 0;
  const totalW = Math.ceil(textW + padX * 2 + starExtra);

  let x = leftX ?? 0;
  if (rightX !== undefined) x = rightX - totalW;
  else if (centerX !== undefined) x = centerX - totalW / 2;

  ctx.save();
  ctx.fillStyle = bg;
  if (chamfer) chamferRectPath(ctx, x, y, totalW, height, chamfer);
  else roundedRectPath(ctx, x, y, totalW, height, radius);
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = borderWidth;
    ctx.stroke();
  }

  const textY = y + height * 0.5 + fontSize * 0.35;
  if (starColor) {
    drawVectorStar(ctx, x + padX + 5, y + height / 2, 5.6, starColor);
    ctx.textAlign = "left";
    ctx.fillStyle = textColor;
    ctx.fillText(text, x + padX + starExtra, textY);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = textColor;
    ctx.fillText(text, x + totalW / 2, textY);
  }
  ctx.restore();
  return { x, w: totalW };
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    size: number;
    minSize?: number;
    weight?: number | string;
    italic?: boolean;
    color: string;
    align?: CanvasTextAlign;
    maxW: number;
    fontFamily?: string;
  }
): number {
  let s = opts.size;
  const minS = opts.minSize ?? 11;
  const wt = opts.weight ?? 800;
  const fam = opts.fontFamily ?? DISPLAY_FONT;
  const it = opts.italic ? "italic " : "";
  ctx.font = `${it}${wt} ${s}px ${fam}`;
  let str = text;
  while (ctx.measureText(str).width > opts.maxW && s > minS) {
    s -= 0.75;
    ctx.font = `${it}${wt} ${s}px ${fam}`;
  }
  if (ctx.measureText(str).width > opts.maxW) {
    const chars = Array.from(str);
    while (chars.length > 1 && ctx.measureText(chars.join("") + "…").width > opts.maxW) {
      chars.pop();
    }
    str = chars.join("") + "…";
  }
  ctx.save();
  ctx.textAlign = opts.align ?? "left";
  ctx.fillStyle = opts.color;
  ctx.fillText(str, x, y);
  ctx.restore();
  return s;
}

function drawSubtleDotTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  spacing = 24
) {
  ctx.save();
  ctx.fillStyle = color;
  for (let py = y; py < y + h; py += spacing) {
    for (let px = x; px < x + w; px += spacing) {
      ctx.beginPath();
      ctx.arc(px, py, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Compact single-row stat pills for the 5 Wish Pro hero frames */
function drawCompactWishStats(
  ctx: CanvasRenderingContext2D,
  stats: StatItem[],
  startX: number,
  y: number,
  availW: number,
  opts: {
    pillBg: string;
    pillBorder: string;
    valColor: string;
    accentValColor: string;
    labelColor: string;
    radius?: number;
  }
) {
  const shown = stats.slice(0, 6);
  const gap = 8;
  const h = 44;
  const boxW = (availW - gap * (shown.length - 1)) / shown.length;
  const rad = opts.radius ?? 9;

  shown.forEach((st, idx) => {
    const bx = startX + idx * (boxW + gap);
    ctx.save();
    ctx.fillStyle = opts.pillBg;
    roundedRectPath(ctx, bx, y, boxW, h, rad);
    ctx.fill();
    ctx.strokeStyle = opts.pillBorder;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = st.accent ? opts.accentValColor : opts.valColor;
    ctx.font = `900 ${shown.length <= 4 ? 19 : 16.5}px ${DISPLAY_FONT}`;
    ctx.fillText(st.val, bx + boxW / 2, y + 23);

    ctx.fillStyle = opts.labelColor;
    ctx.font = `800 8.5px ${DISPLAY_FONT}`;
    ctx.fillText(st.label, bx + boxW / 2, y + 37);
    ctx.restore();
  });
}

/* ==================== UPGRADED LARGE-DATE 12-MONTH GRID ENGINE ==================== */

type CalendarGridStyle = {
  variant: "slate" | "ivory" | "emerald" | "steel" | "burgundy" | "clean-pill";
  cardBg: string;
  cardBorder: string;
  bdayCardBorder: string;
  headerBg: string;
  bdayHeaderBg: string;
  monthColor: string;
  bdayMonthColor: string;
  yearColor: string;
  dowColor: string;
  weekendColor: string;
  weekendBg: string;
  dayColor: string;
  dayCellBg?: string;
  dividerColor: string;
  bdayFill: string;
  bdayRing: string;
  bdayText: string;
  jan1Fill: string;
  jan1Text: string;
  accentBar?: string;
  useSerifMonth?: boolean;
};

/**
 * Upgraded v88 Grid Geometry:
 * - Wider cards (248.5px) & taller cards (296px) -> crisp 16px bold dates (+50% visual size!)
 * - 12.5px bold Day-of-Week headers, 16px bold Month titles
 * - Spacious 36px row step so even 6-row months (Jan, May, Oct 2027) breathe cleanly
 */
function draw12MonthGrid(
  ctx: CanvasRenderingContext2D,
  bday: { month: number; day: number } | null,
  style: CalendarGridStyle,
  gridTop = 366
) {
  const padX = 28;
  const gridW = 1080 - padX * 2; // 1024
  const cols = 4;
  const colGap = 10;
  const rowGap = 10;
  const cellW = (gridW - colGap * (cols - 1)) / cols; // 248.5
  const cellH = 296;

  for (let m = 0; m < 12; m++) {
    const col = m % cols;
    const row = Math.floor(m / cols);
    const cx = padX + col * (cellW + colGap);
    const cy = gridTop + row * (cellH + rowGap);
    const isBdayMonth = !!bday && bday.month === m;

    // 1. Month Card Surface
    ctx.save();
    ctx.fillStyle = style.cardBg;
    const radius = style.variant === "ivory" ? 10 : style.variant === "steel" ? 12 : 14;
    if (style.variant === "steel") {
      chamferRectPath(ctx, cx, cy, cellW, cellH, 10);
    } else {
      roundedRectPath(ctx, cx, cy, cellW, cellH, radius);
    }
    ctx.fill();
    ctx.lineWidth = isBdayMonth ? 2.1 : 1.2;
    ctx.strokeStyle = isBdayMonth ? style.bdayCardBorder : style.cardBorder;
    ctx.stroke();
    ctx.restore();

    // Optional left accent bar (Velvet Wine / Coral)
    if (style.accentBar) {
      ctx.save();
      ctx.fillStyle = isBdayMonth ? style.bdayFill : style.accentBar;
      roundedRectPath(ctx, cx + 4, cy + 7, 3.8, 28, 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Month Header Bar (Bigger 16px titles!)
    if (style.variant === "ivory") {
      ctx.save();
      if (isBdayMonth) {
        ctx.fillStyle = style.bdayHeaderBg;
        roundedRectPath(ctx, cx + 5, cy + 5, cellW - 10, 33, 7);
        ctx.fill();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.monthColor;
      ctx.font = `900 16px ${style.useSerifMonth ? SERIF_FONT : DISPLAY_FONT}`;
      ctx.fillText(MONTH_NAMES[m], cx + 13, cy + 27);

      if (isBdayMonth) {
        drawVectorCake(ctx, cx + cellW - 46, cy + 21.5, 10, style.bdayFill);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.yearColor;
      ctx.font = `800 12px ${DISPLAY_FONT}`;
      ctx.fillText(String(m + 1).padStart(2, "0"), cx + cellW - 13, cy + 26.5);

      ctx.strokeStyle = isBdayMonth ? style.bdayCardBorder : style.dividerColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + 11, cy + 40);
      ctx.lineTo(cx + cellW - 11, cy + 40);
      ctx.stroke();
      ctx.restore();
    } else if (style.variant === "burgundy") {
      ctx.save();
      if (isBdayMonth) {
        ctx.fillStyle = style.bdayHeaderBg;
        roundedRectPath(ctx, cx + 11, cy + 5, cellW - 17, 32, 7);
        ctx.fill();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.monthColor;
      ctx.font = `900 16px ${SERIF_FONT}`;
      ctx.fillText(MONTH_NAMES[m], cx + 16, cy + 26.5);

      if (isBdayMonth) {
        drawVectorCake(ctx, cx + cellW - 52, cy + 21, 10, style.bdayFill);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.yearColor;
      ctx.font = `800 11.5px ${DISPLAY_FONT}`;
      ctx.fillText("2027", cx + cellW - 13, cy + 26);

      ctx.strokeStyle = style.dividerColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 13, cy + 40);
      ctx.lineTo(cx + cellW - 13, cy + 40);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = isBdayMonth ? style.bdayHeaderBg : style.headerBg;
      if (style.variant === "steel") {
        chamferRectPath(ctx, cx + 5, cy + 5, cellW - 10, 33, 6);
      } else {
        roundedRectPath(ctx, cx + 5, cy + 5, cellW - 10, 33, 9);
      }
      ctx.fill();

      ctx.textAlign = "left";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.monthColor;
      ctx.font = `900 15.5px ${style.useSerifMonth ? SERIF_FONT : DISPLAY_FONT}`;
      ctx.fillText(MONTH_NAMES[m], cx + 14, cy + 27);

      if (isBdayMonth) {
        drawVectorCake(ctx, cx + cellW - 55, cy + 21.5, 10, style.bdayMonthColor);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.yearColor;
      ctx.font = `800 11.5px ${DISPLAY_FONT}`;
      ctx.fillText("2027", cx + cellW - 14, cy + 26.5);
      ctx.restore();
    }

    // 3. Weekend Column Subtle Background Tint (Fri & Sat)
    const innerPad = 7;
    const dayColW = (cellW - innerPad * 2) / 7; // 33.5
    const dowY = cy + 57;
    const startY = cy + 89;
    const rowStep = 36;

    if (style.weekendBg !== "transparent") {
      ctx.save();
      ctx.fillStyle = style.weekendBg;
      const wkX = cx + innerPad + 5 * dayColW + 1;
      const wkW = dayColW * 2 - 2;
      roundedRectPath(ctx, wkX, cy + 44, wkW, cellH - 51, 8);
      ctx.fill();
      ctx.restore();
    }

    // 4. Day-of-Week Row (Bigger 12.5px bold!)
    DAY_HEADERS.forEach((dh, di) => {
      const dx = cx + innerPad + di * dayColW + dayColW / 2;
      ctx.textAlign = "center";
      ctx.fillStyle = di === 5 || di === 6 ? style.weekendColor : style.dowColor;
      ctx.font = `800 12.5px ${DISPLAY_FONT}`;
      ctx.fillText(dh, dx, dowY);
    });

    ctx.strokeStyle = style.dividerColor;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + 10, dowY + 7);
    ctx.lineTo(cx + cellW - 10, dowY + 7);
    ctx.stroke();

    // 5. Days of Month (2027) — Bigger, crisper 16px bold numerals!
    const firstDow = new Date(2027, m, 1).getDay();
    const daysInMonth = new Date(2027, m + 1, 0).getDate();

    for (let d = 1; d <= daysInMonth; d++) {
      const slot = firstDow + (d - 1);
      const dCol = slot % 7;
      const dRow = Math.floor(slot / 7);
      const dx = cx + innerPad + dCol * dayColW + dayColW / 2;
      const centerY = startY + dRow * rowStep;
      const textY = centerY + 5.6;
      const isWeekend = dCol === 5 || dCol === 6;
      const isBday = !!bday && bday.month === m && bday.day === d;
      const isJan1 = m === 0 && d === 1;

      if (isBday) {
        ctx.save();
        ctx.fillStyle = style.bdayFill;
        if (style.variant === "steel") {
          chamferRectPath(ctx, dx - 14.5, centerY - 14, 29, 28, 5);
        } else if (style.variant === "ivory" || style.variant === "clean-pill") {
          roundedRectPath(ctx, dx - 14.5, centerY - 14, 29, 28, 7);
        } else {
          ctx.beginPath();
          ctx.arc(dx, centerY, 14.5, 0, Math.PI * 2);
        }
        ctx.fill();

        ctx.strokeStyle = style.bdayRing;
        ctx.lineWidth = 1.8;
        if (style.variant === "steel") {
          chamferRectPath(ctx, dx - 16.5, centerY - 16, 33, 32, 6);
        } else if (style.variant === "ivory" || style.variant === "clean-pill") {
          roundedRectPath(ctx, dx - 16.5, centerY - 16, 33, 32, 8.5);
        } else {
          ctx.beginPath();
          ctx.arc(dx, centerY, 16.5, 0, Math.PI * 2);
        }
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = style.bdayText;
        ctx.font = `900 16px ${DISPLAY_FONT}`;
        ctx.fillText(String(d), dx, textY);
        ctx.restore();
      } else if (isJan1) {
        ctx.save();
        ctx.fillStyle = style.jan1Fill;
        if (style.variant === "steel" || style.variant === "ivory" || style.variant === "clean-pill") {
          roundedRectPath(ctx, dx - 14, centerY - 13.5, 28, 27, 7);
        } else {
          ctx.beginPath();
          ctx.arc(dx, centerY, 14, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle = style.jan1Text;
        ctx.font = `900 16px ${DISPLAY_FONT}`;
        ctx.fillText(String(d), dx, textY);
        ctx.restore();
      } else {
        if (style.dayCellBg && !isWeekend) {
          ctx.save();
          ctx.fillStyle = style.dayCellBg;
          roundedRectPath(ctx, dx - 13.5, centerY - 13, 27, 26, 6);
          ctx.fill();
          ctx.restore();
        }
        ctx.textAlign = "center";
        ctx.fillStyle = isWeekend ? style.weekendColor : style.dayColor;
        ctx.font = `${isWeekend ? 800 : 700} 15.8px ${DISPLAY_FONT}`;
        ctx.fillText(String(d), dx, textY);
      }
    }
  }
}

function drawFooterStrip(
  ctx: CanvasRenderingContext2D,
  player: FclPlayer,
  bday: { month: number; day: number } | null,
  opts: {
    bg: string;
    border: string;
    leftColor: string;
    rightColor: string;
    iconColor: string;
    chamfer?: boolean;
  }
) {
  const padX = 28;
  const footY = 1286;
  const footH = 42;
  const footW = 1080 - padX * 2;

  ctx.save();
  ctx.fillStyle = opts.bg;
  if (opts.chamfer) chamferRectPath(ctx, padX, footY, footW, footH, 8);
  else roundedRectPath(ctx, padX, footY, footW, footH, 10);
  ctx.fill();
  ctx.strokeStyle = opts.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (bday && player.birthday) {
    drawVectorCake(ctx, padX + 24, footY + footH / 2 + 1, 10.5, opts.iconColor);
  } else {
    drawVectorStar(ctx, padX + 24, footY + footH / 2, 6, opts.iconColor);
  }

  const displayName = (player.name || "FCL Player").trim().toUpperCase();
  const leftNote =
    bday && player.birthday
      ? `BIRTHDAY HIGHLIGHTED: ${player.birthday.toUpperCase()}   ·   HAPPY NEW YEAR 2027`
      : `WISHING ${displayName} A CHAMPION YEAR 2027`;

  drawFittedText(ctx, leftNote, padX + 42, footY + 26, {
    size: 13,
    minSize: 9.5,
    weight: 800,
    color: opts.leftColor,
    maxW: 680,
  });

  ctx.textAlign = "right";
  ctx.fillStyle = opts.rightColor;
  ctx.font = `800 12.5px ${DISPLAY_FONT}`;
  ctx.fillText("© FCL ONLINE  ·  fclbd.vercel.app", 1080 - padX - 16, footY + 26);
  ctx.restore();
}

/* ==================== 5 ARTISTIC "2027" WORDMARK RENDERERS ==================== */

/** Design 1 (Golden Dawn): Metallic Gold Gradient + Crisp Deep Offset Shadow */
function drawStylized2027Metallic(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 84px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  // Clean offset shadow
  ctx.fillStyle = "rgba(10, 22, 46, 0.55)";
  ctx.fillText("2027", x + 4, y + 5);
  // Metallic champagne-gold gradient
  const grad = ctx.createLinearGradient(x, y - 66, x + 220, y);
  grad.addColorStop(0, "#fff2b2");
  grad.addColorStop(0.45, "#f4c44e");
  grad.addColorStop(0.75, "#e09f24");
  grad.addColorStop(1, "#ffe799");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);
  // Crisp highlight hairline stroke
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.2;
  ctx.strokeText("2027", x, y);
  ctx.restore();
}

/** Design 2 (Azure Celebration): Split Two-Tone Sky/Royal with Diagonal Ribbon Slash */
function drawStylized2027Split(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `italic 900 82px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  // Soft cyan echo
  ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
  ctx.fillText("2027", x + 4, y + 4);
  // Top-half clip (Bright Sky)
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 10, y - 80, 270, 44);
  ctx.clip();
  ctx.fillStyle = "#0ea5e9";
  ctx.fillText("2027", x, y);
  ctx.restore();
  // Bottom-half clip (Rich Royal Navy)
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 10, y - 36, 270, 50);
  ctx.clip();
  ctx.fillStyle = "#163a70";
  ctx.fillText("2027", x, y);
  ctx.restore();
  // Crisp white ribbon cut line across middle
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 35);
  ctx.lineTo(x + 215, y - 37);
  ctx.stroke();
  ctx.restore();
}

/** Design 3 (Coral Sunrise): Editorial Layered Serif with Gold Outline Shadow */
function drawStylized2027Serif(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 84px ${SERIF_FONT}`;
  ctx.textAlign = "left";
  // Offset warm gold outline layer
  ctx.strokeStyle = "#e09f3e";
  ctx.lineWidth = 2.6;
  ctx.strokeText("2027", x + 5, y + 4);
  // Rich coral-terracotta fill
  const grad = ctx.createLinearGradient(x, y - 65, x, y + 5);
  grad.addColorStop(0, "#e25d52");
  grad.addColorStop(1, "#b83539");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);
  ctx.restore();
}

/** Design 4 (Mint Breeze): 4 Individual Geometric Stamped Color Tiles [2][0][2][7] */
function drawStylized2027Blocks(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const digits = [
    { ch: "2", bg: "#0f766e", fg: "#ffffff" },
    { ch: "0", bg: "#f59e0b", fg: "#0f172a" },
    { ch: "2", bg: "#0284c7", fg: "#ffffff" },
    { ch: "7", bg: "#e11d48", fg: "#ffffff" },
  ];
  const tileW = 50;
  const tileH = 56;
  const gap = 8;
  ctx.save();
  digits.forEach((d, idx) => {
    const tx = x + idx * (tileW + gap);
    const ty = y - tileH + (idx % 2 === 1 ? 4 : 0);
    // Crisp drop plate
    ctx.fillStyle = "rgba(15, 118, 110, 0.16)";
    roundedRectPath(ctx, tx + 3, ty + 4, tileW, tileH, 11);
    ctx.fill();
    // Main tile
    ctx.fillStyle = d.bg;
    roundedRectPath(ctx, tx, ty, tileW, tileH, 11);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = d.fg;
    ctx.font = `900 36px ${DISPLAY_FONT}`;
    ctx.fillText(d.ch, tx + tileW / 2, ty + 41);
  });
  ctx.restore();
}

/** Design 5 (Royal Amber Gala): Luxury Double-Outlined Champagne Gold Numerals */
function drawStylized2027Gala(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 84px ${SERIF_FONT}`;
  ctx.textAlign = "left";
  // Soft luminous outer gold border
  ctx.strokeStyle = "#f7d16c";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeText("2027", x, y);
  // Rich indigo inner fill
  ctx.fillStyle = "#352866";
  ctx.fillText("2027", x, y);
  // Inner crisp champagne highlight
  ctx.strokeStyle = "#fff1c2";
  ctx.lineWidth = 1.4;
  ctx.strokeText("2027", x, y);
  ctx.restore();
}

/* ==================== 10 INTERLEAVED MASTER LAYOUT RENDERERS ==================== */

async function render2027CalendarPng(
  player: FclPlayer,
  layoutId: CalendarLayoutId,
  wishLang: WishLang
): Promise<{ blob: Blob; url: string }> {
  const S = 2;
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W * S;
  canvas.height = H * S;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(S, S);
  ctx.textBaseline = "alphabetic";

  const photoSrc = resolvePlayerPhoto(player.photoUrl || player.photo);
  const [logoImg, stadiumImg, playerImgRaw, fallbackImg] = await Promise.all([
    loadImage("/fcl-logo.png"),
    loadImage("/fcl-summary-stadium.webp"),
    loadImage(photoSrc),
    loadImage(PLACEHOLDER_AVATAR),
  ]);
  const playerImg = playerImgRaw || fallbackImg;
  const stats = buildCareerStats(player);
  const bday = parseBirthdayMonthDay(player.birthday);
  const displayName = (player.name || "FCL Player").trim();
  const wish = WISH_COPY[wishLang];

  const metaParts: string[] = [];
  if (player.role) metaParts.push(player.role.toUpperCase());
  if (player.debutYear) metaParts.push(`DEBUT ${player.debutYear.toUpperCase()}`);
  if (player.birthday && player.birthday !== "—") metaParts.push(`BDAY ${player.birthday.toUpperCase()}`);
  const metaLine = metaParts.join("   ·   ") || "OFFICIAL FCL PLAYER";

  /* ------------------------------------------------------------------------
   * 01 [CLASSIC] ROYAL SLATE — Brightened, Eye-Soothing Luminous Twilight Navy
   * ------------------------------------------------------------------------ */
  if (layoutId === "slate-gold") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#23395d");
    bg.addColorStop(0.5, "#2b446e");
    bg.addColorStop(1, "#1e3252");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (stadiumImg) {
      const r = Math.max(W / stadiumImg.width, H / stadiumImg.height);
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.drawImage(stadiumImg, (W - stadiumImg.width * r) / 2, (H - stadiumImg.height * r) / 2, stadiumImg.width * r, stadiumImg.height * r);
      ctx.restore();
    }
    drawSubtleDotTexture(ctx, 20, 20, W - 40, H - 40, "rgba(244,209,122,0.06)", 26);

    ctx.strokeStyle = "rgba(242, 203, 110, 0.48)";
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 14, 14, W - 28, H - 28, 20);
    ctx.stroke();

    if (logoImg) ctx.drawImage(logoImg, 28, 30, 48, 48);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 22px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", 86, 54);
    ctx.fillStyle = "#bae0ff";
    ctx.font = `700 11.5px ${DISPLAY_FONT}`;
    ctx.fillText("OFFICIAL 2027 PERSONALIZED EDITION", 86, 72);

    const pillGrad = ctx.createLinearGradient(740, 34, 1052, 34);
    pillGrad.addColorStop(0, "#e3b652");
    pillGrad.addColorStop(0.5, "#fae29c");
    pillGrad.addColorStop(1, "#e3b652");
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 28,
      y: 34,
      height: 38,
      fontSize: 14.5,
      fontWeight: 900,
      bg: pillGrad,
      textColor: "#1b2e4d",
      starColor: "#1b2e4d",
      padX: 18,
      radius: 10,
    });

    // Hero Panel (brightened royal slate surface)
    ctx.fillStyle = "rgba(49, 74, 115, 0.90)";
    roundedRectPath(ctx, 28, 94, W - 56, 256, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(242, 203, 110, 0.42)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Arch Portrait
    const px = 50, py = 108, pw = 186, ph = 228;
    ctx.save();
    topArchPath(ctx, px - 4, py - 4, pw + 8, ph + 8, 16);
    ctx.strokeStyle = "#f2cb6e";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    topArchPath(ctx, px, py, pw, ph, 14);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#314a73");
    ctx.restore();

    const ix = 266;
    const iw = W - 28 - ix - 20;

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(242, 203, 110, 0.10)";
    ctx.font = `900 96px ${DISPLAY_FONT}`;
    ctx.fillText("2027", W - 46, 202);
    ctx.restore();

    drawFittedText(ctx, displayName, ix, 162, {
      size: 40,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      maxW: iw,
    });

    drawFittedText(ctx, metaLine, ix, 194, {
      size: 13.5,
      minSize: 10,
      weight: 800,
      color: "#f7d98c",
      maxW: iw,
    });

    ctx.fillStyle = "rgba(242, 203, 110, 0.55)";
    ctx.fillRect(ix, 210, 90, 2.5);

    const sGap = 10;
    const sW = (iw - sGap * (stats.length - 1)) / stats.length;
    const sY = 232;
    const sH = 98;
    stats.forEach((st, idx) => {
      const sx = ix + idx * (sW + sGap);
      ctx.fillStyle = "rgba(30, 50, 82, 0.72)";
      roundedRectPath(ctx, sx, sY, sW, sH, 12);
      ctx.fill();
      ctx.strokeStyle = st.accent ? "rgba(242, 203, 110, 0.52)" : "rgba(166, 204, 245, 0.32)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#fae29c" : "#a8d8ff";
      ctx.font = `900 ${stats.length <= 4 ? 30 : 25}px ${DISPLAY_FONT}`;
      ctx.fillText(st.val, sx + sW / 2, sY + 52);

      ctx.fillStyle = "#d1e3f8";
      ctx.font = `800 10.5px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, sx + sW / 2, sY + 78);
    });

    draw12MonthGrid(ctx, bday, {
      variant: "slate",
      cardBg: "#314b76",
      cardBorder: "rgba(176, 208, 245, 0.30)",
      bdayCardBorder: "#f2cb6e",
      headerBg: "#3e5c8e",
      bdayHeaderBg: "#c49430",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#bae0ff",
      dowColor: "#c5dbf2",
      weekendColor: "#ffb8a8",
      weekendBg: "rgba(255, 184, 168, 0.11)",
      dayColor: "#f7fbff",
      dividerColor: "rgba(176, 208, 245, 0.24)",
      bdayFill: "#f2cb6e",
      bdayRing: "rgba(250, 226, 156, 0.65)",
      bdayText: "#1b2e4d",
      jan1Fill: "rgba(147, 213, 255, 0.32)",
      jan1Text: "#ffffff",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#2d4670",
      border: "rgba(242, 203, 110, 0.42)",
      leftColor: "#fae29c",
      rightColor: "#cde1f7",
      iconColor: "#f2cb6e",
    });
  }

  /* ------------------------------------------------------------------------
   * 02 [NEW · WISH PRO] GOLDEN DAWN WISH — Unified Greeting Frame + Metallic Gold 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "wish-golden-dawn") {
    // Bright warm champagne-cream base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#fdfaf3");
    bg.addColorStop(1, "#f5ecd9");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Unified Greeting Card Hero Frame (y: 22 .. 350)
    const heroGrad = ctx.createLinearGradient(28, 22, W - 28, 350);
    heroGrad.addColorStop(0, "#1f3c6d");
    heroGrad.addColorStop(0.55, "#2b508a");
    heroGrad.addColorStop(1, "#213f73");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "#f0c250";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Subtle sunlit golden dawn arc glow behind 2027
    const dawnGlow = ctx.createRadialGradient(480, 120, 10, 480, 120, 320);
    dawnGlow.addColorStop(0, "rgba(255, 223, 128, 0.22)");
    dawnGlow.addColorStop(1, "transparent");
    ctx.fillStyle = dawnGlow;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();

    // Subtle crisp corner stars inside Wish Frame
    drawVectorStar(ctx, 1018, 56, 9, "#fae08c");
    drawVectorStar(ctx, 992, 76, 5, "#93d5ff");
    drawVectorStar(ctx, 984, 48, 4, "#ffffff");

    // Left Large Rounded-Square Framed Portrait with Cream Mat
    const px = 54, py = 46, pw = 216, ph = 280;
    ctx.fillStyle = "#fdf8ee";
    roundedRectPath(ctx, px - 6, py - 6, pw + 12, ph + 12, 18);
    ctx.fill();
    ctx.strokeStyle = "#f0c250";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, px, py, pw, ph, 13);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#2b508a");
    ctx.restore();

    // Small FCL Brand Tag on bottom-left of photo
    if (logoImg) {
      ctx.save();
      ctx.fillStyle = "rgba(31, 60, 109, 0.88)";
      roundedRectPath(ctx, px + 8, py + ph - 36, 74, 28, 8);
      ctx.fill();
      ctx.drawImage(logoImg, px + 13, py + ph - 32, 20, 20);
      ctx.fillStyle = "#fae29c";
      ctx.font = `900 12px ${DISPLAY_FONT}`;
      ctx.textAlign = "left";
      ctx.fillText("FCL", px + 38, py + ph - 17);
      ctx.restore();
    }

    // Right Unified Wish Composition (x: 300 .. 1028)
    const ix = 302;
    const iw = W - 52 - ix;

    // Ribbon pill: "HAPPY NEW YEAR"
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR",
      leftX: ix,
      y: 44,
      height: 34,
      fontSize: 14,
      fontWeight: 900,
      bg: "rgba(244, 196, 78, 0.22)",
      border: "#f4c44e",
      borderWidth: 1.6,
      textColor: "#fff5cc",
      starColor: "#f4c44e",
      padX: 16,
      radius: 999,
    });

    // Designer Metallic Gold "2027" + Beside-It Wish Lines
    drawStylized2027Metallic(ctx, ix, 162);

    // Warm New Year Wish Block right beside "2027"
    const wishX = ix + 228;
    const wishMaxW = W - 52 - wishX;
    ctx.fillStyle = "#f4c44e";
    ctx.fillRect(wishX - 14, 98, 2.5, 66);

    drawFittedText(ctx, wish.line1, wishX, 122, {
      size: 16,
      minSize: 11.5,
      weight: 700,
      color: "#ffffff",
      maxW: wishMaxW,
    });
    drawFittedText(ctx, wish.line2, wishX, 148, {
      size: 16,
      minSize: 11.5,
      weight: 700,
      color: "#dbeeff",
      maxW: wishMaxW,
    });

    // Sender Signature Row: "WARM WISHES FROM [PLAYER NAME]"
    ctx.fillStyle = "rgba(244, 196, 78, 0.35)";
    ctx.fillRect(ix, 184, iw, 1.2);

    drawFittedText(ctx, `${wish.fromPrefix}  ·  ${metaLine}`, ix, 208, {
      size: 11.5,
      minSize: 9.5,
      weight: 800,
      color: "#fae29c",
      maxW: iw,
    });

    drawFittedText(ctx, displayName, ix, 250, {
      size: 38,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      maxW: iw,
      fontFamily: SERIF_FONT,
    });

    // Compact Core Stats Row
    drawCompactWishStats(ctx, stats, ix, 274, iw, {
      pillBg: "rgba(18, 36, 68, 0.56)",
      pillBorder: "rgba(244, 196, 78, 0.42)",
      valColor: "#ffffff",
      accentValColor: "#ffe28a",
      labelColor: "#c8dff7",
    });

    // Bright Warm Cream Calendar Grid
    draw12MonthGrid(ctx, bday, {
      variant: "clean-pill",
      cardBg: "#ffffff",
      cardBorder: "rgba(31, 60, 109, 0.16)",
      bdayCardBorder: "#d99b26",
      headerBg: "#25467d",
      bdayHeaderBg: "#c98b16",
      monthColor: "#fff8e6",
      bdayMonthColor: "#ffffff",
      yearColor: "#a8d2ff",
      dowColor: "#486182",
      weekendColor: "#c9384a",
      weekendBg: "rgba(201, 56, 74, 0.06)",
      dayColor: "#172b4d",
      dayCellBg: "#f6f9fd",
      dividerColor: "rgba(31, 60, 109, 0.12)",
      bdayFill: "#e3a01e",
      bdayRing: "#25467d",
      bdayText: "#ffffff",
      jan1Fill: "#25467d",
      jan1Text: "#ffe28a",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#234378",
      border: "#f0c250",
      leftColor: "#ffe8a3",
      rightColor: "#d3e4f7",
      iconColor: "#f0c250",
    });
  }

  /* ------------------------------------------------------------------------
   * 03 [CLASSIC] IVORY MAGAZINE — Warm Print Paper + Tall Right Photo + Bigger Dates
   * ------------------------------------------------------------------------ */
  else if (layoutId === "ivory-editorial") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f9f5ee");
    bg.addColorStop(1, "#efe8db");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#1d335f";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.strokeStyle = "rgba(186, 134, 48, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(22, 22, W - 44, H - 44);

    const photoX = 816, photoY = 40, photoW = 224, photoH = 300;
    ctx.fillStyle = "#dfd0b4";
    ctx.fillRect(photoX + 7, photoY + 7, photoW, photoH);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(photoX - 4, photoY - 4, photoW + 8, photoH + 8);
    ctx.strokeStyle = "#1d335f";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(photoX - 4, photoY - 4, photoW + 8, photoH + 8);

    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoW, photoH);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, photoX, photoY, photoW, photoH, "#e5dccb");
    ctx.restore();

    drawDynamicBadge(ctx, {
      text: "2027 EDITION",
      rightX: photoX + photoW - 8,
      y: photoY + photoH - 34,
      height: 26,
      fontSize: 11,
      fontWeight: 900,
      bg: "#1d335f",
      textColor: "#f9f5ee",
      padX: 11,
      radius: 4,
    });

    if (logoImg) ctx.drawImage(logoImg, 36, 40, 46, 46);
    ctx.textAlign = "left";
    ctx.fillStyle = "#1d335f";
    ctx.font = `900 18px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", 94, 61);
    ctx.fillStyle = "#8c6526";
    ctx.font = `800 11px ${DISPLAY_FONT}`;
    ctx.fillText("ANNUAL COLLECTOR CALENDAR", 94, 79);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: photoX - 24,
      y: 44,
      height: 34,
      fontSize: 12.5,
      fontWeight: 900,
      bg: "#1d335f",
      border: "#c28d34",
      borderWidth: 1.5,
      textColor: "#f9f5ee",
      starColor: "#f0c869",
      padX: 15,
      radius: 6,
    });

    ctx.fillStyle = "#1d335f";
    ctx.fillRect(36, 102, photoX - 60, 2);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(29, 51, 95, 0.08)";
    ctx.font = `900 112px ${SERIF_FONT}`;
    ctx.fillText("2027", photoX - 24, 210);
    ctx.restore();

    drawFittedText(ctx, displayName, 36, 170, {
      size: 46,
      minSize: 24,
      weight: 900,
      color: "#152547",
      maxW: photoX - 66,
      fontFamily: SERIF_FONT,
    });

    drawFittedText(ctx, metaLine, 36, 202, {
      size: 13.5,
      minSize: 10,
      weight: 800,
      color: "#b03434",
      maxW: photoX - 66,
    });

    const stripY = 232;
    const stripW = photoX - 60;
    const stripH = 108;
    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, 36, stripY, stripW, stripH, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(29, 51, 95, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const colW = stripW / stats.length;
    stats.forEach((st, idx) => {
      const cx = 36 + idx * colW + colW / 2;
      if (idx > 0) {
        ctx.strokeStyle = "rgba(29, 51, 95, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(36 + idx * colW, stripY + 18);
        ctx.lineTo(36 + idx * colW, stripY + stripH - 18);
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#b07119" : "#1d335f";
      ctx.font = `900 ${stats.length <= 4 ? 32 : 26}px ${SERIF_FONT}`;
      ctx.fillText(st.val, cx, stripY + 58);

      ctx.fillStyle = "#5b677d";
      ctx.font = `800 10.5px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, cx, stripY + 84);
    });

    draw12MonthGrid(ctx, bday, {
      variant: "ivory",
      cardBg: "#ffffff",
      cardBorder: "rgba(29, 51, 95, 0.17)",
      bdayCardBorder: "#bf882a",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(229, 181, 79, 0.22)",
      monthColor: "#1d335f",
      bdayMonthColor: "#8f5c0e",
      yearColor: "#7e8ba3",
      dowColor: "#54627a",
      weekendColor: "#c23b3b",
      weekendBg: "rgba(194, 59, 59, 0.06)",
      dayColor: "#1b2840",
      dividerColor: "rgba(29, 51, 95, 0.13)",
      bdayFill: "#c23b3b",
      bdayRing: "#d9a544",
      bdayText: "#ffffff",
      jan1Fill: "#1d335f",
      jan1Text: "#ffffff",
      useSerifMonth: true,
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#ffffff",
      border: "rgba(29, 51, 95, 0.20)",
      leftColor: "#1d335f",
      rightColor: "#54627a",
      iconColor: "#c23b3b",
    });
  }

  /* ------------------------------------------------------------------------
   * 04 [NEW · WISH PRO] AZURE CELEBRATION — Bright Sky-Blue & White + Split 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "wish-azure-celebration") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f2f8ff");
    bg.addColorStop(1, "#e6f1fc");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Unified Crisp White & Sky-Blue Wish Hero Frame (y: 22 .. 350)
    const cardGrad = ctx.createLinearGradient(28, 22, W - 28, 350);
    cardGrad.addColorStop(0, "#ffffff");
    cardGrad.addColorStop(0.65, "#f5faff");
    cardGrad.addColorStop(1, "#e1f0ff");
    ctx.fillStyle = cardGrad;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(14, 116, 214, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Decorative diagonal bright sky-blue corner band on right behind photo
    ctx.save();
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.clip();
    const bandGrad = ctx.createLinearGradient(730, 22, W - 28, 350);
    bandGrad.addColorStop(0, "#0284c7");
    bandGrad.addColorStop(1, "#1d4ed8");
    ctx.fillStyle = bandGrad;
    ctx.beginPath();
    ctx.moveTo(760, 22);
    ctx.lineTo(W - 28, 22);
    ctx.lineTo(W - 28, 350);
    ctx.lineTo(690, 350);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Right Circular Spotlight Portrait overlapping the sky band
    const pCx = 888, pCy = 186, pR = 116;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#dbeafe");
    ctx.restore();

    // Left Unified Wish Typography Column (x: 56 .. 700)
    const lx = 56;
    const lw = 640;

    // Top row: FCL mini logo + "HAPPY NEW YEAR" Azure Ribbon
    if (logoImg) ctx.drawImage(logoImg, lx, 40, 38, 38);
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR",
      leftX: lx + 48,
      y: 42,
      height: 34,
      fontSize: 13.5,
      fontWeight: 900,
      bg: "#0284c7",
      textColor: "#ffffff",
      starColor: "#fde047",
      padX: 16,
      radius: 999,
    });

    // Split Two-Tone Designer "2027"
    drawStylized2027Split(ctx, lx, 160);

    // Warm Wish Quote right beside 2027
    const wx = lx + 232;
    const wMax = lw - 232;
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(wx - 12, 96, 3, 66);

    drawFittedText(ctx, wish.line1, wx, 120, {
      size: 15.5,
      minSize: 11,
      weight: 700,
      color: "#163a70",
      maxW: wMax,
    });
    drawFittedText(ctx, wish.line2, wx, 146, {
      size: 15.5,
      minSize: 11,
      weight: 700,
      color: "#365985",
      maxW: wMax,
    });

    // Sender Name + Role
    ctx.fillStyle = "rgba(2, 132, 199, 0.22)";
    ctx.fillRect(lx, 182, lw, 1.4);

    drawFittedText(ctx, `${wish.fromPrefix}  ·  ${metaLine}`, lx, 206, {
      size: 11.5,
      minSize: 9.5,
      weight: 800,
      color: "#0284c7",
      maxW: lw,
    });

    drawFittedText(ctx, displayName, lx, 250, {
      size: 40,
      minSize: 22,
      weight: 900,
      color: "#102a52",
      maxW: lw,
    });

    drawCompactWishStats(ctx, stats, lx, 274, lw, {
      pillBg: "#edf5ff",
      pillBorder: "rgba(2, 132, 199, 0.28)",
      valColor: "#102a52",
      accentValColor: "#0284c7",
      labelColor: "#4b6a91",
    });

    draw12MonthGrid(ctx, bday, {
      variant: "clean-pill",
      cardBg: "#ffffff",
      cardBorder: "rgba(2, 132, 199, 0.20)",
      bdayCardBorder: "#f59e0b",
      headerBg: "#0284c7",
      bdayHeaderBg: "#d97706",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#bae6fd",
      dowColor: "#4b6a91",
      weekendColor: "#dc2646",
      weekendBg: "rgba(220, 38, 70, 0.055)",
      dayColor: "#122c52",
      dayCellBg: "#f4f9ff",
      dividerColor: "rgba(2, 132, 199, 0.14)",
      bdayFill: "#f59e0b",
      bdayRing: "#0284c7",
      bdayText: "#0f172a",
      jan1Fill: "#0284c7",
      jan1Text: "#ffffff",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#0b5ba8",
      border: "#38bdf8",
      leftColor: "#ffffff",
      rightColor: "#cde8ff",
      iconColor: "#fde047",
    });
  }

  /* ------------------------------------------------------------------------
   * 05 [CLASSIC] EMERALD PAVILION — Brighter Cricket Heritage Green & Warm Cream
   * ------------------------------------------------------------------------ */
  else if (layoutId === "emerald-pavilion") {
    ctx.fillStyle = "#f9f5eb";
    ctx.fillRect(0, 0, W, H);

    const topGrad = ctx.createLinearGradient(0, 0, W, 346);
    topGrad.addColorStop(0, "#194d3f");
    topGrad.addColorStop(0.5, "#236654");
    topGrad.addColorStop(1, "#184a3c");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, 346);

    drawSubtleDotTexture(ctx, 20, 20, W - 40, 315, "rgba(232,188,92,0.09)", 24);

    ctx.fillStyle = "#dfb052";
    ctx.fillRect(0, 344, W, 4);

    ctx.strokeStyle = "rgba(223, 176, 82, 0.55)";
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 14, 14, W - 28, H - 28, 20);
    ctx.stroke();

    if (logoImg) ctx.drawImage(logoImg, 32, 30, 46, 46);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 18px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", 88, 51);
    ctx.fillStyle = "#f0c973";
    ctx.font = `800 11px ${DISPLAY_FONT}`;
    ctx.fillText("HERITAGE PAVILION · 2027", 88, 69);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 32,
      y: 34,
      height: 36,
      fontSize: 13.5,
      fontWeight: 900,
      bg: "rgba(223, 176, 82, 0.22)",
      border: "#e8be66",
      borderWidth: 1.5,
      textColor: "#fff0c4",
      starColor: "#f0c973",
      padX: 16,
      radius: 999,
    });

    const medCx = W / 2;
    const medCy = 152;
    const medR = 84;

    ctx.save();
    ctx.strokeStyle = "rgba(240, 201, 115, 0.52)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR + 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#e8be66";
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR + 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR, 0, Math.PI * 2);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, medCx - medR, medCy - medR, medR * 2, medR * 2, "#236654");
    ctx.restore();

    const splitIdx = Math.ceil(stats.length / 2);
    const leftStats = stats.slice(0, splitIdx);
    const rightStats = stats.slice(splitIdx);

    const drawSideStats = (items: StatItem[], startX: number, availW: number) => {
      if (!items.length) return;
      const gap = 10;
      const boxW = (availW - gap * (items.length - 1)) / items.length;
      const boxY = 118;
      const boxH = 84;
      items.forEach((st, idx) => {
        const bx = startX + idx * (boxW + gap);
        ctx.fillStyle = "rgba(17, 56, 45, 0.55)";
        roundedRectPath(ctx, bx, boxY, boxW, boxH, 10);
        ctx.fill();
        ctx.strokeStyle = st.accent ? "rgba(240, 201, 115, 0.65)" : "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = st.accent ? "#fae098" : "#ffffff";
        ctx.font = `900 ${items.length <= 2 ? 28 : 23}px ${SERIF_FONT}`;
        ctx.fillText(st.val, bx + boxW / 2, boxY + 45);

        ctx.fillStyle = "#cde5db";
        ctx.font = `800 10px ${DISPLAY_FONT}`;
        ctx.fillText(st.label, bx + boxW / 2, boxY + 69);
      });
    };

    drawSideStats(leftStats, 32, 386);
    drawSideStats(rightStats, W - 32 - 386, 386);

    drawFittedText(ctx, displayName, W / 2, 286, {
      size: 38,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      align: "center",
      maxW: W - 100,
      fontFamily: SERIF_FONT,
    });

    drawFittedText(ctx, metaLine, W / 2, 316, {
      size: 13,
      minSize: 10,
      weight: 800,
      color: "#f5d78c",
      align: "center",
      maxW: W - 120,
    });

    draw12MonthGrid(ctx, bday, {
      variant: "emerald",
      cardBg: "#ffffff",
      cardBorder: "rgba(30, 92, 75, 0.20)",
      bdayCardBorder: "#cf9930",
      headerBg: "#1f5c4b",
      bdayHeaderBg: "#bf8822",
      monthColor: "#fff2cc",
      bdayMonthColor: "#ffffff",
      yearColor: "#bde0d2",
      dowColor: "#46695d",
      weekendColor: "#b52d43",
      weekendBg: "rgba(181, 45, 67, 0.06)",
      dayColor: "#14382d",
      dayCellBg: "rgba(31, 92, 75, 0.045)",
      dividerColor: "rgba(31, 92, 75, 0.14)",
      bdayFill: "#cf9930",
      bdayRing: "#1f5c4b",
      bdayText: "#ffffff",
      jan1Fill: "#1f5c4b",
      jan1Text: "#fff2cc",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#1f5c4b",
      border: "#dfb052",
      leftColor: "#fff0c4",
      rightColor: "#d3ebe0",
      iconColor: "#e8be66",
    });
  }

  /* ------------------------------------------------------------------------
   * 06 [NEW · WISH PRO] CORAL SUNRISE — Warm Peach-Cream + Polaroid Photo + Serif 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "wish-coral-sunrise") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#fff8f1");
    bg.addColorStop(1, "#faeadd");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Unified Sunlit Peach-Coral Studio Card (y: 22 .. 350)
    const cardGrad = ctx.createLinearGradient(28, 22, W - 28, 350);
    cardGrad.addColorStop(0, "#fff3e6");
    cardGrad.addColorStop(0.5, "#ffe4cf");
    cardGrad.addColorStop(1, "#ffd7be");
    ctx.fillStyle = cardGrad;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 83, 79, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Soft sunrise radial highlight
    const sun = ctx.createRadialGradient(240, 80, 10, 240, 80, 260);
    sun.addColorStop(0, "rgba(255, 255, 255, 0.65)");
    sun.addColorStop(1, "transparent");
    ctx.fillStyle = sun;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();

    // Tactile Slightly-Tilted Polaroid Photo Frame on Left
    ctx.save();
    ctx.translate(166, 188);
    ctx.rotate(-0.045);
    // Drop shadow
    ctx.fillStyle = "rgba(138, 56, 42, 0.16)";
    roundedRectPath(ctx, -108, -138, 222, 282, 10);
    ctx.fill();
    // White polaroid paper
    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, -112, -142, 222, 282, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 83, 79, 0.25)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Photo window inside polaroid
    ctx.save();
    roundedRectPath(ctx, -98, -128, 194, 222, 6);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, -98, -128, 194, 222, "#f8d5c2");
    ctx.restore();
    // Handwritten-style Polaroid Caption
    ctx.textAlign = "center";
    ctx.fillStyle = "#9c3535";
    ctx.font = `italic 800 13.5px ${SERIF_FONT}`;
    ctx.fillText("FCL  ·  2027", 0, 122);
    // Decorative Gold Pin at top center of polaroid
    ctx.fillStyle = "#e09f3e";
    ctx.beginPath();
    ctx.arc(0, -136, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5d6";
    ctx.beginPath();
    ctx.arc(-2, -138, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right Unified Greeting Composition (x: 312 .. 1026)
    const ix = 312;
    const iw = W - 52 - ix;

    if (logoImg) ctx.drawImage(logoImg, W - 92, 40, 40, 40);
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR",
      leftX: ix,
      y: 44,
      height: 34,
      fontSize: 13.5,
      fontWeight: 900,
      bg: "#c93f40",
      textColor: "#fff8f1",
      starColor: "#ffd57a",
      padX: 16,
      radius: 999,
    });

    // Editorial Layered Serif "2027"
    drawStylized2027Serif(ctx, ix, 162);

    // Warm Wish beside 2027
    const wx = ix + 236;
    const wMax = W - 52 - wx;
    ctx.fillStyle = "#d9534f";
    ctx.fillRect(wx - 12, 98, 2.8, 66);

    drawFittedText(ctx, wish.line1, wx, 122, {
      size: 15.5,
      minSize: 11,
      weight: 700,
      color: "#522121",
      maxW: wMax,
    });
    drawFittedText(ctx, wish.line2, wx, 148, {
      size: 15.5,
      minSize: 11,
      weight: 700,
      color: "#7a3b34",
      maxW: wMax,
    });

    ctx.fillStyle = "rgba(201, 63, 64, 0.28)";
    ctx.fillRect(ix, 184, iw, 1.3);

    drawFittedText(ctx, `${wish.fromPrefix}  ·  ${metaLine}`, ix, 208, {
      size: 11.5,
      minSize: 9.5,
      weight: 800,
      color: "#b83539",
      maxW: iw,
    });

    drawFittedText(ctx, displayName, ix, 250, {
      size: 40,
      minSize: 22,
      weight: 900,
      color: "#3d181a",
      maxW: iw,
      fontFamily: SERIF_FONT,
    });

    drawCompactWishStats(ctx, stats, ix, 274, iw, {
      pillBg: "rgba(255, 255, 255, 0.85)",
      pillBorder: "rgba(201, 63, 64, 0.26)",
      valColor: "#3d181a",
      accentValColor: "#c93f40",
      labelColor: "#824c46",
    });

    draw12MonthGrid(ctx, bday, {
      variant: "burgundy",
      cardBg: "#ffffff",
      cardBorder: "rgba(201, 63, 64, 0.18)",
      bdayCardBorder: "#e09f3e",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(243, 156, 107, 0.22)",
      monthColor: "#b83539",
      bdayMonthColor: "#8c4a14",
      yearColor: "#b08278",
      dowColor: "#7a534d",
      weekendColor: "#c93f40",
      weekendBg: "rgba(201, 63, 64, 0.06)",
      dayColor: "#361c1d",
      dividerColor: "rgba(201, 63, 64, 0.13)",
      bdayFill: "#c93f40",
      bdayRing: "#e09f3e",
      bdayText: "#ffffff",
      jan1Fill: "#e09f3e",
      jan1Text: "#3d181a",
      accentBar: "#e25d52",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#b83539",
      border: "#f39c6b",
      leftColor: "#fff4e6",
      rightColor: "#ffdcd2",
      iconColor: "#ffd57a",
    });
  }

  /* ------------------------------------------------------------------------
   * 07 [CLASSIC] ARENA BROADCAST — Brightened Royal-Steel Sports Pro
   * ------------------------------------------------------------------------ */
  else if (layoutId === "stadium-steel") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f0f5fb");
    bg.addColorStop(1, "#e2ecf7");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const hdrGrad = ctx.createLinearGradient(0, 0, W, 320);
    hdrGrad.addColorStop(0, "#1d4278");
    hdrGrad.addColorStop(0.55, "#2b5ba0");
    hdrGrad.addColorStop(1, "#204780");
    ctx.fillStyle = hdrGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 316);
    ctx.lineTo(0, 342);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    for (let sx = 540; sx < W + 100; sx += 58) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 24, 0);
      ctx.lineTo(sx - 66, 342);
      ctx.lineTo(sx - 90, 342);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = "#f0a51a";
    ctx.beginPath();
    ctx.moveTo(0, 340);
    ctx.lineTo(W, 314);
    ctx.lineTo(W, 320);
    ctx.lineTo(0, 346);
    ctx.closePath();
    ctx.fill();

    if (logoImg) ctx.drawImage(logoImg, 32, 26, 44, 44);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `italic 900 20px ${DISPLAY_FONT}`;
    ctx.fillText("FCL ARENA · OFFICIAL 2027", 86, 55);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 32,
      y: 28,
      height: 36,
      fontSize: 13.5,
      fontWeight: 900,
      italic: true,
      bg: "#f0a51a",
      textColor: "#102342",
      starColor: "#102342",
      padX: 18,
      chamfer: 9,
    });

    const px = 36, py = 88, pw = 204, ph = 248;
    ctx.save();
    chamferRectPath(ctx, px - 5, py - 5, pw + 10, ph + 10, 20);
    ctx.fillStyle = "#f0a51a";
    ctx.fill();
    chamferRectPath(ctx, px - 2, py - 2, pw + 4, ph + 4, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    ctx.save();
    chamferRectPath(ctx, px, py, pw, ph, 16);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#244e8c");
    ctx.restore();

    const ix = 268;
    const iw = W - 32 - ix;

    drawFittedText(ctx, displayName.toUpperCase(), ix, 150, {
      size: 40,
      minSize: 22,
      weight: 900,
      italic: true,
      color: "#ffffff",
      maxW: iw,
    });

    drawFittedText(ctx, metaLine, ix, 180, {
      size: 13,
      minSize: 10,
      weight: 800,
      color: "#ffe082",
      maxW: iw,
    });

    const sGap = 10;
    const sW = (iw - sGap * (stats.length - 1)) / stats.length;
    const sY = 204;
    const sH = 92;
    stats.forEach((st, idx) => {
      const sx = ix + idx * (sW + sGap);
      ctx.fillStyle = st.accent ? "rgba(240, 165, 26, 0.22)" : "rgba(15, 36, 70, 0.48)";
      chamferRectPath(ctx, sx, sY, sW, sH, 10);
      ctx.fill();
      ctx.strokeStyle = st.accent ? "#ffca5c" : "rgba(173, 212, 255, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#ffdc7d" : "#ffffff";
      ctx.font = `italic 900 ${stats.length <= 4 ? 30 : 24}px ${DISPLAY_FONT}`;
      ctx.fillText(st.val, sx + sW / 2, sY + 50);

      ctx.fillStyle = "#d4e6fa";
      ctx.font = `800 10px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, sx + sW / 2, sY + 75);
    });

    draw12MonthGrid(ctx, bday, {
      variant: "steel",
      cardBg: "#ffffff",
      cardBorder: "rgba(35, 78, 138, 0.18)",
      bdayCardBorder: "#eba014",
      headerBg: "#24508f",
      bdayHeaderBg: "#db8c04",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#b8dcff",
      dowColor: "#466287",
      weekendColor: "#cc2b43",
      weekendBg: "rgba(204, 43, 67, 0.06)",
      dayColor: "#142c4f",
      dayCellBg: "#f2f7fc",
      dividerColor: "rgba(35, 78, 138, 0.12)",
      bdayFill: "#f0a51a",
      bdayRing: "#24508f",
      bdayText: "#102342",
      jan1Fill: "#24508f",
      jan1Text: "#ffffff",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#214b88",
      border: "#f0a51a",
      leftColor: "#ffe082",
      rightColor: "#d6e5f7",
      iconColor: "#f0a51a",
      chamfer: true,
    });
  }

  /* ------------------------------------------------------------------------
   * 08 [NEW · WISH PRO] MINT BREEZE WISH — Fresh Teal & White + Stamped Tile 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "wish-mint-breeze") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f2fbf8");
    bg.addColorStop(1, "#e2f5ee");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Unified Crisp White & Mint-Teal Wish Frame (y: 22 .. 350)
    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 118, 110, 0.30)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Soft mint botanical wash on top-left inside frame
    ctx.save();
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.clip();
    const mintWash = ctx.createRadialGradient(140, 180, 20, 140, 180, 260);
    mintWash.addColorStop(0, "rgba(52, 211, 153, 0.22)");
    mintWash.addColorStop(1, "transparent");
    ctx.fillStyle = mintWash;
    ctx.fillRect(28, 22, 420, 328);
    // Top colorful accent strip
    const topBar = ctx.createLinearGradient(28, 22, W - 28, 22);
    topBar.addColorStop(0, "#0f766e");
    topBar.addColorStop(0.35, "#34d399");
    topBar.addColorStop(0.7, "#f59e0b");
    topBar.addColorStop(1, "#0284c7");
    ctx.fillStyle = topBar;
    ctx.fillRect(28, 22, W - 56, 7);
    ctx.restore();

    // Left Arched-Window Portrait Frame
    const px = 54, py = 50, pw = 210, ph = 276;
    ctx.save();
    topArchPath(ctx, px - 5, py - 5, pw + 10, ph + 10, 18);
    ctx.fillStyle = "#d1fae5";
    ctx.fill();
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    topArchPath(ctx, px, py, pw, ph, 14);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#ccfbf1");
    ctx.restore();

    // Right Unified Wish Composition (x: 298 .. 1026)
    const ix = 298;
    const iw = W - 52 - ix;

    if (logoImg) ctx.drawImage(logoImg, W - 92, 44, 40, 40);
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR",
      leftX: ix,
      y: 46,
      height: 34,
      fontSize: 13.5,
      fontWeight: 900,
      bg: "#0f766e",
      textColor: "#ffffff",
      starColor: "#fde047",
      padX: 16,
      radius: 10,
    });

    // Geometric Stamped 4-Block Tiles [2][0][2][7]
    drawStylized2027Blocks(ctx, ix, 158);

    // Wish message beside the 4 tiles
    const wx = ix + 244;
    const wMax = W - 52 - wx;
    ctx.fillStyle = "#10b981";
    ctx.fillRect(wx - 12, 102, 3, 58);

    drawFittedText(ctx, wish.line1, wx, 124, {
      size: 15.5,
      minSize: 11,
      weight: 700,
      color: "#0f3d39",
      maxW: wMax,
    });
    drawFittedText(ctx, wish.line2, wx, 148, {
      size: 15.5,
      minSize: 11,
      weight: 700,
      color: "#2c645e",
      maxW: wMax,
    });

    ctx.fillStyle = "rgba(15, 118, 110, 0.20)";
    ctx.fillRect(ix, 182, iw, 1.3);

    drawFittedText(ctx, `${wish.fromPrefix}  ·  ${metaLine}`, ix, 206, {
      size: 11.5,
      minSize: 9.5,
      weight: 800,
      color: "#0f766e",
      maxW: iw,
    });

    drawFittedText(ctx, displayName, ix, 248, {
      size: 40,
      minSize: 22,
      weight: 900,
      color: "#0b2e2b",
      maxW: iw,
    });

    drawCompactWishStats(ctx, stats, ix, 272, iw, {
      pillBg: "#eefaf6",
      pillBorder: "rgba(15, 118, 110, 0.28)",
      valColor: "#0b2e2b",
      accentValColor: "#0f766e",
      labelColor: "#3e6e68",
    });

    draw12MonthGrid(ctx, bday, {
      variant: "clean-pill",
      cardBg: "#ffffff",
      cardBorder: "rgba(15, 118, 110, 0.20)",
      bdayCardBorder: "#f59e0b",
      headerBg: "#0f766e",
      bdayHeaderBg: "#d97706",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#a7f3d0",
      dowColor: "#3e6e68",
      weekendColor: "#d62d4c",
      weekendBg: "rgba(214, 45, 76, 0.055)",
      dayColor: "#0f3330",
      dayCellBg: "#f3fbf8",
      dividerColor: "rgba(15, 118, 110, 0.14)",
      bdayFill: "#f59e0b",
      bdayRing: "#0f766e",
      bdayText: "#0f172a",
      jan1Fill: "#0f766e",
      jan1Text: "#ffffff",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#0f766e",
      border: "#34d399",
      leftColor: "#ecfdf5",
      rightColor: "#a7f3d0",
      iconColor: "#fde047",
    });
  }

  /* ------------------------------------------------------------------------
   * 09 [CLASSIC] VELVET WINE — Brightened Regal Plum-Wine & Warm Sand
   * ------------------------------------------------------------------------ */
  else if (layoutId === "burgundy-luxe") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#faf4eb");
    bg.addColorStop(1, "#f2e8da");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Lifted bright jewel-plum wine hero panel (not gloomy dark!)
    const heroGrad = ctx.createLinearGradient(28, 22, W - 28, 350);
    heroGrad.addColorStop(0, "#5c243c");
    heroGrad.addColorStop(0.55, "#732e4c");
    heroGrad.addColorStop(1, "#542036");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "#deb075";
    ctx.lineWidth = 2;
    ctx.stroke();

    drawSubtleDotTexture(ctx, 40, 34, W - 80, 304, "rgba(242,208,158,0.07)", 24);

    const px = 52, py = 46, pw = 212, ph = 280;
    ctx.fillStyle = "#faf4eb";
    roundedRectPath(ctx, px - 6, py - 6, pw + 12, ph + 12, 16);
    ctx.fill();
    ctx.strokeStyle = "#deb075";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, px, py, pw, ph, 12);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#6e2c49");
    ctx.restore();

    const ix = 296;
    const iw = W - 52 - ix;

    if (logoImg) ctx.drawImage(logoImg, ix, 44, 40, 40);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff6eb";
    ctx.font = `900 16px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", ix + 50, 62);
    ctx.fillStyle = "#f2c994";
    ctx.font = `800 10.5px ${DISPLAY_FONT}`;
    ctx.fillText("COLLECTOR'S EDITION · 2027", ix + 50, 78);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 52,
      y: 46,
      height: 34,
      fontSize: 12.5,
      fontWeight: 900,
      bg: "rgba(222, 176, 117, 0.24)",
      border: "#ebc28a",
      borderWidth: 1.4,
      textColor: "#ffebd0",
      starColor: "#f2c994",
      padX: 15,
      radius: 999,
    });

    ctx.fillStyle = "rgba(222, 176, 117, 0.50)";
    ctx.fillRect(ix, 100, iw, 1.2);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(242, 201, 148, 0.11)";
    ctx.font = `900 106px ${SERIF_FONT}`;
    ctx.fillText("2027", W - 58, 204);
    ctx.restore();

    drawFittedText(ctx, displayName, ix, 164, {
      size: 42,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      maxW: iw,
      fontFamily: SERIF_FONT,
    });

    drawFittedText(ctx, metaLine, ix, 196, {
      size: 13.5,
      minSize: 10,
      weight: 800,
      color: "#f5d09e",
      maxW: iw,
    });

    const sGap = 10;
    const sW = (iw - sGap * (stats.length - 1)) / stats.length;
    const sY = 222;
    const sH = 100;
    stats.forEach((st, idx) => {
      const sx = ix + idx * (sW + sGap);
      ctx.fillStyle = "rgba(56, 20, 36, 0.48)";
      roundedRectPath(ctx, sx, sY, sW, sH, 12);
      ctx.fill();
      ctx.strokeStyle = st.accent ? "rgba(245, 208, 158, 0.60)" : "rgba(255, 246, 235, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = st.accent ? "#f5d09e" : "rgba(245, 208, 158, 0.50)";
      roundedRectPath(ctx, sx + sW / 2 - 16, sY + 8, 32, 3, 2);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#ffdfb0" : "#ffffff";
      ctx.font = `900 ${stats.length <= 4 ? 30 : 25}px ${SERIF_FONT}`;
      ctx.fillText(st.val, sx + sW / 2, sY + 56);

      ctx.fillStyle = "#e8d4dc";
      ctx.font = `800 10px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, sx + sW / 2, sY + 82);
    });

    draw12MonthGrid(ctx, bday, {
      variant: "burgundy",
      cardBg: "#ffffff",
      cardBorder: "rgba(99, 39, 65, 0.18)",
      bdayCardBorder: "#c48b48",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(222, 176, 117, 0.22)",
      monthColor: "#5c243c",
      bdayMonthColor: "#94571c",
      yearColor: "#a68593",
      dowColor: "#6e515e",
      weekendColor: "#b32b4a",
      weekendBg: "rgba(179, 43, 74, 0.06)",
      dayColor: "#331a25",
      dividerColor: "rgba(99, 39, 65, 0.13)",
      bdayFill: "#a3284d",
      bdayRing: "#deb075",
      bdayText: "#ffffff",
      jan1Fill: "#5c243c",
      jan1Text: "#ffdfb0",
      accentBar: "#732e4c",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#5c243c",
      border: "#deb075",
      leftColor: "#ffdfb0",
      rightColor: "#ebd7df",
      iconColor: "#f5d09e",
    });
  }

  /* ------------------------------------------------------------------------
   * 10 [NEW · WISH PRO] ROYAL AMBER GALA — Bright Indigo-Violet + Outlined 2027 + Right Chamfered Gala Photo
   * ------------------------------------------------------------------------ */
  else {
    // Soft luminous pearl-lavender lower base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f6f4fc");
    bg.addColorStop(1, "#ece7f8");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Rich Bright Royal Indigo-Violet Gala Frame (y: 22 .. 350)
    const heroGrad = ctx.createLinearGradient(28, 22, W - 28, 350);
    heroGrad.addColorStop(0, "#352866");
    heroGrad.addColorStop(0.5, "#493787");
    heroGrad.addColorStop(1, "#322661");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 22, W - 56, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "#f7cf68";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawSubtleDotTexture(ctx, 40, 34, W - 80, 304, "rgba(247,207,104,0.08)", 24);

    // Subtle festive stars on top-left corner
    drawVectorStar(ctx, 64, 58, 7.5, "#f7cf68");
    drawVectorStar(ctx, 84, 48, 4, "#ffffff");

    // Large Right-Side Chamfered Gala Portrait Frame
    const px = 812, py = 46, pw = 216, ph = 280;
    ctx.save();
    chamferRectPath(ctx, px - 6, py - 6, pw + 12, ph + 12, 22);
    ctx.fillStyle = "#f7cf68";
    ctx.fill();
    chamferRectPath(ctx, px - 3, py - 3, pw + 6, ph + 6, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    ctx.save();
    chamferRectPath(ctx, px, py, pw, ph, 18);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#493787");
    ctx.restore();

    // Left Unified Gala Greeting Column (x: 56 .. 780)
    const lx = 56;
    const lw = 720;

    if (logoImg) ctx.drawImage(logoImg, lx + 34, 40, 38, 38);
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR",
      leftX: lx + 82,
      y: 42,
      height: 34,
      fontSize: 13.5,
      fontWeight: 900,
      bg: "#f7cf68",
      textColor: "#2b1f54",
      starColor: "#2b1f54",
      padX: 16,
      radius: 999,
    });

    // Outlined Luxury Gold "2027"
    drawStylized2027Gala(ctx, lx, 162);

    // Warm Wish beside 2027
    const wx = lx + 236;
    const wMax = lw - 236;
    ctx.fillStyle = "#f7cf68";
    ctx.fillRect(wx - 14, 98, 2.8, 66);

    drawFittedText(ctx, wish.line1, wx, 122, {
      size: 16,
      minSize: 11.5,
      weight: 700,
      color: "#ffffff",
      maxW: wMax,
    });
    drawFittedText(ctx, wish.line2, wx, 148, {
      size: 16,
      minSize: 11.5,
      weight: 700,
      color: "#e6ddff",
      maxW: wMax,
    });

    ctx.fillStyle = "rgba(247, 207, 104, 0.40)";
    ctx.fillRect(lx, 184, lw, 1.3);

    drawFittedText(ctx, `${wish.fromPrefix}  ·  ${metaLine}`, lx, 208, {
      size: 11.5,
      minSize: 9.5,
      weight: 800,
      color: "#fae198",
      maxW: lw,
    });

    drawFittedText(ctx, displayName, lx, 250, {
      size: 40,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      maxW: lw,
      fontFamily: SERIF_FONT,
    });

    drawCompactWishStats(ctx, stats, lx, 274, lw, {
      pillBg: "rgba(33, 23, 66, 0.56)",
      pillBorder: "rgba(247, 207, 104, 0.45)",
      valColor: "#ffffff",
      accentValColor: "#ffe494",
      labelColor: "#ddd2fa",
    });

    draw12MonthGrid(ctx, bday, {
      variant: "clean-pill",
      cardBg: "#ffffff",
      cardBorder: "rgba(73, 55, 135, 0.18)",
      bdayCardBorder: "#e0a624",
      headerBg: "#493787",
      bdayHeaderBg: "#c98e14",
      monthColor: "#fff8e1",
      bdayMonthColor: "#ffffff",
      yearColor: "#d4c8fa",
      dowColor: "#5c4d85",
      weekendColor: "#c92e58",
      weekendBg: "rgba(201, 46, 88, 0.06)",
      dayColor: "#261c4d",
      dayCellBg: "#f7f5fc",
      dividerColor: "rgba(73, 55, 135, 0.13)",
      bdayFill: "#e8b12c",
      bdayRing: "#493787",
      bdayText: "#1f1640",
      jan1Fill: "#493787",
      jan1Text: "#ffe494",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#3f2f78",
      border: "#f7cf68",
      leftColor: "#ffe7a3",
      rightColor: "#dfd6fa",
      iconColor: "#f7cf68",
    });
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG export failed");
  return { blob, url: URL.createObjectURL(blob) };
}

export default function Calendar2027GiftPage() {
  const [players, setPlayers] = useState<FclPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<FclPlayer | null>(null);
  const [layoutId, setLayoutId] = useState<CalendarLayoutId>("wish-golden-dawn");
  const [wishLang, setWishLang] = useState<WishLang>("en");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [rendering, setRendering] = useState(false);
  const prevUrlRef = useRef<string>("");

  useEffect(() => {
    let alive = true;
    fetch("/api/fcl-data", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        const list: FclPlayer[] = Array.isArray(d?.players) ? d.players : [];
        setPlayers(list);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setRendering(true);
    void (async () => {
      try {
        if (document.fonts) await document.fonts.ready;
        const { url } = await render2027CalendarPng(selected, layoutId, wishLang);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = url;
        setPreviewUrl(url);
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected, layoutId, wishLang]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.nickName || "").toLowerCase().includes(q) ||
        (p.role || "").toLowerCase().includes(q)
    );
  }, [players, search]);

  const activeLayout = CALENDAR_LAYOUTS.find((l) => l.id === layoutId) || CALENDAR_LAYOUTS[0];
  const isWishLayout = activeLayout.badge === "Wish Pro";

  const handleDownload = () => {
    if (!previewUrl || !selected) return;
    const safe = (selected.name || "Player").replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, "_");
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = `FCL-2027-Calendar-${safe}-${activeLayout.fileTag}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <main className="min-h-screen pt-20 pb-24 px-3 sm:px-6">
      <div className="mx-auto max-w-5xl">
        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#1d3459] via-[#264270] to-[#342654] p-5 sm:p-7 text-white shadow-[0_20px_50px_rgba(0,0,0,0.35)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-300/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber-200">
                FCL New Year 2027 · 10 Designer Editions
              </span>
              <h1
                className="mt-2 text-2xl sm:text-3xl font-black tracking-wide text-white"
                style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
              >
                PERSONALIZED 2027 WISH &amp; CALENDAR (4:5 HD)
              </h1>
              <p className="mt-1.5 text-sm text-slate-100/90 max-w-2xl">
                আপনার নাম সিলেক্ট করে <strong className="text-amber-200">১০টি প্রিমিয়াম লেআউট</strong> (৫টি ক্লাসিক ক্যালেন্ডার + ৫টি হ্যাপি নিউ ইয়ার ২০২৭ উইশ কার্ড) থেকে পছন্দের ডিজাইন বেছে <strong className="text-cyan-200">4:5 Ultra HD PNG</strong> ডাউনলোড করে সবাইকে উইশ করুন!
              </p>
            </div>
            <Link
              href="/"
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-white/20 transition"
            >
              ← Home
            </Link>
          </div>
        </div>

        {/* Selected Player Calendar Preview + 10-Layout Interleaved Switcher */}
        {selected && (
          <section className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#172540] p-4 sm:p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/70">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  {selected.name} — {activeLayout.name} ({activeLayout.badge})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-300/80">
                  4:5 Ultra HD Poster (2160×2700px PNG) · Large Readable Dates · Share as New Year Wish
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isWishLayout && (
                  <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800/80 p-0.5">
                    <button
                      type="button"
                      onClick={() => setWishLang("en")}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                        wishLang === "en"
                          ? "bg-amber-400 text-slate-950 shadow-sm"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      EN Wish
                    </button>
                    <button
                      type="button"
                      onClick={() => setWishLang("bn")}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                        wishLang === "bn"
                          ? "bg-amber-400 text-slate-950 shadow-sm"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      বাংলা শুভেচ্ছা
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  disabled={!previewUrl || rendering}
                  onClick={handleDownload}
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-[0_8px_20px_rgba(245,158,11,0.32)] hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
                >
                  ↓ Download 4:5 HD PNG
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                >
                  Change Player
                </button>
              </div>
            </div>

            {/* 10 Interleaved Layout Cards (Classic / Wish Pro alternating!) */}
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-300">
                  Select Poster Frame (10 Styles · Classic &amp; Wish Pro)
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Odd: Classic Calendar · Even: Happy New Year 2027 Wish Card
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {CALENDAR_LAYOUTS.map((lay, idx) => {
                  const active = lay.id === layoutId;
                  const isWish = lay.badge === "Wish Pro";
                  return (
                    <button
                      key={lay.id}
                      type="button"
                      onClick={() => setLayoutId(lay.id)}
                      className={`group flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        active
                          ? "border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/50 shadow-md"
                          : "border-slate-200 dark:border-slate-600/70 bg-slate-50 dark:bg-slate-800/50 hover:border-cyan-400/60"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                            isWish
                              ? "bg-amber-400/20 text-amber-700 dark:text-amber-300"
                              : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {String(idx + 1).padStart(2, "0")} · {lay.badge}
                        </span>
                        <span className="flex items-center gap-0.5">
                          {lay.swatches.map((hex, si) => (
                            <span
                              key={si}
                              className="h-2.5 w-2.5 rounded-full border border-black/20 dark:border-white/25"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-black text-slate-900 dark:text-white leading-tight">
                        {lay.name}
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300/80 leading-snug">
                        {lay.tag}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-center">
              {rendering ? (
                <div className="flex flex-col items-center justify-center py-20 text-sm font-bold text-cyan-600 dark:text-cyan-300">
                  <div className="h-9 w-9 rounded-full border-4 border-amber-400 border-t-transparent animate-spin mb-3" />
                  Rendering {activeLayout.name} Edition...
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${selected.name} 2027 Calendar - ${activeLayout.name}`}
                  className="w-full max-w-[580px] rounded-xl border border-slate-200 dark:border-slate-600 shadow-2xl"
                />
              ) : null}
            </div>
          </section>
        )}

        {/* Player Search & Selection Grid */}
        <section className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121e36] p-4 sm:p-6 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              আপনার নাম খুঁজুন ({filtered.length} Players)
            </h2>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="আপনার নাম বা নিকনেম লিখুন..."
              className="w-full sm:w-80 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-amber-400"
            />
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm font-semibold text-slate-500">
              Loading FCL Players...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm font-semibold text-slate-500">
              কোনো প্লেয়ার পাওয়া যায়নি—আরেকবার নাম চেক করুন।
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filtered.map((p) => {
                const isActive = selected?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelected(p);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                      isActive
                        ? "border-amber-400 bg-amber-400/15 shadow-[0_0_18px_rgba(251,191,36,0.22)]"
                        : "border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/50 hover:border-cyan-400/60 hover:bg-cyan-500/5"
                    }`}
                  >
                    <img
                      src={resolvePlayerPhoto(p.photoUrl || p.photo)}
                      alt={p.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const fallback = resolvePlayerPhoto(undefined);
                        if (!e.currentTarget.src.includes("Placeholder")) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                      className="h-11 w-11 shrink-0 rounded-full object-cover object-top border border-amber-400/50 bg-slate-800"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                        {p.name}
                      </div>
                      <div className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {p.matches}M · {p.runs}R · {p.wickets}W
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
