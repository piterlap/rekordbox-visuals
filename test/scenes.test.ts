import { expect, test } from 'vitest';
import { AudioFeatures } from '../src/analysis/features';
import { BeatLength } from '../src/analysis/beat';
import { SceneTimer, Transition } from '../src/control/scenes';
import { ALL_PARAMS, DEFAULTS, EFFECTS, sanitize } from '../src/control/params';
import { tileDelays } from '../src/effects/grid/delays';

const DT = 1 / 60;

test('an effect change waits for the beat, then melts and ends', () => {
  const t = new Transition();
  expect(t.update('fluid', false, DT)).toEqual({ from: null, to: 'fluid', k: 1 });
  expect(t.update('fire', false, DT)).toEqual({ from: null, to: 'fluid', k: 1 });
  const start = t.update('fire', true, DT);
  expect(start.from).toBe('fluid');
  expect(start.to).toBe('fire');
  expect(start.k).toBeLessThan(0.1);
  for (let i = 0; i < 90; i++) t.update('fire', false, DT);
  expect(t.update('fire', false, DT)).toEqual({ from: null, to: 'fire', k: 1 });
});
test('without music the change does not wait forever', () => {
  const t = new Transition();
  t.update('fluid', false, DT);
  let s = t.update('grid', false, DT);
  for (let i = 0; i < 180; i++) s = t.update('grid', false, DT);
  expect(s.to).toBe('grid');
});
test('a change of mind during the melt never jumps', () => {
  const t = new Transition();
  t.update('fluid', false, DT);
  t.update('fire', true, DT);
  const s = t.update('grid', true, DT);
  expect([s.from, s.to]).toEqual(['fluid', 'fire']);
  for (let i = 0; i < 60; i++) t.update('grid', false, DT);
  expect(t.update('grid', true, DT)).toMatchObject({ from: 'fire', to: 'grid' });
});

test('automatic change comes after the chosen number of bars, on a kick', () => {
  const t = new SceneTimer();
  const kicks = (n: number) => Array.from({ length: n }, () => t.update(true, 16)).filter(Boolean).length;
  expect(kicks(63)).toBe(0);
  expect(t.update(false, 16)).toBe(false);
  expect(kicks(1)).toBe(1);
  expect(kicks(63)).toBe(0);
});
test('no automatic change when it is locked, and a manual change restarts the count', () => {
  const t = new SceneTimer();
  for (let i = 0; i < 500; i++) expect(t.update(true, 0)).toBe(false);
  for (let i = 0; i < 60; i++) t.update(true, 16);
  t.restart();
  for (let i = 0; i < 63; i++) expect(t.update(true, 16)).toBe(false);
});

test('beat length follows the kicks and ignores missed and doubled ones', () => {
  const b = new BeatLength();
  expect(b.seconds).toBeCloseTo(60 / 122, 2);
  for (const gap of [0.5, 0.5, 1, 0.5, 0.25, 0.5, 0.5, 8, 0.5, 0.5]) b.hit(gap);
  expect(b.seconds).toBeCloseTo(0.5, 2);
});
test('features carry the measured beat length', () => {
  const a = new AudioFeatures();
  const beat = 60 / 128;
  let f = a.update({ bass: 0.4, mid: 0.4, high: 0.4 }, DT);
  for (let t = 0; t < 12; t += DT) f = a.update({ bass: t % beat < 0.12 ? 0.9 : 0.4, mid: 0.4, high: 0.4 }, DT);
  expect(f.beat).toBeCloseTo(beat, 1);
});

test('tiles are whole beat steps apart', () => {
  expect(tileDelays(4, 0.5, 0.5, 4)).toEqual([0, 0.25, 0.5, 0.75]);
});
test('delays longer than the memory wrap on a whole step', () => {
  const d = tileDelays(16, 1, 0.5, 3.9);
  expect(Math.max(...d)).toBeLessThanOrEqual(3.9);
  for (const x of d) expect(x / 0.5).toBeCloseTo(Math.round(x / 0.5));
  expect(tileDelays(4, 2, 3, 3.9)).toEqual([0, 0, 0, 0]);
});

test('five effects, each lets the DJ decide how visible they are', () => {
  expect(EFFECTS.map((e) => e.id)).toEqual(['fluid', 'fire', 'grid', 'trails', 'gods']);
  for (const e of EFFECTS) expect(e.params.some((p) => p.id.endsWith('visible'))).toBe(true);
  expect(new Set(ALL_PARAMS.map((p) => p.id)).size).toBe(ALL_PARAMS.length);
});
test('settings saved before the new effects still load', () => {
  const { effect: _, auto: __, ...old } = DEFAULTS;
  expect(sanitize({ ...old, params: { visible: 0.5 } })).toEqual({ ...DEFAULTS, params: { ...DEFAULTS.params, visible: 0.5 } });
  expect(sanitize({ effect: 'nope', auto: 7 })).toMatchObject({ effect: 'fluid', auto: 0 });
  expect(sanitize({ effect: 'grid', auto: 32 })).toMatchObject({ effect: 'grid', auto: 32 });
});
