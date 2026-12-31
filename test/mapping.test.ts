import { expect, test } from 'vitest';
import { Mapping, bindingsFromReport, sanitizeBindings, type Binding } from '../src/control/mapping';

const cc = (over: Partial<Binding> = {}): Binding => ({ kind: 'cc', channel: 1, number: 7, bits: 7, invert: false, center: false, from: 0, to: 1, ...over });
const map = (b: Record<string, Binding>) => new Mapping(b);

test('7-bit knob covers the whole range', () => {
  const m = map({ 'ch1-low': cc() });
  expect(m.receive([0xb0, 7, 0])).toEqual([['ch1-low', 0]]);
  expect(m.receive([0xb0, 7, 127])).toEqual([['ch1-low', 1]]);
});
test('7-bit middle position is exactly the middle', () => {
  expect(map({ a: cc() }).receive([0xb0, 7, 64])).toEqual([['a', 0.5]]);
});
test('14-bit knob waits for the fine half, so it never jumps', () => {
  const m = map({ a: cc({ bits: 14 }) });
  expect(m.receive([0xb0, 7, 64])).toEqual([]);
  expect(m.receive([0xb0, 39, 0])).toEqual([['a', 0.5]]);
  m.receive([0xb0, 7, 127]);
  expect(m.receive([0xb0, 39, 127])).toEqual([['a', 1]]);
});
test('other controls are ignored', () => {
  const m = map({ a: cc() });
  expect(m.receive([0xb1, 7, 5])).toEqual([]);
  expect(m.receive([0xb0, 8, 5])).toEqual([]);
  expect(m.receive([0x90, 7, 5])).toEqual([]);
  expect(m.receive([0xf8])).toEqual([]);
});
test('invert, range and middle = zero', () => {
  expect(map({ a: cc({ invert: true }) }).receive([0xb0, 7, 0])).toEqual([['a', 1]]);
  expect(map({ a: cc({ from: 0.2, to: 0.6 }) }).receive([0xb0, 7, 127])).toEqual([['a', 0.6]]);
  const c = map({ a: cc({ center: true }) });
  expect(c.receive([0xb0, 7, 64])).toEqual([['a', 0]]);
  expect(c.receive([0xb0, 7, 0])).toEqual([['a', 1]]);
});
test('position switch reports its position only when switched on', () => {
  const m = map({ 'ch1-assign@0': { ...cc(), kind: 'note', number: 20 }, 'ch1-assign@1': { ...cc(), kind: 'note', number: 21 } });
  expect(m.receive([0x90, 21, 127])).toEqual([['ch1-assign', 1]]);
  expect(m.receive([0x90, 21, 0])).toEqual([]);
});
test('position switch sent as one CC with different values', () => {
  const m = map({ 'ch1-assign@0': cc({ value: 0 }), 'ch1-assign@0.5': cc({ value: 64 }) });
  expect(m.receive([0xb0, 7, 64])).toEqual([['ch1-assign', 0.5]]);
});
test('hardware report becomes a ready mapping, without uncertain controls', () => {
  const msg = (number: number, more = {}) => ({ port: 'FLX10', kind: 'cc', channel: 1, number, bits: 14, min: 0, max: 16383, last: 8192, count: 9, ...more });
  const b = bindingsFromReport({ demo: false, controls: {
    'ch1-low': { status: 'ok', message: msg(15), duplicateOf: null },
    'ch1-hi': { status: 'ok', message: msg(15), duplicateOf: 'ch1-low' },
    'ch1-mid': { status: 'missing', message: null },
    'ch1-assign-thru': { status: 'ok', message: msg(3, { kind: 'note', bits: 7, last: 0 }), duplicateOf: null },
    'fx-echo': { status: 'ok', message: msg(9), duplicateOf: null },
  } });
  expect(Object.keys(b).sort()).toEqual(['ch1-assign@0.5', 'ch1-low', 'fx-select@1']);
  expect(b['ch1-low']).toMatchObject({ number: 15, bits: 14 });
});
test('demo report and foreign files are refused', () => {
  expect(() => bindingsFromReport({ demo: true, controls: {} })).toThrow('demo');
  expect(() => bindingsFromReport({ hello: 1 })).toThrow();
  expect(() => bindingsFromReport(null)).toThrow();
});
test('damaged saved bindings are dropped', () => {
  expect(sanitizeBindings({ 'ch1-low': cc(), x: 5, y: { kind: 'cc' }, z: null })).toEqual({ 'ch1-low': cc() });
  expect(sanitizeBindings('nope')).toEqual({});
});

test('momentary button gives one press, not on and off', () => {
  const m = map({ 'deck1-vocal': cc({ kind: 'note', number: 30, button: 'press' }) });
  expect(m.receive([0x90, 30, 127])).toEqual([['deck1-vocal', 'press']]);
  expect(m.receive([0x90, 30, 0])).toEqual([]);
});
test('button that reports its state sets the state directly', () => {
  const m = map({ 'deck1-vocal': cc({ kind: 'note', number: 30, button: 'state' }) });
  expect(m.receive([0x90, 30, 127])).toEqual([['deck1-vocal', 1]]);
  expect(m.receive([0x90, 30, 0])).toEqual([['deck1-vocal', 0]]);
});
test('report turns toggle buttons into state and the rest into presses', () => {
  const button = (behaviour: string) => ({ status: 'ok', behaviour, duplicateOf: null, message: { port: 'p', kind: 'note', channel: 1, number: 3, bits: 7, min: 0, max: 127, last: 0, count: 4 } });
  const b = bindingsFromReport({ demo: false, controls: { 'deck1-vocal': button('toggle'), 'deck1-drums': button('momentary') } });
  expect(b['deck1-vocal']!.button).toBe('state');
  expect(b['deck1-drums']!.button).toBe('press');
});

test('microphone switch from the report', () => {
  const pos = (number: number) => ({ status: 'ok', duplicateOf: null, message: { port: 'p', kind: 'note', channel: 7, number, bits: 7, min: 0, max: 127, last: 127, count: 1 } });
  const b = bindingsFromReport({ demo: false, controls: { 'mic-on': pos(1), 'mic-talkover': pos(2), 'mic-off': pos(3), 'mic-level': pos(4) } });
  expect(Object.keys(b).sort()).toEqual(['mic@0', 'mic@1', 'mic@2']);
  expect(new Mapping(b).receive([0x96, 3, 127])).toEqual([['mic', 0]]);
});
