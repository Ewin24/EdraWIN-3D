import { create } from 'zustand';

/** The learner's own drawing laid over the reference. x and y in % of the frame, turn in degrees. */
export type Drawing = { url: string; x: number; y: number; size: number; turn: number; opacity: number };
export type Pt = [x: number, y: number];
type StageState = {
  grid: boolean;
  cell: number | null; // square of the 3x3 grid shown enlarged
  moving: boolean; // the view is locked unless the learner asks to move it
  drawing: Drawing | null;
  envelope: Pt[] | null; // straight lines around the model, 0..1 of the frame
  replay: number; // bumped to play the strokes of the step again
  set: (p: Partial<Pick<StageState, 'grid' | 'cell' | 'moving' | 'envelope'>>) => void;
  compare: (file: Blob | null) => void;
  adjust: (p: Partial<Drawing>) => void;
  playAgain: () => void;
  reset: () => void;
};

const START = { grid: true, cell: null, moving: false, drawing: null, envelope: null };

/** What the learner does on the reference while drawing. Shared by the 3D guide and the image guide; never saved. */
export const useStage = create<StageState>((set, get) => ({
  ...START,
  replay: 0,
  set: (p) => set(p),
  compare: (file) => {
    const { drawing } = get();
    if (drawing) URL.revokeObjectURL(drawing.url);
    set({ cell: null, moving: false, drawing: file && { url: URL.createObjectURL(file), x: 0, y: 0, size: 100, turn: 0, opacity: 60 } });
  },
  adjust: (p) => set((s) => ({ drawing: s.drawing && { ...s.drawing, ...p } })),
  playAgain: () => set((s) => ({ replay: s.replay + 1 })),
  reset: () => {
    get().compare(null);
    set(START);
  },
}));

export type Box = { x: number; y: number; w: number; h: number };

/** Largest box of the given proportion centred in w x h. `.stage-frame` in guide.css does the same. */
export function frameBox(w: number, h: number, aspect: number): Box {
  const fw = Math.min(w, h * aspect), fh = fw / aspect;
  return { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh };
}

/** Part of the w x h canvas to show so that one grid square fills the frame. */
export function cellView(w: number, h: number, aspect: number, cell: number): Box {
  const f = frameBox(w, h, aspect);
  return { x: f.x * (2 / 3) + ((cell % 3) * f.w) / 3, y: f.y * (2 / 3) + (Math.floor(cell / 3) * f.h) / 3, w: w / 3, h: h / 3 };
}

const TURNS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
/** The eight straight lines, every 45 degrees, that touch a shape from outside: how a drawing is blocked in. */
export function envelopeOf(points: Pt[]): Pt[] {
  const far = TURNS.map(([c, s]) => points.reduce((m, [x, y]) => Math.max(m, x * c + y * s), -Infinity));
  return TURNS.map(([c, s], i) => {
    const j = (i + 1) % 8, [c2, s2] = TURNS[j];
    return [(far[i] * s2 - far[j] * s) / Math.SQRT1_2, (far[j] * c - far[i] * c2) / Math.SQRT1_2];
  });
}

/** Width and height of the envelope, 0..1 of the frame. */
export function sizeOf(envelope: Pt[]): { x: number; y: number; w: number; h: number } {
  const xs = envelope.map((p) => p[0]), ys = envelope.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Size of the frame to draw on paper: 20 cm on its long side, to the nearest half centimetre. */
export function paperSize(aspect: number): [w: number, h: number] {
  const short = (v: number) => Math.max(1, Math.round(v * 2) / 2);
  return aspect >= 1 ? [20, short(20 / aspect)] : [short(20 * aspect), 20];
}
