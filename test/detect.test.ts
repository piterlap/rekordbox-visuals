import { expect, test } from 'vitest';
import { analyze, isSatisfied, type RawEvent } from '../src/diag/detect';

const seq = (msgs: number[][], port = 'FLX10'): RawEvent[] => msgs.map((data, i) => ({ t: i * 10, port, data }));
const sweep = (status: number, cc: number) => [64, 30, 0, 40, 90, 127, 64].map((v) => [status, cc, v]);
const none = { ambient: new Set<string>(), known: new Map<string, string>() };

test('knob: picks the control with the largest movement', () => {
  const r = analyze('knob', seq([[0xb1, 9, 60], [0xb1, 9, 63], ...sweep(0xb0, 7)]), none);
  expect(r.best).toMatchObject({ kind: 'cc', channel: 1, number: 7, bits: 7, min: 0, max: 127, last: 64 });
  expect(isSatisfied('knob', r)).toBe(true);
});
test('knob: joins CC n and n+32 into one 14-bit control', () => {
  const r = analyze('knob', seq([[0xb0, 7, 0], [0xb0, 39, 0], [0xb0, 7, 64], [0xb0, 39, 3], [0xb0, 7, 127], [0xb0, 39, 127]]), none);
  expect(r.candidates).toHaveLength(1);
  expect(r.best).toMatchObject({ number: 7, bits: 14, min: 0, max: 16383 });
});
test('14-bit join does not invent values between the two halves', () => {
  const r = analyze('knob', seq([[0xb0, 7, 63], [0xb0, 39, 127], [0xb0, 7, 64], [0xb0, 39, 0]]), none);
  expect(r.best).toMatchObject({ min: 63 * 128 + 127, max: 64 * 128 });
});
test('a stray neighbour message does not turn a 7-bit knob into 14-bit', () => {
  const r = analyze('knob', seq([...sweep(0xb0, 7), [0xb0, 39, 1]]), none);
  expect(r.best).toMatchObject({ number: 7, bits: 7 });
});
test('knob: a button is never taken for a knob', () => {
  const r = analyze('knob', seq([[0x90, 5, 127], [0x90, 5, 0]]), none);
  expect(r.best).toBeNull();
});
test('knob: a half turn is not enough to finish the step', () => {
  const r = analyze('knob', seq([[0xb0, 7, 64], [0xb0, 7, 90]]), none);
  expect(r.best).not.toBeNull();
  expect(isSatisfied('knob', r)).toBe(false);
});
test('ambient controls are ignored', () => {
  const r = analyze('knob', seq(sweep(0xb0, 7)), { ambient: new Set(['FLX10|cc:1:7']), known: new Map() });
  expect(r.best).toBeNull();
});
test('button: on+off per press is momentary', () => {
  const r = analyze('button', seq([[0x90, 5, 127], [0x90, 5, 0], [0x90, 5, 127], [0x90, 5, 0]]), none);
  expect(r.best).toMatchObject({ kind: 'note', number: 5 });
  expect(r.behaviour).toBe('momentary');
  expect(isSatisfied('button', r)).toBe(true);
});
test('button: on for the first press and off for the second is a toggle', () => {
  const r = analyze('button', seq([[0x90, 5, 127], [0x90, 5, 0]].map((m) => m)).map((e, i) => ({ ...e, t: i * 1500 })), none);
  expect(r.behaviour).toBe('toggle');
  expect(isSatisfied('button', r)).toBe(true);
});
test('button: one quick press is not yet a toggle', () => {
  const r = analyze('button', seq([[0x90, 5, 127], [0x90, 5, 0]]), none);
  expect(r.behaviour).toBe('unclear');
  expect(isSatisfied('button', r)).toBe(false);
});
test('button: separate messages for on and off are reported as separate', () => {
  const r = analyze('button', seq([[0x90, 5, 127], [0x90, 5, 0], [0x90, 6, 127], [0x90, 6, 0]]), none);
  expect(r.behaviour).toBe('separate');
});
test('button: a moving fader does not win over the button', () => {
  const r = analyze('button', seq([...sweep(0xb0, 7), [0x90, 5, 127], [0x90, 5, 0], [0x90, 5, 127], [0x90, 5, 0]]), none);
  expect(r.best).toMatchObject({ kind: 'note', number: 5 });
  expect(r.behaviour).toBe('momentary');
});
test('a known control loses to a new one', () => {
  const known = new Map([['FLX10|note:1:63', 'shift']]);
  const r = analyze('button', seq([[0x90, 63, 127], [0x90, 5, 127], [0x90, 5, 0], [0x90, 5, 127], [0x90, 5, 0], [0x90, 63, 0]]), { ambient: new Set(), known });
  expect(r.best).toMatchObject({ number: 5 });
  expect(r.duplicateOf).toBeNull();
});
test('only a known control moved: result says which one and does not finish the step', () => {
  const r = analyze('knob', seq(sweep(0xb0, 7)), { ambient: new Set(), known: new Map([['FLX10|cc:1:7', 'ch1-low']]) });
  expect(r.duplicateOf).toBe('ch1-low');
  expect(isSatisfied('knob', r)).toBe(false);
});
test('selector: the last switched-on message wins, even a known one', () => {
  const r = analyze('selector', seq([[0x94, 1, 127], [0x94, 1, 0], [0x94, 2, 127], [0x94, 2, 0]]), { ambient: new Set(), known: new Map([['FLX10|note:5:2', 'x']]) });
  expect(r.best).toMatchObject({ number: 2 });
  expect(r.duplicateOf).toBeNull();
});
test('no events gives no result', () => {
  expect(analyze('button', [], none).best).toBeNull();
});
