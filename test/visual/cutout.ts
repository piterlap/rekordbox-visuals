import { Vision } from '../../src/analysis/motion';
import { DEFAULTS } from '../../src/control/params';
import { COPY, Gpu } from '../../src/render/gl';
import type { Mask } from '../../src/input/cutout';

/** Runs the real person finder on one picture and shows it cut out by the real shaders. */
async function cut(url: string, mirror: boolean) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const room = document.createElement('canvas') as HTMLCanvasElement & { videoWidth: number; videoHeight: number };
  [room.width, room.height] = [room.videoWidth, room.videoHeight] = [1280, 720];
  const c = room.getContext('2d')!;
  for (let x = 0; x < 1280; x += 80) { c.fillStyle = x % 160 ? '#465a6e' : '#967850'; c.fillRect(x, 0, 80, 720); }
  c.drawImage(img, 100, 0, 576, 720);
  const worker = new Worker('/docs/cutout/worker.js');
  const next = () => new Promise<any>((ok, no) => { worker.onmessage = (e) => (e.data.type === 'failed' ? no(new Error(e.data.reason)) : ok(e.data)); });
  await next();
  const times: number[] = [];
  let mask!: Mask;
  for (let i = 0; i < 20; i++) {
    const picture = await createImageBitmap(room, { resizeWidth: 256, resizeHeight: 144 });
    const answer = next();
    worker.postMessage({ picture, time: i * 70 + 1 }, [picture]);
    const m = await answer;
    mask = m;
    times.push(m.ms);
  }
  const canvas = document.querySelector('canvas')!;
  [canvas.width, canvas.height] = [960, 540];
  const gpu = new Gpu(canvas.getContext('webgl2', { preserveDrawingBuffer: true })!);
  const vision = new Vision(gpu);
  for (let i = 0; i < 5; i++) { vision.setPerson(mask); vision.update(room as unknown as HTMLVideoElement, { ...DEFAULTS, mirror }, 1 / 30); }
  gpu.draw(COPY, null, { uTex: vision.camera });
  times.sort((a, b) => a - b);
  return { size: [mask.width, mask.height], medianMs: Math.round(times[10]!), error: gpu.gl.getError() };
}
Object.assign(window, { cut, ready: true });
