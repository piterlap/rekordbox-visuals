/** Delay of every tile in seconds: whole steps of `beats`, wrapped to what the memory holds. */
export function tileDelays(tiles: number, beats: number, beatSeconds: number, memory: number): number[] {
  const step = beats * beatSeconds;
  const fits = Math.floor(memory / step + 1e-6) + 1;
  return Array.from({ length: tiles }, (_, i) => (i % fits) * step);
}
