import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  // RF-34 expression weights (morph target influences, not geometry).
  smile: { min: 0, max: 1, step: 0.01, default: 0 },
  anger: { min: 0, max: 1, step: 0.01, default: 0 },
  surprise: { min: 0, max: 1, step: 0.01, default: 0 },
} satisfies Record<string, Spec>;

type Flags = 'faceted' | 'guides' | 'neck' | 'torso';
export type HeadParams = { [K in keyof typeof HEAD_PARAM_SPECS]: number } & { [K in Flags]: boolean };

export const EXPRESSIONS = ['smile', 'anger', 'surprise'] as const;

export const defaultHeadParams = (): HeadParams => ({
  ...(Object.fromEntries(Object.entries(HEAD_PARAM_SPECS).map(([k, s]) => [k, s.default])) as Omit<HeadParams, Flags>),
  faceted: false,
  guides: false,
  neck: false,
  torso: false,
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
    if (k === 'detail' || (EXPRESSIONS as readonly string[]).includes(k)) continue;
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

// Head sections from chin to crown: height, half width, front z, back z (average adult, chin -0.95, crown 0.95).
const SECTIONS = [
  [-0.95, 0, 0.6, 0.6],
  [-0.9, 0.2, 0.74, 0.38],
  [-0.8, 0.31, 0.79, 0.15],
  [-0.65, 0.43, 0.78, -0.1],
  [-0.5, 0.52, 0.78, -0.35],
  [-0.35, 0.59, 0.79, -0.55],
  [-0.15, 0.64, 0.8, -0.72],
  [0.05, 0.67, 0.8, -0.83],
  [0.25, 0.7, 0.82, -0.9],
  [0.45, 0.7, 0.78, -0.91],
  [0.65, 0.63, 0.63, -0.84],
  [0.8, 0.48, 0.41, -0.66],
  [0.9, 0.31, 0.16, -0.43],
  [0.95, 0, -0.12, -0.12],
].map(([y, ...v]) => ({ t: Math.asin(y / 0.95), v }));

/** Catmull-Rom over SECTIONS by latitude, so the outline has no visible corners. */
function section(t: number): number[] {
  let k = 1;
  while (k < SECTIONS.length - 1 && t > SECTIONS[k].t) k++;
  const at = (i: number) => SECTIONS[Math.min(SECTIONS.length - 1, Math.max(0, i))];
  const [a, b, c, d] = [at(k - 2), at(k - 1), at(k), at(k + 1)];
  const h = c.t - b.t, u = Math.min(1, Math.max(0, (t - b.t) / h)), u2 = u * u, u3 = u2 * u;
  return b.v.map((bv, i) => {
    const m0 = ((c.v[i] - a.v[i]) / (c.t - a.t)) * h, m1 = ((d.v[i] - bv) / (d.t - b.t)) * h;
    return (2 * u3 - 3 * u2 + 1) * bv + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c.v[i] + (u3 - u2) * m1;
  });
}

/** Cosine of the angle around the head: 1 = face, -1 = nape. */
const facing = (ux: number, uz: number) => {
  const r = Math.hypot(ux, uz);
  return r < 1e-6 ? 1 : uz / r;
};

/** Deform a unit-sphere direction (facing +Z, y up) into head space (chin ~ -0.95, crown ~ +0.95). */
function deform(p: HeadParams, ux: number, uy: number, uz: number): Vec3 {
  let y = uy * 0.95;
  const [w, zf, zb] = section(Math.asin(Math.min(1, Math.max(-1, uy))));
  const c = facing(ux, uz), s = Math.sign(ux) * Math.sqrt(Math.max(0, 1 - c * c));
  // Slightly squared sections: a face has a front plane and side planes.
  const k = (Math.abs(s) ** 2.4 + Math.abs(c) ** 2.4) ** (-1 / 2.4);
  const jaw = 1 + (p.jaw - 1) * smooth(0.1, 0.55, -y);
  let x = s * k * w * p.skullWidth * jaw;
  let z = (zf + zb) / 2 + (c * k * (zf - zb)) / 2;
  const front = smooth(0.15, 0.7, c);
  const sx = Math.sign(ux) || 1;
  const ax = Math.abs(x);
  // Temples, cheekbones, brow ridge.
  x -= sx * 0.03 * g(y - 0.3, 0.12) * smooth(0.2, 0.6, c) * smooth(0.5, 0.8, Math.abs(s));
  const cheek = p.cheekbones * g(ax - 0.44, 0.12) * g(y + 0.1, 0.1) * front;
  x += sx * 0.05 * cheek;
  z += 0.05 * cheek;
  z += 0.05 * g(ax - 0.24, 0.16) * g(y - 0.18, 0.055) * front;
  // Eyes: a wide socket with the eyeball inside, split by the lid line.
  const ex = ax - 0.27 * p.eyeSpacing;
  z -= 0.13 * g(ex, 0.13) * g(y - 0.03, 0.085) * front;
  z += 0.1 * g(ex, 0.075 * p.eyeSize) * g(y - 0.01, 0.055 * p.eyeSize) * front;
  z -= 0.03 * g(ex, 0.08 * p.eyeSize) * g(y + 0.005, 0.016) * front;
  // Nose: the ridge grows from between the eyes to the tip, then cuts back under it; wings at the sides.
  const ridge = smooth(0.2, -0.24, y) * smooth(-0.36, -0.27, y);
  const down = smooth(0.15, -0.25, y);
  z += (0.05 + 0.2 * p.noseLength) * ridge * g(x, (0.045 + 0.03 * down) * p.noseWidth) * front;
  z += 0.08 * g(ax - 0.1 * p.noseWidth, 0.035) * g(y + 0.27, 0.04) * front;
  // Mouth: two lips, the line between them, and the hollow above the chin.
  z += p.lips * (0.05 * g(x, 0.13) * g(y + 0.495, 0.03) + 0.055 * g(x, 0.11) * g(y + 0.59, 0.035)) * front;
  z -= 0.04 * g(x, 0.15) * g(y + 0.54, 0.018) * front;
  z -= 0.03 * g(ax - 0.21, 0.035) * g(y + 0.54, 0.04) * front;
  z -= 0.04 * g(x, 0.2) * g(y + 0.69, 0.045) * front;
  z += 0.05 * p.chin * g(x, 0.14) * g(y + 0.82, 0.07) * front;
  y -= (p.chin - 1) * 0.15 * smooth(0.55, 0.9, -y);
  // Ears, between the brow and the base of the nose.
  x += sx * 0.13 * p.ears * g(y + 0.06, 0.12) * g(z + 0.08, 0.075) * smooth(0.8, 0.95, Math.abs(s));
  return [x, y, z];
}

/** RF-34: offset added on top of deform() for one expression at full weight (head space, same frame). */
function expressionOffset(kind: (typeof EXPRESSIONS)[number], [x, y]: Vec3, uz: number): Vec3 {
  const front = smooth(0.1, 0.8, uz);
  const sx = Math.sign(x) || 1;
  const ax = Math.abs(x);
  if (kind === 'smile') {
    const corner = g(ax - 0.2, 0.08) * g(y + 0.54, 0.08) * front; // mouth corners: up, out, back
    const cheek = g(ax - 0.45, 0.15) * g(y + 0.1, 0.15) * front;
    const squint = g(ax - 0.3, 0.1) * g(y - 0.02, 0.05) * front; // lower lid rises
    return [sx * 0.04 * corner, 0.1 * corner + 0.04 * cheek + 0.03 * squint, -0.03 * corner];
  }
  if (kind === 'anger') {
    const brow = g(ax - 0.15, 0.1) * g(y - 0.18, 0.06) * front; // inner brows: down and in
    const nostril = g(ax - 0.1, 0.05) * g(y + 0.27, 0.05) * front; // flare
    const lips = g(x, 0.2) * g(y + 0.54, 0.08) * front; // press
    return [sx * (-0.03 * brow + 0.03 * nostril), -0.06 * brow, -0.03 * lips];
  }
  const brow = g(y - 0.18, 0.07) * g(ax - 0.25, 0.2) * front; // brows up
  const lid = g(ax - 0.3, 0.1) * g(y - 0.05, 0.04) * front; // eyes wider
  const jaw = smooth(-0.45, -0.95, y) * smooth(-0.8, 0.2, uz); // jaw drops, mouth opens
  return [0, 0.06 * brow + 0.03 * lid - 0.22 * jaw, 0.02 * jaw];
}

// Neck + bust proportions, in head units (head ~2 tall).
const NECK_LEN = 0.6;
const TORSO_H = 1.1;

/** Height the head is raised by when the neck and/or torso are enabled. */
export const headLift = (p: HeadParams) => (p.torso ? TORSO_H : 0) + (p.neck ? NECK_LEN : 0);

function build(p: HeadParams) {
  const d = Math.round(p.detail);
  const [w, h] = p.faceted ? [6 + 2 * d, 4 + 2 * d] : [40 * d, 32 * d];
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, w, h);
  if (p.faceted) geo = geo.toNonIndexed(); // morph targets are built after this, so vertex counts always match
  const a = geo.getAttribute('position') as THREE.BufferAttribute;
  const targets = EXPRESSIONS.map(() => new Float32Array(a.count * 3));
  let minY = Infinity;
  for (let i = 0; i < a.count; i++) {
    // Pull the meridians towards the face: twice the density where the features are.
    const r = Math.hypot(a.getX(i), a.getZ(i)), t = Math.atan2(a.getX(i), a.getZ(i)), th = t - 0.5 * Math.sin(t);
    const ux = r * Math.sin(th), uz = r * Math.cos(th);
    const base = deform(p, ux, a.getY(i), uz);
    EXPRESSIONS.forEach((k, j) => targets[j].set(expressionOffset(k, base, facing(ux, uz)), i * 3));
    a.setXYZ(i, ...base);
    minY = Math.min(minY, base[1]);
  }
  const lift = headLift(p);
  for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) - minY + lift);
  geo.morphAttributes.position = targets.map((t) => new THREE.BufferAttribute(t, 3));
  geo.morphTargetsRelative = true;
  geo.computeVertexNormals();
  return { geo, dy: -minY + lift };
}

export const buildHeadGeometry = (p: HeadParams): THREE.BufferGeometry => build(p).geo;

/** RF-35: neck + simple bust under the head (same frame, min.y = 0); null when neither is enabled. */
export function buildBustGeometry(p: HeadParams): THREE.BufferGeometry | null {
  if (!p.neck && !p.torso) return null;
  const parts: THREE.BufferGeometry[] = [];
  const add = (part: THREE.BufferGeometry, pos: Vec3, rotZ = 0, scale: Vec3 = [1, 1, 1]) => {
    part.scale(...scale);
    part.rotateZ(rotZ);
    part.translate(...pos);
    parts.push(part.toNonIndexed());
  };
  const z = -0.1; // body sits slightly behind the face
  if (p.torso) {
    add(new THREE.BoxGeometry(1.7, 0.6, 0.9), [0, 0.3, z]); // waist block
    add(new THREE.SphereGeometry(1, 24, 16), [0, 0.6, z], 0, [1, 0.5, 0.5]); // chest
    add(new THREE.CapsuleGeometry(0.2, 1.6, 4, 12), [0, 1.0, z], Math.PI / 2); // shoulders
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.04, 0.5, 4, 8), [s * 0.28, 1.06, z + 0.3], Math.PI / 2 + s * 0.2); // clavicles
  }
  const base = p.torso ? TORSO_H - 0.1 : 0;
  const len = headLift(p) + 0.75 - base; // top buried inside the head
  add(new THREE.CylinderGeometry(0.3, 0.36, len, 32), [0, base + len / 2, z]);
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  return merged;
}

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
  const R = 0.88; // cranial ball
  return {
    circle: arc((t) => [0, dy + 0.08 + R * Math.sin(t * 2 * Math.PI), R * Math.cos(t * 2 * Math.PI) - 0.05] as Vec3),
    midline: arc((t) => pt(0, Math.sin((t - 0.5) * Math.PI), Math.cos((t - 0.5) * Math.PI))),
    browLine: parallel(0.2),
    noseLine: parallel(-0.35),
    chinLine: parallel(-0.8),
  };
}
