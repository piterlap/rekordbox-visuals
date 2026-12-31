import type { FxView } from '../control/beatfx';
import { COPY, type Gpu, type PingPong, type Stack, type Target } from './gl';

const [FRAMES, RATE] = [120, 30];
const GAIN = 0.64; // each echo repeats this much weaker
const PACK = 'vec3 pack(vec3 c) { return c / (1.0 + c); }\nvec3 unpack(vec3 c) { return c / max(1.0 - c, 0.02); }\n';

const WARP = `
uniform sampler2D uTex;
uniform float uTrans, uPhaser, uFlanger, uStep, uCycle, uTime;
float hash(float n) { return fract(sin(n * 91.17) * 4375.5); }
void main() {
  vec2 p = uv;
  // Trans: strips jump sideways with the gate. Nothing goes dark, so nothing flashes.
  float strip = floor(uv.y * 9.0 + 0.5 * hash(floor(uStep)));
  float a = hash(strip + floor(uStep) * 7.0) - 0.5, b = hash(strip + (floor(uStep) - 1.0) * 7.0) - 0.5;
  p.x += mix(b, a, smoothstep(0.0, 0.25, fract(uStep))) * 0.42 * uTrans;
  // Flanger: a bend crosses the screen once per cycle, like a wave in water.
  float x = uv.x - (uCycle * 1.5 - 0.25);
  float wave = exp(-x * x * 22.0);
  p += uFlanger * wave * vec2(0.07 * sin(x * 22.0), 0.05 * sin(uv.x * 26.0 - uTime * 1.5)) + uFlanger * 0.006 * vec2(sin(uv.y * 30.0 + uTime), cos(uv.x * 30.0 + uTime));
  p = 1.0 - abs(1.0 - abs(p)); // mirrored edges instead of holes
  // Phaser: colours drift apart and rainbow bands flow, one full cycle in the chosen beats.
  float turn = uCycle * 6.28318;
  vec2 split = uPhaser * 0.013 * vec2(cos(turn), sin(turn));
  vec3 c = vec3(texture(uTex, p + split).r, texture(uTex, p).g, texture(uTex, p - split).b);
  float y = luma(c);
  vec3 rainbow = 0.55 + 0.45 * cos(6.28318 * (uv.y * 1.6 + 0.35 * sin(uv.x * 3.0 + turn) - uCycle * 3.0 + vec3(0.0, 0.33, 0.67)));
  o = vec4(mix(c, rainbow * y * 1.7, uPhaser * 0.62), 1.0);
}`;
const RECORD = PACK + `
uniform sampler2D uTex;
uniform sampler2DArray uPast;
uniform float uLayer, uGate, uGain;
void main() {
  vec2 back = 0.5 + (uv - 0.5) / 1.13; // every copy is further out
  vec3 old = uLayer < 0.0 ? vec3(0.0) : unpack(texture(uPast, vec3(back, uLayer)).rgb);
  o = vec4(pack(max(texture(uTex, uv).rgb, 0.0) * uGate + old * uGain), 1.0);
}`;
const MIST = `
uniform sampler2D uTex, uMist;
uniform float uDt, uTail, uGate;
void main() {
  vec2 back = 0.5 + (uv - 0.5) * (1.0 + uDt * 0.16); // sinks into the distance
  vec2 px = 1.6 / vec2(textureSize(uMist, 0));
  vec3 m = 0.25 * (texture(uMist, back + px).rgb + texture(uMist, back - px).rgb + texture(uMist, back + vec2(px.x, -px.y)).rgb + texture(uMist, back + vec2(-px.x, px.y)).rgb);
  float keep = exp(-uDt / uTail);
  o = vec4(m * keep + texture(uTex, uv).rgb * uGate * (1.0 - keep) * 1.5, 1.0);
}`;
const JOIN = PACK + `
uniform sampler2D uTex, uMist;
uniform sampler2DArray uPast;
uniform float uLayer, uEcho, uReverb;
void main() {
  vec3 c = texture(uTex, uv).rgb;
  if (uEcho > 0.0 && uLayer >= 0.0) {
    vec3 e = unpack(texture(uPast, vec3(0.5 + (uv - 0.5) / 1.13, uLayer)).rgb) * 0.8 * uEcho;
    c = c * (1.0 - 0.3 * uEcho) + e * exp(-luma(c) * 0.9);
  }
  if (uReverb > 0.0) c = c * (1.0 - 0.45 * uReverb) + texture(uMist, uv).rgb * 1.15 * uReverb;
  o = vec4(c, 1.0);
}`;
export const MAXIMUM = `uniform sampler2D uA, uB; void main() { o = max(texture(uA, uv), texture(uB, uv)); }`;

/** Pictures of the Beat FX: works on any finished picture. */
export class BeatFxPass {
  private past!: Stack;
  private mist!: PingPong;
  private fresh!: Target;
  private stamps = new Float64Array(FRAMES);
  private head = -1;
  private count = 0;
  private sinceFrame = 1;

  constructor(private gpu: Gpu) {}

  active(v: FxView): boolean { return v.gate > 0.002 || Object.values(v.amount).some((a) => a > 0); }

  /** The picture recorded exactly `beats` ago; echo follows the music even when the tempo moves. */
  private find(now: number, beats: number): number {
    for (let i = 0; i < this.count; i++) {
      const at = (this.head - i + FRAMES) % FRAMES;
      if (now - this.stamps[at]! >= beats) return at;
    }
    return -1;
  }

  /** temp and to must differ from `from`. */
  apply(from: Target, temp: Target, to: Target, v: FxView, time: number, dt: number): void {
    const { gpu } = this;
    this.past ??= gpu.stack(480, 270, FRAMES); // 62 MB, only for those who use Beat FX
    this.mist ??= gpu.pingPong(480, 270);
    this.fresh ??= gpu.target(480, 270);
    const { amount: a, value } = v;
    let src = from;
    if (a.trans + a.phaser + a.flanger > 0) {
      gpu.draw(WARP, temp, { uTex: from, uTrans: a.trans, uPhaser: a.phaser, uFlanger: a.flanger, uStep: (v.beats / value.trans) % 4096, uCycle: v.cycle, uTime: time });
      src = temp;
    }
    if (a.echo > 0) {
      this.sinceFrame += dt;
      if (this.sinceFrame >= 0.9 / RATE) {
        this.sinceFrame = 0;
        const layer = this.find(v.beats, value.echo);
        const next = (this.head + 1) % FRAMES;
        // WebGL forbids reading a stack while writing any of its layers, hence the stop in `fresh`.
        gpu.draw(RECORD, this.fresh, { uTex: src, uPast: this.past, uLayer: layer, uGate: v.gate, uGain: GAIN });
        gpu.draw(COPY, gpu.layer(this.past, next), { uTex: this.fresh });
        this.head = next;
        this.stamps[next] = v.beats;
        this.count = Math.min(FRAMES, this.count + 1);
      }
    } else this.count = 0;
    if (a.reverb > 0) {
      gpu.draw(MIST, this.mist.write, { uTex: src, uMist: this.mist.read, uDt: dt, uTail: 0.35 + value.reverb * 0.035, uGate: v.gate });
      this.mist.swap();
    }
    if (a.echo > 0 || a.reverb > 0) gpu.draw(JOIN, to, { uTex: src, uMist: this.mist.read, uPast: this.past, uLayer: this.find(v.beats, value.echo), uEcho: a.echo, uReverb: a.reverb });
    else gpu.draw(COPY, to, { uTex: src });
  }
}
