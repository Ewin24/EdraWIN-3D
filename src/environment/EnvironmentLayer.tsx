import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Sky } from '@react-three/drei';
import { useSceneStore } from '../state/store';
import { angleToDirection } from '../lighting/direction';

function GradientBackground({ top, bottom }: { top: string; bottom: string }) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [top, bottom]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <primitive object={texture} attach="background" />;
}

/** Background (color is set by Viewport), gradient or procedural sky, plus atmospheric fog. */
export function EnvironmentLayer() {
  const env = useSceneStore((s) => s.scene.environment);
  const key = useSceneStore((s) => s.scene.lights.key);
  const mode = useSceneStore((s) => s.scene.render.mode);
  const sun = angleToDirection(key.azimuth, key.elevation);
  return (
    <>
      {env.backgroundMode === 'gradient' && <GradientBackground top={env.backgroundTop} bottom={env.background} />}
      {/* Drawing modes put the subject on blank paper: a colored sky is not part of the drawing. */}
      {env.backgroundMode === 'sky' && mode !== 'pbr' && <color attach="background" args={['#ffffff']} />}
      {env.backgroundMode === 'sky' && mode === 'pbr' && <Sky distance={900} sunPosition={sun} turbidity={6} rayleigh={1.5} />}
      {env.fog.enabled && mode !== 'lines' && <fogExp2 attach="fog" args={[env.fog.color, env.fog.density]} />}
    </>
  );
}
