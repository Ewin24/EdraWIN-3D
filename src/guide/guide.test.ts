import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultScene } from '../state/scene';
import { redo, undo, useSceneStore } from '../state/store';
import { useUiStore } from '../ui/uiStore';
import { GALLERY, COVER } from './gallery';
import { useGuideStore } from './guideStore';
import { STEP_IDS, withStep } from './steps';
import { SUBJECT_KINDS, buildSubject } from './subjects';
import es from './locales/es.json';
import en from './locales/en.json';

vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 720 });
vi.mock('../workers/world', async () => {
  const { generateWorld } = await import('../generators/world/world');
  return { generateWorldAsync: async (...a: Parameters<typeof generateWorld>) => generateWorld(...a) };
});

const thumbnails = Object.keys(import.meta.glob('/public/gallery/*.jpg'));
const scene = () => useSceneStore.getState().scene;
const past = () => useSceneStore.temporal.getState().pastStates.length;
const guide = () => useGuideStore.getState();

beforeEach(() => {
  useGuideStore.setState({ active: null, startOpen: true, loading: false, failed: false });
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

describe('withStep', () => {
  it('shows head guides only while building and gives back the original look', async () => {
    const base = await buildSubject({ kind: 'head', seed: 3 });
    const build = withStep(base, base, 'build');
    expect(build.objects[0].params).toMatchObject({ guides: true, faceted: true });
    expect(withStep(build, base, 'contour').objects[0].params).toMatchObject({ guides: false, faceted: false });
    expect(withStep(build, base, null)).toEqual(base);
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
    expect(scene().aids.grid).toBe('3x3');
    const modes = STEP_IDS.map((_, i) => (guide().goTo(i), scene().render.mode));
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
  it('closing the start screen cancels a subject that is still loading', async () => {
    const before = scene();
    const p = guide().start({ kind: 'landscape', seed: 42 });
    guide().closeStart();
    await p;
    expect(scene()).toBe(before);
    expect(guide().active).toBeNull();
  });
});
