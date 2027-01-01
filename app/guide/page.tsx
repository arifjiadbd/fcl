"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Item = {
  href: string;
  icon: string;
  title: string;
  en: string;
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
        title: "ম্যাচ ডিরেক্টরি ও হাইলাইটস",
        en: "Match Directory & Highlights",
        desc: "FCL-এর সব ম্যাচ বছর, মাস ও ফরম্যাট (ODI / T20 / Test) অনুযায়ী সাজানো। যেকোনো ম্যাচে tap করলেই popup খুলবে — সেখানে ম্যাচের সারসংক্ষেপ, দুই দল, ফলাফল, তারিখ, ফরম্যাট, সিরিজের নাম আর Facebook পোস্টের লিংক থাকবে। Popup-এর Highlights বাটনে click করলে পুরো আলাদা full view খুলবে, যেন আসল ম্যাচটাই আবার চোখের সামনে হচ্ছে — বল-বাই-বল commentary, স্কোর, over/ball নিয়ন্ত্রণ, scorecard ও দুই দলের squad। চাইলে Classic TV view, চাইলে নতুন 3D Stadium view — camera angle বদলানো, floodlight night mode আর গ্যালারির placard পর্যন্ত আছে।",
        hook: "▶ আসল ম্যাচ আবার দেখুন — 3D Stadium-এ ঢুকুন!",
      },
      {
        href: "/series",
        icon: "🏆",
        title: "সিরিজ",
        en: "Series",
        desc: "কোন সিরিজে কয়টা ম্যাচ হয়েছে, কে জিতেছে, সিরিজের সব ম্যাচ এক জায়গায় গোছানো। পুরো সিরিজের গল্প একসাথে পড়া ও প্রতিটা ম্যাচের Highlights দেখা যাবে।",
        hook: "▶ প্রিয় সিরিজের পুরো গল্প একসাথে দেখুন",
      },
      {
        href: "/thrillers",
        icon: "⚡",
        title: "হাই ভোল্টেজ ম্যাচ",
        en: "High Voltage Matches",
        desc: "FCL ইতিহাসের সবচেয়ে টানটান, শেষ বল পর্যন্ত উত্তেজনার ম্যাচগুলো আলাদা করে সাজানো — কোন ম্যাচে কী ঘটেছিল তার বিবরণসহ। টানটান মুহূর্ত আবার অনুভব করতে চাইলে এখান থেকে শুরু করুন।",
        hook: "▶ শেষ বলের উত্তেজনা আবার দেখুন",
      },
      {
        href: "/extraordinary",
        icon: "🌟",
        title: "অসাধারণ পারফরম্যান্স",
        en: "Extraordinary Performance",
        desc: "এক ম্যাচে কার অসাধারণ ব্যাটিং বা বোলিং ছিল, সেই সেরা পারফরম্যান্সগুলোর সংগ্রহ — প্লেয়ারের ছবি, ম্যাচের নাম ও বিবরণসহ। নিজের সেরা দিনটা এখানে আছে কিনা খুঁজে দেখুন।",
        hook: "▶ নিজের সেরা পারফরম্যান্স খুঁজুন",
      },
    ],
  },
  {
    name: "তারকারা",
    icon: "👑",
    items: [
      {
        href: "/players",
        icon: "👤",
        title: "প্লেয়ার প্রোফাইল",
        en: "Players",
        desc: "সব প্লেয়ারের প্রোফাইল, ছবি, জন্মদিন, ক্যারিয়ার স্ট্যাট ও সুন্দর স্ট্যাট কার্ড। দুই প্লেয়ারকে পাশাপাশি compare করে কে এগিয়ে তাও দেখা যাবে, কার্ড download-ও করা যাবে।",
        hook: "▶ নিজের প্রোফাইল ও স্ট্যাট কার্ড দেখুন",
      },
      {
        href: "/rankings",
        icon: "📊",
        title: "র‍্যাঙ্কিং ও MVP",
        en: "Rankings & MVP",
        desc: "ব্যাটিং, বোলিং ও অলরাউন্ডার র‍্যাঙ্কিং — কে সবার উপরে, কে MVP, পয়েন্ট অনুযায়ী সাজানো তালিকা। নিজের অবস্থান কত নম্বরে, এখানে দেখে নিন।",
        hook: "▶ আপনি কত নম্বরে আছেন দেখুন",
      },
      {
        href: "/records",
        icon: "🏅",
        title: "রেকর্ড ও হল অব ফেম",
        en: "Records & Hall of Fame",
        desc: "FCL-এর সর্বোচ্চ রান, সেরা বোলিংসহ সব রেকর্ড এবং কিংবদন্তি প্লেয়ারদের হল অব ফেম। ইতিহাসে কার নাম সোনার অক্ষরে লেখা, এখানে পাবেন।",
        hook: "▶ কিংবদন্তিদের তালিকায় কারা আছেন দেখুন",
      },
      {
        href: "/gallery",
        icon: "🖼️",
        title: "ফটো গ্যালারি",
        en: "Photo Gallery",
        desc: "ম্যাচ, আড্ডা ও স্মৃতির ছবির সংগ্রহ এক জায়গায়। পুরনো ছবিতে নিজেকে খুঁজে পাওয়ার মজাই আলাদা।",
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
        desc: "প্রতিটা ম্যাচের খবরের কাগজের স্টাইলে রিপোর্ট — বড় শিরোনাম, সংক্ষিপ্ত স্কোর, বিস্তারিত খবর ও দুই দলের squad। বিশেষ পর্ব ও Featured খবর আলাদা করে সাজানো, তারিখ ও বিভাগ অনুযায়ী খোঁজা যায়। আপনার নিজের নামের নিউজ আছে কিনা খুঁজে বের করে পড়ুন ও বন্ধুদের শেয়ার করুন — নতুন নিউজ নিয়মিত যোগ হয়।",
        hook: "▶ নিজের নামের নিউজ খুঁজুন!",
      },
      {
        href: "/memories",
        icon: "💭",
        title: "স্মৃতি ও আড্ডা",
        en: "Memories & Adda",
        desc: "২০১৩ সাল থেকে FCL-এর স্মৃতিচারণ, কবিতা, গান, গল্প ও কৌতুক — পুরনো দিনের লেখা ও আড্ডার সংগ্রহ। যারা শুরু থেকে আছেন, তাদের জন্য এটা সোনার খনি।",
        hook: "▶ ২০১৩-এর দিনগুলোতে ফিরে যান",
      },
      {
        href: "/birthday",
        icon: "🎂",
        title: "জন্মদিন",
        en: "Birthday",
        desc: "কার জন্মদিন কবে, আজ ও এই মাসে কার কার জন্মদিন, জন্মদিনের সুন্দর কার্ড, শুভেচ্ছা আর গান। নিজের বা বন্ধুর জন্মদিন খুঁজে কার্ড বানিয়ে শুভেচ্ছা পাঠান।",
        hook: "▶ বন্ধুর জন্মদিনের কার্ড বানান",
      },
      {
        href: "/calendar-2027",
        icon: "🎁",
        title: "ক্যালেন্ডার ২০২৭",
        en: "Calendar 2027 Gift",
        desc: "নতুন বছরের উপহার — নিজের ছবি দিয়ে personalized FCL ক্যালেন্ডার বানিয়ে download করা যাবে। মাস অনুযায়ী সাজানো বিশেষ পেজ।",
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
        desc: "FCL Online অ্যাপে সরাসরি ম্যাচ খেলার লিংক ও তথ্য — নিজে দল বানিয়ে বন্ধুদের সঙ্গে এখনই খেলা যাবে। দর্শক থেকে প্লেয়ার হতে চাইলে এখান থেকে শুরু করুন।",
        hook: "▶ এখনই ম্যাচ খেলতে ঢুকুন",
      },
      {
        href: "/rules",
        icon: "📜",
        title: "খেলার নিয়ম",
        en: "Rules",
        desc: "Analog System (Messenger যুগের ঐতিহ্যবাহী নিয়ম) ও Digital System (অ্যাপে খেলার নিয়ম) — দুই যুগের নিয়মই এখানে পাওয়া যাবে। নতুন প্লেয়ারদের জন্য অবশ্যপাঠ্য।",
        hook: "▶ খেলা শেখার প্রথম ধাপ এখানে",
      },
      {
        href: "/bn",
        icon: "🇧🇩",
        title: "বাংলা হোম",
        en: "Bangla Home",
        desc: "পুরো সাইট বাংলায় দেখার হোমপেজ — যারা বাংলায় স্বচ্ছন্দ, তাদের জন্য সব বিভাগ বাংলায় সাজানো।",
        hook: "▶ বাংলায় পুরো সাইট দেখুন",
      },
      {
        href: "/",
        icon: "🏠",
        title: "মূল হোমপেজ",
        en: "Home",
        desc: "সাইটের প্রধান পেজ — সর্বশেষ ম্যাচ, খবর, তারকা প্লেয়ার ও সব বিভাগের প্রবেশদ্বার। প্রতিদিনের আপডেট এখানেই প্রথম আসে।",
        hook: "▶ আজকের আপডেট দেখুন",
      },
    ],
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
            `${i.title} ${i.en} ${i.desc} ${g.name}`.toLowerCase().includes(query)
        ),
      })).filter((g) => g.items.length > 0),
    [query]
  );

  return (
    <main
      className="mx-auto w-full max-w-6xl px-4 pb-24 pt-24 sm:px-6"
      style={{ color: "var(--foreground)" }}
    >
      <div className="text-center">
        <div className="text-4xl" aria-hidden="true">🗺️</div>
        <h1
          className="mt-2 text-3xl font-black sm:text-4xl"
          style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
        >
          FCL সূচিপত্র
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm sm:text-base" style={{ color: "var(--fcl-muted)" }}>
          কোথায় কী আছে — এক নজরে সব। যেটা খুঁজছেন, কার্ডে tap করলেই সেই পেজে চলে যাবেন।
          নিজের নামের নিউজ, নিজের স্ট্যাট, পুরনো ম্যাচের Highlights — সব এখান থেকে খুঁজে নিন।
        </p>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 খুঁজুন — যেমন: নিউজ, জন্মদিন, রেকর্ড, highlights…"
          className="mt-5 w-full max-w-xl rounded-full border px-5 py-3 text-sm outline-none"
          style={{
            background: "var(--fcl-card)",
            borderColor: "var(--fcl-border)",
            color: "var(--foreground)",
          }}
          aria-label="সূচিপত্রে খুঁজুন"
        />
      </div>

      {groups.length === 0 && (
        <p className="mt-10 text-center text-sm" style={{ color: "var(--fcl-muted)" }}>
          কিছু পাওয়া যায়নি — অন্য শব্দে খুঁজে দেখুন।
        </p>
      )}

      {groups.map((g) => (
        <section key={g.name} className="mt-10">
          <h2
            className="text-xl font-extrabold sm:text-2xl"
            style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
          >
            {g.icon} {g.name}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {g.items.map((i) => (
              <Link
                key={i.href}
                href={i.href}
                className="group block rounded-2xl border p-5 transition hover:-translate-y-0.5"
                style={{
                  background: "var(--fcl-card)",
                  borderColor: "var(--fcl-border)",
                  boxShadow: "0 6px 22px rgba(2,6,18,0.08)",
                }}
              >
                <div className="flex items-start gap-3">
                  <span className="text-3xl" aria-hidden="true">{i.icon}</span>
                  <span>
                    <span className="block text-lg font-extrabold leading-snug">{i.title}</span>
                    <span className="block text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--fcl-muted)" }}>
                      {i.en}
                    </span>
                  </span>
                  <span className="ml-auto text-xl opacity-50 transition group-hover:translate-x-1" aria-hidden="true">›</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--fcl-muted)" }}>
                  {i.desc}
                </p>
                <p className="mt-3 text-sm font-bold" style={{ color: "var(--fcl-gold)" }}>
                  {i.hook}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <section
        className="mt-12 rounded-2xl border p-5 text-sm leading-relaxed"
        style={{ background: "var(--fcl-card-light)", borderColor: "var(--fcl-border)" }}
      >
        <h2 className="text-lg font-extrabold">✨ সাইটের বিশেষ ফিচার</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5" style={{ color: "var(--fcl-muted)" }}>
          <li>Match Highlights-এ Classic ও 3D Stadium — দুই view, camera angle ও floodlight night mode</li>
          <li>উপরের Search দিয়ে ম্যাচ ও প্লেয়ার খোঁজা যায়</li>
          <li>Theme বদলানো যায় (dark / light ও রঙ)</li>
          <li>Lite / Ultra performance mode — কম শক্তির ফোনেও সাইট হালকা চলবে</li>
          <li>নিচের “আপনার মতামত” বাটনে মতামত সরাসরি পাঠানো যাবে</li>
        </ul>
      </section>
    </main>
  );
}
