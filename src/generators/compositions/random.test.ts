import { describe, expect, it } from 'vitest';
import { primitiveHeight, primitiveRadius } from '../primitives';
import { generateComposition } from './random';

describe('generateComposition', () => {
  it('same seed gives the same scene', () =>
    expect(generateComposition(42)).toEqual(generateComposition(42)));
  it('different seeds differ', () =>
    expect(generateComposition(1)).not.toEqual(generateComposition(2)));

  it('seeds 1..200 satisfy the layout rules', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const objs = generateComposition(seed);
      expect(objs.length).toBeGreaterThanOrEqual(3);
      expect(objs.length).toBeLessThanOrEqual(7);
      expect(objs.some((o) => o.params.kind === 'plane')).toBe(false);
      const stacked = objs[1].transform.position[1] > 0;
      if (stacked) {
        let sum = 0;
        for (const o of objs) {
          expect(o.transform.position[1]).toBeCloseTo(sum, 6);
          sum += primitiveHeight(o.params);
        }
      } else {
        for (let i = 0; i < objs.length; i++) {
          expect(objs[i].transform.position[1]).toBe(0);
          for (let j = i + 1; j < objs.length; j++) {
            const [ax, , az] = objs[i].transform.position;
            const [bx, , bz] = objs[j].transform.position;
            const min = primitiveRadius(objs[i].params) + primitiveRadius(objs[j].params);
            expect(Math.hypot(ax - bx, az - bz)).toBeGreaterThanOrEqual(min);
          }
        }
      }
    }
  });
});
