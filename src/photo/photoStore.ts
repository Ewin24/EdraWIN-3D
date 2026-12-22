import { create } from 'zustand';
import type { PhotoKind } from './analyze';
import { runAnalysis } from './client';

export type ActivePhoto = {
  session: number;
  urls: string[]; // one object URL per step; the last one is the original
  width: number;
  height: number;
  palette: string[];
  kind: PhotoKind; // initial guess, the learner can change it
};
type PhotoState = {
  active: ActivePhoto | null;
  loading: boolean;
  error: string | null; // i18n key
  step: number;
  open: (file: Blob) => Promise<boolean>;
  goTo: (step: number) => void;
  exit: () => void;
};

const MAX_BYTES = 40 * 1024 * 1024;
let request = 0;
let abort: AbortController | undefined;

const release = (photo: ActivePhoto | null) => photo?.urls.forEach((u) => URL.revokeObjectURL(u));

export const usePhotoStore = create<PhotoState>((set, get) => ({
  active: null,
  loading: false,
  error: null,
  step: 0,
  open: async (file) => {
    abort?.abort();
    const id = ++request;
    const error = file.type && !file.type.startsWith('image/') ? 'photo.error.invalid' : file.size > MAX_BYTES ? 'photo.error.size' : null;
    if (error) {
      set({ loading: false, error });
      return false;
    }
    abort = new AbortController();
    set({ loading: true, error: null });
    try {
      const { images, ...result } = await runAnalysis(file, abort.signal);
      if (id !== request) return false;
      release(get().active);
      set({ active: { ...result, session: id, urls: images.map((b) => URL.createObjectURL(b)) }, step: 0, loading: false });
      return true;
    } catch (e) {
      if (id !== request) return false;
      const key = e instanceof Error && e.message.startsWith('photo.error.') ? e.message : 'photo.error.failed';
      set({ loading: false, error: key });
      return false;
    }
  },
  goTo: (step) => {
    const { active } = get();
    if (active) set({ step: Math.max(0, Math.min(active.urls.length - 1, step)) });
  },
  exit: () => {
    request++;
    abort?.abort();
    release(get().active);
    set({ active: null, loading: false, error: null, step: 0 });
  },
}));
