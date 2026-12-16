import { describe, expect, it } from 'vitest';
import { buildTerrainGeometry, generateHeightmap, TERRAIN_PRESETS, type TerrainParams, type TerrainPreset } from './terrain';

const presets = Object.keys(TERRAIN_PRESETS) as TerrainPreset[];
const params = (preset: TerrainPreset, resolution = 64): TerrainParams => ({
  preset, size: 20, resolution, ...TERRAIN_PRESETS[preset],
});

describe('terrain', () => {
  it('is deterministic and finite', () => {
    for (const p of presets) {
      const a = generateHeightmap(5, params(p));
      expect(a).toEqual(generateHeightmap(5, params(p)));
      expect(a.length).toBe(64 * 64);
      expect(a.every(Number.isFinite)).toBe(true);
    }
  });
  it('different seed differs', () =>
    expect(generateHeightmap(1, params('hills'))).not.toEqual(generateHeightmap(2, params('hills'))));
  it('every preset differs from the others', () => {
    const maps = presets.map((p) => generateHeightmap(5, params(p)));
    for (let i = 0; i < maps.length; i++)
      for (let j = i + 1; j < maps.length; j++) expect(maps[i]).not.toEqual(maps[j]);
  });
  it('256x256 generates in < 500 ms', () => {
    const t = performance.now();
    generateHeightmap(1, params('mountains', 256));
    expect(performance.now() - t).toBeLessThan(500);
  });
  it('builds geometry with heights as y', () => {
    const p = params('hills', 16);
    const h = generateHeightmap(1, p);
    const g = buildTerrainGeometry(h, p);
    expect(g.getAttribute('position').count).toBe(256);
    expect(g.getAttribute('position').getY(37)).toBeCloseTo(h[37], 5);
  });
});
