import { lazy, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';
import { buildPrimitiveGeometry } from '../generators/primitives';
import { buildTerrainGeometry, type TerrainParams } from '../generators/landscapes/terrain';
import { generateHeightmapAsync } from '../workers/terrain';
import { useUiStore } from '../ui/uiStore';
import { Placed } from './Placed';
import { SceneLazy } from './Lazy';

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

const WorldObject = lazy(() => import('./world/WorldObject').then((m) => ({ default: m.WorldObject })));
const HeadObject = lazy(() => import('./heads/HeadObject').then((m) => ({ default: m.HeadObject })));
const CreatureObject = lazy(() => import('./creatures/CreatureObject').then((m) => ({ default: m.CreatureObject })));
const OrganicObject = lazy(() => import('./shapes/ShapeObjects').then((m) => ({ default: m.OrganicObject })));
const LatheObject = lazy(() => import('./shapes/ShapeObjects').then((m) => ({ default: m.LatheObject })));
const CsgObject = lazy(() => import('./shapes/ShapeObjects').then((m) => ({ default: m.CsgObject })));

const PrimitiveObject = ({ o }: { o: SceneObject }) => <Placed o={o} geometry={usePrimitiveGeometry(o)} />;
const LandscapeObject = ({ o }: { o: SceneObject }) => <Placed o={o} geometry={useTerrainGeometry(o)} />;

const BY_GENERATOR: Partial<Record<SceneObject['generator'], React.ComponentType<{ o: SceneObject }>>> = {
  landscape: LandscapeObject,
  world: WorldObject,
  head: HeadObject,
  organic: OrganicObject,
  lathe: LatheObject,
  csg: CsgObject,
  creature: CreatureObject,
};

export function Objects() {
  const objects = useSceneStore((s) => s.scene.objects);
  return (
    <>
      {objects.map((o) => {
        if (o.hidden) return null;
        const C = BY_GENERATOR[o.generator] ?? PrimitiveObject;
        return <SceneLazy key={o.id}><C o={o} /></SceneLazy>;
      })}
    </>
  );
}
