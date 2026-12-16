import LZString from 'lz-string';
import { SCENE_VERSION, normalizeScene, type Scene } from '../state/scene';

// Above ~2000 chars v1 will use short links; for the MVP we only expose the check.
export const URL_SOFT_LIMIT = 2000;
const PREFIX = '#s=';

export const encodeScene = (scene: Scene): string =>
  LZString.compressToEncodedURIComponent(JSON.stringify(scene));

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

// Trust boundary: input comes from a URL anyone can craft. Never throws.
export function decodeScene(s: string): Scene | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(s);
    if (!json) return null;
    const o: unknown = JSON.parse(json);
    if (!isObj(o) || o.version !== SCENE_VERSION) return null;
    const ok =
      Array.isArray(o.objects) &&
      typeof o.seed === 'number' &&
      ['lights', 'camera', 'render', 'environment', 'aids'].every((k) => isObj(o[k]));
    return ok ? normalizeScene(o) : null;
  } catch {
    return null;
  }
}

export const sceneToHash = (scene: Scene): string => PREFIX + encodeScene(scene);

export const sceneFromLocation = (loc: { hash: string }): Scene | null =>
  loc.hash.startsWith(PREFIX) ? decodeScene(loc.hash.slice(PREFIX.length)) : null;

export const shareUrl = (scene: Scene, base = location.origin + location.pathname): string =>
  base + sceneToHash(scene);

export const isTooLongForUrl = (encoded: string): boolean => encoded.length > URL_SOFT_LIMIT;
