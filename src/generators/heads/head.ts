import * as THREE from 'three';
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

const LIP: Vec3 = [0.86, 0.58, 0.56], HAIR: Vec3 = [0.26, 0.19, 0.15], WHITE: Vec3 = [1.1, 1.22, 1.3], IRIS: Vec3 = [0.16, 0.13, 0.11];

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
      limb([s * 0.42 * W, -0.12, 0.02], [s * 0.37 * J, -0.4, 0.06], 0.12, 0.12, { k: 0.14 }),
      limb([s * 0.31, -0.13, 0.53], [s * 0.47 * W, -0.06, 0.2], 0.1 + 0.05 * (cb - 1), 0.07, { k: 0.16 }), // cheekbone
      blob([s * 0.68 * W, 0.2, 0.36], [0.1, 0.2, 0.2], { op: 'carve', k: 0.14, detail: true }), // temple
      blob([s * 0.27 * W, -0.38, 0.34], [0.2, 0.32, 0.27], { k: 0.16 }), // cheek
      limb([s * 0.09, 0.15, 0.665], [s * 0.4, 0.17, 0.5], 0.062, 0.055, { k: 0.1 }), // brow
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
      const c: Vec3 = [s * ex, 0.0, 0.535], r = 0.128 * e;
      const lid = (n: Vec3, o: number, t: number) => blob(c, [r + t, r + t, r + t], { k: 0.016, detail: true, clip: { n, o: n[0] * c[0] + n[1] * c[1] + n[2] * c[2] + o } });
      return [
        blob(c, [r, r, r], { k: 0.004, detail: true, tint: WHITE }),
        blob([c[0] + s * 0.004, c[1] - 0.004, c[2] + r], [0.056 * e, 0.056 * e, 0.034], { op: 'paint', detail: true, tint: IRIS }),
        blob([c[0] + s * 0.004, c[1] - 0.004, c[2] + r + 0.004], [0.022 * e, 0.022 * e, 0.014], { op: 'carve', k: 0.004, detail: true }), // pupil
        lid([s * 0.1, -1, -0.1], -0.062 * e, 0.024), // upper
        lid([-s * 0.05, 1, -0.1], -0.062 * e, 0.016), // lower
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
    ...both((s) => [chain([front(s * 0.13 * nw + s * 0.02, -0.32, 0.012), front(s * 0.215, -0.42, 0.014), front(s * 0.255, -0.52, 0.02)], [0.016, 0.018, 0.014], { op: 'carve', k: 0.05, detail: true })]), // smile fold
    chain([front(-0.2, -0.532, -0.012), front(-0.1, -0.5, -0.008), front(-0.035, -0.484, 0.006), front(0, -0.494, 0.002), front(0.035, -0.484, 0.006), front(0.1, -0.5, -0.008), front(0.2, -0.532, -0.012)], [0.012, 0.03, 0.036, 0.036, 0.036, 0.03, 0.012].map((r) => r * lip), { k: 0.014, detail: true, tint: LIP }),
    chain([front(-0.18, -0.543, -0.014), front(-0.08, -0.574, -0.002), front(0.08, -0.574, -0.002), front(0.18, -0.543, -0.014)], [0.014, 0.043, 0.043, 0.014].map((r) => r * lip), { k: 0.014, detail: true, tint: LIP }),
  );
  prims.push(
    chain([-0.21, -0.1, 0, 0.1, 0.21].map((x) => front(x, -0.531 - Math.abs(x) * 0.02 + (x === 0 ? -0.004 : 0), 0.006)), [0.011, 0.013, 0.013, 0.013, 0.011], { op: 'carve', k: 0.016, detail: true }),
    ...both((s) => [chain([front(s * (ex - 0.11), 0.085, 0.01), front(s * ex, 0.02 + 0.105 * e, 0.01), front(s * (ex + 0.12), 0.075, 0.01)], [0.012, 0.015, 0.012], { op: 'carve', k: 0.03, detail: true })]), // fold over the lid
    ...both((s) => [chain([front(s * 0.1, 0.165, 0.004), front(s * 0.2, 0.2, 0.008), front(s * 0.31, 0.212, 0.006), front(s * 0.42, 0.165, 0.002)], [0.022, 0.028, 0.022, 0.01], { k: 0.006, detail: true, tint: HAIR })]),
  );
  return [...prims, ...hairPrims(Math.round(p.hair), W)];
}

/** Hair as big masses with a few combed grooves: large shapes read better than many strands. */
function hairPrims(style: number, W: number): Prim[] {
  if (style < 1) return [];
  const o = { detail: true, tint: HAIR };
  const hairline = { n: [0, -0.66, 0.75] as Vec3, o: 0.1 };
  const out: Prim[] = [blob([0, 0.35, -0.14], [0.695 * W, 0.68, 0.83], { ...o, k: 0.012, clip: hairline })];
  const groove = (pts: Vec3[], r = 0.02) => chain(pts, pts.map(() => r), { op: 'carve', k: 0.05, detail: true });
  /** Point on the hair cap: `a` around the head (0 = front), `h` up from the ear line (1 = crown). */
  const cap = (a: number, h: number, lift = 1): Vec3 => {
    const c = Math.cos((h * Math.PI) / 2) * lift, t = Math.sin((h * Math.PI) / 2) * lift;
    return [Math.sin(a) * c * 0.695 * W, 0.35 + t * 0.68, -0.14 + Math.cos(a) * c * 0.83];
  };
  if (style !== 3) {
    // Fringe: overlapping locks sweeping from a side parting.
    const part = cap(0.3, 0.78, 0.98);
    for (let i = 0; i < 4; i++) out.push(chain([part, cap(-0.05 - i * 0.28, 0.66 - i * 0.04, 1.04), cap(-0.5 - i * 0.26, 0.4 - i * 0.05, 1.03), cap(-0.95 - i * 0.18, 0.16 - i * 0.05, 0.99)], [0.05, 0.085, 0.075, 0.02], { ...o, k: 0.02 }));
    for (let i = 0; i < 3; i++) out.push(chain([part, cap(0.62 + i * 0.22, 0.6, 1.03), cap(0.85 + i * 0.24, 0.32, 1.02), cap(1.0 + i * 0.25, 0.08 - i * 0.03, 0.98)], [0.05, 0.075, 0.065, 0.02], { ...o, k: 0.02 }));
  }
  for (let i = 0; i < 9; i++) {
    // Combed back over the crown (bun) or falling from it.
    const a = 1.25 + i * 0.475;
    out.push(groove(style === 3 ? [0, 0.33, 0.66, 1].map((t) => { const u = -1.3 + i * 0.325; return cap(u * (1 + t * t * 0.9), 0.52 - 0.07 * Math.abs(i - 4) + (t - t * t * 0.55) * 0.75, 1.02); }) : [cap(a, 0.8, 1.02), cap(a, 0.6, 1.02), cap(a, 0.4, 1.02), cap(a, 0.2, 1.02), cap(a, 0.02, 1.02)]));
  }
  if (style === 1) out.push(...both((s) => [blob([s * 0.6 * W, 0.12, 0.05], [0.06, 0.22, 0.12], { ...o, k: 0.03 })]), blob([0, -0.05, -0.5], [0.52 * W, 0.42, 0.42], { ...o, k: 0.08 }));
  if (style === 2) {
    out.push(
      blob([0, -0.32, -0.48], [0.62 * W, 0.8, 0.4], { ...o, k: 0.12 }),
      ...both((s) =>
        [0, 1, 2].map((i) =>
          chain([[s * 0.5 * W, 0.6, 0.02 - i * 0.2], [s * 0.68 * W, 0.2, 0.05 - i * 0.2], [s * (0.74 - i * 0.03) * W, -0.35, 0.02 - i * 0.2], [s * (0.6 - i * 0.05) * W, -0.8, 0.1 - i * 0.2], [s * (0.62 - i * 0.05) * W, -1.05, 0.12 - i * 0.2]], [0.1, 0.13, 0.15, 0.11, 0.03], { ...o, k: 0.03 }),
        ),
      ),
    );
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = 0.86 * W - i * 0.02, z = 0.08 - i * 0.16;
        out.push(groove([[s * 0.68 * W, 0.4, z], [s * x, -0.25, z], [s * (x - 0.13), -1.0, z + 0.05]], 0.014));
      }
  }
  if (style === 3) out.push(blob([0, 0.72, -0.86], [0.28, 0.26, 0.25], { ...o, k: 0.03 }), groove([[-0.2, 0.9, -1.0], [0.05, 0.72, -1.13], [0.2, 0.52, -1.0]]));
  return out;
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
    const brow = g(ax - 0.15, 0.1) * g(y - 0.18, 0.06) * front; // inner brows: down and in
    const nostril = g(ax - 0.1, 0.05) * g(y + 0.27, 0.05) * front; // flare
    const lips = g(x, 0.2) * g(y + 0.54, 0.08) * front; // press
    return [sx * (-0.03 * brow + 0.03 * nostril), -0.06 * brow, -0.03 * lips];
  }
  const brow = g(y - 0.18, 0.07) * g(ax - 0.25, 0.2) * front; // brows up
  const lid = g(ax - 0.3, 0.1) * g(y - 0.05, 0.04) * front; // eyes wider
  const jaw = smooth(-0.45, -0.95, y) * smooth(-0.8, 0.2, uz); // jaw drops, mouth opens
  return [0, 0.06 * brow + 0.03 * lid - 0.22 * jaw, 0.02 * jaw];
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
  const geo = p.faceted ? sculptGeometry(prims.filter((q) => !q.detail || q.k >= 0.03 && q.tint !== HAIR).map((q) => ({ ...q, tint: undefined })), 0.15 - 0.012 * d, true) : sculptGeometry(prims, 0.029 - 0.004 * d);
  const a = geo.getAttribute('position') as THREE.BufferAttribute;
  const targets = EXPRESSIONS.map(() => new Float32Array(a.count * 3));
  for (let i = 0; i < a.count; i++) {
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
    limb([0, top - 0.3, -0.22], [0, Math.min(-0.3, top - 1.7), -0.3], 0.31, 0.36),
    blob([0, top - 0.98, 0.06], [0.075, 0.11, 0.09], { k: 0.09 }),
    ...both((s) => [limb([s * 0.3, top - 0.4, -0.16], [s * 0.06, pit[1] + 0.02, pit[2]], 0.07, 0.05, { k: 0.12 })]),
  ];
  if (p.torso)
    prims.push(
      blob([0, -0.1, -0.2], [1.0, 0.82, 0.5], { k: 0.2 }),
      ...both((s) => [
        limb([s * 0.12, top - 1.0, -0.36], [s * 0.9, 0.5, -0.26], 0.15, 0.2, { k: 0.3 }),
        blob([s * 1.02, 0.36, -0.22], [0.27, 0.36, 0.29], { k: 0.14 }),
        limb([s * 0.08, pit[1] - 0.02, pit[2] + 0.02], [s * 0.86, 0.56, -0.1], 0.03, 0.03, { k: 0.16 }),
        limb([s * 0.78, -0.1, 0.12], [s * 0.72, 0.25, 0.14], 0.02, 0.02, { op: 'carve', k: 0.1 }),
      ]),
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
