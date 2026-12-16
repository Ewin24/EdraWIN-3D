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

// One box per block: the column top plus enough blocks to hide the step down to the lowest neighbour.
function blockColumns(d: WorldData) {
  const { n, size, cell, heights } = d;
  const m: number[] = [], col: number[] = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const v = j * n + i, top = heights[v];
      const nb = (a: number, b: number) => (a < 0 || b < 0 || a >= n || b >= n ? top - cell : heights[b * n + a]);
      const low = Math.min(nb(i - 1, j), nb(i + 1, j), nb(i, j - 1), nb(i, j + 1));
      const blocks = Math.max(1, Math.round((top - low) / cell));
      for (let b = 0; b < blocks; b++) {
        m.push(cell, 0, 0, 0, 0, cell, 0, 0, 0, 0, cell, 0, -size / 2 + i * cell, top - (b + 0.5) * cell, -size / 2 + j * cell, 1);
        col.push(d.colors[v * 3], d.colors[v * 3 + 1], d.colors[v * 3 + 2]);
      }
    }
  return { matrices: new Float32Array(m), colors: new Float32Array(col), count: col.length / 3 };
}

function BlockyTerrain({ d }: { d: WorldData }) {
  const cols = useMemo(() => blockColumns(d), [d]);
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

type Part = { geo: () => THREE.BufferGeometry; color: string; offset: Vec3; scale?: Vec3 };
const TRUNK: Part = { geo: () => new THREE.CylinderGeometry(0.12, 0.15, 1, 6), color: '#6b4f3a', offset: [0, 0.5, 0] };
const PARTS: Record<WorldFeature['kind'], Part[]> = {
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
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...part.offset), new THREE.Quaternion(), new THREE.Vector3(...(part.scale ?? [1, 1, 1])));
    const o = new THREE.Object3D();
    items.forEach((f, i) => {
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

export function WorldObject({ o }: { o: SceneObject }) {
  const select = useSceneStore((s) => s.select);
  const d = useWorldData(o.params);
  const { position, rotation, scale } = o.transform;
  const blocky = o.params.blocky === true;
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
        <meshStandardMaterial color="#3f76b5" transparent opacity={0.7} roughness={0.2} />
      </mesh>
      <Features features={d.features} />
    </group>
  );
}
