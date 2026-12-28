import * as THREE from 'three';
import type { Vec3 } from '../../state/scene';

/**
 * Organic forms: simple volumes (limbs, blobs) melted into one continuous skin, like clay.
 * The volumes form a signed distance field that is meshed with surface nets.
 */
export type Prim = {
  dist: (x: number, y: number, z: number) => number;
  /** Bounding sphere, to skip far volumes. */
  center: Vec3;
  radius: number;
  op: 'add' | 'carve' | 'paint'; // paint only tints the surface it touches
  /** Blend distance: how softly it melts into the previous volumes. */
  k: number;
  /** Small features, left out of the simplified versions. */
  detail: boolean;
  tint?: Vec3;
  /** The same volume with only the pieces closer than `reach` to a point. */
  near?: (at: Vec3, reach: number) => Prim;
};
type Opts = Partial<Pick<Prim, 'op' | 'k' | 'detail' | 'tint'>> & {
  /** Keeps only the half space dot(p, n) < o. */
  clip?: { n: Vec3; o: number };
};
export type Bone = [Vec3, Vec3];
export type Sculpture = { prims: Prim[]; bones: Bone[] };

/** Same as Math.hypot, which is many times slower and runs here millions of times. */
const len = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

const finish = (dist: Prim['dist'], center: Vec3, radius: number, { clip, ...o }: Opts): Prim => ({
  op: 'add',
  k: 0.05,
  detail: false,
  ...o,
  center,
  radius,
  dist: clip ? (x, y, z) => {
    const a = dist(x, y, z), b = x * clip.n[0] + y * clip.n[1] + z * clip.n[2] - clip.o, h = Math.max(0.02 - Math.abs(a - b), 0);
    return Math.max(a, b) + h * h * 12.5; // slightly rounded edge: sharp ones mesh jagged
  } : dist,
});

/** Tapered capsule from a (radius ra) to b (radius rb). */
export function limb(a: Vec3, b: Vec3, ra: number, rb: number, o: Opts = {}): Prim {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr;
  const center: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const radius = Math.sqrt(l2) / 2 + Math.max(ra, rb);
  if (a2 <= 1e-9) {
    const [c, r] = ra > rb ? [a, ra] : [b, rb];
    return finish((x, y, z) => len(x - c[0], y - c[1], z - c[2]) - r, center, radius, o);
  }
  const il2 = 1 / l2, s = Math.sign(rr) * rr * rr;
  return finish((x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = px * bx + py * by + pz * bz, g = h - l2;
    const qx = px * l2 - bx * h, qy = py * l2 - by * h, qz = pz * l2 - bz * h;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = h * h * l2, z2 = g * g * l2, k = s * x2;
    if (Math.sign(g) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(h) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + h * rr) * il2 - ra;
  }, center, radius, o);
}

/** Ellipsoid with half sizes r, rotated by Euler XYZ angles. */
export function blob(c: Vec3, r: Vec3, o: Opts & { rot?: Vec3 } = {}): Prim {
  const { rot, ...rest } = o;
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))).elements;
  const i = r.map((v) => 1 / v), j = r.map((v) => 1 / (v * v)), least = Math.min(...r);
  return finish((x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    // Transposed rotation = inverse.
    const u = px * m[0] + py * m[1] + pz * m[2], v = px * m[4] + py * m[5] + pz * m[6], w = px * m[8] + py * m[9] + pz * m[10];
    const k1 = len(u * j[0], v * j[1], w * j[2]);
    if (k1 < 1e-9) return -least;
    const k0 = len(u * i[0], v * i[1], w * i[2]);
    return (k0 * (k0 - 1)) / k1;
  }, c, Math.max(...r), rest);
}

/** Flat cut with a soft edge: removes everything below y = 0. Add it last. */
export const FLOOR_CUT: Prim = { dist: (_x, y) => y, center: [0, 0, 0], radius: 1e3, op: 'carve', k: 0.03, detail: false };

/** One continuous curved tube through points with their radii. */
export function chain(through: Vec3[], widths: number[], { fine = 3, ...o }: Opts & { /** Straight pieces between two points. */ fine?: number } = {}): Prim {
  const curve = new THREE.CatmullRomCurve3(through.map((p) => new THREE.Vector3(...p)));
  const n = (through.length - 1) * fine, pts: Vec3[] = [], radii: number[] = [];
  for (let i = 0; i <= n; i++) {
    const j = Math.min(Math.floor(i / fine), widths.length - 2);
    pts.push(curve.getPoint(i / n).toArray());
    radii.push(widths[j] + (widths[j + 1] - widths[j]) * (i / fine - j));
  }
  const parts = pts.slice(1).map((p, i) => limb(pts[i], p, radii[i], radii[i + 1]));
  const box = new THREE.Box3().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
  const c = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2 + Math.max(...radii);
  const tube = (parts: Prim[]) => finish((x, y, z) => {
    let d = Infinity;
    // A piece whose bounding sphere is farther than the best so far cannot win.
    for (const { center: c, radius, dist } of parts) if (len(x - c[0], y - c[1], z - c[2]) - radius < d) d = Math.min(d, dist(x, y, z));
    return d;
  }, [c.x, c.y, c.z], radius, o);
  return { ...tube(parts), near: (at, reach) => tube(parts.filter((p) => p.dist(...at) < reach)) };
}

/** Both sides of a symmetric form: `f` receives +1 and -1 to multiply x with. */
export const both = <T>(f: (s: 1 | -1) => T[]): T[] => [...f(1), ...f(-1)];

function evaluate(prims: Prim[], x: number, y: number, z: number, color?: number[], soft = 0): number {
  let d = 1e3;
  for (const p of prims) {
    const e = p.dist(x, y, z), k = p.k;
    if (color && p.op !== 'carve') {
      // The volume that shapes the surface here also gives it its colour.
      const t = Math.max(0, Math.min(1, p.op === 'paint' ? 1 - e / soft : 0.5 + (d - e) / Math.max(k, soft)));
      for (let a = 0; a < 3; a++) color[a] += ((p.tint?.[a] ?? 1) - color[a]) * t;
    }
    if (p.op === 'paint') continue;
    if (p.op === 'add') {
      const h = k > 0 ? Math.max(k - Math.abs(d - e), 0) / k : 0;
      d = Math.min(d, e) - (h * h * k) / 4;
    } else {
      const h = k > 0 ? Math.max(k - Math.abs(d + e), 0) / k : 0;
      d = Math.max(d, -e) + (h * h * k) / 4;
    }
  }
  return d;
}

/** Signed distance to the finished form (negative inside). */
export const distanceTo = (prims: Prim[], [x, y, z]: Vec3): number => evaluate(prims, x, y, z);

/** The main volumes on their own, not melted together: how a drawing starts. */
export const simpleVolumes = (prims: Prim[]): Prim[] =>
  prims.filter((p) => p === FLOOR_CUT || (p.op === 'add' && !p.detail)).map((p) => ({ ...p, k: 0, tint: undefined }));

const BLOCK = 8;

function unit(v: number[]) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  for (let a = 0; a < 3; a++) v[a] /= l;
}

/** Meshes the form with cells of size `cell`. `faceted` gives flat planes. */
export function sculptGeometry(prims: Prim[], cell: number, faceted = false): THREE.BufferGeometry {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of prims) {
    if (p.op !== 'add') continue;
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], p.center[a] - p.radius - 2 * cell);
      hi[a] = Math.max(hi[a], p.center[a] + p.radius + 2 * cell);
    }
  }
  const [bx, by, bz] = lo.map((l, a) => Math.max(1, Math.ceil((hi[a] - l) / (cell * BLOCK))));
  const nx = bx * BLOCK, ny = by * BLOCK, nz = bz * BLOCK;
  const field = new Float32Array(nx * ny * nz);
  const lists: (Prim[] | null)[] = [];
  const half = (BLOCK * cell * Math.sqrt(3)) / 2;
  for (let k = 0; k < bz; k++)
    for (let j = 0; j < by; j++)
      for (let i = 0; i < bx; i++) {
        const c = [i, j, k].map((v, a) => lo[a] + (v + 0.5) * BLOCK * cell);
        const reach = (p: Prim) => p.k + half * 1.5 + 2 * cell;
        const near = prims
          .filter((p) => len(p.center[0] - c[0], p.center[1] - c[1], p.center[2] - c[2]) < p.radius + p.k + half + 2 * cell && p.dist(c[0], c[1], c[2]) < reach(p))
          .map((p) => p.near?.(c as Vec3, reach(p)) ?? p);
        // Fully inside or outside: no surface here. 1.5 covers the inexact ellipsoid distance.
        const d = near.some((p) => p.op === 'add') ? evaluate(near, c[0], c[1], c[2]) : 1;
        const skip = !near.some((p) => p.op === 'add') || Math.abs(d) > half * 1.5 + 2 * cell;
        lists.push(skip ? null : near);
        for (let z = k * BLOCK; z < (k + 1) * BLOCK; z++)
          for (let y = j * BLOCK; y < (j + 1) * BLOCK; y++)
            for (let x = i * BLOCK; x < (i + 1) * BLOCK; x++)
              field[(z * ny + y) * nx + x] = skip ? d : evaluate(near, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
      }

  const ids = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], index: number[] = [];
  const step = [1, nx, nx * ny];
  const tinted = prims.some((p) => p.tint);
  const e = cell * 0.25, g = [0, 0, 0];
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        const o = (z * ny + y) * nx + x;
        let mask = 0;
        for (let q = 0; q < 8; q++) if (field[o + (q & 1) + (q & 2 ? nx : 0) + (q & 4 ? nx * ny : 0)] < 0) mask |= 1 << q;
        if (mask === 0 || mask === 255) continue;
        // Vertex: mean of the edge crossings, then pulled onto the surface along the gradient.
        const v = [0, 0, 0];
        let n = 0;
        for (let q = 0; q < 8; q++)
          for (let a = 0; a < 3; a++) {
            const r = q | (1 << a);
            if (r === q || ((mask >> q) & 1) === ((mask >> r) & 1)) continue;
            const at = (m: number) => field[o + (m & 1) + (m & 2 ? nx : 0) + (m & 4 ? nx * ny : 0)];
            const t = at(q) / (at(q) - at(r));
            for (let b = 0; b < 3; b++) v[b] += ((q >> b) & 1) + (b === a ? t : 0);
            n++;
          }
        const p = [x, y, z].map((c, a) => lo[a] + (c + v[a] / n) * cell);
        const list = lists[(Math.floor(z / BLOCK) * by + Math.floor(y / BLOCK)) * bx + Math.floor(x / BLOCK)] ?? prims;
        // Rough gradient from the cell corners to land on the surface, precise one for the normal.
        for (let a = 0; a < 3; a++) {
          g[a] = 0;
          for (let q = 0; q < 8; q++) g[a] += ((q >> a) & 1 ? 1 : -1) * field[o + (q & 1) + (q & 2 ? nx : 0) + (q & 4 ? nx * ny : 0)];
        }
        unit(g);
        const c = [1, 1, 1];
        const d = Math.max(-cell, Math.min(cell, evaluate(list, p[0], p[1], p[2], tinted ? c : undefined, cell)));
        for (let a = 0; a < 3; a++) p[a] -= g[a] * d;
        const [p0, p1, p2] = p;
        const A = evaluate(list, p0 + e, p1 - e, p2 - e), B = evaluate(list, p0 - e, p1 - e, p2 + e);
        const C = evaluate(list, p0 - e, p1 + e, p2 - e), D = evaluate(list, p0 + e, p1 + e, p2 + e);
        g[0] = A - B - C + D;
        g[1] = -A - B + C + D;
        g[2] = -A + B - C + D;
        unit(g);
        ids[o] = pos.length / 3;
        pos.push(p[0], p[1], p[2]);
        nor.push(g[0], g[1], g[2]);
        if (tinted) col.push(c[0], c[1], c[2]);
      }
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const o = (z * ny + y) * nx + x;
        const inside = field[o] < 0;
        for (let a = 0; a < 3; a++) {
          if (field[o + step[a]] < 0 === inside) continue;
          const u = step[(a + 1) % 3], w = step[(a + 2) % 3];
          const [q0, q1, q2, q3] = [ids[o], ids[o - u], ids[o - u - w], ids[o - w]];
          if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
          if (inside) index.push(q0, q1, q2, q0, q2, q3);
          else index.push(q0, q2, q1, q0, q3, q2);
        }
      }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (tinted) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  if (faceted) {
    geo = geo.toNonIndexed();
    geo.computeVertexNormals();
  }
  return geo;
}

/** Moves a geometry (and reports by how much) so it rests on y = 0. */
export function ground(geo: THREE.BufferGeometry): number {
  geo.computeBoundingBox();
  const dy = -geo.boundingBox!.min.y;
  geo.translate(0, dy, 0);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return dy;
}
