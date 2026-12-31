import { expect, test } from 'vitest';
import { Mixer, crossfaderShare } from '../src/control/mixer';

const setup = (values: Record<string, number>) => {
  const m = new Mixer();
  for (const [id, v] of Object.entries(values)) m.set(id, v);
  return m.mix();
};
const twoChannels = { 'ch1-fader': 1, 'ch2-fader': 1, 'ch3-fader': 0, 'ch4-fader': 0 };

test('bass cut on an audible channel shows', () => {
  expect(setup({ 'ch1-fader': 1, 'ch1-low': 0 }).low).toBeCloseTo(1);
});
test('bass cut on a channel with the fader down changes nothing', () => {
  expect(setup({ 'ch1-fader': 1, 'ch2-fader': 0, 'ch2-low': 0, 'ch2-color': 0, 'ch2-mid': 0, 'ch2-high': 0 }))
    .toMatchObject({ low: 0, mid: 0, high: 0, filter: 0 });
});
test('bass cut on a channel closed by the crossfader changes nothing', () => {
  const v = { ...twoChannels, 'ch1-assign': 0, 'ch2-assign': 1, crossfader: 0, 'ch2-low': 0 };
  expect(setup(v).low).toBe(0);
  expect(setup({ ...v, crossfader: 1 }).low).toBeCloseTo(1);
});
test('THRU ignores the crossfader', () => {
  expect(setup({ 'ch1-fader': 1, 'ch1-assign': 0.5, crossfader: 1, 'ch1-low': 0 }).low).toBeCloseTo(1);
});
test('bass swap: one of two equal channels is cut by half of the picture', () => {
  expect(setup({ ...twoChannels, 'ch1-low': 0 }).low).toBeCloseTo(0.5);
});
test('nothing audible gives zero, not NaN', () => {
  expect(setup({ 'ch1-fader': 0, 'ch1-low': 0 })).toMatchObject({ low: 0, filter: 0 });
});
test('the middle of a knob is neutral and boosting is not a cut', () => {
  expect(setup({ 'ch1-fader': 1, 'ch1-low': 0.51, 'ch1-color': 0.49, 'ch1-mid': 1 })).toMatchObject({ low: 0, mid: 0, filter: 0 });
});
test('filter keeps its direction', () => {
  expect(setup({ 'ch1-fader': 1, 'ch1-color': 0 }).filter).toBeCloseTo(-1);
  expect(setup({ 'ch1-fader': 1, 'ch1-color': 1 }).filter).toBeCloseTo(1);
});
test('before any fader moves every channel counts as open', () => {
  expect(setup({}).channels).toEqual([1, 1, 1, 1]);
  expect(setup({}).known).toBe(false);
});
test('channels that were never touched do not weaken the ones in use', () => {
  expect(setup({ 'ch1-fader': 1, 'ch1-low': 0 }).channels).toEqual([1, 0, 0, 0]);
});
test('crossfader: both sides are full in the middle', () => {
  expect([crossfaderShare(0, 0.5), crossfaderShare(1, 0.5)]).toEqual([1, 1]);
  expect([crossfaderShare(0, 1), crossfaderShare(1, 0)]).toEqual([0, 0]);
});
