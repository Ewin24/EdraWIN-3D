// Contract stub: T5 replaces the internals, keeping these exports.
import { useSceneStore } from '../state/store';

/** Material for any scene mesh (objects, terrain, ground), driven by scene.render. */
export function SceneMaterial({ color, roughness }: { color: string; roughness: number }) {
  useSceneStore((s) => s.scene.render.mode);
  return <meshStandardMaterial color={color} roughness={roughness} />;
}

/** Post effects (outlines). Mount once inside <Canvas>. */
export function RenderEffects() {
  return null;
}
