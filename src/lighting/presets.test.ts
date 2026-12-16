import { describe, expect, it } from 'vitest';
import { LIGHT_PRESETS } from './presets';

const mod = (v: number) => ((v % 360) + 360) % 360;

describe('light presets', () => {
  it('returns finite key values for every preset', () => {
    for (const f of Object.values(LIGHT_PRESETS)) {
      const k = f(30).key!;
      for (const v of [k.azimuth, k.elevation, k.intensity, k.kelvin]) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it('rembrandt sits 45 degrees to the side of the camera', () => {
    const d = mod(LIGHT_PRESETS.rembrandt(100).key!.azimuth - 100);
    expect([45, 315]).toContain(Math.round(d));
  });
  it('sunset is warmer than noon', () => {
    expect(LIGHT_PRESETS.sunset(0).key!.kelvin).toBeLessThan(LIGHT_PRESETS.noon(0).key!.kelvin);
  });
  it('backlight is behind the camera view and adds a rim light', () => {
    const p = LIGHT_PRESETS.backlight(20);
    expect(Math.round(mod(p.key!.azimuth - 20))).toBe(180);
    expect(p.extra?.some((l) => l.type === 'rim')).toBe(true);
  });
});
