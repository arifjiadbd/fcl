"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type ExitConfirmModalProps = {
  open: boolean;
  onClose: () => void;
};

export default function ExitConfirmModal({ open, onClose }: ExitConfirmModalProps) {
  const [exited, setExited] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setExited(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !mounted || typeof document === "undefined") return null;

  const handleConfirmExit = () => {
    try {
      window.close();
    } catch {
      /* ignore */
    }
    setExited(true);
  };

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        backgroundColor: "rgba(2, 6, 23, 0.80)",
        backdropFilter: "blur(8px)",
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Exit FCL App Confirmation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !exited) onClose();
      }}
    >
      {/* Stylish Broadcast TV Frame matching FCL Homepage Arena Vibe */}
      <div className="relative w-full max-w-md overflow-hidden rounded-[24px] border-2 border-cyan-400/50 bg-gradient-to-b from-[#0b1834] via-[#071124] to-[#040915] text-white shadow-[0_0_50px_rgba(34,211,238,0.28),0_25px_70px_rgba(0,0,0,0.88)]">
        {/* Top Broadcast TV Status Bar */}
        <div className="flex items-center justify-between border-b border-cyan-400/20 bg-slate-950/75 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />
            <span
              className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-cyan-300"
              style={{ fontFamily: "var(--font-arena), sans-serif" }}
            >
              FCL DIGITAL ARENA · TV
            </span>
          </div>
          <span className="rounded border border-white/20 bg-white/5 px-1.5 py-0.5 text-[9px] font-black tracking-widest text-slate-300">
            HD
          </span>
        </div>

        {/* Inner TV Screen */}
        <div className="relative px-6 py-6 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              background:
                "radial-gradient(circle at 50% 0%, rgba(56,189,248,0.45), transparent 65%)",
            }}
          />

          {/* Glowing FCL Logo inside TV Bezel */}
          <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-cyan-400/45 bg-gradient-to-br from-cyan-500/20 via-blue-900/40 to-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.35)]">
            <img
              src="/fcl-logo.png"
              alt="FCL Logo"
              className="h-14 w-14 object-contain drop-shadow-[0_2px_10px_rgba(56,189,248,0.5)]"
            />
          </div>

          {!exited ? (
            <>
              <h2
                className="text-xl font-black tracking-wide text-white"
                style={{ fontFamily: "var(--font-arena), sans-serif" }}
              >
                EXIT FCL ARENA?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                আপনি কি <span className="font-bold text-cyan-300">Facebook Cricket League (FCL)</span> অ্যাপ থেকে বেরিয়ে যেতে চান?
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-3 text-sm font-extrabold text-cyan-200 hover:bg-cyan-500/25 active:scale-[0.98] transition cursor-pointer"
                >
                  <span>🏏</span>
                  <span>No, Stay</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExit}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 px-4 py-3 text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(244,63,94,0.42)] hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                >
                  <span>⏻</span>
                  <span>Yes, Exit</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h2
                className="text-xl font-black tracking-wide text-emerald-300"
                style={{ fontFamily: "var(--font-arena), sans-serif" }}
              >
                SEE YOU NEXT MATCH!
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                ধন্যবাদ! আপনি এখন নিরাপদে এই ট্যাবটি বন্ধ করতে পারেন অথবা চাইলে আবার ফিরে আসতে পারেন।
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-[0_8px_22px_rgba(34,211,238,0.35)] hover:brightness-110 transition cursor-pointer"
              >
                <span>↩</span>
                <span>Return to FCL</span>
              </button>
            </>
          )}
        </div>

        {/* TV Stand / Footer Bezel */}
        <div className="flex items-center justify-center gap-2 border-t border-white/10 bg-slate-950/80 py-2 text-[10px] font-bold tracking-[0.2em] text-slate-400">
          <span>SAME PASSION</span>
          <span className="text-cyan-400">•</span>
          <span>NEW ERA</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
