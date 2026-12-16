import type { PrimitiveKind, SceneObject, Vec3 } from '../../state/scene';
import { mulberry32, range, pick } from '../core/prng';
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

function mannequin(seed: number): SceneObject[] {
  const rng = mulberry32(seed);
  const tilt = (): Vec3 => [0, 0, range(rng, -0.12, 0.12)];
  const c = '#d9c7b0';
  const parts: SceneObject[] = [
    prim('mq-foot-l', 'foot L', 'cube', { width: 0.14, height: 0.15, depth: 0.3 }, [-0.12, 0, 0.05], undefined, c),
    prim('mq-foot-r', 'foot R', 'cube', { width: 0.14, height: 0.15, depth: 0.3 }, [0.12, 0, 0.05], undefined, c),
    prim('mq-pelvis', 'pelvis', 'cube', { width: 0.4, height: 0.2, depth: 0.22, bevel: 0.05 }, [0, 1.5, 0], undefined, c),
    prim('mq-torso', 'torso', 'cube', { width: 0.5, height: 0.6, depth: 0.25, bevel: 0.08 }, [0, 1.7, 0], [0, range(rng, -0.1, 0.1), 0], c),
    prim('mq-neck', 'neck', 'cylinder', { radius: 0.06, height: 0.1 }, [0, 2.3, 0], undefined, c),
    prim('mq-head', 'head', 'sphere', { radius: 0.13 }, [0, 2.4, 0], [0, range(rng, -0.3, 0.3), 0], c),
  ];
  for (const [s, side] of [['l', -1], ['r', 1]] as const) {
    const S = s.toUpperCase();
    parts.push(
      prim(`mq-lleg-${s}`, `lower leg ${S}`, 'capsule', { radius: 0.09, height: 0.5 }, [side * 0.12, 0.15, 0], tilt(), c),
      prim(`mq-uleg-${s}`, `upper leg ${S}`, 'capsule', { radius: 0.11, height: 0.5 }, [side * 0.12, 0.83, 0], tilt(), c),
      prim(`mq-uarm-${s}`, `upper arm ${S}`, 'capsule', { radius: 0.06, height: 0.3 }, [side * 0.34, 1.78, 0], [0, 0, side * range(rng, 0.05, 0.3)], c),
      prim(`mq-larm-${s}`, `lower arm ${S}`, 'capsule', { radius: 0.05, height: 0.26 }, [side * 0.38, 1.42, 0], [range(rng, -0.4, 0.1), 0, side * range(rng, 0, 0.15)], c),
      prim(`mq-hand-${s}`, `hand ${S}`, 'sphere', { radius: 0.05 }, [side * 0.4, 1.32, 0], undefined, c),
    );
  }
  return parts;
}

function blockHand(seed: number): SceneObject[] {
  const rng = mulberry32(seed);
  const c = '#e0b99a';
  const H = 0.15;
  const out = [prim('bh-palm', 'palm', 'cube', { width: 0.9, height: 0.2, depth: 1 }, [0, 0, 0], undefined, c)];
  // Chain of boxes along z (fingers, curling down about x) or along x (thumb, curling about z).
  const chain = (id: string, name: string, start: Vec3, lens: number[], w: number, alongX: boolean, base: number) => {
    let [x, y, z] = start;
    let a = 0;
    lens.forEach((len, i) => {
      a += base * range(rng, 0.6, 1.4);
      const dir: Vec3 = alongX ? [Math.cos(a), -Math.sin(a), 0] : [0, -Math.sin(a), Math.cos(a)];
      const up: Vec3 = alongX ? [Math.sin(a), Math.cos(a), 0] : [0, Math.cos(a), Math.sin(a)];
      const px = x + (dir[0] * len) / 2 - (up[0] * H) / 2;
      const py = y + (dir[1] * len) / 2 - (up[1] * H) / 2;
      const pz = z + (dir[2] * len) / 2 - (up[2] * H) / 2;
      out.push(prim(`${id}-${i}`, `${name} ${i + 1}`, 'cube', alongX ? { width: len, height: H, depth: w } : { width: w, height: H, depth: len }, [px, py, pz], alongX ? [0, 0, -a] : [a, 0, 0], c));
      x += dir[0] * len; y += dir[1] * len; z += dir[2] * len;
    });
  };
  [-0.33, -0.11, 0.11, 0.33].forEach((fx, i) =>
    chain(`bh-f${i}`, `finger ${i + 1}`, [fx, 0.2, 0.5], [0.35 - 0.02 * Math.abs(i - 1.5), 0.28, 0.22], 0.18, false, range(rng, 0.1, 0.5)));
  chain('bh-th', 'thumb', [0.45, 0.2, 0.1], [0.3, 0.25, 0.2], 0.2, true, range(rng, 0.1, 0.4));
  return out;
}

export const PRESETS: Record<'stillLife' | 'mannequin' | 'blockHand' | 'vase', (seed: number) => SceneObject[]> = {
  stillLife,
  mannequin,
  blockHand,
  vase: (seed) => [vase(seed, 'vase-1', [0, 0, 0], 2)],
};
