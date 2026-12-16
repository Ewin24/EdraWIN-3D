import type * as THREE from 'three';
import type { OrbitControls } from 'three-stdlib';
import { useSceneStore } from '../state/store';
import type { Scene } from '../state/scene';

// Live three.js handles, registered by <CaptureRef/> inside the Canvas.
export const capture: {
  gl?: THREE.WebGLRenderer;
  scene?: THREE.Scene;
  camera?: THREE.Camera;
  controls?: OrbitControls | null;
} = {};

/** Store scene with the camera as currently orbited (orbiting never writes to the store). */
export function liveScene(): Scene {
  const scene = useSceneStore.getState().scene;
  const { camera, controls } = capture;
  if (!camera || !controls) return scene;
  const p = camera.position, t = controls.target;
  return { ...scene, camera: { ...scene.camera, position: [p.x, p.y, p.z], target: [t.x, t.y, t.z] } };
}
