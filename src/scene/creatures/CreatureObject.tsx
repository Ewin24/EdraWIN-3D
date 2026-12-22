import { useEffect, useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { SceneObject } from '../../state/scene';
import { creatureParamsFrom } from '../../generators/creatures/creature';
import { unpack } from '../../generators/sculpt/pack';
import { sculptAsync } from '../../workers/sculpt';
import { useSculpt } from '../useSculpt';
import { Placed } from '../Placed';
import { useStrokes } from '../useStrokes';
import type { Bone } from '../../generators/sculpt/sculpt';

function Skeleton({ bones }: { bones: Bone[] }) {
  const shown = useStrokes(bones.length);
  return bones.slice(0, shown).map(([start, end], i) => (
    <group key={i} renderOrder={10}>
      <Line points={[start, end]} color="#d11f1f" lineWidth={3} depthTest={false} raycast={() => null} />
      <mesh position={start} raycast={() => null} renderOrder={10}>
        <sphereGeometry args={[0.022, 8, 6]} />
        <meshBasicMaterial color="#1450b8" depthTest={false} />
      </mesh>
    </group>
  ));
}

export function CreatureObject({ o }: { o: SceneObject }) {
  const { showSkeleton, ...rest } = creatureParamsFrom(o.params);
  const form = { ...rest, showSkeleton: false };
  const data = useSculpt(JSON.stringify(form), () => sculptAsync('creature', form));
  const geometry = useMemo(() => data && unpack(data.geometry), [data]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return (
    <Placed o={o} geometry={geometry} tinted>
      {showSkeleton && data && <Skeleton bones={data.bones} />}
    </Placed>
  );
}
