import { create } from 'zustand';
import { useSceneStore } from '../state/store';
import type { Scene } from '../state/scene';
import { liveScene } from '../scene/capture';
import { usePracticeStore } from '../practice/practiceStore';
import { useUiStore } from '../ui/uiStore';
import { familyOf, stepsFor, withStep, type StepId } from './steps';
import type { SubjectSpec } from './subjects';

type Active = {
  step: number;
  steps: StepId[];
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
  openStart: () => void;
  closeStart: () => void;
  start: (spec: SubjectSpec | null) => Promise<void>;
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

/** The guide card takes the bottom of small screens; keep in sync with `.guide` in index.css. */
const CARD_H = 230;

/** Steps back on portrait viewports so the sides of the subject are not cut off. Landscapes fill any frame. */
function fitViewport(scene: Scene): Scene {
  const { innerWidth: w, innerHeight: h } = window;
  const aspect = w < 768 ? w / Math.max(1, h - CARD_H) : (w - 320) / h;
  if (aspect >= 1.3 || familyOf(scene) === 'landscape') return scene;
  const { position: p, target: t } = scene.camera;
  const k = Math.min(3, 1.3 / aspect);
  return { ...scene, camera: { ...scene.camera, position: [t[0] + (p[0] - t[0]) * k, t[1] + (p[1] - t[1]) * k, t[2] + (p[2] - t[2]) * k] } };
}

let request = 0;

export const useGuideStore = create<GuideState>((set, get) => ({
  // A shared link goes straight to its scene.
  startOpen: typeof location !== 'undefined' && !location.hash && !location.search,
  loading: false,
  failed: false,
  active: null,
  openStart: () => set({ startOpen: true, failed: false }),
  closeStart: () => {
    request++; // a subject still being generated must not replace the scene later
    set({ startOpen: false, loading: false });
  },
  start: async (spec) => {
    const id = ++request;
    set({ loading: true, failed: false });
    let base: Scene;
    try {
      // Loaded on demand: the generators are not part of the initial bundle.
      base = spec ? await (await import('./subjects')).buildSubject(spec).then(fitViewport) : liveScene();
    } catch {
      if (id === request) set({ loading: false, failed: true });
      return;
    }
    if (id !== request) return;
    const panelWasOpen = get().active?.panelWasOpen ?? useUiStore.getState().panelOpen;
    if (!spec) get().exit();
    if (!spec) base = liveScene();
    usePracticeStore.getState().stop();
    useSceneStore.getState().setScene(base);
    useSceneStore.getState().select(null);
    const active: Active = { step: 0, steps: stepsFor(familyOf(base)), base, spec, history: temporal.getState().pastStates.length, panelWasOpen };
    applyLook(active, active.steps[0]);
    useUiStore.getState().set({ panelOpen: false });
    set({ active, startOpen: false, loading: false });
  },
  goTo: (step) => {
    const { active } = get();
    if (!active?.steps[step]) return;
    applyLook(active, active.steps[step]);
    set({ active: { ...active, step } });
  },
  exit: () => {
    const { active } = get();
    if (!active) return;
    set({ active: null });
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
