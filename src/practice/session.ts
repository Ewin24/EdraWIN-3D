export type ChangeKind = 'subject' | 'angle' | 'light';
export type Change = { kind: ChangeKind; seed: number };

/** mulberry32: small deterministic PRNG. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Elapsed ms at which change number `round` (0-based) fires. */
export const changeTime = (round: number, durationMs: number): number => (round + 1) * durationMs;

/** What to change at `round`: deterministic from the session seed. */
export function changeFor(sessionSeed: number, round: number, kinds: ChangeKind[]): Change | null {
  if (!kinds.length) return null;
  const r = rng((sessionSeed ^ Math.imul(round + 1, 0x9e3779b1)) >>> 0);
  return { kind: kinds[Math.floor(r() * kinds.length)], seed: Math.floor(r() * 0xffffffff) };
}
