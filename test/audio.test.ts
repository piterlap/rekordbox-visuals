import { expect, test } from 'vitest';
import { bandLevels, rmsDb } from '../src/analysis/bands';
import { classifyChannels, percentile } from '../src/diag/audioVerdict';

const spectrumWithPeak = (hz: number) => {
  const bins = new Float32Array(1024).fill(-120);
  bins[Math.round((hz * 2048) / 48000)] = -10;
  return bins;
};
test.each([[60, 'bass'], [1000, 'mid'], [6000, 'high']] as const)('%i Hz lands in %s only', (hz, band) => {
  const l = bandLevels(spectrumWithPeak(hz), 48000);
  for (const k of ['bass', 'mid', 'high'] as const) {
    if (k === band) expect(l[k]).toBeGreaterThan(0.3);
    else expect(l[k]).toBe(0);
  }
});
test('levels tolerate digital silence', () => {
  expect(bandLevels(new Float32Array(1024).fill(-Infinity), 48000)).toEqual({ bass: 0, mid: 0, high: 0 });
  expect(rmsDb(new Float32Array(8))).toBe(-100);
});
test('full-scale square wave is 0 dB', () => {
  expect(rmsDb(Float32Array.from([1, -1, 1, -1]))).toBeCloseTo(0);
});
test('percentile picks loud moments, so pauses in speech do not hide the voice', () => {
  expect(percentile([-90, -90, -90, -90, -90, -90, -20, -20, -20, -20], 0.9)).toBe(-20);
});
test('channel roles', () => {
  const r = classifyChannels({
    silence:   [-90, -90, -90, -40],
    musicUp:   [-15, -15, -90, -40],
    musicDown: [-88, -16, -90, -40],
    voice:     [-30, -90, -90, -40],
  });
  expect(r.map((c) => c.role)).toEqual(['master', 'pre-fader', 'none', 'none']);
  expect(r.map((c) => c.hasMic)).toEqual([true, false, false, false]);
});
test('unmeasured steps stay unknown instead of guessing', () => {
  const [c] = classifyChannels({ silence: [-90], musicUp: [-15] });
  expect(c).toMatchObject({ role: 'unknown', hasMic: null });
});
