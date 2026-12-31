import { expect, test } from 'vitest';
import { Mixer } from '../src/control/mixer';
import { Sections, type SectionEvent } from '../src/analysis/sections';

const DT = 1 / 60;
const BEAT = 60 / 124;
interface Sound { bass: number; mid: number; high: number; hits: number }
const GROOVE: Sound = { bass: 0.8, mid: 0.55, high: 0.5, hits: 1 };
const BREAK: Sound = { bass: 0.35, mid: 0.55, high: 0.42, hits: 0 };
const mix = (set: Record<string, number> = {}) => { const m = new Mixer(); m.set('ch1-fader', 1); for (const [k, v] of Object.entries(set)) m.set(k, v); return m.mix(); };

function play(s: Sections, seconds: number, sound: (t: number) => Sound, m = mix()) {
  const events: SectionEvent[] = [];
  let next = 0;
  for (let t = 0; t < seconds; t += DT) {
    const x = sound(t);
    const p = t % BEAT;
    const hit = x.hits > 0 && t >= next;
    if (hit) next += BEAT / x.hits;
    const bass = x.bass > 0.6 && p > 0.2 ? x.bass - 0.35 : x.bass; // kicks come and go
    const e = s.update({ bass, mid: x.mid, high: x.high }, hit && x.bass > 0.6, m, DT, BEAT);
    if (e) events.push(e);
  }
  return events;
}
const rising = (t: number): Sound => ({ ...BREAK, high: 0.42 + 0.03 * t });

test('groove, break, build-up, drop, and back to groove', () => {
  const s = new Sections();
  expect(play(s, 20, () => GROOVE)).toEqual([]);
  expect(play(s, 6, () => BREAK)).toEqual(['break']);
  expect(play(s, 8, rising)).toEqual(['build']);
  expect(s.tension).toBeGreaterThan(0.4);
  expect(play(s, 0.7, () => GROOVE)).toEqual(['drop']);
  expect(s.tension).toBeLessThan(0.4);
  play(s, 9, () => GROOVE);
  expect(s.section).toBe('play');
});
test('a break shorter than four seconds is not a break', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  expect(play(s, 3, () => BREAK)).toEqual([]);
  expect(play(s, 3, () => GROOVE)).toEqual([]);
});
test('my own bass cut is not a break, its return is a swap and not a drop', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  const cut = mix({ 'ch1-low': 0 });
  expect(play(s, 10, () => ({ ...BREAK, hits: 1 }), cut)).toEqual([]);
  expect(play(s, 2, () => GROOVE)).toEqual(['swap']);
});
test('switching the drums stem off and on is not a drop either', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  expect(play(s, 8, () => BREAK, mix({ 'deck1-drums': 0 }))).toEqual([]);
  expect(play(s, 2, () => GROOVE)).toEqual(['stem']);
});
test('a cut on a silent channel changes nothing', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  const other = mix({ 'ch2-fader': 0, 'ch2-low': 0 });
  expect(play(s, 6, () => BREAK, other)).toEqual(['break']);
  expect(play(s, 1, () => GROOVE, other)).toEqual(['drop']);
});
test('holding the bass back during a real break still gives a drop', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  play(s, 6, () => BREAK);
  play(s, 2, () => BREAK, mix({ 'ch1-low': 0 }));
  expect(play(s, 1, () => GROOVE)).toEqual(['drop']);
});
test('only one drop in eight seconds, and the button always works', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  s.force();
  expect(play(s, 0.1, () => GROOVE)).toEqual(['drop']);
  expect(play(s, 5, () => BREAK)).toEqual([]);
  s.force();
  expect(play(s, 0.1, () => BREAK)).toEqual(['drop']);
});
test('silence between tracks is not a break', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  expect(play(s, 10, () => ({ bass: 0, mid: 0, high: 0, hits: 0 }))).toEqual([]);
});
test('gaps between the sounds of a sparse break are not silence', () => {
  const s = new Sections();
  play(s, 20, () => GROOVE);
  expect(play(s, 7, (t) => (t % 0.5 < 0.2 ? { ...BREAK, bass: 0 } : { bass: 0, mid: 0, high: 0, hits: 0 }))).toContain('break');
});
