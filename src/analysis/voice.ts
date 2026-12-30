export interface VoiceInput {
  db: number; // level of the 150-4000 Hz band
  on: boolean; // the microphone is switched on
  mixed: boolean; // the signal also contains music
  sensitivity: number;
}

const OPEN_DB = -52;
const LOUD_DB = -6;
const HOLD_S = 0.4;
const power = (db: number) => 10 ** (db / 10);

/** Decides when the voice line shows (open) and how strong it is (level). Both 0..1. */
export class Voice {
  level = 0;
  open = 0;
  private music = 0; // average power before the microphone was switched on
  private hold = 0;

  update(input: VoiceInput, dt: number): void {
    let p = power(input.db);
    if (input.mixed) {
      if (!input.on) this.music += (p - this.music) * (1 - Math.exp(-dt / 1));
      p = Math.max(1e-10, p - this.music * 1.6); // music itself varies by a decibel or two
    }
    const db = 10 * Math.log10(p);
    const speaking = input.on && db > OPEN_DB;
    this.hold = speaking ? HOLD_S : Math.max(0, this.hold - dt);
    const wanted = input.on && this.hold > 0;
    this.open = Math.min(1, Math.max(0, this.open + (wanted ? dt / 0.3 : -dt / 0.5)));

    const loud = Math.min(1, Math.max(0, (db - OPEN_DB) / (LOUD_DB - OPEN_DB)));
    const goal = speaking ? Math.min(1, loud ** 1.5 * input.sensitivity) : 0;
    this.level += (goal - this.level) * (1 - Math.exp(-dt / (goal > this.level ? 0.02 : 0.2)));
  }
}

/** Start of a window that begins at the steepest upward zero crossing: the wave stands still. */
export function steadyStart(samples: Float32Array, length: number): number {
  let best = 0;
  let steepest = 0;
  for (let i = 1; i <= samples.length - length; i++) {
    const before = samples[i - 1]!;
    const now = samples[i]!;
    if (before < 0 && now >= 0 && now - before > steepest * 1.05) { steepest = now - before; best = i; }
  }
  return best;
}
