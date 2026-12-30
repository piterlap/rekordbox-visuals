import { facesFor } from '../../control/faces';
import type { Gpu, Target } from '../../render/gl';
import type { Effect, FrameInput } from '../effect';
import { GODS } from './shaders';

const NONE = [0, 0, 0, 0];

export class Gods implements Effect {
  private gpu!: Gpu;
  private rings = [9, 9, 9, 9];
  private nextRing = 0;
  private flow = 0;
  private mouth = 0;
  private slam = 0;

  init(gpu: Gpu): void { this.gpu = gpu; }
  setQuality(): void { /* one pass, scales with the output */ }

  update({ audio, look, params: p }: FrameInput, dt: number): void {
    this.rings.forEach((age, i) => { this.rings[i] = Math.min(9, age + dt); });
    if (audio.hit || look.slam || look.returned) {
      this.rings[this.nextRing] = 0;
      this.nextRing = (this.nextRing + 1) % 4;
    }
    // Patterns speed up with the music, and never jump.
    this.flow += dt * (0.15 + 1.1 * p['god-trip']!) * (0.5 + 0.7 * audio.energy + 0.5 * audio.bass * look.layers[0]);
    const goal = audio.mid * look.layers[1];
    this.mouth += (goal - this.mouth) * (1 - Math.exp(-dt / (goal > this.mouth ? 0.05 : 0.14)));
    this.slam = look.slam ? 1 : this.slam * Math.exp(-dt / 0.2);
  }

  render({ time, camera, motion, audio, look, params: p, faces }: FrameInput, target: Target): void {
    const all = facesFor(faces, p['god-count']!).map((f, i) => [f.x, f.y, f.size * p['god-size']!, 0.13 + i * 0.317]);
    this.gpu.draw(GODS, target, {
      uMotion: motion, uCamera: camera,
      uFace0: all[0] ?? NONE, uFace1: all[1] ?? NONE, uFace2: all[2] ?? NONE, uFace3: all[3] ?? NONE, uFace4: all[4] ?? NONE,
      uLayers: look.layers, uCut: [look.low, look.mid, look.high, Math.max(0, look.filter)], uRings: this.rings,
      uLook: [0.45 * Math.sin(time * 0.31) + 0.2 * Math.sin(time * 0.83), 0.3 * Math.sin(time * 0.23)],
      uTime: time, uFlow: this.flow, uTrip: p['god-trip']!, uLeaves: p['god-leaves']!, uWind: p['god-wind']!,
      uPalette: p['god-palette']!, uVisible: p['god-visible']!, uBass: audio.bass, uMid: audio.mid, uHigh: audio.high,
      uMouth: this.mouth, uSlam: this.slam,
    });
  }
  dispose(): void { /* no textures of its own */ }
}
