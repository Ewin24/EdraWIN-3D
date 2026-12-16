import { describe, expect, it } from 'vitest';
import { composerNeeded, effectiveSteps, hatchLayers, materialKind, outlinesActive } from './modes';
import { defaultScene, type RenderState } from '../state/scene';

const r = (p: Partial<RenderState>): RenderState => ({
  ...defaultScene().render,
  mode: 'pbr',
  valueSteps: 4,
  outlines: false,
  outlineWidth: 1,
  ...p,
});

describe('render mode helpers', () => {
  it('effectiveSteps is null unless values/notan', () => {
    expect(effectiveSteps(r({ mode: 'pbr' }))).toBeNull();
    expect(effectiveSteps(r({ mode: 'flat' }))).toBeNull();
    expect(effectiveSteps(r({ mode: 'lines' }))).toBeNull();
  });
  it('values uses valueSteps clamped to 2..7', () => {
    expect(effectiveSteps(r({ mode: 'values', valueSteps: 5 }))).toBe(5);
    expect(effectiveSteps(r({ mode: 'values', valueSteps: 1 }))).toBe(2);
    expect(effectiveSteps(r({ mode: 'values', valueSteps: 9 }))).toBe(7);
  });
  it('notan is min(valueSteps, 3), at least 2', () => {
    expect(effectiveSteps(r({ mode: 'notan', valueSteps: 7 }))).toBe(3);
    expect(effectiveSteps(r({ mode: 'notan', valueSteps: 2 }))).toBe(2);
    expect(effectiveSteps(r({ mode: 'notan', valueSteps: 1 }))).toBe(2);
  });
  it('outlines are active when enabled or in lines mode', () => {
    expect(outlinesActive(r({}))).toBe(false);
    expect(outlinesActive(r({ outlines: true }))).toBe(true);
    expect(outlinesActive(r({ mode: 'lines' }))).toBe(true);
  });
  it('materialKind maps modes to material families', () => {
    expect(materialKind('pbr')).toBe('standard');
    expect(materialKind('flat')).toBe('flat');
    expect(materialKind('values')).toBe('posterized');
    expect(materialKind('notan')).toBe('posterized');
    expect(materialKind('lines')).toBe('basic');
  });
  it('materialKind: falseColor overrides the mode', () => {
    expect(materialKind('pbr', true)).toBe('falseColor');
    expect(materialKind('lines', true)).toBe('falseColor');
    expect(materialKind('lines', false)).toBe('basic');
  });
  it('composerNeeded only for outlines, ao or lines mode', () => {
    expect(composerNeeded(r({}))).toBe(false);
    expect(composerNeeded(r({ wireframe: true, falseColor: true }))).toBe(false);
    expect(composerNeeded(r({ outlines: true }))).toBe(true);
    expect(composerNeeded(r({ ao: true }))).toBe(true);
    expect(composerNeeded(r({ mode: 'lines' }))).toBe(true);
  });
});

describe('hatching modes (RF-76)', () => {
  it('materialKind maps hatching and charcoal', () => {
    expect(materialKind('hatching')).toBe('hatching');
    expect(materialKind('charcoal')).toBe('charcoal');
    expect(materialKind('hatching', true)).toBe('falseColor');
  });
  it('effectiveSteps is null for hatching/charcoal', () => {
    expect(effectiveSteps(r({ mode: 'hatching' }))).toBeNull();
    expect(effectiveSteps(r({ mode: 'charcoal' }))).toBeNull();
  });
  it('hatching needs no composer', () => {
    expect(composerNeeded(r({ mode: 'hatching' }))).toBe(false);
  });
  it('hatchLayers: paper is empty, darker means more layers (max 4), monotonic', () => {
    expect(hatchLayers(1, 4)).toBe(0);
    expect(hatchLayers(0, 4)).toBe(4);
    let prev = 0;
    for (let l = 1; l >= 0; l -= 0.05) {
      const n = hatchLayers(l, 4);
      expect(n).toBeGreaterThanOrEqual(prev);
      prev = n;
    }
    expect(hatchLayers(0.5, 10)).toBeGreaterThanOrEqual(hatchLayers(0.5, 1));
  });
});
