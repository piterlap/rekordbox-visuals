import type { Gpu, Stack } from '../render/gl';
import type { FrameInput } from './effect';

const [FRAMES, RATE] = [120, 30];
/** The picture and, in alpha, where the DJ is. */
const RECORD = `
uniform sampler2D uCamera, uMotion;
void main() { o = vec4(texture(uCamera, uv).rgb, texture(uMotion, uv).w); }`;

/** The last four seconds of the camera. */
export class Memory {
  static readonly SECONDS = (FRAMES - 2) / RATE;
  readonly stack: Stack;
  private times = new Float64Array(FRAMES);
  private head = -1; // newest picture
  private count = 0;

  constructor(private gpu: Gpu, width: number, height: number) { this.stack = gpu.stack(width, height, FRAMES); }

  record({ time, camera, motion }: FrameInput): void {
    const last = this.head < 0 ? -1e9 : this.times[this.head]!;
    if (time - last > 0.5) this.count = 0; // was away: old pictures are not an echo
    if (time - last <= 0.9 / RATE) return;
    this.head = (this.head + 1) % FRAMES;
    this.times[this.head] = time;
    this.count = Math.min(FRAMES, this.count + 1);
    this.gpu.draw(RECORD, this.gpu.layer(this.stack, this.head), { uCamera: camera, uMotion: motion });
  }

  /** The remembered picture closest to `delay` seconds ago. */
  find(time: number, delay: number): number {
    let best = this.head;
    for (let i = 0; i < this.count; i++) {
      best = (this.head - i + FRAMES) % FRAMES;
      if (time - this.times[best]! >= delay - 0.5 / RATE) break;
    }
    return best;
  }

  dispose(): void { this.gpu.free(this.stack); }
}
