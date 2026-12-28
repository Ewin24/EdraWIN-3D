import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { SceneObject } from '../../state/scene';
import { buildPrimitiveGeometry } from '../primitives';
import { buildOrganicGeometry, type OrganicParams } from './organic';
import { buildLatheGeometry, parseProfile, randomVaseProfile } from './lathe';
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

describe('fruit', () => {
  it('is finite, grounded and smooth enough at every detail, with a stalk on apple and pear only', () => {
    for (const preset of ['drop', 'apple', 'pear', 'lemon'] as const)
      for (const detail of [1, 3, 6])
        for (const intensity of [0, 1]) {
          const g = buildOrganicGeometry(3, { preset, intensity, detail, scale: 0.5 });
          g.computeBoundingBox();
          expect(g.boundingBox!.min.y).toBeCloseTo(0, 5);
          expect(pos(g).every(Number.isFinite)).toBe(true);
          expect(Array.from(g.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
          expect(g.getAttribute('position').count).toBeGreaterThan(300);
          const darkened = Array.from(g.getAttribute('color').array).some((c) => c < 1);
          expect(darkened).toBe(preset === 'apple' || preset === 'pear');
        }
  });
});

/** World-space vertices of a still life object, as the scene places it. */
function world({ generator, params, transform }: SceneObject) {
  const g =
    generator === 'organic' ? buildOrganicGeometry(Number(params.seed), params as unknown as OrganicParams)
    : generator === 'lathe' ? buildLatheGeometry({ profile: parseProfile(params.profile), height: Number(params.height), segments: Number(params.segments) })
    : buildPrimitiveGeometry(params);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...transform.position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...transform.rotation)), new THREE.Vector3(...transform.scale));
  g.applyMatrix4(m).computeBoundingBox();
  const box = g.boundingBox!;
  const centre = box.getCenter(new THREE.Vector3());
  const p = g.getAttribute('position');
  let r = 0;
  for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i) - centre.x, p.getZ(i) - centre.z));
  return { box, x: centre.x, z: centre.z, r, verts: p };
}

describe('still life', () => {
  it('objects stand on the table and do not intersect, over 50 seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      const [table, ...things] = PRESETS.stillLife(seed);
      expect(table.name).toBe('table');
      expect(things.length).toBeGreaterThanOrEqual(5);
      const turn = table.transform.rotation[1];
      const w = things.map((o) => ({ o, ...world(o) }));
      const holder = w.find((a) => a.o.name === 'bowl' || a.o.name === 'plate')!;
      const held = (a: (typeof w)[number]) => a.o.generator === 'organic' && Math.hypot(a.x - holder.x, a.z - holder.z) < holder.r;
      for (const a of w) {
        // resting on the top (0.2), or on the floor of the bowl or plate
        expect(a.box.min.y).toBeGreaterThan(0.199);
        expect(a.box.min.y).toBeLessThan(held(a) ? 0.25 : 0.201);
        let outX = 0, outZ = 0; // furthest reach in the table's own axes
        for (let i = 0; i < a.verts.count; i++) {
          const x = a.verts.getX(i), z = a.verts.getZ(i);
          outX = Math.max(outX, Math.abs(x * Math.cos(turn) - z * Math.sin(turn)));
          outZ = Math.max(outZ, Math.abs(z * Math.cos(turn) + x * Math.sin(turn)));
        }
        expect(outX).toBeLessThan(Number(table.params.width) / 2);
        expect(outZ).toBeLessThan(Number(table.params.depth) / 2);
      }
      for (const [i, a] of w.entries())
        for (const b of w.slice(i + 1)) {
          if ((a === holder && held(b)) || (b === holder && held(a))) continue;
          expect(Math.hypot(a.x - b.x, a.z - b.z), `seed ${seed}: ${a.o.id} / ${b.o.id}`).toBeGreaterThan(a.r + b.r - 0.02);
        }
    }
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
