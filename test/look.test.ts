import { expect, test } from 'vitest';
import { Look } from '../src/control/look';
import type { Mix } from '../src/control/mixer';

const mix = (o: Partial<Mix> = {}): Mix => ({ low: 0, mid: 0, high: 0, filter: 0, channels: [1, 0, 0, 0], known: true, stems: { drums: 1, vocal: 1, inst: 1 }, vocalFrom: [1, 0, 0, 0], instFrom: [1, 0, 0, 0], ...o });
const run = (l: Look, m: Mix, seconds: number) => { let slams = 0; for (let t = 0; t < seconds; t += 1 / 60) if (l.update(m, 1 / 60).slam) slams++; return slams; };

test('follows the knob within a tenth of a second, without steps', () => {
  const l = new Look();
  const first = l.update(mix({ low: 1 }), 1 / 60).low;
  expect(first).toBeLessThan(0.6);
  run(l, mix({ low: 1 }), 0.15);
  expect(l.value.low).toBeGreaterThan(0.9);
});
test('bringing the bass back quickly lands once', () => {
  const l = new Look();
  run(l, mix({ low: 1 }), 1);
  expect(run(l, mix(), 2)).toBe(1);
});
test('a slow return does not land', () => {
  const l = new Look();
  run(l, mix({ low: 1 }), 1);
  let slams = 0;
  for (let i = 0; i < 300; i++) if (l.update(mix({ low: 1 - i / 300 }), 1 / 60).slam) slams++;
  expect(slams).toBe(0);
});
test('a stem cut is gone within 200 ms and its return is reported once', () => {
  const l = new Look();
  const off = mix({ stems: { drums: 0, vocal: 1, inst: 1 } });
  run(l, off, 0.2);
  expect(l.value.layers[0]).toBeLessThan(0.02);
  let returns = 0;
  for (let i = 0; i < 30; i++) if (l.update(mix(), 1 / 60).returned) returns++;
  expect(returns).toBe(1);
});
