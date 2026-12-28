import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type Mesh } from 'three';
import { useGuideStore } from './guideStore';
import { familyOf } from './steps';
import { envelopeOf, frameBox, useStage, type Pt } from './stageStore';

const v = new Vector3();

/** Measures the model as the camera sees it, for the first step: the lines the learner blocks in are the real ones. */
export function GuideEnvelope() {
  // A landscape fills the frame: there is nothing to block in.
  const aspect = useGuideStore(({ active: a }) => (a && a.steps[a.step] === 'frame' && familyOf(a.base) !== 'landscape' ? a.aspect : null));
  const scene = useThree((s) => s.scene);
  const last = useRef(0);
  useFrame(({ camera, size }) => {
    // A few times a second: the model may still be on its way, or the view moving.
    if (!aspect || performance.now() - last.current < 200) return;
    last.current = performance.now();
    const { envelope, cell, set } = useStage.getState();
    if (cell !== null) return; // the enlarged camera measures something else
    const f = frameBox(size.width, size.height, aspect);
    const points: Pt[] = [];
    scene.traverse((o) => {
      const { isMesh, castShadow, geometry } = o as Mesh;
      if (!isMesh || !castShadow) return; // models cast shadows; ground and guide lines do not
      const at = geometry.attributes.position;
      for (let i = 0, step = Math.ceil(at.count / 3000); i < at.count; i += step) {
        v.fromBufferAttribute(at as never, i).applyMatrix4(o.matrixWorld).project(camera);
        points.push([(((v.x + 1) / 2) * size.width - f.x) / f.w, (((1 - v.y) / 2) * size.height - f.y) / f.h]);
      }
    });
    const next = points.length ? envelopeOf(points) : null;
    if (next?.every((p, i) => envelope && Math.hypot(p[0] - envelope[i][0], p[1] - envelope[i][1]) < 0.003)) return;
    if (next !== envelope) set({ envelope: next });
  });
  return null;
}
