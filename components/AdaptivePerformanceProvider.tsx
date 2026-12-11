'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Level = 'lite' | 'balanced' | 'high' | 'ultra';
type Profile = 'auto' | Level;
type Remote = 'auto' | 'on' | 'off';
const levels: Level[] = ['lite', 'balanced', 'high', 'ultra'];
const replaySelector = '[role="dialog"][data-performance][data-device]';
const controls = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex], [role="button"], [role="tab"]';
function detect() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const ua = nav.userAgent || '';
  const tv = /smart[- ]?tv|hbbtv|tizen|webos|web0s|netcast|viera|bravia|android tv|google tv|googletv|aft[a-z0-9]+\b|fire tv|roku|appletv|vidaa|hisense|opera tv|vizio|ce-html|(?:^|[; (])tv(?:[; )]|$)/i.test(ua);
  const tablet = /ipad|tablet|kindle|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua)) || (/macintosh/i.test(ua) && nav.maxTouchPoints > 1);
  const phone = /mobi|iphone|ipod/i.test(ua);
  const kind = tv ? 'Smart TV' : tablet ? 'Tablet' : phone ? 'Phone' : /windows|macintosh|linux|cros/i.test(ua) ? 'PC / Laptop' : 'Unknown';
  const ram = nav.deviceMemory || 0, cores = nav.hardwareConcurrency || 0;
  const pixels = screen.width * screen.height * (window.devicePixelRatio || 1) ** 2;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const initial: Level = tv || reduced || (ram > 0 && ram <= 2) || (cores > 0 && cores <= 2) ? 'lite' : tablet || phone || kind === 'Unknown' || (ram > 0 && ram <= 4) || (cores > 0 && cores <= 4) || pixels >= 8000000 ? 'balanced' : ram >= 8 && cores >= 8 ? 'ultra' : 'high';
  return { kind, tv, ram, cores, initial };
}
type Device = ReturnType<typeof detect>;
const fallback: Device = { kind: 'Unknown', tv: false, ram: 0, cores: 0, initial: 'high' };
const Context = createContext({ level: 'high' as Level, profile: 'auto' as Profile, setProfile: (_: Profile) => {}, remote: 'auto' as Remote, setRemote: (_: Remote) => {}, remoteActive: false, device: fallback, fps: null as number | null });
const GraphicsContext = createContext<Level>('high');
export const useFclGraphicsLevel = () => useContext(GraphicsContext);
export const useFclPerformance = () => useContext(Context);
function visible(el: HTMLElement) {
  return el.tabIndex >= 0 && !el.matches(':disabled,[aria-disabled="true"]') && !el.closest('[inert],[aria-hidden="true"]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible';
}
export default function AdaptivePerformanceProvider({ children }: { children: ReactNode }) {
  const [device, setDevice] = useState(fallback);
  const [profile, setProfile] = useState<Profile>('auto');
  const [remote, setRemote] = useState<Remote>('auto');
  const [autoLevel, setAutoLevel] = useState<Level>('high');
  const [fps, setFps] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const d = detect(); setDevice(d); setAutoLevel(d.initial);
    try {
      const p = localStorage.getItem('fcl-global-profile-v1');
      const r = localStorage.getItem('fcl-global-remote-v1');
      if (p === 'auto' || levels.includes(p as Level)) setProfile(p as Profile);
      if (r === 'auto' || r === 'on' || r === 'off') setRemote(r);
    } catch {}
    setReady(true);
  }, []);
  const level = profile === 'auto' ? autoLevel : profile;
  const remoteActive = remote === 'on' || (remote === 'auto' && device.tv);
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.dataset.fclGlobalPerformance = level;
    root.dataset.fclGlobalRemote = remoteActive ? 'on' : 'off';
    try { localStorage.setItem('fcl-global-profile-v1', profile); localStorage.setItem('fcl-global-remote-v1', remote); } catch {}
    return () => { delete root.dataset.fclGlobalPerformance; delete root.dataset.fclGlobalRemote; };
  }, [ready, level, remoteActive, profile, remote]);
  // Sparse sampling, paused while hidden or the independent Highlights V01 engine owns playback.
  useEffect(() => {
    if (!ready || profile !== 'auto') return;
    let raf = 0, timer = 0, start = 0, previous = 0, count = 0, slow = 0, bad = 0, good = 0;
    let stopped = false, lastCheck = 0;
    let replayOpen = !!document.querySelector(replaySelector);
    const blocked = () => document.hidden || replayOpen;
    const schedule = () => { if (!stopped) timer = window.setTimeout(sample, 4500); };
    function sample() { if (stopped) return; replayOpen = !!document.querySelector(replaySelector); if (blocked()) { bad = good = 0; schedule(); return; } start = previous = count = slow = lastCheck = 0; raf = requestAnimationFrame(frame); }
    function frame(now: number) {
      if (stopped) return;
      if (now - lastCheck > 250) { replayOpen = !!document.querySelector(replaySelector); lastCheck = now; }
      if (blocked()) { bad = good = 0; schedule(); return; }
      if (!start) start = previous = now; else { count++; if (now - previous > 70) slow++; previous = now; }
      if (now - start < 1800) { raf = requestAnimationFrame(frame); return; }
      const measured = Math.round(count * 1000 / (now - start)); setFps(measured);
      bad = measured < 27 || slow / Math.max(1, count) > .18 ? bad + 1 : 0;
      good = measured >= 50 && slow / Math.max(1, count) < .03 ? good + 1 : 0;
      if (bad >= 2) { bad = good = 0; setAutoLevel(l => levels[Math.max(0, levels.indexOf(l) - 1)]); }
      else if (good >= 5) { good = 0; setAutoLevel(l => levels[Math.min(levels.indexOf(device.initial), levels.indexOf(l) + 1)]); }
      schedule();
    }
    const visibility = () => { cancelAnimationFrame(raf); clearTimeout(timer); bad = good = 0; if (!document.hidden) schedule(); };
    document.addEventListener('visibilitychange', visibility); visibility();
    return () => { stopped = true; cancelAnimationFrame(raf); clearTimeout(timer); document.removeEventListener('visibilitychange', visibility); };
  }, [ready, profile, device.initial]);
  useEffect(() => {
    if (!remoteActive) return;
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const editing = active?.isContentEditable || !!active?.closest('input,textarea,select,[role="combobox"],[role="listbox"],[role="slider"]');
      const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"],dialog[open]')).filter(el => el.getClientRects().length > 0);
      const root = dialogs[dialogs.length - 1] || document.fullscreenElement || document;
      const back = e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 10009 || e.keyCode === 461;
      if (document.querySelector(replaySelector)) {
        if (back) { e.preventDefault(); window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })); }
        return;
      }
      if (back) {
        if (editing && !dialogs.length && !active?.closest('.fcl-performance-panel,header')) return;
        // Let existing modal/search/navbar Escape handlers own dismissal; do not navigate history.
        if (dialogs.length || document.querySelector('header [aria-expanded="true"], .fcl-performance-panel[open]')) {
          e.preventDefault(); active?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        }
        return;
      }
      if (document.querySelector('.pl-root:not(.is-out)') || editing || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
      const candidates = Array.from(root.querySelectorAll<HTMLElement>(controls)).filter(visible);
      if (!candidates.length) return;
      if (!active || !root.contains(active) || !visible(active) || active === document.body) {
        e.preventDefault(); candidates[0].focus(); candidates[0].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' }); return;
      }
      const a = active.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
      const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
      const sign = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      let best: HTMLElement | undefined, score = Infinity;
      for (const el of candidates) {
        if (el === active) continue;
        const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y;
        const forward = (horizontal ? dx : dy) * sign, cross = Math.abs(horizontal ? dy : dx);
        if (forward > 3 && forward + cross * 3 < score) { best = el; score = forward + cross * 3; }
      }
      if (best) { e.preventDefault(); best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' }); }
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [remoteActive]);
  return <Context.Provider value={{ level, profile, setProfile, remote, setRemote, remoteActive, device, fps }}><GraphicsContext.Provider value={level}>{children}</GraphicsContext.Provider></Context.Provider>;
}
