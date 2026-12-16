import { describe, expect, it } from 'vitest';
import { computeExportSize, drawGrid } from './png';

describe('computeExportSize', () => {
  it('landscape', () => expect(computeExportSize(1000, 500, 2000)).toEqual({ width: 2000, height: 1000 }));
  it('portrait', () => expect(computeExportSize(500, 1000, 2000)).toEqual({ width: 1000, height: 2000 }));
  it('clamps to 4096', () => expect(computeExportSize(1000, 500, 8000)).toEqual({ width: 4096, height: 2048 }));
});

describe('drawGrid', () => {
  it('draws interior lines only', () => {
    const calls: string[] = [];
    const ctx = {
      beginPath: () => {},
      stroke: () => {},
      save: () => {},
      restore: () => {},
      moveTo: (x: number, y: number) => calls.push(`m${x},${y}`),
      lineTo: (x: number, y: number) => calls.push(`l${x},${y}`),
    } as unknown as CanvasRenderingContext2D;
    drawGrid(ctx, 300, 300, 3, 3);
    expect(calls).toEqual(['m100,0', 'l100,300', 'm200,0', 'l200,300', 'm0,100', 'l300,100', 'm0,200', 'l300,200']);
  });
});
