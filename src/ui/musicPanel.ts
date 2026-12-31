import { FX, FX_TARGETS } from '../control/beatfx';
import type { Command, LogEntry, OutputState } from '../control/link';
import { btn, el } from './dom';

const SECTION_NAMES = { play: 'Granie', break: 'Break', build: 'Build-up', drop: 'DROP' };

/** Tempo, Beat FX, sections and the event log. */
export function musicPanel(send: (c: Command) => void, bindButton: (target: string, short?: string) => HTMLElement) {
  const updates: ((s: OutputState) => void)[] = [];
  const value = (id: string, v: number) => send({ type: 'virtual', id, value: v });
  const press = (id: string) => send({ type: 'press', id });
  const withBind = (node: HTMLElement, id: string) => el('div', {}, node, bindButton(id));

  // Tempo
  const bpm = el('b');
  const beat = el('div', { className: 'beat' });
  const auto = btn('Słuchaj sam', () => press('tempo-auto'));
  updates.push((s) => {
    bpm.textContent = `${s.features.bpm.toFixed(1)} BPM`;
    bpm.className = s.features.sure ? 'on' : 'off';
    beat.style.opacity = String(1 - 0.85 * (s.features.beats % 1));
    auto.hidden = !s.tapped;
  });
  const demoTempo = el('input', { type: 'range', min: '110', max: '140', step: '0.5', value: '124' });
  demoTempo.oninput = () => value('demo-tempo', Number(demoTempo.value));
  const demoRow = el('label', { className: 'field' }, 'Tempo muzyki demo', demoTempo);
  updates.push((s) => { demoRow.hidden = s.settings.audioId !== 'demo'; });
  const tempo = el('section', {}, el('h2', { textContent: 'Tempo i sekcje' }),
    el('div', { className: 'status' }, el('div', {}, 'Tempo', bpm), el('div', {}, 'Beat', beat), el('div', {}, 'Teraz', el('b', { className: 'section' }))),
    el('div', { className: 'row' }, withBind(btn('Nabij tempo (T)', () => press('tap')), 'tap'), btn('× 2', () => press('tempo-double')), btn('÷ 2', () => press('tempo-half')), auto,
      withBind(btn('DROP teraz (D)', () => press('drop')), 'drop')),
    demoRow);
  const section = tempo.querySelector<HTMLElement>('.section')!;
  updates.push((s) => { section.textContent = SECTION_NAMES[s.section]; });

  // Beat FX
  const label = el('b', { className: 'fx-label' });
  const onBtn = btn('Włącz', () => press('fx-on'));
  const select = FX.map((f, i) => {
    const b = btn(f.name, () => value('fx-select', i));
    updates.push((s) => { b.ariaPressed = String(s.fx.selected === i); });
    return withBind(b, `fx-select@${i}`);
  });
  const depth = el('input', { type: 'range', min: '0', max: '1', step: '0.01' });
  let touched = -1e9;
  depth.oninput = () => { touched = performance.now(); value('fx-depth', Number(depth.value)); };
  const target = el('select', {}, ...FX_TARGETS.map((t, i) => el('option', { value: String(i), textContent: t })));
  target.onchange = () => value('fx-target', Number(target.value));
  const parts = ([['drums', 'Drums'], ['vocal', 'Vocal'], ['inst', 'Inst']] as const).map(([id, name], i) => {
    const b = btn(name, () => press(`fx-part-${id}`));
    updates.push((s) => { b.ariaPressed = String(s.fx.parts[i]); });
    return withBind(b, `fx-part-${id}`);
  });
  updates.push((s) => {
    label.textContent = s.fx.label;
    label.classList.toggle('on', s.fx.on);
    onBtn.textContent = s.fx.on ? 'Wyłącz' : 'Włącz';
    onBtn.ariaPressed = String(s.fx.on);
    if (performance.now() - touched > 500) depth.value = String(s.fx.depth);
    if (document.activeElement !== target) target.value = String(s.fx.target);
  });
  const targets = el('div', { className: 'params' }, ...FX_TARGETS.map((t, i) => el('div', {}, `CH SELECT: ${t}`, bindButton(`fx-target@${i}`))),
    ...[1, 2, 3, 4].map((d) => el('div', {}, `Suwak TEMPO, deck ${d}`, bindButton(`deck${d}-tempo`))));
  const fx = el('section', {}, el('h2', { textContent: 'Beat FX' }), label,
    el('p', { className: 'dim', textContent: 'Przed setem ustaw tu to samo, co na kontrolerze. Kontroler mówi tylko „mniej” albo „więcej”, więc wartość liczę sam.' }),
    el('div', { className: 'row' }, ...select),
    el('div', { className: 'row' }, withBind(btn('◄ BEAT', () => press('fx-beat-down')), 'fx-beat-down'), withBind(btn('BEAT ►', () => press('fx-beat-up')), 'fx-beat-up'), withBind(onBtn, 'fx-on')),
    el('div', { className: 'cols' }, el('label', { className: 'field' }, 'LEVEL/DEPTH', depth, bindButton('fx-depth')), el('label', { className: 'field' }, 'Na czym (CH SELECT)', target)),
    'Stemy, na które działa', el('div', { className: 'row' }, ...parts), targets);

  // Event log: something to paste back after a test
  const entries = new Map<number, LogEntry>();
  const list = el('pre', { className: 'log' });
  const line = (e: LogEntry) => `${new Date(e.time).toLocaleTimeString('pl-PL')}  ${e.text}`;
  const copied = el('span', { className: 'dim', ariaLive: 'polite' });
  const copy = btn('Kopiuj dziennik', () => {
    navigator.clipboard.writeText([...entries.values()].map(line).join('\n'))
      .then(() => { copied.textContent = 'Skopiowane.'; }, () => { copied.textContent = 'Zaznacz tekst i skopiuj go ręcznie.'; });
  });
  updates.push((s) => {
    const before = entries.size;
    for (const e of s.log) entries.set(e.id, e);
    if (entries.size !== before) list.textContent = [...entries.values()].slice(-100).reverse().map(line).join('\n');
  });
  const log = el('details', { className: 'more' }, el('summary', { textContent: 'Dziennik zdarzeń' }), el('div', { className: 'row' }, copy, copied), list);
  return { nodes: [tempo, fx], log, update: (s: OutputState) => updates.forEach((u) => u(s)) };
}
