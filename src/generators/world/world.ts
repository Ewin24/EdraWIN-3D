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
  buildings: number; // 0-1 density of houses and bridges (RF-45)
  clouds: number; // 0-1 coverage
  cloudHeight: number; // world units above sea level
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
  buildings: 0,
  clouds: 0,
  cloudHeight: 60,
};

/** Upper bound for blocky instances; the block size grows automatically to stay under it. */
export const MAX_BLOCKS = 40_000;

export const BIOME = { ocean: 0, beach: 1, plains: 2, forest: 3, desert: 4, savanna: 5, taiga: 6, snowy: 7, mountains: 8, river: 9 } as const;
const BIOME_COLOR = ['#9a9a8a', '#d8cfa8', '#8fb066', '#5f8a4a', '#dcc58a', '#b5a85a', '#4f7a62', '#f0f2f5', '#8d8a85', '#9aa890'];

type VegKind = 'oak' | 'pine' | 'cactus' | 'rock' | 'bush';
/** `length` is the span of a bridge in world units (its deck runs along local x). */
export type WorldFeature = { kind: VegKind | 'house' | 'bridge'; x: number; y: number; z: number; scale: number; rotation: number; length?: number };
export type CloudPuff = { x: number; y: number; z: number; r: number };
/** Blocky terrain expanded to instances (computed in the worker): 16 floats per matrix, 3 per color. */
export type BlockInstances = { matrices: Float32Array; colors: Float32Array; count: number };

export type WorldData = {
  n: number; // vertices per side (smaller than params.resolution in blocky mode)
  size: number;
  cell: number;
  heights: Float32Array; // world-unit Y, sea level = 0, row-major (z rows)
  biomes: Uint8Array;
  colors: Float32Array; // linear rgb per vertex
  features: WorldFeature[];
  clouds: CloudPuff[];
  effectiveBlockSize: number; // equals the requested size unless the instance cap forced a larger one
  blocks?: BlockInstances; // blocky mode only
};

/** Trees and cacti are only placed where the local slope (rise/run) is at most this. */
export const MAX_TREE_SLOPE = 0.8;

const NUM_KEYS = ['size', 'resolution', 'seaLevel', 'heightScale', 'biomeScale', 'vegetation', 'blockSize', 'buildings', 'clouds', 'cloudHeight'] as const;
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
const TABLE: [VegKind, number][][] = [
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
const SCALE: Record<VegKind, [number, number]> = { oak: [2.5, 4.5], pine: [2.5, 4.5], cactus: [1.5, 2.5], bush: [1, 1.6], rock: [0.6, 1.6] };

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

/** Expands the terrain into one box per block: the column top plus enough blocks to hide the step to the lowest neighbour. */
export function blockInstances(d: Pick<WorldData, 'n' | 'size' | 'cell' | 'heights' | 'colors'>, write = true): BlockInstances {
  const { n, size, cell, heights } = d;
  const m: number[] = [], col: number[] = [];
  let count = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = j * n + i, top = heights[v];
      const nb = (a: number, b: number) => (a < 0 || b < 0 || a >= n || b >= n ? top - cell : heights[b * n + a]);
      const low = Math.min(nb(i - 1, j), nb(i + 1, j), nb(i, j - 1), nb(i, j + 1));
      const blocks = Math.max(1, Math.round((top - low) / cell));
      count += blocks;
      if (write)
        for (let b = 0; b < blocks; b++) {
          m.push(cell, 0, 0, 0, 0, cell, 0, 0, 0, 0, cell, 0, -size / 2 + i * cell, top - (b + 0.5) * cell, -size / 2 + j * cell, 1);
          col.push(d.colors[v * 3], d.colors[v * 3 + 1], d.colors[v * 3 + 2]);
        }
    }
  return { matrices: new Float32Array(m), colors: new Float32Array(col), count };
}

export function generateWorld(seed: number, p: WorldParams, version: number = GENERATOR_VERSION): WorldData {
  assertVersion(version);
  if (!p.blocky) return buildWorld(seed, p);
  // Grow the block size until the instance count fits the cap (the count shrinks roughly with 1/size^2).
  let bs = p.blockSize;
  for (let it = 0; ; it++) {
    const d = buildWorld(seed, { ...p, blockSize: bs });
    const total = blockInstances(d, false).count;
    if (total <= MAX_BLOCKS || it >= 12) {
      d.effectiveBlockSize = bs;
      d.blocks = blockInstances(d);
      return d;
    }
    bs = Math.round(bs * Math.max(1.1, Math.sqrt(total / MAX_BLOCKS)) * 100) / 100;
  }
}

function buildWorld(seed: number, p: WorldParams): WorldData {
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

  const data: WorldData = { n, size: p.size, cell, heights, biomes, colors, features: [], clouds: [], effectiveBlockSize: p.blockSize };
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
  // RF-45 extras draw from their own streams so worlds without them stay identical (RNF-10).
  addBuildings(data, seed, p);
  data.clouds = makeClouds(seed, p);
  return data;
}

const HOUSE_BIOMES: number[] = [BIOME.plains, BIOME.savanna, BIOME.taiga];
/** Houses are only placed on slopes up to this (rise/run). */
export const MAX_HOUSE_SLOPE = 0.25;
const isWater = (b: number) => b === BIOME.ocean || b === BIOME.river;

function addBuildings(d: WorldData, seed: number, p: WorldParams) {
  if (p.buildings <= 0) return;
  const { n, cell } = d;
  const rng = mulberry32((seed ^ 0x1b873593) >>> 0);
  const at = (x: number, z: number): [number, number] => [
    clamp(Math.round((x + d.size / 2) / cell), 0, n - 1),
    clamp(Math.round((z + d.size / 2) / cell), 0, n - 1),
  ];
  const ok = (x: number, z: number) => {
    if (Math.abs(x) > d.size / 2 - 2 || Math.abs(z) > d.size / 2 - 2) return false;
    const [i, j] = at(x, z);
    return HOUSE_BIOMES.includes(d.biomes[j * n + i]) && d.heights[j * n + i] > 0.3 && slopeAt(d, i, j) <= MAX_HOUSE_SLOPE;
  };
  const nearWater = (x: number, z: number) => {
    for (let k = 0; k < 8; k++) {
      const [i, j] = at(x + 10 * Math.cos((k * Math.PI) / 4), z + 10 * Math.sin((k * Math.PI) / 4));
      if (isWater(d.biomes[j * n + i])) return true;
    }
    return false;
  };
  const villages = Math.round((p.buildings * d.size) / 30);
  const houses: WorldFeature[] = [];
  for (let v = 0; v < villages; v++) {
    let cx = 0, cz = 0, found = false;
    for (let t = 0; t < 60 && !found; t++) {
      cx = (rng() - 0.5) * (d.size - 8);
      cz = (rng() - 0.5) * (d.size - 8);
      found = ok(cx, cz) && nearWater(cx, cz);
    }
    const want = 3 + Math.floor(rng() * 6);
    if (!found) continue;
    let placed = 0;
    for (let t = 0; t < 40 && placed < want; t++) {
      const a = rng() * Math.PI * 2, r = 2 + rng() * 9, sc = 1.3 + rng() * 0.9, rot = rng() * Math.PI * 2;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (!ok(x, z) || houses.some((h) => Math.hypot(h.x - x, h.z - z) < 4)) continue;
      const [i, j] = at(x, z);
      houses.push({ kind: 'house', x, y: d.heights[j * n + i], z, scale: sc, rotation: rot });
      placed++;
    }
  }
  d.features.push(...houses);

  // Bridges: a river vertex with land at both ends of a short straight span (x or z axis).
  const bridges: WorldFeature[] = [];
  const land = (i: number, j: number) => !isWater(d.biomes[j * n + i]) && d.heights[j * n + i] > 0;
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      if (d.biomes[j * n + i] !== BIOME.river) continue;
      if (rng() > p.buildings * 0.6) continue; // one draw per river vertex
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const reach = (s: number) => {
          for (let k = 1; k <= 4; k++) {
            const a = i + dx * s * k, b = j + dz * s * k;
            if (a < 0 || b < 0 || a >= n || b >= n) return 0;
            if (land(a, b)) return k;
            if (!isWater(d.biomes[b * n + a])) return 0;
          }
          return 0;
        };
        const lo = reach(-1), hi = reach(1);
        if (!lo || !hi) continue;
        const x = -d.size / 2 + (i + (dx * (hi - lo)) / 2) * cell, z = -d.size / 2 + (j + (dz * (hi - lo)) / 2) * cell;
        if (bridges.some((b) => Math.hypot(b.x - x, b.z - z) < 12)) continue;
        const y = Math.max(d.heights[(j - dz * lo) * n + i - dx * lo], d.heights[(j + dz * hi) * n + i + dx * hi]);
        bridges.push({ kind: 'bridge', x, y, z, scale: 1, rotation: dx ? 0 : Math.PI / 2, length: (lo + hi) * cell });
        break;
      }
    }
  d.features.push(...bridges);
}

/** Cloud puffs grouped in small clusters; count scales with coverage. */
function makeClouds(seed: number, p: WorldParams): CloudPuff[] {
  if (p.clouds <= 0) return [];
  const rng = mulberry32((seed ^ 0x2545f491) >>> 0);
  const out: CloudPuff[] = [];
  const clusters = Math.max(1, Math.round((p.clouds * p.size) / 12));
  for (let c = 0; c < clusters; c++) {
    const cx = (rng() - 0.5) * p.size * 1.2, cz = (rng() - 0.5) * p.size * 1.2, cy = p.cloudHeight + (rng() - 0.5) * 10;
    const puffs = 4 + Math.floor(rng() * 4), spread = 6 + rng() * 6;
    for (let k = 0; k < puffs; k++)
      out.push({ x: cx + (rng() - 0.5) * spread * 2, y: cy + (rng() - 0.5) * 2.5, z: cz + (rng() - 0.5) * spread, r: 4 + rng() * 5 });
  }
  return out;
}

export type Composition = { position: Vec3; target: Vec3; foreground: Vec3; middle: Vec3; background: Vec3 };

/** Eye height above the ground: over the treetops (trees reach about 9 units). */
const EYE = 12;
/** Raised viewpoint across land: the sight line clears terrain and trees, near/mid/far fall in thirds (RF-44). Deterministic. */
export function suggestComposition(d: WorldData, p: WorldParams): Composition {
  const R = d.size * 0.46, S = 16, N = 16;
  const along = (a: number, t: number) => heightAt(d, R * Math.cos(a) * (1 - 2 * t), R * Math.sin(a) * (1 - 2 * t));
  const AIM = 0.55; // looks at the ground just past the middle
  let best = { score: -Infinity, a: 0, eye: 0 };
  for (let k = 0; k < N; k++) {
    const a = (k * 2 * Math.PI) / N;
    const aim = Math.max(along(a, AIM), 0);
    let land = 0, lo = Infinity, hi = -Infinity, eye = Math.max(along(a, 0), 0) + EYE;
    for (let s = 0; s <= S; s++) {
      const t = s / S, y = along(a, t);
      if (y > 0) land++;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      // Raise the eye until the line to the aim point passes above this spot.
      if (t < AIM * 0.7) eye = Math.max(eye, aim + (Math.max(y, 0) + EYE * (1 - t / AIM) - aim) / (1 - t / AIM));
    }
    const score = land / (S + 1) + (hi - lo) / p.heightScale - eye / 40;
    if (score > best.score) best = { score, a, eye };
  }
  const cx = R * Math.cos(best.a), cz = R * Math.sin(best.a);
  const at = (t: number): Vec3 => {
    const x = cx * (1 - 2 * t), z = cz * (1 - 2 * t);
    return [x, Math.max(heightAt(d, x, z), 0), z];
  };
  return {
    position: [cx, best.eye, cz],
    target: at(AIM),
    foreground: at(0.15),
    middle: at(0.45),
    background: at(0.8),
  };
}
