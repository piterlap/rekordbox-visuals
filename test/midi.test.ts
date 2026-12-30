import { expect, test } from 'vitest';
import { parseMidi } from '../src/input/midi';

test('note on carries channel 1-16, number and velocity', () => {
  expect(parseMidi([0x92, 60, 127])).toEqual({ kind: 'note', channel: 3, number: 60, value: 127 });
});
test('note on with velocity 0 equals note off', () => {
  expect(parseMidi([0x90, 11, 0])).toEqual(parseMidi([0x80, 11, 64]));
});
test('control change', () => {
  expect(parseMidi([0xb6, 31, 5])).toEqual({ kind: 'cc', channel: 7, number: 31, value: 5 });
});
test('pitch bend is a 14-bit value', () => {
  expect(parseMidi([0xe0, 0, 64])).toEqual({ kind: 'pitch', channel: 1, number: 0, value: 8192 });
});
test('clock, active sensing and truncated data are ignored', () => {
  expect(parseMidi([0xf8])).toBeNull();
  expect(parseMidi([0xfe])).toBeNull();
  expect(parseMidi([0xb0, 1])).toBeNull();
  expect(parseMidi([])).toBeNull();
});
