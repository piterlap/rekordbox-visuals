const WINDOW_MS = 3000;
const FIRST_RETRY_MS = 30_000;
export const LEVELS = 3; // 0 = best

/** Lowers quality when frames take too long and tries to raise it again, more and more rarely. */
export class Quality {
  level = 0;
  avgMs = 1000 / 60;
  /** A level chosen by hand, or null for automatic. */
  fixed: number | null = null;
  private budget = 21;
  private sum = 0;
  private count = 0;
  private bestLevelMs = 0;
  private calm = 0;
  private retry = FIRST_RETRY_MS;

  frame(ms: number): void {
    if (this.fixed !== null) this.level = this.fixed;
    this.sum += ms;
    this.count++;
    if (this.sum < WINDOW_MS) return;
    const avg = this.sum / this.count;
    this.avgMs = avg;
    this.sum = this.count = 0;
    if (this.fixed !== null) return;

    if (avg > this.budget) {
      this.calm = 0;
      if (this.level === 0) this.bestLevelMs = avg;
      if (this.level < LEVELS - 1) this.level++;
      else if (avg > this.bestLevelMs * 0.9) {
        // Even the lightest level is no faster: the screen refresh is the limit, not the laptop.
        this.level = 0;
        this.budget = avg * 1.2;
      }
      return;
    }
    this.calm += WINDOW_MS;
    if (this.level > 0 && this.calm >= this.retry) {
      this.level--;
      this.calm = 0;
      this.retry *= 2;
    }
  }
}
