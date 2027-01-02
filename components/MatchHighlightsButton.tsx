'use client';

import { useState } from 'react';
import type { ReplayMatch } from '../lib/matchReplay';
import dynamic from 'next/dynamic';
const MatchHighlightsModal = dynamic(() => import('./MatchHighlightsModal'), { ssr: false });
import styles from './MatchHighlightsButton.module.css';

export default function MatchHighlightsButton({ match, className }: { match: ReplayMatch; className?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={`${styles.btn} ${className ?? ''}`.trim()} onClick={() => setOpen(true)}>
      <span className={styles.icon} aria-hidden="true">▶</span>
      <span>Watch Virtual Replay</span>
    </button>
    {open && <MatchHighlightsModal match={match} open={open} onClose={() => setOpen(false)} />}
  </>;
}
