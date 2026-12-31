// Renders with simulated time, so a slow machine still gets the true picture. See check.mjs.
import { AudioFeatures } from '../../src/analysis/features';
import { Voice } from '../../src/analysis/voice';
import { BeatFx } from '../../src/control/beatfx';
import { Look } from '../../src/control/look';
import { Mixer } from '../../src/control/mixer';
import { sanitize } from '../../src/control/params';
import { DEMO_BPM, drawPerson } from '../../src/input/demoShow';
import { countFlashes } from '../../src/render/flashLimit';
import { Gpu } from '../../src/render/gl';
import { FlashLimiter } from '../../src/render/limiter';
import { NOT_EDITING } from '../../src/render/projection';
import { Pipeline } from '../../src/render/pipeline';

const canvas = document.querySelector('canvas')!;
const pause = () => new Promise((r) => setTimeout(r));

function meanLuminance(gl: WebGL2RenderingContext, x: number, y: number, w: number, h: number): number {
  const px = new Uint8Array(w * h * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let sum = 0;
  for (let i = 0; i < px.length; i += 4)
    sum += 0.2126 * (px[i]! / 255) ** 2.2 + 0.7152 * (px[i + 1]! / 255) ** 2.2 + 0.0722 * (px[i + 2]! / 255) ** 2.2;
  return sum / (w * h);
}

/** A real person (window.photo, a data URL) in front of a striped wall, with a mask from the real person finder. */
async function photograph() {
  const img = new Image();
  img.src = (window as unknown as { photo: string }).photo;
  await img.decode();
  const draw = (c: CanvasRenderingContext2D, shift: number) => {
    for (let x = 0; x < 1280; x += 80) { c.fillStyle = x % 160 ? '#465a6e' : '#967850'; c.fillRect(x, 0, 80, 720); }
    c.drawImage(img, 352 + shift * 5, 0, 576, 720);
  };
  const still = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  draw(still.getContext('2d')!, 0);
  const worker = new Worker('/docs/cutout/worker.js');
  const next = () => new Promise<any>((ok, no) => { worker.onmessage = (e) => (e.data.type === 'failed' ? no(new Error(e.data.reason)) : ok(e.data)); });
  await next();
  const picture = await createImageBitmap(still, { resizeWidth: 256, resizeHeight: 144 });
  const answer = next();
  worker.postMessage({ picture, time: 1 }, [picture]);
  const { data, width, height } = await answer;
  worker.terminate();
  return { show(c: CanvasRenderingContext2D, shift: number, pipeline: Pipeline) { // one mask pixel is five picture pixels
    draw(c, shift);
    const moved = new Uint8Array(data.length);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) moved[y * width + x] = data[y * width + Math.min(width - 1, Math.max(0, x - shift))];
    pipeline.vision.setPerson({ data: moved, width, height });
  } };
}

/** Plays the demo scene; only the last 1.2 s are drawn, the rest just moves the fluid. scene: 'full' | 'still' (nobody moves) | 'silent' | 'nocamera'. */
async function scene(params: Record<string, number | string>, seconds: number, dt: number, kind = 'full', voice: { db: number; variant?: string } | null = null, controls: Record<string, number> = {}, quality = 2) {
  const pipeline = new Pipeline(canvas);
  pipeline.setQuality(quality);
  const settings = sanitize({ effect: params.effect, style: params.style, lines: params.lines, params, mic: { variant: voice?.variant } });
  const source = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  Object.assign(source, { videoWidth: 1280, videoHeight: 720 });
  const c = source.getContext('2d')!;
  const photo = kind === 'photo' ? await photograph() : null;
  const analysis = new AudioFeatures();
  const mixer = new Mixer();
  for (const [id, v] of Object.entries({ 'ch1-fader': 1, ...controls })) mixer.set(id, v);
  const mix = mixer.mix();
  const look = new Look();
  const fx = new BeatFx();
  if (params.fx !== undefined) { fx.set('fx-select', Number(params.fx)); fx.on = true; if (params.fxparts) fx.press('fx-part-' + params.fxparts); if (params.fxvalue !== undefined) fx.set('fx-value', Number(params.fxvalue)); }
  const music = { tension: Number(params.tension ?? 0), calm: 0, drop: false };
  const speech = new Voice();
  const samples = new Float32Array(2048);
  const lum: number[] = [];
  const beat = 60 / DEMO_BPM;
  for (let t = 0; t < seconds; t += dt) {
    if (photo) photo.show(c, Math.round(24 * Math.sin(t * 2.2)), pipeline);
    else drawPerson(c, kind === 'still' ? 3 : t + 2);
    const p = t % beat;
    const audio = analysis.update(kind === 'silent' ? { bass: 0, mid: 0, high: 0 } : {
      bass: p < 0.15 ? 0.85 : 0.45, mid: 0.4 + 0.2 * Math.sin(t * 3), high: Math.abs(p - beat / 2) < 0.05 ? 0.7 : 0.35,
    }, dt);
    // Speech-like tone that keeps changing pitch and vowel.
    const pitch = 150 + 30 * Math.sin(t * 5);
    for (let i = 0; i < 2048; i++) {
      const q = (t + i / 48000) * Math.PI * 2 * pitch;
      samples[i] = Math.sin(q) * 0.5 + Math.sin(q * 4 + 1) * 0.4 * Math.sin(t * 3) + Math.sin(q * 7) * 0.3;
    }
    speech.update({ db: voice?.db ?? -100, on: voice !== null, mixed: false, sensitivity: 1 }, dt);
    pipeline.frame({ voice: { open: speech.open, level: speech.level, samples }, settings, audio, mix, fx: fx.update(audio.beats, dt / audio.beat, mix), look: look.update(mix, dt, { ...music, drop: params.drop !== undefined && Math.abs(t - seconds + Number(params.drop)) < dt / 2 }), video: source as unknown as HTMLVideoElement, newVideoFrame: kind === 'nocamera' ? 0 : dt, black: t < seconds - 1.2, clean: false, edit: NOT_EDITING }, dt);
    if (t >= seconds - 1.2) lum.push(meanLuminance(pipeline.gpu.gl, 0, 0, canvas.width, canvas.height));
    await pause();
  }
  return { error: pipeline.gpu.gl.getError(), flashes: countFlashes(lum, 1 / dt), min: Math.min(...lum.slice(12)), max: Math.max(...lum), last: lum.at(-1) };
}

/** Worst case: white strobe on the whole screen or in one corner, through the real limiter. */
async function strobe(hz: number, area: 'full' | 'corner' | 'red') {
  const gl = canvas.getContext('webgl2')!;
  [canvas.width, canvas.height] = [320, 180];
  const gpu = new Gpu(gl);
  const limiter = new FlashLimiter(gpu, 320, 180);
  const pic = gpu.target(320, 180, 'byte');
  const lum: number[] = [];
  for (let i = 0; i < 180; i++) {
    const on = Math.floor((i / 60) * hz * 2) % 2;
    gpu.draw(`uniform vec3 uC; uniform float uCorner; void main() { o = vec4(uC * (uCorner < 0.5 || (uv.x < 0.4 && uv.y < 0.4) ? 1.0 : 0.0), 1.0); }`,
      pic, { uC: area === 'red' ? [on, 0, 0] : [on, on, on], uCorner: area === 'corner' ? 1 : 0 });
    limiter.show(pic, 1 / 60);
    lum.push(area === 'corner' ? meanLuminance(gl, 0, 0, 120, 70) : meanLuminance(gl, 0, 0, 320, 180) / (area === 'red' ? 0.2126 : 1));
    if (i % 20 === 0) await pause();
  }
  return { flashes: countFlashes(lum, 60), max: Math.max(...lum), error: gl.getError() };
}
Object.assign(window, { scene, strobe, ready: true });
