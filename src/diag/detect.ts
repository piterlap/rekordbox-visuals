import { parseMidi, type MidiKind } from '../input/midi';

export interface RawEvent { t: number; port: string; data: number[] }
export type StepKind = 'knob' | 'button' | 'selector';
export type Behaviour = 'momentary' | 'toggle' | 'press-only' | 'separate' | 'unclear';

export interface Candidate {
  port: string;
  kind: MidiKind;
  channel: number;
  number: number;
  bits: 7 | 14;
  min: number;
  max: number;
  last: number;
  count: number;
}

export interface Analysis {
  best: Candidate | null;
  candidates: Candidate[];
  behaviour: Behaviour | null;
  /** Set when the only thing that moved is already assigned to another step. */
  duplicateOf: string | null;
}

export interface Context { ambient: Set<string>; known: Map<string, string> }

interface Group { cand: Candidate; points: { t: number; v: number }[] }

/** Shorter gaps than this are one press and its release, not two presses. */
const TOGGLE_MIN_GAP_MS = 800;

export const keyOf = (c: Pick<Candidate, 'port' | 'kind' | 'channel' | 'number'>) =>
  `${c.port}|${c.kind}:${c.channel}:${c.number}`;

export function groupEvents(events: RawEvent[]): Group[] {
  const groups = new Map<string, Group>();
  const msbOf = new Map<string, { t: number; v: number }[]>();
  events.forEach((e, order) => {
    const m = parseMidi(e.data);
    if (!m) return;
    const cand: Candidate = { port: e.port, kind: m.kind, channel: m.channel, number: m.number, bits: m.kind === 'pitch' ? 14 : 7, min: 0, max: 0, last: 0, count: 0 };
    const key = keyOf(cand);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { cand, points: [] }));
    g.points.push({ t: e.t, v: m.value });
    if (m.kind === 'cc') {
      const list = msbOf.get(key) ?? [];
      list.push({ t: order, v: m.value });
      msbOf.set(key, list);
    }
  });
  // High-resolution knobs send CC n (coarse) followed by CC n+32 (fine).
  for (const [key, coarse] of [...groups]) {
    if (coarse.cand.kind !== 'cc' || coarse.cand.number > 31) continue;
    const fineKey = keyOf({ ...coarse.cand, number: coarse.cand.number + 32 });
    const fine = groups.get(fineKey);
    if (!fine || fine.points.length < coarse.points.length / 2) continue;
    const msb = msbOf.get(key)!;
    const lsb = msbOf.get(fineKey)!;
    const joined = lsb.flatMap((l, i) => {
      const m = msb.findLast((x) => x.t < l.t);
      return m ? [{ t: fine.points[i]!.t, v: (m.v << 7) | l.v }] : [];
    });
    if (!joined.length) continue;
    coarse.cand.bits = 14;
    coarse.points = joined;
    groups.delete(fineKey);
  }
  for (const { cand, points } of groups.values()) {
    const values = points.map((p) => p.v);
    cand.min = Math.min(...values);
    cand.max = Math.max(...values);
    cand.last = values.at(-1)!;
    cand.count = values.length;
  }
  return [...groups.values()];
}

const span = (c: Candidate) => (c.max - c.min) / (c.bits === 14 ? 16383 : 127);
const presses = (g: Group) => g.points.filter((p) => p.v > 0).length;
const isContinuous = (g: Group) =>
  g.cand.kind !== 'note' && new Set(g.points.map((p) => p.v)).size > 3;

export function analyze(kind: StepKind, events: RawEvent[], ctx: Context): Analysis {
  const groups = groupEvents(events).filter((g) => !ctx.ambient.has(keyOf(g.cand)));
  const isKnown = (g: Group) => ctx.known.has(keyOf(g.cand));
  const empty: Analysis = { best: null, candidates: groups.map((g) => g.cand), behaviour: null, duplicateOf: null };

  if (kind === 'selector') {
    const best = lastSelected(groups);
    return best ? { ...empty, best: best.cand } : empty;
  }

  const usable = kind === 'knob'
    ? groups.filter((g) => g.cand.kind !== 'note').sort((a, b) => span(b.cand) - span(a.cand))
    : groups.filter((g) => !isContinuous(g) && presses(g) > 0).sort((a, b) => presses(b) - presses(a));
  const fresh = usable.filter((g) => !isKnown(g));
  const best = fresh[0] ?? usable[0];
  if (!best) return empty;
  return {
    best: best.cand,
    candidates: [best, ...groups.filter((g) => g !== best)].map((g) => g.cand),
    behaviour: kind === 'button' ? behaviourOf(best, fresh) : null,
    duplicateOf: fresh.length ? null : ctx.known.get(keyOf(best.cand)) ?? null,
  };
}

/** Position switches: the message switched on last describes the current position. */
function lastSelected(groups: Group[]): Group | undefined {
  const lastTime = (g: Group, onlyOn: boolean) =>
    g.points.findLast((p) => !onlyOn || g.cand.kind !== 'note' || p.v > 0)?.t ?? -1;
  const on = groups.filter((g) => lastTime(g, true) >= 0);
  const pool = on.length ? on : groups;
  return pool.reduce<Group | undefined>(
    (a, g) => (!a || lastTime(g, on.length > 0) >= lastTime(a, on.length > 0) ? g : a), undefined);
}

function behaviourOf(best: Group, fresh: Group[]): Behaviour {
  const ons = presses(best);
  const offs = best.points.length - ons;
  if (ons >= 2) return offs === 0 ? 'press-only' : 'momentary';
  const twin = fresh.find((g) => g !== best && g.cand.port === best.cand.port && presses(g) === 1);
  if (twin) return 'separate';
  const [a, b] = best.points;
  if (a && b && a.v > 0 && b.v === 0 && b.t - a.t >= TOGGLE_MIN_GAP_MS) return 'toggle';
  return 'unclear';
}

export function isSatisfied(kind: StepKind, a: Analysis): boolean {
  if (!a.best || a.duplicateOf) return false;
  if (kind === 'knob') return span(a.best) >= 0.8;
  if (kind === 'button') return a.behaviour !== 'unclear';
  return true;
}
