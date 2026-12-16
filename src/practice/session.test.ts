import { describe, expect, it } from 'vitest';
import { changeFor, changeTime, rng } from './session';

describe('session', () => {
  it('is deterministic from the session seed', () => {
    const seq = (s: number) => [0, 1, 2, 3].map((r) => changeFor(s, r, ['subject', 'angle', 'light']));
    expect(seq(42)).toEqual(seq(42));
    expect(seq(42)).not.toEqual(seq(43));
    expect(rng(1)()).toBe(rng(1)());
  });
  it('only picks selected kinds; none selected -> null', () => {
    for (let r = 0; r < 20; r++) expect(changeFor(7, r, ['light'])?.kind).toBe('light');
    expect(changeFor(7, 0, [])).toBeNull();
  });
  it('change times are multiples of the duration', () => {
    expect([0, 1, 2].map((r) => changeTime(r, 30000))).toEqual([30000, 60000, 90000]);
  });
});
