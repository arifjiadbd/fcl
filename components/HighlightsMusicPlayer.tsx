"use client";

import { useEffect, useRef, useState } from "react";

type MusicTab = "local" | "youtube";
type YtResult = { id: string; title: string; channel: string; duration: string; thumb: string };

function extractYouTubeId(raw: string): string | null {
  const txt = (raw || "").trim();
  if (!txt) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(txt)) return txt;
  try {
    const u = new URL(txt.startsWith("http") ? txt : `https://${txt}`);
    if (!u.hostname.includes("youtube.com") && !u.hostname.includes("youtu.be")) return null;
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    const v = u.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const parts = u.pathname.split("/").filter(Boolean);
    const idx = parts.findIndex((p) => p === "shorts" || p === "embed" || p === "live");
    if (idx >= 0 && parts[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1])) {
      return parts[idx + 1];
    }
  } catch {
    /* ignore */
  }
  return null;
}

export default function HighlightsMusicPlayer({ open, hideUi = false }: { open: boolean; hideUi?: boolean }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [tab, setTab] = useState<MusicTab>("youtube");

  // Draggable position state (right/bottom defaults converted to x/y once dragged)
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // Local file audio state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localUrl, setLocalUrl] = useState<string>("");
  const [localName, setLocalName] = useState<string>("");
  const [localPlaying, setLocalPlaying] = useState(false);
  const [localLoop, setLocalLoop] = useState(true);
  const [volume, setVolume] = useState(0.75);

  // YouTube search & playback state
  const [ytInput, setYtInput] = useState("");
  const [ytId, setYtId] = useState<string | null>(null);
  const [ytTitle, setYtTitle] = useState<string>("");
  const [ytResults, setYtResults] = useState<YtResult[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytError, setYtError] = useState("");

  useEffect(() => {
    if (!open) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setLocalPlaying(false);
      setYtId(null);
      setPanelOpen(false);
      setMinimized(false);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.loop = localLoop;
    }
  }, [volume, localLoop]);

  // Keep player inside viewport on window resize
  useEffect(() => {
    const onResize = () => {
      if (!pos || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - rect.width - 8);
      const maxY = Math.max(8, window.innerHeight - rect.height - 8);
      setPos((p) => (p ? { x: Math.min(Math.max(8, p.x), maxX), y: Math.min(Math.max(8, p.y), maxY) } : null));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pos]);

  const startDrag = (e: React.PointerEvent) => {
    // Ignore clicks on buttons/inputs inside header
    const target = e.target as HTMLElement;
    if (target.closest("button, input, a")) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const onDragMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || !containerRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const maxX = Math.max(8, window.innerWidth - rect.width - 8);
    const maxY = Math.max(8, window.innerHeight - rect.height - 8);
    const nx = Math.min(Math.max(8, dragRef.current.origX + dx), maxX);
    const ny = Math.min(Math.max(8, dragRef.current.origY + dy), maxY);
    setPos({ x: nx, y: ny });
  };

  const endDrag = () => {
    dragRef.current.active = false;
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localUrl) URL.revokeObjectURL(localUrl);
    const nextUrl = URL.createObjectURL(file);
    setLocalUrl(nextUrl);
    setLocalName(file.name.replace(/\.[^.]+$/, ""));
    setYtId(null);
    setTab("local");
    window.setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.volume = volume;
        audioRef.current.loop = localLoop;
        void audioRef.current.play().then(() => setLocalPlaying(true)).catch(() => setLocalPlaying(false));
      }
    }, 60);
  };

  const toggleLocalPlay = () => {
    if (!audioRef.current || !localUrl) return;
    if (audioRef.current.paused) {
      void audioRef.current.play().then(() => setLocalPlaying(true)).catch(() => {});
    } else {
      audioRef.current.pause();
      setLocalPlaying(false);
    }
  };

  const playYouTubeVideo = (id: string, title = "YouTube Audio") => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setLocalPlaying(false);
    }
    setYtId(id);
    setYtTitle(title);
    setYtError("");
    setMinimized(false);
  };

  const handleYouTubeSearchOrPlay = async () => {
    const q = ytInput.trim();
    if (!q) return;
    setYtError("");

    // If user pasted a direct YouTube link or 11-char ID, play immediately!
    const directId = extractYouTubeId(q);
    if (directId) {
      playYouTubeVideo(directId, "YouTube Track");
      return;
    }

    // Otherwise, search YouTube directly from our built-in API!
    setYtSearching(true);
    try {
      const res = await fetch(`/api/yt-search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const items: YtResult[] = Array.isArray(data?.items) ? data.items : [];
      setYtResults(items);
      if (!items.length) {
        setYtError("কোনো গান পাওয়া যায়নি—আরেকটু স্পষ্ট নাম লিখে সার্চ করুন অথবা লিংক দিন।");
      }
    } catch {
      setYtError("সার্চ করতে সমস্যা হয়েছে। ইন্টারনেট চেক করে আবার চেষ্টা করুন।");
    } finally {
      setYtSearching(false);
    }
  };

  const isAnythingPlaying = localPlaying || Boolean(ytId);

  const containerPosStyle: React.CSSProperties = {
    ...(pos
      ? { position: "fixed", left: pos.x, top: pos.y, zIndex: 9980 }
      : { position: "fixed", right: 14, bottom: 68, zIndex: 9980 }),
    ...(hideUi
      ? { opacity: 0, visibility: "hidden", pointerEvents: "none" }
      : {}),
  };

  return (
    <>
      <audio
        ref={audioRef}
        src={localUrl || undefined}
        onPlay={() => setLocalPlaying(true)}
        onPause={() => setLocalPlaying(false)}
        onEnded={() => {
          if (!localLoop) setLocalPlaying(false);
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFilePick}
        style={{ display: "none" }}
      />

      <div
        ref={containerRef}
        style={{
          ...containerPosStyle,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 8,
          fontFamily: "var(--font-body), system-ui, sans-serif",
          touchAction: "none",
        }}
      >
        {/* Expanded / Minimized Draggable Mini Player */}
        {panelOpen && (
          <div
            style={{
              width: minimized ? 248 : 312,
              maxWidth: "calc(100vw - 20px)",
              borderRadius: 16,
              border: "1px solid rgba(56, 189, 248, 0.48)",
              background: "linear-gradient(165deg, rgba(8, 22, 48, 0.96), rgba(4, 11, 26, 0.98))",
              color: "#f8fafc",
              boxShadow: "0 18px 44px rgba(0,0,0,0.74), 0 0 20px rgba(34,211,238,0.18)",
              backdropFilter: "blur(12px)",
              overflow: "hidden",
            }}
          >
            {/* Draggable Header Bar */}
            <div
              onPointerDown={startDrag}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              title="Drag to move anywhere on screen"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 11px",
                borderBottom: minimized ? "none" : "1px solid rgba(255,255,255,0.1)",
                background: "rgba(2, 8, 22, 0.72)",
                cursor: "grab",
                userSelect: "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 12, color: "#64748b", letterSpacing: -1 }}>⋮⋮</span>
                <span style={{ fontSize: 13 }}>{isAnythingPlaying ? "🎵" : "🎧"}</span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 900,
                    letterSpacing: "0.06em",
                    color: "#38bdf8",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {minimized
                    ? ytId
                      ? ytTitle || "YT AUDIO PLAYING"
                      : localName || "FCL MUSIC"
                    : "HIGHLIGHTS MUSIC"}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <button
                  type="button"
                  onClick={() => setMinimized((v) => !v)}
                  title={minimized ? "Expand player" : "Minimize (audio keeps playing)"}
                  style={{
                    border: "1px solid rgba(255,255,255,0.18)",
                    background: "rgba(255,255,255,0.08)",
                    color: "#e2e8f0",
                    borderRadius: 6,
                    padding: "2px 7px",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {minimized ? "▢" : "—"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isAnythingPlaying) {
                      setMinimized(true);
                    } else {
                      setPanelOpen(false);
                    }
                  }}
                  title={isAnythingPlaying ? "Keep playing in mini bar" : "Close player"}
                  style={{
                    border: "1px solid rgba(255,255,255,0.18)",
                    background: "rgba(255,255,255,0.08)",
                    color: "#e2e8f0",
                    borderRadius: 6,
                    padding: "2px 7px",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Minimized Quick Controls */}
            {minimized && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 11px 9px", gap: 6 }}>
                {localUrl && !ytId ? (
                  <button
                    type="button"
                    onClick={toggleLocalPlay}
                    style={{
                      flex: 1,
                      border: "none",
                      borderRadius: 8,
                      background: "linear-gradient(90deg, #06b6d4, #2563eb)",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 800,
                      padding: "5px 8px",
                      cursor: "pointer",
                    }}
                  >
                    {localPlaying ? "⏸ Pause MP3" : "▶ Play MP3"}
                  </button>
                ) : ytId ? (
                  <button
                    type="button"
                    onClick={() => setYtId(null)}
                    style={{
                      flex: 1,
                      border: "1px solid rgba(244,63,94,0.5)",
                      borderRadius: 8,
                      background: "rgba(244,63,94,0.18)",
                      color: "#fda4af",
                      fontSize: 11,
                      fontWeight: 800,
                      padding: "5px 8px",
                      cursor: "pointer",
                    }}
                  >
                    ⏹ Stop YouTube
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setMinimized(false)}
                  style={{
                    border: "1px solid rgba(56,189,248,0.4)",
                    borderRadius: 8,
                    background: "rgba(56,189,248,0.12)",
                    color: "#7dd3fc",
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "5px 9px",
                    cursor: "pointer",
                  }}
                >
                  Open
                </button>
              </div>
            )}

            {/* Tabs + Body */}
            <div style={{ display: minimized ? "none" : "block", padding: 11 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 10 }}>
                <button
                  type="button"
                  onClick={() => setTab("youtube")}
                  style={{
                    borderRadius: 9,
                    padding: "6px 8px",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                    border: tab === "youtube" ? "1px solid #fb7185" : "1px solid rgba(255,255,255,0.12)",
                    background: tab === "youtube" ? "rgba(244,63,94,0.22)" : "rgba(255,255,255,0.04)",
                    color: tab === "youtube" ? "#ffe4e6" : "#94a3b8",
                  }}
                >
                  ▶ YouTube Search
                </button>
                <button
                  type="button"
                  onClick={() => setTab("local")}
                  style={{
                    borderRadius: 9,
                    padding: "6px 8px",
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: "pointer",
                    border: tab === "local" ? "1px solid #38bdf8" : "1px solid rgba(255,255,255,0.12)",
                    background: tab === "local" ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.04)",
                    color: tab === "local" ? "#e0f2fe" : "#94a3b8",
                  }}
                >
                  📁 File Manager
                </button>
              </div>

              {/* TAB 1: Direct YouTube Search + URL */}
              {tab === "youtube" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", gap: 5 }}>
                    <input
                      type="text"
                      value={ytInput}
                      onChange={(e) => setYtInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleYouTubeSearchOrPlay();
                      }}
                      placeholder="গানের নাম লিখুন বা YouTube লিংক দিন..."
                      style={{
                        flex: 1,
                        minWidth: 0,
                        borderRadius: 8,
                        border: "1px solid rgba(255,255,255,0.18)",
                        background: "rgba(2, 6, 23, 0.85)",
                        color: "#fff",
                        fontSize: 11.5,
                        padding: "6px 8px",
                        outline: "none",
                      }}
                    />
                    <button
                      type="button"
                      disabled={ytSearching}
                      onClick={() => void handleYouTubeSearchOrPlay()}
                      style={{
                        borderRadius: 8,
                        border: "none",
                        background: "linear-gradient(90deg, #e11d48, #f43f5e)",
                        color: "#fff",
                        fontSize: 11.5,
                        fontWeight: 800,
                        padding: "6px 10px",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {ytSearching ? "..." : "Search"}
                    </button>
                  </div>

                  {ytError && <div style={{ fontSize: 11, color: "#fda4af" }}>{ytError}</div>}

                  {/* Clickable YouTube Search Results */}
                  {ytResults.length > 0 && (
                    <div
                      style={{
                        maxHeight: 168,
                        overflowY: "auto",
                        display: "flex",
                        flexDirection: "column",
                        gap: 5,
                        paddingRight: 2,
                      }}
                    >
                      {ytResults.map((item) => {
                        const active = ytId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => playYouTubeVideo(item.id, item.title)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              width: "100%",
                              textAlign: "left",
                              padding: 5,
                              borderRadius: 8,
                              border: active ? "1px solid #fb7185" : "1px solid rgba(255,255,255,0.08)",
                              background: active ? "rgba(244,63,94,0.18)" : "rgba(15,23,42,0.72)",
                              color: "#f8fafc",
                              cursor: "pointer",
                            }}
                          >
                            <img
                              src={item.thumb}
                              alt=""
                              style={{ width: 48, height: 32, borderRadius: 5, objectFit: "cover", flexShrink: 0 }}
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {item.title}
                              </div>
                              <div style={{ fontSize: 9.5, color: "#94a3b8", display: "flex", justifyContent: "space-between", marginTop: 2 }}>
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.channel}</span>
                                {item.duration && <span style={{ color: "#38bdf8", fontWeight: 700, marginLeft: 4 }}>{item.duration}</span>}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {ytId && (
                    <div style={{ fontSize: 10.5, color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span>মিনিমাইজ (—) করলে শুধু গান বাজবে!</span>
                      <button
                        type="button"
                        onClick={() => setYtId(null)}
                        style={{
                          border: "none",
                          background: "transparent",
                          color: "#fb7185",
                          fontSize: 11,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        Stop
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Local File Manager Audio */}
              {tab === "local" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      width: "100%",
                      borderRadius: 10,
                      border: "1px dashed rgba(56,189,248,0.55)",
                      background: "rgba(14,165,233,0.12)",
                      color: "#bae6fd",
                      padding: "9px 10px",
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    📂 {localName ? "Change Song (File Manager)" : "Select Song from File Manager"}
                  </button>

                  {localUrl && (
                    <div
                      style={{
                        borderRadius: 10,
                        background: "rgba(15,23,42,0.85)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        padding: 9,
                        display: "flex",
                        flexDirection: "column",
                        gap: 7,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: "#f1f5f9",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                        title={localName}
                      >
                        🎵 {localName}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          onClick={toggleLocalPlay}
                          style={{
                            flex: 1,
                            border: "none",
                            borderRadius: 8,
                            background: "linear-gradient(90deg, #06b6d4, #2563eb)",
                            color: "#fff",
                            fontSize: 11.5,
                            fontWeight: 800,
                            padding: "6px 8px",
                            cursor: "pointer",
                          }}
                        >
                          {localPlaying ? "⏸ Pause" : "▶ Play"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLocalLoop((l) => !l)}
                          title="Repeat song"
                          style={{
                            borderRadius: 8,
                            border: localLoop ? "1px solid #34d399" : "1px solid rgba(255,255,255,0.15)",
                            background: localLoop ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.05)",
                            color: localLoop ? "#6ee7b7" : "#94a3b8",
                            fontSize: 11,
                            fontWeight: 800,
                            padding: "6px 8px",
                            cursor: "pointer",
                          }}
                        >
                          🔁
                        </button>
                      </div>
                      <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11, color: "#94a3b8" }}>
                        <span>🔊</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={volume}
                          onChange={(e) => setVolume(Number(e.target.value))}
                          style={{ flex: 1, accentColor: "#38bdf8" }}
                        />
                        <span>{Math.round(volume * 100)}%</span>
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Persistent YouTube iframe: stays mounted & playing even when minimized! */}
            {ytId && (
              <div
                style={
                  minimized
                    ? { position: "absolute", width: 1, height: 1, opacity: 0.01, pointerEvents: "none", overflow: "hidden" }
                    : { padding: "0 11px 11px" }
                }
              >
                <iframe
                  width="100%"
                  height="148"
                  src={`https://www.youtube.com/embed/${ytId}?autoplay=1&loop=1&playlist=${ytId}&playsinline=1`}
                  title="FCL Highlights YouTube Music"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  style={{
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: 10,
                    background: "#000",
                    display: "block",
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* Draggable Compact Corner Pill Button (when panel is closed) */}
        {!panelOpen && (
          <div
            onPointerDown={startDrag}
            onPointerMove={onDragMove}
            onPointerUp={(e) => {
              const wasDragged = dragRef.current.moved;
              endDrag();
              if (!wasDragged) {
                setPanelOpen(true);
                setMinimized(false);
              }
              e.stopPropagation();
            }}
            onPointerCancel={endDrag}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                setPanelOpen(true);
                setMinimized(false);
              }
            }}
            title="Click to open Music Player · Drag to move anywhere"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              borderRadius: 999,
              border: isAnythingPlaying ? "1px solid rgba(52, 211, 153, 0.75)" : "1px solid rgba(56, 189, 248, 0.55)",
              background: isAnythingPlaying
                ? "linear-gradient(135deg, rgba(6, 78, 59, 0.92), rgba(15, 23, 42, 0.94))"
                : "linear-gradient(135deg, rgba(8, 28, 60, 0.92), rgba(4, 12, 28, 0.94))",
              color: "#f8fafc",
              padding: "7px 13px",
              fontSize: 12,
              fontWeight: 800,
              boxShadow: "0 8px 24px rgba(0,0,0,0.55)",
              cursor: "grab",
              userSelect: "none",
            }}
          >
            <span style={{ color: "#64748b", fontSize: 11, letterSpacing: -1 }}>⋮⋮</span>
            <span>{isAnythingPlaying ? "🎵" : "🎧"}</span>
            <span>{isAnythingPlaying ? "Music Playing" : "Music"}</span>
          </div>
        )}
      </div>
    </>
  );
}
