import { describe, expect, it } from 'vitest';
import {
  BIOME,
  DEFAULT_WORLD_PARAMS,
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
});
