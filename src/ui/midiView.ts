import { analyze, groupEvents, isSatisfied, keyOf, type Analysis, type Candidate, type RawEvent } from '../diag/detect';
import { demoEvents } from '../diag/demo';
import { STEPS, type Step } from '../diag/steps';
import { listenMidi, parseMidi } from '../input/midi';
import { btn, el, explain, wait } from './dom';
import { lamp } from './lamps';
import { DEMO, save, session } from './store';

const BEHAVIOUR = {
  momentary: 'wysyła sygnał przy każdym naciśnięciu, bez stanu włączone/wyłączone',
  toggle: 'pierwsze naciśnięcie włącza, drugie wyłącza',
  'press-only': 'wysyła tylko naciśnięcie, bez puszczenia',
  separate: 'osobny komunikat na włączenie i wyłączenie',
  unclear: 'jeszcze za mało naciśnięć',
};
const describe = (c: Candidate) =>
  `${c.kind === 'note' ? 'Note' : c.kind === 'cc' ? 'CC' : c.kind} ${c.number}, kanał MIDI ${c.channel}, zakres ${c.min}–${c.max}${c.bits === 14 ? ' (dokładna, 14 bitów)' : ''}`;

export function midiView(): HTMLElement {
  let phase: 'off' | 'initial' | 'ambient' | 'steps' = 'off';
  let index = Math.max(0, STEPS.findIndex((s) => !session.controls[s.id]));
  if (STEPS.every((s) => session.controls[s.id])) index = STEPS.length;
  let events: RawEvent[] = [];
  let startedAt = 0;
  let result: Analysis | null = null;
  let total = 0;
  let dirty = false;
  const recent: string[] = [];

  const where = el('p', { className: 'dim' });
  const bar = el('progress', { max: STEPS.length, value: 0, ariaLabel: 'Postęp kreatora' });
  const task = el('p', { className: 'big', ariaLive: 'polite' });
  const found = el('p', { className: 'found' });
  const live = el('pre', { id: 'live', textContent: 'Tu pojawią się komunikaty z kontrolera.' });
  const help = el('section', { hidden: true },
    el('h2', { textContent: 'Kontroler milczy' }),
    el('ol', {}, ...[
      'Sprawdź, czy na liście portów powyżej jest DDJ-FLX10. Jeśli nie, wypnij i wepnij kabel USB.',
      'Zamknij rekordboxa, odśwież tę stronę, połącz MIDI i porusz gałką.',
      'Jeśli teraz działa, uruchom rekordboxa przy otwartej stronie i sprawdź, czy nadal działa.',
      'Napisz, co wyszło w każdym z tych kroków. Wtedy przygotuję inną drogę.',
    ].map((t) => el('li', { textContent: t }))));

  const context = (step: Step) => ({
    ambient: new Set(session.ambient),
    known: new Map(Object.entries(session.controls)
      .filter(([id, r]) => id !== step.id && r.status === 'ok' && r.message)
      .map(([id, r]) => [keyOf(r.message!), id] as const)),
  });

  const enter = (i: number) => {
    index = Math.min(STEPS.length, Math.max(0, i));
    events = [];
    result = null;
    startedAt = performance.now();
    dirty = true;
    const step = STEPS[index];
    if (DEMO && step) for (const d of demoEvents(step.id))
      setTimeout(() => { if (STEPS[index] === step) receive({ ...d.event, t: performance.now() }); }, 50 + d.delay);
  };

  const finish = (status: 'ok' | 'missing' | 'skipped') => {
    const step = STEPS[index];
    if (!step || phase !== 'steps') return;
    const r = status === 'skipped' ? null : result;
    session.controls[step.id] = {
      status: status === 'ok' && !r?.best ? 'missing' : status,
      message: status === 'ok' ? r?.best ?? null : null,
      behaviour: status === 'ok' ? r?.behaviour ?? null : null,
      duplicateOf: status === 'ok' ? r?.duplicateOf ?? null : null,
      others: (r?.candidates ?? []).filter((c) => status !== 'ok' || c !== r?.best).slice(0, 8),
      raw: status === 'skipped' ? [] : events.slice(0, 80).map((e) => [Math.round(e.t - startedAt), ...e.data]),
    };
    save();
    if (status === 'missing' && total === 0) help.hidden = false;
    enter(index + 1);
  };
  const skipSection = () => {
    const name = STEPS[index]?.section;
    while (STEPS[index]?.section === name && name) finish('skipped');
  };

  const receive = (e: RawEvent) => {
    total++;
    if (session.midi) session.midi.total++;
    lamp('midi', true);
    help.hidden = true;
    const m = parseMidi(e.data);
    if (m) {
      recent.unshift(`${m.kind === 'note' ? (m.value ? 'Note On ' : 'Note Off') : m.kind.toUpperCase().padEnd(8)}  kanał ${String(m.channel).padStart(2)}  numer ${String(m.number).padStart(3)}  wartość ${m.value}`);
      recent.length = Math.min(recent.length, 9);
      if (phase === 'initial') session.initialMessages.push(e.data);
      else if (phase !== 'off') events.push(e);
      // The jog wheels can stream for a long time; keep the wizard responsive.
      if (events.length > 4000) events.splice(0, 2000);
    }
    dirty = true;
  };

  const nav = {
    next: btn('Dalej', () => finish('ok'), 'main'),
    none: btn('Nic nie przyszło', () => finish('missing')),
    redo: btn('Powtórz', () => enter(index)),
    back: btn('Wstecz', () => enter(index - 1)),
    skip: btn('Pomiń krok', () => finish('skipped')),
    skipAll: btn('Pomiń całą część', skipSection),
  };
  const navRow = el('div', { className: 'row', hidden: true }, ...Object.values(nav));

  const connect = async () => {
    connectBtn.disabled = true;
    try {
      if (DEMO) session.midi = { ports: ['DEMO'], total: 0 };
      else {
        session.midi = { ports: [], total: 0 };
        await listenMidi(receive, (names) => {
          session.midi!.ports = names;
          ports.textContent = names.length ? `Porty: ${names.join(', ')}` : 'Chrome nie widzi żadnego urządzenia MIDI.';
          lamp('midi', names.length > 0);
        });
      }
      session.initialMessages = [];
      phase = 'initial';
      task.textContent = 'Przez chwilę niczego nie dotykaj. Sprawdzam, co kontroler wysyła sam.';
      await wait(DEMO ? 100 : 3000);
      phase = 'ambient';
      events = [];
      await wait(DEMO ? 100 : 5000);
      session.ambient = groupEvents(events).filter((g) => g.points.length >= 3).map((g) => keyOf(g.cand));
      phase = 'steps';
      navRow.hidden = false;
      save();
      enter(index);
    } catch (e) {
      connectBtn.disabled = false;
      task.textContent = '';
      found.className = 'found err';
      found.textContent = 'requestMIDIAccess' in navigator ? explain(e, 'MIDI') : 'Ta przeglądarka nie obsługuje MIDI. Otwórz stronę w Google Chrome.';
    }
  };
  const connectBtn = btn('Połącz MIDI', () => void connect(), 'main');
  const ports = el('span', { className: 'dim' });

  const render = () => {
    const step = STEPS[index];
    live.textContent = recent.join('\n') || 'Tu pojawią się komunikaty z kontrolera.';
    if (phase !== 'steps') return;
    bar.value = index;
    nav.back.disabled = index === 0;
    for (const b of [nav.next, nav.none, nav.redo, nav.skip, nav.skipAll]) b.disabled = !step;
    if (!step) {
      where.textContent = 'Koniec kreatora';
      task.textContent = 'Kontroler sprawdzony. Przejdź do pytań.';
      found.textContent = '';
      return;
    }
    where.textContent = `${step.section}: krok ${index + 1} z ${STEPS.length}`;
    task.textContent = step.text;
    result = analyze(step.kind, events, context(step));
    const good = isSatisfied(step.kind, result);
    nav.next.disabled = !result.best;
    found.className = `found ${good ? 'good' : 'warn'}`;
    if (!result.best) found.textContent = events.length ? 'Coś przyszło, ale nie wygląda na tę kontrolkę.' : 'Czekam na ruch…';
    else if (result.duplicateOf) found.textContent = `To wygląda na kontrolkę z innego kroku: ${STEPS.find((s) => s.id === result!.duplicateOf)?.label}. Jeśli ruszasz właściwą, kliknij „Dalej”.`;
    else found.textContent = `Wykryto: ${describe(result.best)}${result.behaviour ? `. ${BEHAVIOUR[result.behaviour]}` : ''}`;
  };

  // Moves on by itself once the right control was seen and everything went quiet.
  setInterval(() => {
    if (dirty) { dirty = false; render(); }
    const step = STEPS[index];
    if (phase !== 'steps' || !step || !result || !root.isConnected) return;
    const last = events.at(-1)?.t;
    if (last === undefined || performance.now() - last < (DEMO ? 150 : step.quietMs)) return;
    if (isSatisfied(step.kind, result)) finish('ok');
  }, 80);

  const root = el('div', {},
    el('section', {},
      el('h2', { textContent: 'Kontroler' }),
      el('p', { textContent: 'Ścisz głośniki. Uruchom rekordboxa i załaduj utwory na deck 1 i 2. Kreator sam przechodzi dalej, gdy rozpozna ruch. Niczego nie wysyła do kontrolera.' }),
      el('div', { className: 'row' }, connectBtn, ports),
      where, bar, task, found, navRow),
    help,
    el('section', {}, el('h2', { textContent: 'Komunikaty na żywo' }), live));
  return root;
}
