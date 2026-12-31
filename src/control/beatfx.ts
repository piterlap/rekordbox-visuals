import type { Mix } from './mixer';

export type FxId = 'reverb' | 'echo' | 'trans' | 'phaser' | 'flanger';
interface FxDef { id: FxId; name: string; values: readonly number[]; start: number; unit: '%' | 'beat' }
export const FX: readonly FxDef[] = [
  { id: 'reverb', name: 'REVERB', values: [10, 25, 50, 75, 100], start: 2, unit: '%' },
  { id: 'echo', name: 'ECHO', values: [1 / 8, 1 / 4, 1 / 2, 3 / 4, 1, 2, 4], start: 4, unit: 'beat' },
  { id: 'trans', name: 'TRANS', values: [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4], start: 3, unit: 'beat' },
  { id: 'phaser', name: 'PHASER', values: [1, 2, 4, 8, 16, 32, 64], start: 5, unit: 'beat' },
  { id: 'flanger', name: 'FLANGER', values: [1, 2, 4, 8, 16, 32, 64], start: 5, unit: 'beat' },
];
export const FX_TARGETS = ['Kanał 1', 'Kanał 2', 'Kanał 3', 'Kanał 4', 'MASTER', 'MIC', 'SAMPLER'];
const PARTS = ['fx-part-drums', 'fx-part-vocal', 'fx-part-inst'];
export const FX_BUTTONS = ['fx-on', 'fx-beat-down', 'fx-beat-up', ...PARTS];

const FRACTIONS: Record<string, string> = { '0.0625': '1/16', '0.125': '1/8', '0.25': '1/4', '0.5': '1/2', '0.75': '3/4' };
export const beatsText = (v: number) => FRACTIONS[v] ?? String(v);

/** What the picture needs to know about Beat FX in this frame. */
export interface FxView {
  amount: Record<FxId, number>; // 0..1; echo and reverb stay up while their tail plays
  value: Record<FxId, number>;
  gate: number; // how much of the picture enters echo and reverb now
  cycle: number; // 0..1 of phaser and flanger
  beats: number;
  parts: [drums: number, vocal: number, inst: number];
  onMic: boolean;
}
export interface FxState { on: boolean; selected: number; depth: number; target: number; label: string; parts: boolean[] }

/** Mirrors the Beat FX section. The controller only says "more" or "less", so values are counted here. */
export class BeatFx {
  on = false;
  selected = 1;
  depth = 1;
  target = 4;
  parts = [true, true, true];
  view: FxView = {
    amount: { reverb: 0, echo: 0, trans: 0, phaser: 0, flanger: 0 }, value: { reverb: 50, echo: 1, trans: 0.5, phaser: 32, flanger: 32 },
    gate: 0, cycle: 0, beats: 0, parts: [1, 1, 1], onMic: false,
  };
  private index = FX.map((f) => f.start);
  private started: number | null = null;
  private tailEnd = 0; // beat at which echo and reverb are silent

  get value(): number { return FX[this.selected]!.values[this.index[this.selected]!]!; }
  get label(): string {
    const f = FX[this.selected]!;
    return `${f.name} ${f.unit === '%' ? `${this.value}%` : beatsText(this.value)}`;
  }
  get state(): FxState { return { on: this.on, selected: this.selected, depth: this.depth, target: this.target, label: this.label, parts: [...this.parts] }; }

  set(id: string, value: number): void {
    if (id === 'fx-depth') this.depth = Math.min(1, Math.max(0, value));
    else if (id === 'fx-select' && FX[value]) { if (value !== this.selected) this.started = null; this.selected = value; }
    else if (id === 'fx-target' && FX_TARGETS[value]) this.target = value;
    else if (id === 'fx-on') this.on = value > 0.5;
    else if (id === 'fx-value') this.index[this.selected] = Math.min(FX[this.selected]!.values.length - 1, Math.max(0, Math.round(value)));
    else if (PARTS.includes(id)) this.parts[PARTS.indexOf(id)] = value > 0.5;
  }
  press(id: string): void {
    if (id === 'fx-on') this.on = !this.on;
    else if (id === 'fx-beat-up') this.set('fx-value', this.index[this.selected]! + 1);
    else if (id === 'fx-beat-down') this.set('fx-value', this.index[this.selected]! - 1);
    else if (PARTS.includes(id)) this.parts[PARTS.indexOf(id)] = !this.parts[PARTS.indexOf(id)];
  }

  update(beats: number, dBeats: number, mix: Mix): FxView {
    const v = this.view;
    const heard = this.target > 3 || !mix.known || mix.channels[this.target]! > 0;
    const active = this.on && heard;
    if (!active) this.started = null;
    else this.started ??= beats;
    const id = FX[this.selected]!.id;
    v.beats = beats;
    v.value[id] = this.value;
    if (this.started !== null && this.value > 0) v.cycle = ((beats - this.started) / v.value[id]) % 1;
    const k = 1 - Math.exp(-dBeats / 0.18); // half a beat to silence
    for (const f of FX) {
      const goal = active && f.id === id ? this.depth : 0;
      if (f.id === 'echo' || f.id === 'reverb') continue;
      v.amount[f.id] += (goal - v.amount[f.id]) * k;
      if (v.amount[f.id] < 0.004 && !goal) v.amount[f.id] = 0;
    }
    const tail = id === 'echo' || id === 'reverb';
    const open = active && tail ? 1 : 0;
    v.gate += (open - v.gate) * (1 - Math.exp(-dBeats / 0.06));
    if (open) {
      for (const t of ['echo', 'reverb'] as const) v.amount[t] += ((t === id ? this.depth : 0) - v.amount[t]) * k;
      this.tailEnd = beats + (id === 'echo' ? v.value.echo * 6 : 8 + this.value * 0.12);
    } else if (beats > this.tailEnd) v.amount.echo = v.amount.reverb = 0;
    const all = !this.parts.some(Boolean);
    this.parts.forEach((on, i) => { v.parts[i] = on || all ? 1 : 0; });
    v.onMic = this.target === 5;
    return v;
  }
}
