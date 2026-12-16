import { describe, expect, it } from 'vitest';
import { int, mulberry32, pick, range } from './prng';

const seq = (seed: number) => {
  const r = mulberry32(seed);
  return Array.from({ length: 10 }, r);
};

describe('mulberry32', () => {
  it('same seed gives same sequence', () => expect(seq(7)).toEqual(seq(7)));
  it('different seeds differ', () => expect(seq(7)).not.toEqual(seq(8)));
  it('helpers stay in bounds', () => {
    const r = mulberry32(1);
    for (let i = 0; i < 200; i++) {
      const v = range(r, 2, 3);
      expect(v >= 2 && v < 3).toBe(true);
      const n = int(r, 3, 7);
      expect(n >= 3 && n <= 7 && Number.isInteger(n)).toBe(true);
      expect(['a', 'b']).toContain(pick(r, ['a', 'b']));
    }
  });
});
