import { btn, el } from './dom';
import { startOutput } from './output';
import { startPanel } from './panel';

/** One page instead of two windows: a phone puts background tabs to sleep. */
export function startPhone(): void {
  const picture = el('div', { className: 'phone-picture' });
  const panel = el('div');
  const full = btn('Tylko obraz', () => show(true));
  const hint = el('p', { className: 'dim', textContent: 'Dotknij obrazu, żeby ruszył dźwięk demo. Po „Tylko obraz” obróć telefon w poziom. Dotknięcie wraca do ustawień.' });
  const show = (on: boolean) => document.body.classList.toggle('picture-only', on);
  picture.onclick = () => show(false);
  document.body.classList.add('phone');
  document.body.replaceChildren(picture, el('div', { className: 'row' }, full), hint, panel);
  startPanel(panel);
  startOutput(picture);
}
