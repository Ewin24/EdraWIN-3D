import type { Vec3 } from '../../state/scene';
import { mulberry32, range } from '../core/prng';
import { blob, both, chain, limb, type Bone, type Prim, type Sculpture } from './sculpt';

const DARK: Vec3 = [0.16, 0.14, 0.14];
const SOFT: Vec3 = [0.55, 0.48, 0.46];

/** Proportions of a four-legged animal, relative to a height of 1 at the withers. Forward is +z. */
type Quad = {
  length: number; // shoulder to hip
  chest: [half: number, depth: number];
  waist: number; // belly size against the chest
  leg: number; // lower leg radius
  thigh: number;
  neck: { len: number; angle: number; r0: number; r1: number }; // angle above the horizon
  skull: number;
  muzzle: { len: number; drop: number; r0: number; r1: number };
  ear: { len: number; w: number; out: number; back: number };
  hoof: boolean;
  tail: Vec3[]; // offsets from the rump, scaled by the tail parameter
  tailR: [number, number];
  mane?: boolean;
};

const QUADS: Record<'dog' | 'cat' | 'horse', Quad> = {
  dog: {
    length: 0.92, chest: [0.155, 0.25], waist: 0.7, leg: 0.04, thigh: 0.13,
    neck: { len: 0.32, angle: 0.95, r0: 0.145, r1: 0.11 }, skull: 0.142,
    muzzle: { len: 0.18, drop: 0.28, r0: 0.085, r1: 0.06 }, ear: { len: 0.17, w: 0.055, out: 0.35, back: 0.15 }, hoof: false,
    tail: [[0, 0.02, -0.14], [0, 0.12, -0.27], [0, 0.29, -0.33], [0, 0.44, -0.27]], tailR: [0.045, 0.018],
  },
  cat: {
    length: 0.98, chest: [0.135, 0.21], waist: 0.88, leg: 0.045, thigh: 0.14,
    neck: { len: 0.2, angle: 0.8, r0: 0.13, r1: 0.105 }, skull: 0.155,
    muzzle: { len: 0.085, drop: 0.35, r0: 0.075, r1: 0.05 }, ear: { len: 0.13, w: 0.06, out: 0.4, back: 0 }, hoof: false,
    tail: [[0, 0, -0.16], [0, 0.1, -0.34], [0, 0.34, -0.42], [0, 0.58, -0.36], [0, 0.72, -0.44]], tailR: [0.04, 0.026],
  },
  horse: {
    length: 0.86, chest: [0.155, 0.235], waist: 0.92, leg: 0.03, thigh: 0.135,
    neck: { len: 0.52, angle: 0.95, r0: 0.17, r1: 0.085 }, skull: 0.1,
    muzzle: { len: 0.29, drop: 0.95, r0: 0.075, r1: 0.05 }, ear: { len: 0.095, w: 0.028, out: 0.15, back: -0.05 }, hoof: true,
    tail: [[0, -0.02, -0.08], [0, -0.16, -0.15], [0, -0.4, -0.16], [0, -0.6, -0.13]], tailR: [0.04, 0.045], mane: true,
  },
};

function quadruped(q: Quad, p: AnimalParams): Sculpture {
  const rng = mulberry32(p.seed), prims: Prim[] = [], bones: Bone[] = [];
  const L = q.length, [w0, D] = q.chest, w = w0 * p.bulk, lr = q.leg * (0.8 + 0.2 * p.bulk);
  const zf = L / 2, zb = -L / 2;
  const withers: Vec3 = [0, 0.95, zf - 0.08], rump: Vec3 = [0, 0.94, zb];
  bones.push([withers, rump]);
  prims.push(
    blob([0, 1 - D * 1.02, zf - 0.17], [w, D, 0.32]), // rib cage
    blob([0, 1 - D * 0.92, -0.06], [w * 0.93 * q.waist ** 0.4, D * 0.92 * q.waist, 0.36], { k: 0.12 }), // belly
    blob([0, 1 - D * 0.88, zb + 0.1], [w * 0.92, D * 0.82, 0.23], { k: 0.1 }), // pelvis
    limb([0, 0.95, zf - 0.12], [0, 0.92, zb + 0.08], 0.055, 0.06, { k: 0.1 }), // back
  );

  // A calm walk: each leg is a little ahead of or behind its pair.
  prims.push(...both((s) => {
    const f = s * 0.07 + range(rng, -0.015, 0.015), h = -s * 0.08 + range(rng, -0.015, 0.015);
    const x = w * 0.68;
    const blade: Vec3 = [s * w * 0.55, 0.9, zf - 0.14], point: Vec3 = [s * x, 1 - D * 1.35, zf + 0.04], elbow: Vec3 = [s * x, 0.53, zf - 0.13];
    const wrist: Vec3 = [s * x * 0.95, 0.28, zf - 0.1 + f], fet: Vec3 = [s * x * 0.93, 0.085, zf - 0.12 + f * 1.4];
    const hip: Vec3 = [s * w * 0.6, 0.84, zb + 0.07], knee: Vec3 = [s * x * 1.02, 0.54, zb + 0.17 + h * 0.5], hock: Vec3 = [s * x * 0.92, 0.3, zb - 0.09 + h], hfet: Vec3 = [s * x * 0.9, 0.085, zb - 0.03 + h * 1.3];
    bones.push([withers, blade], [blade, point], [point, elbow], [elbow, wrist], [wrist, fet], [rump, hip], [hip, knee], [knee, hock], [hock, hfet]);
    const foot = (c: Vec3): Prim[] => q.hoof
      ? [limb(c, [c[0], 0.045, c[2] + 0.035], lr * 1.25, lr * 1.2, { k: 0.02 }), limb([c[0], 0.05, c[2] + 0.035], [c[0], 0.012, c[2] + 0.05], lr * 1.35, lr * 1.75, { k: 0.008, tint: DARK, clip: { n: [0, -1, 0], o: 0 } })]
      : [
          blob([c[0], 0.045, c[2] + 0.04], [lr * 1.35, 0.045, lr * 1.9], { k: 0.03 }),
          ...[-0.75, 0, 0.75].map((t) => blob([c[0] + t * lr, 0.034, c[2] + 0.04 + lr * (1.75 - Math.abs(t) * 0.5)], [lr * 0.46, 0.034, lr * 0.62], { k: 0.01, detail: true })),
        ];
    return [
      limb(blade, point, w * 0.42, w * 0.46, { k: 0.08 }),
      limb(point, elbow, w * 0.46, w * 0.32, { k: 0.06 }),
      limb(elbow, wrist, lr * 1.65, lr * 1.05, { k: 0.05 }),
      blob(wrist, [lr * 1.2, lr * 1.35, lr * 1.25], { k: 0.02, detail: true }),
      limb(wrist, fet, lr, lr * 0.95, { k: 0.02 }),
      ...foot(fet),
      limb(hip, knee, q.thigh * p.bulk, q.thigh * 0.55, { k: 0.08 }),
      blob([s * w * 0.72, 0.7, zb + 0.06], [q.thigh * 0.62 * p.bulk, 0.2, q.thigh * 1.1], { rot: [0.25, 0, 0], k: 0.06, detail: true }),
      limb(knee, hock, q.thigh * 0.55, lr * 1.15, { k: 0.04 }),
      blob([hock[0], hock[1] + 0.012, hock[2] - 0.012], [lr * 1.1, lr * 1.5, lr * 1.3], { k: 0.02, detail: true }),
      limb(hock, hfet, lr * 1.1, lr, { k: 0.02 }),
      ...foot(hfet),
    ];
  }));

  // Neck and head.
  const len = q.neck.len * p.neck, ca = Math.cos(q.neck.angle), sa = Math.sin(q.neck.angle);
  const base: Vec3 = [0, 1 - D * 0.62, zf + 0.0], poll: Vec3 = [0, base[1] + sa * (len + 0.1), base[2] + ca * (len + 0.1)];
  const R = q.skull, skull: Vec3 = [0, poll[1] + R * 0.35, poll[2] + R * 0.55];
  bones.push([withers, poll], [poll, skull]);
  prims.push(
    limb(base, poll, q.neck.r0 * (0.75 + 0.25 * p.bulk), q.neck.r1, { k: 0.12 }),
    limb([0, 0.93, zf - 0.12], [0, poll[1] + 0.01, poll[2] - 0.02], 0.07, q.neck.r1 * 0.7, { k: 0.1 }), // crest
  );
  const dir: Vec3 = [0, -Math.sin(q.muzzle.drop), Math.cos(q.muzzle.drop)], up: Vec3 = [0, dir[2], -dir[1]];
  /** Head frame: x sideways, u up, f forward along the muzzle, measured from the skull centre. */
  const H = (x: number, u: number, f: number): Vec3 => [x, skull[1] + up[1] * u + dir[1] * f, skull[2] + up[2] * u + dir[2] * f];
  const hr: Vec3 = [q.muzzle.drop, 0, 0];
  const ml = q.muzzle.len, tip = R * 0.65 + ml, [m0, m1] = [q.muzzle.r0, q.muzzle.r1];
  bones.push([skull, H(0, -R * 0.15, tip)]);
  prims.push(
    blob(skull, [R * 0.88, R * 0.92, R * 1.08], { rot: hr, k: 0.05 }),
    limb(H(0, -R * 0.15, R * 0.45), H(0, -R * 0.25, tip), m0, m1, { k: 0.05 }),
    limb(H(0, -R * 0.55, R * 0.2), H(0, -R * 0.25 - m1 * 0.62, tip - m1 * 0.5), m0 * 0.62, m1 * 0.55, { k: 0.03 }), // lower jaw
    blob(H(0, -R * 0.25 + m1 * 0.45, tip + m1 * 0.62), [m1 * (q.hoof ? 0.3 : 0.52), m1 * 0.38, m1 * 0.4], { rot: hr, k: 0.012, detail: true, tint: q.hoof ? SOFT : DARK }), // nose
    limb(H(-m1 * 1.2, -R * 0.25 - m1 * 0.42, tip - m1 * 0.3), H(m1 * 1.2, -R * 0.25 - m1 * 0.42, tip - m1 * 0.3), 0.004, 0.004, { op: 'carve', k: 0.012, detail: true }),
    ...both((s) => [
      blob(H(s * R * 0.5, -R * 0.32, R * 0.15), [R * 0.42, R * 0.5, R * 0.6], { rot: hr, k: 0.04, detail: true }), // cheek
      limb(H(s * R * 0.3, R * 0.42, R * 0.7), H(s * R * 0.72, R * 0.3, R * 0.42), R * 0.17, R * 0.17, { k: 0.03, detail: true }), // brow
      blob(H(s * R * 0.58, R * 0.14, R * 0.72), [R * 0.24, R * 0.2, R * 0.22], { rot: hr, op: 'carve', k: 0.02, detail: true }),
      blob(H(s * R * 0.55, R * 0.14, R * 0.68), [R * 0.17, R * 0.17, R * 0.17], { k: 0.004, detail: true, tint: DARK }), // eye
      limb(H(s * m1 * 0.9, -R * 0.25 - m1 * 0.4, tip - m1 * 0.2), H(s * m0 * 0.98, -R * 0.42, R * 0.85), 0.005, 0.004, { op: 'carve', k: 0.012, detail: true }), // mouth
      ...ear(s),
    ]),
  );
  function ear(s: number): Prim[] {
    const e = q.ear, a: Vec3 = [s * R * 0.5, skull[1] + R * 0.62, skull[2] - R * 0.15];
    const b: Vec3 = [a[0] + s * e.len * Math.sin(e.out), a[1] + e.len * Math.cos(e.out), a[2] - e.len * e.back];
    const c: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const rot: Vec3 = [-e.back, 0, -s * e.out];
    return [
      limb(a, [a[0] + (b[0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * 0.45, a[2] + (b[2] - a[2]) * 0.45], e.w, e.w * 0.72, { k: 0.025 }),
      limb(c, b, e.w * 0.68, 0.008, { k: 0.02 }),
      blob([c[0], c[1], c[2] + e.w * 0.85], [e.w * 0.62, e.len * 0.5, e.w * 0.72], { rot, op: 'carve', k: 0.012, detail: true }),
    ];
  }

  if (p.tail > 0.05) {
    const r0: Vec3 = [0, 0.9, zb - 0.06];
    const pts = [r0, ...q.tail.map((t): Vec3 => [t[0], r0[1] + t[1] * p.tail, r0[2] + t[2] * p.tail])];
    const radii = pts.map((_, i) => q.tailR[0] + ((q.tailR[1] - q.tailR[0]) * i) / (pts.length - 1));
    prims.push(chain(pts, radii, { k: 0.04, tint: q.mane ? SOFT : undefined }));
    if (q.mane) prims.push(limb(pts[2], pts[4], 0.05, 0.03, { k: 0.04, tint: SOFT }));
    pts.slice(1).forEach((e, i) => bones.push([pts[i], e]));
  }
  if (q.mane) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8, y = 0.98 + (poll[1] + 0.05 - 0.98) * t, z = zf - 0.12 + (poll[2] - 0.075 - zf + 0.12) * t;
      for (const s of [-1, 1]) prims.push(limb([0, y + 0.02, z], [s * (0.085 + 0.012 * (i % 2)), y - 0.13, z + 0.03], 0.032, 0.014, { k: 0.012, detail: true, tint: SOFT }));
    }
    prims.push(limb(H(0, R * 0.95, 0), H(0.01, R * 0.72, R * 1.1), 0.028, 0.012, { k: 0.015, detail: true, tint: SOFT }));
  }
  return { prims, bones };
}

/** Perched song bird with folded wings. */
function bird(p: AnimalParams): Sculpture {
  const b = p.bulk, rng = mulberry32(p.seed), beak = range(rng, 0.12, 0.2);
  const lift = 0.1 * p.neck;
  const head: Vec3 = [0, 1.02 + lift, 0.3 + lift * 0.3], chest: Vec3 = [0, 0.72, 0.12], hip: Vec3 = [0, 0.6, -0.12];
  const tl = 0.32 + 0.24 * p.tail, tail: Vec3 = [0, 0.6 - tl * 0.38, -0.32 - tl];
  const prims: Prim[] = [
    blob(chest, [0.2 * b, 0.23 * b, 0.27], { rot: [-0.55, 0, 0] }),
    blob([0, 0.62, -0.1], [0.17 * b, 0.17 * b, 0.32], { rot: [-0.3, 0, 0], k: 0.12 }),
    limb([0, 0.84, 0.18], head, 0.15, 0.13, { k: 0.1 }),
    blob(head, [0.145, 0.14, 0.16], { k: 0.05 }),
    limb([0, head[1] - 0.012, head[2] + 0.12], [0, head[1] - 0.035, head[2] + 0.13 + beak], 0.05, 0.006, { k: 0.012, tint: SOFT }),
    limb([-0.05, head[1] - 0.026, head[2] + 0.17], [0.05, head[1] - 0.026, head[2] + 0.17], 0.003, 0.003, { op: 'carve', k: 0.006, detail: true }),
  ];
  // Tail: a fan of flat feathers.
  for (const t of [-1, -0.5, 0, 0.5, 1])
    prims.push(blob([t * 0.05, (hip[1] + tail[1]) / 2 - Math.abs(t) * 0.006, (hip[2] + tail[2]) / 2 - 0.1], [0.036, 0.012, tl * 0.62], { rot: [-0.36, t * 0.1, 0], k: 0.006, detail: t % 1 !== 0 }));
  const bones: Bone[] = [[tail, hip], [hip, chest], [chest, head], [head, [0, head[1] - 0.03, head[2] + 0.13 + beak]]];
  prims.push(...both((s) => {
    const x = 0.185 * b, shoulder: Vec3 = [s * x * 0.85, 0.84, 0.16];
    const wing = (y: number, z: number, rx: number, ry: number, rz: number, a: number, detail: boolean, out: number) =>
      blob([s * (x + out), y, z], [rx, ry, rz], { rot: [a, s * 0.12, s * 0.18], k: 0.008, detail });
    const kneeP: Vec3 = [s * 0.08, 0.45, -0.02], ankle: Vec3 = [s * 0.085, 0.24, -0.08], foot: Vec3 = [s * 0.09, 0.025, 0.0];
    bones.push([chest, shoulder], [shoulder, [s * x, 0.6, -0.42]], [hip, kneeP], [kneeP, ankle], [ankle, foot]);
    return [
      wing(0.69, -0.04, 0.045, 0.15, 0.3, -0.5, false, -0.012),
      wing(0.6, -0.17, 0.03, 0.08, 0.34, -0.45, true, -0.004),
      wing(0.53, -0.29, 0.022, 0.045, 0.32, -0.42, true, -0.03),
      wing(0.75, 0.05, 0.034, 0.095, 0.17, -0.6, true, 0.012),
      blob([s * 0.108, head[1] + 0.028, head[2] + 0.075], [0.03, 0.03, 0.03], { k: 0.003, detail: true, tint: DARK }),
      limb([s * 0.08, 0.56, -0.05], kneeP, 0.085, 0.045, { k: 0.05 }),
      limb(kneeP, ankle, 0.035, 0.018, { k: 0.02, tint: SOFT }),
      limb(ankle, foot, 0.017, 0.017, { k: 0.01, tint: SOFT }),
      ...[-0.5, 0, 0.5].map((a) => limb(foot, [foot[0] + Math.sin(a) * 0.13, 0.014, foot[2] + Math.cos(a) * 0.13], 0.017, 0.01, { k: 0.008, tint: SOFT })),
      limb(foot, [foot[0], 0.014, foot[2] - 0.09], 0.016, 0.01, { k: 0.008, tint: SOFT }),
    ];
  }));
  return { prims, bones };
}

function fish(p: AnimalParams): Sculpture {
  const b = p.bulk, y = 0.55, tl = 0.16 + 0.14 * p.tail;
  const fin = { k: 0.02, tint: [0.8, 0.8, 0.85] as Vec3 };
  const prims: Prim[] = [
    blob([0, y, 0.12], [0.13 * b, 0.25 * b, 0.42]),
    blob([0, y, -0.25], [0.085 * b, 0.16 * b, 0.4], { k: 0.12 }),
    limb([0, y - 0.01, 0.3], [0, y - 0.03, 0.55], 0.12 * b, 0.055, { k: 0.08 }), // head
    limb([0, y, -0.5], [0, y, -0.66], 0.055, 0.04, { k: 0.06 }),
    blob([0, y + tl * 0.62, -0.74 - tl * 0.35], [0.016, tl * 0.85, 0.085], { ...fin, rot: [-0.65, 0, 0] }),
    blob([0, y - tl * 0.62, -0.74 - tl * 0.35], [0.016, tl * 0.85, 0.085], { ...fin, rot: [0.65, 0, 0] }),
    blob([0, y + 0.25 * b, 0.0], [0.014, 0.12, 0.25], { ...fin, rot: [0.18, 0, 0] }),
    blob([0, y - 0.2 * b, -0.24], [0.013, 0.1, 0.12], { ...fin, rot: [0.5, 0, 0] }),
    limb([-0.06, y - 0.052, 0.6], [0.06, y - 0.052, 0.6], 0.007, 0.007, { op: 'carve', k: 0.012, detail: true }),
  ];
  const ray = (oy: number, oz: number, y1: number, z1: number) => limb([0, y + oy, oz], [0, y + y1, z1], 0.021, 0.013, { k: 0.008, detail: true, tint: fin.tint });
  for (let i = 0; i < 5; i++) prims.push(ray(0.2 * b, 0.16 - i * 0.075, 0.25 * b + 0.115 - Math.abs(i - 1.5) * 0.015, 0.1 - i * 0.085));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) prims.push(ray(s * 0.02, -0.68, s * tl * (0.6 + i * 0.3), -0.8 - tl * (0.35 + i * 0.1)));
  prims.push(...both((s) => [
    blob([s * 0.098 * b, y + 0.045, 0.41], [0.032, 0.042, 0.042], { k: 0.006, detail: true, tint: [1.1, 1.1, 1.05] }),
    blob([s * 0.121 * b, y + 0.045, 0.415], [0.016, 0.023, 0.023], { k: 0.002, detail: true, tint: DARK }),
    // Gill cover: a curved groove.
    limb([s * 0.125 * b, y + 0.13, 0.27], [s * 0.145 * b, y - 0.01, 0.23], 0.008, 0.009, { op: 'carve', k: 0.015, detail: true }),
    limb([s * 0.145 * b, y - 0.01, 0.23], [s * 0.105 * b, y - 0.15, 0.3], 0.009, 0.007, { op: 'carve', k: 0.015, detail: true }),
    blob([s * 0.2 * b, y - 0.1, 0.09], [0.013, 0.06, 0.14], { ...fin, rot: [0.45, -s * 0.6, 0] }),
  ]));
  const bones: Bone[] = [[[0, y, -0.66], [0, y, -0.2]], [[0, y, -0.2], [0, y, 0.25]], [[0, y, 0.25], [0, y - 0.03, 0.6]], [[0, y, -0.66], [0, y + tl, -0.75 - tl * 0.6]], [[0, y, -0.66], [0, y - tl, -0.75 - tl * 0.6]]];
  return { prims, bones };
}

export const ANIMALS = ['dog', 'cat', 'horse', 'bird', 'fish'] as const;
export type Animal = (typeof ANIMALS)[number];
export type AnimalParams = { neck: number; tail: number; bulk: number; seed: number };

export function sculptAnimal(kind: Animal, p: AnimalParams): Sculpture {
  // The length sliders act gently: past these limits it stops being the same animal.
  const soft = (v: number, k: number) => 1 + (v - 1) * k;
  const q = { ...p, neck: soft(p.neck, 0.35), tail: p.tail < 0.05 ? 0 : soft(p.tail, 0.5), bulk: soft(p.bulk, 0.5) };
  if (kind === 'bird') return bird(q);
  if (kind === 'fish') return fish(q);
  return quadruped(QUADS[kind], q);
}
