import type { Features } from '../analysis/features';
import { Vision } from '../analysis/motion';
import type { LookState } from '../control/look';
import type { Mix } from '../control/mixer';
import type { Settings } from '../control/params';
import type { Effect } from '../effects/effect';
import { Fluid } from '../effects/fluid';
import { Finish } from './finish';
import { COPY, Gpu, type Target } from './gl';
import { FlashLimiter } from './limiter';
import { VoiceWave, type VoiceShape } from './voiceWave';

const SIZES: [number, number][] = [[1920, 1080], [1600, 900], [1280, 720]];
const MAX_DT = 1 / 20;

export interface PipelineInput {
  settings: Settings;
  audio: Features;
  mix: Mix;
  look: LookState;
  voice: VoiceShape;
  video: HTMLVideoElement;
  newVideoFrame: number; // seconds since the previous camera frame, 0 = no new frame
  black: boolean;
  clean: boolean;
}

/** camera + sound -> effect -> finish -> flash limiter -> canvas */
export class Pipeline {
  readonly gpu: Gpu;
  readonly vision: Vision;
  private effect: Effect;
  private finish: Finish;
  private voiceWave: VoiceWave;
  private limiter: FlashLimiter;
  private scene: Target;
  private picture: Target;
  private level = 0;
  private time = 20; // skips the first seconds, when the sources overlap

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Brak WebGL2 w tej przeglądarce.');
    [canvas.width, canvas.height] = SIZES[0]!;
    this.gpu = new Gpu(gl);
    this.vision = new Vision(this.gpu);
    this.effect = new Fluid();
    this.effect.init(this.gpu, { width: canvas.width, height: canvas.height });
    this.finish = new Finish(this.gpu);
    this.voiceWave = new VoiceWave(this.gpu);
    this.scene = this.gpu.target(...SIZES[0]!);
    this.picture = this.gpu.target(...SIZES[0]!, 'byte');
    this.limiter = new FlashLimiter(this.gpu, ...SIZES[0]!);
  }

  setQuality(level: number): void {
    if (level === this.level) return;
    this.level = level;
    const size = SIZES[level]!;
    this.limiter.resize(...size); // before the canvas, so the picture carries over
    [this.canvas.width, this.canvas.height] = size;
    this.gpu.free(this.scene, this.picture);
    this.scene = this.gpu.target(...size);
    this.picture = this.gpu.target(...size, 'byte');
    this.effect.setQuality(level);
  }

  frame(input: PipelineInput, realDt: number): void {
    const dt = Math.min(realDt, MAX_DT);
    this.time += dt;
    if (input.newVideoFrame > 0) this.vision.update(input.video, input.settings, input.newVideoFrame);
    const frame = {
      time: this.time, camera: this.vision.camera, motion: this.vision.motion, center: this.vision.center,
      audio: input.audio, params: input.settings.params, mix: input.mix, look: input.look,
    };
    this.effect.update(frame, dt);
    if (input.black) return this.limiter.black();
    if (input.clean) this.gpu.draw(COPY, this.picture, { uTex: this.vision.camera });
    else {
      this.effect.render(frame, this.scene);
      this.finish.render(this.scene, this.picture, this.time, input.look);
    }
    this.voiceWave.draw(this.picture, input.voice, input.settings.mic, this.vision.center, dt);
    this.limiter.show(this.picture, dt);
  }

  dispose(): void {
    this.effect.dispose();
    this.vision.dispose();
    this.gpu.dispose();
  }
}
