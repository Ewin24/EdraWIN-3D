import { CatmullRomCurve3, Vector3 } from 'three';
import type { Vec3 } from '../../state/scene';
import { mulberry32, range } from '../core/prng';
import { blob, both, chain, limb, type Bone, type Prim, type Sculpture } from './sculpt';

const DARK: Vec3 = [0.16, 0.14, 0.14];
const SOFT: Vec3 = [0.55, 0.48, 0.46];

/** A point of the side view: height and position along the body. */
type P = [y: number, z: number];
/** Where a head part goes: x sideways, u up, f forward along the face, from the skull centre. */
type Frame = (x: number, u: number, f: number) => Vec3;

/** Side view landmarks of a four-legged animal about 1 unit high at the withers. Forward is +z. */
type Quad = {
  body: [y: number, z: number, half: number, ry: number, rz: number][]; // rib cage, belly, pelvis
  back: [from: P, to: P, r: number]; // topline: withers to croup
  front: { x: number; blade: P; point: P; elbow: P; wrist: P; fet: P; paw: number; shoulder: Vec3; arm: number; fore: [number, number]; r: number };
  hind: { x: number; hip: P; butt: P; stifle: P; hock: P; fet: P; paw: number; haunch: Vec3; thigh: [number, number]; shank: [number, number]; r: number };
  /** Two tubes, throat and crest, so the neck is deeper than it is wide. */
  neck: { from: P; poll: P; r: [number, number]; crest: [P, P, P]; crestR: [number, number, number] };
  skull: { at: [up: number, ahead: number]; drop: number; tip: number }; // from the poll; drop: face angle below the horizon
  head: (H: Frame, drop: number) => Prim[];
  tail: { pts: P[]; r: number[] }; // first point is the root, on the rump
  knob: number; // how much the joints show
  hoof?: boolean;
};

const nostril = (H: Frame, x: number, u: number, f: number, r: number): Prim => blob(H(x, u, f), [r, r, r], { op: 'carve', k: 0.008, detail: true });
const line = (pts: Vec3[], r: number): Prim => chain(pts, pts.map(() => r), { op: 'carve', k: 0.022, detail: true });
/** Dark eyeball under a lid of skin: a carved socket this small meshes ragged. */
const eye = (H: Frame, s: number, x: number, u: number, f: number, r: number, shape: Vec3 = [1, 0.85, 1], rot?: Vec3, lid = true): Prim[] => [
  blob(H(s * x, u, f), [r * shape[0], r * shape[1], r * shape[2]], { rot, k: 0.004, detail: true, tint: DARK }),
  ...(lid ? [limb(H(s * (x - r * 0.2), u + r * 0.9, f - r), H(s * (x - r * 0.2), u + r * 0.75, f + r), r * 0.55, r * 0.5, { k: 0.018, detail: true })] : []),
];
/** Triangle ear from a to b, hollow in front. */
function pointedEar(a: Vec3, b: Vec3, w: number, hollow: number): Prim[] {
  const at = (t: number, dz = 0): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + dz];
  return [
    limb(a, at(0.45), w, w * 0.72, { k: 0.02 }),
    limb(at(0.4), b, w * 0.74, 0.007, { k: 0.02 }),
    limb(at(0.2, w * 0.95), at(0.72, w * 0.62), w * hollow, 0.006, { op: 'carve', k: 0.012, detail: true }),
  ];
}

const QUADS: Record<'dog' | 'cat' | 'horse', Quad> = {
  dog: {
    body: [[0.75, 0.17, 0.15, 0.23, 0.27], [0.78, -0.08, 0.11, 0.15, 0.26], [0.77, -0.33, 0.12, 0.16, 0.19]],
    back: [[0.92, 0.19], [0.88, -0.38], 0.065],
    front: { x: 0.105, blade: [0.93, 0.2], point: [0.71, 0.4], elbow: [0.55, 0.26], wrist: [0.21, 0.29], fet: [0.08, 0.32], paw: 0.35, shoulder: [0.06, 0.18, 0.09], arm: 0.072, fore: [0.058, 0.036], r: 0.032 },
    hind: { x: 0.1, hip: [0.86, -0.34], butt: [0.78, -0.46], stifle: [0.54, -0.22], hock: [0.27, -0.5], fet: [0.09, -0.47], paw: -0.43, haunch: [0.085, 0.21, 0.13], thigh: [0.12, 0.072], shank: [0.068, 0.03], r: 0.03 },
    neck: { from: [0.74, 0.3], poll: [1.13, 0.53], r: [0.13, 0.082], crest: [[0.9, 0.2], [1.07, 0.37], [1.17, 0.5]], crestR: [0.085, 0.07, 0.062] },
    skull: { at: [0.035, 0.06], drop: 0.22, tip: 0.29 },
    head: (H, drop) => {
      const rot: Vec3 = [drop, 0, 0];
      return [
        blob(H(0, 0.008, -0.005), [0.115, 0.112, 0.128], { rot, k: 0.04 }),
        limb(H(0, -0.044, 0.07), H(0, -0.038, 0.248), 0.079, 0.046, { k: 0.02 }), // muzzle, tapering below the stop
        limb(H(0, -0.098, 0.034), H(0, -0.088, 0.222), 0.048, 0.025, { k: 0.035, detail: true }), // lower jaw
        blob(H(0, -0.015, 0.286), [0.036, 0.03, 0.029], { rot, k: 0.01, detail: true, tint: DARK }),
        ...both((s) => [
          nostril(H, s * 0.024, -0.017, 0.311, 0.01),
          blob(H(s * 0.031, -0.062, 0.205), [0.028, 0.038, 0.066], { rot, k: 0.022, detail: true }), // flews
          blob(H(s * 0.045, 0.058, 0.068), [0.034, 0.022, 0.03], { rot, k: 0.045, detail: true }), // brow, over the stop
          blob(H(s * 0.056, -0.056, 0.023), [0.059, 0.068, 0.079], { rot, k: 0.035, detail: true }), // jaw muscle
          ...eye(H, s, 0.093, 0.018, 0.077, 0.022),
          chain([H(s * 0.035, -0.083, 0.252), H(s * 0.058, -0.091, 0.18), H(s * 0.074, -0.083, 0.105)], [0.006, 0.007, 0.003], { op: 'carve', k: 0.022, detail: true }), // mouth
          // Hanging ear: folds over from the top of the skull.
          limb(H(s * 0.068, 0.052, -0.045), H(s * 0.125, 0.025, -0.048), 0.03, 0.026, { k: 0.02, detail: true }),
          blob(H(s * 0.132, -0.055, -0.035), [0.025, 0.112, 0.064], { rot: [drop - 0.15, 0, s * 0.16], k: 0.015 }),
        ]),
      ];
    },
    knob: 0.75,
    tail: { pts: [[0.89, -0.46], [0.91, -0.6], [0.98, -0.73], [1.1, -0.82], [1.22, -0.85]], r: [0.05, 0.042, 0.033, 0.025, 0.015] },
  },
  cat: {
    body: [[0.63, 0.2, 0.135, 0.19, 0.27], [0.61, -0.1, 0.13, 0.17, 0.31], [0.635, -0.38, 0.135, 0.18, 0.21]],
    back: [[0.75, 0.22], [0.755, -0.4], 0.068],
    front: { x: 0.092, blade: [0.79, 0.24], point: [0.58, 0.42], elbow: [0.42, 0.29], wrist: [0.15, 0.34], fet: [0.08, 0.38], paw: 0.4, shoulder: [0.055, 0.17, 0.09], arm: 0.07, fore: [0.056, 0.04], r: 0.038 },
    hind: { x: 0.095, hip: [0.69, -0.4], butt: [0.6, -0.52], stifle: [0.39, -0.26], hock: [0.2, -0.52], fet: [0.08, -0.48], paw: -0.44, haunch: [0.085, 0.21, 0.14], thigh: [0.12, 0.072], shank: [0.066, 0.034], r: 0.035 },
    neck: { from: [0.63, 0.34], poll: [0.87, 0.54], r: [0.12, 0.09], crest: [[0.73, 0.26], [0.84, 0.41], [0.91, 0.51]], crestR: [0.08, 0.07, 0.065] },
    skull: { at: [0.03, 0.05], drop: 0.12, tip: 0.17 },
    head: (H, drop) => {
      const rot: Vec3 = [drop, 0, 0];
      return [
        blob(H(0, 0, 0), [0.135, 0.12, 0.125], { rot, k: 0.035 }),
        blob(H(0, -0.05, 0.096), [0.066, 0.047, 0.05], { rot, k: 0.035 }), // short rounded muzzle
        blob(H(0, -0.092, 0.092), [0.035, 0.024, 0.033], { rot, k: 0.015, detail: true }), // chin
        blob(H(0, -0.028, 0.15), [0.021, 0.015, 0.012], { rot, k: 0.006, detail: true, tint: SOFT }),
        line([H(0, -0.038, 0.156), H(0, -0.064, 0.149)], 0.007),
        ...both((s) => [
          blob(H(s * 0.025, -0.056, 0.112), [0.035, 0.028, 0.03], { rot, k: 0.018, detail: true }), // whisker pad
          blob(H(s * 0.068, -0.042, 0.035), [0.056, 0.05, 0.06], { rot, k: 0.06, detail: true }), // cheek
          line([H(s * 0.002, -0.074, 0.146), H(s * 0.03, -0.084, 0.128), H(s * 0.055, -0.076, 0.103)], 0.006),
          ...eye(H, s, 0.052, 0.01, 0.115, 0.019, [1.3, 0.75, 0.8], [drop, s * 0.4, s * 0.32], false), // almond, outer corner up
          ...pointedEar(H(s * 0.078, 0.06, -0.005), H(s * 0.122, 0.18, -0.02), 0.062, 0.6),
        ]),
      ];
    },
    knob: 0.3,
    tail: { pts: [[0.72, -0.54], [0.69, -0.72], [0.74, -0.88], [0.9, -0.96], [1.07, -0.93], [1.15, -0.86]], r: [0.048, 0.042, 0.042, 0.042, 0.038, 0.022] },
  },
  horse: {
    body: [[0.765, 0.17, 0.16, 0.225, 0.27], [0.755, -0.08, 0.165, 0.19, 0.29], [0.79, -0.33, 0.165, 0.19, 0.21]],
    back: [[0.95, 0.17], [0.92, -0.4], 0.052],
    front: { x: 0.105, blade: [0.95, 0.2], point: [0.73, 0.43], elbow: [0.56, 0.28], wrist: [0.31, 0.31], fet: [0.12, 0.31], paw: 0.355, shoulder: [0.065, 0.19, 0.095], arm: 0.075, fore: [0.058, 0.03], r: 0.024 },
    hind: { x: 0.1, hip: [0.88, -0.34], butt: [0.8, -0.47], stifle: [0.59, -0.25], hock: [0.37, -0.49], fet: [0.12, -0.46], paw: -0.415, haunch: [0.095, 0.22, 0.15], thigh: [0.135, 0.085], shank: [0.078, 0.032], r: 0.027 },
    neck: { from: [0.75, 0.33], poll: [1.27, 0.62], r: [0.14, 0.064], crest: [[0.9, 0.2], [1.16, 0.38], [1.3, 0.59]], crestR: [0.1, 0.078, 0.05] },
    skull: { at: [0.02, 0.03], drop: 0.98, tip: 0.41 },
    head: (H, drop) => {
      const rot: Vec3 = [drop, 0, 0];
      return [
        blob(H(0, -0.006, 0.053), [0.098, 0.09, 0.112], { rot, k: 0.035 }), // forehead
        limb(H(0, -0.018, 0.082), H(0, -0.033, 0.363), 0.064, 0.044, { k: 0.04 }), // nasal bone
        limb(H(0, -0.105, 0.094), H(0, -0.084, 0.351), 0.047, 0.033, { k: 0.04, detail: true }), // jaw
        blob(H(0, -0.058, 0.38), [0.064, 0.061, 0.061], { rot, k: 0.025 }), // soft muzzle
        blob(H(0, -0.11, 0.377), [0.033, 0.028, 0.037], { rot, k: 0.015, detail: true }), // chin
        ...both((s) => [
          blob(H(s * 0.041, -0.08, 0.082), [0.05, 0.099, 0.094], { rot, k: 0.02, detail: true }), // round cheek
          ...eye(H, s, 0.087, 0.009, 0.125, 0.022),
          blob(H(s * 0.039, -0.041, 0.404), [0.021, 0.026, 0.028], { rot, k: 0.012, detail: true }), // nostril rim
          nostril(H, s * 0.055, -0.039, 0.415, 0.014),
          line([H(s * 0.03, -0.091, 0.428), H(s * 0.05, -0.085, 0.399), H(s * 0.048, -0.087, 0.34)], 0.008),
          ...pointedEar(H(s * 0.053, 0.058, 0), H(s * 0.088, 0.193, -0.053), 0.039, 0.55),
        ]),
      ];
    },
    tail: { pts: [[0.91, -0.51], [0.87, -0.63], [0.7, -0.7], [0.48, -0.7], [0.24, -0.68]], r: [0.038, 0.055, 0.075, 0.068, 0.018] },
    knob: 1,
    hoof: true,
  },
};

function quadruped(q: Quad, p: AnimalParams): Sculpture {
  const rng = mulberry32(p.seed), prims: Prim[] = [], bones: Bone[] = [];
  const b = p.bulk, thick = 0.8 + 0.2 * b;
  const v = ([y, z]: P, x = 0): Vec3 => [x, y, z];
  const withers = v(q.back[0]), rump = v(q.back[1]);
  bones.push([withers, rump]);
  q.body.forEach(([y, z, half, ry, rz], i) => prims.push(blob([0, y, z], [half * b, ry, rz], { k: i ? 0.11 : 0.05 })));
  prims.push(limb(withers, rump, q.back[2], q.back[2], { k: 0.1, detail: true }));

  const paw = (x: number, z: number, r: number): Prim[] => q.hoof
    ? [limb([x, 0.058, z], [x, 0.008, z + 0.022], r * 1.4, r * 2.05, { k: 0.008, tint: DARK, clip: { n: [0, -1, 0], o: 0 } })]
    : [
        blob([x, 0.042, z + 0.018], [r * 1.4, 0.04, r * 1.85], { k: 0.035 }),
        ...[-0.95, -0.32, 0.32, 0.95].map((t) => blob([x + t * r, 0.03, z + 0.015 + r * (1.5 - Math.abs(t) * 0.5)], [r * 0.4, 0.03, r * 0.6], { k: 0.008, detail: true })),
      ];

  // A calm walk: each leg is a little ahead of or behind its pair.
  prims.push(...both((s) => {
    const df = s * 0.055 + range(rng, -0.012, 0.012), dh = -s * 0.065 + range(rng, -0.012, 0.012);
    const F = q.front, B = q.hind, fx = s * F.x * b, hx = s * B.x * b;
    const move = ([y, z]: P, d: number): P => [y, z + d];
    const blade = v(F.blade, fx * 0.6), point = v(F.point, fx), elbow = v(F.elbow, fx);
    const wrist = v(move(F.wrist, df * 0.6), fx * 0.94), fet = v(move(F.fet, df), fx * 0.92), toe = F.paw + df * 1.15;
    const hip = v(B.hip, hx * 0.7), stifle = v(move(B.stifle, dh * 0.25), hx * 1.1), hock = v(move(B.hock, dh * 0.8), hx * 0.95), hfet = v(move(B.fet, dh), hx * 0.92), htoe = B.paw + dh * 1.1;
    bones.push([withers, blade], [blade, point], [point, elbow], [elbow, wrist], [wrist, fet], [rump, hip], [hip, stifle], [stifle, hock], [hock, hfet]);
    /** Flat muscle mass lying along two joints. */
    const muscle = (a: Vec3, c: Vec3, r: Vec3, x: number, o: { k: number; detail: boolean }) => blob([x, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [r[0] * b, r[1], r[2] * thick], { rot: [Math.atan2(a[2] - c[2], a[1] - c[1]), 0, 0], ...o });
    const lr = F.r * thick, hr = B.r * thick;
    const knot = (c: Vec3, r: number, x: number, y: number, z: number): Prim => {
      const k = (m: number) => r * (1 + (m - 1) * q.knob);
      return blob(c, [k(x), k(y), k(z)], { k: 0.032, detail: true });
    };
    return [
      muscle(blade, point, F.shoulder, fx * 0.86, { k: 0.07, detail: true }),
      limb(point, elbow, F.arm * thick, F.fore[0] * thick, { k: 0.05, detail: true }),
      limb(elbow, wrist, F.fore[0] * thick, F.fore[1] * thick, { k: 0.04 }),
      limb([fx, elbow[1] + 0.02, elbow[2] - 0.035], [fx, elbow[1] - 0.09, elbow[2]], F.fore[1] * thick, F.fore[1] * thick, { k: 0.03, detail: true }), // point of the elbow
      knot(wrist, lr, 1.15, 2, 1.2),
      limb(wrist, fet, lr, lr, { k: 0.015 }),
      knot(fet, lr, q.hoof ? 1.18 : 1.08, 1.6, q.hoof ? 1.2 : 1.08),
      limb(fet, [fet[0], 0.045, toe], lr * 1.05, lr * (q.hoof ? 1.1 : 1.2), { k: 0.012 }),
      ...paw(fet[0], toe, lr),
      muscle(hip, stifle, B.haunch, hx * 0.85, { k: 0.07, detail: true }),
      limb(hip, stifle, B.thigh[0] * thick, B.thigh[1] * thick, { k: 0.06 }),
      limb(v(B.butt, hx * 0.65), v(move([(B.stifle[0] + B.hock[0]) / 2, B.hock[1] + 0.05], dh * 0.4), hx), B.thigh[1] * 0.8 * thick, hr * 0.9, { k: 0.05, detail: true }), // hamstring
      limb(stifle, hock, B.shank[0] * thick, B.shank[1] * thick, { k: 0.035 }),
      knot([hock[0], hock[1] + 0.015, hock[2]], hr, 1, 2.2, 1.2),
      limb(hock, hfet, hr * 1.12, hr, { k: 0.015 }),
      knot(hfet, hr, q.hoof ? 1.1 : 1, 1.6, q.hoof ? 1.15 : 1),
      limb(hfet, [hfet[0], 0.045, htoe], hr, hr * (q.hoof ? 1.05 : 1.2), { k: 0.012 }),
      ...paw(hfet[0], htoe, hr),
    ];
  }));

  // Neck and head, stretched from the base of the neck.
  const N = ([y, z]: P): P => [q.neck.from[0] + (y - q.neck.from[0]) * p.neck, q.neck.from[1] + (z - q.neck.from[1]) * p.neck];
  const poll = v(N(q.neck.poll)), [r0, r1] = q.neck.r, [c0, c1, c2] = q.neck.crest;
  prims.push(
    limb(v(q.neck.from), poll, r0 * (0.75 + 0.25 * b), r1, { k: 0.09 }),
    chain([v(c0), v(N(c1)), v(N(c2))], q.neck.crestR.map((r) => r * thick), { k: 0.075, detail: true }),
  );
  const { drop, tip, at } = q.skull;
  const skull: Vec3 = [0, poll[1] + at[0], poll[2] + at[1]];
  const sn = Math.sin(drop), cs = Math.cos(drop);
  const H: Frame = (x, u, f) => [x, skull[1] + cs * u - sn * f, skull[2] + sn * u + cs * f];
  bones.push([withers, poll], [poll, skull], [skull, H(0, -0.02, tip)]);
  prims.push(...q.head(H, drop));

  const [root, ...rest] = q.tail.pts;
  if (p.tail > 0.05) {
    const pts = [v(root), ...rest.map(([y, z]) => v([root[0] + (y - root[0]) * p.tail, root[1] + (z - root[1]) * p.tail]))];
    prims.push(chain(pts, q.tail.r, { k: 0.035, tint: q.hoof ? SOFT : undefined }));
    // Loose locks give a horse tail its hair.
    if (q.hoof) for (const s of [-1, 1]) prims.push(chain([pts[1], [s * 0.05, pts[2][1], pts[2][2]], [s * 0.035, pts[4][1] + 0.05 * p.tail, pts[4][2] + 0.05 * s]], [0.025, 0.032, 0.009], { k: 0.015, detail: true, tint: SOFT }));
    pts.slice(1).forEach((e, i) => bones.push([pts[i], e]));
  }
  if (q.hoof) {
    // The mane falls to the right as one soft mass: wide overlapping locks with a ragged lower edge.
    const curve = new CatmullRomCurve3([N(c2), N(c1), c0].map((c) => new Vector3(...v(c))));
    const r = q.neck.crestR[1];
    const along = (t: number, x: number, drop: number, back = 0): Vec3 => {
      const c = curve.getPoint(t);
      return [x, c.y - drop, c.z + back];
    };
    const soft = { k: 0.06, detail: true, tint: SOFT };
    prims.push(chain([0, 0.33, 0.66, 0.95].map((t) => along(t, 0.02, -r * 0.6, -r * 0.3)), [0.028, 0.04, 0.042, 0.022], soft));
    [0.08, 0.17, 0.11, 0.21, 0.13, 0.19, 0.09].forEach((hang, i) => {
      const t = 0.03 + i * 0.147;
      prims.push(chain([along(t, 0.02, -r * 0.55, -r * 0.35), along(t, r * 1.1, 0), along(t, r * 1.15, hang - 0.03, 0.025)], [0.032, 0.042, 0.007], soft));
    });
    // A few shallow, uneven partings.
    for (const [t, len] of [[0.22, 0.09], [0.52, 0.12], [0.76, 0.06]]) prims.push(chain([along(t - 0.04, r * 1.1 + 0.046, -0.03), along(t + 0.02, r * 1.1 + 0.044, len * 0.45), along(t + 0.09, r * 1.15 + 0.039, len, 0.03)], [0.002, 0.009, 0.006], { op: 'carve', k: 0.04, detail: true }));
    prims.push(chain([H(0, 0.065, -0.015), H(0.018, 0.085, 0.055), H(0.045, 0.06, 0.135)], [0.024, 0.022, 0.006], { k: 0.012, detail: true, tint: SOFT })); // forelock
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
    blob([0, 0.61, 0.02], [0.17 * b, 0.16 * b, 0.23], { k: 0.12 }), // belly: one curve from the breast to the tail
    limb([0, 0.84, 0.18], head, 0.15, 0.13, { k: 0.1 }),
    blob(head, [0.145, 0.14, 0.16], { k: 0.05 }),
    limb([0, head[1] - 0.012, head[2] + 0.12], [0, head[1] - 0.035, head[2] + 0.13 + beak], 0.05, 0.006, { k: 0.012, tint: SOFT }),
    limb([-0.05, head[1] - 0.026, head[2] + 0.17], [0.05, head[1] - 0.026, head[2] + 0.17], 0.003, 0.003, { op: 'carve', k: 0.006, detail: true }),
  ];
  // Tail: a fan of flat feathers, set into the rump by the coverts.
  for (const t of [-1, -0.5, 0, 0.5, 1])
    prims.push(blob([t * 0.056, (hip[1] + tail[1]) / 2 - Math.abs(t) * 0.006, (hip[2] + tail[2]) / 2 - 0.1], [0.046, 0.027, tl * 0.58], { rot: [-0.36, t * 0.13, 0], k: 0.012, detail: t % 1 !== 0 }));
  prims.push(blob([0, tail[1] + 0.035, tail[2] + 0.09], [0.058, 0.031, 0.08], { rot: [-0.36, 0, 0], k: 0.025, detail: true })); // blunt end
  prims.push(limb([0, 0.61, -0.18], [0, hip[1] + (tail[1] - hip[1]) * 0.45, hip[2] + (tail[2] - hip[2]) * 0.45], 0.1 * b, 0.034, { k: 0.07 }));
  const bones: Bone[] = [[tail, hip], [hip, chest], [chest, head], [head, [0, head[1] - 0.03, head[2] + 0.13 + beak]]];
  prims.push(...both((s) => {
    const x = 0.175 * b, shoulder: Vec3 = [s * x * 0.85, 0.84, 0.16];
    const kneeP: Vec3 = [s * 0.085, 0.41, 0], ankle: Vec3 = [s * 0.085, 0.23, -0.08], foot: Vec3 = [s * 0.09, 0.025, 0.0];
    bones.push([chest, shoulder], [shoulder, [s * x, 0.6, -0.42]], [hip, kneeP], [kneeP, ankle], [ankle, foot]);
    return [
      blob([s * (x - 0.012), 0.69, -0.03], [0.05, 0.14, 0.27], { rot: [-0.52, s * 0.12, s * 0.18], k: 0.012 }), // folded wing
      blob([s * (x - 0.02), 0.63, -0.15], [0.038, 0.085, 0.27], { rot: [-0.46, s * 0.14, s * 0.12], k: 0.008, detail: true }), // secondaries
      limb([s * (x - 0.02), 0.62, -0.19], [s * 0.065, 0.53, -0.56], 0.045, 0.009, { k: 0.025 }), // primaries, crossing over the tail
      blob([s * (x + 0.012), 0.735, 0.04], [0.04, 0.085, 0.15], { rot: [-0.62, s * 0.12, s * 0.2], k: 0.006, detail: true }), // coverts
      blob([s * (x - 0.004), 0.625, -0.2], [0.028, 0.038, 0.21], { rot: [-0.4, s * 0.17, 0], k: 0.009, detail: true }), // flight feathers
      blob([s * 0.108, head[1] + 0.028, head[2] + 0.075], [0.03, 0.03, 0.03], { k: 0.003, detail: true, tint: DARK }),
      limb([s * 0.08, 0.56, -0.04], kneeP, 0.092, 0.036, { k: 0.04 }), // feathered thigh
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
    // Forked tail: two lobes and the web at their root, with a notch cut behind.
    blob([0, y + tl * 0.58, -0.7 - tl * 0.55], [0.022, tl * 0.88, 0.085], { ...fin, rot: [-0.72, 0, 0] }),
    blob([0, y - tl * 0.58, -0.7 - tl * 0.55], [0.022, tl * 0.88, 0.085], { ...fin, rot: [0.72, 0, 0] }),
    blob([0, y, -0.73], [0.024, tl * 0.62, 0.13], { ...fin, k: 0.04 }),
    blob([0, y, -0.77 - tl * 1.1], [0.07, tl * 0.5, tl * 0.85], { op: 'carve', k: 0.025 }),
    // Dorsal fin: a swept triangle and its low trailing edge.
    blob([0, y + 0.245 * b, 0.02], [0.021, 0.14, 0.15], { ...fin, rot: [-0.62, 0, 0] }),
    blob([0, y + 0.19 * b, -0.14], [0.02, 0.095, 0.2], { ...fin, rot: [-0.3, 0, 0] }),
    blob([0, y - 0.18 * b, -0.25], [0.02, 0.1, 0.11], { ...fin, rot: [0.6, 0, 0] }), // anal fin
    limb([-0.06, y - 0.052, 0.6], [0.06, y - 0.052, 0.6], 0.007, 0.007, { op: 'carve', k: 0.012, detail: true }),
  ];
  // Fin rays: ridges barely thicker than the membrane, ending inside its edge.
  const ray = (a: [number, number], c: [number, number]) => limb([0, y + a[0], a[1]], [0, y + c[0], c[1]], 0.024, 0.021, { k: 0.016, detail: true, tint: fin.tint });
  const spines: [number, number][] = [[0.07, 0.01], [0.042, -0.07], [0.012, -0.15], [-0.02, -0.23]]; // tips: height over the back, position
  spines.forEach(([h, z], i) => prims.push(ray([0.2 * b, 0.09 - i * 0.07], [0.235 * b + h, z])));
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) prims.push(ray([s * 0.02, -0.69], [s * tl * (0.75 + i * 0.3), -0.76 - tl * (0.65 + i * 0.25)]));
  prims.push(...both((s) => [
    blob([s * 0.06 * b, y - 0.01, 0.33], [0.072 * b, 0.17 * b, 0.11], { k: 0.025, detail: true }), // gill cover
    chain([[s * 0.108 * b, y + 0.14, 0.27], [s * 0.138 * b, y, 0.21], [s * 0.1 * b, y - 0.14, 0.28]], [0.012, 0.014, 0.01], { op: 'carve', k: 0.022, detail: true }),
    blob([s * 0.098 * b, y + 0.045, 0.43], [0.032, 0.042, 0.042], { k: 0.006, detail: true, tint: [1.1, 1.1, 1.05] }),
    blob([s * 0.122 * b, y + 0.045, 0.435], [0.017, 0.024, 0.024], { k: 0.002, detail: true, tint: DARK }),
    blob([s * 0.135 * b, y - 0.095, 0.09], [0.022, 0.062, 0.14], { ...fin, rot: [0.45, -s * 0.42, 0] }), // pectoral fin, rooted behind the gill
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
