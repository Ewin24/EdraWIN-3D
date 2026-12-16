import { wrap, type Remote } from 'comlink';
import type { WorldData, WorldParams } from '../generators/world/world';

type Api = { generateWorld(seed: number, params: WorldParams): WorldData };
let api: Remote<Api> | undefined;
// The renderer and the UI (guided composition) ask for the same world: share one generation.
const cache = new Map<string, Promise<WorldData>>();

/** Generates a world in a Web Worker (lazily created singleton, last few results cached). */
export function generateWorldAsync(seed: number, params: WorldParams): Promise<WorldData> {
  api ??= wrap<Api>(new Worker(new URL('./world.worker.ts', import.meta.url), { type: 'module' }));
  const key = JSON.stringify([seed, params]);
  let p = cache.get(key);
  if (!p) {
    p = api.generateWorld(seed, params);
    p.catch(() => cache.delete(key));
    cache.set(key, p);
    if (cache.size > 4) cache.delete(cache.keys().next().value!);
  }
  return p;
}
