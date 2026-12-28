import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultScene } from '../state/scene';
import { redo, undo, useSceneStore } from '../state/store';
import { useUiStore } from '../ui/uiStore';
import { GALLERY, COVER } from './gallery';
import { useGuideStore } from './guideStore';
import { familyOf, stepsFor, withStep, type Family } from './steps';
import { SUBJECT_KINDS, buildSubject, type SubjectKind } from './subjects';
import es from './locales/es.json';
import en from './locales/en.json';

const saved = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) });
vi.mock('../workers/world', async () => {
  const { generateWorld } = await import('../generators/world/world');
  return { generateWorldAsync: async (...a: Parameters<typeof generateWorld>) => generateWorld(...a) };
});

const thumbnails = Object.keys(import.meta.glob('/public/gallery/*.jpg'));
const scene = () => useSceneStore.getState().scene;
const past = () => useSceneStore.temporal.getState().pastStates.length;
const guide = () => useGuideStore.getState();

beforeEach(() => {
  useGuideStore.setState({ active: null, startOpen: true, loading: false, failed: false, last: null, done: [] });
  saved.clear();
  useUiStore.setState({ panelOpen: true });
  useSceneStore.setState({ scene: defaultScene(), selectedId: null });
  useSceneStore.temporal.getState().clear();
});

describe('subjects and gallery', () => {
  it('builds a non-empty deterministic scene for every quick subject and gallery entry', async () => {
    for (const spec of [...SUBJECT_KINDS.map((kind) => ({ kind, seed: 9 })), ...GALLERY.map((g) => g.spec)]) {
      const s = await buildSubject(spec);
      expect(s.objects.length).toBeGreaterThan(0);
      expect(s.camera.position.every(Number.isFinite)).toBe(true);
      expect((await buildSubject(spec)).objects).toEqual(s.objects);
    }
  });
  it('has a unique id, thumbnail and title in both languages for every entry', () => {
    expect(new Set(GALLERY.map((g) => g.id)).size).toBe(GALLERY.length);
    for (const { id } of GALLERY) {
      expect(thumbnails).toContain(`/public/gallery/${id}.jpg`);
      expect(es.gallery).toHaveProperty(id);
      expect(en.gallery).toHaveProperty(id);
    }
    for (const kind of SUBJECT_KINDS) expect(GALLERY.some((g) => g.id === COVER[kind])).toBe(true);
  });
});

/** Every step needs a title, a reason, two or three tasks, a self-check and the usual mistake. */
function checkStep(common: object, subject: string) {
  const text = { ...common, ...(common as Record<string, object>)[subject] };
  const s = expect.stringMatching(/\S/);
  expect(text).toMatchObject({ title: s, why: s, do: expect.any(Array), check: s, avoid: s });
  const tasks = (text as unknown as { do: string[] }).do;
  expect(tasks.length).toBeGreaterThanOrEqual(2);
  expect(tasks.length).toBeLessThanOrEqual(3);
}

describe('withStep', () => {
  it('shows head guides only while building and gives back the original look', async () => {
    const base = await buildSubject({ kind: 'head', seed: 3 });
    const params = (s: Parameters<typeof withStep>[2]) => withStep(base, base, s).objects[0].params;
    expect(params('volumes')).toMatchObject({ volumes: true, faceted: false });
    expect(params('axes')).toMatchObject({ volumes: false, guides: true, faceted: false });
    expect(params('planes')).toMatchObject({ guides: false, faceted: true });
    expect(params('contour')).toMatchObject({ volumes: false, guides: false, faceted: false });
    expect(withStep(withStep(base, base, 'planes'), base, null)).toEqual(base);
  });
  it('gives each subject its own steps, with complete texts in both languages', async () => {
    const expected: [SubjectKind, Family, number][] = [['shapes', 'solid', 6], ['head', 'head', 8], ['figure', 'figure', 7], ['hand', 'hand', 7], ['creature', 'creature', 7], ['landscape', 'landscape', 6]];
    for (const [kind, family, count] of expected) {
      const base = await buildSubject({ kind, seed: 4 });
      expect(familyOf(base)).toBe(family);
      expect(stepsFor(family)).toHaveLength(count);
      for (const step of stepsFor(family)) for (const l of [es, en]) checkStep(l.guide.step[step], family);
    }
  });
  it('keeps the contour in the tonal steps of a model, not in a landscape', async () => {
    for (const [kind, on] of [['vase', true], ['landscape', false]] as const) {
      const base = await buildSubject({ kind, seed: 7 });
      for (const step of ['shadow', 'values'] as const) expect(withStep(base, base, step).render.outlines).toBe(on);
      expect(withStep(base, base, 'finish').render.outlines).toBe(base.render.outlines);
    }
  });
  it('keeps what the user moved: camera, light direction and transforms', () => {
    const base = defaultScene();
    const moved = structuredClone(base);
    moved.lights.key.azimuth = 200;
    moved.objects[0].transform.position = [2, 0, 0];
    moved.camera.position = [1, 1, 1];
    expect(withStep(withStep(moved, base, 'shadow'), base, null)).toEqual(moved);
  });
});

describe('guide session', () => {
  it('starts with one click, walks every step and restores the look, as a single undo step', async () => {
    const before = scene();
    await guide().start({ kind: 'shapes', seed: 11 });
    expect(guide()).toMatchObject({ startOpen: false, loading: false });
    expect(useUiStore.getState().panelOpen).toBe(false);
    const modes = guide().active!.steps.map((_, i) => (guide().goTo(i), scene().render.mode));
    expect(modes).toEqual(['flat', 'flat', 'lines', 'notan', 'values', 'pbr']);
    guide().exit();
    expect(guide().active).toBeNull();
    expect(useUiStore.getState().panelOpen).toBe(true);
    expect(scene().render).toEqual(before.render);
    expect(scene().aids).toEqual(before.aids);
    expect(past()).toBe(1);
    undo();
    expect(scene()).toBe(before);
  });
  it('undo and redo of a change made during the guide never bring back a step look', async () => {
    await guide().start({ kind: 'shapes', seed: 11 });
    guide().goTo(3);
    useSceneStore.getState().updateKeyLight({ azimuth: 200 });
    guide().exit();
    undo();
    expect(scene().render.mode).toBe('pbr');
    expect(scene().lights.key.azimuth).not.toBe(200);
    redo();
    expect(scene().render.mode).toBe('pbr');
    expect(scene().lights.key.azimuth).toBe(200);
  });
  it('undoing past the start ends the guide', async () => {
    const before = scene();
    await guide().start({ kind: 'shapes', seed: 11 });
    undo();
    expect(guide().active).toBeNull();
    expect(scene()).toBe(before);
  });
  it('runs over the current scene without replacing its objects', async () => {
    const { objects } = scene();
    await guide().start(null);
    expect(guide().active?.spec).toBeNull();
    guide().exit();
    expect(scene().objects).toEqual(objects);
  });
  it('continues an unfinished guide at the same step and view, and forgets it once finished', async () => {
    await guide().start({ kind: 'head', seed: 5 }, 'portrait');
    const objects = scene().objects.map((o) => o.params.seed);
    guide().goTo(4);
    guide().exit();
    expect(guide().last).toMatchObject({ id: 'portrait', step: 4 });
    expect(JSON.parse(saved.get('guide-last')!)).toEqual(guide().last);
    useGuideStore.setState({ last: { ...guide().last!, position: [1, 2, 3] } });
    await guide().resume();
    expect(guide().active).toMatchObject({ step: 4, id: 'portrait' });
    expect(scene().camera.position).toEqual([1, 2, 3]);
    expect(scene().objects.map((o) => o.params.seed)).toEqual(objects);
    guide().finish();
    expect(guide()).toMatchObject({ active: null, last: null, done: ['portrait'] });
    expect(saved.has('guide-last')).toBe(false);
  });
  it('peeks at the finished model and returns to the look of the step', async () => {
    await guide().start({ kind: 'shapes', seed: 11 });
    guide().goTo(2);
    guide().peek(true);
    expect(scene().render.mode).toBe('pbr');
    guide().peek(false);
    expect(scene().render.mode).toBe('lines');
  });
  it('closing the start screen cancels a subject that is still loading', async () => {
    const before = scene();
    const p = guide().start({ kind: 'landscape', seed: 42 });
    guide().closeStart();
    await p;
    expect(scene()).toBe(before);
    expect(guide().active).toBeNull();
  });
});
