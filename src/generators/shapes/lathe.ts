import * as THREE from 'three';
import { int, mulberry32, range } from '../core/prng';

export type LatheParams = { profile: number[]; height: number; segments: number; seed?: number };

export const PROFILE_MIN = 0.05;
export const PROFILE_MAX = 1.2;
const clamp = (r: number) => Math.min(PROFILE_MAX, Math.max(PROFILE_MIN, r));

/** Scene params only hold scalars, so the profile is stored as "r1,r2,...". */
export const formatProfile = (p: number[]) => p.map((r) => +r.toFixed(3)).join(',');
export const parseProfile = (s: unknown): number[] =>
  String(s).split(',').map(Number).filter(Number.isFinite).map(clamp);

/** 6..9 radii bottom to top, random walk: wide belly, narrower neck. */
export function randomVaseProfile(seed: number): number[] {
  const rng = mulberry32(seed);
  const n = int(rng, 6, 9);
  const out: number[] = [];
  let r = range(rng, 0.4, 0.8);
  for (let i = 0; i < n; i++) {
    r = clamp(r + range(rng, -0.3, 0.3) - (i > n / 2 ? 0.06 : 0));
    out.push(+r.toFixed(3));
  }
  return out;
}

/** Surface of revolution through a Catmull-Rom profile; closed bottom at y=0, open mouth with an inner wall. */
export function buildLatheGeometry({ profile, height, segments }: LatheParams): THREE.BufferGeometry {
  const rs = profile.length ? profile : [0.5, 0.5];
  const pts = [new THREE.Vector3(0, 0, 0)];
  rs.forEach((r, i) => pts.push(new THREE.Vector3(clamp(r), (height * i) / Math.max(1, rs.length - 1), 0)));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const pts2 = curve.getPoints(Math.max(16, rs.length * 8)).map((p) => new THREE.Vector2(Math.max(0, p.x), Math.max(0, p.y)));
  // Without an inner wall the far side of the mouth is culled and the rim looks cut off.
  const wall = 0.06;
  const inner = pts2.filter((p) => p.y > wall).reverse().map((p) => new THREE.Vector2(Math.max(0.01, p.x - wall), p.y));
  pts2.push(...inner, new THREE.Vector2(0, wall));
  const g = new THREE.LatheGeometry(pts2, Math.max(3, Math.round(segments)));
  g.computeBoundingBox();
  return g.translate(0, -g.boundingBox!.min.y, 0);
}
