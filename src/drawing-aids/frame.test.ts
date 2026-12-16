import { describe, expect, it } from 'vitest';
import { frameRect } from './frame';

describe('frameRect', () => {
  it('returns the whole view for none', () => {
    expect(frameRect(800, 600, 'none', false)).toEqual({ x: 0, y: 0, w: 800, h: 600 });
  });
  it('a4 portrait has 1:sqrt2 aspect, centred and inside the view', () => {
    const r = frameRect(1000, 800, 'a4', false);
    expect(r.w / r.h).toBeCloseTo(1 / Math.SQRT2, 5);
    expect(r.h).toBeCloseTo(800);
    expect(r.x + r.w / 2).toBeCloseTo(500);
    expect(r.y).toBeCloseTo(0);
  });
  it('landscape swaps the aspect', () => {
    const r = frameRect(1000, 800, 'letter', true);
    expect(r.w / r.h).toBeCloseTo(11 / 8.5, 5);
    expect(r.w).toBeLessThanOrEqual(1000);
  });
  it('square and 16:9', () => {
    expect(frameRect(1000, 800, 'square', false).w).toBeCloseTo(800);
    const r = frameRect(1000, 800, '16:9', true);
    expect(r.w / r.h).toBeCloseTo(16 / 9, 5);
    expect(r.w).toBeCloseTo(1000);
  });
});
