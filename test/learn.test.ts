import { expect, test } from 'vitest';
import { Learner } from '../src/control/learn';

const sweep = (l: Learner, t0: number, ccNumber: number, values: number[]) =>
  values.forEach((v, i) => l.receive({ t: t0 + i * 20, port: 'FLX10', data: [0xb0, ccNumber, v] }));

test('assigns the knob that moved most, once it stops', () => {
  const l = new Learner('ch1-low');
  sweep(l, 0, 9, [60, 62]);
  sweep(l, 0, 7, [64, 40, 10, 0]);
  expect(l.result(100)).toBeNull();
  expect(l.result(900)).toMatchObject({ kind: 'cc', number: 7, bits: 7 });
});
test('a tiny touch is not enough', () => {
  const l = new Learner('ch1-low');
  sweep(l, 0, 7, [64, 66]);
  expect(l.result(5000)).toBeNull();
});
test('a button is not accepted for a knob', () => {
  const l = new Learner('ch1-low');
  l.receive({ t: 0, port: 'p', data: [0x90, 5, 127] });
  expect(l.result(5000)).toBeNull();
});
test('a switch position accepts one message', () => {
  const l = new Learner('ch1-assign@1');
  l.receive({ t: 0, port: 'p', data: [0x90, 5, 127] });
  expect(l.result(900)).toMatchObject({ kind: 'note', number: 5 });
});
test('a switch position on CC remembers the value', () => {
  const l = new Learner('ch1-assign@1');
  l.receive({ t: 0, port: 'p', data: [0xb0, 5, 127] });
  expect(l.result(900)).toMatchObject({ kind: 'cc', number: 5, value: 127 });
});
