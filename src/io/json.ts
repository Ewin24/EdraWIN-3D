import { validateSceneJson } from './url';
import type { Scene } from '../state/scene';

export function exportSceneJson(scene: Scene, name = 'scene'): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(scene, null, 2)], { type: 'application/json' }));
  a.download = `${name}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** validateSceneJson already runs normalizeScene. Null on any garbage. */
export async function importSceneJson(file: Blob): Promise<Scene | null> {
  try {
    return validateSceneJson(JSON.parse(await file.text()));
  } catch {
    return null;
  }
}
