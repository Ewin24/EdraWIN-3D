import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, pick, range } from '../core/prng';
import { assertVersion, GENERATOR_VERSION } from '../version';
import type { Vec3 } from '../../state/scene';

export const ARCHETYPES = ['quadruped', 'biped', 'bird', 'fish', 'insect'] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export type CreatureParams = {
  archetype: Archetype | 'random';
  /** Leg pairs for quadruped/insect (2-4); biped and bird always have one pair, fish none. */
  legs: number;
  neck: number;
  tail: number;
  bulk: number;
  seed: number;
  showSkeleton: boolean;
};

export const CREATURE_PARAM_SPECS = {
  legs: { min: 2, max: 4, step: 1, default: 2 },
  neck: { min: 0.3, max: 2, step: 0.05, default: 1 },
  tail: { min: 0, max: 2, step: 0.05, default: 1 },
  bulk: { min: 0.6, max: 1.6, step: 0.05, default: 1 },
} as const;

export const defaultCreatureParams = (): CreatureParams => ({
  archetype: 'quadruped',
  legs: 2,
  neck: 1,
  tail: 1,
  bulk: 1,
  seed: 1,
  showSkeleton: false,
});

/** Merge a stored object's loose params over the defaults. */
export function creatureParamsFrom(rec: Record<string, number | string | boolean>): CreatureParams {
  const p = defaultCreatureParams() as Record<string, unknown>;
  for (const k of Object.keys(p)) if (typeof rec[k] === typeof p[k]) p[k] = rec[k];
  const c = p as CreatureParams;
  if (c.archetype !== 'random' && !ARCHETYPES.includes(c.archetype)) c.archetype = 'quadruped';
  return c;
}

export type Bone = {
  id: number;
  /** Index of the parent bone, -1 for the root. Parents always precede children. */
  parent: number;
  start: Vec3;
  end: Vec3;
  radius: number;
  shape: 'capsule' | 'sphere' | 'cone' | 'box';
  /** True for the last bone of a leg: its end rests on the ground. */
  foot?: boolean;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

/** Deterministic skeleton; y up, forward +z, ground at y = 0. */
export function generateSkeleton(params: CreatureParams, version = GENERATOR_VERSION): Bone[] {
  assertVersion(version);
  const rng = mulberry32(params.seed);
  const r = (a: number, b: number) => range(rng, a, b);
  const kind: Archetype =
    params.archetype === 'random' ? pick(mulberry32(params.seed ^ 0x9e3779b9), ARCHETYPES) : params.archetype;
  const bulk = clamp(params.bulk, 0.6, 1.6);
  const pairs = Math.round(clamp(params.legs, 2, 4));
  const bones: Bone[] = [];
  const bone = (parent: number, start: Vec3, end: Vec3, radius: number, shape: Bone['shape'], foot = false) => {
    bones.push({ id: bones.length, parent, start, end, radius, shape, ...(foot ? { foot } : {}) });
    return bones.length - 1;
  };
  /** Consecutive bones through `pts`, radius interpolated r0 -> r1. Returns the last index. */
  const chain = (parent: number, pts: Vec3[], r0: number, r1: number, shape: Bone['shape'] = 'capsule') => {
    let p = parent;
    for (let i = 0; i < pts.length - 1; i++) {
      p = bone(p, pts[i], pts[i + 1], r0 + ((r1 - r0) * i) / Math.max(1, pts.length - 2), shape);
    }
    return p;
  };
  /** Two-bone leg (upper + foot) mirrored left/right. */
  const leg = (parent: number, side: number, hip: Vec3, kneeX: number, kneeY: number, kneeZ: number, footZ: number, ru: number, rl: number) => {
    const knee: Vec3 = [side * kneeX, kneeY, kneeZ];
    const u = bone(parent, [side * hip[0], hip[1], hip[2]], knee, ru, 'capsule');
    bone(u, knee, [side * kneeX, rl, footZ], rl, 'capsule', true);
  };
  /** Neck chain + head sphere + optional snout/beak cone, starting at `from`. */
  const headOn = (parent: number, from: Vec3, dir: Vec3, neckLen: number, rn: number, hr: number, snout: boolean) => {
    const n1 = add(from, scale(dir, neckLen / 2));
    const n2 = add(n1, scale(dir, neckLen / 2));
    const nk = chain(parent, [from, n1, n2], rn, rn * 0.9);
    const hc = add(n2, [0, hr * 0.3, hr * 0.9]);
    const h = bone(nk, n2, hc, hr, 'sphere');
    if (snout) bone(h, hc, add(hc, [0, -hr * 0.2, hr * 1.8]), hr * 0.55, 'cone');
  };
  const tailOf = (parent: number, from: Vec3, dir: Vec3, len: number, rt: number) => {
    if (params.tail < 0.05) return;
    const l = (len * params.tail) / 3;
    const pts: Vec3[] = [from];
    for (let i = 0; i < 3; i++) pts.push(add(pts[i], scale(dir, l)));
    chain(parent, pts, rt, rt * 0.3);
  };

  if (kind === 'quadruped' || kind === 'insect') {
    const insect = kind === 'insect';
    const L = insect ? r(0.7, 1) : r(0.9, 1.4);
    const br = (insect ? 0.12 : 0.2) * bulk * r(0.9, 1.2);
    const h = insect ? r(0.15, 0.3) : r(0.45, 0.8);
    const lr = br * (insect ? 0.12 : 0.28);
    const yS = h + br * 0.6;
    const zs = [-L / 2, -L / 6, L / 6, L / 2];
    if (insect) {
      // Abdomen, thorax and head as three joined spheres.
      const ab = bone(-1, [0, yS, zs[0]], [0, yS, zs[1]], br * 1.3, 'sphere');
      const th = bone(ab, [0, yS, zs[1]], [0, yS, zs[2]], br, 'sphere');
      const hd = bone(th, [0, yS, zs[2]], [0, yS, zs[3]], br * 0.8, 'sphere');
      for (const s of [-1, 1]) bone(hd, [s * br * 0.3, yS + br * 0.5, zs[3]], [s * br * 1.2, yS + br * 3, zs[3] + br * 3], br * 0.08, 'capsule');
      for (let i = 0; i < pairs; i++) {
        const z = zs[1] + ((zs[2] - zs[1]) * i) / Math.max(1, pairs - 1) - (pairs === 1 ? 0 : 0);
        for (const s of [-1, 1]) leg(th, s, [br * 0.6, yS, z], br + 0.35, yS + 0.15, z, z + (i - 1) * 0.05, br * 0.1, lr);
      }
      tailOf(ab, [0, yS, zs[0]], [0, -0.1, -1], 0.4 * L, br * 0.5);
    } else {
      const ys = [yS, yS + 0.04, yS + 0.04, yS];
      const sp: Vec3[] = zs.map((z, i) => [0, ys[i], z]);
      const s0 = bone(-1, sp[0], sp[1], br, 'capsule');
      const s1 = bone(s0, sp[1], sp[2], br * 1.1, 'capsule');
      const s2 = bone(s1, sp[2], sp[3], br, 'capsule');
      const spine = [s0, s1, s2];
      for (let i = 0; i < pairs; i++) {
        const t = pairs === 1 ? 0.5 : i / (pairs - 1);
        const z = -L * 0.4 + L * 0.8 * t;
        const si = spine[Math.min(2, Math.floor(((z + L / 2) / L) * 3))];
        for (const s of [-1, 1]) leg(si, s, [br * 0.9, yS - br * 0.3, z], br * 1.1, h * 0.5, z + 0.08 * (i % 2 ? 1 : -1), z, br * 0.4, lr);
      }
      headOn(s2, sp[3], [0, 0.6, 0.8], 0.6 * params.neck, br * 0.6, br * 0.75, true);
      tailOf(s0, sp[0], [0, 0.2, -1], 0.9, br * 0.35);
    }
  } else if (kind === 'biped') {
    const br = 0.17 * bulk * r(0.9, 1.2);
    const hipY = r(0.6, 0.9);
    const lr = br * 0.35;
    const pel = bone(-1, [0, hipY, 0], [0, hipY + 0.3, 0], br, 'capsule');
    const top = bone(pel, [0, hipY + 0.3, 0], [0, hipY + 0.6, 0], br * 1.1, 'capsule');
    for (const s of [-1, 1]) {
      leg(pel, s, [br * 0.7, hipY, 0], br * 0.7, hipY / 2, 0.05, 0.1, br * 0.45, lr);
      const el: Vec3 = [s * br * 1.9, hipY + 0.35, 0.05];
      const up = bone(top, [s * br * 1.2, hipY + 0.55, 0], el, br * 0.3, 'capsule');
      bone(up, el, [s * br * 1.9, hipY + 0.1, 0.1], br * 0.25, 'capsule');
    }
    headOn(top, [0, hipY + 0.6, 0], [0, 1, 0.1], 0.3 * params.neck, br * 0.5, br * 0.8, false);
    tailOf(pel, [0, hipY, -br * 0.5], [0, -0.1, -1], 0.5, br * 0.3);
  } else if (kind === 'bird') {
    const br = 0.15 * bulk * r(0.9, 1.2);
    const legH = r(0.2, 0.4);
    const yS = legH + br;
    const b0 = bone(-1, [0, yS, -0.25], [0, yS + 0.05, 0.1], br, 'capsule');
    const b1 = bone(b0, [0, yS + 0.05, 0.1], [0, yS + 0.12, 0.25], br * 0.8, 'capsule');
    for (const s of [-1, 1]) {
      leg(b0, s, [br * 0.4, yS - br * 0.6, 0], br * 0.4, legH / 2, 0.02, 0.04, br * 0.15, br * 0.1);
      const span = r(0.7, 1.1);
      bone(b0, [s * br * 0.8, yS + br * 0.4, 0], [s * (br + span), yS + 0.2, -0.1], br * 0.25, 'box');
    }
    headOn(b1, [0, yS + 0.12, 0.25], [0, 0.7, 0.3], 0.35 * params.neck, br * 0.35, br * 0.5, true);
    tailOf(b0, [0, yS, -0.25], [0, -0.1, -1], 0.4, br * 0.4);
  } else {
    // Fish: spine along z at constant height; fins are flat boxes.
    const L = r(0.8, 1.3);
    const br = 0.17 * bulk * r(0.9, 1.2);
    const y = 0.4;
    const zs = [-L / 2, -L / 6, L / 6, L / 2];
    const rs = [br * 0.5, br, br * 0.9, br * 0.7];
    const pts: Vec3[] = zs.map((z) => [0, y, z]);
    const s0 = bone(-1, pts[0], pts[1], rs[0], 'capsule');
    const s1 = bone(s0, pts[1], pts[2], rs[1], 'capsule');
    const s2 = bone(s1, pts[2], pts[3], rs[2], 'capsule');
    bone(s2, pts[3], [0, y, zs[3] + br * 1.2], rs[3], 'sphere');
    const fin = br * r(1.2, 2);
    if (params.tail >= 0.05) bone(s0, [0, y - fin * params.tail, zs[0]], [0, y + fin * params.tail, zs[0] - 0.1], br * 0.1, 'box');
    bone(s1, [0, y + br * 0.8, -0.05], [0, y + br * 0.8 + fin, -0.2], br * 0.1, 'box');
    for (const s of [-1, 1]) bone(s2, [s * br * 0.8, y - br * 0.3, 0.2], [s * (br + fin), y - br * 0.6, 0.1], br * 0.1, 'box');
  }

  // Rest the lowest bound on y = 0 (feet for legged creatures, the lowest fin for fish).
  let minY = Infinity;
  for (const b of bones) minY = Math.min(minY, b.start[1] - b.radius, b.end[1] - b.radius);
  for (const b of bones) {
    b.start = [b.start[0], b.start[1] - minY, b.start[2]];
    b.end = [b.end[0], b.end[1] - minY, b.end[2]];
  }
  return bones;
}

const UP = new THREE.Vector3(0, 1, 0);

/** One merged geometry: a primitive per bone, oriented along it, resting exactly on y = 0. */
export function buildCreatureGeometry(skeleton: Bone[]): THREE.BufferGeometry {
  const parts = skeleton.map((b) => {
    const a = new THREE.Vector3(...b.start);
    const e = new THREE.Vector3(...b.end);
    const len = Math.max(a.distanceTo(e), 1e-3);
    const g =
      b.shape === 'capsule'
        ? new THREE.CapsuleGeometry(b.radius, len, 4, 8)
        : b.shape === 'cone'
          ? new THREE.ConeGeometry(b.radius, len, 8)
          : b.shape === 'box'
            ? new THREE.BoxGeometry(b.radius * 2, len, b.radius * 4) // thin in local X, wide in local Z
            : new THREE.SphereGeometry(b.radius, 12, 8);
    const dir = e.clone().sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.lengthSq() ? dir : UP);
    g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(e).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
    return g;
  });
  const geo = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  geo.computeBoundingBox();
  if (geo.boundingBox) geo.translate(0, -geo.boundingBox.min.y, 0);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function randomCreatureParams(seed: number): CreatureParams {
  const rng = mulberry32(seed);
  return {
    ...defaultCreatureParams(),
    archetype: 'random',
    legs: Math.round(range(rng, 2, 4)),
    neck: range(rng, 0.6, 1.6),
    tail: range(rng, 0.3, 1.6),
    bulk: range(rng, 0.8, 1.4),
    seed,
  };
}
