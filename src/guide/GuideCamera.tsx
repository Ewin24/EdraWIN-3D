import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { PerspectiveCamera, type OrthographicCamera } from 'three';
import { useGuideStore } from './guideStore';
import { cellView, frameBox, useStage } from './stageStore';

/** Fits the camera to the paper frame, so the frame shows the same picture on every screen and after turning a phone. */
export function GuideCamera() {
  const aspect = useGuideStore((s) => s.active?.aspect);
  const cell = useStage((s) => s.cell);
  const camera = useThree((s) => s.camera) as PerspectiveCamera | OrthographicCamera;
  const { width: w, height: h } = useThree((s) => s.size);
  useLayoutEffect(() => {
    if (!aspect || !w || !h) return;
    const { zoom } = camera;
    // eslint-disable-next-line react-hooks/immutability -- three.js cameras are mutable by design
    if (camera instanceof PerspectiveCamera) camera.zoom = zoom * (frameBox(w, h, aspect).h / h);
    if (cell !== null) {
      const v = cellView(w, h, aspect, cell);
      camera.setViewOffset(w, h, v.x, v.y, v.w, v.h);
    }
    camera.updateProjectionMatrix();
    return () => {
      camera.zoom = zoom;
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [aspect, cell, camera, w, h]);
  return null;
}
