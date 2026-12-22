import type { Aids, Lights, RenderState, Scene, SceneObject } from '../state/scene';

export const STEP_IDS = ['frame', 'build', 'contour', 'shadow', 'values', 'finish'] as const;
export type StepId = (typeof STEP_IDS)[number];
export type Family = 'solid' | 'head' | 'creature' | 'landscape';

/** Picks the wording and construction aids of the guide from what is in the scene. */
export function familyOf(scene: Scene): Family {
  const has = (...g: SceneObject['generator'][]) => scene.objects.some((o) => g.includes(o.generator));
  if (has('world', 'landscape')) return 'landscape';
  if (has('head')) return 'head';
  return has('creature') ? 'creature' : 'solid';
}

const PLAIN = { outlines: false, wireframe: false, constructionLines: false, falseColor: false, ao: false };
/** `light`: ambient, fill and key factor. Without them ambient light washes the cast shadows out of the tonal steps. */
const LOOKS: Record<StepId, { render?: Partial<RenderState>; grid?: boolean; light?: [ambient: number, fill: number, key: number] }> = {
  frame: { render: { ...PLAIN, mode: 'flat' }, grid: true },
  build: { render: { ...PLAIN, mode: 'flat', constructionLines: true }, grid: true },
  contour: { render: { ...PLAIN, mode: 'lines' }, grid: true },
  shadow: { render: { ...PLAIN, mode: 'notan', valueSteps: 2 }, light: [0, 0, 1] },
  values: { render: { ...PLAIN, mode: 'values', valueSteps: 4 }, light: [0.12, 0.15, 0.75] },
  finish: {},
};

/** Per-object construction aids switched on only during the `build` step. */
const BUILD_PARAMS: Partial<Record<SceneObject['generator'], string[]>> = {
  head: ['guides', 'faceted'],
  creature: ['showSkeleton'],
};

/**
 * `scene` with the look of one step; `step: null` gives back the look of `base`.
 * Only render, grid, horizon, light levels, fog and construction params change, so whatever the user moves meanwhile stays.
 */
export function withStep(scene: Scene, base: Scene, step: StepId | null): Scene {
  const look = step ? LOOKS[step] : {};
  const landscape = familyOf(base) === 'landscape';
  const render: RenderState = { ...base.render, ...look.render };
  const aids: Aids = {
    ...scene.aids,
    grid: look.grid ? '3x3' : base.aids.grid,
    horizon: look.grid && landscape ? true : base.aids.horizon,
  };
  const [ambient, fill, k] = look.light ?? [base.lights.ambient, base.lights.fill, 1];
  const lights: Lights = { ...scene.lights, ambient, fill, key: { ...scene.lights.key, intensity: base.lights.key.intensity * k } };
  // Aerial perspective: gray fades with distance, which separates foreground, middle ground and background.
  const fog = landscape && step === 'build' ? { enabled: true, density: 0.013, color: '#ffffff' } : base.environment.fog;
  const environment = { ...scene.environment, fog };
  const objects = scene.objects.map((o) => {
    const keys = BUILD_PARAMS[o.generator];
    if (!keys) return o;
    const before = base.objects.find((b) => b.id === o.id)?.params ?? {};
    return { ...o, params: { ...o.params, ...Object.fromEntries(keys.map((k) => [k, step === 'build' || (before[k] ?? false)])) } };
  });
  return { ...scene, render, aids, lights, environment, objects };
}
