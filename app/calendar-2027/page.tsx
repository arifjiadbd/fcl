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
  | "golden-dawn"
  | "azure-celebration"
  | "coral-sunrise"
  | "mint-breeze"
  | "royal-amber"
  | "sapphire-spotlight"
  | "emerald-heritage"
  | "crimson-trophy"
  | "champagne-ivory"
  | "aurora-prism"
  | "fcl-edition";

type WishLang = "en" | "bn";

type LayoutMeta = {
  id: CalendarLayoutId;
  name: string;
  frameShape: "Square" | "Circle";
  featured?: boolean;
  tag: string;
  swatches: [string, string, string];
  fileTag: string;
};

/**
 * 10 Distinct Top-Notch Wish + 2027 Calendar Layouts
 * - All 10 feature Curved Multi-Color "HAPPY NEW YEAR", unique Stylized "2027",
 *   unified Wish + Player Photo (strictly 1:1 Circle or Square!), Core Stats,
 *   and Centered FCL Logo Watermark across the 12-Month Calendar Grid.
 */
const CALENDAR_LAYOUTS: LayoutMeta[] = [
  {
    id: "golden-dawn",
    name: "Golden Dawn",
    frameShape: "Square",
    tag: "Royal Navy · Square Mat · Gold 2027",
    swatches: ["#214175", "#f4c44e", "#fdf8ee"],
    fileTag: "01_Golden_Dawn",
  },
  {
    id: "azure-celebration",
    name: "Azure Sky",
    frameShape: "Circle",
    tag: "Bright Sky · Circle Ring · Split 2027",
    swatches: ["#0284c7", "#38bdf8", "#f2f8ff"],
    fileTag: "02_Azure_Sky",
  },
  {
    id: "coral-sunrise",
    name: "Coral Sunrise",
    frameShape: "Square",
    tag: "Warm Peach · Square Polaroid · Serif 2027",
    swatches: ["#d9534f", "#f39c6b", "#fff6ee"],
    fileTag: "03_Coral_Sunrise",
  },
  {
    id: "mint-breeze",
    name: "Mint Breeze",
    frameShape: "Circle",
    tag: "Fresh Teal · Orbital Circle · Tile 2027",
    swatches: ["#0f766e", "#34d399", "#f2fbf8"],
    fileTag: "04_Mint_Breeze",
  },
  {
    id: "royal-amber",
    name: "Royal Amber Gala",
    frameShape: "Square",
    tag: "Indigo Gala · Chamfer Square · Gold 2027",
    swatches: ["#3e2f7a", "#f6c95d", "#f6f4fc"],
    fileTag: "05_Royal_Amber_Gala",
  },
  {
    id: "sapphire-spotlight",
    name: "Sapphire Night",
    frameShape: "Circle",
    tag: "Luminous Blue · Neon Circle · 3D 2027",
    swatches: ["#24487d", "#38bdf8", "#f5cb66"],
    fileTag: "06_Sapphire_Night",
  },
  {
    id: "emerald-heritage",
    name: "Emerald Pavilion",
    frameShape: "Square",
    tag: "Cricket Green · Crest Square · Banner 2027",
    swatches: ["#1c5948", "#e0b052", "#faf6eb"],
    fileTag: "07_Emerald_Pavilion",
  },
  {
    id: "crimson-trophy",
    name: "Crimson Trophy",
    frameShape: "Circle",
    tag: "Regal Berry · Rose Circle · Varsity 2027",
    swatches: ["#6b2643", "#e8b97c", "#faf3ea"],
    fileTag: "08_Crimson_Trophy",
  },
  {
    id: "champagne-ivory",
    name: "Champagne Print",
    frameShape: "Square",
    tag: "Luxury Ivory · Gallery Square · Engraved 2027",
    swatches: ["#f7f2e8", "#1d3561", "#c28c2c"],
    fileTag: "09_Champagne_Print",
  },
  {
    id: "aurora-prism",
    name: "Aurora Prism",
    frameShape: "Circle",
    tag: "Vibrant Dusk · Prism Circle · Multi 2027",
    swatches: ["#23446b", "#fb7185", "#38bdf8"],
    fileTag: "10_Aurora_Prism",
  },
  {
    id: "fcl-edition",
    name: "FCL Edition",
    frameShape: "Circle",
    featured: true,
    tag: "Official FCL Jersey Blue · Neon Cyan Crest · Stadium 2027",
    swatches: ["#0052d4", "#00d2ff", "#facc15"],
    fileTag: "11_FCL_Official_Edition",
  },
];

type WishPreset = {
  id: string;
  label: string;
  line1: string;
  line2: string;
};

type ResolvedWish = {
  line1: string;
  line2: string;
  fromPrefix: string;
};

const WISH_FROM_PREFIX: Record<WishLang, string> = {
  en: "WARM WISHES FROM,",
  bn: "শুভেচ্ছান্তে,",
};

const WISH_PRESETS: Record<WishLang, WishPreset[]> = {
  en: [
    {
      id: "en-1",
      label: "1. Classic Joy",
      line1: "Wishing you peace, joy & unforgettable winning",
      line2: "moments throughout the brand new year!",
    },
    {
      id: "en-2",
      label: "2. FCL Spirit",
      line1: "May 2027 bring big runs, proud victories &",
      line2: "endless memories with our FCL family!",
    },
    {
      id: "en-3",
      label: "3. Milestones",
      line1: "Here's to new milestones, good health &",
      line2: "shining bright in every chapter of 2027!",
    },
    {
      id: "en-4",
      label: "4. Brotherhood",
      line1: "Cheers to friendship, unity & another",
      line2: "legendary season together in 2027!",
    },
    {
      id: "en-5",
      label: "5. Golden Year",
      line1: "New year, new dreams & unstoppable energy —",
      line2: "wishing you a truly golden 2027 ahead!",
    },
  ],
  bn: [
    {
      id: "bn-1",
      label: "১. চিরন্তন",
      line1: "নতুন বছর ২০২৭ বয়ে আনুক আনন্দ, সুস্থতা ও সাফল্য,",
      line2: "প্রতিটি দিন কাটুক প্রিয়জনদের সাথে জয়ের আনন্দে!",
    },
    {
      id: "bn-2",
      label: "২. ক্রিকেট ও FCL",
      line1: "নতুন বছরে থাকুক বড় রান, স্মরণীয় জয় আর",
      line2: "FCL পরিবারের সাথে অগণিত সুন্দর স্মৃতি!",
    },
    {
      id: "bn-3",
      label: "৩. স্বপ্ন ও সাফল্য",
      line1: "নতুন স্বপ্ন, নতুন উদ্যম আর অবিরাম সাফল্যে",
      line2: "আলোকিত হয়ে উঠুক আপনার ২০২৭ সাল!",
    },
    {
      id: "bn-4",
      label: "৪. ভ্রাতৃত্ব",
      line1: "বন্ধুত্ব, ভালোবাসা আর অটুট ভ্রাতৃত্বের বন্ধনে",
      line2: "অসাধারণ কাটুক নতুন বছরের প্রতিটি মুহূর্ত!",
    },
    {
      id: "bn-5",
      label: "৫. শান্তি ও সমৃদ্ধি",
      line1: "পুরোনো গ্লানি ভুলে নতুন সূর্যোদয়ের মতো",
      line2: "শান্তি ও সমৃদ্ধিতে ভরে উঠুক ২০২৭!",
    },
  ],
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

/**
 * Smart 1:1 Avatar-Preserving Photo Crop:
 * - For square/circular player avatars (like FCL circular-ring images), maps 1:1 concentrically
 *   so the built-in circular border & jersey are NEVER sliced!
 * - For tall portrait photos, gently biases upward so faces stay centered.
 */
function drawAvatarPhoto(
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
  const isNearSquare = Math.abs(img.width - img.height) / Math.max(img.width, img.height) <= 0.14;
  const dy = !isNearSquare && dh > h ? y - (dh - h) * 0.18 : y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

/**
 * FOCAL-POINT S-WAVE CURVED MULTI-COLOR "HAPPY NEW YEAR" TYPOGRAPHY
 * Draws bold, celebratory lettering flowing smoothly along a gentle S-wave crest/trough
 * with vibrant per-character multi-color fills, crisp rim stroke, drop shadow,
 * decorative S-wave swoosh underline, and flanking vector stars.
 */
function drawCurvedHappyNewYear(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    maxW: number;
    colors: string[];
    strokeColor: string;
    shadowColor: string;
    swooshColor: string;
    starColor: string;
    fontSize?: number;
    amplitude?: number;
    italic?: boolean;
    fontFamily?: string;
  }
) {
  const text = "HAPPY NEW YEAR";
  const chars = Array.from(text);
  const baseSize = opts.fontSize ?? 36;
  const amp = opts.amplitude ?? 9.5;
  const fam = opts.fontFamily ?? DISPLAY_FONT;
  const it = opts.italic ? "italic " : "";

  // Measure and auto-scale if needed so it fits cleanly within maxW
  let size = baseSize;
  const measureTotal = (fs: number) => {
    ctx.font = `${it}900 ${fs}px ${fam}`;
    const track = fs * 0.065;
    let total = 0;
    const widths: number[] = [];
    for (const ch of chars) {
      const w = ch === " " ? fs * 0.34 : ctx.measureText(ch).width + track;
      widths.push(w);
      total += w;
    }
    return { total, widths };
  };

  let measured = measureTotal(size);
  while (measured.total > opts.maxW - 18 && size > 22) {
    size -= 1;
    measured = measureTotal(size);
  }

  const totalW = measured.total;
  const widths = measured.widths;

  // S-wave function: smooth wave crest on left -> gentle dip -> upward lift on right
  const waveY = (t: number) => -Math.sin((t - 0.5) * Math.PI * 1.55) * amp;
  const waveSlope = (t: number) => {
    const dt = 0.01;
    const dy = waveY(Math.min(1, t + dt)) - waveY(Math.max(0, t - dt));
    const dx = Math.max(1, totalW * (dt * 2));
    return Math.max(-0.19, Math.min(0.19, Math.atan2(dy, dx)));
  };

  // 1. Flowing decorative S-wave swoosh underline beneath the curved letters
  ctx.save();
  ctx.strokeStyle = opts.swooshColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = opts.x + t * totalW;
    const py = opts.y + 11 + waveY(t) * 0.85;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Flanking crisp vector stars
  drawVectorStar(ctx, opts.x - 10, opts.y - 6 + waveY(0), 5.2, opts.starColor);
  drawVectorStar(ctx, opts.x + totalW + 12, opts.y - 8 + waveY(1), 6.2, opts.starColor);
  ctx.restore();

  // 2. Render each letter along the S-wave with vibrant multi-color palette
  ctx.save();
  ctx.font = `${it}900 ${size}px ${fam}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";

  let cursor = opts.x;
  let colorIdx = 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = widths[i];
    const cx = cursor + cw / 2;
    const t = (cx - opts.x) / Math.max(1, totalW);

    if (ch !== " ") {
      const cy = opts.y + waveY(t);
      const angle = waveSlope(t);
      const fillCol = opts.colors[colorIdx % opts.colors.length];
      colorIdx++;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Soft crisp offset shadow
      ctx.fillStyle = opts.shadowColor;
      ctx.fillText(ch, 2.2, 2.8);

      // Outer rim stroke for high readability
      ctx.strokeStyle = opts.strokeColor;
      ctx.lineWidth = 3.4;
      ctx.strokeText(ch, 0, 0);

      // Vibrant multi-color fill
      ctx.fillStyle = fillCol;
      ctx.fillText(ch, 0, 0);

      ctx.restore();
    }
    cursor += cw;
  }
  ctx.restore();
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
    chamfer?: number;
  }
) {
  const shown = stats.slice(0, 6);
  const gap = 9;
  const h = 66;
  const boxW = (availW - gap * (shown.length - 1)) / shown.length;
  const rad = opts.radius ?? 11;

  const valBaseSize = shown.length <= 4 ? 29 : shown.length === 5 ? 27 : 25;
  const labelBaseSize = shown.length <= 4 ? 12.2 : 11.2;

  shown.forEach((st, idx) => {
    const bx = startX + idx * (boxW + gap);
    ctx.save();
    ctx.fillStyle = opts.pillBg;
    if (opts.chamfer) chamferRectPath(ctx, bx, y, boxW, h, opts.chamfer);
    else roundedRectPath(ctx, bx, y, boxW, h, rad);
    ctx.fill();
    ctx.strokeStyle = opts.pillBorder;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    // Auto-fitted standard-readable Career Figure (never too small, never clips)
    drawFittedText(ctx, st.val, bx + boxW / 2, y + 33, {
      size: valBaseSize,
      minSize: 18,
      weight: 900,
      color: st.accent ? opts.accentValColor : opts.valColor,
      align: "center",
      maxW: boxW - 12,
    });

    // Standard-readable Bold Stat Label
    drawFittedText(ctx, st.label, bx + boxW / 2, y + 54, {
      size: labelBaseSize,
      minSize: 9.5,
      weight: 800,
      color: opts.labelColor,
      align: "center",
      maxW: boxW - 10,
    });
    ctx.restore();
  });
}

/* ==================== 2-PASS 12-MONTH GRID + CENTERED FCL WATERMARK ==================== */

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
  watermarkAlpha?: number;
};

/**
 * Pro Print 2-Pass Calendar Grid:
 *   Pass 1: Draw all 12 Month Card Surfaces & Borders
 *   Pass 1.5: Draw BIG Centered FCL Logo Watermark right across the exact center of Jan–Dec!
 *   Pass 2: Draw Month Headers, Weekend Tints, DOW & Crisp Bold 16px Dates ON TOP of Watermark
 * Result: Watermark sits harmoniously across the full center while every single date stays 100% sharp!
 */
function draw12MonthGrid(
  ctx: CanvasRenderingContext2D,
  bday: { month: number; day: number } | null,
  logoImg: HTMLImageElement | null,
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
  const gridH = 3 * cellH + 2 * rowGap; // 908

  const getCell = (m: number) => ({
    cx: padX + (m % cols) * (cellW + colGap),
    cy: gridTop + Math.floor(m / cols) * (cellH + rowGap),
  });

  // -------- PASS 1: Month Card Surfaces & Borders --------
  for (let m = 0; m < 12; m++) {
    const { cx, cy } = getCell(m);
    const isBdayMonth = !!bday && bday.month === m;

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
  }

  // -------- PASS 1.5: BIG CENTERED FCL LOGO WATERMARK (Exact Center of Jan–Dec Grid!) --------
  if (logoImg && logoImg.width && logoImg.height) {
    const wmSize = 530;
    const wmCx = padX + gridW / 2; // 540
    const wmCy = gridTop + gridH / 2; // 820
    const ratio = logoImg.width / logoImg.height;
    const wmW = ratio >= 1 ? wmSize : wmSize * ratio;
    const wmH = ratio >= 1 ? wmSize / ratio : wmSize;

    ctx.save();
    ctx.globalAlpha = style.watermarkAlpha ?? 0.085;
    ctx.drawImage(logoImg, wmCx - wmW / 2, wmCy - wmH / 2, wmW, wmH);
    ctx.restore();
  }

  // -------- PASS 2: Month Headers, Weekend Tints, DOW & Large Bold 16px Dates ON TOP --------
  for (let m = 0; m < 12; m++) {
    const { cx, cy } = getCell(m);
    const isBdayMonth = !!bday && bday.month === m;

    if (style.accentBar) {
      ctx.save();
      ctx.fillStyle = isBdayMonth ? style.bdayFill : style.accentBar;
      roundedRectPath(ctx, cx + 4, cy + 7, 3.8, 28, 2);
      ctx.fill();
      ctx.restore();
    }

    // Month Header Bar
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
      ctx.font = `800 13px ${DISPLAY_FONT}`;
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
      ctx.font = `800 12.5px ${DISPLAY_FONT}`;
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
      ctx.font = `800 12.5px ${DISPLAY_FONT}`;
      ctx.fillText("2027", cx + cellW - 14, cy + 26.5);
      ctx.restore();
    }

    const innerPad = 7;
    const dayColW = (cellW - innerPad * 2) / 7;
    const dowY = cy + 57;
    const startY = cy + 89;
    const rowStep = 36;

    // Weekend Column Tint
    if (style.weekendBg !== "transparent") {
      ctx.save();
      ctx.fillStyle = style.weekendBg;
      const wkX = cx + innerPad + 5 * dayColW + 1;
      const wkW = dayColW * 2 - 2;
      roundedRectPath(ctx, wkX, cy + 44, wkW, cellH - 51, 8);
      ctx.fill();
      ctx.restore();
    }

    // Day-of-Week Headers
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

    // Days of Month (2027)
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
  wishLang: WishLang,
  opts: {
    bg: string;
    border: string;
    leftColor: string;
    rightColor: string;
    iconColor: string;
    lightBar?: boolean;
    chamfer?: boolean;
  }
) {
  const padX = 28;
  const footY = 1283;
  const footH = 46;
  const footW = 1080 - padX * 2; // 1024
  const isLight = Boolean(opts.lightBar);

  ctx.save();
  ctx.fillStyle = opts.bg;
  if (opts.chamfer) chamferRectPath(ctx, padX, footY, footW, footH, 9);
  else roundedRectPath(ctx, padX, footY, footW, footH, 11);
  ctx.fill();
  ctx.strokeStyle = opts.border;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Helper to draw a crisp highlighted URL invite pill from right-to-left
  const drawUrlPill = (
    rightEdgeX: number,
    title: string,
    urlText: string,
    pillBg: string,
    pillBorder: string,
    titleBg: string,
    titleFg: string,
    urlFg: string
  ): number => {
    const pillH = 28;
    const pillY = footY + (footH - pillH) / 2;

    ctx.font = `900 10.8px ${DISPLAY_FONT}`;
    const titleW = Math.ceil(ctx.measureText(title).width) + 14;
    ctx.font = `800 12.8px ${DISPLAY_FONT}`;
    const urlW = Math.ceil(ctx.measureText(urlText).width);

    const totalW = titleW + urlW + 20;
    const px = rightEdgeX - totalW;

    ctx.save();
    ctx.fillStyle = pillBg;
    roundedRectPath(ctx, px, pillY, totalW, pillH, 7);
    ctx.fill();
    ctx.strokeStyle = pillBorder;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Title tag chip on left of pill
    ctx.fillStyle = titleBg;
    roundedRectPath(ctx, px + 3, pillY + 3, titleW, pillH - 6, 5);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = titleFg;
    ctx.font = `900 10.8px ${DISPLAY_FONT}`;
    ctx.fillText(title, px + 3 + titleW / 2, pillY + 18);

    // Highlighted URL domain text
    ctx.textAlign = "left";
    ctx.fillStyle = urlFg;
    ctx.font = `800 12.8px ${DISPLAY_FONT}`;
    ctx.fillText(urlText, px + 3 + titleW + 8, pillY + 18.5);
    ctx.restore();

    return px;
  };

  const isBn = wishLang === "bn";
  const officialLabel = isBn ? "FCL অফিসিয়াল" : "FCL OFFICIAL";
  const playLabel = isBn ? "প্লে FCL" : "PLAY FCL";
  const visitLabel = isBn ? "ভিজিট করুন:" : "VISIT:";

  // Right Pill 2: Play FCL -> www.playfcl.online (High-visibility Accent Pill)
  const rightEdge = 1080 - padX - 10;
  const playPillX = drawUrlPill(
    rightEdge,
    playLabel,
    "www.playfcl.online",
    isLight ? "#eef6ff" : "rgba(0, 210, 255, 0.16)",
    isLight ? "#0284c7" : "rgba(56, 189, 248, 0.65)",
    isLight ? "#0284c7" : "#38bdf8",
    isLight ? "#ffffff" : "#061936",
    isLight ? "#0c3a6e" : "#ffffff"
  );

  // Right Pill 1: FCL Official -> fclbd.vercel.app (Gold Accent Pill)
  const officialPillX = drawUrlPill(
    playPillX - 8,
    officialLabel,
    "fclbd.vercel.app",
    isLight ? "#fff8e8" : "rgba(250, 204, 21, 0.15)",
    isLight ? "#c28c2c" : "rgba(250, 204, 21, 0.65)",
    isLight ? "#1d3561" : "#facc15",
    isLight ? "#fff8e8" : "#111e38",
    isLight ? "#1d3561" : "#fff7d6"
  );

  // Invitation prefix right before the two URL pills
  ctx.font = `900 11px ${DISPLAY_FONT}`;
  const visitW = Math.ceil(ctx.measureText(visitLabel).width);
  const visitX = officialPillX - 9;
  ctx.textAlign = "right";
  ctx.fillStyle = opts.rightColor;
  ctx.fillText(visitLabel, visitX, footY + 27);

  // Subtle vertical separator between Left Celebration Note and Right Visit Zone
  const sepX = visitX - visitW - 12;
  ctx.strokeStyle = isLight ? "rgba(29, 53, 97, 0.22)" : "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(sepX, footY + 11);
  ctx.lineTo(sepX, footY + footH - 11);
  ctx.stroke();

  // Left Zone: Birthday Highlight or New Year Greeting (auto-fitted strictly before sepX!)
  if (bday && player.birthday) {
    drawVectorCake(ctx, padX + 20, footY + footH / 2 + 1, 10, opts.iconColor);
  } else {
    drawVectorStar(ctx, padX + 20, footY + footH / 2, 5.8, opts.iconColor);
  }

  const leftNote =
    bday && player.birthday
      ? isBn
        ? `জন্মদিন: ${player.birthday} · শুভ নববর্ষ ২০২৭`
        : `BIRTHDAY: ${player.birthday.toUpperCase()} · HAPPY 2027`
      : isBn
      ? `শুভ নববর্ষ ২০২৭ · FCL পরিবার`
      : `HAPPY NEW YEAR 2027 · FCL`;

  const leftAvailW = Math.max(120, sepX - (padX + 36) - 10);
  drawFittedText(ctx, leftNote, padX + 36, footY + 28, {
    size: 13,
    minSize: 10,
    weight: 800,
    color: opts.leftColor,
    maxW: leftAvailW,
  });

  ctx.restore();
}

/* ==================== 10 UNIQUE ARTISTIC "2027" WORDMARKS ==================== */

/** 01: Metallic Champagne Gold with Crisp Offset Shadow */
function draw2027Metallic(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 78px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(10, 22, 46, 0.52)";
  ctx.fillText("2027", x + 4, y + 4);
  const grad = ctx.createLinearGradient(x, y - 62, x + 210, y);
  grad.addColorStop(0, "#fff3b8");
  grad.addColorStop(0.45, "#f5c54d");
  grad.addColorStop(0.75, "#e09f24");
  grad.addColorStop(1, "#ffe89e");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);
  ctx.strokeStyle = "rgba(255,255,255,0.48)";
  ctx.lineWidth = 1.2;
  ctx.strokeText("2027", x, y);
  ctx.restore();
}

/** 02: Split Two-Tone Sky/Royal with Crisp White Ribbon Cut */
function draw2027Split(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `italic 900 76px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(56, 189, 248, 0.34)";
  ctx.fillText("2027", x + 4, y + 4);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 10, y - 74, 250, 41);
  ctx.clip();
  ctx.fillStyle = "#0ea5e9";
  ctx.fillText("2027", x, y);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 10, y - 33, 250, 46);
  ctx.clip();
  ctx.fillStyle = "#163a70";
  ctx.fillText("2027", x, y);
  ctx.restore();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 33);
  ctx.lineTo(x + 204, y - 35);
  ctx.stroke();
  ctx.restore();
}

/** 03: Editorial Layered Serif with Warm Gold Offset Outline */
function draw2027Serif(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 78px ${SERIF_FONT}`;
  ctx.textAlign = "left";
  ctx.strokeStyle = "#e09f3e";
  ctx.lineWidth = 2.5;
  ctx.strokeText("2027", x + 4.5, y + 4);
  const grad = ctx.createLinearGradient(x, y - 62, x, y + 4);
  grad.addColorStop(0, "#e25d52");
  grad.addColorStop(1, "#b83539");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);
  ctx.restore();
}

/** 04: 4 Individual Stamped Color Tiles [2][0][2][7] */
function draw2027Blocks(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const digits = [
    { ch: "2", bg: "#0f766e", fg: "#ffffff" },
    { ch: "0", bg: "#f59e0b", fg: "#0f172a" },
    { ch: "2", bg: "#0284c7", fg: "#ffffff" },
    { ch: "7", bg: "#e11d48", fg: "#ffffff" },
  ];
  const tileW = 48;
  const tileH = 54;
  const gap = 7;
  ctx.save();
  digits.forEach((d, idx) => {
    const tx = x + idx * (tileW + gap);
    const ty = y - tileH + (idx % 2 === 1 ? 4 : 0);
    ctx.fillStyle = "rgba(15, 118, 110, 0.16)";
    roundedRectPath(ctx, tx + 3, ty + 4, tileW, tileH, 11);
    ctx.fill();
    ctx.fillStyle = d.bg;
    roundedRectPath(ctx, tx, ty, tileW, tileH, 11);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = d.fg;
    ctx.font = `900 35px ${DISPLAY_FONT}`;
    ctx.fillText(d.ch, tx + tileW / 2, ty + 39);
  });
  ctx.restore();
}

/** 05: Double-Outlined Luxury Champagne Gold Gala */
function draw2027Gala(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 78px ${SERIF_FONT}`;
  ctx.textAlign = "left";
  ctx.strokeStyle = "#f7d16c";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeText("2027", x, y);
  ctx.fillStyle = "#3b2c73";
  ctx.fillText("2027", x, y);
  ctx.strokeStyle = "#fff1c2";
  ctx.lineWidth = 1.4;
  ctx.strokeText("2027", x, y);
  ctx.restore();
}

/** 06: 3D Extruded Electric Cyan-Gold Stack */
function draw2027Extruded3D(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `italic 900 78px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  for (let d = 6; d >= 1; d--) {
    ctx.fillStyle = d > 3 ? "#0c2b59" : "#0284c7";
    ctx.fillText("2027", x + d * 1.1, y + d * 1.1);
  }
  const grad = ctx.createLinearGradient(x, y - 62, x + 210, y);
  grad.addColorStop(0, "#7dd3fc");
  grad.addColorStop(0.5, "#ffffff");
  grad.addColorStop(1, "#fde047");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);
  ctx.restore();
}

/** 07: Heritage Pavilion Gold Crest-Framed "2027" */
function draw2027HeritageCrest(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  const bx = x;
  const by = y - 58;
  const bw = 208;
  const bh = 64;
  ctx.fillStyle = "rgba(12, 46, 36, 0.72)";
  roundedRectPath(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.strokeStyle = "#e8be66";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 240, 196, 0.35)";
  ctx.lineWidth = 1;
  roundedRectPath(ctx, bx + 4, by + 4, bw - 8, bh - 8, 9);
  ctx.stroke();

  const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  grad.addColorStop(0, "#fff2c2");
  grad.addColorStop(0.5, "#e8be66");
  grad.addColorStop(1, "#fff2c2");
  ctx.textAlign = "center";
  ctx.fillStyle = grad;
  ctx.font = `900 54px ${SERIF_FONT}`;
  ctx.fillText("2027", bx + bw / 2, by + 50);
  ctx.restore();
}

/** 08: Varsity Championship Italic Rose-Gold Double Stroke (extra top clearance under left FCL crest) */
function draw2027Varsity(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const vy = y + 3;
  ctx.save();
  ctx.font = `italic 900 72px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#2b0d19";
  ctx.lineWidth = 6;
  ctx.strokeText("2027", x + 2, vy + 2.5);
  ctx.strokeStyle = "#f2c68d";
  ctx.lineWidth = 3.2;
  ctx.strokeText("2027", x, vy);
  const grad = ctx.createLinearGradient(x, vy - 56, x, vy);
  grad.addColorStop(0, "#fff5e6");
  grad.addColorStop(0.55, "#f5cc96");
  grad.addColorStop(1, "#d99252");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, vy);
  ctx.restore();
}

/** 09: Luxury Engraved Editorial Navy & Gold Monogram */
function draw2027Engraved(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 80px ${SERIF_FONT}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(194, 140, 44, 0.28)";
  ctx.fillText("2027", x + 4, y + 4);
  ctx.fillStyle = "#1a315c";
  ctx.fillText("2027", x, y);
  ctx.strokeStyle = "#c99432";
  ctx.lineWidth = 1.3;
  ctx.strokeText("2027", x, y);
  // Decorative gold underline rule with centered diamond
  ctx.fillStyle = "#c99432";
  ctx.fillRect(x, y + 7, 206, 2);
  drawVectorStar(ctx, x + 103, y + 8, 5, "#c99432");
  ctx.restore();
}

/** 10: Multi-Color Festive Aurora Prism Gradient */
function draw2027Prism(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `900 78px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.fillStyle = "rgba(12, 22, 46, 0.55)";
  ctx.fillText("2027", x + 4, y + 4);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2.6;
  ctx.strokeText("2027", x, y);
  const grad = ctx.createLinearGradient(x, y - 55, x + 215, y);
  grad.addColorStop(0, "#fde047");
  grad.addColorStop(0.35, "#fb7185");
  grad.addColorStop(0.7, "#38bdf8");
  grad.addColorStop(1, "#34d399");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);
  ctx.restore();
}

/** 11: Official FCL Edition — Electric Jersey Blue & Neon Cyan 3D Shield Wordmark */
function draw2027FclEdition(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.font = `italic 900 80px ${DISPLAY_FONT}`;
  ctx.textAlign = "left";
  ctx.lineJoin = "round";

  // Deep Stadium Cobalt 3D Extrusion
  for (let d = 6; d >= 1; d--) {
    ctx.fillStyle = d > 3 ? "#051436" : "#0047b3";
    ctx.fillText("2027", x + d * 1.15, y + d * 1.15);
  }

  // Luminous Neon Cyan Outer Glow
  ctx.save();
  ctx.shadowColor = "rgba(0, 210, 255, 0.72)";
  ctx.shadowBlur = 16;
  ctx.strokeStyle = "#00e1ff";
  ctx.lineWidth = 3.2;
  ctx.strokeText("2027", x, y);
  ctx.restore();

  // Official Jersey White -> Sky Cyan -> Gold Crest Gradient Fill
  const grad = ctx.createLinearGradient(x, y - 64, x + 215, y);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.42, "#bae6fd");
  grad.addColorStop(0.76, "#38bdf8");
  grad.addColorStop(1, "#fde047");
  ctx.fillStyle = grad;
  ctx.fillText("2027", x, y);

  // Sleek FCL Jersey Ribbon Bar underneath "2027" (Cyan + Gold + Crimson)
  const barY = y + 7;
  ctx.fillStyle = "#00d2ff";
  roundedRectPath(ctx, x, barY, 126, 4, 2);
  ctx.fill();
  ctx.fillStyle = "#facc15";
  roundedRectPath(ctx, x + 132, barY, 44, 4, 2);
  ctx.fill();
  ctx.fillStyle = "#f43f5e";
  roundedRectPath(ctx, x + 182, barY, 26, 4, 2);
  ctx.fill();
  ctx.restore();
}

/* ==================== UNIFIED WISH CONTENT HELPER ==================== */

type LogoBadgeStyle = {
  /** Accent border color around the crisp white corner square box */
  boxBorder: string;
  /** Trailing "2027" pennant flag background color */
  flagBg: string;
  /** Trailing "2027" pennant flag text color */
  flagText: string;
  /** Subtle border on the trailing "2027" flag */
  flagBorder: string;
  /** Optional hero card outer corner radius (default 22, Champagne Print 18) */
  heroCornerR?: number;
};

/**
 * Corner-docked square path that hugs the hero card's exact outer corner border
 * and curves gracefully inward on the inner corner.
 */
function cornerCrestBoxPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  outerR: number,
  innerR: number,
  side: "left" | "right"
) {
  ctx.beginPath();
  if (side === "right") {
    // Top-Left: sharp (flush with top hero border)
    // Top-Right: outerR (matches hero card rounded corner!)
    // Bottom-Right: sharp (flush with right hero border)
    // Bottom-Left: innerR (sleek inward rounded cut)
    ctx.moveTo(x, y);
    ctx.lineTo(x + w - outerR, y);
    ctx.arcTo(x + w, y, x + w, y + outerR, outerR);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + innerR, y + h);
    ctx.arcTo(x, y + h, x, y + h - innerR, innerR);
    ctx.lineTo(x, y);
  } else {
    // Top-Left: outerR (matches hero card rounded corner!)
    // Top-Right: sharp (flush with top hero border)
    // Bottom-Right: innerR (sleek inward rounded cut)
    // Bottom-Left: sharp (flush with left hero border)
    ctx.moveTo(x + outerR, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - innerR);
    ctx.arcTo(x + w, y + h, x + w - innerR, y + h, innerR);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + outerR);
    ctx.arcTo(x, y, x + outerR, y, outerR);
  }
  ctx.closePath();
}

/**
 * Draws the flush Corner-Docked White Square Crest Box with:
 * 1. Small "2027" swallowtail pennant flag peeking out behind the inner edge along the top border
 * 2. Crisp pure-white square box locked directly onto the hero card's top-left or top-right corner border
 * 3. Architectural accent border + inner hairline frame + BIG 78x78px razor-sharp FCL Logo
 */
function drawCornerLogoCrest(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement,
  side: "left" | "right",
  style: LogoBadgeStyle
) {
  const heroLeft = 28;
  const heroRight = 1052;
  const heroTop = 20;
  const outerR = style.heroCornerR ?? 22;
  const boxW = 96;
  const boxH = 86;
  const innerR = 18;
  const boxX = side === "right" ? heroRight - boxW : heroLeft;
  const boxY = heroTop;

  // 1. Bold "FCL" Swallowtail Pennant Flag extending from BEHIND the white box along the top edge
  const flagW = 78;
  const flagH = 31;
  const flagY = heroTop + 7;
  const notch = 11;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.24)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;

  ctx.beginPath();
  if (side === "right") {
    const fx = boxX - flagW + 8; // tucked 8px behind white box left edge
    ctx.moveTo(fx, flagY);
    ctx.lineTo(boxX + 8, flagY);
    ctx.lineTo(boxX + 8, flagY + flagH);
    ctx.lineTo(fx, flagY + flagH);
    ctx.lineTo(fx + notch, flagY + flagH / 2); // crisp swallowtail V-notch
  } else {
    const fx = boxX + boxW - 8; // tucked 8px behind white box right edge
    ctx.moveTo(fx, flagY);
    ctx.lineTo(fx + flagW, flagY);
    ctx.lineTo(fx + flagW - notch, flagY + flagH / 2); // crisp swallowtail V-notch
    ctx.lineTo(fx + flagW, flagY + flagH);
    ctx.lineTo(fx, flagY + flagH);
  }
  ctx.closePath();
  ctx.fillStyle = style.flagBg;
  ctx.fill();
  ctx.strokeStyle = style.flagBorder;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Large, bold "FCL" optically centered inside the pennant ribbon frame
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = style.flagText;
  ctx.font = `900 20.5px ${DISPLAY_FONT}`;
  const solidHalf = (flagW - 8 - notch) / 2;
  const flagTextCx = side === "right" ? boxX - solidHalf : boxX + boxW + solidHalf;
  ctx.fillText("FCL", flagTextCx, flagY + flagH / 2 + 1);
  ctx.restore();

  // 2. Crisp Pure-White Corner-Docked Square Box hugging the Hero Card's Corner Border
  ctx.save();
  ctx.shadowColor = "rgba(7, 18, 42, 0.28)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = side === "right" ? -3 : 3;
  ctx.shadowOffsetY = 4;

  const boxGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
  boxGrad.addColorStop(0, "#ffffff");
  boxGrad.addColorStop(1, "#f4f8ff");
  ctx.fillStyle = boxGrad;
  cornerCrestBoxPath(ctx, boxX, boxY, boxW, boxH, outerR, innerR, side);
  ctx.fill();

  // Crisp themed border framing the white corner box cleanly
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = style.boxBorder;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Subtle decorative inner white-framed inset corner trim
  ctx.save();
  ctx.globalAlpha = 0.26;
  ctx.strokeStyle = style.boxBorder;
  ctx.lineWidth = 1.1;
  cornerCrestBoxPath(ctx, boxX + 4, boxY + 4, boxW - 8, boxH - 8, Math.max(8, outerR - 4), Math.max(8, innerR - 4), side);
  ctx.stroke();
  ctx.restore();

  // 3. BIG, Razor-Sharp FCL Logo centered right on top of the White Square Box (74x74px!)
  const logoDraw = 74;
  const logoCx = boxX + boxW / 2;
  const logoCy = boxY + boxH / 2;
  ctx.save();
  ctx.shadowColor = "rgba(10, 24, 54, 0.16)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 1.5;
  ctx.drawImage(logoImg, logoCx - logoDraw / 2, logoCy - logoDraw / 2, logoDraw, logoDraw);
  ctx.restore();

  ctx.restore();
}

function drawUnifiedWishColumn(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    w: number;
    logoImg: HTMLImageElement | null;
    logoSide: "left" | "right";
    logoBadge: LogoBadgeStyle;
    displayName: string;
    roleLabel: string;
    debutText?: string;
    birthdayText?: string;
    wish: { line1: string; line2: string; fromPrefix: string };
    stats: StatItem[];
    hnyColors: string[];
    hnyStroke: string;
    hnyShadow: string;
    hnySwoosh: string;
    hnyStar: string;
    hnyItalic?: boolean;
    hnySerif?: boolean;
    draw2027: (ctx: CanvasRenderingContext2D, x: number, y: number) => void;
    yearWidth?: number;
    wishBarColor: string;
    wishLine1Color: string;
    wishLine2Color: string;
    dividerColor: string;
    fromColor: string;
    nameColor: string;
    nameSerif?: boolean;
    nameUppercase?: boolean;
    statStyle: {
      pillBg: string;
      pillBorder: string;
      valColor: string;
      accentValColor: string;
      labelColor: string;
      radius?: number;
      chamfer?: number;
    };
  }
) {
  const { x, w, logoImg, logoSide, logoBadge, displayName, roleLabel, debutText, birthdayText, wish, stats } = opts;

  // Flush Corner-Docked White Square Crest Box + Trailing "2027" Flag
  // Placed in Top-Right corner for Left-Photo cards & Top-Left corner for Right-Photo cards!
  if (logoImg) {
    drawCornerLogoCrest(ctx, logoImg, logoSide, logoBadge);
  }

  // Row 1: Large Multi-Color S-Wave Curved "HAPPY NEW YEAR"
  // Dynamically clears the corner box + "2027" flag whether on Left or Right corner!
  const hnyX = logoSide === "left" && logoImg ? 208 : x + 12;
  const hnyMaxW =
    logoImg
      ? logoSide === "left"
        ? (x + w - 14) - hnyX
        : 872 - hnyX
      : w - 24;

  drawCurvedHappyNewYear(ctx, {
    x: hnyX,
    y: 74,
    maxW: Math.max(360, hnyMaxW),
    colors: opts.hnyColors,
    strokeColor: opts.hnyStroke,
    shadowColor: opts.hnyShadow,
    swooshColor: opts.hnySwoosh,
    starColor: opts.hnyStar,
    fontSize: 36,
    amplitude: 9,
    italic: opts.hnyItalic,
    fontFamily: opts.hnySerif ? SERIF_FONT : DISPLAY_FONT,
  });

  // Row 2: Artistic Stylized "2027" + Readable 2-Line Wish (generous clearance below corner box!)
  opts.draw2027(ctx, x, 178);

  const yw = opts.yearWidth ?? 226;
  const wx = x + yw + 14;
  const wMax = Math.max(180, x + w - wx);

  ctx.fillStyle = opts.wishBarColor;
  ctx.fillRect(wx - 12, 123, 3.2, 56);

  drawFittedText(ctx, wish.line1, wx, 144, {
    size: 17.5,
    minSize: 12,
    weight: 700,
    color: opts.wishLine1Color,
    maxW: wMax,
  });
  drawFittedText(ctx, wish.line2, wx, 169, {
    size: 17.5,
    minSize: 12,
    weight: 700,
    color: opts.wishLine2Color,
    maxW: wMax,
  });

  // Hairline divider
  ctx.fillStyle = opts.dividerColor;
  ctx.fillRect(x, 189, w, 1.4);

  // Row 3: Left = Sender Prefix + Player Name + "ROLE, FCL" | Right = Separate Framed DEBUT & BIRTHDAY Boxes
  const infoCards: { kind: "debut" | "birthday"; label: string; value: string }[] = [];
  if (debutText) infoCards.push({ kind: "debut", label: "DEBUT", value: debutText });
  if (birthdayText) infoCards.push({ kind: "birthday", label: "BIRTHDAY", value: birthdayText });

  const infoCardW = 128;
  const infoCardH = 62;
  const infoGap = 8;
  const infoY = 199;
  const totalInfoW =
    infoCards.length > 0
      ? infoCards.length * infoCardW + (infoCards.length - 1) * infoGap
      : 0;
  const leftIdentityMaxW = totalInfoW > 0 ? w - totalInfoW - 16 : w;

  // 3A. Left Identity Stack: Prefix -> Bold Name -> Role, FCL
  drawFittedText(ctx, wish.fromPrefix, x, 207, {
    size: 13.5,
    minSize: 11,
    weight: 800,
    color: opts.fromColor,
    maxW: leftIdentityMaxW,
  });

  drawFittedText(ctx, opts.nameUppercase ? displayName.toUpperCase() : displayName, x, 242, {
    size: 38,
    minSize: 21,
    weight: 900,
    color: opts.nameColor,
    maxW: leftIdentityMaxW,
    fontFamily: opts.nameSerif ? SERIF_FONT : DISPLAY_FONT,
  });

  drawFittedText(ctx, roleLabel, x, 264, {
    size: 13.5,
    minSize: 10.5,
    weight: 800,
    color: opts.fromColor,
    maxW: leftIdentityMaxW,
  });

  // 3B. Right Framed Boxes: DEBUT & BIRTHDAY (Separate Individual Frames)
  if (infoCards.length > 0) {
    const startInfoX = x + w - totalInfoW;
    const rad = opts.statStyle.radius ?? 10;

    infoCards.forEach((card, ci) => {
      const bx = startInfoX + ci * (infoCardW + infoGap);
      ctx.save();
      ctx.fillStyle = opts.statStyle.pillBg;
      if (opts.statStyle.chamfer) {
        chamferRectPath(ctx, bx, infoY, infoCardW, infoCardH, opts.statStyle.chamfer);
      } else {
        roundedRectPath(ctx, bx, infoY, infoCardW, infoCardH, rad);
      }
      ctx.fill();
      ctx.strokeStyle = opts.statStyle.pillBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Subtle top accent highlight bar inside each framed badge
      ctx.fillStyle = card.kind === "birthday" ? opts.statStyle.accentValColor : opts.wishBarColor;
      roundedRectPath(ctx, bx + infoCardW / 2 - 22, infoY + 4, 44, 2.8, 1.5);
      ctx.fill();

      // Label row with crisp micro vector icon (star for DEBUT, cake for BIRTHDAY)
      ctx.font = `800 10.2px ${DISPLAY_FONT}`;
      const lblW = ctx.measureText(card.label).width;
      const iconW = 12;
      const lblGroupX = bx + (infoCardW - (lblW + iconW + 4)) / 2;
      if (card.kind === "birthday") {
        drawVectorCake(ctx, lblGroupX + 5, infoY + 20, 7.5, opts.statStyle.accentValColor);
      } else {
        drawVectorStar(ctx, lblGroupX + 5, infoY + 19.5, 4.4, opts.wishBarColor);
      }
      ctx.textAlign = "left";
      ctx.fillStyle = opts.statStyle.labelColor;
      ctx.fillText(card.label, lblGroupX + iconW + 3, infoY + 23.5);

      // Prominent Value ("MAR 2014" / "12-JUL")
      drawFittedText(ctx, card.value, bx + infoCardW / 2, infoY + 49, {
        size: 16,
        minSize: 12,
        weight: 900,
        color: card.kind === "birthday" ? opts.statStyle.accentValColor : opts.statStyle.valColor,
        align: "center",
        maxW: infoCardW - 14,
      });
      ctx.restore();
    });
  }

  // Row 4: Spacious Standard-Readable Career Stats Row (y=274..340)
  drawCompactWishStats(ctx, stats, x, 274, w, opts.statStyle);
}

/* ==================== 10 MASTER LAYOUT RENDERERS ==================== */

async function render2027CalendarPng(
  player: FclPlayer,
  layoutId: CalendarLayoutId,
  wishLang: WishLang,
  wish: ResolvedWish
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

  const rawRole = (player.role || "").trim();
  const roleLabel = rawRole
    ? /fcl$/i.test(rawRole)
      ? rawRole.toUpperCase()
      : `${rawRole.toUpperCase()}, FCL`
    : "OFFICIAL PLAYER, FCL";
  const rawDebut = (player.debutYear || "").trim();
  const debutText = rawDebut && rawDebut !== "—" ? rawDebut.toUpperCase() : undefined;
  const rawBday = (player.birthday || "").trim();
  const birthdayText = rawBday && rawBday !== "—" ? rawBday.toUpperCase() : undefined;

  /* ------------------------------------------------------------------------
   * 01. GOLDEN DAWN — Royal Navy Hero + Left 1:1 Square Mat Frame + Metallic 2027
   * ------------------------------------------------------------------------ */
  if (layoutId === "golden-dawn") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#fdfaf3");
    bg.addColorStop(1, "#f5ecd9");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const heroGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroGrad.addColorStop(0, "#1f3c6d");
    heroGrad.addColorStop(0.55, "#2b508a");
    heroGrad.addColorStop(1, "#213f73");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "#f0c250";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const dawnGlow = ctx.createRadialGradient(480, 110, 10, 480, 110, 320);
    dawnGlow.addColorStop(0, "rgba(255, 223, 128, 0.22)");
    dawnGlow.addColorStop(1, "transparent");
    ctx.fillStyle = dawnGlow;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();

    // Left 1:1 Square Framed Photo (228 x 228)
    const size = 228, px = 56, py = 73;
    ctx.fillStyle = "#fdf8ee";
    roundedRectPath(ctx, px - 7, py - 7, size + 14, size + 14, 20);
    ctx.fill();
    ctx.strokeStyle = "#f0c250";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, px, py, size, size, 14);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, px, py, size, size, "#2b508a");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 316,
      w: 710,
      logoImg,
      logoSide: "right",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#fde047", "#fb923c", "#38bdf8", "#34d399", "#fb7185", "#fef08a"],
      hnyStroke: "#112547",
      hnyShadow: "rgba(9, 20, 42, 0.6)",
      hnySwoosh: "rgba(244, 196, 78, 0.65)",
      hnyStar: "#fde047",
      draw2027: draw2027Metallic,
      logoBadge: {
        boxBorder: "#f0c250",
        flagBg: "#f4c44e",
        flagText: "#162d57",
        flagBorder: "#fff3b8",
      },
      wishBarColor: "#f4c44e",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#dbeeff",
      dividerColor: "rgba(244, 196, 78, 0.35)",
      fromColor: "#fae29c",
      nameColor: "#ffffff",
      nameSerif: true,
      statStyle: {
        pillBg: "rgba(18, 36, 68, 0.56)",
        pillBorder: "rgba(244, 196, 78, 0.45)",
        valColor: "#ffffff",
        accentValColor: "#ffe28a",
        labelColor: "#c8dff7",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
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
      watermarkAlpha: 0.085,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#234378",
      border: "#f0c250",
      leftColor: "#ffe8a3",
      rightColor: "#d3e4f7",
      iconColor: "#f0c250",
    });
  }

  /* ------------------------------------------------------------------------
   * 02. AZURE SKY — Bright Sky-White Hero + Right 1:1 Circle Spotlight + Split 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "azure-celebration") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f2f8ff");
    bg.addColorStop(1, "#e6f1fc");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const cardGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    cardGrad.addColorStop(0, "#ffffff");
    cardGrad.addColorStop(0.65, "#f5faff");
    cardGrad.addColorStop(1, "#e1f0ff");
    ctx.fillStyle = cardGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(14, 116, 214, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.clip();
    const bandGrad = ctx.createLinearGradient(740, 20, W - 28, 354);
    bandGrad.addColorStop(0, "#0284c7");
    bandGrad.addColorStop(1, "#1d4ed8");
    ctx.fillStyle = bandGrad;
    ctx.beginPath();
    ctx.moveTo(790, 20);
    ctx.lineTo(W - 28, 20);
    ctx.lineTo(W - 28, 354);
    ctx.lineTo(720, 354);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Right 1:1 Circle Spotlight Photo (r = 114 -> 228x228)
    const pCx = 900, pCy = 187, pR = 114;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#dbeafe");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 54,
      w: 696,
      logoImg,
      logoSide: "left",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#0284c7", "#e11d48", "#d97706", "#059669", "#7c3aed", "#0369a1"],
      hnyStroke: "#ffffff",
      hnyShadow: "rgba(16, 42, 82, 0.22)",
      hnySwoosh: "rgba(2, 132, 199, 0.50)",
      hnyStar: "#f59e0b",
      hnyItalic: true,
      draw2027: draw2027Split,
      logoBadge: {
        boxBorder: "#0284c7",
        flagBg: "#0284c7",
        flagText: "#ffffff",
        flagBorder: "#38bdf8",
      },
      wishBarColor: "#0ea5e9",
      wishLine1Color: "#163a70",
      wishLine2Color: "#365985",
      dividerColor: "rgba(2, 132, 199, 0.22)",
      fromColor: "#0284c7",
      nameColor: "#102a52",
      statStyle: {
        pillBg: "#edf5ff",
        pillBorder: "rgba(2, 132, 199, 0.28)",
        valColor: "#102a52",
        accentValColor: "#0284c7",
        labelColor: "#4b6a91",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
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
      watermarkAlpha: 0.085,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#0b5ba8",
      border: "#38bdf8",
      leftColor: "#ffffff",
      rightColor: "#cde8ff",
      iconColor: "#fde047",
    });
  }

  /* ------------------------------------------------------------------------
   * 03. CORAL SUNRISE — Warm Peach Studio + Left 1:1 Square Polaroid + Serif 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "coral-sunrise") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#fff8f1");
    bg.addColorStop(1, "#faeadd");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const cardGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    cardGrad.addColorStop(0, "#fff3e6");
    cardGrad.addColorStop(0.5, "#ffe4cf");
    cardGrad.addColorStop(1, "#ffd7be");
    ctx.fillStyle = cardGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 83, 79, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left 1:1 Square Polaroid Card (204x204 exact square photo inside classic polaroid mat!)
    ctx.save();
    ctx.translate(168, 190);
    ctx.rotate(-0.04);
    ctx.fillStyle = "rgba(138, 56, 42, 0.16)";
    roundedRectPath(ctx, -110, -124, 226, 256, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, -114, -128, 226, 256, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 83, 79, 0.25)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.save();
    roundedRectPath(ctx, -102, -116, 204, 204, 6);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, -102, -116, 204, 204, "#f8d5c2");
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = "#9c3535";
    ctx.font = `italic 800 13.5px ${SERIF_FONT}`;
    ctx.fillText("FCL  ·  2027", 0, 112);
    ctx.fillStyle = "#e09f3e";
    ctx.beginPath();
    ctx.arc(0, -122, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5d6";
    ctx.beginPath();
    ctx.arc(-2, -124, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 316,
      w: 710,
      logoImg,
      logoSide: "right",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#c93f40", "#d97706", "#0284c7", "#059669", "#9333ea", "#ea580c"],
      hnyStroke: "#ffffff",
      hnyShadow: "rgba(110, 35, 30, 0.22)",
      hnySwoosh: "rgba(201, 63, 64, 0.50)",
      hnyStar: "#d97706",
      hnySerif: true,
      draw2027: draw2027Serif,
      logoBadge: {
        boxBorder: "#c93f40",
        flagBg: "#c93f40",
        flagText: "#fff8f1",
        flagBorder: "#f6c967",
      },
      wishBarColor: "#d9534f",
      wishLine1Color: "#522121",
      wishLine2Color: "#7a3b34",
      dividerColor: "rgba(201, 63, 64, 0.28)",
      fromColor: "#b83539",
      nameColor: "#3d181a",
      nameSerif: true,
      statStyle: {
        pillBg: "rgba(255, 255, 255, 0.88)",
        pillBorder: "rgba(201, 63, 64, 0.26)",
        valColor: "#3d181a",
        accentValColor: "#c93f40",
        labelColor: "#824c46",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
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
      watermarkAlpha: 0.08,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#b83539",
      border: "#f39c6b",
      leftColor: "#fff4e6",
      rightColor: "#ffdcd2",
      iconColor: "#ffd57a",
    });
  }

  /* ------------------------------------------------------------------------
   * 04. MINT BREEZE — Fresh Mint-Teal Hero + Right 1:1 Orbital Circle + Stamped 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "mint-breeze") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f2fbf8");
    bg.addColorStop(1, "#e2f5ee");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 118, 110, 0.30)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.clip();
    const mintWash = ctx.createRadialGradient(900, 185, 20, 900, 185, 250);
    mintWash.addColorStop(0, "rgba(52, 211, 153, 0.25)");
    mintWash.addColorStop(1, "transparent");
    ctx.fillStyle = mintWash;
    ctx.fillRect(620, 20, 440, 334);

    const topBar = ctx.createLinearGradient(28, 20, W - 28, 20);
    topBar.addColorStop(0, "#0f766e");
    topBar.addColorStop(0.35, "#34d399");
    topBar.addColorStop(0.7, "#f59e0b");
    topBar.addColorStop(1, "#0284c7");
    ctx.fillStyle = topBar;
    ctx.fillRect(28, 20, W - 56, 7);
    ctx.restore();

    // Right 1:1 Orbital Circle Frame (r = 112 -> 224x224)
    const pCx = 900, pCy = 190, pR = 112;
    ctx.save();
    ctx.strokeStyle = "rgba(15, 118, 110, 0.32)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const ringG = ctx.createLinearGradient(pCx - pR, pCy - pR, pCx + pR, pCy + pR);
    ringG.addColorStop(0, "#0f766e");
    ringG.addColorStop(0.5, "#34d399");
    ringG.addColorStop(1, "#f59e0b");
    ctx.fillStyle = ringG;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#ccfbf1");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 54,
      w: 696,
      logoImg,
      logoSide: "left",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#0f766e", "#f59e0b", "#0284c7", "#e11d48", "#10b981", "#7c3aed"],
      hnyStroke: "#ffffff",
      hnyShadow: "rgba(15, 61, 57, 0.18)",
      hnySwoosh: "rgba(15, 118, 110, 0.48)",
      hnyStar: "#f59e0b",
      draw2027: draw2027Blocks,
      logoBadge: {
        boxBorder: "#0f766e",
        flagBg: "#0f766e",
        flagText: "#fef08a",
        flagBorder: "#34d399",
      },
      yearWidth: 222,
      wishBarColor: "#10b981",
      wishLine1Color: "#0f3d39",
      wishLine2Color: "#2c645e",
      dividerColor: "rgba(15, 118, 110, 0.20)",
      fromColor: "#0f766e",
      nameColor: "#0b2e2b",
      statStyle: {
        pillBg: "#eefaf6",
        pillBorder: "rgba(15, 118, 110, 0.28)",
        valColor: "#0b2e2b",
        accentValColor: "#0f766e",
        labelColor: "#3e6e68",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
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
      watermarkAlpha: 0.085,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#0f766e",
      border: "#34d399",
      leftColor: "#ecfdf5",
      rightColor: "#a7f3d0",
      iconColor: "#fde047",
    });
  }

  /* ------------------------------------------------------------------------
   * 05. ROYAL AMBER GALA — Bright Indigo-Violet + Right 1:1 Chamfered Square + Gala 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "royal-amber") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f6f4fc");
    bg.addColorStop(1, "#ece7f8");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const heroGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroGrad.addColorStop(0, "#382b6e");
    heroGrad.addColorStop(0.5, "#4f3d91");
    heroGrad.addColorStop(1, "#352869");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "#f7cf68";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawSubtleDotTexture(ctx, 40, 32, W - 80, 310, "rgba(247,207,104,0.08)", 24);

    // Right 1:1 Chamfered Square Photo Frame (226 x 226)
    const size = 226, px = 796, py = 74;
    ctx.save();
    chamferRectPath(ctx, px - 7, py - 7, size + 14, size + 14, 24);
    ctx.fillStyle = "#f7cf68";
    ctx.fill();
    chamferRectPath(ctx, px - 3, py - 3, size + 6, size + 6, 21);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    ctx.save();
    chamferRectPath(ctx, px, py, size, size, 18);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, px, py, size, size, "#4f3d91");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 54,
      w: 710,
      logoImg,
      logoSide: "left",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#fde047", "#f472b6", "#38bdf8", "#a7f3d0", "#fbbf24", "#c4b5fd"],
      hnyStroke: "#1e1542",
      hnyShadow: "rgba(18, 12, 42, 0.58)",
      hnySwoosh: "rgba(247, 207, 104, 0.65)",
      hnyStar: "#f7cf68",
      hnySerif: true,
      draw2027: draw2027Gala,
      logoBadge: {
        boxBorder: "#f7cf68",
        flagBg: "#f7cf68",
        flagText: "#2c1e5c",
        flagBorder: "#fff2c2",
      },
      wishBarColor: "#f7cf68",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#e6ddff",
      dividerColor: "rgba(247, 207, 104, 0.40)",
      fromColor: "#fae198",
      nameColor: "#ffffff",
      nameSerif: true,
      statStyle: {
        pillBg: "rgba(33, 23, 66, 0.54)",
        pillBorder: "rgba(247, 207, 104, 0.45)",
        valColor: "#ffffff",
        accentValColor: "#ffe494",
        labelColor: "#ddd2fa",
        chamfer: 8,
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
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
      watermarkAlpha: 0.085,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#3f2f78",
      border: "#f7cf68",
      leftColor: "#ffe7a3",
      rightColor: "#dfd6fa",
      iconColor: "#f7cf68",
    });
  }

  /* ------------------------------------------------------------------------
   * 06. SAPPHIRE NIGHT — Eye-Soothing Luminous Twilight Blue + Left 1:1 Glowing Circle + 3D 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "sapphire-spotlight") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#233c63");
    bg.addColorStop(0.5, "#2b4978");
    bg.addColorStop(1, "#1e3559");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (stadiumImg) {
      const r = Math.max(W / stadiumImg.width, H / stadiumImg.height);
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.drawImage(stadiumImg, (W - stadiumImg.width * r) / 2, (H - stadiumImg.height * r) / 2, stadiumImg.width * r, stadiumImg.height * r);
      ctx.restore();
    }

    ctx.fillStyle = "rgba(49, 79, 126, 0.88)";
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left 1:1 Glowing Circle Photo Frame (r = 114 -> 228x228)
    const pCx = 172, pCy = 187, pR = 114;
    ctx.save();
    const ringG = ctx.createLinearGradient(pCx - pR, pCy - pR, pCx + pR, pCy + pR);
    ringG.addColorStop(0, "#38bdf8");
    ringG.addColorStop(0.5, "#fde047");
    ringG.addColorStop(1, "#34d399");
    ctx.shadowColor = "rgba(56, 189, 248, 0.55)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = ringG;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#2b4978");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 316,
      w: 710,
      logoImg,
      logoSide: "right",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#7dd3fc", "#fde047", "#34d399", "#fb7185", "#bae6fd", "#fbbf24"],
      hnyStroke: "#112545",
      hnyShadow: "rgba(9, 20, 42, 0.58)",
      hnySwoosh: "rgba(125, 211, 252, 0.65)",
      hnyStar: "#7dd3fc",
      hnyItalic: true,
      draw2027: draw2027Extruded3D,
      logoBadge: {
        boxBorder: "#38bdf8",
        flagBg: "#38bdf8",
        flagText: "#0c2247",
        flagBorder: "#bae6fd",
      },
      wishBarColor: "#38bdf8",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#cde8ff",
      dividerColor: "rgba(125, 211, 252, 0.35)",
      fromColor: "#fae29c",
      nameColor: "#ffffff",
      statStyle: {
        pillBg: "rgba(25, 45, 78, 0.68)",
        pillBorder: "rgba(125, 211, 252, 0.42)",
        valColor: "#ffffff",
        accentValColor: "#fae29c",
        labelColor: "#c8dff7",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
      variant: "slate",
      cardBg: "#314f7e",
      cardBorder: "rgba(176, 212, 248, 0.32)",
      bdayCardBorder: "#f5cb66",
      headerBg: "#3e6299",
      bdayHeaderBg: "#c79428",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#bae0ff",
      dowColor: "#c7def5",
      weekendColor: "#ffb8a8",
      weekendBg: "rgba(255, 184, 168, 0.11)",
      dayColor: "#f7fbff",
      dividerColor: "rgba(176, 212, 248, 0.24)",
      bdayFill: "#f5cb66",
      bdayRing: "rgba(250, 226, 156, 0.65)",
      bdayText: "#172d52",
      jan1Fill: "rgba(125, 211, 252, 0.35)",
      jan1Text: "#ffffff",
      watermarkAlpha: 0.11,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#2d4b7a",
      border: "rgba(125, 211, 252, 0.45)",
      leftColor: "#fae29c",
      rightColor: "#cde1f7",
      iconColor: "#7dd3fc",
    });
  }

  /* ------------------------------------------------------------------------
   * 07. EMERALD PAVILION — Cricket Heritage Green + Left 1:1 Crest Square + Banner 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "emerald-heritage") {
    ctx.fillStyle = "#f9f5eb";
    ctx.fillRect(0, 0, W, H);

    const heroGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroGrad.addColorStop(0, "#194f40");
    heroGrad.addColorStop(0.55, "#236b57");
    heroGrad.addColorStop(1, "#184c3e");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "#e0b052";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    drawSubtleDotTexture(ctx, 40, 32, W - 80, 310, "rgba(232,190,102,0.09)", 24);

    // Left 1:1 Heritage Double-Border Square Frame (226 x 226)
    const size = 226, px = 56, py = 74;
    ctx.save();
    ctx.strokeStyle = "rgba(240, 201, 115, 0.55)";
    ctx.lineWidth = 1.6;
    roundedRectPath(ctx, px - 11, py - 11, size + 22, size + 22, 18);
    ctx.stroke();
    ctx.fillStyle = "#e8be66";
    roundedRectPath(ctx, px - 5, py - 5, size + 10, size + 10, 14);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRectPath(ctx, px, py, size, size, 11);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, px, py, size, size, "#236b57");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 316,
      w: 710,
      logoImg,
      logoSide: "right",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#fef08a", "#6ee7b7", "#fbbf24", "#fda4af", "#7dd3fc", "#fde68a"],
      hnyStroke: "#0d3026",
      hnyShadow: "rgba(9, 34, 26, 0.62)",
      hnySwoosh: "rgba(232, 190, 102, 0.70)",
      hnyStar: "#f0c973",
      hnySerif: true,
      draw2027: draw2027HeritageCrest,
      logoBadge: {
        boxBorder: "#e0b052",
        flagBg: "#e0b052",
        flagText: "#123b2f",
        flagBorder: "#fff0c4",
      },
      yearWidth: 214,
      wishBarColor: "#e8be66",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#d3ede3",
      dividerColor: "rgba(232, 190, 102, 0.42)",
      fromColor: "#f5d78c",
      nameColor: "#ffffff",
      nameSerif: true,
      statStyle: {
        pillBg: "rgba(14, 48, 38, 0.56)",
        pillBorder: "rgba(232, 190, 102, 0.48)",
        valColor: "#ffffff",
        accentValColor: "#fae098",
        labelColor: "#cde5db",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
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
      watermarkAlpha: 0.085,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#1f5c4b",
      border: "#dfb052",
      leftColor: "#fff0c4",
      rightColor: "#d3ebe0",
      iconColor: "#e8be66",
    });
  }

  /* ------------------------------------------------------------------------
   * 08. CRIMSON TROPHY — Regal Bright Berry-Wine + Right 1:1 Circle Crest + Varsity 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "crimson-trophy") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#faf4eb");
    bg.addColorStop(1, "#f2e8da");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const heroGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroGrad.addColorStop(0, "#63243f");
    heroGrad.addColorStop(0.55, "#7d2f51");
    heroGrad.addColorStop(1, "#5c213a");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();
    ctx.strokeStyle = "#e3b578";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawSubtleDotTexture(ctx, 40, 32, W - 80, 310, "rgba(245,212,162,0.08)", 24);

    // Right 1:1 Classic Rose-Gold Circle Crest (r = 114 -> 228x228)
    const pCx = 900, pCy = 187, pR = 114;
    ctx.save();
    ctx.strokeStyle = "rgba(245, 208, 158, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#e8bc80";
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#7d2f51");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 54,
      w: 702,
      logoImg,
      logoSide: "left",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#fde68a", "#fda4af", "#7dd3fc", "#fcd34d", "#a7f3d0", "#fed7aa"],
      hnyStroke: "#360f20",
      hnyShadow: "rgba(38, 10, 22, 0.62)",
      hnySwoosh: "rgba(245, 208, 158, 0.65)",
      hnyStar: "#f5d09e",
      hnyItalic: true,
      draw2027: draw2027Varsity,
      logoBadge: {
        boxBorder: "#e3b578",
        flagBg: "#e3b578",
        flagText: "#47142b",
        flagBorder: "#fff1dc",
      },
      wishBarColor: "#e8bc80",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#f7dce6",
      dividerColor: "rgba(232, 188, 128, 0.44)",
      fromColor: "#f7d4a3",
      nameColor: "#ffffff",
      nameSerif: true,
      statStyle: {
        pillBg: "rgba(56, 18, 35, 0.50)",
        pillBorder: "rgba(245, 208, 158, 0.52)",
        valColor: "#ffffff",
        accentValColor: "#ffdfb0",
        labelColor: "#edd5df",
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
      variant: "burgundy",
      cardBg: "#ffffff",
      cardBorder: "rgba(99, 39, 65, 0.18)",
      bdayCardBorder: "#c48b48",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(222, 176, 117, 0.22)",
      monthColor: "#63243f",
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
      jan1Fill: "#63243f",
      jan1Text: "#ffdfb0",
      accentBar: "#7d2f51",
      watermarkAlpha: 0.08,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#63243f",
      border: "#e3b578",
      leftColor: "#ffdfb0",
      rightColor: "#ebd7df",
      iconColor: "#f5d09e",
    });
  }

  /* ------------------------------------------------------------------------
   * 09. CHAMPAGNE PRINT — Warm Editorial Alabaster + Right 1:1 Gallery Square + Engraved 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "champagne-ivory") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#faf6ee");
    bg.addColorStop(1, "#f0e8d9");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, 28, 20, W - 56, 334, 18);
    ctx.fill();
    ctx.strokeStyle = "#1d3561";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "rgba(194, 140, 44, 0.45)";
    ctx.lineWidth = 1;
    roundedRectPath(ctx, 34, 26, W - 68, 322, 14);
    ctx.stroke();

    // Right 1:1 Gallery Mat Square Frame (226 x 226) with offset bronze shadow plate
    const size = 226, px = 796, py = 74;
    ctx.fillStyle = "#dfd0b2";
    roundedRectPath(ctx, px + 8, py + 8, size, size, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    roundedRectPath(ctx, px - 5, py - 5, size + 10, size + 10, 12);
    ctx.fill();
    ctx.strokeStyle = "#1d3561";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.save();
    roundedRectPath(ctx, px, py, size, size, 8);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, px, py, size, size, "#e5dccb");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 54,
      w: 710,
      logoImg,
      logoSide: "left",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#1d3561", "#b83b3b", "#c28c2c", "#0f766e", "#7c3aed", "#1d3561"],
      hnyStroke: "#ffffff",
      hnyShadow: "rgba(29, 53, 97, 0.16)",
      hnySwoosh: "rgba(194, 140, 44, 0.65)",
      hnyStar: "#c28c2c",
      hnySerif: true,
      draw2027: draw2027Engraved,
      logoBadge: {
        boxBorder: "#1d3561",
        flagBg: "#1d3561",
        flagText: "#f7e0a8",
        flagBorder: "#c99432",
        heroCornerR: 18,
      },
      wishBarColor: "#c28c2c",
      wishLine1Color: "#1d3561",
      wishLine2Color: "#4a5a75",
      dividerColor: "rgba(29, 53, 97, 0.18)",
      fromColor: "#a86b1a",
      nameColor: "#152647",
      nameSerif: true,
      statStyle: {
        pillBg: "#f8f4ec",
        pillBorder: "rgba(29, 53, 97, 0.20)",
        valColor: "#1d3561",
        accentValColor: "#a86b1a",
        labelColor: "#5b677d",
        radius: 6,
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
      variant: "ivory",
      cardBg: "#ffffff",
      cardBorder: "rgba(29, 53, 97, 0.17)",
      bdayCardBorder: "#bf882a",
      headerBg: "transparent",
      bdayHeaderBg: "rgba(229, 181, 79, 0.22)",
      monthColor: "#1d3561",
      bdayMonthColor: "#8f5c0e",
      yearColor: "#7e8ba3",
      dowColor: "#54627a",
      weekendColor: "#c23b3b",
      weekendBg: "rgba(194, 59, 59, 0.06)",
      dayColor: "#1b2840",
      dividerColor: "rgba(29, 53, 97, 0.13)",
      bdayFill: "#c23b3b",
      bdayRing: "#d9a544",
      bdayText: "#ffffff",
      jan1Fill: "#1d3561",
      jan1Text: "#ffffff",
      useSerifMonth: true,
      watermarkAlpha: 0.08,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#ffffff",
      border: "rgba(29, 53, 97, 0.22)",
      leftColor: "#1d3561",
      rightColor: "#54627a",
      iconColor: "#c23b3b",
      lightBar: true,
    });
  }

  /* ------------------------------------------------------------------------
   * 10. AURORA PRISM — Vibrant Dusk Gradient + Left 1:1 Prism Circle + Multi-Color 2027
   * ------------------------------------------------------------------------ */
  else if (layoutId === "aurora-prism") {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#f1f5fb");
    bg.addColorStop(1, "#e5edf8");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const heroGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroGrad.addColorStop(0, "#1d4270");
    heroGrad.addColorStop(0.52, "#2f3d7e");
    heroGrad.addColorStop(1, "#4d2f6e");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();

    const borderGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    borderGrad.addColorStop(0, "#38bdf8");
    borderGrad.addColorStop(0.5, "#fb7185");
    borderGrad.addColorStop(1, "#fde047");
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Left 1:1 Multi-Color Prism Circle Photo Frame (r = 114 -> 228x228)
    const pCx = 172, pCy = 187, pR = 114;
    ctx.save();
    const prismRing = ctx.createLinearGradient(pCx - pR, pCy - pR, pCx + pR, pCy + pR);
    prismRing.addColorStop(0, "#fde047");
    prismRing.addColorStop(0.35, "#fb7185");
    prismRing.addColorStop(0.7, "#38bdf8");
    prismRing.addColorStop(1, "#34d399");
    ctx.fillStyle = prismRing;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#2f3d7e");
    ctx.restore();

    drawUnifiedWishColumn(ctx, {
      x: 316,
      w: 710,
      logoImg,
      logoSide: "right",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#fde047", "#fb7185", "#38bdf8", "#34d399", "#c084fc", "#fdba74"],
      hnyStroke: "#141f3d",
      hnyShadow: "rgba(10, 16, 36, 0.58)",
      hnySwoosh: "rgba(251, 113, 133, 0.72)",
      hnyStar: "#fde047",
      hnyItalic: true,
      draw2027: draw2027Prism,
      logoBadge: {
        boxBorder: "#fb7185",
        flagBg: "#fb7185",
        flagText: "#ffffff",
        flagBorder: "#fde047",
      },
      wishBarColor: "#fb7185",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#e2eaff",
      dividerColor: "rgba(255, 255, 255, 0.25)",
      fromColor: "#fde68a",
      nameColor: "#ffffff",
      nameUppercase: true,
      statStyle: {
        pillBg: "rgba(17, 29, 58, 0.56)",
        pillBorder: "rgba(125, 211, 252, 0.42)",
        valColor: "#ffffff",
        accentValColor: "#fde047",
        labelColor: "#d4e3fc",
        chamfer: 8,
      },
    });

    draw12MonthGrid(ctx, bday, logoImg, {
      variant: "steel",
      cardBg: "#ffffff",
      cardBorder: "rgba(35, 68, 107, 0.18)",
      bdayCardBorder: "#e11d48",
      headerBg: "#25497d",
      bdayHeaderBg: "#be123c",
      monthColor: "#ffffff",
      bdayMonthColor: "#ffffff",
      yearColor: "#bae6fd",
      dowColor: "#466287",
      weekendColor: "#d6294b",
      weekendBg: "rgba(214, 41, 75, 0.06)",
      dayColor: "#142c4f",
      dayCellBg: "#f2f7fc",
      dividerColor: "rgba(35, 68, 107, 0.12)",
      bdayFill: "#e11d48",
      bdayRing: "#25497d",
      bdayText: "#ffffff",
      jan1Fill: "#25497d",
      jan1Text: "#fde047",
      watermarkAlpha: 0.085,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#23446b",
      border: "#fb7185",
      leftColor: "#fde68a",
      rightColor: "#d6e5f7",
      iconColor: "#fb7185",
      chamfer: true,
    });
  }

  /* ------------------------------------------------------------------------
   * 11. FCL EDITION — Official FCL Jersey Cobalt Blue, Neon Cyan & Crest Gold Flagship
   * ------------------------------------------------------------------------ */
  else {
    // Crisp bright jersey-ice canvas base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#edf6ff");
    bg.addColorStop(0.5, "#e4f1ff");
    bg.addColorStop(1, "#d9ebff");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle jersey diagonal pattern streaks across outer background
    ctx.save();
    ctx.fillStyle = "rgba(0, 102, 255, 0.035)";
    for (let sx = -120; sx < W + 240; sx += 92) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 34, 0);
      ctx.lineTo(sx - 210, H);
      ctx.lineTo(sx - 244, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Precision outer FCL cyan-cobalt architectural frame
    ctx.strokeStyle = "rgba(0, 114, 255, 0.38)";
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 14, 14, W - 28, H - 28, 22);
    ctx.stroke();

    // Hero Showcase Panel: Official FCL Jersey Cobalt -> Electric Royal Blue
    const heroGrad = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroGrad.addColorStop(0, "#092661");
    heroGrad.addColorStop(0.45, "#0d47a1");
    heroGrad.addColorStop(0.8, "#0b3987");
    heroGrad.addColorStop(1, "#08245c");
    ctx.fillStyle = heroGrad;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.fill();

    // Inside Hero Clip: Stadium Floodlight Glows + Jersey Dynamic Diagonal Brush Stripes
    ctx.save();
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.clip();

    if (stadiumImg) {
      const r = Math.max((W - 56) / stadiumImg.width, 334 / stadiumImg.height);
      ctx.globalAlpha = 0.16;
      ctx.drawImage(
        stadiumImg,
        28 + ((W - 56) - stadiumImg.width * r) / 2,
        20 + (334 - stadiumImg.height * r) / 2,
        stadiumImg.width * r,
        stadiumImg.height * r
      );
      ctx.globalAlpha = 1;
    }

    // FCL Jersey Diagonal Speed Ribbons (Electric Cyan + Sky Blue)
    ctx.fillStyle = "rgba(0, 210, 255, 0.10)";
    for (let jx = 240; jx < W + 120; jx += 78) {
      ctx.beginPath();
      ctx.moveTo(jx, 20);
      ctx.lineTo(jx + 26, 20);
      ctx.lineTo(jx - 84, 354);
      ctx.lineTo(jx - 110, 354);
      ctx.closePath();
      ctx.fill();
    }

    // Stadium Floodlight Radial Beams (matching the FCL avatar stadium lights!)
    const floodL = ctx.createRadialGradient(174, 184, 16, 174, 184, 215);
    floodL.addColorStop(0, "rgba(0, 225, 255, 0.34)");
    floodL.addColorStop(1, "transparent");
    ctx.fillStyle = floodL;
    ctx.fillRect(28, 20, 420, 334);

    const floodR = ctx.createRadialGradient(990, 62, 8, 990, 62, 230);
    floodR.addColorStop(0, "rgba(250, 204, 21, 0.22)");
    floodR.addColorStop(1, "transparent");
    ctx.fillStyle = floodR;
    ctx.fillRect(680, 20, 380, 334);

    // Top FCL Jersey Collar Trim Bar (Cyan -> Gold -> Crimson -> Cyan)
    const collarBar = ctx.createLinearGradient(28, 20, W - 28, 20);
    collarBar.addColorStop(0, "#00e1ff");
    collarBar.addColorStop(0.35, "#38bdf8");
    collarBar.addColorStop(0.55, "#facc15");
    collarBar.addColorStop(0.75, "#f43f5e");
    collarBar.addColorStop(1, "#00e1ff");
    ctx.fillStyle = collarBar;
    ctx.fillRect(28, 20, W - 56, 6);
    ctx.restore();

    // Neon Cyan-Gold Outer Border on Hero Card
    const heroBorder = ctx.createLinearGradient(28, 20, W - 28, 354);
    heroBorder.addColorStop(0, "#00e1ff");
    heroBorder.addColorStop(0.5, "#38bdf8");
    heroBorder.addColorStop(1, "#facc15");
    ctx.strokeStyle = heroBorder;
    ctx.lineWidth = 2.6;
    roundedRectPath(ctx, 28, 20, W - 56, 334, 22);
    ctx.stroke();

    // Left 1:1 Official FCL Electric-Cyan Circle Frame (Matches Player Jersey Avatar Ring!)
    const pCx = 172, pCy = 176, pR = 112;
    ctx.save();
    // Outer dashed stadium orbit ring
    ctx.strokeStyle = "rgba(0, 225, 255, 0.45)";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Neon Glowing Electric Cyan Ring
    ctx.shadowColor = "rgba(0, 225, 255, 0.80)";
    ctx.shadowBlur = 22;
    const fclRing = ctx.createLinearGradient(pCx - pR, pCy - pR, pCx + pR, pCy + pR);
    fclRing.addColorStop(0, "#00f0ff");
    fclRing.addColorStop(0.45, "#38bdf8");
    fclRing.addColorStop(0.75, "#facc15");
    fclRing.addColorStop(1, "#00e1ff");
    ctx.fillStyle = fclRing;
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR + 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pCx, pCy, pR, 0, Math.PI * 2);
    ctx.clip();
    drawAvatarPhoto(ctx, playerImg, pCx - pR, pCy - pR, pR * 2, pR * 2, "#0d47a1");
    ctx.restore();

    // Crisp "FCL OFFICIAL EDITION" Jersey Ribbon Tag right under the Circle Photo
    ctx.save();
    const tagW = 216, tagH = 29, tagX = pCx - tagW / 2, tagY = pCy + pR + 11;
    const tagGrad = ctx.createLinearGradient(tagX, tagY, tagX + tagW, tagY);
    tagGrad.addColorStop(0, "#00b4ff");
    tagGrad.addColorStop(0.5, "#0066ff");
    tagGrad.addColorStop(1, "#00b4ff");
    ctx.fillStyle = tagGrad;
    chamferRectPath(ctx, tagX, tagY, tagW, tagH, 8);
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 12.5px ${DISPLAY_FONT}`;
    ctx.fillText("FCL OFFICIAL EDITION", pCx, tagY + 19);
    ctx.restore();

    // Right Unified Wish Column (Official FCL Crest Palette!)
    drawUnifiedWishColumn(ctx, {
      x: 316,
      w: 710,
      logoImg,
      logoSide: "right",
      displayName,
      roleLabel,
      debutText,
      birthdayText,
      wish,
      stats,
      hnyColors: ["#00e5ff", "#ffffff", "#facc15", "#fb7185", "#7dd3fc", "#fde047"],
      hnyStroke: "#061942",
      hnyShadow: "rgba(4, 15, 42, 0.70)",
      hnySwoosh: "rgba(0, 225, 255, 0.75)",
      hnyStar: "#00e5ff",
      hnyItalic: true,
      draw2027: draw2027FclEdition,
      logoBadge: {
        boxBorder: "#00e1ff",
        flagBg: "#facc15",
        flagText: "#092154",
        flagBorder: "#ffffff",
      },
      wishBarColor: "#00e1ff",
      wishLine1Color: "#ffffff",
      wishLine2Color: "#cbe8ff",
      dividerColor: "rgba(0, 225, 255, 0.36)",
      fromColor: "#fde047",
      nameColor: "#ffffff",
      nameUppercase: true,
      statStyle: {
        pillBg: "rgba(6, 25, 66, 0.64)",
        pillBorder: "rgba(0, 225, 255, 0.50)",
        valColor: "#ffffff",
        accentValColor: "#fde047",
        labelColor: "#bae6fd",
        chamfer: 8,
      },
    });

    // Official FCL Jersey Cobalt-Cyan 12-Month Calendar Grid + Centered FCL Logo Watermark
    draw12MonthGrid(ctx, bday, logoImg, {
      variant: "steel",
      cardBg: "#ffffff",
      cardBorder: "rgba(0, 102, 255, 0.24)",
      bdayCardBorder: "#eab308",
      headerBg: "#0d47a1",
      bdayHeaderBg: "#0066ff",
      monthColor: "#ffffff",
      bdayMonthColor: "#fde047",
      yearColor: "#7dd3fc",
      dowColor: "#33588a",
      weekendColor: "#e11d48",
      weekendBg: "rgba(225, 29, 72, 0.06)",
      dayColor: "#0b2554",
      dayCellBg: "#f0f7ff",
      dividerColor: "rgba(0, 102, 255, 0.14)",
      bdayFill: "#facc15",
      bdayRing: "#0052d4",
      bdayText: "#091d45",
      jan1Fill: "#0066ff",
      jan1Text: "#ffffff",
      watermarkAlpha: 0.10,
    });

    drawFooterStrip(ctx, player, bday, wishLang, {
      bg: "#0b2d6e",
      border: "#00d2ff",
      leftColor: "#fde047",
      rightColor: "#bae6fd",
      iconColor: "#00e1ff",
      chamfer: true,
    });
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG export failed");
  return { blob, url: URL.createObjectURL(blob) };
}

/* ==================== ULTRA-LIGHTWEIGHT GPU-ONLY NEW YEAR 2027 DECOR ==================== */

function MiniFestiveBalloon({
  size,
  gradient,
  glow,
  stringH = 14,
  className = "",
  animStyle = {},
}: {
  size: number;
  gradient: string;
  glow: string;
  stringH?: number;
  className?: string;
  animStyle?: React.CSSProperties;
}) {
  const h = Math.round(size * 1.24);
  return (
    <div className={`flex flex-col items-center ${className}`} style={animStyle}>
      <div
        style={{
          width: size,
          height: h,
          borderRadius: "50% 50% 48% 48%",
          backgroundImage: gradient,
          boxShadow: glow,
          position: "relative",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: "18%",
            left: "22%",
            width: "24%",
            height: "28%",
            borderRadius: "50%",
            backgroundColor: "rgba(255,255,255,0.48)",
            transform: "rotate(-20deg)",
          }}
        />
      </div>
      <span
        style={{
          width: 4,
          height: 3,
          marginTop: -1,
          backgroundColor: "rgba(255,255,255,0.55)",
          borderRadius: "0 0 2px 2px",
        }}
      />
      <span
        style={{
          width: 1,
          height: stringH,
          backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.5), transparent)",
        }}
      />
    </div>
  );
}

const CAL_SPARKLES = [
  { top: "9%", left: "6%", color: "#fde047", size: 6, delay: "0s", dur: "3.2s" },
  { top: "16%", right: "8%", color: "#38bdf8", size: 7, delay: "0.7s", dur: "3.6s" },
  { top: "32%", right: "4%", color: "#fb7185", size: 5, delay: "1.2s", dur: "2.9s" },
  { top: "48%", left: "3%", color: "#34d399", size: 5, delay: "1.8s", dur: "3.8s" },
  { top: "64%", right: "5%", color: "#fbbf24", size: 6, delay: "0.4s", dur: "3.4s" },
  { top: "79%", right: "7%", color: "#38bdf8", size: 5, delay: "2.1s", dur: "3.1s" },
  { top: "86%", left: "5%", color: "#fb7185", size: 6, delay: "1.5s", dur: "3.5s" },
];

const CAL_BUNTING = [
  { ch: "★", bg: "linear-gradient(180deg, #f59e0b, #fde047)", fg: "#09101f" },
  { ch: "2", bg: "linear-gradient(180deg, #0284c7, #38bdf8)", fg: "#04121f" },
  { ch: "0", bg: "linear-gradient(180deg, #e11d48, #fb7185)", fg: "#ffffff" },
  { ch: "2", bg: "linear-gradient(180deg, #059669, #34d399)", fg: "#04121f" },
  { ch: "7", bg: "linear-gradient(180deg, #d97706, #fef08a)", fg: "#09101f" },
  { ch: "★", bg: "linear-gradient(180deg, #0284c7, #7dd3fc)", fg: "#04121f" },
];

function CalendarNewYearAmbient() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] overflow-hidden select-none"
    >
      {/* Pure-CSS Micro Twinkling Sparkles (Zero JS RAF overhead!) */}
      {CAL_SPARKLES.map((sp, i) => (
        <span
          key={i}
          className="fcl-cal-sparkle absolute rounded-full"
          style={{
            top: sp.top,
            left: sp.left,
            right: sp.right,
            width: sp.size,
            height: sp.size,
            backgroundColor: sp.color,
            boxShadow: `0 0 10px ${sp.color}`,
            animationDelay: sp.delay,
            animationDuration: sp.dur,
          }}
        />
      ))}

      {/* Right-Side Top Small Floating Balloons (Visible subtly on desktop & compact edge on tablet/phone) */}
      <div className="fixed right-1.5 sm:right-3 lg:right-5 top-[72px] sm:top-[84px] flex items-start gap-1 sm:gap-1.5 opacity-80 sm:opacity-90">
        <MiniFestiveBalloon
          size={16}
          gradient="radial-gradient(circle at 32% 28%, #fef08a, #f59e0b 65%, #92400e)"
          glow="0 4px 14px rgba(245,158,11,0.42)"
          stringH={14}
          className="sm:scale-125"
          animStyle={{ animation: "fclCalFloat 4.6s ease-in-out infinite" }}
        />
        <MiniFestiveBalloon
          size={14}
          gradient="radial-gradient(circle at 32% 28%, #bae6fd, #06b6d4 65%, #155e75)"
          glow="0 4px 14px rgba(6,182,212,0.42)"
          stringH={12}
          className="mt-2.5 sm:scale-125"
          animStyle={{ animation: "fclCalFloat 5.3s ease-in-out 0.6s infinite" }}
        />
      </div>

      {/* Right-Side Lower Small Floating Balloons (Cleanly balanced, never overlaps content) */}
      <div className="hidden sm:flex fixed right-3 lg:right-5 bottom-[110px] items-start gap-1.5 opacity-85">
        <MiniFestiveBalloon
          size={16}
          gradient="radial-gradient(circle at 32% 28%, #fda4af, #e11d48 65%, #881337)"
          glow="0 4px 14px rgba(225,29,72,0.40)"
          stringH={14}
          animStyle={{ animation: "fclCalFloat 5.1s ease-in-out 0.4s infinite" }}
        />
        <MiniFestiveBalloon
          size={18}
          gradient="radial-gradient(circle at 32% 28%, #a7f3d0, #10b981 65%, #065f46)"
          glow="0 4px 14px rgba(16,185,129,0.40)"
          stringH={16}
          className="mt-2"
          animStyle={{ animation: "fclCalFloat 4.8s ease-in-out 1.1s infinite" }}
        />
      </div>

      {/* Subtle Left-Top Accent Balloon on Wide Desktop Screens */}
      <div className="hidden xl:flex fixed left-5 top-[92px] items-start gap-1.5 opacity-80">
        <MiniFestiveBalloon
          size={17}
          gradient="radial-gradient(circle at 32% 28%, #bae6fd, #0284c7 65%, #0c4a6e)"
          glow="0 4px 14px rgba(2,132,199,0.40)"
          stringH={15}
          animStyle={{ animation: "fclCalFloat 5.4s ease-in-out 0.2s infinite" }}
        />
        <MiniFestiveBalloon
          size={14}
          gradient="radial-gradient(circle at 32% 28%, #fef08a, #eab308 65%, #854d0e)"
          glow="0 4px 14px rgba(234,179,8,0.40)"
          stringH={12}
          className="mt-3"
          animStyle={{ animation: "fclCalFloat 4.7s ease-in-out 0.9s infinite" }}
        />
      </div>
    </div>
  );
}

export default function Calendar2027GiftPage() {
  const [players, setPlayers] = useState<FclPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<FclPlayer | null>(null);
  const [layoutId, setLayoutId] = useState<CalendarLayoutId>("fcl-edition");
  const [wishLang, setWishLang] = useState<WishLang>("en");
  const [wishPresetIdx, setWishPresetIdx] = useState<number>(0); // 0..4 = 5 presets, -1 = Custom
  const [customWishLine1, setCustomWishLine1] = useState<string>("");
  const [customWishLine2, setCustomWishLine2] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [rendering, setRendering] = useState(false);
  const prevUrlRef = useRef<string>("");
  const studioRef = useRef<HTMLElement | null>(null);

  const activeWish = useMemo<ResolvedWish>(() => {
    const presets = WISH_PRESETS[wishLang];
    const fallback = presets[0];
    if (wishPresetIdx === -1) {
      return {
        line1: customWishLine1.trim() || fallback.line1,
        line2: customWishLine2.trim() || fallback.line2,
        fromPrefix: WISH_FROM_PREFIX[wishLang],
      };
    }
    const chosen = presets[wishPresetIdx] || fallback;
    return {
      line1: chosen.line1,
      line2: chosen.line2,
      fromPrefix: WISH_FROM_PREFIX[wishLang],
    };
  }, [wishLang, wishPresetIdx, customWishLine1, customWishLine2]);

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
    const delayMs = wishPresetIdx === -1 ? 220 : 0;
    const timer = window.setTimeout(() => {
      setRendering(true);
      void (async () => {
        try {
          if (document.fonts) await document.fonts.ready;
          const { url } = await render2027CalendarPng(selected, layoutId, wishLang, activeWish);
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
    }, delayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [selected, layoutId, wishLang, activeWish, wishPresetIdx]);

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
  const featuredLayout = CALENDAR_LAYOUTS.find((l) => l.featured);
  const regularLayouts = useMemo(
    () => CALENDAR_LAYOUTS.filter((l) => !l.featured),
    []
  );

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

  const handleRandomCombo = () => {
    const pool = CALENDAR_LAYOUTS.filter((l) => l.id !== layoutId);
    const nextLay = pool[Math.floor(Math.random() * pool.length)] || CALENDAR_LAYOUTS[0];
    setLayoutId(nextLay.id);
    setWishPresetIdx(Math.floor(Math.random() * WISH_PRESETS[wishLang].length));
  };

  return (
    <main className="fcl-cal-page relative min-h-screen overflow-x-hidden pt-[68px] sm:pt-[76px] pb-24 px-2.5 sm:px-5">
      {/* Scoped FCL Home-Matched Arena Backdrop + Optimized GPU-Only New Year Animations */}
      <style>{`
        .fcl-cal-stadium-bg {
          background-image:
            linear-gradient(180deg, rgba(7, 12, 23, 0.72) 0%, rgba(7, 12, 23, 0.56) 34%, #070c17 100%),
            url('/fcl-header-stadium.webp');
          background-size: cover;
          background-position: center top;
          background-repeat: no-repeat;
        }
        html.light .fcl-cal-stadium-bg {
          background-image:
            linear-gradient(180deg, rgba(238, 242, 247, 0.88) 0%, rgba(238, 242, 247, 0.82) 38%, #eef2f7 100%),
            url('/fcl-header-stadium.webp');
        }
        .fcl-cal-grid-bg {
          background-image:
            linear-gradient(rgba(59, 130, 246, 0.08) 1px, transparent 1px),
            linear-gradient(90deg, rgba(59, 130, 246, 0.08) 1px, transparent 1px);
          background-size: 38px 38px;
        }
        html.light .fcl-cal-grid-bg {
          background-image:
            linear-gradient(rgba(29, 91, 214, 0.065) 1px, transparent 1px),
            linear-gradient(90deg, rgba(29, 91, 214, 0.065) 1px, transparent 1px);
        }
        @keyframes fclCalFloat {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(-2.5deg); }
          50% { transform: translate3d(0, -9px, 0) rotate(2.5deg); }
        }
        @keyframes fclCalSway {
          0%, 100% { transform: rotate(-3.5deg); }
          50% { transform: rotate(3.5deg); }
        }
        @keyframes fclCalTwinkle {
          0%, 100% { opacity: 0.25; transform: scale(0.8); }
          50% { opacity: 0.92; transform: scale(1.25); }
        }
        .fcl-cal-sparkle {
          animation-name: fclCalTwinkle;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          will-change: transform, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .fcl-cal-sparkle, .fcl-cal-bunting-flag {
            animation: none !important;
          }
        }
      `}</style>

      {/* Authentic FCL Home Arena Stadium Backdrop + Tactical Grid (Matches HomeClient 100%) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <div className="fcl-cal-stadium-bg absolute inset-x-0 top-0 h-[560px]" />
        <div className="fcl-cal-grid-bg absolute inset-0" />
        {/* Soft Festive Color Wash Beams (Gold, Cyan, Rose — GPU-static, zero lag) */}
        <div
          className="absolute inset-0 opacity-75 dark:opacity-100"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 38% 32% at 12% 10%, rgba(251,191,36,0.14), transparent 70%), radial-gradient(ellipse 40% 34% at 88% 12%, rgba(56,189,248,0.15), transparent 70%), radial-gradient(ellipse 34% 28% at 50% 4%, rgba(244,63,94,0.10), transparent 72%)",
          }}
        />
      </div>

      {/* Optimized Lightweight New Year 2027 Balloons & Twinkle Layer */}
      <CalendarNewYearAmbient />

      <div className="relative z-10 mx-auto max-w-[1220px]">
        {/* ==================== FCL ARENA CHAMFERED NEW YEAR 2027 HERO BANNER ==================== */}
        <div
          className="fcl-cut-panel-shell shadow-[0_18px_46px_rgba(0,0,0,0.28)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.62)]"
          style={{
            backgroundImage:
              "linear-gradient(135deg, #fbbf24 0%, #f43f5e 34%, #38bdf8 68%, #10b981 100%)",
          }}
        >
          <div className="fcl-cut-panel-inner relative overflow-hidden bg-white/95 dark:bg-[#0b1326]/95 px-4 sm:px-6 pt-3 pb-4 sm:py-5 backdrop-blur-md">
            {/* Festive 2027 Mini Bunting Garland tucked neatly at top center */}
            <div
              aria-hidden="true"
              className="pointer-events-none flex items-start justify-center gap-1 -mt-3 mb-2"
            >
              {CAL_BUNTING.map((fl, fi) => (
                <span
                  key={fi}
                  className="fcl-cal-bunting-flag inline-flex items-center justify-center w-[20px] h-[22px] sm:w-[23px] sm:h-[25px] text-[9.5px] sm:text-[11px] font-black shadow"
                  style={{
                    backgroundImage: fl.bg,
                    color: fl.fg,
                    clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                    paddingBottom: 5,
                    fontFamily: "var(--font-arena), sans-serif",
                    transformOrigin: "top center",
                    animation: `fclCalSway ${3.2 + fi * 0.35}s ease-in-out infinite`,
                  }}
                >
                  {fl.ch}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.14em] bg-amber-400/15 dark:bg-amber-400/15 text-amber-800 dark:text-amber-300 border border-amber-500/40"
                    style={{ clipPath: "var(--arena-cut-sm)", fontFamily: "var(--font-arena), sans-serif" }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    FCL ARENA · NEW YEAR 2027 GIFT STUDIO
                  </span>
                </div>
                <h1
                  className="mt-1.5 text-xl sm:text-3xl font-black uppercase tracking-[0.03em] text-[#0c1322] dark:text-white leading-tight"
                  style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                >
                  HAPPY NEW YEAR{" "}
                  <span
                    className="bg-clip-text text-transparent"
                    style={{
                      backgroundImage: "linear-gradient(90deg, #f59e0b 0%, #f43f5e 48%, #06b6d4 100%)",
                    }}
                  >
                    2027 CALENDAR
                  </span>{" "}
                  <span className="text-xs sm:text-base font-bold text-slate-500 dark:text-cyan-300">
                    (4:5 HD)
                  </span>
                </h1>
                <p className="mt-1 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 max-w-2xl">
                  নিচে আপনার নাম সিলেক্ট করে <strong className="text-amber-700 dark:text-amber-300">১১টি সিগনেচার থিম</strong> ও{" "}
                  <strong className="text-cyan-700 dark:text-cyan-300">৫+ কাস্টম উইশ</strong> লাইভ দেখে এক ক্লিকে{" "}
                  <strong className="text-rose-600 dark:text-rose-300">Ultra HD PNG</strong> ডাউনলোড করুন!
                </p>
              </div>

              <Link
                href="/"
                className="fcl-cut-btn-shell shrink-0"
                style={{
                  backgroundImage: "linear-gradient(135deg, #3b82f6, #f59e0b)",
                }}
              >
                <span
                  className="fcl-cut-btn-inner gap-1.5 bg-white dark:bg-[#0e1930] px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-[#16274a]"
                  style={{ fontFamily: "var(--font-arena), sans-serif" }}
                >
                  ← Home Arena
                </span>
              </Link>
            </div>
          </div>
        </div>

        {/* ==================== LIVE SPLIT STUDIO (PREVIEW + SIDE-BY-SIDE WISH & 3-COL THEMES) ==================== */}
        {selected && (
          <section
            ref={studioRef}
            className="mt-4 sm:mt-5 fcl-cut-panel-shell shadow-[0_20px_50px_rgba(0,0,0,0.22)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
            style={{
              backgroundImage:
                "linear-gradient(135deg, rgba(56,189,248,0.65) 0%, rgba(251,191,36,0.60) 50%, rgba(244,63,94,0.55) 100%)",
            }}
          >
            <div className="fcl-cut-panel-inner bg-white/95 dark:bg-[#0b1428]/96 p-3 sm:p-5 backdrop-blur-md">
              {/* Studio Top Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-700/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={resolvePlayerPhoto(selected.photoUrl || selected.photo)}
                    alt={selected.name}
                    onError={(e) => {
                      const fallback = resolvePlayerPhoto(undefined);
                      if (!e.currentTarget.src.includes("Placeholder")) {
                        e.currentTarget.src = fallback;
                      }
                    }}
                    className="h-9 w-9 sm:h-10 sm:w-10 rounded-full object-cover border-2 border-amber-400 shrink-0 bg-slate-800"
                  />
                  <div className="min-w-0">
                    <h2
                      className="truncate text-sm sm:text-lg font-black uppercase tracking-wide text-slate-900 dark:text-white leading-tight"
                      style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                    >
                      {selected.name}{" "}
                      <span className="text-amber-600 dark:text-amber-300">· {activeLayout.name}</span>
                    </h2>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      2160×2700px 4:5 Ultra HD PNG · Live Instant Preview
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!previewUrl || rendering}
                    onClick={handleDownload}
                    className="fcl-cut-btn-shell cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundImage: "linear-gradient(135deg, #fde047, #f59e0b)",
                    }}
                  >
                    <span
                      className="fcl-cut-btn-inner gap-1.5 bg-gradient-to-r from-amber-400 to-yellow-500 px-3.5 sm:px-4 py-2 text-xs sm:text-[13px] font-black uppercase tracking-wide text-slate-950 hover:brightness-105"
                      style={{ fontFamily: "var(--font-arena), sans-serif" }}
                    >
                      ↓ Download HD PNG
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="fcl-cut-btn-shell cursor-pointer"
                    style={{
                      backgroundImage: "linear-gradient(135deg, rgba(244,63,94,0.75), rgba(225,29,72,0.5))",
                    }}
                  >
                    <span className="fcl-cut-btn-inner bg-rose-50 dark:bg-[#1c0c16] px-3 py-2 text-[11px] font-extrabold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70">
                      Change Player
                    </span>
                  </button>
                </div>
              </div>

              {/* SPLIT LIVE STUDIO WORKSPACE:
                  - PC (lg+): Left = Sticky Live 4:5 Preview | Right = Wish Customizer + 3-Col Themes
                  - Mobile (< lg): Top = Live Preview (cleanly framed) | Immediately below = Wish Customizer -> 3-Col Themes
                  Result: Zero scrolling needed to watch Wish or Theme changes happen LIVE! */}
              <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,480px)_1fr] gap-4 lg:gap-5 items-start">
                {/* LEFT COLUMN (PC Sticky) / TOP (Mobile): LIVE 4:5 POSTER PREVIEW */}
                <div className="lg:sticky lg:top-[78px] flex flex-col items-center">
                  <div className="relative w-full max-w-[460px] rounded-xl border border-slate-200 dark:border-cyan-500/30 bg-slate-100 dark:bg-[#070e1f] p-1.5 sm:p-2 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
                    {/* Keep previous preview visible while re-rendering so there is ZERO flicker or scroll jump! */}
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={`${selected.name} 2027 Calendar - ${activeLayout.name}`}
                        className={`w-full max-h-[50vh] lg:max-h-[72vh] object-contain mx-auto rounded-lg transition-opacity duration-150 ${
                          rendering ? "opacity-75" : "opacity-100"
                        }`}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center aspect-[4/5] max-h-[48vh] lg:max-h-[64vh] text-xs font-bold text-cyan-600 dark:text-cyan-300">
                        <div className="h-8 w-8 rounded-full border-4 border-amber-400 border-t-transparent animate-spin mb-2.5" />
                        Rendering {activeLayout.name}...
                      </div>
                    )}

                    {/* Sleek Non-Jumping Live Updating Badge */}
                    {rendering && previewUrl && (
                      <div className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/50 bg-[#071022]/90 px-2.5 py-1 text-[10.5px] font-extrabold text-cyan-200 shadow-lg backdrop-blur">
                        <span className="h-2.5 w-2.5 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                        Updating...
                      </div>
                    )}
                  </div>

                  {/* Quick Full-Width Download Button Right Under Preview on PC */}
                  <button
                    type="button"
                    disabled={!previewUrl || rendering}
                    onClick={handleDownload}
                    className="mt-2.5 hidden lg:inline-flex w-full max-w-[460px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 py-2.5 text-sm font-black uppercase tracking-wider text-slate-950 shadow-[0_10px_24px_rgba(245,158,11,0.34)] hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
                    style={{ fontFamily: "var(--font-arena), sans-serif" }}
                  >
                    <span>↓ Download 4:5 Ultra HD PNG</span>
                    <span className="text-xs font-extrabold opacity-80">({activeLayout.name})</span>
                  </button>
                </div>

                {/* RIGHT COLUMN (PC) / DIRECTLY BELOW PREVIEW (Mobile): WISH + 3-COL THEMES */}
                <div className="min-w-0 space-y-3.5">
                  {/* 1. LIVE WISH CUSTOMIZER — Right beside Preview on PC & right below Preview on Mobile! */}
                  <div
                    className="fcl-cut-panel-shell"
                    style={{
                      backgroundImage:
                        "linear-gradient(135deg, rgba(251,191,36,0.55), rgba(56,189,248,0.45))",
                    }}
                  >
                    <div className="fcl-cut-panel-inner bg-slate-50 dark:bg-[#0e1931] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span
                          className="text-[11px] font-black uppercase tracking-[0.11em] text-amber-700 dark:text-amber-300"
                          style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                        >
                          ✦ {wishLang === "bn" ? "উইশ কাস্টমাইজ করুন (লাইভ)" : "CUSTOMIZE WISH (LIVE)"}
                        </span>

                        {/* Language Switcher right inside Wish Box */}
                        <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#081022] p-0.5">
                          <button
                            type="button"
                            onClick={() => setWishLang("en")}
                            className={`rounded-md px-2.5 py-1 text-[10.5px] font-black transition cursor-pointer ${
                              wishLang === "en"
                                ? "bg-amber-400 text-slate-950 shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            EN Wish
                          </button>
                          <button
                            type="button"
                            onClick={() => setWishLang("bn")}
                            className={`rounded-md px-2.5 py-1 text-[10.5px] font-black transition cursor-pointer ${
                              wishLang === "bn"
                                ? "bg-amber-400 text-slate-950 shadow-sm"
                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            বাংলা
                          </button>
                        </div>
                      </div>

                      {/* 3-Column Compact Wish Preset Grid (5 Presets + Custom = 6 clean pills in 2 compact rows!) */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {WISH_PRESETS[wishLang].map((preset, pi) => {
                          const active = wishPresetIdx === pi;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setWishPresetIdx(pi)}
                              className={`truncate rounded-lg border px-2 py-1.5 text-[11px] font-extrabold transition cursor-pointer text-center ${
                                active
                                  ? "border-amber-400 bg-amber-400/20 text-amber-800 dark:text-amber-200 shadow-sm"
                                  : "border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#132240] text-slate-700 dark:text-slate-200 hover:border-cyan-400/60"
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setWishPresetIdx(-1)}
                          className={`truncate rounded-lg border px-2 py-1.5 text-[11px] font-extrabold transition cursor-pointer text-center ${
                            wishPresetIdx === -1
                              ? "border-cyan-400 bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 shadow-sm"
                              : "border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#132240] text-slate-700 dark:text-slate-200 hover:border-cyan-400/60"
                          }`}
                        >
                          {wishLang === "bn" ? "✎ কাস্টম" : "✎ Custom"}
                        </button>
                      </div>

                      {wishPresetIdx === -1 ? (
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            maxLength={54}
                            value={customWishLine1}
                            onChange={(e) => setCustomWishLine1(e.target.value)}
                            placeholder={
                              wishLang === "bn"
                                ? "লাইন ১ (যেমন: নতুন বছর ২০২৭ বয়ে আনুক আনন্দ)"
                                : "Line 1 (e.g. Wishing you joy, health & wins)"
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#081022] px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-400"
                          />
                          <input
                            type="text"
                            maxLength={54}
                            value={customWishLine2}
                            onChange={(e) => setCustomWishLine2(e.target.value)}
                            placeholder={
                              wishLang === "bn"
                                ? "লাইন ২ (যেমন: ভালোবাসায় কাটুক প্রতিটি দিন!)"
                                : "Line 2 (e.g. throughout the brand new year!)"
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#081022] px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white outline-none focus:border-cyan-400"
                          />
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300/90 leading-snug">
                          “{activeWish.line1} {activeWish.line2}”
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 2. COMPACT 3-PER-ROW THEME PICKER (Zero Excessive Scrolling on Mobile & PC!) */}
                  <div
                    className="fcl-cut-panel-shell"
                    style={{
                      backgroundImage:
                        "linear-gradient(135deg, rgba(59,130,246,0.45), rgba(244,63,94,0.35), rgba(251,191,36,0.45))",
                    }}
                  >
                    <div className="fcl-cut-panel-inner bg-slate-50 dark:bg-[#0e1931] p-3">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className="text-[11px] font-black uppercase tracking-[0.11em] text-slate-700 dark:text-cyan-300"
                          style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                        >
                          ✦ SELECT THEME (11 EDITIONS · 3 PER ROW)
                        </span>
                        <button
                          type="button"
                          onClick={handleRandomCombo}
                          className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-extrabold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition cursor-pointer"
                        >
                          🎲 Surprise
                        </button>
                      </div>

                      {/* 3-Column Strict Compact Grid */}
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                        {/* Flagship #11 FCL Edition Centered Spotlight Banner (Top of Grid, Compact Height!) */}
                        {featuredLayout && (() => {
                          const active = featuredLayout.id === layoutId;
                          return (
                            <button
                              key={featuredLayout.id}
                              type="button"
                              onClick={() => setLayoutId(featuredLayout.id)}
                              className={`group relative overflow-hidden col-span-3 flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition cursor-pointer ${
                                active
                                  ? "border-cyan-400 bg-gradient-to-r from-[#071f52] via-[#0c3c8c] to-[#08245e] text-white ring-2 ring-cyan-400/75 shadow-[0_10px_26px_rgba(0,114,255,0.38)]"
                                  : "border-blue-500/55 dark:border-cyan-400/45 bg-gradient-to-r from-[#0a2356]/95 via-[#0f3b85]/95 to-[#0b2761]/95 text-white hover:border-amber-300/80"
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
                                style={{
                                  backgroundImage:
                                    "linear-gradient(90deg, #00e1ff 0%, #38bdf8 35%, #facc15 55%, #f43f5e 78%, #00e1ff 100%)",
                                }}
                              />
                              <div className="relative z-10 flex items-center justify-center gap-2 flex-wrap">
                                <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full bg-white/95 p-0.5 ring-2 ring-cyan-300 shadow-[0_0_12px_rgba(0,225,255,0.6)]">
                                  <img src="/fcl-logo.png" alt="FCL Logo" className="h-full w-full object-contain" />
                                </span>
                                <span
                                  className="text-sm sm:text-base font-black uppercase tracking-[0.06em] text-white"
                                  style={{ fontFamily: "var(--font-arena), sans-serif" }}
                                >
                                  11 · FCL <span className="text-amber-300">EDITION</span>
                                </span>
                                <span className="rounded-full bg-gradient-to-r from-cyan-400 to-amber-300 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950">
                                  ★ OFFICIAL
                                </span>
                              </div>
                              <div className="relative z-10 mt-0.5 text-[10px] sm:text-[11px] font-bold text-cyan-100/90 truncate max-w-full">
                                Official FCL Jersey Blue · Neon Crest · Stadium 2027
                              </div>
                            </button>
                          );
                        })()}

                        {/* 10 Regular Editions in Crisp 3-Per-Row Compact Cards */}
                        {regularLayouts.map((lay, idx) => {
                          const active = lay.id === layoutId;
                          const isCircle = lay.frameShape === "Circle";
                          return (
                            <button
                              key={lay.id}
                              type="button"
                              onClick={() => setLayoutId(lay.id)}
                              className={`group flex flex-col items-start justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                                active
                                  ? "border-amber-400 bg-amber-400/18 dark:bg-amber-400/15 ring-1 ring-amber-400/60 shadow-md"
                                  : "border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#132240]/90 hover:border-cyan-400/65"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span
                                  className={`rounded px-1 py-0.5 text-[8.5px] font-black uppercase leading-none ${
                                    isCircle
                                      ? "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                      : "bg-amber-400/20 text-amber-800 dark:text-amber-300"
                                  }`}
                                >
                                  {String(idx + 1).padStart(2, "0")} · {isCircle ? "●" : "■"}
                                </span>
                                <span className="flex items-center gap-0.5 shrink-0">
                                  {lay.swatches.map((hex, si) => (
                                    <span
                                      key={si}
                                      className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full border border-black/20 dark:border-white/25"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                </span>
                              </div>
                              <div className="mt-1.5 w-full truncate text-[11px] sm:text-xs font-black text-slate-900 dark:text-white leading-tight">
                                {lay.name}
                              </div>
                              <div className="mt-0.5 w-full truncate text-[9px] sm:text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
                                {lay.frameShape} Frame
                              </div>
                            </button>
                          );
                        })}

                        {/* Symmetrical 2-Col Fun Randomize Tile filling the last 2 cells cleanly (10 + 2 = 12 = 4 exact rows of 3!) */}
                        <button
                          type="button"
                          onClick={handleRandomCombo}
                          className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/55 dark:border-amber-400/45 bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-amber-500/10 px-3 py-2 text-center hover:border-amber-400 hover:brightness-110 transition cursor-pointer"
                        >
                          <span className="text-base">🎲</span>
                          <div className="text-left min-w-0">
                            <div
                              className="text-[11px] sm:text-xs font-black uppercase tracking-wide text-slate-900 dark:text-amber-200 leading-tight"
                              style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                            >
                              Random Style + Wish
                            </div>
                            <div className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-300/85 truncate">
                              এক ক্লিকে নতুন থিম ও উইশ দেখুন
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== FCL ARENA PLAYER SEARCH & DIRECTORY GRID ==================== */}
        <section
          className="mt-5 fcl-cut-panel-shell shadow-lg"
          style={{
            backgroundImage:
              "linear-gradient(135deg, rgba(59,130,246,0.45), rgba(251,191,36,0.35), rgba(6,182,212,0.45))",
          }}
        >
          <div className="fcl-cut-panel-inner bg-white/95 dark:bg-[#0b1428]/95 p-3.5 sm:p-5 backdrop-blur-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24]" />
                <h2
                  className="text-sm sm:text-base font-black uppercase tracking-wide text-slate-900 dark:text-white"
                  style={{ fontFamily: "var(--font-arena), var(--font-bengali), sans-serif" }}
                >
                  আপনার নাম খুঁজুন{" "}
                  <span className="text-amber-600 dark:text-amber-300">({filtered.length} Players)</span>
                </h2>
              </div>

              <div
                className="fcl-cut-search-shell w-full sm:w-80"
                style={{
                  backgroundImage: "linear-gradient(135deg, rgba(59,130,246,0.55), rgba(251,191,36,0.55))",
                }}
              >
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="আপনার নাম বা নিকনেম লিখুন..."
                  className="fcl-cut-search-inner bg-slate-50 dark:bg-[#081022] px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
                Loading FCL Players...
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
                কোনো প্লেয়ার পাওয়া যায়নি—আরেকবার নাম চেক করুন।
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
                {filtered.map((p) => {
                  const isActive = selected?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelected(p);
                        window.setTimeout(() => {
                          studioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }, 40);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl border p-2 sm:p-2.5 text-left transition cursor-pointer ${
                        isActive
                          ? "border-amber-400 bg-amber-400/15 shadow-[0_0_18px_rgba(251,191,36,0.22)]"
                          : "border-slate-200 dark:border-slate-700/75 bg-slate-50/90 dark:bg-[#111d36]/85 hover:border-cyan-400/65 hover:bg-cyan-500/5"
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
                        className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-full object-cover object-center border border-amber-400/55 bg-slate-800"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {p.name}
                        </div>
                        <div className="truncate text-[10.5px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {p.matches}M · {p.runs}R · {p.wickets}W
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
