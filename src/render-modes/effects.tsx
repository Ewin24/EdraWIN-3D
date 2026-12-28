// Post effects and overlays (edges, AO, construction lines). Split from index.tsx so the heavy
// postprocessing code is lazy-loaded only when an effect is turned on.
import { useEffect, useMemo } from 'react';
import { Uniform } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';
import { EffectComposer, N8AO } from '@react-three/postprocessing';
import { Line } from '@react-three/drei';
import { useSceneStore } from '../state/store';
import type { SceneObject } from '../state/scene';
import { composerNeeded, outlinesActive } from './modes';
import { useUiStore } from '../ui/uiStore';
import { useGuideStore } from '../guide/guideStore';
import { parseProfile } from '../generators/shapes/lathe';
import { organicSection, type OrganicParams } from '../generators/shapes/organic';
import { primitiveHeight, primitiveRadius } from '../generators/primitives';

// Screen-space edges: second difference of inverse view depth. Inverse depth is linear across any plane,
// so ground and water stay clean at grazing angles while silhouettes and creases get black lines.
class EdgeEffect extends Effect {
  constructor() {
    super(
      'EdgeEffect',
      /* glsl */ `
      uniform vec2 uTexel;
      uniform float uWidth;
      uniform float uInk;
      float inv(vec2 uv) { return -1.0 / getViewZ(readDepth(uv)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec2 o = uTexel * uWidth;
        float c = inv(uv);
        float gx = inv(uv + vec2(o.x, 0.0)) + inv(uv - vec2(o.x, 0.0)) - 2.0 * c;
        float gy = inv(uv + vec2(0.0, o.y)) + inv(uv - vec2(0.0, o.y)) - 2.0 * c;
        // relative to the depth, so the threshold works at any distance
        float edge = smoothstep(0.0015, 0.006, length(vec2(gx, gy)) / max(c, 1e-6));
        outputColor = vec4(mix(inputColor.rgb, vec3(0.0), edge * uInk), inputColor.a);
      }`,
      {
        attributes: EffectAttribute.DEPTH,
        uniforms: new Map<string, Uniform>([
          ['uTexel', new Uniform([1, 1])],
          ['uWidth', new Uniform(1)],
          ['uInk', new Uniform(1)],
        ]),
      },
    );
  }
  setLine(width: number, ink: number) {
    this.uniforms.get('uWidth')!.value = width;
    this.uniforms.get('uInk')!.value = ink;
  }
  setSize(width: number, height: number) {
    this.uniforms.get('uTexel')!.value = [1 / width, 1 / height];
  }
}

type P3 = [number, number, number];
const LINE_COLOR = '#1450b8';
const AXIS_COLOR = '#d11f1f';
const CONSTRUCTED: SceneObject['generator'][] = ['primitive', 'lathe', 'organic'];
const circle = (r: number, y: number, n = 48): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * 2 * Math.PI), y, r * Math.sin((i / n) * 2 * Math.PI)]);

/** Ellipses worth drawing on a turned form: both ends and wherever it is widest or narrowest. */
const keyRings = (section: [r: number, y: number][]) =>
  section.filter(([r], i) => {
    const before = section[i - 1]?.[0] ?? r, after = section[i + 1]?.[0] ?? r;
    return r > 0.1 * Math.max(...section.map((p) => p[0])) && (i === 0 || i === section.length - 1 || (r - before) * (after - r) <= 0);
  });

/** Axis and section ellipses of one object, in its own transform. Seen through it, as if it were made of glass. */
function Construction({ obj }: { obj: SceneObject }) {
  const { position, rotation, scale } = obj.transform;
  const p = obj.params;
  const kind = obj.generator === 'primitive' ? String(p.kind) : obj.generator;
  const h = kind === 'lathe' ? Number(p.height) : primitiveHeight(p);
  const r = primitiveRadius(p);
  const cy = h / 2;
  let rings: [r: number, y: number][] = [];
  let axis: [from: number, to: number] = [-0.15 * h, 1.15 * h];
  if (kind === 'lathe') {
    const radii = parseProfile(p.profile);
    rings = keyRings(radii.map((v, i) => [v, (h * i) / Math.max(1, radii.length - 1)]));
  } else if (kind === 'organic') {
    const section = organicSection(p as unknown as OrganicParams);
    if (!section.length) return null;
    const top = section[section.length - 1][1];
    rings = keyRings(section);
    axis = [-0.15 * top, 1.3 * top];
  } else if (kind === 'sphere' || kind === 'hemisphere') rings = [[r, kind === 'sphere' ? cy : 0]];
  else if (kind === 'cylinder' || kind === 'capsule') rings = kind === 'cylinder' ? [[r, 0], [r, cy], [r, h]] : [[r, r], [r, h - r]];
  else if (kind === 'cone') rings = [[r, 0], [r / 2, cy]];
  else if (kind === 'torus') rings = [[Number(p.radius), cy]];
  const line = { lineWidth: 1.5, depthTest: false, raycast: () => null };
  const [w, d] = [Number(p.width) / 2, Number(p.depth) / 2];
  const floor = (y: number): P3[] => [[-w, y, -d], [w, y, -d], [w, y, d], [-w, y, d], [-w, y, -d]];
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {kind === 'cube' ? (
        <>
          {[0, h].map((y) => <Line key={y} points={floor(y)} color={LINE_COLOR} {...line} />)}
          {floor(0).slice(1).map(([x, , z]) => <Line key={`${x} ${z}`} points={[[x, 0, z], [x, h, z]]} color={LINE_COLOR} {...line} />)}
        </>
      ) : (
        <Line points={[[0, axis[0], 0], [0, axis[1], 0]]} color={AXIS_COLOR} {...line} />
      )}
      {rings.map(([rr, y], i) => <Line key={i} points={circle(rr, y)} color={LINE_COLOR} {...line} />)}
      {kind === 'sphere' && <Line points={circle(r, 0).map(([x, , z]): P3 => [x, cy + z, 0])} color={LINE_COLOR} {...line} />}
    </group>
  );
}

/** Post effects (AO, outlines) and construction lines. Mount once inside <Canvas>. */
export function RenderEffects() {
  const render = useSceneStore((s) => s.scene.render);
  const objects = useSceneStore((s) => s.scene.objects);
  const aoDisabled = useUiStore((s) => s.quality.aoDisabled);
  const sketch = useGuideStore((s) => s.active !== null && !s.active.peeking && s.active.steps[s.active.step] === 'skeleton'); // the red lines lead
  const effect = useMemo(() => new EdgeEffect(), []);
  useEffect(() => () => effect.dispose(), [effect]);
  useEffect(() => {
    effect.setLine(render.outlineWidth, sketch ? 0.25 : 1);
  }, [effect, render.outlineWidth, sketch]);
  return (
    <>
      {render.constructionLines &&
        objects.filter((o) => CONSTRUCTED.includes(o.generator) && !o.hidden).map((o) => <Construction key={o.id} obj={o} />)}
      {composerNeeded(render) && (
        <EffectComposer>
          {render.ao && !aoDisabled ? <N8AO aoRadius={1} intensity={2} /> : <></>}
          {outlinesActive(render) ? <primitive object={effect} /> : <></>}
        </EffectComposer>
      )}
    </>
  );
}
