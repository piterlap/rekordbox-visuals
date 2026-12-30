import './style.css';
import { audioView } from './audioView';
import { cameraView } from './cameraView';
import { btn } from './dom';
import { questionsView, reportView } from './finalViews';
import { mountLamps } from './lamps';
import { midiView } from './midiView';
import { DEMO, save, session } from './store';

const $ = (id: string) => document.getElementById(id)!;
mountLamps($('lamps'));
$('demo').hidden = !DEMO;

// Views with running devices are built once and kept; the report is rebuilt to stay current.
const kept = [cameraView(), audioView(), midiView()];
const tabs: [string, () => HTMLElement][] = [
  ['1. Kamera', () => kept[0]!],
  ['2. Dźwięk', () => kept[1]!],
  ['3. Kontroler', () => kept[2]!],
  ['4. Pytania', questionsView],
  ['5. Raport', reportView],
];
const buttons = tabs.map(([name, view], i) => btn(name, () => {
  buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  $('view').replaceChildren(view());
}));
$('tabs').append(...buttons);
buttons[0]!.click();

// Frame pacing while rekordbox is running. Time in hidden windows does not count.
let last = 0;
let shown = 0;
const perf = { frames: 0, ms: 0, long: 0 };
const frame = (now: number) => {
  const dt = now - last;
  if (last && dt < 1000 && !document.hidden) {
    perf.frames++;
    perf.ms += dt;
    if (dt > 50) perf.long++;
    if (now - shown > 1000) {
      shown = now;
      const avgFps = Math.round((perf.frames / perf.ms) * 1000);
      $('fps').textContent = `${avgFps} kl./s`;
      session.performance = { avgFps, longFrames: perf.long, seconds: Math.round(perf.ms / 1000) };
    }
  }
  last = now;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
addEventListener('pagehide', save);
