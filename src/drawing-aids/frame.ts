import type { CameraState } from '../state/scene';

export type Frame = CameraState['frame'];
export type Rect = { x: number; y: number; w: number; h: number };

/** Portrait width/height of each paper format. */
const PORTRAIT: Record<Exclude<Frame, 'none'>, number> = {
  a4: 1 / Math.SQRT2,
  a5: 1 / Math.SQRT2,
  letter: 8.5 / 11,
  square: 1,
  '16:9': 9 / 16,
};

/** Largest centred rectangle with the paper aspect that fits in the view. */
export function frameRect(viewW: number, viewH: number, frame: Frame, landscape: boolean): Rect {
  if (frame === 'none') return { x: 0, y: 0, w: viewW, h: viewH };
  const p = PORTRAIT[frame];
  const aspect = landscape ? 1 / p : p;
  const w = Math.min(viewW, viewH * aspect);
  const h = w / aspect;
  return { x: (viewW - w) / 2, y: (viewH - h) / 2, w, h };
}
