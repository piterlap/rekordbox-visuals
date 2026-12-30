import { expect, test } from 'vitest';
import { Mixer } from '../src/control/mixer';

const deck = (...open: number[]) => {
  const m = new Mixer();
  for (const ch of [1, 2, 3, 4]) m.set(`ch${ch}-fader`, open.includes(ch) ? 1 : 0);
  return m;
};
const stems = (m: Mixer) => { const s = m.mix().stems; return [s.drums, s.vocal, s.inst]; };

test('everything is on at the start', () => {
  expect(stems(deck(1))).toEqual([1, 1, 1]);
});
test('acapella: only the vocal layer stays', () => {
  const m = deck(1);
  m.set('deck1-drums', 0); m.set('deck1-inst', 0);
  expect(stems(m)).toEqual([0, 1, 0]);
});
test('mash-up: vocal of deck 1 over the instrumental of deck 2', () => {
  const m = deck(1, 2);
  m.set('deck1-drums', 0); m.set('deck1-inst', 0); m.set('deck2-vocal', 0); m.set('deck2-drums', 0);
  expect(stems(m)).toEqual([0, 1, 1]);
  expect(m.mix().vocalFrom).toEqual([1, 0, 0, 0]);
  expect(m.mix().instFrom).toEqual([0, 1, 0, 0]);
});
test('two full decks do not double a layer', () => {
  expect(stems(deck(1, 2))).toEqual([1, 1, 1]);
});
test('stems of a silent deck do not matter', () => {
  const m = deck(1);
  m.set('deck1-vocal', 0);
  expect(stems(m)[1]).toBe(0);
  m.set('deck2-drums', 0);
  expect(stems(m)).toEqual([1, 0, 1]);
});
test('a layer follows the fader', () => {
  const m = deck(1);
  m.set('ch1-fader', 0.5);
  expect(stems(m)[0]).toBeCloseTo(0.5);
});
test('a stem button flips the state on every press', () => {
  const m = deck(1);
  m.press('deck1-vocal');
  expect(stems(m)[1]).toBe(0);
  m.press('deck1-vocal');
  expect(stems(m)[1]).toBe(1);
});
test('all stems on, for one press when the state went out of step', () => {
  const m = deck(1);
  m.press('deck1-vocal'); m.press('deck3-drums');
  m.press('stems-reset');
  expect(m.values['deck1-vocal']).toBe(1);
  expect(m.values['deck3-drums']).toBe(1);
});
