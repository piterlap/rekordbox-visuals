// Velocity unit: screen heights per second. All positions are uv (0..1).
const ASPECT = 'const vec2 A = vec2(16.0 / 9.0, 1.0);\n';
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // smooth enough for its slope to have no seams
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 curlNoise(vec2 p) {
  const float e = 0.15;
  return vec2(noise(p + vec2(0, e)) - noise(p - vec2(0, e)), noise(p - vec2(e, 0)) - noise(p + vec2(e, 0))) / (2.0 * e);
}
`;

export const FORCES = ASPECT + NOISE + `
uniform sampler2D uVel, uMotion, uCenter;
uniform float uDt, uTime, uStrength, uViscosity, uBass, uMid, uHigh, uSwirl, uSpace, uRhythm, uLow, uSlam;
void main() {
  vec2 back = uv - uDt * texture(uVel, uv).xy / A;
  vec2 v = texture(uVel, back).xy;
  vec2 px = 1.0 / vec2(textureSize(uVel, 0));
  vec2 around = 0.25 * (texture(uVel, back + vec2(px.x, 0)).xy + texture(uVel, back - vec2(px.x, 0)).xy
                      + texture(uVel, back + vec2(0, px.y)).xy + texture(uVel, back - vec2(0, px.y)).xy);
  v = mix(v, around, uViscosity * 0.85);
  v *= exp(-uDt * (0.25 + 3.0 * uViscosity));

  vec4 m = texture(uMotion, uv);
  v = mix(v, m.xy * 1.3 * uStrength, min(1.0, m.z * uStrength) * (1.0 - exp(-uDt * 14.0)));

  // Slow currents keep the picture alive when nobody moves.
  vec2 p = uv * A;
  v += uSpace * uDt * curlNoise(p * 1.6 + vec2(uTime * 0.05, -uTime * 0.03)) * (0.25 + 0.7 * uMid);
  v += uSpace * uDt * curlNoise(p * 8.0 - uTime * 0.4) * uHigh * (0.15 + 0.8 * uSwirl);

  // Bass pushes outwards from the DJ.
  vec2 d = (uv - texture(uCenter, vec2(0.5)).xy) * A;
  float r = length(d);
  v += uRhythm * uDt * uBass * uBass * 9.0 * d / (r + 0.08) * exp(-r * r * 7.0);

  // Bass cut: weight is gone, everything floats up. Bass back: it drops and gathers.
  v.y += uDt * uLow * (0.5 + 2.5 * m.w);
  v -= uDt * uSlam * (d * 9.0 * exp(-r * r * 3.0) + vec2(0.0, 5.0) * exp(-r * r * 4.0));

  vec2 wall = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - uv);
  o = vec4(clamp(v, -4.0, 4.0) * wall.x * wall.y, 0.0, 1.0);
}`;

export const CURL = `
uniform sampler2D uVel;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uVel, 0));
  float c = texture(uVel, uv + vec2(px.x, 0)).y - texture(uVel, uv - vec2(px.x, 0)).y
          - texture(uVel, uv + vec2(0, px.y)).x + texture(uVel, uv - vec2(0, px.y)).x;
  o = vec4(c * 0.5, 0.0, 0.0, 1.0);
}`;

export const VORTICITY = `
uniform sampler2D uVel, uCurl;
uniform float uDt, uAmount;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uCurl, 0));
  float l = abs(texture(uCurl, uv - vec2(px.x, 0)).x), r = abs(texture(uCurl, uv + vec2(px.x, 0)).x);
  float d = abs(texture(uCurl, uv - vec2(0, px.y)).x), u = abs(texture(uCurl, uv + vec2(0, px.y)).x);
  vec2 g = vec2(r - l, u - d);
  g /= length(g) + 0.0001;
  o = vec4(texture(uVel, uv).xy + vec2(g.y, -g.x) * texture(uCurl, uv).x * uAmount * uDt, 0.0, 1.0);
}`;

export const DIVERGENCE = `
uniform sampler2D uVel;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uVel, 0));
  o = vec4(0.5 * (texture(uVel, uv + vec2(px.x, 0)).x - texture(uVel, uv - vec2(px.x, 0)).x
                + texture(uVel, uv + vec2(0, px.y)).y - texture(uVel, uv - vec2(0, px.y)).y), 0.0, 0.0, 1.0);
}`;

export const PRESSURE = `
uniform sampler2D uPressure, uDivergence;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uPressure, 0));
  float s = texture(uPressure, uv + vec2(px.x, 0)).x + texture(uPressure, uv - vec2(px.x, 0)).x
          + texture(uPressure, uv + vec2(0, px.y)).x + texture(uPressure, uv - vec2(0, px.y)).x;
  o = vec4((s - texture(uDivergence, uv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

export const PROJECT = `
uniform sampler2D uVel, uPressure;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uPressure, 0));
  vec2 g = vec2(texture(uPressure, uv + vec2(px.x, 0)).x - texture(uPressure, uv - vec2(px.x, 0)).x,
                texture(uPressure, uv + vec2(0, px.y)).x - texture(uPressure, uv - vec2(0, px.y)).x);
  o = vec4(texture(uVel, uv).xy - 0.5 * g, 0.0, 1.0);
}`;

export const DYE = ASPECT + `
uniform sampler2D uDye, uVel, uMotion, uCamera;
uniform vec3 uPalette[4];
uniform vec3 uHumanPalette[4];
uniform float uDt, uTime, uFade, uBass, uEnergy, uStrength, uHuman, uSpace;
void main() {
  vec3 c = texture(uDye, uv - uDt * texture(uVel, uv).xy / A).rgb;
  c *= exp(-uDt * uFade);

  // Hands pour in paint: the camera colours, pulled towards the palette.
  vec4 m = texture(uMotion, uv);
  vec3 cam = texture(uCamera, uv).rgb;
  float y = luma(cam);
  vec3 ink = mix(uHumanPalette[1], uHumanPalette[2], smoothstep(0.15, 0.7, y)) * (0.3 + 0.8 * y) + cam * 0.25;
  c += uHuman * ink * uDt * uStrength * (m.z * 3.0 + m.w * 0.25) * (0.6 + uBass);

  // Wandering sources feed the background with colour.
  for (int i = 0; i < 4; i++) {
    float k = float(i), t = uTime * (0.11 + 0.023 * k) + k * 1.7;
    vec2 at = vec2(0.5 + 0.42 * sin(t * 1.3 + k), 0.5 + 0.38 * cos(t + k * 2.1));
    vec2 d = (uv - at) * A;
    float g = exp(-dot(d, d) * 45.0);
    c += uSpace * uPalette[i == 3 ? 1 : i] * g * uDt * (0.9 + 0.8 * uEnergy + 4.0 * uBass);
  }
  o = vec4(min(c, vec3(3.0)), 1.0);
}`;

export const COMPOSITE = ASPECT + NOISE + `
uniform sampler2D uDye, uCamera, uMotion, uCenter;
uniform vec3 uPalette[4];
uniform vec3 uHumanPalette[4];
uniform vec3 uLayers; // rhythm, human, space
uniform vec4 uRings; // seconds since the last four bass hits
uniform vec4 uCut; // low, mid, high cut and high-pass amount
uniform float uBass, uMid, uHigh, uVisible, uTime, uSpread, uTurn;

vec3 spaceLayer(vec2 p) {
  vec2 px = 1.5 / vec2(textureSize(uDye, 0));
  vec3 c = texture(uDye, p).rgb;
  float l = luma(texture(uDye, p - vec2(px.x, 0)).rgb), r = luma(texture(uDye, p + vec2(px.x, 0)).rgb);
  float d = luma(texture(uDye, p - vec2(0, px.y)).rgb), u = luma(texture(uDye, p + vec2(0, px.y)).rgb);
  vec3 n = normalize(vec3(l - r, d - u, 0.12));
  float shade = 0.72 + 0.45 * dot(n, normalize(vec3(-0.5, 0.7, 0.6)));
  float gloss = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.5, 0.8)))), 40.0) * smoothstep(0.05, 0.5, luma(c));
  float peak = max(c.r, max(c.g, c.b)) + 0.0001;
  c *= (1.0 - exp(-peak * 1.6)) / peak; // brightens without shifting the hue
  vec3 full = c * shade + gloss * mix(uPalette[3], vec3(1.0), 0.4) * (0.08 + 0.4 * uHigh) * (1.0 - uCut.z);
  // High-pass filter: the body disappears, thin bright contour lines remain.
  float h = sqrt(peak) * 6.0;
  float line = 1.0 - smoothstep(0.0, 1.6, abs(fract(h) - 0.5) / (fwidth(h) + 0.0001));
  vec3 thin = c * 0.12 + line * smoothstep(0.03, 0.12, peak) * mix(c / (max(c.r, max(c.g, c.b)) + 0.001), vec3(1.0), 0.45) * 0.75;
  return mix(full, thin, uCut.w);
}

float edges(vec2 p) {
  vec2 px = 1.6 / vec2(textureSize(uCamera, 0));
  float x = luma(texture(uCamera, p + vec2(px.x, 0)).rgb) - luma(texture(uCamera, p - vec2(px.x, 0)).rgb);
  float y = luma(texture(uCamera, p + vec2(0, px.y)).rgb) - luma(texture(uCamera, p - vec2(0, px.y)).rgb);
  return smoothstep(0.05, 0.35, length(vec2(x, y)));
}

// Nested hexagons and spokes that grow with the bass and turn a step on every hit.
float geometry(vec2 d) {
  float s = sin(uTurn), c = cos(uTurn);
  vec2 q = abs(mat2(c, -s, s, c) * d);
  float hex = max(q.x * 0.866 + q.y * 0.5, q.y);
  float g = 0.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float size = 0.1 + k * 0.17 + uBass * (0.05 + 0.02 * k);
    g += smoothstep(0.004 + 0.007 * uBass, 0.0, abs(hex - size) - 0.0015) * (1.0 - 0.14 * k);
  }
  float a = atan(d.y, d.x) - uTurn;
  float spoke = abs(fract(a / 6.28318 * 12.0) - 0.5) / 12.0 * 6.28318 * length(d);
  g += smoothstep(0.004, 0.0, spoke) * uBass * smoothstep(0.12, 0.5, length(d)) * 0.7;
  return g;
}

void main() {
  float rhythm = uLayers.x, human = uLayers.y, space = uLayers.z;
  float solo = human * (1.0 - max(rhythm, space)); // acapella
  float beat = uBass * rhythm;
  vec2 center = texture(uCenter, vec2(0.5)).xy;
  vec2 d = (uv - center) * A;
  float r = length(d);
  vec2 dir = d / (r + 0.001);

  // Rhythm: every bass hit sends a ripple through everything.
  float bend = 0.0, line = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = uRings[i];
    float x = r - age * 1.1 - 0.05;
    float power = exp(-age * 2.6);
    bend += exp(-x * x * 260.0) * power;
    line += exp(-x * x * 9000.0) * power;
  }
  vec2 p = uv - rhythm * dir / A * bend * 0.045;
  p = center + (p - center) * (1.0 - 0.04 * beat);

  // Space: after the instrumental returns, colour spreads from the DJ outwards.
  vec3 col = space * mix(0.3, 1.0, smoothstep(r - 0.3, r, uSpread * 1.6)) * spaceLayer(p);

  // Human: the DJ stands out where the picture differs from the empty room.
  // Bass cut lifts the figure and lets it dissolve.
  float smoke = noise(uv * A * 7.0 - vec2(0.0, uTime * 0.9));
  vec2 q = p + uCut.x * vec2((noise(uv * A * 5.0 + uTime * 0.5) - 0.5) * 0.06, -0.045 - 0.05 * smoke);
  float here = texture(uMotion, q).w;
  vec3 cam = texture(uCamera, q).rgb;
  float y = luma(cam);
  vec3 toned = mix(cam, mix(uHumanPalette[0] * 0.25, mix(uHumanPalette[2], vec3(1.0), 0.35), smoothstep(0.05, 0.85, y)) * (0.35 + y), 0.6);
  toned = mix(toned, uHumanPalette[0] * 0.2, uCut.y); // mids cut: no face, no detail
  float visible = mix(uVisible, max(uVisible, 0.9), solo);
  float amount = human * pow(visible, 0.75) * mix(mix(0.3, 0.65, max(space, rhythm)), 1.0, here);
  amount *= mix(1.0, smoothstep(0.3, 0.7, smoke), uCut.x * 0.85) * (1.0 - 0.5 * uCut.y);
  col = mix(col, toned * 1.25, amount);
  float glow = edges(q) * mix(0.35 * (1.0 - 0.6 * solo), 1.0, here) * human * (0.15 + visible)
             * (0.55 + 0.9 * beat + 0.5 * uMid * (1.0 - rhythm)) * (1.0 + 1.3 * uCut.y + 0.8 * solo) * (1.0 - 0.4 * uCut.x);
  col += glow * mix(uHumanPalette[3], vec3(1.0), 0.25) * 0.8;

  // Drums alone are almost colourless geometry; in a full mix it stays a hint.
  col += rhythm * geometry(d) * mix(vec3(0.9), uPalette[3], 0.3) * mix(0.6 + 0.4 * uBass, 0.07 + 0.12 * uBass, max(space, human * 0.7));
  col += rhythm * line * mix(uPalette[3], vec3(1.0), 0.3) * 0.35;

  // Highs: tiny sparks riding on the liquid.
  vec2 cell = floor(uv * A * 90.0);
  float seed = hash(cell + floor(uTime * 9.0) * 0.37);
  vec2 f = fract(uv * A * 90.0) - 0.5;
  col += step(0.992, seed) * exp(-dot(f, f) * 30.0) * uHigh * space * (1.0 - uCut.z) * smoothstep(0.05, 0.3, luma(col)) * 0.9;
  o = vec4(col, 1.0);
}`;
