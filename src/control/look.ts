import type { Mix } from './mixer';

/** Mixer state as the picture sees it: smooth, plus the moment the bass comes back. */
export interface LookState {
  low: number;
  mid: number;
  high: number;
  filter: number;
  slam: boolean;
  layers: [rhythm: number, human: number, space: number];
  returned: boolean; // the drums stem was just switched on
  tension: number; // build-up, 0..1
  calm: number; // break, 0..1
  drop: number; // 1 at the drop, then fades
  dropAge: number; // seconds since the drop
}

const KNOB_TAU = 0.05;
const STEM_TAU = 0.045; // about 150 ms to black
const SLAM_WINDOW = 0.4;

export class Look {
  value: LookState = { low: 0, mid: 0, high: 0, filter: 0, slam: false, layers: [1, 1, 1], returned: false, tension: 0, calm: 0, drop: 0, dropAge: 9 };
  private recentLow = 0; // highest cut within the last moment
  private drums = 1;

  update(mix: Mix, dt: number, music = { tension: 0, calm: 0, drop: false }): LookState {
    const s = this.value;
    const k = 1 - Math.exp(-dt / KNOB_TAU);
    for (const id of ['low', 'mid', 'high', 'filter'] as const) s[id] += (mix[id] - s[id]) * k;
    // The memory of the cut fades over SLAM_WINDOW, so only a quick return counts.
    this.recentLow = Math.max(mix.low, this.recentLow - dt / SLAM_WINDOW);
    s.slam = mix.low < 0.15 && this.recentLow > 0.5;
    if (s.slam) this.recentLow = 0;
    s.tension = music.tension;
    s.calm = music.calm;
    s.dropAge = music.drop ? 0 : Math.min(9, s.dropAge + dt);
    s.drop = music.drop ? 1 : s.drop < 0.005 ? 0 : s.drop * Math.exp(-dt / 0.55);
    if (music.drop) s.slam = true;

    const { stems } = mix;
    const q = 1 - Math.exp(-dt / STEM_TAU);
    [stems.drums, stems.vocal, stems.inst].forEach((v, i) => { s.layers[i]! += (v - s.layers[i]!) * q; });
    s.returned = this.drums < 0.3 && stems.drums > 0.6;
    this.drums = stems.drums;
    return s;
  }
}
