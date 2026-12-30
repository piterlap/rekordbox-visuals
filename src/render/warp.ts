export type Corner = [number, number];
/** Bottom left, bottom right, top right, top left. */
export const SQUARE: Corner[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** Matrix (by columns) that leads from a point on the wall back to the picture. null = impossible shape. */
export function homography(from: readonly Corner[]): Float32Array | null {
  // Eight equations: every moved corner must meet its original one.
  const m: number[][] = [];
  from.forEach(([x, y], i) => {
    const [u, v] = SQUARE[i]!;
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let best = c;
    for (let r = c; r < 8; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[best]![c]!)) best = r;
    if (Math.abs(m[best]![c]!) < 1e-6) return null;
    [m[c], m[best]] = [m[best]!, m[c]!];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const k = m[r]![c]! / m[c]![c]!;
      for (let j = c; j < 9; j++) m[r]![j]! -= k * m[c]![j]!;
    }
  }
  const h = m.map((row, i) => row[8]! / row[i]!);
  return new Float32Array([h[0]!, h[3]!, h[6]!, h[1]!, h[4]!, h[7]!, h[2]!, h[5]!, 1]);
}
