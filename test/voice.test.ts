import { expect, test } from 'vitest';
import { Voice, steadyStart } from '../src/analysis/voice';

const DT = 1 / 60;
const run = (v: Voice, seconds: number, db: number | ((t: number) => number), on: boolean, mixed = false) => {
  let min = 1;
  for (let t = 0; t < seconds; t += DT) {
    v.update({ db: typeof db === 'number' ? db : db(t), on, mixed, sensitivity: 1 }, DT);
    min = Math.min(min, v.open);
  }
  return min;
};
const levelAt = (db: number) => { const v = new Voice(); run(v, 1, db, true); return v.level; };

test('switched off: nothing shows, even with a loud voice', () => {
  const v = new Voice();
  run(v, 2, -10, false);
  expect(v.open).toBe(0);
});
test('switched on but silent: nothing shows', () => {
  const v = new Voice();
  run(v, 2, -75, true);
  expect(v.open).toBe(0);
});
test('unfolds in about 300 ms', () => {
  const v = new Voice();
  run(v, 0.15, -20, true);
  expect(v.open).toBeGreaterThan(0.2);
  expect(v.open).toBeLessThan(0.9);
  run(v, 0.25, -20, true);
  expect(v.open).toBe(1);
});
test('whisper, speech and shout are clearly different', () => {
  const [whisper, speech, shout] = [levelAt(-46), levelAt(-26), levelAt(-6)] as const;
  expect(whisper).toBeGreaterThan(0.01);
  expect(whisper).toBeLessThan(0.15);
  expect(speech).toBeGreaterThan(whisper * 3);
  expect(shout).toBeGreaterThan(speech * 1.8);
  expect(shout).toBeGreaterThan(0.9);
});
test('gaps between words do not make the line blink', () => {
  const v = new Voice();
  run(v, 1, -20, true);
  expect(run(v, 3, (t) => (t % 0.6 < 0.3 ? -20 : -80), true)).toBe(1);
});
test('disappears after the voice ends', () => {
  const v = new Voice();
  run(v, 1, -20, true);
  run(v, 1.5, -80, true);
  expect(v.open).toBe(0);
});
test('mix: steady music alone does not open the line', () => {
  const v = new Voice();
  run(v, 4, -18, false, true);
  run(v, 2, (t) => -18 + Math.sin(t * 12), true, true);
  expect(v.open).toBe(0);
});
test('mix: voice on top of music opens it', () => {
  const v = new Voice();
  run(v, 4, -24, false, true);
  run(v, 1, -14, true, true);
  expect(v.open).toBe(1);
});
test('wave start stays on the same phase, so the line does not jump', () => {
  const wave = (shift: number) => Float32Array.from({ length: 2048 }, (_, i) => Math.sin(((i + shift) / 200) * Math.PI * 2));
  for (const shift of [0, 37, 90, 151]) {
    const s = steadyStart(wave(shift), 1024);
    expect(Math.abs(Math.sin(((s + shift) / 200) * Math.PI * 2))).toBeLessThan(0.05);
    expect(s).toBeLessThanOrEqual(1024);
  }
  expect(steadyStart(new Float32Array(2048), 1024)).toBe(0);
});
