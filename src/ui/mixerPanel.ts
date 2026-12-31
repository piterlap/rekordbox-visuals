import type { Command, OutputState } from '../control/link';
import { bindingsFromReport, describe, isButton, type Binding } from '../control/mapping';
import { FX, FX_TARGETS } from '../control/beatfx';
import { CHANNELS, KNOBS, STEMS } from '../control/mixer';
import { ALL_PARAMS } from '../control/params';
import { btn, el } from './dom';

const ASSIGN = [['0', 'A'], ['0.5', 'THRU'], ['1', 'B']] as const;

const OTHER: Record<string, string> = {
  tap: 'nabijanie tempa', 'preset-prev': 'poprzedni preset', 'preset-next': 'następny preset', drop: 'przycisk DROP', 'fx-on': 'BEAT FX ON/OFF', 'fx-depth': 'LEVEL/DEPTH', 'fx-beat-down': 'BEAT ◄', 'fx-beat-up': 'BEAT ►',
  'fx-part-drums': 'FX PART SELECT: Drums', 'fx-part-vocal': 'FX PART SELECT: Vocal', 'fx-part-inst': 'FX PART SELECT: Inst',
};

function nameOf(target: string): string {
  const param = ALL_PARAMS.find((p) => target === `param:${p.id}`);
  if (param) return `suwak „${param.label}”`;
  if (OTHER[target]) return OTHER[target]!;
  if (target.startsWith('fx-select@')) return `Beat FX ${FX[Number(target.at(-1))]!.name}`;
  if (target.startsWith('fx-target@')) return `CH SELECT: ${FX_TARGETS[Number(target.at(-1))]}`;
  if (target.endsWith('-tempo')) return `suwak TEMPO na decku ${target[4]}`;
  if (target === 'mic-toggle') return 'pad włączający mikrofon';
  if (target.startsWith('mic@')) return `mikrofon ${['OFF', 'ON', 'TALKOVER'][Number(target[4])]}`;
  if (target === 'stems-reset') return 'przycisk „Wszystkie stemy”';
  if (target === 'crossfader') return 'crossfader';
  const [id = '', position] = target.split('@');
  const ch = id.match(/\d/)?.[0];
  if (position !== undefined) return `przełącznik kanału ${ch}, pozycja ${ASSIGN.find(([v]) => v === position)?.[1]}`;
  const part = id.split('-')[1];
  const stem = STEMS.find(([s]) => s === part && id.startsWith('deck'));
  return stem ? `${stem[2]} na decku ${ch}` : `${KNOBS.find(([k]) => k === part)?.[1]} na kanale ${ch}`;
}

/** Virtual mixer: shows the real controller, or replaces it when there is none. */
export function mixerPanel(send: (c: Command) => void, connect: (on: boolean) => void, root: HTMLElement) {
  let state: OutputState | null = null;
  let selected: string | null = null;
  const touched = new Map<string, number>();
  const updates: ((s: OutputState) => void)[] = [];

  const bindButton = (target: string, short = '') => {
    const b = btn('', () => {
      selected = target;
      send({ type: 'learn', target });
    }, 'bind');
    b.ariaLabel = `Przypisz: ${nameOf(target)}`;
    updates.push((s) => {
      const has = s.bindings[target];
      b.textContent = s.learning === target ? 'rusz…' : has ? `${short}${has.kind === 'note' ? 'N' : 'CC'} ${has.number}` : `${short}przypisz`;
      b.classList.toggle('pulse', s.learning === target);
      b.classList.toggle('has', !!has);
    });
    return b;
  };

  const range = (id: string, label: string) => {
    const input = el('input', { type: 'range', min: '0', max: '1', step: '0.01', ariaLabel: nameOf(id) });
    const name = el('span');
    const move = (v: number) => { touched.set(id, performance.now()); send({ type: 'virtual', id, value: v }); };
    input.oninput = () => {
      const v = Number(input.value);
      // Knobs click into the middle, like the real ones.
      if (!id.endsWith('fader') && Math.abs(v - 0.5) < 0.04) input.value = '0.5';
      move(Number(input.value));
    };
    if (!id.endsWith('-fader')) input.ondblclick = () => { input.value = '0.5'; move(0.5); };
    updates.push((s) => {
      if (performance.now() - (touched.get(id) ?? -1e9) > 500) input.value = String(s.mixer.values[id]);
      name.textContent = s.mixer.known.includes(id) ? label : `${label} ?`;
      name.title = s.mixer.known.includes(id) ? '' : 'pozycja jeszcze nieznana';
    });
    return el('div', { className: 'knob' }, name, input, bindButton(id));
  };

  const toggle = (id: string, letter: string) => {
    const b = btn(letter, () => send({ type: 'press', id }), 'stem');
    b.ariaLabel = nameOf(id);
    updates.push((s) => { b.ariaPressed = String(s.mixer.values[id]! > 0.5); });
    return el('div', {}, b, bindButton(id));
  };

  const channel = (ch: number) => {
    const heard = el('div', { className: 'fill' });
    updates.push((s) => { heard.style.transform = `scaleX(${s.mixer.mix.channels[ch - 1]})`; });
    const sides = ASSIGN.map(([v, name]) => {
      const b = btn(name, () => send({ type: 'virtual', id: `ch${ch}-assign`, value: Number(v) }), 'side');
      updates.push((s) => { b.ariaPressed = String(s.mixer.values[`ch${ch}-assign`] === Number(v)); });
      return el('div', {}, b, bindButton(`ch${ch}-assign@${v}`));
    });
    return el('div', { className: 'channel' },
      el('h3', { textContent: `Kanał ${ch}` }),
      el('div', { className: 'heard', title: 'słyszalność kanału' }, heard),
      el('div', { className: 'three' }, ...STEMS.map(([id, letter]) => toggle(`deck${ch}-${id}`, letter))),
      ...KNOBS.map(([id, label]) => range(`ch${ch}-${id}`, label)),
      el('div', { className: 'three' }, ...sides));
  };

  // Assignment editor
  const title = el('p', { className: 'learn-title', ariaLive: 'polite' });
  const edit = (change: (b: Binding) => void) => {
    const b = selected && state?.bindings[selected];
    if (!b) return;
    const next = { ...b };
    change(next);
    send({ type: 'bind', target: selected!, binding: next });
  };
  const flag = (label: string, get: (b: Binding) => boolean, set: (b: Binding, on: boolean) => void) => {
    const input = el('input', { type: 'checkbox' });
    input.onchange = () => edit((b) => set(b, input.checked));
    return { input, get, node: el('label', { className: 'check' }, input, label) };
  };
  const limit = (label: string, key: 'from' | 'to') => {
    const input = el('input', { type: 'range', min: '0', max: '1', step: '0.05' });
    input.onchange = () => edit((b) => { b[key] = Number(input.value); });
    return { input, key, node: el('label', { className: 'field' }, label, input) };
  };
  const flags = [
    flag('Odwróć', (b) => b.invert, (b, on) => { b.invert = on; }),
    flag('Środek gałki = zero', (b) => b.center, (b, on) => { b.center = on; }),
    flag('Przycisk wysyła osobno włączenie i wyłączenie', (b) => b.button === 'state', (b, on) => { b.button = on ? 'state' : 'press'; }),
  ] as const;
  const limits = [limit('Najmniej', 'from'), limit('Najwięcej', 'to')];
  const remove = btn('Usuń przypisanie', () => { if (selected) send({ type: 'bind', target: selected, binding: null }); });
  const cancel = btn('Zamknij', () => { selected = null; send({ type: 'learn', target: null }); });
  const editor = el('div', { className: 'editor', hidden: true }, title,
    el('div', { className: 'cols' }, ...flags.map((f) => f.node), ...limits.map((l) => l.node)), el('div', { className: 'row' }, remove, cancel));

  // Controller connection
  const status = el('p', { className: 'dim', ariaLive: 'polite' });
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  const note = el('p', { ariaLive: 'polite' });
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      const bindings = bindingsFromReport(JSON.parse(await f.text()));
      const count = Object.keys(bindings).length;
      if (!count) throw new Error('W raporcie nie ma żadnej rozpoznanej gałki.');
      send({ type: 'bindings', bindings });
      note.className = 'good';
      note.textContent = `Wczytano przypisania z raportu: ${count}.`;
    } catch (e) {
      note.className = 'err';
      note.textContent = e instanceof SyntaxError ? 'Tego pliku nie da się odczytać. Wybierz midi-flx10.json.' : (e as Error).message;
    }
  };
  const connectBtn = btn('Połącz kontroler', () => connect(true));
  const assignBtn = btn('Przypisz gałki', () => {
    const on = root.classList.toggle('assigning');
    assignBtn.ariaPressed = String(on);
    if (!on) { selected = null; send({ type: 'learn', target: null }); }
  });
  const params = el('div', { className: 'params' }, ...ALL_PARAMS.map((p) => el('div', {}, p.label, bindButton(`param:${p.id}`))),
    ...([['mic@1', 'Mikrofon ON'], ['mic@2', 'TALKOVER'], ['mic@0', 'Mikrofon OFF'], ['mic-toggle', 'Pad: mikrofon']] as const).map(([id, name]) => el('div', {}, name, bindButton(id))));

  const node = el('section', { className: 'mixer' },
    el('h2', { textContent: 'Mikser i stemy' }),
    el('p', { className: 'dim', textContent: 'Bez kontrolera ruszaj suwakami tutaj. Niebieski pasek pokazuje, jak mocno słychać kanał. Znak „?” oznacza pozycję, której jeszcze nie znam. Dwuklik ustawia gałkę na środku.' }),
    el('div', { className: 'channels' }, ...CHANNELS.map(channel)),
    el('div', { className: 'cross' }, range('crossfader', 'Crossfader A ↔ B')),
    el('div', { className: 'row' },
      el('div', {}, btn('Włącz wszystkie stemy', () => send({ type: 'press', id: 'stems-reset' })), bindButton('stems-reset')),
      connectBtn, assignBtn, btn('Wczytaj raport z testu', () => file.click()), file),
    params, editor, status, note);

  const update = (s: OutputState) => {
    state = s;
    for (const u of updates) u(s);
    connectBtn.hidden = s.midi.ports.length > 0;
    const unknown = Object.keys(s.bindings).some((id) => id.includes('ch') && !id.includes('@') && !s.mixer.known.includes(id));
    status.textContent = s.midi.problem || (s.midi.ports.length
      ? `Kontroler: ${s.midi.ports.join(', ')}. ${unknown ? 'Porusz raz każdą gałką i faderem, żebym poznał ich pozycje. ' : ''}${s.midi.last}`
      : s.settings.midi ? 'Chrome nie widzi kontrolera. Sprawdź kabel USB.' : '');
    editor.hidden = !selected;
    if (!selected) return;
    const b = s.bindings[selected];
    const position = selected.includes('@');
    const button = isButton(selected);
    title.textContent = s.learning === selected
      ? `Rusz teraz na kontrolerze: ${nameOf(selected)}.${s.midi.ports.length ? '' : ' Najpierw połącz kontroler.'}`
      : `${nameOf(selected)}: ${b ? describe(b) : 'brak przypisania'}`;
    const shared = b && Object.entries(s.bindings).find(([id, o]) => id !== selected && o.kind === b.kind && o.channel === b.channel && o.number === b.number && o.value === b.value);
    if (shared && s.learning !== selected) title.textContent += `. Uwaga: tę samą kontrolkę ma też ${nameOf(shared[0])}.`;
    remove.hidden = !b;
    flags.forEach((f, i) => {
      f.node.hidden = !b || position || (i === 2 ? !button : button);
      if (b) f.input.checked = f.get(b);
    });
    for (const l of limits) {
      l.node.hidden = !b || position || button;
      if (b && document.activeElement !== l.input) l.input.value = String(b[l.key]);
    }
  };
  return { node, update, bindButton };
}
