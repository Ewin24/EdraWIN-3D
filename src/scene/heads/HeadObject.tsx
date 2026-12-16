import { useEffect, useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { SceneObject } from '../../state/scene';
import { buildHeadGeometry, headParamsFrom, loomisGuides } from '../../generators/heads/head';
import { Placed } from '../Placed';

const COLORS = { circle: '#ff5555', midline: '#55aaff', browLine: '#ffcc33', noseLine: '#55dd77', chinLine: '#cc66ff' } as const;

export function HeadObject({ o }: { o: SceneObject }) {
  const params = useMemo(() => headParamsFrom(o.params), [o.params]);
  const geometry = useMemo(() => buildHeadGeometry(params), [params]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const guides = useMemo(() => (params.guides ? loomisGuides(params) : null), [params]);
  const { position, rotation, scale } = o.transform;
  return (
    <>
      <Placed o={o} geometry={geometry} />
      {guides && (
        // Placed takes no children, so the guides live in a sibling group with the same transform.
        <group position={position} rotation={rotation} scale={scale}>
          {(Object.keys(guides) as (keyof typeof guides)[]).map((k) => (
            <Line key={k} points={guides[k]} color={COLORS[k]} lineWidth={1.5} depthTest={false} renderOrder={10} />
          ))}
        </group>
      )}
    </>
  );
}
