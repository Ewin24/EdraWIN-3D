import { describe, expect, it } from 'vitest';
import { ARCHETYPES, buildCreatureGeometry, defaultCreatureParams, generateSkeleton } from './creature';

const make = (o: object) => ({ ...defaultCreatureParams(), ...o });

describe('creature generator', () => {
  it('is deterministic per seed and varies across seeds', () => {
    const a = generateSkeleton(make({ seed: 7 }));
    expect(generateSkeleton(make({ seed: 7 }))).toEqual(a);
    expect(generateSkeleton(make({ seed: 8 }))).not.toEqual(a);
  });

  it('leg count matches the params', () => {
    for (const legs of [2, 3, 4])
      for (const archetype of ['quadruped', 'insect'] as const) {
        const tips = generateSkeleton(make({ archetype, legs })).filter((b) => b.foot);
        expect(tips).toHaveLength(legs * 2);
        for (const t of tips) expect(t.end[1] - t.radius).toBeCloseTo(0, 5);
      }
    for (const archetype of ['biped', 'bird'] as const) {
      const tips = generateSkeleton(make({ archetype, legs: 4 })).filter((b) => b.foot);
      expect(tips).toHaveLength(2);
      for (const t of tips) expect(t.end[1] - t.radius).toBeCloseTo(0, 5);
    }
    expect(generateSkeleton(make({ archetype: 'fish' })).some((b) => b.foot)).toBe(false);
  });

  it('is a finite tree with positive radii', () => {
    for (const archetype of [...ARCHETYPES, 'random'] as const)
      for (let seed = 1; seed <= 20; seed++) {
        const bones = generateSkeleton(make({ archetype, seed }));
        bones.forEach((b, i) => {
          expect(b.id).toBe(i);
          expect(b.parent).toBeLessThan(i); // parents precede children: no cycles
          expect(b.parent).toBeGreaterThanOrEqual(-1);
          expect([...b.start, ...b.end].every(Number.isFinite)).toBe(true);
          expect(b.radius).toBeGreaterThan(0);
        });
        expect(bones.filter((b) => b.parent === -1)).toHaveLength(1);
      }
  });

  it('geometry rests on y=0 and is finite', () => {
    for (const archetype of ARCHETYPES) {
      const g = buildCreatureGeometry(generateSkeleton(make({ archetype, seed: 3 })));
      expect(g.boundingBox!.min.y).toBeCloseTo(0, 5);
      expect(g.getAttribute('position').array.every(Number.isFinite)).toBe(true);
    }
  });

  it('archetypes differ in bone count', () => {
    const counts = ARCHETYPES.map((archetype) => generateSkeleton(make({ archetype, legs: 3 })).length);
    expect(new Set(counts).size).toBe(ARCHETYPES.length);
  });
});
