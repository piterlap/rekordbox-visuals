import type { RawEvent } from './detect';
import { STEPS } from './steps';

/** Fake controller. The numbers are made up on purpose and do not describe a real FLX10. */
export function demoEvents(stepId: string): { delay: number; event: Omit<RawEvent, 't'> }[] {
  const i = STEPS.findIndex((s) => s.id === stepId);
  const step = STEPS[i];
  if (!step || stepId === 'mic-level') return [];
  const ch = Math.floor(i / 32);
  const n = i % 32;
  const send = (delay: number, ...data: number[]) => ({ delay, event: { port: 'DEMO', data } });
  if (step.kind === 'knob') {
    return [64, 30, 0, 40, 90, 127, 64].flatMap((v, k) => [
      send(k * 40, 0xb0 + ch, n, v),
      send(k * 40 + 5, 0xb0 + ch, n + 32, v === 127 ? 127 : 0),
    ]);
  }
  if (step.kind === 'button') {
    return [send(0, 0x90 + ch, n, 127), send(80, 0x90 + ch, n, 0), send(400, 0x90 + ch, n, 127), send(480, 0x90 + ch, n, 0)];
  }
  return [send(0, 0x90 + ch, n, 127), send(60, 0x90 + ch, n, 0)];
}

export function demoCamera(): MediaStream {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const c = canvas.getContext('2d')!;
  setInterval(() => {
    const x = 640 + Math.sin(performance.now() / 600) * 200;
    c.fillStyle = '#223';
    c.fillRect(0, 0, 1280, 720);
    c.fillStyle = '#e9b44c';
    c.beginPath();
    c.arc(x, 260, 90, 0, 7);
    c.fill();
    c.fillRect(x - 130, 370, 260, 350);
  }, 33);
  return canvas.captureStream(30);
}

/** Stereo: left behaves like the master with a microphone, right stays silent. */
export function demoAudio(): { stream: MediaStream; set(scene: string): void } {
  const ctx = new AudioContext();
  const out = ctx.createMediaStreamDestination();
  const merger = ctx.createChannelMerger(2);
  const tone = (hz: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.value = 0;
    osc.connect(gain).connect(merger, 0, 0);
    osc.start();
    return gain.gain;
  };
  const music = [tone(60), tone(5000)];
  const voice = tone(400);
  merger.connect(out);
  return {
    stream: out.stream,
    set: (scene) => {
      for (const g of music) g.value = scene === 'musicUp' || scene === 'idle' ? 0.3 : 0;
      voice.value = scene === 'voice' ? 0.3 : 0;
    },
  };
}
