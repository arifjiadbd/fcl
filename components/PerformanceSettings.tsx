'use client';
import { useEffect, useRef } from 'react';
import { useFclPerformance } from './AdaptivePerformanceProvider';
export default function PerformanceSettings() {
  const p = useFclPerformance();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); } };
    const outside = (e: PointerEvent) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    window.addEventListener('keydown', close); document.addEventListener('pointerdown', outside);
    return () => { window.removeEventListener('keydown', close); document.removeEventListener('pointerdown', outside); };
  }, []);
  return <details ref={ref} className="fcl-performance-panel"><summary aria-label="Website performance settings" title="Website performance settings">⚡</summary><div className="fcl-performance-content">
    <strong>FCL Adaptive Performance</strong><small>{p.device.kind} · {p.level.toUpperCase()}</small><small>{p.device.ram ? `~${p.device.ram} GB RAM` : 'RAM unavailable'} · {p.device.cores ? `${p.device.cores} CPU threads` : 'CPU unavailable'}</small><small>{p.fps === null ? 'FPS: not sampled' : `${p.fps} FPS (last sample)`}</small>
    <label>Graphics<select value={p.profile} onChange={e => p.setProfile(e.target.value as typeof p.profile)}><option value="auto">Auto (recommended)</option><option value="ultra">Ultra</option><option value="high">High</option><option value="balanced">Balanced</option><option value="lite">Lite</option></select></label>
    <label>TV remote<select value={p.remote} onChange={e => p.setRemote(e.target.value as typeof p.remote)}><option value="auto">Auto</option><option value="on">On</option><option value="off">Off</option></select></label>
    <button type="button" onClick={() => p.setProfile(p.profile === 'lite' ? 'auto' : 'lite')}>{p.profile === 'lite' ? '↺ Restore Auto' : '⚡ Optimize now'}</button><button type="button" onClick={() => { p.setProfile('auto'); p.setRemote('auto'); }}>Reset defaults</button><small>Highlights uses its own playback settings.</small>
  </div></details>;
}
