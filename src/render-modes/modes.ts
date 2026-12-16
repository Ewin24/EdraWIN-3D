import type { RenderMode, RenderState } from '../state/scene';

export type MaterialKind = 'standard' | 'flat' | 'posterized' | 'basic';

/** Number of tonal bands for values/notan; null when the mode does not posterize. */
export function effectiveSteps(render: RenderState): number | null {
  const n = Math.min(7, Math.max(2, Math.round(render.valueSteps)));
  if (render.mode === 'values') return n;
  if (render.mode === 'notan') return Math.min(n, 3);
  return null;
}

export function outlinesActive(render: RenderState): boolean {
  return render.outlines || render.mode === 'lines';
}

export function materialKind(mode: RenderMode): MaterialKind {
  switch (mode) {
    case 'flat':
      return 'flat';
    case 'values':
    case 'notan':
      return 'posterized';
    case 'lines':
      return 'basic';
    default:
      return 'standard';
  }
}
