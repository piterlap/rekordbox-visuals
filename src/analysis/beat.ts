const [SHORTEST, LONGEST] = [0.35, 0.7]; // 86 to 171 BPM

/** Rough beat length from the gaps between kicks. A real shared clock comes with iteration 3. */
export class BeatLength {
  seconds = 60 / 122;
  private gaps: number[] = [];

  /** gap: seconds since the previous kick. */
  hit(gap: number): void {
    if (gap > 2.5) return; // a break, not a beat
    while (gap < SHORTEST) gap *= 2;
    while (gap > LONGEST) gap /= 2;
    this.gaps.push(gap);
    if (this.gaps.length > 9) this.gaps.shift();
    if (this.gaps.length >= 4) this.seconds = [...this.gaps].sort((a, b) => a - b)[this.gaps.length >> 1]!;
  }
}
