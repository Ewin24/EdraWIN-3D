import { create } from 'zustand';
import type { ChangeKind } from './session';

export const DURATIONS_S = [30, 60, 120, 300, 600, 1200];

type State = {
  durationS: number;
  kinds: ChangeKind[];
  mute: boolean;
  running: boolean;
  paused: boolean;
  remainingMs: number;
  round: number;
  sessionSeed: number;
  set: (p: Partial<State>) => void;
  start: () => void;
  stop: () => void;
};

// Practice state is deliberately NOT part of the scene: not shared, not in undo history.
export const usePracticeStore = create<State>()((set, get) => ({
  durationS: 120,
  kinds: ['subject'],
  mute: false,
  running: false,
  paused: false,
  remainingMs: 0,
  round: 0,
  sessionSeed: 1,
  set: (p) => set(p),
  start: () =>
    set({
      running: true,
      paused: false,
      round: 0,
      remainingMs: get().durationS * 1000,
      sessionSeed: Math.floor(Math.random() * 0xffffffff),
    }),
  stop: () => set({ running: false, paused: false }),
}));
