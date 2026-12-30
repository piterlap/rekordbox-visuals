type Child = Node | string | null;

/** Tiny element builder. Text is always inserted as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c): c is Node | string => c !== null));
  return node;
}

export const btn = (text: string, onclick: () => void, className = '') =>
  el('button', { textContent: text, onclick, className, type: 'button' });

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Browser permission errors in plain Polish. */
export function explain(e: unknown, what: string): string {
  const name = e instanceof Error ? e.name : '';
  if ((name === 'NotAllowedError' || name === 'SecurityError') && /iPhone|Android/.test(navigator.userAgent))
    return `Brak zgody na ${what}. Dotknij ikony obok adresu strony, wejdź w ustawienia witryny i zezwól, a potem odśwież stronę.`;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return `Brak zgody na ${what}. Kliknij ikonę po lewej stronie adresu w Chrome i zezwól. Sprawdź też Ustawienia systemowe Maca: Prywatność i ochrona, i włącz tam Google Chrome.`;
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return `Nie znaleziono urządzenia (${what}). Sprawdź kabel i spróbuj ponownie.`;
  if (name === 'NotReadableError') return `Urządzenie jest zajęte przez inny program (${what}).`;
  return `Coś poszło nie tak (${what}): ${e instanceof Error ? e.message : String(e)}`;
}
