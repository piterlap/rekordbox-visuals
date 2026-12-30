import type { EffectId } from './params';

const MELT_S = 0.9;
const PATIENCE_S = 2; // longest wait for a kick

export interface SceneMix { from: EffectId | null; to: EffectId; k: number } // k: 0 = only from, 1 = only to

/** Moves from one effect to another: starts on a kick, melts, never jumps. */
export class Transition {
  private from: EffectId | null = null;
  private to: EffectId | null = null;
  private k = 1;
  private waited = 0;

  update(wanted: EffectId, hit: boolean, dt: number): SceneMix {
    this.to ??= wanted;
    if (this.from) {
      this.k += dt / MELT_S;
      if (this.k >= 1) { this.from = null; this.k = 1; }
    } else if (wanted === this.to) this.waited = 0;
    else if (hit || (this.waited += dt) > PATIENCE_S) {
      this.from = this.to;
      this.to = wanted;
      this.k = this.waited = 0;
    }
    return { from: this.from, to: this.to, k: this.k };
  }
}

/** Counts kicks, four to a bar. In a break nothing is counted, so the change waits for the beat. */
export class SceneTimer {
  private kicks = 0;
  restart(): void { this.kicks = 0; }
  update(hit: boolean, bars: number): boolean {
    if (!bars || !hit) return false;
    if (++this.kicks < bars * 4) return false;
    this.kicks = 0;
    return true;
  }
}
