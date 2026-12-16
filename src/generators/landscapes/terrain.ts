import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { mulberry32 } from '../core/prng';
import { assertVersion, GENERATOR_VERSION } from '../version';

export type TerrainPreset = 'mountains' | 'hills' | 'canyon' | 'island' | 'dunes';
export type TerrainParams = {
  preset: TerrainPreset;
  size: number;
  resolution: number;
  height: number;
  scale: number;
  octaves: number;
  erosion: number;
};

export const TERRAIN_PRESETS: Record<TerrainPreset, Pick<TerrainParams, 'height' | 'scale' | 'octaves' | 'erosion'>> = {
  mountains: { height: 8, scale: 3, octaves: 6, erosion: 0.4 },
  hills: { height: 2.5, scale: 2, octaves: 4, erosion: 0.3 },
  canyon: { height: 6, scale: 2.5, octaves: 5, erosion: 0.2 },
  island: { height: 4, scale: 2.5, octaves: 5, erosion: 0.3 },
  dunes: { height: 1.5, scale: 3, octaves: 2, erosion: 0.1 },
};

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Deterministic heightmap, row-major, length resolution². */
export function generateHeightmap(
  seed: number,
  params: TerrainParams,
  version: number = GENERATOR_VERSION,
): Float32Array {
  assertVersion(version);
  const { preset, resolution: res, height, scale, octaves, erosion } = params;
  const noise = createNoise2D(mulberry32(seed));
  const fbm = (u: number, v: number, ridged: boolean) => {
    let sum = 0, amp = 1, freq = scale, norm = 0;
    for (let o = 0; o < octaves; o++) {
      const nv = noise(u * freq, v * freq);
      sum += amp * (ridged ? 1 - Math.abs(nv) : (nv + 1) / 2);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm; // 0..1
  };

  let h = new Float32Array(res * res);
  for (let row = 0; row < res; row++) {
    for (let col = 0; col < res; col++) {
      const u = col / (res - 1), v = row / (res - 1);
      let e: number;
      switch (preset) {
        case 'mountains': e = fbm(u, v, true) ** 2; break;
        case 'hills': e = fbm(u, v, false); break;
        case 'canyon': {
          const channel = Math.abs(u - 0.5 + (noise(v * 2, 7.5) * 0.15));
          e = fbm(u, v, false) * smoothstep(0.02, 0.2, channel);
          break;
        }
        case 'island': {
          const d = Math.hypot(u - 0.5, v - 0.5) * 2;
          e = fbm(u, v, false) * (1 - smoothstep(0.4, 1, d));
          break;
        }
        case 'dunes': {
          const s = (u * 0.8 + v * 0.6) * scale * 6;
          e = 0.7 * (Math.sin(s + noise(u * 2, v * 2) * 2) * 0.5 + 0.5) + 0.3 * fbm(u, v, false);
          break;
        }
      }
      h[row * res + col] = e * height;
    }
  }

  // Simple erosion: thermal-style smoothing toward neighbour average.
  let tmp = new Float32Array(h.length);
  for (let it = 0, n = Math.round(erosion * 8); it < n; it++) {
    for (let row = 0; row < res; row++) {
      for (let col = 0; col < res; col++) {
        const i = row * res + col;
        const l = h[col > 0 ? i - 1 : i], r = h[col < res - 1 ? i + 1 : i];
        const t = h[row > 0 ? i - res : i], b = h[row < res - 1 ? i + res : i];
        tmp[i] = h[i] * 0.5 + ((l + r + t + b) / 4) * 0.5;
      }
    }
    [h, tmp] = [tmp, h];
  }
  return h;
}

export function buildTerrainGeometry(heights: Float32Array, params: TerrainParams): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(params.size, params.size, params.resolution - 1, params.resolution - 1);
  g.rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position');
  for (let i = 0; i < heights.length; i++) pos.setY(i, heights[i]);
  g.computeVertexNormals();
  return g;
}
