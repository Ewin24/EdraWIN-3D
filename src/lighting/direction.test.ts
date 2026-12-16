import { describe, expect, it } from 'vitest';
import { angleToDirection, directionToAngle, reflectDirection } from './direction';

describe('direction', () => {
  it('round-trips azimuth/elevation', () => {
    for (const [az, el] of [[0, 0], [45, 35], [90, 10], [200, -40], [359, 80]]) {
      const [a, e] = directionToAngle(angleToDirection(az, el));
      expect(a).toBeCloseTo(az, 5);
      expect(e).toBeCloseTo(el, 5);
    }
  });
  it('elevation 90 points up', () => {
    expect(angleToDirection(0, 90)[1]).toBeCloseTo(1);
  });
  it('reflect(-v, n) for a view looking straight down on an upward normal gives up', () => {
    // view direction v points from the camera to the surface; light comes from the mirror direction
    const l = reflectDirection([0, -1, 0], [0, 1, 0]);
    expect(l[1]).toBeCloseTo(1);
  });
});
