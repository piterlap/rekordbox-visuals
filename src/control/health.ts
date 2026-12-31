export interface HealthPoint { t: number; fps: number; mb: number }
const MAX_POINTS = 720; // two hours, one point every ten seconds

/** Smoothness and memory over the whole evening. Remembers the worst moment of each interval. */
export class Health {
  points: HealthPoint[] = [];
  private every = 10;
  private open: HealthPoint | null = null; // the interval being measured

  /** Seconds, frames per second, megabytes. Returns true when a point was added. */
  add(t: number, fps: number, mb: number): boolean {
    if (!this.open) { this.open = { t, fps, mb }; return false; }
    this.open.fps = Math.min(this.open.fps, fps);
    this.open.mb = Math.max(this.open.mb, mb);
    if (t - this.open.t < this.every) return false;
    this.points.push(this.open);
    this.open = { t, fps, mb };
    if (this.points.length > MAX_POINTS) {
      this.every *= 2;
      this.points = this.points.flatMap((p, i, all) => (i % 2 ? [] : [{ t: p.t, fps: Math.min(p.fps, all[i + 1]?.fps ?? p.fps), mb: Math.max(p.mb, all[i + 1]?.mb ?? p.mb) }]));
    }
    return true;
  }

  verdict(): 'short' | 'steady' | 'slower' | 'memory' {
    const n = Math.floor(this.points.length / 4);
    if (n < 6) return 'short';
    const mean = (list: HealthPoint[], k: 'fps' | 'mb') => list.reduce((a, p) => a + p[k], 0) / list.length;
    const [start, end] = [this.points.slice(0, n), this.points.slice(-n)];
    if (mean(end, 'fps') < mean(start, 'fps') * 0.85) return 'slower';
    if (mean(end, 'mb') > mean(start, 'mb') * 1.6 + 30) return 'memory';
    return 'steady';
  }
}
