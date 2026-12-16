export type DailyKind = 'composition' | 'angle' | 'light';
export type Daily = { date: string; seed: number; kind: DailyKind };

const KINDS: DailyKind[] = ['composition', 'angle', 'light'];

/** FNV-1a 32-bit. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Same UTC day -> same challenge for every user. */
export function dailyChallenge(date: Date): Daily {
  const d = date.toISOString().slice(0, 10);
  const h = fnv1a(d);
  return { date: d, seed: h, kind: KINDS[fnv1a(d + ':kind') % KINDS.length] };
}
