import { create } from 'zustand';
import { useSceneStore } from '../state/store';
import type { Scene, Vec3 } from '../state/scene';
import { liveScene } from '../scene/capture';
import { usePracticeStore } from '../practice/practiceStore';
import { useUiStore } from '../ui/uiStore';
import { aspectFor, familyOf, stepsFor, withStep, type StepId } from './steps';
import type { SubjectSpec } from './subjects';

type Active = {
  step: number;
  steps: StepId[];
  id: string; // gallery entry or kind of subject
  aspect: number; // width / height of the paper frame
  peeking: boolean; // showing the finished model for a moment
  base: Scene; // the scene with its own look, restored on exit
  spec: SubjectSpec | null; // null = guide over the user's own scene
  history: number; // undo steps that existed when the guide started
  panelWasOpen: boolean;
};
type GuideState = {
  startOpen: boolean;
  loading: boolean;
  failed: boolean;
  active: Active | null;
  last: Saved | null;
  done: string[];
  openStart: () => void;
  closeStart: () => void;
  start: (spec: SubjectSpec | null, id?: string, from?: Saved) => Promise<void>;
  resume: () => Promise<void>;
  peek: (on: boolean) => void;
  finish: () => void;
  goTo: (step: number) => void;
  exit: () => void;
};

const temporal = useSceneStore.temporal;

/** Applies a look to the scene and to the undo entries made during the guide, without adding entries. */
function applyLook({ base, history }: Active, step: StepId | null) {
  const t = temporal.getState();
  const { isTracking } = t;
  t.pause();
  useSceneStore.getState().setScene(withStep(useSceneStore.getState().scene, base, step));
  if (isTracking) t.resume();
  const relook = <T extends { scene?: Scene }>(s: T): T => (s.scene ? { ...s, scene: withStep(s.scene, base, step) } : s);
  temporal.setState((s) => ({
    pastStates: s.pastStates.map((p, i) => (i < history ? p : relook(p))),
    futureStates: s.futureStates.map(relook),
  }));
}

/** Last unfinished guide and the subjects already finished, kept in this browser only. */
type Saved = { id: string; spec: SubjectSpec; step: number; position: Vec3; target: Vec3 };
const SAVED = 'guide-last', DONE = 'guide-done';
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null; // storage blocked or damaged: the guide works without it
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: only the convenience is lost.
  }
}
function save({ id, spec, step }: Active): Saved | null {
  if (!spec) return null;
  const { position, target } = liveScene().camera;
  const last = { id, spec, step, position, target };
  write(SAVED, last);
  return last;
}
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const valid = (v: Saved | null): Saved | null =>
  v && typeof v.spec?.kind === 'string' && Number.isInteger(v.step) && [v.position, v.target].every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)) ? v : null;

let request = 0;

export const useGuideStore = create<GuideState>((set, get) => ({
  // A shared link goes straight to its scene.
  startOpen: typeof location !== 'undefined' && !location.hash && !location.search,
  loading: false,
  failed: false,
  active: null,
  last: valid(read<Saved>(SAVED)),
  done: list(read(DONE)),
  openStart: () => set({ startOpen: true, failed: false }),
  closeStart: () => {
    request++; // a subject still being generated must not replace the scene later
    set({ startOpen: false, loading: false });
  },
  start: async (spec, subject = spec?.kind ?? '', from) => {
    const id = ++request;
    set({ loading: true, failed: false });
    let base: Scene;
    try {
      // Loaded on demand: the generators are not part of the initial bundle.
      base = spec ? await (await import('./subjects')).buildSubject(spec) : liveScene();
    } catch {
      if (id === request) set({ loading: false, failed: true });
      return;
    }
    if (id !== request) return;
    const panelWasOpen = get().active?.panelWasOpen ?? useUiStore.getState().panelOpen;
    if (!spec) get().exit();
    if (!spec) base = liveScene();
    if (from) base = { ...base, camera: { ...base.camera, position: from.position, target: from.target } };
    usePracticeStore.getState().stop();
    useSceneStore.getState().setScene(base);
    useSceneStore.getState().select(null);
    const family = familyOf(base), steps = stepsFor(family);
    const step = from && steps[from.step] ? from.step : 0;
    const active: Active = { step, steps, id: subject, aspect: aspectFor(family), peeking: false, base, spec, history: temporal.getState().pastStates.length, panelWasOpen };
    applyLook(active, steps[step]);
    useUiStore.getState().set({ panelOpen: false });
    set({ active, startOpen: false, loading: false });
    if (spec) {
      const { position, target } = base.camera; // the live camera still shows the previous scene
      const last = { id: subject, spec, step, position, target };
      write(SAVED, last);
      set({ last });
    }
  },
  goTo: (step) => {
    const { active } = get();
    if (!active?.steps[step]) return;
    applyLook(active, active.steps[step]);
    const next = { ...active, step, peeking: false };
    set({ active: next, last: save(next) ?? get().last });
  },
  resume: async () => {
    const { last } = get();
    if (last) await get().start(last.spec, last.id, last);
  },
  peek: (on) => {
    const { active } = get();
    if (!active) return;
    applyLook(active, on ? 'finish' : active.steps[active.step]);
    set({ active: { ...active, peeking: on } });
  },
  finish: () => {
    const { active, done } = get();
    if (!active) return;
    get().exit();
    if (!active.id) return;
    const all = [...new Set([...done, active.id])];
    write(DONE, all);
    write(SAVED, null);
    set({ done: all, last: null });
  },
  exit: () => {
    const { active } = get();
    if (!active) return;
    set({ active: null, last: save(active) ?? get().last });
    applyLook(active, null);
    useUiStore.getState().set({ panelOpen: active.panelWasOpen });
  },
}));

// Undoing past the start of the guide brings back the previous scene: the guide no longer applies.
temporal.subscribe((t) => {
  const { active } = useGuideStore.getState();
  if (!active || t.pastStates.length >= active.history) return;
  useGuideStore.setState({ active: null });
  useUiStore.getState().set({ panelOpen: active.panelWasOpen });
});
