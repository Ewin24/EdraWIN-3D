import type { Vec3 } from '../../state/scene';
import { mulberry32, range } from '../core/prng';
import { blob, both, limb, type Bone, type Prim, type Sculpture } from './sculpt';

export const FIGURE_POSES = ['contrapposto', 'stand', 'walk', 'reach'] as const;
export type FigurePose = (typeof FIGURE_POSES)[number];

/** Joint angles in radians. Swing is forward (+z), spread is away from the body. Index 0 = left (+x), 1 = right. */
type Pose = {
  hipTilt: number; // + raises the left hip; the shoulders tilt the other way
  lean: number;
  turn: number; // head
  thigh: [swing: number, spread: number][];
  knee: number[];
  foot: number[]; // + lifts the toes, - lifts the heel
  arm: [swing: number, spread: number][];
  elbow: number[];
  /** Right hand resting on the hip instead of hanging. */
  onHip?: boolean;
};
const POSES: Record<FigurePose, Pose> = {
  stand: { hipTilt: 0, lean: 0, turn: 0, thigh: [[0.02, 0.05], [0.02, 0.05]], knee: [0.04, 0.04], foot: [0, 0], arm: [[0.02, 0.17], [0.02, 0.17]], elbow: [0.2, 0.2] },
  contrapposto: { hipTilt: 0.13, lean: 0, turn: 0.35, thigh: [[0, -0.03], [0.3, 0.17]], knee: [0, 0.5], foot: [0, 0], arm: [[-0.06, 0.16], [0, 0]], elbow: [0.25, 0], onHip: true },
  walk: { hipTilt: 0.03, lean: 0.06, turn: 0, thigh: [[0.42, 0], [-0.34, 0]], knee: [0.08, 0.27], foot: [0.2, -0.72], arm: [[-0.42, 0.13], [0.36, 0.13]], elbow: [0.25, 0.5] },
  reach: { hipTilt: -0.09, lean: 0.03, turn: 0.2, thigh: [[0.12, 0.12], [-0.1, 0.03]], knee: [0.22, 0.02], foot: [0, 0], arm: [[0.4, 2.45], [-0.12, 0.24]], elbow: [0.2, 0.35] },
};

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t);
const unit = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit vector of a limb hanging down, swung forward and spread sideways. */
const hang = (s: number, swing: number, spread: number): Vec3 => [s * Math.sin(spread), -Math.cos(spread) * Math.cos(swing), Math.cos(spread) * Math.sin(swing)];
const THIGH = 0.6, SHIN = 0.59, UPPER = 0.42, FORE = 0.36;

/** Standing person, 7.5 heads tall (about 2.55 units), facing +z. `build` 0 = slim, 1 = strong. */
export function sculptFigure(pose: FigurePose, build: number, seed: number): Sculpture {
  const P = POSES[pose], rng = mulberry32(seed);
  const m = 0.88 + 0.24 * Math.min(1, Math.max(0, build)), jit = () => range(rng, -0.04, 0.04);
  const prims: Prim[] = [], bones: Bone[] = [];
  const tilt = P.hipTilt, st = -tilt * 0.9;
  const pelvis: Vec3 = [0, 1.33, 0];
  const chest: Vec3 = [-tilt * 0.25, 1.83, P.lean * 0.5];
  const neck: Vec3 = [-tilt * 0.35, 2.13, P.lean * 0.8 - 0.03];
  const waist = mix(pelvis, chest, 0.42);
  const head: Vec3 = add(neck, [tilt * 0.15, 0.255, 0.05]);
  bones.push([pelvis, chest], [chest, neck], [neck, head]);
  /** Points of the leaning rib cage, measured from its centre. */
  const C = (x: number, y: number, z: number): Vec3 => [chest[0] + x * m * Math.cos(st) - y * Math.sin(st), chest[1] + y * Math.cos(st) + x * m * Math.sin(st), chest[2] + z * m];

  // Trunk: rib cage and pelvis are the two masses, the waist joins them.
  prims.push(
    blob(C(0, 0, 0), [0.205 * m, 0.29, 0.145 * m], { rot: [0.08, 0, st] }),
    blob([0, 1.33, -0.005], [0.2 * m, 0.155, 0.145 * m], { rot: [0, 0, tilt], k: 0.1 }),
    limb(add(waist, [0, -0.08, 0.01]), add(waist, [0, 0.12, 0.01]), 0.14 * m, 0.145 * m, { k: 0.14 }),
    limb(add(neck, [0, -0.05, 0]), add(neck, [tilt * 0.1, 0.14, 0.035]), 0.08 * m, 0.072 * m, { k: 0.06 }),
    ...both((s) => [
      limb(C(s * 0.15, 0.12, -0.03), C(s * 0.105, -0.27, 0), 0.075 * m, 0.06 * m, { k: 0.1 }), // side of the back, down to the waist
      limb(add(neck, [s * 0.02, 0.06, -0.03]), C(s * 0.19, 0.21, -0.02), 0.055, 0.06 * m, { k: 0.12 }), // slope from neck to shoulder
      blob(C(s * 0.09, 0.09, 0.1), [0.115 * m, 0.085, 0.05 * m], { rot: [-0.15, s * 0.35, s * 0.15 + st], k: 0.07, detail: true }), // chest muscle
      limb(C(s * 0.02, 0.215, 0.085), C(s * 0.2, 0.235, 0.025), 0.013, 0.012, { k: 0.045, detail: true }), // collarbone
      limb(add(neck, [s * 0.06, 0.13, -0.01]), C(s * 0.018, 0.21, 0.085), 0.02, 0.014, { k: 0.04, detail: true }), // neck muscle
      limb(C(s * 0.15, -0.11, 0.125), C(s * 0.05, -0.02, 0.168), 0.01, 0.01, { op: 'carve', k: 0.075, detail: true }), // edge of the ribs
      limb([s * 0.17 * m, 1.36 + s * Math.sin(tilt) * 0.15, 0.09 * m], [s * 0.04 * m, 1.235, 0.125 * m], 0.01, 0.01, { op: 'carve', k: 0.05, detail: true }), // groin
      blob(C(s * 0.095, 0.08, -0.115), [0.075 * m, 0.11, 0.035 * m], { rot: [0.1, s * 0.3, s * 0.2 + st], k: 0.06, detail: true }), // shoulder blade
    ]),
    limb(C(0, 0.15, 0.172), C(0, 0.02, 0.19), 0.01, 0.01, { op: 'carve', k: 0.065, detail: true }), // breastbone
    limb(C(0, -0.06, 0.176), add(waist, [0, -0.06, 0.172 * m]), 0.006, 0.005, { op: 'carve', k: 0.065, detail: true }), // center line of the belly
    limb(C(0, 0.16, -0.165), [0, 1.42, -0.145 * m], 0.016, 0.014, { op: 'carve', k: 0.07, detail: true }), // spine
  );

  ([0, 1] as const).forEach((i) => {
    const s = i === 0 ? 1 : -1;
    // Leg.
    const hip: Vec3 = [s * 0.112 * m, 1.29 + s * Math.sin(tilt) * 0.11, 0];
    const [sw, sp] = P.thigh[i], lower = sw - P.knee[i];
    const knee = add(hip, hang(s, sw + jit() * 0.3, sp - 0.02), THIGH), ankle = add(knee, hang(s, lower, sp * 0.5), SHIN);
    /** Offset in front (+) of a segment that swings by `a`. */
    const front = (a: number, d: number): Vec3 => [0, Math.sin(a) * d, Math.cos(a) * d];
    prims.push(
      limb(add(hip, [0, 0.01, 0]), knee, 0.118 * m, 0.07 * m, { k: 0.06 }),
      blob(add(mix(hip, knee, 0.42), add(front(sw, 0.03), [s * 0.016, 0, 0])), [0.095 * m, 0.25, 0.09 * m], { rot: [-sw, 0, s * sp], k: 0.06, detail: true }), // front of the thigh
      blob(add(mix(hip, knee, 0.5), front(sw, -0.035)), [0.078 * m, 0.21, 0.072 * m], { rot: [-sw, 0, s * sp], k: 0.06, detail: true }), // back of the thigh
      blob([s * 0.098 * m, 1.275 + s * Math.sin(tilt) * 0.1, -0.09 * m], [0.105 * m, 0.115, 0.085 * m], { rot: [0.2, 0, 0], k: 0.07 }), // seat
      blob(add(knee, front(sw - P.knee[i] / 2, 0.028)), [0.048 * m, 0.06, 0.045], { rot: [-sw, 0, 0], k: 0.035, detail: true }), // kneecap
      limb(knee, ankle, 0.069 * m, 0.045, { k: 0.02 }),
      blob(add(mix(knee, ankle, 0.27), add(front(lower, -0.03), [s * 0.006, 0, 0])), [0.076 * m, 0.17, 0.07 * m], { rot: [-lower, 0, 0], k: 0.05 }), // calf
      limb(add(mix(knee, ankle, 0.12), front(lower, 0.045)), add(ankle, front(lower, 0.018)), 0.02, 0.018, { k: 0.05, detail: true }), // shin
      ...[-1, 1].map((e) => blob(add(ankle, [e * 0.036, e === s ? -0.008 : 0.006, 0]), [0.016, 0.022, 0.02], { k: 0.02, detail: true })),
    );
    // Foot: a wedge from the ankle to the ball, the heel behind it, and the toes bending where the heel lifts.
    const pitch = P.foot[i], out = pose === 'walk' ? 0.12 : 0.3;
    const at = (f: number, u: number, x = 0, a = pitch): Vec3 => {
      const z = f * Math.cos(a) - u * Math.sin(a);
      return [ankle[0] + s * (z * Math.sin(out) + x * Math.cos(out)), ankle[1] + u * Math.cos(a) + f * Math.sin(a), ankle[2] + z * Math.cos(out) - x * Math.sin(out)];
    };
    const ball = at(0.165, -0.082), bend = Math.max(0, -pitch);
    const toe = (f: number, x: number): Vec3 => add(ball, [at(f, 0, x, pitch + bend)[0] - ankle[0], at(f, 0, x, pitch + bend)[1] - ankle[1], at(f, 0, x, pitch + bend)[2] - ankle[2]]);
    prims.push(
      limb(at(0.005, -0.03), at(0.15, -0.072), 0.048, 0.04, { k: 0.035 }),
      blob(at(-0.045, -0.07), [0.043, 0.045, 0.05], { k: 0.035 }), // heel
      limb(at(-0.03, -0.085, 0.012), at(0.14, -0.085, 0.034), 0.032, 0.036, { k: 0.03, detail: true }), // outer edge
      limb(at(0.15, -0.08, -0.028), at(0.15, -0.084, 0.04), 0.037, 0.033, { k: 0.025 }), // ball
      limb(toe(0, -0.024), toe(0.085, -0.028), 0.034, 0.027, { k: 0.02 }), // big toe
      ...[0.006, 0.028, 0.048].map((x, t) => limb(toe(-0.01, x), toe(0.075 - t * 0.017, x + 0.004), 0.026, 0.02, { k: 0.012, detail: true })),
    );
    bones.push([pelvis, hip], [hip, knee], [knee, ankle], [ankle, toe(0.06, 0)]);

    // Arm.
    const sh = C(s * 0.235, 0.175, -0.02);
    const onHip = P.onHip && i === 1;
    let elbow: Vec3, wrist: Vec3, fDir: Vec3;
    if (onHip) {
      // Two-bone reach: the elbow points out and slightly back.
      wrist = [s * 0.255 * m, 1.45, 0.03];
      const to: Vec3 = [wrist[0] - sh[0], wrist[1] - sh[1], wrist[2] - sh[2]], d = Math.min(Math.hypot(...to), UPPER + FORE - 0.01), n = unit(to);
      const x = (d * d + UPPER * UPPER - FORE * FORE) / (2 * d), pole: Vec3 = [s, 0, -0.35], k = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
      elbow = add(add(sh, n, x), unit(add(pole, n, -k)), Math.sqrt(Math.max(0, UPPER * UPPER - x * x)));
      fDir = unit([wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]]);
    } else {
      const [aw, as] = P.arm[i];
      elbow = add(sh, hang(s, aw + jit(), as), UPPER);
      fDir = as > 1.5 ? hang(s, aw, as + P.elbow[i]) : hang(s, aw + P.elbow[i], as * 0.35);
      wrist = add(elbow, fDir, FORE);
    }
    const aDir = unit([elbow[0] - sh[0], elbow[1] - sh[1], elbow[2] - sh[2]]);
    prims.push(
      blob(add(sh, aDir, 0.035), [0.08 * m, 0.095 * m, 0.082 * m], { k: 0.08 }), // shoulder
      limb(sh, elbow, 0.068 * m, 0.052 * m, { k: 0.05 }),
      limb(add(mix(sh, elbow, 0.35), [0, 0, 0.022]), add(mix(sh, elbow, 0.72), [0, 0, 0.014]), 0.052 * m, 0.045 * m, { k: 0.04, detail: true }), // biceps
      limb(add(mix(sh, elbow, 0.3), [0, 0, -0.022]), add(mix(sh, elbow, 0.65), [0, 0, -0.018]), 0.05 * m, 0.045 * m, { k: 0.04, detail: true }), // triceps
      limb(elbow, wrist, 0.052 * m, 0.036, { k: 0.02 }),
      limb(mix(elbow, wrist, 0.12), mix(elbow, wrist, 0.42), 0.057 * m, 0.05 * m, { k: 0.04 }), // forearm muscles
    );
    // Hand: flat palm, four fingers side by side and the thumb. `w` runs across the palm, towards the thumb.
    const hDir = onHip ? unit([-s * 0.22, -0.5, 0.84]) : fDir;
    const w: Vec3 = onHip ? [0, 0.88, 0.45] : unit([0, -fDir[2], Math.abs(fDir[1])]), p: Vec3 = [-s * 0.014, 0, 0];
    const H = (along: number, across: number, inward = 0): Vec3 => add(add(add(wrist, hDir, along), w, across), p, inward);
    prims.push(
      limb(wrist, H(0.05, 0), 0.034, 0.038, { k: 0.03 }),
      limb(H(0.05, 0.02), H(0.125, 0.026), 0.034, 0.029, { k: 0.02 }),
      limb(H(0.05, -0.02), H(0.115, -0.03), 0.033, 0.027, { k: 0.02 }),
      ...[0.04, 0.013, -0.014, -0.039].flatMap((x, f) => {
        const l = [0.115, 0.13, 0.12, 0.095][f], r = f === 3 ? 0.0165 : 0.0195, k1 = H(0.125, x), k2 = H(0.125 + l * 0.55, x * 1.04, 0.5), k3 = H(0.125 + l * 0.95, x * 1.0, 1.7);
        return [limb(k1, k2, r * 1.08, r, { k: 0.01, detail: f % 2 === 1 }), limb(k2, k3, r, r * 0.8, { k: 0.008, detail: f % 2 === 1 })];
      }),
      limb(H(0.02, 0.022), H(0.075, 0.064, 0.8), 0.028, 0.022, { k: 0.025 }),
      limb(H(0.075, 0.064, 0.8), H(0.135, 0.075, 1.6), 0.021, 0.016, { k: 0.01 }),
    );
    bones.push([neck, sh], [sh, elbow], [elbow, wrist], [wrist, H(0.22, 0, 1)]);
  });

  // Head: skull, face and jaw, with just enough features to show where it looks.
  const ct = Math.cos(P.turn), sn = Math.sin(P.turn), rot: Vec3 = [0, P.turn, 0];
  const h = (x: number, y: number, z: number): Vec3 => [head[0] + x * ct + z * sn, head[1] + y, head[2] + z * ct - x * sn];
  prims.push(
    blob(h(0, 0.045, -0.022), [0.117, 0.125, 0.146], { rot, k: 0.03 }),
    blob(h(0, -0.045, 0.04), [0.09, 0.122, 0.088], { rot, k: 0.05 }),
    limb(h(-0.018, -0.138, 0.085), h(0.018, -0.138, 0.085), 0.027, 0.027, { k: 0.04 }), // chin
    limb(h(0, 0.022, 0.117), h(0, -0.042, 0.136), 0.01, 0.0155, { k: 0.025, detail: true }), // nose
    limb(h(-0.026, -0.082, 0.128), h(0.026, -0.082, 0.128), 0.004, 0.004, { op: 'carve', k: 0.012, detail: true }), // mouth
    blob(h(0, -0.083, 0.106), [0.042, 0.03, 0.028], { rot, k: 0.03, detail: true }),
    ...both((s) => [
      limb(h(s * 0.07, -0.06, 0), h(s * 0.03, -0.13, 0.07), 0.03, 0.026, { k: 0.05, detail: true }), // jaw
      blob(h(s * 0.041, 0.003, 0.136), [0.03, 0.016, 0.02], { rot, op: 'carve', k: 0.035, detail: true }), // eye socket
      blob(h(s * 0.04, -0.002, 0.101), [0.021, 0.0145, 0.016], { rot, k: 0.012, detail: true }), // closed lid
      blob(h(s * 0.112, -0.012, -0.012), [0.011, 0.034, 0.021], { rot: [0.15, P.turn - s * 0.35, 0], k: 0.01, detail: true }), // ear
    ]),
  );
  return { prims, bones };
}
