import { describe, expect, it } from 'vitest';
import { defaultScene, normalizeScene } from './scene';
import { decodeScene } from '../io/url';
import LZString from 'lz-string';

// Shape of an MVP scene before the v1 fields existed.
const mvpScene = {
  version: 1,
  seed: 7,
  objects: [{ id: 'a', generator: 'world', params: { size: 64 }, transform: { position: [1, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }, material: { color: '#fff', roughness: 0.5 } }],
  lights: { key: { azimuth: 10, elevation: 20, intensity: 2, kelvin: 4000 }, ambient: 0.1, fill: 0.1, shadows: { enabled: true, softness: 0.5, mapSize: 1024 } },
  camera: { type: 'perspective', focalMm: 35, position: [1, 2, 3], target: [0, 0, 0] },
  render: { mode: 'values', valueSteps: 3, outlines: true, outlineWidth: 2 },
  environment: { ground: true, groundColor: '#888', groundRoughness: 0.9, background: '#eee' },
  aids: { grid: '3x3', gridCustom: [3, 3] },
};

describe('normalizeScene', () => {
  it('keeps saved values and fills v1 fields with defaults', () => {
    const s = normalizeScene(mvpScene);
    const d = defaultScene();
    expect(s.seed).toBe(7);
    expect(s.render.mode).toBe('values');
    expect(s.render.ao).toBe(false);
    expect(s.lights.extra).toEqual([]);
    expect(s.lights.key.kelvin).toBe(4000);
    expect(s.camera.focalMm).toBe(35);
    expect(s.camera.section).toEqual(d.camera.section);
    expect(s.environment.fog).toEqual(d.environment.fog);
    expect(s.aids.mirror).toBe(false);
    expect(s.cameras).toEqual([]);
  });

  it('keeps object params as saved, without defaults leaking in', () => {
    const s = normalizeScene(mvpScene);
    expect(s.objects[0].params).toEqual({ size: 64 });
    expect(s.objects[0].transform.position).toEqual([1, 0, 0]);
  });

  it('fills missing object transform and material', () => {
    const s = normalizeScene({ ...mvpScene, objects: [{ id: 'b', generator: 'primitive', params: { kind: 'cube' } }, 'junk'] });
    expect(s.objects).toHaveLength(1);
    expect(s.objects[0].transform.scale).toEqual([1, 1, 1]);
    expect(s.objects[0].material.roughness).toBeTypeOf('number');
  });

  it('decodes an old MVP share link', () => {
    const s = decodeScene(LZString.compressToEncodedURIComponent(JSON.stringify(mvpScene)));
    expect(s?.environment.backgroundMode).toBe('color');
  });
});

describe('v2 optional fields', () => {
  it('normalizeScene fills hatch and hdri defaults for an old scene', () => {
    const old = JSON.parse(JSON.stringify(defaultScene())) as { render: Record<string, unknown>; lights: Record<string, unknown> };
    delete old.render.hatchDensity;
    delete old.lights.hdri;
    const s = normalizeScene(old);
    expect(s.render.hatchDensity).toBe(4);
    expect(s.lights.hdri).toBe('');
  });
});
