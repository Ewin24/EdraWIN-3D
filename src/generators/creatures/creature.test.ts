import { describe, expect, it } from 'vitest';
import { ARCHETYPES, INVENTED, POSES, buildCreature, creatureParamsFrom, defaultCreatureParams, generateSkeleton } from './creature';

const make = (o: object) => ({ ...defaultCreatureParams(), ...o });

describe('creature generator', () => {
  it('is deterministic per seed and varies across seeds', () => {
    const a = generateSkeleton('quadruped', make({ seed: 7 }));
    expect(generateSkeleton('quadruped', make({ seed: 7 }))).toEqual(a);
    expect(generateSkeleton('quadruped', make({ seed: 8 }))).not.toEqual(a);
  });

  it('leg count matches the params', () => {
    for (const legs of [2, 3, 4])
      for (const kind of INVENTED) {
        const tips = generateSkeleton(kind, make({ legs })).filter((b) => b.foot);
        expect(tips).toHaveLength(kind === 'biped' ? 2 : legs * 2);
        for (const t of tips) expect(t.end[1] - t.radius).toBeCloseTo(0, 5);
      }
  });

  it('is a finite tree with positive radii', () => {
    for (const kind of INVENTED)
      for (let seed = 1; seed <= 20; seed++) {
        const bones = generateSkeleton(kind, make({ seed }));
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

  it('keeps old scenes working: unknown types become a quadruped and poses fall back', () => {
    expect(creatureParamsFrom({ archetype: 'nope' }).archetype).toBe('quadruped');
    expect(() => buildCreature(make({ archetype: 'figure', pose: 'nope' }))).not.toThrow();
  });

  it('every body and pose is a finite skin on y=0 with outward normals, and its bones run inside it', () => {
    const bodies = [...ARCHETYPES.map((archetype) => ({ archetype, pose: '' })), ...(['figure', 'hand'] as const).flatMap((archetype) => POSES[archetype].map((pose) => ({ archetype, pose })))];
    for (const b of bodies)
      for (const volumes of [false, true]) {
        const { geometry: g, bones } = buildCreature(make({ ...b, seed: 3, volumes }));
        const p = g.getAttribute('position'), n = g.getAttribute('normal');
        expect(p.array.every(Number.isFinite) && n.array.every(Number.isFinite)).toBe(true);
        expect(g.boundingBox!.min.y).toBeCloseTo(0, 5);
        // Divergence theorem: a closed surface facing outwards has a positive volume.
        let v = 0;
        const i = g.index!.array, at = (k: number) => [p.getX(i[k]), p.getY(i[k]), p.getZ(i[k])];
        for (let k = 0; k < i.length; k += 3) {
          const [a, c, d] = [at(k), at(k + 1), at(k + 2)];
          v += a[0] * (c[1] * d[2] - c[2] * d[1]) + a[1] * (c[2] * d[0] - c[0] * d[2]) + a[2] * (c[0] * d[1] - c[1] * d[0]);
        }
        expect(v).toBeGreaterThan(0);
        expect(bones.length).toBeGreaterThan(3);
        const box = g.boundingBox!.clone().expandByScalar(0.05);
        for (const [s, e] of bones) for (const q of [s, e]) expect(box.containsPoint({ x: q[0], y: q[1], z: q[2] } as never)).toBe(true);
      }
  }, 30_000);
  it('is deterministic', () => {
    const build = () => buildCreature(make({ archetype: 'cat', seed: 5 })).geometry.getAttribute('position').array;
    expect(build()).toEqual(build());
  });
});
