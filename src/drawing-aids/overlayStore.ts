import { create } from 'zustand';
import type { Aids } from './perspective';

type S = Aids & { w: number; h: number; value: { pct: number; rgb: [number, number, number]; x: number; y: number } | null };
export const useOverlayStore = create<S>(() => ({ horizonY: null, vps: [], w: 0, h: 0, value: null }));
