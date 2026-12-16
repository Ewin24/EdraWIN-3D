import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial, Uniform, type Plane } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';
import { EffectComposer } from '@react-three/postprocessing';
import { useSceneStore } from '../state/store';
import { effectiveSteps, materialKind, outlinesActive } from './modes';

const FLAT_GREY = '#bdbdbd';

class PosterizedStandardMaterial extends MeshStandardMaterial {
  private uSteps = new Uniform(4);
  constructor() {
    super();
    this.onBeforeCompile = (shader) => {
      shader.uniforms.uSteps = this.uSteps;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uSteps;\nvoid main() {')
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          float l = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor.rgb = vec3(clamp(floor(l * uSteps) / (uSteps - 1.0), 0.0, 1.0));`,
        );
    };
    this.customProgramCacheKey = () => 'posterized';
  }
  setSteps(n: number) {
    this.uSteps.value = n;
  }
}

type MaterialProps = {
  color: string;
  roughness: number;
  /** Use per-vertex / per-instance colors (worlds, terrain) in colored modes. */
  vertexColors?: boolean;
  /** Local clipping planes (object cuts). */
  clippingPlanes?: Plane[];
};

function PosterizedMaterial({ color, roughness, steps, clippingPlanes }: Omit<MaterialProps, 'vertexColors'> & { steps: number }) {
  const material = useMemo(() => new PosterizedStandardMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.setSteps(steps);
  }, [material, steps]);
  return <primitive object={material} attach="material" color={color} roughness={roughness} clippingPlanes={clippingPlanes ?? null} />;
}

/** Material for any scene mesh (objects, terrain, ground), driven by scene.render. */
export function SceneMaterial({ color, roughness, vertexColors = false, clippingPlanes }: MaterialProps) {
  const clip = clippingPlanes ?? null;
  const render = useSceneStore((s) => s.scene.render);
  const kind = materialKind(render.mode);
  if (kind === 'basic') return <meshBasicMaterial color="#ffffff" clippingPlanes={clip} />;
  if (kind === 'flat') return <meshStandardMaterial color={FLAT_GREY} roughness={roughness} clippingPlanes={clip} />;
  if (kind === 'posterized')
    return <PosterizedMaterial color="#ffffff" roughness={roughness} steps={effectiveSteps(render) ?? 4} clippingPlanes={clippingPlanes} />;
  return (
    <meshStandardMaterial
      color={vertexColors ? '#ffffff' : color}
      vertexColors={vertexColors}
      roughness={roughness}
      clippingPlanes={clip}
    />
  );
}

// Screen-space edges: Sobel on linear view depth, so silhouettes and strong creases get black lines.
class EdgeEffect extends Effect {
  constructor() {
    super(
      'EdgeEffect',
      /* glsl */ `
      uniform vec2 uTexel;
      uniform float uWidth;
      float d(vec2 uv) { return -getViewZ(readDepth(uv)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec2 o = uTexel * uWidth;
        float c = d(uv);
        float gx = d(uv + vec2(o.x, 0.0)) - d(uv - vec2(o.x, 0.0));
        float gy = d(uv + vec2(0.0, o.y)) - d(uv - vec2(0.0, o.y));
        // relative gradient so the threshold works at any distance
        float edge = smoothstep(0.02, 0.06, length(vec2(gx, gy)) / max(c, 1e-4));
        outputColor = vec4(mix(inputColor.rgb, vec3(0.0), edge), inputColor.a);
      }`,
      {
        attributes: EffectAttribute.DEPTH,
        uniforms: new Map<string, Uniform>([
          ['uTexel', new Uniform([1, 1])],
          ['uWidth', new Uniform(1)],
        ]),
      },
    );
  }
  setWidth(v: number) {
    this.uniforms.get('uWidth')!.value = v;
  }
  setSize(width: number, height: number) {
    this.uniforms.get('uTexel')!.value = [1 / width, 1 / height];
  }
}

/** Post effects (outlines). Mount once inside <Canvas>. */
export function RenderEffects() {
  const render = useSceneStore((s) => s.scene.render);
  const effect = useMemo(() => new EdgeEffect(), []);
  useEffect(() => () => effect.dispose(), [effect]);
  useEffect(() => {
    effect.setWidth(render.outlineWidth);
  }, [effect, render.outlineWidth]);
  if (!outlinesActive(render)) return null;
  return (
    <EffectComposer>
      <primitive object={effect} />
    </EffectComposer>
  );
}
