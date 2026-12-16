import { MeshStandardMaterial, Uniform } from 'three';

// Screen-space cross-hatching: lit luminance switches on up to 4 line layers (45, 135, 0, 90 deg).
// Layer i is active when darkness * k > i (see hatchLayers in modes.ts). Charcoal adds grain and softer edges.
// ponytail: pattern is screen-space, so lines do not stick to the surface when the camera moves.
export class HatchingMaterial extends MeshStandardMaterial {
  private uDensity = new Uniform(4);
  private uWidth = new Uniform(0.4);
  private uCharcoal = new Uniform(0);
  constructor(charcoal: boolean) {
    super();
    this.uCharcoal.value = charcoal ? 1 : 0;
    this.onBeforeCompile = (shader) => {
      shader.uniforms.uDensity = this.uDensity;
      shader.uniforms.uWidth = this.uWidth;
      shader.uniforms.uCharcoal = this.uCharcoal;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          `uniform float uDensity;
uniform float uWidth;
uniform float uCharcoal;
float hatchLine(float angle, float period, float soft) {
  vec2 d = vec2(cos(angle), sin(angle));
  float f = fract(dot(gl_FragCoord.xy, d) / period);
  return 1.0 - smoothstep(uWidth * 0.5, uWidth * 0.5 + soft, abs(f - 0.5) * 2.0);
}
float hatchHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {`,
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          {
            float l = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            float grain = hatchHash(floor(gl_FragCoord.xy / 1.5)) - 0.5;
            float dark = clamp(1.0 - l + grain * 0.3 * uCharcoal, 0.0, 1.0);
            float k = 3.0 + uDensity / 4.0;
            float period = 32.0 / uDensity;
            float soft = mix(0.15, 0.6, uCharcoal);
            float ink = 0.0;
            float gate = mix(0.02, 0.35, uCharcoal);
            ink = max(ink, hatchLine(0.7854, period, soft) * smoothstep(0.0, gate, dark * k - 0.0));
            ink = max(ink, hatchLine(2.3562, period, soft) * smoothstep(0.0, gate, dark * k - 1.0));
            ink = max(ink, hatchLine(0.0, period, soft) * smoothstep(0.0, gate, dark * k - 2.0));
            ink = max(ink, hatchLine(1.5708, period, soft) * smoothstep(0.0, gate, dark * k - 3.0));
            ink *= mix(1.0, 0.65 + 0.35 * hatchHash(gl_FragCoord.xy), uCharcoal);
            vec3 paper = vec3(0.96, 0.95, 0.92);
            vec3 graphite = mix(vec3(0.23), vec3(0.1), uCharcoal);
            gl_FragColor.rgb = mix(paper, graphite, ink);
          }`,
        );
    };
    this.customProgramCacheKey = () => (charcoal ? 'charcoal' : 'hatching');
  }
  set(density: number, width: number) {
    this.uDensity.value = density;
    this.uWidth.value = width;
  }
}
