import * as THREE from 'three';
import type { Vec3 } from '../state/scene';
import { capture } from '../scene/capture';
import { QUICK_VIEWS, viewPosition, type QuickView } from '../scene/camera/math';
import { drawGrid, renderToCanvas } from './png';

export type SheetCount = 4 | 6 | 9;
export type Paper = 'a4' | 'letter';
export interface SheetView { label: string; position: Vec3; target: Vec3 }

export const MARGIN = 28;
export const TITLE_H = 24;
export const CAPTION_H = 16;
export const GUTTER = 10;
const PAPER: Record<Paper, [number, number]> = { a4: [595, 842], letter: [612, 792] };

/** PDF points. cellH includes the caption line; the image box is cellW x (cellH - CAPTION_H). */
export function sheetLayout(count: SheetCount, paper: Paper, landscape: boolean) {
  const [pw, ph] = PAPER[paper];
  const pageW = landscape ? ph : pw;
  const pageH = landscape ? pw : ph;
  const cols = count === 9 ? 3 : count === 6 ? (landscape ? 3 : 2) : 2;
  const rows = count / cols;
  const cellW = (pageW - 2 * MARGIN - (cols - 1) * GUTTER) / cols;
  const cellH = (pageH - 2 * MARGIN - TITLE_H - (rows - 1) * GUTTER) / rows;
  return { cols, rows, cellW, cellH, pageW, pageH };
}

/** Top-left corner of cell i (y measured from the top of the page). */
export function cellOrigin(l: ReturnType<typeof sheetLayout>, i: number) {
  return {
    x: MARGIN + (i % l.cols) * (l.cellW + GUTTER),
    y: MARGIN + TITLE_H + Math.floor(i / l.cols) * (l.cellH + GUTTER),
  };
}

const mirror = (p: Vec3, t: Vec3): Vec3 => [2 * t[0] - p[0], p[1], 2 * t[2] - p[2]];

/** Labels are i18n keys under `sheet.view.*`. */
export function defaultViews(count: SheetCount, target: Vec3, distance: number): SheetView[] {
  const base: QuickView[] = QUICK_VIEWS.slice(0, count === 4 ? 4 : 6);
  const out: SheetView[] = base.map((v) => ({ label: v, position: viewPosition(v, target, distance), target }));
  if (count === 9) {
    out.push(
      { label: 'back', position: mirror(viewPosition('front', target, distance), target), target },
      { label: 'side2', position: mirror(viewPosition('side', target, distance), target), target },
      { label: 'threeQuarter2', position: mirror(viewPosition('threeQuarter', target, distance), target), target },
    );
  }
  return out;
}

export interface RenderedView { label: string; jpeg: Uint8Array; w: number; h: number }

/** Renders each view at cellPx wide (aspect = w/h). Temporarily moves the live camera, then restores it. */
export async function renderViews(
  views: SheetView[],
  cellPx: number,
  aspect = 4 / 3,
  grid?: [number, number] | null,
): Promise<RenderedView[]> {
  const { gl, scene, camera, controls } = capture;
  if (!gl || !scene || !camera) return [];
  const w = Math.round(cellPx);
  const h = Math.round(cellPx / aspect);
  const savedPos = camera.position.clone();
  const savedQuat = camera.quaternion.clone();
  const savedTarget = controls?.target.clone();
  const out: RenderedView[] = [];
  try {
    for (const v of views) {
      camera.position.set(...v.position);
      camera.lookAt(new THREE.Vector3(...v.target));
      camera.updateMatrixWorld();
      // The canvas copy is synchronous inside renderToCanvas (it also restores size/projection).
      const canvas = renderToCanvas(gl, scene, camera, w, h);
      if (grid) drawGrid(canvas.getContext('2d')!, w, h, grid[0], grid[1]);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
      if (!blob) throw new Error('JPEG encoding failed');
      out.push({ label: v.label, jpeg: new Uint8Array(await blob.arrayBuffer()), w, h });
    }
  } finally {
    camera.position.copy(savedPos);
    camera.quaternion.copy(savedQuat);
    if (savedTarget) controls?.target.copy(savedTarget);
    camera.updateMatrixWorld();
    gl.render(scene, camera);
  }
  return out;
}

export interface PdfPage {
  w: number;
  h: number;
  images: { jpeg: Uint8Array; w: number; h: number; x: number; y: number; drawW: number; drawH: number }[];
  texts: { x: number; y: number; size: number; text: string }[];
}

// Text is Helvetica with WinAnsiEncoding: code points 0xA0-0xFF (á é ñ ...) match Latin-1, so they are
// written as octal escapes; anything else becomes "?".
function pdfString(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (ch === '(' || ch === ')' || ch === '\\') out += '\\' + ch;
    else if (c >= 32 && c < 127) out += ch;
    else if (c >= 0xa0 && c <= 0xff) out += '\\' + c.toString(8);
    else out += '?';
  }
  return out;
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

/** Minimal PDF 1.4: objects 1 catalog, 2 pages, 3 font, then per page [page, content, images...]. */
export function buildPdf(pages: PdfPage[]): Uint8Array {
  const enc = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
  const bodies: Uint8Array[][] = []; // body parts of object i+1
  const add = (...parts: (string | Uint8Array)[]) =>
    bodies.push(parts.map((p) => (typeof p === 'string' ? enc(p) : p)));
  const pageIds: number[] = [];
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // pages, filled below
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  for (const p of pages) {
    const pageId = bodies.length + 1;
    pageIds.push(pageId);
    const imgIds = p.images.map((_, i) => pageId + 2 + i);
    let content = '';
    p.images.forEach((im, i) => {
      content += `q ${n(im.drawW)} 0 0 ${n(im.drawH)} ${n(im.x)} ${n(im.y)} cm /Im${i} Do Q\n`;
    });
    for (const t of p.texts) content += `BT /F1 ${n(t.size)} Tf ${n(t.x)} ${n(t.y)} Td (${pdfString(t.text)}) Tj ET\n`;
    const xo = imgIds.map((id, i) => `/Im${i} ${id} 0 R`).join(' ');
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(p.w)} ${n(p.h)}] /Contents ${pageId + 1} 0 R /Resources << /Font << /F1 3 0 R >> /XObject << ${xo} >> >> >>`);
    add(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
    for (const im of p.images)
      add(
        `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n`,
        im.jpeg,
        '\nendstream',
      );
  }
  bodies[1] = [enc(`<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)];

  const chunks: Uint8Array[] = [enc('%PDF-1.4\n')];
  let len = chunks[0].length;
  const offsets: number[] = [];
  bodies.forEach((parts, i) => {
    offsets.push(len);
    const all = [enc(`${i + 1} 0 obj\n`), ...parts, enc('\nendobj\n')];
    for (const c of all) { chunks.push(c); len += c.length; }
  });
  let tail = `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) tail += `${String(o).padStart(10, '0')} 00000 n \n`;
  tail += `trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${len}\n%%EOF\n`;
  chunks.push(enc(tail));
  const out = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0));
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

export interface SheetOpts { views: RenderedView[]; count: SheetCount; paper: Paper; landscape: boolean; title: string; labelOf: (v: string) => string }

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

function fitInside(w: number, h: number, bw: number, bh: number) {
  const k = Math.min(bw / w, bh / h);
  return { drawW: w * k, drawH: h * k };
}

export function exportSheetPdf(o: SheetOpts, filename = 'sheet.pdf') {
  const l = sheetLayout(o.count, o.paper, o.landscape);
  const page: PdfPage = { w: l.pageW, h: l.pageH, images: [], texts: [{ x: MARGIN, y: l.pageH - MARGIN - 8, size: 12, text: o.title }] };
  o.views.forEach((v, i) => {
    const c = cellOrigin(l, i);
    const { drawW, drawH } = fitInside(v.w, v.h, l.cellW, l.cellH - CAPTION_H);
    const top = l.pageH - c.y;
    page.images.push({ jpeg: v.jpeg, w: v.w, h: v.h, x: c.x, y: top - drawH, drawW, drawH });
    page.texts.push({ x: c.x, y: top - (l.cellH - CAPTION_H) - 11, size: 9, text: o.labelOf(v.label) });
  });
  download(new Blob([buildPdf([page]) as BlobPart], { type: 'application/pdf' }), filename);
}

/** Same layout on a 2D canvas at 150 dpi. The JPEG cells are decoded back (one lossy generation). */
export async function exportSheetPng(o: SheetOpts, filename = 'sheet.png') {
  const l = sheetLayout(o.count, o.paper, o.landscape);
  const k = 150 / 72;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(l.pageW * k);
  canvas.height = Math.round(l.pageH * k);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  ctx.font = `${12 * k}px Helvetica, Arial, sans-serif`;
  ctx.fillText(o.title, MARGIN * k, (MARGIN + 8) * k);
  ctx.font = `${9 * k}px Helvetica, Arial, sans-serif`;
  for (const [i, v] of o.views.entries()) {
    const c = cellOrigin(l, i);
    const { drawW, drawH } = fitInside(v.w, v.h, l.cellW, l.cellH - CAPTION_H);
    const bmp = await createImageBitmap(new Blob([v.jpeg as BlobPart], { type: 'image/jpeg' }));
    ctx.drawImage(bmp, c.x * k, c.y * k, drawW * k, drawH * k);
    ctx.fillText(o.labelOf(v.label), c.x * k, (c.y + l.cellH - 4) * k);
  }
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  download(blob, filename);
}
