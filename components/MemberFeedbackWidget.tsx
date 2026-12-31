"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useSiteTheme } from "./NewYear2027Provider";

const MESSENGER_MOBILE_URL = "https://m.me/arifrockss";
const MESSENGER_DESKTOP_URL = "https://www.facebook.com/messages/t/arifrockss";
const SESSION_KEY = "fcl_feedback_widget_docked";

type WidgetMode = "prompt" | "compose" | "docked";

type TopicOption = {
  id: string;
  label: string;
};

const TOPICS: TopicOption[] = [
  { id: "নতুন আইডিয়া", label: "💡 নতুন আইডিয়া" },
  { id: "আপডেট পরামর্শ", label: "🚀 আপডেট" },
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

/**
 * Synchronous copy so we NEVER await before window.open() —
 * preserving the browser's trusted user-gesture for Messenger popups on PC & Mobile.
 */
function copyTextSync(text: string): boolean {
  let ok = false;
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand("copy");
    document.body.removeChild(ta);
  } catch {
    ok = false;
  }
  if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
    ok = true;
  }
  return ok;
}

function openMessengerChatWindow() {
  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  if (isMobile) {
    // Clean personal m.me link (without unsupported ?text=) opens native Messenger app directly
    const win = window.open(MESSENGER_MOBILE_URL, "_blank", "noopener,noreferrer");
    if (!win) {
      window.location.href = MESSENGER_MOBILE_URL;
    }
    return "mobile";
  }

  // On Desktop PC: open a sleek Messenger Popup Window over the current FCL site
  // using facebook.com/messages/t/ (where PC users are already logged in!)
  const popW = 480;
  const popH = 660;
  const dualLeft = window.screenLeft ?? window.screenX ?? 0;
  const dualTop = window.screenTop ?? window.screenY ?? 0;
  const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  const left = Math.max(0, Math.round(dualLeft + (vw - popW) / 2));
  const top = Math.max(0, Math.round(dualTop + (vh - popH) / 2));

  const features = `width=${popW},height=${popH},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no,toolbar=no,menubar=no`;
  const popup = window.open(MESSENGER_DESKTOP_URL, "fcl_messenger_popup", features);
  if (popup) {
    try {
      popup.focus();
    } catch {
      /* ignore cross-origin focus error */
    }
    return "popup";
  }

  // Fallback to regular new tab if browser blocks popup dimensions
  window.open(MESSENGER_DESKTOP_URL, "_blank", "noopener,noreferrer");
  return "tab";
}

export default function MemberFeedbackWidget() {
  const pathname = usePathname() || "/";
  const { isActive: hasEventTheme } = useSiteTheme();

  const [mode, setMode] = useState<WidgetMode>("prompt");
  const [mounted, setMounted] = useState(false);
  const [topic, setTopic] = useState<string>(TOPICS[0].id);
  const [senderName, setSenderName] = useState("");
  const [ideaText, setIdeaText] = useState("");
  const [statusNote, setStatusNote] = useState("");

  // Vertical drag (Arif: feedback button movable up/down). Tap still opens
  // the composer; only movement past a small threshold counts as a drag,
  // and the click after a drag is suppressed so it does not open by mistake.
  const [dragY, setDragY] = useState(0);
  const dragRef = useRef<{
    startClientY: number;
    startOffset: number;
    minOffset: number;
    maxOffset: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const onDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const baseTop = rect.top - dragY;
    dragRef.current = {
      startClientY: e.clientY,
      startOffset: dragY,
      // Stay below the header and above the bottom navigation.
      minOffset: 64 - baseTop,
      maxOffset: window.innerHeight - 96 - (baseTop + rect.height),
      moved: false,
    };
  };
  const onDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.abs(dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const next = drag.startOffset + dy;
    setDragY(Math.min(drag.maxOffset, Math.max(drag.minOffset, next)));
  };
  const onDragPointerEnd = () => {
    if (dragRef.current?.moved) suppressClickRef.current = true;
    dragRef.current = null;
  };
  const onDragClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };
  const dragProps = {
    onPointerDown: onDragPointerDown,
    onPointerMove: onDragPointerMove,
    onPointerUp: onDragPointerEnd,
    onPointerCancel: onDragPointerEnd,
    onClickCapture: onDragClickCapture,
    style: { transform: `translateY(${dragY}px)` },
  };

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
  // On mobile Home with active Event Theme, bottom-right Event Pill sits at bottom-[82px..136px],
  // so compact "আপনার মতামত" pill sits neatly at bottom-[144px] without touching menus or flags!
  const mobilePromptBottom = isHomePage && hasEventTheme ? "bottom-[144px]" : "bottom-[78px]";
  const mobileDockedBottom = isHomePage && hasEventTheme ? "bottom-[144px]" : "bottom-[78px]";

  const dockToSidebar = () => {
    setMode("docked");
    setStatusNote("");
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const openComposer = () => {
    setMode("compose");
    setStatusNote("");
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  };

  const handleSendToMessenger = () => {
    const cleanedMsg = ideaText.trim();
    const cleanedName = senderName.trim();

    if (!cleanedMsg) {
      openMessengerChatWindow();
      setStatusNote("✓ সরাসরি Messenger চ্যাট ওপেন হয়েছে — আপনার কথা লিখে পাঠিয়ে দিন!");
      return;
    }

    const lines = [
      `🏏 FCL ওয়েবসাইট পরামর্শ (${topic})`,
      ...(cleanedName ? [`👤 নাম: ${cleanedName}`] : []),
      `💬 মেসেজ: ${cleanedMsg}`,
      `🔗 পেজ: ${pathname}`,
    ];
    const formatted = lines.join("\n");

    // 1. Copy synchronously FIRST so browser user-gesture is preserved
    const copied = copyTextSync(formatted);

    // 2. Immediately open Messenger popup (PC) or native Messenger app (Mobile)
    const launchMode = openMessengerChatWindow();

    if (copied) {
      setStatusNote(
        launchMode === "mobile"
          ? "✓ মেসেজ কপি হয়ে Messenger অ্যাপ খুলেছে — চ্যাটে Paste করে Send দিন!"
          : "✓ মেসেজ কপি হয়ে Messenger পপআপ খুলেছে — শুধু Ctrl+V (Paste) করে Enter দিন!"
      );
    } else {
      setStatusNote("✓ Messenger খুলেছে — আপনার পরামর্শটি সেখানে পাঠিয়ে দিন!");
    }
  };

  const handleDirectChatOnly = () => {
    openMessengerChatWindow();
  };

  return (
    <>
      <style>{`
        @keyframes fclFbSlideInLeft {
          from { opacity: 0; transform: translateX(-20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes fclFbPopUp {
          from { opacity: 0; transform: translateY(14px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      {/* STATE 1: DOCKED ULTRA-SLIM LEFT SIDEBAR TAB
          - Mobile: left bottom (unchanged)
          - PC (sm+): Middle-Left Sidebar (clears Chrome URL bar & Next.js icon at bottom-left, and clears top flags!) */}
      {mode === "docked" && (
        <div
          {...dragProps}
          title="উপরে-নিচে টেনে সরানো যাবে"
          className={`fixed left-0 ${mobileDockedBottom} sm:bottom-auto sm:top-[58%] sm:-translate-y-1/2 z-[56] touch-none select-none cursor-grab active:cursor-grabbing`}
        >
          <button
            type="button"
            onClick={openComposer}
            title="আপনার মতামত বা নতুন আইডিয়া দিন"
            aria-label="Open FCL feedback box"
            className="group flex items-center gap-1.5 rounded-r-full border border-l-0 border-cyan-400/60 bg-gradient-to-r from-[#0a1b38]/95 via-[#0f254a]/95 to-[#163466]/95 pl-2 pr-3 py-1.5 sm:py-2 text-white shadow-[0_8px_22px_rgba(0,0,0,0.48),0_0_16px_rgba(56,189,248,0.28)] backdrop-blur-md hover:pl-3 hover:border-amber-300/80 transition-all duration-200 cursor-pointer"
            style={{ animation: "fclFbSlideInLeft 0.3s ease-out both" }}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#00b2ff] to-[#006aff] text-white shadow-sm shrink-0">
              <MessengerIcon className="h-3.5 w-3.5" />
            </span>
            <span
              className="text-[11px] sm:text-[12px] font-extrabold text-cyan-100 group-hover:text-amber-200 whitespace-nowrap"
              style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
            >
              মতামত
            </span>
          </button>
        </div>
      )}

      {/* STATE 2: COMPACT TRIGGER PILL ("আপনার মতামত")
          - Mobile: compact bottom-left floating pill (unchanged)
          - PC (sm+): sleek Middle-Left Sidebar docked pill (zero clash with Chrome bottom-left or top flags!) */}
      {mode === "prompt" && (
        <div
          {...dragProps}
          title="উপরে-নিচে টেনে সরানো যাবে"
          className={`fixed left-2.5 sm:left-0 ${mobilePromptBottom} sm:bottom-auto sm:top-[58%] sm:-translate-y-1/2 z-[56] touch-none select-none cursor-grab active:cursor-grabbing`}
        >
          <div
            className="inline-flex items-center gap-1.5 rounded-full sm:rounded-l-none sm:rounded-r-full border sm:border-l-0 border-cyan-400/60 bg-gradient-to-r from-[#081933]/95 via-[#0e2447]/95 to-[#132b54]/95 pl-1.5 pr-2 py-1 sm:pl-2.5 sm:pr-2.5 sm:py-2 text-white shadow-[0_10px_26px_rgba(0,0,0,0.52),0_0_18px_rgba(56,189,248,0.26)] backdrop-blur-md"
            style={{ animation: "fclFbSlideInLeft 0.45s ease-out both" }}
          >
            <button
              type="button"
              onClick={openComposer}
              className="inline-flex items-center gap-1.5 sm:gap-2 pr-1 text-left cursor-pointer group"
              aria-label="আপনার মতামত জানান"
            >
              <span className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#00b2ff] via-[#0078ff] to-[#6366f1] text-white shadow-sm group-hover:scale-105 transition">
                <MessengerIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
              <span
                className="text-[11.5px] sm:text-[12.5px] font-extrabold text-amber-200 group-hover:text-white whitespace-nowrap leading-none"
                style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
              >
                আপনার মতামত
              </span>
            </button>

            <span className="h-3.5 w-[1px] bg-white/15" aria-hidden="true" />

            <button
              type="button"
              onClick={dockToSidebar}
              title="বাম সাইডবারে ছোট করে রাখুন"
              aria-label="Minimize to left sidebar"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/5 text-[10px] font-bold text-slate-300 hover:bg-white/20 hover:text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* STATE 3: FULL SPACIOUS COMPOSER MODAL CARD
          - Mobile: bottom sheet above dock (unchanged)
          - PC (sm+): vertically centered at Middle-Left (sm:top-1/2 sm:-translate-y-1/2) */}
      {mode === "compose" && (
        <>
          {/* Subtle click-outside backdrop on mobile so users can effortlessly dismiss */}
          <div
            aria-hidden="true"
            onClick={dockToSidebar}
            className="fixed inset-0 z-[61] bg-black/35 backdrop-blur-[1.5px] sm:hidden"
          />

          <div className="fixed left-3 right-3 sm:left-4 sm:right-auto bottom-[82px] sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-[62] w-auto sm:w-[366px] max-w-[calc(100vw-24px)]">
            <div
              className="overflow-hidden rounded-2xl border border-cyan-400/55 bg-[#0b1930]/98 text-white shadow-[0_22px_54px_rgba(0,0,0,0.72),0_0_26px_rgba(56,189,248,0.26)] backdrop-blur-xl max-h-[76vh] flex flex-col"
              style={{ animation: "fclFbPopUp 0.25s ease-out both" }}
            >
              {/* Top Gradient Accent */}
              <div
                className="h-[3px] w-full shrink-0"
                style={{
                  backgroundImage: "linear-gradient(90deg, #00b2ff 0%, #38bdf8 40%, #fbbf24 100%)",
                }}
              />

              {/* Header — Full Title & Spacious Breathing Gap */}
              <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00b2ff] to-[#006aff] text-white shadow">
                    <MessengerIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-[13.5px] font-black text-amber-300 leading-snug"
                      style={{ fontFamily: "var(--font-bengali), var(--font-arena), sans-serif" }}
                    >
                      💡 FCL পরিবার · কোনো আইডিয়া বা আপডেট?
                    </div>
                    <div
                      className="mt-0.5 text-[11px] font-semibold text-slate-300/90 leading-snug"
                      style={{ fontFamily: "var(--font-bengali), sans-serif" }}
                    >
                      আপনার পরামর্শ সরাসরি Messenger পপআপে পাঠিয়ে দিন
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

              {/* Body with Comfortable Spacing */}
              <div
                className="p-4 space-y-3 overflow-y-auto"
                style={{ fontFamily: "var(--font-bengali), sans-serif" }}
              >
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
                  className="w-full rounded-xl border border-white/15 bg-[#061021]/90 px-3.5 py-2.5 text-[12.5px] font-semibold text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 transition"
                />

                {/* Idea / Suggestion Textarea */}
                <textarea
                  value={ideaText}
                  onChange={(e) => {
                    setIdeaText(e.target.value);
                    if (statusNote) setStatusNote("");
                  }}
                  rows={3}
                  maxLength={500}
                  placeholder="ওয়েবসাইটে নতুন কী ফিচার বা আপডেট দেখতে চান? আপনার আইডিয়াটা এখানে লিখুন..."
                  className="w-full resize-none rounded-xl border border-white/15 bg-[#061021]/90 px-3.5 py-2.5 text-[12.5px] font-medium text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 transition leading-relaxed"
                />

                {statusNote && (
                  <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-[11.5px] font-bold text-emerald-200 leading-snug">
                    {statusNote}
                  </div>
                )}

                {/* Primary Messenger Popup Launch Action */}
                <div className="space-y-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleSendToMessenger}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00b2ff] via-[#0078ff] to-[#2563eb] px-4 py-2.5 text-[13px] font-black text-white shadow-[0_8px_20px_rgba(0,120,255,0.4)] hover:brightness-110 transition cursor-pointer"
                  >
                    <MessengerIcon className="h-4 w-4" />
                    <span>
                      {ideaText.trim()
                        ? "কপি করে Messenger পপআপ খুলুন →"
                        : "সরাসরি Messenger পপআপ খুলুন →"}
                    </span>
                  </button>

                  {ideaText.trim() ? (
                    <p className="text-center text-[10.5px] font-medium text-slate-300/80 leading-snug">
                      ক্লিক করলেই লেখা কপি হয়ে Messenger খুলবে — শুধু Paste করে Send দিন।
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDirectChatOnly}
                      className="w-full text-center text-[11px] font-semibold text-cyan-300/90 hover:text-amber-200 transition cursor-pointer"
                    >
                      কিছু না লিখেই সরাসরি Messenger চ্যাটে কথা বলুন →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
