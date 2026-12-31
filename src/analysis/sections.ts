import type { Mix } from '../control/mixer';
import type { Bands } from './bands';

export type Section = 'play' | 'break' | 'build' | 'drop';
export type SectionEvent = 'break' | 'build' | 'drop' | 'swap' | 'stem';
const LOCK_S = 8;
const SILENCE = 0.15;
const slide = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));

/** Finds breaks, build-ups and drops by ear, and tells them apart from what the DJ does by hand. */
export class Sections {
  section: Section = 'play';
  tension = 0; // 0..1, grows in a build-up
  calm = 0; // 0..1, how deep in a break
  /** Bass has to fall this far below its average, for this long. */
  depth = 0.14;
  hold = 4;
  bassNow = 0;
  bassUsual = 0;
  private low = 0; // seconds without bass
  private lock = 0;
  private since = 0; // seconds in this section
  private hand: 'swap' | 'stem' | null = null; // the DJ took the bass away
  private handAgo = 9;
  private lastHand: 'swap' | 'stem' = 'swap';
  private busy = 0; // highs and mids now
  private busyThen = 0; // and at the start of the break
  private heard = 0; // seconds of music
  private quiet = 9; // seconds of silence
  private forced = false;

  force(): void { this.forced = true; }

  update(levels: Bands, hit: boolean, mix: Mix, dt: number, beat: number): SectionEvent | null {
    this.since += dt;
    this.lock = Math.max(0, this.lock - dt);
    // Kicks leave gaps, so the bass is held for a little more than a beat.
    this.bassNow = Math.max(levels.bass, slide(this.bassNow, levels.bass, dt, beat * 0.9));
    this.quiet = Math.max(levels.bass, levels.mid, levels.high) > SILENCE ? 0 : this.quiet + dt;
    const loud = this.quiet < 1.5; // sparse sounds leave gaps
    this.busy = slide(this.busy, levels.high * 0.7 + levels.mid * 0.3 + (hit ? 0.02 : 0), dt, 0.8);
    const gone = this.bassUsual - this.bassNow > this.depth;

    const total = mix.channels.reduce((a, b) => a + b, 0);
    const cut = mix.low > 0.35 || mix.filter > 0.35 || total < 0.05 ? 'swap' : mix.stems.drums < 0.5 * Math.min(1, total) || mix.stems.inst < 0.5 * Math.min(1, total) ? 'stem' : null;
    if (cut) { this.lastHand = cut; this.handAgo = 0; } else this.handAgo += dt;

    let event: SectionEvent | null = null;
    if (this.forced) {
      this.forced = false;
      event = this.go('drop');
    } else if (!loud) {
      this.low = 0;
      this.hand = null;
      if (this.section !== 'drop') this.section = 'play';
    } else if (this.section === 'play' || this.section === 'drop') {
      if (!gone) {
        if (this.hand && this.low > 0.3) event = this.hand;
        this.low = 0;
        this.hand = null;
        this.heard += dt;
        if (!cut) this.bassUsual = this.heard < 2 ? Math.max(this.bassUsual, this.bassNow) : slide(this.bassUsual, this.bassNow, dt, 8);
      } else {
        // Whoever moved first decides: a hand on the mixer, or the track itself.
        if (this.low < 1 && this.handAgo < 0.6) this.hand = this.lastHand;
        this.low += dt;
        if (!this.hand && this.low > this.hold && this.lock === 0) event = this.go('break');
      }
      if (this.section === 'drop' && this.since > LOCK_S) this.section = 'play';
    } else {
      this.low = gone ? this.low + dt : 0;
      if (!gone) event = this.go('drop');
      else if (this.section === 'break' && this.since > 1.5 && this.busy - this.busyThen > 0.045) event = this.go('build');
      else if (this.section === 'break') this.busyThen = Math.min(this.busyThen, this.busy);
      if (this.since > 90) this.section = 'play'; // a track without bass
    }

    const build = this.section === 'build' ? 0.35 + 0.65 * Math.min(1, this.since / 12) : 0;
    this.tension = slide(this.tension, build, dt, this.section === 'build' ? 0.6 : 0.12);
    this.calm = slide(this.calm, this.section === 'break' ? 1 : this.section === 'build' ? 0.6 : 0, dt, this.section === 'break' ? 2 : 0.3);
    return event;
  }

  private go(to: 'break' | 'build' | 'drop'): SectionEvent {
    this.section = to;
    this.since = 0;
    if (to === 'break') this.busyThen = this.busy;
    if (to === 'drop') { this.lock = LOCK_S; this.low = 0; this.hand = null; }
    return to;
  }
}
