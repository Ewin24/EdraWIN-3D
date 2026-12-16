import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial, Uniform, type Plane } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';
import { EffectComposer, N8AO } from '@react-three/postprocessing';
import { Line } from '@react-three/drei';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';
import { composerNeeded, effectiveSteps, materialKind, outlinesActive } from './modes';
import { primitiveHeight, primitiveRadius } from '../generators/primitives';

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

/** Legend for the false-color classification (labels live under renderv1.fc.*). */
export const FALSE_COLOR_LEGEND: { key: string; color: string }[] = [
  { key: 'light', color: '#e8dc9a' },
  { key: 'core', color: '#2f4fd0' },
  { key: 'cast', color: '#8a2fb0' },
  { key: 'highlight', color: '#ffffff' },
  { key: 'reflected', color: '#2fb050' },
];

// Classifies each fragment against the first directional light (the key light).
// Shadow factor: three's own getShadow() with the same inputs lights_fragment_begin uses.
// ponytail: only light 0 is classified; other lights are ignored.
class FalseColorMaterial extends MeshStandardMaterial {
  constructor() {
    super();
    this.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        {
          vec3 fcL = vec3(0.0, 1.0, 0.0);
          float fcShadow = 1.0;
          #if NUM_DIR_LIGHTS > 0
          fcL = normalize(directionalLights[0].direction);
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow fcS = directionalLightShadows[0];
          fcShadow = receiveShadow ? getShadow(directionalShadowMap[0], fcS.shadowMapSize, fcS.shadowIntensity, fcS.shadowBias, fcS.shadowRadius, vDirectionalShadowCoord[0]) : 1.0;
          #endif
          #endif
          vec3 fcN = normalize(normal);
          float ndl = dot(fcN, fcL);
          float spec = pow(max(dot(reflect(-fcL, fcN), normalize(vViewPosition)), 0.0), 40.0);
          vec3 fcUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 c;
          if (ndl > 0.0 && fcShadow < 0.5) c = vec3(0.54, 0.18, 0.69);
          else if (ndl > 0.0) c = mix(vec3(0.91, 0.86, 0.60), vec3(1.0), step(0.6, spec));
          else if (dot(fcN, fcUp) < -0.2) c = vec3(0.18, 0.69, 0.31);
          else c = vec3(0.18, 0.31, 0.82);
          gl_FragColor.rgb = c;
        }`,
      );
    };
    this.customProgramCacheKey = () => 'falseColor';
  }
}

function FalseColorMaterialNode({ roughness, wireframe, clippingPlanes }: Pick<MaterialProps, 'roughness' | 'clippingPlanes'> & { wireframe: boolean }) {
  const material = useMemo(() => new FalseColorMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  return <primitive object={material} attach="material" roughness={roughness} wireframe={wireframe} clippingPlanes={clippingPlanes ?? null} />;
}

type MaterialProps = {
  color: string;
  roughness: number;
  /** Use per-vertex / per-instance colors (worlds, terrain) in colored modes. */
  vertexColors?: boolean;
  /** Local clipping planes (object cuts). */
  clippingPlanes?: Plane[];
};

function PosterizedMaterial({ color, roughness, steps, wireframe, clippingPlanes }: Omit<MaterialProps, 'vertexColors'> & { steps: number; wireframe: boolean }) {
  const material = useMemo(() => new PosterizedStandardMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.setSteps(steps);
  }, [material, steps]);
  return <primitive object={material} attach="material" color={color} roughness={roughness} wireframe={wireframe} clippingPlanes={clippingPlanes ?? null} />;
}

/** Material for any scene mesh (objects, terrain, ground), driven by scene.render. */
export function SceneMaterial({ color, roughness, vertexColors = false, clippingPlanes }: MaterialProps) {
  const clip = clippingPlanes ?? null;
  const render = useSceneStore((s) => s.scene.render);
  const kind = materialKind(render.mode, render.falseColor);
  const wf = render.wireframe;
  if (kind === 'falseColor') return <FalseColorMaterialNode wireframe={wf} roughness={roughness} clippingPlanes={clippingPlanes} />;
  if (kind === 'basic') return <meshBasicMaterial color="#ffffff" wireframe={wf} clippingPlanes={clip} />;
  if (kind === 'flat') return <meshStandardMaterial color={FLAT_GREY} wireframe={wf} roughness={roughness} clippingPlanes={clip} />;
  if (kind === 'posterized')
    return <PosterizedMaterial color="#ffffff" wireframe={wf} roughness={roughness} steps={effectiveSteps(render) ?? 4} clippingPlanes={clippingPlanes} />;
  return (
    <meshStandardMaterial
      color={vertexColors ? '#ffffff' : color}
      vertexColors={vertexColors}
      wireframe={wf}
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

type P3 = [number, number, number];
const LINE_COLOR = '#222222';
const circle = (r: number, y: number, n = 48): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * 2 * Math.PI), y, r * Math.sin((i / n) * 2 * Math.PI)]);

/** Local axes + section ellipses of one primitive, drawn in its own transform. */
function Construction({ obj }: { obj: SceneObject }) {
  const { position, rotation, scale } = obj.transform;
  const kind = String(obj.params.kind);
  const h = primitiveHeight(obj.params);
  const r = primitiveRadius(obj.params);
  const cy = h / 2;
  const rings: [number, number][] = []; // [radius, y]
  if (kind === 'sphere' || kind === 'hemisphere') {
    const base = kind === 'sphere' ? cy : 0;
    for (const f of [-0.6, -0.3, 0, 0.3, 0.6]) {
      if (base + f * r >= 0) rings.push([Math.sqrt(r * r * (1 - f * f)), base + f * r]);
    }
  } else if (kind === 'cylinder' || kind === 'capsule') {
    for (const f of [0.25, 0.5, 0.75]) rings.push([r, h * f]);
  } else if (kind === 'cone') {
    for (const f of [0.25, 0.5, 0.75]) rings.push([r * (1 - f), h * f]);
  } else if (kind === 'torus') rings.push([Number(obj.params.radius), cy]);
  const axis = Math.max(r, cy) * 1.3;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <Line points={[[-axis, cy, 0], [axis, cy, 0]]} color="#d33" lineWidth={1} />
      <Line points={[[0, cy - axis, 0], [0, cy + axis, 0]]} color="#3a3" lineWidth={1} />
      <Line points={[[0, cy, -axis], [0, cy, axis]]} color="#33d" lineWidth={1} />
      {rings.map(([rr, y], i) => (
        <Line key={i} points={circle(rr, y)} color={LINE_COLOR} lineWidth={1} />
      ))}
      {kind === 'sphere' && <Line points={circle(r, 0).map(([x, , z]): P3 => [x, cy + z, 0])} color={LINE_COLOR} lineWidth={1} />}
    </group>
  );
}

/** Post effects (AO, outlines) and construction lines. Mount once inside <Canvas>. */
export function RenderEffects() {
  const render = useSceneStore((s) => s.scene.render);
  const objects = useSceneStore((s) => s.scene.objects);
  const effect = useMemo(() => new EdgeEffect(), []);
  useEffect(() => () => effect.dispose(), [effect]);
  useEffect(() => {
    effect.setWidth(render.outlineWidth);
  }, [effect, render.outlineWidth]);
  return (
    <>
      {render.constructionLines &&
        objects.filter((o) => o.generator === 'primitive' && !o.hidden).map((o) => <Construction key={o.id} obj={o} />)}
      {composerNeeded(render) && (
        <EffectComposer>
          {render.ao ? <N8AO aoRadius={1} intensity={2} /> : <></>}
          {outlinesActive(render) ? <primitive object={effect} /> : <></>}
        </EffectComposer>
      )}
    </>
  );
}
