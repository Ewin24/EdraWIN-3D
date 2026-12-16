import * as THREE from 'three';
import { mulberry32 } from '../core/prng';
import type { Vec3 } from '../../state/scene';

type Spec = { min: number; max: number; step: number; default: number };

// Proportions are multipliers around 1 (average adult head); ranges stay anatomically plausible.
export const HEAD_PARAM_SPECS = {
  skullWidth: { min: 0.85, max: 1.15, step: 0.01, default: 1 },
  jaw: { min: 0.7, max: 1.3, step: 0.01, default: 1 },
  cheekbones: { min: 0.5, max: 1.5, step: 0.01, default: 1 },
  noseLength: { min: 0.6, max: 1.4, step: 0.01, default: 1 },
  noseWidth: { min: 0.7, max: 1.4, step: 0.01, default: 1 },
  eyeSize: { min: 0.7, max: 1.3, step: 0.01, default: 1 },
  eyeSpacing: { min: 0.8, max: 1.2, step: 0.01, default: 1 },
  lips: { min: 0.5, max: 1.6, step: 0.01, default: 1 },
  ears: { min: 0.6, max: 1.4, step: 0.01, default: 1 },
  chin: { min: 0.7, max: 1.3, step: 0.01, default: 1 },
  detail: { min: 1, max: 6, step: 1, default: 3 },
} satisfies Record<string, Spec>;

export type HeadParams = { [K in keyof typeof HEAD_PARAM_SPECS]: number } & { faceted: boolean; guides: boolean };

export const defaultHeadParams = (): HeadParams => ({
  ...(Object.fromEntries(Object.entries(HEAD_PARAM_SPECS).map(([k, s]) => [k, s.default])) as Omit<HeadParams, 'faceted' | 'guides'>),
  faceted: false,
  guides: false,
});

/** Merge a stored object's loose params over the defaults. */
export function headParamsFrom(rec: Record<string, number | string | boolean>): HeadParams {
  const p = defaultHeadParams() as Record<string, unknown>;
  for (const k of Object.keys(p)) if (typeof rec[k] === typeof p[k]) p[k] = rec[k];
  return p as HeadParams;
}

/** RF-31: random but plausible face; mean of two uniforms biases toward average proportions. */
export function randomHeadParams(seed: number): HeadParams {
  const rng = mulberry32(seed);
  const p = defaultHeadParams();
  for (const k of Object.keys(HEAD_PARAM_SPECS) as (keyof typeof HEAD_PARAM_SPECS)[]) {
    if (k === 'detail') continue;
    const s = HEAD_PARAM_SPECS[k];
    p[k] = Math.round((s.min + ((rng() + rng()) / 2) * (s.max - s.min)) / s.step) * s.step;
    p[k] = Math.min(s.max, Math.max(s.min, +p[k].toFixed(4)));
  }
  return p;
}

const g = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Deform a unit-sphere direction (facing +Z, y up) into head space (chin ~ -0.95, crown ~ +0.95). */
function deform(p: HeadParams, ux: number, uy: number, uz: number): Vec3 {
  let x = ux * 0.78 * p.skullWidth;
  let y = uy * 0.95;
  let z = uz * 0.9;
  const front = smooth(0.1, 0.8, uz);
  const sx = Math.sign(ux) || 1;
  const ax = Math.abs(x);
  // Jaw wedge: lower half narrows to the chin, jaw scales its width.
  const low = smooth(0, 0.85, -uy);
  x *= (1 - 0.35 * low * low) * (1 + (p.jaw - 1) * low);
  y -= (p.chin - 1) * 0.12 * smooth(0.5, 1, -uy);
  z += 0.1 * p.chin * g(uy + 0.8, 0.15) * front;
  // Cheekbones, brow ridge.
  x += sx * 0.1 * p.cheekbones * g(ax - 0.5, 0.15) * g(y + 0.1, 0.15) * front;
  z += 0.08 * g(y - 0.2, 0.08) * front;
  // Eye sockets (dents).
  const ex = 0.3 * p.eyeSpacing;
  z -= 0.07 * g(ax - ex, 0.1 * p.eyeSize) * g(y - 0.08, 0.09 * p.eyeSize) * front;
  // Nose wedge on the midline, tip near y = -0.3.
  z += 0.32 * p.noseLength * g(x, 0.07 * p.noseWidth) * g(y + 0.22, 0.22) * smooth(-0.35, 0.1, y) * front;
  // Lips: two soft bulges.
  z += 0.06 * p.lips * g(x, 0.18) * (g(y + 0.58, 0.045) + 0.8 * g(y + 0.7, 0.05)) * front;
  // Ears on the sides at eye-to-nose height.
  x += sx * 0.14 * p.ears * g(y + 0.05, 0.2) * g(z + 0.05, 0.18) * smooth(0.85, 1, Math.abs(ux));
  return [x, y, z];
}

function build(p: HeadParams) {
  const d = Math.round(p.detail);
  const [w, h] = p.faceted ? [6 + 2 * d, 4 + 2 * d] : [12 * d, 8 * d];
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, w, h);
  if (p.faceted) geo = geo.toNonIndexed();
  const a = geo.getAttribute('position') as THREE.BufferAttribute;
  let minY = Infinity;
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = deform(p, a.getX(i), a.getY(i), a.getZ(i));
    a.setXYZ(i, x, y, z);
    minY = Math.min(minY, y);
  }
  for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) - minY);
  geo.computeVertexNormals();
  return { geo, dy: -minY };
}

export const buildHeadGeometry = (p: HeadParams): THREE.BufferGeometry => build(p).geo;

/** RF-33: Loomis construction polylines in head space (same frame as the geometry). */
export function loomisGuides(p: HeadParams) {
  const { geo, dy } = build(p);
  geo.dispose();
  const N = 32;
  const pt = (ux: number, uy: number, uz: number): Vec3 => {
    const [x, y, z] = deform(p, ux, uy, uz);
    return [x + ux * 0.015, y + dy + uy * 0.015, z + uz * 0.015]; // lift off the surface
  };
  const arc = (f: (t: number) => Vec3) => Array.from({ length: N + 1 }, (_, i) => f(i / N));
  const parallel = (uy: number) => {
    const r = Math.sqrt(1 - uy * uy);
    return arc((t) => pt(r * Math.sin((t - 0.5) * Math.PI), uy, r * Math.cos((t - 0.5) * Math.PI)));
  };
  const R = 1.02;
  return {
    circle: arc((t) => [0, dy + R * 0.95 * Math.sin(t * 2 * Math.PI), R * 0.9 * Math.cos(t * 2 * Math.PI)] as Vec3),
    midline: arc((t) => pt(0, Math.sin((t - 0.5) * Math.PI), Math.cos((t - 0.5) * Math.PI))),
    browLine: parallel(0.2),
    noseLine: parallel(-0.35),
    chinLine: parallel(-0.8),
  };
}
