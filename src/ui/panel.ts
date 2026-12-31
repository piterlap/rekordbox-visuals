import './style.css';
import './panel.css';
import { channel, type Command, type DeviceOption, type OutputState } from '../control/link';
import { AUTO_BARS, DEFAULTS, EFFECTS, type ParamDef, type Settings, STYLE_NAMES } from '../control/params';
import { btn, el } from './dom';
import { mixerPanel } from './mixerPanel';
import { partyPanel } from './partyPanel';
import { presetPanel } from './presetPanel';
import { musicPanel } from './musicPanel';

const QUALITY_NAMES = ['najlepsza', 'średnia', 'lekka'];

/** The laptop window: shows the state of the output window and changes its settings. */
const PHONE_CAMERAS = [{ id: 'front', label: 'Przednia kamera telefonu' }, { id: 'back', label: 'Tylna kamera telefonu' }];

export function startPanel(host?: HTMLElement): void {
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

  const open = async () => {
    const page = new URL(location.href);
    page.search = '?output';
    // With a TV connected, Chrome can put the window straight on it.
    let place = 'width=1280,height=720';
    try {
      const all = await (window as Window & { getScreenDetails?: () => Promise<{ screens: { availLeft: number; availTop: number; availWidth: number; availHeight: number; isInternal: boolean }[] }> }).getScreenDetails?.();
      const tv = all && all.screens.length > 1 ? all.screens.find((x) => !x.isInternal) : undefined;
      if (tv) place = `left=${tv.availLeft},top=${tv.availTop},width=${tv.availWidth},height=${tv.availHeight}`;
    } catch { /* not allowed: the window opens here */ }
    if (!window.open(page.href, 'dj-output', `popup,${place}`))
      problems.replaceChildren(el('p', { className: 'err', textContent: 'Chrome zablokował okno. Kliknij przycisk jeszcze raz. Jeśli to nie pomoże, kliknij ikonę zablokowanego okna przy adresie i zezwól.' }));
  };
  const blackBtn = btn('Czarny ekran (B)', () => send({ type: 'key', key: 'b' }));
  const cleanBtn = btn('Czysta kamera (Spacja)', () => send({ type: 'key', key: ' ' }));
  const demoBtn = btn('Demo bez sprzętu', () => {
    const on = settings.cameraId === 'demo' && settings.audioId === 'demo';
    change((s) => { s.cameraId = s.audioId = s.mic.source = on ? '' : 'demo'; });
  });

  const micBtn = btn('Mikrofon (M)', () => send({ type: 'key', key: 'm' }));
  const micLevel = el('div', { className: 'fill' });
  const micNote = el('p', { className: 'dim', ariaLive: 'polite' });
  const micSlider = (id: 'sensitivity' | 'height' | 'thickness' | 'glow' | 'position' | 'dim', label: string, min: number, max: number) =>
    extra(id, label, min, max, () => settings.mic[id], (s, v) => { s.mic[id] = v; });
  const micSection = el('section', {}, el('h2', { textContent: 'Mikrofon: czerwona fala' }),
    el('div', { className: 'cols' },
      choice('Skąd brać głos', () => [{ id: '', label: 'Z muzyki (mikrofon w FLX10)' }, ...(state?.microphones ?? []), { id: 'demo', label: 'Demo: sztuczny głos' }, { id: 'off', label: 'Bez fali głosu' }],
        () => settings.mic.source, (s, v) => { s.mic.source = v; }),
      choice('Kształt', () => [{ id: 'line', label: 'Linia' }, { id: 'mirror', label: 'Lustrzana fala' }, { id: 'circle', label: 'Okrąg wokół mnie' }],
        () => settings.mic.variant, (s, v) => { s.mic.variant = v as Settings['mic']['variant']; }),
      check('Pokazuj od razu, gdy mówię (tylko osobne wejście)', () => settings.mic.auto, (s, v) => { s.mic.auto = v; })),
    el('div', { className: 'bar' }, 'Głos', el('div', { className: 'track' }, micLevel)), micNote,
    el('details', {}, el('summary', { textContent: 'Wygląd fali' }), el('div', { className: 'cols' },
      micSlider('sensitivity', 'Czułość', 0.2, 3), micSlider('height', 'Wysokość', 0.2, 1.5), micSlider('thickness', 'Grubość', 0.3, 3),
      micSlider('glow', 'Poświata', 0, 2), micSlider('position', 'Pozycja od góry', 0.2, 0.8), micSlider('dim', 'Przygaszenie tła', 0, 1))));
  const mixer = mixerPanel(send, (on) => { change((s) => { s.midi = on; }); }, host ?? document.body);
  const presets = presetPanel(() => settings, (next) => { change((s) => Object.assign(s, structuredClone(next))); refresh(); }, mixer.bindButton);
  refreshers.push(presets.refresh);
  const party = partyPanel();
  const music = musicPanel(send, mixer.bindButton);

  const effectBtns = EFFECTS.map((e, i) => {
    const b = btn(host ? e.name : `${e.name} (${i + 1})`, () => { change((s) => { s.effect = e.id; }); refresh(); });
    refreshers.push(() => { b.ariaPressed = String(settings.effect === e.id); });
    return b;
  });

  const styleBtns = STYLE_NAMES.map((name, i) => {
    // Drawn figures look best without the room; a file on the disk cannot cut it out.
    const b = btn(name, () => { change((s) => { s.style = i; if (i && location.protocol !== 'file:') s.cutout = true; }); refresh(); });
    refreshers.push(() => { b.ariaPressed = String(settings.style === i); });
    return b;
  });
  const me = el('section', {}, el('h2', { textContent: 'Jak mnie narysować' }),
    el('p', { className: 'dim', textContent: 'Zmienia Twój obraz, zanim trafi do efektów. Smugi, płomienie i kafelki dostają wtedy np. same kontury zamiast prawdziwej twarzy.' }),
    host ? '' : el('div', { className: 'row' }, ...styleBtns),
    el('div', { className: 'cols' }, extra('lines', 'Grubość linii i kropek', 0.5, 3, () => settings.lines, (s, v) => { s.lines = v; }),
      check('Wytnij mnie z tła (chowa pokój i ludzi za mną)', () => settings.cutout, (s, v) => { s.cutout = v; })));

  const editBtns = ([['faces', 'Przesuń twarze'], ['dark', 'Zgaś poza drzewami'], ['light', 'Zapal z powrotem'], ['corners', 'Narożniki obrazu']] as const).map(([mode, label]) => {
    const b = btn(label, () => send({ type: 'edit', mode: state?.editing === mode ? 'none' : mode }));
    return { mode, b };
  });
  const editHelp = el('p', { className: 'learn-title', ariaLive: 'polite' });
  const EDIT_HELP = {
    none: '', faces: 'Przeciągnij twarze na pnie. Kółko myszy nad twarzą zmienia jej wielkość.',
    dark: 'Zamaluj na obrazie miejsca, gdzie nie ma świecić. Kółko myszy zmienia pędzel.', light: 'Maluj miejsca, które mają znowu świecić.',
    corners: 'Przeciągnij żółte kropki tak, żeby siatka na ścianie była prosta.',
  };
  const brush = el('input', { type: 'range', min: '0.01', max: '0.3', step: '0.01', value: '0.05' });
  brush.oninput = () => send({ type: 'brush', radius: Number(brush.value) });
  const projector = el('section', {}, el('h2', { textContent: 'Projektor i drzewa' }),
    el('p', { className: 'dim', textContent: host ? 'Wybierz, co zmieniasz, i rysuj palcem po obrazie u góry.' : 'Wybierz, co zmieniasz, i rysuj myszą w oknie obrazu. Efekt od razu widać na drzewach.' }),
    check('Tryb drzewa: czarne tło i mocne kolory (działa z każdym efektem)', () => settings.projector, (s, v) => { s.projector = v; }),
    el('div', { className: 'row' }, ...editBtns.map((x) => x.b)), editHelp,
    el('label', { className: 'field' }, 'Pędzel', brush),
    el('div', { className: 'row' },
      btn('Rozstaw twarze równo', () => change((s) => { s.faces = null; })), btn('Świeć wszędzie', () => { send({ type: 'edit', mode: 'none' }); change((s) => { s.mask = ''; }); }),
      btn('Wyprostuj narożniki', () => change((s) => { s.corners = DEFAULTS.corners; }))));

  const live = el('div', { className: 'panel', hidden: true },
    el('section', {}, el('div', { className: 'status' }, ...Object.values(tiles).map((t) => t.node)), problems, retry,
      el('div', { className: 'row' }, blackBtn, cleanBtn, micBtn, demoBtn)),
    el('section', {}, el('h2', { textContent: 'Efekt' }), el('div', { className: 'row' }, ...effectBtns),
      el('div', { className: 'cols' }, choice('Zmieniaj efekty automatycznie', () => AUTO_BARS.map((n) => ({ id: String(n), label: n ? `Co ${n} ${n === 32 || n === 64 ? 'takty' : 'taktów'}` : 'Nie, zmieniam sam' })),
        () => String(settings.auto), (s, v) => { s.auto = Number(v); })),
      ...EFFECTS.map((e) => {
        const box = el('div', {}, el('div', { className: 'cols' },
          ...e.params.map((p) => slider(p, () => settings.params[p.id]!, (s, v) => { s.params[p.id] = v; }))),
          btn(`Przywróć ustawienia: ${e.name}`, () => { change((s) => { for (const p of e.params) s.params[p.id] = p.default; }); refresh(); }));
        refreshers.push(() => { box.hidden = settings.effect !== e.id; });
        return box;
      })),
    me,
    host ? '' : party.nodes[0]!,
    presets.node,
    ...music.nodes,
    projector,
    mixer.node,
    micSection,
    el('section', {}, el('h2', { textContent: 'Kamera i dźwięk' }), el('div', { className: 'cols' },
      choice('Kamera', () => [{ id: '', label: 'Automatycznie (najpierw iPhone lub GoPro)' }, ...(host ? PHONE_CAMERAS : []), ...(state?.cameras ?? []), { id: 'demo', label: 'Demo: rysowana postać' }, { id: 'off', label: 'Bez kamery' }],
        () => settings.cameraId, (s, v) => { s.cameraId = v; }),
      choice('Dźwięk', () => [{ id: '', label: 'Automatycznie (najpierw FLX10)' }, ...(state?.microphones ?? []), { id: 'demo', label: 'Demo: sztuczny beat' }, { id: 'off', label: 'Bez dźwięku' }],
        () => settings.audioId, (s, v) => { s.audioId = v; }),
      check('Lustrzane odbicie', () => settings.mirror, (s, v) => { s.mirror = v; }),
      check('Odtwarzaj beat demo na głośnikach', () => settings.monitor, (s, v) => { s.monitor = v; })),
      ...bars.map((b) => b.row)),
    party.nodes[1]!,
    music.log,
    el('details', { className: 'more' }, el('summary', { textContent: 'Ustawienia zaawansowane' }), el('div', { className: 'cols' },
      choice('Obrót kamery', () => [0, 90, 180, 270].map((r) => ({ id: String(r), label: `${r}°` })), () => String(settings.rotate), (s, v) => { s.rotate = Number(v); }),
      choice('Jakość obrazu', () => [{ id: '-1', label: 'Automatyczna' }, ...QUALITY_NAMES.map((n, i) => ({ id: String(i), label: n }))], () => String(settings.quality), (s, v) => { s.quality = Number(v); }),
      extra('brightness', 'Jasność kamery', 0.3, 3, () => settings.brightness, (s, v) => { s.brightness = v; }),
      extra('contrast', 'Kontrast kamery', 0.5, 2, () => settings.contrast, (s, v) => { s.contrast = v; }),
      ...([['left', 'z lewej'], ['right', 'z prawej'], ['top', 'z góry'], ['bottom', 'z dołu']] as const).map(([side, name]) =>
        extra(side, `Pomiń obraz ${name}`, 0, 0.45, () => settings.crop[side], (s, v) => { s.crop[side] = v; })))));
  const intro = el('section', {},
    el('h2', { textContent: 'Uruchom obraz' }),
    el('p', { textContent: 'Otworzy się drugie okno. Zezwól w nim na kamerę i mikrofon, kliknij je i naciśnij F. Jeśli nie otworzy się od razu na TV, przeciągnij je tam.' }),
    btn('Otwórz okno obrazu', open, 'main'));

  (host ?? document.body).replaceChildren(
    host ? '' : el('header', {}, el('h1', { textContent: 'Wizualizacje DJ' }), el('span', { className: 'dim' },
      'W oknie obrazu: ', el('kbd', { textContent: '1' }), ' ', el('kbd', { textContent: '2' }), ' ', el('kbd', { textContent: '3' }), ' ', el('kbd', { textContent: '4' }), ' ', el('kbd', { textContent: '5' }), ' efekty, ', el('kbd', { textContent: 'F' }), ' pełny ekran, ', el('kbd', { textContent: 'B' }), ' czarny, ', el('kbd', { textContent: 'Spacja' }), ' kamera, ', el('kbd', { textContent: 'M' }), ' mikrofon, ', el('kbd', { textContent: 'T' }), ' nabij tempo, ', el('kbd', { textContent: 'D' }), ' drop, ', el('kbd', { textContent: '←' }), ' ', el('kbd', { textContent: '→' }), ' preset')),
    host ? '' : el('div', { className: 'panel' }, intro), live);

  const refresh = () => refreshers.forEach((r) => r());
  let shownProblems = '';
  link.onmessage = (e: MessageEvent<OutputState | Command>) => {
    if (e.data.type !== 'state') return;
    const s = (state = e.data);
    seenAt = performance.now();
    live.hidden = false;
    intro.hidden = true;
    mixer.update(s);
    music.update(s);
    party.update(s);
    for (const b of bars) b.fill.style.transform = `scaleX(${s.features[b.id]})`;
    // While a slider is being dragged, the panel is right and the echo from the output is old.
    if (performance.now() - touchedAt > 600) { settings = structuredClone(s.settings); refresh(); }

    const source = (t: typeof tiles.camera, x: { ok: boolean; label: string }) => t.set(x.ok ? `✓ ${x.label || 'działa'}` : '✕ brak', x.ok ? 'on' : 'off');
    source(tiles.camera, s.camera);
    source(tiles.audio, s.audio);
    tiles.effect.set(s.black ? 'Czarny ekran' : s.clean ? 'Czysta kamera' : EFFECTS.find((x) => x.id === s.settings.effect)!.name);
    for (const x of editBtns) x.b.ariaPressed = String(s.editing === x.mode);
    editHelp.textContent = EDIT_HELP[s.editing];
    tiles.fps.set(`${s.fps} kl./s, ${QUALITY_NAMES[s.quality]}`, s.fps >= 28 ? 'on' : 'off');
    blackBtn.ariaPressed = String(s.black);
    micBtn.ariaPressed = String(s.mic.on);
    micLevel.style.transform = `scaleX(${s.mic.level * s.mic.open})`;
    const from = s.settings.mic.source;
    micNote.textContent = from === '' ? 'Głos jest tu zmieszany z muzyką, więc muzyka też trochę porusza falą. Najmniej przy TALKOVER. Sam głos da dopiero osobne wejście.'
      : from === 'off' ? '' : s.mic.ok ? `Słucham: ${s.mic.label}. ${s.mic.on || s.settings.mic.auto ? '' : 'Naciśnij M, żeby włączyć falę.'}` : '';
    cleanBtn.ariaPressed = String(s.clean);
    demoBtn.ariaPressed = String(settings.cameraId === 'demo' && settings.audioId === 'demo');
    retry.hidden = !(s.camera.problem || s.audio.problem || s.mic.problem);
    const lines = [s.camera.problem, s.audio.problem, s.mic.problem, s.cutout.problem, s.problem,
      s.camera.dark ? 'Obraz z kamery jest za ciemny. Doświetl siebie lub podnieś jasność kamery.' : '',
      s.fullscreen ? '' : 'Okno obrazu nie jest na pełnym ekranie. Kliknij je i naciśnij F.'].filter(Boolean);
    const cut = s.cutout.on && !s.cutout.problem ? (s.cutout.ready ? `Wycięcie z tła: ${Math.round(s.cutout.ms)} ms na jedną maskę. ` : 'Wczytuję wycięcie z tła (około 10 MB, tylko raz)… ') : '';
    const latency = cut + (s.latencyMs === null ? '' : `Opóźnienie dźwięk → obraz, część mierzalna: około ${s.latencyMs} ms.`);
    const sign = [...lines, latency].join('\n');
    if (sign !== shownProblems) {
      shownProblems = sign;
      problems.replaceChildren(...lines.map((t) => el('p', { className: 'warn', textContent: t })), el('p', { className: 'dim', textContent: latency }));
    }
  };
  // On a phone the picture is on this page and handles keys itself.
  if (!host) addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const typing = e.target instanceof HTMLElement && e.target.matches('select, input');
    if (e.target instanceof HTMLElement && e.target.matches('input[type=text]')) return;
    if (k === 'b' || (/^[1-5]$/.test(k) && !typing) || (/^([mtd]|arrowleft|arrowright)$/.test(k) && !typing) || (k === ' ' && !(e.target instanceof HTMLElement && e.target.matches('button, input, select, summary')))) {
      e.preventDefault();
      send({ type: 'key', key: k });
    }
  });
  setInterval(() => {
    if (state && performance.now() - seenAt > 3000) { state = null; live.hidden = true; intro.hidden = false; }
  }, 1000);
}
