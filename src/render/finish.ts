import type { LookState } from '../control/look';
import { COPY, type Gpu, type Target } from './gl';

const BRIGHT = `
uniform sampler2D uTex;
void main() {
  vec3 c = texture(uTex, uv).rgb;
  o = vec4(c * smoothstep(0.45, 1.1, luma(c)), 1.0);
}`;
const GRADE = `
uniform sampler2D uTex, uGlow, uSoft;
uniform float uTime, uSoften, uDive;
vec3 tent(sampler2D t, vec2 p, float lod) {
  vec2 s = exp2(lod) / vec2(textureSize(t, 0)) * 0.5;
  return 0.25 * (textureLod(t, p + s, lod).rgb + textureLod(t, p - s, lod).rgb
               + textureLod(t, p + vec2(s.x, -s.y), lod).rgb + textureLod(t, p + vec2(-s.x, s.y), lod).rgb);
}
void main() {
  // Low-pass filter: the picture sinks under water, narrow and cold.
  vec2 at = uv + uDive * 0.008 * vec2(sin(uv.y * 14.0 + uTime * 1.3), cos(uv.x * 11.0 + uTime));
  vec3 c = texture(uTex, at).rgb;
  // Highs cut: soft and darker.
  c = mix(c, tent(uSoft, at, 2.5), uSoften * 0.9) * (1.0 - 0.35 * uSoften);
  vec3 g = vec3(0.0);
  for (int i = 1; i <= 4; i++) {
    g += tent(uGlow, uv, float(i));
  }
  c += g * 0.36;
  c = mix(c, vec3(0.22, 0.62, 1.0) * luma(c) * 1.9, uDive * 0.75);
  c = mix(vec3(luma(c)), c, 1.12);
  c = max(c, 0.0);
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.35); // soft shoulder instead of clipping
  c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), 0.25);
  vec2 v = uv - 0.5;
  c *= 1.0 - dot(v, v) * 0.75;
  c *= mix(1.0, smoothstep(1.0, 0.3, length(v * vec2(2.3, 1.5))), uDive);
  float n = fract(sin(dot(uv * 1000.0 + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * 0.022;
  o = vec4(clamp(c, 0.0, 0.96), 1.0);
}`;

/** Glow, contrast, saturation, vignette, grain and a brightness ceiling. */
export class Finish {
  private glow: Target;
  private soft: Target;
  constructor(private gpu: Gpu) {
    this.glow = gpu.target(480, 270, 'half', true);
    this.soft = gpu.target(480, 270, 'half', true);
  }
  render(scene: Target, target: Target, time: number, look: LookState): void {
    if (look.high > 0.01) {
      this.gpu.draw(COPY, this.soft, { uTex: scene });
      this.gpu.mipmap(this.soft);
    }
    this.gpu.draw(BRIGHT, this.glow, { uTex: scene });
    this.gpu.mipmap(this.glow);
    this.gpu.draw(GRADE, target, { uTex: scene, uGlow: this.glow, uSoft: this.soft, uTime: time, uSoften: look.high, uDive: Math.max(0, -look.filter) });
  }
}
