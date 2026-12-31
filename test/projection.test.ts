import { expect, test } from 'vitest';
import { facesFor, moveFace, nearestFace } from '../src/control/faces';
import { emptyMask, isWhole, packMask, paint, unpackMask } from '../src/render/mask';
import { homography, SQUARE } from '../src/render/warp';
import { sanitize } from '../src/control/params';

const apply = (h: Float32Array, x: number, y: number) => {
  const w = h[2]! * x + h[5]! * y + h[8]!;
  return [(h[0]! * x + h[3]! * y + h[6]!) / w, (h[1]! * x + h[4]! * y + h[7]!) / w];
};

test('faces spread over the screen until they are moved', () => {
  const f = facesFor(null, 3);
  expect(f).toHaveLength(3);
  expect(f[0]!.x).toBeLessThan(f[1]!.x);
  expect(f[1]!.x).toBeLessThan(f[2]!.x);
});
test('a dragged face stays put, the others keep their places', () => {
  const before = facesFor(null, 3);
  const i = nearestFace(before, before[2]!.x + 0.02, before[2]!.y);
  expect(i).toBe(2);
  const after = moveFace(null, 3, i, { x: 0.9, y: 0.3 });
  expect(after[2]).toMatchObject({ x: 0.9, y: 0.3 });
  expect(after[0]).toEqual(before[0]);
  expect(facesFor(after, 5)).toHaveLength(5);
  expect(facesFor(after, 2)).toEqual(after.slice(0, 2));
});

test('mask: painting darkens or lights an area and survives saving', () => {
  const m = emptyMask();
  expect(isWhole(m)).toBe(true);
  paint(m, 0.25, 0.5, 0.1, false);
  expect(isWhole(m)).toBe(false);
  const again = unpackMask(packMask(m))!;
  expect(again).toEqual(m);
  paint(again, 0.25, 0.5, 0.2, true);
  expect(isWhole(again)).toBe(true);
  expect(unpackMask('rubbish')).toBeNull();
});

test('corners: untouched corners change nothing, moved ones land exactly', () => {
  const same = homography(SQUARE)!;
  for (const [x, y] of [[0, 0], [1, 1], [0.3, 0.7]] as const) {
    const [u, v] = apply(same, x, y);
    expect(u).toBeCloseTo(x, 5);
    expect(v).toBeCloseTo(y, 5);
  }
  const corners = [[0.1, 0.05], [0.9, 0], [1, 0.95], [0, 1]] as [number, number][];
  const h = homography(corners)!; // from the projector back to the picture
  corners.forEach(([x, y], i) => {
    const [u, v] = apply(h, x, y);
    expect(u).toBeCloseTo(SQUARE[i]![0], 4);
    expect(v).toBeCloseTo(SQUARE[i]![1], 4);
  });
  expect(homography([[0, 0], [0, 0], [0, 0], [0, 0]])).toBeNull();
});
test('projector settings are checked on load', () => {
  const s = sanitize({ corners: [[0, 0], [1, 0], [1, 'x'], [0, 1]], faces: [{ x: 5, y: 0.5, size: 1 }], mask: 7 });
  expect(s.corners).toEqual(SQUARE);
  expect(s.faces![0]!.x).toBe(1);
  expect(s.mask).toBe('');
});
