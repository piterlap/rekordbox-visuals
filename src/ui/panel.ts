import './style.css';
import './panel.css';
import { channel, type Command, type DeviceOption, type OutputState } from '../control/link';
import { DEFAULTS, FLUID_PARAMS, type ParamDef, type Settings } from '../control/params';
import { btn, el } from './dom';
import { mixerPanel } from './mixerPanel';

const QUALITY_NAMES = ['najlepsza', 'średnia', 'lekka'];

/** The laptop window: shows the state of the output window and changes its settings. */
export function startPanel(): void {
  const link = channel();
  const send = (c: Command) => link.postMessage(c);
  let settings: Settings = structuredClone(DEFAULTS);
  let state: OutputState | null = null;
  let seenAt = 0;
  let touchedAt = -1e9;
  const change = (edit: (s: Settings) => void) => {
    edit(settings);
    touchedAt = performance.now();
    send({ type: 'settings', settings });
  };
  const refreshers: (() => void)[] = [];

  const slider = (p: ParamDef, get: () => number, set: (s: Settings, v: number) => void) => {
    const input = el('input', { type: 'range', min: String(p.min), max: String(p.max), step: String(p.step) });
    const out = el('output');
    const show = () => {
      const v = get();
      input.value = String(v);
      out.textContent = p.names?.[v] ?? `${Math.round(v * 100)}%`;
    };
    input.oninput = () => { change((s) => set(s, Number(input.value))); show(); };
    refreshers.push(show);
    show();
    return el('label', { className: 'slider' }, el('span', {}, p.label, el('br'), el('small', { textContent: p.hint })), out, input);
  };
  const extra = (id: string, label: string, min: number, max: number, get: () => number, set: (s: Settings, v: number) => void) =>
    slider({ id, label, hint: '', min, max, step: 0.01, default: 1 }, get, set);
  const check = (label: string, get: () => boolean, set: (s: Settings, v: boolean) => void) => {
    const input = el('input', { type: 'checkbox' });
    input.onchange = () => change((s) => set(s, input.checked));
    refreshers.push(() => { input.checked = get(); });
    return el('label', { className: 'check' }, input, label);
  };
  const choice = (label: string, options: () => DeviceOption[], get: () => string, set: (s: Settings, v: string) => void) => {
    const select = el('select');
    let shown = '';
    select.onchange = () => change((s) => set(s, select.value));
    refreshers.push(() => {
      const list = options();
      const sign = JSON.stringify(list);
      if (sign !== shown) {
        shown = sign;
        select.replaceChildren(...list.map((o) => el('option', { value: o.id, textContent: o.label })));
      }
      select.value = get();
      if (select.selectedIndex < 0) select.value = '';
    });
    return el('label', { className: 'field' }, label, select);
  };

  const tile = (name: string) => {
    const value = el('b', { textContent: '…' });
    return { node: el('div', {}, name, value), set: (text: string, cls = '') => { value.textContent = text; value.className = cls; } };
  };
  const tiles = { camera: tile('Kamera'), audio: tile('Dźwięk'), effect: tile('Efekt'), fps: tile('Płynność') };
  const problems = el('div', { ariaLive: 'polite' });
  const retry = btn('Spróbuj ponownie', () => send({ type: 'retry' }));
  retry.hidden = true;
  const bars = (['bass', 'mid', 'high'] as const).map((id, i) => {
    const fill = el('div', { className: 'fill' });
    return { id, fill, row: el('div', { className: 'bar' }, ['Bas', 'Środek', 'Góra'][i]!, el('div', { className: 'track' }, fill)) };
  });

  const open = () => {
    const page = new URL(location.href);
    page.search = '?output';
    if (!window.open(page.href, 'dj-output', 'popup,width=1280,height=720'))
      problems.replaceChildren(el('p', { className: 'err', textContent: 'Chrome zablokował okno. Kliknij ikonę zablokowanego okna przy adresie i zezwól.' }));
  };
  const blackBtn = btn('Czarny ekran (B)', () => send({ type: 'key', key: 'b' }));
  const cleanBtn = btn('Czysta kamera (Spacja)', () => send({ type: 'key', key: ' ' }));
  const demoBtn = btn('Demo bez sprzętu', () => {
    const on = settings.cameraId === 'demo' && settings.audioId === 'demo';
    change((s) => { s.cameraId = s.audioId = on ? '' : 'demo'; });
  });

  const mixer = mixerPanel(send, (on) => { change((s) => { s.midi = on; }); });

  const live = el('div', { className: 'panel', hidden: true },
    el('section', {}, el('div', { className: 'status' }, ...Object.values(tiles).map((t) => t.node)), problems, retry,
      el('div', { className: 'row' }, blackBtn, cleanBtn, demoBtn)),
    el('section', {}, el('h2', { textContent: 'Płyn' }), el('div', { className: 'cols' },
      ...FLUID_PARAMS.map((p) => slider(p, () => settings.params[p.id]!, (s, v) => { s.params[p.id] = v; }))),
      btn('Przywróć ustawienia Płynu', () => { change((s) => { s.params = { ...DEFAULTS.params }; }); refresh(); })),
    mixer.node,
    el('section', {}, el('h2', { textContent: 'Kamera i dźwięk' }), el('div', { className: 'cols' },
      choice('Kamera', () => [{ id: '', label: 'Automatycznie (najpierw iPhone lub GoPro)' }, ...(state?.cameras ?? []), { id: 'demo', label: 'Demo: rysowana postać' }, { id: 'off', label: 'Bez kamery' }],
        () => settings.cameraId, (s, v) => { s.cameraId = v; }),
      choice('Dźwięk', () => [{ id: '', label: 'Automatycznie (najpierw FLX10)' }, ...(state?.microphones ?? []), { id: 'demo', label: 'Demo: sztuczny beat' }, { id: 'off', label: 'Bez dźwięku' }],
        () => settings.audioId, (s, v) => { s.audioId = v; }),
      check('Lustrzane odbicie', () => settings.mirror, (s, v) => { s.mirror = v; }),
      check('Odtwarzaj beat demo na głośnikach', () => settings.monitor, (s, v) => { s.monitor = v; })),
      ...bars.map((b) => b.row)),
    el('details', { className: 'more' }, el('summary', { textContent: 'Ustawienia zaawansowane' }), el('div', { className: 'cols' },
      choice('Obrót kamery', () => [0, 90, 180, 270].map((r) => ({ id: String(r), label: `${r}°` })), () => String(settings.rotate), (s, v) => { s.rotate = Number(v); }),
      choice('Jakość obrazu', () => [{ id: '-1', label: 'Automatyczna' }, ...QUALITY_NAMES.map((n, i) => ({ id: String(i), label: n }))], () => String(settings.quality), (s, v) => { s.quality = Number(v); }),
      extra('brightness', 'Jasność kamery', 0.3, 3, () => settings.brightness, (s, v) => { s.brightness = v; }),
      extra('contrast', 'Kontrast kamery', 0.5, 2, () => settings.contrast, (s, v) => { s.contrast = v; }),
      ...([['left', 'z lewej'], ['right', 'z prawej'], ['top', 'z góry'], ['bottom', 'z dołu']] as const).map(([side, name]) =>
        extra(side, `Pomiń obraz ${name}`, 0, 0.45, () => settings.crop[side], (s, v) => { s.crop[side] = v; })))));
  const intro = el('section', {},
    el('h2', { textContent: 'Uruchom obraz' }),
    el('p', { textContent: 'Otworzy się drugie okno. Zezwól w nim na kamerę i mikrofon, przeciągnij je na TV, kliknij i naciśnij F.' }),
    btn('Otwórz okno obrazu', open, 'main'));

  document.body.replaceChildren(
    el('header', {}, el('h1', { textContent: 'Wizualizacje DJ' }), el('span', { className: 'dim' },
      'W oknie obrazu: ', el('kbd', { textContent: 'F' }), ' pełny ekran, ', el('kbd', { textContent: 'B' }), ' czarny, ', el('kbd', { textContent: 'Spacja' }), ' kamera')),
    el('div', { className: 'panel' }, intro), live);

  const refresh = () => refreshers.forEach((r) => r());
  let shownProblems = '';
  link.onmessage = (e: MessageEvent<OutputState | Command>) => {
    if (e.data.type !== 'state') return;
    const s = (state = e.data);
    seenAt = performance.now();
    live.hidden = false;
    intro.hidden = true;
    mixer.update(s);
    for (const b of bars) b.fill.style.transform = `scaleX(${s.features[b.id]})`;
    // While a slider is being dragged, the panel is right and the echo from the output is old.
    if (performance.now() - touchedAt > 600) { settings = structuredClone(s.settings); refresh(); }

    const source = (t: typeof tiles.camera, x: { ok: boolean; label: string }) => t.set(x.ok ? `✓ ${x.label || 'działa'}` : '✕ brak', x.ok ? 'on' : 'off');
    source(tiles.camera, s.camera);
    source(tiles.audio, s.audio);
    tiles.effect.set(s.black ? 'Czarny ekran' : s.clean ? 'Czysta kamera' : 'Płyn');
    tiles.fps.set(`${s.fps} kl./s, ${QUALITY_NAMES[s.quality]}`, s.fps >= 28 ? 'on' : 'off');
    blackBtn.ariaPressed = String(s.black);
    cleanBtn.ariaPressed = String(s.clean);
    demoBtn.ariaPressed = String(settings.cameraId === 'demo' && settings.audioId === 'demo');
    retry.hidden = !(s.camera.problem || s.audio.problem);
    const lines = [s.camera.problem, s.audio.problem, s.problem,
      s.camera.dark ? 'Obraz z kamery jest za ciemny. Doświetl siebie lub podnieś jasność kamery.' : '',
      s.fullscreen ? '' : 'Okno obrazu nie jest na pełnym ekranie. Kliknij je i naciśnij F.'].filter(Boolean);
    const latency = s.latencyMs === null ? '' : `Opóźnienie dźwięk → obraz, część mierzalna: około ${s.latencyMs} ms.`;
    const sign = [...lines, latency].join('\n');
    if (sign !== shownProblems) {
      shownProblems = sign;
      problems.replaceChildren(...lines.map((t) => el('p', { className: 'warn', textContent: t })), el('p', { className: 'dim', textContent: latency }));
    }
  };
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'b' || (k === ' ' && !(e.target instanceof HTMLElement && e.target.matches('button, input, select, summary')))) {
      e.preventDefault();
      send({ type: 'key', key: k });
    }
  });
  setInterval(() => {
    if (state && performance.now() - seenAt > 3000) { state = null; live.hidden = true; intro.hidden = false; }
  }, 1000);
}
