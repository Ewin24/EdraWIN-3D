import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  HEAD_PARAM_SPECS,
  buildHeadGeometry,
  defaultHeadParams,
  loomisGuides,
  randomHeadParams,
  type HeadParams,
} from './head';

const numeric = Object.keys(HEAD_PARAM_SPECS) as (keyof typeof HEAD_PARAM_SPECS)[];

describe('randomHeadParams', () => {
  it('is deterministic and inside the spec ranges', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const p = randomHeadParams(seed);
      expect(randomHeadParams(seed)).toEqual(p);
      for (const k of numeric) {
        expect(p[k]).toBeGreaterThanOrEqual(HEAD_PARAM_SPECS[k].min);
        expect(p[k]).toBeLessThanOrEqual(HEAD_PARAM_SPECS[k].max);
      }
    }
  });
  it('varies with the seed', () => {
    expect(randomHeadParams(1)).not.toEqual(randomHeadParams(2));
  });
});

const pos = (p: HeadParams) => buildHeadGeometry(p).getAttribute('position');
const bbox = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!);

describe('buildHeadGeometry', () => {
  it('is finite, sits on the ground and is ~2 tall', () => {
    for (const faceted of [false, true]) {
      const g = buildHeadGeometry({ ...defaultHeadParams(), faceted });
      expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
      const b = bbox(g);
      expect(Math.abs(b.min.y)).toBeLessThan(0.05);
      expect(b.max.y - b.min.y).toBeGreaterThan(1.8);
      expect(b.max.y - b.min.y).toBeLessThan(2.3);
    }
  });
  it('longer nose moves midline vertices forward', () => {
    const maxZ = (noseLength: number) => {
      const a = pos({ ...defaultHeadParams(), noseLength });
      let m = -Infinity;
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < 0.1) m = Math.max(m, a.getZ(i));
      return m;
    };
    expect(maxZ(1.4)).toBeGreaterThan(maxZ(0.6) + 0.1);
  });
  it('jaw changes the lower-half width', () => {
    const width = (jaw: number) => {
      const a = pos({ ...defaultHeadParams(), jaw });
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < a.count; i++) if (a.getY(i) < 0.7) { lo = Math.min(lo, a.getX(i)); hi = Math.max(hi, a.getX(i)); }
      return hi - lo;
    };
    expect(width(1.3)).toBeGreaterThan(width(0.7) + 0.05);
  });
  it('faceted is non-indexed', () => {
    expect(buildHeadGeometry({ ...defaultHeadParams(), faceted: true }).index).toBeNull();
  });
});

describe('loomisGuides', () => {
  it('returns non-empty finite polylines', () => {
    const g = loomisGuides(defaultHeadParams());
    for (const line of Object.values(g)) {
      expect(line.length).toBeGreaterThan(2);
      expect(line.flat().every(Number.isFinite)).toBe(true);
    }
  });
});
