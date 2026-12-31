import { el } from './dom';

const NAMES = { camera: 'Kamera', audio: 'Dźwięk', midi: 'MIDI' };
const nodes = Object.fromEntries(Object.entries(NAMES).map(([id, name]) =>
  [id, el('span', { className: 'lamp', textContent: `✕ ${name}` })])) as Record<keyof typeof NAMES, HTMLElement>;

export function lamp(id: keyof typeof NAMES, on: boolean): void {
  nodes[id].className = on ? 'lamp on' : 'lamp';
  nodes[id].textContent = `${on ? '✓' : '✕'} ${NAMES[id]}`;
}

export const mountLamps = (host: HTMLElement) => host.append(...Object.values(nodes));
