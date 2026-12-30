export type AudioStepId = 'silence' | 'musicUp' | 'musicDown' | 'voice';
export type Measurements = Partial<Record<AudioStepId, number[]>>;

export interface ChannelVerdict {
  channel: number;
  /** master: music that disappears with the fader; pre-fader: music that ignores it. */
  role: 'master' | 'pre-fader' | 'none' | 'unknown';
  hasMic: boolean | null;
}

const RISE_DB = 12;
const AUDIBLE_DB = -60;

export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.round(p * (sorted.length - 1)))] ?? -100;
}

export function classifyChannels(m: Measurements): ChannelVerdict[] {
  const count = Math.max(0, ...Object.values(m).map((v) => v.length));
  return Array.from({ length: count }, (_, i) => {
    const silence = m.silence?.[i];
    const appears = (v: number | undefined) =>
      silence === undefined || v === undefined ? null : v > AUDIBLE_DB && v - silence >= RISE_DB;
    const up = m.musicUp?.[i];
    const down = m.musicDown?.[i];
    const music = appears(up);
    let role: ChannelVerdict['role'] = 'unknown';
    if (music === false) role = 'none';
    else if (music && down !== undefined) role = up! - down >= RISE_DB ? 'master' : 'pre-fader';
    return { channel: i + 1, role, hasMic: appears(m.voice?.[i]) };
  });
}
