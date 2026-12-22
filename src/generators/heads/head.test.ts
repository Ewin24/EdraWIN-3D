import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  HEAD_PARAM_SPECS,
  buildBustGeometry,
  buildHeadGeometry,
  headLift,
  defaultHeadParams,
  loomisGuides,
  randomHeadParams,
  type HeadParams,
} from './head';

const numeric = Object.keys(HEAD_PARAM_SPECS) as (keyof typeof HEAD_PARAM_SPECS)[];

describe('randomHeadParams', () => {
  it('is deterministic and inside the spec ranges', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const p = randomHeadParams(seed);
      expect(randomHeadParams(seed)).toEqual(p);
      for (const k of numeric) {
        expect(p[k]).toBeGreaterThanOrEqual(HEAD_PARAM_SPECS[k].min);
        expect(p[k]).toBeLessThanOrEqual(HEAD_PARAM_SPECS[k].max);
      }
    }
  });
  it('varies with the seed', () => {
    expect(randomHeadParams(1)).not.toEqual(randomHeadParams(2));
  });
});

const pos = (p: HeadParams) => buildHeadGeometry(p).getAttribute('position');
const bbox = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute); // base pose only (geometry.boundingBox would include morph targets)

describe('buildHeadGeometry', () => {
  it('is finite, sits on the ground and is ~2 tall', () => {
    for (const faceted of [false, true]) {
      const g = buildHeadGeometry({ ...defaultHeadParams(), faceted });
      expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
      const b = bbox(g);
      expect(Math.abs(b.min.y)).toBeLessThan(0.05);
      expect(b.max.y - b.min.y).toBeGreaterThan(1.8);
      expect(b.max.y - b.min.y).toBeLessThan(2.3);
    }
  });
  it('longer nose moves midline vertices forward', () => {
    const maxZ = (noseLength: number) => {
      const a = pos({ ...defaultHeadParams(), noseLength });
      let m = -Infinity;
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < 0.1) m = Math.max(m, a.getZ(i));
      return m;
    };
    expect(maxZ(1.4)).toBeGreaterThan(maxZ(0.6) + 0.1);
  });
  it('jaw changes the lower-half width', () => {
    const width = (jaw: number) => {
      const a = pos({ ...defaultHeadParams(), jaw });
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < a.count; i++) if (a.getY(i) < 0.7) { lo = Math.min(lo, a.getX(i)); hi = Math.max(hi, a.getX(i)); }
      return hi - lo;
    };
    expect(width(1.3)).toBeGreaterThan(width(0.7) + 0.05);
  });
  it('faceted is non-indexed', () => {
    expect(buildHeadGeometry({ ...defaultHeadParams(), faceted: true }).index).toBeNull();
  });
});

describe('loomisGuides', () => {
  it('returns non-empty finite polylines', () => {
    const g = loomisGuides(defaultHeadParams());
    for (const line of Object.values(g)) {
      expect(line.length).toBeGreaterThan(2);
      expect(line.flat().every(Number.isFinite)).toBe(true);
    }
  });
});

describe('RF-34 blend shapes', () => {
  const targets = (g: THREE.BufferGeometry) => g.morphAttributes.position as THREE.BufferAttribute[];
  it('has smile/anger/surprise targets matching the vertex count (smooth and faceted)', () => {
    for (const faceted of [false, true]) {
      const g = buildHeadGeometry({ ...defaultHeadParams(), faceted });
      expect(targets(g)).toHaveLength(3);
      for (const t of targets(g)) {
        expect(t.count).toBe(g.getAttribute('position').count);
        expect([...t.array].every(Number.isFinite)).toBe(true);
      }
    }
  });
  it('smile lifts the mouth corners on average', () => {
    const g = buildHeadGeometry(defaultHeadParams());
    const a = g.getAttribute('position');
    let sum = 0, n = 0;
    for (let i = 0; i < a.count; i++) {
      if (a.getZ(i) > 0.5 && Math.abs(a.getX(i)) > 0.1 && Math.abs(a.getX(i)) < 0.35 && a.getY(i) > 0.3 && a.getY(i) < 0.45) {
        sum += targets(g)[0].getY(i);
        n++;
      }
    }
    expect(n).toBeGreaterThan(0);
    expect(sum / n).toBeGreaterThan(0.01);
  });
  it('surprise drops the lowest midline vertices (jaw opens)', () => {
    const g = buildHeadGeometry(defaultHeadParams());
    const a = g.getAttribute('position');
    let sum = 0, n = 0;
    for (let i = 0; i < a.count; i++) {
      if (a.getY(i) < 0.3 && Math.abs(a.getX(i)) < 0.1) { sum += targets(g)[2].getY(i); n++; }
    }
    expect(n).toBeGreaterThan(0);
    expect(sum / n).toBeLessThan(-0.05);
  });
  it('expression params do not change the base positions', () => {
    const a = pos(defaultHeadParams());
    const b = pos({ ...defaultHeadParams(), smile: 1, anger: 1, surprise: 1 });
    expect([...b.array]).toEqual([...a.array]);
  });
});

describe('RF-35 neck and torso', () => {
  it('is null without neck/torso', () => {
    expect(buildBustGeometry(defaultHeadParams())).toBeNull();
  });
  it('is finite, grounded and the head is lifted by its height', () => {
    for (const flags of [{ torso: true }, { neck: true }, { neck: true, torso: true }]) {
      const p = { ...defaultHeadParams(), ...flags };
      const bust = bbox(buildBustGeometry(p)!);
      expect(Number.isFinite(bust.min.y + bust.max.x + bust.max.z)).toBe(true);
      expect(Math.abs(bust.min.y)).toBeLessThan(1e-6);
      const a = pos(p);
      let minY = Infinity;
      for (let i = 0; i < a.count; i++) minY = Math.min(minY, a.getY(i));
      expect(Math.abs(minY - headLift(p))).toBeLessThan(0.03); // within one mesh cell
      expect(headLift(p)).toBeGreaterThan(0);
    }
  });
});
