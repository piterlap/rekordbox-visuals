import { expect, test } from 'vitest';
import { applyPreset, BUILT_IN, exportPresets, importPresets, nextPreset, presetFrom } from '../src/control/presets';
import { DEFAULTS, EFFECTS, sanitize } from '../src/control/params';

const base = () => sanitize({ ...DEFAULTS, cameraId: 'front', faces: [{ x: 0.2, y: 0.5, size: 0.3 }], mirror: false });

test('there are ready presets for every effect, one is called House, and all have valid values', () => {
  expect(BUILT_IN.length).toBeGreaterThanOrEqual(5);
  expect(BUILT_IN.map((p) => p.name)).toContain('House');
  expect(new Set(BUILT_IN.map((p) => p.effect)).size).toBe(EFFECTS.length);
  for (const p of BUILT_IN) {
    const s = applyPreset(base(), p);
    expect(sanitize(s)).toEqual(s);
    for (const [k, v] of Object.entries(p.params)) expect(s.params[k]).toBe(v);
  }
});
test('a preset changes the look, never the camera, projector or places of faces', () => {
  const s = base();
  const next = applyPreset(s, BUILT_IN.find((p) => p.effect === 'gods')!);
  expect(next.effect).toBe('gods');
  expect([next.cameraId, next.mirror, next.faces, next.mask]).toEqual([s.cameraId, s.mirror, s.faces, s.mask]);
});
test('saving and applying gives back the same look', () => {
  const s = sanitize({ ...base(), effect: 'fire', params: { ...DEFAULTS.params, 'fire-height': 0.9, visible: 0.1 } });
  const back = applyPreset(base(), presetFrom(s, 'Moje'));
  expect(back.params['fire-height']).toBe(0.9);
  expect(back.params.visible).toBe(0.1);
  expect(back.preset).toBe('Moje');
});
test('arrows walk through the list and wrap around', () => {
  const list = BUILT_IN;
  expect(nextPreset(list, '', 1)).toBe(list[0]);
  expect(nextPreset(list, '', -1)).toBe(list.at(-1));
  expect(nextPreset(list, list.at(-1)!.name, 1)).toBe(list[0]);
  expect(nextPreset(list, list[0]!.name, -1)).toBe(list.at(-1));
});
test('export and import, with damaged entries skipped and values limited', () => {
  const mine = presetFrom(base(), 'Plaża');
  expect(importPresets(exportPresets([mine]))).toEqual([mine]);
  const odd = JSON.stringify({ presets: [{ name: 'X', effect: 'fire', params: { 'fire-height': 99, unknown: 3 } }, { name: 5 }, null, { name: 'Y', effect: 'nope' }] });
  const got = importPresets(odd);
  expect(got.map((p) => p.name)).toEqual(['X']);
  expect(got[0]!.params['fire-height']).toBe(1);
  expect(got[0]!.params).not.toHaveProperty('unknown');
  expect(() => importPresets('not json')).toThrow();
  expect(() => importPresets('{"presets":[]}')).toThrow();
});
test('my own preset remembers how I look, the ready ones leave it alone', () => {
  const s = sanitize({ ...base(), style: 1, lines: 1.5 });
  const saved = importPresets(exportPresets([presetFrom(s, 'Kontur')]))[0]!;
  expect([applyPreset(base(), saved).style, applyPreset(base(), saved).lines]).toEqual([1, 1.5]);
  expect(applyPreset(s, BUILT_IN[0]!).style).toBe(1);
  expect(sanitize({}).style).toBe(0);
  expect(sanitize({ style: 99 }).style).toBe(0);
});
