import { create } from 'zustand';

export type TransformMode = 'translate' | 'rotate' | 'scale';

// UI-only state: never part of the scene, never in undo history.
type UiState = {
  transformMode: TransformMode;
  placeHighlight: boolean;
  busy: number; // running worker jobs
  panelOpen: boolean;
  set: (p: Partial<Omit<UiState, 'set' | 'addBusy'>>) => void;
  addBusy: (d: number) => void;
};

export const useUiStore = create<UiState>((set) => ({
  transformMode: 'translate',
  placeHighlight: false,
  busy: 0,
  panelOpen: true,
  set: (p) => set(p),
  addBusy: (d) => set((s) => ({ busy: s.busy + d })),
}));
