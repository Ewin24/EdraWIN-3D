import type { Aids, Lights, RenderState, Scene, SceneObject } from '../state/scene';

export type Family = 'solid' | 'head' | 'figure' | 'hand' | 'creature' | 'landscape';
export type StepId = 'frame' | 'build' | 'skeleton' | 'volumes' | 'axes' | 'planes' | 'contour' | 'shadow' | 'values' | 'finish';

/** How each subject is built up before the shared contour, shadow, values and finish steps. */
const BUILD_STEPS: Record<Family, StepId[]> = {
  solid: ['build'],
  landscape: ['build'],
  head: ['volumes', 'axes', 'planes'],
  figure: ['skeleton', 'volumes'],
  hand: ['skeleton', 'volumes'],
  creature: ['skeleton', 'volumes'],
};
export const stepsFor = (family: Family): StepId[] => ['frame', ...BUILD_STEPS[family], 'contour', 'shadow', 'values', 'finish'];

/** Picks the steps and wording of the guide from what is in the scene. */
export function familyOf(scene: Scene): Family {
  const has = (...g: SceneObject['generator'][]) => scene.objects.some((o) => g.includes(o.generator));
  if (has('world', 'landscape')) return 'landscape';
  if (has('head')) return 'head';
  const body = scene.objects.find((o) => o.generator === 'creature')?.params.archetype;
  return body === undefined ? 'solid' : body === 'figure' || body === 'hand' ? body : 'creature';
}

/** Rough drawing time of each step, in minutes. */
export const MINUTES: Record<StepId, number> = { frame: 3, build: 6, skeleton: 4, volumes: 6, axes: 4, planes: 5, contour: 8, shadow: 5, values: 10, finish: 10 };

/** Proportion of the paper frame: upright for upright subjects. */
export const aspectFor = (family: Family) => (family === 'head' || family === 'figure' || family === 'hand' ? 3 / 4 : 4 / 3);

const PLAIN = { outlines: false, wireframe: false, constructionLines: false, falseColor: false, ao: false };
/** `light`: ambient, fill and key factor. Without them ambient light washes the cast shadows out of the tonal steps. */
const LOOKS: Record<StepId, { render?: Partial<RenderState>; light?: [ambient: number, fill: number, key: number] }> = {
  frame: { render: { ...PLAIN, mode: 'flat' } },
  build: { render: { ...PLAIN, mode: 'flat', constructionLines: true } },
  skeleton: { render: { ...PLAIN, mode: 'lines' } },
  volumes: { render: { ...PLAIN, mode: 'flat' } },
  axes: { render: { ...PLAIN, mode: 'flat' } },
  planes: { render: { ...PLAIN, mode: 'flat' } },
  contour: { render: { ...PLAIN, mode: 'lines' } },
  shadow: { render: { ...PLAIN, mode: 'notan', valueSteps: 2 }, light: [0, 0, 1] },
  values: { render: { ...PLAIN, mode: 'values', valueSteps: 4 }, light: [0.12, 0.15, 0.75] },
  finish: {},
};

/** Steps that keep the contour: without it the lit side of the model, or one volume over another, vanishes on the paper. */
const OUTLINED: readonly (StepId | null)[] = ['build', 'volumes', 'shadow', 'values'];

/** Construction aids of each generator and the steps that switch them on. */
const AIDS_IN: Partial<Record<SceneObject['generator'], Record<string, StepId[]>>> = {
  head: { volumes: ['volumes'], guides: ['axes'], faceted: ['planes'] },
  creature: { showSkeleton: ['skeleton'], volumes: ['volumes'] },
};

/**
 * `scene` with the look of one step; `step: null` gives back the look of `base`.
 * Only render, grid, horizon, light levels, fog and construction params change, so whatever the user moves meanwhile stays.
 */
export function withStep(scene: Scene, base: Scene, step: StepId | null): Scene {
  const look = step ? LOOKS[step] : {};
  const landscape = familyOf(base) === 'landscape';
  const render: RenderState = { ...base.render, ...look.render, ...(!landscape && OUTLINED.includes(step) && { outlines: true }) };
  const aids: Aids = {
    ...scene.aids,
    grid: step ? 'none' : base.aids.grid, // the guide draws its own, with the proportions of the paper
    horizon: landscape && (step === 'frame' || step === 'build') ? true : base.aids.horizon,
  };
  const [ambient, fill, k] = look.light ?? [base.lights.ambient, base.lights.fill, 1];
  const lights: Lights = { ...scene.lights, ambient, fill, key: { ...scene.lights.key, intensity: base.lights.key.intensity * k } };
  // Aerial perspective: gray fades with distance, which separates foreground, middle ground and background.
  const fog = landscape && step === 'build' ? { enabled: true, density: 0.013, color: '#ffffff' } : base.environment.fog;
  const environment = { ...scene.environment, fog };
  const objects = scene.objects.map((o) => {
    const aids = AIDS_IN[o.generator];
    if (!aids) return o;
    const before = base.objects.find((b) => b.id === o.id)?.params ?? {};
    return { ...o, params: { ...o.params, ...Object.fromEntries(Object.entries(aids).map(([k, steps]) => [k, step && step !== 'finish' ? steps.includes(step) : (before[k] ?? false)])) } };
  });
  return { ...scene, render, aids, lights, environment, objects };
}
