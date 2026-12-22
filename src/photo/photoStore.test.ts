import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePhotoStore } from './photoStore';
import type { PhotoResult } from './client';

const jobs: { resolve: (r: PhotoResult) => void; reject: (e: Error) => void; signal: AbortSignal }[] = [];
vi.mock('./client', () => ({
  runAnalysis: (_: Blob, signal: AbortSignal) =>
    new Promise<PhotoResult>((resolve, reject) => {
      jobs.push({ resolve, reject, signal });
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    }),
}));

const image = () => new Blob(['x'], { type: 'image/png' });
const result = (width: number): PhotoResult => ({ images: [image(), image()], width, height: 1, palette: [], kind: 'thing' });
const store = () => usePhotoStore.getState();

describe('photo store', () => {
  beforeEach(() => {
    store().exit();
    jobs.length = 0;
  });

  it('a newer request wins over a stale one', async () => {
    const first = store().open(image());
    const second = store().open(image());
    await vi.waitFor(() => expect(jobs).toHaveLength(2));
    expect(jobs[0].signal.aborted).toBe(true);
    jobs[1].resolve(result(2));
    jobs[0].resolve(result(1));
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(store().active?.width).toBe(2);
    expect(store().loading).toBe(false);
  });

  it('rejects a non-image and reports a decode failure', async () => {
    expect(await store().open(new Blob(['hi'], { type: 'text/plain' }))).toBe(false);
    expect(store().error).toBe('photo.error.invalid');
    const pending = store().open(image());
    await vi.waitFor(() => expect(jobs).toHaveLength(1));
    jobs[0].reject(new Error('photo.error.size'));
    expect(await pending).toBe(false);
    expect(store()).toMatchObject({ active: null, loading: false, error: 'photo.error.size' });
  });

  it('exit cancels a pending request and releases the object URLs', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const done = store().open(image());
    await vi.waitFor(() => expect(jobs).toHaveLength(1));
    jobs[0].resolve(result(1));
    await done;
    const pending = store().open(image());
    store().exit();
    expect(await pending).toBe(false);
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(store()).toMatchObject({ active: null, loading: false, error: null, step: 0 });
  });
});
