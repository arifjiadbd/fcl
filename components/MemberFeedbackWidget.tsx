"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSiteTheme } from "./NewYear2027Provider";

const MESSENGER_BASE_URL = "https://m.me/arifrockss";
const SESSION_KEY = "fcl_feedback_widget_docked";

type WidgetMode = "prompt" | "compose" | "docked";

type TopicOption = {
  id: string;
  label: string;
};

const TOPICS: TopicOption[] = [
  { id: "নতুন আইডিয়া", label: "💡 নতুন আইডিয়া" },
  { id: "আপডেট পরামর্শ", label: "🚀 আপডেট পরামর্শ" },
  { id: "বাগ / সমস্যা", label: "🐞 সমস্যা" },
  { id: "মতামত", label: "❤️ মতামত" },
];

function MessengerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.145 2 11.258c0 2.91 1.454 5.505 3.727 7.204V22l3.405-1.868c.909.251 1.872.384 2.868.384 5.523 0 10-4.145 10-9.258S17.523 2 12 2zm1.007 12.463-2.548-2.717-4.97 2.717 5.467-5.803 2.61 2.717 4.908-2.717-5.467 5.803z" />
    </svg>
  );
}

export default function MemberFeedbackWidget() {
  const pathname = usePathname() || "/";
  const { isActive: hasEventTheme } = useSiteTheme();

  const [mode, setMode] = useState<WidgetMode>("prompt");
  const [mounted, setMounted] = useState(false);
  const [topic, setTopic] = useState<string>(TOPICS[0].id);
  const [senderName, setSenderName] = useState("");
  const [ideaText, setIdeaText] = useState("");
  const [copyToast, setCopyToast] = useState("");

  useEffect(() => {
    try {
      const wasDocked = sessionStorage.getItem(SESSION_KEY) === "1";
      if (wasDocked) setMode("docked");
    } catch {
      /* ignore storage errors */
    }
    setMounted(true);
  }, []);

  // Hide on Super Admin panel so admin controls stay completely uncluttered
  if (!mounted || pathname.startsWith("/superadmin")) return null;

  const isHomePage = pathname === "/" || pathname === "/bn";
  // On mobile Home with active Event Theme, bottom-right Event Pill sits at bottom-[82px],
  // so lift the prompt cleanly above it on small screens; desktop always sits at left-4 bottom-5!
  const mobileBottomClass = isHomePage && hasEventTheme ? "bottom-[150px]" : "bottom-[82px]";

  const dockToSidebar = () => {
    setMode("docked");
    setCopyToast("");
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const openComposer = () => {
    setMode("compose");
    setCopyToast("");
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  };

  const handleSendToMessenger = async () => {
    const cleanedMsg = ideaText.trim();
    const cleanedName = senderName.trim();

    if (!cleanedMsg) {
      window.open(MESSENGER_BASE_URL, "_blank", "noopener,noreferrer");
      return;
    }

    const lines = [
      `🏏 FCL ওয়েবসাইট পরামর্শ (${topic})`,
      ...(cleanedName ? [`👤 নাম: ${cleanedName}`] : []),
      `💬 মেসেজ: ${cleanedMsg}`,
      `🔗 পেজ: ${pathname}`,
    ];
    const formatted = lines.join("\n");

    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(formatted);
        copied = true;
      }
    } catch {
      /* clipboard blocked in some embedded browsers */
    }

    const targetUrl = `${MESSENGER_BASE_URL}?text=${encodeURIComponent(formatted)}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");

    setCopyToast(
      copied
        ? "✓ লেখা কপি হয়েছে — Messenger খুললে অটো না বসলে শুধু Paste করে Send দিন!"
        : "✓ Messenger ওপেন হয়েছে — আপনার পরামর্শটি পাঠিয়ে দিন!"
    );
  };

  return (
    <>
      <style>{`
        @keyframes fclFbSlideInLeft {
          from { opacity: 0; transform: translateX(-26px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fclFbPopUp {
          from { opacity: 0; transform: translateY(14px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      {/* STATE 1: DOCKED COMPACT LEFT SIDE-BAR TAB (when user clicks ✕) */}
      {mode === "docked" && (
        <button
          type="button"
          onClick={openComposer}
          title="কোনো আইডিয়া বা আপডেট পরামর্শ দিন (Messenger)"
          aria-label="Open FCL idea and suggestion box"
          className="fixed left-0 bottom-[148px] sm:bottom-6 z-[56] group flex items-center gap-1.5 rounded-r-2xl border border-l-0 border-cyan-400/55 bg-gradient-to-r from-[#0a1b38]/95 via-[#0f254a]/95 to-[#163466]/95 pl-2 pr-3 py-2 text-white shadow-[0_10px_26px_rgba(0,0,0,0.5),0_0_16px_rgba(56,189,248,0.28)] backdrop-blur-md hover:pl-3 hover:border-amber-300/75 transition-all duration-200 cursor-pointer"
          style={{ animation: "fclFbSlideInLeft 0.35s ease-out both" }}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#00b2ff] to-[#006aff] text-white shadow-sm shrink-0">
            <MessengerIcon className="h-3.5 w-3.5" />
          </span>
          <span
            className="text-[11px] font-extrabold tracking-[0.02em] text-cyan-100 group-hover:text-amber-200 whitespace-nowrap"
            style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
          >
            আইডিয়া
          </span>
        </button>
      )}

      {/* STATE 2: INITIAL BOTTOM-LEFT HIGHLIGHT PROMPT PILL (mirrors bottom-right Event Pill) */}
      {mode === "prompt" && (
        <div
          className={`fixed left-3 right-3 sm:left-4 sm:right-auto ${mobileBottomClass} sm:bottom-5 z-[56] flex justify-start`}
          style={{ animation: "fclFbSlideInLeft 0.55s ease-out both" }}
        >
          <div className="flex items-center gap-2.5 rounded-2xl border border-cyan-400/50 bg-gradient-to-r from-[#081933]/95 via-[#0e2447]/95 to-[#132b54]/95 px-3.5 py-2 sm:py-2.5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.58),0_0_20px_rgba(56,189,248,0.24)] backdrop-blur-md max-w-[395px]">
            <button
              type="button"
              onClick={openComposer}
              aria-label="Write your suggestion"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00b2ff] via-[#0078ff] to-[#6366f1] text-white shadow-[0_6px_16px_rgba(0,120,255,0.4)] hover:scale-105 transition cursor-pointer"
            >
              <MessengerIcon className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1">
              <div
                className="text-[11px] sm:text-[11.5px] font-black tracking-[0.03em] text-amber-300 leading-tight truncate"
                style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
              >
                💡 FCL পরিবার · কোনো আইডিয়া বা আপডেট?
              </div>
              <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={openComposer}
                  className="inline-flex items-center gap-1 text-[11.5px] sm:text-[12px] font-bold text-cyan-200 hover:text-amber-200 transition cursor-pointer"
                  style={{ fontFamily: "var(--font-bengali), sans-serif" }}
                >
                  <span>আপনার পরামর্শ সরাসরি Messenger-এ দিন</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={dockToSidebar}
              title="বাম সাইডবারে ছোট করে রাখুন"
              aria-label="Minimize suggestion box to left sidebar"
              className="ml-0.5 shrink-0 rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* STATE 3: INTERACTIVE IDEA & MESSENGER COMPOSER CARD */}
      {mode === "compose" && (
        <div
          className="fixed left-3 right-3 sm:left-4 sm:right-auto bottom-[82px] sm:bottom-5 z-[58] w-auto sm:w-[356px] max-w-[calc(100vw-24px)]"
          style={{ animation: "fclFbPopUp 0.25s ease-out both" }}
        >
          <div className="overflow-hidden rounded-2xl border border-cyan-400/50 bg-[#0b1930]/98 text-white shadow-[0_22px_54px_rgba(0,0,0,0.68),0_0_26px_rgba(56,189,248,0.24)] backdrop-blur-xl">
            {/* Top Gradient Accent */}
            <div
              className="h-[3px] w-full"
              style={{
                backgroundImage: "linear-gradient(90deg, #00b2ff 0%, #38bdf8 40%, #fbbf24 100%)",
              }}
            />

            {/* Header */}
            <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00b2ff] to-[#006aff] text-white shadow">
                  <MessengerIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-[13px] font-black text-amber-300 leading-tight truncate"
                    style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
                  >
                    FCL পরিবার · আইডিয়া ও পরামর্শ
                  </div>
                  <div className="text-[11px] font-semibold text-slate-300/90 leading-snug">
                    যেকোনো আপডেট বা নতুন আইডিয়া সরাসরি মেসেজ দিন
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={dockToSidebar}
                title="সাইডবারে ছোট করে রাখুন"
                aria-label="Minimize to left sidebar"
                className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-bold text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-3.5 space-y-2.5" style={{ fontFamily: "var(--font-bengali), sans-serif" }}>
              {/* Quick Category Chips */}
              <div className="flex flex-wrap gap-1.5">
                {TOPICS.map((t) => {
                  const active = topic === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTopic(t.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer border ${
                        active
                          ? "border-amber-300 bg-amber-400/20 text-amber-200"
                          : "border-white/15 bg-white/5 text-slate-300 hover:border-cyan-400/50 hover:text-white"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Optional Name Input */}
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="আপনার নাম (ঐচ্ছিক)"
                maxLength={60}
                className="w-full rounded-xl border border-white/15 bg-[#061021]/90 px-3 py-2 text-[12.5px] font-semibold text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 transition"
              />

              {/* Idea / Suggestion Textarea */}
              <textarea
                value={ideaText}
                onChange={(e) => {
                  setIdeaText(e.target.value);
                  if (copyToast) setCopyToast("");
                }}
                rows={3}
                maxLength={500}
                placeholder="ওয়েবসাইটে নতুন কী ফিচার বা আপডেট দেখতে চান? আপনার আইডিয়াটা এখানে লিখুন..."
                className="w-full resize-none rounded-xl border border-white/15 bg-[#061021]/90 px-3 py-2 text-[12.5px] font-medium text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 transition leading-relaxed"
              />

              {copyToast && (
                <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 leading-snug">
                  {copyToast}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleSendToMessenger()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00b2ff] via-[#0078ff] to-[#2563eb] px-3.5 py-2.5 text-[12.5px] font-black text-white shadow-[0_8px_20px_rgba(0,120,255,0.4)] hover:brightness-110 transition cursor-pointer"
                >
                  <MessengerIcon className="h-4 w-4" />
                  <span>{ideaText.trim() ? "Messenger-এ পাঠান →" : "সরাসরি Messenger খুলুন →"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
