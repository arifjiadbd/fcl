import type { Metadata } from "next";
import {
  Chakra_Petch,
  Plus_Jakarta_Sans,
  Noto_Sans_Bengali,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import AdaptivePerformanceProvider from "@/components/AdaptivePerformanceProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AppBrowserGuard from "@/components/AppBrowserGuard";
import NewYear2027Provider from "@/components/NewYear2027Provider";
import MemberFeedbackWidget from "@/components/MemberFeedbackWidget";
import { ThemeProvider } from "@/components/ThemeProvider";

const chakraPetch = Chakra_Petch({
  variable: "--font-arena",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  preload: false,
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const notoSansBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  preload: false,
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
      className={`${chakraPetch.variable} ${plusJakarta.variable} ${notoSansBengali.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col justify-between bg-[#eef2f7] dark:bg-[#070c17] text-[#0c1322] dark:text-[#f1f5f9] transition-colors duration-200"
      >
        <ThemeProvider>
          <AdaptivePerformanceProvider>
            <NewYear2027Provider>
            {/* Smart Open in Chrome / FCL App Popup */}
            <AppBrowserGuard />

            {/* Central Header */}
            <Navbar />

            {/* Page Content */}
            <div className="flex-grow">{children}</div>

            {/* Central Footer */}
            <Footer />

            {/* Bottom-Left FCL Family Idea & Messenger Widget */}
            <MemberFeedbackWidget />
            </NewYear2027Provider>
          </AdaptivePerformanceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
