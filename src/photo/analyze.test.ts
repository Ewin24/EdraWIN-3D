import { describe, expect, it } from 'vitest';
import { analyze, contour, kmeans, mergeSmall, otsu, STEP_IDS, type Rgba } from './analyze';

type Rgb = [number, number, number];
const paint = (width: number, height: number, color: (x: number, y: number) => Rgb): Rgba => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([...color(x, y), 255], (y * width + x) * 4);
  return { data, width, height };
};
const disc = (inside: number, outside: number) =>
  paint(200, 200, (x, y) => (Math.hypot(x - 100, y - 100) < 60 ? [inside, inside, inside] : [outside, outside, outside]));
/** Dark pixels within `tol` of the radius-60 circle, and dark pixels elsewhere. */
const onRing = (lines: Uint8Array, tol: number) => {
  let near = 0;
  let far = 0;
  lines.forEach((v, i) => {
    if (v > 180) return;
    if (Math.abs(Math.hypot((i % 200) - 100, Math.floor(i / 200) - 100) - 60) <= tol) near++;
    else far++;
  });
  return { near, far };
};

describe('photo analysis', () => {
  it('Otsu splits a two-tone image exactly', () => {
    const values = Float32Array.from({ length: 100 }, (_, i) => (i < 30 ? 50 : 200));
    const t = otsu(values);
    expect(values.filter((v) => v <= t)).toHaveLength(30);
  });

  it('k-means recovers 4 flat colours and is deterministic', () => {
    const colors = [[10, 0, 0], [40, 50, 20], [60, -40, 30], [90, 0, -50]];
    const points = Float32Array.from({ length: 400 * 3 }, (_, i) => colors[Math.floor(i / 3) % 4][i % 3]);
    const a = kmeans(points, 8);
    const sorted = [...a].sort((p, q) => p[0] - q[0]).map((c) => c.map(Math.round));
    expect(sorted).toEqual(colors);
    expect(kmeans(points, 8)).toEqual(a);
  });

  it('merges tiny regions into their neighbour and keeps big ones', () => {
    const labels = new Uint8Array(100).map((_, i) => (i % 10 < 5 ? 0 : 1));
    labels[22] = 2;
    mergeSmall(labels, 10, 10, 4);
    expect(labels[22]).toBe(0);
    expect(labels[27]).toBe(1);
  });

  it('finds the border of a disc and leaves flat areas white', () => {
    const { near, far } = onRing(contour(disc(40, 220)), 3);
    expect(near).toBeGreaterThan(300);
    expect(far).toBe(0);
  });

  it('still draws lines on a low-contrast image', () => {
    expect(onRing(contour(disc(120, 134)), 3).near).toBeGreaterThan(300);
  });

  it('leaves a flat image blank', () => {
    expect(contour(paint(50, 50, () => [128, 128, 128])).every((v) => v === 255)).toBe(true);
  });

  it('returns every step at the input size, with a dark-to-light palette', () => {
    const img = paint(120, 80, (x, y) => (y < 40 ? [130, 180, 240] : x < 60 ? [40, 90, 30] : [120, 80, 40]));
    const r = analyze(img);
    expect(r.steps).toHaveLength(STEP_IDS.length);
    for (const s of r.steps) expect(s).toHaveLength(120 * 80 * 4);
    expect(r.palette).toHaveLength(3);
    expect(r.palette[2]).toMatch(/^#[0-9a-f]{6}$/);
    expect(r.palette[0]).toBe('#285a1e');
    expect(r.kind).toBe('landscape');
  });
});
