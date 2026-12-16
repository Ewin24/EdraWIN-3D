import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PrimitiveKind } from '../../state/scene';

export type ParamSpec = { key: string; min: number; max: number; step: number; default: number };
type Params = Record<string, number | string | boolean>;

export const PRIMITIVE_KINDS: PrimitiveKind[] = [
  'sphere', 'cube', 'cylinder', 'cone', 'torus', 'pyramid', 'prism', 'capsule', 'plane', 'hemisphere',
];

const spec = (key: string, min: number, max: number, step: number, def: number): ParamSpec => ({
  key, min, max, step, default: def,
});
const radius = spec('radius', 0.1, 5, 0.1, 1);
const height = spec('height', 0.1, 10, 0.1, 2);
const segments = spec('segments', 3, 64, 1, 32);

export const PRIMITIVE_PARAM_SPECS: Record<PrimitiveKind, ParamSpec[]> = {
  sphere: [radius, segments],
  cube: [spec('width', 0.1, 10, 0.1, 2), height, spec('depth', 0.1, 10, 0.1, 2), spec('bevel', 0, 1, 0.05, 0)],
  cylinder: [radius, height, segments],
  cone: [radius, height, segments],
  torus: [radius, spec('tube', 0.05, 2, 0.05, 0.3), segments],
  pyramid: [radius, height],
  prism: [radius, height, spec('sides', 3, 12, 1, 6)],
  capsule: [radius, spec('height', 0.1, 10, 0.1, 1), segments],
  plane: [spec('width', 0.1, 20, 0.1, 4), spec('depth', 0.1, 20, 0.1, 4)],
  hemisphere: [radius, segments],
};

export function defaultPrimitiveParams(kind: PrimitiveKind): Params {
  const p: Params = { kind };
  for (const s of PRIMITIVE_PARAM_SPECS[kind]) p[s.key] = s.default;
  return p;
}

const n = (p: Params, key: string): number => Number(p[key]);

export function buildPrimitiveGeometry(p: Params): THREE.BufferGeometry {
  const seg = Math.max(3, Math.round(n(p, 'segments')));
  let g: THREE.BufferGeometry;
  switch (p.kind as PrimitiveKind) {
    case 'sphere':
      g = new THREE.SphereGeometry(n(p, 'radius'), seg, Math.max(2, seg >> 1));
      break;
    case 'cube': {
      const w = n(p, 'width'), h = n(p, 'height'), d = n(p, 'depth');
      const bevel = Math.min(n(p, 'bevel'), Math.min(w, h, d) / 2);
      g = bevel > 0 ? new RoundedBoxGeometry(w, h, d, 4, bevel) : new THREE.BoxGeometry(w, h, d);
      break;
    }
    case 'cylinder':
      g = new THREE.CylinderGeometry(n(p, 'radius'), n(p, 'radius'), n(p, 'height'), seg);
      break;
    case 'cone':
      g = new THREE.ConeGeometry(n(p, 'radius'), n(p, 'height'), seg);
      break;
    case 'torus':
      g = new THREE.TorusGeometry(n(p, 'radius'), n(p, 'tube'), 12, seg).rotateX(Math.PI / 2);
      break;
    case 'pyramid':
      g = new THREE.ConeGeometry(n(p, 'radius'), n(p, 'height'), 4);
      break;
    case 'prism':
      g = new THREE.CylinderGeometry(n(p, 'radius'), n(p, 'radius'), n(p, 'height'), Math.max(3, Math.round(n(p, 'sides'))));
      break;
    case 'capsule':
      g = new THREE.CapsuleGeometry(n(p, 'radius'), n(p, 'height'), 8, seg);
      break;
    case 'plane':
      g = new THREE.PlaneGeometry(n(p, 'width'), n(p, 'depth')).rotateX(-Math.PI / 2);
      break;
    case 'hemisphere':
      g = new THREE.SphereGeometry(n(p, 'radius'), seg, Math.max(2, seg >> 2), 0, Math.PI * 2, 0, Math.PI / 2);
      break;
    default:
      throw new Error(`Unknown primitive kind: ${String(p.kind)}`);
  }
  g.computeBoundingBox();
  return g.translate(0, -g.boundingBox!.min.y, 0);
}

/** Height of the shape (geometry sits on y=0). */
export function primitiveHeight(p: Params): number {
  switch (p.kind as PrimitiveKind) {
    case 'sphere': return 2 * n(p, 'radius');
    case 'torus': return 2 * n(p, 'tube');
    case 'capsule': return n(p, 'height') + 2 * n(p, 'radius');
    case 'plane': return 0;
    case 'hemisphere': return n(p, 'radius');
    default: return n(p, 'height');
  }
}

/** Bounding radius in XZ. */
export function primitiveRadius(p: Params): number {
  switch (p.kind as PrimitiveKind) {
    case 'cube':
    case 'plane': return Math.hypot(n(p, 'width'), n(p, 'depth')) / 2;
    case 'torus': return n(p, 'radius') + n(p, 'tube');
    default: return n(p, 'radius');
  }
}
