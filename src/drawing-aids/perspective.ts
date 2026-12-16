import type { Vec3 } from '../state/scene';

type In = { position: Vec3; target: Vec3; fovDeg: number; w: number; h: number; perspective: boolean };
export type Vp = { axis: 'x' | 'z'; x: number; y: number };
export type Aids = { horizonY: number | null; vps: Vp[] };

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Screen position (px) of the point at infinity in world direction `d`; null when parallel to the image plane. */
export function projectAids(i: In): Aids {
  if (!i.perspective) return { horizonY: null, vps: [] };
  const f = norm(sub(i.target, i.position));
  const right = norm(cross(f, [0, 1, 0]));
  const up = cross(right, f);
  const t = Math.tan((i.fovDeg * Math.PI) / 360);
  const aspect = i.w / i.h;
  // Point at infinity along d; uses -d when d points behind the camera.
  const at = (d: Vec3) => {
    let z = dot(d, f);
    if (Math.abs(z) < 1e-6) return null;
    const s = z > 0 ? 1 : -1;
    z *= s;
    return { x: i.w / 2 + (((s * dot(d, right)) / z / (t * aspect)) * i.w) / 2, y: i.h / 2 - (((s * dot(d, up)) / z / t) * i.h) / 2 };
  };
  const hd = norm([f[0], 0, f[2]]);
  const horizon = Math.hypot(f[0], f[2]) < 1e-6 ? null : at(hd);
  const vps: Vp[] = [];
  for (const [axis, d] of [['x', [1, 0, 0]], ['z', [0, 0, 1]]] as [('x' | 'z'), Vec3][]) {
    const p = at(d);
    if (p) vps.push({ axis, ...p });
  }
  return { horizonY: horizon?.y ?? null, vps };
}
