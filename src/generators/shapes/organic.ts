import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Base silhouette: maps a unit-sphere direction to a point. `k` = per-seed random axis factors (rock only). */
function silhouette(preset: OrganicPreset, d: THREE.Vector3, k: THREE.Vector3): THREE.Vector3 {
  const p = d.clone();
  const y = d.y;
  switch (preset) {
    case 'rock':
      return p.multiply(k);
    case 'drop': {
      const t = (y + 1) / 2;
      p.x *= 1 - 0.85 * t * t;
      p.z *= 1 - 0.85 * t * t;
      if (y > 0) p.y *= 1.6;
      return p;
    }
    case 'apple':
      return p.multiplyScalar(1 - 0.3 * Math.max(0, (Math.abs(y) - 0.8) / 0.2)); // pulled in at the poles: dimples
    case 'pear': {
      const w = 0.55 + 0.45 * smooth(0.5, -0.5, y); // narrow top lobe, wide bottom lobe
      p.x *= w;
      p.z *= w;
      p.y *= 1.2;
      return p;
    }
    case 'lemon':
      p.y *= 1.3;
      p.y += Math.sign(y) * 0.15 * Math.pow(Math.abs(y), 8); // pointed tips
      return p;
  }
}

/** Icosphere deformed by seeded 3D simplex FBM along its normals. Sits on y=0. Deterministic per seed. */
export function buildOrganicGeometry(seed: number, params: OrganicParams): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const noise = createNoise3D(rng);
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
    const p = silhouette(params.preset, d, k);
    let f = 0;
    for (let o = 0, freq = 1.5, amp = 1; o < 4; o++, freq *= 2, amp /= 2) f += amp * noise(d.x * freq, d.y * freq, d.z * freq);
    p.addScaledVector(d, f * 0.25 * params.intensity);
    pos.setXYZ(i, p.x * params.scale, p.y * params.scale, p.z * params.scale);
  }
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox!.min.y, 0);
  g.computeVertexNormals();
  return g;
}
