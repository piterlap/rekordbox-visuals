import { expect, test } from 'vitest';
import { AudioFeatures } from '../src/analysis/features';

const DT = 1 / 60;
const run = (f: AudioFeatures, seconds: number, level: (t: number) => { bass: number; mid: number; high: number }) => {
  const out: ReturnType<AudioFeatures['update']>[] = [];
  for (let t = 0; t < seconds; t += DT) out.push({ ...f.update(level(t), DT) });
  return out;
};
const flat = (v: number) => () => ({ bass: v, mid: v, high: v });
/** 120 BPM kick between two loudness levels. */
const kick = (lo: number, hi: number) => (t: number) => ({ bass: t % 0.5 < 0.1 ? hi : lo, mid: 0.3, high: 0.3 });

test('silence and faint noise give nothing', () => {
  const out = run(new AudioFeatures(), 5, (t) => ({ bass: 0.08 + 0.04 * Math.sin(t * 40), mid: 0.1, high: 0.1 }));
  expect(Math.max(...out.map((o) => o.bass))).toBe(0);
  expect(out.some((o) => o.hit)).toBe(false);
});
test('quiet and loud music drive the picture equally after calibration', () => {
  const peak = (lo: number, hi: number) => Math.max(...run(new AudioFeatures(), 8, kick(lo, hi)).slice(-60).map((o) => o.bass));
  expect(peak(0.3, 0.5)).toBeGreaterThan(0.8);
  expect(Math.abs(peak(0.3, 0.5) - peak(0.6, 0.8))).toBeLessThan(0.1);
});
test('one hit per kick', () => {
  const hits = run(new AudioFeatures(), 10, kick(0.4, 0.8)).slice(120).filter((o) => o.hit).length;
  expect(hits).toBeGreaterThanOrEqual(15);
  expect(hits).toBeLessThanOrEqual(17);
});
test('a steady tone does not keep hitting', () => {
  const hits = run(new AudioFeatures(), 6, flat(0.6)).slice(60).filter((o) => o.hit).length;
  expect(hits).toBe(0);
});
test('bass rises fast and falls slowly', () => {
  const f = new AudioFeatures();
  run(f, 8, kick(0.3, 0.8));
  const up = run(f, 0.05, flat(0.8)).at(-1)!.bass;
  const down = run(f, 0.05, flat(0.3)).at(-1)!.bass;
  expect(up).toBeGreaterThan(0.7);
  expect(down).toBeGreaterThan(0.3);
});
test('music stopping fades to zero', () => {
  const f = new AudioFeatures();
  run(f, 5, kick(0.4, 0.8));
  expect(run(f, 3, flat(0)).at(-1)!.bass).toBeLessThan(0.01);
});
