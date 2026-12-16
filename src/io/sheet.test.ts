import { describe, expect, it } from 'vitest';
import { buildPdf, defaultViews, sheetLayout, MARGIN, TITLE_H } from './sheet';

describe('sheetLayout', () => {
  for (const count of [4, 6, 9] as const)
    for (const paper of ['a4', 'letter'] as const)
      for (const land of [false, true])
        it(`fits ${count} ${paper} landscape=${land}`, () => {
          const l = sheetLayout(count, paper, land);
          expect(l.cols * l.rows).toBeGreaterThanOrEqual(count);
          expect(MARGIN * 2 + l.cols * l.cellW).toBeLessThanOrEqual(l.pageW + 1e-6);
          expect(MARGIN * 2 + TITLE_H + l.rows * l.cellH).toBeLessThanOrEqual(l.pageH + 1e-6);
          expect(land ? l.pageW > l.pageH : l.pageH > l.pageW).toBe(true);
        });
});

describe('defaultViews', () => {
  it.each([4, 6, 9] as const)('%i distinct views', (n) => {
    const v = defaultViews(n, [0, 0, 0], 10);
    expect(v).toHaveLength(n);
    expect(new Set(v.map((x) => x.position.map((c) => c.toFixed(3)).join())).size).toBe(n);
  });
});

describe('buildPdf', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const pdf = buildPdf([
    { w: 595, h: 842, images: [{ jpeg, w: 2, h: 2, x: 10, y: 10, drawW: 50, drawH: 50 }], texts: [{ x: 10, y: 800, size: 12, text: 'a (b) \\ ñ' }] },
    { w: 595, h: 842, images: [{ jpeg, w: 2, h: 2, x: 10, y: 10, drawW: 50, drawH: 50 }], texts: [] },
  ]);
  const s = Array.from(pdf, (b) => String.fromCharCode(b)).join('');
  it('header/trailer', () => {
    expect(s.startsWith('%PDF-1.4')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
  });
  it('xref offsets point at objects', () => {
    const start = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(start, start + 4)).toBe('xref');
    const lines = s.slice(start).split('\n');
    const n = Number(lines[1].split(' ')[1]);
    for (let i = 1; i < n; i++) {
      const off = Number(lines[2 + i].slice(0, 10));
      expect(s.slice(off).startsWith(`${i} 0 obj`)).toBe(true);
    }
  });
  it('images and escaped text', () => {
    expect(s.match(/\/Subtype \/Image/g)).toHaveLength(2);
    expect(s).toContain('(a \\(b\\) \\\\ \\361)');
  });
});
