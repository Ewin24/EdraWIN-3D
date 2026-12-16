import { describe, expect, it } from 'vitest';
import { fovFromFocal, viewPosition } from './math';

describe('camera math', () => {
  it('50mm is about 27 degrees vertical fov', () => {
    expect(fovFromFocal(50)).toBeCloseTo(26.99, 1);
  });
  it('wider focal means narrower fov', () => {
    expect(fovFromFocal(14)).toBeGreaterThan(fovFromFocal(200));
  });
  it('quick views keep the requested distance', () => {
    const p = viewPosition('threeQuarter', [0, 1, 0], 10);
    expect(Math.hypot(p[0], p[1] - 1, p[2])).toBeCloseTo(10);
  });
  it('low angle is below the target, high above', () => {
    expect(viewPosition('low', [0, 0, 0], 5)[1]).toBeLessThan(0);
    expect(viewPosition('high', [0, 0, 0], 5)[1]).toBeGreaterThan(0);
  });
});
