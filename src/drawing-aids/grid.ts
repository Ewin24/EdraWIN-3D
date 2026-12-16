import type { Aids } from '../state/scene';

/** [cols, rows] of the proportion grid, or null when off. */
export function gridDims(aids: Aids): [number, number] | null {
  switch (aids.grid) {
    case '3x3': return [3, 3];
    case '4x4': return [4, 4];
    case 'custom': return aids.gridCustom;
    default: return null;
  }
}
