import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useUiStore } from '../../ui/uiStore';
import { nextQuality } from './quality';

const WINDOW_S = 1; // one fps sample per second

/** Samples fps once per second and lets nextQuality decide. UI-only state, never the scene. */
export function QualityMonitor() {
  const acc = useRef({ t: 0, frames: 0, samples: [] as number[] });
  useFrame(({ frameloop }, dt) => {
    const a = acc.current;
    if (frameloop !== 'always') return; // drawn on demand: the pauses say nothing about the device
    a.t += dt;
    a.frames++;
    if (a.t < WINDOW_S) return;
    a.samples = [...a.samples, a.frames / a.t].slice(-6);
    a.t = 0;
    a.frames = 0;
    const { quality, set } = useUiStore.getState();
    const next = nextQuality(quality, a.samples);
    if (next !== quality) {
      set({ quality: next });
      a.samples = [];
    }
  });
  return null;
}
