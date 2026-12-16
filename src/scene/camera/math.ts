import type { Vec3 } from '../../state/scene';

export type QuickView = 'front' | 'side' | 'top' | 'threeQuarter' | 'low' | 'high';
export const QUICK_VIEWS: QuickView[] = ['front', 'side', 'top', 'threeQuarter', 'low', 'high'];

/** Vertical fov (deg) for a 36x24 mm frame (half height 12 mm). */
export const fovFromFocal = (focalMm: number): number => 2 * Math.atan(12 / focalMm) * (180 / Math.PI);

const DIRS: Record<QuickView, Vec3> = {
  front: [0, 0.15, 1],
  side: [1, 0.15, 0],
  top: [0, 1, 0.001], // tiny z offset avoids the degenerate up vector
  threeQuarter: [1, 0.7, 1],
  low: [0.5, -0.3, 1], // contrapicado
  high: [0.4, 1.1, 0.7], // picado
};

/** Camera position looking at `target` from `distance` along the view's direction. */
export function viewPosition(view: QuickView, target: Vec3, distance: number): Vec3 {
  const d = DIRS[view];
  const k = distance / Math.hypot(...d);
  return [target[0] + d[0] * k, target[1] + d[1] * k, target[2] + d[2] * k];
}
