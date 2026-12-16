import { wrap, type Remote } from 'comlink';
import type { TerrainParams } from '../generators/landscapes/terrain';

type Api = { generateHeightmap(seed: number, params: TerrainParams): Float32Array };
let api: Remote<Api> | undefined;

/** Generates the heightmap in a Web Worker (lazily created singleton). */
export function generateHeightmapAsync(seed: number, params: TerrainParams): Promise<Float32Array> {
  api ??= wrap<Api>(new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' }));
  return api.generateHeightmap(seed, params);
}
