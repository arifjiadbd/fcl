"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useId,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";

/* =========================================================
   FCL OFFICIAL PLAYING REGULATIONS — DUAL ERA RULEBOOK
   1. Digital System (FCL Online App · Sep 2026 – Present)
   2. Analog System  (Heritage Rules · Feb 2013 – Aug 2026)
   Bengali / English • Dark / Light • Low-Scroll Interactive UI
   ========================================================= */

type Lang = "bn" | "en";
type L = { bn: string; en: string };
type SystemEra = "digital" | "analog";
type EntryView = "gate" | "fresher" | "full";
const ENTRY_SESSION_KEY = "fcl_rules_entry_view_v1";
const FRESHER_DONE_KEY = "fcl_rules_fresher_done_v1";
type EntrySource = "gate" | "fresher" | "veteran";

type DigitalTabId =
  | "d-overview"
  | "d-howto"
  | "d-modes"
  | "d-formats"
  | "d-ranking"
  | "d-profile"
  | "d-auction";

type AnalogTabId =
  | "basic"
  | "formats"
  | "single"
  | "team"
  | "power"
  | "test"
  | "challenge";

type Rule = {
  title: L;
  description: L;
};

const text = (bn: string, en: string): L => ({ bn, en });

/* =========================================================
   CHAPTER DEFINITIONS — DIGITAL & ANALOG
   ========================================================= */

const DIGITAL_CHAPTERS: {
  id: DigitalTabId;
  number: string;
  icon: string;
  title: L;
  short: L;
  description: L;
}[] = [
  {
    id: "d-overview",
    number: "01",
    icon: "⚡",
    title: text("ডিজিটাল প্ল্যাটফর্ম ও মূল নিয়ম", "Platform & Core Rules"),
    short: text("মূল নিয়ম", "Core Rules"),
    description: text(
      "FCL Online (playfcl.online) পরিচিতি, ডিজিট ক্রিকেট ও লাইভ ডেমো",
      "FCL Online (playfcl.online) overview, Digit Cricket & live demo"
    ),
  },
  {
    id: "d-howto",
    number: "02",
    icon: "🏏",
    title: text("ধাপে ধাপে খেলা", "Step-by-Step Play"),
    short: text("খেলার ধাপ", "How to Play"),
    description: text(
      "টস, ব্যাটিং, বোলিং, লাইভ কমেন্ট্রি, স্কোরকার্ড ও রেজাল্ট",
      "Coin toss, batting, bowling, live commentary, scorecard & result"
    ),
  },
  {
    id: "d-modes",
    number: "03",
    icon: "🎮",
    title: text("খেলার মোড ও এরিনা", "Arena & Game Modes"),
    short: text("মোডসমূহ", "Game Modes"),
    description: text(
      "Play Online, Autobot, Team Match, Tournament, Test ও AucFCL Draft",
      "Play Online, Autobot, Team Match, Tournaments, Test & AucFCL Draft"
    ),
  },
  {
    id: "d-formats",
    number: "04",
    icon: "🏆",
    title: text("ফরম্যাট ও প্রতিযোগিতা", "Formats & Competitions"),
    short: text("ফরম্যাট", "Formats"),
    description: text(
      "T20 থেকে ODI Dhamaka ও বহুদিনের টেস্ট, সিরিজ ও টুর্নামেন্ট কাঠামো",
      "T20 to ODI Dhamaka, multi-day Test, series & tournament structures"
    ),
  },
  {
    id: "d-ranking",
    number: "05",
    icon: "📊",
    title: text("পয়েন্ট ও র‍্যাঙ্কিং", "Points & Rankings"),
    short: text("র‍্যাঙ্কিং", "Rankings"),
    description: text(
      "Monthly Bot Ranking পয়েন্ট সিস্টেম ও Official/Unofficial লিডারবোর্ড",
      "Monthly Bot Ranking point rules & Official/Unofficial leaderboards"
    ),
  },
  {
    id: "d-profile",
    number: "06",
    icon: "👤",
    title: text("প্রোফাইল ও ক্যারিয়ার", "Profile & Career Stats"),
    short: text("প্রোফাইল", "Profile"),
    description: text(
      "অটো-আপডেটেড ক্যারিয়ার রেকর্ড, মাইলস্টোন, টুর্নামেন্ট ও বট স্ট্যাটস",
      "Auto-updated career records, milestones, tournaments & bot stats"
    ),
  },
  {
    id: "d-auction",
    number: "07",
    icon: "🔨",
    title: text("অকশন রুলস (AucFCL Draft)", "Auction Rules (AucFCL Draft)"),
    short: text("অকশন", "Auction"),
    description: text(
      "বেসিক লাইভ অকশন ও স্কোয়াড নিলামের ১৫টি নিয়ম (টুর্নামেন্ট অনুযায়ী পরিবর্তনশীল)",
      "15 basic live auction & squad drafting rules (adjustable per tournament)"
    ),
  },
];

const ANALOG_CHAPTERS: {
  id: AnalogTabId;
  number: string;
  icon: string;
  title: L;
  short: L;
  description: L;
}[] = [
  {
    id: "basic",
    number: "01",
    icon: "📘",
    title: text("খেলার মূলনীতি", "Fundamentals of Play"),
    short: text("মূলনীতি", "Fundamentals"),
    description: text(
      "অ্যানালগ যুগে FCL ক্রিকেট পরিচালনার মৌলিক পদ্ধতি",
      "The fundamental principles of analog FCL cricket"
    ),
  },
  {
    id: "formats",
    number: "02",
    icon: "📋",
    title: text("ম্যাচ ফরম্যাট", "Match Formats"),
    short: text("ফরম্যাট", "Formats"),
    description: text(
      "অফিশিয়াল ও আনঅফিশিয়াল ম্যাচের ওভার ও উইকেট কাঠামো",
      "Official and unofficial match over & wicket structures"
    ),
  },
  {
    id: "single",
    number: "03",
    icon: "⚔️",
    title: text("সিঙ্গেল ম্যাচ", "Individual Matches"),
    short: text("সিঙ্গেল", "Individual"),
    description: text(
      "দুই খেলোয়াড়ের মধ্যকার ২ ওভারের ম্যাচের নিয়মাবলি",
      "Regulations governing two-player individual matches"
    ),
  },
  {
    id: "team",
    number: "04",
    icon: "👥",
    title: text("দলগত ম্যাচ", "Team Competition"),
    short: text("দলগত", "Team"),
    description: text(
      "দল, অধিনায়ক ও লাইনআপ পরিচালনার নিয়ম",
      "Team composition, captains and lineup procedures"
    ),
  },
  {
    id: "power",
    number: "05",
    icon: "💥",
    title: text("পাওয়ার প্লে", "Power Play Regulations"),
    short: text("পাওয়ার প্লে", "Power Play"),
    description: text(
      "নরমাল ও সুপার পাওয়ার প্লের বিশেষ বিধান",
      "Special regulations for normal and super power plays"
    ),
  },
  {
    id: "test",
    number: "06",
    icon: "🛡️",
    title: text("টেস্ট ক্রিকেট", "Test Cricket"),
    short: text("টেস্ট", "Test Cricket"),
    description: text(
      "ইনিংস, জিরো রুল ও ৩ দিনের টেস্ট ম্যাচ পরিচালনা",
      "Innings, zero rules and 3-day Test match procedures"
    ),
  },
  {
    id: "challenge",
    number: "07",
    icon: "💵",
    title: text("চ্যালেঞ্জ ম্যাচ", "Challenge Matches"),
    short: text("চ্যালেঞ্জ", "Challenge"),
    description: text(
      "FCL ডলারভিত্তিক চ্যালেঞ্জ ম্যাচের বিধান",
      "Regulations for FCL Dollar challenge matches"
    ),
  },
];

/* =========================================================
   DIGITAL SYSTEM DATA (Verified from FCL Online App & Match Directory)
   ========================================================= */

const DIGITAL_DIGITS = [0, 1, 2, 3, 4, 6] as const;

const DIGITAL_STEPS: {
  step: string;
  icon: string;
  title: L;
  badge: L;
  points: L[];
}[] = [
  {
    step: "01",
    icon: "🪙",
    title: text("কয়েন টস (The Coin Toss)", "The Coin Toss"),
    badge: text("শুরু", "START"),
    points: [
      text(
        "ম্যাচ শুরুর আগে অ্যাপে অফিসিয়াল কয়েন টস হয়—একজন খেলোয়াড় Heads বা Tails কল করে কয়েন ফ্লিপ করে।",
        "Every match begins with an official in-app coin toss—one player calls Heads or Tails and flips."
      ),
      text(
        "টসে বিজয়ী খেলোয়াড় বা অধিনায়ক আগে ব্যাটিং (Bat First) অথবা বোলিং (Bowl First) বেছে নেয়।",
        "The toss winner chooses either Bat First or Bowl First."
      ),
    ],
  },
  {
    step: "02",
    icon: "🏏",
    title: text("ব্যাটিং — ডিজিট পিক করা", "Batting — Picking Digits"),
    badge: text("১ম ইনিংস", "INNINGS"),
    points: [
      text(
        "প্রতি ওভারের ৬টি বলের (B1–B6) জন্য একে একে 0, 1, 2, 3, 4, 6 থেকে ডিজিট বেছে নিতে হয় (5 নেই)।",
        "Pick one digit per ball (B1–B6) from 0, 1, 2, 3, 4, 6 (5 is not available)."
      ),
      text(
        "স্ক্রিনে লাইভ ইনিংস, ওভার, কারেন্ট স্কোর, চার (4's) ও ছয় (6's) এবং আগের ওভারের ডিজিট (Previously Batted) দেখা যায়।",
        "Live innings, over progress, current score, 4s/6s count, and Previously Batted digits stay visible."
      ),
      text(
        "ভুল ডিজিট চাপলে Back বাটনে শেষ পিকটি ফেরত নেওয়া যায়।",
        "Use the Back button to undo your last digit pick if selected by mistake."
      ),
    ],
  },
  {
    step: "03",
    icon: "🎯",
    title: text("বোলিং — উইকেটের জন্য ডিজিট পিক", "Bowling — Hunting Wickets"),
    badge: text("বোলিং", "BOWLING"),
    points: [
      text(
        "বোলিংয়ের সময়ও একইভাবে প্রতি বলে ডিজিট বাছাই করতে হয়—ব্যাটসম্যানের ডিজিটের সাথে মিলে গেলেই সরাসরি উইকেট!",
        "Pick digits ball-by-ball while bowling—matching the batter's digit takes an instant wicket!"
      ),
      text(
        "দ্বিতীয় ইনিংসে টার্গেট, জয়ের জন্য আর কত রান লাগবে (Need X runs) এবং Previously Bowled ডিজিট স্ক্রিনেই থাকে।",
        "During chases, the target, 'Need X runs', and Previously Bowled digits are shown on screen."
      ),
    ],
  },
  {
    step: "04",
    icon: "🎙️",
    title: text("লাইভ ধারাভাষ্য ও স্কোরকার্ড", "Live Commentary & Scorecard"),
    badge: text("লাইভ", "LIVE"),
    points: [
      text(
        "Live Comm Box-এ ধারাভাষ্যকারদের নামসহ বল-বাই-বল রিয়েলিস্টিক ধারাভাষ্য ও ওভার সামারি আসে (All Match / 1st / 2nd Innings)।",
        "Live Comm Box delivers ball-by-ball realistic commentary and over summaries (All / 1st / 2nd Innings)."
      ),
      text(
        "প্রতি ইনিংসে স্বয়ংক্রিয় স্কোরকার্ড তৈরি হয়—টস, ওভার অনুযায়ী স্কোর, ৪-৬, মোট রান ও টার্গেট; Copy Score বাটনে সহজেই শেয়ার করা যায়।",
        "Auto-generated scorecards include toss, over breakdown, 4s/6s, totals & target, with 1-tap Copy Score."
      ),
    ],
  },
  {
    step: "05",
    icon: "🏁",
    title: text("ম্যাচ শেষ, রেজাল্ট ও নোটিফিকেশন", "Match Finished & Turn Alerts"),
    badge: text("ফলাফল", "RESULT"),
    points: [
      text(
        "Match Finished স্ক্রিনে কে কত রানে বা উইকেটে জিতল, হাইলাইটস ধারাভাষ্য, পয়েন্ট আপডেট এবং Play New Match বাটন থাকে।",
        "Match Finished shows the winning margin, highlight commentary, point update, and Play New Match."
      ),
      text(
        'ম্যাচ শুরু হলে ও নিজের ব্যাটিং/বোলিংয়ের পালা এলে অ্যাপ নোটিফিকেশন পাঠায় ("Never miss your turn"), যা প্রোফাইল থেকে কাস্টমাইজ করা যায়।',
        'Smart alerts ("Never miss your turn") notify you when a match starts or your turn arrives, customizable in Profile.'
      ),
    ],
  },
];

const DIGITAL_MODES: {
  icon: string;
  name: L;
  tag: L;
  tone: "blue" | "cyan" | "amber" | "green" | "purple" | "rose";
  summary: L;
  bullets: L[];
}[] = [
  {
    icon: "🌐",
    name: text("Play Online (মাল্টিপ্লেয়ার)", "Play Online (Multiplayer)"),
    tag: text("রুম কোড ও লাইভ", "ROOM CODE & LIVE"),
    tone: "blue",
    summary: text(
      "রুম কোড দিয়ে সরাসরি 1v1, টিম ম্যাচ বা টুর্নামেন্ট তৈরি ও জয়েন করার মূল হাব।",
      "The central multiplayer hub to create or join 1v1, team matches, and tournaments via room code."
    ),
    bullets: [
      text(
        "Join Match/Tournament: কোড (যেমন 4433, FCL42, TRN-7K) দিয়ে সরাসরি জয়েন।",
        "Join via room code (e.g., 4433, FCL42, TRN-7K)."
      ),
      text(
        "Create a Match: নতুন রুম খুলে বন্ধু বা অ্যাক্টিভ প্লেয়ারদের ইনভাইট পাঠানো যায়।",
        "Create a room and invite friends or active online players."
      ),
      text(
        "Upcoming, Ongoing (Watch Live + কোড কপি + Test Day/Stumps) ও Recent Matches (MOM ও পুরো রেজাল্টসহ)।",
        "Browse Upcoming fixtures, Watch Live Ongoing matches (with Test Day/Stumps), and Recent results with MOM."
      ),
    ],
  },
  {
    icon: "🤖",
    name: text("Practice vs Autobot (Play Bot)", "Practice vs Autobot (Play Bot)"),
    tag: text("এআই প্র্যাকটিস", "AI PRACTICE"),
    tone: "cyan",
    summary: text(
      "বিশেষভাবে ট্রেইন করা Autobot-এর বিরুদ্ধে টস থেকে শেষ বল পর্যন্ত প্র্যাকটিস ম্যাচ।",
      "Practice full matches from coin toss to final ball against FCL's trained Autobot."
    ),
    bullets: [
      text(
        "নতুন খেলোয়াড়দের হাত পাকানো ও ডিজিট স্ট্র্যাটেজি শেখার সেরা মাধ্যম।",
        "Ideal for newcomers to sharpen timing and learn digit strategies."
      ),
      text(
        "বট ম্যাচের পারফরম্যান্সে আলাদা Monthly Bot Ranking পয়েন্ট ওঠে।",
        "Contributes directly to the dedicated Monthly Bot Ranking leaderboard."
      ),
    ],
  },
  {
    icon: "🏟️",
    name: text("Team Match (Team Game Arena)", "Team Match (Team Game Arena)"),
    tag: text("৫v৫ থেকে ১১v১১+", "5v5 TO 11v11+"),
    tone: "green",
    summary: text(
      "নিজের স্কোয়াড নিয়ে দল বনাম দল অফিসিয়াল সিরিজ অথবা সবার জন্য খোলা ফ্রেন্ডলি ম্যাচ।",
      "Squad vs Squad official FCL series or open friendly team battles."
    ),
    bullets: [
      text(
        "Official Admin Matches: অনুমোদিত FCL Special Series (T20, T20+, ODI, ODI+, ODI Dhamaka · Powerplay ও Super Powerplayসহ), হোস্ট নিরপেক্ষ রেফারি।",
        "Official Admin Matches: FCL Special Series (T20 to ODI Dhamaka with Powerplay & Super Powerplay), neutral host referee."
      ),
      text(
        "Un-Official Match (সবার জন্য খোলা): ৩ ওভার/৫ উইকেট বা ৪ ওভার/৬ উইকেট; হোস্ট নিজে খেলতেও পারে বা রেফারি হতে পারে।",
        "Un-Official Match (open to all): 3 Overs/5 Wickets or 4 Overs/6 Wickets; host can play or referee."
      ),
      text(
        "দলের আকার 5 vs 5, 6 vs 6 থেকে 11 vs 11 (স্কোয়াড 12 জন পর্যন্ত) হয়ে থাকে।",
        "Played from 5v5 and 6v6 up to 11v11 (squads of up to 12 players)."
      ),
    ],
  },
  {
    icon: "🏆",
    name: text("Solo & Team Tournaments", "Solo & Team Tournaments"),
    tag: text("লিগ ও নকআউট", "LEAGUE & KNOCKOUT"),
    tone: "amber",
    summary: text(
      "একক ও দলগত চ্যাম্পিয়নশিপ—Knockout, Round Robin ও গ্রুপ স্টেজ লিগসহ।",
      "Solo and team championships featuring Knockout, Round Robin, and Group Stage leagues."
    ),
    bullets: [
      text(
        "Official Tournaments: FCL অ্যাডমিনদের হোস্ট করা যাচাইকৃত টুর্নামেন্ট ও স্পেশাল সিরিজ।",
        "Official Tournaments: Admin-hosted verified tournaments & special series."
      ),
      text(
        "Unofficial Tournaments: বন্ধুদের নিয়ে নিজে ৪ বা ৮ খেলোয়াড়ের কাস্টম টুর্নামেন্ট তৈরি করা যায়।",
        "Unofficial Tournaments: Anyone can host custom 4-player or 8-player tournaments."
      ),
      text(
        "Tournaments & Series পেজে চলমান ও সমাপ্ত ইভেন্ট, ফরম্যাট, তারিখ, বিজয়ী ও রানার-আপ দেখা যায়।",
        "Tournaments & Series page tracks live/recent events with format, dates, winners & runners-up."
      ),
    ],
  },
  {
    icon: "🛡️",
    name: text("The Test (বহুদিনের ক্লাসিক)", "The Test (Multi-Day Classic)"),
    tag: text("মাল্টি-ডে টেস্ট", "MULTI-DAY"),
    tone: "rose",
    summary: text(
      "ধৈর্য ও কৌশলের চূড়ান্ত পরীক্ষা—বহুদিনের অফিসিয়াল ও আনঅফিসিয়াল টেস্ট ক্রিকেট।",
      "The ultimate multi-day test of patience and strategy in official and unofficial formats."
    ),
    bullets: [
      text(
        "Official Test Match (শুধু অ্যাডমিন): নিরপেক্ষ রেফারি লবি তৈরি করেন, দুই দল সাজান ও অধিনায়ক নিয়োগ দেন।",
        "Official Test (Admin only): Neutral referee sets up the lobby, squads, and captains."
      ),
      text(
        "Unofficial Test Match (সবার জন্য খোলা): ৩ দিনের খেলা, দিনে ৮, ১০ অথবা ১২ ওভার; লগইন করা যেকোনো সদস্য হোস্ট হতে পারে।",
        "Unofficial Test (open to all): 3-day match with 8, 10, or 12 overs/day; any logged-in member can host."
      ),
      text(
        "চলমান টেস্টে দিন অনুযায়ী অবস্থা (যেমন Stumps · Day 1) লাইভ দেখায়।",
        "Live Day & Stumps status (e.g., Stumps · Day 1) displayed throughout."
      ),
    ],
  },
  {
    icon: "🔨",
    name: text("AucFCL Draft ও Co-Op Mode", "AucFCL Draft & Co-Op Mode"),
    tag: text("নিলাম ও আগামী ফিচার", "AUCTION & MORE"),
    tone: "purple",
    summary: text(
      "স্কোয়াড গড়ার লাইভ নিলাম মোড এবং ভবিষ্যতের পার্টনার্স মোড।",
      "Live player auction mode to build your dream squad, plus upcoming partner play."
    ),
    bullets: [
      text(
        "AucFCL Draft (নিলাম): লাইভ বিড করে নিজের পছন্দের খেলোয়াড় নিয়ে স্কোয়াড তৈরি করার মোড।",
        "AucFCL Draft: Live bidding auction mode to assemble your squad."
      ),
      text(
        "Co-Op Mode (পার্টনার্স): আসছে শীঘ্রই (Coming Soon)—এখনো চালু হয়নি।",
        "Co-Op Mode (Partners): Coming Soon — not live yet."
      ),
      text(
        "হোম ব্যানারে সরাসরি FCL RULES ও DEVELOPER INFO বাটন এবং নিচে ৫-ট্যাব নেভিগেশন (Home, Play Bot, Online, Ranking, Profile)।",
        "Arena banner includes FCL RULES & DEVELOPER INFO, with a 5-tab bottom bar (Home, Play Bot, Online, Ranking, Profile)."
      ),
    ],
  },
];

const DIGITAL_FORMATS: {
  name: string;
  overs: L;
  category: L;
  note: L;
  accent?: boolean;
}[] = [
  {
    name: "T20",
    overs: text("৪ ওভার", "4 Overs"),
    category: text("অফিসিয়াল টিম", "Official Team"),
    note: text("দ্রুতগতির সংক্ষিপ্ত ফরম্যাট · Powerplayসহ", "Fast-paced short format · with Powerplay"),
  },
  {
    name: "T20+",
    overs: text("৫ ওভার", "5 Overs"),
    category: text("অফিসিয়াল সিরিজ", "Official Series"),
    note: text("FCL স্পেশাল সিরিজ ও কাপে জনপ্রিয়", "Popular in FCL Special Series & Cups"),
  },
  {
    name: "ODI",
    overs: text("৬ ওভার", "6 Overs"),
    category: text("অফিসিয়াল টিম", "Official Team"),
    note: text("ভারসাম্যপূর্ণ ওয়ানডে স্টাইল ম্যাচ", "Balanced one-day style team battle"),
  },
  {
    name: "ODI+",
    overs: text("৮ ওভার", "8 Overs"),
    category: text("অফিসিয়াল টিম", "Official Team"),
    note: text("বড় স্কোর ও গভীর কৌশলের ম্যাচ", "High-scoring tactical team contest"),
  },
  {
    name: "ODI Dhamaka",
    overs: text("১০ ওভার", "10 Overs"),
    category: text("এক্সটেন্ডেড অফিসিয়াল", "Extended Official"),
    note: text("বড় টুর্নামেন্টের ফ্ল্যাগশিপ ফরম্যাট · Powerplay ও Super Powerplayসহ", "Flagship extended format · Powerplay & Super Powerplay"),
    accent: true,
  },
  {
    name: "The Test",
    overs: text("বহুদিন (আনঅফিশিয়াল: ৩ দিন · ৮/১০/১২ ওভার/দিন)", "Multi-day (Unofficial: 3 Days · 8/10/12 Ov/Day)"),
    category: text("অফিসিয়াল ও আনঅফিশিয়াল", "Official & Unofficial"),
    note: text("বহুদিনের ক্লাসিক টেস্ট · লাইভ Day ও Stumps ট্র্যাকিং", "Multi-day classic Test · live Day & Stumps tracking"),
  },
  {
    name: "Un-Official Team",
    overs: text("৩ ওভার (৫ উইকেট) / ৪ ওভার (৬ উইকেট)", "3 Ov (5 Wkts) / 4 Ov (6 Wkts)"),
    category: text("সবার জন্য খোলা", "Open to All"),
    note: text("ফ্রেন্ডলি ও কাস্টম রুম ম্যাচ", "Friendly & open custom room matches"),
  },
];

const BOT_POINT_RULES: {
  label: L;
  value: string;
  tone: "green" | "red" | "cyan" | "amber";
}[] = [
  { label: text("ম্যাচ জিতলে", "Match Win"), value: "+30", tone: "green" },
  { label: text("ম্যাচ হারলে", "Match Loss"), value: "−30", tone: "red" },
  { label: text("ম্যাচ টাই হলে", "Match Tie"), value: "+20", tone: "cyan" },
  { label: text("হ্যাটট্রিক বোনাস", "Hat-Trick Bonus"), value: "+10", tone: "amber" },
  { label: text("ফিফটি (৫০) বোনাস", "Fifty (50) Bonus"), value: "+10", tone: "amber" },
];

const PROFILE_SECTIONS: {
  icon: string;
  title: L;
  badge: L;
  items: L[];
}[] = [
  {
    icon: "📈",
    title: text("Career & Match Records", "Career & Match Records"),
    badge: text("অটো-আপডেট", "AUTO-SYNC"),
    items: [
      text("মোট ম্যাচ খেলা, জয়ের হার (Win Ratio), মোট জয় / হার / টাই", "Matches played, Win Ratio, total Wins / Losses / Ties"),
      text("মোট রান, মোট উইকেট, মোট ছয় (6s) ও চার (4s)", "Total Runs, Wickets, Sixes (6s) & Fours (4s)"),
      text("ব্যাটিং গড় (Batting Avg) ও বোলিং গড় (Bowling Avg)", "Batting Average & Bowling Average"),
    ],
  },
  {
    icon: "🌟",
    title: text("Milestones & Records", "Milestones & Records"),
    badge: text("মাইলস্টোন", "MILESTONES"),
    items: [
      text("মোট হ্যাটট্রিক ও মোট ফিফটি (50's)", "Total Hat-Tricks & Total Fifties (50's)"),
      text("সর্বোচ্চ স্কোর (Highest Score) ও এক ওভারে সর্বোচ্চ রান (Highest Over)", "Highest Score & Highest Over runs"),
      text("সর্বকালের সেরা র‍্যাঙ্ক (Highest Rank) ও গত মাসের র‍্যাঙ্ক (Last Month Rank)", "All-time Highest Rank & Last Month Rank"),
    ],
  },
  {
    icon: "🏅",
    title: text("Tournaments Played", "Tournaments Played"),
    badge: text("নকআউট কাপ", "CUPS"),
    items: [
      text("Solo টুর্নামেন্টের Official ও Unofficial আলাদা ক্যারিয়ার রেকর্ড", "Separate Official & Unofficial Solo Tournament records"),
      text("কয়টি টুর্নামেন্ট খেলা, কয়বার Winner, Runner up ও Third", "Total Played, Winner, Runner-up & Third-place finishes"),
      text("নকআউট কাপ শেষ হওয়া মাত্রই পরিসংখ্যান নিজে থেকেই আপডেট হয়", "Updates automatically as soon as a knockout cup finishes"),
    ],
  },
  {
    icon: "🤖",
    title: text("Practice vs Autobot Stats", "Practice vs Autobot Stats"),
    badge: text("AI স্ট্যাটস", "AI STATS"),
    items: [
      text("বটের বিরুদ্ধে খেলার আলাদা ম্যাচ, Win Ratio ও জয়/হার/টাই", "Dedicated AI matches, Win Ratio & Win/Loss/Tie record"),
      text("হ্যাটট্রিক, ফিফটি, সর্বোচ্চ স্কোর ও সর্বোচ্চ ওভার", "Hat-tricks, Fifties, Highest Score & Highest Over"),
      text("সেরা র‍্যাঙ্ক ও গত মাসের র‍্যাঙ্ক—প্রতি AI ম্যাচের পর অটো আপডেট", "Best & Last Month Rank — auto-updated after every AI match"),
    ],
  },
];

const AUCTION_BASIC_RULES: {
  num: string;
  tag: L;
  text: L;
}[] = [
  {
    num: "01",
    tag: text("ওনার ও ক্যাটাগরি", "OWNER"),
    text: text(
      "প্রতিটি দলের একজন ওনার থাকবেন। ওনার নিজেই দলের প্রথম খেলোয়াড় এবং তিনি প্রতিটি ক্যাটাগরি থেকে একজন করে খেলোয়াড় কিনবেন।",
      "Every team has an owner. The owner is the team's first player and buys one player from each category."
    ),
  },
  {
    num: "02",
    tag: text("স্কোয়াড সাইজ", "SQUAD"),
    text: text(
      "ওনারসহ বেসিক স্কোয়াড সাইজ: T20-তে ৪ জন, T20+-এ ৫ জন, ODI-তে ৬ জন এবং ODI+-এ ৮ জন।",
      "Squad size with the owner: T20 4, T20+ 5, ODI 6, ODI+ 8."
    ),
  },
  {
    num: "03",
    tag: text("বাজেট / পার্স", "PURSE"),
    text: text(
      "অকশনের শুরুতে প্রতিটি দল সমান পার্স (বাজেট) নিয়ে শুরু করবে।",
      "Every team starts with the same purse."
    ),
  },
  {
    num: "04",
    tag: text("বেস প্রাইস", "BASE PRICE"),
    text: text(
      "একটি করে ক্যাটাগরি ধরে খেলোয়াড়দের নিলামে তোলা হয়। প্রতিটি খেলোয়াড়ের বিড তার ক্যাটাগরির বেস প্রাইস থেকে শুরু হয়।",
      "Players come up one category at a time. Each player opens at the category's base price."
    ),
  },
  {
    num: "05",
    tag: text("বিড টাইমার", "TIMER"),
    text: text(
      "নতুন খেলোয়াড় এলে ৬০ সেকেন্ডের টাইমার চালু হয় এবং প্রতিটি বিডের পর কমপক্ষে ৩০ সেকেন্ড সময় থাকে। অ্যাডমিন যেকোনো অকশনের জন্য উভয় সময় পরিবর্তন করতে পারেন।",
      "A new player gets a 60 s timer. After every bid at least 30 s are left. The admin can change both times for an auction."
    ),
  },
  {
    num: "06",
    tag: text("বিডার ও দর্শক", "ACCESS"),
    text: text(
      "শুধুমাত্র টিম ওনাররাই বিড করতে পারবেন। তবে প্রতিটি রেজিস্টার্ড খেলোয়াড় অকশনটি লাইভ দেখতে পারবেন।",
      "Only team owners can bid. Every registered player can watch live."
    ),
  },
  {
    num: "07",
    tag: text("বিড বৃদ্ধি", "INCREMENT"),
    text: text(
      "৫ কোটির নিচে প্রতি বিডে ১০ লাখ (10 L) করে এবং ৫ কোটি থেকে প্রতি বিডে ২০ লাখ (20 L) করে দাম বাড়ে। বিড বাটনেই পরবর্তী অ্যামাউন্ট দেখা যায়।",
      "Bids go up by 10 L below 5 Cr and by 20 L from 5 Cr. The bid button shows the next amount."
    ),
  },
  {
    num: "08",
    tag: text("বিড সীমাবদ্ধতা", "LIMIT"),
    text: text(
      "কোনো দলের হাতে ইতিমধ্যেই সর্বোচ্চ বিড থাকলে, অথবা যে ক্যাটাগরি থেকে দলটি আগেই একজন খেলোয়াড় কিনে নিয়েছে, সেখানে তারা আর বিড করতে পারবে না।",
      "A team can't bid while it already has the top bid, or in a category where it already has a player."
    ),
  },
  {
    num: "09",
    tag: text("সর্বোচ্চ বিড সীমা", "MAX BID"),
    text: text(
      "দলের বাকি যেসব ক্যাটাগরি এখনো পূরণ হয়নি, প্রতিটির বেস প্রাইসের সমান টাকা হাতে রেখে বিড করতে হবে। দলের সর্বোচ্চ বিড সীমা (Max Bid) বাটনেই দেখা যায়।",
      "A team must keep enough money for the base price of every category it still needs. Its max bid is shown on the bid button."
    ),
  },
  {
    num: "10",
    tag: text("পাস নিয়ম", "PASS"),
    text: text(
      "Pass চাপলে ওই রাউন্ড থেকে আপনার দল সরে যাবে। অন্য কোনো দলের বিড করার সুযোগ না থাকলে সর্বোচ্চ বিডার সাথে সাথেই জিতে যাবে; কেউ বিড না করলে সাধারণ কিউ নিয়ম প্রযোজ্য হবে।",
      "Pass withdraws your team for this round. When no other team can bid, the highest bid wins immediately. With no bids, the usual queue rules apply."
    ),
  },
  {
    num: "11",
    tag: text("টাইমার শেষ", "SOLD"),
    text: text(
      "টাইমার শূন্য হয়ে শেষ হলে সর্বোচ্চ বিড করা দলটি খেলোয়াড়টিকে জিতে নেবে।",
      "When the timer runs out, the top bid wins the player."
    ),
  },
  {
    num: "12",
    tag: text("আনসোল্ড কিউ", "UNSOLD"),
    text: text(
      "কেউ বিড না করলে খেলোয়াড়টি কিউ-এর শেষে চলে যাবে। দ্বিতীয়বারও কেউ বিড না করলে অকশন ম্যানেজার বেস প্রাইসে তাকে একটি দলে দিয়ে দেবেন।",
      "Nobody bids: the player goes to the end of the queue. Nobody bids again: the Auction Manager gives him to a team at base price."
    ),
  },
  {
    num: "13",
    tag: text("শেষ খেলোয়াড়", "AUTO-ASSIGN"),
    text: text(
      "কোনো ক্যাটাগরির সর্বশেষ খেলোয়াড় স্বয়ংক্রিয়ভাবে সেই শেষ দলটির কাছেই বেস প্রাইসে যাবে, যাদের ওই ক্যাটাগরিতে এখনো খেলোয়াড় বাকি আছে।",
      "The last player of a category goes to the last team that still needs one, at base price."
    ),
  },
  {
    num: "14",
    tag: text("সার্ভার টাইম", "SERVER"),
    text: text(
      "যে বিডটি সবার আগে সার্ভারে পৌঁছাবে, সেটিই গণ্য হবে।",
      "The bid that reaches the server first counts."
    ),
  },
  {
    num: "15",
    tag: text("ম্যানেজার কন্ট্রোল", "MANAGER"),
    text: text(
      "অকশন ম্যানেজার যেকোনো সময় অকশন Pause/Resume করতে বা কোনো খেলোয়াড় Skip করতে পারবেন। Pause থাকা অবস্থায় তিনি শেষ সেল Undo করতে বা অকশন শেষ করতে পারবেন।",
      "The Auction Manager can pause and resume or skip a player. While paused, the manager can undo the last sale or end the auction."
    ),
  },
];

/* =========================================================
   ANALOG HERITAGE RULEBOOK DATA (Preserved 100% faithfully from original)
   ========================================================= */

const BASIC_RULES: Rule[] = [
  {
    title: text("টস পরিচালনা", "Conducting the Toss"),
    description: text(
      "ম্যাচ শুরুর আগে আম্পায়ার ক্রিকেটবিষয়ক একটি প্রশ্ন করবেন। যে খেলোয়াড় প্রথমে সঠিক উত্তর দেবেন, তিনি টসে বিজয়ী হবেন এবং ব্যাটিং অথবা বোলিং বেছে নিতে পারবেন।",
      "Before the match begins, the umpire asks a cricket-related question. The first player to answer correctly wins the toss and may choose to bat or bowl."
    ),
  },
  {
    title: text("সংখ্যা জমা দেওয়া", "Submission of Numbers"),
    description: text(
      "ব্যাটার ও বোলার Facebook Messenger-এর মাধ্যমে আম্পায়ারের ইনবক্সে নিজেদের সংখ্যা পাঠাবেন। সাধারণ ম্যাচে অনুমোদিত সংখ্যা হলো ১, ২, ৩, ৪ ও ৬।",
      "The batter and bowler submit their numbers privately to the umpire through Facebook Messenger. The permitted numbers in a regular match are 1, 2, 3, 4 and 6."
    ),
  },
  {
    title: text("ওভার ও বল", "Overs and Deliveries"),
    description: text(
      "প্রতি ওভারে ৬টি বল থাকবে। একটি পূর্ণ ওভারের জন্য প্রত্যেক খেলোয়াড়কে ৬টি সংখ্যা জমা দিতে হবে। একই সংখ্যা একাধিকবার ব্যবহার করা যাবে।",
      "Each over consists of six deliveries. Players submit six numbers for a complete over, and any permitted number may be repeated."
    ),
  },
  {
    title: text("রান নির্ধারণ", "Awarding Runs"),
    description: text(
      "কোনো বলে ব্যাটার ও বোলারের সংখ্যা আলাদা হলে ব্যাটারের দেওয়া সংখ্যাটি রান হিসেবে গণনা করা হবে।",
      "When the batter's number differs from the bowler's number, the batter's submitted number is awarded as runs."
    ),
  },
  {
    title: text("আউট নির্ধারণ", "Dismissal"),
    description: text(
      "একই বলের ব্যাটিং ও বোলিং সংখ্যা মিলে গেলে ব্যাটার আউট হবেন। সেই বলে কোনো রান যোগ হবে না।",
      "A batter is dismissed when the batting and bowling numbers match on the same delivery. No runs are awarded for that ball."
    ),
  },
  {
    title: text("স্কোর ও ফলাফল", "Scoring and Result"),
    description: text(
      "আম্পায়ার প্রতি বলের ফলাফল যাচাই করে রান, উইকেট ও ওভার গণনা করবেন এবং ম্যাচ শেষে ফলাফল ঘোষণা করবেন।",
      "The umpire verifies each delivery, maintains the runs, wickets and overs, and declares the match result."
    ),
  },
];

const SINGLE_RULES: Rule[] = [
  {
    title: text("অংশগ্রহণকারী", "Participants"),
    description: text(
      "একটি সিঙ্গেল ম্যাচ পরিচালনার জন্য দুইজন খেলোয়াড় এবং একজন আম্পায়ার প্রয়োজন। ম্যাচটি ২ ওভার ও ৩ উইকেটের।",
      "An individual match requires two players and one umpire. The format consists of two overs and three wickets."
    ),
  },
  {
    title: text("টস ও ইনিংস", "Toss and Innings"),
    description: text(
      "টসে বিজয়ী খেলোয়াড় ব্যাটিং অথবা বোলিং বেছে নেবেন। প্রথম ইনিংস শেষে দ্বিতীয় খেলোয়াড় নির্ধারিত লক্ষ্য তাড়া করবেন।",
      "The toss winner chooses to bat or bowl. After the first innings, the second player attempts to chase the target."
    ),
  },
  {
    title: text("উইকেট ও সংখ্যা পরিবর্তন", "Wickets and Number Changes"),
    description: text(
      "সিঙ্গেল ম্যাচে আউট হওয়ার পর আগে জমা দেওয়া ব্যাটিং সংখ্যা পরিবর্তন করা যাবে না। একই ওভারে যতবার সংখ্যা মিলবে, প্রতিবার একটি করে উইকেট গণনা হবে।",
      "Previously submitted batting numbers cannot be changed after a dismissal. Every matching delivery counts as a separate wicket."
    ),
  },
];

const TEAM_RULES: Rule[] = [
  {
    title: text("দল গঠন", "Team Composition"),
    description: text(
      "ম্যাচে দুটি দল এবং একজন আম্পায়ার থাকবেন। প্রতিটি দলে একাধিক খেলোয়াড় এবং একজন নির্ধারিত অধিনায়ক থাকবেন।",
      "A team match involves two teams and an umpire. Each team consists of multiple players and a designated captain."
    ),
  },
  {
    title: text("টসের অধিকার", "Toss Eligibility"),
    description: text(
      "দলগত ম্যাচে আম্পায়ারের টস প্রশ্নের উত্তর দেওয়ার অধিকার শুধু দুই দলের অধিনায়কের থাকবে।",
      "Only the designated captains may answer the umpire's toss question."
    ),
  },
  {
    title: text("লাইনআপ জমা", "Lineup Submission"),
    description: text(
      "দুই দলের অধিনায়ক ম্যাচ শুরুর আগে নিজ নিজ ব্যাটিং ও বোলিং লাইনআপ জমা দেবেন।",
      "Both captains must submit their respective batting and bowling lineups before play begins."
    ),
  },
  {
    title: text("ব্যাটার আউট হলে", "Following a Dismissal"),
    description: text(
      "কোনো ব্যাটার আউট হলে পরবর্তী ব্যাটার শুধু ওই ওভারের অবশিষ্ট বলগুলোর জন্য সংখ্যা জমা দেবেন।",
      "When a batter is dismissed, the incoming batter submits numbers only for the remaining deliveries of that over."
    ),
  },
  {
    title: text("শেষ বলে আউট", "Dismissal on the Final Ball"),
    description: text(
      "ওভারের শেষ বলে উইকেট পড়লে পরবর্তী ওভার নির্ধারিত লাইনআপ অনুযায়ী নতুন ব্যাটার ও বোলার দিয়ে শুরু হবে।",
      "If a wicket falls on the last ball, the next over begins with the next eligible batter and bowler according to the submitted lineups."
    ),
  },
  {
    title: text("জমা দেওয়া সংখ্যা পরিবর্তন", "Changes to Submitted Numbers"),
    description: text(
      "বোলার একবার একটি ওভারের সংখ্যা জমা দিলে তা পরিবর্তন করতে পারবেন না। তবে নতুন ব্যাটার নিজের জন্য নতুন ব্যাটিং সংখ্যা জমা দিতে পারবেন।",
      "A bowler cannot modify a submitted over. An incoming batter, however, may submit a new set of batting numbers."
    ),
  },
];

const OFFICIAL_FORMATS = [
  { name: "T20", overs: 4, wickets: 6 },
  { name: "T20+", overs: 5, wickets: 7 },
  { name: "ODI", overs: 6, wickets: 8 },
  { name: "ODI+", overs: 8, wickets: 10 },
  { name: "ODI Dhamaka", overs: 10, wickets: 11 },
];

const UNOFFICIAL_FORMATS = [
  { name: text("সিঙ্গেল ম্যাচ", "Single Match"), overs: 2, wickets: 3 },
  { name: text("দলগত ম্যাচ", "Team Match"), overs: 3, wickets: 5 },
  { name: text("সিঙ্গেল টেস্ট", "Single Test"), overs: 8, wickets: 3 },
  { name: text("দলগত টেস্ট", "Team Test"), overs: 12, wickets: 4 },
];

const TEST_RULES: Rule[] = [
  {
    title: text("ম্যাচের সময়সীমা", "Match Duration"),
    description: text(
      "অফিশিয়াল টেস্ট ম্যাচ ৩ দিনব্যাপী অনুষ্ঠিত হবে। প্রতিদিন সর্বোচ্চ ১৫ ওভার খেলা হবে।",
      "An official Test match is scheduled over three days, with a maximum of 15 overs per day."
    ),
  },
  {
    title: text("ইনিংস ও উইকেট", "Innings and Wickets"),
    description: text(
      "প্রতিটি দল দুটি করে ইনিংস খেলার সুযোগ পাবে। প্রতি ইনিংসে নির্ধারিত ফরম্যাট অনুযায়ী ৮ অথবা ১০ উইকেট থাকবে।",
      "Each team plays two innings, with eight or ten wickets per innings according to the designated format."
    ),
  },
  {
    title: text("জিরো রুল", "Zero Rule"),
    description: text(
      "ম্যাচ শুরুর আগে আম্পায়ার জিরো রুল ১ অথবা জিরো রুল ২ নির্ধারণ করবেন।",
      "Before play begins, the umpire selects either Zero Rule 1 or Zero Rule 2."
    ),
  },
  {
    title: text("ড্র ঘোষণা", "Drawn Match"),
    description: text(
      "নির্ধারিত তিন দিনের মধ্যে ম্যাচের ফলাফল নির্ধারিত না হলে ম্যাচ ড্র ঘোষণা করা হবে।",
      "If the match remains undecided after the scheduled three days, the result is a draw."
    ),
  },
  {
    title: text("ফলো-অন", "Follow-On"),
    description: text(
      "প্রথম ইনিংসে ৩০ বা তার বেশি রানের লিড থাকলে এগিয়ে থাকা দলের অধিনায়ক প্রতিপক্ষকে ফলো-অন করাতে পারবেন।",
      "A captain may enforce the follow-on when their team holds a first-innings lead of at least 30 runs."
    ),
  },
  {
    title: text("ইনিংস ডিক্লেয়ার", "Declaration"),
    description: text(
      "কোনো দল প্রয়োজন অনুযায়ী যেকোনো সময় নিজেদের ইনিংস ডিক্লেয়ার করতে পারবে।",
      "A team may declare its innings at any time."
    ),
  },
  {
    title: text("ব্যাটিং সীমা", "Batting Eligibility"),
    description: text(
      "একজন ব্যাটার প্রতি ইনিংসে একবার করে সর্বোচ্চ দুই ইনিংসে ব্যাট করতে পারবেন।",
      "A batter may bat once in each innings, for a maximum of two batting appearances."
    ),
  },
  {
    title: text("বোলিং সীমা", "Bowling Restriction"),
    description: text(
      "একজন বোলার প্রতিদিন সর্বোচ্চ ৩ ওভার বোলিং করতে পারবেন।",
      "A bowler may deliver a maximum of three overs per day."
    ),
  },
];

const COMMON_TEST_RULES: Rule[] = [
  {
    title: text("ডিক্লারেশন", "Declaration"),
    description: text(
      "প্রয়োজন অনুযায়ী যেকোনো সময় ইনিংস ডিক্লেয়ার করা যাবে।",
      "An innings may be declared at any time."
    ),
  },
  {
    title: text("ওভার সমন্বয়", "Over Adjustment"),
    description: text(
      "বর্ধিত ওভার শুরু হওয়ার আগেই অলআউট হলে শেষ ওভার কমানো হবে না। তবে এক ওভারের কম খেলে অলআউট হলে এক ওভার কমাতে হবে।",
      "If a team is all out before the additional overs begin, the final over is not deducted. However, if the team is all out in less than one over, one over is deducted."
    ),
  },
  {
    title: text("সংখ্যা চিহ্নিতকরণ", "Submission Identification"),
    description: text(
      "আম্পায়ারের স্কোর গণনার সুবিধার্থে জমা দেওয়া সংখ্যার সঙ্গে BAT অথবা BOWL স্পষ্টভাবে লিখতে হবে।",
      "Every submission must be clearly labelled BAT or BOWL to assist the umpire in scoring."
    ),
  },
];

const CHALLENGE_RULES: Rule[] = [
  {
    title: text("ম্যাচের কাঠামো", "Match Structure"),
    description: text(
      "চ্যালেঞ্জ ম্যাচ ২ ওভার ও ৩ উইকেটের হবে। এ ধরনের ম্যাচে আউট হওয়ার পর ব্যাটিং সংখ্যা পরিবর্তন করা যাবে।",
      "Challenge matches consist of two overs and three wickets. Batting numbers may be changed after a dismissal."
    ),
  },
  {
    title: text("অনুমোদিত স্থান", "Designated Match Posts"),
    description: text(
      "চ্যালেঞ্জ ম্যাচ যেকোনো সময় বা যেকোনো পোস্টে আয়োজন করা যাবে না। গ্রুপের নির্ধারিত দুটি পোস্টে ম্যাচ পরিচালনা করতে হবে।",
      "Challenge matches must take place within the two designated group posts rather than at arbitrary times or locations."
    ),
  },
  {
    title: text("আম্পায়ার নিয়োগ", "Appointment of Umpires"),
    description: text(
      "Facebook Cricket Council (FCC) কর্তৃক নির্ধারিত বিশ্বস্ত আম্পায়াররা চ্যালেঞ্জ ম্যাচ পরিচালনা করবেন।",
      "Challenge matches are officiated by trusted umpires appointed by the Facebook Cricket Council (FCC)."
    ),
  },
  {
    title: text("দলগত চ্যালেঞ্জ", "Team Challenges"),
    description: text(
      "দুই খেলোয়াড়ের পাশাপাশি দলগতভাবেও চ্যালেঞ্জ ম্যাচ আয়োজন করা যাবে।",
      "Challenge matches may also be arranged between teams."
    ),
  },
];

/* =========================================================
   THEME DETECTION
   ========================================================= */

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

  const schemes = [html.style.colorScheme, body.style.colorScheme];
  for (const scheme of schemes) {
    if (scheme === "dark") return true;
    if (scheme === "light") return false;
  }

  try {
    const stored = localStorage.getItem("theme");
    if (stored === "dark") return true;
    if (stored === "light") return false;
  } catch {
    // Storage may be unavailable.
  }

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

/* =========================================================
   REUSABLE UI PRIMITIVES
   ========================================================= */

function SectionLabel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`fcl-section-label ${className}`}>{children}</span>;
}

function ChapterHeading({
  number,
  icon,
  title,
  description,
  lang,
  eraLabel,
}: {
  number: string;
  icon: string;
  title: string;
  description: string;
  lang: Lang;
  eraLabel: string;
}) {
  return (
    <header className="fcl-chapter-header">
      <div className="fcl-chapter-reference">
        <span className="fcl-chapter-pill">
          {icon} {lang === "bn" ? "সেক্টর" : "SECTION"} {number}
        </span>
        <span className="fcl-reference-line" />
        <span className="fcl-chapter-era">{eraLabel}</span>
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
    </header>
  );
}

function RuleCard({
  rule,
  index,
  chapter,
  lang,
}: {
  rule: Rule;
  index: number;
  chapter: string;
  lang: Lang;
}) {
  return (
    <article className="fcl-rule">
      <div className="fcl-rule-number">
        {chapter}.{String(index + 1).padStart(2, "0")}
      </div>
      <div className="fcl-rule-content">
        <h3>{rule.title[lang]}</h3>
        <p>{rule.description[lang]}</p>
      </div>
    </article>
  );
}

function RuleCollection({
  rules,
  chapter,
  lang,
}: {
  rules: Rule[];
  chapter: string;
  lang: Lang;
}) {
  return (
    <div className="fcl-rule-collection">
      {rules.map((rule, index) => (
        <RuleCard
          key={`${chapter}-${index}`}
          rule={rule}
          index={index}
          chapter={chapter}
          lang={lang}
        />
      ))}
    </div>
  );
}

function InfoBox({
  title,
  children,
  tone = "blue",
}: {
  title: string;
  children: ReactNode;
  tone?: "blue" | "amber" | "green" | "red";
}) {
  return (
    <aside className={`fcl-info-box fcl-info-${tone}`}>
      <div className="fcl-info-heading">
        <span className="fcl-info-indicator" />
        <h4>{title}</h4>
      </div>
      <div className="fcl-info-body">{children}</div>
    </aside>
  );
}

function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="fcl-segmented" role="group">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={value === option.value ? "active" : ""}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* =========================================================
   INTERACTIVE 1-OVER DIGIT CRICKET MINI SIMULATOR (DIGITAL TAB)
   ========================================================= */

type SimBall = { bat: number; bowl: number; out: boolean; runs: number };

const BALL_ORDINALS_BN = ["১ম বল", "২য় বল", "৩য় বল", "৪র্থ বল", "৫ম বল", "৬ষ্ঠ বল"] as const;

function formatOverText(ballCount: number): string {
  const safe = Math.max(0, ballCount);
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

function DigitalMiniSimulator({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const [balls, setBalls] = useState<SimBall[]>([]);
  const overDone = balls.length >= 6;
  const totalRuns = balls.reduce((s, b) => s + b.runs, 0);
  const wickets = balls.filter((b) => b.out).length;
  const lastBall = balls[balls.length - 1];

  const handlePick = (digit: number) => {
    if (overDone) return;
    const bowl = DIGITAL_DIGITS[Math.floor(Math.random() * DIGITAL_DIGITS.length)];
    const out = digit === bowl;
    setBalls((prev) => [...prev, { bat: digit, bowl, out, runs: out ? 0 : digit }]);
  };

  return (
    <div className="fcl-sim-shell">
      <div className="fcl-sim-card">
        <div className="fcl-sim-top">
          <div>
            <span className="fcl-sim-badge">
              <i /> {bn ? "লাইভ প্র্যাকটিস ডেমো · ১ ওভার" : "LIVE PRACTICE DEMO · 1 OVER"}
            </span>
            <h3>
              {bn
                ? "এখনই ১ ওভার খেলে দেখুন — ডিজিট ক্রিকেট!"
                : "Play 1 Over Right Now — Try Digit Cricket!"}
            </h3>
          </div>
          <div className="fcl-sim-score-pill">
            <strong>
              {totalRuns}/{wickets}
            </strong>
            <span>({formatOverText(balls.length)} Ov)</span>
          </div>
        </div>

        {/* B1 - B6 Track */}
        <div className="fcl-sim-balls">
          {Array.from({ length: 6 }).map((_, i) => {
            const b = balls[i];
            return (
              <div
                key={i}
                className={`fcl-sim-ball ${
                  !b ? "is-empty" : b.out ? "is-out" : b.runs >= 4 ? "is-boundary" : "is-run"
                }`}
              >
                <small>{bn ? BALL_ORDINALS_BN[i] : `BALL ${i + 1}`}</small>
                <strong>{!b ? "—" : b.out ? "OUT" : b.runs === 0 ? "DOT" : `+${b.runs}`}</strong>
                <span>{b ? `${b.bat} vs ${b.bowl}` : bn ? "বাকি" : "WAIT"}</span>
              </div>
            );
          })}
        </div>

        {/* Live Ball Feedback */}
        <div className={`fcl-sim-status ${overDone ? "is-done" : ""}`}>
          {overDone ? (
            <p>
              {bn
                ? `🎉 দারুণ খেলেছেন! আপনার স্কোর ${totalRuns}/${wickets} (${formatOverText(balls.length)} Ov)। এখন আসল ম্যাচ খেলতে পারেন অথবা আবার প্র্যাকটিস করুন!`
                : `🎉 Great over! Score: ${totalRuns}/${wickets} (${formatOverText(balls.length)} Ov). Jump into a real match or play another over!`}
            </p>
          ) : lastBall ? (
            <p>
              {lastBall.out
                ? bn
                  ? `🔴 বোলারের ডিজিট (${lastBall.bowl}) আর আপনার ডিজিট (${lastBall.bat}) মিলে গেছে — OUT!`
                  : `🔴 Matched! Both picked ${lastBall.bat} — OUT!`
                : bn
                ? `🟢 আপনি দিয়েছেন ${lastBall.bat}, বোলার দিয়েছে ${lastBall.bowl} — আলাদা হওয়ায় +${lastBall.runs} রান!`
                : `🟢 You picked ${lastBall.bat}, bowler picked ${lastBall.bowl} — +${lastBall.runs} runs!`}
            </p>
          ) : (
            <p>
              {bn
                ? "👇 নিচের যেকোনো একটি ডিজিটে ট্যাপ করে খেলা শুরু করুন — ডিজিট মিলে গেলে আউট, না মিললে রান!"
                : "👇 Tap any digit below to start batting — matching digit = OUT, different digit = RUNS!"}
            </p>
          )}
        </div>

        {/* Digit Keypad + Actions */}
        <div className="fcl-sim-keypad-row">
          <div className="fcl-sim-keypad">
            {DIGITAL_DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                disabled={overDone}
                onClick={() => handlePick(d)}
                className={`fcl-digit-key ${d === 4 || d === 6 ? "is-hot" : ""}`}
              >
                {d}
              </button>
            ))}
            <span
              className="fcl-digit-key is-banned"
              title={bn ? "৫ ডিজিট ব্যবহার করা যায় না" : "Digit 5 is not available"}
            >
              5
            </span>
          </div>

          <div className="fcl-sim-actions">
            {balls.length > 0 && !overDone && (
              <button
                type="button"
                onClick={() => setBalls((prev) => prev.slice(0, -1))}
                className="fcl-mini-btn"
              >
                ↩ Back
              </button>
            )}
            {balls.length > 0 && (
              <button
                type="button"
                onClick={() => setBalls([])}
                className="fcl-mini-btn is-primary"
              >
                ↻ {bn ? "নতুন ওভার" : "Play Again"}
              </button>
            )}
            {overDone && (
              <Link href="/play" className="fcl-mini-btn is-gold">
                🏏 {bn ? "আসল ম্যাচ খেলুন →" : "Play Real Match →"}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   DIGITAL SYSTEM CHAPTER RENDERERS (01 – 06)
   ========================================================= */

function DigitalOverview({
  lang,
  onJumpDemo,
}: {
  lang: Lang;
  onJumpDemo: () => void;
}) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[0];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "ডিজিটাল প্ল্যাটফর্ম · বর্তমান" : "DIGITAL PLATFORM · LIVE"}
      />

      {/* Quick 4-Card Highlights */}
      <div className="fcl-quick-grid">
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">📱</span>
          <strong>FCL Online</strong>
          <p>{bn ? "www.playfcl.online · অফিসিয়াল FCL ARENA অ্যাপ" : "www.playfcl.online · Official FCL ARENA App"}</p>
        </div>
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">🤖</span>
          <strong>{bn ? "অটো আম্পায়ার" : "Auto Umpire"}</strong>
          <p>{bn ? "স্বয়ংক্রিয় স্কোরিং ও লাইভ ধারাভাষ্য" : "Automated umpiring & realistic commentary"}</p>
        </div>
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">🕤</span>
          <strong>{bn ? "রাত ৯:৩০ টা" : "9:30 PM Start"}</strong>
          <p>{bn ? "৩০–৬০ মিনিটেই শেষ, চাকরিজীবীদের জন্য উপযোগী" : "30–60 min matches, ideal after work"}</p>
        </div>
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">🎁</span>
          <strong>{bn ? "১০০% ফ্রি" : "100% Free"}</strong>
          <p>{bn ? "কোনো টাকা লাগে না—সবার জন্য উন্মুক্ত" : "Completely free to play for everyone"}</p>
        </div>
      </div>

      {/* Compact Reminder + Direct Jump to Top Interactive Demo & /play */}
      <InfoBox
        tone="green"
        title={bn ? "মূল ডিজিট ক্রিকেট নিয়ম (০, ১, ২, ৩, ৪, ৬ · ৫ নেই)" : "Core Digit Cricket Rule (0, 1, 2, 3, 4, 6 · No 5)"}
      >
        <p>
          {bn
            ? "ব্যাটিং ও বোলিং দুই ক্ষেত্রেই 0, 1, 2, 3, 4, 6 বাটন থাকে। ব্যাটসম্যান ও বোলারের ডিজিট মিলে গেলে আউট, আর আলাদা হলে ব্যাটসম্যানের ডিজিট অনুযায়ী রান হয়।"
            : "Both batting and bowling use 0, 1, 2, 3, 4, 6 buttons. Matching digits = OUT; different digits = batter scores their picked digit as runs."}
        </p>
        <div className="fcl-inline-actions">
          <button type="button" onClick={onJumpDemo} className="fcl-inline-pill-btn">
            ↑ {bn ? "উপরের ১-ওভার লাইভ ডেমো খেলুন" : "Try 1-Over Live Demo Above"}
          </button>
          <Link href="/play" className="fcl-inline-pill-link">
            🏏 {bn ? "Play FCL পেজে যান (www.playfcl.online) →" : "Go to Play FCL (www.playfcl.online) →"}
          </Link>
        </div>
      </InfoBox>

      {/* Compact Analog vs Digital Evolution Comparison */}
      <div className="fcl-subsection-heading">
        <span>{bn ? "অ্যানালগ → ডিজিটাল রূপান্তর" : "ANALOG → DIGITAL EVOLUTION"}</span>
        <h3>{bn ? "আগের অ্যানালগ বনাম বর্তমান ডিজিটাল সিস্টেম" : "Past Analog vs Present Digital System"}</h3>
      </div>

      <div className="fcl-compare-grid">
        <div className="fcl-compare-col is-old">
          <div className="fcl-compare-head">
            <span>🏛️</span>
            <strong>{bn ? "অ্যানালগ যুগ (২০১৩ – আগস্ট ২০২৬)" : "Analog Era (2013 – Aug 2026)"}</strong>
          </div>
          <ul>
            <li>{bn ? "Facebook গ্রুপ পোস্ট ও আম্পায়ারের Messenger ইনবক্সে সংখ্যা পাঠানো হতো।" : "Numbers were sent to the umpire's Messenger inbox & Facebook posts."}</li>
            <li>{bn ? "মানুষ আম্পায়ার হাতে-কলমে প্রতি বল মিলিয়ে স্কোর গুনতেন।" : "Human umpires manually matched deliveries and tallied scores."}</li>
            <li>{bn ? "টস হতো ক্রিকেটবিষয়ক প্রশ্নের দ্রুততম উত্তরের মাধ্যমে।" : "Toss was decided by answering a cricket trivia question first."}</li>
          </ul>
        </div>
        <div className="fcl-compare-col is-new">
          <div className="fcl-compare-head">
            <span>⚡</span>
            <strong>{bn ? "ডিজিটাল যুগ (সেপ্টেম্বর ২০২৬ – বর্তমান)" : "Digital Era (Sep 2026 – Present)"}</strong>
          </div>
          <ul>
            <li>{bn ? "FCL Online (www.playfcl.online) অ্যাপে সরাসরি ডিজিট বাটন চেপে খেলা হয়।" : "Played directly in FCL Online (www.playfcl.online) with live digit buttons."}</li>
            <li>{bn ? "স্বয়ংক্রিয় আম্পায়ার, Live Comm Box ধারাভাষ্য ও অটো স্কোরকার্ড।" : "Automated umpire, Live Comm Box commentary & instant scorecards."}</li>
            <li>{bn ? "কয়েন ফ্লিপ টস, অটো ক্যারিয়ার প্রোফাইল ও লাইভ প্লেয়ার র‍্যাঙ্কিং।" : "Official coin-flip toss, auto career profile & live player rankings."}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function DigitalHowTo({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[1];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "ধাপে ধাপে গাইড" : "STEP-BY-STEP GUIDE"}
      />

      <div className="fcl-steps-grid">
        {DIGITAL_STEPS.map((st) => (
          <article key={st.step} className="fcl-step-card">
            <div className="fcl-step-head">
              <span className="fcl-step-num">
                {st.icon} {st.step}
              </span>
              <span className="fcl-step-badge">{st.badge[lang]}</span>
            </div>
            <h3>{st.title[lang]}</h3>
            <ul>
              {st.points.map((pt, idx) => (
                <li key={idx}>{pt[lang]}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <InfoBox
        tone="green"
        title={bn ? "অ্যাপ নেভিগেশন ও লাইভ কন্ট্রোল" : "App Navigation & Live Controls"}
      >
        <p>
          {bn
            ? "FCL Arena-র নিচের নেভিগেশন বারে ৫টি মূল ট্যাব থাকে: Home, Play Bot, Online, Ranking ও Profile। উপরের বারে তখন কতজন খেলোয়াড় অনলাইনে আছে তা দেখা যায় এবং নিজের পালা এলে নোটিফিকেশন বেল অ্যালার্ট দেয়।"
            : "FCL Arena's bottom bar has 5 main tabs: Home, Play Bot, Online, Ranking, and Profile. The top bar displays live online player count along with turn notification alerts."}
        </p>
      </InfoBox>
    </div>
  );
}

function DigitalModes({
  lang,
  onOpenAuction,
}: {
  lang: Lang;
  onOpenAuction: () => void;
}) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[2];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "FCL ARENA মোডসমূহ" : "FCL ARENA MODES"}
      />

      <div className="fcl-modes-grid">
        {DIGITAL_MODES.map((m, i) => (
          <article key={i} className={`fcl-mode-card fcl-tone-${m.tone}`}>
            <div className="fcl-mode-head">
              <span className="fcl-mode-icon">{m.icon}</span>
              <span className="fcl-mode-tag">{m.tag[lang]}</span>
            </div>
            <h3>{m.name[lang]}</h3>
            <p className="fcl-mode-summary">{m.summary[lang]}</p>
            <ul>
              {m.bullets.map((b, bi) => (
                <li key={bi}>{b[lang]}</li>
              ))}
            </ul>
            {m.tone === "purple" && (
              <div style={{ marginTop: 11 }}>
                <button
                  type="button"
                  onClick={onOpenAuction}
                  className="fcl-inline-btn"
                >
                  {bn ? "🔨 অকশনের ১৫টি বেসিক নিয়ম দেখুন →" : "🔨 View All 15 Auction Rules →"}
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function DigitalFormats({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[3];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "ফরম্যাট ও ইভেন্ট" : "FORMATS & EVENTS"}
      />

      <div className="fcl-table-wrap">
        <table className="fcl-regulation-table">
          <thead>
            <tr>
              <th>{bn ? "ফরম্যাট" : "FORMAT"}</th>
              <th>{bn ? "ওভার / সময়কাল" : "OVERS / DURATION"}</th>
              <th>{bn ? "ধরন" : "CATEGORY"}</th>
              <th>{bn ? "বৈশিষ্ট্য" : "HIGHLIGHT"}</th>
            </tr>
          </thead>
          <tbody>
            {DIGITAL_FORMATS.map((f) => (
              <tr key={f.name}>
                <td>
                  <strong>{f.name}</strong>
                  {f.accent && <span className="fcl-table-badge">FLAGSHIP</span>}
                </td>
                <td>{f.overs[lang]}</td>
                <td>
                  <span className="fcl-cat-chip">{f.category[lang]}</span>
                </td>
                <td>{f.note[lang]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="fcl-subsection-heading">
        <span>{bn ? "ম্যাচ ডিরেক্টরি ও ইভেন্ট কাঠামো" : "COMPETITION TYPES"}</span>
        <h3>{bn ? "FCL-এ যেসব প্রতিযোগিতা অনুষ্ঠিত হয়" : "Competitions Played Across FCL"}</h3>
      </div>

      <div className="fcl-comp-grid">
        <div className="fcl-comp-card">
          <span>🏆</span>
          <h4>{bn ? "টুর্নামেন্ট (Tournaments)" : "Tournaments"}</h4>
          <p>
            {bn
              ? "একক নকআউট/রাউন্ড-রবিন কাপ এবং দলগত লিগ ও গ্রুপ স্টেজ চ্যাম্পিয়নশিপ (অফিসিয়াল ও ৪/৮ প্লেয়ারের আনঅফিসিয়াল)।"
              : "Solo Knockout/Round-Robin cups and Team Group/League championships (Official & 4/8-player Unofficial)."}
          </p>
        </div>
        <div className="fcl-comp-card">
          <span>⚡</span>
          <h4>{bn ? "স্পেশাল সিরিজ (Series)" : "Special Series"}</h4>
          <p>
            {bn
              ? "দুই দলের মধ্যে মাল্টি-ম্যাচ ও মাল্টি-ফরম্যাট সিরিজ (যেমন T20+, ODI Dhamaka ও Test কাপ সিরিজ)।"
              : "Multi-match & multi-format series between rival squads (such as T20+, ODI Dhamaka & Test Cup series)."}
          </p>
        </div>
        <div className="fcl-comp-card">
          <span>🤝</span>
          <h4>{bn ? "ফ্রেন্ডলি ও ডুয়েল (Friendlies)" : "Friendlies & 1v1 Duels"}</h4>
          <p>
            {bn
              ? "রুম কোডে 1v1 ডুয়েল, ৩/৪ ওভারের আনঅফিসিয়াল টিম ম্যাচ এবং যেকোনো সময় Autobot প্র্যাকটিস।"
              : "Room-code 1v1 duels, open 3/4-over unofficial team games, and anytime Autobot practice."}
          </p>
        </div>
      </div>

      <InfoBox
        tone="amber"
        title={bn ? "পাওয়ার প্লে ও অফিসিয়াল ম্যাচ নোট" : "Powerplay & Official Match Note"}
      >
        <p>
          {bn
            ? "অফিসিয়াল টিম ম্যাচে Powerplay ও Super Powerplay থাকে এবং অ্যাডমিন নিরপেক্ষ রেফারি হিসেবে ম্যাচ পরিচালনা করেন। পূর্ববর্তী সব অফিসিয়াল টুর্নামেন্ট, সিরিজ ও টেস্টের বিস্তারিত স্কোরকার্ড আমাদের ম্যাচ ডিরেক্টরিতে সংরক্ষিত আছে।"
            : "Official team matches include Powerplay and Super Powerplay, hosted by a neutral admin referee. Full scorecards of past official tournaments, series, and Tests are archived in our Match Directory."}
        </p>
        <div style={{ marginTop: 12 }}>
          <Link href="/matches" className="fcl-inline-link">
            {bn ? "📂 ম্যাচ ডিরেক্টরি ঘুরে দেখুন →" : "📂 Explore Match Directory →"}
          </Link>
        </div>
      </InfoBox>
    </div>
  );
}

function DigitalRanking({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[4];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "পয়েন্ট ও লিডারবোর্ড" : "POINTS & LEADERBOARD"}
      />

      <div className="fcl-subsection-heading" style={{ marginTop: 0 }}>
        <span>MONTHLY BOT RANKING</span>
        <h3>{bn ? "Practice vs Autobot — পয়েন্ট সিস্টেম" : "Practice vs Autobot — Point System"}</h3>
        <p>
          {bn
            ? "বটের বিরুদ্ধে খেলায় প্রতি মাসে মাসিক র‍্যাঙ্কিং হয়। র‍্যাঙ্কিংয়ে জায়গা পেতে মাসে অন্তত ১০টি বট ম্যাচ খেলতে হয়।"
            : "Bot matches compete in a Monthly Bot Ranking. Play at least 10 bot matches in a month to qualify."}
        </p>
      </div>

      <div className="fcl-points-grid">
        {BOT_POINT_RULES.map((pt, idx) => (
          <div key={idx} className={`fcl-point-tile is-${pt.tone}`}>
            <strong>{pt.value}</strong>
            <span>{pt.label[lang]}</span>
          </div>
        ))}
      </div>

      <InfoBox
        title={bn ? "লাইভ পজিশন আপডেট" : "Live Standing Update"}
      >
        <p>
          {bn
            ? "প্রতিটি ম্যাচ শেষ হওয়ার সাথে সাথেই আপনার বর্তমান মোট পয়েন্ট এবং মাসিক র‍্যাঙ্কিংয়ে অবস্থান (যেমন #1 / 16) স্ক্রিনে দেখানো হয়।"
            : "Right after each finished match, your updated point total and current rank standing (e.g., #1 / 16) are shown instantly."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>PLAYER RANKINGS</span>
        <h3>{bn ? "অফিসিয়াল ও আনঅফিসিয়াল প্লেয়ার র‍্যাঙ্কিং" : "Official & Unofficial Player Rankings"}</h3>
      </div>

      <div className="fcl-provision-grid">
        <div className="fcl-provision">
          <span className="fcl-provision-number">01 · {bn ? "কাঠামো ও যোগ্যতা" : "STRUCTURE & ELIGIBILITY"}</span>
          <h4>{bn ? "আলাদা লিডারবোর্ড ও ন্যূনতম ১০ ম্যাচ" : "Separate Stats & 10-Match Minimum"}</h4>
          <ul className="fcl-formal-list">
            <li>
              {bn
                ? "Official Stats এবং Unofficial Stats—সম্পূর্ণ আলাদা র‍্যাঙ্কিং।"
                : "Official Stats and Unofficial Stats are tracked separately."}
            </li>
            <li>
              {bn
                ? "ফরম্যাট অনুযায়ী ভাগ: T20, ODI ও TEST।"
                : "Segmented by format: T20, ODI, and TEST."}
            </li>
            <li>
              {bn
                ? "ক্যাটাগরি অনুযায়ী ভাগ: Batsmen, Bowlers ও All-Rounders।"
                : "Divided by role: Batsmen, Bowlers, and All-Rounders."}
            </li>
            <li>
              {bn
                ? "কোনো ফরম্যাটের র‍্যাঙ্কিংয়ে উঠতে সেই ফরম্যাটে অন্তত ১০টি ম্যাচ খেলতে হয়।"
                : "Minimum 10 matches in a format required to qualify for its rankings."}
            </li>
          </ul>
        </div>

        <div className="fcl-provision">
          <span className="fcl-provision-number">02 · {bn ? "র‍্যাঙ্কিংয়ে যা দেখা যায়" : "METRICS SHOWN"}</span>
          <h4>{bn ? "ক্যাটাগরিভিত্তিক পরিসংখ্যান ও সার্চ" : "Role Metrics, Standing & Search"}</h4>
          <ul className="fcl-formal-list">
            <li>
              {bn
                ? "Batsmen: ম্যাচ, রান, ব্যাটিং গড় (Avg), স্ট্রাইক রেট (SR) ও PTS।"
                : "Batsmen: Matches, Runs, Average (Avg), Strike Rate (SR) & PTS."}
            </li>
            <li>
              {bn
                ? "Bowlers: ম্যাচ, উইকেট, বোলিং গড়, সেরা বোলিং (Best) ও PTS।"
                : "Bowlers: Matches, Wickets, Average, Best Figures & PTS."}
            </li>
            <li>
              {bn
                ? "All-Rounders: রান-উইকেটসহ ব্যাটিং ও বোলিং পয়েন্ট আলাদা করে ও মোট PTS।"
                : "All-Rounders: Runs, Wickets, separate Batting/Bowling points & Total PTS."}
            </li>
            <li>
              {bn
                ? "উপরে নিজের অবস্থান (Your Standing) ও যেকোনো খেলোয়াড় খোঁজার Search players অপশন থাকে।"
                : "Shows Your Standing pinned at the top along with Search players."}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function DigitalProfile({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[5];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "অটো ক্যারিয়ার প্রোফাইল" : "AUTO CAREER PROFILE"}
      />

      <InfoBox
        title={bn ? "আপনার ব্যক্তিগত FCL Online প্রোফাইল" : "Your Personal FCL Online Profile"}
      >
        <p>
          {bn
            ? "প্রতিটি খেলোয়াড়ের নিজের প্রোফাইল থাকে—ছবি, নাম, ইউজারনেম, কয়েন ব্যালান্স ও Edit অপশনসহ। প্রোফাইলের ভেতরে দুটি মূল ট্যাব থাকে: PvP & Tournaments এবং Team Game। প্রতিটি অনলাইন ও বট ম্যাচের পর সব রেকর্ড নিজে থেকেই আপডেট হয়ে যায়।"
            : "Every player gets a personal profile with photo, name, username, coin balance, and Edit controls, organized into two tabs: PvP & Tournaments and Team Game. All records auto-update after every online or bot match."}
        </p>
      </InfoBox>

      <div className="fcl-profile-grid">
        {PROFILE_SECTIONS.map((sec, idx) => (
          <article key={idx} className="fcl-profile-card">
            <div className="fcl-profile-head">
              <span className="fcl-profile-icon">{sec.icon}</span>
              <span className="fcl-profile-badge">{sec.badge[lang]}</span>
            </div>
            <h3>{sec.title[lang]}</h3>
            <ul>
              {sec.items.map((item, ii) => (
                <li key={ii}>{item[lang]}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}

function DigitalAuction({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const ch = DIGITAL_CHAPTERS[6];

  return (
    <div className="fcl-chapter-body">
      <ChapterHeading
        number={ch.number}
        icon={ch.icon}
        title={ch.title[lang]}
        description={ch.description[lang]}
        lang={lang}
        eraLabel={bn ? "AucFCL DRAFT · লাইভ অকশন" : "AucFCL DRAFT · LIVE AUCTION"}
      />

      {/* Explicit Note: Basic Rules — May Vary by Tournament */}
      <InfoBox
        tone="amber"
        title={
          bn
            ? "বেসিক অকশন নিয়মাবলি (টুর্নামেন্ট অনুযায়ী পরিবর্তনশীল)"
            : "Basic Auction Rules (Subject to Tournament Variations)"
        }
      >
        <p>
          {bn
            ? "নিচে AucFCL Draft-এর বেসিক (স্ট্যান্ডার্ড) অকশন নিয়মগুলো দেওয়া হলো। প্রতিটি টুর্নামেন্টের ধরন ও ফরম্যাট অনুযায়ী স্কোয়াড সাইজ, পার্স বাজেট, বিড টাইমার কিংবা বিড বৃদ্ধির ধাপ অ্যাডমিন কর্তৃক পরিবর্তন হতে পারে।"
            : "Below are the standard basic rules for AucFCL Draft. Depending on the tournament and format, specific parameters such as squad size, purse, timer, or bid increments may be adjusted by the admin."}
        </p>
      </InfoBox>

      {/* 4 Compact At-a-Glance Highlights */}
      <div className="fcl-quick-grid">
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">👥</span>
          <strong>{bn ? "স্কোয়াড (ওনারসহ)" : "Squad (+Owner)"}</strong>
          <p>T20: 4 · T20+: 5 · ODI: 6 · ODI+: 8</p>
        </div>
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">⏱️</span>
          <strong>{bn ? "বিড টাইমার" : "Bid Timer"}</strong>
          <p>{bn ? "নতুন প্লেয়ার ৬০ সে. · প্রতি বিডে ≥৩০ সে." : "New player 60s · ≥30s per bid"}</p>
        </div>
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">💰</span>
          <strong>{bn ? "বিড বৃদ্ধি" : "Bid Increment"}</strong>
          <p>{bn ? "৫ কোটির নিচে +১০L · ৫ কোটি+ এ +২০L" : "+10 L below 5 Cr · +20 L from 5 Cr"}</p>
        </div>
        <div className="fcl-quick-tile">
          <span className="fcl-quick-icon">📺</span>
          <strong>{bn ? "লাইভ অ্যাক্সেস" : "Live Access"}</strong>
          <p>{bn ? "শুধু ওনাররা বিড করবেন · সবাই লাইভ দেখবেন" : "Owners bid · All players watch live"}</p>
        </div>
      </div>

      {/* All 15 Official Basic Rules in a Clean Scannable 2-Column Grid */}
      <div className="fcl-subsection-heading">
        <span>HOW THE AUCTION WORKS · 01 — 15</span>
        <h3>{bn ? "অকশন যেভাবে পরিচালিত হয় (১৫টি বেসিক ধারা)" : "How the Auction Works (15 Basic Clauses)"}</h3>
      </div>

      <div className="fcl-auction-grid">
        {AUCTION_BASIC_RULES.map((item) => (
          <article key={item.num} className="fcl-auction-card">
            <div className="fcl-auction-head">
              <span className="fcl-auction-num">{item.num}</span>
              <span className="fcl-auction-tag">{item.tag[lang]}</span>
            </div>
            <p>{item.text[lang]}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

/* =========================================================
   ANALOG BALL-BY-BALL SCORECARD & CHAPTERS (01 – 07)
   ========================================================= */

function ScoreExample({
  bat,
  bowl,
  lang,
}: {
  bat: number[];
  bowl: number[];
  lang: Lang;
}) {
  const results = useMemo(
    () =>
      bat.map((value, index) => ({
        bat: value,
        bowl: bowl[index],
        out: value === bowl[index],
        runs: value === bowl[index] ? 0 : value,
      })),
    [bat, bowl]
  );

  const totalRuns = results.reduce((sum, item) => sum + item.runs, 0);
  const wickets = results.filter((item) => item.out).length;
  const overs = `${Math.floor(results.length / 6)}.${results.length % 6}`;

  return (
    <div className="fcl-scorecard">
      <div className="fcl-scorecard-header">
        <div>
          <SectionLabel>
            {lang === "bn" ? "ম্যাচ সিমুলেশন" : "MATCH SIMULATION"}
          </SectionLabel>
          <h4>{lang === "bn" ? "বল অনুযায়ী স্কোর গণনা" : "Ball-by-Ball Scoring"}</h4>
        </div>
        <span className="fcl-scorecard-status">
          {lang === "bn" ? "নমুনা স্কোরকার্ড" : "SAMPLE SCORECARD"}
        </span>
      </div>

      <div className="fcl-scorecard-scroll">
        <div className="fcl-scorecard-grid">
          <div className="fcl-score-label">{lang === "bn" ? "বল" : "BALL"}</div>
          {results.map((_, index) => (
            <div key={`ball-${index}`} className="fcl-ball-heading">
              {String(index + 1).padStart(2, "0")}
            </div>
          ))}

          <div className="fcl-score-label">BAT</div>
          {results.map((result, index) => (
            <div key={`bat-${index}`} className="fcl-ball-number">
              {result.bat}
            </div>
          ))}

          <div className="fcl-score-label">BOWL</div>
          {results.map((result, index) => (
            <div key={`bowl-${index}`} className="fcl-ball-number">
              {result.bowl}
            </div>
          ))}

          <div className="fcl-score-label">{lang === "bn" ? "ফল" : "RESULT"}</div>
          {results.map((result, index) => (
            <div
              key={`result-${index}`}
              className={`fcl-ball-result ${result.out ? "is-out" : "is-run"}`}
            >
              {result.out ? "OUT" : `+${result.runs}`}
            </div>
          ))}
        </div>
      </div>

      <div className="fcl-scorecard-footer">
        <div>
          <span className="fcl-score-caption">
            {lang === "bn" ? "মোট স্কোর" : "TOTAL SCORE"}
          </span>
          <div className="fcl-score-total">
            {totalRuns}
            <span>/{wickets}</span>
          </div>
        </div>
        <div className="fcl-score-over">
          <span className="fcl-score-caption">
            {lang === "bn" ? "সম্পন্ন ওভার" : "OVERS"}
          </span>
          <strong>{overs}</strong>
        </div>
      </div>
    </div>
  );
}

function AnalogChapterHead({ id, lang }: { id: AnalogTabId; lang: Lang }) {
  const ch = ANALOG_CHAPTERS.find((c) => c.id === id);
  if (!ch) return null;
  return (
    <ChapterHeading
      number={ch.number}
      icon={ch.icon}
      title={ch.title[lang]}
      description={ch.description[lang]}
      lang={lang}
      eraLabel={lang === "bn" ? "অ্যানালগ ঐতিহ্য · ২০১৩–২০২৬" : "ANALOG HERITAGE · 2013–2026"}
    />
  );
}

function BasicRules({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="basic" lang={lang} />
      <InfoBox title={bn ? "অ্যানালগ যুগে FCL ক্রিকেট কীভাবে পরিচালিত হতো" : "How Analog FCL Cricket Worked"}>
        <p>
          {bn
            ? "Facebook Cricket League-এ খেলোয়াড়রা Messenger-এর মাধ্যমে আম্পায়ারকে সংখ্যা পাঠিয়ে ক্রিকেট খেলতেন। আম্পায়ার ব্যাটিং ও বোলিং সংখ্যা তুলনা করে রান এবং উইকেট নির্ধারণ করতেন। ম্যাচের কার্যক্রম Facebook গ্রুপ পোস্টে পরিচালিত হতো।"
            : "In analog Facebook Cricket League, players submitted numbers to the umpire through Messenger. The umpire compared the batting and bowling submissions to determine runs and wickets via Facebook group posts."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>01 — 06</span>
        <h3>{bn ? "খেলার মৌলিক বিধান" : "Fundamental Playing Regulations"}</h3>
      </div>
      <RuleCollection rules={BASIC_RULES} chapter="01" lang={lang} />

      <InfoBox tone="amber" title={bn ? "গুরুত্বপূর্ণ বিধিনিষেধ" : "Important Restriction"}>
        <p>
          {bn
            ? "সাধারণ ম্যাচে ৫ নম্বর ব্যবহার সম্পূর্ণ নিষিদ্ধ। কেবল ১, ২, ৩, ৪ ও ৬ ব্যবহার করা যাবে। একই সংখ্যা বারবার ব্যবহার করার অনুমতি রয়েছে।"
            : "The number 5 is strictly prohibited in regular matches. Only 1, 2, 3, 4 and 6 are permitted. Repeating an allowed number is acceptable."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>EXAMPLE 01</span>
        <h3>{bn ? "স্কোর গণনার উদাহরণ" : "Scoring Example"}</h3>
        <p>
          {bn
            ? "নিচের উদাহরণে একটি সম্পূর্ণ ওভারের ব্যাটিং ও বোলিং সংখ্যা দেখানো হয়েছে।"
            : "The following example demonstrates the batting and bowling submissions for one complete over."}
        </p>
      </div>

      <ScoreExample lang={lang} bat={[3, 6, 4, 3, 2, 1]} bowl={[6, 4, 3, 4, 2, 3]} />

      <div className="fcl-explanation">
        <strong>{bn ? "স্কোর বিশ্লেষণ" : "Score Explanation"}</strong>
        <p>
          {bn
            ? "পঞ্চম বলে ব্যাট ও বলের সংখ্যা ২–২ মিলে যাওয়ায় একটি উইকেট পড়েছে। বাকি পাঁচ বলে রান হয়েছে ৩ + ৬ + ৪ + ৩ + ১ = ১৭।"
            : "The numbers match at 2–2 on the fifth ball, resulting in one wicket. The remaining five deliveries produce 3 + 6 + 4 + 3 + 1 = 17 runs."}
        </p>
        <span>{bn ? "চূড়ান্ত স্কোর: ১৭/১ — ১.০ ওভার" : "Final Score: 17/1 — 1.0 Over"}</span>
      </div>
    </div>
  );
}

function MatchFormats({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="formats" lang={lang} />

      <div className="fcl-subsection-heading" style={{ marginTop: 0 }}>
        <span>SECTION A</span>
        <h3>{bn ? "অফিশিয়াল ম্যাচ ফরম্যাট" : "Official Match Formats"}</h3>
        <p>
          {bn
            ? "FCL-এর অফিশিয়াল প্রতিযোগিতায় ব্যবহৃত ওভার ও উইকেটের নির্ধারিত কাঠামো।"
            : "The prescribed over and wicket structures for official FCL competitions."}
        </p>
      </div>

      <div className="fcl-table-wrap">
        <table className="fcl-regulation-table">
          <thead>
            <tr>
              <th>{bn ? "ক্রমিক" : "NO."}</th>
              <th>{bn ? "ফরম্যাট" : "FORMAT"}</th>
              <th>{bn ? "ওভার" : "OVERS"}</th>
              <th>{bn ? "উইকেট" : "WICKETS"}</th>
            </tr>
          </thead>
          <tbody>
            {OFFICIAL_FORMATS.map((format, index) => (
              <tr key={format.name}>
                <td className="fcl-table-index">{String(index + 1).padStart(2, "0")}</td>
                <td>
                  <strong>{format.name}</strong>
                  {format.name === "ODI Dhamaka" && <span className="fcl-table-badge">EXTENDED</span>}
                </td>
                <td>{format.overs}</td>
                <td>{format.wickets}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="fcl-subsection-heading">
        <span>SECTION B</span>
        <h3>{bn ? "আনঅফিশিয়াল ম্যাচ ফরম্যাট" : "Unofficial Match Formats"}</h3>
        <p>
          {bn
            ? "ফ্রেন্ডলি ও অন্যান্য অনানুষ্ঠানিক ম্যাচের জন্য প্রচলিত ফরম্যাট।"
            : "Formats commonly used for friendly and other unofficial matches."}
        </p>
      </div>

      <div className="fcl-table-wrap">
        <table className="fcl-regulation-table">
          <thead>
            <tr>
              <th>{bn ? "ক্রমিক" : "NO."}</th>
              <th>{bn ? "ফরম্যাট" : "FORMAT"}</th>
              <th>{bn ? "ওভার" : "OVERS"}</th>
              <th>{bn ? "উইকেট" : "WICKETS"}</th>
            </tr>
          </thead>
          <tbody>
            {UNOFFICIAL_FORMATS.map((format, index) => (
              <tr key={format.name.en}>
                <td className="fcl-table-index">{String(index + 1).padStart(2, "0")}</td>
                <td>
                  <strong>{format.name[lang]}</strong>
                </td>
                <td>{format.overs}</td>
                <td>
                  {format.wickets}
                  {index >= 2 && (
                    <span className="fcl-table-note">{bn ? "প্রতি ইনিংস" : "per innings"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <InfoBox title={bn ? "ফরম্যাট সংক্রান্ত নির্দেশনা" : "Format Guidelines"}>
        <p>
          {bn
            ? "অফিশিয়াল প্রতিযোগিতায় সংশ্লিষ্ট টুর্নামেন্টের ঘোষিত ফরম্যাট অনুসরণ করতে হবে। আনঅফিশিয়াল ম্যাচের ক্ষেত্রে নির্ধারিত নিয়ম অনুযায়ী ম্যাচ পরিচালিত হবে।"
            : "Official competitions must follow the format announced for the relevant tournament. Unofficial matches are conducted according to their designated regulations."}
        </p>
      </InfoBox>
    </div>
  );
}

function SingleMatch({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="single" lang={lang} />

      <div className="fcl-format-summary">
        <div><span>{bn ? "খেলোয়াড়" : "PLAYERS"}</span><strong>02</strong></div>
        <div><span>{bn ? "আম্পায়ার" : "UMPIRE"}</span><strong>01</strong></div>
        <div><span>{bn ? "ওভার" : "OVERS"}</span><strong>02</strong></div>
        <div><span>{bn ? "উইকেট" : "WICKETS"}</span><strong>03</strong></div>
      </div>

      <RuleCollection rules={SINGLE_RULES} chapter="03" lang={lang} />

      <div className="fcl-subsection-heading">
        <span>MATCH EXAMPLE</span>
        <h3>{bn ? "এক ওভারের নমুনা" : "One-Over Example"}</h3>
        <p>
          {bn
            ? "ধরা যাক, X ব্যাটিং করছেন, Y বোলিং করছেন এবং Z আম্পায়ার।"
            : "Assume X is batting, Y is bowling and Z is the umpire."}
        </p>
      </div>

      <ScoreExample lang={lang} bat={[6, 4, 3, 2, 1, 6]} bowl={[6, 2, 4, 2, 3, 4]} />

      <div className="fcl-explanation">
        <strong>{bn ? "ফলাফল বিশ্লেষণ" : "Result Analysis"}</strong>
        <p>
          {bn
            ? "প্রথম ও চতুর্থ বলে সংখ্যা মিলে যাওয়ায় দুটি উইকেট পড়েছে। অন্য চার বলে রান হয়েছে ৪ + ৩ + ১ + ৬ = ১৪।"
            : "The first and fourth deliveries produce matching numbers and two wickets. The other four balls yield 4 + 3 + 1 + 6 = 14 runs."}
        </p>
        <span>{bn ? "চূড়ান্ত স্কোর: ১৪/২ — ১.০ ওভার" : "Final Score: 14/2 — 1.0 Over"}</span>
      </div>
    </div>
  );
}

function TeamMatch({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  const batting = [
    ["B", bn ? "ওপেনিং ব্যাটার" : "Opening Batter"],
    ["A", bn ? "ফার্স্ট ডাউন" : "First Down"],
    ["C", bn ? "সেকেন্ড ডাউন" : "Second Down"],
    ["D", bn ? "থার্ড ডাউন" : "Third Down"],
  ];
  const bowling = [
    ["W", bn ? "প্রথম ওভার" : "First Over"],
    ["X", bn ? "দ্বিতীয় ওভার" : "Second Over"],
    ["Y", bn ? "তৃতীয় ওভার" : "Third Over"],
    ["Z", bn ? "চতুর্থ ওভার" : "Fourth Over"],
  ];

  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="team" lang={lang} />

      <InfoBox title={bn ? "ম্যাচের উদাহরণ" : "Match Scenario"}>
        <p>
          {bn
            ? "TEAM P বনাম TEAM Q। TEAM P-এর অধিনায়ক A, TEAM Q-এর অধিনায়ক W এবং ম্যাচের আম্পায়ার U।"
            : "TEAM P versus TEAM Q. A captains TEAM P, W captains TEAM Q, and U serves as the match umpire."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>TEAM ORGANISATION</span>
        <h3>{bn ? "দলের লাইনআপের উদাহরণ" : "Example Team Lineups"}</h3>
      </div>

      <div className="fcl-lineup-grid">
        <div className="fcl-lineup-panel">
          <div className="fcl-lineup-heading">
            <div>
              <span>TEAM P</span>
              <h4>{bn ? "ব্যাটিং লাইনআপ" : "Batting Lineup"}</h4>
            </div>
            <span className="fcl-lineup-captain">CAPTAIN A</span>
          </div>
          {batting.map(([player, role], index) => (
            <div key={player} className="fcl-lineup-row">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{player}</strong>
              <p>{role}</p>
            </div>
          ))}
        </div>

        <div className="fcl-lineup-panel">
          <div className="fcl-lineup-heading">
            <div>
              <span>TEAM Q</span>
              <h4>{bn ? "বোলিং লাইনআপ" : "Bowling Lineup"}</h4>
            </div>
            <span className="fcl-lineup-captain">CAPTAIN W</span>
          </div>
          {bowling.map(([player, role], index) => (
            <div key={player} className="fcl-lineup-row">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{player}</strong>
              <p>{role}</p>
            </div>
          ))}
        </div>
      </div>

      <InfoBox title={bn ? "লাইনআপ পরিবর্তনের উদাহরণ" : "Lineup Transition Example"}>
        <p>
          {bn
            ? "ওপেনিং ব্যাটার B দ্বিতীয় বলে আউট হলে পরবর্তী ব্যাটার A অবশিষ্ট চার বলের জন্য নতুন সংখ্যা জমা দেবেন। উদাহরণ: ৪, ২, ৩, ৬।"
            : "If opening batter B is dismissed on the second delivery, incoming batter A submits four new numbers for the remaining deliveries, for example: 4, 2, 3, 6."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>OFFICIAL PROCEDURES</span>
        <h3>{bn ? "দলগত ম্যাচের বিধান" : "Team Match Regulations"}</h3>
      </div>

      <RuleCollection rules={TEAM_RULES} chapter="04" lang={lang} />
    </div>
  );
}

function PowerPlay({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<"npp" | "spp">("npp");
  const bn = lang === "bn";

  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="power" lang={lang} />

      <InfoBox title={bn ? "পাওয়ার প্লে সম্পর্কে" : "About Power Plays"}>
        <p>
          {bn
            ? "FCL-এর দলগত ম্যাচে বিশেষ পরিস্থিতিতে পাওয়ার প্লে ব্যবহার করা হয়। এর দুটি ধরন রয়েছে—Normal Power Play (NPP) এবং Super Power Play (SPP)।"
            : "FCL team matches may include special power-play provisions. There are two categories: Normal Power Play (NPP) and Super Power Play (SPP)."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>SELECT REGULATION</span>
        <h3>{bn ? "পাওয়ার প্লের ধরন" : "Power Play Categories"}</h3>
      </div>

      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: "npp", label: "Normal Power Play" },
          { value: "spp", label: "Super Power Play" },
        ]}
      />

      {mode === "npp" ? (
        <div className="fcl-mode-content">
          <div className="fcl-subsection-heading">
            <span>NPP — NORMAL POWER PLAY</span>
            <h3>{bn ? "নরমাল পাওয়ার প্লে" : "Normal Power Play"}</h3>
          </div>
          <div className="fcl-provision-grid">
            <div className="fcl-provision">
              <span className="fcl-provision-number">01</span>
              <h4>Batting Power Play</h4>
              <p>
                {bn
                  ? "ব্যাটার যতবার ইচ্ছা ৪ অথবা ৬ ব্যবহার করতে পারবেন। তবে বোলার পুরো ওভারে সর্বোচ্চ তিনবার ৪ অথবা ৬ ব্যবহার করতে পারবেন।"
                  : "The batter may use 4 or 6 without restriction. The bowler may use 4 or 6 no more than three times during the over."}
              </p>
            </div>
            <div className="fcl-provision">
              <span className="fcl-provision-number">02</span>
              <h4>Bowling Power Play</h4>
              <p>
                {bn
                  ? "বোলার যতবার ইচ্ছা ৪ অথবা ৬ ব্যবহার করতে পারবেন। তবে ব্যাটার পুরো ওভারে সর্বোচ্চ তিনবার ৪ অথবা ৬ ব্যবহার করতে পারবেন।"
                  : "The bowler may use 4 or 6 without restriction. The batter may use 4 or 6 no more than three times during the over."}
              </p>
            </div>
          </div>
          <InfoBox title={bn ? "প্রযোজ্যতা" : "Application"}>
            <p>
              {bn
                ? "Normal Power Play FCL-এর অফিশিয়াল গ্রুপ ম্যাচে ব্যবহার করা হয়।"
                : "Normal Power Play is used in official FCL group matches."}
            </p>
          </InfoBox>
        </div>
      ) : (
        <div className="fcl-mode-content">
          <div className="fcl-subsection-heading">
            <span>SPP — SUPER POWER PLAY</span>
            <h3>{bn ? "সুপার পাওয়ার প্লে" : "Super Power Play"}</h3>
          </div>
          <div className="fcl-provision-grid">
            <div className="fcl-provision">
              <span className="fcl-provision-number">01</span>
              <h4>Batting Super Power Play</h4>
              <div className="fcl-formula">
                <strong>Runs × 2</strong>
                <span>20 → 40</span>
              </div>
              <p>
                {bn
                  ? "ব্যাটিং সুপার পাওয়ার প্লেতে ওভারে করা মোট রান দ্বিগুণ হিসেবে গণনা করা হবে।"
                  : "During a batting Super Power Play, all runs scored in the over are doubled."}
              </p>
            </div>
            <div className="fcl-provision">
              <span className="fcl-provision-number">02</span>
              <h4>Bowling Super Power Play</h4>
              <div className="fcl-formula">
                <strong>Runs ÷ 2</strong>
                <span>15 → 8</span>
              </div>
              <p>
                {bn
                  ? "বোলিং সুপার পাওয়ার প্লেতে রান অর্ধেক গণনা করা হবে। ভাগফলে দশমিক থাকলে পরবর্তী পূর্ণ সংখ্যায় উন্নীত করা হবে।"
                  : "During a bowling Super Power Play, runs are halved. Fractional results are rounded up to the next whole number."}
              </p>
            </div>
          </div>
          <InfoBox tone="amber" title={bn ? "বিশেষ বিধান" : "Special Provision"}>
            <p>
              {bn
                ? "Super Power Play শুধু পূর্বনির্ধারিত বিশেষ ফ্রেন্ডলি ম্যাচে প্রযোজ্য। অফিশিয়াল ম্যাচে এটি ব্যবহার করা হয় না। SPP-তে NPP-এর ৪ ও ৬ ব্যবহারের সীমাবদ্ধতা নেই।"
                : "Super Power Play applies only to specially arranged friendly matches and is not used in official competition. NPP restrictions on the use of 4 and 6 do not apply."}
            </p>
          </InfoBox>
        </div>
      )}
    </div>
  );
}

function TestMatch({ lang }: { lang: Lang }) {
  const [zeroRule, setZeroRule] = useState<1 | 2>(1);
  const bn = lang === "bn";

  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="test" lang={lang} />

      <div className="fcl-subsection-heading" style={{ marginTop: 0 }}>
        <span>SECTION A — OFFICIAL TEST</span>
        <h3>{bn ? "অফিশিয়াল টেস্ট ক্রিকেট" : "Official Test Cricket"}</h3>
      </div>

      <div className="fcl-format-summary">
        <div><span>{bn ? "দিন" : "DAYS"}</span><strong>03</strong></div>
        <div><span>{bn ? "ওভার / দিন" : "OVERS / DAY"}</span><strong>15</strong></div>
        <div><span>{bn ? "ইনিংস / দল" : "INNINGS / TEAM"}</span><strong>02</strong></div>
        <div><span>{bn ? "ফলো-অন লিড" : "FOLLOW-ON LEAD"}</span><strong>30+</strong></div>
      </div>

      <RuleCollection rules={TEST_RULES} chapter="06" lang={lang} />

      <div className="fcl-subsection-heading">
        <span>SECTION B — ZERO REGULATIONS</span>
        <h3>{bn ? "জিরো রুল (০)" : "Zero Rule (0)"}</h3>
        <p>
          {bn
            ? "অফিশিয়াল টেস্টে আম্পায়ার এবং আনঅফিশিয়াল টেস্টে খেলোয়াড়রা প্রযোজ্য জিরো রুল নির্ধারণ করবেন।"
            : "The umpire selects the applicable zero rule in official Tests, while players select it in unofficial Tests."}
        </p>
      </div>

      <SegmentedControl
        value={zeroRule}
        onChange={setZeroRule}
        options={[
          { value: 1, label: bn ? "জিরো রুল ১" : "Zero Rule 1" },
          { value: 2, label: bn ? "জিরো রুল ২" : "Zero Rule 2" },
        ]}
      />

      <div className="fcl-mode-content">
        {zeroRule === 1 ? (
          <>
            <div className="fcl-provision" style={{ marginTop: 16 }}>
              <span className="fcl-provision-number">ZERO RULE 01</span>
              <h4>{bn ? "দ্বিতীয় জিরো ম্যাচে আউট" : "Dismissal on the Second Zero Match"}</h4>
              <p>
                {bn
                  ? "একই ওভারে ব্যাটার ও বোলারের ০–০ সংখ্যা দ্বিতীয়বার মিলে গেলে ব্যাটার আউট হবেন। প্রথম ০–০ ম্যাচে আউট হবে না।"
                  : "A batter is dismissed when 0–0 matches for the second time in the same over. The first matching zero does not result in a dismissal."}
              </p>
            </div>
            <div className="fcl-zero-example">
              <div className="fcl-zero-row">
                <span>BAT</span>
                {[0, 1, 1, 1, 0, 0].map((value, index) => (
                  <strong key={`bat-${index}`} className={index === 0 || index === 5 ? "highlight" : ""}>
                    {value}
                  </strong>
                ))}
              </div>
              <div className="fcl-zero-row">
                <span>BOWL</span>
                {[0, 6, 3, 3, 4, 0].map((value, index) => (
                  <strong key={`bowl-${index}`} className={index === 0 || index === 5 ? "highlight" : ""}>
                    {value}
                  </strong>
                ))}
              </div>
            </div>
            <InfoBox title={bn ? "উদাহরণের ফলাফল" : "Example Result"}>
              <p>
                {bn
                  ? "প্রথম বলে প্রথমবার ০–০ মিলেছে। ষষ্ঠ বলে আবার ০–০ মেলায় এটি দ্বিতীয় জিরো ম্যাচ এবং ব্যাটার আউট।"
                  : "The first delivery produces the first 0–0 match. The sixth delivery produces the second matching zero, resulting in a dismissal."}
              </p>
            </InfoBox>
          </>
        ) : (
          <div className="fcl-provision" style={{ marginTop: 16 }}>
            <span className="fcl-provision-number">ZERO RULE 02</span>
            <h4>{bn ? "জিরো ব্যবহারের সীমা" : "Restriction on Zero Usage"}</h4>
            <p>
              {bn
                ? "একজন ব্যাটার একটি ওভারে সর্বোচ্চ তিনবার ০ ব্যবহার করতে পারবেন। এই নিয়মে ব্যাটার ও বোলারের ০–০ মিলে গেলেও ব্যাটার আউট হবেন না।"
                : "A batter may use zero no more than three times in an over. Under this rule, a matching 0–0 does not result in dismissal."}
            </p>
          </div>
        )}
      </div>

      <div className="fcl-subsection-heading">
        <span>SECTION C — UNOFFICIAL TEST</span>
        <h3>{bn ? "আনঅফিশিয়াল টেস্ট" : "Unofficial Test Cricket"}</h3>
      </div>

      <div className="fcl-provision-grid">
        <div className="fcl-provision">
          <span className="fcl-provision-number">{bn ? "সিঙ্গেল টেস্ট" : "SINGLE TEST"}</span>
          <h4>8 Overs / 3 Wickets</h4>
          <ul className="fcl-formal-list">
            <li>{bn ? "প্রতি ইনিংসে ৩ উইকেট" : "Three wickets per innings"}</li>
            <li>{bn ? "জিরো রুল ১ অথবা ২ প্রযোজ্য" : "Zero Rule 1 or 2 applies"}</li>
            <li>{bn ? "৩০ বা বেশি রানের লিডে ফলো-অন" : "Follow-on at a lead of 30 or more"}</li>
            <li>{bn ? "নির্ধারিত ওভারে ফল না হলে ড্র" : "Draw if unfinished within the scheduled overs"}</li>
          </ul>
        </div>
        <div className="fcl-provision">
          <span className="fcl-provision-number">{bn ? "দলগত টেস্ট" : "TEAM TEST"}</span>
          <h4>12 Overs / 3 Wickets</h4>
          <ul className="fcl-formal-list">
            <li>{bn ? "২–৩ জন খেলোয়াড় নিয়ে দল" : "Teams of two to three players"}</li>
            <li>{bn ? "প্রতি ইনিংসে ৩ উইকেট" : "Three wickets per innings"}</li>
            <li>{bn ? "জিরো রুল ১ অথবা ২ প্রযোজ্য" : "Zero Rule 1 or 2 applies"}</li>
            <li>{bn ? "৩০ বা বেশি রানের লিডে ফলো-অন" : "Follow-on at a lead of 30 or more"}</li>
            <li>{bn ? "নির্ধারিত ওভারে ফল না হলে ড্র" : "Draw if unfinished within the scheduled overs"}</li>
          </ul>
        </div>
      </div>

      <div className="fcl-subsection-heading">
        <span>SECTION D — GENERAL PROVISIONS</span>
        <h3>{bn ? "টেস্টের সাধারণ বিধান" : "General Test Regulations"}</h3>
      </div>
      <RuleCollection rules={COMMON_TEST_RULES} chapter="06A" lang={lang} />
    </div>
  );
}

function ChallengeMatch({ lang }: { lang: Lang }) {
  const bn = lang === "bn";
  return (
    <div className="fcl-chapter-body">
      <AnalogChapterHead id="challenge" lang={lang} />

      <InfoBox title={bn ? "FCL চ্যালেঞ্জ ম্যাচ কী?" : "What Is an FCL Challenge Match?"}>
        <p>
          {bn
            ? "চ্যালেঞ্জ ম্যাচ হলো FCL-এর অভ্যন্তরীণ ডলার সিস্টেমের মাধ্যমে পরিচালিত একটি বিশেষ ম্যাচ। দুই পক্ষ নির্দিষ্ট পরিমাণ FCL Dollar নিয়ে প্রতিযোগিতা করে এবং ফলাফলের ভিত্তিতে সেই পরিমাণ ডলার এক পক্ষ থেকে অন্য পক্ষের অ্যাকাউন্টে স্থানান্তরিত হয়।"
            : "A Challenge Match is a special competition using FCL's internal Dollar system. Both sides agree on a designated FCL Dollar stake, which is transferred between their accounts according to the match result."}
        </p>
      </InfoBox>

      <div className="fcl-subsection-heading">
        <span>TRANSACTION EXAMPLE</span>
        <h3>{bn ? "ডলার স্থানান্তরের উদাহরণ" : "Dollar Transfer Example"}</h3>
        <p>
          {bn
            ? "ধরা যাক, Player X এবং Player Y-এর মধ্যে FCL $5,000-এর একটি চ্যালেঞ্জ ম্যাচ অনুষ্ঠিত হয়েছে।"
            : "Assume Player X and Player Y compete in a challenge match with an FCL $5,000 stake."}
        </p>
      </div>

      <div className="fcl-transaction">
        <div className="fcl-transaction-heading">
          <span>FCL CHALLENGE SETTLEMENT</span>
          <strong>STAKE: FCL $5,000</strong>
        </div>
        <div className="fcl-transaction-grid">
          <div className="fcl-transaction-player">
            <span>PLAYER X</span>
            <strong className="fcl-loss">−$5,000</strong>
            <p>{bn ? "ম্যাচে পরাজিত" : "Match Lost"}</p>
          </div>
          <div className="fcl-transaction-divider">VS</div>
          <div className="fcl-transaction-player">
            <span>PLAYER Y</span>
            <strong className="fcl-win">+$5,000</strong>
            <p>{bn ? "ম্যাচে বিজয়ী" : "Match Won"}</p>
          </div>
        </div>
        <div className="fcl-transaction-footer">
          {bn
            ? "Player X-এর অ্যাকাউন্ট থেকে FCL $5,000 বিয়োগ হবে এবং Player Y-এর অ্যাকাউন্টে FCL $5,000 যোগ হবে।"
            : "FCL $5,000 is deducted from Player X's account and credited to Player Y's account."}
        </div>
      </div>

      <div className="fcl-subsection-heading">
        <span>OFFICIAL PROCEDURES</span>
        <h3>{bn ? "চ্যালেঞ্জ ম্যাচের বিধান" : "Challenge Match Regulations"}</h3>
      </div>

      <RuleCollection rules={CHALLENGE_RULES} chapter="07" lang={lang} />

      <InfoBox tone="amber" title={bn ? "FCL Dollar সম্পর্কে গুরুত্বপূর্ণ তথ্য" : "Important Information About FCL Dollars"}>
        <p>
          {bn
            ? "এখানে বর্ণিত FCL Dollar হলো Facebook Cricket League-এর অভ্যন্তরীণ ভার্চুয়াল হিসাবের একক। এই উদাহরণ বাস্তব অর্থের লেনদেন নির্দেশ করে না।"
            : "FCL Dollars are internal virtual accounting units used within Facebook Cricket League. This example does not represent a real-money transaction."}
        </p>
      </InfoBox>
    </div>
  );
}

/* =========================================================
   MAIN PAGE — DUAL-SYSTEM RULEBOOK (DIGITAL + ANALOG)
   ========================================================= */

/* =========================================================
   FRESHER vs VETERAN ENTRY GATE & 6-MISSION ONBOARDING WIZARD
   Order:
   01. Core Rule Flashcards FIRST (Digits 0,1,2,3,4,6 · Different=Runs, Same=OUT)
   02. Live Coin Toss (Heads/Tails + Bat/Bowl First)
   03. Live 3-Ball Batting Debut
   04. Live 3-Ball Bowling & Wicket Hunt
   05. 1-Tap Quick Rule Check + FCL Online Modes Preview
   06. FCL Rookie Pass + Enter /play or Full Rulebook
   ========================================================= */

type FlashcardDef = {
  id: string;
  badge: L;
  frontIcon: string;
  frontTitle: L;
  frontPrompt: L;
  backTone: "blue" | "win" | "out";
  backHeadline: L;
  backDetail: L;
  example?: { bat: string; bowl: string; verdict: L };
};

function FclOfficialCoin({ flipping, face }: { flipping: boolean; face: "HEADS" | "TAILS" }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const CoinFace = ({ side, index,  }: { side: "HEADS" | "TAILS"; index: number }) => <div className={`fcl-rules-coin-face fcl-rules-face-${index}`}><svg viewBox="0 0 200 200" aria-label={side}>
      <defs>
        <linearGradient id={`${id}metal${index}`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#efd8af"/><stop offset=".22" stopColor="#8b6a43"/><stop offset=".48" stopColor="#c2a276"/><stop offset=".75" stopColor="#5b432c"/><stop offset="1" stopColor="#d2b187"/></linearGradient>
        <radialGradient id={`${id}field${index}`} cx="34%" cy="24%" r="84%"><stop stopColor="#bfa177"/><stop offset=".58" stopColor="#836646"/><stop offset="1" stopColor="#4a3727"/></radialGradient>
        <filter id={`${id}grain${index}`}><feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="2" seed="8"/><feColorMatrix type="saturate" values="0"/></filter>
        <filter id={`${id}relief${index}`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="-.7" dy="-.85" stdDeviation=".35" floodColor="#f8e6be" floodOpacity=".85"/><feDropShadow dx="1.25" dy="1.5" stdDeviation=".7" floodColor="#1f150d" floodOpacity=".96"/></filter>
        <clipPath id={`${id}clip${index}`}><circle cx="100" cy="100" r="91"/></clipPath>
        <path id={`${id}top${index}`} d="M 25,100 A 75,75 0 0,1 175,100"/>
        <path id={`${id}bottom${index}`} d="M 18,101 A 82,82 0 0,0 182,101"/>
      </defs>
      <circle cx="100" cy="100" r="97" fill={`url(#${id}metal${index})`} stroke="#3c2c1d" strokeWidth="2.2"/>
      <circle cx="100" cy="100" r="94.5" fill="none" stroke="#f0d9ae" strokeWidth="2"/>
      <circle cx="100" cy="100" r="91" fill={`url(#${id}field${index})`} stroke="#342518" strokeWidth="2"/>
      <rect width="200" height="200" clipPath={`url(#${id}clip${index})`} filter={`url(#${id}grain${index})`} opacity=".14" style={{mixBlendMode:'soft-light'}}/>
      <circle cx="100" cy="100" r="88.7" fill="none" stroke="#dcb98a" strokeWidth="1.9" strokeDasharray="1.1 2.2"/>
      <circle cx="100" cy="100" r="67" fill="none" stroke="#432f21" strokeWidth="2.1"/>
      <circle cx="100" cy="100" r="65.2" fill="none" stroke="#cbab80" strokeWidth=".9"/>
      <g fill="#e6cca2" fontFamily="Georgia,serif" fontWeight="700" letterSpacing=".28" filter={`url(#${id}relief${index})`}>
        <text fontSize="12.8"><textPath href={`#${id}top${index}`} startOffset="50%" textAnchor="middle" textLength="220" lengthAdjust="spacingAndGlyphs">FACEBOOK CRICKET LEAGUE</textPath></text>
        <text fontSize="10.5"><textPath href={`#${id}bottom${index}`} startOffset="50%" textAnchor="middle" textLength="180" lengthAdjust="spacingAndGlyphs">OFFICIAL FCL COIN</textPath></text>
      </g>
      <image href="/fcl-rules-coin-logo.webp" x="78" y="40" width="44" height="44" style={{filter:'grayscale(1) sepia(.9) contrast(1.25) brightness(1.04) drop-shadow(.8px .8px 1px #1f150d)'}}/>
      <g transform="translate(14 20) scale(.86)" fill="#d5ba90" stroke="#ecd6ac" strokeWidth=".75" filter={`url(#${id}relief${index})`}>
      {side==='HEADS' ? <>
        <circle cx="92" cy="79" r="6.4"/>
        <path d="M89 88 Q98 84 102 91 L107 106 L100 111 L95 99 L90 113 L78 129 L71 126 L82 108 L83 95 Z"/>
        <path d="M95 93 L110 87 L119 74 L124 77 L114 92 L101 99 Z"/>
        <path d="M115 80 L127 66 Q131 63 134 66 L137 69 L121 84 Z"/>
        <path d="M96 106 L105 120 L118 126 L115 132 L101 127 L92 114 Z"/>
      </> : <>
        <rect x="82" y="79" width="5.5" height="51" rx="2"/>
        <rect x="96" y="79" width="5.5" height="51" rx="2"/>
        <rect x="110" y="79" width="5.5" height="51" rx="2"/>
        <rect x="80" y="75" width="21" height="3.8" rx="1.9"/>
        <rect x="101" y="75" width="18" height="3.8" rx="1.9"/>
        <path d="M78 126 L108 93 L113 88 L117 91 L112 97 L86 132 Z"/>
        <circle cx="122" cy="113" r="11.8"/>
        <path d="M116 103 Q128 111 126 122 M119 102 Q131 110 129 120" fill="none" stroke="#664d32" strokeWidth="1.6"/>
      </>}
      </g>
      <text x="100" y="151" textAnchor="middle" fill="#efd8ac" fontFamily="Georgia,serif" fontSize="17" fontWeight="700" letterSpacing="1.35" filter={`url(#${id}relief${index})`}>{side}</text>
    </svg></div>;

  if (!flipping) {
    return <div className="fcl-rules-coin-flight"><div className={`fcl-rules-coin ${face==='TAILS'?'is-tails':''}`}><CoinFace side={face} index={0} /></div></div>;
  }

  return <div className="fcl-rules-coin-flight is-flipping"><div className={`fcl-rules-coin ${face==='TAILS'?'is-tails':''}`}>
    <CoinFace side="HEADS" index={0} />
    <CoinFace side="TAILS" index={1} />
  </div></div>;
}

const CORE_FLASHCARDS: FlashcardDef[] = [
  {
    id: "digits",
    badge: text("ফ্ল্যাশকার্ড ০১ · ডিজিট", "FLASHCARD 01 · DIGITS"),
    frontIcon: "🔢",
    frontTitle: text("কোন কোন ডিজিট দিয়ে খেলা হয়?", "Which Digits Can You Pick?"),
    frontPrompt: text("ট্যাপ করে উত্তর ও নিয়ম দেখুন", "Tap to reveal the allowed digits"),
    backTone: "blue",
    backHeadline: text("0, 1, 2, 3, 4, 6 — (5 নেই!)", "0, 1, 2, 3, 4, 6 — (No 5!)"),
    backDetail: text(
      "প্রতিটি ডিজিটই একটা বল/ব্যাট হিসেবে গণ্য হয়। ব্যাটিং ও বোলিং—দুই ক্ষেত্রেই প্রতি বলে এই ৬টি ডিজিট থেকে যেকোনো ১টি বেছে নিতে হয়, আর যেকোনো ডিজিট একাধিকবারও ব্যবহার করা যায়। ৫ ডিজিট নেই!",
      "Each digit counts as one ball (one delivery). For both batting and bowling, pick any 1 of these 6 digits per ball — and any digit can be reused again and again. Digit 5 does not exist!"
    ),
  },
  {
    id: "runs",
    badge: text("ফ্ল্যাশকার্ড ০২ · রান", "FLASHCARD 02 · RUNS"),
    frontIcon: "🟢",
    frontTitle: text("ডিজিট না মিললে কী হয়?", "What If the Digits Don't Match?"),
    frontPrompt: text("উদাহরণ: ব্যাটার দিল 6, বোলার দিল 4 — ট্যাপ করুন!", "Example: Batter 6, Bowler 4 — Tap!"),
    backTone: "win",
    backHeadline: text("ডিজিট না মিললে = রান! (+6 রান)", "Different Digits = RUNS! (+6)"),
    backDetail: text(
      "ব্যাটসম্যান ও বোলারের ডিজিট আলাদা হলেই ব্যাটসম্যানের বেছে নেওয়া ডিজিটটি সরাসরি তার রানে যোগ হয়ে যায়!",
      "Whenever batter and bowler pick different digits, the batter scores their chosen digit as runs!"
    ),
    example: { bat: "6", bowl: "4", verdict: text("আলাদা → +6 রান!", "Different → +6 RUNS!") },
  },
  {
    id: "out",
    badge: text("ফ্ল্যাশকার্ড ০৩ · আউট", "FLASHCARD 03 · OUT"),
    frontIcon: "🔴",
    frontTitle: text("ডিজিট মিলে গেলে কী হয়?", "What If Both Digits Match?"),
    frontPrompt: text("উদাহরণ: ব্যাটার দিল 4, বোলারও দিল 4 — ট্যাপ করুন!", "Example: Batter 4, Bowler 4 — Tap!"),
    backTone: "out",
    backHeadline: text("ডিজিট মিলে গেলে = OUT! (০ রান)", "Matching Digits = OUT! (0 Runs)"),
    backDetail: text(
      "একই বলে ব্যাটসম্যান আর বোলার হুবহু একই ডিজিট বেছে নিলে ব্যাটসম্যান সরাসরি আউট—সেই বলে কোনো রান হয় না!",
      "If batter and bowler pick the exact same digit on the same ball, the batter is OUT immediately!"
    ),
    example: { bat: "4", bowl: "4", verdict: text("মিলে গেছে → OUT!", "Matched → OUT!") },
  },
];

const FRESHER_MODES_PREVIEW: { icon: string; name: string; sub: L; color: string }[] = [
  { icon: "⚔️", name: "Play Online", sub: text("রুম কোডে 1v1 ও লাইভ ম্যাচ", "Room-code 1v1 & Watch Live"), color: "#fb923c" },
  { icon: "🐯", name: "Practice vs Autobot", sub: text("AI বটের সাথে প্র্যাকটিস ও র‍্যাঙ্কিং", "Practice vs AI & Monthly Rank"), color: "#a855f7" },
  { icon: "🏟️", name: "Team Match", sub: text("৫v৫ থেকে ১১v১১ স্কোয়াড যুদ্ধ", "5v5 to 11v11 Squad Battles"), color: "#06b6d4" },
  { icon: "🏆", name: "Tournaments", sub: text("Solo নকআউট ও Team লিগ কাপ", "Solo Knockout & Team Leagues"), color: "#eab308" },
  { icon: "🛡️", name: "The Test", sub: text("বহুদিনের ক্লাসিক টেস্ট ম্যাচ", "Multi-day Classic Test Match"), color: "#f43f5e" },
  { icon: "🔨", name: "AucFCL Draft", sub: text("লাইভ বিড করে নিজের স্কোয়াড গড়া", "Live Bidding Player Auction"), color: "#f97316" },
];

function RulesEntryGate({
  lang,
  onLangChange,
  onChooseFresher,
  onChooseVeteran,
}: {
  lang: Lang;
  onLangChange: (l: Lang) => void;
  onChooseFresher: () => void;
  onChooseVeteran: () => void;
}) {
  const bn = lang === "bn";

  return (
    <section className="fcl-gate-section">
      <div className="fcl-container">
        {/* Top Bar */}
        <div className="fcl-hero-top">
          <div className="fcl-brand">
            <div className="fcl-brand-mark">
              <img src="/fcl-logo.png" alt="FCL" width={30} height={30} />
            </div>
            <div className="fcl-brand-copy">
              <strong>FCL ARENA · OFFICIAL RULES</strong>
              <span>EST. 27 FEB 2013 · DIGITAL &amp; ANALOG</span>
            </div>
          </div>

          <div className="fcl-top-actions">
            <Link href="/" className="fcl-home-back-btn">
              ← {bn ? "হোম" : "Home"}
            </Link>
            <div className="fcl-language-switch" role="group" aria-label="Select language">
              <button
                type="button"
                onClick={() => onLangChange("bn")}
                className={bn ? "active" : ""}
                aria-pressed={bn}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onLangChange("en")}
                className={!bn ? "active" : ""}
                aria-pressed={!bn}
              >
                English
              </button>
            </div>
          </div>
        </div>

        {/* Center Choice Showcase */}
        <div className="fcl-gate-center">
          <div className="fcl-hero-eyebrow">
            <span className="fcl-live-dot" />
            {bn
              ? "স্বাগতম Facebook Cricket League-এ · আপনার পথ বেছে নিন"
              : "WELCOME TO FACEBOOK CRICKET LEAGUE · CHOOSE YOUR PATH"}
          </div>

          <h1 className="fcl-gate-title">
            {bn ? (
              <>
                আপনি কি FCL-এ <span>নতুন</span>, নাকি <span>পুরাতন</span> সদস্য?
              </>
            ) : (
              <>
                Are You <span>New to FCL</span> or a <span>Returning Member</span>?
              </>
            )}
          </h1>

          <p className="fcl-gate-sub">
            {bn
              ? "নতুন হলে মজার ফ্ল্যাশকার্ড, কয়েন টস আর মিনি ম্যাচ খেলে ১ মিনিটেই পুরো খেলা শিখে নিন। আর আগে থেকে খেললে সরাসরি মূল রুলবুকে ঢুকে পড়ুন!"
              : "If you're new, learn the game in 1 minute with interactive flashcards, a coin toss & mini match. Already play FCL? Jump straight to the full rulebook!"}
          </p>

          <div className="fcl-gate-grid">
            {/* OPTION 1: FRESHER */}
            <button
              type="button"
              onClick={onChooseFresher}
              className="fcl-gate-card is-fresher"
            >
              <div className="fcl-gate-card-top">
                <span className="fcl-gate-icon">🆕</span>
                <span className="fcl-gate-pill is-hot">
                  {bn ? "✨ নতুনদের জন্য সেরা · ১ মিনিট" : "✨ RECOMMENDED · 1 MIN"}
                </span>
              </div>

              <h2>{bn ? "আমি নতুন (Fresher)" : "I'm New (Fresher)"}</h2>
              <p>
                {bn
                  ? "কোনো বড় লেখা নয়! ৬টি মজার ধাপে ফ্ল্যাশকার্ডে মূল নিয়ম, কয়েন টস, ব্যাটিং ও বোলিং মিনি ম্যাচ খেলে হাতে-কলমে FCL শিখুন।"
                  : "No long walls of text! Learn FCL hands-on in 6 fun steps: rule flashcards, live coin toss, batting & bowling mini match."}
              </p>

              <div className="fcl-gate-steps-preview">
                <span>🃏 {bn ? "ফ্ল্যাশকার্ড" : "Flashcards"}</span>
                <span>🪙 {bn ? "টস" : "Toss"}</span>
                <span>🏏 {bn ? "ব্যাটিং" : "Bat"}</span>
                <span>🎯 {bn ? "বোলিং" : "Bowl"}</span>
                <span>🏆 {bn ? "পাস" : "Pass"}</span>
              </div>

              <div className="fcl-gate-cta is-gold">
                <span>{bn ? "খেলতে খেলতে নিয়ম শিখুন" : "Start Interactive 6-Step Guide"}</span>
                <b>→</b>
              </div>
            </button>

            {/* OPTION 2: VETERAN / EXISTING MEMBER */}
            <button
              type="button"
              onClick={onChooseVeteran}
              className="fcl-gate-card is-veteran"
            >
              <div className="fcl-gate-card-top">
                <span className="fcl-gate-icon">🏆</span>
                <span className="fcl-gate-pill">
                  {bn ? "ডিজিটাল + অ্যানালগ রুলবুক" : "FULL DUAL-ERA RULEBOOK"}
                </span>
              </div>

              <h2>{bn ? "আমি পুরাতন (FCL Member)" : "I'm an FCL Member"}</h2>
              <p>
                {bn
                  ? "আমি FCL-এর মূল খেলা জানি—সরাসরি বর্তমান ডিজিটাল প্ল্যাটফর্ম (৭ সেক্টর + অকশন রুলস) এবং ২০১৩–২৬ অ্যানালগ রুলবুকে যেতে চাই।"
                  : "I already know FCL — take me straight to the full Digital System (7 sections + Auction Rules) and 2013–26 Analog Heritage rulebook."}
              </p>

              <div className="fcl-gate-steps-preview">
                <span>⚡ {bn ? "ডিজিটাল (৭ সেক্টর)" : "Digital (7)"}</span>
                <span>🔨 {bn ? "অকশন রুলস" : "Auction"}</span>
                <span>🏛️ {bn ? "অ্যানালগ (৭ অধ্যায়)" : "Analog (7)"}</span>
              </div>

              <div className="fcl-gate-cta is-outline">
                <span>{bn ? "সরাসরি পূর্ণাঙ্গ রুলবুক দেখুন" : "Open Full Rulebook Directly"}</span>
                <b>→</b>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function FresherOnboardingWizard({
  lang,
  onLangChange,
  onCompleteToRules,
  onBackToGate,
}: {
  lang: Lang;
  onLangChange: (l: Lang) => void;
  onCompleteToRules: () => void;
  onBackToGate: () => void;
}) {
  const bn = lang === "bn";
  const TOTAL_STEPS = 6;
  const [step, setStep] = useState<number>(1);

  // Mission 1: Core Rule Flashcards (all 3 revealed or flippable)
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({
    digits: true,
    runs: false,
    out: false,
  });

  // Mission 2: Live Coin Toss
  const [tossCall, setTossCall] = useState<"heads" | "tails" | null>(null);
  const [tossSpinning, setTossSpinning] = useState(false);
  const [tossResult, setTossResult] = useState<"heads" | "tails" | null>(null);
  const [tossChoice, setTossChoice] = useState<"bat" | "bowl" | null>(null);

  // Mission 3: 6-Ball (1.0 Ov) Batting Debut
  const [batBalls, setBatBalls] = useState<SimBall[]>([]);

  // Mission 4: 6-Ball (1.0 Ov) Bowling Wicket Hunt
  const [bowlBalls, setBowlBalls] = useState<SimBall[]>([]);

  // Mission 5: 1-Tap Quick Rule Check
  const [quizChoice, setQuizChoice] = useState<"A" | "B" | "C" | null>(null);

  const batRuns = batBalls.reduce((s, b) => s + b.runs, 0);
  const batWkts = batBalls.filter((b) => b.out).length;
  const bowlWkts = bowlBalls.filter((b) => b.out).length;
  const bowlRunsConceded = bowlBalls.reduce((s, b) => s + b.runs, 0);

  const batOversText = formatOverText(batBalls.length);
  const bowlOversText = formatOverText(bowlBalls.length);

  const allFlashcardsSeen = Boolean(flippedCards.digits && flippedCards.runs && flippedCards.out);
  const batDone = batBalls.length >= 6;
  const bowlDone = bowlBalls.length >= 6;
  const quizPassed = quizChoice === "B";

  const toggleFlashcard = (id: string) => {
    setFlippedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const revealAllFlashcards = () => {
    setFlippedCards({ digits: true, runs: true, out: true });
  };

  const handleCoinToss = (call: "heads" | "tails") => {
    if (tossSpinning) return;
    setTossCall(call);
    setTossResult(null);
    setTossChoice(null);
    setTossSpinning(true);
    window.setTimeout(() => {
      // Friendly fresher toss: always lands on their call so they get to pick Bat/Bowl First!
      setTossResult(call);
      setTossSpinning(false);
    }, 750);
  };

  const handleBatPick = (digit: number) => {
    if (batDone) return;
    const bowl = DIGITAL_DIGITS[Math.floor(Math.random() * DIGITAL_DIGITS.length)];
    const out = digit === bowl;
    setBatBalls((prev) => [...prev, { bat: digit, bowl, out, runs: out ? 0 : digit }]);
  };

  const handleBowlPick = (bowlerDigit: number) => {
    if (bowlDone) return;
    // Slight friendly boost on final ball if fresher hasn't taken a wicket yet so they feel the thrill!
    let batterDigit: number = DIGITAL_DIGITS[Math.floor(Math.random() * DIGITAL_DIGITS.length)];
    if (bowlBalls.length === 5 && bowlWkts === 0 && Math.random() < 0.65) {
      batterDigit = bowlerDigit;
    }
    const out = batterDigit === bowlerDigit;
    setBowlBalls((prev) => [...prev, { bat: batterDigit, bowl: bowlerDigit, out, runs: out ? 0 : batterDigit }]);
  };

  const resetJourney = () => {
    setStep(1);
    setFlippedCards({ digits: true, runs: false, out: false });
    setTossCall(null);
    setTossResult(null);
    setTossChoice(null);
    setBatBalls([]);
    setBowlBalls([]);
    setQuizChoice(null);
  };

  const goToStep = (next: number) => {
    setStep(Math.max(1, Math.min(TOTAL_STEPS, next)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const STEP_LABELS: L[] = [
    text("ফ্ল্যাশকার্ড", "Flashcards"),
    text("কয়েন টস", "Coin Toss"),
    text("ব্যাটিং", "Batting"),
    text("বোলিং", "Bowling"),
    text("কুইক চেক", "Quick Check"),
    text("Rookie পাস", "Rookie Pass"),
  ];

  return (
    <section className="fcl-wiz-section">
      <div className="fcl-container fcl-wiz-container">
        {/* Top Navigation + Progress */}
        <div className="fcl-wiz-topbar">
          <button type="button" onClick={onBackToGate} className="fcl-wiz-back">
            ← {bn ? "অপশন বদলান" : "Change Path"}
          </button>

          <div className="fcl-wiz-top-right">
            <button type="button" onClick={onCompleteToRules} className="fcl-wiz-skip">
              {bn ? "স্কিপ করে মূল রুলবুকে যান →" : "Skip to Full Rulebook →"}
            </button>
            <div className="fcl-language-switch" role="group" aria-label="Select language">
              <button
                type="button"
                onClick={() => onLangChange("bn")}
                className={bn ? "active" : ""}
                aria-pressed={bn}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onLangChange("en")}
                className={!bn ? "active" : ""}
                aria-pressed={!bn}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* Visual 6-Mission Progress Stepper */}
        <div className="fcl-wiz-stepper">
          <div className="fcl-wiz-step-meta">
            <span>
              🎯 {bn ? `মিশন ${step} / ${TOTAL_STEPS}` : `MISSION ${step} / ${TOTAL_STEPS}`}
            </span>
            <strong>{STEP_LABELS[step - 1][lang]}</strong>
          </div>
          <div className="fcl-wiz-bar">
            <div style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
          </div>
          <div className="fcl-wiz-dots">
            {STEP_LABELS.map((lbl, idx) => {
              const num = idx + 1;
              const isCurrent = num === step;
              const isDone = num < step;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => goToStep(num)}
                  className={`fcl-wiz-dot ${isCurrent ? "is-cur" : isDone ? "is-done" : ""}`}
                >
                  <b>{isDone ? "✓" : `0${num}`}</b>
                  <span>{lbl[lang]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Chamfered Mission Card */}
        <div className="fcl-cut-frame is-cyan">
          <div className="fcl-cut-inner fcl-wiz-card" key={`step-${step}-${lang}`}>
            {/* ==================== MISSION 1: CORE RULE FLASHCARDS FIRST ==================== */}
            {step === 1 && (
              <div className="fcl-wiz-body">
                <div className="fcl-wiz-head">
                  <span className="fcl-step-tag">
                    🃏 {bn ? "মিশন ০১ · খেলার আগে মূল নিয়ম (ফ্ল্যাশকার্ড)" : "MISSION 01 · CORE RULES FIRST (FLASHCARDS)"}
                  </span>
                  <h2>
                    {bn
                      ? "আগে ৩টি ফ্ল্যাশকার্ডে ডিজিট ক্রিকেটের মূল নিয়ম বুঝে নিন!"
                      : "Master Digit Cricket First with 3 Quick Flashcards!"}
                  </h2>
                  <p>
                    {bn
                      ? "FCL (২০১৩ থেকে) হলো ১০০% ফ্রি অনলাইন ডিজিট ক্রিকেট। প্রতিটি কার্ডে ট্যাপ করে মূল নিয়মটা জেনে নিন—তারপরই আমরা কয়েন টস আর লাইভ মিনি ম্যাচ খেলব!"
                      : "FCL (est. 2013) is 100% free online Digit Cricket. Tap each flashcard below to lock in the core rule — then we'll jump into the coin toss & live mini match!"}
                  </p>
                </div>

                {/* 3 Interactive Flashcards */}
                <div className="fcl-fc-grid">
                  {CORE_FLASHCARDS.map((fc) => {
                    const revealed = !!flippedCards[fc.id];
                    return (
                      <button
                        key={fc.id}
                        type="button"
                        onClick={() => toggleFlashcard(fc.id)}
                        className={`fcl-fc-card ${revealed ? `is-revealed is-tone-${fc.backTone}` : ""}`}
                      >
                        <div className="fcl-fc-top">
                          <span className="fcl-fc-badge">{fc.badge[lang]}</span>
                          <span className="fcl-fc-state">
                            {revealed
                              ? bn
                                ? "✓ দেখা হয়েছে"
                                : "✓ Revealed"
                              : bn
                              ? "👆 ট্যাপ করুন"
                              : "👆 Tap to flip"}
                          </span>
                        </div>

                        {!revealed ? (
                          <div className="fcl-fc-front">
                            <span className="fcl-fc-big-icon">{fc.frontIcon}</span>
                            <h3>{fc.frontTitle[lang]}</h3>
                            <p>{fc.frontPrompt[lang]}</p>
                          </div>
                        ) : (
                          <div className="fcl-fc-back">
                            <div className="fcl-fc-back-head">
                              <span>{fc.frontIcon}</span>
                              <h3>{fc.backHeadline[lang]}</h3>
                            </div>
                            <p>{fc.backDetail[lang]}</p>
                            {fc.example && (
                              <div className="fcl-fc-example">
                                <span>BAT {fc.example.bat}</span>
                                <i>vs</i>
                                <span>BOWL {fc.example.bowl}</span>
                                <b>{fc.example.verdict[lang]}</b>
                              </div>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="fcl-wiz-footer">
                  {!allFlashcardsSeen ? (
                    <button type="button" onClick={revealAllFlashcards} className="fcl-wiz-ghost-btn">
                      👀 {bn ? "সব ফ্ল্যাশকার্ড একসাথে দেখুন" : "Reveal All Flashcards"}
                    </button>
                  ) : (
                    <span className="fcl-wiz-ready-note">
                      ✅ {bn ? "দারুণ! মূল নিয়ম একদম পরিষ্কার!" : "Awesome! Core rules mastered!"}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      revealAllFlashcards();
                      goToStep(2);
                    }}
                    className="fcl-wiz-next-btn"
                  >
                    <span>
                      🪙 {bn ? "বুঝেছি! এবার কয়েন টসে যাই" : "Got It! Go to Coin Toss"}
                    </span>
                    <b>→</b>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== MISSION 2: LIVE COIN TOSS ==================== */}
            {step === 2 && (
              <div className="fcl-wiz-body">
                <div className="fcl-wiz-head">
                  <span className="fcl-step-tag">
                    🪙 {bn ? "মিশন ০২ · ম্যাচের শুরু — কয়েন টস" : "MISSION 02 · MATCH START — THE COIN TOSS"}
                  </span>
                  <h2>
                    {bn
                      ? "এবার আপনার প্রথম ম্যাচের টস করুন!"
                      : "Flip the Coin for Your First Match!"}
                  </h2>
                  <p>
                    {bn
                      ? "FCL Online অ্যাপে প্রতিটি ম্যাচের আগে অফিসিয়াল কয়েন টস হয়। Heads বা Tails বেছে কয়েন ফ্লিপ করুন!"
                      : "Every match in FCL Online starts with an official coin toss. Call Heads or Tails to flip!"}
                  </p>
                </div>

                <div className="fcl-toss-arena">
                  <FclOfficialCoin
                    flipping={tossSpinning}
                    face={tossResult === "tails" ? "TAILS" : "HEADS"}
                  />

                  {!tossResult ? (
                    <div className="fcl-toss-btns">
                      <button
                        type="button"
                        disabled={tossSpinning}
                        onClick={() => handleCoinToss("heads")}
                        className="fcl-toss-call-btn"
                      >
                        🪙 {bn ? "Heads কল করুন" : "Call Heads"}
                      </button>
                      <button
                        type="button"
                        disabled={tossSpinning}
                        onClick={() => handleCoinToss("tails")}
                        className="fcl-toss-call-btn is-alt"
                      >
                        🪙 {bn ? "Tails কল করুন" : "Call Tails"}
                      </button>
                    </div>
                  ) : (
                    <div className="fcl-toss-result-box">
                      <p className="fcl-toss-win-msg">
                        🎉{" "}
                        {bn
                          ? `কয়েন পড়েছে ${tossResult.toUpperCase()} — আপনি টসে জিতেছেন! কী বেছে নেবেন?`
                          : `It's ${tossResult.toUpperCase()} — You won the toss! What will you choose?`}
                      </p>
                      <div className="fcl-toss-btns">
                        <button
                          type="button"
                          onClick={() => setTossChoice("bat")}
                          className={`fcl-toss-pick-btn ${tossChoice === "bat" ? "active" : ""}`}
                        >
                          🏏 {bn ? "আগে ব্যাটিং (Bat First)" : "Bat First"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTossChoice("bowl")}
                          className={`fcl-toss-pick-btn ${tossChoice === "bowl" ? "active" : ""}`}
                        >
                          🎯 {bn ? "আগে বোলিং (Bowl First)" : "Bowl First"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="fcl-wiz-footer">
                  <button type="button" onClick={() => goToStep(1)} className="fcl-wiz-ghost-btn">
                    ← {bn ? "ফ্ল্যাশকার্ড" : "Back"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="fcl-wiz-next-btn"
                  >
                    <span>
                      🏏 {bn ? "ম্যাচ শুরু করুন (ব্যাটিং ডেবিউ)" : "Start Mini Match (Batting)"}
                    </span>
                    <b>→</b>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== MISSION 3: 6-BALL (1.0 OV) LIVE BATTING DEBUT ==================== */}
            {step === 3 && (
              <div className="fcl-wiz-body">
                <div className="fcl-wiz-head">
                  <span className="fcl-step-tag">
                    🏏 {bn ? "মিশন ০৩ · আপনার ব্যাটিং ডেবিউ (১ ওভার · ৬ বল)" : "MISSION 03 · YOUR BATTING DEBUT (1 OVER · 6 BALLS)"}
                  </span>
                  <h2>
                    {bn
                      ? "এবার ব্যাট হাতে পূর্ণ ১ ওভার (৬ বল) খেলুন!"
                      : "Face a Full 1 Over (6 Balls) — Pick Digits & Score Big!"}
                  </h2>
                  <p>
                    {bn
                      ? "প্রতিটি বল একে একে খেলুন — বোলারের ডিজিটের সাথে না মিললেই আপনার ডিজিট = রান, আর মিলে গেলে OUT!"
                      : "Play all 6 balls of the over — different digit = RUNS, matching digit = OUT!"}
                  </p>
                </div>

                <div className="fcl-mini-match-box">
                  <div className="fcl-mini-scorebar">
                    <span>{bn ? "আপনার ব্যাটিং স্কোর" : "YOUR BATTING SCORE"}</span>
                    <strong>
                      {batRuns}/{batWkts}{" "}
                      <small>({batOversText} Ov)</small>
                    </strong>
                  </div>

                  <div className="fcl-mini-6balls">
                    {[0, 1, 2, 3, 4, 5].map((i) => {
                      const b = batBalls[i];
                      return (
                        <div
                          key={i}
                          className={`fcl-sim-ball ${
                            !b ? "is-empty" : b.out ? "is-out" : b.runs >= 4 ? "is-boundary" : "is-run"
                          }`}
                        >
                          <small>{bn ? BALL_ORDINALS_BN[i] : `BALL ${i + 1}`}</small>
                          <strong>{!b ? "—" : b.out ? "OUT!" : b.runs === 0 ? "DOT" : `+${b.runs}`}</strong>
                          <span>
                            {b
                              ? bn
                                ? `ব্যাট ${b.bat} · বোল ${b.bowl}`
                                : `Bat ${b.bat} · Bowl ${b.bowl}`
                              : bn
                              ? "বাকি"
                              : "WAIT"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className={`fcl-sim-status ${batDone ? "is-done" : ""}`}>
                    {batDone ? (
                      <p>
                        🎉{" "}
                        {bn
                          ? `চমৎকার ব্যাটিং ডেবিউ! ১ ওভার শেষে আপনার স্কোর ${batRuns}/${batWkts} (${batOversText} Ov)। এবার পূর্ণ ১ ওভার বোলিংয়ে উইকেট নেওয়ার পালা!`
                          : `Great batting debut! Final score: ${batRuns}/${batWkts} (${batOversText} Ov). Now bowl a full over!`}
                      </p>
                    ) : batBalls.length > 0 ? (
                      (() => {
                        const lb = batBalls[batBalls.length - 1];
                        return (
                          <p>
                            {lb.out
                              ? bn
                                ? `🔴 ওহ! আপনি ${lb.bat} দিয়েছেন, বোলারও ${lb.bowl} দিয়েছে — মিলে যাওয়ায় OUT!`
                                : `🔴 Oh! Both picked ${lb.bat} — Matched = OUT!`
                              : lb.runs === 0
                              ? bn
                                ? `⚪ ডট বল! আপনি ${lb.bat}, বোলার ${lb.bowl} — কোনো রান হয়নি।`
                                : `⚪ Dot ball! You ${lb.bat}, bowler ${lb.bowl} — 0 runs.`
                              : bn
                              ? `🟢 দারুণ শট! আপনি ${lb.bat}, বোলার ${lb.bowl} — আলাদা হওয়ায় +${lb.runs} রান!`
                              : `🟢 Cracking shot! You ${lb.bat}, bowler ${lb.bowl} — +${lb.runs} runs!`}
                          </p>
                        );
                      })()
                    ) : (
                      <p>
                        👇 {bn ? "ব্যাট করতে নিচের 0, 1, 2, 3, 4, 6 থেকে ১ম বলের ডিজিট বাছুন:" : "Tap a digit below (0, 1, 2, 3, 4, 6) to play Ball 1:"}
                      </p>
                    )}
                  </div>

                  <div className="fcl-sim-keypad-row">
                    <div className="fcl-sim-keypad">
                      {DIGITAL_DIGITS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={batDone}
                          onClick={() => handleBatPick(d)}
                          className={`fcl-digit-key ${d === 4 || d === 6 ? "is-hot" : ""}`}
                        >
                          {d}
                        </button>
                      ))}
                      <span className="fcl-digit-key is-banned">5</span>
                    </div>
                    <div className="fcl-sim-actions">
                      {batBalls.length > 0 && !batDone && (
                        <button
                          type="button"
                          onClick={() => setBatBalls((p) => p.slice(0, -1))}
                          className="fcl-mini-btn"
                        >
                          ↩ Back
                        </button>
                      )}
                      {batDone && (
                        <button
                          type="button"
                          onClick={() => setBatBalls([])}
                          className="fcl-mini-btn"
                        >
                          ↻ {bn ? "আবার ১ ওভার ব্যাট করুন" : "Bat Again"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="fcl-wiz-footer">
                  <button type="button" onClick={() => goToStep(2)} className="fcl-wiz-ghost-btn">
                    ← {bn ? "কয়েন টস" : "Back"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="fcl-wiz-next-btn"
                  >
                    <span>
                      🎯 {bn ? "এবার ১ ওভার বোলিং করুন" : "Next: Bowl 1 Over"}
                    </span>
                    <b>→</b>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== MISSION 4: 6-BALL (1.0 OV) BOWLING & WICKET HUNT ==================== */}
            {step === 4 && (
              <div className="fcl-wiz-body">
                <div className="fcl-wiz-head">
                  <span className="fcl-step-tag">
                    🎯 {bn ? "মিশন ০৪ · বোলিং ও উইকেট হান্ট (১ ওভার · ৬ বল)" : "MISSION 04 · BOWLING & WICKET HUNT (1 OVER · 6 BALLS)"}
                  </span>
                  <h2>
                    {bn
                      ? "এবার আপনি বোলার! ৬ বলে ব্যাটসম্যানের ডিজিট মিলিয়ে আউট করুন!"
                      : "Now You're Bowling! Deliver a Full 6-Ball Over & Hunt Wickets!"}
                  </h2>
                  <p>
                    {bn
                      ? "বোলিংয়ের সময় প্রতিপক্ষ ব্যাটসম্যান কোন ডিজিট দিতে পারে তা অনুমান করুন—মিলে গেলেই সরাসরি উইকেট!"
                      : "Predict what digit the batter will pick — match their digit and BOOM, instant wicket!"}
                  </p>
                </div>

                <div className="fcl-mini-match-box">
                  <div className="fcl-mini-scorebar">
                    <span>{bn ? "আপনার বোলিং ফিগার (উইকেট/রান)" : "YOUR BOWLING FIGURES (W/R)"}</span>
                    <strong>
                      {bowlWkts}/{bowlRunsConceded}{" "}
                      <small>({bowlOversText} Ov)</small>
                    </strong>
                  </div>

                  <div className="fcl-mini-6balls">
                    {[0, 1, 2, 3, 4, 5].map((i) => {
                      const b = bowlBalls[i];
                      return (
                        <div
                          key={i}
                          className={`fcl-sim-ball ${
                            !b ? "is-empty" : b.out ? "is-boundary" : "is-run"
                          }`}
                        >
                          <small>{bn ? BALL_ORDINALS_BN[i] : `BALL ${i + 1}`}</small>
                          <strong>{!b ? "—" : b.out ? "🎯 W" : b.runs === 0 ? "DOT" : `${b.runs}R`}</strong>
                          <span>
                            {b
                              ? bn
                                ? `বোল ${b.bowl} · ব্যাট ${b.bat}`
                                : `Bowl ${b.bowl} · Bat ${b.bat}`
                              : bn
                              ? "বাকি"
                              : "WAIT"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className={`fcl-sim-status ${bowlDone ? "is-done" : ""}`}>
                    {bowlDone ? (
                      <p>
                        🔥{" "}
                        {bn
                          ? `১ ওভার বোলিং স্পেল শেষ! আপনার বোলিং ফিগার ${bowlWkts}/${bowlRunsConceded} (${bowlOversText} Ov)। ব্যাটিং-বোলিং দুটোই এখন আপনার আয়ত্তে!`
                          : `Over complete! Bowling figures: ${bowlWkts}/${bowlRunsConceded} (${bowlOversText} Ov). You now know both batting & bowling!`}
                      </p>
                    ) : bowlBalls.length > 0 ? (
                      (() => {
                        const lb = bowlBalls[bowlBalls.length - 1];
                        return (
                          <p>
                            {lb.out
                              ? bn
                                ? `🎯 বুম!! আপনি ${lb.bowl} দিলেন, ব্যাটসম্যানও ${lb.bat} দিল — দারুণ উইকেট!!`
                                : `🎯 BOOM!! Both picked ${lb.bowl} — CLEAN WICKET!!`
                              : lb.runs === 0
                              ? bn
                                ? `⚪ চমৎকার ডট বল! আপনি বোল করলেন ${lb.bowl}, ব্যাটসম্যান দিল ${lb.bat} — ০ রান!`
                                : `⚪ Great dot ball! You bowled ${lb.bowl}, batter picked ${lb.bat} — 0 runs!`
                              : bn
                              ? `⚾ আপনি বোল করলেন ${lb.bowl}, ব্যাটসম্যান খেলল ${lb.bat} — ব্যাটসম্যান ${lb.runs} রান নিল। পরের বলে মিলিয়ে দিন!`
                              : `⚾ You bowled ${lb.bowl}, batter played ${lb.bat} (${lb.runs} runs). Try matching the next ball!`}
                          </p>
                        );
                      })()
                    ) : (
                      <p>
                        👇 {bn ? "বোলিং করতে নিচের 0, 1, 2, 3, 4, 6 থেকে ১ম বলের ডিজিট বাছুন:" : "Pick a digit below to deliver Ball 1:"}
                      </p>
                    )}
                  </div>

                  <div className="fcl-sim-keypad-row">
                    <div className="fcl-sim-keypad">
                      {DIGITAL_DIGITS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={bowlDone}
                          onClick={() => handleBowlPick(d)}
                          className={`fcl-digit-key ${d === 4 || d === 6 ? "is-hot" : ""}`}
                        >
                          {d}
                        </button>
                      ))}
                      <span className="fcl-digit-key is-banned">5</span>
                    </div>
                    <div className="fcl-sim-actions">
                      {bowlBalls.length > 0 && !bowlDone && (
                        <button
                          type="button"
                          onClick={() => setBowlBalls((p) => p.slice(0, -1))}
                          className="fcl-mini-btn"
                        >
                          ↩ Back
                        </button>
                      )}
                      {bowlDone && (
                        <button
                          type="button"
                          onClick={() => setBowlBalls([])}
                          className="fcl-mini-btn"
                        >
                          ↻ {bn ? "আবার ১ ওভার বোলিং করুন" : "Bowl Again"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="fcl-wiz-footer">
                  <button type="button" onClick={() => goToStep(3)} className="fcl-wiz-ghost-btn">
                    ← {bn ? "ব্যাটিং" : "Back"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(5)}
                    className="fcl-wiz-next-btn"
                  >
                    <span>
                      ⚡ {bn ? "কুইক চেক ও গেম মোড দেখুন" : "Quick Check & Game Modes"}
                    </span>
                    <b>→</b>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== MISSION 5: QUICK CHECK + FCL ONLINE MODES ==================== */}
            {step === 5 && (
              <div className="fcl-wiz-body">
                <div className="fcl-wiz-head">
                  <span className="fcl-step-tag">
                    ⚡ {bn ? "মিশন ০৫ · কুইক চেক ও FCL Online-এর দুনিয়া" : "MISSION 05 · QUICK CHECK & FCL ONLINE MODES"}
                  </span>
                  <h2>
                    {bn
                      ? "১ সেকেন্ডের কুইক চেক + দেখে নিন কী কী খেলা যায়!"
                      : "1-Second Quick Check + Explore All Arena Modes!"}
                  </h2>
                </div>

                {/* Fun 1-Tap Quiz */}
                <div className="fcl-quiz-box">
                  <div className="fcl-quiz-q">
                    <span>❓</span>
                    <strong>
                      {bn
                        ? "প্রশ্ন: ব্যাটসম্যান দিল 4, বোলারও দিল 4 — ফলাফল কী হবে?"
                        : "Quick Check: Batter picks 4, Bowler also picks 4 — what happens?"}
                    </strong>
                  </div>

                  <div className="fcl-quiz-opts">
                    {[
                      { id: "A" as const, label: text("A · +4 রান হবে", "A · +4 Runs") },
                      { id: "B" as const, label: text("B · ব্যাটসম্যান OUT! (০ রান)", "B · Batter is OUT! (0 Runs)") },
                      { id: "C" as const, label: text("C · +8 রান হবে", "C · +8 Runs") },
                    ].map((opt) => {
                      const selected = quizChoice === opt.id;
                      const isRight = selected && opt.id === "B";
                      const isWrong = selected && opt.id !== "B";
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setQuizChoice(opt.id)}
                          className={`fcl-quiz-opt ${isRight ? "is-right" : isWrong ? "is-wrong" : ""}`}
                        >
                          {opt.label[lang]}
                        </button>
                      );
                    })}
                  </div>

                  {quizChoice && (
                    <p className={`fcl-quiz-fb ${quizPassed ? "is-right" : "is-wrong"}`}>
                      {quizPassed
                        ? bn
                          ? "✅ একদম সঠিক! ডিজিট মিলে গেলেই OUT — আপনি FCL-এর মূল নিয়ম ১০০% বুঝে ফেলেছেন!"
                          : "✅ Spot on! Matching digits = OUT — you've 100% nailed FCL's core rule!"
                        : bn
                        ? "😅 আরেকবার ভাবুন! ডিজিট হুবহু মিলে গেলে কিন্তু রান হয় না—OUT হয়! অপশন B চাপুন।"
                        : "😅 Almost! Remember: matching digits = OUT, not runs! Tap option B."}
                    </p>
                  )}
                </div>

                {/* Compact 6-Mode Preview Grid */}
                <div className="fcl-wiz-modes-label">
                  {bn
                    ? "🎮 FCL Online (www.playfcl.online)-এ যেসব মোড খেলতে পারবেন:"
                    : "🎮 Modes waiting for you inside FCL Online (www.playfcl.online):"}
                </div>
                <div className="fcl-wiz-modes-grid">
                  {FRESHER_MODES_PREVIEW.map((m) => (
                    <div
                      key={m.name}
                      className="fcl-wiz-mode-chip"
                      style={{ borderLeftColor: m.color }}
                    >
                      <span>{m.icon}</span>
                      <div>
                        <strong>{m.name}</strong>
                        <p>{m.sub[lang]}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="fcl-wiz-footer">
                  <button type="button" onClick={() => goToStep(4)} className="fcl-wiz-ghost-btn">
                    ← {bn ? "বোলিং" : "Back"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(6)}
                    className="fcl-wiz-next-btn"
                  >
                    <span>
                      🏆 {bn ? "ফাইনাল Rookie পাস নিন" : "Claim Your FCL Rookie Pass"}
                    </span>
                    <b>→</b>
                  </button>
                </div>
              </div>
            )}

            {/* ==================== MISSION 6: FCL ROOKIE PASS + VISIT FULL RULES PAGE ==================== */}
            {step === 6 && (
              <div className="fcl-wiz-body fcl-wiz-finish">
                <div className="fcl-rookie-badge">
                  <span>🏆</span>
                  <b>FCL ROOKIE PASS · UNLOCKED</b>
                </div>

                <h2>
                  {bn
                    ? "🎉 অভিনন্দন! আপনি FCL খেলার মূল নিয়ম শিখে ফেলেছেন!"
                    : "🎉 Congratulations! You've Mastered the Basics of FCL!"}
                </h2>
                <p className="fcl-finish-sub">
                  {bn
                    ? "আপনি ফ্ল্যাশকার্ডে মূল নিয়ম জেনেছেন, টস করেছেন এবং পূর্ণ ১ ওভার ব্যাটিং ও বোলিং খেলে ফেলেছেন! এবার আমাদের সম্পূর্ণ রুলস পেজটি ঘুরে দেখুন—অফিসিয়াল ম্যাচ কখন হয়, সব ফরম্যাট, গেম মোড, অকশন ও র‍্যাঙ্কিং জেনে নিয়ে সেখান থেকেই সরাসরি খেলায় নেমে পড়ুন!"
                    : "You learned the core flashcards, flipped the toss, and played a full over of batting & bowling! Now explore the full Rules page to learn match timings, formats, modes, auctions & rankings — and jump straight into live play from there!"}
                </p>

                {/* Rookie Debut Summary Card (Pro Cricket Score Format) */}
                <div className="fcl-rookie-stats">
                  <div>
                    <small>{bn ? "টস সিদ্ধান্ত" : "TOSS CALL"}</small>
                    <strong>
                      {tossChoice === "bowl"
                        ? bn
                          ? "🎯 বোলিং"
                          : "🎯 Bowl First"
                        : bn
                        ? "🏏 ব্যাটিং"
                        : "🏏 Bat First"}
                    </strong>
                  </div>
                  <div>
                    <small>{bn ? "ডেবিউ ব্যাটিং" : "DEBUT BATTING"}</small>
                    <strong>
                      {batRuns}/{batWkts} <span>({batOversText} Ov)</span>
                    </strong>
                  </div>
                  <div>
                    <small>{bn ? "ডেবিউ বোলিং" : "DEBUT BOWLING"}</small>
                    <strong>
                      {bowlWkts}/{bowlRunsConceded} <span>({bowlOversText} Ov)</span>
                    </strong>
                  </div>
                </div>

                {/* Primary Final CTA: Visit Complete Rules Page first so freshers learn timings, formats & modes */}
                <div className="fcl-finish-actions">
                  <button
                    type="button"
                    onClick={onCompleteToRules}
                    className="fcl-arena-gold-btn fcl-finish-primary"
                  >
                    <span>
                      📖 {bn ? "সম্পূর্ণ রুলস পেজ ভিজিট করুন (বিস্তারিত জানুন)" : "Visit Complete Rules Page (Explore All Details)"}
                    </span>
                    <b>→</b>
                  </button>
                  <p className="fcl-finish-hint">
                    {bn
                      ? "💡 রুলস পেজেই খেলার সময়, সব মোড, অকশন ও র‍্যাঙ্কিংয়ের পাশাপাশি সরাসরি খেলার (Play FCL) লিংক পেয়ে যাবেন।"
                      : "💡 Inside the Rules page you'll find match timings, all modes, auction & ranking rules, plus direct Play FCL invitations."}
                  </p>
                </div>

                <div className="fcl-finish-replay">
                  <button type="button" onClick={resetJourney} className="fcl-wiz-ghost-btn">
                    ↻ {bn ? "গাইডটি আবার শুরু থেকে খেলুন" : "Replay Onboarding Guide"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function RulesPage() {
  const isDark = useIsDark();

  const [lang, setLang] = useState<Lang>("bn");
  const [entryView, setEntryView] = useState<EntryView>("gate");
  const [entrySource, setEntrySource] = useState<EntrySource>("gate");
  const [fresherCompleted, setFresherCompleted] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [era, setEra] = useState<SystemEra>("digital");
  const [digitalTab, setDigitalTab] = useState<DigitalTabId>("d-overview");
  const [analogTab, setAnalogTab] = useState<AnalogTabId>("basic");

  useEffect(() => {
    try {
      const done = sessionStorage.getItem(FRESHER_DONE_KEY) === "1";
      if (done) setFresherCompleted(true);
      const params = new URLSearchParams(window.location.search);
      const qMode = (params.get("mode") || "").toLowerCase();
      if (qMode === "fresher" || qMode === "new" || qMode === "guide") {
        setEntrySource("fresher");
        setEntryView("fresher");
        return;
      }
      if (qMode === "full" || qMode === "rules" || qMode === "veteran") {
        setEntrySource("veteran");
        setEntryView("full");
        return;
      }
      setEntrySource("gate");
      setEntryView("gate");
    } catch {
      setEntrySource("gate");
      setEntryView("gate");
    }
  }, []);

  const enterFullRulebookFromVeteran = useCallback(() => {
    setEntrySource("veteran");
    setPracticeOpen(false);
    setEntryView("full");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const completeFresherToRulebook = useCallback(() => {
    try {
      sessionStorage.setItem(FRESHER_DONE_KEY, "1");
    } catch {}
    setFresherCompleted(true);
    setEntrySource("fresher");
    setPracticeOpen(false);
    setEntryView("full");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const startFresherGuide = useCallback(() => {
    setEntrySource("fresher");
    setEntryView("fresher");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const reopenGate = useCallback(() => {
    try {
      sessionStorage.removeItem(ENTRY_SESSION_KEY);
    } catch {}
    setEntrySource("gate");
    setEntryView("gate");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const bn = lang === "bn";
  const isDigital = era === "digital";

  const chapters = isDigital ? DIGITAL_CHAPTERS : ANALOG_CHAPTERS;
  const activeId = isDigital ? digitalTab : analogTab;
  const activeIndex = chapters.findIndex((c) => c.id === activeId);
  const activeChapter = chapters[activeIndex] ?? chapters[0];

  const scrollToElement = useCallback((elId: string) => {
    requestAnimationFrame(() => {
      const element = document.getElementById(elId);
      if (!element) return;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  }, []);

  const scrollToContentIfNeeded = useCallback(() => {
    requestAnimationFrame(() => {
      const element = document.getElementById("fcl-rule-content");
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.top < 64 || rect.top > window.innerHeight * 0.58) {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        element.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    });
  }, []);

  const selectChapter = useCallback(
    (id: string) => {
      if (isDigital) setDigitalTab(id as DigitalTabId);
      else setAnalogTab(id as AnalogTabId);
      scrollToContentIfNeeded();
    },
    [isDigital, scrollToContentIfNeeded]
  );

  const switchEra = useCallback((nextEra: SystemEra) => {
    setEra(nextEra);
  }, []);

  const exploreDeepRules = useCallback(
    (targetEra: SystemEra) => {
      setEra(targetEra);
      scrollToElement("fcl-deep-rules");
    },
    [scrollToElement]
  );

  const themeStyle = {
    colorScheme: isDark ? "dark" : "light",
    "--fcl-bg": isDark ? "#070c17" : "#eef2f7",
    "--fcl-bg-secondary": isDark ? "#0b1326" : "#f4f8fd",
    "--fcl-surface": isDark ? "#0e172c" : "#ffffff",
    "--fcl-surface-raised": isDark ? "#13203b" : "#e9f0f9",

    "--fcl-heading": isDark ? "#f8fafc" : "#0c1322",
    "--fcl-text": isDark ? "#cbd5e1" : "#334155",
    "--fcl-muted": isDark ? "#8fa3c0" : "#526075",
    "--fcl-subtle": isDark ? "#64748b" : "#74859d",

    "--fcl-border": isDark ? "#233354" : "#cbd5e1",
    "--fcl-border-soft": isDark ? "#1a2844" : "#e2e8f0",

    "--fcl-blue": isDark ? "#3b82f6" : "#1d5bd6",
    "--fcl-cyan": isDark ? "#38bdf8" : "#0891b2",
    "--fcl-amber": isDark ? "#fbbf24" : "#d97706",
    "--fcl-green": isDark ? "#34d399" : "#059669",
    "--fcl-blue-soft": isDark ? "rgba(56,189,248,0.12)" : "rgba(29,91,214,0.08)",

    "--fcl-info": isDark ? "rgba(59,130,246,0.11)" : "#eff6ff",
    "--fcl-info-border": isDark ? "rgba(56,189,248,0.30)" : "#bfdbfe",

    "--fcl-shadow": isDark
      ? "0 20px 56px rgba(0,0,0,0.46)"
      : "0 16px 42px rgba(15,23,42,0.07)",
  } as CSSProperties;

  const renderContent = () => {
    if (isDigital) {
      switch (digitalTab) {
        case "d-overview":
          return <DigitalOverview lang={lang} onJumpDemo={() => scrollToElement("fcl-fresher-demo")} />;
        case "d-howto":
          return <DigitalHowTo lang={lang} />;
        case "d-modes":
          return <DigitalModes lang={lang} onOpenAuction={() => selectChapter("d-auction")} />;
        case "d-formats":
          return <DigitalFormats lang={lang} />;
        case "d-ranking":
          return <DigitalRanking lang={lang} />;
        case "d-profile":
          return <DigitalProfile lang={lang} />;
        case "d-auction":
          return <DigitalAuction lang={lang} />;
      }
    } else {
      switch (analogTab) {
        case "basic":
          return <BasicRules lang={lang} />;
        case "formats":
          return <MatchFormats lang={lang} />;
        case "single":
          return <SingleMatch lang={lang} />;
        case "team":
          return <TeamMatch lang={lang} />;
        case "power":
          return <PowerPlay lang={lang} />;
        case "test":
          return <TestMatch lang={lang} />;
        case "challenge":
          return <ChallengeMatch lang={lang} />;
      }
    }
    return null;
  };

  return (
    <div
      className={`fcl-rulebook ${isDark ? "fcl-dark" : "fcl-light"} ${
        isDigital ? "era-digital" : "era-analog"
      }`}
      style={themeStyle}
    >
      {/* AUTHENTIC FCL HOME ARENA BACKDROP (Stadium + Tactical Grid + Spotlight Glow) */}
      <div className="fcl-arena-bg-layer" aria-hidden="true">
        <div className="fcl-arena-stadium" />
        <div className="fcl-arena-grid" />
        <div className="fcl-arena-beams" />
      </div>

      {entryView === "gate" ? (
        <RulesEntryGate
          lang={lang}
          onLangChange={setLang}
          onChooseFresher={startFresherGuide}
          onChooseVeteran={enterFullRulebookFromVeteran}
        />
      ) : entryView === "fresher" ? (
        <FresherOnboardingWizard
          lang={lang}
          onLangChange={setLang}
          onCompleteToRules={completeFresherToRulebook}
          onBackToGate={reopenGate}
        />
      ) : (
        <>
      {/* ===================================================
          STAGE 1: AUTO-ADAPTIVE TOP HEADER + CONTEXTUAL PRACTICE BAR
          - After completing 6-step Fresher Wizard: hidden by default + "আরও খেলতে চাই?" toggle
          - Direct Veteran entry: compact Pro Quick-Ref & Optional Practice toggle
          =================================================== */}
      <section id="fcl-fresher-demo" className="fcl-spotlight-section is-compact-adapt">
        <div className="fcl-container">
          {/* Top Brand + Controls Bar */}
          <div className="fcl-hero-top">
            <div className="fcl-brand">
              <div className="fcl-brand-mark">
                <img src="/fcl-logo.png" alt="FCL" width={30} height={30} />
              </div>
              <div className="fcl-brand-copy">
                <strong>FCL ARENA · OFFICIAL RULES</strong>
                <span>
                  {entrySource === "fresher" && fresherCompleted
                    ? "ROOKIE GRADUATED · FULL RULEBOOK MODE"
                    : entrySource === "veteran"
                    ? "MEMBER QUICK-REF · DIGITAL & ANALOG"
                    : "EST. 27 FEB 2013 · DUAL-ERA RULEBOOK"}
                </span>
              </div>
            </div>

            <div className="fcl-top-actions">
              <button
                type="button"
                onClick={startFresherGuide}
                className="fcl-fresher-replay-btn"
              >
                🆕 {bn ? "নতুনদের গাইড" : "Fresher Guide"}
              </button>
              <Link href="/" className="fcl-home-back-btn">
                ← {bn ? "হোম" : "Home"}
              </Link>
              <div
                className="fcl-language-switch"
                role="group"
                aria-label="Select language"
              >
                <button
                  type="button"
                  onClick={() => setLang("bn")}
                  className={lang === "bn" ? "active" : ""}
                  aria-pressed={lang === "bn"}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={lang === "en" ? "active" : ""}
                  aria-pressed={lang === "en"}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          {/* Adaptive Strip: Fresher Graduate vs Direct Veteran */}
          {entrySource === "fresher" && fresherCompleted ? (
            <div className="fcl-adapt-strip is-grad">
              <div className="fcl-adapt-copy">
                <span className="fcl-adapt-badge is-gold">🏆 ROOKIE PASS DONE</span>
                <p>
                  {bn
                    ? "৬ ধাপের গাইড শেষ! নিচে পূর্ণাঙ্গ রুলস পেজ পড়ুন—আরও প্র্যাকটিস করতে চাইলে পাশে ক্লিক করুন।"
                    : "6-step guide complete! Read the full rulebook below — or toggle extra practice anytime."}
                </p>
              </div>
              <div className="fcl-adapt-actions">
                <button
                  type="button"
                  onClick={() => setPracticeOpen((v) => !v)}
                  className="fcl-adapt-btn is-practice"
                >
                  {practiceOpen
                    ? bn ? "✕ প্র্যাকটিস লুকান" : "✕ Hide Practice"
                    : bn ? "🎮 আরো খেলতে চাই (প্র্যাকটিস)" : "🎮 Want More Practice?"}
                </button>
                <Link href="/play" className="fcl-adapt-btn is-play">
                  🏏 {bn ? "Play FCL →" : "Play FCL →"}
                </Link>
              </div>
            </div>
          ) : (
            <div className="fcl-adapt-strip is-vet">
              <div className="fcl-adapt-copy">
                <span className="fcl-adapt-badge is-cyan">⚡ QUICK REF</span>
                <p>
                  {bn
                    ? "ডিজিট ক্রিকেট (০–৬, ৫ নেই · না মিললে রান, মিললে OUT) · অফিসিয়াল ম্যাচ রাত ৯:৩০ · ১০০% ফ্রি।"
                    : "Digit Cricket (0–6, no 5 · different = runs, match = OUT) · Official matches 9:30 PM · 100% Free."}
                </p>
              </div>
              <div className="fcl-adapt-actions">
                <button
                  type="button"
                  onClick={() => setPracticeOpen((v) => !v)}
                  className="fcl-adapt-btn is-practice"
                >
                  {practiceOpen
                    ? bn ? "✕ ডেমো লুকান" : "✕ Hide Demo"
                    : bn ? "🎯 কুইক প্র্যাকটিস" : "🎯 Quick Practice"}
                </button>
                <Link href="/play" className="fcl-adapt-btn is-play">
                  🏏 {bn ? "Play FCL →" : "Play FCL →"}
                </Link>
              </div>
            </div>
          )}

          {/* Optional Collapsible 1-Over Practice Demo (Hidden by default after Fresher completion!) */}
          {practiceOpen && (
            <div className="fcl-practice-drawer">
              <DigitalMiniSimulator lang={lang} />
            </div>
          )}
        </div>
      </section>

      {/* ===================================================
          STAGE 3: FULL DETAILED DUAL-ERA RULEBOOK
          (Digital System 7 Sectors + Analog System 7 Chapters)
          =================================================== */}
      <div id="fcl-deep-rules" className="fcl-document-area">
        <div className="fcl-container">
          <div className="fcl-deep-header">
            <div>
              <SectionLabel>
                {bn ? "বিস্তারিত রুলবুক · দুটি সিস্টেম আলাদা করে সাজানো" : "COMPLETE RULEBOOK · TWO SYSTEMS SIDE BY SIDE"}
              </SectionLabel>
              <h2>
                {bn ? "ডিজিটাল ও অ্যানালগ — পূর্ণাঙ্গ খেলার নিয়মাবলি" : "Full Playing Regulations — Digital & Analog"}
              </h2>
            </div>
            <p>
              {bn
                ? "২০১৩–আগস্ট ২০২৬ পর্যন্ত অ্যানালগ সিস্টেমে খেলা হতো; সেপ্টেম্বর ২০২৬ থেকে সব খেলা ডিজিটাল অ্যাপে চলে গেছে।"
                : "Played on the Analog System from 2013–Aug 2026; moved to the Digital App in September 2026."}
            </p>
          </div>

          {/* 2-ERA VISUAL SWITCHER */}
          <div className="fcl-era-switcher" role="tablist" aria-label="Select FCL Playing System">
            <button
              type="button"
              role="tab"
              aria-selected={isDigital}
              onClick={() => switchEra("digital")}
              className={`fcl-era-card is-digital ${isDigital ? "active" : ""}`}
            >
              <div className="fcl-era-top">
                <span className="fcl-era-icon">⚡</span>
                <span className="fcl-era-badge is-live">
                  <i /> {bn ? "বর্তমান সিস্টেম · LIVE" : "ACTIVE NOW · LIVE"}
                </span>
              </div>
              <div className="fcl-era-title">
                {bn ? "ডিজিটাল সিস্টেম (FCL Online App)" : "Digital System (FCL Online App)"}
              </div>
              <div className="fcl-era-meta">
                <span>Sep 2026 – {bn ? "বর্তমান" : "Present"}</span>
                <span>•</span>
                <span>www.playfcl.online · {bn ? "৭টি সেক্টর" : "7 Sections"}</span>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isDigital}
              onClick={() => switchEra("analog")}
              className={`fcl-era-card is-analog ${!isDigital ? "active" : ""}`}
            >
              <div className="fcl-era-top">
                <span className="fcl-era-icon">🏛️</span>
                <span className="fcl-era-badge is-heritage">
                  {bn ? "ঐতিহ্য আর্কাইভ" : "HERITAGE ARCHIVE"}
                </span>
              </div>
              <div className="fcl-era-title">
                {bn ? "অ্যানালগ সিস্টেম (ক্লাসিক মেসেঞ্জার যুগ)" : "Analog System (Classic Messenger Era)"}
              </div>
              <div className="fcl-era-meta">
                <span>Feb 2013 – Aug 2026</span>
                <span>•</span>
                <span>{bn ? "১৩+ বছরের ইতিহাস · ৭টি অধ্যায়" : "13+ Years Legacy · 7 Chapters"}</span>
              </div>
            </button>
          </div>

          {/* Context Brief Banner for the Selected Era */}
          {isDigital ? (
            <div className="fcl-era-brief is-digital-brief">
              <div className="fcl-brief-icon">🚀</div>
              <div className="fcl-brief-body">
                <strong>
                  {bn
                    ? "ডিজিটাল প্ল্যাটফর্ম — এখন যেভাবে FCL খেলা হয় (সেপ্টেম্বর ২০২৬ থেকে)"
                    : "Digital Platform — How FCL Is Played Today (Since Sep 2026)"}
                </strong>
                <p>
                  {bn
                    ? "FCL-এর সব অফিসিয়াল ও আনঅফিসিয়াল ম্যাচ এখন সম্পূর্ণ ফ্রি FCL Online (www.playfcl.online) অ্যাপে হয়—অটোমেটেড আম্পায়ার, লাইভ কমেন্ট্রি, কয়েন টস, অকশন ও অটো র‍্যাঙ্কিংসহ। নিচের যেকোনো সেক্টরে ক্লিক করে সহজেই সব জেনে নিন।"
                    : "All official and unofficial FCL matches now run free on FCL Online (www.playfcl.online) with automated umpiring, live commentary, coin toss, live auctions, and auto rankings."}
                </p>
              </div>
              <Link href="/play" className="fcl-brief-cta">
                {bn ? "Play FCL পেজে যান →" : "Open Play FCL →"}
              </Link>
            </div>
          ) : (
            <div className="fcl-era-brief is-analog-brief">
              <div className="fcl-brief-icon">🏛️</div>
              <div className="fcl-brief-body">
                <strong>
                  {bn
                    ? "অ্যানালগ সিস্টেম ব্রিফ — FCL-এর ১৩ বছরের ঐতিহ্য (ফেব্রুয়ারি ২০১৩ – আগস্ট ২০২৬)"
                    : "Analog System Brief — 13+ Years of FCL Heritage (Feb 2013 – Aug 2026)"}
                </strong>
                <p>
                  {bn
                    ? "২০১৩ সালের ২৭ ফেব্রুয়ারি থেকে ২০২৬ সালের আগস্ট পর্যন্ত FCL-এর প্রতিটি ম্যাচ খেলা হতো এই অ্যানালগ সিস্টেমে—যেখানে খেলোয়াড়রা Facebook Messenger-এ আম্পায়ারের ইনবক্সে ডিজিট পাঠাতেন এবং গ্রুপ পোস্টে খেলা চলত। সেপ্টেম্বর ২০২৬-এ FCL Online অ্যাপ আসার পর থেকে অ্যানালগ সিস্টেমে আর খেলা হয় না; তবে FCL-এর শিকড় ও ইতিহাস নতুন মেম্বারদের জানানোর জন্য এই পূর্ণাঙ্গ নিয়মাবলি সযত্নে সংরক্ষণ করা হয়েছে।"
                    : "From 27 February 2013 until August 2026, every FCL match was played under this Analog System via Facebook posts and Messenger inbox submissions to human umpires. Since September 2026, play has moved to FCL Online—these classic rules are preserved as FCL's heritage for new and veteran members alike."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchEra("digital")}
                className="fcl-brief-cta is-switch"
              >
                {bn ? "⚡ ডিজিটাল নিয়ম দেখুন →" : "⚡ View Digital Rules →"}
              </button>
            </div>
          )}

          {/* COMPACT 3-PER-ROW MOBILE NAVIGATION */}
          <div className="fcl-mobile-navigation">
            <div className="fcl-mobile-navigation-heading">
              <span>
                {isDigital
                  ? bn
                    ? "ডিজিটাল সেক্টর বাছাই করুন"
                    : "SELECT DIGITAL SECTION"
                  : bn
                  ? "অ্যানালগ অধ্যায় বাছাই করুন"
                  : "SELECT ANALOG CHAPTER"}
              </span>
              <strong>
                {activeChapter.number} / {String(chapters.length).padStart(2, "0")}
              </strong>
            </div>

            <div className="fcl-mobile-chapters">
              {chapters.map((chapter) => (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => selectChapter(chapter.id)}
                  className={activeId === chapter.id ? "active" : ""}
                  aria-current={activeId === chapter.id ? "page" : undefined}
                >
                  <span className="fcl-mob-ic">{chapter.icon}</span>
                  <span className="fcl-mob-tx">{chapter.short[lang]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="fcl-document-layout">
            {/* STICKY DESKTOP SIDEBAR */}
            <aside className="fcl-sidebar">
              <div className="fcl-sidebar-inner">
                <div className="fcl-sidebar-heading">
                  <span>
                    {isDigital
                      ? bn
                        ? "ডিজিটাল সেক্টর"
                        : "DIGITAL SECTIONS"
                      : bn
                      ? "অ্যানালগ সূচিপত্র"
                      : "ANALOG CHAPTERS"}
                  </span>
                  <strong>{String(chapters.length).padStart(2, "0")}</strong>
                </div>

                <nav aria-label="Rulebook sections">
                  {chapters.map((chapter) => (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => selectChapter(chapter.id)}
                      className={`fcl-sidebar-link ${
                        activeId === chapter.id ? "active" : ""
                      }`}
                      aria-current={activeId === chapter.id ? "page" : undefined}
                    >
                      <span className="fcl-sidebar-icon">{chapter.icon}</span>
                      <span className="fcl-sidebar-title">
                        <small>{chapter.number}</small>
                        {chapter.title[lang]}
                      </span>
                      <span className="fcl-sidebar-arrow">›</span>
                    </button>
                  ))}
                </nav>

                <div className="fcl-sidebar-note">
                  <span>{isDigital ? "FCL ONLINE" : "FCL HERITAGE"}</span>
                  <p>
                    {isDigital
                      ? bn
                        ? "অফিসিয়াল ডিজিটাল প্ল্যাটফর্ম: www.playfcl.online · প্রতিদিন রাত ৯:৩০ থেকে অফিসিয়াল ম্যাচ।"
                        : "Official digital arena: www.playfcl.online · Official matches start around 9:30 PM."
                      : bn
                      ? "Facebook Cricket Council (FCC) পরিচালিত ২০১৩–২০২৬ অ্যানালগ যুগের সংরক্ষিত নিয়মাবলি।"
                      : "Archived 2013–2026 analog regulations issued by Facebook Cricket Council (FCC)."}
                  </p>
                </div>
              </div>
            </aside>

            {/* MAIN CONTENT CARD */}
            <main id="fcl-rule-content" className="fcl-document-content">
              <div className="fcl-document-topline">
                <div>
                  <span>{isDigital ? "DIGITAL SYSTEM" : "ANALOG ARCHIVE"}</span>
                  <span className="fcl-document-topline-divider">/</span>
                  <strong>
                    {activeChapter.icon} {activeChapter.number} · {activeChapter.short[lang]}
                  </strong>
                </div>
                <span className="fcl-top-era-chip">
                  {isDigital ? "SEP 2026 – NOW" : "2013 – AUG 2026"}
                </span>
              </div>

              <div key={`${era}-${activeId}-${lang}`} className="fcl-document-page">
                {renderContent()}
              </div>

              {/* BOTTOM CHAPTER STEPPER */}
              <div className="fcl-chapter-navigation">
                <div className="fcl-chapter-progress">
                  <span>{bn ? "অগ্রগতি" : "PROGRESS"}</span>
                  <strong>
                    {activeIndex + 1} / {chapters.length}
                  </strong>
                </div>

                <div className="fcl-progress-track">
                  <div
                    style={{
                      width: `${((activeIndex + 1) / chapters.length) * 100}%`,
                    }}
                  />
                </div>

                <div className="fcl-chapter-navigation-buttons">
                  {activeIndex > 0 ? (
                    <button
                      type="button"
                      onClick={() => selectChapter(chapters[activeIndex - 1].id)}
                      className="fcl-navigation-button previous"
                    >
                      <span>←</span>
                      <div>
                        <small>{bn ? "পূর্ববর্তী" : "PREVIOUS"}</small>
                        <strong>{chapters[activeIndex - 1].short[lang]}</strong>
                      </div>
                    </button>
                  ) : (
                    <span />
                  )}

                  {activeIndex < chapters.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => selectChapter(chapters[activeIndex + 1].id)}
                      className="fcl-navigation-button next"
                    >
                      <div>
                        <small>{bn ? "পরবর্তী" : "NEXT"}</small>
                        <strong>{chapters[activeIndex + 1].short[lang]}</strong>
                      </div>
                      <span>→</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchEra(isDigital ? "analog" : "digital")}
                      className="fcl-navigation-button next"
                    >
                      <div>
                        <small>{bn ? "অন্য সিস্টেম দেখুন" : "EXPLORE OTHER ERA"}</small>
                        <strong>
                          {isDigital
                            ? bn
                              ? "অ্যানালগ ঐতিহ্য (২০১৩–২৬)"
                              : "Analog Heritage"
                            : bn
                            ? "ডিজিটাল সিস্টেম (লাইভ)"
                            : "Digital System"}
                        </strong>
                      </div>
                      <span>⇄</span>
                    </button>
                  )}
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>

      {/* ===================================================
          COMPACT BOTTOM CTA (ALL PLAY BUTTONS ROUTE TO /play!)
          =================================================== */}
      <section className="fcl-bottom-section">
        <div className="fcl-container">
          <div className="fcl-cut-frame is-cyan">
            <div className="fcl-cut-inner fcl-bottom-card">
              <div className="fcl-bottom-content">
                <SectionLabel>FCL DIGITAL ARCHIVE · WWW.PLAYFCL.ONLINE</SectionLabel>
                <h2>
                  {bn
                    ? "নিয়ম জেনেছেন — এবার FCL Online-এ মাঠে নামুন!"
                    : "Know the Rules — Step Into FCL Online!"}
                </h2>
                <p>
                  {bn
                    ? "আমাদের Play FCL পেজ হয়ে বিনামূল্যে www.playfcl.online-এ খেলুন, ম্যাচ ডিরেক্টরিতে পুরোনো ও নতুন সব ম্যাচের স্কোরকার্ড দেখুন এবং প্লেয়ার র‍্যাঙ্কিং ঘুরে আসুন।"
                    : "Visit our Play FCL page to jump into www.playfcl.online for free, browse official scorecards in the Match Directory, and explore Player Rankings."}
                </p>

                <div className="fcl-bottom-actions">
                  <Link href="/play" className="fcl-primary-button">
                    {bn ? "⚡ Play FCL-এ খেলুন (www.playfcl.online)" : "⚡ Play on FCL Online"}
                    <span>→</span>
                  </Link>
                  <Link href="/matches" className="fcl-secondary-button">
                    {bn ? "🏏 ম্যাচ ডিরেক্টরি" : "🏏 Match Directory"}
                  </Link>
                  <Link href="/rankings" className="fcl-secondary-button">
                    {bn ? "🏆 প্লেয়ার র‍্যাঙ্কিং" : "🏆 Player Rankings"}
                  </Link>
                </div>
              </div>

              <div className="fcl-bottom-emblem" aria-hidden="true">
                <div className="fcl-bottom-emblem-inner">
                  <img src="/fcl-logo.png" alt="" width={66} height={66} />
                  <small>EST. 2013</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

        </>
      )}

      <style jsx global>{RULEBOOK_STYLES}</style>
    </div>
  );
}

/* =========================================================
   FCL HOME-THEMED ARENA RULEBOOK STYLES (FRESHER-FIRST)
   ========================================================= */

const RULEBOOK_STYLES = `
.fcl-rulebook {
  position: relative;
  background: var(--fcl-bg);
  color: var(--fcl-text);
  min-height: 100vh;
  padding-top: 64px;
  overflow-x: clip;
  font-family: var(--font-bengali), var(--font-body), system-ui, sans-serif;
  transition: background-color .25s ease, color .25s ease;
}

.fcl-rulebook *,
.fcl-rulebook *::before,
.fcl-rulebook *::after {
  box-sizing: border-box;
}

.fcl-rulebook button,
.fcl-rulebook a {
  -webkit-tap-highlight-color: transparent;
}

.fcl-rulebook button {
  cursor: pointer;
}

.fcl-rulebook button:focus-visible,
.fcl-rulebook a:focus-visible {
  outline: 2.5px solid var(--fcl-cyan);
  outline-offset: 2px;
}

/* ==================== FCL HOME ARENA FIXED BACKDROP ==================== */

.fcl-arena-bg-layer {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.fcl-arena-stadium {
  position: absolute;
  inset: 0 0 auto 0;
  height: 580px;
  background-image:
    linear-gradient(180deg, rgba(7,12,23,0.74) 0%, rgba(7,12,23,0.62) 40%, #070c17 100%),
    url('/fcl-header-stadium.webp');
  background-size: cover;
  background-position: center top;
  background-repeat: no-repeat;
}

.fcl-light .fcl-arena-stadium {
  background-image:
    linear-gradient(180deg, rgba(238,242,247,0.88) 0%, rgba(238,242,247,0.84) 42%, #eef2f7 100%),
    url('/fcl-header-stadium.webp');
}

.fcl-arena-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(59,130,246,0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(59,130,246,0.08) 1px, transparent 1px);
  background-size: 38px 38px;
}

.fcl-light .fcl-arena-grid {
  background-image:
    linear-gradient(rgba(29,91,214,0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(29,91,214,0.06) 1px, transparent 1px);
}

.fcl-arena-beams {
  position: absolute;
  inset: 0;
  background-image:
    radial-gradient(ellipse 42% 32% at 14% 12%, rgba(251,191,36,0.14), transparent 70%),
    radial-gradient(ellipse 44% 34% at 86% 14%, rgba(56,189,248,0.17), transparent 70%),
    radial-gradient(ellipse 38% 28% at 50% 4%, rgba(59,130,246,0.13), transparent 72%);
}

.fcl-light .fcl-arena-beams {
  opacity: .55;
}

.fcl-container {
  position: relative;
  z-index: 2;
  width: min(100% - 32px, 1220px);
  margin-inline: auto;
}

/* ==================== CHAMFERED FCL ARENA FRAMES ==================== */

.fcl-cut-frame {
  padding: 1.5px;
  clip-path: polygon(13px 0, calc(100% - 13px) 0, 100% 13px, 100% calc(100% - 13px), calc(100% - 13px) 100%, 13px 100%, 0 calc(100% - 13px), 0 13px);
  box-shadow: var(--fcl-shadow);
}

.fcl-cut-frame.is-cyan {
  background-image: linear-gradient(135deg, rgba(56,189,248,0.72), rgba(59,130,246,0.38) 48%, rgba(251,191,36,0.58));
}

.fcl-cut-frame.is-gold {
  background-image: linear-gradient(135deg, rgba(251,191,36,0.85), rgba(56,189,248,0.55) 55%, rgba(16,185,129,0.65));
}

.fcl-cut-inner {
  height: 100%;
  clip-path: polygon(13px 0, calc(100% - 13px) 0, 100% 13px, 100% calc(100% - 13px), calc(100% - 13px) 100%, 13px 100%, 0 calc(100% - 13px), 0 13px);
  background: var(--fcl-surface);
}

.fcl-dark .fcl-cut-inner {
  background: rgba(12, 21, 41, 0.94);
  backdrop-filter: blur(10px);
}

/* ==================== STAGE 1: FRESHER SPOTLIGHT HERO ==================== */

.fcl-spotlight-section {
  position: relative;
  z-index: 2;
  padding: 20px 0 26px;
  scroll-margin-top: 72px;
}

.fcl-hero-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.fcl-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.fcl-brand-mark {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: 11px;
  border: 1px solid rgba(56,189,248,.45);
  background: var(--fcl-surface);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px rgba(56,189,248,.20);
}

.fcl-brand-mark img { object-fit: contain; }

.fcl-brand-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fcl-brand-copy strong {
  font-family: var(--font-arena), sans-serif;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: .12em;
  color: var(--fcl-heading);
}

.fcl-brand-copy span {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: .1em;
  color: var(--fcl-muted);
}

.fcl-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.fcl-home-back-btn {
  display: inline-flex;
  align-items: center;
  padding: 7px 11px;
  border-radius: 9px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
  color: var(--fcl-heading);
  font-size: 11.5px;
  font-weight: 800;
  text-decoration: none;
  transition: border-color .16s ease, color .16s ease;
}

.fcl-home-back-btn:hover {
  border-color: var(--fcl-cyan);
  color: var(--fcl-cyan);
}

.fcl-language-switch {
  display: flex;
  gap: 3px;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
}

.fcl-language-switch button {
  border: 0;
  background: transparent;
  color: var(--fcl-muted);
  border-radius: 7px;
  padding: 6px 11px;
  font-size: 11.5px;
  font-weight: 800;
  transition: all .18s ease;
}

.fcl-language-switch button.active {
  background: linear-gradient(135deg, #1d5bd6, #06b6d4);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(29,91,214,.28);
}

.fcl-fresher-head {
  margin-top: 18px;
  max-width: 900px;
}

.fcl-hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(56,189,248,.12);
  border: 1px solid rgba(56,189,248,.34);
  color: var(--fcl-cyan);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 10.5px;
  font-weight: 850;
  letter-spacing: .05em;
}

.fcl-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 0 4px rgba(16,185,129,.25);
}

.fcl-fresher-head h1 {
  margin: 11px 0 0;
  color: var(--fcl-heading);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(24px, 3.8vw, 44px);
  line-height: 1.2;
  letter-spacing: -.015em;
  font-weight: 900;
}

.fcl-fresher-head h1 span {
  background-image: linear-gradient(95deg, #fbbf24 0%, #38bdf8 55%, #34d399 100%);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
}

.fcl-light .fcl-fresher-head h1 span {
  background-image: linear-gradient(95deg, #d97706 0%, #1d5bd6 55%, #059669 100%);
}

.fcl-hero-description {
  margin: 8px 0 0;
  max-width: 740px;
  color: var(--fcl-text);
  font-size: 14px;
  line-height: 1.72;
}

.fcl-glance-chips {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fcl-glance-chips span {
  display: inline-flex;
  align-items: center;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
  color: var(--fcl-heading);
  font-size: 11.5px;
  font-weight: 800;
}

/* ==================== FRESHER SIDE-BY-SIDE PLAYGROUND ==================== */



.fcl-core-spotlight {
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
}

.fcl-step-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--fcl-cyan);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: .08em;
}

.fcl-core-rule-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.fcl-digit-chips {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.fcl-digit-chips b,
.fcl-digit-chips s {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 900;
}

.fcl-digit-chips b {
  background: var(--fcl-blue-soft);
  border: 1px solid rgba(56,189,248,.42);
  color: var(--fcl-heading);
}

.fcl-digit-chips s {
  background: rgba(239,68,68,.12);
  border: 1px dashed rgba(239,68,68,.48);
  color: #ef4444;
}

.fcl-core-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fcl-outcome-card {
  padding: 13px 14px;
  border-radius: 12px;
  border: 1px solid var(--fcl-border);
}

.fcl-outcome-card.is-win {
  background: rgba(16,185,129,.10);
  border-color: rgba(16,185,129,.36);
}

.fcl-outcome-card.is-out {
  background: rgba(239,68,68,.10);
  border-color: rgba(239,68,68,.36);
}

.fcl-outcome-title {
  display: flex;
  align-items: center;
  gap: 7px;
}

.fcl-outcome-card strong {
  font-size: 14px;
  font-weight: 900;
  color: var(--fcl-heading);
}

.fcl-outcome-card p {
  margin: 5px 0 0;
  font-size: 12.2px;
  line-height: 1.68;
  color: var(--fcl-text);
}

.fcl-micro-flow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--fcl-bg-secondary);
  border: 1px solid var(--fcl-border);
}

.fcl-micro-flow > div {
  flex: 1;
  text-align: center;
}

.fcl-micro-flow small {
  display: block;
  font-family: var(--font-arena), sans-serif;
  font-size: 9.5px;
  font-weight: 900;
  color: var(--fcl-amber);
  letter-spacing: .1em;
}

.fcl-micro-flow strong {
  display: block;
  font-size: 11.5px;
  font-weight: 850;
  color: var(--fcl-heading);
}

.fcl-micro-flow i {
  font-style: normal;
  color: var(--fcl-cyan);
  font-weight: 900;
}

/* ==================== INTERACTIVE 1-OVER SIMULATOR ==================== */

.fcl-sim-shell {
  padding: 1.5px;
  clip-path: polygon(13px 0, calc(100% - 13px) 0, 100% 13px, 100% calc(100% - 13px), calc(100% - 13px) 100%, 13px 100%, 0 calc(100% - 13px), 0 13px);
  background-image: linear-gradient(135deg, rgba(251,191,36,0.75), rgba(56,189,248,0.72), rgba(59,130,246,0.55));
  box-shadow: var(--fcl-shadow);
}

.fcl-sim-card {
  height: 100%;
  padding: 18px;
  clip-path: polygon(13px 0, calc(100% - 13px) 0, 100% 13px, 100% calc(100% - 13px), calc(100% - 13px) 100%, 13px 100%, 0 calc(100% - 13px), 0 13px);
  background: var(--fcl-surface);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
}

.fcl-dark .fcl-sim-card {
  background: linear-gradient(160deg, rgba(14,25,50,0.97) 0%, rgba(9,16,34,0.98) 100%);
}

.fcl-sim-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.fcl-sim-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(251,191,36,.15);
  border: 1px solid rgba(251,191,36,.40);
  color: var(--fcl-amber);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: .07em;
}

.fcl-sim-badge i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  display: inline-block;
}

.fcl-sim-top h3 {
  margin: 6px 0 0;
  font-size: 16px;
  font-weight: 900;
  color: var(--fcl-heading);
  line-height: 1.3;
}

.fcl-sim-score-pill {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 6px 13px;
  border-radius: 11px;
  background: var(--fcl-bg-secondary);
  border: 1px solid rgba(56,189,248,.38);
  flex-shrink: 0;
}

.fcl-sim-score-pill strong {
  font-family: var(--font-arena), sans-serif;
  font-size: 21px;
  font-weight: 900;
  line-height: 1.05;
  color: var(--fcl-cyan);
}

.fcl-sim-score-pill span {
  font-size: 9.5px;
  font-weight: 800;
  color: var(--fcl-muted);
}

.fcl-sim-balls {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 7px;
}

.fcl-sim-ball {
  padding: 9px 4px;
  border-radius: 10px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  text-align: center;
}

.fcl-sim-ball small {
  display: block;
  font-size: 9px;
  font-weight: 900;
  color: var(--fcl-subtle);
}

.fcl-sim-ball strong {
  display: block;
  margin-top: 3px;
  font-size: 13.5px;
  font-weight: 950;
  color: var(--fcl-heading);
}

.fcl-sim-ball span {
  display: block;
  margin-top: 2px;
  font-size: 9px;
  font-weight: 700;
  color: var(--fcl-muted);
}

.fcl-sim-ball.is-out {
  background: rgba(239,68,68,.13);
  border-color: rgba(239,68,68,.46);
}
.fcl-sim-ball.is-out strong { color: #ef4444; }

.fcl-sim-ball.is-boundary {
  background: rgba(245,158,11,.15);
  border-color: rgba(245,158,11,.46);
}
.fcl-sim-ball.is-boundary strong { color: var(--fcl-amber); }

.fcl-sim-ball.is-run {
  background: var(--fcl-blue-soft);
  border-color: rgba(56,189,248,.38);
}
.fcl-sim-ball.is-run strong { color: var(--fcl-cyan); }

.fcl-sim-status {
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--fcl-bg-secondary);
  border: 1px solid var(--fcl-border);
}

.fcl-sim-status.is-done {
  border-color: rgba(16,185,129,.45);
  background: rgba(16,185,129,.10);
}

.fcl-sim-status p {
  margin: 0;
  font-size: 12.2px;
  font-weight: 800;
  line-height: 1.55;
  color: var(--fcl-heading);
}

.fcl-sim-keypad-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.fcl-sim-keypad {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.fcl-digit-key {
  width: 42px;
  height: 40px;
  border-radius: 10px;
  border: 1.5px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  color: var(--fcl-heading);
  font-family: var(--font-arena), sans-serif;
  font-size: 16px;
  font-weight: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform .14s ease, border-color .15s ease, background .15s ease, box-shadow .15s ease;
}

.fcl-digit-key:hover:not(:disabled):not(.is-banned) {
  transform: translateY(-2px);
  border-color: var(--fcl-cyan);
  background: var(--fcl-blue-soft);
  box-shadow: 0 6px 14px rgba(56,189,248,.22);
}

.fcl-digit-key.is-hot:not(:disabled) {
  border-color: rgba(251,191,36,.52);
  color: var(--fcl-amber);
}

.fcl-digit-key:disabled {
  opacity: .42;
  cursor: not-allowed;
}

.fcl-digit-key.is-banned {
  text-decoration: line-through;
  color: #ef4444;
  border-style: dashed;
  border-color: rgba(239,68,68,.45);
  background: rgba(239,68,68,.08);
  opacity: .75;
  cursor: not-allowed;
}

.fcl-sim-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.fcl-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 13px;
  border-radius: 9px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  color: var(--fcl-heading);
  font-size: 11.5px;
  font-weight: 850;
  text-decoration: none;
  transition: transform .15s ease, filter .15s ease;
}

.fcl-mini-btn:hover { transform: translateY(-1px); filter: brightness(1.06); }

.fcl-mini-btn.is-primary {
  background: linear-gradient(135deg, #1d5bd6, #06b6d4);
  color: #ffffff;
  border-color: transparent;
}

.fcl-mini-btn.is-gold {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #091326;
  border-color: transparent;
  box-shadow: 0 6px 16px rgba(245,158,11,.32);
}

/* ==================== STAGE 2: PLAY INVITE + DISCOVERY OFFER ==================== */

.fcl-invite-wrap {
  margin-top: 16px;
}

.fcl-invite-bar {
  padding: 18px 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.fcl-invite-left {
  flex: 1;
  min-width: 260px;
}

.fcl-invite-kicker {
  display: inline-block;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: .09em;
  color: var(--fcl-amber);
}

.fcl-invite-left h2 {
  margin: 4px 0 4px;
  font-size: clamp(17px, 2.2vw, 22px);
  font-weight: 900;
  color: var(--fcl-heading);
  line-height: 1.3;
}

.fcl-invite-left p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--fcl-muted);
}

.fcl-arena-gold-btn {
  border: 0;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  clip-path: polygon(9px 0, calc(100% - 9px) 0, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 0 calc(100% - 9px), 0 9px);
  background: linear-gradient(135deg, #f59e0b 0%, #fbbf24 55%, #fde047 100%);
  color: #091326;
  font-size: 13px;
  font-weight: 900;
  text-decoration: none;
  box-shadow: 0 10px 26px rgba(245,158,11,.35);
  transition: transform .16s ease, filter .16s ease;
}

.fcl-arena-gold-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.fcl-discover-offer {
  margin-top: 14px;
  padding: 13px 16px;
  border-radius: 13px;
  border: 1px dashed var(--fcl-border);
  background: var(--fcl-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.fcl-dark .fcl-discover-offer {
  background: rgba(14, 23, 44, 0.78);
}

.fcl-discover-copy {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 240px;
  flex-wrap: wrap;
}

.fcl-discover-pill {
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--fcl-blue-soft);
  border: 1px solid rgba(56,189,248,.34);
  color: var(--fcl-cyan);
  font-size: 10.5px;
  font-weight: 900;
  white-space: nowrap;
}

.fcl-discover-copy p {
  margin: 0;
  font-size: 12.2px;
  font-weight: 650;
  color: var(--fcl-text);
  line-height: 1.55;
}

.fcl-discover-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fcl-discover-btn {
  padding: 8px 13px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 850;
  border: 1px solid var(--fcl-border);
  transition: transform .15s ease, border-color .15s ease, background .15s ease;
}

.fcl-discover-btn:hover { transform: translateY(-1px); }

.fcl-discover-btn.is-digital {
  background: var(--fcl-blue-soft);
  border-color: rgba(56,189,248,.42);
  color: var(--fcl-cyan);
}

.fcl-discover-btn.is-analog {
  background: rgba(245,158,11,.12);
  border-color: rgba(245,158,11,.40);
  color: var(--fcl-amber);
}

/* ==================== STAGE 3: DEEP RULEBOOK SECTION ==================== */

.fcl-document-area {
  position: relative;
  z-index: 2;
  padding: 18px 0 46px;
  scroll-margin-top: 74px;
}

.fcl-deep-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 18px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.fcl-deep-header h2 {
  margin: 5px 0 0;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(20px, 2.6vw, 28px);
  font-weight: 900;
  color: var(--fcl-heading);
}

.fcl-deep-header > p {
  margin: 0;
  font-size: 12.2px;
  color: var(--fcl-muted);
  max-width: 440px;
}

/* ==================== 2-ERA VISUAL SWITCHER ==================== */

.fcl-era-switcher {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.fcl-era-card {
  position: relative;
  text-align: left;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1.5px solid var(--fcl-border);
  background: var(--fcl-surface);
  transition: transform .18s ease, border-color .2s ease, box-shadow .2s ease, background .2s ease;
}

.fcl-era-card:hover {
  transform: translateY(-2px);
  border-color: var(--fcl-cyan);
}

.fcl-era-card.is-digital.active {
  border-color: #38bdf8;
  background: linear-gradient(135deg, rgba(29,91,214,.18), rgba(56,189,248,.11));
  box-shadow: 0 12px 28px rgba(29,91,214,.22), 0 0 0 1px rgba(56,189,248,.38);
}

.fcl-era-card.is-analog.active {
  border-color: #f59e0b;
  background: linear-gradient(135deg, rgba(245,158,11,.17), rgba(217,119,6,.08));
  box-shadow: 0 12px 28px rgba(245,158,11,.18), 0 0 0 1px rgba(245,158,11,.36);
}

.fcl-era-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.fcl-era-icon { font-size: 20px; line-height: 1; }

.fcl-era-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: .07em;
}

.fcl-era-badge.is-live {
  background: rgba(16,185,129,.16);
  color: #10b981;
  border: 1px solid rgba(16,185,129,.35);
}
.fcl-dark .fcl-era-badge.is-live { color: #34d399; }
.fcl-era-badge.is-live i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; display: inline-block; }

.fcl-era-badge.is-heritage {
  background: rgba(245,158,11,.14);
  color: #d97706;
  border: 1px solid rgba(245,158,11,.32);
}
.fcl-dark .fcl-era-badge.is-heritage { color: #fbbf24; }

.fcl-era-title {
  margin-top: 8px;
  color: var(--fcl-heading);
  font-size: 14.5px;
  font-weight: 900;
  line-height: 1.3;
}

.fcl-era-meta {
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--fcl-muted);
}

/* ==================== ERA BRIEF BANNER ==================== */

.fcl-era-brief {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
  border-radius: 14px;
  margin-bottom: 18px;
  border: 1px solid var(--fcl-border);
}

.fcl-era-brief.is-digital-brief {
  background: linear-gradient(135deg, rgba(29,91,214,.12), rgba(56,189,248,.07));
  border-color: rgba(56,189,248,.34);
}

.fcl-era-brief.is-analog-brief {
  background: linear-gradient(135deg, rgba(245,158,11,.12), rgba(217,119,6,.06));
  border-color: rgba(245,158,11,.36);
}

.fcl-brief-icon { font-size: 24px; flex-shrink: 0; }
.fcl-brief-body { flex: 1; min-width: 0; }
.fcl-brief-body strong { display: block; color: var(--fcl-heading); font-size: 13.5px; font-weight: 900; }
.fcl-brief-body p { margin: 4px 0 0; font-size: 12.4px; line-height: 1.72; color: var(--fcl-text); }

.fcl-brief-cta {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-radius: 10px;
  border: 1px solid rgba(56,189,248,.42);
  background: linear-gradient(135deg, #1d5bd6, #06b6d4);
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 850;
  text-decoration: none;
  white-space: nowrap;
  transition: transform .16s ease, filter .16s ease;
}

.fcl-brief-cta:hover { transform: translateY(-1px); filter: brightness(1.08); }

/* ==================== WORKSPACE LAYOUT & SIDEBAR ==================== */

.fcl-document-layout {
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  align-items: start;
  gap: 20px;
}

.fcl-sidebar {
  position: sticky;
  top: 82px;
}

.fcl-sidebar-inner {
  overflow: hidden;
  background: var(--fcl-surface);
  border: 1px solid var(--fcl-border);
  border-radius: 16px;
  box-shadow: var(--fcl-shadow);
}

.fcl-sidebar-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 16px;
  border-bottom: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
}

.fcl-sidebar-heading span {
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: .09em;
  color: var(--fcl-heading);
}

.fcl-sidebar-heading strong { font-size: 11px; color: var(--fcl-cyan); }
.fcl-sidebar nav { padding: 8px; }

.fcl-sidebar-link {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 10px 11px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--fcl-muted);
  background: transparent;
  transition: all .18s ease;
}

.fcl-sidebar-link + .fcl-sidebar-link { margin-top: 3px; }
.fcl-sidebar-link:hover { background: var(--fcl-bg-secondary); color: var(--fcl-heading); }

.fcl-sidebar-link.active {
  background: var(--fcl-blue-soft);
  border-color: rgba(56,189,248,.34);
  color: var(--fcl-heading);
}

.era-analog .fcl-sidebar-link.active {
  background: rgba(245,158,11,.13);
  border-color: rgba(245,158,11,.36);
}

.fcl-sidebar-icon { font-size: 16px; line-height: 1; flex-shrink: 0; }
.fcl-sidebar-title { flex: 1; min-width: 0; font-size: 12.5px; font-weight: 800; line-height: 1.3; }
.fcl-sidebar-title small { display: block; font-size: 9.5px; font-weight: 900; color: var(--fcl-cyan); letter-spacing: .08em; }
.era-analog .fcl-sidebar-title small { color: var(--fcl-amber); }
.fcl-sidebar-arrow { font-size: 17px; opacity: .35; }
.fcl-sidebar-link.active .fcl-sidebar-arrow { opacity: 1; color: var(--fcl-cyan); }
.era-analog .fcl-sidebar-link.active .fcl-sidebar-arrow { color: var(--fcl-amber); }

.fcl-sidebar-note { padding: 14px 16px; background: var(--fcl-bg-secondary); border-top: 1px solid var(--fcl-border); }
.fcl-sidebar-note > span { font-family: var(--font-arena), sans-serif; font-size: 11px; font-weight: 900; letter-spacing: .12em; color: var(--fcl-cyan); }
.era-analog .fcl-sidebar-note > span { color: var(--fcl-amber); }
.fcl-sidebar-note p { margin: 6px 0 0; color: var(--fcl-muted); font-size: 11.5px; line-height: 1.65; }

/* ==================== COMPACT 3-PER-ROW MOBILE NAV ==================== */

.fcl-mobile-navigation {
  display: none;
  margin-bottom: 14px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
  border-radius: 14px;
  padding: 11px;
}

.fcl-mobile-navigation-heading { display: flex; justify-content: space-between; align-items: center; margin-bottom: 9px; }
.fcl-mobile-navigation-heading span { color: var(--fcl-heading); font-size: 11px; font-weight: 850; }
.fcl-mobile-navigation-heading strong { color: var(--fcl-cyan); font-size: 11px; }

.fcl-mobile-chapters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }

.fcl-mobile-chapters button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  padding: 8px 6px;
  border-radius: 9px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  color: var(--fcl-muted);
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  transition: all .18s ease;
}

.fcl-mob-ic { font-size: 12px; flex-shrink: 0; }
.fcl-mob-tx { overflow: hidden; text-overflow: ellipsis; }

.fcl-mobile-chapters button.active {
  background: linear-gradient(135deg, #1d5bd6, #06b6d4);
  color: #ffffff;
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(29,91,214,.28);
}

.era-analog .fcl-mobile-chapters button.active {
  background: linear-gradient(135deg, #d97706, #f59e0b);
  color: #0b1325;
}

/* ==================== MAIN DOCUMENT PANEL ==================== */

.fcl-document-content {
  min-width: 0;
  scroll-margin-top: 82px;
  background: var(--fcl-surface);
  border: 1px solid var(--fcl-border);
  border-radius: 17px;
  overflow: hidden;
  box-shadow: var(--fcl-shadow);
}

.fcl-document-topline {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 13px 24px;
  border-bottom: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
}

.fcl-document-topline > div { display: flex; gap: 9px; align-items: center; min-width: 0; }
.fcl-document-topline span, .fcl-document-topline strong { font-size: 10.5px; font-weight: 900; letter-spacing: .08em; }
.fcl-document-topline span { color: var(--fcl-subtle); }
.fcl-document-topline strong { color: var(--fcl-cyan); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.era-analog .fcl-document-topline strong { color: var(--fcl-amber); }

.fcl-top-era-chip {
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--fcl-surface-raised);
  border: 1px solid var(--fcl-border);
  color: var(--fcl-muted) !important;
  font-size: 9.5px !important;
  white-space: nowrap;
}

.fcl-document-page {
  padding: 24px 24px 30px;
  animation: fclPageEnter .24s ease both;
}

@keyframes fclPageEnter {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.fcl-chapter-header { padding-bottom: 16px; border-bottom: 1px solid var(--fcl-border); margin-bottom: 20px; }
.fcl-chapter-reference { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 9px; }

.fcl-chapter-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--fcl-blue-soft);
  color: var(--fcl-cyan);
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: .08em;
}
.era-analog .fcl-chapter-pill { background: rgba(245,158,11,.14); color: var(--fcl-amber); }
.fcl-reference-line { height: 1px; width: 24px; background: var(--fcl-border); }
.fcl-chapter-era { font-size: 10px; font-weight: 800; letter-spacing: .08em; color: var(--fcl-subtle); }
.fcl-chapter-header h2 { margin: 0; color: var(--fcl-heading); font-size: clamp(20px, 2.4vw, 27px); font-weight: 900; line-height: 1.3; }
.fcl-chapter-header p { margin: 6px 0 0; color: var(--fcl-muted); font-size: 13px; line-height: 1.7; }

.fcl-section-label { color: var(--fcl-cyan); font-size: 10px; font-weight: 900; letter-spacing: .14em; text-transform: uppercase; }

/* ==================== INLINE ACTIONS & CONTENT GRIDS ==================== */

.fcl-inline-actions {
  margin-top: 11px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.fcl-inline-pill-btn,
.fcl-inline-pill-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 850;
  text-decoration: none;
  transition: transform .15s ease, filter .15s ease;
}

.fcl-inline-pill-btn {
  border: 1px solid rgba(16,185,129,.42);
  background: rgba(16,185,129,.14);
  color: var(--fcl-heading);
}

.fcl-inline-pill-link {
  border: 1px solid rgba(56,189,248,.42);
  background: var(--fcl-blue-soft);
  color: var(--fcl-cyan);
}

.fcl-inline-pill-btn:hover,
.fcl-inline-pill-link:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.fcl-quick-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 18px; }
.fcl-quick-tile { padding: 13px 12px; border-radius: 13px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-quick-icon { font-size: 20px; display: block; }
.fcl-quick-tile strong { display: block; margin-top: 7px; font-size: 13px; font-weight: 900; color: var(--fcl-heading); }
.fcl-quick-tile p { margin: 3px 0 0; font-size: 11px; line-height: 1.5; color: var(--fcl-muted); }

.fcl-compare-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fcl-compare-col { padding: 15px 16px; border-radius: 13px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-compare-col.is-new { border-color: rgba(56,189,248,.35); background: linear-gradient(160deg, rgba(29,91,214,.09), var(--fcl-bg-secondary)); }
.fcl-compare-col.is-old { border-color: rgba(245,158,11,.28); }
.fcl-compare-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
.fcl-compare-head strong { font-size: 13px; font-weight: 900; color: var(--fcl-heading); }
.fcl-compare-col ul { margin: 0; padding-left: 17px; }
.fcl-compare-col li { font-size: 12px; line-height: 1.75; color: var(--fcl-text); }
.fcl-compare-col li + li { margin-top: 5px; }

.fcl-steps-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fcl-step-card { padding: 15px 16px; border-radius: 13px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-step-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
.fcl-step-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
.fcl-step-num { font-size: 12px; font-weight: 900; color: var(--fcl-cyan); }
.fcl-step-badge { padding: 2px 8px; border-radius: 999px; background: var(--fcl-surface-raised); border: 1px solid var(--fcl-border); font-size: 9.5px; font-weight: 900; color: var(--fcl-muted); }
.fcl-step-card h3 { margin: 0 0 8px; font-size: 14.5px; font-weight: 900; color: var(--fcl-heading); }
.fcl-step-card ul { margin: 0; padding-left: 17px; }
.fcl-step-card li { font-size: 12px; line-height: 1.72; color: var(--fcl-text); }
.fcl-step-card li + li { margin-top: 5px; }

.fcl-modes-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fcl-mode-card { padding: 16px; border-radius: 14px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); border-top-width: 3px; }
.fcl-tone-blue { border-top-color: #3b82f6; }
.fcl-tone-cyan { border-top-color: #06b6d4; }
.fcl-tone-green { border-top-color: #10b981; }
.fcl-tone-amber { border-top-color: #f59e0b; }
.fcl-tone-rose { border-top-color: #f43f5e; }
.fcl-tone-purple { border-top-color: #a855f7; }
.fcl-mode-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
.fcl-mode-icon { font-size: 20px; }
.fcl-mode-tag { padding: 3px 8px; border-radius: 999px; background: var(--fcl-surface-raised); border: 1px solid var(--fcl-border); font-size: 9.5px; font-weight: 900; color: var(--fcl-muted); }
.fcl-mode-card h3 { margin: 0; font-size: 14.5px; font-weight: 900; color: var(--fcl-heading); }
.fcl-mode-summary { margin: 5px 0 9px; font-size: 12px; font-weight: 700; color: var(--fcl-muted); line-height: 1.55; }
.fcl-mode-card ul { margin: 0; padding-left: 17px; }
.fcl-mode-card li { font-size: 12px; line-height: 1.7; color: var(--fcl-text); }
.fcl-mode-card li + li { margin-top: 5px; }

.fcl-comp-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 11px; }
.fcl-comp-card { padding: 14px; border-radius: 13px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-comp-card span { font-size: 20px; }
.fcl-comp-card h4 { margin: 7px 0 5px; font-size: 13.5px; font-weight: 900; color: var(--fcl-heading); }
.fcl-comp-card p { margin: 0; font-size: 12px; line-height: 1.65; color: var(--fcl-text); }
.fcl-cat-chip { display: inline-block; padding: 3px 8px; border-radius: 999px; background: var(--fcl-blue-soft); color: var(--fcl-cyan); font-size: 10.5px; font-weight: 800; white-space: nowrap; }
.fcl-inline-link { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 900; color: var(--fcl-cyan); text-decoration: none; }
.fcl-inline-link:hover { text-decoration: underline; }

.fcl-points-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-bottom: 18px; }
.fcl-point-tile { padding: 14px 10px; border-radius: 13px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); text-align: center; }
.fcl-point-tile strong { display: block; font-family: var(--font-arena), sans-serif; font-size: 24px; font-weight: 900; line-height: 1.1; }
.fcl-point-tile span { display: block; margin-top: 6px; font-size: 11px; font-weight: 800; color: var(--fcl-muted); }
.fcl-point-tile.is-green strong { color: #10b981; }
.fcl-point-tile.is-red strong { color: #ef4444; }
.fcl-point-tile.is-cyan strong { color: var(--fcl-cyan); }
.fcl-point-tile.is-amber strong { color: var(--fcl-amber); }

.fcl-inline-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid rgba(168,85,247,.42);
  background: rgba(168,85,247,.12);
  color: var(--fcl-heading);
  font-size: 11.5px;
  font-weight: 850;
  transition: transform .15s ease, background .15s ease, border-color .15s ease;
}
.fcl-inline-btn:hover { transform: translateY(-1px); background: rgba(168,85,247,.20); border-color: #a855f7; }

.fcl-auction-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.fcl-auction-card { padding: 13px 14px; border-radius: 12px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); transition: border-color .18s ease, transform .16s ease; }
.fcl-auction-card:hover { border-color: rgba(245,158,11,.48); transform: translateY(-1px); }
.fcl-auction-card:last-child:nth-child(odd) { grid-column: 1 / -1; }
.fcl-auction-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 7px; }
.fcl-auction-num { display: inline-flex; align-items: center; justify-content: center; min-width: 26px; height: 22px; padding: 0 7px; border-radius: 6px; background: rgba(245,158,11,.16); border: 1px solid rgba(245,158,11,.38); color: var(--fcl-amber); font-family: var(--font-arena), sans-serif; font-size: 11px; font-weight: 900; font-variant-numeric: tabular-nums; }
.fcl-auction-tag { padding: 2px 8px; border-radius: 999px; background: var(--fcl-surface-raised); border: 1px solid var(--fcl-border); color: var(--fcl-muted); font-size: 9.5px; font-weight: 850; letter-spacing: .05em; }
.fcl-auction-card p { margin: 0; color: var(--fcl-text); font-size: 12.2px; line-height: 1.72; }

.fcl-profile-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fcl-profile-card { padding: 16px; border-radius: 14px; border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-profile-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.fcl-profile-icon { font-size: 20px; }
.fcl-profile-badge { padding: 3px 8px; border-radius: 999px; background: var(--fcl-blue-soft); color: var(--fcl-cyan); font-size: 9.5px; font-weight: 900; }
.fcl-profile-card h3 { margin: 0 0 8px; font-size: 14.5px; font-weight: 900; color: var(--fcl-heading); }
.fcl-profile-card ul { margin: 0; padding-left: 17px; }
.fcl-profile-card li { font-size: 12px; line-height: 1.72; color: var(--fcl-text); }
.fcl-profile-card li + li { margin-top: 5px; }

/* ==================== SHARED RULEBOOK ELEMENTS ==================== */

.fcl-subsection-heading { margin: 24px 0 13px; }
.fcl-subsection-heading > span { display: block; margin-bottom: 5px; color: var(--fcl-cyan); font-size: 10px; font-weight: 900; letter-spacing: .13em; }
.era-analog .fcl-subsection-heading > span { color: var(--fcl-amber); }
.fcl-subsection-heading h3 { margin: 0; color: var(--fcl-heading); font-size: 17px; font-weight: 900; line-height: 1.4; }
.fcl-subsection-heading p { margin: 5px 0 0; color: var(--fcl-muted); font-size: 12.5px; line-height: 1.7; }

.fcl-rule-collection { border-top: 1px solid var(--fcl-border); }
.fcl-rule { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--fcl-border); }
.fcl-rule-number { padding-top: 2px; color: var(--fcl-cyan); font-size: 12px; font-weight: 900; font-variant-numeric: tabular-nums; }
.era-analog .fcl-rule-number { color: var(--fcl-amber); }
.fcl-rule-content h3 { margin: 0 0 5px; color: var(--fcl-heading); font-size: 14px; font-weight: 850; }
.fcl-rule-content p { margin: 0; color: var(--fcl-text); font-size: 12.5px; line-height: 1.82; }

.fcl-info-box { margin: 16px 0; padding: 15px 17px; background: var(--fcl-info); border: 1px solid var(--fcl-info-border); border-radius: 12px; }
.fcl-info-heading { display: flex; align-items: center; gap: 9px; }
.fcl-info-indicator { width: 7px; height: 7px; border-radius: 50%; background: var(--fcl-blue); flex-shrink: 0; }
.fcl-info-heading h4 { margin: 0; color: var(--fcl-heading); font-size: 13px; font-weight: 900; }
.fcl-info-body { margin-top: 7px; }
.fcl-info-body p { margin: 0; color: var(--fcl-text); font-size: 12.5px; line-height: 1.8; }
.fcl-info-amber { background: rgba(245,158,11,.08); border-color: rgba(245,158,11,.30); }
.fcl-info-amber .fcl-info-indicator { background: #f59e0b; }
.fcl-info-green { background: rgba(16,185,129,.08); border-color: rgba(16,185,129,.30); }
.fcl-info-green .fcl-info-indicator { background: #10b981; }

/* Analog Scorecard, Tables, Lineup, Segmented, Zero, Transaction */
.fcl-scorecard { border: 1px solid var(--fcl-border); border-radius: 13px; overflow: hidden; background: var(--fcl-bg-secondary); }
.fcl-scorecard-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 15px 18px; border-bottom: 1px solid var(--fcl-border); }
.fcl-scorecard-header h4 { margin: 5px 0 0; color: var(--fcl-heading); font-size: 14.5px; font-weight: 900; }
.fcl-scorecard-status { color: var(--fcl-subtle); font-size: 9px; font-weight: 900; letter-spacing: .1em; }
.fcl-scorecard-scroll { overflow-x: auto; padding: 16px; }
.fcl-scorecard-grid { display: grid; grid-template-columns: 58px repeat(6, minmax(46px, 1fr)); gap: 6px; min-width: 370px; }
.fcl-score-label { display: flex; align-items: center; font-size: 10px; font-weight: 900; color: var(--fcl-muted); }
.fcl-ball-heading { text-align: center; padding: 6px 0; font-size: 10px; font-weight: 900; color: var(--fcl-subtle); }
.fcl-ball-number { display: flex; align-items: center; justify-content: center; min-height: 36px; border: 1px solid var(--fcl-border); background: var(--fcl-surface); border-radius: 7px; font-size: 14px; font-weight: 850; color: var(--fcl-heading); }
.fcl-ball-result { display: flex; align-items: center; justify-content: center; min-height: 34px; border-radius: 7px; font-size: 11.5px; font-weight: 900; }
.fcl-ball-result.is-run { background: var(--fcl-blue-soft); color: var(--fcl-cyan); }
.fcl-ball-result.is-out { color: #ef4444; background: rgba(239,68,68,.12); }
.fcl-scorecard-footer { display: flex; justify-content: space-between; align-items: flex-end; padding: 14px 18px; border-top: 1px solid var(--fcl-border); background: var(--fcl-surface); }
.fcl-score-caption { display: block; margin-bottom: 4px; color: var(--fcl-subtle); font-size: 9.5px; font-weight: 900; letter-spacing: .1em; }
.fcl-score-total { color: var(--fcl-heading); font-size: 30px; font-weight: 950; line-height: 1; }
.fcl-score-total span { color: var(--fcl-muted); }
.fcl-score-over { text-align: right; }
.fcl-score-over strong { color: var(--fcl-heading); font-size: 17px; font-weight: 900; }

.fcl-explanation { margin-top: 14px; padding: 15px 18px; border-left: 3px solid var(--fcl-cyan); background: var(--fcl-bg-secondary); border-radius: 0 10px 10px 0; }
.fcl-explanation strong { color: var(--fcl-heading); font-size: 13px; }
.fcl-explanation p { margin: 6px 0; color: var(--fcl-text); font-size: 12.5px; line-height: 1.75; }
.fcl-explanation > span { display: block; color: var(--fcl-cyan); font-size: 12.5px; font-weight: 900; }

.fcl-table-wrap { overflow-x: auto; border: 1px solid var(--fcl-border); border-radius: 12px; }
.fcl-regulation-table { width: 100%; border-collapse: collapse; text-align: left; }
.fcl-regulation-table thead { background: var(--fcl-bg-secondary); }
.fcl-regulation-table th { padding: 12px 14px; color: var(--fcl-muted); font-size: 10px; font-weight: 900; letter-spacing: .08em; white-space: nowrap; }
.fcl-regulation-table td { padding: 12px 14px; border-top: 1px solid var(--fcl-border); color: var(--fcl-text); font-size: 12.5px; font-weight: 700; }
.fcl-regulation-table td strong { color: var(--fcl-heading); font-weight: 900; }
.fcl-regulation-table tbody tr:hover { background: var(--fcl-bg-secondary); }
.fcl-table-index { color: var(--fcl-subtle) !important; font-size: 11px !important; }
.fcl-table-badge { display: inline-block; margin-left: 8px; padding: 2px 6px; border-radius: 4px; color: #d97706; background: rgba(245,158,11,.14); font-size: 9px; font-weight: 900; }
.fcl-dark .fcl-table-badge { color: #fbbf24; }
.fcl-table-note { display: block; margin-top: 2px; color: var(--fcl-subtle); font-size: 10px; font-weight: 600; }

.fcl-format-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid var(--fcl-border); border-radius: 12px; overflow: hidden; margin: 16px 0 22px; }
.fcl-format-summary > div { padding: 15px 12px; text-align: center; background: var(--fcl-bg-secondary); }
.fcl-format-summary > div + div { border-left: 1px solid var(--fcl-border); }
.fcl-format-summary span { display: block; color: var(--fcl-muted); font-size: 10px; font-weight: 850; }
.fcl-format-summary strong { display: block; margin-top: 6px; color: var(--fcl-heading); font-size: 22px; font-weight: 950; }

.fcl-lineup-grid, .fcl-provision-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fcl-lineup-panel { overflow: hidden; border: 1px solid var(--fcl-border); border-radius: 12px; }
.fcl-lineup-heading { display: flex; justify-content: space-between; align-items: center; padding: 13px 15px; background: var(--fcl-bg-secondary); border-bottom: 1px solid var(--fcl-border); }
.fcl-lineup-heading > div > span { color: var(--fcl-cyan); font-size: 10px; font-weight: 900; }
.fcl-lineup-heading h4 { margin: 3px 0 0; color: var(--fcl-heading); font-size: 13.5px; font-weight: 900; }
.fcl-lineup-captain { color: var(--fcl-muted); font-size: 9.5px; font-weight: 900; }
.fcl-lineup-row { display: grid; grid-template-columns: 24px 28px minmax(0, 1fr); gap: 8px; align-items: center; padding: 10px 15px; }
.fcl-lineup-row + .fcl-lineup-row { border-top: 1px solid var(--fcl-border-soft); }
.fcl-lineup-row > span { color: var(--fcl-subtle); font-size: 10px; font-weight: 900; }
.fcl-lineup-row strong { color: var(--fcl-heading); font-size: 13px; font-weight: 900; }
.fcl-lineup-row p { margin: 0; color: var(--fcl-muted); font-size: 12px; }

.fcl-segmented { display: inline-flex; max-width: 100%; gap: 4px; padding: 4px; background: var(--fcl-bg-secondary); border: 1px solid var(--fcl-border); border-radius: 10px; }
.fcl-segmented button { padding: 9px 14px; border: 0; border-radius: 7px; background: transparent; color: var(--fcl-muted); font-size: 12px; font-weight: 800; transition: all .18s ease; }
.fcl-segmented button.active { color: #ffffff; background: linear-gradient(135deg, #1d5bd6, #06b6d4); }
.fcl-mode-content { animation: fclPageEnter .22s ease both; }

.fcl-provision { padding: 17px; border: 1px solid var(--fcl-border); border-radius: 12px; background: var(--fcl-bg-secondary); }
.fcl-provision-number { display: block; margin-bottom: 10px; color: var(--fcl-cyan); font-size: 10px; font-weight: 900; letter-spacing: .1em; }
.era-analog .fcl-provision-number { color: var(--fcl-amber); }
.fcl-provision h4 { margin: 0 0 8px; color: var(--fcl-heading); font-size: 14.5px; font-weight: 900; }
.fcl-provision p { margin: 0; color: var(--fcl-text); font-size: 12.5px; line-height: 1.8; }

.fcl-formula { display: flex; justify-content: space-between; align-items: center; margin: 12px 0; padding: 12px 14px; background: var(--fcl-surface); border: 1px solid var(--fcl-border); border-radius: 9px; }
.fcl-formula strong { color: var(--fcl-cyan); font-size: 17px; font-weight: 950; }
.fcl-formula span { color: var(--fcl-heading); font-size: 14px; font-weight: 900; }

.fcl-formal-list { padding-left: 17px; margin: 10px 0 0; }
.fcl-formal-list li { color: var(--fcl-text); font-size: 12px; line-height: 1.75; }
.fcl-formal-list li + li { margin-top: 5px; }

.fcl-zero-example { margin: 14px 0; padding: 15px; border: 1px solid var(--fcl-border); border-radius: 12px; overflow-x: auto; }
.fcl-zero-row { display: grid; grid-template-columns: 50px repeat(6, minmax(34px, 1fr)); gap: 6px; min-width: 300px; align-items: center; }
.fcl-zero-row + .fcl-zero-row { margin-top: 7px; }
.fcl-zero-row > span { color: var(--fcl-muted); font-size: 11px; font-weight: 900; }
.fcl-zero-row strong { display: flex; justify-content: center; align-items: center; min-height: 36px; background: var(--fcl-bg-secondary); border: 1px solid var(--fcl-border); border-radius: 6px; color: var(--fcl-heading); font-size: 13px; }
.fcl-zero-row strong.highlight { color: #ef4444; border-color: rgba(239,68,68,.38); background: rgba(239,68,68,.09); }

.fcl-transaction { border: 1px solid var(--fcl-border); border-radius: 12px; overflow: hidden; }
.fcl-transaction-heading { display: flex; justify-content: space-between; padding: 13px 16px; background: var(--fcl-bg-secondary); border-bottom: 1px solid var(--fcl-border); }
.fcl-transaction-heading span, .fcl-transaction-heading strong { font-size: 10px; font-weight: 900; }
.fcl-transaction-heading span { color: var(--fcl-muted); }
.fcl-transaction-heading strong { color: var(--fcl-heading); }
.fcl-transaction-grid { display: grid; grid-template-columns: minmax(0, 1fr) 40px minmax(0, 1fr); align-items: center; padding: 24px 12px; }
.fcl-transaction-player { text-align: center; }
.fcl-transaction-player > span { display: block; color: var(--fcl-muted); font-size: 11px; font-weight: 900; }
.fcl-transaction-player > strong { display: block; margin: 10px 0 6px; font-size: clamp(20px, 3vw, 30px); font-weight: 950; }
.fcl-loss { color: #ef4444; }
.fcl-win { color: #10b981; }
.fcl-transaction-player p { margin: 0; color: var(--fcl-muted); font-size: 12px; }
.fcl-transaction-divider { color: var(--fcl-subtle); font-size: 11px; font-weight: 900; text-align: center; }
.fcl-transaction-footer { padding: 13px 16px; border-top: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); color: var(--fcl-muted); font-size: 12px; text-align: center; }

/* ==================== CHAPTER STEPPER ==================== */

.fcl-chapter-navigation { padding: 18px 24px 22px; border-top: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-chapter-progress { display: flex; justify-content: space-between; align-items: center; }
.fcl-chapter-progress span { color: var(--fcl-muted); font-size: 10px; font-weight: 900; letter-spacing: .1em; }
.fcl-chapter-progress strong { color: var(--fcl-cyan); font-size: 11.5px; font-weight: 900; }
.fcl-progress-track { height: 4px; background: var(--fcl-border); border-radius: 10px; margin-top: 8px; overflow: hidden; }
.fcl-progress-track > div { height: 100%; background: linear-gradient(90deg, #1d5bd6, #38bdf8, #fbbf24); border-radius: inherit; transition: width .28s ease; }

.fcl-chapter-navigation-buttons { display: flex; justify-content: space-between; align-items: stretch; gap: 12px; margin-top: 16px; }
.fcl-navigation-button { display: flex; align-items: center; gap: 12px; padding: 11px 15px; border-radius: 10px; border: 1px solid var(--fcl-border); background: var(--fcl-surface); color: var(--fcl-heading); text-align: left; transition: transform .16s ease, border-color .16s ease; }
.fcl-navigation-button:hover { transform: translateY(-2px); border-color: var(--fcl-cyan); }
.fcl-navigation-button.next { margin-left: auto; text-align: right; }
.fcl-navigation-button > span { font-size: 18px; color: var(--fcl-cyan); }
.fcl-navigation-button small { display: block; color: var(--fcl-subtle); font-size: 9px; font-weight: 850; letter-spacing: .08em; }
.fcl-navigation-button strong { display: block; margin-top: 3px; color: var(--fcl-heading); font-size: 12px; font-weight: 900; }

/* ==================== BOTTOM CTA ==================== */

.fcl-bottom-section { position: relative; z-index: 2; padding: 0 0 64px; }

.fcl-bottom-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 28px;
  padding: 26px 32px;
}

.fcl-bottom-content { max-width: 660px; }
.fcl-bottom-content h2 { margin: 7px 0; color: var(--fcl-heading); font-family: var(--font-arena), var(--font-bengali), sans-serif; font-size: clamp(20px, 2.5vw, 27px); font-weight: 900; line-height: 1.3; }
.fcl-bottom-content p { margin: 0; color: var(--fcl-muted); font-size: 13px; line-height: 1.75; }
.fcl-bottom-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }

.fcl-primary-button,
.fcl-secondary-button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 10px 16px;
  border-radius: 10px;
  text-decoration: none;
  font-size: 12.5px;
  font-weight: 850;
  transition: transform .16s ease, border-color .16s ease, filter .16s ease;
}

.fcl-primary-button {
  color: #091326;
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  box-shadow: 0 8px 20px rgba(245,158,11,.30);
}
.fcl-primary-button:hover { transform: translateY(-2px); filter: brightness(1.06); }

.fcl-secondary-button { color: var(--fcl-heading); border: 1px solid var(--fcl-border); background: var(--fcl-bg-secondary); }
.fcl-secondary-button:hover { border-color: var(--fcl-cyan); color: var(--fcl-cyan); }

.fcl-bottom-emblem {
  flex-shrink: 0;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(56,189,248,.34);
  background: var(--fcl-blue-soft);
}
.fcl-bottom-emblem-inner { width: 94px; height: 94px; border-radius: 50%; border: 1.5px dashed rgba(245,158,11,.48); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; }
.fcl-bottom-emblem-inner img { object-fit: contain; }
.fcl-bottom-emblem-inner small { color: var(--fcl-muted); font-size: 8.5px; font-weight: 900; letter-spacing: .12em; }

/* ==================== RESPONSIVE ==================== */

@media (max-width: 1020px) {

}

@media (max-width: 960px) {
  .fcl-document-layout { grid-template-columns: 230px minmax(0, 1fr); gap: 16px; }
  .fcl-quick-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fcl-points-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .fcl-comp-grid { grid-template-columns: 1fr; }
}

@media (max-width: 820px) {
  .fcl-sidebar { display: none; }
  .fcl-mobile-navigation { display: block; }
  .fcl-document-layout { display: block; }
  .fcl-era-brief { flex-direction: column; align-items: flex-start; gap: 10px; }
  .fcl-bottom-emblem { display: none; }
}

@media (max-width: 640px) {
  .fcl-rulebook { padding-top: 54px; }
  .fcl-container { width: min(100% - 20px, 1220px); }
  .fcl-spotlight-section { padding: 14px 0 18px; }
  .fcl-brand-copy span { display: none; }
  .fcl-era-switcher { grid-template-columns: 1fr; gap: 9px; }
  .fcl-era-card { padding: 12px 13px; }
  .fcl-era-title { font-size: 13.5px; }
  .fcl-core-spotlight, .fcl-sim-card { padding: 14px; }
  .fcl-invite-bar { padding: 15px; }
  .fcl-arena-gold-btn { width: 100%; justify-content: center; }
  .fcl-document-page { padding: 18px 14px 24px; }
  .fcl-document-topline { padding: 11px 14px; }
  .fcl-compare-grid,
  .fcl-steps-grid,
  .fcl-modes-grid,
  .fcl-auction-grid,
  .fcl-profile-grid,
  .fcl-lineup-grid,
  .fcl-provision-grid {
    grid-template-columns: 1fr;
  }
  .fcl-sim-balls { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .fcl-points-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fcl-format-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fcl-format-summary > div:nth-child(3) { border-left: 0; border-top: 1px solid var(--fcl-border); }
  .fcl-format-summary > div:nth-child(4) { border-top: 1px solid var(--fcl-border); }
  .fcl-rule { grid-template-columns: 44px minmax(0, 1fr); gap: 8px; }
  .fcl-bottom-card { padding: 18px 15px; }
}


.fcl-spotlight-section.is-compact-adapt {
  padding: 16px 0 6px;
}

.fcl-adapt-strip {
  margin-top: 12px;
  padding: 11px 15px;
  border-radius: 13px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.fcl-dark .fcl-adapt-strip {
  background: rgba(12, 21, 41, 0.88);
  backdrop-filter: blur(8px);
}

.fcl-adapt-strip.is-grad {
  border-color: rgba(251, 191, 36, 0.48);
}

.fcl-adapt-strip.is-vet {
  border-color: rgba(56, 189, 248, 0.36);
}

.fcl-adapt-copy {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 240px;
  flex-wrap: wrap;
}

.fcl-adapt-badge {
  padding: 3px 9px;
  border-radius: 999px;
  font-family: var(--font-arena), sans-serif;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.fcl-adapt-badge.is-gold {
  background: rgba(251, 191, 36, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.5);
  color: var(--fcl-amber);
}

.fcl-adapt-badge.is-cyan {
  background: var(--fcl-blue-soft);
  border: 1px solid rgba(56, 189, 248, 0.42);
  color: var(--fcl-cyan);
}

.fcl-adapt-copy p {
  margin: 0;
  font-size: 12.6px;
  font-weight: 650;
  color: var(--fcl-text);
  line-height: 1.5;
}

.fcl-adapt-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.fcl-adapt-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 850;
  text-decoration: none;
  border: 1px solid var(--fcl-border);
  transition: transform .15s ease, filter .15s ease;
}

.fcl-adapt-btn:hover { transform: translateY(-1px); filter: brightness(1.06); }

.fcl-adapt-btn.is-practice {
  background: rgba(168, 85, 247, 0.16);
  border-color: rgba(168, 85, 247, 0.5);
  color: var(--fcl-heading);
}

.fcl-adapt-btn.is-play {
  background: linear-gradient(105deg, #fde047, #f59e0b);
  border-color: transparent;
  color: #091224;
}

.fcl-practice-drawer {
  margin-top: 12px;
  animation: fclPageEnter .24s ease both;
}

/* ==================== ENTRY GATE & 6-MISSION FRESHER WIZARD (v111) ==================== */

.fcl-fresher-replay-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 11px;
  border-radius: 9px;
  border: 1px solid rgba(251,191,36,.48);
  background: rgba(251,191,36,.13);
  color: var(--fcl-amber);
  font-size: 11.5px;
  font-weight: 850;
  transition: transform .15s ease, filter .15s ease;
}
.fcl-fresher-replay-btn:hover { transform: translateY(-1px); filter: brightness(1.08); }

.fcl-gate-section {
  position: relative;
  z-index: 2;
  padding: 20px 0 60px;
}

.fcl-gate-center {
  margin: 34px auto 0;
  max-width: 960px;
  text-align: center;
}

.fcl-gate-title {
  margin: 14px 0 0;
  color: var(--fcl-heading);
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(26px, 4.2vw, 46px);
  font-weight: 900;
  line-height: 1.22;
}

.fcl-gate-title span {
  background-image: linear-gradient(95deg, #fbbf24 0%, #38bdf8 55%, #34d399 100%);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
}

.fcl-light .fcl-gate-title span {
  background-image: linear-gradient(95deg, #d97706 0%, #1d5bd6 55%, #059669 100%);
}

.fcl-gate-sub {
  margin: 12px auto 0;
  max-width: 680px;
  font-size: 14.5px;
  line-height: 1.75;
  color: var(--fcl-text);
}

.fcl-gate-grid {
  margin-top: 28px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  text-align: left;
}

.fcl-gate-card {
  display: flex;
  flex-direction: column;
  padding: 22px;
  border-radius: 18px;
  border: 1.5px solid var(--fcl-border);
  background: var(--fcl-surface);
  box-shadow: var(--fcl-shadow);
  transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease;
}

.fcl-dark .fcl-gate-card {
  background: rgba(13, 22, 44, 0.94);
  backdrop-filter: blur(10px);
}

.fcl-gate-card:hover {
  transform: translateY(-4px);
}

.fcl-gate-card.is-fresher {
  border-color: rgba(56,189,248,.65);
  box-shadow: 0 18px 46px rgba(29,91,214,.22), 0 0 28px rgba(56,189,248,.14);
}

.fcl-gate-card.is-fresher:hover {
  border-color: #fbbf24;
  box-shadow: 0 22px 52px rgba(245,158,11,.24), 0 0 32px rgba(56,189,248,.22);
}

.fcl-gate-card.is-veteran:hover {
  border-color: var(--fcl-cyan);
}

.fcl-gate-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.fcl-gate-icon { font-size: 30px; line-height: 1; }

.fcl-gate-pill {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 900;
  background: var(--fcl-surface-raised);
  border: 1px solid var(--fcl-border);
  color: var(--fcl-muted);
}

.fcl-gate-pill.is-hot {
  background: rgba(251,191,36,.16);
  border-color: rgba(251,191,36,.48);
  color: var(--fcl-amber);
}

.fcl-gate-card h2 {
  margin: 14px 0 8px;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: 22px;
  font-weight: 900;
  color: var(--fcl-heading);
}

.fcl-gate-card p {
  margin: 0;
  flex: 1;
  font-size: 13.5px;
  line-height: 1.72;
  color: var(--fcl-text);
}

.fcl-gate-steps-preview {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fcl-gate-steps-preview span {
  padding: 4px 9px;
  border-radius: 8px;
  background: var(--fcl-bg-secondary);
  border: 1px solid var(--fcl-border);
  font-size: 11px;
  font-weight: 800;
  color: var(--fcl-heading);
}

.fcl-gate-cta {
  margin-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 13.5px;
  font-weight: 900;
}

.fcl-gate-cta.is-gold {
  background: linear-gradient(105deg, #fde047 0%, #fbbf24 45%, #fb923c 100%);
  color: #091224;
  box-shadow: 0 10px 24px rgba(245,158,11,.34);
}

.fcl-gate-cta.is-outline {
  background: var(--fcl-blue-soft);
  border: 1.5px solid rgba(56,189,248,.42);
  color: var(--fcl-cyan);
}

/* ==================== 6-MISSION FRESHER WIZARD ==================== */

.fcl-wiz-section {
  position: relative;
  z-index: 2;
  padding: 18px 0 64px;
}

.fcl-wiz-container {
  max-width: 960px;
}

.fcl-wiz-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.fcl-wiz-back,
.fcl-wiz-skip {
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
  color: var(--fcl-heading);
  font-size: 12px;
  font-weight: 800;
  transition: border-color .16s ease, color .16s ease;
}

.fcl-wiz-back:hover,
.fcl-wiz-skip:hover {
  border-color: var(--fcl-cyan);
  color: var(--fcl-cyan);
}

.fcl-wiz-top-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.fcl-wiz-stepper {
  margin-bottom: 16px;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-surface);
}

.fcl-dark .fcl-wiz-stepper {
  background: rgba(13, 22, 44, 0.90);
}

.fcl-wiz-step-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 900;
}

.fcl-wiz-step-meta span { color: var(--fcl-amber); font-family: var(--font-arena), var(--font-bengali), sans-serif; }
.fcl-wiz-step-meta strong { color: var(--fcl-heading); }

.fcl-wiz-bar {
  margin-top: 9px;
  height: 6px;
  border-radius: 999px;
  background: var(--fcl-border);
  overflow: hidden;
}

.fcl-wiz-bar > div {
  height: 100%;
  background: linear-gradient(90deg, #1d5bd6, #38bdf8, #fbbf24);
  transition: width .3s ease;
}

.fcl-wiz-dots {
  margin-top: 11px;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}

.fcl-wiz-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 5px;
  border-radius: 8px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  color: var(--fcl-muted);
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
}

.fcl-wiz-dot b {
  font-family: var(--font-arena), sans-serif;
  font-size: 10px;
}

.fcl-wiz-dot.is-cur {
  border-color: #38bdf8;
  background: var(--fcl-blue-soft);
  color: var(--fcl-heading);
}

.fcl-wiz-dot.is-done {
  border-color: rgba(16,185,129,.45);
  background: rgba(16,185,129,.12);
  color: var(--fcl-green);
}

.fcl-wiz-card {
  padding: 24px;
  animation: fclPageEnter .26s ease both;
}

.fcl-wiz-head h2 {
  margin: 8px 0 6px;
  font-family: var(--font-arena), var(--font-bengali), sans-serif;
  font-size: clamp(20px, 2.8vw, 28px);
  font-weight: 900;
  color: var(--fcl-heading);
  line-height: 1.3;
}

.fcl-wiz-head p {
  margin: 0;
  font-size: 13.8px;
  line-height: 1.72;
  color: var(--fcl-text);
}

/* Mission 1 Flashcards */
.fcl-fc-grid {
  margin-top: 18px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.fcl-fc-card {
  display: flex;
  flex-direction: column;
  text-align: left;
  min-height: 215px;
  padding: 15px;
  border-radius: 14px;
  border: 1.5px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  transition: transform .18s ease, border-color .2s ease, background .2s ease, box-shadow .2s ease;
}

.fcl-fc-card:hover {
  transform: translateY(-3px);
  border-color: var(--fcl-cyan);
}

.fcl-fc-card.is-tone-blue {
  border-color: rgba(56,189,248,.52);
  background: linear-gradient(160deg, rgba(29,91,214,.14), var(--fcl-bg-secondary));
}

.fcl-fc-card.is-tone-win {
  border-color: rgba(16,185,129,.52);
  background: linear-gradient(160deg, rgba(16,185,129,.14), var(--fcl-bg-secondary));
}

.fcl-fc-card.is-tone-out {
  border-color: rgba(239,68,68,.52);
  background: linear-gradient(160deg, rgba(239,68,68,.14), var(--fcl-bg-secondary));
}

.fcl-fc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 12px;
}

.fcl-fc-badge {
  font-size: 10px;
  font-weight: 900;
  color: var(--fcl-cyan);
}

.fcl-fc-state {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--fcl-surface-raised);
  font-size: 9.5px;
  font-weight: 850;
  color: var(--fcl-muted);
}

.fcl-fc-front {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 7px;
}

.fcl-fc-big-icon { font-size: 34px; line-height: 1; }
.fcl-fc-front h3 { margin: 0; font-size: 15px; font-weight: 900; color: var(--fcl-heading); }
.fcl-fc-front p { margin: 0; font-size: 12px; color: var(--fcl-amber); font-weight: 800; }

.fcl-fc-back {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.fcl-fc-back-head { display: flex; align-items: center; gap: 7px; }
.fcl-fc-back-head span { font-size: 20px; }
.fcl-fc-back-head h3 { margin: 0; font-size: 14.5px; font-weight: 900; color: var(--fcl-heading); line-height: 1.3; }
.fcl-fc-back p { margin: 0; font-size: 12.2px; line-height: 1.68; color: var(--fcl-text); }

.fcl-fc-example {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 7px 9px;
  border-radius: 9px;
  background: var(--fcl-surface);
  border: 1px solid var(--fcl-border);
  font-size: 11px;
  font-weight: 900;
}

.fcl-fc-example span { color: var(--fcl-heading); }
.fcl-fc-example i { font-style: normal; color: var(--fcl-subtle); }
.fcl-fc-example b { margin-left: auto; color: var(--fcl-amber); }

/* Mission 2 Coin Toss */
.fcl-toss-arena {
  margin-top: 20px;
  padding: 26px 18px;
  border-radius: 15px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  text-align: center;
}

/* Official FCL coin — identical to Match Highlights SilverCoin */
.fcl-rules-coin-flight { perspective: 650px; filter: drop-shadow(0 12px 28px rgba(0,0,0,.45)); }
.fcl-rules-coin { position: relative; width: 168px; max-width: 52vw; aspect-ratio: 1; transform-style: preserve-3d; }
.fcl-rules-coin-face { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 50%; box-shadow: 0 3px 0 #69737e, 0 5px 0 #45515d; }
.fcl-rules-coin-face + .fcl-rules-coin-face { transform: rotateY(180deg); }
.fcl-rules-coin-face svg { width: 100%; height: 100%; display: block; }
.fcl-rules-coin.is-tails { transform: rotateY(180deg); }
.fcl-rules-coin-flight.is-flipping .fcl-rules-coin { animation: fclRulesCoinFlip 0.75s ease-in-out; }
@keyframes fclRulesCoinFlip {
  0% { transform: rotateY(0deg) translateY(0); }
  50% { transform: rotateY(540deg) translateY(-16px); }
  100% { transform: rotateY(1080deg) translateY(0); }
}
@media (prefers-reduced-motion: reduce) { .fcl-rules-coin-flight.is-flipping .fcl-rules-coin { animation: none; } }

.fcl-toss-btns {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.fcl-toss-call-btn,
.fcl-toss-pick-btn {
  padding: 11px 20px;
  border-radius: 11px;
  border: 1.5px solid rgba(251,191,36,.55);
  background: rgba(251,191,36,.14);
  color: var(--fcl-heading);
  font-size: 13.5px;
  font-weight: 900;
  transition: transform .15s ease, background .15s ease;
}

.fcl-toss-call-btn.is-alt {
  border-color: rgba(56,189,248,.55);
  background: var(--fcl-blue-soft);
}

.fcl-toss-pick-btn.active {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #091224;
  border-color: transparent;
}

.fcl-toss-call-btn:hover,
.fcl-toss-pick-btn:hover { transform: translateY(-2px); }

.fcl-toss-win-msg {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 900;
  color: var(--fcl-green);
}

/* Missions 3 & 4 Mini Batting/Bowling Box */
.fcl-mini-match-box {
  margin-top: 18px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fcl-mini-scorebar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 9px 13px;
  border-radius: 10px;
  background: var(--fcl-surface);
  border: 1px solid var(--fcl-border);
}

.fcl-mini-scorebar span { font-size: 11.5px; font-weight: 900; color: var(--fcl-muted); }
.fcl-mini-scorebar strong { font-family: var(--font-arena), sans-serif; font-size: 20px; font-weight: 900; color: var(--fcl-cyan); }
.fcl-mini-scorebar small { font-size: 12px; color: var(--fcl-muted); font-weight: 700; }

.fcl-mini-6balls {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

/* Mission 5 Quiz & Modes */
.fcl-quiz-box {
  margin-top: 16px;
  padding: 16px;
  border-radius: 14px;
  border: 1.5px solid rgba(56,189,248,.38);
  background: var(--fcl-bg-secondary);
}

.fcl-quiz-q {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 14.5px;
  color: var(--fcl-heading);
}

.fcl-quiz-opts {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.fcl-quiz-opt {
  padding: 11px 12px;
  border-radius: 10px;
  border: 1.5px solid var(--fcl-border);
  background: var(--fcl-surface);
  color: var(--fcl-heading);
  font-size: 12.8px;
  font-weight: 850;
  transition: transform .14s ease, border-color .15s ease;
}

.fcl-quiz-opt:hover { transform: translateY(-1px); border-color: var(--fcl-cyan); }
.fcl-quiz-opt.is-right { border-color: #10b981; background: rgba(16,185,129,.16); color: var(--fcl-green); }
.fcl-quiz-opt.is-wrong { border-color: #ef4444; background: rgba(239,68,68,.14); color: #ef4444; }

.fcl-quiz-fb { margin: 11px 0 0; font-size: 12.8px; font-weight: 850; }
.fcl-quiz-fb.is-right { color: var(--fcl-green); }
.fcl-quiz-fb.is-wrong { color: var(--fcl-amber); }

.fcl-wiz-modes-label {
  margin: 18px 0 10px;
  font-size: 12.5px;
  font-weight: 900;
  color: var(--fcl-cyan);
}

.fcl-wiz-modes-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.fcl-wiz-mode-chip {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 12px;
  border-radius: 11px;
  border: 1px solid var(--fcl-border);
  border-left-width: 3px;
  background: var(--fcl-bg-secondary);
}

.fcl-wiz-mode-chip span { font-size: 19px; line-height: 1; }
.fcl-wiz-mode-chip strong { display: block; font-size: 13px; font-weight: 900; color: var(--fcl-heading); }
.fcl-wiz-mode-chip p { margin: 2px 0 0; font-size: 11.2px; color: var(--fcl-muted); line-height: 1.45; }

/* Mission 6 Rookie Pass */
.fcl-wiz-finish { text-align: center; }

.fcl-rookie-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 15px;
  border-radius: 999px;
  background: rgba(251,191,36,.16);
  border: 1.5px solid rgba(251,191,36,.52);
  color: var(--fcl-amber);
  font-family: var(--font-arena), sans-serif;
  font-size: 11.5px;
  font-weight: 900;
  letter-spacing: .12em;
}

.fcl-wiz-finish h2 {
  margin: 14px 0 8px;
  font-size: clamp(22px, 3vw, 31px);
  font-weight: 900;
  color: var(--fcl-heading);
}

.fcl-finish-sub {
  margin: 0 auto;
  max-width: 620px;
  font-size: 13.8px;
  line-height: 1.72;
  color: var(--fcl-text);
}

.fcl-rookie-stats {
  margin: 20px auto;
  max-width: 560px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.fcl-rookie-stats > div {
  padding: 13px 10px;
  border-radius: 12px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
}

.fcl-rookie-stats small { display: block; font-size: 10px; font-weight: 900; color: var(--fcl-muted); }
.fcl-rookie-stats strong { display: block; margin-top: 5px; font-size: 17px; font-weight: 900; color: var(--fcl-cyan); }
.fcl-rookie-stats strong span { font-size: 12px; font-weight: 700; color: var(--fcl-muted); }
.fcl-finish-hint { margin: 4px 0 0; max-width: 480px; font-size: 12px; font-weight: 700; line-height: 1.55; color: var(--fcl-muted); }

.fcl-finish-actions {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.fcl-finish-primary {
  width: 100%;
  max-width: 440px;
  justify-content: center;
  font-size: 14.5px;
}

.fcl-finish-secondary {
  width: 100%;
  max-width: 440px;
  padding: 12px 18px;
  border-radius: 11px;
  border: 1.5px solid rgba(56,189,248,.45);
  background: var(--fcl-blue-soft);
  color: var(--fcl-heading);
  font-size: 13px;
  font-weight: 850;
  transition: transform .15s ease, border-color .15s ease;
}

.fcl-finish-secondary:hover { transform: translateY(-1px); border-color: var(--fcl-cyan); }
.fcl-finish-replay { margin-top: 14px; }

/* Wizard Footer Buttons */
.fcl-wiz-footer {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--fcl-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.fcl-wiz-ghost-btn {
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--fcl-border);
  background: var(--fcl-bg-secondary);
  color: var(--fcl-heading);
  font-size: 12.5px;
  font-weight: 800;
}

.fcl-wiz-ready-note {
  font-size: 12.5px;
  font-weight: 850;
  color: var(--fcl-green);
}

.fcl-wiz-next-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 12px 20px;
  border: 0;
  border-radius: 11px;
  background: linear-gradient(105deg, #fde047 0%, #fbbf24 45%, #fb923c 100%);
  color: #091224;
  font-size: 13.5px;
  font-weight: 900;
  box-shadow: 0 10px 24px rgba(245,158,11,.34);
  transition: transform .16s ease, filter .16s ease;
}

.fcl-wiz-next-btn:hover { transform: translateY(-2px); filter: brightness(1.06); }

@media (max-width: 820px) {
  .fcl-gate-grid,
  .fcl-fc-grid,
  .fcl-quiz-opts,
  .fcl-wiz-modes-grid {
    grid-template-columns: 1fr;
  }
  .fcl-wiz-dots {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .fcl-mini-6balls {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .fcl-gate-center { margin-top: 20px; }
  .fcl-gate-card { padding: 17px; }
  .fcl-wiz-card { padding: 16px 14px; }
  .fcl-fc-card { min-height: 165px; }
  .fcl-wiz-next-btn { width: 100%; justify-content: center; }
  .fcl-mini-6balls { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .fcl-rookie-stats { grid-template-columns: 1fr; }
}

@media (prefers-reduced-motion: reduce) {
  .fcl-rulebook *,
  .fcl-rulebook *::before,
  .fcl-rulebook *::after {
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
`;
