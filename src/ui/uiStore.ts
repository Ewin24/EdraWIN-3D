import { create } from 'zustand';

export type TransformMode = 'translate' | 'rotate' | 'scale';

/**
 * Adaptive quality (RNF-03), set by the performance monitor and read by lights and effects.
 * Never written into the scene: a slow device must not change what a shared link looks like elsewhere.
 */
export type Quality = { low: boolean; shadowMapCap: 512 | 1024 | 2048 | 4096; aoDisabled: boolean; dpr: number };
export const FULL_QUALITY: Quality = { low: false, shadowMapCap: 4096, aoDisabled: false, dpr: 2 };

// UI-only state: never part of the scene, never in undo history.
type UiState = {
  transformMode: TransformMode;
  placeHighlight: boolean;
  busy: number; // running worker jobs
  panelOpen: boolean;
  quality: Quality;
  set: (p: Partial<Omit<UiState, 'set' | 'addBusy'>>) => void;
  addBusy: (d: number) => void;
};

export const useUiStore = create<UiState>((set) => ({
  transformMode: 'translate',
  placeHighlight: false,
  busy: 0,
  panelOpen: true,
  quality: FULL_QUALITY,
  set: (p) => set(p),
  addBusy: (d) => set((s) => ({ busy: s.busy + d })),
}));
