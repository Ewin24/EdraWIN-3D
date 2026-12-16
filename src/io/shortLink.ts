import { validateSceneJson, sceneFromLocation } from './url';
import type { Scene } from '../state/scene';

/** Returns the short id, or throws when the server cannot store it (caller falls back to the long URL). */
export async function createShortLink(scene: Scene): Promise<string> {
  const r = await fetch('/api/scenes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(scene),
  });
  if (r.status !== 201) throw new Error('short_link_failed');
  const { id } = (await r.json()) as { id: string };
  return id;
}

export async function loadShortLink(id: string): Promise<Scene | null> {
  try {
    const r = await fetch(`/api/scenes/${encodeURIComponent(id)}`);
    return r.ok ? validateSceneJson(await r.json()) : null;
  } catch {
    return null;
  }
}

/** Handles both `#s=<lz>` (inline) and `?s=<id>` (short link). */
export async function loadSceneFromLocation(loc: { hash: string; search: string }): Promise<Scene | null> {
  const inline = sceneFromLocation(loc);
  if (inline) return inline;
  const id = new URLSearchParams(loc.search).get('s');
  return id ? loadShortLink(id) : null;
}
