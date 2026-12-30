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
  | "ivory-editorial"
  | "emerald-pavilion"
  | "stadium-steel"
  | "burgundy-luxe";

type LayoutMeta = {
  id: CalendarLayoutId;
  name: string;
  tag: string;
  swatches: [string, string, string];
  fileTag: string;
};

const CALENDAR_LAYOUTS: LayoutMeta[] = [
  {
    id: "slate-gold",
    name: "Royal Slate",
    tag: "Balanced Dark · Arch Frame",
    swatches: ["#1b2842", "#e8c26a", "#7dd3fc"],
    fileTag: "Royal_Slate",
  },
  {
    id: "ivory-editorial",
    name: "Ivory Magazine",
    tag: "Warm Print · Tall Right Photo",
    swatches: ["#f5f0e6", "#162447", "#b83b3b"],
    fileTag: "Ivory_Magazine",
  },
  {
    id: "emerald-pavilion",
    name: "Emerald Pavilion",
    tag: "Cricket Heritage · Center Crest",
    swatches: ["#163d33", "#faf6ed", "#d4a64a"],
    fileTag: "Emerald_Pavilion",
  },
  {
    id: "stadium-steel",
    name: "Arena Broadcast",
    tag: "Sports Pro · Chamfered Frame",
    swatches: ["#1a355e", "#edf2f8", "#e59400"],
    fileTag: "Arena_Broadcast",
  },
  {
    id: "burgundy-luxe",
    name: "Velvet Wine",
    tag: "Collector Luxe · Large Portrait",
    swatches: ["#431b2d", "#f7f1e7", "#c9965b"],
    fileTag: "Velvet_Wine",
  },
];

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
 * Only show reliable Birthday-Hub-style core stats:
 * Always: Matches, Runs, Wickets.
 * Conditional (only if > 0): Innings, Titles (Champion), Runner-Up.
 * Never show MOM, CPOM, MOT, CPOT, or Hat-Tricks.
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

/** Crisp 4-point vector diamond star (replaces blurry OS sparkle emoji) */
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

/** Crisp vector mini-cake icon for Birthday highlights (replaces raw OS emoji) */
function drawVectorCake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  // Base tier
  roundedRectPath(ctx, cx - size * 0.55, cy - size * 0.05, size * 1.1, size * 0.55, 1.8);
  ctx.fill();
  // Upper tier
  roundedRectPath(ctx, cx - size * 0.36, cy - size * 0.36, size * 0.72, size * 0.3, 1.5);
  ctx.fill();
  // Candle
  ctx.fillRect(cx - size * 0.06, cy - size * 0.62, size * 0.12, size * 0.25);
  // Flame diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.88);
  ctx.lineTo(cx + size * 0.13, cy - size * 0.70);
  ctx.lineTo(cx, cy - size * 0.58);
  ctx.lineTo(cx - size * 0.13, cy - size * 0.70);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draw portrait photo cleanly with face-aware top-biased cover crop */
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

/** Dynamically measured badge so text NEVER overflows its pill/box */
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
    drawVectorStar(ctx, x + padX + 5, y + height / 2, 5.8, starColor);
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

/** Auto-fit single-line text within maxW */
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
  const minS = opts.minSize ?? 12;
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

/** Subtle diagonal micro-dot print texture (zero AI neon feel) */
function drawSubtleDotTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  spacing = 22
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

/* ==================== SHARED CALENDAR GRID ENGINE (5 CUSTOM STYLES) ==================== */

type CalendarGridStyle = {
  variant: "slate" | "ivory" | "emerald" | "steel" | "burgundy";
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

function draw12MonthGrid(
  ctx: CanvasRenderingContext2D,
  bday: { month: number; day: number } | null,
  style: CalendarGridStyle,
  gridTop = 370
) {
  const padX = 40;
  const gridW = 1080 - padX * 2; // 1000
  const cols = 4;
  const colGap = 14;
  const rowGap = 14;
  const cellW = (gridW - colGap * (cols - 1)) / cols; // 239.5
  const cellH = 290;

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
    ctx.lineWidth = isBdayMonth ? 2 : 1.15;
    ctx.strokeStyle = isBdayMonth ? style.bdayCardBorder : style.cardBorder;
    ctx.stroke();
    ctx.restore();

    // Optional left accent spine (Burgundy collector card)
    if (style.accentBar) {
      ctx.save();
      ctx.fillStyle = isBdayMonth ? style.bdayFill : style.accentBar;
      roundedRectPath(ctx, cx + 4, cy + 8, 3.5, 26, 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Month Header Bar
    if (style.variant === "ivory") {
      // Editorial clean top header with subtle bottom accent line
      ctx.save();
      if (isBdayMonth) {
        ctx.fillStyle = style.bdayHeaderBg;
        roundedRectPath(ctx, cx + 6, cy + 6, cellW - 12, 32, 6);
        ctx.fill();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.monthColor;
      ctx.font = `900 14.5px ${style.useSerifMonth ? SERIF_FONT : DISPLAY_FONT}`;
      ctx.fillText(MONTH_NAMES[m], cx + 14, cy + 27);

      if (isBdayMonth) {
        drawVectorCake(ctx, cx + cellW - 48, cy + 22, 9.5, style.bdayFill);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.yearColor;
      ctx.font = `800 11px ${DISPLAY_FONT}`;
      ctx.fillText(String(m + 1).padStart(2, "0"), cx + cellW - 14, cy + 26);

      ctx.strokeStyle = isBdayMonth ? style.bdayCardBorder : style.dividerColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy + 40);
      ctx.lineTo(cx + cellW - 12, cy + 40);
      ctx.stroke();
      ctx.restore();
    } else if (style.variant === "burgundy") {
      ctx.save();
      if (isBdayMonth) {
        ctx.fillStyle = style.bdayHeaderBg;
        roundedRectPath(ctx, cx + 11, cy + 6, cellW - 17, 30, 7);
        ctx.fill();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.monthColor;
      ctx.font = `900 14.5px ${SERIF_FONT}`;
      ctx.fillText(MONTH_NAMES[m], cx + 16, cy + 26);

      if (isBdayMonth) {
        drawVectorCake(ctx, cx + cellW - 50, cy + 21, 9.5, style.bdayFill);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.yearColor;
      ctx.font = `800 10.5px ${DISPLAY_FONT}`;
      ctx.fillText("2027", cx + cellW - 14, cy + 25);

      ctx.strokeStyle = style.dividerColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 14, cy + 40);
      ctx.lineTo(cx + cellW - 14, cy + 40);
      ctx.stroke();
      ctx.restore();
    } else {
      // Filled header band (Slate, Emerald, Steel)
      ctx.save();
      ctx.fillStyle = isBdayMonth ? style.bdayHeaderBg : style.headerBg;
      if (style.variant === "steel") {
        chamferRectPath(ctx, cx + 5, cy + 5, cellW - 10, 32, 6);
      } else {
        roundedRectPath(ctx, cx + 5, cy + 5, cellW - 10, 32, 9);
      }
      ctx.fill();

      ctx.textAlign = "left";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.monthColor;
      ctx.font = `900 14px ${DISPLAY_FONT}`;
      ctx.fillText(MONTH_NAMES[m], cx + 15, cy + 26);

      if (isBdayMonth) {
        drawVectorCake(ctx, cx + cellW - 52, cy + 21, 9.5, style.bdayMonthColor);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = isBdayMonth ? style.bdayMonthColor : style.yearColor;
      ctx.font = `800 11px ${DISPLAY_FONT}`;
      ctx.fillText("2027", cx + cellW - 15, cy + 25.5);
      ctx.restore();
    }

    // 3. Weekend Column Subtle Background Tint (Fri & Sat columns = indices 5 & 6)
    const innerPad = 10;
    const dayColW = (cellW - innerPad * 2) / 7;
    const dowY = cy + 58;
    const startY = cy + 92;
    const rowStep = 34;

    if (style.weekendBg !== "transparent") {
      ctx.save();
      ctx.fillStyle = style.weekendBg;
      const wkX = cx + innerPad + 5 * dayColW + 1;
      const wkW = dayColW * 2 - 2;
      roundedRectPath(ctx, wkX, cy + 45, wkW, cellH - 53, 8);
      ctx.fill();
      ctx.restore();
    }

    // 4. Day-of-Week Row
    DAY_HEADERS.forEach((dh, di) => {
      const dx = cx + innerPad + di * dayColW + dayColW / 2;
      ctx.textAlign = "center";
      ctx.fillStyle = di === 5 || di === 6 ? style.weekendColor : style.dowColor;
      ctx.font = `800 11px ${DISPLAY_FONT}`;
      ctx.fillText(dh, dx, dowY);
    });

    // Hairline divider below DOW
    ctx.strokeStyle = style.dividerColor;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + 12, dowY + 8);
    ctx.lineTo(cx + cellW - 12, dowY + 8);
    ctx.stroke();

    // 5. Days of Month (2027)
    const firstDow = new Date(2027, m, 1).getDay();
    const daysInMonth = new Date(2027, m + 1, 0).getDate();

    for (let d = 1; d <= daysInMonth; d++) {
      const slot = firstDow + (d - 1);
      const dCol = slot % 7;
      const dRow = Math.floor(slot / 7);
      const dx = cx + innerPad + dCol * dayColW + dayColW / 2;
      const centerY = startY + dRow * rowStep;
      const textY = centerY + 4.8;
      const isWeekend = dCol === 5 || dCol === 6;
      const isBday = !!bday && bday.month === m && bday.day === d;
      const isJan1 = m === 0 && d === 1;

      if (isBday) {
        ctx.save();
        // Crisp custom birthday date badge matching layout character
        ctx.fillStyle = style.bdayFill;
        if (style.variant === "steel") {
          chamferRectPath(ctx, dx - 13.5, centerY - 13, 27, 26, 5);
        } else if (style.variant === "ivory") {
          roundedRectPath(ctx, dx - 13.5, centerY - 13, 27, 26, 6);
        } else {
          ctx.beginPath();
          ctx.arc(dx, centerY, 13.5, 0, Math.PI * 2);
        }
        ctx.fill();
        // Outer precision ring
        ctx.strokeStyle = style.bdayRing;
        ctx.lineWidth = 1.6;
        if (style.variant === "steel") {
          chamferRectPath(ctx, dx - 15.5, centerY - 15, 31, 30, 6);
        } else if (style.variant === "ivory") {
          roundedRectPath(ctx, dx - 15.5, centerY - 15, 31, 30, 7.5);
        } else {
          ctx.beginPath();
          ctx.arc(dx, centerY, 15.5, 0, Math.PI * 2);
        }
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = style.bdayText;
        ctx.font = `900 13.5px ${DISPLAY_FONT}`;
        ctx.fillText(String(d), dx, textY);
        ctx.restore();
      } else if (isJan1) {
        ctx.save();
        ctx.fillStyle = style.jan1Fill;
        if (style.variant === "steel" || style.variant === "ivory") {
          roundedRectPath(ctx, dx - 13, centerY - 12.5, 26, 25, 6);
        } else {
          ctx.beginPath();
          ctx.arc(dx, centerY, 13, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle = style.jan1Text;
        ctx.font = `900 13.5px ${DISPLAY_FONT}`;
        ctx.fillText(String(d), dx, textY);
        ctx.restore();
      } else {
        // Optional subtle rounded date tile (Arena Broadcast & Emerald Pavilion)
        if (style.dayCellBg && !isWeekend) {
          ctx.save();
          ctx.fillStyle = style.dayCellBg;
          roundedRectPath(ctx, dx - 12.5, centerY - 11.5, 25, 23, 5);
          ctx.fill();
          ctx.restore();
        }
        ctx.textAlign = "center";
        ctx.fillStyle = isWeekend ? style.weekendColor : style.dayColor;
        ctx.font = `${isWeekend ? 800 : 700} 13px ${DISPLAY_FONT}`;
        ctx.fillText(String(d), dx, textY);
      }
    }
  }
}

/* ==================== SHARED FOOTER STRIP ==================== */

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
  const padX = 40;
  const footY = 1284;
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
    size: 12.5,
    minSize: 9.5,
    weight: 800,
    color: opts.leftColor,
    maxW: 660,
  });

  ctx.textAlign = "right";
  ctx.fillStyle = opts.rightColor;
  ctx.font = `800 12px ${DISPLAY_FONT}`;
  ctx.fillText("© FCL ONLINE  ·  fclbd.vercel.app", 1080 - padX - 18, footY + 26);
  ctx.restore();
}

/* ==================== 5 DISTINCT MASTER LAYOUT RENDERERS ==================== */

async function render2027CalendarPng(
  player: FclPlayer,
  layoutId: CalendarLayoutId
): Promise<{ blob: Blob; url: string }> {
  // Exact 4:5 Portrait Poster: 1080 x 1350 @ 2x = 2160 x 2700 Ultra HD PNG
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
  const metaParts: string[] = [];
  if (player.role) metaParts.push(player.role.toUpperCase());
  if (player.debutYear) metaParts.push(`DEBUT ${player.debutYear.toUpperCase()}`);
  if (player.birthday && player.birthday !== "—") metaParts.push(`BDAY ${player.birthday.toUpperCase()}`);
  const metaLine = metaParts.join("   ·   ") || "OFFICIAL FCL PLAYER";

  /* ------------------------------------------------------------------------
   * LAYOUT 1: ROYAL SLATE & GOLD (Eye-soothing balanced dark slate + Arch Portrait)
   * ------------------------------------------------------------------------ */
  if (layoutId === "slate-gold") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#17233a");
    bg.addColorStop(0.5, "#1d2c48");
    bg.addColorStop(1, "#141f34");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (stadiumImg) {
      const r = Math.max(W / stadiumImg.width, H / stadiumImg.height);
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.drawImage(stadiumImg, (W - stadiumImg.width * r) / 2, (H - stadiumImg.height * r) / 2, stadiumImg.width * r, stadiumImg.height * r);
      ctx.restore();
    }
    drawSubtleDotTexture(ctx, 24, 24, W - 48, H - 48, "rgba(232,194,106,0.055)", 26);

    // Outer precision architectural border
    ctx.strokeStyle = "rgba(232, 194, 106, 0.42)";
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 18, 18, W - 36, H - 36, 22);
    ctx.stroke();

    // Top bar: Logo + Brand Left, Dynamically Measured Pill Right
    if (logoImg) ctx.drawImage(logoImg, 40, 34, 48, 48);
    ctx.textAlign = "left";
    ctx.fillStyle = "#f4f7fc";
    ctx.font = `900 22px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", 100, 58);
    ctx.fillStyle = "#9ec5ea";
    ctx.font = `700 11.5px ${DISPLAY_FONT}`;
    ctx.fillText("OFFICIAL 2027 PERSONALIZED EDITION", 100, 76);

    const pillGrad = ctx.createLinearGradient(740, 38, 1040, 38);
    pillGrad.addColorStop(0, "#d7ab4b");
    pillGrad.addColorStop(0.5, "#f3d88b");
    pillGrad.addColorStop(1, "#d7ab4b");
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 40,
      y: 38,
      height: 38,
      fontSize: 14.5,
      fontWeight: 900,
      bg: pillGrad,
      textColor: "#141f34",
      starColor: "#141f34",
      padX: 18,
      radius: 10,
    });

    // Hero Showcase Panel (y: 100 .. 352)
    ctx.fillStyle = "rgba(33, 49, 78, 0.92)";
    roundedRectPath(ctx, 40, 100, W - 80, 252, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(232, 194, 106, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Large Arch Portrait Photo on Left
    const px = 62, py = 114, pw = 182, ph = 224;
    ctx.save();
    topArchPath(ctx, px - 4, py - 4, pw + 8, ph + 8, 16);
    ctx.strokeStyle = "#e8c26a";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    topArchPath(ctx, px, py, pw, ph, 14);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#243656");
    ctx.restore();

    // Right side: Editorial Player Name, Meta, Dynamic Career Stats
    const ix = 274;
    const iw = W - 40 - ix - 22;

    // Faint oversized 2027 watermark inside hero right corner
    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(232, 194, 106, 0.08)";
    ctx.font = `900 96px ${DISPLAY_FONT}`;
    ctx.fillText("2027", W - 56, 206);
    ctx.restore();

    drawFittedText(ctx, displayName, ix, 166, {
      size: 40,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      maxW: iw,
    });

    drawFittedText(ctx, metaLine, ix, 198, {
      size: 13.5,
      minSize: 10,
      weight: 800,
      color: "#e8c26a",
      maxW: iw,
    });

    // Thin gold accent divider
    ctx.fillStyle = "rgba(232, 194, 106, 0.45)";
    ctx.fillRect(ix, 214, 90, 2.5);

    // Dynamic Career Stats Row (fits 3..6 items evenly!)
    const sGap = 11;
    const sW = (iw - sGap * (stats.length - 1)) / stats.length;
    const sY = 236;
    const sH = 96;
    stats.forEach((st, idx) => {
      const sx = ix + idx * (sW + sGap);
      ctx.fillStyle = "rgba(20, 31, 52, 0.72)";
      roundedRectPath(ctx, sx, sY, sW, sH, 12);
      ctx.fill();
      ctx.strokeStyle = st.accent ? "rgba(232, 194, 106, 0.45)" : "rgba(148, 184, 224, 0.25)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#f3d88b" : "#93c5fd";
      ctx.font = `900 ${stats.length <= 4 ? 30 : 25}px ${DISPLAY_FONT}`;
      ctx.fillText(st.val, sx + sW / 2, sY + 52);

      ctx.fillStyle = "#b8cce2";
      ctx.font = `800 10.5px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, sx + sW / 2, sY + 78);
    });

    // 12-Month Calendar Grid
    draw12MonthGrid(ctx, bday, {
      variant: "slate",
      cardBg: "#243554",
      cardBorder: "rgba(148, 184, 224, 0.24)",
      bdayCardBorder: "#e8c26a",
      headerBg: "#2d4267",
      bdayHeaderBg: "#b88a2e",
      monthColor: "#f3f6fb",
      bdayMonthColor: "#ffffff",
      yearColor: "#93c5fd",
      dowColor: "#a7bed8",
      weekendColor: "#f7a899",
      weekendBg: "rgba(247, 168, 153, 0.08)",
      dayColor: "#ebf1f8",
      dividerColor: "rgba(148, 184, 224, 0.20)",
      bdayFill: "#e8c26a",
      bdayRing: "rgba(243, 216, 139, 0.55)",
      bdayText: "#141f34",
      jan1Fill: "rgba(125, 211, 252, 0.25)",
      jan1Text: "#bae6fd",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#21314e",
      border: "rgba(232, 194, 106, 0.32)",
      leftColor: "#f3d88b",
      rightColor: "#a7bed8",
      iconColor: "#e8c26a",
    });
  }

  /* ------------------------------------------------------------------------
   * LAYOUT 2: IVORY PRINT MAGAZINE (Warm Alabaster Paper + Large Right Portrait)
   * ------------------------------------------------------------------------ */
  else if (layoutId === "ivory-editorial") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f7f3eb");
    bg.addColorStop(1, "#eee7da");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle fine editorial paper border
    ctx.strokeStyle = "#162447";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.strokeStyle = "rgba(176, 125, 43, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(26, 26, W - 52, H - 52);

    // Left Masthead Column (x: 46 .. 786) & Right Large Editorial Portrait (x: 806 .. 1034)
    const photoX = 806, photoY = 46, photoW = 228, photoH = 294;

    // Offset bronze shadow plate behind portrait
    ctx.fillStyle = "#d9c5a0";
    ctx.fillRect(photoX + 8, photoY + 8, photoW, photoH);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(photoX - 4, photoY - 4, photoW + 8, photoH + 8);
    ctx.strokeStyle = "#162447";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(photoX - 4, photoY - 4, photoW + 8, photoH + 8);

    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoW, photoH);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, photoX, photoY, photoW, photoH, "#e2d9c8");
    ctx.restore();

    // Small year tag at bottom-right of portrait
    drawDynamicBadge(ctx, {
      text: "2027 EDITION",
      rightX: photoX + photoW - 8,
      y: photoY + photoH - 34,
      height: 26,
      fontSize: 11,
      fontWeight: 900,
      bg: "#162447",
      textColor: "#f7f3eb",
      padX: 11,
      radius: 4,
    });

    // Left Masthead Top Row: Logo + League Name + Fitted Badge
    if (logoImg) ctx.drawImage(logoImg, 46, 44, 46, 46);
    ctx.textAlign = "left";
    ctx.fillStyle = "#162447";
    ctx.font = `900 18px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", 104, 65);
    ctx.fillStyle = "#7c5a24";
    ctx.font = `800 11px ${DISPLAY_FONT}`;
    ctx.fillText("ANNUAL COLLECTOR CALENDAR", 104, 83);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: photoX - 24,
      y: 48,
      height: 34,
      fontSize: 12.5,
      fontWeight: 900,
      bg: "#162447",
      border: "#b07d2b",
      borderWidth: 1.5,
      textColor: "#f7f3eb",
      starColor: "#e6ba5c",
      padX: 15,
      radius: 6,
    });

    // Editorial Horizontal Rule
    ctx.fillStyle = "#162447";
    ctx.fillRect(46, 106, photoX - 70, 2);

    // Oversized editorial "2027" + Player Name Lockup
    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(22, 36, 71, 0.08)";
    ctx.font = `900 112px ${SERIF_FONT}`;
    ctx.fillText("2027", photoX - 24, 212);
    ctx.restore();

    drawFittedText(ctx, displayName, 46, 174, {
      size: 46,
      minSize: 24,
      weight: 900,
      color: "#111b33",
      maxW: photoX - 74,
      fontFamily: SERIF_FONT,
    });

    drawFittedText(ctx, metaLine, 46, 206, {
      size: 13.5,
      minSize: 10,
      weight: 800,
      color: "#9e2f2f",
      maxW: photoX - 74,
    });

    // Magazine Horizontal Stat Strip with hairline vertical dividers
    const stripY = 236;
    const stripW = photoX - 70;
    const stripH = 104;
    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, 46, stripY, stripW, stripH, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(22, 36, 71, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const colW = stripW / stats.length;
    stats.forEach((st, idx) => {
      const cx = 46 + idx * colW + colW / 2;
      if (idx > 0) {
        ctx.strokeStyle = "rgba(22, 36, 71, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(46 + idx * colW, stripY + 18);
        ctx.lineTo(46 + idx * colW, stripY + stripH - 18);
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#a86b1a" : "#162447";
      ctx.font = `900 ${stats.length <= 4 ? 32 : 26}px ${SERIF_FONT}`;
      ctx.fillText(st.val, cx, stripY + 56);

      ctx.fillStyle = "#5c677d";
      ctx.font = `800 10.5px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, cx, stripY + 82);
    });

    // 12-Month Calendar Grid (Swiss Editorial Print)
    draw12MonthGrid(ctx, bday, {
      variant: "ivory",
      cardBg: "#ffffff",
      cardBorder: "rgba(22, 36, 71, 0.16)",
      bdayCardBorder: "#b07d2b",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(217, 171, 75, 0.18)",
      monthColor: "#162447",
      bdayMonthColor: "#8a5a10",
      yearColor: "#8b95a8",
      dowColor: "#5c677d",
      weekendColor: "#b83b3b",
      weekendBg: "rgba(184, 59, 59, 0.055)",
      dayColor: "#1a2438",
      dividerColor: "rgba(22, 36, 71, 0.12)",
      bdayFill: "#b83b3b",
      bdayRing: "#d4a24c",
      bdayText: "#ffffff",
      jan1Fill: "#162447",
      jan1Text: "#ffffff",
      useSerifMonth: true,
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#ffffff",
      border: "rgba(22, 36, 71, 0.18)",
      leftColor: "#162447",
      rightColor: "#5c677d",
      iconColor: "#b83b3b",
    });
  }

  /* ------------------------------------------------------------------------
   * LAYOUT 3: EMERALD PAVILION (Cricket Heritage Green & Warm Cream + Centered Crest)
   * ------------------------------------------------------------------------ */
  else if (layoutId === "emerald-pavilion") {
    // Lower warm cream parchment base
    ctx.fillStyle = "#f7f3e8";
    ctx.fillRect(0, 0, W, H);

    // Rich Pavilion Heritage Green Top Showcase (y: 0 .. 346)
    const topGrad = ctx.createLinearGradient(0, 0, W, 346);
    topGrad.addColorStop(0, "#12362c");
    topGrad.addColorStop(0.5, "#19483b");
    topGrad.addColorStop(1, "#11332a");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, 346);

    drawSubtleDotTexture(ctx, 20, 20, W - 40, 315, "rgba(212,166,74,0.08)", 24);

    // Gold heritage trim separating top pavilion & cream calendar
    ctx.fillStyle = "#d4a64a";
    ctx.fillRect(0, 344, W, 4);

    // Outer frame
    ctx.strokeStyle = "rgba(212, 166, 74, 0.55)";
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 16, 16, W - 32, H - 32, 20);
    ctx.stroke();

    // Top-left Logo + Brand
    if (logoImg) ctx.drawImage(logoImg, 40, 32, 46, 46);
    ctx.textAlign = "left";
    ctx.fillStyle = "#f8f4ea";
    ctx.font = `900 18px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", 96, 53);
    ctx.fillStyle = "#d4a64a";
    ctx.font = `800 11px ${DISPLAY_FONT}`;
    ctx.fillText("HERITAGE PAVILION · 2027", 96, 71);

    // Top-right Fitted Pill
    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 40,
      y: 36,
      height: 36,
      fontSize: 13.5,
      fontWeight: 900,
      bg: "rgba(212, 166, 74, 0.16)",
      border: "#d4a64a",
      borderWidth: 1.5,
      textColor: "#f7e3b0",
      starColor: "#d4a64a",
      padX: 16,
      radius: 999,
    });

    // Centered Portrait Crest Medallion
    const medCx = W / 2;
    const medCy = 152;
    const medR = 84;

    // Outer double heritage ring
    ctx.save();
    ctx.strokeStyle = "rgba(212, 166, 74, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR + 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#d4a64a";
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR + 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(medCx, medCy, medR, 0, Math.PI * 2);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, medCx - medR, medCy - medR, medR * 2, medR * 2, "#19483b");
    ctx.restore();

    // Symmetrical Flanking Stat Panels (Split stats cleanly Left & Right of Medallion!)
    const splitIdx = Math.ceil(stats.length / 2);
    const leftStats = stats.slice(0, splitIdx);
    const rightStats = stats.slice(splitIdx);

    const drawSideStats = (items: StatItem[], startX: number, availW: number) => {
      if (!items.length) return;
      const gap = 10;
      const boxW = (availW - gap * (items.length - 1)) / items.length;
      const boxY = 120;
      const boxH = 82;
      items.forEach((st, idx) => {
        const bx = startX + idx * (boxW + gap);
        ctx.fillStyle = "rgba(10, 34, 27, 0.58)";
        roundedRectPath(ctx, bx, boxY, boxW, boxH, 10);
        ctx.fill();
        ctx.strokeStyle = st.accent ? "rgba(212, 166, 74, 0.6)" : "rgba(247, 243, 232, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = st.accent ? "#f3d483" : "#ffffff";
        ctx.font = `900 ${items.length <= 2 ? 28 : 23}px ${SERIF_FONT}`;
        ctx.fillText(st.val, bx + boxW / 2, boxY + 44);

        ctx.fillStyle = "#b9d4c9";
        ctx.font = `800 10px ${DISPLAY_FONT}`;
        ctx.fillText(st.label, bx + boxW / 2, boxY + 68);
      });
    };

    drawSideStats(leftStats, 42, 376);
    drawSideStats(rightStats, W - 42 - 376, 376);

    // Centered Player Name + Role Ribbon below Medallion
    drawFittedText(ctx, displayName, W / 2, 286, {
      size: 38,
      minSize: 22,
      weight: 900,
      color: "#ffffff",
      align: "center",
      maxW: W - 120,
      fontFamily: SERIF_FONT,
    });

    drawFittedText(ctx, metaLine, W / 2, 316, {
      size: 13,
      minSize: 10,
      weight: 800,
      color: "#e6c373",
      align: "center",
      maxW: W - 140,
    });

    // 12-Month Calendar Grid (Heritage Emerald & Cream)
    draw12MonthGrid(ctx, bday, {
      variant: "emerald",
      cardBg: "#fffdf8",
      cardBorder: "rgba(22, 61, 51, 0.18)",
      bdayCardBorder: "#c49232",
      headerBg: "#174236",
      bdayHeaderBg: "#b07d24",
      monthColor: "#f7e7bc",
      bdayMonthColor: "#ffffff",
      yearColor: "#a8ccb8",
      dowColor: "#4b695e",
      weekendColor: "#a3293d",
      weekendBg: "rgba(163, 41, 61, 0.055)",
      dayColor: "#143027",
      dayCellBg: "rgba(22, 61, 51, 0.04)",
      dividerColor: "rgba(22, 61, 51, 0.14)",
      bdayFill: "#c49232",
      bdayRing: "#174236",
      bdayText: "#ffffff",
      jan1Fill: "#174236",
      jan1Text: "#f7e7bc",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#174236",
      border: "#d4a64a",
      leftColor: "#f7e3b0",
      rightColor: "#c5ded3",
      iconColor: "#d4a64a",
    });
  }

  /* ------------------------------------------------------------------------
   * LAYOUT 4: ARENA BROADCAST PRO (Steel Blue & Ice Slate + Large Chamfered Photo)
   * ------------------------------------------------------------------------ */
  else if (layoutId === "stadium-steel") {
    // Crisp cool ice-slate base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#eef3f9");
    bg.addColorStop(1, "#e1eaf4");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top Angled Broadcast Steel-Blue Band
    const hdrGrad = ctx.createLinearGradient(0, 0, W, 320);
    hdrGrad.addColorStop(0, "#152f56");
    hdrGrad.addColorStop(0.6, "#1f4378");
    hdrGrad.addColorStop(1, "#16325c");
    ctx.fillStyle = hdrGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 318);
    ctx.lineTo(0, 344);
    ctx.closePath();
    ctx.fill();

    // Subtle geometric stadium stripes on header
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.035)";
    for (let sx = 540; sx < W + 100; sx += 58) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 24, 0);
      ctx.lineTo(sx - 66, 344);
      ctx.lineTo(sx - 90, 344);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Athletic amber diagonal accent stripe
    ctx.fillStyle = "#e59400";
    ctx.beginPath();
    ctx.moveTo(0, 342);
    ctx.lineTo(W, 316);
    ctx.lineTo(W, 322);
    ctx.lineTo(0, 348);
    ctx.closePath();
    ctx.fill();

    // Top Bar: Logo + Broadcast Title + Chamfered Badge
    if (logoImg) ctx.drawImage(logoImg, 40, 28, 44, 44);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `italic 900 20px ${DISPLAY_FONT}`;
    ctx.fillText("FCL ARENA · OFFICIAL 2027", 94, 57);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 40,
      y: 30,
      height: 36,
      fontSize: 13.5,
      fontWeight: 900,
      italic: true,
      bg: "#e59400",
      textColor: "#0c1c36",
      starColor: "#0c1c36",
      padX: 18,
      chamfer: 9,
    });

    // Large Chamfered Broadcast Portrait Frame on LEFT (extends cleanly across header line!)
    const px = 44, py = 92, pw = 202, ph = 246;
    ctx.save();
    chamferRectPath(ctx, px - 5, py - 5, pw + 10, ph + 10, 20);
    ctx.fillStyle = "#e59400";
    ctx.fill();
    chamferRectPath(ctx, px - 2, py - 2, pw + 4, ph + 4, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    ctx.save();
    chamferRectPath(ctx, px, py, pw, ph, 16);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#1b3a68");
    ctx.restore();

    // Right Broadcast Player Lockup & Chamfered Stat Tiles
    const ix = 274;
    const iw = W - 40 - ix;

    drawFittedText(ctx, displayName.toUpperCase(), ix, 152, {
      size: 40,
      minSize: 22,
      weight: 900,
      italic: true,
      color: "#ffffff",
      maxW: iw,
    });

    drawFittedText(ctx, metaLine, ix, 182, {
      size: 13,
      minSize: 10,
      weight: 800,
      color: "#f8c85c",
      maxW: iw,
    });

    // Chamfered Stat Cards
    const sGap = 10;
    const sW = (iw - sGap * (stats.length - 1)) / stats.length;
    const sY = 206;
    const sH = 92;
    stats.forEach((st, idx) => {
      const sx = ix + idx * (sW + sGap);
      ctx.fillStyle = st.accent ? "rgba(229, 148, 0, 0.18)" : "rgba(10, 24, 48, 0.52)";
      chamferRectPath(ctx, sx, sY, sW, sH, 10);
      ctx.fill();
      ctx.strokeStyle = st.accent ? "#f5b83d" : "rgba(147, 197, 253, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#ffd269" : "#ffffff";
      ctx.font = `italic 900 ${stats.length <= 4 ? 30 : 24}px ${DISPLAY_FONT}`;
      ctx.fillText(st.val, sx + sW / 2, sY + 50);

      ctx.fillStyle = "#c2d7ef";
      ctx.font = `800 10px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, sx + sW / 2, sY + 75);
    });

    // 12-Month Calendar Grid (Modern Sports Pill & Soft Date Tiles)
    draw12MonthGrid(ctx, bday, {
      variant: "steel",
      cardBg: "#ffffff",
      cardBorder: "rgba(26, 53, 94, 0.16)",
      bdayCardBorder: "#e59400",
      headerBg: "#1b3a68",
      bdayHeaderBg: "#d48400",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#93c5fd",
      dowColor: "#4b6282",
      weekendColor: "#c92a42",
      weekendBg: "rgba(201, 42, 66, 0.055)",
      dayColor: "#152a48",
      dayCellBg: "#f2f6fb",
      dividerColor: "rgba(26, 53, 94, 0.12)",
      bdayFill: "#e59400",
      bdayRing: "#1b3a68",
      bdayText: "#0c1c36",
      jan1Fill: "#1b3a68",
      jan1Text: "#ffffff",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#19355e",
      border: "#e59400",
      leftColor: "#ffd670",
      rightColor: "#cbd9ec",
      iconColor: "#e59400",
      chamfer: true,
    });
  }

  /* ------------------------------------------------------------------------
   * LAYOUT 5: VELVET WINE & SAND (Regal Burgundy & Warm Sand + Extra-Large Portrait)
   * ------------------------------------------------------------------------ */
  else {
    // Warm champagne-sand lower base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f7f1e7");
    bg.addColorStop(1, "#efe6d8");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Rich Regal Burgundy Top Panel (y: 22 .. 350, framed inset card!)
    const heroGrad = ctx.createLinearGradient(34, 24, W - 34, 350);
    heroGrad.addColorStop(0, "#3d1727");
    heroGrad.addColorStop(0.55, "#512035");
    heroGrad.addColorStop(1, "#391524");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 32, 24, W - 64, 328, 22);
    ctx.fill();
    ctx.strokeStyle = "#c9965b";
    ctx.lineWidth = 2;
    ctx.stroke();

    drawSubtleDotTexture(ctx, 44, 36, W - 88, 304, "rgba(232,193,140,0.06)", 24);

    // Extra-Large Art-Print Framed Portrait on LEFT
    const px = 56, py = 48, pw = 212, ph = 280;
    // Cream gallery mat border
    ctx.fillStyle = "#f7f1e7";
    roundedRectPath(ctx, px - 6, py - 6, pw + 12, ph + 12, 16);
    ctx.fill();
    ctx.strokeStyle = "#c9965b";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, px, py, pw, ph, 12);
    ctx.clip();
    drawCroppedPhoto(ctx, playerImg, px, py, pw, ph, "#4a1e30");
    ctx.restore();

    // Right Editorial Collector Column (x: 300 .. 1024)
    const ix = 300;
    const iw = W - 56 - ix;

    // Top row: Logo + League left, Dynamic Rose-Gold Pill right
    if (logoImg) ctx.drawImage(logoImg, ix, 46, 40, 40);
    ctx.textAlign = "left";
    ctx.fillStyle = "#f8efe2";
    ctx.font = `900 16px ${DISPLAY_FONT}`;
    ctx.fillText("FACEBOOK CRICKET LEAGUE", ix + 50, 64);
    ctx.fillStyle = "#e0b37c";
    ctx.font = `800 10.5px ${DISPLAY_FONT}`;
    ctx.fillText("COLLECTOR'S EDITION · 2027", ix + 50, 80);

    drawDynamicBadge(ctx, {
      text: "HAPPY NEW YEAR 2027",
      rightX: W - 56,
      y: 48,
      height: 34,
      fontSize: 12.5,
      fontWeight: 900,
      bg: "rgba(201, 150, 91, 0.2)",
      border: "#d7a970",
      borderWidth: 1.4,
      textColor: "#f7dfc0",
      starColor: "#e6be8a",
      padX: 15,
      radius: 999,
    });

    // Rose-gold rule
    ctx.fillStyle = "rgba(201, 150, 91, 0.45)";
    ctx.fillRect(ix, 102, iw, 1.2);

    // Oversized background 2027 numeral
    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(230, 190, 138, 0.09)";
    ctx.font = `900 106px ${SERIF_FONT}`;
    ctx.fillText("2027", W - 62, 206);
    ctx.restore();

    drawFittedText(ctx, displayName, ix, 166, {
      size: 42,
      minSize: 22,
      weight: 900,
      color: "#fffaf2",
      maxW: iw,
      fontFamily: SERIF_FONT,
    });

    drawFittedText(ctx, metaLine, ix, 198, {
      size: 13.5,
      minSize: 10,
      weight: 800,
      color: "#e6be8a",
      maxW: iw,
    });

    // Sleek Vertical-Accent Collector Stat Cards
    const sGap = 11;
    const sW = (iw - sGap * (stats.length - 1)) / stats.length;
    const sY = 224;
    const sH = 100;
    stats.forEach((st, idx) => {
      const sx = ix + idx * (sW + sGap);
      ctx.fillStyle = "rgba(33, 11, 20, 0.48)";
      roundedRectPath(ctx, sx, sY, sW, sH, 12);
      ctx.fill();
      ctx.strokeStyle = st.accent ? "rgba(230, 190, 138, 0.55)" : "rgba(247, 241, 231, 0.18)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Top rose-gold micro-bar inside stat tile
      ctx.fillStyle = st.accent ? "#e6be8a" : "rgba(230, 190, 138, 0.45)";
      roundedRectPath(ctx, sx + sW / 2 - 16, sY + 8, 32, 3, 2);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = st.accent ? "#f5d7a8" : "#fffaf2";
      ctx.font = `900 ${stats.length <= 4 ? 30 : 25}px ${SERIF_FONT}`;
      ctx.fillText(st.val, sx + sW / 2, sY + 56);

      ctx.fillStyle = "#d9c2cb";
      ctx.font = `800 10px ${DISPLAY_FONT}`;
      ctx.fillText(st.label, sx + sW / 2, sY + 82);
    });

    // 12-Month Calendar Grid (Collector's Pearl & Wine Spine)
    draw12MonthGrid(ctx, bday, {
      variant: "burgundy",
      cardBg: "#fffdf9",
      cardBorder: "rgba(81, 32, 53, 0.16)",
      bdayCardBorder: "#b88246",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(201, 150, 91, 0.18)",
      monthColor: "#431b2d",
      bdayMonthColor: "#8a521b",
      yearColor: "#a88d98",
      dowColor: "#6e5560",
      weekendColor: "#a12842",
      weekendBg: "rgba(161, 40, 66, 0.055)",
      dayColor: "#2b1820",
      dividerColor: "rgba(81, 32, 53, 0.12)",
      bdayFill: "#8f2242",
      bdayRing: "#c9965b",
      bdayText: "#fffaf2",
      jan1Fill: "#431b2d",
      jan1Text: "#f5d7a8",
      accentBar: "#512035",
    });

    drawFooterStrip(ctx, player, bday, {
      bg: "#431b2d",
      border: "#c9965b",
      leftColor: "#f5d7a8",
      rightColor: "#dec8d1",
      iconColor: "#e6be8a",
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
  const [layoutId, setLayoutId] = useState<CalendarLayoutId>("slate-gold");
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
        const { url } = await render2027CalendarPng(selected, layoutId);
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
  }, [selected, layoutId]);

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
        <div className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#132038] via-[#1b2d4d] to-[#231932] p-5 sm:p-7 text-white shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-300/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber-200">
                FCL New Year 2027 · 5 Designer Editions
              </span>
              <h1
                className="mt-2 text-2xl sm:text-3xl font-black tracking-wide text-white"
                style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
              >
                PERSONALIZED 2027 CALENDAR (4:5 HD)
              </h1>
              <p className="mt-1.5 text-sm text-slate-200/90 max-w-2xl">
                আপনার নাম খুঁজে সিলেক্ট করুন এবং <strong className="text-amber-200">৫টি ভিন্ন প্রিমিয়াম ডিজাইন লেআউট</strong> থেকে পছন্দের স্টাইল বেছে নিয়ে এক ক্লিকে <strong className="text-cyan-200">4:5 Ultra HD PNG</strong> ডাউনলোড করুন।
              </p>
            </div>
            <Link
              href="/"
              className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-white/20 transition"
            >
              ← Home
            </Link>
          </div>
        </div>

        {/* Selected Player Calendar Preview + 5-Layout Selector */}
        {selected && (
          <section className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111c32] p-4 sm:p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/70">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  {selected.name} — 2027 Calendar ({activeLayout.name})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  4:5 Print Poster (2160×2700px Ultra HD PNG) · Choose any of the 5 styles below
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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

            {/* 5 Distinct Layout Switcher Cards */}
            <div className="mt-4">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 mb-2">
                Select Poster Layout (5 Styles)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {CALENDAR_LAYOUTS.map((lay, idx) => {
                  const active = lay.id === layoutId;
                  return (
                    <button
                      key={lay.id}
                      type="button"
                      onClick={() => setLayoutId(lay.id)}
                      className={`group flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        active
                          ? "border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/50 shadow-md"
                          : "border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-900/50 hover:border-cyan-400/60"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          0{idx + 1}
                        </span>
                        <span className="flex items-center gap-1">
                          {lay.swatches.map((hex, si) => (
                            <span
                              key={si}
                              className="h-3 w-3 rounded-full border border-black/20 dark:border-white/25"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-black text-slate-900 dark:text-white leading-tight">
                        {lay.name}
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-snug">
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
                  className="w-full max-w-[560px] rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl"
                />
              ) : null}
            </div>
          </section>
        )}

        {/* Player Search & Selection Grid */}
        <section className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d172b] p-4 sm:p-6 shadow-lg">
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
                        : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-cyan-400/60 hover:bg-cyan-500/5"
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
