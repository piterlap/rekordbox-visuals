import { AudioFeatures } from '../../src/analysis/features';
import { Sections } from '../../src/analysis/sections';
import { Mixer } from '../../src/control/mixer';
import { tapStream } from '../../src/input/audio';
import { demoBeat } from '../../src/input/demoShow';

/** Listens to the demo music in real time, without pictures, and reports what was recognised. */
async function listen(bpm: number, seconds: number) {
  const beat = demoBeat();
  beat.setTempo(bpm);
  const tap = await tapStream(beat.stream);
  const analysis = new AudioFeatures(), sections = new Sections(), mixer = new Mixer();
  const events: string[] = [];
  const tempo: string[] = [];
  const start = performance.now();
  let frames = 0, hits = 0;
  const levels: string[] = [];
  let last = start, nextNote = 5;
  for (;;) {
    await new Promise((r) => setTimeout(r, 16));
    const now = performance.now(), t = (now - start) / 1000, dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (t > seconds) break;
    const bands = tap.bands();
    const f = analysis.update(bands, dt);
    frames++;
    if (f.hit) hits++;
    const e = sections.update(bands, f.hit, mixer.mix(), dt, f.beat);
    if (e) events.push(`${t.toFixed(1)}s bar ${(t * bpm / 240).toFixed(1)} ${e}`);
    if (t > nextNote) {
      nextNote += 5;
      levels.push([bands.bass, sections.bassNow, sections.bassUsual, sections.tension].map((v) => v.toFixed(2)).join('/'));
      tempo.push(`${f.bpm.toFixed(1)}${f.sure ? '' : '?'}`);
    }
  }
  tap.stop();
  beat.stop();
  return { bpm, fps: Math.round(frames / seconds), hits, tempo, events, levels };
}
Object.assign(window, { listen, ready: true });
