import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial, ShaderChunk, Uniform, type Material, type Plane } from 'three';
import { useSceneStore } from '../state/store';
import { effectiveSteps, materialKind } from './modes';
import { HatchingMaterial } from './hatching';

const FLAT_GREY = '#bdbdbd';

/** Tones are told apart as the eye sees them, also when post effects ask for the picture in linear light and without tone mapping. */
class PosterizedStandardMaterial extends MeshStandardMaterial {
  private uSteps = new Uniform(4);
  constructor() {
    super();
    this.onBeforeCompile = (shader) => {
      shader.uniforms.uSteps = this.uSteps;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform float uSteps;
          #ifndef TONE_MAPPING
          ${ShaderChunk.tonemapping_pars_fragment}
          #endif
          void main() {`)
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          vec3 seen = sRGBTransferOETF(vec4(ACESFilmicToneMapping(outgoingLight), 1.0)).rgb;
          float l = dot(seen, vec3(0.2126, 0.7152, 0.0722));
          float tone = clamp(floor(l * uSteps) / (uSteps - 1.0), 0.0, 1.0);
          gl_FragColor = linearToOutputTexel(sRGBTransferEOTF(vec4(vec3(tone), gl_FragColor.a)));`,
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

/** White paper with a line where the painted tint changes: irises, brows, lips or a mane have no relief for the edge effect to find. */
const tintLines: Material['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <color_fragment>',
    /* glsl */ `
    // Green tells every tint apart. Levels: skin to anything painted, iris to pupil.
    vec2 off = abs(vColor.g - vec2(0.85, 0.1)) / max(fwidth(vColor.g), 1e-5);
    diffuseColor.rgb = vec3(smoothstep(0.5, 1.2, min(off.x, off.y)));`,
  );
};

type MaterialProps = {
  color: string;
  roughness: number;
  /** Use per-vertex / per-instance colors (worlds, terrain) in colored modes. */
  vertexColors?: boolean;
  /** Per-vertex colors that multiply `color` instead of replacing it. */
  tinted?: boolean;
  /** Local clipping planes (object cuts). */
  clippingPlanes?: Plane[];
};

function PosterizedMaterial({ color, roughness, steps, wireframe, clippingPlanes }: Omit<MaterialProps, 'vertexColors' | 'tinted'> & { steps: number; wireframe: boolean }) {
  const material = useMemo(() => new PosterizedStandardMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.setSteps(steps);
  }, [material, steps]);
  return <primitive object={material} attach="material" color={color} roughness={roughness} wireframe={wireframe} clippingPlanes={clippingPlanes ?? null} />;
}

function HatchMaterial({ charcoal, density, width, wireframe, roughness, clippingPlanes }: Pick<MaterialProps, 'roughness' | 'clippingPlanes'> & { charcoal: boolean; density: number; width: number; wireframe: boolean }) {
  const material = useMemo(() => new HatchingMaterial(charcoal), [charcoal]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => material.set(density, width), [material, density, width]);
  return <primitive object={material} attach="material" color="#ffffff" roughness={roughness} wireframe={wireframe} clippingPlanes={clippingPlanes ?? null} />;
}

/** Material for any scene mesh (objects, terrain, ground), driven by scene.render. */
export function SceneMaterial({ color, roughness, vertexColors = false, tinted = false, clippingPlanes }: MaterialProps) {
  const clip = clippingPlanes ?? null;
  const render = useSceneStore((s) => s.scene.render);
  const kind = materialKind(render.mode, render.falseColor);
  const wf = render.wireframe;
  if (kind === 'falseColor') return <FalseColorMaterialNode wireframe={wf} roughness={roughness} clippingPlanes={clippingPlanes} />;
  if (kind === 'hatching' || kind === 'charcoal')
    return (
      <HatchMaterial charcoal={kind === 'charcoal'} density={render.hatchDensity ?? 4} width={render.hatchWidth ?? 0.4} wireframe={wf} roughness={roughness} clippingPlanes={clippingPlanes} />
    );
  if (kind === 'basic' && tinted) return <meshBasicMaterial key="tint-lines" vertexColors onBeforeCompile={tintLines} wireframe={wf} clippingPlanes={clip} />;
  if (kind === 'basic') return <meshBasicMaterial color="#ffffff" wireframe={wf} clippingPlanes={clip} />;
  // Distinct keys: reusing one material across modes would keep a shader compiled without vertex colors.
  if (kind === 'flat') return <meshStandardMaterial key="flat" color={FLAT_GREY} wireframe={wf} roughness={roughness} clippingPlanes={clip} />;
  if (kind === 'posterized')
    return <PosterizedMaterial color="#ffffff" wireframe={wf} roughness={roughness} steps={effectiveSteps(render) ?? 4} clippingPlanes={clippingPlanes} />;
  return (
    <meshStandardMaterial
      key={tinted ? 'tinted' : 'pbr'}
      color={vertexColors ? '#ffffff' : color}
      vertexColors={vertexColors || tinted}
      wireframe={wf}
      roughness={roughness}
      clippingPlanes={clip}
    />
  );
}

