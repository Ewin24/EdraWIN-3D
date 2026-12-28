import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useFrame } from '@react-three/fiber';
import type { PrimitiveKind, SceneObject } from '../../state/scene';
import { buildPrimitiveGeometry, defaultPrimitiveParams, primitiveHeight, primitiveRadius } from '../../generators/primitives';
import { buildOrganicGeometry, type OrganicParams } from '../../generators/shapes/organic';
import { buildLatheGeometry, parseProfile } from '../../generators/shapes/lathe';
import { Placed } from '../Placed';

const useDispose = (g: THREE.BufferGeometry) => useEffect(() => () => g.dispose(), [g]);

export function OrganicObject({ o }: { o: SceneObject }) {
  const g = useMemo(() => buildOrganicGeometry(Number(o.params.seed ?? 1), o.params as unknown as OrganicParams), [o.params]);
  useDispose(g);
  return <Placed o={o} geometry={g} tinted />;
}

export function LatheObject({ o }: { o: SceneObject }) {
  const g = useMemo(
    () => buildLatheGeometry({ profile: parseProfile(o.params.profile), height: Number(o.params.height), segments: Number(o.params.segments) }),
    [o.params],
  );
  useDispose(g);
  return <Placed o={o} geometry={g} />;
}

// ---- CSG study (RF-13) -------------------------------------------------------------------------
// No boolean mesh ops (three-bvh-csg conflicts with drei). Union = two overlapping solids in one
// mesh; plane cut = clipping plane on the material; the intersection curve is APPROXIMATE: surface
// vertices of one solid lying in a thin shell just inside the other solid, using an analytic
// "radial profile" inside test (exact for sphere/cube/cylinder/cone/pyramid/hemisphere, bounding
// approximation for torus/capsule/prism). Resolution is limited by the vertex density of the surface.

type P = Record<string, number | string | boolean>;

/** Is local point (bottom-origin frame) inside the solid shrunk by `s` about its axis? */
function inside(kind: PrimitiveKind, p: P, v: THREE.Vector3, s: number): boolean {
  const h = primitiveHeight(p);
  if (kind === 'plane' || h <= 0) return false;
  const t = v.y / h;
  if (t < 0.5 - 0.5 * s || t > 0.5 + 0.5 * s) return false;
  if (kind === 'cube') return Math.abs(v.x) < (Number(p.width) / 2) * s && Math.abs(v.z) < (Number(p.depth) / 2) * s;
  const prof =
    kind === 'sphere' ? Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))
    : kind === 'hemisphere' ? Math.sqrt(Math.max(0, 1 - t * t))
    : kind === 'cone' || kind === 'pyramid' ? 1 - t
    : 1;
  return Math.hypot(v.x, v.z) < primitiveRadius(p) * prof * s;
}

/** Vertices of `ga` (at local x offset `ax`) in the shell just inside solid B (at offset `bx`). */
function shellPoints(ga: THREE.BufferGeometry, ax: number, kb: PrimitiveKind, pb: P, bx: number, out: number[]) {
  const pos = ga.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).x += ax;
    const local = v.clone().setX(v.x - bx);
    if (inside(kb, pb, local, 1) && !inside(kb, pb, local, 0.93)) out.push(v.x, v.y, v.z);
  }
}

export function CsgObject({ o }: { o: SceneObject }) {
  const { a, b, offset, cut, cutAxis, cutOffset, showIntersection } = o.params as { a: PrimitiveKind; b: PrimitiveKind; offset: number; cut: boolean; cutAxis: 'x' | 'y' | 'z'; cutOffset: number; showIntersection: boolean };
  useFrame(({ gl }) => {
    gl.localClippingEnabled = true; // required for per-material clipping planes
  });
  const { geometry, points } = useMemo(() => {
    const pa = defaultPrimitiveParams(a);
    const pb = defaultPrimitiveParams(b);
    const ga = buildPrimitiveGeometry(pa);
    const gb = buildPrimitiveGeometry(pb);
    const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g.clone());
    const merged = mergeGeometries([flat(ga), flat(gb).translate(offset, 0, 0)], false);
    const pts: number[] = [];
    if (showIntersection) {
      shellPoints(ga, 0, b, pb, offset, pts);
      shellPoints(gb, offset, a, pa, 0, pts);
    }
    ga.dispose();
    gb.dispose();
    const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return { geometry: merged, points: pg };
  }, [a, b, offset, showIntersection]);
  useEffect(() => () => { geometry.dispose(); points.dispose(); }, [geometry, points]);
  const planes = useMemo(() => {
    if (!cut) return undefined;
    const n = new THREE.Vector3(cutAxis === 'x' ? 1 : 0, cutAxis === 'y' ? 1 : 0, cutAxis === 'z' ? 1 : 0);
    const { position, rotation, scale } = o.transform;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale));
    return [new THREE.Plane(n, -cutOffset).applyMatrix4(m)];
  }, [cut, cutAxis, cutOffset, o.transform]);
  return (
    <Placed o={o} geometry={geometry} clippingPlanes={planes}>
      {showIntersection && (
        <points geometry={points} raycast={() => null}>
          <pointsMaterial color="#ff2d55" size={5} sizeAttenuation={false} depthTest={false} />
        </points>
      )}
    </Placed>
  );
}
