import { expect, test } from 'vitest';
import { Health } from '../src/control/health';

test('one point per ten seconds, keeping the worst moment', () => {
  const h = new Health();
  for (let t = 0; t <= 20.5; t += 0.1) h.add(t, t > 4 && t < 5 ? 12 : 60, 80);
  expect(h.points.length).toBe(2);
  expect(h.points[0]!.fps).toBe(12);
  expect(h.points[1]!.fps).toBe(60);
});
test('a long night stays small and still remembers the worst moment and the start', () => {
  const h = new Health();
  for (let t = 0; t < 6 * 3600; t += 5) h.add(t, t === 7200 ? 9 : 58, 80 + t / 1000);
  expect(h.points.length).toBeLessThanOrEqual(720);
  expect(Math.min(...h.points.map((p) => p.fps))).toBe(9);
  expect(h.points[0]!.t).toBeLessThan(60);
  expect(h.points.at(-1)!.t).toBeGreaterThan(6 * 3600 - 120);
});
test('verdict compares the end with the beginning', () => {
  const steady = new Health(), tired = new Health(), leak = new Health();
  for (let t = 0; t < 3600; t += 5) { steady.add(t, 60, 90); tired.add(t, t < 1800 ? 60 : 31, 90); leak.add(t, 60, 90 + t / 10); }
  expect(steady.verdict()).toBe('steady');
  expect(tired.verdict()).toBe('slower');
  expect(leak.verdict()).toBe('memory');
  expect(new Health().verdict()).toBe('short');
});
