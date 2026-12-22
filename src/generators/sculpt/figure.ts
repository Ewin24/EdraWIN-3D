import type { Vec3 } from '../../state/scene';
import { mulberry32, range } from '../core/prng';
import { blob, limb, type Bone, type Prim, type Sculpture } from './sculpt';

export const FIGURE_POSES = ['contrapposto', 'stand', 'walk', 'reach'] as const;
export type FigurePose = (typeof FIGURE_POSES)[number];

/** Joint angles in radians. Swing is forward (+z), spread is away from the body. Index 0 = left (+x), 1 = right. */
type Pose = {
  hipTilt: number; // + raises the left hip; the shoulders tilt the other way
  lean: number;
  turn: number; // head
  thigh: [swing: number, spread: number][];
  knee: number[];
  arm: [swing: number, spread: number][];
  elbow: number[];
};
const POSES: Record<FigurePose, Pose> = {
  stand: { hipTilt: 0, lean: 0, turn: 0, thigh: [[0.02, 0.07], [0.02, 0.07]], knee: [0.04, 0.04], arm: [[0, 0.16], [0, 0.16]], elbow: [0.25, 0.25] },
  contrapposto: { hipTilt: 0.13, lean: 0, turn: 0.35, thigh: [[0, 0.0], [0.3, 0.2]], knee: [0, 0.5], arm: [[-0.1, 0.2], [0.12, 0.42]], elbow: [0.25, 1.25] },
  walk: { hipTilt: 0.03, lean: 0.06, turn: 0, thigh: [[0.5, 0.03], [-0.36, 0.03]], knee: [0.12, 0.42], arm: [[-0.5, 0.12], [0.5, 0.12]], elbow: [0.35, 0.6] },
  reach: { hipTilt: -0.09, lean: 0.03, turn: 0.2, thigh: [[0.12, 0.14], [-0.12, 0.08]], knee: [0.2, 0.02], arm: [[0.5, 2.35], [-0.2, 0.3]], elbow: [0.25, 0.5] },
};

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t);
/** Unit vector of a limb hanging down, swung forward and spread sideways. */
const hang = (s: number, swing: number, spread: number): Vec3 => [s * Math.sin(spread), -Math.cos(spread) * Math.cos(swing), Math.cos(spread) * Math.sin(swing)];

/** Standing person, 7.5 heads tall (about 2.55 units), facing +z. `build` 0 = slim, 1 = strong. */
export function sculptFigure(pose: FigurePose, build: number, seed: number): Sculpture {
  const P = POSES[pose], rng = mulberry32(seed);
  const m = 0.94 + 0.26 * Math.min(1, Math.max(0, build)), jit = () => range(rng, -0.05, 0.05);
  const prims: Prim[] = [], bones: Bone[] = [];
  const pelvis: Vec3 = [0, 1.3, 0];
  const tilt = P.hipTilt, st = -tilt * 0.9;
  const chest: Vec3 = [-tilt * 0.25, 1.82, P.lean * 0.5];
  const neck: Vec3 = [-tilt * 0.35, 2.12, P.lean * 0.8 - 0.015];
  const waist = mix(pelvis, chest, 0.45);
  const head: Vec3 = add(neck, [tilt * 0.15, 0.25, 0.045]);
  bones.push([pelvis, chest], [chest, neck], [neck, head]);

  // Trunk: rib cage and pelvis are the two masses, the waist joins them.
  prims.push(
    blob([chest[0], chest[1] - 0.0, chest[2]], [0.19 * m, 0.28, 0.13 * m], { rot: [0.06, 0, st] }),
    blob([0, 1.32, 0], [0.175 * m, 0.14, 0.125 * m], { rot: [0, 0, tilt], k: 0.08 }),
    limb(add(waist, [0, -0.06, 0.005]), add(waist, [0, 0.12, 0.005]), 0.115 * m, 0.125 * m, { k: 0.12 }),
    limb(neck, add(neck, [tilt * 0.1, 0.13, 0.02]), 0.062 * m, 0.058 * m, { k: 0.05 }),
  );
  prims.push(
    limb(add(chest, [0, 0.12, 0.135 * m]), add(waist, [0, -0.08, 0.13 * m]), 0.012, 0.01, { op: 'carve', k: 0.05, detail: true }), // center line of the front
    limb(add(chest, [0, 0.16, -0.135 * m]), [0, 1.36, -0.125 * m], 0.018, 0.015, { op: 'carve', k: 0.06, detail: true }), // spine
  );
  ([0, 1] as const).forEach((i) => {
    const s = i === 0 ? 1 : -1;
    // Leg.
    const hip: Vec3 = [s * 0.1, 1.27 + s * Math.sin(tilt) * 0.1, 0];
    const [sw, sp] = P.thigh[i], tDir = hang(s, sw + jit() * 0.4, sp);
    const knee = add(hip, tDir, 0.6);
    const sDir = hang(s, sw - P.knee[i], sp * 0.4), ankle = add(knee, sDir, 0.58);
    const back: Vec3 = [0, -Math.sin(sw - P.knee[i]), -Math.cos(sw - P.knee[i])];
    prims.push(
      limb(hip, knee, 0.105 * m, 0.062 * m, { k: 0.06 }),
      blob(add(mix(hip, knee, 0.4), [s * 0.012, 0, 0.022]), [0.085 * m, 0.22, 0.085 * m], { rot: [-sw, 0, s * sp], k: 0.05, detail: true }), // thigh front
      blob([hip[0] * 0.95, 1.225 + s * Math.sin(tilt) * 0.08, -0.075], [0.09 * m, 0.1, 0.07 * m], { k: 0.09, detail: true }), // seat
      blob(add(knee, [0, 0, 0.014]), [0.044, 0.056, 0.048], { k: 0.03, detail: true }),
      limb(knee, ankle, 0.058 * m, 0.036, { k: 0.012 }),
      blob(add(mix(knee, ankle, 0.3), back, 0.026), [0.056 * m, 0.15, 0.055 * m], { rot: [P.knee[i] - sw, 0, 0], k: 0.05, detail: true }), // calf
    );
    // Foot: flat on the ground unless the leg trails behind.
    const toeDrop = sw < -0.2 ? -0.09 : 0;
    const out = pose === 'walk' ? 0.03 : 0.07;
    const heel = add(ankle, [0, -0.045, -0.035]), ball = add(ankle, [s * out * 0.6, -0.062 + toeDrop, 0.13]), toe = add(ankle, [s * out, -0.07 + toeDrop, 0.2]);
    prims.push(
      limb(add(ankle, [0, 0, 0]), ball, 0.04, 0.034, { k: 0.03 }),
      blob(heel, [0.036, 0.036, 0.045], { k: 0.03, detail: true }),
      limb(ball, toe, 0.036, 0.024, { k: 0.02 }),
      limb(add(ball, [s * 0.025, -0.004, -0.01]), add(toe, [s * 0.03, -0.004, -0.035]), 0.026, 0.02, { k: 0.02, detail: true }),
    );
    bones.push([pelvis, hip], [hip, knee], [knee, ankle], [ankle, toe]);

    // Arm.
    const sh: Vec3 = [neck[0] + s * 0.215 * m, 2.03 + s * Math.sin(st) * 0.2, chest[2] - 0.01];
    const [aw, as] = P.arm[i], aDir = hang(s, aw + jit(), as), elbow = add(sh, aDir, 0.37);
    const raised = as > 1.5;
    const fDir: Vec3 = raised ? hang(s, aw, as + P.elbow[i]) : hang(s, aw + P.elbow[i], as * (P.elbow[i] > 1 ? -1.1 : 0.3));
    const wrist = add(elbow, fDir, 0.33);
    prims.push(
      limb(add(neck, [0, 0.03, -0.02]), add(sh, [-s * 0.03, 0.02, -0.01]), 0.06, 0.055 * m, { k: 0.12 }), // trapezius
      blob(add(sh, aDir, 0.03), [0.063 * m, 0.085 * m, 0.066 * m], { k: 0.09 }), // shoulder
      limb(sh, elbow, 0.06 * m, 0.045 * m, { k: 0.04 }),
      blob(add(mix(sh, elbow, 0.5), [0, 0, 0.014]), [0.045 * m, 0.1, 0.048 * m], { rot: [-aw, 0, s * as], k: 0.04, detail: true }), // biceps
      limb(elbow, wrist, 0.046 * m, 0.031, { k: 0.01 }),
      blob(mix(elbow, wrist, 0.28), [0.046 * m, 0.09, 0.046 * m], { rot: [-(aw + (raised ? 0 : P.elbow[i])), 0, s * as * 0.3], k: 0.04, detail: true }),
      blob([chest[0] + s * 0.085 * m, chest[1] + 0.07 + s * Math.sin(st) * 0.08, chest[2] + 0.088 * m], [0.1 * m, 0.066, 0.032 * m], { rot: [0, s * 0.25, s * 0.2], k: 0.06, detail: true }), // chest muscle
      limb(add(neck, [s * 0.02, -0.055, 0.075]), add(sh, [-s * 0.045, 0.02, 0.035]), 0.012, 0.012, { k: 0.05, detail: true }), // collarbone
      limb(add(neck, [s * 0.05, 0.12, -0.005]), add(neck, [s * 0.015, -0.05, 0.07]), 0.018, 0.014, { k: 0.03, detail: true }), // neck muscle
    );
    // Hand: palm, a wedge of fingers and the thumb.
    const palm = add(wrist, fDir, 0.085), tips = add(wrist, fDir, 0.235);
    const inward: Vec3 = [-s * 0.012, 0, 0.012];
    prims.push(
      limb(wrist, palm, 0.028, 0.042, { k: 0.015 }),
      limb(palm, add(add(wrist, fDir, 0.16), inward), 0.041, 0.03, { k: 0.02 }),
      ...[-1, 0, 1].map((f) => limb(add(add(wrist, fDir, 0.14), [0, 0, f * 0.024]), add(add(tips, inward, 2), [0, 0, f * 0.03]), 0.02, 0.014, { k: 0.008, detail: true })),
      limb(add(wrist, fDir, 0.035), add(add(wrist, fDir, 0.11), [-s * 0.01, 0, 0.062]), 0.022, 0.015, { k: 0.015, detail: true }),
    );
    bones.push([neck, sh], [sh, elbow], [elbow, wrist], [wrist, tips]);
  });

  // Head: skull ball, face wedge, and just enough features to show where it looks.
  const ct = Math.cos(P.turn), sn = Math.sin(P.turn);
  const h = (x: number, y: number, z: number): Vec3 => [head[0] + 1.1 * (x * ct + z * sn), head[1] + 1.1 * y, head[2] + 1.1 * (z * ct - x * sn)];
  const rot: Vec3 = [0, P.turn, 0];
  prims.push(
    blob(h(0, 0.045, -0.02), [0.117, 0.125, 0.147], { rot, k: 0.03 }),
    blob(h(0, -0.05, 0.035), [0.087, 0.128, 0.093], { rot, k: 0.05 }),
    limb(h(0, 0.015, 0.108), h(0, -0.04, 0.138), 0.01, 0.016, { k: 0.015, detail: true }),
    limb(h(-0.045, 0.028, 0.1), h(0.045, 0.028, 0.1), 0.014, 0.014, { k: 0.02, detail: true }),
    blob(h(0, -0.135, 0.08), [0.035, 0.028, 0.03], { rot, k: 0.03, detail: true }),
    limb(h(-0.028, -0.085, 0.121), h(0.028, -0.085, 0.121), 0.009, 0.009, { k: 0.012, detail: true }),
  );
  for (const s of [-1, 1]) prims.push(
    blob(h(s * 0.04, 0.0, 0.122), [0.024, 0.015, 0.02], { rot, op: 'carve', k: 0.02, detail: true }),
    blob(h(s * 0.107, -0.015, -0.01), [0.012, 0.034, 0.022], { rot, k: 0.01, detail: true }),
  );
  return { prims, bones };
}
