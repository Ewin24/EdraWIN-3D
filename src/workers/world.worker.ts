import { expose, transfer } from 'comlink';
import { generateWorld } from '../generators/world/world';
import type { WorldParams } from '../generators/world/world';

expose({
  generateWorld(seed: number, params: WorldParams) {
    const d = generateWorld(seed, params);
    const buffers = [d.heights.buffer, d.biomes.buffer, d.colors.buffer];
    if (d.blocks) buffers.push(d.blocks.matrices.buffer, d.blocks.colors.buffer);
    return transfer(d, buffers);
  },
});
