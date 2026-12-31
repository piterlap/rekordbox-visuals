import { ASPECT, NOISE } from '../common';

export const TILES = ASPECT + NOISE + `
uniform sampler2DArray uPast;
uniform vec3 uPalette[4];
uniform vec3 uHumanPalette[4];
uniform vec3 uLayers;
uniform vec4 uCut;
uniform float uLayer[16]; // which remembered picture every tile shows
uniform float uAge[16]; // 0 = now, 1 = the oldest shown
uniform float uDelay[16]; // seconds
uniform float uN, uActive, uTime, uBass, uMid, uHigh, uVisible, uFade, uGap, uPop;

float edges(vec2 p, float layer) {
  vec2 px = 1.4 / vec2(textureSize(uPast, 0).xy);
  return smoothstep(0.06, 0.35, length(vec2(
    luma(texture(uPast, vec3(p + vec2(px.x, 0), layer)).rgb) - luma(texture(uPast, vec3(p - vec2(px.x, 0), layer)).rgb),
    luma(texture(uPast, vec3(p + vec2(0, px.y), layer)).rgb) - luma(texture(uPast, vec3(p - vec2(0, px.y), layer)).rgb))));
}
vec3 person(vec2 p, int i, float solo, out float here) {
  float layer = uLayer[i], age = uAge[i];
  vec4 s = texture(uPast, vec3(p, layer));
  here = s.a;
  float y = luma(s.rgb);
  vec3 tint = mix(uHumanPalette[2], uHumanPalette[1], age);
  vec3 duo = mix(uHumanPalette[0] * 0.3, mix(tint, vec3(1.0), 0.3 * (1.0 - age)), smoothstep(0.04, 0.8, y)) * (0.4 + 1.1 * y);
  float natural = mix(uVisible, max(uVisible, 0.8), solo) * (1.0 - age * uFade);
  vec3 c = mix(duo, s.rgb * 1.15, natural);
  c = mix(c, uHumanPalette[0] * 0.2, uCut.y);
  float line = edges(p, layer);
  c = mix(c, c * 0.1, uCut.w) + line * mix(tint, vec3(1.0), 0.3) * (0.18 + 0.3 * uMid + 0.9 * max(uCut.w, uCut.y)) * mix(0.3, 1.0, here);
  return c * (1.0 - 0.65 * age * uFade);
}
vec3 tile(vec2 f, int i, float lit) {
  float solo = uLayers.y * (1.0 - max(uLayers.x, uLayers.z));
  float age = uAge[i], t = uTime - uDelay[i];
  float here;
  vec3 me = person(f, i, solo, here);
  // Space: slow bands of colour, delayed like the picture, so tiles echo even with nobody in them.
  vec2 p = f * A;
  float n = noise(p * 1.7 + vec2(t * 0.35, -t * 0.22)) * 0.6 + noise(p * 3.6 - vec2(t * 0.5, t * 0.3)) * 0.4;
  float band = smoothstep(0.3, 0.75, n);
  vec3 bg = mix(uPalette[0] * 0.5, mix(uPalette[1], uPalette[2], smoothstep(0.55, 0.85, n)), band) * (0.4 + 0.35 * uMid + 0.35 * lit) * (1.0 - 0.5 * age * uFade);
  if (uCut.w > 0.01) {
    float k = n * 9.0;
    float contour = 1.0 - smoothstep(0.0, 1.6, abs(fract(k) - 0.5) / (fwidth(k) + 0.0001));
    bg = mix(bg, bg * 0.12 + contour * uPalette[2] * 0.6, uCut.w);
  }
  float body = uLayers.y * mix(mix(0.45, 0.28, uLayers.z), 1.0, here);
  return mix(bg * uLayers.z, me, body);
}
void main() {
  float beat = uBass * uLayers.x;
  float only = uLayers.x * (1.0 - max(uLayers.y, uLayers.z));
  // Bass cut: tiles come loose and drift.
  vec2 at = uv;
  vec2 id = floor(at * uN);
  at += uCut.x * (vec2(hash(id + 1.3), hash(id + 5.9)) - 0.5) * 0.05 / uN * vec2(sin(uTime * 1.1 + id.x * 2.0), cos(uTime * 0.9 + id.y * 3.0)) * 2.0;
  id = clamp(floor(at * uN), vec2(0.0), vec2(uN - 1.0));
  float row = uN - 1.0 - id.y; // reading order, from the top left
  int i = int(row * uN + id.x + 0.5);
  float gap = uGap * 0.12 + 0.02 * uCut.x * uN;
  vec2 f = (at * uN - id - 0.5) * (1.0 + gap);
  float lit = 0.0;

  // The tile that gets the kick grows over its neighbours.
  vec2 a = vec2(mod(uActive, uN), uN - 1.0 - floor(uActive / uN + 0.001));
  float grow = uN > 1.5 ? 0.34 * beat : 0.0;
  vec2 g = (at * uN - a - 0.5) / (1.0 + grow) * (1.0 + gap);
  float shade = 1.0;
  if (max(abs(g.x), abs(g.y)) < 0.5) { f = g; i = int(uActive + 0.5); lit = beat; }
  else shade = 1.0 - 0.6 * beat * exp(-max(max(abs(g.x), abs(g.y)) - 0.5, 0.0) * 9.0) * step(1.5, uN);
  f /= 1.0 + 0.12 * uPop;

  vec3 col = vec3(0.0);
  float border = max(abs(f.x), abs(f.y));
  if (border < 0.5) {
    col = tile(f + 0.5, i, lit);
    if (uN < 1.5) { // one tile: the echoes trail behind the DJ
      for (int k = 1; k < 4; k++) {
        float here;
        vec3 ghost = person(f + 0.5, k, 0.0, here);
        col = max(col, ghost * uLayers.y * here * (0.75 - 0.17 * float(k)));
      }
    }
    // Rhythm: frames flash on the kick. Drums alone leave only them.
    vec2 e = (0.5 - abs(f)) * A / uN;
    float frame = smoothstep(0.004, 0.0015, min(e.x, e.y));
    float inner = smoothstep(0.0015, 0.0, abs(min(e.x, e.y) - 0.1 / uN * (0.4 + beat)) - 0.0008);
    vec3 ink = mix(mix(uPalette[3], vec3(1.0), 0.4), vec3(0.9), only);
    col += uLayers.x * ink * (frame * (0.12 + 0.75 * lit + 0.2 * only) + inner * (0.5 * lit + only * (0.25 + 0.5 * beat)));
  }
  col *= shade;
  float seed = hash(floor(uv * A * 80.0) + floor(uTime * 8.0) * 0.31);
  vec2 s = fract(uv * A * 80.0) - 0.5;
  col += step(0.994, seed) * exp(-dot(s, s) * 26.0) * uHigh * uLayers.z * (1.0 - uCut.z) * uPalette[3] * 0.7;
  o = vec4(col, 1.0);
}`;
