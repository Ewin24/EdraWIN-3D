import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSceneStore } from '../../state/store';
import { fovFromFocal } from './math';

/** Default camera (perspective or orthographic) plus orbit controls; applies scene.camera position/target. */
export function CameraRig() {
  const cam = useSceneStore((s) => s.scene.camera);
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { camera, controls } = get();
    camera.position.set(...cam.position);
    const orbit = controls as unknown as OrbitControlsImpl | null;
    orbit?.target.set(...cam.target);
    orbit?.update();
  }, [cam.type, cam.position, cam.target, get]);
  return (
    <>
      {cam.type === 'perspective' ? (
        <PerspectiveCamera makeDefault fov={fovFromFocal(cam.focalMm)} near={0.1} far={500} />
      ) : (
        <OrthographicCamera makeDefault zoom={60} near={-200} far={500} />
      )}
      <OrbitControls makeDefault />
    </>
  );
}
