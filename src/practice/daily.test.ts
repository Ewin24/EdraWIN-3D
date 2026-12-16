import { describe, expect, it } from 'vitest';
import { dailyChallenge } from './daily';

describe('dailyChallenge', () => {
  it('is stable for the same UTC day', () => {
    expect(dailyChallenge(new Date('2026-03-05T00:00:00Z'))).toEqual(dailyChallenge(new Date('2026-03-05T23:59:59Z')));
    expect(dailyChallenge(new Date('2026-03-05T10:00:00Z')).date).toBe('2026-03-05');
  });
  it('differs between days and respects the UTC boundary', () => {
    const a = dailyChallenge(new Date('2026-03-05T23:59:59Z'));
    const b = dailyChallenge(new Date('2026-03-06T00:00:00Z'));
    expect(b.date).toBe('2026-03-06');
    expect(a.seed).not.toBe(b.seed);
  });
  it('returns a known kind and integer seed', () => {
    const d = dailyChallenge(new Date('2026-01-01T00:00:00Z'));
    expect(['composition', 'angle', 'light']).toContain(d.kind);
    expect(Number.isInteger(d.seed)).toBe(true);
  });
});
