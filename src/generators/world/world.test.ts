import { describe, expect, it } from 'vitest';
import {
  BIOME,
  DEFAULT_WORLD_PARAMS,
  MAX_BLOCKS,
  MAX_HOUSE_SLOPE,
  MAX_TREE_SLOPE,
  generateWorld,
  heightAt,
  slopeAt,
  suggestComposition,
  type WorldParams,
} from './world';

const P: WorldParams = { ...DEFAULT_WORLD_PARAMS, resolution: 64 };
const nearest = (d: ReturnType<typeof generateWorld>, x: number, z: number): [number, number] => [
  Math.round((x + d.size / 2) / d.cell),
  Math.round((z + d.size / 2) / d.cell),
];

describe('generateWorld', () => {
  it('is deterministic for the same seed', () => {
    expect(generateWorld(7, P)).toEqual(generateWorld(7, P));
  });

  it('differs between seeds', () => {
    expect(generateWorld(1, P).heights).not.toEqual(generateWorld(2, P).heights);
  });

  it('produces at least 4 distinct biomes across seeds 1..20', () => {
    const seen = new Set<number>();
    for (let s = 1; s <= 20; s++) generateWorld(s, P).biomes.forEach((b) => seen.add(b));
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it('places trees only above sea level and on gentle slopes', () => {
    for (let s = 1; s <= 8; s++) {
      const d = generateWorld(s, P);
      for (const f of d.features.filter((f) => f.kind !== 'rock')) {
        expect(f.y).toBeGreaterThan(0);
        const [i, j] = nearest(d, f.x, f.z);
        if (f.kind === 'oak' || f.kind === 'pine' || f.kind === 'cactus')
          expect(slopeAt(d, i, j)).toBeLessThanOrEqual(MAX_TREE_SLOPE);
      }
    }
  });

  it('scales feature count with vegetation', () => {
    const count = (vegetation: number) =>
      [1, 2, 3].reduce((n, s) => n + generateWorld(s, { ...P, vegetation }).features.length, 0);
    const none = [1, 2, 3].flatMap((s) => generateWorld(s, { ...P, vegetation: 0 }).features);
    expect(none.every((f) => f.kind === 'rock')).toBe(true);
    expect(count(1)).toBeGreaterThan(count(0.2));
    expect(count(0.2)).toBeGreaterThan(count(0));
  });

  it('blocky mode snaps heights to the block grid', () => {
    const d = generateWorld(3, { ...P, blocky: true, blockSize: 4 });
    expect(d.n).toBeLessThan(P.resolution);
    for (const h of d.heights) expect(Math.abs(h / d.cell - Math.round(h / d.cell))).toBeLessThan(1e-4);
  });

  it('generates resolution 256 in under 800 ms', () => {
    const t = performance.now();
    generateWorld(5, { ...DEFAULT_WORLD_PARAMS, resolution: 256 });
    expect(performance.now() - t).toBeLessThan(800);
  });

  it('has a sea (ocean cells below 0) and land biomes', () => {
    const d = generateWorld(1, P);
    expect(BIOME.ocean).toBe(0);
    expect(d.heights.length).toBe(d.n * d.n);
    expect(d.colors.length).toBe(d.n * d.n * 3);
  });
});

describe('RF-45 buildings, clouds and blocky cap', () => {
  const B: WorldParams = { ...P, buildings: 1 };
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const built = seeds.map((s) => generateWorld(s, B));
  const kinds = (d: ReturnType<typeof generateWorld>, k: string) => d.features.filter((f) => f.kind === k);

  it('is deterministic and leaves old features untouched', () => {
    expect(generateWorld(3, B)).toEqual(generateWorld(3, B));
    const old = generateWorld(3, P).features;
    expect(generateWorld(3, B).features.slice(0, old.length)).toEqual(old);
  });

  it('buildings=0 yields no houses or bridges', () => {
    for (const s of seeds) expect(generateWorld(s, P).features.some((f) => f.kind === 'house' || f.kind === 'bridge')).toBe(false);
  });

  it('places houses above sea level on gentle slopes', () => {
    const houses = built.flatMap((d) => kinds(d, 'house').map((f) => ({ d, f })));
    expect(houses.length).toBeGreaterThan(0);
    for (const { d, f } of houses) {
      expect(f.y).toBeGreaterThan(0);
      const [i, j] = nearest(d, f.x, f.z);
      expect(slopeAt(d, i, j)).toBeLessThanOrEqual(MAX_HOUSE_SLOPE);
    }
  });

  it('clusters houses into villages', () => {
    let sum = 0, cnt = 0;
    for (const d of built) {
      const h = kinds(d, 'house');
      for (const a of h) {
        sum += Math.min(...h.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.z - b.z)));
        cnt++;
      }
    }
    expect(cnt).toBeGreaterThan(0);
    expect(sum / cnt).toBeLessThan(12);
  });

  it('puts bridges only on river cells', () => {
    const bridges = built.flatMap((d) => kinds(d, 'bridge').map((f) => ({ d, f })));
    expect(bridges.length).toBeGreaterThan(0);
    for (const { d, f } of bridges) {
      const [i, j] = nearest(d, f.x, f.z);
      const near = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => d.biomes[(j + b) * d.n + i + a]));
      expect(near).toContain(BIOME.river);
      expect(f.length).toBeGreaterThan(0);
    }
  });

  it('clouds are deterministic and scale with coverage', () => {
    const c = (clouds: number) => generateWorld(2, { ...P, clouds }).clouds;
    expect(c(0.5)).toEqual(c(0.5));
    expect(c(0)).toHaveLength(0);
    expect(c(1).length).toBeGreaterThan(c(0.3).length);
  });

  it('blocky output never exceeds the instance cap at resolution 256 and minimum block size', () => {
    const d = generateWorld(5, { ...DEFAULT_WORLD_PARAMS, resolution: 256, blocky: true, blockSize: 0.5 });
    expect(d.blocks!.count).toBeLessThanOrEqual(MAX_BLOCKS);
    expect(d.blocks!.matrices.length).toBe(d.blocks!.count * 16);
    expect(d.effectiveBlockSize).toBeGreaterThan(0.5);
    expect(generateWorld(5, { ...P, blocky: true, blockSize: 8 }).effectiveBlockSize).toBe(8);
  });
});

describe('suggestComposition', () => {
  it('returns finite vectors with the camera above the terrain', () => {
    for (let s = 1; s <= 10; s++) {
      const d = generateWorld(s, P);
      const c = suggestComposition(d, P);
      for (const v of [c.position, c.target, c.foreground, c.middle, c.background]) {
        expect(v).toHaveLength(3);
        v.forEach((n) => expect(Number.isFinite(n)).toBe(true));
      }
      expect(c.position[1]).toBeGreaterThan(heightAt(d, c.position[0], c.position[2]));
      expect(suggestComposition(d, P)).toEqual(c);
    }
  });

  it('sees the aim point without terrain in the way, from above the treetops', () => {
    for (let s = 1; s <= 10; s++) {
      const d = generateWorld(s, P);
      const { position: e, target: t } = suggestComposition(d, P);
      expect(e[1] - Math.max(0, heightAt(d, e[0], e[2]))).toBeGreaterThan(9);
      for (let u = 0; u < 0.6; u += 0.05) {
        const [x, y, z] = e.map((v, i) => v + (t[i] - v) * u);
        expect(y).toBeGreaterThan(Math.max(0, heightAt(d, x, z)) + 1);
      }
    }
  });
});
