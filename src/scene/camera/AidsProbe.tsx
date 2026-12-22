import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSceneStore } from '../../state/store';
import { projectAids } from '../../drawing-aids/perspective';
import { useOverlayStore } from '../../drawing-aids/overlayStore';

const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] } as const;
const moved = (a: number | null, b: number | null) => (a === null || b === null ? a !== b : Math.abs(a - b) > 0.5);

/** Clips the scene with the camera section plane and publishes horizon/vanishing points for the overlay. */
export function AidsProbe() {
  const gl = useThree((s) => s.gl);
  const section = useSceneStore((s) => s.scene.camera.section);
  useEffect(() => {
    Object.assign(gl, { clippingPlanes: section.enabled ? [new THREE.Plane(new THREE.Vector3(...AXES[section.axis]), section.offset)] : [] });
    return () => {
      Object.assign(gl, { clippingPlanes: [] });
    };
  }, [gl, section.enabled, section.axis, section.offset]);

  useFrame(({ camera: cam, size, controls }) => {
    const camera = cam as THREE.PerspectiveCamera;
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    if (!t) return;
    const p = camera.position;
    const next = projectAids({
      position: [p.x, p.y, p.z],
      target: [t.x, t.y, t.z],
      fovDeg: camera.isPerspectiveCamera ? camera.getEffectiveFOV() : 0, // the guide zooms to fit its frame
      w: size.width,
      h: size.height,
      perspective: camera.isPerspectiveCamera === true,
    });
    if (camera.view?.enabled) {
      // One grid square enlarged by the guide.
      const { offsetX, offsetY, width, height } = camera.view;
      const x = (v: number) => ((v - offsetX) * size.width) / width, y = (v: number) => ((v - offsetY) * size.height) / height;
      next.horizonY = next.horizonY === null ? null : y(next.horizonY);
      next.vps = next.vps.map((v) => ({ ...v, x: x(v.x), y: y(v.y) }));
    }
    const cur = useOverlayStore.getState();
    const same =
      cur.w === size.width && cur.h === size.height && !moved(cur.horizonY, next.horizonY) && cur.vps.length === next.vps.length &&
      next.vps.every((v, i) => !moved(cur.vps[i].x, v.x) && !moved(cur.vps[i].y, v.y));
    if (!same) useOverlayStore.setState({ ...next, w: size.width, h: size.height });
  });
  return null;
}
