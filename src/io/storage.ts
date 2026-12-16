import { createStore, del, entries, get, set } from 'idb-keyval';
import type { Scene } from '../state/scene';

export type SavedScene = {
  id: string;
  name: string;
  createdAt: number;
  scene: Scene;
  thumbnail: string; // data URL
};

const store = createStore('sketch-playground', 'scenes');

export async function saveScene(name: string, scene: Scene, thumbnail: string): Promise<SavedScene> {
  const saved: SavedScene = { id: crypto.randomUUID(), name, createdAt: Date.now(), scene, thumbnail };
  await set(saved.id, saved, store);
  return saved;
}

export async function listScenes(): Promise<SavedScene[]> {
  const all = await entries<string, SavedScene>(store);
  return all.map(([, v]) => v).sort((a, b) => b.createdAt - a.createdAt);
}

export const loadScene = (id: string): Promise<SavedScene | undefined> => get<SavedScene>(id, store);

export const deleteScene = (id: string): Promise<void> => del(id, store);
