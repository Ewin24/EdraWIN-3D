import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import { mulberry32 } from '../core/prng';
import { assertVersion, GENERATOR_VERSION } from '../version';
import type { Vec3 } from '../../state/scene';

export type WorldParams = {
  size: number; // world units, square
  resolution: 64 | 128 | 192 | 256;
  seaLevel: number; // 0-1
  heightScale: number;
  biomeScale: number; // >1 = larger biomes
  vegetation: number; // 0-1 density
  blocky: boolean;
  blockSize: number;
};

export const DEFAULT_WORLD_PARAMS: WorldParams = {
  size: 160,
  resolution: 128,
  seaLevel: 0.4,
  heightScale: 28,
  biomeScale: 1,
  vegetation: 0.5,
  blocky: false,
  blockSize: 2,
};

export const BIOME = { ocean: 0, beach: 1, plains: 2, forest: 3, desert: 4, savanna: 5, taiga: 6, snowy: 7, mountains: 8, river: 9 } as const;
const BIOME_COLOR = ['#9a9a8a', '#d8cfa8', '#8fb066', '#5f8a4a', '#dcc58a', '#b5a85a', '#4f7a62', '#f0f2f5', '#8d8a85', '#9aa890'];

export type WorldFeature = { kind: 'oak' | 'pine' | 'cactus' | 'rock' | 'bush'; x: number; y: number; z: number; scale: number; rotation: number };

export type WorldData = {
  n: number; // vertices per side (smaller than params.resolution in blocky mode)
  size: number;
  cell: number;
  heights: Float32Array; // world-unit Y, sea level = 0, row-major (z rows)
  biomes: Uint8Array;
  colors: Float32Array; // linear rgb per vertex
  features: WorldFeature[];
};

/** Trees and cacti are only placed where the local slope (rise/run) is at most this. */
export const MAX_TREE_SLOPE = 0.8;

const NUM_KEYS = ['size', 'resolution', 'seaLevel', 'heightScale', 'biomeScale', 'vegetation', 'blockSize'] as const;
/** Builds WorldParams from loosely typed scene params (missing keys fall back to defaults). */
export function toWorldParams(p: Record<string, number | string | boolean>): WorldParams {
  const out: Record<string, number | boolean> = { ...DEFAULT_WORLD_PARAMS };
  for (const k of NUM_KEYS) if (typeof p[k] === 'number') out[k] = p[k];
  if (typeof p.blocky === 'boolean') out.blocky = p.blocky;
  return out as unknown as WorldParams;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const SPLINE: [number, number][] = [[-1, 0.05], [-0.5, 0.2], [-0.25, 0.34], [-0.1, 0.41], [0.1, 0.46], [0.5, 0.52], [1, 0.6]];
const spline = (x: number) => {
  let k = 1;
  while (k < SPLINE.length - 1 && x > SPLINE[k][0]) k++;
  const [x0, y0] = SPLINE[k - 1], [x1, y1] = SPLINE[k];
  return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1);
};
const fbm = (f: NoiseFunction2D, x: number, y: number, oct: number) => {
  let s = 0, a = 1, t = 0;
  for (let o = 0; o < oct; o++, x *= 2, y *= 2, a *= 0.5) { s += a * f(x, y); t += a; }
  return s / t;
};
const K = 1.6; // fbm output is narrow; stretch it towards [-1, 1]
const srgbToLinear = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
const LIN = BIOME_COLOR.map(srgbToLinear);
const WHITE = srgbToLinear('#ffffff');
const DEEP = srgbToLinear('#5a7a8a');

// Per biome: [kind, chance per candidate cell]. Rocks ignore the vegetation slider.
const TABLE: [WorldFeature['kind'], number][][] = [
  [], [],
  [['oak', 0.02], ['bush', 0.08], ['rock', 0.02]],
  [['oak', 0.55], ['pine', 0.08], ['bush', 0.1], ['rock', 0.02]],
  [['cactus', 0.05], ['rock', 0.04]],
  [['oak', 0.07], ['bush', 0.12], ['rock', 0.02]],
  [['pine', 0.5], ['bush', 0.04], ['rock', 0.03]],
  [['pine', 0.08], ['rock', 0.04]],
  [['pine', 0.04], ['rock', 0.14]],
  [],
];
const SCALE: Record<WorldFeature['kind'], [number, number]> = { oak: [2.5, 4.5], pine: [2.5, 4.5], cactus: [1.5, 2.5], bush: [1, 1.6], rock: [0.6, 1.6] };

export function heightAt(d: WorldData, x: number, z: number): number {
  const fx = clamp((x + d.size / 2) / d.cell, 0, d.n - 1), fz = clamp((z + d.size / 2) / d.cell, 0, d.n - 1);
  const i = Math.min(Math.floor(fx), d.n - 2), j = Math.min(Math.floor(fz), d.n - 2);
  const tx = fx - i, tz = fz - j, h = d.heights, n = d.n;
  return (h[j * n + i] * (1 - tx) + h[j * n + i + 1] * tx) * (1 - tz) + (h[(j + 1) * n + i] * (1 - tx) + h[(j + 1) * n + i + 1] * tx) * tz;
}

/** Rise/run at a vertex, from central differences. */
export function slopeAt(d: WorldData, i: number, j: number): number {
  const g = (a: number, b: number) => d.heights[clamp(b, 0, d.n - 1) * d.n + clamp(a, 0, d.n - 1)];
  return Math.hypot(g(i + 1, j) - g(i - 1, j), g(i, j + 1) - g(i, j - 1)) / (2 * d.cell);
}

export function generateWorld(seed: number, p: WorldParams, version: number = GENERATOR_VERSION): WorldData {
  assertVersion(version);
  const n = p.blocky ? clamp(Math.round(p.size / p.blockSize) + 1, 2, p.resolution) : p.resolution;
  const cell = p.size / (n - 1);
  const [nC, nE, nR, nT, nH, nD, nV] = [1, 2, 3, 4, 5, 6, 7].map((k) => createNoise2D(mulberry32((seed ^ Math.imul(k, 0x9e3779b9)) >>> 0)));
  const bs = p.biomeScale;
  const heights = new Float32Array(n * n), biomes = new Uint8Array(n * n), colors = new Float32Array(n * n * 3);

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const wx = -p.size / 2 + i * cell, wz = -p.size / 2 + j * cell;
      // Minecraft-like layers: continentalness (ocean vs land), erosion (flat vs rugged), ridges (peaks/valleys).
      const c = clamp(fbm(nC, wx / (100 * bs), wz / (100 * bs), 3) * K, -1, 1);
      const rug = (1 - clamp(fbm(nE, wx / (70 * bs), wz / (70 * bs), 2) * K, -1, 1)) / 2;
      const ridge = 1 - Math.abs(clamp(fbm(nR, wx / (45 * bs), wz / (45 * bs), 3) * K, -1, 1));
      const detail = fbm(nD, wx / 18, wz / 18, 3);
      const inland = smoothstep(-0.05, 0.35, c);
      let h = spline(c) + inland * rug * rug * ridge * ridge * 0.38 + detail * (0.015 + 0.05 * rug * inland);
      const carve = (1 - smoothstep(0, 0.05, Math.abs(fbm(nV, wx / (80 * bs), wz / (80 * bs), 2) * K))) * smoothstep(0, 0.2, c);
      h = clamp(h - carve * 0.1, 0, 1);
      const hy = h - p.seaLevel;
      const temp = clamp(fbm(nT, wx / (110 * bs), wz / (110 * bs), 2) * K, -1, 1) - Math.max(0, hy) * 0.8;
      const hum = clamp(fbm(nH, wx / (90 * bs), wz / (90 * bs), 2) * K, -1, 1);

      let b: number;
      if (hy < 0) b = BIOME.ocean;
      else if (carve > 0.5 && hy < 0.06) b = BIOME.river;
      else if (hy < 0.02) b = BIOME.beach;
      else if (hy > 0.2) b = temp < -0.25 || hy > 0.4 ? BIOME.snowy : BIOME.mountains;
      else if (temp < -0.3) b = hum > -0.2 ? BIOME.taiga : BIOME.snowy;
      else if (temp > 0.3) b = hum < 0 ? BIOME.desert : BIOME.savanna;
      else b = hum > 0 ? BIOME.forest : BIOME.plains;

      let y = hy * p.heightScale;
      if (p.blocky) y = Math.round(y / cell) * cell;
      const v = j * n + i;
      heights[v] = y;
      biomes[v] = b;
      const base = LIN[b], shade = 0.92 + 0.16 * detail;
      const cap = b === BIOME.mountains ? smoothstep(0.3, 0.45, hy) : 0;
      const wet = b === BIOME.ocean ? Math.min(1, -hy / 0.3) * 0.6 : 0;
      for (let k = 0; k < 3; k++) colors[v * 3 + k] = (base[k] * (1 - cap) + WHITE[k] * cap) * (1 - wet) * shade + DEEP[k] * wet;
    }
  }

  const data: WorldData = { n, size: p.size, cell, heights, biomes, colors, features: [] };
  const rng = mulberry32((seed ^ 0x5bd1e995) >>> 0);
  const step = 2, cells = Math.floor(p.size / step);
  for (let gz = 0; gz < cells; gz++) {
    for (let gx = 0; gx < cells; gx++) {
      // Fixed number of rng draws per candidate keeps the layout stable when other params change.
      const x = -p.size / 2 + (gx + rng()) * step, z = -p.size / 2 + (gz + rng()) * step;
      const roll = rng(), sc = rng(), rot = rng() * Math.PI * 2;
      const i = clamp(Math.round((x + p.size / 2) / cell), 0, n - 1), j = clamp(Math.round((z + p.size / 2) / cell), 0, n - 1);
      let acc = 0;
      for (const [kind, chance] of TABLE[biomes[j * n + i]]) {
        acc += chance * (kind === 'rock' ? 1 : p.vegetation * 2);
        if (roll >= acc) continue;
        const y = p.blocky ? heights[j * n + i] : heightAt(data, x, z);
        const tree = kind === 'oak' || kind === 'pine' || kind === 'cactus';
        if (y > 0.2 && (!tree || slopeAt(data, i, j) <= MAX_TREE_SLOPE)) {
          const [a, b] = SCALE[kind];
          data.features.push({ kind, x, y, z, scale: a + (b - a) * sc, rotation: rot });
        }
        break;
      }
    }
  }
  return data;
}

export type Composition = { position: Vec3; target: Vec3; foreground: Vec3; middle: Vec3; background: Vec3 };

/** Low viewpoint across land: near/mid/far features fall in thirds (RF-44). Deterministic. */
export function suggestComposition(d: WorldData, p: WorldParams): Composition {
  const R = d.size * 0.4, S = 16;
  let best = { score: -Infinity, a: 0 };
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    let land = 0, lo = Infinity, hi = -Infinity;
    for (let s = 0; s <= S; s++) {
      const y = heightAt(d, R * Math.cos(a) * (1 - (2 * s) / S), R * Math.sin(a) * (1 - (2 * s) / S));
      if (y > 0) land++;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const score = land / (S + 1) + (heightAt(d, R * Math.cos(a), R * Math.sin(a)) > 0 ? 0.5 : 0) + (hi - lo) / p.heightScale;
    if (score > best.score) best = { score, a };
  }
  const cx = R * Math.cos(best.a), cz = R * Math.sin(best.a);
  const eye = 2 + 0.02 * d.size;
  const at = (t: number, lift = 0): Vec3 => {
    const x = cx * (1 - 2 * t), z = cz * (1 - 2 * t);
    return [x, Math.max(heightAt(d, x, z), 0) + lift, z];
  };
  const [, gy] = at(0);
  return {
    position: [cx, gy + eye, cz],
    target: at(0.6, eye * 0.5),
    foreground: at(0.15),
    middle: at(0.45),
    background: at(0.8),
  };
}
