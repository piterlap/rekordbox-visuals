/** A drawn person in a 1280x720 room at time t, moving to an imaginary beat. */
export function drawPerson(c: CanvasRenderingContext2D, t: number): void {
  const limb = (...p: [number, number][]) => {
    c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  const wall = c.createLinearGradient(0, 0, 1280, 720);
  wall.addColorStop(0, '#3a3633');
  wall.addColorStop(1, '#1d1b20');
  c.fillStyle = wall;
  c.fillRect(0, 0, 1280, 720);
  c.fillStyle = '#4b433c';
  c.fillRect(90, 90, 210, 280);
  c.fillStyle = '#2b3238';
  c.fillRect(1010, 130, 180, 400);

  const busy = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.45)); // calm and lively moments
  const x = 640 + Math.sin(t * 0.8) * 40;
  const y = 250 + Math.abs(Math.sin(t * Math.PI * 2.07)) * 16;
  const skin = '#d9a37f';
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#37648c';
  c.beginPath();
  c.roundRect(x - 125, y + 110, 250, 460, 70);
  c.fill();
  for (const side of [-1, 1]) {
    const a = t * (side < 0 ? 2.1 : 2.6) + side;
    const elbow: [number, number] = [x + side * 200, y + 270 - busy * 70 * Math.sin(a)];
    const hand: [number, number] = [x + side * (170 + 110 * busy * Math.cos(a * 0.8)), y + 300 - busy * 250 * Math.max(-0.2, Math.sin(a - 0.5))];
    c.strokeStyle = '#37648c';
    c.lineWidth = 62;
    limb([x + side * 100, y + 160], elbow);
    c.strokeStyle = skin;
    c.lineWidth = 46;
    limb(elbow, hand);
    c.fillStyle = skin;
    c.beginPath();
    c.arc(...hand, 36, 0, 7);
    c.fill();
  }
  c.fillStyle = skin;
  c.fillRect(x - 32, y + 60, 64, 70);
  c.beginPath();
  c.ellipse(x, y, 74, 92, 0, 0, 7);
  c.fill();
  c.fillStyle = '#2a1d18';
  c.beginPath();
  c.ellipse(x, y - 38, 82, 66, 0, Math.PI, 0);
  c.fill();
  c.strokeStyle = '#111';
  c.lineWidth = 16;
  c.beginPath();
  c.arc(x, y - 8, 90, Math.PI, 0);
  c.stroke();
  c.fillStyle = '#111';
  c.fillRect(x - 108, y - 22, 32, 58);
  c.fillRect(x + 76, y - 22, 32, 58);
  c.fillStyle = '#16171a';
  c.fillRect(250, 610, 780, 110);
}

export function demoPerson(): MediaStream {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const c = canvas.getContext('2d')!;
  const draw = () => drawPerson(c, performance.now() / 1000);
  draw();
  const timer = setInterval(draw, 1000 / 30);
  const stream = canvas.captureStream(30);
  const track = stream.getVideoTracks()[0]!;
  const stop = track.stop.bind(track);
  track.stop = () => { clearInterval(timer); stop(); };
  return stream;
}

export const DEMO_BPM = 124;
const STEP = 60 / DEMO_BPM / 4;
/** Bars: 0-3 intro, 4-11 groove, 12-15 break and build-up, 16-23 drop. Then again. */
export function demoSection(bar: number): 'intro' | 'groove' | 'break' | 'drop' {
  const b = bar % 24;
  return b < 4 ? 'intro' : b < 12 ? 'groove' : b < 16 ? 'break' : 'drop';
}

export interface DemoBeat { stream: MediaStream; setMonitor(on: boolean): void; stop(): void }

/** Simple house loop made of oscillators and noise. Silent unless monitor is on. */
export function demoBeat(): DemoBeat {
  const ctx = new AudioContext();
  void ctx.resume();
  const out = ctx.createGain();
  out.gain.value = 0.7;
  const dest = ctx.createMediaStreamDestination();
  const speakers = ctx.createGain();
  speakers.gain.value = 0;
  out.connect(dest);
  out.connect(speakers).connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const envelope = (at: number, peak: number, length: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(out);
    return g;
  };
  const tone = (at: number, type: OscillatorType, hz: number, peak: number, length: number, slideTo?: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + length * 0.4);
    o.connect(envelope(at, peak, length));
    o.start(at);
    o.stop(at + length);
  };
  const hiss = (at: number, hz: number, peak: number, length: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hz;
    s.connect(f).connect(envelope(at, peak, length));
    s.start(at, Math.random() * 0.5);
    s.stop(at + length);
  };

  let step = 0;
  let next = ctx.currentTime + 0.1;
  const schedule = () => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // after the tab was asleep
    while (next < ctx.currentTime + 0.3) {
      const bar = Math.floor(step / 16);
      const s = step % 16;
      const part = demoSection(bar);
      const full = part === 'groove' || part === 'drop';
      if (full && s % 4 === 0) tone(next, 'sine', 140, 0.9, 0.32, 48);
      if (full && s % 4 === 2) tone(next, 'triangle', [55, 55, 65.4, 49][bar % 4]!, 0.4, 0.2);
      if (s % 4 === 2) hiss(next, 7000, part === 'intro' ? 0.12 : 0.22, 0.09);
      if (part === 'drop') hiss(next, 9000, 0.08, 0.04);
      if (full && s % 8 === 4) hiss(next, 1800, 0.25, 0.16);
      if (s === 0 || s === 6 || s === 11) for (const r of [1, 1.2, 1.5]) tone(next, 'sawtooth', [220, 220, 261.6, 196][bar % 4]! * r, 0.05, 0.35);
      if (part === 'break') {
        const progress = ((bar % 24) - 12 + s / 16) / 4;
        if (s % (progress > 0.75 ? 1 : progress > 0.5 ? 2 : 4) === 0) hiss(next, 1200 + progress * 5000, 0.05 + 0.25 * progress, 0.1);
      }
      step++;
      next += STEP;
    }
  };
  const timer = setInterval(schedule, 60);
  return {
    stream: dest.stream,
    setMonitor: (on) => speakers.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.05),
    stop: () => { clearInterval(timer); void ctx.close(); },
  };
}
