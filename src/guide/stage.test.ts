import { describe, expect, it } from 'vitest';
import { STEP_IDS } from '../photo/analyze';
import es from '../photo/locales/es.json';
import en from '../photo/locales/en.json';
import { cellView, envelopeOf, frameBox, paperSize, sizeOf } from './stageStore';

describe('paper frame', () => {
  it('fits the viewport in both directions', () => {
    expect(frameBox(1000, 600, 4 / 3)).toEqual({ x: 100, y: 0, w: 800, h: 600 });
    expect(frameBox(300, 800, 3 / 4)).toEqual({ x: 0, y: 200, w: 300, h: 400 });
  });
  it('enlarging a square makes it fill the frame exactly', () => {
    const f = frameBox(1000, 600, 4 / 3);
    for (let i = 0; i < 9; i++) {
      const v = cellView(1000, 600, 4 / 3, i);
      // where the square's corners land on the screen
      const x = ((f.x + ((i % 3) * f.w) / 3 - v.x) * 1000) / v.w, y = ((f.y + (Math.floor(i / 3) * f.h) / 3 - v.y) * 600) / v.h;
      expect(x).toBeCloseTo(f.x);
      expect(y).toBeCloseTo(f.y);
      expect((f.w / 3) * (1000 / v.w)).toBeCloseTo(f.w);
    }
  });
  it('wraps a shape in straight lines that touch its limits and leave nothing outside', () => {
    const shape: [number, number][] = [[0.2, 0.5], [0.4, 0.1], [0.5, 0.45], [0.7, 0.6], [0.45, 0.9]];
    const e = envelopeOf(shape);
    const { x, y, w, h } = sizeOf(e);
    [[x, 0.2], [y, 0.1], [w, 0.5], [h, 0.8]].forEach(([a, b]) => expect(a).toBeCloseTo(b));
    for (const [px, py] of shape)
      e.forEach(([ax, ay], i) => {
        const [bx, by] = e[(i + 1) % 8];
        expect((bx - ax) * (py - ay) - (by - ay) * (px - ax)).toBeGreaterThan(-1e-9);
      });
  });
  it('gives a size to draw on paper', () => {
    expect(paperSize(3 / 4)).toEqual([15, 20]);
    expect(paperSize(4 / 3)).toEqual([20, 15]);
    expect(paperSize(100)).toEqual([20, 1]);
  });
});

it('every step of the image guide has complete texts in both languages', () => {
  for (const { photo } of [es, en])
    for (const id of STEP_IDS)
      expect(photo.step[id]).toMatchObject({ title: expect.any(String), why: expect.any(String), do: expect.any(Array), check: expect.any(String), avoid: expect.any(String) });
});
