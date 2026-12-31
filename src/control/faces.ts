export interface Face { x: number; y: number; size: number } // screen position 0..1 from the bottom left, half height
export const MAX_FACES = 5;

const spread = (n: number): Face[] => Array.from({ length: n }, (_, i) => ({
  x: (i + 0.5) / n, y: n === 1 ? 0.48 : i % 2 ? 0.58 : 0.43, size: n === 1 ? 0.36 : Math.min(0.27, 0.62 / n),
}));

/** Places of the faces: saved ones first, the missing ones spread evenly. */
export function facesFor(saved: Face[] | null, count: number): Face[] {
  const even = spread(count);
  return even.map((f, i) => saved?.[i] ?? f);
}
export function nearestFace(faces: Face[], x: number, y: number): number {
  const far = (f: Face) => ((f.x - x) * 16 / 9) ** 2 + (f.y - y) ** 2;
  return faces.reduce((best, f, i) => (far(f) < far(faces[best]!) ? i : best), 0);
}
export function moveFace(saved: Face[] | null, count: number, index: number, change: Partial<Face>): Face[] {
  const all = facesFor(saved, count).map((f, i) => (i === index ? { ...f, ...change } : f));
  return [...all, ...(saved ?? []).slice(count)];
}
