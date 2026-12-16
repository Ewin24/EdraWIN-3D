import type { Vec3 } from '../state/scene';

const D2R = Math.PI / 180;

/** Unit vector from the target towards the light. Azimuth 0 = +Z, 90 = +X. */
export function angleToDirection(azimuth: number, elevation: number): Vec3 {
  const az = azimuth * D2R, el = elevation * D2R;
  return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
}

export function directionToAngle([x, y, z]: Vec3): [number, number] {
  const len = Math.hypot(x, y, z) || 1;
  const az = (Math.atan2(x, z) / D2R + 360) % 360;
  return [az, Math.asin(Math.max(-1, Math.min(1, y / len))) / D2R];
}

/** Light direction so the highlight lands where the view ray v (camera -> surface) hits normal n: reflect(-v, n). */
export function reflectDirection(v: Vec3, n: Vec3): Vec3 {
  const d = -(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]); // dot(-v, n)
  return [2 * d * n[0] + v[0], 2 * d * n[1] + v[1], 2 * d * n[2] + v[2]];
}
