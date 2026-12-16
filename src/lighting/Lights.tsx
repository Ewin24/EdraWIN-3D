import { lazy, Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useSceneStore } from '../state/store';
import { kelvinToRgb } from './kelvin';
import { angleToDirection } from './direction';
import { sunAngles, sunIntensity, sunKelvin } from './sun';
import type { ExtraLight } from '../state/scene';
import { useUiStore } from '../ui/uiStore';

const HdriEnvironment = lazy(() => import('./HdriEnvironment'));

const DISTANCE = 15;
const BOUNDS = 16; // shadow frustum half-size: covers primitives and a 20x20 terrain

export function Lights() {
  const { key: manualKey, ambient, fill, shadows, extra, sun, hdri, hdriIntensity, hdriBackground } = useSceneStore((s) => s.scene.lights);
  const shadowCap = useUiStore((s) => s.quality.shadowMapCap);
  const mapSize = Math.min(shadows.mapSize, shadowCap);
  const cam = useSceneStore((s) => s.scene.camera);
  // Sun mode derives the key light from the hour at render time; the store is never written per frame.
  const sa = sun.enabled ? sunAngles(sun.hour) : null;
  const key = sa
    ? { azimuth: sa.azimuth, elevation: Math.max(5, sa.elevation), intensity: sunIntensity(sa.elevation), kelvin: sunKelvin(sa.elevation) }
    : manualKey;
  const camAz = (Math.atan2(cam.position[0] - cam.target[0], cam.position[2] - cam.target[2]) * 180) / Math.PI;
  const color = useMemo(() => new THREE.Color().setRGB(...kelvinToRgb(key.kelvin), THREE.SRGBColorSpace), [key.kelvin]);
  const [x, y, z] = angleToDirection(key.azimuth, key.elevation);
  return (
    <>
      <ambientLight intensity={ambient} />
      <hemisphereLight intensity={fill} color="#ffffff" groundColor="#777777" />
      <directionalLight
        // Remount when the map size changes so three re-allocates the shadow map.
        key={mapSize}
        position={[x * DISTANCE, y * DISTANCE, z * DISTANCE]}
        intensity={key.intensity}
        color={color}
        castShadow={shadows.enabled}
        shadow-mapSize={[mapSize, mapSize]}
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
      {hdri && (
        <Suspense fallback={null}>
          <HdriEnvironment name={hdri} intensity={hdriIntensity ?? 1} background={hdriBackground ?? false} />
        </Suspense>
      )}
      {extra.map((l) => (
        <ExtraLightView key={l.id} l={l} camAz={camAz} />
      ))}
    </>
  );
}

/** Point, spot (aims at the origin) and rim (behind the subject relative to the current camera, raised 30 deg). */
function ExtraLightView({ l, camAz }: { l: ExtraLight; camAz: number }) {
  if (l.type === 'point') return <pointLight position={l.position} color={l.color} intensity={l.intensity * 20} />;
  if (l.type === 'spot')
    return (
      <spotLight position={l.position} color={l.color} intensity={l.intensity * 50} angle={(l.angle * Math.PI) / 180} penumbra={l.penumbra} castShadow />
    );
  const [x, y, z] = angleToDirection(camAz + 180, 30);
  return <directionalLight position={[x * DISTANCE, y * DISTANCE, z * DISTANCE]} color={l.color} intensity={l.intensity} />;
}
