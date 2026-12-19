"use client";

import { useEffect, useRef, useState } from "react";

type Entry = { player: { name: string }; month: number; day: number };
type DhakaDate = { year: number; month: number; day: number };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const dateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", year: "numeric", month: "numeric", day: "numeric" });
function dhakaDate(now = new Date()): DhakaDate {
  const parts = dateFormatter.formatToParts(now);
  const read = (key: string) => Number(parts.find(p => p.type === key)?.value);
  return { year: read("year"), month: read("month") - 1, day: read("day") };
}
const FORMATS = [
  {
    name: "🎉 Classic FCL Celebration",
    title: (m: string) => `🎉🎂 FCL ${m} BIRTHDAY WISHES 🎂🎉`,
    subtitle: "💖🏏 Our FCL Family, Our Togetherness! 🏏💖",
    greeting: "প্রিয় FCL পরিবারের সদস্যরা, ❤️",
    intro: (m: string) => `${m} মাসে আমাদের FCL পরিবারের সদস্যদের জন্মদিন উপলক্ষে সবাইকে জানাই আন্তরিক ভালোবাসা। 🎂🎈`,
    past: "কিছু ব্যস্ততার কারণে হয়তো সবার জন্মদিনে আলাদাভাবে উইশ করা সম্ভব হয়নি। তাই দেরিতে হলেও যারা জন্মদিন পালন করেছেন, তাদের জন্য রইল Belated Birthday Wishes। 💐",
    today: "আজ যাদের জন্মদিন, তাদের জন্য রইল বিশেষ জন্মদিনের শুভেচ্ছা ও অফুরন্ত ভালোবাসা। 🎉",
    future: "আর যাদের জন্মদিন সামনে, তাদের জন্য রইল আগাম ভালোবাসা ও শুভকামনা। ❤️",
    wish: "💝 FCL পরিবারের পক্ষ থেকে সবাইকে জন্মদিনের অনেক অনেক শুভেচ্ছা ও ভালোবাসা। আপনাদের জীবন আনন্দ, সুস্বাস্থ্য, সাফল্য ও সুন্দর মুহূর্তে ভরে উঠুক। আমাদের এই বন্ধন সবসময় অটুট থাকুক। 🤝❤️",
    request: "📢 একটি ছোট্ট অনুরোধ! 👇",
    askPast: "✅ যাদের জন্মদিনের তারিখ চলে গেছে, আপনারা কমেন্টে তাদের জন্য সুন্দর কিছু কথা লিখে শুভেচ্ছা জানিয়ে দিন। 🎂",
    askToday: "✅ আজ যাদের জন্মদিন, তাদের জন্যও কমেন্টে বিশেষ শুভেচ্ছা জানাতে ভুলবেন না। 🎉",
    askFuture: "✅ যাদের জন্মদিনের তারিখ এখনো আসেনি, তাদের জন্যও আগাম শুভকামনা জানাতে পারেন। 💐",
    missing: (m: string) => `✅ আর যদি ${m} মাসের জন্মদিনের তালিকায় আপনার নাম থাকে কিন্তু এখানে দেওয়া না হয়ে থাকে, তাহলে দয়া করে কমেন্টে আপনার নাম ও জন্মদিনের তারিখ লিখুন। আমরা যেন কাউকে ভুলে না যাই! ❤️`,
    close: "চলুন, সবাই মিলে আমাদের FCL পরিবারের প্রতিটি সদস্যের বিশেষ দিনগুলোকে আরও আনন্দময় করে তুলি। 🥰\n\nFCL শুধু একটি পরিবার নয়, এটি আমাদের বন্ধুত্ব, ভালোবাসা ও একতার বন্ধন! 🧿🤝❤️",
    separator: "",
  },
];
export default function MonthlyBirthdayPostStudio({ entries }: { entries: Entry[] }) {
  void entries;
  return null;
}
