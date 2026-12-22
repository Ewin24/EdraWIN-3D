import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useSceneStore } from '../../state/store';
import type { SceneObject, Vec3 } from '../../state/scene';
import { toWorldParams, type WorldData, type WorldFeature } from '../../generators/world/world';
import { generateWorldAsync } from '../../workers/world';
import { SceneMaterial } from '../../render-modes';
import { useUiStore } from '../../ui/uiStore';

function useWorldData(params: SceneObject['params']) {
  const [data, setData] = useState<WorldData | null>(null);
  useEffect(() => {
    let cancelled = false;
    useUiStore.getState().addBusy(1);
    generateWorldAsync(Number(params.seed ?? 1), toWorldParams(params))
      .then((d) => !cancelled && setData(d))
      .catch(console.error)
      .finally(() => useUiStore.getState().addBusy(-1));
    return () => {
      cancelled = true;
    };
  }, [params]);
  return data;
}

function SmoothTerrain({ d }: { d: WorldData }) {
  const geometry = useMemo(() => {
    const { n, size, cell, heights } = d;
    const pos = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) pos.set([-size / 2 + i * cell, heights[j * n + i], -size / 2 + j * cell], (j * n + i) * 3);
    const idx = new Uint32Array((n - 1) * (n - 1) * 6);
    let k = 0;
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i, b = a + 1, c = a + n, e = c + 1;
        idx.set([a, c, b, b, c, e], k);
        k += 6;
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(d.colors, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }, [d]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <SceneMaterial color="#ffffff" roughness={0.95} vertexColors />
    </mesh>
  );
}

function BlockyTerrain({ d }: { d: WorldData }) {
  const cols = d.blocks!;
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    (ref.current.instanceMatrix.array as Float32Array).set(cols.matrices);
    ref.current.instanceMatrix.needsUpdate = true;
  }, [cols]);
  return (
    <instancedMesh key={cols.count} ref={ref} args={[geometry, undefined, cols.count]} castShadow receiveShadow frustumCulled={false}>
      <instancedBufferAttribute attach="instanceColor" args={[cols.colors, 3]} />
      <SceneMaterial color="#ffffff" roughness={0.95} vertexColors={false} />
    </instancedMesh>
  );
}

// `stretch`: x scale = bridge length; `along`: extra x offset as a fraction of the bridge length.
type Part = { geo: () => THREE.BufferGeometry; color: string; offset: Vec3; scale?: Vec3; stretch?: boolean; along?: number };
const TRUNK: Part = { geo: () => new THREE.CylinderGeometry(0.12, 0.15, 1, 6), color: '#6b4f3a', offset: [0, 0.5, 0] };
const POST: Part = { geo: () => new THREE.BoxGeometry(0.3, 3, 0.3), color: '#5a4636', offset: [0, -1.1, 0] };
const PARTS: Record<WorldFeature['kind'], Part[]> = {
  house: [
    { geo: () => new THREE.BoxGeometry(1.2, 0.8, 1), color: '#d9c6a0', offset: [0, 0.4, 0] },
    { geo: () => new THREE.ConeGeometry(0.95, 0.6, 4).rotateY(Math.PI / 4), color: '#a4492f', offset: [0, 1.1, 0] },
  ],
  bridge: [
    { geo: () => new THREE.BoxGeometry(1, 0.2, 1.6), color: '#8a6a4a', offset: [0, 0.3, 0], stretch: true },
    { ...POST, along: -0.5 },
    { ...POST, along: 0.5 },
  ],
  oak: [TRUNK, { geo: () => new THREE.SphereGeometry(0.6, 8, 6), color: '#4f7a3a', offset: [0, 1.3, 0] }],
  pine: [{ ...TRUNK, geo: () => new THREE.CylinderGeometry(0.1, 0.13, 0.6, 6), offset: [0, 0.3, 0] }, { geo: () => new THREE.ConeGeometry(0.55, 1.6, 7), color: '#2f5a3a', offset: [0, 1.4, 0] }],
  cactus: [
    { geo: () => new THREE.CylinderGeometry(0.15, 0.15, 1.2, 6), color: '#5a8a4a', offset: [0, 0.6, 0] },
    { geo: () => new THREE.CylinderGeometry(0.09, 0.09, 0.5, 6), color: '#5a8a4a', offset: [0.25, 0.8, 0] },
  ],
  rock: [{ geo: () => new THREE.IcosahedronGeometry(0.5, 0), color: '#8a8a8a', offset: [0, 0.2, 0], scale: [1, 0.7, 1] }],
  bush: [{ geo: () => new THREE.SphereGeometry(0.35, 6, 5), color: '#5b8a45', offset: [0, 0.25, 0] }],
};

function PartInstances({ part, items }: { part: Part; items: WorldFeature[] }) {
  const geometry = useMemo(() => part.geo(), [part]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const o = new THREE.Object3D();
    items.forEach((f, i) => {
      const len = f.length ?? 1, [sx, sy, sz] = part.scale ?? [1, 1, 1];
      const local = new THREE.Matrix4().compose(
        new THREE.Vector3(part.offset[0] + (part.along ?? 0) * len, part.offset[1], part.offset[2]),
        new THREE.Quaternion(),
        new THREE.Vector3(part.stretch ? len : sx, sy, sz),
      );
      o.position.set(f.x, f.y - 0.05 * f.scale, f.z); // sink the base slightly so slopes show no gap
      o.rotation.set(0, f.rotation, 0);
      o.scale.setScalar(f.scale);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix.clone().multiply(local));
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items, part]);
  return (
    <instancedMesh key={items.length} ref={ref} args={[geometry, undefined, items.length]} castShadow receiveShadow frustumCulled={false}>
      <SceneMaterial color={part.color} roughness={0.9} vertexColors={false} />
    </instancedMesh>
  );
}

/** Soft translucent puffs; local geometry only, so no texture is fetched at runtime (RF-45). */
function Clouds({ puffs }: { puffs: WorldData['clouds'] }) {
  const geometry = useMemo(() => new THREE.IcosahedronGeometry(1, 2), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const o = new THREE.Object3D();
    puffs.forEach((c, i) => {
      o.position.set(c.x, c.y, c.z);
      o.scale.set(c.r, c.r * 0.55, c.r);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [puffs]);
  const realistic = useRealistic();
  if (!puffs.length) return null;
  return (
    <instancedMesh key={puffs.length} ref={ref} args={[geometry, undefined, puffs.length]} frustumCulled={false}>
      {realistic ? <meshLambertMaterial color="#ffffff" transparent opacity={0.8} depthWrite={false} /> : <SceneMaterial color="#ffffff" roughness={1} />}
    </instancedMesh>
  );
}

function Features({ features }: { features: WorldFeature[] }) {
  const byKind = useMemo(() => {
    const m = new Map<WorldFeature['kind'], WorldFeature[]>();
    for (const f of features) m.set(f.kind, [...(m.get(f.kind) ?? []), f]);
    return [...m];
  }, [features]);
  return (
    <>
      {byKind.map(([kind, items]) => PARTS[kind].map((part, i) => <PartInstances key={`${kind}${i}`} part={part} items={items} />))}
    </>
  );
}

/** Water and clouds are only translucent in the realistic mode; drawing modes treat them like any other surface. */
const useRealistic = () => useSceneStore((s) => s.scene.render.mode === 'pbr' && !s.scene.render.falseColor);

export function WorldObject({ o }: { o: SceneObject }) {
  const select = useSceneStore((s) => s.select);
  const d = useWorldData(o.params);
  const { position, rotation, scale } = o.transform;
  const blocky = o.params.blocky === true;
  const realistic = useRealistic();
  if (!d) return null;
  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={(e) => {
        e.stopPropagation();
        select(o.id);
      }}
    >
      {blocky ? <BlockyTerrain d={d} /> : <SmoothTerrain d={d} />}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05}>
        <planeGeometry args={[d.size, d.size]} />
        {realistic ? <meshStandardMaterial color="#3f76b5" transparent opacity={0.7} roughness={0.2} /> : <SceneMaterial color="#3f76b5" roughness={0.2} />}
      </mesh>
      <Features features={d.features} />
      <Clouds puffs={d.clouds} />
    </group>
  );
}
