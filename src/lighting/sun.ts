const D2R = Math.PI / 180;

/**
 * Equinox solar model. Project convention (direction.ts): azimuth 0 = +Z (the "south" of the scene),
 * 90 = +X (east), 270 = west. So the sun rises near 90, peaks at 0/360 and sets near 270.
 */
export function sunAngles(hour: number, latitudeDeg = 40): { azimuth: number; elevation: number } {
  const h = (hour - 12) * 15 * D2R; // hour angle, negative in the morning
  const lat = latitudeDeg * D2R;
  const elevation = Math.asin(Math.cos(lat) * Math.cos(h)) / D2R;
  // Standard azimuth from south, positive towards west; negate so the morning (east) lands on +X.
  const fromSouth = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(lat)) / D2R;
  return { azimuth: (((-fromSouth) % 360) + 360) % 360, elevation };
}

/** Warm at the horizon, 5800K high in the sky. */
export const sunKelvin = (elevation: number) =>
  2200 + 3600 * Math.sin((Math.min(60, Math.max(0, elevation)) / 60) * (Math.PI / 2));

/** 0.1 moonlight floor at night. */
export const sunIntensity = (elevation: number) => (elevation <= 0 ? 0.1 : Math.max(0.1, 3 * Math.sin(elevation * D2R)));
