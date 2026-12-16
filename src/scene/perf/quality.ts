import { FULL_QUALITY, type Quality } from '../../ui/uiStore';

export const LOW_QUALITY: Quality = { low: true, shadowMapCap: 1024, aoDisabled: true, dpr: 1 };
const LOW_FPS = 30;
const HIGH_FPS = 50;
/** Samples (one per monitor tick) that must agree before switching: one noisy sample never flaps. */
export const SUSTAINED = 3;

/** Hysteresis: drop when the last SUSTAINED samples are all < 30, recover when all are > 50, else keep. */
export function nextQuality(current: Quality, fpsSamples: number[]): Quality {
  const last = fpsSamples.slice(-SUSTAINED);
  if (last.length < SUSTAINED) return current;
  if (!current.low && last.every((f) => f < LOW_FPS)) return LOW_QUALITY;
  if (current.low && last.every((f) => f > HIGH_FPS)) return FULL_QUALITY;
  return current;
}
