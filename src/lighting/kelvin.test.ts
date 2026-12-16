import { describe, expect, it } from 'vitest';
import { kelvinToRgb } from './kelvin';

describe('kelvinToRgb', () => {
  it('6500K is approximately white', () => {
    const [r, g, b] = kelvinToRgb(6500);
    for (const c of [r, g, b]) expect(c).toBeGreaterThan(0.95);
  });
  it('2000K is reddish', () => {
    const [r, g, b] = kelvinToRgb(2000);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(b).toBeLessThan(0.2);
  });
  it('10000K is bluish', () => {
    const [r, , b] = kelvinToRgb(10000);
    expect(b).toBeGreaterThan(r);
  });
  it('stays within 0..1', () => {
    for (const k of [1000, 3000, 6500, 12000, 40000]) {
      for (const c of kelvinToRgb(k)) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(1);
      }
    }
  });
});
