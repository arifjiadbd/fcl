export type SiteThemeId =
  | "none"
  | "new_year_2027"
  | "ekushey_feb"
  | "independence_26_mar"
  | "pohela_boishakh"
  | "eid"
  | "victory_16_dec"
  | "fcl_special";

export type TournamentPresetId =
  | "championship_cyan"
  | "bijoy_red_green"
  | "fire_amber_crimson"
  | "royal_purple_gold"
  | "emerald_gold";

export type TournamentCustomConfig = {
  title: string;
  subtitle: string;
  leftFlagText: string;
  rightFlagText: string;
  buntingText: string;
  preset: TournamentPresetId;
  images: string[];
};

export type SiteConfig = {
  activeTheme: SiteThemeId;
  autoSchedule: boolean;
  calendarGiftEnabled: boolean;
  /** Optional custom title for the bottom-right corner pill (blank = theme auto) */
  customMessageTitle: string;
  /** Optional custom message for the bottom-right corner pill (blank = theme auto) */
  customMessageText: string;
  /** Full customization for the Tournament / Series Vibe (fcl_special) */
  tournament: TournamentCustomConfig;
  /** Backward-compatible boolean mirror */
  newYear2027: boolean;
  updatedAt: string;
};

export type CanvasEffectKind =
  | "none"
  | "fireworks"
  | "petals"
  | "patriotic_sparks"
  | "boishakh_petals"
  | "eid_stars"
  | "arena_sparks";

export type SideDecorKind =
  | "none"
  | "balloons_flags"
  | "shaheed_tribute"
  | "bd_flags"
  | "boishakh_alpona"
  | "eid_lanterns"
  | "trophy_pennants";

export type SiteThemeDef = {
  id: SiteThemeId;
  name: string;
  labelBn: string;
  emoji: string;
  descriptionBn: string;
  scheduleHint: string;
  swatches: [string, string, string];
  canvasEffect: CanvasEffectKind;
  particleColors: string[];
  sideDecor: SideDecorKind;
  neonGlowLeft: string;
  neonGlowRight: string;
  neonEdgeGrad: string;
  topTrimGradient: string;
  navRadialDark: string;
  navRadialLight: string;
  watermarkText: string;
  watermarkGradientDark: string;
  watermarkGradientLight: string;
  fairyLightDark: string;
  fairyLightLight: string;
  brandSubtext: string;
  buntingFlags: { char: string; bg: string; fg: string }[];
  leftFlag: { icon: string; lines: string[]; bg: string; fg: string; shadow: string };
  rightFlag: { icon: string; lines: string[]; bg: string; fg: string; shadow: string };
  drawerWatermark: string;
  drawerTitle: string;
  drawerSubtitle: string;
  drawerCardDark: string;
  drawerCardLight: string;
  drawerAccentDark: string;
  drawerAccentLight: string;
  homePillIcon: string;
  homePillTitle: string;
  homePillSubtitle: string;
  homePillBorder: string;
  homePillBg: string;
  homePillTitleColor: string;
  footerStripBorder: string;
  footerStripBg: string;
  footerTextEn: string;
  footerTextBn: string;
  footerAccentDark: string;
  footerAccentLight: string;
  /** Optional small badges/photos for Tournament Vibe (max 3) */
  showcaseImages?: string[];
};

export const VALID_THEME_IDS: SiteThemeId[] = [
  "none",
  "new_year_2027",
  "ekushey_feb",
  "independence_26_mar",
  "pohela_boishakh",
  "eid",
  "victory_16_dec",
  "fcl_special",
];

export const VALID_TOURNAMENT_PRESETS: TournamentPresetId[] = [
  "championship_cyan",
  "bijoy_red_green",
  "fire_amber_crimson",
  "royal_purple_gold",
  "emerald_gold",
];

export function isValidThemeId(val: unknown): val is SiteThemeId {
  return typeof val === "string" && (VALID_THEME_IDS as string[]).includes(val);
}

export function isValidTournamentPreset(val: unknown): val is TournamentPresetId {
  return typeof val === "string" && (VALID_TOURNAMENT_PRESETS as string[]).includes(val);
}

export type TournamentPresetMeta = {
  id: TournamentPresetId;
  name: string;
  swatches: [string, string, string];
  particleColors: string[];
  neonGlowLeft: string;
  neonGlowRight: string;
  neonEdgeGrad: string;
  topTrimGradient: string;
  navRadialDark: string;
  navRadialLight: string;
  watermarkGradientDark: string;
  watermarkGradientLight: string;
  fairyLightDark: string;
  fairyLightLight: string;
  leftFlagBg: string;
  leftFlagFg: string;
  rightFlagBg: string;
  rightFlagFg: string;
  buntingPalette: { bg: string; fg: string }[];
  drawerCardDark: string;
  drawerCardLight: string;
  drawerAccentDark: string;
  drawerAccentLight: string;
  homePillBorder: string;
  homePillBg: string;
  homePillTitleColor: string;
  footerStripBorder: string;
  footerStripBg: string;
  footerAccentDark: string;
  footerAccentLight: string;
};

export const TOURNAMENT_PRESETS: Record<TournamentPresetId, TournamentPresetMeta> = {
  championship_cyan: {
    id: "championship_cyan",
    name: "⚡ Championship Cyan & Gold",
    swatches: ["#06b6d4", "#facc15", "#6366f1"],
    particleColors: ["#38bdf8", "#facc15", "#818cf8", "#34d399", "#ffffff"],
    neonGlowLeft: "rgba(250, 204, 21, 0.72)",
    neonGlowRight: "rgba(56, 189, 248, 0.75)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(56,189,248,0.65), rgba(250,204,21,0.55), transparent)",
    topTrimGradient: "linear-gradient(90deg, #06b6d4 0%, #3b82f6 32%, #facc15 50%, #8b5cf6 70%, #06b6d4 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(6,182,212,0.18), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(250,204,21,0.15), transparent 70%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(2,132,199,0.13), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(217,119,6,0.13), transparent 70%)",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(56,189,248,0.20) 0%, rgba(250,204,21,0.24) 50%, rgba(129,140,248,0.20) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(2,132,199,0.14) 0%, rgba(180,83,9,0.15) 50%, rgba(79,70,229,0.14) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #38bdf8 0 8px, transparent 8px 20px, #facc15 20px 28px, transparent 28px 40px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #0284c7 0 8px, transparent 8px 20px, #d97706 20px 28px, transparent 28px 40px)",
    leftFlagBg: "linear-gradient(180deg, #b45309 0%, #f59e0b 50%, #fde047 100%)",
    leftFlagFg: "#09101f",
    rightFlagBg: "linear-gradient(180deg, #0369a1 0%, #06b6d4 55%, #38bdf8 100%)",
    rightFlagFg: "#04121f",
    buntingPalette: [
      { bg: "linear-gradient(180deg, #d97706, #facc15)", fg: "#09101f" },
      { bg: "linear-gradient(180deg, #0284c7, #38bdf8)", fg: "#04121f" },
      { bg: "linear-gradient(180deg, #4f46e5, #818cf8)", fg: "#ffffff" },
    ],
    drawerCardDark: "border-cyan-400/55 bg-gradient-to-br from-[#071a36]/95 via-[#13183d]/95 to-[#1f1a0c]/95 text-white",
    drawerCardLight: "border-sky-400/60 bg-gradient-to-br from-sky-50 via-white to-amber-50 text-slate-900",
    drawerAccentDark: "text-cyan-300",
    drawerAccentLight: "text-blue-700",
    homePillBorder: "border-cyan-400/60",
    homePillBg: "from-[#071a36]/95 via-[#102048]/95 to-[#1d180a]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-cyan-400/45",
    footerStripBg: "from-cyan-500/15 via-blue-500/12 to-amber-500/15",
    footerAccentDark: "text-cyan-300",
    footerAccentLight: "text-blue-800",
  },

  bijoy_red_green: {
    id: "bijoy_red_green",
    name: "🇧🇩 Bijoy Red & Green (বিজয় কাপ)",
    swatches: ["#006a4e", "#f42a41", "#facc15"],
    particleColors: ["#10b981", "#f42a41", "#facc15", "#34d399", "#ffffff"],
    neonGlowLeft: "rgba(16, 185, 129, 0.78)",
    neonGlowRight: "rgba(244, 42, 65, 0.78)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(16,185,129,0.68), rgba(244,42,65,0.62), transparent)",
    topTrimGradient: "linear-gradient(90deg, #006a4e 0%, #10b981 30%, #f42a41 50%, #facc15 70%, #006a4e 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(0,106,78,0.24), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(244,42,65,0.18), transparent 72%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(0,106,78,0.15), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(244,42,65,0.12), transparent 72%)",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(52,211,153,0.20) 0%, rgba(244,42,65,0.24) 50%, rgba(250,204,21,0.20) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(0,106,78,0.16) 0%, rgba(220,38,38,0.16) 50%, rgba(180,83,9,0.15) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #10b981 0 8px, transparent 8px 20px, #f42a41 20px 28px, transparent 28px 40px, #facc15 40px 46px, transparent 46px 58px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #006a4e 0 8px, transparent 8px 20px, #dc2626 20px 28px, transparent 28px 40px)",
    leftFlagBg: "linear-gradient(180deg, #00573f 0%, #006a4e 62%, #f42a41 100%)",
    leftFlagFg: "#ffffff",
    rightFlagBg: "linear-gradient(180deg, #b91c1c 0%, #f42a41 58%, #facc15 100%)",
    rightFlagFg: "#ffffff",
    buntingPalette: [
      { bg: "linear-gradient(180deg, #006a4e, #10b981)", fg: "#ffffff" },
      { bg: "linear-gradient(180deg, #dc2626, #f42a41)", fg: "#ffffff" },
      { bg: "linear-gradient(180deg, #d97706, #facc15)", fg: "#09101f" },
    ],
    drawerCardDark: "border-emerald-400/55 bg-gradient-to-br from-[#06241b]/95 via-[#1f0d14]/95 to-[#062018]/95 text-white",
    drawerCardLight: "border-emerald-500/55 bg-gradient-to-br from-emerald-50 via-white to-rose-50 text-slate-900",
    drawerAccentDark: "text-emerald-300",
    drawerAccentLight: "text-emerald-800",
    homePillBorder: "border-emerald-400/60",
    homePillBg: "from-[#06241b]/95 via-[#0b2e23]/95 to-[#280e16]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-emerald-400/45",
    footerStripBg: "from-emerald-600/15 via-rose-600/12 to-amber-500/12",
    footerAccentDark: "text-emerald-300",
    footerAccentLight: "text-emerald-800",
  },

  fire_amber_crimson: {
    id: "fire_amber_crimson",
    name: "🔥 Fire Amber & Crimson (T20 Knockout)",
    swatches: ["#f97316", "#e11d48", "#fde047"],
    particleColors: ["#fb923c", "#f43f5e", "#fde047", "#f59e0b", "#ffffff"],
    neonGlowLeft: "rgba(249, 115, 22, 0.78)",
    neonGlowRight: "rgba(244, 63, 94, 0.78)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(249,115,22,0.70), rgba(244,63,94,0.65), transparent)",
    topTrimGradient: "linear-gradient(90deg, #ea580c 0%, #facc15 35%, #e11d48 65%, #f97316 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(249,115,22,0.22), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(225,29,72,0.20), transparent 70%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(234,88,12,0.14), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(225,29,72,0.12), transparent 70%)",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(251,146,60,0.22) 0%, rgba(253,224,71,0.24) 50%, rgba(251,113,133,0.22) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(194,65,12,0.15) 0%, rgba(190,18,60,0.15) 50%, rgba(180,83,9,0.15) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #fb923c 0 8px, transparent 8px 20px, #fb7185 20px 28px, transparent 28px 40px, #fde047 40px 46px, transparent 46px 58px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #ea580c 0 8px, transparent 8px 20px, #e11d48 20px 28px, transparent 28px 40px)",
    leftFlagBg: "linear-gradient(180deg, #c2410c 0%, #f97316 55%, #fde047 100%)",
    leftFlagFg: "#140804",
    rightFlagBg: "linear-gradient(180deg, #9f1239 0%, #e11d48 58%, #fb923c 100%)",
    rightFlagFg: "#ffffff",
    buntingPalette: [
      { bg: "linear-gradient(180deg, #ea580c, #fb923c)", fg: "#ffffff" },
      { bg: "linear-gradient(180deg, #e11d48, #fb7185)", fg: "#ffffff" },
      { bg: "linear-gradient(180deg, #d97706, #fde047)", fg: "#09101f" },
    ],
    drawerCardDark: "border-orange-400/55 bg-gradient-to-br from-[#2b1008]/95 via-[#2a0c18]/95 to-[#1f1308]/95 text-white",
    drawerCardLight: "border-orange-400/60 bg-gradient-to-br from-orange-50 via-white to-rose-50 text-slate-900",
    drawerAccentDark: "text-orange-300",
    drawerAccentLight: "text-orange-700",
    homePillBorder: "border-orange-400/60",
    homePillBg: "from-[#2b1008]/95 via-[#2a0d19]/95 to-[#211508]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-orange-400/45",
    footerStripBg: "from-orange-500/15 via-rose-500/14 to-amber-500/15",
    footerAccentDark: "text-orange-300",
    footerAccentLight: "text-orange-800",
  },

  royal_purple_gold: {
    id: "royal_purple_gold",
    name: "👑 Royal Purple & Gold (Premier League)",
    swatches: ["#7c3aed", "#f59e0b", "#38bdf8"],
    particleColors: ["#a78bfa", "#fbbf24", "#38bdf8", "#f472b6", "#ffffff"],
    neonGlowLeft: "rgba(167, 139, 250, 0.78)",
    neonGlowRight: "rgba(251, 191, 36, 0.78)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(167,139,250,0.70), rgba(251,191,36,0.62), transparent)",
    topTrimGradient: "linear-gradient(90deg, #7c3aed 0%, #c084fc 32%, #fbbf24 52%, #38bdf8 78%, #7c3aed 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(124,58,237,0.24), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(251,191,36,0.18), transparent 70%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(124,58,237,0.14), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(217,119,6,0.13), transparent 70%)",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(196,181,253,0.22) 0%, rgba(253,224,71,0.24) 50%, rgba(125,211,252,0.20) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(109,40,217,0.15) 0%, rgba(180,83,9,0.15) 50%, rgba(3,105,161,0.14) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #c084fc 0 8px, transparent 8px 20px, #fbbf24 20px 28px, transparent 28px 40px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #7c3aed 0 8px, transparent 8px 20px, #d97706 20px 28px, transparent 28px 40px)",
    leftFlagBg: "linear-gradient(180deg, #5b21b6 0%, #7c3aed 58%, #c084fc 100%)",
    leftFlagFg: "#ffffff",
    rightFlagBg: "linear-gradient(180deg, #b45309 0%, #f59e0b 52%, #fef08a 100%)",
    rightFlagFg: "#09101f",
    buntingPalette: [
      { bg: "linear-gradient(180deg, #6d28d9, #a78bfa)", fg: "#ffffff" },
      { bg: "linear-gradient(180deg, #d97706, #fde047)", fg: "#09101f" },
      { bg: "linear-gradient(180deg, #0284c7, #38bdf8)", fg: "#04121f" },
    ],
    drawerCardDark: "border-violet-400/55 bg-gradient-to-br from-[#1d1038]/95 via-[#28154a]/95 to-[#22190a]/95 text-white",
    drawerCardLight: "border-violet-400/60 bg-gradient-to-br from-violet-50 via-white to-amber-50 text-slate-900",
    drawerAccentDark: "text-violet-300",
    drawerAccentLight: "text-violet-800",
    homePillBorder: "border-violet-400/60",
    homePillBg: "from-[#1d1038]/95 via-[#29164c]/95 to-[#241a0b]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-violet-400/45",
    footerStripBg: "from-violet-600/16 via-fuchsia-500/10 to-amber-500/14",
    footerAccentDark: "text-violet-300",
    footerAccentLight: "text-violet-800",
  },

  emerald_gold: {
    id: "emerald_gold",
    name: "🏏 Heritage Emerald & Gold (Test Series)",
    swatches: ["#047857", "#d97706", "#34d399"],
    particleColors: ["#34d399", "#fbbf24", "#fef3c7", "#10b981", "#ffffff"],
    neonGlowLeft: "rgba(52, 211, 153, 0.75)",
    neonGlowRight: "rgba(251, 191, 36, 0.75)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(52,211,153,0.65), rgba(251,191,36,0.60), transparent)",
    topTrimGradient: "linear-gradient(90deg, #065f46 0%, #34d399 34%, #fbbf24 52%, #34d399 72%, #065f46 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(16,185,129,0.20), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(251,191,36,0.16), transparent 72%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(5,150,105,0.14), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(217,119,6,0.14), transparent 72%)",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(110,231,183,0.20) 0%, rgba(253,224,71,0.22) 50%, rgba(110,231,183,0.20) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(4,120,87,0.15) 0%, rgba(180,83,9,0.15) 50%, rgba(4,120,87,0.15) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #34d399 0 8px, transparent 8px 20px, #fbbf24 20px 28px, transparent 28px 40px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #059669 0 8px, transparent 8px 20px, #d97706 20px 28px, transparent 28px 40px)",
    leftFlagBg: "linear-gradient(180deg, #064e3b 0%, #059669 60%, #34d399 100%)",
    leftFlagFg: "#ffffff",
    rightFlagBg: "linear-gradient(180deg, #92400e 0%, #d97706 55%, #fde047 100%)",
    rightFlagFg: "#09101f",
    buntingPalette: [
      { bg: "linear-gradient(180deg, #047857, #34d399)", fg: "#04121f" },
      { bg: "linear-gradient(180deg, #b45309, #fbbf24)", fg: "#09101f" },
      { bg: "linear-gradient(180deg, #065f46, #10b981)", fg: "#ffffff" },
    ],
    drawerCardDark: "border-emerald-400/55 bg-gradient-to-br from-[#062920]/95 via-[#0b3328]/95 to-[#241b09]/95 text-white",
    drawerCardLight: "border-emerald-500/55 bg-gradient-to-br from-emerald-50 via-white to-amber-50 text-slate-900",
    drawerAccentDark: "text-emerald-300",
    drawerAccentLight: "text-emerald-800",
    homePillBorder: "border-emerald-400/60",
    homePillBg: "from-[#062920]/95 via-[#0a3529]/95 to-[#231908]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-emerald-400/45",
    footerStripBg: "from-emerald-600/15 via-amber-500/14 to-emerald-600/15",
    footerAccentDark: "text-emerald-300",
    footerAccentLight: "text-emerald-800",
  },
};

export const TOURNAMENT_PRESET_LIST: TournamentPresetMeta[] = VALID_TOURNAMENT_PRESETS.map(
  (id) => TOURNAMENT_PRESETS[id]
);

export const DEFAULT_TOURNAMENT_CONFIG: TournamentCustomConfig = {
  title: "FCL Championship Cup",
  subtitle: "হাই-ভোল্টেজ ম্যাচডে ভাইব — মাঠ কাঁপানোর সময়!",
  leftFlagText: "FCL, FINAL",
  rightFlagText: "MATCH, DAY, LIVE",
  buntingText: "★FCL★",
  preset: "championship_cyan",
  images: [],
};

export const SITE_THEMES: Record<SiteThemeId, SiteThemeDef> = {
  none: {
    id: "none",
    name: "Normal (Off)",
    labelBn: "নরমাল মোড (কোনো ইভেন্ট থিম নেই)",
    emoji: "⚪",
    descriptionBn: "কোনো উৎসব বা দিবসের ওভারলে চলবে না — সাইট একদম ক্লিন ডিফল্ট লুকে থাকবে।",
    scheduleHint: "Manual Off",
    swatches: ["#0f172a", "#3b82f6", "#f59e0b"],
    canvasEffect: "none",
    particleColors: [],
    sideDecor: "none",
    neonGlowLeft: "transparent",
    neonGlowRight: "transparent",
    neonEdgeGrad: "none",
    topTrimGradient: "",
    navRadialDark: "",
    navRadialLight: "",
    watermarkText: "",
    watermarkGradientDark: "",
    watermarkGradientLight: "",
    fairyLightDark: "",
    fairyLightLight: "",
    brandSubtext: "Official Digital Arena",
    buntingFlags: [],
    leftFlag: { icon: "", lines: [], bg: "", fg: "", shadow: "" },
    rightFlag: { icon: "", lines: [], bg: "", fg: "", shadow: "" },
    drawerWatermark: "",
    drawerTitle: "",
    drawerSubtitle: "",
    drawerCardDark: "",
    drawerCardLight: "",
    drawerAccentDark: "",
    drawerAccentLight: "",
    homePillIcon: "",
    homePillTitle: "",
    homePillSubtitle: "",
    homePillBorder: "",
    homePillBg: "",
    homePillTitleColor: "",
    footerStripBorder: "",
    footerStripBg: "",
    footerTextEn: "",
    footerTextBn: "",
    footerAccentDark: "",
    footerAccentLight: "",
  },

  new_year_2027: {
    id: "new_year_2027",
    name: "New Year 2027",
    labelBn: "শুভ নববর্ষ ২০২৭ (New Year Launch)",
    emoji: "🎆",
    descriptionBn: "আতশবাজি, রঙিন বেলুন, নিয়ন ফ্ল্যাগ, ২০২৭ ওয়াটারমার্ক ও নিউ ইয়ার লঞ্চ ভাইব।",
    scheduleHint: "Auto: Jan 1 – Jan 7",
    swatches: ["#fbbf24", "#38bdf8", "#f43f5e"],
    canvasEffect: "fireworks",
    particleColors: ["#fbbf24", "#38bdf8", "#f43f5e", "#34d399", "#fde047", "#e0f2fe"],
    sideDecor: "balloons_flags",
    neonGlowLeft: "rgba(251, 191, 36, 0.78)",
    neonGlowRight: "rgba(56, 189, 248, 0.78)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(251,191,36,0.65), rgba(56,189,248,0.65), transparent)",
    topTrimGradient: "linear-gradient(90deg, #fbbf24 0%, #f43f5e 28%, #38bdf8 55%, #fbbf24 80%, #10b981 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(251,191,36,0.14), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(56,189,248,0.14), transparent 70%), radial-gradient(ellipse 30% 100% at 50% 50%, rgba(244,63,94,0.08), transparent 75%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(245,158,11,0.14), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(14,165,233,0.12), transparent 70%)",
    watermarkText: "✦ 2027 · HAPPY NEW YEAR · 2027 ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(253,224,71,0.18) 0%, rgba(56,189,248,0.16) 50%, rgba(251,113,133,0.18) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(180,83,9,0.13) 0%, rgba(3,105,161,0.12) 50%, rgba(190,18,60,0.12) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #fde047 0 6px, transparent 6px 20px, #38bdf8 20px 26px, transparent 26px 40px, #fb7185 40px 46px, transparent 46px 60px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #d97706 0 6px, transparent 6px 20px, #0284c7 20px 26px, transparent 26px 40px, #e11d48 40px 46px, transparent 46px 60px)",
    brandSubtext: "✨ Happy New Year 2027 · Arena",
    buntingFlags: [
      { char: "★", bg: "linear-gradient(180deg, #f59e0b, #fde047)", fg: "#09101f" },
      { char: "2", bg: "linear-gradient(180deg, #0284c7, #38bdf8)", fg: "#04121f" },
      { char: "0", bg: "linear-gradient(180deg, #e11d48, #fb7185)", fg: "#ffffff" },
      { char: "2", bg: "linear-gradient(180deg, #059669, #34d399)", fg: "#04121f" },
      { char: "7", bg: "linear-gradient(180deg, #d97706, #fef08a)", fg: "#09101f" },
      { char: "★", bg: "linear-gradient(180deg, #0284c7, #7dd3fc)", fg: "#04121f" },
    ],
    leftFlag: {
      icon: "✨",
      lines: ["FCL", "2027"],
      bg: "linear-gradient(180deg, #b45309 0%, #f59e0b 45%, #fde047 100%)",
      fg: "#09101f",
      shadow: "0 10px 26px rgba(245,158,11,0.5)",
    },
    rightFlag: {
      icon: "🎆",
      lines: ["NEW", "YEAR", "2027"],
      bg: "linear-gradient(180deg, #0284c7 0%, #06b6d4 52%, #34d399 100%)",
      fg: "#04121f",
      shadow: "0 10px 26px rgba(6,182,212,0.5)",
    },
    drawerWatermark: "2027",
    drawerTitle: "🎆 Happy New Year 2027 🎆",
    drawerSubtitle: "নতুন বছর, নতুন স্বপ্ন — চলুন ২০২৭ উদযাপন করি!",
    drawerCardDark: "border-amber-400/45 bg-gradient-to-br from-[#0e1b38]/95 via-[#17122b]/95 to-[#082032]/95 text-white",
    drawerCardLight: "border-amber-400/60 bg-gradient-to-br from-amber-50 via-white to-sky-50 text-slate-900",
    drawerAccentDark: "text-amber-300",
    drawerAccentLight: "text-amber-700",
    homePillIcon: "🎈",
    homePillTitle: "Happy New Year 2027!",
    homePillSubtitle: "নতুন বছরের শুভেচ্ছা ও স্বাগতম",
    homePillBorder: "border-amber-400/55",
    homePillBg: "from-[#0a162e]/95 via-[#0f2042]/95 to-[#1a1328]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-amber-400/35",
    footerStripBg: "from-amber-500/12 via-cyan-500/10 to-rose-500/12",
    footerTextEn: "🎆 HAPPY NEW YEAR 2027 · SAME PASSION, NEW ERA",
    footerTextBn: "🎆 শুভ নববর্ষ ২০২৭ · ফেসবুক ক্রিকেট লিগ",
    footerAccentDark: "text-amber-300",
    footerAccentLight: "text-amber-800",
  },

  ekushey_feb: {
    id: "ekushey_feb",
    name: "21 February (Ekushey)",
    labelBn: "২১শে ফেব্রুয়ারি · আন্তর্জাতিক মাতৃভাষা দিবস",
    emoji: "🖤",
    descriptionBn: "ভাবগম্ভীর সাদা-কালো ও লাল শ্রদ্ধাঞ্জলি ট্রিম, শহীদ মিনার প্রতীক ও ধীরগতির ফুলের পাপড়ি।",
    scheduleHint: "Auto: Feb 21",
    swatches: ["#18181b", "#f4f4f5", "#dc2626"],
    canvasEffect: "petals",
    particleColors: ["#f8fafc", "#e2e8f0", "#dc2626", "#991b1b"],
    sideDecor: "shaheed_tribute",
    neonGlowLeft: "rgba(220, 38, 38, 0.45)",
    neonGlowRight: "rgba(244, 244, 245, 0.35)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(244,244,245,0.35), rgba(220,38,38,0.45), transparent)",
    topTrimGradient: "linear-gradient(90deg, #18181b 0%, #f4f4f5 32%, #dc2626 50%, #f4f4f5 68%, #18181b 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 50% 50%, rgba(220,38,38,0.14), transparent 72%), radial-gradient(ellipse 35% 120% at 15% 50%, rgba(244,244,245,0.08), transparent 70%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 50% 50%, rgba(220,38,38,0.10), transparent 72%), radial-gradient(ellipse 35% 120% at 15% 50%, rgba(24,24,27,0.08), transparent 70%)",
    watermarkText: "✦ অমর একুশে · ২১শে ফেব্রুয়ারি · শ্রদ্ধাঞ্জলি ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(244,244,245,0.16) 0%, rgba(239,68,68,0.22) 50%, rgba(244,244,245,0.16) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(24,24,27,0.14) 0%, rgba(185,28,28,0.16) 50%, rgba(24,24,27,0.14) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #f4f4f5 0 8px, transparent 8px 22px, #dc2626 22px 30px, transparent 30px 44px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #18181b 0 8px, transparent 8px 22px, #dc2626 22px 30px, transparent 30px 44px)",
    brandSubtext: "অমর একুশে · ভাষা শহীদদের প্রতি বিনম্র শ্রদ্ধা",
    buntingFlags: [],
    leftFlag: {
      icon: "🩸",
      lines: ["অমর", "২১শে"],
      bg: "linear-gradient(180deg, #18181b 0%, #27272a 68%, #991b1b 100%)",
      fg: "#f8fafc",
      shadow: "0 8px 22px rgba(220,38,38,0.35)",
    },
    rightFlag: {
      icon: "🕊️",
      lines: ["মাতৃ", "ভাষা", "দিবস"],
      bg: "linear-gradient(180deg, #27272a 0%, #18181b 68%, #b91c1c 100%)",
      fg: "#f8fafc",
      shadow: "0 8px 22px rgba(220,38,38,0.35)",
    },
    drawerWatermark: "২১শে",
    drawerTitle: "অমর একুশে · বিনম্র শ্রদ্ধা",
    drawerSubtitle: "সকল ভাষা শহীদদের স্মরণে — আন্তর্জাতিক মাতৃভাষা দিবস",
    drawerCardDark: "border-zinc-500/50 bg-gradient-to-br from-[#141417]/95 via-[#1c1416]/95 to-[#121214]/95 text-zinc-100",
    drawerCardLight: "border-zinc-400/70 bg-gradient-to-br from-zinc-100 via-white to-red-50/60 text-zinc-900",
    drawerAccentDark: "text-red-400",
    drawerAccentLight: "text-red-700",
    homePillIcon: "🕊️",
    homePillTitle: "অমর একুশে · ২১শে ফেব্রুয়ারি",
    homePillSubtitle: "ভাষা শহীদদের প্রতি বিনম্র শ্রদ্ধাঞ্জলি",
    homePillBorder: "border-red-500/45",
    homePillBg: "from-[#141417]/95 via-[#1d1517]/95 to-[#111114]/95",
    homePillTitleColor: "text-zinc-100",
    footerStripBorder: "border-red-500/35",
    footerStripBg: "from-zinc-900/20 via-red-900/15 to-zinc-900/20",
    footerTextEn: "🕊️ INTERNATIONAL MOTHER LANGUAGE DAY · TRIBUTE TO THE LANGUAGE MARTYRS",
    footerTextBn: "🕊️ অমর একুশে · সকল ভাষা শহীদদের প্রতি বিনম্র শ্রদ্ধাঞ্জলি",
    footerAccentDark: "text-zinc-200",
    footerAccentLight: "text-zinc-900",
  },

  independence_26_mar: {
    id: "independence_26_mar",
    name: "26 March (Independence)",
    labelBn: "২৬শে মার্চ · মহান স্বাধীনতা দিবস",
    emoji: "🇧🇩",
    descriptionBn: "লাল-সবুজের গৌরবময় ট্রিম, জাতীয় পতাকার রঙে নিয়ন পেনান্ট ও স্বাধীনতা দিবসের শুভেচ্ছা।",
    scheduleHint: "Auto: Mar 26",
    swatches: ["#006a4e", "#f42a41", "#fbbf24"],
    canvasEffect: "patriotic_sparks",
    particleColors: ["#006a4e", "#10b981", "#f42a41", "#fbbf24", "#ffffff"],
    sideDecor: "bd_flags",
    neonGlowLeft: "rgba(16, 185, 129, 0.78)",
    neonGlowRight: "rgba(244, 42, 65, 0.78)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(16,185,129,0.68), rgba(244,42,65,0.62), transparent)",
    topTrimGradient: "linear-gradient(90deg, #006a4e 0%, #10b981 35%, #f42a41 50%, #10b981 65%, #006a4e 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 20% 50%, rgba(0,106,78,0.22), transparent 72%), radial-gradient(ellipse 30% 120% at 50% 50%, rgba(244,42,65,0.14), transparent 72%), radial-gradient(ellipse 35% 120% at 80% 50%, rgba(0,106,78,0.20), transparent 72%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 20% 50%, rgba(0,106,78,0.14), transparent 72%), radial-gradient(ellipse 30% 120% at 50% 50%, rgba(244,42,65,0.10), transparent 72%)",
    watermarkText: "✦ ২৬শে মার্চ · মহান স্বাধীনতা ও জাতীয় দিবস ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(52,211,153,0.18) 0%, rgba(244,42,65,0.22) 50%, rgba(52,211,153,0.18) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(0,106,78,0.15) 0%, rgba(220,38,38,0.15) 50%, rgba(0,106,78,0.15) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #10b981 0 8px, transparent 8px 20px, #f42a41 20px 28px, transparent 28px 40px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #006a4e 0 8px, transparent 8px 20px, #f42a41 20px 28px, transparent 28px 40px)",
    brandSubtext: "🇧🇩 মহান স্বাধীনতা দিবস · ২৬শে মার্চ",
    buntingFlags: [
      { char: "★", bg: "linear-gradient(180deg, #006a4e, #10b981)", fg: "#ffffff" },
      { char: "২", bg: "linear-gradient(180deg, #dc2626, #f42a41)", fg: "#ffffff" },
      { char: "৬", bg: "linear-gradient(180deg, #006a4e, #059669)", fg: "#ffffff" },
      { char: "মা", bg: "linear-gradient(180deg, #dc2626, #f42a41)", fg: "#ffffff" },
      { char: "র্চ", bg: "linear-gradient(180deg, #006a4e, #10b981)", fg: "#ffffff" },
    ],
    leftFlag: {
      icon: "🇧🇩",
      lines: ["২৬শে", "মার্চ"],
      bg: "linear-gradient(180deg, #00573f 0%, #006a4e 65%, #f42a41 100%)",
      fg: "#ffffff",
      shadow: "0 10px 26px rgba(0,106,78,0.52)",
    },
    rightFlag: {
      icon: "✨",
      lines: ["স্বাধীন", "বাংলা", "দেশ"],
      bg: "linear-gradient(180deg, #b91c1c 0%, #f42a41 55%, #006a4e 100%)",
      fg: "#ffffff",
      shadow: "0 10px 26px rgba(244,42,65,0.52)",
    },
    drawerWatermark: "২৬ মার্চ",
    drawerTitle: "🇧🇩 মহান স্বাধীনতা দিবস",
    drawerSubtitle: "২৬শে মার্চ — সকল বীর মুক্তিযোদ্ধাদের প্রতি সশ্রদ্ধ সালাম",
    drawerCardDark: "border-emerald-500/45 bg-gradient-to-br from-[#06241b]/95 via-[#180d14]/95 to-[#062018]/95 text-white",
    drawerCardLight: "border-emerald-600/50 bg-gradient-to-br from-emerald-50 via-white to-rose-50 text-slate-900",
    drawerAccentDark: "text-emerald-300",
    drawerAccentLight: "text-emerald-800",
    homePillIcon: "🇧🇩",
    homePillTitle: "মহান স্বাধীনতা দিবস · ২৬শে মার্চ",
    homePillSubtitle: "বীর শহীদ ও মুক্তিযোদ্ধাদের প্রতি গভীর শ্রদ্ধা",
    homePillBorder: "border-emerald-400/55",
    homePillBg: "from-[#06241b]/95 via-[#0b2e23]/95 to-[#240d15]/95",
    homePillTitleColor: "text-emerald-300",
    footerStripBorder: "border-emerald-500/40",
    footerStripBg: "from-emerald-600/15 via-rose-600/12 to-emerald-600/15",
    footerTextEn: "🇧🇩 HAPPY INDEPENDENCE DAY · 26 MARCH BANGLADESH",
    footerTextBn: "🇧🇩 মহান স্বাধীনতা ও জাতীয় দিবস · ২৬শে মার্চ",
    footerAccentDark: "text-emerald-300",
    footerAccentLight: "text-emerald-800",
  },

  pohela_boishakh: {
    id: "pohela_boishakh",
    name: "Pohela Boishakh",
    labelBn: "পহেলা বৈশাখ ১৪৩৪ · শুভ নববর্ষ",
    emoji: "🌺",
    descriptionBn: "লাল-সাদা বাঙালি ঐতিহ্যের আলপনা ভাইব, উৎসবমুখর পাপড়ি ও বাংলা নববর্ষের শুভেচ্ছা।",
    scheduleHint: "Auto: Apr 14",
    swatches: ["#dc2626", "#fef2f2", "#f59e0b"],
    canvasEffect: "boishakh_petals",
    particleColors: ["#dc2626", "#ffffff", "#f59e0b", "#fb7185", "#fde68a"],
    sideDecor: "boishakh_alpona",
    neonGlowLeft: "rgba(239, 68, 68, 0.75)",
    neonGlowRight: "rgba(245, 158, 11, 0.75)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(239,68,68,0.65), rgba(245,158,11,0.60), transparent)",
    topTrimGradient: "linear-gradient(90deg, #dc2626 0%, #ffffff 30%, #dc2626 52%, #f59e0b 75%, #dc2626 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(220,38,38,0.18), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(245,158,11,0.14), transparent 72%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(220,38,38,0.14), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(245,158,11,0.12), transparent 72%)",
    watermarkText: "✦ শুভ নববর্ষ · পহেলা বৈশাখ ১৪৩৪ ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(254,226,226,0.18) 0%, rgba(248,113,113,0.22) 50%, rgba(253,224,71,0.18) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(185,28,28,0.15) 0%, rgba(217,119,6,0.15) 50%, rgba(185,28,28,0.15) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #ef4444 0 8px, transparent 8px 18px, #ffffff 18px 26px, transparent 26px 36px, #f59e0b 36px 44px, transparent 44px 54px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #dc2626 0 8px, transparent 8px 18px, #f59e0b 18px 26px, transparent 26px 36px)",
    brandSubtext: "🌺 শুভ নববর্ষ · পহেলা বৈশাখ ১৪৩৪",
    buntingFlags: [
      { char: "শু", bg: "linear-gradient(180deg, #dc2626, #ef4444)", fg: "#ffffff" },
      { char: "ভ", bg: "linear-gradient(180deg, #f8fafc, #fee2e2)", fg: "#b91c1c" },
      { char: "বৈ", bg: "linear-gradient(180deg, #d97706, #fbbf24)", fg: "#450a0a" },
      { char: "শা", bg: "linear-gradient(180deg, #dc2626, #ef4444)", fg: "#ffffff" },
      { char: "খ", bg: "linear-gradient(180deg, #f8fafc, #fef3c7)", fg: "#b91c1c" },
    ],
    leftFlag: {
      icon: "🌺",
      lines: ["শুভ", "নববর্ষ"],
      bg: "linear-gradient(180deg, #b91c1c 0%, #dc2626 60%, #fef2f2 100%)",
      fg: "#ffffff",
      shadow: "0 10px 26px rgba(220,38,38,0.5)",
    },
    rightFlag: {
      icon: "🥁",
      lines: ["পহেলা", "বৈশাখ", "১৪৩৪"],
      bg: "linear-gradient(180deg, #fef2f2 0%, #fee2e2 45%, #dc2626 100%)",
      fg: "#7f1d1d",
      shadow: "0 10px 26px rgba(220,38,38,0.45)",
    },
    drawerWatermark: "বৈশাখ",
    drawerTitle: "🌺 শুভ বাংলা নববর্ষ ১৪৩৪",
    drawerSubtitle: "এসো হে বৈশাখ — FCL পরিবারের সবাইকে বৈশাখী শুভেচ্ছা!",
    drawerCardDark: "border-red-400/50 bg-gradient-to-br from-[#2b0b0e]/95 via-[#1e0d12]/95 to-[#2c190a]/95 text-white",
    drawerCardLight: "border-red-400/60 bg-gradient-to-br from-red-50 via-white to-amber-50 text-slate-900",
    drawerAccentDark: "text-red-300",
    drawerAccentLight: "text-red-700",
    homePillIcon: "🌺",
    homePillTitle: "শুভ নববর্ষ ১৪৩৪ · পহেলা বৈশাখ",
    homePillSubtitle: "রঙিন ও আনন্দময় হোক বাংলা নতুন বছর",
    homePillBorder: "border-red-400/55",
    homePillBg: "from-[#2c0b10]/95 via-[#220d14]/95 to-[#2c1a0a]/95",
    homePillTitleColor: "text-amber-200",
    footerStripBorder: "border-red-400/40",
    footerStripBg: "from-red-500/15 via-white/10 to-amber-500/15",
    footerTextEn: "🌺 SHUBHO NOBOBORSHO 1434 · HAPPY POHELA BOISHAKH",
    footerTextBn: "🌺 শুভ নববর্ষ ১৪৩৪ · পহেলা বৈশাখের প্রাণঢালা শুভেচ্ছা",
    footerAccentDark: "text-red-300",
    footerAccentLight: "text-red-800",
  },

  eid: {
    id: "eid",
    name: "Eid Mubarak",
    labelBn: "ঈদ মোবারক (ঈদুল ফিতর / ঈদুল আজহা)",
    emoji: "🌙",
    descriptionBn: "পান্না-সবুজ ও রাজকীয় সোনালি ট্রিম, চাঁদ-তারা লণ্ঠন এবং কোমল সোনালি নক্ষত্র গ্লো।",
    scheduleHint: "Manual (Moon Sighting)",
    swatches: ["#047857", "#fbbf24", "#fef3c7"],
    canvasEffect: "eid_stars",
    particleColors: ["#fde047", "#fbbf24", "#34d399", "#fef3c7", "#ffffff"],
    sideDecor: "eid_lanterns",
    neonGlowLeft: "rgba(52, 211, 153, 0.78)",
    neonGlowRight: "rgba(251, 191, 36, 0.80)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(52,211,153,0.65), rgba(251,191,36,0.68), transparent)",
    topTrimGradient: "linear-gradient(90deg, #047857 0%, #fbbf24 35%, #fef08a 50%, #fbbf24 65%, #047857 100%)",
    navRadialDark:
      "radial-gradient(ellipse 38% 120% at 18% 50%, rgba(16,185,129,0.18), transparent 72%), radial-gradient(ellipse 38% 120% at 82% 50%, rgba(251,191,36,0.16), transparent 72%)",
    navRadialLight:
      "radial-gradient(ellipse 38% 120% at 18% 50%, rgba(5,150,105,0.14), transparent 72%), radial-gradient(ellipse 38% 120% at 82% 50%, rgba(217,119,6,0.14), transparent 72%)",
    watermarkText: "✦ EID MUBARAK · ঈদ মোবারক · FCL ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(253,224,71,0.20) 0%, rgba(52,211,153,0.18) 50%, rgba(253,224,71,0.20) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(180,83,9,0.15) 0%, rgba(4,120,87,0.15) 50%, rgba(180,83,9,0.15) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #fde047 0 6px, transparent 6px 20px, #34d399 20px 26px, transparent 26px 40px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #d97706 0 6px, transparent 6px 20px, #059669 20px 26px, transparent 26px 40px)",
    brandSubtext: "🌙 Eid Mubarak · FCL Digital Arena",
    buntingFlags: [
      { char: "☪", bg: "linear-gradient(180deg, #065f46, #10b981)", fg: "#fef08a" },
      { char: "E", bg: "linear-gradient(180deg, #b45309, #fbbf24)", fg: "#09101f" },
      { char: "I", bg: "linear-gradient(180deg, #047857, #34d399)", fg: "#04121f" },
      { char: "D", bg: "linear-gradient(180deg, #b45309, #fde047)", fg: "#09101f" },
      { char: "✦", bg: "linear-gradient(180deg, #065f46, #10b981)", fg: "#fef08a" },
    ],
    leftFlag: {
      icon: "🌙",
      lines: ["EID", "MUBARAK"],
      bg: "linear-gradient(180deg, #064e3b 0%, #047857 62%, #d97706 100%)",
      fg: "#fef3c7",
      shadow: "0 10px 26px rgba(4,120,87,0.52)",
    },
    rightFlag: {
      icon: "✨",
      lines: ["ঈদ", "মোবারক"],
      bg: "linear-gradient(180deg, #92400e 0%, #d97706 58%, #fde047 100%)",
      fg: "#09101f",
      shadow: "0 10px 26px rgba(245,158,11,0.52)",
    },
    drawerWatermark: "EID",
    drawerTitle: "🌙 ঈদ মোবারক · Eid Mubarak",
    drawerSubtitle: "FCL পরিবারের সবার জীবনে বয়ে আসুক আনন্দ ও শান্তি!",
    drawerCardDark: "border-amber-400/50 bg-gradient-to-br from-[#062920]/95 via-[#0b3328]/95 to-[#241b09]/95 text-white",
    drawerCardLight: "border-emerald-500/50 bg-gradient-to-br from-emerald-50 via-white to-amber-50 text-slate-900",
    drawerAccentDark: "text-amber-300",
    drawerAccentLight: "text-emerald-800",
    homePillIcon: "🌙",
    homePillTitle: "ঈদ মোবারক · Eid Mubarak!",
    homePillSubtitle: "সকল FCL সদস্যকে জানাই পবিত্র ঈদের শুভেচ্ছা",
    homePillBorder: "border-amber-400/55",
    homePillBg: "from-[#062920]/95 via-[#0a3529]/95 to-[#231908]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-amber-400/40",
    footerStripBg: "from-emerald-600/15 via-amber-500/15 to-emerald-600/15",
    footerTextEn: "🌙 EID MUBARAK · WARM WISHES FROM FACEBOOK CRICKET LEAGUE",
    footerTextBn: "🌙 ঈদ মোবারক · ফেসবুক ক্রিকেট লিগের পক্ষ থেকে আন্তরিক শুভেচ্ছা",
    footerAccentDark: "text-amber-300",
    footerAccentLight: "text-emerald-800",
  },

  victory_16_dec: {
    id: "victory_16_dec",
    name: "16 December (Victory Day)",
    labelBn: "১৬ই ডিসেম্বর · মহান বিজয় দিবস",
    emoji: "🇧🇩",
    descriptionBn: "লাল-সবুজ-সোনালি বিজয় উৎসবের ট্রিম, বিজয় পতাকা, আতশবাজি ও শুভেচ্ছা বার্তা।",
    scheduleHint: "Auto: Dec 16",
    swatches: ["#006a4e", "#dc2626", "#facc15"],
    canvasEffect: "fireworks",
    particleColors: ["#006a4e", "#10b981", "#f42a41", "#facc15", "#ffffff"],
    sideDecor: "bd_flags",
    neonGlowLeft: "rgba(16, 185, 129, 0.80)",
    neonGlowRight: "rgba(244, 42, 65, 0.80)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(16,185,129,0.68), rgba(244,42,65,0.65), transparent)",
    topTrimGradient: "linear-gradient(90deg, #006a4e 0%, #f42a41 35%, #facc15 50%, #f42a41 65%, #006a4e 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(0,106,78,0.22), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(244,42,65,0.16), transparent 72%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 18% 50%, rgba(0,106,78,0.14), transparent 72%), radial-gradient(ellipse 35% 120% at 82% 50%, rgba(244,42,65,0.11), transparent 72%)",
    watermarkText: "✦ ১৬ই ডিসেম্বর · মহান বিজয় দিবস ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(52,211,153,0.18) 0%, rgba(244,42,65,0.22) 50%, rgba(250,204,21,0.18) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(0,106,78,0.15) 0%, rgba(220,38,38,0.15) 50%, rgba(180,83,9,0.14) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #10b981 0 7px, transparent 7px 19px, #f42a41 19px 26px, transparent 26px 38px, #facc15 38px 45px, transparent 45px 57px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #006a4e 0 7px, transparent 7px 19px, #dc2626 19px 26px, transparent 26px 38px)",
    brandSubtext: "🇧🇩 মহান বিজয় দিবস · ১৬ই ডিসেম্বর",
    buntingFlags: [
      { char: "১", bg: "linear-gradient(180deg, #006a4e, #10b981)", fg: "#ffffff" },
      { char: "৬", bg: "linear-gradient(180deg, #dc2626, #f42a41)", fg: "#ffffff" },
      { char: "বি", bg: "linear-gradient(180deg, #d97706, #facc15)", fg: "#09101f" },
      { char: "জ", bg: "linear-gradient(180deg, #006a4e, #10b981)", fg: "#ffffff" },
      { char: "য়", bg: "linear-gradient(180deg, #dc2626, #f42a41)", fg: "#ffffff" },
    ],
    leftFlag: {
      icon: "🇧🇩",
      lines: ["১৬ই", "ডিসেম্বর"],
      bg: "linear-gradient(180deg, #00573f 0%, #006a4e 62%, #f42a41 100%)",
      fg: "#ffffff",
      shadow: "0 10px 26px rgba(0,106,78,0.52)",
    },
    rightFlag: {
      icon: "🏆",
      lines: ["বিজয়", "দিবস"],
      bg: "linear-gradient(180deg, #b91c1c 0%, #f42a41 60%, #facc15 100%)",
      fg: "#ffffff",
      shadow: "0 10px 26px rgba(244,42,65,0.52)",
    },
    drawerWatermark: "বিজয়",
    drawerTitle: "🇧🇩 মহান বিজয় দিবস · ১৬ই ডিসেম্বর",
    drawerSubtitle: "লাল-সবুজের বিজয়ে গর্বিত FCL পরিবার!",
    drawerCardDark: "border-emerald-500/45 bg-gradient-to-br from-[#06241b]/95 via-[#1d0e15]/95 to-[#211b08]/95 text-white",
    drawerCardLight: "border-emerald-600/50 bg-gradient-to-br from-emerald-50 via-white to-rose-50 text-slate-900",
    drawerAccentDark: "text-emerald-300",
    drawerAccentLight: "text-emerald-800",
    homePillIcon: "🇧🇩",
    homePillTitle: "মহান বিজয় দিবস · ১৬ই ডিসেম্বর",
    homePillSubtitle: "সকল বীর শহীদদের প্রতি বিনম্র শ্রদ্ধা",
    homePillBorder: "border-emerald-400/55",
    homePillBg: "from-[#06241b]/95 via-[#0b2e23]/95 to-[#260e16]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-emerald-500/40",
    footerStripBg: "from-emerald-600/15 via-rose-600/12 to-amber-500/12",
    footerTextEn: "🇧🇩 HAPPY VICTORY DAY · 16 DECEMBER BANGLADESH",
    footerTextBn: "🇧🇩 মহান বিজয় দিবস · ১৬ই ডিসেম্বর — গর্বের লাল-সবুজ",
    footerAccentDark: "text-emerald-300",
    footerAccentLight: "text-emerald-800",
  },

  fcl_special: {
    id: "fcl_special",
    name: "Tournament / Series Mode",
    labelBn: "🏆 টুর্নামেন্ট / সিরিজ মোড (সম্পূর্ণ কাস্টমাইজেবল)",
    emoji: "🏆",
    descriptionBn: "যেকোনো চলমান টুর্নামেন্ট বা সিরিজের নাম, ফ্ল্যাগের লেখা, কালার ও ছোট ছবি নিজের মতো সেট করুন!",
    scheduleHint: "100% Custom Tournament",
    swatches: ["#06b6d4", "#facc15", "#6366f1"],
    canvasEffect: "arena_sparks",
    particleColors: ["#38bdf8", "#facc15", "#818cf8", "#34d399", "#ffffff"],
    sideDecor: "trophy_pennants",
    neonGlowLeft: "rgba(250, 204, 21, 0.78)",
    neonGlowRight: "rgba(56, 189, 248, 0.78)",
    neonEdgeGrad: "linear-gradient(180deg, transparent, rgba(56,189,248,0.65), rgba(250,204,21,0.55), transparent)",
    topTrimGradient: "linear-gradient(90deg, #06b6d4 0%, #3b82f6 32%, #facc15 50%, #8b5cf6 70%, #06b6d4 100%)",
    navRadialDark:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(6,182,212,0.18), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(250,204,21,0.15), transparent 70%)",
    navRadialLight:
      "radial-gradient(ellipse 35% 120% at 15% 50%, rgba(2,132,199,0.13), transparent 70%), radial-gradient(ellipse 35% 120% at 85% 50%, rgba(217,119,6,0.13), transparent 70%)",
    watermarkText: "✦ FCL CHAMPIONSHIP ARENA · MATCHDAY SPECIAL ✦",
    watermarkGradientDark:
      "linear-gradient(90deg, rgba(56,189,248,0.18) 0%, rgba(250,204,21,0.22) 50%, rgba(129,140,248,0.18) 100%)",
    watermarkGradientLight:
      "linear-gradient(90deg, rgba(2,132,199,0.13) 0%, rgba(180,83,9,0.14) 50%, rgba(79,70,229,0.13) 100%)",
    fairyLightDark:
      "repeating-linear-gradient(90deg, #38bdf8 0 8px, transparent 8px 20px, #facc15 20px 28px, transparent 28px 40px)",
    fairyLightLight:
      "repeating-linear-gradient(90deg, #0284c7 0 8px, transparent 8px 20px, #d97706 20px 28px, transparent 28px 40px)",
    brandSubtext: "🏆 FCL Championship Matchday · Live Arena",
    buntingFlags: [
      { char: "★", bg: "linear-gradient(180deg, #d97706, #facc15)", fg: "#09101f" },
      { char: "F", bg: "linear-gradient(180deg, #0284c7, #38bdf8)", fg: "#04121f" },
      { char: "C", bg: "linear-gradient(180deg, #4f46e5, #818cf8)", fg: "#ffffff" },
      { char: "L", bg: "linear-gradient(180deg, #0284c7, #38bdf8)", fg: "#04121f" },
      { char: "★", bg: "linear-gradient(180deg, #d97706, #facc15)", fg: "#09101f" },
    ],
    leftFlag: {
      icon: "🏆",
      lines: ["FCL", "FINAL"],
      bg: "linear-gradient(180deg, #b45309 0%, #f59e0b 50%, #fde047 100%)",
      fg: "#09101f",
      shadow: "0 10px 26px rgba(245,158,11,0.52)",
    },
    rightFlag: {
      icon: "⚡",
      lines: ["MATCH", "DAY", "LIVE"],
      bg: "linear-gradient(180deg, #0369a1 0%, #06b6d4 55%, #38bdf8 100%)",
      fg: "#04121f",
      shadow: "0 10px 26px rgba(6,182,212,0.52)",
    },
    drawerWatermark: "CUP",
    drawerTitle: "🏆 FCL Championship Special",
    drawerSubtitle: "হাই-ভোল্টেজ ম্যাচডে ভাইব — মাঠ কাঁপানোর সময়!",
    drawerCardDark: "border-cyan-400/50 bg-gradient-to-br from-[#071a36]/95 via-[#13183d]/95 to-[#1f1a0c]/95 text-white",
    drawerCardLight: "border-sky-400/60 bg-gradient-to-br from-sky-50 via-white to-amber-50 text-slate-900",
    drawerAccentDark: "text-cyan-300",
    drawerAccentLight: "text-blue-700",
    homePillIcon: "🏆",
    homePillTitle: "FCL Championship Special!",
    homePillSubtitle: "ম্যাচডে ও ফাইনাল অ্যারেনা মোড চালু আছে",
    homePillBorder: "border-cyan-400/55",
    homePillBg: "from-[#071a36]/95 via-[#102048]/95 to-[#1d180a]/95",
    homePillTitleColor: "text-amber-300",
    footerStripBorder: "border-cyan-400/40",
    footerStripBg: "from-cyan-500/15 via-blue-500/12 to-amber-500/15",
    footerTextEn: "🏆 FCL CHAMPIONSHIP SPECIAL · ONE GAME, ONE COMMUNITY",
    footerTextBn: "🏆 FCL চ্যাম্পিয়নশিপ স্পেশাল · উত্তেজনাপূর্ণ ম্যাচডে অ্যারেনা",
    footerAccentDark: "text-cyan-300",
    footerAccentLight: "text-blue-800",
    showcaseImages: [],
  },
};

export const SITE_THEME_LIST: SiteThemeDef[] = VALID_THEME_IDS.map((id) => SITE_THEMES[id]);

/** Convert comma, pipe, slash, or newline-separated flag text into 1..3 clean lines */
export function parseFlagLines(raw: string, fallback: string[]): string[] {
  const cleaned = (raw || "").trim();
  if (!cleaned) return fallback;
  const parts = cleaned
    .split(/[,|/\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 0) return parts.slice(0, 3);
  return cleaned.split(/\s+/).filter(Boolean).slice(0, 3);
}

/** Convert short bunting string into up to 7 individual bunting flags */
export function buildBuntingFlags(
  raw: string,
  palette: { bg: string; fg: string }[]
): { char: string; bg: string; fg: string }[] {
  const trimmed = (raw || "").trim();
  if (!trimmed) return [];
  // Support comma-separated Bengali syllables (e.g. "বি,জ,য়,কা,প") OR single characters ("FCLCUP")
  const tokens = trimmed.includes(",")
    ? trimmed.split(",").map((t) => t.trim()).filter(Boolean)
    : Array.from(trimmed.replace(/\s+/g, ""));
  return tokens.slice(0, 7).map((ch, idx) => {
    const p = palette[idx % palette.length];
    return { char: ch, bg: p.bg, fg: p.fg };
  });
}

/** Normalize external or Google Drive image URLs cleanly for Tournament badges */
export function normalizeShowcaseImageUrl(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") || trimmed.startsWith("data:image/")) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.hostname === "drive.google.com") {
        const id = u.searchParams.get("id") || u.pathname.match(/\/d\/([-\w]+)/)?.[1];
        if (id) return `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w240`;
      }
    } catch {
      /* keep raw */
    }
    return trimmed;
  }
  return `/players/${trimmed.split("/").map(encodeURIComponent).join("/")}`;
}

export function resolveScheduledThemeBst(now: Date = new Date()): SiteThemeId {
  const bst = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const month = bst.getUTCMonth() + 1;
  const day = bst.getUTCDate();

  if (month === 1 && day >= 1 && day <= 7) return "new_year_2027";
  if (month === 2 && day === 21) return "ekushey_feb";
  if (month === 3 && day === 26) return "independence_26_mar";
  if (month === 4 && day === 14) return "pohela_boishakh";
  if (month === 12 && day === 16) return "victory_16_dec";
  return "none";
}

export function resolveEffectiveThemeId(
  cfg: Pick<SiteConfig, "activeTheme" | "autoSchedule">,
  now: Date = new Date()
): SiteThemeId {
  if (cfg.activeTheme && cfg.activeTheme !== "none" && isValidThemeId(cfg.activeTheme)) {
    return cfg.activeTheme;
  }
  if (cfg.autoSchedule) {
    return resolveScheduledThemeBst(now);
  }
  return "none";
}

/**
 * Resolves the final ready-to-render SiteThemeDef by applying:
 * 1. Full Tournament / Series customization when effective theme is "fcl_special"
 * 2. Custom bottom-corner message (Title & Text) override for ANY active theme
 */
export function resolveRenderedTheme(
  cfg: SiteConfig,
  now: Date = new Date()
): { themeId: SiteThemeId; theme: SiteThemeDef; hasCustomMessage: boolean } {
  const themeId = resolveEffectiveThemeId(cfg, now);
  const base = SITE_THEMES[themeId];
  if (themeId === "none") {
    return { themeId, theme: base, hasCustomMessage: false };
  }

  let merged: SiteThemeDef = { ...base };

  // Apply 100% Custom Tournament / Series Config when fcl_special is active
  if (themeId === "fcl_special") {
    const tc = cfg.tournament || DEFAULT_TOURNAMENT_CONFIG;
    const preset = TOURNAMENT_PRESETS[tc.preset] || TOURNAMENT_PRESETS.championship_cyan;
    const tTitle = (tc.title || "").trim() || DEFAULT_TOURNAMENT_CONFIG.title;
    const tSub = (tc.subtitle || "").trim() || DEFAULT_TOURNAMENT_CONFIG.subtitle;
    const leftLines = parseFlagLines(tc.leftFlagText, ["FCL", "CUP"]);
    const rightLines = parseFlagLines(tc.rightFlagText, ["LIVE", "SERIES"]);
    const buntFlags = buildBuntingFlags(
      tc.buntingText?.trim() ? tc.buntingText : "★FCL★",
      preset.buntingPalette
    );
    const images = (Array.isArray(tc.images) ? tc.images : [])
      .map(normalizeShowcaseImageUrl)
      .filter(Boolean)
      .slice(0, 3);

    merged = {
      ...merged,
      name: tTitle,
      swatches: preset.swatches,
      particleColors: preset.particleColors,
      neonGlowLeft: preset.neonGlowLeft,
      neonGlowRight: preset.neonGlowRight,
      neonEdgeGrad: preset.neonEdgeGrad,
      topTrimGradient: preset.topTrimGradient,
      navRadialDark: preset.navRadialDark,
      navRadialLight: preset.navRadialLight,
      watermarkText: `✦ ${tTitle.toUpperCase()} · LIVE ARENA ✦`,
      watermarkGradientDark: preset.watermarkGradientDark,
      watermarkGradientLight: preset.watermarkGradientLight,
      fairyLightDark: preset.fairyLightDark,
      fairyLightLight: preset.fairyLightLight,
      brandSubtext: `🏆 ${tTitle} · Live Arena`,
      buntingFlags: buntFlags,
      leftFlag: {
        icon: "🏆",
        lines: leftLines,
        bg: preset.leftFlagBg,
        fg: preset.leftFlagFg,
        shadow: `0 10px 26px ${preset.neonGlowLeft}`,
      },
      rightFlag: {
        icon: "⚡",
        lines: rightLines,
        bg: preset.rightFlagBg,
        fg: preset.rightFlagFg,
        shadow: `0 10px 26px ${preset.neonGlowRight}`,
      },
      drawerWatermark: leftLines[0] || "CUP",
      drawerTitle: `🏆 ${tTitle}`,
      drawerSubtitle: tSub,
      drawerCardDark: preset.drawerCardDark,
      drawerCardLight: preset.drawerCardLight,
      drawerAccentDark: preset.drawerAccentDark,
      drawerAccentLight: preset.drawerAccentLight,
      homePillIcon: "🏆",
      homePillTitle: tTitle,
      homePillSubtitle: tSub,
      homePillBorder: preset.homePillBorder,
      homePillBg: preset.homePillBg,
      homePillTitleColor: preset.homePillTitleColor,
      footerStripBorder: preset.footerStripBorder,
      footerStripBg: preset.footerStripBg,
      footerTextEn: `🏆 ${tTitle.toUpperCase()} · ${tSub}`,
      footerTextBn: `🏆 ${tTitle} · ${tSub}`,
      footerAccentDark: preset.footerAccentDark,
      footerAccentLight: preset.footerAccentLight,
      showcaseImages: images,
    };
  }

  // Apply optional Custom Bottom-Corner Message Override (works for EVERY event!)
  const customTitle = (cfg.customMessageTitle || "").trim();
  const customText = (cfg.customMessageText || "").trim();
  const hasCustomMessage = Boolean(customTitle || customText);

  if (customTitle) {
    merged = { ...merged, homePillTitle: customTitle };
  }
  if (customText) {
    merged = { ...merged, homePillSubtitle: customText };
  }

  return { themeId, theme: merged, hasCustomMessage };
}

export function defaultSiteConfig(): SiteConfig {
  const envDefault = process.env.NEXT_PUBLIC_NEW_YEAR_2027;
  const nyOn = envDefault !== undefined ? envDefault.toLowerCase() !== "false" : true;
  return {
    activeTheme: nyOn ? "new_year_2027" : "none",
    autoSchedule: true,
    calendarGiftEnabled: nyOn,
    customMessageTitle: "",
    customMessageText: "",
    tournament: { ...DEFAULT_TOURNAMENT_CONFIG },
    newYear2027: nyOn,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeSiteConfig(
  raw: unknown,
  fallback: SiteConfig = defaultSiteConfig()
): SiteConfig {
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;

  let activeTheme: SiteThemeId = fallback.activeTheme;
  if (isValidThemeId(obj.activeTheme)) {
    activeTheme = obj.activeTheme;
  } else if (typeof obj.newYear2027 === "boolean") {
    activeTheme = obj.newYear2027 ? "new_year_2027" : "none";
  }

  const autoSchedule =
    typeof obj.autoSchedule === "boolean" ? obj.autoSchedule : fallback.autoSchedule;

  const calendarGiftEnabled =
    typeof obj.calendarGiftEnabled === "boolean"
      ? obj.calendarGiftEnabled
      : typeof obj.newYear2027 === "boolean"
      ? obj.newYear2027
      : fallback.calendarGiftEnabled;

  const customMessageTitle =
    typeof obj.customMessageTitle === "string"
      ? obj.customMessageTitle.slice(0, 100)
      : fallback.customMessageTitle;

  const customMessageText =
    typeof obj.customMessageText === "string"
      ? obj.customMessageText.slice(0, 200)
      : fallback.customMessageText;

  const rawTour =
    obj.tournament && typeof obj.tournament === "object"
      ? (obj.tournament as Record<string, unknown>)
      : {};
  const fbTour = fallback.tournament || DEFAULT_TOURNAMENT_CONFIG;
  const rawImages = Array.isArray(rawTour.images)
    ? rawTour.images.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 3)
    : fbTour.images;

  const tournament: TournamentCustomConfig = {
    title: typeof rawTour.title === "string" ? rawTour.title.slice(0, 80) : fbTour.title,
    subtitle: typeof rawTour.subtitle === "string" ? rawTour.subtitle.slice(0, 140) : fbTour.subtitle,
    leftFlagText:
      typeof rawTour.leftFlagText === "string" ? rawTour.leftFlagText.slice(0, 40) : fbTour.leftFlagText,
    rightFlagText:
      typeof rawTour.rightFlagText === "string" ? rawTour.rightFlagText.slice(0, 40) : fbTour.rightFlagText,
    buntingText:
      typeof rawTour.buntingText === "string" ? rawTour.buntingText.slice(0, 28) : fbTour.buntingText,
    preset: isValidTournamentPreset(rawTour.preset) ? rawTour.preset : fbTour.preset,
    images: rawImages,
  };

  const updatedAt =
    typeof obj.updatedAt === "string" && obj.updatedAt.trim()
      ? obj.updatedAt
      : new Date().toISOString();

  return {
    activeTheme,
    autoSchedule,
    calendarGiftEnabled,
    customMessageTitle,
    customMessageText,
    tournament,
    newYear2027: activeTheme === "new_year_2027",
    updatedAt,
  };
}
