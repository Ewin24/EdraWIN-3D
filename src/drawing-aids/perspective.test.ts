import { describe, expect, it } from 'vitest';
import { projectAids } from './perspective';

const base = { fovDeg: 50, w: 900, h: 600, perspective: true };

describe('projectAids', () => {
  it('horizon is at screen centre when pitch is 0', () => {
    const r = projectAids({ ...base, position: [0, 2, 10], target: [0, 2, 0] });
    expect(r.horizonY).toBeCloseTo(300, 3);
  });
  it('two-point setup: X and Z vanishing points sit on opposite sides', () => {
    const r = projectAids({ ...base, position: [10, 2, 10], target: [0, 2, 0] });
    const x = r.vps.find((v) => v.axis === 'x')!;
    const z = r.vps.find((v) => v.axis === 'z')!;
    expect(x.x).toBeLessThan(0);
    expect(z.x).toBeGreaterThan(900);
    expect(x.y).toBeCloseTo(300, 3);
  });
  it('orthographic returns none', () => {
    const r = projectAids({ ...base, perspective: false, position: [10, 2, 10], target: [0, 2, 0] });
    expect(r).toEqual({ horizonY: null, vps: [] });
  });
});
