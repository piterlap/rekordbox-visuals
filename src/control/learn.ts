import { analyze, type RawEvent } from '../diag/detect';
import { isButton, type Binding } from './mapping';

const QUIET_MS = 500;
const MIN_MOVE = 0.25;
const NO_CONTEXT = { ambient: new Set<string>(), known: new Map<string, string>() };

/** Waits for one control to move and turns it into an assignment. */
export class Learner {
  private events: RawEvent[] = [];
  constructor(readonly target: string) {}

  receive(e: RawEvent): void {
    this.events.push(e);
    if (this.events.length > 2000) this.events.splice(0, 1000);
  }

  /** The assignment, once the movement has stopped. */
  result(now: number): Binding | null {
    const last = this.events.at(-1);
    if (!last || now - last.t < QUIET_MS) return null;
    const position = this.target.includes('@');
    const button = isButton(this.target);
    const { best } = analyze(position ? 'selector' : button ? 'button' : 'knob', this.events, NO_CONTEXT);
    if (!best) return null;
    if (!position && !button && (best.max - best.min) / (best.bits === 14 ? 16383 : 127) < MIN_MOVE) return null;
    return {
      kind: best.kind, channel: best.channel, number: best.number, bits: best.bits,
      invert: false, center: false, from: 0, to: 1,
      ...(position && best.kind === 'cc' ? { value: best.last } : {}),
      ...(button ? { button: 'press' as const } : {}),
    };
  }
}
