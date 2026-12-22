import * as THREE from 'three';

/** Geometry as plain arrays, to send it from a worker. */
export type Packed = { attributes: Record<string, Float32Array>; index: Uint32Array | null; morphs: Float32Array[] };

export const pack = (g: THREE.BufferGeometry): Packed => ({
  attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, a.array as Float32Array])),
  index: g.index && new Uint32Array(g.index.array),
  morphs: (g.morphAttributes.position ?? []).map((a) => a.array as Float32Array),
});

export const buffersOf = (p: Packed): ArrayBuffer[] =>
  [...Object.values(p.attributes), ...(p.index ? [p.index] : []), ...p.morphs].map((a) => a.buffer as ArrayBuffer);

export function unpack(p: Packed): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(p.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a, 3));
  if (p.index) g.setIndex(new THREE.BufferAttribute(p.index, 1));
  if (p.morphs.length) {
    g.morphAttributes.position = p.morphs.map((a) => new THREE.BufferAttribute(a, 3));
    g.morphTargetsRelative = true;
  }
  return g;
}
