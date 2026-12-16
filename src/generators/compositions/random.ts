import type { SceneObject, PrimitiveKind } from '../../state/scene';
import { int, mulberry32, pick, range } from '../core/prng';
import {
  defaultPrimitiveParams, PRIMITIVE_KINDS, PRIMITIVE_PARAM_SPECS, primitiveHeight, primitiveRadius,
} from '../primitives';
import { assertVersion, GENERATOR_VERSION } from '../version';

const KINDS = PRIMITIVE_KINDS.filter((k) => k !== 'plane');
const SIZE_KEYS = ['radius', 'width', 'depth', 'tube'];
const GAP = 0.1;

function randomParams(rng: () => number, kind: PrimitiveKind) {
  const p = defaultPrimitiveParams(kind);
  for (const s of PRIMITIVE_PARAM_SPECS[kind]) {
    if (s.key === 'segments' || s.key === 'sides' || s.key === 'bevel') continue;
    p[s.key] = +(Number(p[s.key]) * range(rng, 0.7, 1.3)).toFixed(2);
  }
  return p;
}

/** Shrink every linear size key so the footprint radius is at most `max`. */
function limitRadius(p: ReturnType<typeof randomParams>, max: number) {
  const r = primitiveRadius(p);
  if (r <= max) return;
  for (const k of SIZE_KEYS) if (k in p) p[k] = +(Number(p[k]) * (max / r)).toFixed(4);
}

/** 3 to 7 primitives, stacked or grouped on the ground. Deterministic per seed. */
export function generateComposition(seed: number, version: number = GENERATOR_VERSION): SceneObject[] {
  assertVersion(version);
  const rng = mulberry32(seed);
  const count = int(rng, 3, 7);
  const stacked = rng() < 0.5;
  const objects: SceneObject[] = [];
  const placed: { x: number; z: number; r: number }[] = [];
  let y = 0;
  for (let i = 0; i < count; i++) {
    const params = randomParams(rng, pick(rng, KINDS));
    let x = 0, z = 0;
    if (stacked) {
      if (i > 0) limitRadius(params, placed[i - 1].r * 0.9);
    } else {
      const r = primitiveRadius(params);
      // Rejection sampling; the spread grows each try so it always terminates in a free spot.
      for (let t = 0; ; t++) {
        const spread = 2 + t * 0.1, a = range(rng, 0, Math.PI * 2), d = Math.sqrt(rng()) * spread;
        x = Math.cos(a) * d;
        z = Math.sin(a) * d;
        if (placed.every((o) => Math.hypot(o.x - x, o.z - z) >= o.r + r + GAP)) break;
      }
    }
    const r = primitiveRadius(params);
    placed.push({ x, z, r });
    objects.push({
      id: `obj-${seed}-${i}`,
      generator: 'primitive',
      params,
      transform: { position: [x, y, z], rotation: [0, range(rng, 0, Math.PI * 2), 0], scale: [1, 1, 1] },
      material: {
        color: `#${Math.round(range(rng, 90, 220)).toString(16).repeat(3)}`,
        roughness: +range(rng, 0.5, 0.9).toFixed(2),
      },
    });
    if (stacked) y += primitiveHeight(params);
  }
  return objects;
}
