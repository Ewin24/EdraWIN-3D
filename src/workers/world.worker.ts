import { expose, transfer } from 'comlink';
import { generateWorld } from '../generators/world/world';
import type { WorldParams } from '../generators/world/world';

expose({
  generateWorld(seed: number, params: WorldParams) {
    const d = generateWorld(seed, params);
    return transfer(d, [d.heights.buffer, d.biomes.buffer, d.colors.buffer]);
  },
});
