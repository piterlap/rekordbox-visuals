import { classifyChannels, percentile, type AudioStepId } from '../diag/audioVerdict';
import { demoAudio } from '../diag/demo';
import { openAudio, tapStream, type AudioTap } from '../input/audio';
import { btn, el, explain, wait } from './dom';
import { lamp } from './lamps';
import { DEMO, save, session } from './store';

const TESTS: { id: AudioStepId; name: string; text: string }[] = [
  { id: 'silence', name: 'Cisza', text: 'Zatrzymaj muzykę i nie mów do mikrofonu.' },
  { id: 'musicUp', name: 'Muzyka', text: 'Puść utwór na decku 1, fader kanału 1 do góry, crossfader na środku.' },
  { id: 'musicDown', name: 'Fader w dół', text: 'Utwór gra dalej, ale fader kanału 1 zjedź do zera.' },
  { id: 'voice', name: 'Głos', text: 'Zatrzymaj muzykę, włącz mikrofon i mów bez przerwy.' },
];
const SECONDS = DEMO ? 1 : 10;

let tap: AudioTap | null = null;
const demo = DEMO ? { audio: null as ReturnType<typeof demoAudio> | null } : null;

/** Three live bands, reused on the questions page. */
export function bars(): HTMLElement {
  const rows = (['bass', 'mid', 'high'] as const).map((id, i) => {
    const fill = el('div', { className: 'fill' });
    return { id, fill, row: el('div', { className: 'bar' }, ['Bas', 'Środek', 'Góra'][i]!, el('div', { className: 'track' }, fill)) };
  });
  const box = el('div', {}, ...rows.map((r) => r.row));
  const draw = () => {
    if (tap && box.isConnected) {
      const b = tap.bands();
      for (const r of rows) r.fill.style.transform = `scaleX(${b[r.id]})`;
    }
    requestAnimationFrame(draw);
  };
  draw();
  return box;
}

export function audioView(): HTMLElement {
  const pick = el('select', { hidden: true, ariaLabel: 'Wejście dźwięku' });
  const info = el('p', { ariaLive: 'polite' });
  const status = el('p', { className: 'big', ariaLive: 'polite', hidden: true });
  const verdict = el('pre', { hidden: true });
  const channels = el('div');
  let fills: { fill: HTMLElement; text: HTMLElement }[] = [];
  let busy = false;
  let cancelled = false;

  const buttons = TESTS.map((t, i) => btn(`${i + 1}. ${t.name}`, () => void measure(t)));
  const enable = () => {
    for (const b of buttons) b.disabled = !tap || busy;
    pick.disabled = busy;
  };

  const start = async (id: string | null) => {
    try {
      tap?.stop();
      tap = null;
      if (demo) {
        demo.audio = demoAudio();
        demo.audio.set('idle');
        tap = await tapStream(demo.audio.stream);
      } else {
        tap = await openAudio(id);
      }
      const current = await list();
      // The first permission prompt opens the default input; switch to the controller if it exists.
      if (!DEMO && id === null) {
        const flx = [...pick.options].find((o) => /flx10|ddj/i.test(o.text));
        if (flx && !/flx10|ddj/i.test(current)) return void (await start(flx.value));
      }
      const i = tap.info;
      session.audio = { info: i, measurements: {} };
      save();
      lamp('audio', true);
      info.className = '';
      info.textContent = `Słucham: ${i.label || 'wejście domyślne'}. Chrome dostał kanałów: ${i.channelsGranted}. ${i.processingOff ? 'Poprawianie dźwięku wyłączone, czyli dobrze.' : 'Uwaga: przeglądarka nadal zmienia dźwięk.'}`;
      fills = Array.from({ length: i.channelsGranted }, () => ({ fill: el('div', { className: 'fill' }), text: el('span', { className: 'dim' }) }));
      channels.replaceChildren(...fills.map((f, n) => el('div', { className: 'bar' }, `Kanał ${n + 1}`, el('div', { className: 'track' }, f.fill), f.text)));
      showVerdict();
    } catch (e) {
      lamp('audio', false);
      info.className = 'err';
      info.textContent = explain(e, 'mikrofon i wejścia dźwięku');
    }
    enable();
  };
  const list = async () => {
    const label = tap?.info.label ?? '';
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default');
    pick.replaceChildren(...inputs.map((d) => el('option', { value: d.deviceId, textContent: d.label || 'Wejście', selected: d.label === label })));
    pick.hidden = inputs.length === 0;
    return label;
  };

  const measure = async (t: (typeof TESTS)[number]) => {
    if (!tap || !session.audio || busy) return;
    busy = true;
    cancelled = false;
    enable();
    status.hidden = false;
    stop.hidden = false;
    demo?.audio?.set(t.id);
    for (let s = DEMO ? 1 : 8; s > 0 && !cancelled; s--) {
      status.textContent = `${t.text} Pomiar za ${s} s.`;
      await wait(DEMO ? 200 : 1000);
    }
    const samples: number[][] = tap.levels().map(() => []);
    const end = performance.now() + SECONDS * 1000;
    while (performance.now() < end && !cancelled) {
      status.textContent = `${t.text} Mierzę: ${Math.ceil((end - performance.now()) / 1000)} s.`;
      tap.levels().forEach((v, i) => samples[i]?.push(v));
      await wait(50);
    }
    if (!cancelled) {
      session.audio.measurements[t.id] = samples.map((s) => Math.round(percentile(s, 0.9) * 10) / 10);
      save();
      status.textContent = `Gotowe: ${t.name}.`;
    } else status.textContent = 'Pomiar przerwany.';
    demo?.audio?.set('idle');
    stop.hidden = true;
    busy = false;
    enable();
    showVerdict();
  };
  const stop = btn('Przerwij pomiar', () => { cancelled = true; });
  stop.hidden = true;

  const showVerdict = () => {
    const m = session.audio?.measurements ?? {};
    TESTS.forEach((t, i) => { buttons[i]!.textContent = `${m[t.id] ? '✓' : `${i + 1}.`} ${t.name}`; });
    const roles = { master: 'słychać master', 'pre-fader': 'muzyka gra mimo faderu w dole, więc to nie master', none: 'nie słychać muzyki', unknown: 'muzyka jeszcze niesprawdzona' };
    const rows = classifyChannels(m).map((c) =>
      `Kanał ${c.channel}: ${roles[c.role]}; ${c.hasMic === null ? 'mikrofon jeszcze niesprawdzony' : c.hasMic ? 'słychać mikrofon' : 'nie słychać mikrofonu'}`);
    verdict.hidden = rows.length === 0;
    verdict.textContent = rows.join('\n');
  };

  pick.onchange = () => void start(pick.value);
  const draw = () => {
    if (tap && channels.isConnected) tap.levels().forEach((db, i) => {
      const f = fills[i];
      if (!f) return;
      f.fill.style.transform = `scaleX(${Math.min(1, Math.max(0, (db + 70) / 70))})`;
      f.text.textContent = `${Math.round(db)} dB`;
    });
    requestAnimationFrame(draw);
  };
  draw();
  enable();
  showVerdict();

  return el('section', {},
    el('h2', { textContent: 'Dźwięk' }),
    el('p', { textContent: 'Szukamy wejścia, na którym słychać to samo, co z głośników. Dźwięk nie jest nagrywany ani odtwarzany, mierzę tylko jego głośność.' }),
    el('div', { className: 'row' }, btn('Włącz dźwięk', () => void start(null), 'main'), pick), info,
    bars(), channels,
    el('p', { textContent: 'Zrób po kolei cztery pomiary. Każdy ma 8 sekund na przygotowanie i 10 sekund pomiaru. Zmiana wejścia kasuje pomiary.' }),
    el('div', { className: 'row' }, ...buttons, stop), status, verdict);
}
