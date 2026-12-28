import { defaultScene, type Scene, type SceneObject, type Vec3 } from '../state/scene';
import { generateComposition } from '../generators/compositions/random';
import { primitiveHeight, primitiveRadius } from '../generators/primitives';
import { PRESETS } from '../generators/shapes/presets';
import { ORGANIC_PRESETS } from '../generators/shapes/organic';
import { randomHeadParams } from '../generators/heads/head';
import { randomCreatureParams } from '../generators/creatures/creature';
import { ANIMALS, type Animal } from '../generators/sculpt/animals';
import { suggestComposition, toWorldParams } from '../generators/world/world';
import { generateWorldAsync } from '../workers/world';
import { LIGHT_PRESETS } from '../lighting/presets';
import { viewPosition, type QuickView } from '../scene/camera/math';

export const SUBJECT_KINDS = ['shapes', 'stillLife', 'head', 'figure', 'hand', 'creature', 'landscape'] as const;
export type SubjectKind = (typeof SUBJECT_KINDS)[number] | 'vase' | 'fruit';

export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000;

/** Everything needed to rebuild a ready-to-draw scene. Same spec, same scene. */
export type SubjectSpec = {
  kind: SubjectKind;
  seed: number;
  light?: keyof typeof LIGHT_PRESETS;
  view?: QuickView;
  params?: SceneObject['params']; // overrides for the generated object
};

const one = (kind: SubjectKind, generator: SceneObject['generator'], seed: number, params: SceneObject['params'], color: string): SceneObject => ({
  id: `${kind}-${seed}`,
  generator,
  params,
  transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  material: { color, roughness: 0.7 },
});

function objectsFor({ kind, seed, params }: SubjectSpec): SceneObject[] {
  switch (kind) {
    case 'shapes':
      return generateComposition(seed);
    case 'stillLife':
      return PRESETS.stillLife(seed);
    case 'figure':
      return PRESETS.mannequin(seed).map((o) => ({ ...o, params: { ...o.params, ...params } }));
    case 'hand':
      return PRESETS.hand(seed).map((o) => ({ ...o, params: { ...o.params, ...params } }));
    case 'vase':
      return PRESETS.vase(seed);
    case 'head':
      return [one(kind, 'head', seed, { ...randomHeadParams(seed), neck: true, ...params }, '#d9b8a0')];
    case 'creature':
      return [one(kind, 'creature', seed, { ...randomCreatureParams(seed), archetype: ANIMALS[seed % ANIMALS.length], ...params }, '#b59a7a')];
    case 'fruit':
      return [one(kind, 'organic', seed, { preset: ORGANIC_PRESETS[seed % ORGANIC_PRESETS.length], intensity: 0.3, detail: 4, scale: 1, seed, ...params }, '#b8a58c')];
    case 'landscape':
      return [one(kind, 'world', seed, { ...toWorldParams({ buildings: 0.5, clouds: 0.4 }), ...params, seed }, '#ffffff')];
  }
}

/** Centre and radius to frame. Primitives are measured; the rest have a known size. */
export function frameOf(kind: SubjectKind, objects: SceneObject[]): { target: Vec3; radius: number } {
  if (kind !== 'shapes') {
    const [y, radius, z = 0] = (kind === 'creature' && ANIMAL_SIZE[objects[0].params.archetype as Animal]) || (objects[0].params.torso && BUST) || SIZE[kind] || ([1, 1.5] as [number, number, number?]);
    return { target: [0, y, z], radius };
  }
  let top = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const o of objects) {
    const [x, y, z] = o.transform.position;
    const r = primitiveRadius(o.params);
    top = Math.max(top, y + primitiveHeight(o.params));
    minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r);
    minZ = Math.min(minZ, z - r); maxZ = Math.max(maxZ, z + r);
  }
  return {
    target: [(minX + maxX) / 2, top / 2, (minZ + maxZ) / 2],
    radius: Math.max(top, maxX - minX, maxZ - minZ) / 2,
  };
}
const SIZE: Partial<Record<SubjectKind, [y: number, radius: number]>> = {
  stillLife: [0.7, 1.9],
  figure: [1.32, 1.4],
  hand: [1.15, 1.25],
  head: [1.4, 1.35],
  creature: [0.7, 1.3],
  vase: [1, 1.2],
  fruit: [1.4, 1.75],
};

const BUST: [y: number, radius: number] = [1.75, 1.95];
const ANIMAL_SIZE: Record<Animal, [y: number, radius: number, z?: number]> = {
  dog: [0.66, 0.84],
  cat: [0.6, 0.82],
  horse: [0.63, 0.8],
  bird: [0.6, 0.68],
  fish: [0.5, 0.72, -0.2],
};

const VIEW: Partial<Record<SubjectKind, QuickView>> = { figure: 'front', hand: 'front', head: 'front' };

export async function buildSubject(spec: SubjectSpec): Promise<Scene> {
  const base = defaultScene();
  const objects = objectsFor(spec);
  const camera = { ...base.camera };
  const environment = { ...base.environment };
  if (spec.kind === 'landscape') {
    const params = toWorldParams(objects[0].params);
    const c = suggestComposition(await generateWorldAsync(spec.seed, params), params);
    camera.position = c.position;
    camera.target = c.target;
    camera.focalMm = 35;
    environment.ground = false;
    environment.backgroundMode = 'sky';
    environment.fog = { enabled: true, density: 0.006, color: '#cfd8e3' };
  } else {
    const { target, radius } = frameOf(spec.kind, objects);
    camera.target = target;
    // 50 mm sees 27 degrees vertically; 5x the radius leaves a drawing margin around the subject.
    camera.position = viewPosition(spec.view ?? VIEW[spec.kind] ?? 'threeQuarter', target, radius * 5);
  }
  const [px, , pz] = camera.position, [tx, , tz] = camera.target;
  const { shadows, ...light } = LIGHT_PRESETS[spec.light ?? 'rembrandt']((Math.atan2(px - tx, pz - tz) * 180) / Math.PI);
  if (spec.kind === 'landscape' && !spec.light) light.key = { ...light.key!, elevation: 25 }; // low sun: more shadow shapes to draw
  return {
    ...base,
    seed: spec.seed,
    objects,
    camera,
    environment,
    lights: { ...base.lights, ...light, shadows: { ...base.lights.shadows, ...shadows } },
  };
}
