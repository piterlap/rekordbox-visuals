import type { Gpu, PingPong, Target } from '../../render/gl';
import type { Effect, FrameInput } from '../effect';
import { tileDelays } from '../grid/delays';
import { Memory } from '../memory';
import { melt, PALETTES } from '../palettes';
import * as S from './shaders';

const SIZES: [number, number][] = [[800, 450], [640, 360], [480, 270]];
const STEPS = [0.25, 0.5, 1, 2];
const COPIES = 6;

export class Trails implements Effect {
  private gpu!: Gpu;
  private past!: Memory;
  private trail!: PingPong;
  private rings = [9, 9, 9, 9];
  private nextRing = 0;
  private slam = 0;
  private beat = 0.5;
  private palette = new Float32Array(PALETTES[0]!);
  private humanPalette = new Float32Array(PALETTES[0]!);

  init(gpu: Gpu): void {
    this.gpu = gpu;
    this.past = new Memory(gpu, 320, 180);
    this.trail = gpu.pingPong(...SIZES[0]!);
  }
  setQuality(level: number): void { this.trail = this.gpu.resized(this.trail, ...SIZES[level]!); }

  update(input: FrameInput, dt: number): void {
    const { audio, look, params: p, mix, time } = input;
    melt(this.palette, PALETTES, p.palette!, mix.instFrom, dt);
    melt(this.humanPalette, PALETTES, p.palette!, mix.vocalFrom, dt);
    this.beat += (audio.beat - this.beat) * (1 - Math.exp(-dt / 0.5));
    this.rings.forEach((age, i) => { this.rings[i] = Math.min(9, age + dt); });
    if (audio.hit || look.slam || look.returned) {
      this.rings[this.nextRing] = 0;
      this.nextRing = (this.nextRing + 1) % 4;
    }
    this.slam = look.slam ? 1 : this.slam * Math.exp(-dt / 0.15);
    this.past.record(input);
    const delays = tileDelays(COPIES + 1, STEPS[p['trail-step']!]!, this.beat, Memory.SECONDS).slice(1);
    this.gpu.draw(S.ECHOES, this.trail.write, {
      uPast: this.past.stack, uTrail: this.trail.read, uCenter: input.center, uHumanPalette: this.humanPalette,
      uLayer: delays.map((d) => this.past.find(time, d)), uRings: this.rings, uDt: dt, uTime: time,
      uLength: p['trail-length']!, uBlur: p['trail-blur']!, uDrift: p['trail-drift']!, uBeatLength: this.beat, uDrawn: input.drawn,
      uRhythm: look.layers[0], uLow: look.low,
    });
    this.trail.swap();
  }

  render(input: FrameInput, target: Target): void {
    const { audio, look, params: p } = input;
    this.gpu.draw(S.SCENE, target, {
      uTrail: this.trail.read, uCamera: input.camera, uMotion: input.motion, uCenter: input.center,
      uPalette: this.palette, uHumanPalette: this.humanPalette, uLayers: look.layers,
      uCut: [look.low, look.mid, look.high, Math.max(0, look.filter)], uRings: this.rings,
      uTime: input.time, uBass: audio.bass, uMid: audio.mid, uHigh: audio.high, uVisible: p.visible!, uDrawn: input.drawn, uSlam: this.slam,
    });
  }

  dispose(): void {
    this.past.dispose();
    this.gpu.free(this.trail.read, this.trail.write);
  }
}
