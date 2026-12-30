export const CHANNELS = [1, 2, 3, 4] as const;
export const KNOBS = [['high', 'HI'], ['mid', 'MID'], ['low', 'LOW'], ['color', 'COLOR'], ['fader', 'Fader']] as const;
export const STEMS = [['drums', 'D', 'Drums'], ['vocal', 'V', 'Vocal'], ['inst', 'I', 'Instrumental']] as const;
type Four = [number, number, number, number];

/** What the audience hears, seen through the knobs. Cuts: 0 = untouched, 1 = fully cut. */
export interface Mix {
  low: number;
  mid: number;
  high: number;
  filter: number; // -1 low-pass .. 1 high-pass
  channels: Four; // audibility of every channel
  known: boolean; // any control has been touched
  stems: { drums: number; vocal: number; inst: number };
  /** Which deck a layer comes from; sums to 1 when the layer is audible. */
  vocalFrom: Four;
  instFrom: Four;
}

const NEUTRAL: Record<string, number> = { crossfader: 0.5 };
for (const ch of CHANNELS) {
  for (const id of ['high', 'mid', 'low', 'color', 'assign']) NEUTRAL[`ch${ch}-${id}`] = 0.5;
  NEUTRAL[`ch${ch}-fader`] = 1;
  for (const [id] of STEMS) NEUTRAL[`deck${ch}-${id}`] = 1;
}
export const isMixerControl = (id: string) => id in NEUTRAL;
export const isStem = (id: string) => id.startsWith('deck');

/** Share of a channel let through by the crossfader. assign: 0 = A, 0.5 = THRU, 1 = B. */
export function crossfaderShare(assign: number, position: number): number {
  if (assign > 0.25 && assign < 0.75) return 1;
  return Math.min(1, 2 * (assign <= 0.25 ? 1 - position : position));
}

const withDeadZone = (v: number, zone: number) => (v <= zone ? 0 : (v - zone) / (1 - zone));
const cut = (v: number) => withDeadZone((0.5 - v) * 2, 0.05);

export class Mixer {
  values: Record<string, number> = { ...NEUTRAL };
  /** Controls whose real position has been seen. */
  known = new Set<string>();

  set(id: string, value: number): void {
    if (!isMixerControl(id) || !Number.isFinite(value)) return;
    this.values[id] = Math.min(1, Math.max(0, value));
    this.known.add(id);
  }

  /** A button that only says "pressed". */
  press(id: string): void {
    if (id === 'stems-reset') { for (const ch of CHANNELS) for (const [s] of STEMS) this.set(`deck${ch}-${s}`, 1); }
    else if (isStem(id)) this.set(id, this.values[id]! > 0.5 ? 0 : 1);
  }

  reset(): void {
    this.values = { ...NEUTRAL };
    this.known.clear();
  }

  mix(): Mix {
    const v = (id: string) => this.values[id]!;
    // A channel whose fader never moved is probably unused, once another fader has moved.
    const anyFader = CHANNELS.some((ch) => this.known.has(`ch${ch}-fader`));
    const heard = CHANNELS.map((ch) => {
      if (anyFader && !this.known.has(`ch${ch}-fader`)) return 0;
      const f = v(`ch${ch}-fader`);
      return (f < 0.02 ? 0 : f) * crossfaderShare(v(`ch${ch}-assign`), v('crossfader'));
    }) as Four;
    const total = heard.reduce((a, b) => a + b, 0);
    const weighted = (of: (ch: number) => number) =>
      total === 0 ? 0 : heard.reduce((sum, h, i) => sum + h * of(CHANNELS[i]!), 0) / total;
    const layer = (stem: string) => heard.map((h, i) => h * v(`deck${i + 1}-${stem}`)) as Four;
    const share = (l: Four) => { const s = l.reduce((a, b) => a + b, 0); return (s ? l.map((x) => x / s) : l) as Four; };
    const vocal = layer('vocal');
    const inst = layer('inst');
    return {
      low: weighted((ch) => cut(v(`ch${ch}-low`))),
      mid: weighted((ch) => cut(v(`ch${ch}-mid`))),
      high: weighted((ch) => cut(v(`ch${ch}-high`))),
      filter: weighted((ch) => {
        const c = (v(`ch${ch}-color`) - 0.5) * 2;
        return Math.sign(c) * withDeadZone(Math.abs(c), 0.05);
      }),
      channels: heard,
      known: this.known.size > 0,
      stems: { drums: Math.max(...layer('drums')), vocal: Math.max(...vocal), inst: Math.max(...inst) },
      vocalFrom: anyFader ? share(vocal) : [1, 0, 0, 0],
      instFrom: anyFader ? share(inst) : [1, 0, 0, 0],
    };
  }
}
