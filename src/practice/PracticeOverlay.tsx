import { useEffect } from 'react';
import { usePracticeStore } from './practiceStore';
import { changeFor } from './session';
import { applyChange } from './apply';

function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    o.connect(ctx.destination);
    o.frequency.value = 880;
    o.start();
    o.stop(ctx.currentTime + 0.15);
    o.onended = () => void ctx.close();
  } catch {
    /* audio is optional */
  }
}

const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function PracticeOverlay() {
  const { running, paused, remainingMs, durationS } = usePracticeStore();
  useEffect(() => {
    if (!running || paused) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const p = usePracticeStore.getState();
      let rem = p.remainingMs - (now - last);
      last = now;
      if (rem <= 0) {
        const c = changeFor(p.sessionSeed, p.round, p.kinds);
        if (c) applyChange(c);
        if (!p.mute) beep();
        p.set({ round: p.round + 1 });
        rem = p.durationS * 1000;
      }
      p.set({ remainingMs: rem });
    }, 250);
    return () => clearInterval(id);
  }, [running, paused]);
  if (!running) return null;
  return (
    <div className="practice-overlay" role="timer" aria-live="off">
      <strong style={{ fontSize: '2rem' }}>{fmt(remainingMs)}</strong>
      <progress max={durationS * 1000} value={durationS * 1000 - remainingMs} style={{ width: '100%' }} />
    </div>
  );
}
