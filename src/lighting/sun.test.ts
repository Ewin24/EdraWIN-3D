import { describe, expect, it } from 'vitest';
import { sunAngles, sunIntensity, sunKelvin } from './sun';

describe('sun', () => {
  it('elevation peaks at noon and is negative at midnight', () => {
    expect(sunAngles(12).elevation).toBeGreaterThan(sunAngles(8).elevation);
    expect(sunAngles(8).elevation).toBeGreaterThan(0);
    expect(sunAngles(0).elevation).toBeLessThan(0);
  });
  it('rises in the east (az 90 = +X) and sets in the west (270)', () => {
    expect(Math.abs(sunAngles(6.5).azimuth - 90)).toBeLessThan(15);
    expect(Math.abs(sunAngles(17.5).azimuth - 270)).toBeLessThan(15);
  });
  it('kelvin rises with elevation; night keeps a light floor', () => {
    let prev = sunKelvin(0);
    for (let e = 5; e <= 60; e += 5) { expect(sunKelvin(e)).toBeGreaterThan(prev); prev = sunKelvin(e); }
    expect(sunIntensity(-30)).toBeGreaterThan(0);
    expect(sunIntensity(60)).toBeGreaterThan(sunIntensity(-30));
  });
});
