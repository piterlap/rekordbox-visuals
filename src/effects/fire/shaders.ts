import { ASPECT, NOISE } from '../common';

/** Heat: x = background fire, y = the DJ's fire, z = drum jets. Everything rises, swirls and cools. */
export const HEAT = ASPECT + NOISE + `
uniform sampler2D uHeat, uMotion, uCamera;
uniform vec3 uLayers;
uniform vec4 uJets; // seconds since the last four kicks
uniform float uDt, uTime, uSense, uHeight, uCooling, uTurbulence, uBass, uMid, uEnergy, uLow, uBurst;
float edge(vec2 p) {
  vec2 px = 2.0 / vec2(textureSize(uCamera, 0));
  return smoothstep(0.05, 0.3, length(vec2(
    luma(texture(uCamera, p + vec2(px.x, 0)).rgb) - luma(texture(uCamera, p - vec2(px.x, 0)).rgb),
    luma(texture(uCamera, p + vec2(0, px.y)).rgb) - luma(texture(uCamera, p - vec2(0, px.y)).rgb))));
}
void main() {
  vec2 p = uv * A;
  vec3 here = texture(uHeat, uv).xyz;
  float hot = clamp(max(here.x, max(here.y, here.z)), 0.0, 1.2);
  float beat = uBass * uLayers.x;
  float rise = (0.16 + 0.5 * uHeight + 0.35 * beat) * (0.45 + 0.75 * hot);
  vec2 wind = curlNoise(p * 3.2 - vec2(0.0, uTime * 0.9)) * 0.16 + curlNoise(p * 8.5 - vec2(uTime * 0.2, uTime * 1.9)) * 0.09;
  vec2 v = vec2(0.0, rise) + wind * (0.25 + 1.5 * uTurbulence);
  vec2 back = uv - uDt * v / A;
  vec2 px = 1.0 / vec2(textureSize(uHeat, 0));
  float soft = min(0.08, uDt * 1.2);
  vec3 h = (1.0 - 4.0 * soft) * texture(uHeat, back).xyz + soft * (texture(uHeat, back + vec2(px.x, 0)).xyz + texture(uHeat, back - vec2(px.x, 0)).xyz
         + texture(uHeat, back + vec2(0, px.y)).xyz + texture(uHeat, back - vec2(0, px.y)).xyz);

  // Uneven cooling tears the flames into tongues. Without bass they shrink to a glow.
  float cool = mix(0.5, 3.2, uCooling) * mix(1.5, 0.7, uHeight) * (1.0 - 0.3 * beat) * (1.0 + 1.2 * uLow);
  float tear = noise(p * vec2(9.0, 5.0) - vec2(0.0, uTime * 2.4));
  h *= exp(-uDt * cool * (0.5 + 0.6 * tear));
  h = max(h - uDt * cool * (0.08 + 0.34 * tear), 0.0);

  // Space: a bed of embers along the floor.
  float bed = noise(vec2(p.x * 5.0 + uTime * 0.3, uTime * 1.1)) * 0.65 + noise(vec2(p.x * 14.0 - uTime * 0.4, uTime * 2.3)) * 0.35;
  h.x += uLayers.z * uDt * exp(-uv.y * uv.y * 420.0) * smoothstep(0.22, 0.75, bed) * (1.1 + 1.0 * uEnergy + 2.6 * beat + 0.6 * uMid) * (1.0 - 0.6 * uLow);

  // Human: fast hands catch fire, a still body only glows along its outline.
  vec4 m = texture(uMotion, uv);
  float speck = 0.45 + 0.9 * noise(p * 22.0 + uTime * 3.0);
  h.y += uLayers.y * uDt * speck * (m.z * uSense * (5.0 + 3.0 * beat) + edge(uv) * m.w * (0.9 + 1.2 * beat) + uBurst * m.w * 9.0);

  // Rhythm: a row of jets fires on every kick, the outer ones a moment later.
  float slot = abs(fract(uv.x * 7.0) - 0.5) / 7.0 * A.x;
  float far = abs(floor(uv.x * 7.0) - 3.0) * 0.035;
  float fire = 0.0;
  for (int i = 0; i < 4; i++) { float t = uJets[i] - far; fire += step(0.0, t) * exp(-t * 11.0); }
  h.z += uLayers.x * uDt * fire * exp(-slot * slot * 2600.0) * exp(-uv.y * uv.y * 60.0) * 15.0;

  o = vec4(min(h, vec3(1.6)), 1.0);
}`;

export const FLAMES = ASPECT + NOISE + `
uniform sampler2D uHeat, uMotion, uCamera;
uniform vec3 uPalette[4];
uniform vec3 uHumanPalette[4];
uniform vec3 uLayers;
uniform vec4 uCut; // low, mid, high cut and high-pass amount
uniform float uTime, uBass, uHigh, uVisible, uSparks, uSlam;
vec3 ramp(float h, vec3 a, vec3 b, vec3 c, vec3 d) {
  vec3 col = a * smoothstep(0.0, 0.22, h);
  col = mix(col, b, smoothstep(0.14, 0.45, h));
  col = mix(col, c, smoothstep(0.4, 0.8, h));
  return mix(col, d, smoothstep(0.85, 1.6, h) * 0.8);
}
float lines(float h) {
  float k = h * 7.0;
  return (1.0 - smoothstep(0.0, 1.6, abs(fract(k) - 0.5) / (fwidth(k) + 0.0001))) * smoothstep(0.04, 0.12, h);
}
void main() {
  float solo = uLayers.y * (1.0 - max(uLayers.x, uLayers.z));
  float only = uLayers.x * (1.0 - max(uLayers.y, uLayers.z)); // drums alone: nearly colourless
  // Hot air bends whatever is behind it.
  vec3 h = texture(uHeat, uv).xyz;
  // Fine tongues, too small for the simulation.
  vec2 t = uv * A * vec2(9.0, 4.5) + vec2((noise(uv * A * 4.0 - vec2(0.0, uTime)) - 0.5) * 2.0, -uTime * 3.2);
  h *= 0.45 + 1.1 * (0.6 * noise(t) + 0.4 * noise(t * 2.3 - vec2(3.0, uTime * 1.5)));
  float hot = max(h.x, h.y);
  vec2 q = uv + (vec2(noise(uv * A * 11.0 - vec2(0.0, uTime * 2.2)), noise(uv * A * 11.0 + vec2(7.0, -uTime * 2.2))) - 0.5) * 0.02 * min(hot + 0.25 * uCut.x, 1.0);

  // The DJ: lit by the flames, dark where there is no fire.
  vec4 m = texture(uMotion, q);
  vec3 cam = texture(uCamera, q).rgb;
  float y = luma(cam);
  vec3 lit = mix(cam, ramp(y * 1.15, uHumanPalette[0], uHumanPalette[1], uHumanPalette[2], uHumanPalette[3]), 0.7) * (0.45 + 0.9 * y + 0.35 * uBass * uLayers.x);
  lit = mix(lit, uHumanPalette[0] * 0.25, uCut.y);
  float visible = mix(uVisible, max(uVisible, 0.9), solo);
  vec3 col = lit * uLayers.y * pow(visible, 0.75) * mix(0.22, 1.3, m.w);

  vec3 back = ramp(h.x, uPalette[0], uPalette[1], uPalette[2], uPalette[3]);
  vec3 mine = ramp(h.y, uHumanPalette[0], uHumanPalette[1], uHumanPalette[2], uHumanPalette[3]);
  vec3 jets = ramp(h.z, uPalette[0], uPalette[1], uPalette[2], uPalette[3]);
  jets = mix(jets, vec3(luma(jets)) * 1.3, only * 0.85);
  vec3 flames = max(back * (1.0 - 0.65 * m.w * uLayers.y * sqrt(visible)), max(mine, jets)) * 0.85;
  // High-pass filter: only the outlines of the flames stay.
  vec3 thin = flames * 0.1 + (lines(h.x) * mix(uPalette[2], vec3(1.0), 0.3) + lines(h.y) * mix(uHumanPalette[2], vec3(1.0), 0.3) + lines(h.z)) * 0.7;
  flames = mix(flames, thin, uCut.w);
  col = col * (1.0 - 0.45 * smoothstep(0.3, 1.0, h.y)) + flames;

  // Sparks: three sheets of dots, rising at different speeds.
  float sparks = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 g = uv * A * (15.0 + 7.0 * k);
    g.y -= uTime * (6.0 + 3.0 * k);
    g.x += 0.6 * sin(g.y * 0.35 + uTime * 0.8 + k * 2.0);
    vec2 id = floor(g);
    float seed = hash(id + k * 17.0);
    vec2 f = fract(g) - 0.5 - (vec2(hash(id + 3.1), hash(id + 8.7)) - 0.5) * 0.6;
    sparks += step(1.0 - 0.09 * uSparks, seed) * exp(-dot(f * vec2(1.0, 0.55), f * vec2(1.0, 0.55)) * 260.0) * (0.5 + 0.5 * sin(uTime * 9.0 + seed * 90.0));
  }
  col += sparks * mix(uPalette[2], uPalette[3], 0.5) * (0.25 + 2.2 * uHigh) * (1.0 - uCut.z) * (1.0 - 0.75 * uv.y) * max(uLayers.z, 0.6 * uLayers.y) * 1.6;
  col += uSlam * uHumanPalette[2] * m.w * 0.25;
  o = vec4(col, 1.0);
}`;
