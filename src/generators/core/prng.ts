/** Seeded PRNG (mulberry32). Never use Math.random in generators. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng: () => number, min: number, max: number): number =>
  min + rng() * (max - min);

export const int = (rng: () => number, min: number, maxInclusive: number): number =>
  Math.floor(range(rng, min, maxInclusive + 1));

export const pick = <T>(rng: () => number, arr: readonly T[]): T => arr[int(rng, 0, arr.length - 1)];

/** A new seed for "another one": the only place where chance is not repeatable. */
export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000_000;
