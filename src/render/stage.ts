/** Build-up and drop, on top of any effect. */
export const STAGE = `
uniform sampler2D uTex, uCenter;
uniform float uTension, uDrop, uAge, uBeats, uTime;
void main() {
  vec2 A = vec2(16.0 / 9.0, 1.0);
  vec2 center = mix(vec2(0.5), texture(uCenter, vec2(0.5)).xy, 0.6);
  vec2 d = uv - center;
  float r = length(d * A);
  // Build-up: the picture is pulled in, trembles in rhythm and loses its colours.
  float pull = uTension * uTension;
  float tremble = pull * 0.006 * sin(uBeats * 6.28318 * (uTension > 0.75 ? 4.0 : 2.0));
  vec2 p = center + d * (1.0 - 0.22 * pull) + vec2(tremble, 0.0);
  // Drop: one wave leaves the DJ and bends everything on its way.
  float x = r - uAge * 1.5;
  float wave = exp(-x * x * 40.0) * uDrop;
  p -= d / (r + 0.05) * wave * 0.12;
  vec3 c = vec3(0.0);
  float blur = 0.05 * pull + 0.14 * uDrop * uDrop;
  for (int i = 0; i < 8; i++) c += texture(uTex, mix(p, center, blur * (float(i) + fract(sin(dot(uv, vec2(12.9, 78.2))) * 43758.5)) / 8.0)).rgb;
  c /= 8.0;
  c = mix(c, vec3(luma(c)), 0.6 * pull);
  c *= 1.0 - pull * 0.5 * smoothstep(0.25, 1.0, r);
  c *= 1.0 + 0.7 * uDrop + 1.6 * wave;
  o = vec4(c, 1.0);
}`;
