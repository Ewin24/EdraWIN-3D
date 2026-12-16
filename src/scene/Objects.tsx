import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { TransformControls } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useSceneStore } from '../state/store';
import type { SceneObject, Vec3 } from '../state/scene';
import { buildPrimitiveGeometry } from '../generators/primitives';
import { buildTerrainGeometry, type TerrainParams } from '../generators/landscapes/terrain';
import { generateHeightmapAsync } from '../workers/terrain';
import { SceneMaterial } from '../render-modes';
import { useUiStore } from '../ui/uiStore';
import { directionToAngle, reflectDirection } from '../lighting/direction';

function usePrimitiveGeometry(o: SceneObject) {
  const g = useMemo(() => buildPrimitiveGeometry(o.params), [o.params]);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

function useTerrainGeometry(o: SceneObject) {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const { params } = o;
  useEffect(() => {
    let cancelled = false;
    let built: THREE.BufferGeometry | null = null;
    const tp = params as unknown as TerrainParams & { seed: number };
    useUiStore.getState().addBusy(1);
    generateHeightmapAsync(tp.seed, tp)
      .then((h) => {
        if (cancelled) return;
        built = buildTerrainGeometry(h, tp);
        setGeometry(built);
      })
      .finally(() => useUiStore.getState().addBusy(-1));
    return () => {
      cancelled = true;
      built?.dispose();
    };
  }, [params]);
  return geometry;
}

// Alt+click (or the "place highlight" toggle) aims the key light so the specular highlight lands on the click.
function placeHighlight(e: ThreeEvent<MouseEvent>) {
  if (!e.face) return;
  const n = e.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(e.object.matrixWorld)).normalize();
  const v = e.ray.direction;
  const l = reflectDirection([v.x, v.y, v.z], [n.x, n.y, n.z]);
  const [azimuth, elevation] = directionToAngle(l);
  useSceneStore.getState().updateKeyLight({ azimuth, elevation });
}

function Mesh({ o, geometry }: { o: SceneObject; geometry: THREE.BufferGeometry | null }) {
  const select = useSceneStore((s) => s.select);
  if (!geometry) return null;
  return (
    <mesh
      geometry={geometry}
      castShadow
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        if (e.altKey || useUiStore.getState().placeHighlight) placeHighlight(e);
        else select(o.id);
      }}
    >
      <SceneMaterial color={o.material.color} roughness={o.material.roughness} />
    </mesh>
  );
}

const vec = (v: THREE.Vector3 | THREE.Euler): Vec3 => [v.x, v.y, v.z];
const same = (a: Vec3, b: Vec3) => a.every((n, i) => Math.abs(n - b[i]) < 1e-6);

function Placed({ o, geometry }: { o: SceneObject; geometry: THREE.BufferGeometry | null }) {
  const selected = useSceneStore((s) => s.selectedId === o.id);
  const mode = useUiStore((s) => s.transformMode);
  const mesh = <Mesh o={o} geometry={geometry} />;
  const { position, rotation, scale } = o.transform;
  if (!selected) return <group position={position} rotation={rotation} scale={scale}>{mesh}</group>;
  return (
    <TransformControls
      mode={mode}
      position={position}
      rotation={rotation}
      scale={scale}
      // One store write per drag (mouseUp), never per frame.
      onMouseUp={(e) => {
        const g = (e?.target as unknown as { object?: THREE.Object3D }).object;
        if (!g) return;
        const t = { position: vec(g.position), rotation: vec(g.rotation), scale: vec(g.scale) };
        if (same(t.position, position) && same(t.rotation, rotation) && same(t.scale, scale)) return;
        useSceneStore.getState().updateObject(o.id, { transform: t });
      }}
    >
      {mesh}
    </TransformControls>
  );
}

const PrimitiveObject = ({ o }: { o: SceneObject }) => <Placed o={o} geometry={usePrimitiveGeometry(o)} />;
const LandscapeObject = ({ o }: { o: SceneObject }) => <Placed o={o} geometry={useTerrainGeometry(o)} />;

export function Objects() {
  const objects = useSceneStore((s) => s.scene.objects);
  return (
    <>
      {objects.map((o) =>
        o.generator === 'landscape' ? <LandscapeObject key={o.id} o={o} /> : <PrimitiveObject key={o.id} o={o} />,
      )}
    </>
  );
}
