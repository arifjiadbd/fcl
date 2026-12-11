import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AdaptivePerformanceProvider from "@/components/AdaptivePerformanceProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ThemeProvider } from "@/components/ThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://fclbd.vercel.app"),
  title: "Facebook Cricket League (FCL) | Official Digital Platform",
  description:
    "Official digital platform of Facebook Cricket League (FCL). Real-time cricket stats, player profiles, MVP leaderboard, and all-time records.",
  keywords: [
    "FCL",
    "Facebook Cricket League",
    "Virtual Cricket",
    "Cricket Records",
    "FCL MVP",
    "Player Statistics",
  ],
  authors: [{ name: "Arif Ziad" }],
  icons: {
    icon: "/fcl-logo.png",
    shortcut: "/fcl-logo.png",
    apple: "/fcl-logo.png",
  },
  openGraph: {
    title: "Facebook Cricket League (FCL) | Official Digital Platform",
    description: "One Game. One Community. The Game Lives Beyond The Field.",
    url: "https://fclbd.vercel.app",
    siteName: "Facebook Cricket League",
    images: [
      {
        url: "/fcl-logo.png",
        width: 1200,
        height: 630,
        alt: "Facebook Cricket League Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Facebook Cricket League (FCL)",
    description: "One Game. One Community. The Game Lives Beyond The Field.",
    images: ["/fcl-logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body 
        suppressHydrationWarning 
        className="min-h-full flex flex-col justify-between bg-white dark:bg-[#020617] text-slate-900 dark:text-white transition-colors duration-300"
      >
        <ThemeProvider>
          <AdaptivePerformanceProvider>
          
          {/* ১. সেন্ট্রাল হেডার */}
          <Navbar />

          {/* ২. মূল পেজের কন্টেন্ট */}
          <div className="flex-grow">
            {children}
          </div>

          {/* ৩. সেন্ট্রাল ফুটার */}
          <Footer />

        </AdaptivePerformanceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}