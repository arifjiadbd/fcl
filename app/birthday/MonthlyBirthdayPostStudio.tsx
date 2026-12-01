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
  {
    name: "❤️ Emotional Family Wishes",
    title: (m: string) => `💝🎂 FCL ${m} BIRTHDAY CELEBRATION 🎂💝`,
    subtitle: "Our Family • Our Memories • Our Love ❤️",
    greeting: "প্রিয় FCL পরিবারের সকল প্রিয় ভাই ও বন্ধুরা, ❤️",
    intro: (m: string) => `${m} মাস আমাদের পরিবারের অনেক প্রিয় মানুষের জীবনে বিশেষ একটি উপলক্ষ নিয়ে এসেছে। ক্রিকেটের বাইরেও একে অপরের আনন্দে পাশে থাকা, বিশেষ দিনগুলো মনে রাখা এবং ভালোবাসা ভাগ করে নেওয়াই আমাদের এই পরিবারের সৌন্দর্য। 🎂🎈`,
    past: "দৈনন্দিন ব্যস্ততায় হয়তো সবার জন্মদিনে আলাদাভাবে শুভেচ্ছা পৌঁছে দিতে পারিনি। যারা ইতোমধ্যে জন্মদিন উদযাপন করেছেন, তাদের কাছে দেরির জন্য আন্তরিক দুঃখ প্রকাশ করছি এবং জানাচ্ছি Belated Birthday Wishes ও হৃদয়ের গভীর থেকে ভালোবাসা। 💐",
    today: "আজ যাদের জীবনের বিশেষ দিন, তাদের দিনটি হোক প্রিয়জনের হাসি, আনন্দ আর ভালোবাসায় পরিপূর্ণ। শুভ জন্মদিন! 🎉",
    future: "যাদের জন্মদিন এখনো সামনে অপেক্ষা করছে, তাদের জন্য এখন থেকেই রইল আগাম অভিনন্দন, ভালোবাসা ও সুন্দর দিনের প্রত্যাশা। ❤️",
    wish: "💝 সমগ্র FCL পরিবারের পক্ষ থেকে প্রত্যেককে জানাই জন্মদিনের অগণিত শুভেচ্ছা। সুস্বাস্থ্য, আনন্দ, সাফল্য ও অসংখ্য সুন্দর স্মৃতিতে ভরে উঠুক আপনাদের জীবনের প্রতিটি অধ্যায়। আমাদের পারস্পরিক শ্রদ্ধা ও ভালোবাসার বন্ধন চিরকাল অটুট থাকুক। 🤝❤️",
    request: "📢 পরিবারের সবার কাছে হৃদয় থেকে একটি অনুরোধ — 👇",
    askPast: "✅ যাদের জন্মদিন পেরিয়ে গেছে, কমেন্টে তাদের জন্য আন্তরিক কিছু কথা লিখুন; দেরিতে হলেও আপনার শুভেচ্ছা তাদের মুখে হাসি ফোটাতে পারে। 🎂",
    askToday: "✅ আজকের জন্মদিনের সদস্যদের বিশেষ দিনটিকে কমেন্টে ভালোবাসা দিয়ে আরও স্মরণীয় করে তুলুন। 🎉",
    askFuture: "✅ সামনের জন্মদিনের সদস্যদের জন্যও আগাম শুভেচ্ছা ও মঙ্গলকামনা জানিয়ে দিন। 💐",
    missing: (m: string) => `✅ ${m} মাসে আপনার জন্মদিন অথচ তালিকায় নাম না থাকলে অনুগ্রহ করে কমেন্টে নিজের নাম ও জন্মদিনের তারিখ লিখে জানান। আমাদের পরিবারের একজন সদস্যও যেন ভুলে বাদ না পড়েন। ❤️`,
    close: "চলুন, একে অপরের বিশেষ দিনগুলোকে সম্মান ও ভালোবাসায় আরও আনন্দময় করে তুলি; এই ছোট ছোট মুহূর্তই আমাদের বড় পরিবারের সুন্দর স্মৃতি। 🥰\n\nFCL কেবল একটি পরিবার নয়—এটি বন্ধুত্ব, ভালোবাসা, একতা ও হৃদয়ের গভীর এক বন্ধন। 🧿🤝❤️",
    separator: "━━━━━━━━━━━━━━━━━━━━━━",
  },
  {
    name: "🏏 Cricket & Brotherhood",
    title: (m: string) => `🏏🎂 FCL ${m} BIRTHDAY STARS 🎂🏏`,
    subtitle: "One Team Spirit • One Brotherhood • One FCL Family 🏆",
    greeting: "প্রিয় FCL পরিবারের সকল সতীর্থ ও ক্রিকেটপ্রেমী বন্ধুরা, ❤️",
    intro: (m: string) => `${m} মাসে আমাদের ক্রিকেট পরিবারের একাধিক সদস্যের জীবনের বিশেষ দিন রয়েছে। মাঠে প্রতিপক্ষ হলেও মাঠের বাইরে আমরা একই পরিবারের মানুষ; তাই জয়-পরাজয়ের পাশাপাশি সতীর্থদের জন্মদিনের আনন্দও আমরা একসঙ্গে ভাগ করে নিতে চাই। 🎂🎈`,
    past: "খেলা ও দৈনন্দিন ব্যস্ততার মাঝে হয়তো সবার জন্মদিনে ব্যক্তিগতভাবে উইশ করা সম্ভব হয়নি। যাদের বিশেষ দিন ইতোমধ্যে পেরিয়ে গেছে, তাদের জন্য আন্তরিকভাবে রইল Belated Birthday Wishes, ভালোবাসা ও দেরির জন্য দুঃখ প্রকাশ। 💐",
    today: "আজকের জন্মদিনের চ্যাম্পিয়নদের জানাই বিশেষ শুভেচ্ছা—জীবনের নতুন ইনিংস হোক আনন্দের চার-ছক্কায় ভরপুর। 🎉",
    future: "যাদের জন্মদিন সামনে আসছে, তাদের জন্য আগাম শুভকামনা; জীবনের প্রতিটি নতুন ইনিংস হোক সাফল্যময়। ❤️",
    wish: "💝 FCL পরিবারের পক্ষ থেকে প্রত্যেক জন্মদিনের সদস্যকে জানাই অনেক অনেক শুভেচ্ছা ও ভালোবাসা। মাঠে এবং জীবনে সুস্বাস্থ্য, আনন্দ, সাফল্য ও অবিস্মরণীয় সুন্দর মুহূর্ত অর্জন করুন। সতীর্থদের প্রতি আমাদের শ্রদ্ধা, বন্ধুত্ব ও একতার বন্ধন সবসময় অটুট থাকুক। 🤝❤️",
    request: "📢 প্রিয় সতীর্থদের কাছে একটি ছোট্ট অনুরোধ! 👇",
    askPast: "✅ যাদের জন্মদিন পেরিয়ে গেছে, কমেন্টে তাদের জন্য সুন্দর একটি বার্তা লিখে দেরিতে হলেও শুভেচ্ছার ইনিংস শুরু করুন। 🎂",
    askToday: "✅ আজকের জন্মদিনের চ্যাম্পিয়নদের কমেন্টে বিশেষ শুভেচ্ছা দিয়ে তাদের দিনটিকে স্মরণীয় করুন। 🎉",
    askFuture: "✅ আসন্ন জন্মদিনের সতীর্থদের জন্য আগাম শুভকামনা ও ভালোবাসা জানিয়ে রাখুন। 💐",
    missing: (m: string) => `✅ ${m} মাসের জন্মদিনের স্কোয়াডে আপনার নাম থাকার কথা অথচ তালিকায় না থাকলে কমেন্টে নাম ও জন্মদিনের তারিখ জানান। কোনো সতীর্থই যেন আমাদের শুভেচ্ছার তালিকা থেকে বাদ না পড়েন। ❤️`,
    close: "চলুন, ক্রিকেটের আনন্দের মতোই প্রতিটি সদস্যের বিশেষ দিনকে একসঙ্গে উদযাপন করে আরও রঙিন ও আনন্দময় করে তুলি। 🥰\n\nFCL শুধু একটি ক্রিকেট পরিবার নয়; এটি বন্ধুত্ব, ভালোবাসা, ভ্রাতৃত্ব ও একতার অটুট বন্ধন! 🧿🤝❤️",
    separator: "━━━━━━━━━━━━━━━━━━━━━━",
  },
  {
    name: "🏆 Official Committee Wishes",
    title: (m: string) => `🎂 FCL OFFICIAL BIRTHDAY GREETINGS | ${m} 🎂`,
    subtitle: "From FCL Management Committee • United as a Family 🤝",
    greeting: "সম্মানিত FCL পরিবারের সকল সদস্য, ❤️",
    intro: (m: string) => `${m} মাসে আমাদের পরিবারের যেসব সদস্যের জন্মদিন রয়েছে, তাদের বিশেষ দিন উপলক্ষে FCL পরিচালনা কমিটির পক্ষ থেকে এই সম্মিলিত শুভেচ্ছা বার্তা প্রকাশ করা হচ্ছে। প্রতিটি সদস্যের অবদান ও পারস্পরিক সৌহার্দ্য আমাদের কাছে অত্যন্ত মূল্যবান। 🎂🎈`,
    past: "বিভিন্ন ব্যস্ততার কারণে যথাসময়ে সবার জন্মদিনে পৃথকভাবে শুভেচ্ছা জানানো সম্ভব হয়ে না থাকলে আমরা আন্তরিকভাবে দুঃখিত। ইতোমধ্যে জন্মদিন উদযাপনকারী সকল সদস্যের প্রতি রইল Belated Birthday Wishes এবং আন্তরিক ভালোবাসা। 💐",
    today: "আজ যেসব সদস্যের জন্মদিন, তাদের প্রতি কমিটির পক্ষ থেকে বিশেষ অভিনন্দন ও আন্তরিক শুভেচ্ছা। 🎉",
    future: "যেসব সদস্যের জন্মদিন সামনে রয়েছে, তাদের প্রতিও আগাম শুভেচ্ছা, ভালোবাসা ও মঙ্গলকামনা জানাচ্ছি। ❤️",
    wish: "💝 FCL পরিবার ও পরিচালনা কমিটির পক্ষ থেকে সকল সদস্যের জন্মদিনে আন্তরিক অভিনন্দন। আপনাদের ব্যক্তিগত জীবন আনন্দ, সুস্বাস্থ্য, সাফল্য ও সুন্দর মুহূর্তে পরিপূর্ণ হোক। আমাদের সংগঠনের পারস্পরিক সম্মান, বন্ধুত্ব ও ঐক্যের সম্পর্ক সর্বদা অটুট থাকুক। 🤝❤️",
    request: "📢 সকল সদস্যের প্রতি আমাদের আন্তরিক অনুরোধ — 👇",
    askPast: "✅ ইতোমধ্যে যাদের জন্মদিন পেরিয়েছে, তাদের উদ্দেশ্যে কমেন্টে সুন্দর ও আন্তরিক শুভেচ্ছাবার্তা লিখে জানান। 🎂",
    askToday: "✅ আজকের জন্মদিনের সদস্যদের বিশেষভাবে কমেন্টে শুভেচ্ছা জানিয়ে তাদের আনন্দে অংশ নিন। 🎉",
    askFuture: "✅ আসন্ন জন্মদিনের সদস্যদের প্রতিও আগাম শুভকামনা ও অভিনন্দন জানাতে পারেন। 💐",
    missing: (m: string) => `✅ ${m} মাসে জন্মদিন থাকা কোনো সদস্যের নাম তালিকায় অনুপস্থিত থাকলে অনুগ্রহ করে কমেন্টে নিজের নাম ও জন্মদিনের তারিখ উল্লেখ করুন। তালিকাটি পূর্ণাঙ্গ রাখতে এবং কাউকে বাদ না দিতে আপনাদের সহযোগিতা কাম্য। ❤️`,
    close: "চলুন, সম্মিলিতভাবে প্রতিটি সদস্যের বিশেষ দিনকে আরও আনন্দময় ও স্মরণীয় করে তুলি। 🥰\n\nFCL কেবল একটি পরিবার নয়; এটি বন্ধুত্ব, ভালোবাসা ও ঐক্যের প্রতীক। 🧿🤝❤️\n\nশুভেচ্ছান্তে,\nFCL Management Committee",
    separator: "━━━━━━━━━━━━━━━━━━━━━━",
  },
  {
    name: "✨ Premium Festive Celebration",
    title: (m: string) => `✨🎊 FCL ${m} BIRTHDAY FESTIVAL 🎊✨`,
    subtitle: "🎈 Celebrating Our People, Our Bond & Our Togetherness 🎈",
    greeting: "💖 আমাদের প্রাণের FCL পরিবারের সকল প্রিয় সদস্য,",
    intro: (m: string) => `${m} মাসের জন্মদিনগুলো ঘিরে আমাদের পরিবারের জন্য এসেছে আনন্দ ও ভালোবাসা ছড়িয়ে দেওয়ার দারুণ একটি উপলক্ষ। একটি শুভেচ্ছা, একটি সুন্দর মন্তব্য কিংবা একটুখানি আন্তরিকতা আমাদের প্রিয় সদস্যদের বিশেষ দিনকে আরও উজ্জ্বল করে তুলতে পারে। 🎂🎈`,
    past: "জীবনের নানা ব্যস্ততায় হয়তো প্রত্যেকের জন্মদিনে আলাদাভাবে উপস্থিত থেকে শুভেচ্ছা জানানো সম্ভব হয়নি। তাই যাদের জন্মদিন ইতোমধ্যে চলে গেছে, তাদের কাছে দেরির জন্য আন্তরিক দুঃখ প্রকাশ করে জানাই উষ্ণ Belated Birthday Wishes। 💐",
    today: "আজকের জন্মদিনের তারকাদের জন্য থাকছে বিশেষ উদযাপন, একরাশ শুভেচ্ছা এবং অফুরন্ত ভালোবাসা। 🎉",
    future: "আর যাদের জন্মদিন এখনো আসেনি, তাদের জন্য রইল আগাম শুভেচ্ছা, সুন্দর আগামী দিনের প্রত্যাশা এবং অনেক অনেক ভালোবাসা। ❤️",
    wish: "💝 সমগ্র FCL পরিবারের তরফ থেকে প্রত্যেক জন্মদিনের তারকাকে জানাই আন্তরিক অভিনন্দন ও ভালোবাসা। আপনাদের জীবন হোক আনন্দময়, সুস্বাস্থ্যে ভরপুর, সাফল্যে সমৃদ্ধ এবং প্রিয়জনের সঙ্গে কাটানো অসাধারণ মুহূর্তে পূর্ণ। আমাদের এই সুন্দর বন্ধন সবসময় অটুট থাকুক। 🤝❤️",
    request: "📢✨ আসুন, সবাই মিলে শুভেচ্ছার আনন্দ ছড়িয়ে দিই! একটি ছোট্ট অনুরোধ — 👇",
    askPast: "✅ যাদের জন্মদিন ইতোমধ্যে শেষ হয়েছে, কমেন্টে তাদের জন্য সুন্দর কিছু কথা লিখে দেরিতে হলেও শুভেচ্ছা পৌঁছে দিন। 🎂",
    askToday: "✅ আজকের জন্মদিনের সদস্যদের জন্য কমেন্টে বিশেষ শুভেচ্ছা ও ভালোবাসা জানান। 🎉",
    askFuture: "✅ যাদের জন্মদিন সামনে, তাদের জন্যও আগাম শুভকামনা লিখে এই আনন্দের উৎসবে অংশ নিতে পারেন। 💐",
    missing: (m: string) => `✅ ${m} মাসের জন্মদিনের তালিকায় আপনার নাম থাকা উচিত অথচ দেওয়া হয়নি? অনুগ্রহ করে কমেন্টে আপনার নাম ও জন্মদিনের তারিখ লিখে দিন। আমাদের ভালোবাসার এই আয়োজন থেকে কেউ যেন বাদ না পড়েন। ❤️`,
    close: "চলুন, আমাদের FCL পরিবারের প্রতিটি সদস্যের জীবনের বিশেষ দিনগুলো সবাই মিলে আরও রঙিন, আনন্দময় ও স্মরণীয় করে তুলি। 🥰\n\nFCL শুধু একটি পরিবার নয়—এটি আমাদের বন্ধুত্ব, ভালোবাসা, ভ্রাতৃত্ব ও একতার চিরন্তন বন্ধন! 🧿🤝❤️",
    separator: "✦ ━━━━━━━━━━━━━━━━━━ ✦",
  },
];

function buildPost(entries: Entry[], month: number, year: number, today: DhakaDate, format: number, includeYear = false) {
  const f = FORMATS[format];
  const list = entries.filter(e => e.month === month && Number.isInteger(e.day) && e.day >= 1 && e.day <= new Date(Date.UTC(2000, month + 1, 0)).getUTCDate()).sort((a,b) => a.day - b.day);
  const relative = (e: Entry) => (year - today.year) || (month - today.month) || (e.day - today.day);
  const past = list.filter(e => relative(e) < 0), current = list.filter(e => relative(e) === 0), future = list.filter(e => relative(e) > 0);
  const group = (items: Entry[], label: string) => {
    if (!items.length) return "";
    const lines = [label];
    let previous = -1;
    for (const e of items) {
      if (previous !== e.day) { if (previous !== -1) lines.push(""); lines.push(`🎈 ${e.day} ${MONTHS[month]}`); previous = e.day; }
      lines.push(`🎂 ${e.player.name}`);
    }
    return lines.join("\n");
  };
  const intro = format === 0 && list.length ? `${BN[month]} মাসে আমাদের FCL পরিবারের ${past.length && future.length ? "কয়েকজন সদস্যের জন্মদিন ইতোমধ্যে চলে গেছে, আবার কয়েকজনের জন্মদিন আসতে যাচ্ছে" : past.length && current.length ? "কয়েকজন সদস্যের জন্মদিন ইতোমধ্যে চলে গেছে, আর আজও জন্মদিন রয়েছে" : current.length && future.length ? "কয়েকজন সদস্যের জন্মদিন আজ, আবার কয়েকজনের জন্মদিন আসতে যাচ্ছে" : past.length ? "সদস্যদের জন্মদিন ইতোমধ্যে পেরিয়ে গেছে" : current.length ? "সদস্যদের জন্মদিন আজ" : "কয়েকজন সদস্যের জন্মদিন আসতে যাচ্ছে"}। 🎂🎈` : f.intro(BN[month]);
  const sep = f.separator ? `\n\n${f.separator}\n\n` : "\n\n";
  const text = [
    `${f.title(MONTHS[month].toUpperCase() + (includeYear ? ` ${year}` : ""))}\n${f.subtitle}`,
    `${f.greeting}\n\n${intro}`,
    [past.length ? f.past : "", current.length ? f.today : "", future.length ? f.future : ""].filter(Boolean).join("\n\n"),
    [`🎂🎉 ${MONTHS[month].toUpperCase()}${includeYear ? ` ${year}` : ""} BIRTHDAY LIST 🎉`, group(past,"💐 BELATED BIRTHDAY WISHES"), group(current,"🎉 TODAY'S BIRTHDAY"), group(future,"🎈 ADVANCE BIRTHDAY WISHES")].filter(Boolean).join("\n\n"),
    f.wish,
    [f.request, past.length ? f.askPast : "", current.length ? f.askToday : "", future.length ? f.askFuture : "", f.missing(BN[month])].filter(Boolean).join("\n\n"),
    f.close,
  ].filter(Boolean).join(sep);
  return { text: list.length ? text : "", total: list.length, past: past.length, today: current.length, future: future.length };
}

export default function MonthlyBirthdayPostStudio({ entries }: { entries: Entry[] }) {
  const [authorized, setAuthorized] = useState(false);
  const [clock, setClock] = useState(dhakaDate);
  const [selection, setSelection] = useState<number | null>(null);
  const [postYear, setPostYear] = useState("");
  const [format, setFormat] = useState(0);
  const [notice, setNotice] = useState("");
  const preview = useRef<HTMLTextAreaElement>(null);
  const checking = useRef(false);
  useEffect(() => {
    let alive = true;
    let controller: AbortController | null = null;
    const verify = async () => {
      if (checking.current) return;
      checking.current = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), 10000);
      try {
        const res = await fetch("/api/newspaper", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "session" }), signal: controller.signal });
        const data = res.ok ? await res.json() : null;
        if (alive) setAuthorized(data?.authenticated === true);
      } catch { if (alive) setAuthorized(false); }
      finally { window.clearTimeout(timeout); if (alive) checking.current = false; }
    };
    const onVisible = () => { if (document.visibilityState === "visible") { setClock(dhakaDate()); void verify(); } };
    checking.current = false;
    void verify();
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => setClock(old => { const next = dhakaDate(); return old.year === next.year && old.month === next.month && old.day === next.day ? old : next; }), 15000);
    return () => { alive = false; controller?.abort(); window.clearInterval(timer); window.removeEventListener("focus", onVisible); window.removeEventListener("pageshow", onVisible); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  const month = selection ?? clock.month;
  const includeYear = /^[1-9]\d{3}$/.test(postYear);
  const invalidYear = postYear !== "" && !includeYear;
  const year = includeYear ? Number(postYear) : clock.year;
  const result = buildPost(entries, month, year, clock, format, includeYear);
  if (!authorized) return null;
  const copy = async () => {
    if (!result.text || invalidYear) return;
    // Verify the existing signed session again before copying; never modify login state on the server.
    try {
      const res = await fetch("/api/newspaper", { method:"POST", credentials:"same-origin", cache:"no-store", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"session"}) });
      const data = res.ok ? await res.json() : null;
      if (data?.authenticated !== true) { setAuthorized(false); return; }
    } catch { setNotice("সেশন যাচাই করা যায়নি। আবার চেষ্টা করুন।"); return; }
    const fresh = dhakaDate();
    const freshResult = buildPost(entries, selection ?? fresh.month, includeYear ? year : fresh.year, fresh, format, includeYear);
    setClock(fresh);
    try { await navigator.clipboard.writeText(freshResult.text); setNotice("✅ সম্পূর্ণ পোস্ট কপি হয়েছে!"); }
    catch { preview.current?.focus(); preview.current?.select(); setNotice("অটোমেটিক কপি হয়নি। নির্বাচিত লেখা Ctrl+C বা ফোনের Copy দিয়ে কপি করুন।"); }
  };
  return (
    <section id="monthly-birthday-post-studio" aria-label="Monthly Birthday Post Studio" className="bd-panel scroll-mt-24 rounded-3xl border p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="bd-em text-xs font-black">🔐 SUPER ADMIN • LOGGED IN</p><h2 className="bd-head mt-1 text-lg font-black sm:text-2xl">🎂 Monthly Birthday Post Studio</h2><p className="bd-sub mt-1 text-xs">বাংলাদেশ সময়: {clock.day} {MONTHS[clock.month]} {clock.year} • Facebook-এর জন্য পূর্ণাঙ্গ পোস্ট</p></div>
        <a href="/superadmin" className="bd-sky-btn rounded-xl border px-3 py-2 text-xs font-bold">Super Admin Hub ↗</a>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="bd-head min-w-0 text-xs font-bold">মাস<select className="bd-input mt-1 w-full rounded-xl border p-3 text-sm" value={month} onChange={e => {setSelection(Number(e.target.value));setNotice("");}}>{MONTHS.map((m,i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <label className="bd-head min-w-0 text-xs font-bold">সাল (ঐচ্ছিক)<input type="text" inputMode="numeric" maxLength={4} placeholder={String(clock.year) + " (optional)"} value={postYear} onChange={e=>{setPostYear(e.target.value.replace(/[^0-9]/g,""));setNotice("");}} aria-invalid={invalidYear} className="bd-input mt-1 w-full rounded-xl border p-3 text-sm" /></label>
        <label className="bd-head col-span-2 min-w-0 text-xs font-bold sm:col-span-1">পোস্ট ফরম্যাট<select className="bd-input mt-1 w-full rounded-xl border p-3 text-sm" value={format} onChange={e=>{setFormat(Number(e.target.value));setNotice("");}}>{FORMATS.map((f,i)=><option key={f.name} value={i}>{f.name}</option>)}</select></label>
      </div>
      <button type="button" className="bd-sky-btn mt-2 rounded-lg border px-3 py-1.5 text-xs font-bold" onClick={()=>{setSelection(null);setPostYear("");setNotice("");}}>↻ চলতি মাস (Auto)</button>
      <p className="bd-sub mt-2 text-xs">{invalidYear ? "সঠিক চার অঙ্কের সাল লিখুন অথবা ঘরটি খালি রাখুন।" : "সাল খালি রাখলে পোস্টে সাল আসবে না; চলতি বছর ধরে জন্মদিনের স্ট্যাটাস হিসাব হবে।"}</p>
      <div className="my-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[{label:"Total",n:result.total},{label:"Belated",n:result.past},{label:"Today",n:result.today},{label:"Advance",n:result.future}].map(s=><div key={s.label} className="bd-glass rounded-xl border p-3 text-center"><p className="bd-head text-xl font-black">{s.n}</p><p className="bd-sub text-xs">{s.label}</p></div>)}</div>
      {result.total ? <><label className="bd-head block text-xs font-black" htmlFor="birthday-post-preview">Live Post Preview</label><textarea id="birthday-post-preview" ref={preview} readOnly value={result.text} rows={18} className="bd-input bd-scroll mt-2 w-full resize-y rounded-2xl border p-3 text-sm leading-relaxed sm:p-5"/><button type="button" onClick={()=>void copy()} disabled={invalidYear} className="disabled:opacity-50 mt-3 w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-3 text-sm font-black text-white">📋 Copy Full Birthday Post</button></> : <p className="bd-sub rounded-xl border bd-line2 p-4 text-center text-sm">এই মাসে কোনো জন্মদিনের তথ্য পাওয়া যায়নি। অন্য মাস নির্বাচন করুন।</p>}
      <p role="status" className="bd-em mt-2 text-xs font-bold">{notice}</p>
    </section>
  );
}
