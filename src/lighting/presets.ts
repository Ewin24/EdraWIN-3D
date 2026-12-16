import type { Lights } from '../state/scene';

/** Shadows are partial so applying a preset keeps the user's map size / enabled flag. */
export type LightPreset = Omit<Partial<Lights>, 'shadows'> & { shadows?: Partial<Lights['shadows']> };

const key = (camAz: number, offset: number, elevation: number, intensity: number, kelvin: number) => ({
  azimuth: (((camAz + offset) % 360) + 360) % 360,
  elevation,
  intensity,
  kelvin,
});
const base = { ambient: 0.3, fill: 0.3, extra: [] as Lights['extra'], sun: { enabled: false, hour: 12 } };

/** Angles are relative to the camera azimuth around the target, so presets follow the viewer. */
export const LIGHT_PRESETS: Record<
  'rembrandt' | 'butterfly' | 'split' | 'backlight' | 'noon' | 'sunset' | 'overcast',
  (cameraAzimuthDeg: number) => LightPreset
> = {
  rembrandt: (c) => ({ ...base, key: key(c, 45, 40, 3.5, 5000) }),
  butterfly: (c) => ({ ...base, key: key(c, 0, 60, 3.5, 5500) }),
  split: (c) => ({ ...base, ambient: 0.1, fill: 0.1, key: key(c, 90, 0, 3.5, 5500) }),
  backlight: (c) => ({
    ...base,
    key: key(c, 180, 25, 4, 5500),
    extra: [{ id: crypto.randomUUID(), type: 'rim', color: '#ffffff', intensity: 2, position: [0, 0, 0], angle: 45, penumbra: 0.3 }],
  }),
  noon: (c) => ({ ...base, key: key(c, 0, 80, 5, 5500) }),
  sunset: (c) => ({ ...base, key: key(c, 120, 5, 3, 2500) }),
  overcast: (c) => ({ ambient: 0.9, fill: 1.2, extra: [], sun: base.sun, key: key(c, 0, 70, 0.8, 6500), shadows: { softness: 1 } }),
};
