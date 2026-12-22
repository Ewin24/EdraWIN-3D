import { describe, expect, it } from 'vitest';
import { buildOrganicGeometry, type OrganicParams } from './organic';
import { buildLatheGeometry, randomVaseProfile } from './lathe';
import { PRESETS } from './presets';

const base: OrganicParams = { preset: 'pear', intensity: 0.5, detail: 3, scale: 1 };
const pos = (g: ReturnType<typeof buildOrganicGeometry>) => Array.from(g.getAttribute('position').array);

describe('organic', () => {
  it('is deterministic, finite and sits on y=0 for every preset', () => {
    for (const preset of ['rock', 'drop', 'apple', 'pear', 'lemon'] as const) {
      const a = buildOrganicGeometry(7, { ...base, preset });
      expect(pos(a)).toEqual(pos(buildOrganicGeometry(7, { ...base, preset })));
      expect(pos(a).every(Number.isFinite)).toBe(true);
      a.computeBoundingBox();
      expect(a.boundingBox!.min.y).toBeCloseTo(0, 5);
    }
  });
  it('intensity changes positions; seed changes positions', () => {
    expect(pos(buildOrganicGeometry(7, { ...base, intensity: 0 }))).not.toEqual(pos(buildOrganicGeometry(7, { ...base, intensity: 1 })));
    expect(pos(buildOrganicGeometry(7, base))).not.toEqual(pos(buildOrganicGeometry(8, base)));
  });
});

describe('lathe', () => {
  it('random profile is deterministic and within bounds', () => {
    const p = randomVaseProfile(3);
    expect(p).toEqual(randomVaseProfile(3));
    expect(p.length).toBeGreaterThanOrEqual(4);
    expect(p.length).toBeLessThanOrEqual(12);
    expect(p.every((r) => r >= 0.05 && r <= 1.2)).toBe(true);
  });
  it('geometry sits on y=0 and is finite', () => {
    const g = buildLatheGeometry({ profile: randomVaseProfile(3), height: 2, segments: 16 });
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0, 5);
    expect(g.boundingBox!.max.y).toBeCloseTo(2, 1);
    expect(Array.from(g.getAttribute('position').array).every(Number.isFinite)).toBe(true);
  });
});

describe('presets', () => {
  for (const [name, make] of Object.entries(PRESETS)) {
    it(`${name}: unique ids, deterministic, finite transforms`, () => {
      const objs = make(5);
      expect(objs.length).toBeGreaterThanOrEqual(1);
      expect(new Set(objs.map((o) => o.id)).size).toBe(objs.length);
      expect(make(5)).toEqual(objs);
      for (const o of objs) expect([...o.transform.position, ...o.transform.rotation, ...o.transform.scale].every(Number.isFinite)).toBe(true);
    });
  }
  it('mannequin and hand are one sculpted, posed object', () => {
    for (const k of ['mannequin', 'hand'] as const) {
      const [o, ...rest] = PRESETS[k](1);
      expect(rest).toHaveLength(0);
      expect(o.generator).toBe('creature');
      expect(o.params.pose).toBeTruthy();
    }
  });
});
