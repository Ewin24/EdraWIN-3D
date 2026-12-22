import type { PrimitiveKind, SceneObject, Vec3 } from '../../state/scene';
import { mulberry32, range, pick } from '../core/prng';
import { POSES } from '../creatures/creature';
import { defaultPrimitiveParams } from '../primitives';
import { formatProfile, randomVaseProfile } from './lathe';

type Params = SceneObject['params'];

const obj = (
  id: string, name: string, generator: SceneObject['generator'], params: Params,
  position: Vec3, rotation: Vec3 = [0, 0, 0], color = '#c8c8c8',
): SceneObject => ({
  id, name, generator, params,
  transform: { position, rotation, scale: [1, 1, 1] },
  material: { color, roughness: 0.6 },
});

/** Primitive whose size keys are overridden. Shapes sit on their local y=0. */
const prim = (id: string, name: string, kind: PrimitiveKind, over: Params, position: Vec3, rotation?: Vec3, color?: string) =>
  obj(id, name, 'primitive', { ...defaultPrimitiveParams(kind), ...over }, position, rotation, color);

const vase = (seed: number, id: string, pos: Vec3, height: number, color = '#b08968') =>
  obj(id, 'vase', 'lathe', { profile: formatProfile(randomVaseProfile(seed)), height, segments: 32, seed }, pos, [0, 0, 0], color);

function stillLife(seed: number): SceneObject[] {
  const rng = mulberry32(seed);
  const jitter = (x: number): Vec3 => [x, 0.2, range(rng, -0.8, 0.8)];
  const kinds = ['sphere', 'cylinder', 'cube', 'cone', 'torus'] as const;
  const out = [prim('sl-table', 'table', 'cube', { width: 6, height: 0.2, depth: 4 }, [0, 0, 0], undefined, '#8d6e53')];
  const slots = [-1.9, -0.6, 0.7];
  slots.forEach((x, i) => {
    const kind = pick(rng, kinds);
    out.push(prim(`sl-prim-${i}`, kind, kind, { radius: +range(rng, 0.3, 0.5).toFixed(2), height: +range(rng, 0.5, 1).toFixed(2), width: 0.8, depth: 0.8, tube: 0.15 }, jitter(x)));
  });
  out.push(vase(seed, 'sl-vase', [1.9, 0.2, range(rng, -0.5, 0.5)], 1.6));
  out.push(obj('sl-fruit', 'apple', 'organic', { preset: 'apple', intensity: 0.2, detail: 3, scale: 0.35, seed }, [0.2, 0.2, 1.3], [0, 0, 0], '#b3392f'));
  return out;
}

const body = (archetype: 'figure' | 'hand', color: string) => (seed: number) =>
  [obj(`${archetype}-1`, archetype, 'creature', { archetype, pose: pick(mulberry32(seed), POSES[archetype] as readonly string[]), seed }, [0, 0, 0], undefined, color)];

export const PRESETS: Record<'stillLife' | 'mannequin' | 'hand' | 'vase', (seed: number) => SceneObject[]> = {
  stillLife,
  mannequin: body('figure', '#d9c7b0'),
  hand: body('hand', '#e0b99a'),
  vase: (seed) => [vase(seed, 'vase-1', [0, 0, 0], 2)],
};
