import * as THREE from 'three';
import { mulberry32, pick, range } from '../core/prng';

export type LatheParams = { profile: number[]; height: number; segments: number; seed?: number };

export const PROFILE_MIN = 0.05;
export const PROFILE_MAX = 1.2;
const clamp = (r: number) => Math.min(PROFILE_MAX, Math.max(PROFILE_MIN, r));

/** Scene params only hold scalars, so the profile is stored as "r1,r2,...". */
export const formatProfile = (p: number[]) => p.map((r) => +r.toFixed(3)).join(',');
export const parseProfile = (s: unknown): number[] =>
  String(s).split(',').map(Number).filter(Number.isFinite).map(clamp);

/** Classic vessel silhouettes: radii at equal heights, bottom to top, for a height of 2. */
const FAMILIES = [
  [0.34, 0.46, 0.62, 0.75, 0.78, 0.64, 0.36, 0.25, 0.27, 0.42], // amphora
  [0.44, 0.58, 0.63, 0.57, 0.4, 0.22, 0.17, 0.16, 0.18, 0.27], // long neck
  [0.42, 0.68, 0.8, 0.76, 0.58, 0.4, 0.35, 0.4, 0.52], // round belly
  [0.43, 0.44, 0.45, 0.46, 0.47, 0.48, 0.5, 0.58], // cylinder with lip
  [0.46, 0.33, 0.3, 0.33, 0.39, 0.46, 0.55, 0.68], // footed flare
  [0.42, 0.56, 0.7, 0.8, 0.78, 0.66, 0.46, 0.38, 0.34], // jar, rim turned in
];

/** A vessel family with seeded girth and belly-to-neck contrast. */
export function randomVaseProfile(seed: number): number[] {
  const rng = mulberry32(seed);
  const base = pick(rng, FAMILIES);
  const girth = range(rng, 0.85, 1.12);
  const contrast = range(rng, 0.85, 1.15);
  const widest = Math.max(...base);
  return base.map((r) => +clamp(girth * widest * (r / widest) ** contrast).toFixed(3));
}

/** Surface of revolution through a Catmull-Rom profile; closed bottom at y=0, open mouth with an inner wall. */
export function buildLatheGeometry({ profile, height, segments }: LatheParams): THREE.BufferGeometry {
  const rs = profile.length > 1 ? profile : [profile[0] ?? 0.5, profile[0] ?? 0.5];
  // The floor is not part of the curve: splining through the corner made a swollen ring around the foot.
  const pts = rs.map((r, i) => new THREE.Vector3(clamp(r), (height * i) / (rs.length - 1), 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const side = curve.getPoints(Math.max(16, rs.length * 8)).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y)));
  const pts2 = [new THREE.Vector2(0, 0), ...side];
  // Without an inner wall the far side of the mouth is culled and the rim looks cut off.
  const wall = 0.06;
  const inner = pts2.filter((p) => p.y > wall).reverse().map((p) => new THREE.Vector2(Math.max(0.01, p.x - wall), p.y));
  // LatheGeometry averages normals along the section; repeating a point keeps the foot and the rim crisp.
  pts2.splice(1, 0, side[0].clone());
  const lip = pts2[pts2.length - 1];
  pts2.push(lip.clone(), (inner[0] ?? lip).clone(), ...inner, new THREE.Vector2(0, wall));
  const g = new THREE.LatheGeometry(pts2, Math.max(3, Math.round(segments)));
  g.computeBoundingBox();
  return g.translate(0, -g.boundingBox!.min.y, 0);
}
