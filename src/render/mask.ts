/** Which parts of the projection stay lit. One byte per cell, 255 = lit. Rows go from the bottom. */
export const [MASK_W, MASK_H] = [128, 72];

export const emptyMask = () => new Uint8Array(MASK_W * MASK_H).fill(255);
export const isWhole = (m: Uint8Array) => m.every((v) => v === 255);

/** Round brush. radius is in screen heights. */
export function paint(m: Uint8Array, x: number, y: number, radius: number, light: boolean): void {
  for (let j = 0; j < MASK_H; j++) for (let i = 0; i < MASK_W; i++) {
    const d = Math.hypot(((i + 0.5) / MASK_W - x) * 16 / 9, (j + 0.5) / MASK_H - y);
    if (d < radius) m[j * MASK_W + i] = light ? 255 : 0;
  }
}

/** Run lengths, starting with lit cells. */
export function packMask(m: Uint8Array): string {
  const runs: number[] = [];
  let value = 255;
  let length = 0;
  for (const v of m) {
    if (v === value) length++;
    else { runs.push(length); value = v; length = 1; }
  }
  return [...runs, length].map((n) => n.toString(36)).join('.');
}
export function unpackMask(text: string): Uint8Array | null {
  const out = new Uint8Array(MASK_W * MASK_H);
  let at = 0;
  let lit = true;
  for (const part of text.split('.')) {
    const n = parseInt(part, 36);
    if (!/^[0-9a-z]+$/.test(part) || at + n > out.length) return null;
    if (lit) out.fill(255, at, at + n);
    at += n;
    lit = !lit;
  }
  return at === out.length ? out : null;
}
