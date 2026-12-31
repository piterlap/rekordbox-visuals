import { expect, test } from 'vitest';
import { BeatFx, FX } from '../src/control/beatfx';
import { Mapping, bindingsFromReport, isTarget } from '../src/control/mapping';
import { Mixer } from '../src/control/mixer';

const mix = (set: Record<string, number> = {}) => { const m = new Mixer(); for (const [k, v] of Object.entries(set)) m.set(k, v); return m.mix(); };
const run = (f: BeatFx, beats: number, from = 0, m = mix()) => { let v = f.view; for (let b = from; b < from + beats; b += 1 / 32) v = f.update(b, 1 / 64, m); return v; };
const id = (name: string) => FX.findIndex((f) => f.id === name);

test('starting values match the plan', () => {
  const f = new BeatFx();
  expect(FX.map((x) => [x.id, x.values[x.start]])).toEqual([['reverb', 50], ['echo', 1], ['trans', 0.5], ['phaser', 32], ['flanger', 32]]);
  expect(f.label).toBe('ECHO 1');
});
test('every effect remembers its own value and presses are counted', () => {
  const f = new BeatFx();
  f.press('fx-beat-down');
  expect(f.label).toBe('ECHO 3/4');
  f.set('fx-select', id('trans'));
  f.press('fx-beat-up');
  expect(f.label).toBe('TRANS 1');
  f.set('fx-select', id('echo'));
  expect(f.label).toBe('ECHO 3/4');
  for (let i = 0; i < 20; i++) f.press('fx-beat-down');
  expect(f.value).toBe(FX[id('echo')]!.values[0]);
});
test('strength follows LEVEL/DEPTH and off means gone within half a beat', () => {
  const f = new BeatFx();
  f.set('fx-select', id('trans'));
  f.set('fx-depth', 0.6);
  expect(run(f, 1).amount.trans).toBe(0);
  f.press('fx-on');
  expect(run(f, 2, 1).amount.trans).toBeCloseTo(0.6, 1);
  f.press('fx-on');
  expect(run(f, 0.75, 3).amount.trans).toBeLessThan(0.08);
});
test('echo stops taking new pictures when off, but its tail plays on', () => {
  const f = new BeatFx();
  f.press('fx-on');
  run(f, 4);
  f.press('fx-on');
  const v = run(f, 1, 4);
  expect(v.gate).toBeLessThan(0.05);
  expect(v.amount.echo).toBeGreaterThan(0.5);
  expect(run(f, 40, 5).amount.echo).toBe(0);
});
test('phaser and flanger cycles start when switched on and last 32 beats', () => {
  const f = new BeatFx();
  f.set('fx-select', id('phaser'));
  run(f, 10);
  f.press('fx-on');
  expect(run(f, 1 / 32, 10).cycle).toBeCloseTo(0, 1);
  expect(run(f, 16, 10).cycle).toBeCloseTo(0.5, 1);
  expect(run(f, 30, 26).cycle).toBeCloseTo((26 + 30 - 10) / 32 - 1, 1);
});
test('an effect on a silent channel does nothing, on MASTER always works', () => {
  const f = new BeatFx();
  f.press('fx-on');
  f.set('fx-target', 1); // channel 2
  const quiet = mix({ 'ch1-fader': 1, 'ch2-fader': 0 });
  expect(run(f, 2, 0, quiet).amount.echo).toBe(0);
  f.set('fx-target', 4);
  expect(run(f, 2, 2, quiet).amount.echo).toBeGreaterThan(0.5);
  f.set('fx-target', 5);
  expect(run(f, 2, 4, quiet).onMic).toBe(true);
});
test('part select limits the effect to chosen layers', () => {
  const f = new BeatFx();
  expect(f.view.parts).toEqual([1, 1, 1]);
  f.press('fx-part-vocal');
  expect(run(f, 1).parts).toEqual([1, 0, 1]);
  f.press('fx-part-drums'); f.press('fx-part-inst');
  expect(run(f, 1, 1).parts).toEqual([1, 1, 1]); // none chosen = all
});
test('controller messages reach Beat FX, also from the hardware report', () => {
  for (const t of ['fx-on', 'fx-depth', 'fx-select@2', 'fx-target@5', 'fx-beat-up', 'fx-part-inst', 'tap', 'drop', 'deck1-tempo']) expect(isTarget(t)).toBe(true);
  const step = (kind: string, number: number, last = 127) => ({ status: 'ok', behaviour: 'momentary', message: { kind, channel: 5, number, bits: 7, last, min: 0, max: 127 } });
  const b = bindingsFromReport({ controls: { 'fx-on': step('note', 71), 'fx-trans': step('cc', 32, 3), 'fx-ch-mic': step('note', 20), 'fx-beat-up': step('note', 75), 'fx-depth': step('cc', 2), 'deck2-tempo': step('cc', 9) } });
  expect(Object.keys(b).sort()).toEqual(['deck2-tempo', 'fx-beat-up', 'fx-depth', 'fx-on', 'fx-select@2', 'fx-target@5']);
  expect(new Mapping(b).receive([0xb4, 32, 3])).toEqual([['fx-select', 2]]);
});
