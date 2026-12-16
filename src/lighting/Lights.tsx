import { useMemo } from 'react';
import * as THREE from 'three';
import { useSceneStore } from '../state/store';
import { kelvinToRgb } from './kelvin';
import { angleToDirection } from './direction';

const DISTANCE = 15;
const BOUNDS = 16; // shadow frustum half-size: covers primitives and a 20x20 terrain

export function Lights() {
  const { key, ambient, fill, shadows } = useSceneStore((s) => s.scene.lights);
  const color = useMemo(() => new THREE.Color().setRGB(...kelvinToRgb(key.kelvin), THREE.SRGBColorSpace), [key.kelvin]);
  const [x, y, z] = angleToDirection(key.azimuth, key.elevation);
  return (
    <>
      <ambientLight intensity={ambient} />
      <hemisphereLight intensity={fill} color="#ffffff" groundColor="#777777" />
      <directionalLight
        // Remount when the map size changes so three re-allocates the shadow map.
        key={shadows.mapSize}
        position={[x * DISTANCE, y * DISTANCE, z * DISTANCE]}
        intensity={key.intensity}
        color={color}
        castShadow={shadows.enabled}
        shadow-mapSize={[shadows.mapSize, shadows.mapSize]}
        // VSM shadows (see <Canvas shadows="variance">) honour radius: that is the softness control.
        shadow-radius={1 + shadows.softness * 12}
        shadow-blurSamples={16}
        shadow-bias={-0.0005}
        shadow-camera-left={-BOUNDS}
        shadow-camera-right={BOUNDS}
        shadow-camera-top={BOUNDS}
        shadow-camera-bottom={-BOUNDS}
        shadow-camera-near={0.5}
        shadow-camera-far={DISTANCE * 3}
      />
    </>
  );
}
