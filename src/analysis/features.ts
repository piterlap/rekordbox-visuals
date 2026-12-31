import type { Bands } from './bands';
import { Clock } from './clock';

export interface Features {
  bass: number; // 0..1, calibrated to the last ~10 s
  mid: number;
  high: number;
  energy: number; // overall loudness, slow
  hit: boolean; // a bass hit started in this frame
  beat: number; // seconds per beat
  beats: number; // position in beats, only ever grows
  bpm: number;
  sure: boolean; // the tempo can be trusted
}

const SILENCE = 0.15; // band level below which nothing counts as music
const MIN_RANGE = 0.15; // keeps a flat signal from being blown up into movement
const CALIBRATION_S = 10;

const approach = (from: number, to: number, dt: number, tau: number) =>
  from + (to - from) * (1 - Math.exp(-dt / tau));

class BandFollower {
  private lo = -1;
  private hi = -1;
  value = 0;
  raw = 0;

  constructor(private attack: number, private release: number) {}

  update(level: number, dt: number): void {
    if (level < SILENCE) this.raw = 0;
    else {
      if (this.lo < 0) this.lo = this.hi = level;
      this.lo = level < this.lo ? level : approach(this.lo, level, dt, CALIBRATION_S);
      this.hi = level > this.hi ? level : approach(this.hi, level, dt, CALIBRATION_S);
      this.raw = Math.min(1, (level - this.lo) / Math.max(MIN_RANGE, this.hi - this.lo));
    }
    this.value = approach(this.value, this.raw, dt, this.raw > this.value ? this.attack : this.release);
  }
}

/** Turns raw band levels into stable control signals, independent of input volume. */
export class AudioFeatures {
  private bass = new BandFollower(0.012, 0.22);
  private mid = new BandFollower(0.03, 0.25);
  private high = new BandFollower(0.01, 0.12);
  readonly clock = new Clock();
  private slowBass = 0;
  private sinceHit = 1;
  private armed = true;
  private out: Features = { bass: 0, mid: 0, high: 0, energy: 0, hit: false, beat: 60 / 122, beats: 0, bpm: 122, sure: false };

  update(levels: Bands, dt: number): Features {
    this.bass.update(levels.bass, dt);
    this.mid.update(levels.mid, dt);
    this.high.update(levels.high, dt);
    this.sinceHit += dt;
    const rise = this.bass.raw - this.slowBass;
    this.slowBass = approach(this.slowBass, this.bass.raw, dt, 0.15);
    const hit = this.armed && rise > 0.35 && this.sinceHit > 0.25;
    if (hit) { this.sinceHit = 0; this.armed = false; }
    else if (rise < 0.05) this.armed = true;

    const loud = Math.max(levels.bass, levels.mid, levels.high);
    const o = this.out;
    o.bass = this.bass.value;
    o.mid = this.mid.value;
    o.high = this.high.value;
    o.energy = approach(o.energy, loud < SILENCE ? 0 : Math.min(1, loud * 1.4), dt, 0.6);
    o.hit = hit;
    this.clock.update(dt, hit, levels.bass);
    o.beat = this.clock.beat;
    o.beats = this.clock.beats;
    o.bpm = this.clock.bpm;
    o.sure = this.clock.sure;
    return o;
  }
}
