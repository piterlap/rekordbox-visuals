/** Lines of the figure: x = inside, y = around it. */
export const INK = `
uniform sampler2D uTex, uMotion;
uniform float uLines, uCutout;
float who(vec2 p) { return uCutout > 0.5 ? texture(uTex, p).a : smoothstep(0.15, 0.6, texture(uMotion, p).w); }
vec3 soft(vec2 p, vec2 r) {
  return (texture(uTex, p).rgb * 2.0 + texture(uTex, p + vec2(r.x, 0)).rgb + texture(uTex, p - vec2(r.x, 0)).rgb + texture(uTex, p + vec2(0, r.y)).rgb + texture(uTex, p - vec2(0, r.y)).rgb) / 6.0;
}
float tone(vec2 p, vec2 r) { return sqrt(luma(soft(p, r))); } // dark clothes get lines too
float inner(vec2 p, vec2 r) {
  float a = tone(p + vec2(-r.x, r.y), r), b = tone(p + vec2(0, r.y), r), c = tone(p + r, r);
  float d = tone(p - vec2(r.x, 0), r), e = tone(p + vec2(r.x, 0), r);
  float f = tone(p - r, r), g = tone(p - vec2(0, r.y), r), h = tone(p + vec2(r.x, -r.y), r);
  return smoothstep(0.22, 0.6, length(vec2(c + 2.0 * e + h - a - 2.0 * d - f, a + 2.0 * b + c - f - 2.0 * g - h)));
}
float outer(vec2 p, vec2 r) { // the line around the whole figure
  float lo = 1.0, hi = 0.0;
  for (int i = 0; i < 8; i++) {
    float t = float(i) * 0.785398, w = who(p + vec2(cos(t), sin(t)) * r);
    lo = min(lo, w); hi = max(hi, w);
  }
  return smoothstep(0.35, 0.85, hi - lo);
}
void main() {
  vec2 r = uLines * 1.7 / vec2(textureSize(uTex, 0));
  o = vec4(inner(uv, r), outer(uv, r * 1.8), 0.0, 1.0);
}`;

/** Redraws the DJ before any effect sees the camera. The order matches STYLE_NAMES in params.ts. */
export const STYLE = `
uniform sampler2D uTex, uMotion, uInk;
uniform float uStyle, uLines, uCutout, uTime;
float who(vec2 p) { return uCutout > 0.5 ? texture(uTex, p).a : smoothstep(0.15, 0.6, texture(uMotion, p).w); }
vec3 soft(vec2 p, vec2 r) {
  return (texture(uTex, p).rgb * 2.0 + texture(uTex, p + vec2(r.x, 0)).rgb + texture(uTex, p - vec2(r.x, 0)).rgb + texture(uTex, p + vec2(0, r.y)).rgb + texture(uTex, p - vec2(0, r.y)).rgb) / 6.0;
}
float tone(vec2 p, vec2 r) { return sqrt(luma(soft(p, r))); } // dark clothes get lines too
void main() {
  vec2 px = 1.0 / vec2(textureSize(uTex, 0));
  vec2 r = px * 1.7 * uLines;
  float me = who(uv);
  float room = uCutout > 0.5 ? me : mix(0.3, 1.0, me);
  vec3 wave = 0.5 + 0.5 * cos(6.28318 * (uv.y * 0.9 + 0.25 * sin(uv.x * 4.0 + uTime * 0.7) - uTime * 0.12 + vec3(0.0, 0.33, 0.67)));
  vec2 ink = texture(uInk, uv).xy;
  vec3 c;
  if (uStyle < 2.5) {
    float l = max(ink.x * room, ink.y);
    if (uStyle < 1.5) c = vec3(l);
    else {
      float halo = 0.0;
      for (int i = 0; i < 8; i++) { vec2 d = vec2(cos(float(i) * 0.785), sin(float(i) * 0.785)); halo += texture(uInk, uv + d * r * 3.0).y + 0.7 * texture(uInk, uv + d * r * 7.0).y + 0.4 * texture(uInk, uv + d * r * 12.0).y; }
      c = mix(wave * 1.2, vec3(1.0), l * 0.35) * l + wave * halo * 0.05;
    }
  } else if (uStyle < 3.5) { // flat figure, no face
    c = me * 0.65 * mix(wave, vec3(1.0), 0.15) * (0.75 + 0.25 * sin(uv.y * 90.0 - uTime * 3.0)) + ink.y * 0.6;
  } else if (uStyle < 4.5) { // heat camera
    float h = clamp(tone(uv, px * 7.0) * 1.15, 0.0, 1.0);
    c = room * mix(mix(vec3(0.05, 0.0, 0.35), vec3(0.75, 0.0, 0.6), smoothstep(0.1, 0.4, h)), mix(vec3(1.0, 0.35, 0.0), vec3(1.0, 1.0, 0.6), smoothstep(0.65, 0.95, h)), smoothstep(0.35, 0.7, h));
  } else if (uStyle < 5.5) { // poster: three flat colours and lines
    float h = floor(clamp(tone(uv, px * 4.0), 0.0, 0.99) * 4.0) / 3.0;
    c = room * mix(wave.brg * 0.25, mix(wave, vec3(1.0), 0.5), h) * (1.0 - 0.9 * ink.x);
  } else { // dots, bigger where it is brighter
    float n = 64.0 / sqrt(uLines);
    vec2 g = vec2(uv.x * 16.0 / 9.0, uv.y) * n, cell = floor(g) + 0.5;
    vec2 at = vec2(cell.x * 9.0 / 16.0, cell.y) / n;
    float size = 0.62 * tone(at, px * 3.0) * (uCutout > 0.5 ? who(at) : mix(0.3, 1.0, who(at)));
    c = mix(wave, vec3(1.0), 0.4) * smoothstep(size, size - 0.16, length(g - cell)) * step(0.08, size);
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
