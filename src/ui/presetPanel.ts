import { applyPreset, allPresets, exportPresets, importPresets, loadPresets, presetFrom, storePresets, type Preset } from '../control/presets';
import type { Settings } from '../control/params';
import { btn, el } from './dom';

export function presetPanel(get: () => Settings, set: (s: Settings) => void, bindButton: (target: string) => HTMLElement) {
  const list = el('div', { className: 'row' });
  const note = el('p', { className: 'dim', ariaLive: 'polite' });
  const name = el('input', { type: 'text', maxLength: 40, placeholder: 'Nazwa presetu', ariaLabel: 'Nazwa presetu' });
  const remove = btn('Usuń', () => {
    store(loadPresets().filter((p) => p.name !== get().preset), `Usunięto „${get().preset}”.`);
  });
  const store = (own: Preset[], done: string) => {
    note.textContent = storePresets(own) ? done : 'Przeglądarka nie pozwala zapisać. Użyj „Zapisz do pliku”.';
    render();
  };
  let nodes: { name: string; b: HTMLButtonElement }[] = [];
  const render = () => {
    nodes = allPresets().map((p) => ({ name: p.name, b: btn(p.name, () => set(applyPreset(get(), p))) }));
    list.replaceChildren(...nodes.map((n) => n.b));
    refresh();
  };
  const refresh = () => {
    for (const n of nodes) n.b.ariaPressed = String(n.name === get().preset);
    remove.hidden = !loadPresets().some((p) => p.name === get().preset);
  };
  const save = () => {
    const title = name.value.trim() || `Mój ${loadPresets().length + 1}`;
    const fresh = presetFrom(get(), title);
    store([...loadPresets().filter((p) => p.name !== title), fresh], `Zapisano „${title}”.`);
    set({ ...get(), preset: title });
    name.value = '';
    refresh();
  };
  name.onkeydown = (e) => { if (e.key === 'Enter') save(); };
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      const got = importPresets(await f.text());
      store([...loadPresets().filter((p) => !got.some((g) => g.name === p.name)), ...got], `Wczytano presety: ${got.length}.`);
    } catch (e) { note.textContent = e instanceof Error ? e.message : String(e); }
  };
  const download = btn('Zapisz do pliku', () => {
    const a = el('a', { href: URL.createObjectURL(new Blob([exportPresets(allPresets())], { type: 'application/json' })), download: 'presety-wizualizacje.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  });
  const node = el('section', {}, el('h2', { textContent: 'Presety' }), list,
    el('div', { className: 'row' }, name, btn('Zapisz obecny wygląd', save), remove),
    el('div', { className: 'row' }, download, btn('Wczytaj z pliku', () => file.click()), file,
      el('div', {}, 'Poprzedni', bindButton('preset-prev')), el('div', {}, 'Następny', bindButton('preset-next'))), note);
  render();
  return { node, refresh };
}
