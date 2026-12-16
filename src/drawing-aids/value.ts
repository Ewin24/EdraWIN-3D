const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** Tonal value 0-100 % (0 = black, 100 = white): CIE lightness L* of an sRGB pixel. */
export function valuePercent(r: number, g: number, b: number): number {
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const l = y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
  return Math.round(l * 10) / 10;
}
