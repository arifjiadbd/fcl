"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Item = {
  href: string;
  icon: string;
  title: string;
  en: string;
  badge?: string;
  desc: string;
  hook: string;
};

const GROUPS: { name: string; icon: string; items: Item[] }[] = [
  {
    name: "ম্যাচের দুনিয়া",
    icon: "🏏",
    items: [
      {
        href: "/matches",
        icon: "🏟️",
        title: "ম্যাচ ডিরেক্টরি ও ম্যাচ হাইলাইটস",
        en: "Match Directory & Highlights",
        badge: "Popup + Full Replay",
        desc: "বছর, মাস ও ফরম্যাট (ODI / T20 / Test) অনুযায়ী সাজানো ম্যাচ তালিকা। যেকোনো ম্যাচে tap করলে Popup খুলবে—সেখানে দুই দল, ফলাফল, তারিখ, ফরম্যাট, সিরিজের নাম, সারসংক্ষেপ ও Facebook পোস্টের লিংক পাবেন। Popup থেকে Highlights-এ গেলে পুরো আলাদা Full View খুলবে, যেখানে বল-বাই-বল commentary, স্কোরবোর্ড, ওভার/বল কন্ট্রোল ও squadসহ ম্যাচটা বাস্তবিক খেলার মতো চোখের সামনে আবার জীবন্ত হয়ে ওঠে—Classic ও 3D Stadium (ক্যামেরা অ্যাঙ্গেল, টার্ফ ভেরিয়েন্ট, ফ্লাডলাইট ও গ্যালারির placard)-সহ।",
        hook: "▶ Popup দেখুন, তারপর Highlights-এ আসল ম্যাচ আবার চালান",
      },
      {
        href: "/thrillers",
        icon: "⚡",
        title: "হাই ভোল্টেজ ম্যাচ",
        en: "High Voltage Matches",
        desc: "শেষ বল, সুপার ওভার বা নাটকীয় টার্নিং পয়েন্টে শেষ হওয়া সেরা ম্যাচগুলোর আলাদা সংগ্রহ—কোন মোড়ে ম্যাচ ঘুরেছিল তার বিবরণসহ।",
        hook: "▶ শেষ বলের উত্তেজনা আবার অনুভব করুন",
      },
      {
        href: "/extraordinary",
        icon: "🌟",
        title: "অসাধারণ পারফরম্যান্স",
        en: "Extraordinary Performance",
        desc: "একক ম্যাচে বিধ্বংসী ব্যাটিং, ম্যাচ-জেতানো বোলিং বা অলরাউন্ড ঝলকের আর্কাইভ। নিজের সেরা দিনটা এখানে আছে কি না খুঁজে দেখুন।",
        hook: "▶ নিজের সেরা পারফরম্যান্স খুঁজুন",
      },
    ],
  },
  {
    name: "তারকারা ও পরিসংখ্যান",
    icon: "👑",
    items: [
      {
        href: "/records",
        icon: "🏅",
        title: "রেকর্ড, এলিট ক্লাব ও অ্যানালাইসিস",
        en: "Records, Elite Club & Analysis",
        badge: "Elite Club Highlight",
        desc: "রেকর্ড পেজের সবচেয়ে বড় আকর্ষণ হলো এলিট ক্লাব ও গভীর অ্যানালাইসিস—কে কয়টি টুর্নামেন্ট জিতেছে, সর্বোচ্চ রানার্স-আপ ও ফাইনালিস্ট কারা, সর্বোচ্চ রান/উইকেট কার ঝুলিতে এবং দল ও প্লেয়ারদের পারফরম্যান্স তুলনা এক জায়গায় সাজানো।",
        hook: "▶ এলিট ক্লাব ও চ্যাম্পিয়ন অ্যানালাইসিস দেখুন",
      },
      {
        href: "/rankings",
        icon: "📊",
        title: "র‍্যাঙ্কিং ও MVP",
        en: "Rankings & MVP",
        desc: "ব্যাটিং, বোলিং ও অলরাউন্ডার পয়েন্ট টেবিল এবং MVP তালিকা। কার ধারাবাহিকতা সবচেয়ে বেশি, সহজেই যাচাই করা যায়।",
        hook: "▶ পয়েন্ট টেবিলে নিজের অবস্থান দেখুন",
      },
      {
        href: "/players",
        icon: "👤",
        title: "প্লেয়ার প্রোফাইল",
        en: "Players",
        desc: "ছবি, জন্মদিন, ক্যারিয়ার স্ট্যাট, ডাউনলোডযোগ্য স্ট্যাট কার্ড এবং দুই প্লেয়ারের সরাসরি Head-to-Head তুলনা।",
        hook: "▶ নিজের প্রোফাইল ও স্ট্যাট কার্ড দেখুন",
      },
      {
        href: "/gallery",
        icon: "🖼️",
        title: "ফটো গ্যালারি",
        en: "Photo Gallery",
        desc: "টুর্নামেন্ট, আড্ডা ও মাঠের মুহূর্তের ছবির সংগ্রহ—পুরনো অ্যালবামে নিজেকে খুঁজে নেওয়ার জায়গা।",
        hook: "▶ পুরনো ছবিতে নিজেকে খুঁজুন",
      },
    ],
  },
  {
    name: "আমাদের FCL",
    icon: "📰",
    items: [
      {
        href: "/news",
        icon: "🗞️",
        title: "FCL পেপার (ই-পেপার)",
        en: "FCL News Paper",
        badge: "Special Edition & Search",
        desc: "খবরের কাগজের আদলে ম্যাচ রিপোর্ট, স্কোর ও squad। এখানে বিশেষ পর্ব (Special Edition) তৈরি ও দেখা যায়, আর নিজের নাম বা দল দিয়ে সার্চ করে পুরনো/নতুন নিউজ খুঁজে বের করে বন্ধুদের সাথে শেয়ার করা যায়।",
        hook: "▶ নিজের নামের নিউজ খুঁজুন ও বিশেষ পর্ব দেখুন",
      },
      {
        href: "/birthday",
        icon: "🎂",
        title: "জন্মদিন",
        en: "Birthday",
        badge: "Cards & Wishes",
        desc: "আজ ও এই মাসে কার জন্মদিন, জন্মদিনের কার্ড, শুভেচ্ছা বার্তা ও গান—সব একসাথে। নিজের বা সতীর্থের জন্মদিন খুঁজে কার্ড বানিয়ে শুভেচ্ছা পাঠান।",
        hook: "▶ বন্ধুর জন্মদিনের কার্ড ও শুভেচ্ছা তৈরি করুন",
      },
      {
        href: "/memories",
        icon: "💭",
        title: "স্মৃতি ও আড্ডা",
        en: "Memories & Adda",
        desc: "২০১৩ সাল থেকে FCL-এর স্মৃতিচারণ, কবিতা, গান, গল্প ও কৌতুক। শুরু থেকে থাকা সদস্যদের জন্য আড্ডার ভান্ডার।",
        hook: "▶ ২০১৩-এর দিনগুলোতে ফিরে যান",
      },
      {
        href: "/calendar-2027",
        icon: "🎁",
        title: "ক্যালেন্ডার ২০২৭",
        en: "Calendar 2027 Gift",
        desc: "নিজের ছবি দিয়ে কাস্টমাইজড FCL ক্যালেন্ডার বানিয়ে ডাউনলোড করার বিশেষ উপহার পেজ।",
        hook: "▶ নিজের ক্যালেন্ডার উপহার নিন",
      },
    ],
  },
  {
    name: "খেলুন ও জানুন",
    icon: "🎮",
    items: [
      {
        href: "/play",
        icon: "🎮",
        title: "অনলাইনে খেলুন",
        en: "Play Online",
        desc: "FCL Online-এ সরাসরি ম্যাচ খেলার লিংক ও গাইডলাইন—নিজে স্কোয়াড গুছিয়ে মাঠে নামার প্রথম ধাপ।",
        hook: "▶ এখনই ম্যাচ খেলতে ঢুকুন",
      },
      {
        href: "/rules",
        icon: "📜",
        title: "খেলার নিয়ম",
        en: "Rules",
        desc: "Messenger যুগের Analog System এবং অ্যাপের Digital System—উভয় নিয়মের পরিষ্কার সংকলন।",
        hook: "▶ খেলার নিয়মগুলো এক নজরে দেখুন",
      },
      {
        href: "/?lang=bn",
        icon: "🇧🇩",
        title: "বাংলা হোম",
        en: "Bangla Home",
        desc: "মূল হোমপেজেই EN | বাংলা toggle—বাংলা চাপলেই পুরো হোম বাংলা লেআউটে, সূচিপত্রসহ সব অপশনসহ।",
        hook: "▶ বাংলায় পুরো সাইট দেখুন",
      },
      {
        href: "/",
        icon: "🏠",
        title: "মূল হোমপেজ",
        en: "Home",
        desc: "সর্বশেষ আপডেট, ফিচার্ড ম্যাচ, তারকা প্লেয়ার ও সব সেকশনের মূল প্রবেশদ্বার।",
        hook: "▶ আজকের আপডেট দেখুন",
      },
    ],
  },
];

const USER_DISCOVERY_TIPS = [
  {
    label: "নিজের নিউজ আছে কি না?",
    text: "FCL পেপারে গিয়ে নিজের নাম সার্চ করুন; বিশেষ পর্বের আর্কাইভও ওখানেই পাবেন।",
    href: "/news",
  },
  {
    label: "কে সেরা ও কতটা এগিয়ে?",
    text: "রেকর্ড পেজের এলিট ক্লাব ও অ্যানালাইসিস দেখুন, তারপর র‍্যাঙ্কিংয়ে পয়েন্ট মেলান।",
    href: "/records",
  },
  {
    label: "ম্যাচটা আবার দেখতে চান?",
    text: "ম্যাচ ডিরেক্টরিতে Popup দেখে Highlights খুলুন—বল-বাই-বল ও 3D অভিজ্ঞতা পাবেন।",
    href: "/matches",
  },
  {
    label: "কারও জন্মদিন আজ?",
    text: "জন্মদিন পেজে গিয়ে কার্ড ও শুভেচ্ছা বানিয়ে সরাসরি পাঠান।",
    href: "/birthday",
  },
];

export default function GuidePage() {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const groups = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        items: g.items.filter(
          (i) =>
            !query ||
            `${i.title} ${i.en} ${i.desc} ${i.badge ?? ""} ${g.name}`
              .toLowerCase()
              .includes(query)
        ),
      })).filter((g) => g.items.length > 0),
    [query]
  );

  return (
    <main
      className="mx-auto w-full max-w-6xl px-4 pb-24 pt-24 sm:px-6"
      style={{ color: "var(--foreground)" }}
    >
      {/* Hero */}
      <div
        className="rounded-3xl border p-6 text-center sm:p-8"
        style={{
          background:
            "linear-gradient(145deg, var(--fcl-card), var(--fcl-card-light))",
          borderColor: "var(--fcl-border)",
          boxShadow: "0 14px 40px rgba(2,6,18,0.12)",
        }}
      >
        <div className="text-4xl" aria-hidden="true">
          🗺️
        </div>
        <p
          className="mt-2 text-xs font-extrabold uppercase tracking-[0.18em]"
          style={{ color: "var(--fcl-gold)" }}
        >
          FCL Complete Site Guide
        </p>
        <h1
          className="mt-1 text-3xl font-black sm:text-4xl"
          style={{
            fontFamily: "var(--font-bengali), var(--font-arena), sans-serif",
          }}
        >
          FCL সূচিপত্র
        </h1>
        <p
          className="mx-auto mt-2 max-w-2xl text-sm sm:text-base"
          style={{ color: "var(--fcl-muted)" }}
        >
          পুরো সাইটে কোথায় কী আছে—সংক্ষেপে ও পরিষ্কারভাবে। একজন নতুন বা নিয়মিত ভিজিটর
          এসে নিজের নিউজ, এলিট ক্লাবের হিসাব, ম্যাচের Popup ও Full Highlights—সব
          সহজেই খুঁজে পাবেন[cite: 49]।
        </p>

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 খুঁজুন — এলিট ক্লাব, popup, highlights, বিশেষ পর্ব, জন্মদিন…"
          className="mx-auto mt-5 block w-full max-w-xl rounded-full border px-5 py-3 text-sm outline-none"
          style={{
            background: "var(--fcl-card)",
            borderColor: "var(--fcl-border)",
            color: "var(--foreground)",
          }}
          aria-label="সূচিপত্রে খুঁজুন"
        />

        {/* Quick discovery highlights */}
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
          {USER_DISCOVERY_TIPS.map((tip) => (
            <Link
              key={tip.href}
              href={tip.href}
              className="rounded-2xl border p-3.5 transition hover:-translate-y-0.5"
              style={{
                background: "var(--fcl-card)",
                borderColor: "var(--fcl-border)",
              }}
            >
              <span
                className="block text-xs font-extrabold"
                style={{ color: "var(--fcl-gold)" }}
              >
                {tip.label}
              </span>
              <span
                className="mt-1 block text-xs leading-relaxed"
                style={{ color: "var(--fcl-muted)" }}
              >
                {tip.text}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {groups.length === 0 && (
        <p className="mt-10 text-center text-sm" style={{ color: "var(--fcl-muted)" }}>
          কিছু পাওয়া যায়নি — অন্য শব্দে খুঁজে দেখুন।
        </p>
      )}

      {/* Groups */}
      {groups.map((g) => (
        <section key={g.name} className="mt-10">
          <h2
            className="text-xl font-extrabold sm:text-2xl"
            style={{
              fontFamily: "var(--font-bengali), var(--font-arena), sans-serif",
            }}
          >
            {g.icon} {g.name}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {g.items.map((i) => (
              <Link
                key={i.href}
                href={i.href}
                className="group flex flex-col justify-between rounded-2xl border p-5 transition hover:-translate-y-0.5"
                style={{
                  background: "var(--fcl-card)",
                  borderColor: "var(--fcl-border)",
                  boxShadow: "0 6px 22px rgba(2,6,18,0.08)",
                }}
              >
                <div>
                  <div className="flex items-start gap-3">
                    <span className="text-3xl" aria-hidden="true">
                      {i.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-extrabold leading-snug">
                          {i.title}
                        </span>
                        {i.badge && (
                          <span
                            className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                            style={{
                              borderColor: "var(--fcl-gold)",
                              color: "var(--fcl-gold)",
                            }}
                          >
                            {i.badge}
                          </span>
                        )}
                      </span>
                      <span
                        className="block text-xs font-semibold uppercase tracking-wide"
                        style={{ color: "var(--fcl-muted)" }}
                      >
                        {i.en}
                      </span>
                    </span>
                    <span
                      className="text-xl opacity-50 transition group-hover:translate-x-1"
                      aria-hidden="true"
                    >
                      ›
                    </span>
                  </div>
                  <p
                    className="mt-3 text-sm leading-relaxed"
                    style={{ color: "var(--fcl-muted)" }}
                  >
                    {i.desc}
                  </p>
                </div>
                <p
                  className="mt-4 text-sm font-bold"
                  style={{ color: "var(--fcl-gold)" }}
                >
                  {i.hook}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {/* Special features summary */}
      <section
        className="mt-12 rounded-2xl border p-5 text-sm leading-relaxed"
        style={{
          background: "var(--fcl-card-light)",
          borderColor: "var(--fcl-border)",
        }}
      >
        <h2 className="text-lg font-extrabold">✨ পুরো সাইটের সংক্ষিপ্ত হাইলাইটস</h2>
        <ul
          className="mt-2 list-disc space-y-1.5 pl-5"
          style={{ color: "var(--fcl-muted)" }}
        >
          <li>
            <strong>ম্যাচ Popup ও Highlights:</strong> Popup-এ দ্রুত তথ্য ও লিংক, আর
            Highlights-এ আলাদা ব্রডকাস্ট ভিউ—Classic ও 3D Stadium উভয় মোডসহ[cite: 49]।
          </li>
          <li>
            <strong>রেকর্ড ও অ্যানালাইসিস:</strong> এলিট ক্লাব, টুর্নামেন্ট জয়,
            রানার্স-আপ, ফাইনালিস্ট এবং রান/উইকেটের তুলনামূলক বিশ্লেষণ।
          </li>
          <li>
            <strong>FCL পেপার:</strong> বিশেষ পর্ব তৈরি/দেখা এবং নিজের নামের নিউজ খুঁজে
            নেওয়ার সুবিধা[cite: 49]।
          </li>
          <li>
            <strong>স্মার্ট কন্ট্রোল:</strong> উপরের Search, Light/Dark থিম এবং Lite/Ultra
            পারফরম্যান্স মোড।
          </li>
        </ul>
      </section>
    </main>
  );
}
