// Saturated red is reserved for the microphone (later iteration), so no palette uses it.
const HEX = [
  ['#5b2a86', '#ef7d57', '#f3a712', '#ffd9a0'], // Zachód słońca
  ['#0b4f6c', '#01a7a7', '#5ce1c6', '#d8fff2'], // Laguna
  ['#3a0ca3', '#b5179e', '#4cc9f0', '#e3d0ff'], // Neon
  ['#0f5132', '#1fa36b', '#d9a521', '#fff0b8'], // Złoto i szmaragd
  ['#1b2a49', '#3f72af', '#9cc9e8', '#ffffff'], // Lód
];

const linear = (hex: string) =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.6);

/** Every deck has its own palette, starting from the chosen one. Colours melt, never jump. */
export function melt(current: Float32Array, list: readonly Float32Array[], first: number, decks: readonly number[], dt: number): void {
  if (!decks.some((w) => w > 0)) return; // nothing audible: keep the last colours
  const k = 1 - Math.exp(-dt / 0.35);
  for (let i = 0; i < 12; i++) {
    let goal = 0;
    decks.forEach((w, deck) => { goal += w * list[(Math.round(first) + deck) % list.length]![i]!; });
    current[i]! += (goal - current[i]!) * k;
  }
}

export const linearPalettes = (hex: string[][]) => hex.map((p) => new Float32Array(p.flatMap(linear)));
export const PALETTES = linearPalettes(HEX);
