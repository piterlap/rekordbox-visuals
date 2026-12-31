import { channel, type Command, type OutputState } from '../control/link';
import { EFFECTS, type Settings } from '../control/params';
import { btn, el } from './dom';
import { startOutput } from './output';
import { startPanel } from './panel';

/** One page instead of two windows: a phone puts background tabs to sleep. */
export function startPhone(): void {
  const picture = el('div', { className: 'phone-picture' });
  const panel = el('div');
  const link = channel();
  let settings: Settings | null = null;

  const choice = (label: string, on: (s: Settings) => boolean, set: (s: Settings) => void) => {
    const node = btn(label, () => {
      if (!settings) return;
      const next = structuredClone(settings);
      set(next);
      link.postMessage({ type: 'settings', settings: next } satisfies Command);
      // Tapping again after a refused permission asks again.
      if (on(settings)) link.postMessage({ type: 'retry' } satisfies Command);
    });
    return { node, on };
  };
  // The front camera works like a mirror, the back one does not.
  const camera = (id: string, mirror: boolean) => (s: Settings) => { s.cameraId = id; s.mirror = mirror; };
  const choices = [
    ...EFFECTS.map((e) => choice(e.name, (s) => s.effect === e.id, (s) => { s.effect = e.id; })),
    choice('Zmieniaj automatycznie', (s) => s.auto > 0, (s) => { s.auto = s.auto ? 0 : 16; }),
    choice('Kamera przednia', (s) => s.cameraId === 'front', camera('front', true)),
    choice('Kamera tylna', (s) => s.cameraId === 'back', camera('back', false)),
    choice('Wytnij mnie z tła', (s) => s.cutout, (s) => { s.cutout = !s.cutout; }),
    choice('Postać demo', (s) => s.cameraId === 'demo', camera('demo', true)),
    choice('Muzyka z mikrofonu', (s) => s.audioId === '', (s) => { s.audioId = ''; }),
    choice('Muzyka demo', (s) => s.audioId === 'demo', (s) => { s.audioId = 'demo'; }),
  ];
  const problem = el('p', { className: 'warn', hidden: true });
  link.onmessage = (e: MessageEvent<Command | OutputState>) => {
    if (e.data.type !== 'state') return;
    settings = e.data.settings;
    editing = e.data.editing !== 'none';
    for (const c of choices) c.node.ariaPressed = String(c.on(settings));
    problem.textContent = [e.data.camera.problem, e.data.audio.problem].filter(Boolean).join(' ');
    problem.hidden = !problem.textContent;
  };

  const show = (on: boolean) => document.body.classList.toggle('picture-only', on);
  let editing = false;
  picture.onclick = () => { if (!editing) show(false); };
  document.body.classList.add('phone');
  document.body.replaceChildren(
    picture,
    el('div', { className: 'row' }, ...choices.map((c) => c.node), btn('Tylko obraz', () => show(true))),
    problem,
    el('p', { className: 'dim', textContent: 'Obróć telefon w poziom, żeby kamera objęła całą sylwetkę. Dotknij obrazu, żeby ruszył dźwięk demo. Po „Tylko obraz” dotknięcie wraca do ustawień.' }),
    panel,
  );
  startPanel(panel);
  startOutput(picture);
}
