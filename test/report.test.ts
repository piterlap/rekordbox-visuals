import { expect, test } from 'vitest';
import { cleanLabel, fxReadable, summarize, type Session } from '../src/diag/report';
import { STEPS } from '../src/diag/steps';

const base = (): Session => ({ demo: false, controls: {}, answers: {}, ambient: [], initialMessages: [], camera: null, audio: null, performance: null, midi: null });
const ctl = (number: number) => ({ status: 'ok' as const, message: { port: 'p', kind: 'note' as const, channel: 5, number, bits: 7 as const, min: 0, max: 127, last: 127, count: 1 }, behaviour: null, duplicateOf: null, others: [], raw: [] });
const fx = ['fx-echo', 'fx-reverb', 'fx-trans', 'fx-phaser', 'fx-flanger'];

test('step ids are unique', () => {
  expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
});
test('fx is readable when every effect has its own message', () => {
  expect(fxReadable({ ...base(), controls: Object.fromEntries(fx.map((id, i) => [id, ctl(i)])) })).toBe(true);
});
test('fx is not readable when effects share a next button', () => {
  expect(fxReadable({ ...base(), controls: Object.fromEntries(fx.map((id) => [id, ctl(1)])) })).toBe(false);
});
test('fx is unknown when an effect was not tested', () => {
  expect(fxReadable(base())).toBeNull();
});
test('owner name is removed from device labels', () => {
  expect(cleanLabel('Aparat (iPhone (Jan))')).toBe('iPhone');
  expect(cleanLabel('Jan’s iPhone Camera')).toBe('iPhone');
  expect(cleanLabel('DDJ-FLX10 (2b73:0041)')).toBe('DDJ-FLX10 (2b73:0041)');
});
test('summary never claims success for things not tested', () => {
  const text = summarize(base());
  expect(text).not.toContain('TAK');
  expect(text).toContain('nie sprawdzono');
});
test('summary marks demo data', () => {
  expect(summarize({ ...base(), demo: true })).toContain('DEMO');
});
test('controls that sent nothing are listed by name', () => {
  const s = base();
  s.controls['mic-on'] = { ...ctl(1), status: 'missing', message: null };
  expect(summarize(s)).toContain(STEPS.find((x) => x.id === 'mic-on')!.label);
});
