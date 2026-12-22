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
      float inv(vec2 uv) { return -1.0 / getViewZ(readDepth(uv)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec2 o = uTexel * uWidth;
        float c = inv(uv);
        float gx = inv(uv + vec2(o.x, 0.0)) + inv(uv - vec2(o.x, 0.0)) - 2.0 * c;
        float gy = inv(uv + vec2(0.0, o.y)) + inv(uv - vec2(0.0, o.y)) - 2.0 * c;
        // relative to the depth, so the threshold works at any distance
        float edge = smoothstep(0.0015, 0.006, length(vec2(gx, gy)) / max(c, 1e-6));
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
  const aoDisabled = useUiStore((s) => s.quality.aoDisabled);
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
          {render.ao && !aoDisabled ? <N8AO aoRadius={1} intensity={2} /> : <></>}
          {outlinesActive(render) ? <primitive object={effect} /> : <></>}
        </EffectComposer>
      )}
    </>
  );
}
