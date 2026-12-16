import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { defaultScene } from '../state/scene';
import { deleteScene, listScenes, loadScene, saveScene } from './storage';

describe('storage', () => {
  it('saves, lists newest first, loads and deletes', async () => {
    const a = await saveScene('a', defaultScene(), 'data:image/jpeg;base64,AA');
    await new Promise((r) => setTimeout(r, 5));
    const b = await saveScene('b', defaultScene(), 'data:image/jpeg;base64,BB');
    expect((await listScenes()).map((x) => x.id)).toEqual([b.id, a.id]);
    expect(await loadScene(a.id)).toEqual(a);
    await deleteScene(a.id);
    expect(await loadScene(a.id)).toBeUndefined();
    expect((await listScenes()).map((x) => x.id)).toEqual([b.id]);
  });
});
