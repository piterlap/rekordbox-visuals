import { ASPECT, NOISE } from '../common';

/** Living deities on trees: faces of flowing light among moving leaves, on black. */
export const GODS = ASPECT + NOISE + `
uniform sampler2D uMotion, uCamera;
uniform vec4 uFace0, uFace1, uFace2, uFace3, uFace4; // xy = place, z = half height, w = seed; z = 0: none
uniform vec3 uLayers;
uniform vec4 uCut, uRings;
uniform vec2 uLook; // where the faces look, relative to the middle of the screen
uniform float uTime, uFlow, uTrip, uLeaves, uWind, uPalette, uVisible, uBass, uMid, uHigh, uMouth, uSlam;

vec3 pal(float t) {
  vec3 shift = uPalette < 0.5 ? vec3(0.92, 0.42, 0.12) : uPalette < 1.5 ? vec3(0.1, 0.0, 0.42) : vec3(0.72, 0.38, 0.0);
  vec3 speed = uPalette < 0.5 ? vec3(1.0) : uPalette < 1.5 ? vec3(0.5, 0.35, 0.5) : vec3(1.0, 1.0, 0.5);
  vec3 c = 0.5 + 0.5 * cos(6.28318 * (speed * t + shift));
  if (uPalette > 0.5 && uPalette < 1.5) c *= vec3(0.95, 1.0, 0.4);
  return c * c;
}
float line(float d, float w) { return smoothstep(w, w * 0.35, abs(d)); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
// Below zero inside an almond of half width w and half height h.
float almond(vec2 p, float w, float h) { float x = p.x / w; return max(abs(p.y) - h * (1.0 - x * x), abs(p.x) - w) ; }

vec3 eyeball(vec2 p, vec2 look, float size, float seed, float power) {
  vec2 q = p - look * size * 0.55;
  float r = length(q) / size, a = atan(q.y, q.x);
  float rays = 0.6 + 0.4 * sin(a * 18.0 + sin(r * 9.0 - uFlow * 3.0) * 1.5);
  vec3 c = mix(vec3(1.0, 0.97, 0.85), pal(seed + 0.55) + 0.25, smoothstep(1.25, 0.85, r)) * 0.9;
  vec3 iris = pal(seed + r * 0.9 - uFlow * 0.25) * rays * 1.6 + 0.12;
  c = mix(c, iris, smoothstep(0.98, 0.9, r));
  c *= 1.0 - 0.85 * line(r - 0.95, 0.09);
  float pupil = 0.34 + 0.16 * uBass * uLayers.x;
  c *= smoothstep(pupil - 0.05, pupil + 0.05, r);
  vec2 g = q - vec2(-0.3, 0.35) * size;
  return (c + smoothstep(0.22 * size, 0.1 * size, length(g)) * 0.9) * power;
}

/** rgb = light, a = how much it covers what is behind. */
vec4 face(vec2 uvp, vec4 f, out float aura) {
  vec2 p = (uvp - f.xy) * A / f.z;
  aura = length(p);
  if (f.z <= 0.0 || aura > 2.1) return vec4(0.0);
  float s = f.w, t = uFlow + s * 7.0;
  // It breathes, and the whole head sways like a plant.
  p.x += 0.05 * sin(uTime * 0.7 + s * 5.0) * (p.y + 1.0) * 0.5;
  p /= 1.0 + 0.025 * sin(uTime * 1.1 + s * 3.0) + 0.05 * uBass * uLayers.x + 0.1 * uSlam;
  p += uTrip * 0.022 * vec2(sin(p.y * 7.0 + t * 1.7), cos(p.x * 6.0 - t * 1.3));
  p.y += uCut.x * 0.05 * sin(uTime * 2.0 + s);
  vec2 q = vec2(abs(p.x), p.y);
  float px = fwidth(p.y) * 1.2;

  // Head: broad at the brow, narrow at the chin.
  float wide = 0.74 - 0.2 * smoothstep(0.1, -1.0, p.y) + 0.03 * sin(p.y * 9.0 + s * 9.0);
  float head = (length(vec2(p.x / wide, (p.y + 0.02) / 0.98)) - 1.0) * 0.72;

  float blink = smoothstep(0.0, 0.06, abs(fract(uTime * 0.13 + s * 0.71) - 0.5));
  float open = mix(0.08, 1.0, blink) * (0.85 + 0.35 * uHigh);
  vec2 e = q - vec2(0.31, 0.16 + 0.04 * sin(s * 20.0));
  e = mat2(0.97, -0.24, 0.24, 0.97) * e;
  float eye = almond(e, 0.225, 0.125 * open);
  vec2 e3 = vec2(p.y - 0.56, p.x);
  float third = almond(e3, 0.17, 0.095 * mix(1.0, 0.4, step(0.66, fract(s * 3.7))));
  float gape = 0.05 + 0.2 * uMouth;
  vec2 m = p - vec2(0.0, -0.5 - 0.05 * uMouth);
  m.y -= 0.35 * m.x * m.x * (0.6 + sin(s * 11.0));
  float mouth = almond(m, 0.33 - 0.05 * uMouth, gape);
  float nose = max(abs(q.x - 0.035 - 0.1 * smoothstep(0.12, -0.17, p.y)) - 0.004, abs(p.y - 0.06) - 0.24);
  float nostril = length(q - vec2(0.075, -0.17)) - 0.028;

  // Skin: bands of light that flow around the eyes, nose and mouth.
  float form = smin(smin(eye, mouth, 0.16), smin(third, nose + 0.03, 0.14), 0.16);
  float warp = noise(q * 3.0 + vec2(0.0, t * 0.3)) * 0.12 * uTrip;
  float k = (form + warp) * (11.0 + 3.0 * sin(s * 13.0)) - t * 0.55;
  float band = abs(fract(k) - 0.5) * 2.0;
  float dots = smoothstep(0.55, 0.2, length(vec2(fract(atan(q.x, p.y - 0.1) * 13.0) - 0.5, (band - 0.5) * 1.3)));
  float bulge = sqrt(max(0.0, 1.0 - pow(length(vec2(p.x / wide, p.y / 0.98)), 2.0)));
  vec3 skin = pal(form * 1.6 + s + t * 0.05) * (smoothstep(0.35, 0.75, band) * 0.95 + 0.12)
            + pal(form * 1.6 + s + 0.4) * dots * 0.55;
  skin *= 0.3 + 0.85 * bulge;
  skin *= smoothstep(0.0, 0.05, eye) * 0.75 + 0.25;
  skin = mix(skin, skin * 0.25 + pal(s + 0.2) * line(fract(k) - 0.5, 0.12) * 0.9, max(uCut.y, uCut.w)); // only outlines remain

  vec3 c = skin;
  // Brows, lids, nose.
  float brow = q.y - (0.37 + 0.13 * sin(q.x * 5.2 + 0.2) - 0.12 * uMouth * q.x);
  float brows = line(brow, 0.045 * smoothstep(0.68, 0.2, q.x)) * step(0.06, q.x) * step(q.x, 0.66);
  c = mix(c, pal(s + 0.12 + q.x * 0.5) + 0.35, brows);
  c = mix(c, pal(s + 0.62) * 0.9 + 0.3, smoothstep(px, -px, nose) * 0.9);
  c = mix(c, vec3(0.0), smoothstep(px, -px, nostril));
  c = mix(c, pal(s + 0.3) + 0.4, line(eye - 0.022, 0.022));
  // Cheek spirals.
  vec2 w = q - vec2(0.45, -0.22);
  float spiral = fract(log(length(w) + 0.01) * 1.3 + atan(w.y, w.x) / 6.28318 - t * 0.12);
  c = mix(c, pal(s + 0.8 + length(w) * 2.0) + 0.2, line(spiral - 0.5, 0.2) * smoothstep(0.17, 0.12, length(w)));
  vec2 look = clamp((uLook - (f.xy - 0.5)) * 1.3, -1.0, 1.0) * vec2(1.0, 0.5);
  vec2 ep = p - vec2(sign(p.x) * 0.31, 0.16 + 0.04 * sin(s * 20.0));
  float power = 1.0 + 0.5 * uBass * uLayers.x;
  c = mix(c, eyeball(ep, look, 0.115, s, power), smoothstep(px, -px, eye));
  c = mix(c, pal(s + 0.9) + 0.4, line(third - 0.02, 0.02));
  c = mix(c, eyeball(vec2(p.x, p.y - 0.56), look * 0.7, 0.085, s + 0.4, power * 1.15), smoothstep(px, -px, third));
  // Mouth: lips, teeth, light from the throat.
  float lip = mouth - 0.035;
  c = mix(c, pal(s + 0.02 + m.x * 0.6) + 0.18, smoothstep(0.03, 0.01, abs(lip)));
  vec3 throat = pal(s - length(m * vec2(1.0, 2.0)) * 2.2 + t * 0.6) * (0.15 + 1.1 * uMouth) * smoothstep(0.35, 0.0, length(m));
  float teeth = smoothstep(gape * 0.45, gape * 0.65, abs(m.y) / max(1.0 - pow(m.x / 0.33, 2.0), 0.05)) * smoothstep(0.05, 0.16, abs(fract(m.x * 11.0) - 0.5) );
  c = mix(c, mix(throat, vec3(0.95, 0.92, 0.75), teeth * step(0.25, uMouth) * 0.8), smoothstep(px, -px, mouth));
  float inside = smoothstep(px, -px, head);

  // Crown of petals behind the head, opening with the drums.
  float r = length(p - vec2(0.0, 0.08)), a = atan(p.x, p.y - 0.08);
  float side = smoothstep(2.75, 1.9, abs(a));
  vec3 crown = vec3(0.0);
  float cover = 0.0;
  float beat = uBass * uLayers.x;
  for (int i = 2; i >= 0; i--) {
    float n = 9.0 + floor(fract(s * 5.3) * 3.0) * 2.0;
    float fi = float(i);
    float reach = (1.0 + 0.17 * fi) * (1.0 + 0.09 * beat + 0.03 * sin(uTime * 0.9 + fi + s * 4.0));
    float u = a * n / 6.28318 + fi * 0.5;
    float slot = abs(fract(u) - 0.5) * 2.0;
    float edge = 0.68 + reach * 0.52 * pow(max(1.0 - slot * slot, 0.0), 0.75) * side + 0.04;
    float d = r - edge;
    float within = smoothstep(0.02, -0.01, d);
    float ribs = abs(fract(d * 7.0 + t * 0.4) - 0.5) * 2.0;
    vec3 petal = pal(s + 0.25 * fi + d * 0.9 + t * 0.06) * (0.18 + 0.8 * smoothstep(0.4, 0.8, ribs)) * (0.75 - 0.15 * fi);
    petal += (pal(s + 0.25 * fi + 0.45) + 0.3) * line(d + 0.02, 0.022) + vec3(1.0, 0.95, 0.8) * smoothstep(0.045, 0.02, length(vec2(slot * 0.3, d + 0.1))) ;
    crown = mix(crown, petal * mix(0.75, 1.25, beat), within);
    cover = max(cover, within);
  }
  crown = mix(crown, crown * 0.3 + pal(s + 0.2) * line(fract(r * 6.0 - t * 0.4) - 0.5, 0.1), uCut.w) * mix(0.55, 1.0, max(uLayers.x, uLayers.y));
  c = mix(crown, c, inside);
  c += (pal(s + 0.15) + 0.3) * line(head, 0.022);
  return vec4(c, max(inside, cover));
}

/** One leaf, lying along x. Returns light 0..1; edge glows. */
float leaf(vec2 p, float slim, out float vein) {
  float x = clamp(p.x, -1.0, 1.0);
  float w = slim * (1.0 - x * x) * (1.0 - 0.35 * x);
  float d = abs(p.y) - w;
  float body = smoothstep(0.03, -0.03, d) * step(abs(p.x), 1.0);
  float ribs = abs(fract((p.x - abs(p.y) * 0.9) * 4.5) - 0.5);
  vein = max(smoothstep(0.05, 0.015, abs(p.y)), smoothstep(0.1, 0.03, ribs) * 0.6) * body;
  return body * (0.35 + 0.65 * smoothstep(-0.12, 0.0, d));
}

void main() {
  vec2 motion = texture(uMotion, uv).xy * texture(uMotion, uv).z;
  vec4 fs[5] = vec4[5](uFace0, uFace1, uFace2, uFace3, uFace4);
  vec4 front = vec4(0.0);
  float near = 9.0;
  for (int i = 0; i < 5; i++) {
    if (fs[i].z <= 0.0) continue;
    float aura;
    vec4 f = face(uv, fs[i], aura);
    front = mix(front, vec4(f.rgb, 1.0), f.a);
    near = min(near, aura);
  }

  // Leaves in three depths. Light runs through them outwards from the faces.
  vec3 back = vec3(0.0);
  float pulse = 0.0;
  for (int i = 0; i < 4; i++) { float x = near - 0.6 - uRings[i] * 2.6; pulse += exp(-x * x * 7.0) * exp(-uRings[i] * 1.6); }
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = uv * A * (9.0 - 2.4 * fi) + vec2(fi * 3.7, fi * 1.9);
    g.x += 0.5 * mod(floor(g.y), 2.0);
    vec2 id = floor(g);
    float seed = hash(id + fi * 31.0), seed2 = hash(id + 71.0 + fi);
    if (seed > uLeaves * 0.95) continue;
    vec2 q = fract(g) - 0.5;
    float gust = noise(id * 0.22 + vec2(uTime * (0.5 + 1.3 * uWind), fi * 3.0)) - 0.5;
    float flutter = sin(uTime * (2.0 + 5.0 * uWind) + seed * 40.0);
    float turn = seed2 * 6.28318 + (gust * 2.6 + flutter * 0.22) * (0.2 + 1.3 * uWind) + 0.5 * uBass * uLayers.x * (seed - 0.4) + (motion.x + motion.y) * 0.9;
    q -= vec2(gust, abs(gust) * 0.5) * 0.12 * uWind;
    q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q / (0.4 + 0.12 * seed2);
    float vein;
    float body = leaf(q, 0.36 + 0.12 * seed, vein);
    // Turning towards the viewer and away again.
    float facing = 0.45 + 0.55 * sin(uTime * (0.6 + uWind) + seed * 20.0 + gust * 5.0);
    float glow = noise(id * 0.35 - vec2(uTime * 0.25, uTime * 0.12));
    vec3 tint = mix(vec3(0.05, 0.5, 0.16), pal(seed * 0.35 + near * 0.35 - uFlow * 0.12), 0.35 + 0.5 * uTrip);
    vec3 col = 3.2 * tint * (body * (0.2 + 0.75 * facing * glow + 0.35 * uMid) + vein * (0.25 + 0.5 * uHigh * (1.0 - uCut.z)) + body * pulse * 0.9);
    col = mix(col, tint * vein * 1.3, uCut.w);
    back = mix(back, col * (0.55 + 0.25 * fi), body * 0.95);
  }
  back *= uLayers.z * mix(1.0, 0.45, uLayers.y * smoothstep(2.2, 1.0, near));
  back *= mix(vec3(1.0), vec3(0.35, 0.6, 1.0), uCut.x * 0.6);

  // Drums alone: rings that open around the empty places.
  float only = uLayers.x * (1.0 - max(uLayers.y, uLayers.z));
  back += only * pulse * vec3(0.85) * smoothstep(0.35, 0.0, abs(fract(near * 6.0) - 0.5));

  // The DJ may shimmer between the leaves.
  float here = texture(uMotion, uv).w;
  float y = luma(texture(uCamera, uv).rgb);
  back = mix(back, pal(y * 1.3 + uFlow * 0.1) * (0.2 + 1.3 * y), here * uVisible * uLayers.y);

  float solid = front.a * uLayers.y;
  o = vec4(mix(back, front.rgb * 1.05, solid), 1.0);
}`;
