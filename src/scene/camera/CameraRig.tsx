import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSceneStore } from '../../state/store';
import { fovFromFocal } from './math';
import { AidsProbe } from './AidsProbe';

/** Default camera (perspective or orthographic) plus orbit controls; applies scene.camera position/target. */
export function CameraRig() {
  const cam = useSceneStore((s) => s.scene.camera);
  const get = useThree((s) => s.get);
  const controls = useThree((s) => s.controls); // replaced with a fresh one, aimed at the origin, whenever the default camera changes
  useEffect(() => {
    const { camera } = get();
    camera.position.set(...cam.position);
    const orbit = controls as unknown as OrbitControlsImpl | null;
    orbit?.target.set(...cam.target);
    orbit?.update();
  }, [cam.type, cam.position, cam.target, controls, get]);
  return (
    <>
      {cam.type === 'perspective' ? (
        <PerspectiveCamera makeDefault fov={fovFromFocal(cam.focalMm)} near={cam.near} far={cam.far} />
      ) : (
        <OrthographicCamera makeDefault zoom={60} near={cam.near} far={cam.far} />
      )}
      <OrbitControls makeDefault />
      <AidsProbe />
    </>
  );
}
