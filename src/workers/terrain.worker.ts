import { expose, transfer } from 'comlink';
import { generateHeightmap } from '../generators/landscapes/terrain';
import type { TerrainParams } from '../generators/landscapes/terrain';

expose({
  generateHeightmap(seed: number, params: TerrainParams) {
    const h = generateHeightmap(seed, params);
    return transfer(h, [h.buffer]);
  },
});
