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

export const PALETTES = HEX.map((p) => new Float32Array(p.flatMap(linear)));
