import { expect, test } from 'vitest';
import { restFor } from '../src/input/cutout';
import { sanitize } from '../src/control/params';

test('cutting out is off until asked for', () => {
  expect(sanitize({}).cutout).toBe(false);
  expect(sanitize({ cutout: true }).cutout).toBe(true);
});
test('at most 15 masks per second, and a slow computer gets longer rests', () => {
  expect(restFor(5)).toBeCloseTo(1000 / 15, 0);
  expect(restFor(60)).toBe(180);
});
