import { transfer, wrap } from 'comlink';
import type { analyze, PhotoKind } from './analyze';

export type PhotoResult = { images: Blob[]; width: number; height: number; palette: string[]; kind: PhotoKind };

const MAX_SIDE = 1000;

/** Decodes with an <img> (it applies the camera's rotation) and scales down to a canvas. */
async function draw(file: Blob): Promise<CanvasRenderingContext2D> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error('photo.error.invalid');
    });
    const { naturalWidth: w, naturalHeight: h } = img;
    if (Math.min(w, h) < 32 || Math.max(w, h) > 16000 || w * h > 80e6) throw new Error('photo.error.size');
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return ctx;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Only the analysis runs in the worker: canvas work stays here because OffscreenCanvas is missing in some WebKit versions.
 * One worker per photo: aborting kills the work in progress and its memory.
 */
export async function runAnalysis(file: Blob, signal: AbortSignal): Promise<PhotoResult> {
  const ctx = await draw(file);
  signal.throwIfAborted();
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  const worker = new Worker(new URL('./photo.worker.ts', import.meta.url), { type: 'module' });
  const api = wrap<{ analyze: typeof analyze }>(worker);
  const { steps, palette, kind } = await new Promise<ReturnType<typeof analyze>>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
    worker.onerror = () => reject(new Error('photo.error.failed'));
    api.analyze(transfer({ data, width, height }, [data.buffer])).then(resolve, reject);
  }).finally(() => worker.terminate());
  const images: Blob[] = [];
  for (const [i, step] of steps.entries()) {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(step), width, height), 0, 0);
    // Photographic steps as JPEG, flat drawings as PNG.
    const type = i === 0 || i === steps.length - 1 ? 'image/jpeg' : 'image/png';
    images.push(await new Promise<Blob>((resolve, reject) => ctx.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('photo.error.failed'))), type, 0.9)));
  }
  return { images, width, height, palette, kind };
}
