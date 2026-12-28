import { Euler, Quaternion } from 'three';
import type { PrimitiveKind, SceneObject, Vec3 } from '../../state/scene';
import { int, mulberry32, range, pick } from '../core/prng';
import { POSES } from '../creatures/creature';
import { defaultPrimitiveParams } from '../primitives';
import { formatProfile, randomVaseProfile } from './lathe';
import { buildOrganicGeometry } from './organic';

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

const lathe = (seed: number, id: string, name: string, profile: number[], height: number, color: string, scale: Vec3 = [1, 1, 1]) => {
  const o = obj(id, name, 'lathe', { profile: formatProfile(profile), height, segments: 40, seed }, [0, 0, 0], [0, 0, 0], color);
  o.transform.scale = scale;
  return o;
};

/** Profiles are drawn for a height of 2; `size` shrinks the whole vessel so its proportions survive. */
const vase = (seed: number, id: string, size: number, color = '#b08968') =>
  lathe(seed, id, 'vase', randomVaseProfile(seed), 2, color, [size, size, size]);

const BOTTLE = [0.25, 0.27, 0.27, 0.27, 0.26, 0.21, 0.11, 0.09, 0.09, 0.12];
const BOWL = [0.55, 0.85, 1.05, 1.17];
const PLATE = [0.6, 0.95, 1.2];
const CUP = [0.4, 0.48, 0.52, 0.54, 0.57];
const TABLE = { width: 3.8, depth: 2.8, turn: 0.4 };
const TOP = 0.2; // table surface
const CAMERA = Math.atan2(4, 6); // compose as seen from the default camera

const FRUIT: Record<'apple' | 'pear' | 'lemon', { scale: number; radius: number; color: string }> = {
  apple: { scale: 0.24, radius: 0.26, color: '#a8382c' }, // the one accent
  pear: { scale: 0.23, radius: 0.25, color: '#a9a25a' },
  lemon: { scale: 0.19, radius: 0.27, color: '#c9ae55' },
};

/** A fruit centred on (x, z) resting at height y; lemons lie on their side. */
function fruit(seed: number, i: number, preset: keyof typeof FRUIT, x: number, y: number, z: number, yaw: number) {
  const { scale, color } = FRUIT[preset];
  const params = { preset, intensity: 0.25, detail: 3, scale, seed: seed + i };
  const rotation: Vec3 = [0, yaw, preset === 'lemon' ? Math.PI / 2 : 0];
  const g = buildOrganicGeometry(params.seed, params).applyQuaternion(new Quaternion().setFromEuler(new Euler(...rotation)));
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  g.dispose();
  const lying = preset === 'lemon';
  const position: Vec3 = [x - (lying ? (min.x + max.x) / 2 : 0), y - min.y, z - (lying ? (min.z + max.z) / 2 : 0)];
  return obj(`sl-fruit-${i}`, preset, 'organic', params, position, rotation, color);
}

/** Tall, middle and low: a vessel pair at the back, a bowl or plate of fruit, a cup and loose fruit in front. */
function stillLife(seed: number): SceneObject[] {
  const rng = mulberry32(seed);
  const side = rng() < 0.5 ? -1 : 1; // mirrored layouts
  const placed: { x: number; z: number; r: number }[] = [];
  /** Aim for `u` to the right and `w` toward the viewer, then step away from whatever is already there. */
  const place = (u: number, w: number, r: number) => {
    u = u * side + range(rng, -0.08, 0.08);
    w += range(rng, -0.06, 0.06);
    const p = { x: u * Math.cos(CAMERA) + w * Math.sin(CAMERA), z: w * Math.cos(CAMERA) - u * Math.sin(CAMERA), r };
    for (let pass = 0; pass < 20; pass++) {
      for (const q of placed) {
        const d = Math.hypot(p.x - q.x, p.z - q.z), need = p.r + q.r + 0.03;
        if (d < need) {
          p.x += ((p.x - q.x) / d) * (need - d);
          p.z += ((p.z - q.z) / d) * (need - d);
        }
      }
      // and never over the edge of the turned table
      const cos = Math.cos(TABLE.turn), sin = Math.sin(TABLE.turn);
      const inset = (v: number, size: number) => Math.min(size / 2 - r - 0.03, Math.max(r + 0.03 - size / 2, v));
      const tx = inset(p.x * cos - p.z * sin, TABLE.width), tz = inset(p.x * sin + p.z * cos, TABLE.depth);
      p.x = tx * cos + tz * sin;
      p.z = tz * cos - tx * sin;
    }
    placed.push(p);
    return p;
  };
  const put = (o: SceneObject, u: number, w: number, r: number) => {
    const p = place(u, w, r);
    o.transform.position = [p.x, TOP, p.z];
    return o;
  };
  const out = [prim('sl-table', 'table', 'cube', { width: TABLE.width, height: TOP, depth: TABLE.depth, bevel: 0.03 }, [0, 0, 0], [0, TABLE.turn, 0], '#8d6e53')];

  const bottleTall = rng() < 0.5;
  const vaseSeed = int(rng, 1, 1e6);
  const jar = vase(vaseSeed, 'sl-vase', bottleTall ? 0.57 : 0.85, pick(rng, ['#b08968', '#6f818c', '#d5cab5']));
  const bottle = lathe(seed, 'sl-bottle', 'bottle', BOTTLE, bottleTall ? 1.75 : 1.15, pick(rng, ['#5f7360', '#4f6470', '#7a6a55']));
  const widest = (o: SceneObject) => Math.max(...String(o.params.profile).split(',').map(Number)) * o.transform.scale[0];
  const [tall, mid] = bottleTall ? [bottle, jar] : [jar, bottle];
  out.push(put(tall, -0.3, -0.5, widest(tall)), put(mid, 0.45, -0.3, widest(mid)));
  // Placed before the small things, so they make room for it rather than pushing it off the table.
  if (rng() < 0.5) {
    const book = prim('sl-book', 'book', 'cube', { width: 0.7, height: 0.16, depth: 0.5, bevel: 0.02 }, [0, 0, 0], [0, range(rng, -0.4, 0.9), 0], '#7d4f45');
    out.push(put(book, 1.05, -0.3, 0.43));
  }

  const bowl = rng() < 0.7;
  const holder = bowl
    ? lathe(seed, 'sl-bowl', 'bowl', BOWL, 0.6, pick(rng, ['#d8cfbe', '#8d9a86', '#a8705a']), [0.5, 0.5, 0.5])
    : lathe(seed, 'sl-plate', 'plate', PLATE, 0.5, '#ddd6c8', [0.5, 0.25, 0.5]);
  out.push(put(holder, -0.6, 0.3, widest(holder)));
  const { x, z } = placed[placed.length - 1];
  const floor = TOP + 0.06 * holder.transform.scale[1];
  const kinds = ['apple', 'pear', 'lemon'] as const;
  const first = int(rng, 0, 2);
  const inside = bowl ? 2 : 1;
  for (let i = 0; i < inside; i++) {
    const off = inside === 1 ? 0 : (i ? 0.26 : -0.26);
    out.push(fruit(seed, i, kinds[(first + i) % 3], x + off * Math.cos(CAMERA), floor, z - off * Math.sin(CAMERA), range(rng, -3, 3)));
  }

  const cup = lathe(seed, 'sl-cup', 'cup', CUP, 0.5, pick(rng, ['#d9d2c4', '#7f8f9c', '#b98d6c']), [0.5, 0.9, 0.5]);
  out.push(put(cup, 0.8, 0.15, widest(cup)));
  // Loose fruit in front; the apple is always on the table or in the bowl.
  const loose = int(rng, 1, 2);
  const spots: [number, number][] = [[0.15, 0.4], [0.5, 0.5]];
  for (let i = 0; i < loose; i++) {
    const preset = kinds[(first + inside + i) % 3];
    const p = place(...spots[i], FRUIT[preset].radius);
    out.push(fruit(seed, inside + i, preset, p.x, TOP, p.z, preset === 'lemon' ? range(rng, -0.5, 0.5) + CAMERA : range(rng, -3, 3)));
  }
  return out;
}

const body = (archetype: 'figure' | 'hand', color: string) => (seed: number) =>
  [obj(`${archetype}-1`, archetype, 'creature', { archetype, pose: pick(mulberry32(seed), POSES[archetype] as readonly string[]), seed }, [0, 0, 0], undefined, color)];

export const PRESETS: Record<'stillLife' | 'mannequin' | 'hand' | 'vase', (seed: number) => SceneObject[]> = {
  stillLife,
  mannequin: body('figure', '#d9c7b0'),
  hand: body('hand', '#e0b99a'),
  vase: (seed) => [vase(seed, 'vase-1', 1)],
};
