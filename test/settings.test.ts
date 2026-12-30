import { expect, test } from 'vitest';
import { DEFAULTS, FLUID_PARAMS, sanitize } from '../src/control/params';

test('panel has exactly six sliders and shows 35% of the DJ by default', () => {
  expect(FLUID_PARAMS).toHaveLength(6);
  expect(DEFAULTS.params.visible).toBe(0.35);
});
test('damaged or old saved settings fall back to defaults', () => {
  expect(sanitize(null)).toEqual(DEFAULTS);
  expect(sanitize({ params: { visible: 'x', swirl: 99, nope: 1 }, rotate: 45 })).toEqual({
    ...DEFAULTS, params: { ...DEFAULTS.params, swirl: FLUID_PARAMS.find((p) => p.id === 'swirl')!.max },
  });
});
test('valid settings survive', () => {
  const s = { ...DEFAULTS, mirror: false, rotate: 90, params: { ...DEFAULTS.params, palette: 2 } };
  expect(sanitize(JSON.parse(JSON.stringify(s)))).toEqual(s);
});
test('crop always leaves some picture', () => {
  const c = sanitize({ crop: { left: 0.9, right: 0.9, top: 0, bottom: 0 } }).crop;
  expect(1 - c.left - c.right).toBeGreaterThanOrEqual(0.1);
});
test('settings saved before the microphone existed still load', () => {
  const { mic: _, ...old } = DEFAULTS;
  expect(sanitize(old)).toEqual(DEFAULTS);
  expect(sanitize({ mic: { variant: 'square', height: 50 } }).mic).toEqual({ ...DEFAULTS.mic, height: 1.5 });
});
