import { useSceneStore } from '../state/store';
import { generateComposition } from '../generators/compositions/random';
import { QUICK_VIEWS, viewPosition } from '../scene/camera/math';
import { rng, type Change } from './session';

/**
 * Applies one change. Each call is ONE store write (one undo step), never a reset.
 * Subject: replaces objects with a new composition (selection cleared). Angle: random quick
 * view or random azimuth around the target at the current distance. Light: random key light.
 */
export function applyChange({ kind, seed }: Change | { kind: 'composition'; seed: number }): void {
  const st = useSceneStore.getState();
  const s = st.scene;
  const r = rng(seed);
  if (kind === 'subject' || kind === 'composition') {
    st.setScene({ ...s, seed, objects: generateComposition(seed) });
    st.select(null);
  } else if (kind === 'angle') {
    const [tx, ty, tz] = s.camera.target;
    const [px, py, pz] = s.camera.position;
    const dist = Math.hypot(px - tx, py - ty, pz - tz) || 8;
    let position = viewPosition(QUICK_VIEWS[Math.floor(r() * QUICK_VIEWS.length)], s.camera.target, dist);
    if (r() < 0.5) {
      const az = r() * Math.PI * 2;
      const h = Math.hypot(px - tx, pz - tz);
      position = [tx + Math.sin(az) * h, py, tz + Math.cos(az) * h];
    }
    st.updateCamera({ position });
  } else {
    st.updateKeyLight({ azimuth: Math.round(r() * 360), elevation: Math.round(10 + r() * 70) });
  }
}
