import type { Gpu, Target } from '../../render/gl';
import type { Effect, FrameInput } from '../effect';
import { Memory } from '../memory';
import { melt, PALETTES } from '../palettes';
import { tileDelays } from './delays';
import * as S from './shaders';

const STEPS = [0.25, 0.5, 1, 2];
const PATIENCE_S = 2;

export class Grid implements Effect {
  private gpu!: Gpu;
  private past!: Memory;
  private side = 0;
  private waited = 0;
  private active = 0;
  private pop = 0;
  private beat = 0.5;
  private order = Array.from({ length: 16 }, (_, i) => i);
  private palette = new Float32Array(PALETTES[0]!);
  private humanPalette = new Float32Array(PALETTES[0]!);

  init(gpu: Gpu): void {
    this.gpu = gpu;
    this.past = new Memory(gpu, 480, 270);
  }
  setQuality(): void { /* the memory stays, whatever the output size */ }

  update(input: FrameInput, dt: number): void {
    const { audio, look, params: p, mix } = input;
    melt(this.palette, PALETTES, p.palette!, mix.instFrom, dt);
    melt(this.humanPalette, PALETTES, p.palette!, mix.vocalFrom, dt);
    this.beat += (audio.beat - this.beat) * (1 - Math.exp(-dt / 0.5)); // tempo changes stretch the echo, never jump
    this.pop = look.slam ? 1 : this.pop * Math.exp(-dt / 0.15);

    this.past.record(input);

    const wanted = p['grid-layout']! + 1;
    if (!this.side) this.side = wanted;
    const kick = audio.hit || look.returned;
    if (wanted === this.side) this.waited = 0;
    else if (kick || (this.waited += dt) > PATIENCE_S) { this.side = wanted; this.waited = 0; this.active = 0; }
    if (kick) {
      const tiles = this.side ** 2;
      // Pairs of tiles swap places now and then.
      if (Math.random() < p['grid-random']!) {
        const [a, b] = [Math.floor(Math.random() * tiles), Math.floor(Math.random() * tiles)];
        [this.order[a], this.order[b]] = [this.order[b]!, this.order[a]!];
      }
      if (p['grid-random'] === 0) this.order.sort((a, b) => a - b);
      this.active = (this.active + 1) % tiles;
    }
  }

  render(input: FrameInput, target: Target): void {
    const { audio, look, params: p, time } = input;
    const tiles = this.side ** 2;
    const delays = tileDelays(16, STEPS[p['grid-step']!]!, this.beat, Memory.SECONDS);
    const shown = delays.slice(0, Math.max(4, tiles));
    const longest = Math.max(...shown, 0.001);
    // After a layout change the order may point outside the layout, so ranks are counted within it.
    const ranks = this.order.slice(0, tiles).map((v, _, all) => all.filter((x) => x < v).length);
    const delay = Array.from({ length: 16 }, (_, i) => shown[(tiles > 1 ? ranks[i] : i) ?? 0] ?? 0);
    this.gpu.draw(S.TILES, target, {
      uPast: this.past.stack, uPalette: this.palette, uHumanPalette: this.humanPalette, uLayers: look.layers,
      uCut: [look.low, look.mid, look.high, Math.max(0, look.filter)],
      uLayer: delay.map((d) => this.past.find(time, d)), uAge: delay.map((d) => d / longest), uDelay: delay,
      uN: this.side, uActive: this.active, uTime: time, uBass: audio.bass, uMid: audio.mid, uHigh: audio.high,
      uVisible: p.visible!, uFade: p['grid-fade']!, uGap: p['grid-gap']!, uPop: this.pop,
    });
  }

  dispose(): void { this.past.dispose(); }
}
