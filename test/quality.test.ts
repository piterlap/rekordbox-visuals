import { expect, test } from 'vitest';
import { Quality } from '../src/render/quality';

const feed = (q: Quality, seconds: number, ms: number | ((level: number) => number)) => {
  const seen: number[] = [];
  for (let t = 0; t < seconds * 1000;) {
    const dt = typeof ms === 'number' ? ms : ms(q.level);
    t += dt;
    q.frame(dt);
    seen.push(q.level);
  }
  return seen;
};
test('stays at full quality at 60 fps', () => {
  const q = new Quality();
  feed(q, 60, 16.7);
  expect(q.level).toBe(0);
});
test('a short hiccup changes nothing', () => {
  const q = new Quality();
  feed(q, 5, 16.7); feed(q, 0.3, 60); feed(q, 5, 16.7);
  expect(q.level).toBe(0);
});
test('drops when the machine is too slow and stops where it is fast enough', () => {
  const q = new Quality();
  feed(q, 12, (l) => [40, 28, 16.7][l]!);
  expect(q.level).toBe(2);
});
test('a 30 Hz TV is not mistaken for a slow machine', () => {
  const q = new Quality();
  feed(q, 40, 33.3);
  expect(q.level).toBe(0);
});
test('retries of higher quality get rarer, so the picture does not pulse', () => {
  const q = new Quality();
  const seen = feed(q, 600, (l) => (l === 0 ? 30 : 16.7));
  const changes = seen.filter((v, i) => i && v !== seen[i - 1]).length;
  expect(changes).toBeLessThanOrEqual(11);
  expect(seen.filter((v) => v === 1).length / seen.length).toBeGreaterThan(0.9);
});
test('manual level is never changed', () => {
  const q = new Quality();
  q.fixed = 1;
  feed(q, 20, 50);
  expect(q.level).toBe(1);
});
