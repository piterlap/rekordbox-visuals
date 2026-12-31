import { steadyStart } from '../analysis/voice';
import { MIC_VARIANTS, type MicSettings } from '../control/params';
import type { Gpu, Target } from './gl';

export interface VoiceShape { open: number; level: number; samples: Float32Array | null }

const POINTS = 256;
const ROWS = 4; // the line and three older copies
const WINDOW = 1024; // samples shown across the screen
const COPY_EVERY = 0.05; // seconds between copies

const WAVE = `
const vec2 A = vec2(16.0 / 9.0, 1.0);
uniform sampler2D uWave, uCenter;
uniform float uOpen, uLevel, uVariant, uHeight, uThickness, uGlow, uPosition, uDim;

float wave(float x, float row) { return texture(uWave, vec2(x, (row + 0.5) / ${ROWS}.0)).r; }

void main() {
  vec2 p = uv * A;
  vec2 c = texture(uCenter, vec2(0.5)).xy * A;
  bool circle = uVariant > 1.5;
  float along; // 0..1 on the wave
  float across; // distance from the resting line
  float grown; // distance from the middle, where the line unfolds
  if (circle) {
    vec2 d = p - c;
    float a = abs(atan(d.x, d.y)) / 3.14159265; // both halves alike, so the ring has no seam
    along = a;
    grown = a;
    across = length(d) - 0.3;
  } else {
    along = uv.x;
    grown = abs(uv.x - 0.5) * 2.0;
    across = uv.y - (1.0 - uPosition);
  }
  float shown = smoothstep(0.0, 0.08, uOpen * 1.08 - grown);
  float taper = circle ? 1.0 : smoothstep(1.0, 0.75, grown);
  float amplitude = (0.004 + 0.2 * uLevel) * uHeight * taper * uOpen;
  if (circle) amplitude *= 0.6;
  float width = (0.0016 + 0.0055 * uLevel) * uThickness;

  vec3 col = vec3(0.0);
  for (int i = ${ROWS - 1}; i >= 0; i--) {
    float row = float(i);
    float e = 1.0 / ${POINTS}.0;
    float f = wave(along, row) * amplitude * (1.0 + 0.12 * row);
    float slope = (wave(along + e, row) - wave(along - e, row)) * amplitude / (2.0 * e * (circle ? 1.6 : A.x));
    float dist = abs(across - f);
    if (uVariant > 0.5 && !circle) dist = abs(abs(across) - abs(f));
    // The glow ignores most of the slope: far from the line it would turn into vertical stripes.
    float soft = dist / sqrt(1.0 + min(slope * slope, 2.0));
    dist /= sqrt(1.0 + slope * slope); // even thickness on steep parts
    float fade = i == 0 ? 1.0 : 0.34 / row;
    float near = smoothstep(amplitude * 1.4 + width * 4.0, amplitude * 1.4 + width * 2.0, abs(across));
    float body = near * smoothstep(width * 2.2, width * 0.6, dist);
    float core = i == 0 ? near * smoothstep(width, 0.0, dist) : 0.0;
    float halo = exp(-soft / (0.012 + 0.03 * uLevel)) * (0.25 + 0.5 * uLevel) * uGlow;
    col += fade * (body * vec3(1.0, 0.07, 0.06) + core * vec3(0.3, 0.8, 0.74) + halo * vec3(0.55, 0.0, 0.03));
  }
  o = vec4(col * shown, 1.0 - uDim * uOpen);
}`;

/** Red line of the DJ's own voice, on top of any effect. */
export class VoiceWave {
  private table: Target;
  private rows = new Float32Array(POINTS * ROWS * 4);
  private history = Array.from({ length: ROWS - 1 }, () => new Float32Array(POINTS));
  private now = new Float32Array(POINTS);
  private sinceCopy = 0;

  constructor(private gpu: Gpu) { this.table = gpu.target(POINTS, ROWS); }

  draw(target: Target, voice: VoiceShape, s: MicSettings, center: Target, dt: number): void {
    if (voice.open <= 0) return;
    if (voice.samples) this.shape(voice.samples);
    this.sinceCopy += dt;
    if (this.sinceCopy >= COPY_EVERY) {
      this.sinceCopy %= COPY_EVERY;
      const oldest = this.history.pop()!;
      oldest.set(this.now);
      this.history.unshift(oldest);
    }
    for (let row = 0; row < ROWS; row++) {
      const src = row ? this.history[row - 1]! : this.now;
      for (let i = 0; i < POINTS; i++) this.rows[(row * POINTS + i) * 4] = src[i]!;
    }
    this.gpu.data(this.table, this.rows);
    this.gpu.draw(WAVE, target, {
      uWave: this.table, uCenter: center, uOpen: voice.open, uLevel: voice.level, uVariant: MIC_VARIANTS.indexOf(s.variant),
      uHeight: s.height, uThickness: s.thickness, uGlow: s.glow, uPosition: s.position, uDim: s.dim,
    }, true);
  }

  /** Real shape of the voice, scaled to -1..1; its size comes from the level instead. */
  private shape(samples: Float32Array): void {
    const start = steadyStart(samples, WINDOW);
    const step = WINDOW / POINTS;
    let peak = 1e-5;
    for (let i = 0; i < WINDOW; i++) peak = Math.max(peak, Math.abs(samples[start + i]!));
    for (let i = 0; i < POINTS; i++) {
      let sum = 0;
      for (let k = 0; k < step; k++) sum += samples[start + i * step + k]!;
      this.now[i] = sum / step / peak;
    }
  }
}
