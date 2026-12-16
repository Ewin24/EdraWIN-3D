import { describe, expect, it } from 'vitest';
import { valuePercent } from './value';

describe('valuePercent', () => {
  it('black is 0 and white is 100', () => {
    expect(valuePercent(0, 0, 0)).toBe(0);
    expect(valuePercent(255, 255, 255)).toBe(100);
  });
  it('mid grey is about 50', () => {
    expect(Math.abs(valuePercent(128, 128, 128) - 50)).toBeLessThan(10);
  });
});
