import { wrap, type Remote } from 'comlink';
import type { HeadParams, loomisGuides } from '../generators/heads/head';
import type { CreatureParams } from '../generators/creatures/creature';
import type { Packed } from '../generators/sculpt/pack';
import type { Bone } from '../generators/sculpt/sculpt';

type Results = {
  head: { geometry: Packed; bust: Packed | null; guides: ReturnType<typeof loomisGuides> | null };
  creature: { geometry: Packed; bones: Bone[] };
};
type Params = { head: HeadParams; creature: CreatureParams };
type Api = { head(p: HeadParams): Results['head']; creature(p: CreatureParams): Results['creature'] };
let api: Remote<Api> | undefined;
// Going back and forth between guide steps asks for the same few forms again.
const cache = new Map<string, Promise<unknown>>();

/** Models a head or a body in a Web Worker (lazily created singleton, last few results cached). */
export function sculptAsync<K extends keyof Results>(kind: K, params: Params[K]): Promise<Results[K]> {
  api ??= wrap<Api>(new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module' }));
  const key = kind + JSON.stringify(params);
  let p = cache.get(key) as Promise<Results[K]> | undefined;
  if (!p) {
    p = (kind === 'head' ? api.head(params as HeadParams) : api.creature(params as CreatureParams)) as unknown as Promise<Results[K]>;
    p.catch(() => cache.delete(key));
    cache.set(key, p);
    if (cache.size > 8) cache.delete(cache.keys().next().value!);
  }
  return p;
}
