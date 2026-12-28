import { lazy, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import type { OrbitControls } from 'three-stdlib';
import { useSceneStore } from '../state/store';
import { SceneMaterial } from '../render-modes';
import { composerNeeded } from '../render-modes/modes';
import { SceneLazy } from './Lazy';
import { QualityMonitor } from './perf/QualityMonitor';
import { Lights } from '../lighting/Lights';
import { useUiStore } from '../ui/uiStore';
import { CameraRig } from './camera/CameraRig';
import { Objects } from './Objects';
import { capture } from './capture';
import { GuideCamera } from '../guide/GuideCamera';
import { GuideEnvelope } from '../guide/GuideEnvelope';
import { useGuideStore } from '../guide/guideStore';
import { usePhotoStore } from '../photo/photoStore';
import { EnvironmentLayer } from '../environment/EnvironmentLayer';

function CaptureRef() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as OrbitControls | null;
  useEffect(() => {
    Object.assign(capture, { gl, scene, camera, controls });
  }, [gl, scene, camera, controls]);
  return null;
}

function Ground() {
  const env = useSceneStore((s) => s.scene.environment);
  if (!env.ground) return null;
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
      <planeGeometry args={[200, 200]} />
      <SceneMaterial color={env.groundColor} roughness={env.groundRoughness} />
    </mesh>
  );
}

const RenderEffects = lazy(() => import('../render-modes/effects').then((m) => ({ default: m.RenderEffects })));

const KEYS = { w: 'translate', e: 'rotate', r: 'scale' } as const;

export function Viewport() {
  const background = useSceneStore((s) => s.scene.environment.background);
  const colorMode = useSceneStore((s) => s.scene.environment.backgroundMode === 'color');
  const effects = useSceneStore((s) => composerNeeded(s.scene.render) || s.scene.render.constructionLines);
  const dpr = useUiStore((s) => s.quality.dpr);
  const select = useSceneStore((s) => s.select);
  // Behind the start menu or the image guide, or while a model is prepared, nobody sees the scene. Drawing it nonstop there wastes battery, and
  // browsers that skip hidden canvases let the frames pile up until the page freezes.
  const menu = useGuideStore((s) => s.startOpen || s.loading);
  const photo = usePhotoStore((s) => s.active !== null);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if ((ev.target as HTMLElement | null)?.closest?.('input,textarea,select')) return;
      const mode = KEYS[ev.key.toLowerCase() as keyof typeof KEYS];
      if (mode) useUiStore.getState().set({ transformMode: mode });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <Canvas frameloop={menu || photo ? 'demand' : 'always'} shadows="variance" dpr={[1, dpr]} gl={{ preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }} onPointerMissed={() => select(null)}>
      {colorMode && <color attach="background" args={[background]} />}
      <CaptureRef />
      <CameraRig />
      <GuideCamera />
      <GuideEnvelope />
      <Lights />
      <EnvironmentLayer />
      <Ground />
      <Objects />
      <QualityMonitor />
      {effects && <SceneLazy><RenderEffects /></SceneLazy>}
    </Canvas>
  );
}
