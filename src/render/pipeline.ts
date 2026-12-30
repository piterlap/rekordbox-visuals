import type { Features } from '../analysis/features';
import { Vision } from '../analysis/motion';
import type { LookState } from '../control/look';
import type { Mix } from '../control/mixer';
import { EFFECTS, type EffectId, type Settings } from '../control/params';
import { Transition } from '../control/scenes';
import type { Effect, FrameInput } from '../effects/effect';
import { Fire } from '../effects/fire';
import { Fluid } from '../effects/fluid';
import { Gods } from '../effects/gods';
import { Grid } from '../effects/grid';
import { Trails } from '../effects/trails';
import { Finish } from './finish';
import { COPY, Gpu, type Target } from './gl';
import { Projection, type Editing } from './projection';
import { FlashLimiter } from './limiter';
import { VoiceWave, type VoiceShape } from './voiceWave';

const SIZES: [number, number][] = [[1920, 1080], [1600, 900], [1280, 720]];
const MAX_DT = 1 / 20;
// The next effect spreads from the DJ outwards.
const MELT = `
uniform sampler2D uFrom, uTo, uCenter;
uniform float uK;
void main() {
  float r = length((uv - texture(uCenter, vec2(0.5)).xy) * vec2(16.0 / 9.0, 1.0));
  o = mix(texture(uFrom, uv), texture(uTo, uv), smoothstep(r - 0.1, r + 0.6, uK * 2.7));
}`;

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
  edit: Editing;
}

/** camera + sound -> effect -> finish -> flash limiter -> canvas */
export class Pipeline {
  readonly gpu: Gpu;
  readonly vision: Vision;
  private effects: Record<EffectId, Effect> = { fluid: new Fluid(), fire: new Fire(), grid: new Grid(), trails: new Trails(), gods: new Gods() };
  private broken = new Map<EffectId, string>();
  private cold: EffectId[] = ['fluid', 'fire', 'grid', 'trails', 'gods']; // not drawn yet
  private frames = 0;
  private transition = new Transition();
  private finish: Finish;
  private voiceWave: VoiceWave;
  private limiter: FlashLimiter;
  private projection: Projection;
  private fitted: Target;
  private scene: Target;
  private next: Target; // the outgoing effect
  private mixed: Target;
  private picture: Target;
  private level = 0;
  private time = 20; // skips the first seconds, when the sources overlap

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Brak WebGL2 w tej przeglądarce.');
    [canvas.width, canvas.height] = SIZES[0]!;
    this.gpu = new Gpu(gl);
    this.vision = new Vision(this.gpu);
    for (const e of Object.values(this.effects)) e.init(this.gpu, { width: canvas.width, height: canvas.height });
    this.finish = new Finish(this.gpu);
    this.voiceWave = new VoiceWave(this.gpu);
    this.scene = this.gpu.target(...SIZES[0]!);
    this.next = this.gpu.target(...SIZES[0]!);
    this.mixed = this.gpu.target(...SIZES[0]!);
    this.picture = this.gpu.target(...SIZES[0]!, 'byte');
    this.fitted = this.gpu.target(...SIZES[0]!, 'byte');
    this.projection = new Projection(this.gpu);
    this.limiter = new FlashLimiter(this.gpu, ...SIZES[0]!);
  }

  setQuality(level: number): void {
    if (level === this.level) return;
    this.level = level;
    const size = SIZES[level]!;
    this.limiter.resize(...size); // before the canvas, so the picture carries over
    [this.canvas.width, this.canvas.height] = size;
    this.gpu.free(this.scene, this.next, this.mixed, this.picture, this.fitted);
    this.scene = this.gpu.target(...size);
    this.next = this.gpu.target(...size);
    this.mixed = this.gpu.target(...size);
    this.picture = this.gpu.target(...size, 'byte');
    this.fitted = this.gpu.target(...size, 'byte');
    for (const e of Object.values(this.effects)) e.setQuality(level);
  }

  /** Reasons why an effect was switched off, for the panel. */
  get problem(): string { return [...this.broken.values()].join(' '); }

  /** A broken effect never reaches the TV: Fluid takes its place. */
  private run(id: EffectId, work: (e: Effect) => void): void {
    try {
      work(this.effects[id]);
    } catch (e) {
      if (id === 'fluid' || this.gpu.gl.isContextLost()) throw e;
      this.broken.set(id, `Efekt „${EFFECTS.find((x) => x.id === id)!.name}” nie działa na tej karcie graficznej: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Compiles waiting effects one by one at the start, so the first switch does not stutter. */
  private warm(frame: FrameInput): void {
    if (++this.frames % 40) return;
    const id = this.cold.pop();
    if (id && !this.broken.has(id)) this.run(id, (e) => { e.update(frame, 0.001); e.render(frame, this.next); });
  }

  frame(input: PipelineInput, realDt: number): void {
    const dt = Math.min(realDt, MAX_DT);
    this.time += dt;
    if (input.newVideoFrame > 0) this.vision.update(input.video, input.settings, input.newVideoFrame);
    const frame: FrameInput = {
      time: this.time, camera: this.vision.camera, motion: this.vision.motion, center: this.vision.center,
      audio: input.audio, params: input.settings.params, faces: input.settings.faces, mix: input.mix, look: input.look,
    };
    const wanted = this.broken.has(input.settings.effect) ? 'fluid' : input.settings.effect;
    const { from, to, k } = this.transition.update(wanted, input.audio.hit, dt);
    const old = from && !this.broken.has(from) ? from : null;
    const now = this.broken.has(to) ? 'fluid' : to;
    if (old && old !== now) this.run(old, (e) => e.update(frame, dt));
    this.run(now, (e) => e.update(frame, dt));
    if (!from) this.warm(frame);
    if (input.black) return this.limiter.black();
    if (input.clean) this.gpu.draw(COPY, this.picture, { uTex: this.vision.camera });
    else {
      this.run(now, (e) => e.render(frame, this.scene));
      let scene = this.scene;
      if (old && old !== now) {
        this.run(old, (e) => e.render(frame, this.next));
        this.gpu.draw(MELT, this.mixed, { uFrom: this.next, uTo: this.scene, uCenter: this.vision.center, uK: k });
        scene = this.mixed;
      }
      this.finish.render(scene, this.picture, this.time, input.look);
    }
    this.voiceWave.draw(this.picture, input.voice, input.settings.mic, this.vision.center, dt);
    const fit = this.projection.needed(input.settings, input.edit);
    if (fit) this.projection.draw(this.picture, this.fitted, input.settings, input.edit);
    this.limiter.show(fit ? this.fitted : this.picture, dt);
  }

  dispose(): void {
    for (const e of Object.values(this.effects)) e.dispose();
    this.vision.dispose();
    this.gpu.dispose();
  }
}
