// Pure image analysis for the photo guide: RGBA in, one RGBA image per drawing step out.
export type Rgba = { data: Uint8ClampedArray; width: number; height: number };
export type PhotoKind = 'landscape' | 'person' | 'thing';
export const STEP_IDS = ['place', 'masses', 'contour', 'shadow', 'values', 'colors', 'shades', 'finish'] as const;

type Plane = Float32Array;

/** Mean over a (2r+1)² window, clamped at the borders. */
function boxBlur(src: Plane, w: number, h: number, r: number): Plane {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let o = 0; o < src.length; o += w) {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < Math.min(r, w); i++, n++) sum += src[o + i];
    for (let i = 0; i < w; i++) {
      if (i + r < w) { sum += src[o + i + r]; n++; }
      if (i - r > 0) { sum -= src[o + i - r - 1]; n--; }
      tmp[o + i] = sum / n;
    }
  }
  // Vertical pass with one running sum per column, walking memory row by row.
  const sums = new Float64Array(w);
  let n = 0;
  const add = (row: number, sign: number) => {
    for (let x = 0; x < w; x++) sums[x] += sign * tmp[row * w + x];
    n += sign;
  };
  for (let y = 0; y < Math.min(r, h); y++) add(y, 1);
  for (let y = 0; y < h; y++) {
    if (y + r < h) add(y + r, 1);
    if (y - r > 0) add(y - r - 1, -1);
    for (let x = 0; x < w; x++) out[y * w + x] = sums[x] / n;
  }
  return out;
}

/**
 * Self-guided filter: flattens texture and noise, keeps edges stronger than `edge` levels.
 * The channels share one edge measure, so an edge seen in any of them does not bleed in the others.
 */
function smooth(planes: Plane[], w: number, h: number, r: number, edge: number): Plane[] {
  const means = planes.map((p) => boxBlur(p, w, h, r));
  const variance = new Float32Array(w * h);
  planes.forEach((p, c) => {
    const sq = boxBlur(p.map((v) => v * v), w, h, r);
    for (let i = 0; i < p.length; i++) variance[i] = Math.max(variance[i], sq[i] - means[c][i] * means[c][i]);
  });
  const a = variance.map((v) => v / (v + edge * edge));
  const ma = boxBlur(a, w, h, r);
  return planes.map((p, c) => {
    const mb = boxBlur(means[c].map((v, i) => v * (1 - a[i])), w, h, r);
    return ma.map((v, i) => v * p[i] + mb[i]);
  });
}

const channels = ({ data, width, height }: Rgba): Plane[] =>
  [0, 1, 2].map((c) => {
    const p = new Float32Array(width * height);
    for (let i = 0; i < p.length; i++) p[i] = data[i * 4 + c];
    return p;
  });

const luma = ([r, g, b]: Plane[]): Plane => r.map((v, i) => 0.2126 * v + 0.7152 * g[i] + 0.0722 * b[i]);

/** Typical grain of the photo, from the median difference between neighbouring pixels. */
const noise = (y: Plane) => percentile(y.map((v, i) => Math.abs(v - (y[i + 1] ?? v)) * 4), 0.5) / 4;
const edgeFor = (y: Plane) => Math.max(18, Math.min(48, noise(y) * 6));

/** Approximate quantile of values in 0..255. */
function percentile(p: Plane, q: number): number {
  const hist = new Uint32Array(256);
  for (const v of p) hist[Math.max(0, Math.min(255, Math.round(v)))]++;
  let acc = 0;
  for (let i = 0; i < 256; i++) if ((acc += hist[i]) >= q * p.length) return i;
  return 255;
}

/** Otsu threshold: values <= result belong to the dark class. */
export function otsu(p: Plane): number {
  const hist = new Uint32Array(256);
  let total = 0;
  for (const v of p) {
    const i = Math.max(0, Math.min(255, Math.round(v)));
    hist[i]++;
    total += i;
  }
  let n = 0;
  let sum = 0;
  let best = -1;
  let t = 127;
  for (let i = 0; i < 255; i++) {
    n += hist[i];
    sum += i * hist[i];
    if (n === 0 || n === p.length) continue;
    const d = sum / n - (total - sum) / (p.length - n);
    const between = n * (p.length - n) * d * d;
    if (between > best) { best = between; t = i; }
  }
  return t + 0.5;
}

/** sRGB (0..255) to CIELAB, interleaved L,a,b. */
function toLab([r, g, b]: Plane[]): Plane {
  const linear = Float32Array.from({ length: 256 }, (_, i) => {
    const c = i / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const out = new Float32Array(r.length * 3);
  for (let i = 0; i < r.length; i++) {
    const R = linear[(r[i] + 0.5) | 0] ?? 1;
    const G = linear[(g[i] + 0.5) | 0] ?? 1;
    const B = linear[(b[i] + 0.5) | 0] ?? 1;
    const fy = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
    out[i * 3] = 116 * fy - 16;
    out[i * 3 + 1] = 500 * (f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505) - fy);
    out[i * 3 + 2] = 200 * (fy - f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089));
  }
  return out;
}

function labToRgb([L, a, b]: number[]): [number, number, number] {
  const fy = (L + 16) / 116;
  const inv = (t: number) => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);
  const x = 0.9505 * inv(fy + a / 500);
  const y = inv(fy);
  const z = 1.089 * inv(fy - b / 200);
  const gamma = (c: number) => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
  return [
    gamma(3.2406 * x - 1.5372 * y - 0.4986 * z),
    gamma(-0.9689 * x + 1.8758 * y + 0.0415 * z),
    gamma(0.0557 * x - 0.204 * y + 1.057 * z),
  ];
}

const nearest = (p: Plane, o: number, centers: number[][]) => {
  let best = 0;
  let dist = Infinity;
  for (let k = 0; k < centers.length; k++) {
    const c = centers[k];
    const d = (p[o] - c[0]) ** 2 + (p[o + 1] - c[1]) ** 2 + (p[o + 2] - c[2]) ** 2;
    if (d < dist) { dist = d; best = k; }
  }
  return best;
};

/**
 * Deterministic k-means on interleaved Lab points. Seeds are picked from a coarse histogram:
 * the most common colour first, then whatever is both far from the seeds and frequent enough,
 * so small but distinct accents (a red apple) get their own colour. Returns at most `k` centres.
 */
export function kmeans(points: Plane, k: number, bias = 0.35): number[][] {
  const n = points.length / 3;
  const stride = Math.max(1, Math.floor(n / 30000));
  const bins = new Map<number, number[]>();
  for (let i = 0; i < n; i += stride) {
    const o = i * 3;
    const key = (Math.round(points[o] / 4) << 16) + (Math.round(points[o + 1] / 4 + 64) << 8) + Math.round(points[o + 2] / 4 + 64);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    for (let c = 0; c < 3; c++) bin[c] += points[o + c];
    bin[3]++;
    bins.set(key, bin);
  }
  const data = [...bins.values()].map(([L, a, b, w]) => ({ p: [L / w, a / w, b / w], w }));
  const d2 = (p: number[], q: number[]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  let centers = [data.reduce((m, x) => (x.w > m.w ? x : m)).p];
  const far = data.map((x) => d2(x.p, centers[0]));
  while (centers.length < k) {
    let best = -1;
    let score = 0;
    data.forEach((x, i) => {
      const s = far[i] * x.w ** bias;
      if (s > score) { score = s; best = i; }
    });
    if (best < 0) break;
    const c = data[best].p;
    centers.push(c);
    data.forEach((x, i) => (far[i] = Math.min(far[i], d2(x.p, c))));
  }
  for (let iter = 0; iter < 12; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const { p, w } of data) {
      let best = 0;
      for (let j = 1; j < centers.length; j++) if (d2(p, centers[j]) < d2(p, centers[best])) best = j;
      for (let c = 0; c < 3; c++) sums[best][c] += p[c] * w;
      sums[best][3] += w;
    }
    centers = sums.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centers[j]));
  }
  return centers;
}

/** Drops centres that are barely used or almost equal to a more used one: useless paint mixes. */
function distinct(points: Plane, centers: number[][], minShare: number, minDelta: number): number[][] {
  const count = centers.map(() => 0);
  // Every third pixel is plenty to measure shares.
  for (let o = 0; o < points.length; o += 9) count[nearest(points, o, centers)]++;
  const kept: number[][] = [];
  for (const i of centers.map((_, i) => i).sort((a, b) => count[b] - count[a])) {
    const c = centers[i];
    const fresh = kept.every((q) => Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) >= minDelta);
    // A small but vivid accent stays even below the usual share.
    const share = (count[i] * 9) / points.length;
    const accent = share >= minShare / 5 && kept.every((q) => Math.hypot(c[1] - q[1], c[2] - q[2]) > 25);
    if (!kept.length || (fresh && (share >= minShare || accent))) kept.push(c);
  }
  return kept;
}

/** Majority vote in a window: rounds the ragged borders of a label map. */
function majority(labels: Uint8Array, w: number, h: number, k: number, r: number): Uint8Array {
  const out = labels.slice();
  const best = new Float32Array(labels.length);
  for (let c = 0; c < k; c++) {
    const share = boxBlur(Float32Array.from(labels, (l) => (l === c ? 1 : 0)), w, h, r);
    for (let i = 0; i < labels.length; i++) if (share[i] > best[i]) { best[i] = share[i]; out[i] = c; }
  }
  return out;
}

/** Connected regions (4-neighbours) of equal value. */
function regions(labels: Uint8Array, w: number): { id: Int32Array; size: number[]; label: number[] } {
  const id = new Int32Array(labels.length).fill(-1);
  const size: number[] = [];
  const label: number[] = [];
  const stack = new Int32Array(labels.length);
  for (let start = 0; start < labels.length; start++) {
    if (id[start] >= 0) continue;
    const r = size.length;
    const l = labels[start];
    let top = 0;
    let n = 0;
    id[start] = r;
    stack[top++] = start;
    const visit = (j: number) => {
      if (id[j] < 0 && labels[j] === l) { id[j] = r; stack[top++] = j; }
    };
    while (top) {
      const i = stack[--top];
      n++;
      const x = i % w;
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < labels.length - w) visit(i + w);
    }
    size.push(n);
    label.push(l);
  }
  return { id, size, label };
}

/** Gives every region smaller than `min` pixels the value of the neighbour it shares most border with. */
export function mergeSmall(labels: Uint8Array, w: number, h: number, min: number): void {
  const { id, size, label } = regions(labels, w);
  const borders = size.map((s) => (s < min ? new Map<number, number>() : null));
  const touch = (a: number, b: number) => {
    if (a === b) return;
    borders[a]?.set(b, (borders[a].get(b) ?? 0) + 1);
    borders[b]?.set(a, (borders[b].get(a) ?? 0) + 1);
  };
  for (let i = 0; i < w * h; i++) {
    if (i % w < w - 1) touch(id[i], id[i + 1]);
    if (i < w * (h - 1)) touch(id[i], id[i + w]);
  }
  const parent = size.map((_, i) => i);
  const root = (r: number): number => (parent[r] === r ? r : (parent[r] = root(parent[r])));
  const total = size.slice();
  const small = size.map((_, i) => i).filter((i) => size[i] < min).sort((a, b) => size[a] - size[b]);
  for (const r of small) {
    const from = root(r);
    if (total[from] >= min) continue;
    let to = -1;
    let most = 0;
    for (const [other, n] of borders[r]!) if (root(other) !== from && n > most) { most = n; to = root(other); }
    if (to < 0) continue;
    parent[from] = to;
    total[to] += total[from];
  }
  for (let i = 0; i < labels.length; i++) labels[i] = label[root(id[i])];
}

/** Turns a raw label map into shapes a person could draw. */
function shapes(labels: Uint8Array, w: number, h: number, k: number, radius: number, minShare: number): Uint8Array {
  const out = radius ? majority(labels, w, h, k, radius) : labels;
  mergeSmall(out, w, h, Math.ceil(w * h * minShare));
  return out;
}

function fill(n: number, color: (i: number) => readonly [number, number, number] | number[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const c = color(i);
    out[i * 4] = c[0];
    out[i * 4 + 1] = c[1];
    out[i * 4 + 2] = c[2];
    out[i * 4 + 3] = 255;
  }
  return out;
}
const grey = (v: number) => [v, v, v];

/** Clean dark lines on white (Canny with hysteresis over brightness and colour). One byte per pixel. */
export function contour(img: Rgba, smoothed?: Plane[]): Uint8Array {
  const { width: w, height: h } = img;
  const n = w * h;
  const side = Math.max(w, h);
  const rgb = smoothed ?? smooth(channels(img), w, h, Math.max(2, Math.round(side / 250)), edgeFor(luma(channels(img))));
  const y = luma(rgb);
  // Stretch dim or flat photos, but never amplify noise more than 5 times.
  const gain = Math.min(5, 255 / Math.max(1, percentile(y, 0.995) - percentile(y, 0.005)));
  const [r, g, b] = rgb;
  const planes = [
    y.map((v) => v * gain),
    r.map((v, i) => (v - g[i]) * 0.6 * gain),
    b.map((v, i) => (v - (r[i] + g[i]) / 2) * 0.6 * gain),
  ].map((p) => boxBlur(boxBlur(p, w, h, 1), w, h, 1));
  const mag = new Float32Array(n);
  const gx = new Float32Array(n);
  const gy = new Float32Array(n);
  for (const p of planes)
    for (let j = 1; j < h - 1; j++)
      for (let i = j * w + 1; i < j * w + w - 1; i++) {
        const dx = p[i - w + 1] + 2 * p[i + 1] + p[i + w + 1] - p[i - w - 1] - 2 * p[i - 1] - p[i + w - 1];
        const dy = p[i + w - 1] + 2 * p[i + w] + p[i + w + 1] - p[i - w - 1] - 2 * p[i - w] - p[i - w + 1];
        const m = Math.hypot(dx, dy);
        if (m > mag[i]) { mag[i] = m; gx[i] = dx; gy[i] = dy; }
      }
  const FLOOR = 24 + Math.min(30, noise(luma(channels(img))) * gain * 2);
  const peak = new Float32Array(n);
  const found: number[] = [];
  for (let i = w + 1; i < n - w - 1; i++) {
    const m = mag[i];
    if (m < FLOOR / 2) continue;
    const ax = Math.abs(gx[i]);
    const ay = Math.abs(gy[i]);
    const step = ay < ax * 0.414 ? 1 : ax < ay * 0.414 ? w : gx[i] * gy[i] > 0 ? w + 1 : w - 1;
    if (m > mag[i - step] && m >= mag[i + step]) { peak[i] = m; found.push(m); }
  }
  found.sort((p, q) => p - q);
  // Adaptive: the strongest part of what this image has, never below the noise floor.
  const high = Math.max(FLOOR, Math.min(110, found[Math.floor(found.length * 0.65)] ?? FLOOR));
  const low = Math.max(FLOOR / 2, high * 0.45);
  const lines = new Uint8Array(n).fill(255);
  const seen = new Uint8Array(n);
  const minLength = Math.round(side / 40);
  // Faint chains must be long to count: short faint ones are grain, not edges.
  const faintLength = minLength * 3;
  const around = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
  for (let s = 0; s < n; s++) {
    if (seen[s] || peak[s] < high) continue;
    const chain = [s];
    seen[s] = 1;
    let sum = 0;
    for (let q = 0; q < chain.length; q++) {
      const i = chain[q];
      sum += peak[i];
      for (const d of around) {
        const j = i + d;
        if (!seen[j] && peak[j] >= low) { seen[j] = 1; chain.push(j); }
      }
    }
    if (chain.length < minLength || (chain.length < faintLength && sum / chain.length < high * 1.2)) continue;
    // Weak edges are drawn lighter, like a softer pencil.
    const shade = Math.round(150 - 125 * Math.min(1, sum / chain.length / (high * 2)));
    for (const i of chain) for (const j of [i, i + 1, i + w]) lines[j] = Math.min(lines[j], shade);
  }
  return lines;
}

function guess(rgb: Plane[], w: number, h: number): PhotoKind {
  if (w < h * 1.2) return 'thing';
  // Landscapes usually have an open sky: a smooth upper band that is bright, blue or lighter than the ground (sunsets).
  const [r, , b] = rgb;
  const y = luma(rgb);
  const top = w * Math.floor(h / 5);
  const mean = (from: number) => y.subarray(from, from + top).reduce((a, v) => a + v, 0) / top;
  const lighter = mean(0) > mean(w * h - top) + 25;
  let sky = 0;
  for (let i = 0; i < top; i++)
    if ((lighter || y[i] > 165 || (b[i] > r[i] + 15 && y[i] > 90)) && Math.abs(y[i] - y[i + w]) < 6) sky++;
  return sky > top * 0.6 ? 'landscape' : 'thing';
}

export function analyze(img: Rgba): { steps: Uint8ClampedArray[]; palette: string[]; kind: PhotoKind } {
  const { data, width: w, height: h } = img;
  const n = w * h;
  const side = Math.max(w, h);
  const radius = (div: number) => Math.max(1, Math.round(side / div));
  const source = channels(img);
  const edge = edgeFor(luma(source));
  const soft = smooth(source, w, h, radius(250), edge);
  const flat = smooth(soft, w, h, radius(160), edge * 1.4);
  const softY = luma(soft);
  const flatY = luma(flat);
  const broad = toLab(smooth(flat, w, h, radius(90), edge * 1.8));

  // 1. place: the photo, faded.
  const place = fill(n, (i) => [0, 1, 2].map((c) => 255 - (255 - data[i * 4 + c]) * 0.4));

  // 2. masses: big natural groups of tone and colour in a strongly smoothed image, outlined.
  // One group more than tones, so objects as light as their background still get an outline.
  const centers = distinct(broad, kmeans(broad, 4, 1), 0.01, 6).sort((a, b) => a[0] - b[0]);
  const mass = shapes(Uint8Array.from({ length: n }, (_, i) => nearest(broad, i * 3, centers)), w, h, centers.length, radius(120), 0.004);
  const massTone = centers.map((_, i) => [105, 178, 242][Math.round(((i + 3 - Math.min(3, centers.length)) * 2) / Math.max(2, centers.length - 1))]);
  const masses = fill(n, (i) => {
    const line = (i % w < w - 2 && mass[i + 2] !== mass[i]) || (i < n - 2 * w && mass[i + 2 * w] !== mass[i]);
    return grey(line ? 45 : massTone[mass[i]]);
  });

  // 3. contour
  const lines = contour(img, soft);

  // 4. shadow: two tones.
  const t = otsu(flatY);
  const dark = shapes(Uint8Array.from(flatY, (v) => (v <= t ? 0 : 1)), w, h, 2, radius(250), 0.0015);
  const shadow = fill(n, (i) => grey(dark[i] ? 248 : 85));

  // 5. values: five even bands across the range this photo actually uses.
  const lo = percentile(softY, 0.01);
  const span = Math.max(1, percentile(softY, 0.99) - lo);
  const bands = Uint8Array.from(softY, (v) => Math.max(0, Math.min(4, Math.floor(((v - lo) / span) * 5))));
  const value = shapes(bands, w, h, 5, radius(350), 0.0006);
  const values = fill(n, (i) => grey([35, 90, 145, 200, 250][value[i]]));

  // 6 and 7. colour: flat base colours, then a richer painterly pass.
  const paint = (planes: Plane[], k: number, r: number, minShare: number, minColor: number, minDelta: number) => {
    const lab = toLab(planes);
    const found = distinct(lab, kmeans(lab, k), minColor, minDelta).sort((a, b) => a[0] - b[0]);
    const labels = new Uint8Array(n);
    for (let i = 0; i < n; i++) labels[i] = nearest(lab, i * 3, found);
    const out = shapes(labels, w, h, found.length, r, minShare);
    const rgb = found.map(labToRgb);
    const used = new Set(out);
    return { image: fill(n, (i) => rgb[out[i]]), palette: rgb.filter((_, j) => used.has(j)) };
  };
  const base = paint(flat, 8, radius(250), 0.001, 0.006, 7);
  const shades = paint(soft, 22, 0, 0.00015, 0.001, 3);

  return {
    steps: [place, masses, fill(n, (i) => grey(lines[i])), shadow, values, base.image, shades.image, new Uint8ClampedArray(data)],
    palette: base.palette.map((c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')),
    kind: guess(soft, w, h),
  };
}
