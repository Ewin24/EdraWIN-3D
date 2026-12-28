import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNoise3D } from 'simplex-noise';
import { mulberry32, range } from '../core/prng';
import type { ParamSpec } from '../primitives';

export const ORGANIC_PRESETS = ['rock', 'drop', 'apple', 'pear', 'lemon'] as const;
export type OrganicPreset = (typeof ORGANIC_PRESETS)[number];
export type OrganicParams = { preset: OrganicPreset; intensity: number; detail: number; scale: number };

export const ORGANIC_SPECS: ParamSpec[] = [
  { key: 'intensity', min: 0, max: 1, step: 0.05, default: 0.3 },
  { key: 'detail', min: 1, max: 6, step: 1, default: 3 },
  { key: 'scale', min: 0.2, max: 3, step: 0.1, default: 1 },
];

type Fruit = Exclude<OrganicPreset, 'rock'>;

/** Half sections [radius, height], bottom pole to top pole; dips at the poles are the stem cavity and the hollow under it. */
const PROFILES: Record<Fruit, [number, number][]> = {
  drop: [[0, 0], [0.55, 0.08], [0.9, 0.42], [1, 0.85], [0.88, 1.35], [0.56, 1.85], [0.27, 2.25], [0.09, 2.55], [0, 2.68]],
  apple: [[0, 0.2], [0.2, 0.12], [0.48, 0.05], [0.74, 0.23], [0.93, 0.62], [1.02, 1.08], [0.94, 1.5], [0.69, 1.76], [0.39, 1.79], [0.16, 1.62], [0, 1.54]],
  pear: [[0, 0.1], [0.22, 0.05], [0.6, 0.05], [0.92, 0.32], [1.02, 0.72], [0.92, 1.15], [0.69, 1.52], [0.53, 1.84], [0.46, 2.13], [0.35, 2.38], [0.18, 2.51], [0, 2.54]],
  lemon: [[0, 0], [0.13, 0.03], [0.36, 0.1], [0.72, 0.4], [0.92, 0.9], [0.93, 1.3], [0.82, 1.75], [0.55, 2.17], [0.27, 2.4], [0.14, 2.47], [0.11, 2.6], [0, 2.65]],
};
/** Section of a fruit, bottom to top, for construction lines. Rocks have none. */
export const organicSection = ({ preset, scale }: Pick<OrganicParams, 'preset' | 'scale'>): [r: number, y: number][] =>
  (preset === 'rock' ? [] : PROFILES[preset]).map(([r, y]) => [r * scale, y * scale]);

/** Stalk length and thickness, for the fruit that keep one. */
const STEMS: Partial<Record<Fruit, [number, number]>> = { apple: [0.6, 0.055], pear: [0.5, 0.065] };

/** Closed tube of rings: `at` gives the point for row 0..rows and angle; the first and last rows are single pole vertices. */
function shell(rows: number, cols: number, tint: number[], at: (row: number, a: number) => THREE.Vector3) {
  const pts: number[] = [];
  const index: number[] = [];
  const id = (i: number, j: number) => (i === 0 ? 0 : i === rows ? 1 + (rows - 1) * cols : 1 + (i - 1) * cols + (j % cols));
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j < (i === 0 || i === rows ? 1 : cols); j++) pts.push(...at(i, (j / cols) * Math.PI * 2).toArray());
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j + 1), d = id(i + 1, j);
      if (i > 0) index.push(a, b, d);
      if (i < rows - 1) index.push(b, c, d);
    }
  const g = new THREE.BufferGeometry().setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(pts.map((_, i) => tint[i % 3]), 3));
  return g;
}

/** Fruit are turned from a section, so they stay smooth at any detail; noise only makes them lopsided. */
function fruit(preset: Fruit, rng: () => number, noise: ReturnType<typeof createNoise3D>, { intensity, detail }: OrganicParams) {
  const ctrl = PROFILES[preset].map(([r, y]) => new THREE.Vector2(r, y));
  // Mirrored ghost points make the section cross the axis flat, so the poles have no spike.
  const mirror = (v: THREE.Vector2) => new THREE.Vector2(-v.x, v.y);
  const curve = new THREE.SplineCurve([mirror(ctrl[1]), ...ctrl, mirror(ctrl[ctrl.length - 2])]);
  const t0 = 1 / (ctrl.length + 1);
  const top = ctrl[ctrl.length - 1].y;
  const cols = 16 + 6 * Math.round(detail);
  const rows = Math.round(cols * 0.75);
  const turn = rng() * Math.PI * 2;
  const lean = (preset === 'pear' ? 0.2 : 0.04) + 0.15 * intensity * rng();
  const bend = (p: THREE.Vector3) => {
    const k = lean * (p.y / top) ** 2;
    p.x += k * Math.cos(turn);
    p.z += k * Math.sin(turn);
    return p;
  };
  const body = shell(rows, cols, [1, 1, 1], (i, a) => {
    const s = curve.getPoint(t0 + (1 - 2 * t0) * (i / rows));
    const r = Math.max(0, s.x);
    const x = Math.cos(a), z = -Math.sin(a), h = s.y / top;
    let k = 1 + 0.16 * intensity * noise(x * 0.7, h * 1.4, z * 0.7);
    if (preset === 'apple') k += 0.033 * Math.cos(5 * a) * (1 - 4 * h * (1 - h) * 0.8); // five lobes, strongest near the ends
    return bend(new THREE.Vector3(r * k * x, s.y, r * k * z));
  });
  const stem = STEMS[preset];
  if (!stem) return body;
  const [length, thick] = stem;
  const sway = turn + range(rng, -1, 1);
  const stalk = shell(8, 8, [0.4, 0.3, 0.16], (i, a) => {
    const u = i / 8;
    const r = i === 0 || i === 8 ? 0 : thick * (i === 7 ? 1.4 : 1); // knob at the tip
    const out = 0.35 * length * u * u;
    return bend(new THREE.Vector3(r * Math.cos(a) + out * Math.cos(sway), top - 0.08 + length * u, -r * Math.sin(a) + out * Math.sin(sway)));
  });
  const g = mergeGeometries([body, stalk]);
  body.dispose();
  stalk.dispose();
  return g;
}

/** Icosphere pushed along seeded 3D simplex FBM, squashed by per-seed axis factors. */
function rock(rng: () => number, noise: ReturnType<typeof createNoise3D>, params: OrganicParams) {
  const k = new THREE.Vector3(range(rng, 0.8, 1.2), range(rng, 0.5, 0.8), range(rng, 0.8, 1.2));
  const ico = new THREE.IcosahedronGeometry(1, Math.round(params.detail));
  ico.deleteAttribute('normal');
  ico.deleteAttribute('uv');
  const g = mergeVertices(ico); // shared vertices -> smooth normals, no cracks
  ico.dispose();
  const pos = g.getAttribute('position');
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const p = d.clone().multiply(k);
    let f = 0;
    for (let o = 0, freq = 1.5, amp = 1; o < 4; o++, freq *= 2, amp /= 2) f += amp * noise(d.x * freq, d.y * freq, d.z * freq);
    p.addScaledVector(d, f * 0.25 * params.intensity);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return g;
}

/** A rock or a fruit (stalk included, darker vertex color). Sits on y=0. Deterministic per seed. */
export function buildOrganicGeometry(seed: number, params: OrganicParams): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const noise = createNoise3D(rng);
  const g = params.preset === 'rock' ? rock(rng, noise, params) : fruit(params.preset, rng, noise, params);
  g.scale(params.scale, params.scale, params.scale);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox!.min.y, 0);
  g.computeVertexNormals();
  return g;
}
