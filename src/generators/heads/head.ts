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

/** RF-34: offset added on top of deform() for one expression at full weight (head space, same frame). */
function expressionOffset(kind: (typeof EXPRESSIONS)[number], [x, y]: Vec3, uz: number): Vec3 {
  const front = smooth(0.1, 0.8, uz);
  const sx = Math.sign(x) || 1;
  const ax = Math.abs(x);
  if (kind === 'smile') {
    const corner = g(ax - 0.2, 0.08) * g(y + 0.6, 0.1) * front; // mouth corners: up, out, back
    const cheek = g(ax - 0.45, 0.15) * g(y + 0.1, 0.15) * front;
    const squint = g(ax - 0.3, 0.1) * g(y - 0.02, 0.05) * front; // lower lid rises
    return [sx * 0.04 * corner, 0.1 * corner + 0.04 * cheek + 0.03 * squint, -0.03 * corner];
  }
  if (kind === 'anger') {
    const brow = g(ax - 0.15, 0.1) * g(y - 0.25, 0.07) * front; // inner brows: down and in
    const nostril = g(ax - 0.1, 0.05) * g(y + 0.3, 0.06) * front; // flare
    const lips = g(x, 0.2) * g(y + 0.62, 0.08) * front; // press
    return [sx * (-0.03 * brow + 0.03 * nostril), -0.06 * brow, -0.03 * lips];
  }
  const brow = g(y - 0.25, 0.08) * g(ax - 0.25, 0.2) * front; // brows up
  const lid = g(ax - 0.3, 0.1) * g(y - 0.1, 0.06) * front; // eyes wider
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
  const [w, h] = p.faceted ? [6 + 2 * d, 4 + 2 * d] : [12 * d, 8 * d];
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, w, h);
  if (p.faceted) geo = geo.toNonIndexed(); // morph targets are built after this, so vertex counts always match
  const a = geo.getAttribute('position') as THREE.BufferAttribute;
  const targets = EXPRESSIONS.map(() => new Float32Array(a.count * 3));
  let minY = Infinity;
  for (let i = 0; i < a.count; i++) {
    const uz = a.getZ(i);
    const base = deform(p, a.getX(i), a.getY(i), uz);
    EXPRESSIONS.forEach((k, j) => targets[j].set(expressionOffset(k, base, uz), i * 3));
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
  const len = headLift(p) + 0.3 - base; // top buried inside the head
  add(new THREE.CylinderGeometry(0.28, 0.34, len, 16), [0, base + len / 2, z]);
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
  const R = 1.02;
  return {
    circle: arc((t) => [0, dy + R * 0.95 * Math.sin(t * 2 * Math.PI), R * 0.9 * Math.cos(t * 2 * Math.PI)] as Vec3),
    midline: arc((t) => pt(0, Math.sin((t - 0.5) * Math.PI), Math.cos((t - 0.5) * Math.PI))),
    browLine: parallel(0.2),
    noseLine: parallel(-0.35),
    chinLine: parallel(-0.8),
  };
}
