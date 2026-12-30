import { expect, test } from 'vitest';
import { blendAmount, countFlashes } from '../src/render/flashLimit';

const simulate = (input: (t: number) => number, fps: number) => {
  const out: number[] = [];
  let prev = 0;
  for (let i = 0; i < fps * 10; i++) {
    const cur = input(i / fps);
    prev += blendAmount(cur - prev, 1 / fps) * (cur - prev);
    out.push(prev);
  }
  return out;
};
const strobe = (hz: number) => (t: number) => (Math.floor(t * hz * 2) % 2 ? 1 : 0);

test('counter sees flashes in an unprotected strobe', () => {
  const raw = Array.from({ length: 600 }, (_, i) => strobe(5)(i / 60));
  expect(countFlashes(raw, 60)).toBeGreaterThanOrEqual(5);
});
test.each([1, 2, 3, 4, 5, 8, 12, 25])('strobe at %i Hz never gives more than 3 flashes in a second', (hz) => {
  for (const fps of [30, 60]) expect(countFlashes(simulate(strobe(hz), fps), fps)).toBeLessThanOrEqual(3);
});
test('small changes pass through untouched', () => {
  expect(blendAmount(0.005, 1 / 60)).toBe(1);
  expect(blendAmount(0, 1 / 60)).toBe(1);
});
test('a scene change completes within two seconds', () => {
  expect(simulate(() => 1, 60)[119]).toBeCloseTo(1);
});
