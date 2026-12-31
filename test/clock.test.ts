import { expect, test } from 'vitest';
import { Clock } from '../src/analysis/clock';

const DT = 1 / 60;
/** Plays kicks at a tempo that may change over time. Returns the true beat position. */
function play(c: Clock, seconds: number, bpm: (t: number) => number, o: { beat?: number; jitter?: number; kick?: (n: number) => boolean } = {}) {
  let beat = o.beat ?? 0;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  let due = Math.ceil(beat);
  let late = 0;
  for (let t = 0; t < seconds; t += DT) {
    beat += (DT * bpm(t)) / 60;
    let hit = false;
    if (beat >= due + late) { hit = o.kick?.(due) ?? true; due++; late = (random() * (o.jitter ?? 0) * bpm(t)) / 60; }
    c.update(DT, hit);
  }
  return beat;
}
const phaseError = (c: Clock, beat: number) => { const d = c.beats - beat; return Math.abs(d - Math.round(d)); };

for (const bpm of [92, 122, 128, 140, 174]) test(`locks to ${bpm} BPM within 12 s`, () => {
  const c = new Clock();
  const beat = play(c, 12, () => bpm, { jitter: 0.02 });
  expect(Math.abs(c.bpm - bpm)).toBeLessThan(0.6);
  expect(phaseError(c, beat)).toBeLessThan(0.09);
  expect(c.sure).toBe(true);
});
test('missing and extra kicks do not break it', () => {
  const c = new Clock();
  play(c, 14, () => 126, { kick: (n) => n % 7 !== 3 });
  expect(Math.abs(c.bpm - 126)).toBeLessThan(0.6);
});
test('after a tempo change the grid is back within two bars', () => {
  const c = new Clock();
  const beat = play(c, 15, () => 126);
  const after = play(c, 3 + 4.5, (t) => (t < 3 ? 126 + t * 2 : 132), { beat });
  expect(Math.abs(c.bpm - 132)).toBeLessThan(1);
  expect(phaseError(c, after)).toBeLessThan(0.1);
});
test('the beat never jumps or runs backwards', () => {
  const c = new Clock();
  play(c, 10, () => 126);
  let last = c.beats;
  let beat = 0.4; // another track, out of phase
  for (let t = 0; t < 8; t += DT) {
    const before = Math.floor(beat);
    beat += (DT * 131) / 60;
    c.update(DT, Math.floor(beat) > before);
    const step = c.beats - last;
    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThan((DT * 140 * 1.7) / 60);
    last = c.beats;
  }
});
test('in a break the last tempo is kept for eight bars, then it is no longer sure', () => {
  const c = new Clock();
  play(c, 12, () => 125);
  play(c, 10, () => 125, { kick: () => false });
  expect(c.sure).toBe(true);
  expect(c.bpm).toBeCloseTo(125, 0);
  play(c, 10, () => 125, { kick: () => false });
  expect(c.sure).toBe(false);
});
test('tapping sets tempo and phase, and the ear only fine-tunes it', () => {
  const c = new Clock();
  for (let i = 0; i < 5; i++) { c.tap(); for (let t = 0; t < 30; t++) c.update(DT, false); }
  expect(c.bpm).toBeCloseTo(120, 0);
  expect(c.tapped).toBe(true);
  play(c, 10, () => 150);
  expect(Math.abs(c.bpm - 120)).toBeLessThan(6);
  c.automatic();
  play(c, 12, () => 150);
  expect(Math.abs(c.bpm - 150)).toBeLessThan(1);
});
test('double and half correction', () => {
  const c = new Clock();
  play(c, 12, () => 88);
  c.scale(2);
  play(c, 6, () => 88);
  expect(Math.abs(c.bpm - 176)).toBeLessThan(2);
  c.scale(0.5);
  play(c, 6, () => 88);
  expect(Math.abs(c.bpm - 88)).toBeLessThan(1);
});
test('beats to seconds at 128 BPM', () => {
  const c = new Clock();
  c.bpm = 128;
  const ms = (b: number) => Math.round(b * c.beat * 1000);
  expect([ms(0.25), ms(0.5), ms(0.75), ms(1), ms(2), ms(32)]).toEqual([117, 234, 352, 469, 938, 15000]);
});
test('house with a bass note between the kicks: the louder kick is the beat', () => {
  for (const bpm of [118, 124, 132]) {
    const c = new Clock();
    let beat = 0, half = -1;
    for (let t = 0; t < 14; t += DT) {
      beat += (DT * bpm) / 60;
      const n = Math.floor(beat * 2);
      const hit = n > half;
      half = n;
      c.update(DT, hit, n % 2 ? 0.6 : 0.72);
    }
    expect(Math.abs(c.bpm - bpm)).toBeLessThan(0.6);
    expect(phaseError(c, beat)).toBeLessThan(0.1);
  }
});
