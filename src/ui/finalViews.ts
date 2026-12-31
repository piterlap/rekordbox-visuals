import { summarize, toJson } from '../diag/report';
import { QUESTIONS } from '../diag/steps';
import { bars } from './audioView';
import { btn, el } from './dom';
import { reset, save, session } from './store';

export function questionsView(): HTMLElement {
  return el('section', {}, el('h2', { textContent: 'Pytania' }), ...QUESTIONS.map((q) => {
    const set = (v: string) => { session.answers[q.id] = v; save(); };
    const field = el('fieldset', {}, el('legend', { textContent: q.text }), q.needsBars ? bars() : null);
    if (q.options) field.append(...q.options.map((o) => el('label', { className: 'opt' },
      el('input', { type: 'radio', name: q.id, checked: session.answers[q.id] === o, onchange: () => set(o) }), o)));
    else {
      const input = el('input', { type: 'text', ariaLabel: q.text, value: session.answers[q.id] ?? '' });
      input.oninput = () => set(input.value);
      field.append(input);
    }
    return field;
  }));
}

export function reportView(): HTMLElement {
  const note = el('p', { ariaLive: 'polite' });
  const download = () => {
    const url = URL.createObjectURL(new Blob([toJson(session)], { type: 'application/json' }));
    el('a', { href: url, download: session.demo ? 'midi-DEMO.json' : 'midi-flx10.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    note.textContent = 'Raport zapisany w folderze Pobrane.';
  };
  const again = btn('Zacznij od nowa', () => {
    if (again.dataset.sure) return reset();
    again.dataset.sure = '1';
    again.textContent = 'Na pewno? Kliknij jeszcze raz, żeby skasować wyniki';
  });
  return el('section', {},
    el('h2', { textContent: 'Raport' }),
    el('p', { textContent: 'Zapisz plik i przeciągnij go do rozmowy. W raporcie nie ma nagrań dźwięku ani obrazu.' }),
    el('div', { className: 'row' }, btn('Zapisz raport', download, 'main'), again), note,
    el('pre', { textContent: summarize(session) }));
}
