export const [MIN_BPM, MAX_BPM] = [80, 180];
const LONG_S = 12;
const SHORT_S = 4;
const HOLD_BEATS = 32; // eight bars without a kick
const TAP_RANGE = 0.04; // the ear may correct a tapped tempo by this much
const wrap = (x: number) => x - Math.round(x);

interface Hit { t: number; level: number }
interface Fit { bpm: number; phase: number; score: number; half: boolean } // phase: beats since the last grid line, at time 0

/** The one source of tempo: BPM and a beat position that only ever moves forward. */
export class Clock {
  bpm = 122;
  beats = 0;
  sure = false;
  tapped = false;
  private time = 0;
  private hits: Hit[] = [];
  private taps: number[] = [];
  private goal = 122;
  private anchor: number | null = null; // tempo set by hand
  private offset = 0; // still to be caught up, in beats
  private silent = 1e9; // beats since the last kick that fitted
  private hurry = 0;

  /** Seconds per beat. */
  get beat(): number { return 60 / this.bpm; }
  get phase(): number { return this.beats - Math.floor(this.beats); }

  /** level: bass 0..1 on a dB scale, tells a kick from a bass note between the kicks. */
  update(dt: number, hit: boolean, level = 0.7): void {
    this.time += dt;
    this.hurry = Math.max(0, this.hurry - dt);
    this.silent += (dt * this.bpm) / 60;
    if (hit) {
      this.hits.push({ t: this.time, level });
      this.listen();
    }
    const newest = this.hits.at(-1);
    if (newest && this.time - newest.t < 0.08) newest.level = Math.max(newest.level, level); // the peak comes a moment later
    this.sure = this.silent < HOLD_BEATS;
    this.bpm += (this.goal - this.bpm) * (1 - Math.exp(-dt / (this.hurry ? 0.15 : 0.4)));
    // Phase errors are made up by running a little faster or slower, never by a jump.
    const step = (dt * this.bpm) / 60;
    const fix = Math.max(-0.45 * step, Math.min(0.45 * step, this.offset * (1 - Math.exp(-dt / 0.35))));
    this.offset -= fix;
    this.beats += step + fix;
  }

  /** The tempo slider moved: old kicks stop counting. */
  tempoMoved(): void { this.hurry = 6; }

  tap(): void {
    if (this.time - (this.taps.at(-1) ?? -9) > 2) this.taps = [];
    this.taps.push(this.time);
    if (this.taps.length > 8) this.taps.shift();
    if (this.taps.length < 3) return;
    const bpm = (60 * (this.taps.length - 1)) / (this.taps.at(-1)! - this.taps[0]!);
    if (bpm < MIN_BPM / 2 || bpm > MAX_BPM * 1.2) return;
    this.tapped = true;
    this.set(bpm);
    this.offset = wrap(-this.beats);
    this.silent = 0;
  }
  scale(by: 2 | 0.5): void { this.tapped = true; this.set(this.goal * by); }
  automatic(): void {
    this.anchor = null;
    this.tapped = false;
    this.hits = [];
    this.taps = [];
  }
  private set(bpm: number): void { this.anchor = this.goal = this.bpm = bpm; }

  private listen(): void {
    const keep = this.hurry ? SHORT_S : LONG_S;
    this.hits = this.hits.filter((h) => this.time - h.t < keep);
    let hits = this.hits;
    let fit = this.fit(hits);
    // The last bars may already follow a new tempo.
    const recent = hits.filter((h) => this.time - h.t < SHORT_S);
    if (recent.length >= 6 && recent.length < hits.length) {
      const fresh = this.fit(recent);
      if (fresh && (!fit || fresh.score > fit.score + 0.04)) { fit = fresh; this.hits = hits = recent; }
    }
    if (!fit || hits.length < 5 || fit.score < 0.72) return;
    this.goal = fit.bpm;
    const line = this.time * (fit.bpm / 60) - fit.phase;
    const error = line - this.beats;
    // A half-time grid fits both ways round: take the nearer one.
    const [a, b] = [wrap(error), wrap(error + 0.5)];
    this.offset = fit.half && Math.abs(b) < Math.abs(a) ? b : a;
    this.silent = 0;
  }

  /** Tempo on which the kicks line up best, the slowest of equals. */
  private fit(hits: Hit[]): Fit | null {
    if (hits.length < 4) return null;
    const [low, high] = this.anchor ? [this.anchor * (1 - TAP_RANGE), this.anchor * (1 + TAP_RANGE)] : [MIN_BPM, MAX_BPM];
    const t0 = hits.at(-1)!.t;
    const at = (bpm: number): Fit => {
      const line = (k: number, loud: boolean) => {
        let re = 0, im = 0, sum = 0;
        for (const { t, level } of hits) {
          const w = (1 + Math.max(0, 1 - (t0 - t) / 6)) * (loud ? 10 ** (level * 3.5) : 1);
          const a = (t * bpm * k * 2 * Math.PI) / 60;
          re += w * Math.cos(a);
          im += w * Math.sin(a);
          sum += w;
        }
        return { score: Math.hypot(re, im) / sum, phase: Math.atan2(im, re) / (2 * Math.PI) / k };
      };
      let best = { ...line(1, false), half: false };
      // Hits twice per beat: either loud and quiet in turns (kick, bass), or a tempo halved by hand.
      const twice = line(2, false);
      const kick = line(1, true);
      const turns = kick.score > 0.2;
      if ((turns || this.anchor) && twice.score * 0.95 > best.score) {
        const phase = turns ? twice.phase + Math.round((kick.phase - twice.phase) * 2) / 2 : twice.phase;
        best = { score: twice.score * 0.95, phase, half: !turns };
      }
      return { bpm, ...best };
    };
    const scan: Fit[] = [];
    for (let bpm = low; bpm <= high; bpm += 0.5) scan.push(at(bpm));
    const top = Math.max(...scan.map((f) => f.score));
    let i = scan.findIndex((f) => f.score > top - 0.05);
    while (scan[i + 1] && scan[i + 1]!.score > scan[i]!.score) i++;
    let best = scan[i]!;
    for (let bpm = best.bpm - 0.5; bpm <= best.bpm + 0.5; bpm += 0.05) { const f = at(bpm); if (f.score > best.score) best = f; }
    return best;
  }
}
