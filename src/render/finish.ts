import type { Gpu, Target } from './gl';

const BRIGHT = `
uniform sampler2D uTex;
void main() {
  vec3 c = texture(uTex, uv).rgb;
  o = vec4(c * smoothstep(0.45, 1.1, luma(c)), 1.0);
}`;
const GRADE = `
uniform sampler2D uTex, uGlow;
uniform float uTime;
void main() {
  vec3 c = texture(uTex, uv).rgb;
  vec3 g = vec3(0.0);
  for (int i = 1; i <= 4; i++) {
    vec2 s = exp2(float(i)) / vec2(textureSize(uGlow, 0));
    g += textureLod(uGlow, uv + s * vec2(0.5, 0.5), float(i)).rgb + textureLod(uGlow, uv + s * vec2(-0.5, 0.5), float(i)).rgb
       + textureLod(uGlow, uv + s * vec2(0.5, -0.5), float(i)).rgb + textureLod(uGlow, uv - s * vec2(0.5, 0.5), float(i)).rgb;
  }
  c += g * 0.09;
  c = mix(vec3(luma(c)), c, 1.12);
  c = max(c, 0.0);
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.35); // soft shoulder instead of clipping
  c = mix(c, c * c * (3.0 - 2.0 * min(c, 1.0)), 0.25);
  vec2 v = uv - 0.5;
  c *= 1.0 - dot(v, v) * 0.75;
  float n = fract(sin(dot(uv * 1000.0 + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * 0.022;
  o = vec4(clamp(c, 0.0, 0.96), 1.0);
}`;

/** Glow, contrast, saturation, vignette, grain and a brightness ceiling. */
export class Finish {
  private glow: Target;
  constructor(private gpu: Gpu) { this.glow = gpu.target(480, 270, 'half', true); }
  render(scene: Target, target: Target, time: number): void {
    this.gpu.draw(BRIGHT, this.glow, { uTex: scene });
    this.gpu.mipmap(this.glow);
    this.gpu.draw(GRADE, target, { uTex: scene, uGlow: this.glow, uTime: time });
  }
}
