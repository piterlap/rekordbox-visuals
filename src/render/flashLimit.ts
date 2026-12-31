/**
 * Viewer safety. A flash is a pair of opposite changes of relative luminance of at least 0.1
 * (WCAG 2.3.1). Three flashes are six such changes, so luminance that moves by at most 0.6 per
 * second cannot flash more than three times in any second, whatever the effect draws.
 */
export const MAX_CHANGE_PER_S = 0.6;

/** How much of the new picture may be shown, for a given change of mean luminance. */
export function blendAmount(change: number, dt: number): number {
  const allowed = MAX_CHANGE_PER_S * dt;
  return Math.abs(change) <= allowed ? 1 : allowed / Math.abs(change);
}

/** The largest number of flashes within any one second of a luminance recording. */
export function countFlashes(luminance: number[], fps: number): number {
  const at: number[] = [];
  let low = luminance[0] ?? 0;
  let high = low;
  let dir = 0;
  luminance.forEach((v, i) => {
    low = Math.min(low, v);
    high = Math.max(high, v);
    if (dir <= 0 && v - low >= 0.1 && low < 0.8) { at.push(i); dir = 1; high = v; low = v; }
    else if (dir >= 0 && high - v >= 0.1 && v < 0.8) { at.push(i); dir = -1; low = v; high = v; }
    else if (dir > 0) low = high;
    else if (dir < 0) high = low;
  });
  let most = 0;
  at.forEach((start, i) => { most = Math.max(most, at.slice(i).filter((t) => t - start < fps).length); });
  return Math.floor(most / 2);
}
