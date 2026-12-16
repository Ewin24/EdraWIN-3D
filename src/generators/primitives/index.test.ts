import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  buildPrimitiveGeometry, defaultPrimitiveParams, PRIMITIVE_KINDS, PRIMITIVE_PARAM_SPECS,
  primitiveHeight, primitiveRadius,
} from './index';

describe('primitives', () => {
  it('has all 10 kinds', () => expect(PRIMITIVE_KINDS).toHaveLength(10));
  for (const kind of PRIMITIVE_KINDS) {
    it(`${kind}: sits on y=0, finite, specs valid, metrics match`, () => {
      for (const s of PRIMITIVE_PARAM_SPECS[kind]) {
        expect(s.default).toBeGreaterThanOrEqual(s.min);
        expect(s.default).toBeLessThanOrEqual(s.max);
      }
      const params = defaultPrimitiveParams(kind);
      expect(params.kind).toBe(kind);
      const g = buildPrimitiveGeometry(params);
      g.computeBoundingBox();
      const box = g.boundingBox as THREE.Box3;
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeCloseTo(primitiveHeight(params), 3);
      expect(primitiveRadius(params)).toBeGreaterThan(0);
      expect(Array.from(g.getAttribute('position').array).every(Number.isFinite)).toBe(true);
    });
  }
  it('cube bevel builds a rounded box', () => {
    const g = buildPrimitiveGeometry({ ...defaultPrimitiveParams('cube'), bevel: 0.3 });
    expect(g.getAttribute('position').count).toBeGreaterThan(24);
  });
});
