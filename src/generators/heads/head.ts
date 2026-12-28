import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLOOR_CUT, blob, both, chain, distanceTo, limb, sculptGeometry, type Prim } from '../sculpt/sculpt';
import { mulberry32 } from '../core/prng';
import type { Vec3 } from '../../state/scene';

type Spec = { min: number; max: number; step: number; default: number };

// Proportions are multipliers around 1 (average adult head); ranges stay anatomically plausible.
export const HEAD_PARAM_SPECS = {
  skullWidth: { min: 0.85, max: 1.15, step: 0.01, default: 1 },
  jaw: { min: 0.7, max: 1.3, step: 0.01, default: 1 },
  cheekbones: { min: 0.5, max: 1.5, step: 0.01, default: 1 },
  noseLength: { min: 0.6, max: 1.4, step: 0.01, default: 1 },
  noseWidth: { min: 0.7, max: 1.4, step: 0.01, default: 1 },
  eyeSize: { min: 0.7, max: 1.3, step: 0.01, default: 1 },
  eyeSpacing: { min: 0.8, max: 1.2, step: 0.01, default: 1 },
  lips: { min: 0.5, max: 1.6, step: 0.01, default: 1 },
  ears: { min: 0.6, max: 1.4, step: 0.01, default: 1 },
  chin: { min: 0.7, max: 1.3, step: 0.01, default: 1 },
  detail: { min: 1, max: 6, step: 1, default: 3 },
  // RF-34 expression weights (morph target influences, not geometry).
  smile: { min: 0, max: 1, step: 0.01, default: 0 },
  anger: { min: 0, max: 1, step: 0.01, default: 0 },
  surprise: { min: 0, max: 1, step: 0.01, default: 0 },
  // 0 none, 1 short, 2 long, 3 bun.
  hair: { min: 0, max: 3, step: 1, default: 0 },
} satisfies Record<string, Spec>;

type Flags = 'faceted' | 'guides' | 'neck' | 'torso' | 'volumes';
export type HeadParams = { [K in keyof typeof HEAD_PARAM_SPECS]: number } & { [K in Flags]: boolean };

export const EXPRESSIONS = ['smile', 'anger', 'surprise'] as const;

export const defaultHeadParams = (): HeadParams => ({
  ...(Object.fromEntries(Object.entries(HEAD_PARAM_SPECS).map(([k, s]) => [k, s.default])) as Omit<HeadParams, Flags>),
  faceted: false,
  volumes: false,
  guides: false,
  neck: false,
  torso: false,
});

/** Merge a stored object's loose params over the defaults. */
export function headParamsFrom(rec: Record<string, number | string | boolean>): HeadParams {
  const p = defaultHeadParams() as Record<string, unknown>;
  for (const k of Object.keys(p)) if (typeof rec[k] === typeof p[k]) p[k] = rec[k];
  return p as HeadParams;
}

/** RF-31: random but plausible face; mean of two uniforms biases toward average proportions. */
export function randomHeadParams(seed: number): HeadParams {
  const rng = mulberry32(seed);
  const p = defaultHeadParams();
  for (const k of Object.keys(HEAD_PARAM_SPECS) as (keyof typeof HEAD_PARAM_SPECS)[]) {
    if (k === 'detail' || k === 'hair' || (EXPRESSIONS as readonly string[]).includes(k)) continue;
    const s = HEAD_PARAM_SPECS[k];
    p[k] = Math.round((s.min + ((rng() + rng()) / 2) * (s.max - s.min)) / s.step) * s.step;
    p[k] = Math.min(s.max, Math.max(s.min, +p[k].toFixed(4)));
  }
  p.hair = 1 + (seed % 3);
  return p;
}

const g = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Cosine of the angle around the head: 1 = face, -1 = nape. */
const facing = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  return r < 1e-6 ? 1 : z / r;
};

const LIP: Vec3 = [0.9, 0.64, 0.61], HAIR: Vec3 = [0.26, 0.19, 0.15], WHITE: Vec3 = [1.08, 1.18, 1.24], IRIS: Vec3 = [0.27, 0.17, 0.11], PUPIL: Vec3 = [0.03, 0.03, 0.03];

const eyeCenter = (p: HeadParams, s: number): Vec3 => [s * 0.255 * p.eyeSpacing, 0, 0.535];
const EYE_R = 0.128;

/**
 * The head as volumes: skull, face, jaw, then features. Chin near y = -0.95, crown near 0.95, facing +z.
 * Eye line at 0 (half the height), base of the nose at -0.34, mouth at -0.53.
 */
function headPrims(p: HeadParams): Prim[] {
  const W = p.skullWidth, J = p.jaw, ch = (p.chin - 1) * 0.15, ex = 0.255 * p.eyeSpacing, e = p.eyeSize;
  const nz = 0.8 + 0.19 * (p.noseLength - 1) + 0.06, nw = p.noseWidth, L = p.lips, cb = p.cheekbones;
  const prims: Prim[] = [
    blob([0, 0.3, -0.1], [0.63 * W, 0.65, 0.79]),
    blob([0, 0.24, 0.36], [0.5 * W, 0.4, 0.36], { k: 0.2 }), // forehead
    blob([0, -0.2, 0.26], [0.49 * W, 0.6, 0.44], { k: 0.16 }), // face
    blob([0, -0.58, 0.24], [0.33 * J, 0.27, 0.36], { k: 0.12 }), // under the jaw
    limb([-0.055, -0.81 - ch, 0.565], [0.055, -0.81 - ch, 0.565], 0.115, 0.115, { k: 0.12 }), // chin
    ...both((s) => [
      limb([s * 0.37 * J, -0.4, 0.06], [s * 0.1 * J, -0.8 - ch, 0.5], 0.12, 0.095, { k: 0.16 }), // jaw line
      limb([s * 0.41 * W, -0.1, 0.06], [s * 0.36 * J, -0.42, 0.1], 0.15, 0.14, { k: 0.16 }), // chewing muscle
      limb([s * 0.31, -0.13, 0.53], [s * 0.47 * W, -0.06, 0.2], 0.1 + 0.05 * (cb - 1), 0.07, { k: 0.16 }), // cheekbone
      blob([s * 0.68 * W, 0.2, 0.36], [0.1, 0.2, 0.2], { op: 'carve', k: 0.14, detail: true }), // temple
      blob([s * 0.27 * W, -0.38, 0.34], [0.2, 0.32, 0.27], { k: 0.16 }), // cheek
      limb([s * 0.1, 0.175, 0.655], [s * 0.4, 0.18, 0.49], 0.055, 0.05, { k: 0.12 }), // brow
    ]),
    blob([0, -0.5, 0.52], [0.25, 0.22, 0.215], { k: 0.16 }), // muzzle
    ...both((s) => [blob([s * ex, 0.005, 0.735], [0.15, 0.088, 0.13], { op: 'carve', k: 0.09, detail: true })]), // sockets
    // Nose.
    limb([0, 0.12, 0.65], [0, -0.24, nz - 0.065], 0.042 * nw, 0.062 * nw, { k: 0.08 }),
    blob([0, -0.27, nz - 0.06], [0.082 * nw, 0.072, 0.082], { k: 0.04, detail: true }),
    ...both((s) => [
      blob([s * 0.088 * nw, -0.292, 0.745 + (nz - 0.86) * 0.4], [0.045 * nw, 0.05, 0.072], { k: 0.04, detail: true }),
      limb([s * 0.04 * nw, -0.345, 0.79 + (nz - 0.86) * 0.6], [s * 0.066 * nw, -0.34, 0.755 + (nz - 0.86) * 0.5], 0.02, 0.022, { op: 'carve', k: 0.015, detail: true }),
    ]),
    limb([0, -0.385, 0.775], [0, -0.445, 0.79], 0.014, 0.02, { op: 'carve', k: 0.03, detail: true }), // philtrum
    blob([0, -0.665, 0.79], [0.15, 0.036, 0.07], { op: 'carve', k: 0.07, detail: true }), // above the chin
    // Eyes: ball, then lids that wrap it and leave an almond opening.
    ...both((s) => {
      const c = eyeCenter(p, s), r = EYE_R * e;
      const lid = (n: Vec3, o: number, t: number) => blob(c, [r + t, r + t, r + t], { k: 0.016, detail: true, clip: { n, o: n[0] * c[0] + n[1] * c[1] + n[2] * c[2] + o } });
      return [
        blob(c, [r - 0.012, r - 0.012, r - 0.012], { k: 0.004, detail: true, tint: WHITE }), // the visible ball is added by eyeballs()
        // Each lid ends in a great circle of the ball, so the opening is an almond with its corners at the sides.
        lid([-s * 0.1, -0.9, 0.43], 0, 0.026), // upper
        lid([s * 0.06, 0.93, 0.36], 0, 0.018), // lower
      ];
    }),
    // Ears, between the brow and the base of the nose.
    ...both((s) => {
      const E = p.ears, x = 0.6 * W, rot: Vec3 = [0.15, -s * 0.45, s * -0.12];
      return [
        blob([s * (x + 0.045), -0.05, -0.1], [0.04, 0.19 * E, 0.115 * E], { rot, k: 0.02, detail: true }),
        blob([s * (x + 0.095), -0.01, -0.075], [0.04, 0.12 * E, 0.065 * E], { rot, op: 'carve', k: 0.02, detail: true }),
        limb([s * (x + 0.05), 0.06 * E, -0.07], [s * (x + 0.06), -0.09 * E, -0.11], 0.016, 0.014, { k: 0.015, detail: true }),
        blob([s * (x + 0.02), -0.05, 0.0], [0.035, 0.04, 0.03], { k: 0.02, detail: true }),
      ];
    }),
  ];
  // Lips, brows and folds are laid on the finished skin so they follow any face.
  const front = (x: number, y: number, out = 0): Vec3 => {
    let z = 1.2;
    for (let i = 0; i < 40 && z > 0; i++) {
      const d = distanceTo(prims, [x, y, z]);
      if (d < 0.002) break;
      z -= d * 0.8;
    }
    return [x, y, z + out];
  };
  const lip = L ** 0.6;
  prims.push(
    ...both((s) => [chain([front(s * 0.13 * nw + s * 0.02, -0.32, 0.012), front(s * 0.215, -0.42, 0.014), front(s * 0.255, -0.5, 0.024)], [0.014, 0.014, 0.01], { op: 'carve', k: 0.06, detail: true })]), // smile fold
    chain([front(-0.205, -0.512, -0.012), front(-0.1, -0.5, -0.008), front(-0.035, -0.484, 0.006), front(0, -0.494, 0.002), front(0.035, -0.484, 0.006), front(0.1, -0.5, -0.008), front(0.205, -0.512, -0.012)], [0.01, 0.026, 0.032, 0.031, 0.032, 0.026, 0.01].map((r) => r * lip), { k: 0.014, detail: true, tint: LIP }),
    chain([front(-0.185, -0.535, -0.014), front(-0.08, -0.572, -0.004), front(0.08, -0.572, -0.004), front(0.185, -0.535, -0.014)], [0.012, 0.038, 0.038, 0.012].map((r) => r * lip), { k: 0.014, detail: true, tint: LIP }),
  );
  prims.push(
    chain([-0.21, -0.1, 0, 0.1, 0.21].map((x) => front(x, -0.534 + x * x * 0.52, 0.006)), [0.011, 0.013, 0.013, 0.013, 0.011], { op: 'carve', k: 0.016, detail: true }),
    ...both((s) => [chain([front(s * (ex - 0.11), 0.085, 0.01), front(s * ex, 0.02 + 0.105 * e, 0.01), front(s * (ex + 0.12), 0.075, 0.01)], [0.012, 0.015, 0.012], { op: 'carve', k: 0.03, detail: true })]), // fold over the lid
    ...both((s) => [chain([front(s * 0.12, 0.232, -0.007), front(s * 0.21, 0.256, -0.004), front(s * 0.315, 0.25, -0.004), front(s * 0.425, 0.182, -0.005)], [0.02, 0.023, 0.018, 0.008], { k: 0.012, detail: true, tint: HAIR })]),
  );
  return [...prims, ...hairPrims(Math.round(p.hair), W)];
}

/** Hair as one mass with locks that follow how it is combed: large shapes read better than many strands. */
function hairPrims(style: number, W: number): Prim[] {
  if (style < 1) return [];
  const o = { detail: true, tint: HAIR };
  const C: Vec3 = [0, 0.35, -0.14], R: Vec3 = [0.695 * W, 0.68, 0.83];
  const out: Prim[] = [blob(C, R, { ...o, k: 0.03, clip: { n: [0, -0.66, 0.75], o: 0.1 } })];
  /** Point on the hair cap: `a` around the head (0 = front), `h` up from the ear line (1 = crown). */
  const cap = (a: number, h: number, lift = 1): Vec3 => {
    const c = Math.cos((h * Math.PI) / 2) * lift, t = Math.sin((h * Math.PI) / 2) * lift;
    return [C[0] + Math.sin(a) * c * R[0], C[1] + t * R[1], C[2] + Math.cos(a) * c * R[2]];
  };
  /** Shortest way over the cap between two of its points. */
  const over = (a: Vec3, b: Vec3, lift: number, n = 4): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const q = a.map((v, j) => (v + ((b[j] - v) * i) / n - C[j]) / R[j]), l = Math.hypot(...q) / lift;
      return q.map((v, j) => C[j] + (v / l) * R[j]) as Vec3;
    });
  if (style === 3) {
    // Combed back into a bun: every line runs from the hairline to the knot.
    const knot = cap(Math.PI, 0.42);
    for (let i = 0; i < 17; i++) {
      const a = -2.9 + i * 0.3625, f = Math.cos(a);
      out.push(chain(over(cap(a, f > 0 ? 0.02 + 0.3 * f * f : -0.32), knot, 1.004), [0.006, 0.013, 0.013, 0.012, 0.008], { op: 'carve', k: 0.045, detail: true }));
    }
    out.push(
      blob([0, 0.72, -0.98], [0.27, 0.25, 0.23], { ...o, k: 0.03 }),
      ...[-1, 0, 1].map((i) => chain([[-0.24, 0.72 + i * 0.12, -1.02], [i * 0.05, 0.74 + i * 0.13, -1.22 + Math.abs(i) * 0.05], [0.24, 0.7 + i * 0.12, -1.02]], [0.01, 0.014, 0.01], { op: 'carve', k: 0.035, detail: true })),
    );
    return out;
  }
  // Loose hair falls to both sides of a parting that runs from the forehead to the crown.
  const long = style === 2;
  /** Path of the hair on side `s`, from the front (t = 0) to the back (t = 1), `out` from the head. */
  const fall = (s: number, t: number, out: number): Vec3[] => {
    const root = cap(0.32 + 0.3 * t, 0.33 + 0.6 * t), end = cap(s * (1.12 + 1.95 * t), long ? 0.02 : -0.02 - 0.3 * Math.min(1, t * 1.6), long ? 1.07 : 1.01);
    const path = over(root, end, 1.035 + out);
    if (!long) return path;
    const [x, , z] = end, k = 1 + 1.2 * out, front = Math.max(0, 0.05 - 0.2 * t);
    return [...path, [x * 1.12 * k, -0.14, z * k - front], [x * 1.13 * k, -0.58, z * k - front], [x * (1.05 + out), -0.9 + 0.04 * Math.sin(t * 9), z * (0.98 + out) - front]];
  };
  // One mass with a few soft waves, then thin uneven grooves that say which way it is combed.
  const n = long ? 9 : 7;
  out.push(...both((s) => Array.from({ length: n }, (_, i) =>
    chain(fall(s, i / (n - 1), 0), long ? [0.06, 0.09, 0.1, 0.12, 0.14, 0.15, 0.15, 0.12] : [0.06, 0.085, 0.1, 0.095, 0.05], { ...o, k: 0.12, fine: 5 }))));
  out.push(...both((s) => Array.from({ length: 9 }, (_, i) => {
    const t = (i + 0.6 + 0.25 * Math.sin(i * 5 + s)) / 9.2, path = fall(s, t, 0.17);
    // Every third one starts lower: hair does not part at the same height.
    const from = i % 3 === 1 ? 2 : 1, w = path.slice(from).map((_, j, all) => (j === 0 || j === all.length - 1 ? 0.003 : 0.02));
    return chain(path.slice(from), w, { op: 'carve', k: 0.07, detail: true });
  })));
  out.push(chain(over(cap(0.32, 0.5), cap(0.5, 0.97), 1.09), [0.004, 0.014, 0.016, 0.014, 0.004], { op: 'carve', k: 0.07, detail: true })); // parting
  if (long) out.push(limb([0, 0.1, -0.42], [0, -0.52, -0.42], 0.62 * W, 0.55 * W, { ...o, k: 0.08 })); // fills the back
  else out.push(...both((s) => [limb([s * 0.625 * W, 0.2, 0.1], [s * 0.61 * W, -0.04, 0.07], 0.05, 0.02, { ...o, k: 0.03 })]), blob([0, -0.02, -0.5], [0.5 * W, 0.4, 0.4], { ...o, k: 0.08 })); // sideburns and nape
  return out;
}

/** Eyeballs as exact spheres around the line of sight: the sculpting grid is too coarse for a round iris. */
function eyeballs(p: HeadParams): THREE.BufferGeometry[] {
  const r = EYE_R * p.eyeSize;
  // Angle from the line of sight where each colour starts and ends.
  // The thin blended ones give contour mode a change of tint to draw.
  const rings: [from: number, to: number, tint: Vec3, end?: Vec3][] = [[0, 0.14, PUPIL], [0.14, 0.2, PUPIL, IRIS], [0.2, 0.41, IRIS], [0.41, 0.43, PUPIL], [0.43, 0.51, PUPIL, WHITE], [0.51, 1.6, WHITE]];
  return both((s) => rings.map(([from, to, tint, end = tint]) => {
    const rows = to > 1 ? 10 : 2;
    const g = new THREE.SphereGeometry(r, 32, rows, 0, Math.PI * 2, from, to - from);
    g.rotateX(Math.PI / 2);
    g.rotateY(s * 0.03);
    g.translate(...eyeCenter(p, s));
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, (_, i) => tint.map((v, a) => v + ((end[a] - v) * Math.floor(i / 33)) / rows)).flat(), 3));
    return g;
  }));
}

/** RF-34: offset added on top of deform() for one expression at full weight (head space, same frame). */
function expressionOffset(kind: (typeof EXPRESSIONS)[number], [x, y]: Vec3, uz: number): Vec3 {
  const front = smooth(0.1, 0.8, uz);
  const sx = Math.sign(x) || 1;
  const ax = Math.abs(x);
  if (kind === 'smile') {
    const corner = g(ax - 0.2, 0.08) * g(y + 0.54, 0.08) * front; // mouth corners: up, out, back
    const cheek = g(ax - 0.45, 0.15) * g(y + 0.1, 0.15) * front;
    const squint = g(ax - 0.3, 0.1) * g(y - 0.02, 0.05) * front; // lower lid rises
    return [sx * 0.04 * corner, 0.1 * corner + 0.04 * cheek + 0.03 * squint, -0.03 * corner];
  }
  if (kind === 'anger') {
    const brow = g(ax - 0.15, 0.1) * g(y - 0.22, 0.07) * front; // inner brows: down and in
    const nostril = g(ax - 0.1, 0.05) * g(y + 0.27, 0.05) * front; // flare
    const lips = g(x, 0.2) * g(y + 0.54, 0.08) * front; // press
    return [sx * (-0.03 * brow + 0.03 * nostril), -0.08 * brow, -0.03 * lips];
  }
  const brow = g(y - 0.22, 0.07) * g(ax - 0.25, 0.2) * front; // brows up
  const lid = g(ax - 0.3, 0.1) * g(y - 0.05, 0.04) * front; // eyes wider
  const jaw = smooth(-0.45, -0.95, y) * smooth(-0.8, 0.2, uz); // jaw drops, mouth opens
  return [0, 0.06 * brow + 0.03 * lid - 0.15 * jaw, 0.02 * jaw];
}

// Neck + bust proportions, in head units (head ~2 tall).
const NECK_LEN = 0.6;
const TORSO_H = 1.1;

/** Height the head is raised by when the neck and/or torso are enabled. */
export const headLift = (p: HeadParams) => (p.torso ? TORSO_H : 0) + (p.neck ? NECK_LEN : 0);

/** The chin, not the hair, rests on the neck. */
function chinY(prims: Prim[]): number {
  const skin = prims.filter((q) => q.tint !== HAIR);
  let y = -1.2;
  while (y < 0 && distanceTo(skin, [0, y, 0.5]) > 0) y += 0.005;
  return y;
}

function build(p: HeadParams) {
  const all = headPrims(p), d = Math.round(p.detail);
  // First stage of a drawing: the cranial ball and the wedge of the face.
  const prims = p.volumes ? [blob([0, 0.16, -0.1], [0.68 * p.skullWidth, 0.8, 0.8]), blob([0, -0.36, 0.3], [0.44 * p.jaw, 0.57, 0.44], { k: 0 })] : all;
  // Planes: the main masses with big flat facets.
  let geo = p.faceted ? sculptGeometry(prims.filter((q) => !q.detail || q.k >= 0.03 && q.tint !== HAIR).map((q) => ({ ...q, tint: undefined })), 0.15 - 0.012 * d, true) : sculptGeometry(prims, 0.029 - 0.004 * d);
  const skin = geo.getAttribute('position').count;
  if (!p.faceted && !p.volumes) geo = mergeGeometries([geo, ...eyeballs(p)]);
  const a = geo.getAttribute('position') as THREE.BufferAttribute;
  const targets = EXPRESSIONS.map(() => new Float32Array(a.count * 3));
  // Only the skin moves: eyeballs keep round under the lids.
  for (let i = 0; i < skin; i++) {
    const v: Vec3 = [a.getX(i), a.getY(i), a.getZ(i)];
    EXPRESSIONS.forEach((k, j) => targets[j].set(expressionOffset(k, v, facing(v[0], v[2])), i * 3));
  }
  const dy = headLift(p) - chinY(all);
  geo.translate(0, dy, 0);
  geo.morphAttributes.position = targets.map((t) => new THREE.BufferAttribute(t, 3));
  geo.morphTargetsRelative = true;
  return geo;
}

export const buildHeadGeometry = (p: HeadParams): THREE.BufferGeometry => build(p);

/** RF-35: neck + shoulders under the head (same frame, cut flat at y = 0); null when neither is enabled. */
export function buildBustGeometry(p: HeadParams): THREE.BufferGeometry | null {
  if (!p.neck && !p.torso) return null;
  const top = headLift(p) + 0.95; // head centre
  const pit: Vec3 = [0, top - 1.5, 0.12]; // between the collarbones
  const prims: Prim[] = [
    limb([0, top - 0.3, -0.2], [0, Math.min(-0.3, top - 1.7), -0.27], 0.33, 0.4),
    blob([0, top - 0.76, 0.12], [0.24, 0.15, 0.3], { k: 0.12 }), // under the jaw: closes the gap with the head
    blob([0, top - 1.03, 0.09], [0.07, 0.1, 0.08], { k: 0.1 }),
    ...both((s) => [limb([s * 0.4, top - 0.3, -0.12], [s * 0.07, pit[1] + 0.03, pit[2]], 0.12, 0.05, { k: 0.14 })]),
  ];
  if (p.torso)
    prims.push(
      blob([0, 0.05, -0.2], [1.12, 0.98, 0.5], { k: 0.2 }),
      ...both((s) => [
        limb([s * 0.16, top - 1.08, -0.34], [s * 1.05, 0.74, -0.26], 0.17, 0.16, { k: 0.34 }), // slope from neck to shoulder
        blob([s * 1.16, 0.5, -0.22], [0.29, 0.4, 0.3], { rot: [0, 0, s * 0.2], k: 0.18 }),
        limb([s * 1.22, 0.4, -0.22], [s * 1.26, -0.4, -0.22], 0.25, 0.23, { k: 0.12 }),
        chain([[s * 0.1, pit[1] - 0.05, pit[2]], [s * 0.5, 0.95, 0.05], [s * 1.0, 0.84, -0.16]], [0.04, 0.045, 0.04], { k: 0.16 }), // collarbone
        blob([s * 0.44, 0.36, 0.1], [0.46, 0.4, 0.17], { rot: [-0.25, s * 0.3, 0], k: 0.2 }), // chest
        limb([s * 1.0, -0.1, 0.1], [s * 0.9, 0.42, 0.14], 0.012, 0.012, { op: 'carve', k: 0.1 }), // armpit fold
      ]),
      limb([0, 0.75, 0.32], [0, 0, 0.38], 0.01, 0.01, { op: 'carve', k: 0.14 }),
    );
  const geo = sculptGeometry([...prims, FLOOR_CUT], 0.04);
  geo.computeBoundingBox();
  return geo;
}

/** RF-33: Loomis construction polylines in head space (same frame as the geometry). */
export function loomisGuides(p: HeadParams) {
  const prims = headPrims(p).filter((q) => q.tint !== HAIR);
  const dy = headLift(p) - chinY(prims);
  const N = 32;
  /** Walks in from outside along a direction from the head's axis at height y until it meets the skin. */
  const skin = (y: number, dir: Vec3): Vec3 => {
    let r = 1.4;
    for (let i = 0; i < 40; i++) {
      const d = distanceTo(prims, [dir[0] * r, y + dir[1] * r, dir[2] * r]);
      if (d < 0.004) break;
      r -= d * 0.8;
      if (r < 0.02) break;
    }
    r += 0.012;
    return [dir[0] * r, y + dir[1] * r + dy, dir[2] * r];
  };
  const arc = (f: (t: number) => Vec3) => Array.from({ length: N + 1 }, (_, i) => f(i / N));
  const parallel = (y: number) => arc((t) => skin(y, [Math.sin((t - 0.5) * Math.PI), 0, Math.cos((t - 0.5) * Math.PI)]));
  const R = 0.8; // cranial ball
  return {
    circle: arc((t) => [0, dy + 0.16 + R * Math.sin(t * 2 * Math.PI), R * Math.cos(t * 2 * Math.PI) - 0.1] as Vec3),
    midline: arc((t) => skin(0, [0, Math.sin((t - 0.55) * 0.95 * Math.PI), Math.cos((t - 0.55) * 0.95 * Math.PI)])),
    browLine: parallel(0.18),
    eyeLine: parallel(0),
    noseLine: parallel(-0.34),
    chinLine: parallel(-0.8),
  };
}
