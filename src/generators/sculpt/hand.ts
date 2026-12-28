import type { Vec3 } from '../../state/scene';
import { mulberry32, range } from '../core/prng';
import { FLOOR_CUT, blob, limb, type Bone, type Prim, type Sculpture } from './sculpt';

export const HAND_POSES = ['relaxed', 'open', 'point', 'fist'] as const;
export type HandPose = (typeof HAND_POSES)[number];

const NAIL: Vec3 = [1.08, 0.95, 0.95];
/** Knuckle x and y, phalanx lengths, thickness: index to little finger. */
const FINGERS: [x: number, y: number, lens: Vec3, r: number][] = [
  [0.3, 1.28, [0.45, 0.28, 0.21], 0.115],
  [0.1, 1.34, [0.5, 0.32, 0.22], 0.118],
  [-0.1, 1.3, [0.46, 0.3, 0.22], 0.112],
  [-0.285, 1.18, [0.36, 0.21, 0.19], 0.097],
];
/** Bend of the three joints (radians), index to little finger. */
const CURL: Record<HandPose, Vec3[]> = {
  relaxed: [[0.25, 0.4, 0.25], [0.35, 0.5, 0.3], [0.45, 0.6, 0.35], [0.5, 0.6, 0.35]],
  open: [[0.02, 0.08, 0.05], [0, 0.06, 0.05], [0.02, 0.08, 0.05], [0.05, 0.1, 0.05]],
  point: [[0.05, 0.1, 0.06], [1.45, 2.1, 0.85], [1.5, 2.1, 0.85], [1.52, 2.05, 0.85]],
  fist: [[1.4, 2.1, 0.85], [1.46, 2.1, 0.85], [1.48, 2.1, 0.85], [1.5, 2.05, 0.85]],
};
const THUMB: Record<HandPose, Vec3[]> = {
  relaxed: [[0.3, 0.42, 0.1], [0.56, 0.78, 0.3], [0.66, 1.08, 0.42], [0.66, 1.33, 0.47]],
  open: [[0.3, 0.42, 0.08], [0.66, 0.72, 0.16], [0.92, 0.95, 0.2], [1.1, 1.14, 0.2]],
  point: [[0.28, 0.42, 0.08], [0.45, 0.76, 0.27], [0.32, 0.99, 0.48], [0.02, 1.04, 0.55]],
  fist: [[0.28, 0.42, 0.08], [0.46, 0.76, 0.28], [0.36, 0.98, 0.5], [0.05, 1.03, 0.57]],
};

/** Right hand standing on its wrist, fingers up, palm towards +z. About 2.4 tall. */
export function sculptHand(pose: HandPose, seed: number): Sculpture {
  const rng = mulberry32(seed);
  const prims: Prim[] = [], bones: Bone[] = [];
  const wrist: Vec3 = [0, 0.4, -0.02];
  prims.push(
    ...[-1, 1].flatMap((s) => [
      limb([s * 0.17, -0.3, -0.02], [s * 0.145, 0.36, -0.02], 0.185, 0.15, { k: 0.12 }), // forearm
      limb([s * 0.145, 0.36, -0.02], [s * 0.22, 0.75, -0.01], 0.15, 0.15, { k: 0.1 }),
    ]),
    limb([0, -0.3, -0.02], [0, 0.5, -0.02], 0.18, 0.15, { k: 0.1 }), // fills the forearm between its two bones
    blob([0.01, 0.86, -0.01], [0.44, 0.52, 0.17], { k: 0.16 }),
    blob([0.22, 0.68, 0.1], [0.2, 0.33, 0.17], { rot: [0, 0, -0.45], k: 0.12 }), // thumb mound
    blob([-0.27, 0.66, 0.07], [0.15, 0.34, 0.14], { k: 0.12 }), // heel of the hand
    limb([-0.3, 1.1, 0.05], [0.3, 1.2, 0.06], 0.1, 0.11, { k: 0.1 }), // pad under the fingers
    blob([0, 0.88, 0.26], [0.16, 0.26, 0.09], { op: 'carve', k: 0.14 }), // hollow of the palm
    limb([-0.2, 0.43, 0.24], [0.2, 0.43, 0.24], 0.02, 0.02, { op: 'carve', k: 0.05, detail: true }),
  );
  bones.push([[0, 0.05, 0], wrist]);
  // Closed fingers press against the flesh of the palm: no hollow inside.
  if (pose === 'fist' || pose === 'point') prims.push(limb([-0.24, 1.08, 0.2], [pose === 'fist' ? 0.26 : 0.1, 1.14, 0.22], 0.17, 0.19, { k: 0.06, detail: true }));
  FINGERS.forEach(([x, y, lens, thin], f) => {
    let p: Vec3 = [x, y, 0], a = 0;
    const closed = CURL[pose][f][1] > 1.5, r = thin * (closed ? 1.1 : 1); // bent flesh bulges
    const splay = closed ? 0 : (pose === 'open' ? 0.2 : 0.07) * ((x - 0.01) / 0.33) + range(rng, -0.03, 0.03);
    bones.push([wrist, p]);
    prims.push(limb([x * 0.55, 0.62, -0.1], [x, y - 0.03, -0.05], 0.07, r * 0.9, { k: 0.12 }), blob([x, y, -0.03], [r * 0.98, r, r], { k: 0.05, detail: true }));
    lens.forEach((len, i) => {
      a += CURL[pose][f][i] * (pose === 'relaxed' ? range(rng, 0.7, 1.3) : 1);
      const dir: Vec3 = [Math.sin(splay) * Math.cos(a), Math.cos(splay) * Math.cos(a), Math.sin(a)];
      const q: Vec3 = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
      const r0 = r * (1 - 0.09 * i), r1 = r * (closed ? 0.97 - 0.06 * i : 0.91 - 0.1 * i);
      prims.push(limb(p, q, r0, i === 2 ? r1 * 0.95 : r1, { k: i ? 0.006 : 0.05 }));
      const back: Vec3 = [0, -Math.sin(a), Math.cos(a)]; // towards the palm side
      if (i < 2) prims.push(limb([q[0] - r, q[1] + back[1] * r * 1.02, q[2] + back[2] * r * 1.02], [q[0] + r, q[1] + back[1] * r * 1.02, q[2] + back[2] * r * 1.02], 0.008, 0.008, { op: 'carve', k: 0.035, detail: true })); // crease
      // Fleshy pad of each segment.
      const mid: Vec3 = [p[0] + dir[0] * len * 0.55, p[1] + dir[1] * len * 0.55, p[2] + dir[2] * len * 0.55];
      prims.push(blob([mid[0], mid[1] + back[1] * r0 * 0.26, mid[2] + back[2] * r0 * 0.26], [r0 * 0.86, len * 0.44, r0 * 0.78], { rot: [a, 0, -splay], k: 0.02, detail: true }));
      if (i === 2) {
        const n: Vec3 = [p[0] + dir[0] * len * 0.82, p[1] + dir[1] * len * 0.82, p[2] + dir[2] * len * 0.82];
        prims.push(blob([n[0], n[1] - back[1] * r1 * 0.78, n[2] - back[2] * r1 * 0.78], [r1 * 0.62, len * 0.4, r1 * 0.26], { rot: [a, 0, -splay], k: 0.006, detail: true, tint: NAIL }));
      }
      bones.push([p, q]);
      p = q;
    });
  });
  const t = THUMB[pose], tr = [0.15, 0.13, 0.115, 0.085];
  for (let i = 0; i < 3; i++) {
    prims.push(limb(t[i], t[i + 1], tr[i], tr[i + 1], { k: i ? 0.006 : 0.12 }));
    bones.push([t[i], t[i + 1]]);
  }
  if (t[3][1] > 1.2 || t[3][0] > 0.5) prims.push(blob([t[3][0] * 0.93 + t[2][0] * 0.07, t[3][1] - 0.02, t[3][2] - 0.075], [0.05, 0.075, 0.025], { rot: [0.2, 0, Math.atan2(t[2][0] - t[3][0], t[3][1] - t[2][1])], k: 0.006, detail: true, tint: NAIL }));
  bones.push([wrist, t[0]]);
  // Web between thumb and index finger.
  prims.push(limb([0.36, 0.98, 0.04], [t[1][0] - 0.04, t[1][1] + 0.05, t[1][2] - 0.04], 0.07, 0.07, { k: 0.12 }));
  prims.push(FLOOR_CUT);
  return { prims, bones };
}
