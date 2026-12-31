import type { Gpu, PingPong, Target } from '../../render/gl';
import type { Effect, FrameInput } from '../effect';
import { linearPalettes, melt } from '../palettes';
import * as S from './shaders';

// The classic fire keeps to orange and gold: pure red belongs to the microphone.
const PALETTES = linearPalettes([
  ['#5a1606', '#d9480f', '#ff9420', '#ffe6a8'],
  ['#0a1f6b', '#1769ff', '#4cc9f0', '#eafcff'],
  ['#123d0a', '#4fae0f', '#c6f432', '#fbffd6'],
]);
const SIZES: [number, number][] = [[640, 360], [480, 270], [384, 216]];

export class Fire implements Effect {
  private gpu!: Gpu;
  private heat!: PingPong;
  private jets = [9, 9, 9, 9];
  private nextJet = 0;
  private burst = 0;
  private palette = new Float32Array(PALETTES[0]!);
  private humanPalette = new Float32Array(PALETTES[0]!);

  init(gpu: Gpu): void {
    this.gpu = gpu;
    this.heat = gpu.pingPong(...SIZES[0]!);
  }
  setQuality(level: number): void { this.heat = this.gpu.resized(this.heat, ...SIZES[level]!); }

  update(input: FrameInput, dt: number): void {
    const { audio, look, params: p, mix } = input;
    this.jets.forEach((age, i) => { this.jets[i] = Math.min(9, age + dt); });
    if (audio.hit || look.slam || look.returned) {
      this.jets[this.nextJet] = 0;
      this.nextJet = (this.nextJet + 1) % 4;
    }
    this.burst = look.slam ? 1 : this.burst * Math.exp(-dt / 0.12);
    melt(this.palette, PALETTES, p['fire-palette']!, mix.instFrom, dt);
    melt(this.humanPalette, PALETTES, p['fire-palette']!, mix.vocalFrom, dt);
    this.gpu.draw(S.HEAT, this.heat.write, {
      uHeat: this.heat.read, uMotion: input.motion, uCamera: input.camera, uLayers: look.layers, uJets: this.jets,
      uDt: dt, uTime: input.time, uSense: p['fire-motion']!, uHeight: p['fire-height']!, uCooling: p['fire-cooling']!,
      uTurbulence: p['fire-turbulence']!, uBass: audio.bass, uMid: audio.mid, uEnergy: audio.energy, uLow: look.low, uBurst: this.burst,
    });
    this.heat.swap();
  }

  render(input: FrameInput, target: Target): void {
    const { audio, look, params: p } = input;
    this.gpu.draw(S.FLAMES, target, {
      uHeat: this.heat.read, uMotion: input.motion, uCamera: input.camera, uPalette: this.palette, uHumanPalette: this.humanPalette,
      uLayers: look.layers, uCut: [look.low, look.mid, look.high, Math.max(0, look.filter)],
      uTime: input.time, uBass: audio.bass, uHigh: audio.high, uVisible: p.visible!, uSparks: p['fire-sparks']!, uSlam: this.burst,
    });
  }

  dispose(): void { this.gpu.free(this.heat.read, this.heat.write); }
}
