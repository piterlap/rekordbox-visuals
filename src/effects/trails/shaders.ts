import { ASPECT, NOISE } from '../common';

/** Copies of the DJ from earlier beats: the older, the larger and the softer. Leaves a fading smear. */
export const ECHOES = ASPECT + NOISE + `
uniform sampler2DArray uPast;
uniform sampler2D uTrail, uCenter;
uniform vec3 uHumanPalette[4];
uniform float uLayer[6];
uniform vec4 uRings; // seconds since the last four kicks
uniform float uDt, uTime, uLength, uBlur, uDrift, uBeatLength, uRhythm, uLow, uDrawn;
void main() {
  vec2 center = texture(uCenter, vec2(0.5)).xy;
  vec2 d = uv - center;
  // The smear moves outwards and up, like light on smoke.
  vec2 back = center + d * (1.0 - uDt * 0.22 * uDrift) - vec2(0.0, uDt * (0.03 * uDrift + 0.12 * uLow));
  vec2 px = (1.0 + 2.0 * uBlur) / vec2(textureSize(uTrail, 0));
  float soft = min(0.2, uDt * 6.0 * uBlur);
  vec3 old = (1.0 - soft) * texture(uTrail, back).rgb + soft * 0.25 * (texture(uTrail, back + px).rgb + texture(uTrail, back - px).rgb
           + texture(uTrail, back + vec2(px.x, -px.y)).rgb + texture(uTrail, back + vec2(-px.x, px.y)).rgb);
  old *= exp(-uDt / mix(0.12, 0.7, uLength));

  vec3 sum = vec3(0.0);
  float turn = hash(uv * 731.0) * 6.28318;
  for (int k = 5; k >= 0; k--) { // the oldest first, newer copies stand in front
    float n = float(k) + 1.0;
    // Copies fan out to both sides by turns.
    float side = (k % 2 == 0 ? 1.0 : -1.0) * ceil(n * 0.5) * 0.17 * uDrift;
    vec2 p = center + (d - vec2(side, 0.0)) / (1.0 + 0.07 * n * uDrift);
    float radius = (0.002 + 0.0115 * n * uBlur) * (1.0 - 0.6 * uDrawn); // lines vanish when blurred too much
    vec3 light = vec3(0.0);
    float body = 0.0;
    for (int i = 0; i < 9; i++) {
      float t = float(i) + 0.5;
      float a = t * 2.39996 + turn;
      vec4 s = texture(uPast, vec3(p + radius * sqrt(t / 9.0) * vec2(cos(a), sin(a)) / A, uLayer[k]));
      float inside = smoothstep(0.15, 0.7, s.a);
      // A photo becomes a glowing shape. A drawing keeps its lines and nothing in between.
      light += mix(vec3(0.1 + 0.75 * luma(s.rgb)) * inside, s.rgb * 0.45 + 0.45 * luma(s.rgb), uDrawn);
      body += mix(inside, min(1.0, luma(s.rgb) * 1.5), uDrawn);
    }
    light /= 9.0;
    body /= 9.0;
    // Every kick runs through the copies, from the newest to the oldest.
    float wave = 0.0;
    for (int j = 0; j < 4; j++) { float x = (uRings[j] / uBeatLength) * 6.0 - n; wave += exp(-x * x * 0.7) * exp(-uRings[j] * 1.5); }
    vec3 tint = n < 3.5 ? mix(uHumanPalette[2], uHumanPalette[1], (n - 1.0) / 2.5) : mix(uHumanPalette[1], uHumanPalette[0], (n - 3.5) / 3.5);
    float fade = pow(mix(0.4, 0.93, uLength), n - 1.0);
    sum = sum * (1.0 - 0.6 * body * fade) + tint * light * fade * (1.15 + 1.1 * wave * uRhythm);
  }
  o = vec4(min(max(old, sum), vec3(2.0)), 1.0);
}`;

export const SCENE = ASPECT + NOISE + `
uniform sampler2D uTrail, uCamera, uMotion, uCenter;
uniform vec3 uPalette[4];
uniform vec3 uHumanPalette[4];
uniform vec3 uLayers;
uniform vec4 uCut, uRings;
uniform float uTime, uBass, uMid, uHigh, uVisible, uSlam, uDrawn;
void main() {
  float solo = uLayers.y * (1.0 - max(uLayers.x, uLayers.z));
  float only = uLayers.x * (1.0 - max(uLayers.y, uLayers.z));
  float beat = uBass * uLayers.x;
  vec2 center = texture(uCenter, vec2(0.5)).xy;
  vec2 d = (uv - center) * A;

  // Space: wide, out-of-focus light behind everything.
  vec2 p = uv * A;
  float n = noise(p * 1.1 + vec2(uTime * 0.12, -uTime * 0.07)) * 0.65 + noise(p * 2.3 - vec2(uTime * 0.16, uTime * 0.1)) * 0.35;
  vec3 col = uLayers.z * mix(uPalette[0] * 0.35, mix(uPalette[1], uPalette[2], smoothstep(0.55, 0.85, n)), smoothstep(0.35, 0.85, n))
           * (0.22 + 0.3 * uMid + 0.3 * beat) * (1.0 - 0.75 * uCut.w);

  // Rhythm: soft frames open from the DJ on every kick.
  for (int i = 0; i < 4; i++) {
    float age = uRings[i];
    vec2 q = abs(d) / vec2(1.5, 1.0);
    float x = max(q.x, q.y) - 0.12 - age * 0.75;
    float width = 0.006 + age * 0.06;
    col += uLayers.x * exp(-x * x / (width * width)) * exp(-age * 2.4) * mix(uPalette[3], vec3(0.95), max(only, 0.3)) * mix(0.16, 0.8, only);
  }

  vec3 trail = texture(uTrail, uv).rgb;
  float peak = max(trail.r, max(trail.g, trail.b)) + 0.0001;
  float h = sqrt(peak) * 7.0;
  float line = (1.0 - smoothstep(0.0, 1.6, abs(fract(h) - 0.5) / (fwidth(h) + 0.0001))) * smoothstep(0.03, 0.12, peak);
  trail = mix(trail, trail * 0.12 + line * mix(trail / peak, vec3(1.0), 0.3) * 0.7, uCut.w);
  col = col * (1.0 - 0.7 * min(peak, 1.0) * uLayers.y) + trail * uLayers.y;

  // The DJ of this very moment stays sharp in front.
  float here = texture(uMotion, uv).w;
  vec3 cam = texture(uCamera, uv).rgb;
  float y = luma(cam);
  vec3 toned = mix(cam, mix(uHumanPalette[0] * 0.2, mix(uHumanPalette[2], vec3(1.0), 0.45), smoothstep(0.05, 0.85, y)) * (0.35 + y), 0.5) * 1.25;
  toned = mix(toned, uHumanPalette[0] * 0.2, uCut.y);
  float visible = mix(uVisible, max(uVisible, 0.9), solo);
  float show = uLayers.y * pow(visible, 0.6) * mix(0.12, 1.0, smoothstep(0.1, 0.7, here)) * (1.0 - 0.7 * uCut.x);
  vec3 lines = cam * mix(vec3(1.0), uHumanPalette[2], 0.25) * 1.2 * (1.0 - 0.8 * uCut.y);
  col = mix(mix(col, toned, show), col * (1.0 - 0.7 * min(1.0, y * 1.5) * show) + lines * sqrt(show), uDrawn); // the smears shine through a drawing
  col += uSlam * here * uHumanPalette[2] * 0.3;
  float seed = hash(floor(p * 70.0) + floor(uTime * 8.0) * 0.31);
  vec2 s = fract(p * 70.0) - 0.5;
  col += step(0.995, seed) * exp(-dot(s, s) * 24.0) * uHigh * uLayers.z * (1.0 - uCut.z) * uPalette[3] * 0.6;
  o = vec4(col, 1.0);
}`;
