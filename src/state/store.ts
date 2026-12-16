import { create } from 'zustand';
import { temporal } from 'zundo';
import { defaultScene } from './scene';
import type {
  Scene,
  SceneObject,
  Lights,
  KeyLight,
  CameraState,
  RenderState,
  Environment,
  Aids,
} from './scene';

type State = {
  scene: Scene;
  selectedId: string | null;
  setScene: (s: Scene) => void;
  addObject: (o: SceneObject) => void;
  updateObject: (id: string, patch: Partial<SceneObject>) => void;
  removeObject: (id: string) => void;
  select: (id: string | null) => void;
  setSeed: (n: number) => void;
  updateLights: (patch: Partial<Lights>) => void;
  updateKeyLight: (patch: Partial<KeyLight>) => void;
  updateCamera: (patch: Partial<CameraState>) => void;
  updateRender: (patch: Partial<RenderState>) => void;
  updateEnvironment: (patch: Partial<Environment>) => void;
  updateAids: (patch: Partial<Aids>) => void;
};

export const useSceneStore = create<State>()(
  temporal(
    (set) => ({
      scene: defaultScene(),
      selectedId: null,
      setScene: (scene) => set({ scene }),
      addObject: (o) => set((s) => ({ scene: { ...s.scene, objects: [...s.scene.objects, o] } })),
      updateObject: (id, patch) =>
        set((s) => ({
          scene: {
            ...s.scene,
            objects: s.scene.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
          },
        })),
      removeObject: (id) =>
        set((s) => ({
          scene: { ...s.scene, objects: s.scene.objects.filter((o) => o.id !== id) },
          selectedId: s.selectedId === id ? null : s.selectedId,
        })),
      select: (selectedId) => set({ selectedId }),
      setSeed: (seed) => set((s) => ({ scene: { ...s.scene, seed } })),
      updateLights: (p) =>
        set((s) => ({ scene: { ...s.scene, lights: { ...s.scene.lights, ...p } } })),
      updateKeyLight: (p) =>
        set((s) => ({
          scene: {
            ...s.scene,
            lights: { ...s.scene.lights, key: { ...s.scene.lights.key, ...p } },
          },
        })),
      updateCamera: (p) =>
        set((s) => ({ scene: { ...s.scene, camera: { ...s.scene.camera, ...p } } })),
      updateRender: (p) =>
        set((s) => ({ scene: { ...s.scene, render: { ...s.scene.render, ...p } } })),
      updateEnvironment: (p) =>
        set((s) => ({ scene: { ...s.scene, environment: { ...s.scene.environment, ...p } } })),
      updateAids: (p) => set((s) => ({ scene: { ...s.scene, aids: { ...s.scene.aids, ...p } } })),
    }),
    // Only `scene` is tracked; selection never enters history.
    {
      limit: 100,
      partialize: (s) => ({ scene: s.scene }),
      equality: (a, b) => a.scene === b.scene,
    },
  ),
);

export const undo = () => useSceneStore.temporal.getState().undo();
export const redo = () => useSceneStore.temporal.getState().redo();
