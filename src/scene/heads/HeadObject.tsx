import { useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import { Line } from '@react-three/drei';
import type { SceneObject } from '../../state/scene';
import { EXPRESSIONS, buildBustGeometry, buildHeadGeometry, headParamsFrom, loomisGuides, type HeadParams } from '../../generators/heads/head';
import { SceneMaterial } from '../../render-modes';
import { Placed } from '../Placed';

const COLORS = { circle: '#ff5555', midline: '#55aaff', browLine: '#ffcc33', noseLine: '#55dd77', chinLine: '#cc66ff' } as const;

/**
 * RF-34: drives the parent mesh's morph influences. The WebGLRenderer picks morph targets up from
 * geometry.morphAttributes by itself (three 0.187: WebGLPrograms reads geometry.morphAttributes; the old
 * material.morphTargets flag is gone), so SceneMaterial needs no change. Mesh.updateMorphTargets only runs in
 * the Mesh constructor, hence the influences array is assigned here whenever the geometry or weights change.
 */
function Influences({ geometry, weights }: { geometry: THREE.BufferGeometry; weights: number[] }) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const mesh = ref.current?.parent as THREE.Mesh | null | undefined;
    if (mesh) mesh.morphTargetInfluences = weights;
  }, [geometry, weights]);
  return <group ref={ref} />;
}

export function HeadObject({ o }: { o: SceneObject }) {
  const params = useMemo(() => headParamsFrom(o.params), [o.params]);
  // Expression weights are zeroed in the key so moving a slider never rebuilds the geometry.
  const structural = JSON.stringify({ ...params, smile: 0, anger: 0, surprise: 0 });
  const base = useMemo(() => JSON.parse(structural) as HeadParams, [structural]);
  const geometry = useMemo(() => buildHeadGeometry(base), [base]);
  const bust = useMemo(() => buildBustGeometry(base), [base]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => bust?.dispose(), [bust]);
  const guides = useMemo(() => (base.guides ? loomisGuides(base) : null), [base]);
  const { smile, anger, surprise } = params;
  const weights = useMemo(() => EXPRESSIONS.map((k) => ({ smile, anger, surprise })[k]), [smile, anger, surprise]);
  const { position, rotation, scale } = o.transform;
  return (
    <>
      <Placed o={o} geometry={geometry}>
        <Influences geometry={geometry} weights={weights} />
        {bust && (
          // Child of the head mesh: shares its transform and selection; clicks bubble up to the head's handler.
          <mesh geometry={bust} castShadow receiveShadow>
            <SceneMaterial color={o.material.color} roughness={o.material.roughness} />
          </mesh>
        )}
      </Placed>
      {guides && (
        // Guides live in a sibling group with the same transform.
        <group position={position} rotation={rotation} scale={scale}>
          {(Object.keys(guides) as (keyof typeof guides)[]).map((k) => (
            <Line key={k} points={guides[k]} color={COLORS[k]} lineWidth={1.5} depthTest={false} renderOrder={10} />
          ))}
        </group>
      )}
    </>
  );
}
