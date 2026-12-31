import type { Mix } from '../control/mixer';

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
/** Bars: 0-3 intro, 4-11 groove, 12-15 break and build-up, 16-23 drop. Then again. */
export function demoSection(bar: number): 'intro' | 'groove' | 'break' | 'drop' {
  const b = bar % 24;
  return b < 4 ? 'intro' : b < 12 ? 'groove' : b < 16 ? 'break' : 'drop';
}

export interface DemoBeat { stream: MediaStream; resume(): void; setMix(mix: Mix): void; setMonitor(on: boolean): void; setTempo(bpm: number): void; stop(): void }

/** Simple house loop made of oscillators and noise. Silent unless monitor is on. */
export function demoBeat(): DemoBeat {
  const ctx = new AudioContext();
  void ctx.resume();
  const out = ctx.createGain();
  out.gain.value = 0.7;
  const dest = ctx.createMediaStreamDestination();
  const speakers = ctx.createGain();
  speakers.gain.value = 0;
  const filter = (type: BiquadFilterType, frequency: number) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    return f;
  };
  const eq = { low: filter('lowshelf', 180), mid: filter('peaking', 900), high: filter('highshelf', 3000) };
  eq.mid.Q.value = 0.6;
  const lowPass = filter('lowpass', 20_000);
  const highPass = filter('highpass', 10);
  out.connect(eq.low).connect(eq.mid).connect(eq.high).connect(lowPass).connect(highPass);
  highPass.connect(dest);
  highPass.connect(speakers).connect(ctx.destination);
  const bus = { drums: ctx.createGain(), vocal: ctx.createGain(), inst: ctx.createGain() };
  for (const b of Object.values(bus)) b.connect(out);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const envelope = (to: GainNode, at: number, peak: number, length: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(to);
    return g;
  };
  const tone = (to: GainNode, at: number, type: OscillatorType, hz: number, peak: number, length: number, slideTo?: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + length * 0.4);
    o.connect(envelope(to, at, peak, length));
    o.start(at);
    o.stop(at + length);
  };
  const hiss = (at: number, hz: number, peak: number, length: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hz;
    s.connect(f).connect(envelope(bus.drums, at, peak, length));
    s.start(at, Math.random() * 0.5);
    s.stop(at + length);
  };

  // "Aah": a saw through two formants.
  const sing = (at: number, hz: number, length: number) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(hz * 0.97, at);
    o.frequency.linearRampToValueAtTime(hz, at + 0.08);
    for (const formant of [750, 1200]) {
      const f = filter('bandpass', formant);
      f.Q.value = 6;
      o.connect(f).connect(envelope(bus.vocal, at, 0.5, length));
    }
    o.start(at);
    o.stop(at + length);
  };

  let step = 0;
  let bpm = DEMO_BPM;
  let next = ctx.currentTime + 0.1;
  const schedule = () => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // after the tab was asleep
    while (next < ctx.currentTime + 0.3) {
      const bar = Math.floor(step / 16);
      const s = step % 16;
      const part = demoSection(bar);
      const full = part === 'groove' || part === 'drop';
      if (full && s % 4 === 0) tone(bus.drums, next, 'sine', 140, 0.9, 0.32, 48);
      if (full && s % 4 === 2) tone(bus.inst, next, 'triangle', [55, 55, 65.4, 49][bar % 4]!, 0.4, 0.2);
      if (s % 4 === 2) hiss(next, 7000, part === 'intro' ? 0.12 : 0.22, 0.09);
      if (part === 'drop') hiss(next, 9000, 0.08, 0.04);
      if (full && s % 8 === 4) hiss(next, 1800, 0.25, 0.16);
      if (s === 0 || s === 6 || s === 11) for (const r of [1, 1.2, 1.5]) tone(bus.inst, next, 'sawtooth', [220, 220, 261.6, 196][bar % 4]! * r, 0.05, 0.35);
      if (part !== 'intro' && bar % 2 === 0 && (s === 0 || s === 6 || s === 12)) sing(next, [440, 523, 392][s / 6]!, 0.5);
      if (part === 'break') {
        const progress = ((bar % 24) - 12 + s / 16) / 4;
        if (s % (progress > 0.75 ? 1 : progress > 0.5 ? 2 : 4) === 0) hiss(next, 1200 + progress * 5000, 0.05 + 0.25 * progress, 0.1);
      }
      step++;
      next += 15 / bpm;
    }
  };
  const timer = setInterval(schedule, 60);
  return {
    stream: dest.stream,
    resume: () => { if (ctx.state !== 'running') void ctx.resume(); },
    setMix: (m) => {
      const t = ctx.currentTime;
      const set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.02);
      set(eq.low.gain, -36 * m.low);
      set(eq.mid.gain, -26 * m.mid);
      set(eq.high.gain, -36 * m.high);
      set(lowPass.frequency, 20_000 * 0.008 ** Math.max(0, -m.filter));
      set(highPass.frequency, 10 * 400 ** Math.max(0, m.filter));
      for (const id of ['drums', 'vocal', 'inst'] as const) set(bus[id].gain, m.stems[id]);
    },
    setTempo: (v) => { bpm = v; },
    setMonitor: (on) => speakers.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.05),
    stop: () => { clearInterval(timer); void ctx.close(); },
  };
}

/** Synthetic speech: whisper, normal voice, shout, pause. Never played aloud. */
export function demoVoice(): { stream: MediaStream; resume(): void; stop(): void } {
  const ctx = new AudioContext();
  void ctx.resume();
  const dest = ctx.createMediaStreamDestination();
  const throat = ctx.createOscillator();
  throat.type = 'sawtooth';
  throat.frequency.value = 130;
  const loud = ctx.createGain();
  loud.gain.value = 0;
  const formants = [600, 1100, 2500].map((hz) => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = hz;
    f.Q.value = 5;
    throat.connect(f).connect(loud);
    return f.frequency;
  });
  loud.connect(dest);
  throat.start();
  const started = ctx.currentTime;
  const timer = setInterval(() => {
    const t = (ctx.currentTime - started) % 12;
    const peak = t < 3 ? 0.045 : t < 7 ? 0.25 : t < 9.5 ? 2.2 : 0;
    const syllable = Math.floor(t * 4.5);
    const inside = (t * 4.5) % 1 < 0.7;
    loud.gain.setTargetAtTime(inside ? peak : 0, ctx.currentTime, 0.02);
    throat.frequency.setTargetAtTime((t < 7 ? 125 : 210) + 25 * Math.sin(syllable * 2.3), ctx.currentTime, 0.04);
    formants[0]!.setTargetAtTime(500 + 300 * Math.abs(Math.sin(syllable * 1.7)), ctx.currentTime, 0.03);
    formants[1]!.setTargetAtTime(1000 + 800 * Math.abs(Math.sin(syllable * 2.9)), ctx.currentTime, 0.03);
  }, 30);
  return {
    stream: dest.stream,
    resume: () => { if (ctx.state !== 'running') void ctx.resume(); },
    stop: () => { clearInterval(timer); void ctx.close(); },
  };
}
