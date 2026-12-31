import { parseMidi, type MidiKind } from '../input/midi';
import { ALL_PARAMS } from './params';
import { FX_BUTTONS } from './beatfx';
import { isMixerControl, isStem } from './mixer';

export interface Binding {
  kind: MidiKind;
  channel: number;
  number: number;
  bits: 7 | 14;
  invert: boolean;
  center: boolean; // the middle of the knob means zero
  from: number;
  to: number;
  value?: number; // position switches that use one CC with several values
  button?: 'press' | 'state'; // press: only "pressed"; state: on and off are separate messages
}

const BUTTONS = ['stems-reset', 'mic-toggle', 'tap', 'drop', 'preset-prev', 'preset-next', ...FX_BUTTONS];
/** Targets: mixer controls, 'chN-assign@position', 'mic@0|1|2' (off, on, talkover), buttons and 'param:id'. */
export const isTarget = (id: string) =>
  isMixerControl(id.split('@')[0]!) || BUTTONS.includes(id) || id === 'fx-depth' || /^fx-select@[0-4]$/.test(id) || /^fx-target@[0-6]$/.test(id) || /^deck[1-4]-tempo$/.test(id) || /^mic@[012]$/.test(id) || ALL_PARAMS.some((p) => id === `param:${p.id}`);
export const isButton = (id: string) => (isStem(id) && !id.endsWith('-tempo')) || BUTTONS.includes(id);

const KINDS: MidiKind[] = ['note', 'cc', 'pitch', 'program', 'pressure'];
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const unit = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1;

export function sanitizeBindings(input: unknown): Record<string, Binding> {
  if (!isRecord(input)) return {};
  return Object.fromEntries(Object.entries(input).filter(([id, b]) =>
    isTarget(id) && isRecord(b) && KINDS.includes(b.kind as MidiKind) && Number.isInteger(b.channel) && Number.isInteger(b.number)
    && (b.bits === 7 || b.bits === 14) && typeof b.invert === 'boolean' && typeof b.center === 'boolean' && unit(b.from) && unit(b.to),
  )) as Record<string, Binding>;
}

/** Exact middle for the centre detent: 64 of 127 and 8192 of 16383. */
const normalize = (v: number, bits: 7 | 14) => {
  const mid = bits === 14 ? 8192 : 64;
  const max = bits === 14 ? 16383 : 127;
  return v <= mid ? (v / mid) * 0.5 : 0.5 + ((v - mid) / (max - mid)) * 0.5;
};

/** Turns MIDI messages into changes of assigned targets. */
export class Mapping {
  private coarse = new Map<number, number>();
  constructor(public bindings: Record<string, Binding> = {}) {}

  receive(data: number[]): [target: string, value: number | 'press'][] {
    const m = parseMidi(data);
    if (!m) return [];
    const slot = m.channel * 128 + m.number;
    if (m.kind === 'cc' && m.number < 32) this.coarse.set(slot, m.value);
    const out: [string, number | 'press'][] = [];
    for (const [id, b] of Object.entries(this.bindings)) {
      if (b.kind !== m.kind || b.channel !== m.channel) continue;
      const fine = b.kind === 'cc' && b.bits === 14;
      if (m.number !== b.number + (fine ? 32 : 0)) continue;
      if (b.button === 'press') { if (m.value > 0) out.push([id, 'press']); continue; }
      if (b.button === 'state') { out.push([id, (m.value > 0) !== b.invert ? 1 : 0]); continue; }
      const [control, position] = id.split('@');
      if (position !== undefined) {
        if (b.value === undefined ? m.value > 0 : m.value === b.value) out.push([control!, Number(position)]);
        continue;
      }
      let raw = m.value;
      if (fine) {
        const high = this.coarse.get(slot - 32);
        if (high === undefined) continue;
        raw = (high << 7) | m.value;
      }
      let v = normalize(raw, b.kind === 'pitch' ? 14 : b.bits);
      if (b.invert) v = 1 - v;
      if (b.center) v = Math.abs(v - 0.5) * 2;
      out.push([id, b.from + (b.to - b.from) * v]);
    }
    return out;
  }
}

export const describe = (b: Binding) =>
  `${b.kind === 'note' ? 'Note' : b.kind === 'cc' ? 'CC' : b.kind} ${b.number}, kanał MIDI ${b.channel}`;

const MIC: Record<string, string> = { 'mic-off': 'mic@0', 'mic-on': 'mic@1', 'mic-talkover': 'mic@2' };
const REPORT_FX = ['reverb', 'echo', 'trans', 'phaser', 'flanger'];
const REPORT_TARGETS = ['1', '2', '3', '4', 'master', 'mic', 'sampler'];
const fxStep = (step: string) => {
  const select = REPORT_FX.indexOf(step.replace(/^fx-/, ''));
  const target = REPORT_TARGETS.indexOf(step.replace(/^fx-ch-/, ''));
  return step.startsWith('fx-ch-') ? `fx-target@${target}` : step.startsWith('fx-') && select >= 0 ? `fx-select@${select}` : undefined;
};
const POSITIONS: Record<string, string> = { a: '0', thru: '0.5', b: '1' };

/** Reads midi-flx10.json saved by the hardware test page. Throws a message for the user. */
export function bindingsFromReport(report: unknown): Record<string, Binding> {
  if (!isRecord(report) || !isRecord(report.controls)) throw new Error('To nie jest raport z testu sprzętu.');
  if (report.demo) throw new Error('To raport z trybu demo. Numery są w nim zmyślone.');
  const found: Record<string, unknown> = {};
  for (const [step, r] of Object.entries(report.controls)) {
    if (!isRecord(r) || r.status !== 'ok' || r.duplicateOf || !isRecord(r.message)) continue;
    const id = MIC[step] ?? fxStep(step) ?? step.replace(/-hi$/, '-high').replace(/-assign-(a|b|thru)$/, (_, p: string) => `-assign@${POSITIONS[p]}`);
    const m = r.message;
    found[id] = {
      kind: m.kind, channel: m.channel, number: m.number, bits: m.bits, invert: false, center: false, from: 0, to: 1,
      ...(id.includes('@') && m.kind === 'cc' ? { value: m.last } : {}),
      ...(isButton(id) ? { button: r.behaviour === 'toggle' ? 'state' : 'press' } : {}),
    };
  }
  return sanitizeBindings(found);
}
