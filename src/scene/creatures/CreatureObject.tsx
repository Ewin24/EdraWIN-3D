import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { SceneObject } from '../../state/scene';
import { buildCreatureGeometry, creatureParamsFrom, generateSkeleton } from '../../generators/creatures/creature';
import { Placed } from '../Placed';

export function CreatureObject({ o }: { o: SceneObject }) {
  const p = creatureParamsFrom(o.params);
  const { archetype, legs, neck, tail, bulk, seed, showSkeleton } = p;
  const { bones, geometry } = useMemo(() => {
    const bones = generateSkeleton({ archetype, legs, neck, tail, bulk, seed, showSkeleton: false });
    return { bones, geometry: buildCreatureGeometry(bones) };
  }, [archetype, legs, neck, tail, bulk, seed]);
  return (
    <Placed o={o} geometry={geometry}>
      {showSkeleton &&
        bones.map((b) => (
          <group key={b.id} renderOrder={10}>
            <Line points={[b.start, b.end]} color="#ffcc00" lineWidth={2} depthTest={false} raycast={() => null} />
            <mesh position={b.start} raycast={() => null} renderOrder={10}>
              <sphereGeometry args={[0.025, 8, 6]} />
              <meshBasicMaterial color="#ff4040" depthTest={false} />
            </mesh>
          </group>
        ))}
    </Placed>
  );
}
