import { FLUID_PARAMS } from '../../control/params';
import type { Gpu, PingPong, Target } from '../../render/gl';
import type { Effect, FrameInput } from '../effect';
import { PALETTES } from './palettes';
import * as S from './shaders';

type Dim = [number, number];
const QUALITY: { vel: Dim; dye: Dim; iterations: number }[] = [
  { vel: [192, 108], dye: [960, 540], iterations: 20 },
  { vel: [160, 90], dye: [640, 360], iterations: 14 },
  { vel: [128, 72], dye: [480, 270], iterations: 8 },
];

/** Every deck has its own palette, starting from the chosen one. Colours melt, never jump. */
function melt(current: Float32Array, first: number, decks: readonly number[], dt: number): void {
  if (!decks.some((w) => w > 0)) return; // nothing audible: keep the last colours
  const k = 1 - Math.exp(-dt / 0.35);
  for (let i = 0; i < 12; i++) {
    let goal = 0;
    decks.forEach((w, deck) => { goal += w * PALETTES[(Math.round(first) + deck) % PALETTES.length]![i]!; });
    current[i]! += (goal - current[i]!) * k;
  }
}

export class Fluid implements Effect {
  id = 'fluid';
  name = 'Płyn';
  params = FLUID_PARAMS;
  private gpu!: Gpu;
  private vel!: PingPong;
  private pressure!: PingPong;
  private dye!: PingPong;
  private curl!: Target;
  private divergence!: Target;
  private level = 0;
  private rings = [9, 9, 9, 9];
  private nextRing = 0;
  private palette = new Float32Array(PALETTES[0]!);
  private humanPalette = new Float32Array(PALETTES[0]!);
  private spread = 1;
  private slam = 0;
  private turn = 0;
  private turnGoal = 0;

  init(gpu: Gpu): void {
    this.gpu = gpu;
    const q = QUALITY[0]!;
    this.vel = gpu.pingPong(...q.vel);
    this.pressure = gpu.pingPong(...q.vel);
    this.dye = gpu.pingPong(...q.dye);
    this.curl = gpu.target(...q.vel);
    this.divergence = gpu.target(...q.vel);
    this.level = 0;
  }

  setQuality(level: number): void {
    if (level === this.level) return;
    this.level = level;
    const q = QUALITY[level]!;
    const { gpu } = this;
    this.vel = gpu.resized(this.vel, ...q.vel);
    this.pressure = gpu.resized(this.pressure, ...q.vel);
    this.dye = gpu.resized(this.dye, ...q.dye);
    gpu.free(this.curl, this.divergence);
    this.curl = gpu.target(...q.vel);
    this.divergence = gpu.target(...q.vel);
  }

  update(input: FrameInput, dt: number): void {
    const { gpu, vel, pressure, dye } = this;
    const { audio, params: p, look, time } = input;
    const layers = look.layers;
    this.rings.forEach((age, i) => { this.rings[i] = Math.min(9, age + dt); });
    if (audio.hit || look.slam || look.returned) {
      this.turnGoal += Math.PI / 12;
      this.rings[this.nextRing] = 0;
      this.nextRing = (this.nextRing + 1) % 4;
    }
    this.turn += (this.turnGoal - this.turn) * (1 - Math.exp(-dt / 0.07));
    this.slam = look.slam ? 1 : this.slam * Math.exp(-dt / 0.15);
    this.spread = layers[2] < 0.05 ? 0 : Math.min(1, this.spread + dt / 0.8);
    melt(this.palette, p.palette!, input.mix.instFrom, dt);
    melt(this.humanPalette, p.palette!, input.mix.vocalFrom, dt);

    gpu.draw(S.FORCES, vel.write, {
      uVel: vel.read, uMotion: input.motion, uCenter: input.center, uDt: dt, uTime: time,
      uStrength: p.motion!, uViscosity: p.viscosity!, uSwirl: p.swirl!,
      uBass: audio.bass, uMid: audio.mid, uHigh: audio.high, uRhythm: layers[0], uSpace: layers[2],
      uLow: look.low, uSlam: this.slam,
    });
    vel.swap();
    gpu.draw(S.CURL, this.curl, { uVel: vel.read });
    gpu.draw(S.VORTICITY, vel.write, { uVel: vel.read, uCurl: this.curl, uDt: dt, uAmount: p.swirl! * 22 * (1 + 0.6 * audio.high) });
    vel.swap();
    gpu.draw(S.DIVERGENCE, this.divergence, { uVel: vel.read });
    for (let i = 0; i < QUALITY[this.level]!.iterations; i++) {
      gpu.draw(S.PRESSURE, pressure.write, { uPressure: pressure.read, uDivergence: this.divergence });
      pressure.swap();
    }
    gpu.draw(S.PROJECT, vel.write, { uVel: vel.read, uPressure: pressure.read });
    vel.swap();
    gpu.draw(S.DYE, dye.write, {
      uDye: dye.read, uVel: vel.read, uMotion: input.motion, uCamera: input.camera, uPalette: this.palette, uHumanPalette: this.humanPalette,
      uDt: dt, uTime: time, uFade: 0.12 + 2.2 * p.fade! ** 2, uBass: audio.bass, uEnergy: audio.energy,
      uStrength: p.motion!, uHuman: layers[1], uSpace: layers[2],
    });
    dye.swap();
  }

  render(input: FrameInput, target: Target): void {
    this.gpu.draw(S.COMPOSITE, target, {
      uDye: this.dye.read, uCamera: input.camera, uMotion: input.motion, uCenter: input.center,
      uPalette: this.palette, uHumanPalette: this.humanPalette, uLayers: input.look.layers, uRings: this.rings,
      uCut: [input.look.low, input.look.mid, input.look.high, Math.max(0, input.look.filter)],
      uSpread: this.spread, uTurn: this.turn, uBass: input.audio.bass, uMid: input.audio.mid, uHigh: input.audio.high, uVisible: input.params.visible!, uTime: input.time,
    });
  }

  dispose(): void {
    this.gpu.free(this.vel.read, this.vel.write, this.pressure.read, this.pressure.write,
      this.dye.read, this.dye.write, this.curl, this.divergence);
  }
}
