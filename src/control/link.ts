import type { Section } from '../analysis/sections';
import type { FxState } from './beatfx';
import type { CutoutState } from '../input/cutout';
import type { Features } from '../analysis/features';
import type { Binding } from './mapping';
import type { Mix } from './mixer';
import type { EditMode } from '../render/projection';
import type { Settings } from './params';

export interface DeviceOption { id: string; label: string }
export interface SourceState { ok: boolean; label: string; problem: string }

/** Everything the panel shows. Sent by the output window a few times per second. */
export interface LogEntry { id: number; time: number; text: string }
export interface OutputState {
  type: 'state';
  fx: FxState;
  section: Section;
  tapped: boolean; // tempo set by hand
  log: LogEntry[]; // the newest ones
  settings: Settings;
  camera: SourceState & { dark: boolean };
  audio: SourceState;
  mic: SourceState & { on: boolean; open: number; level: number };
  cameras: DeviceOption[];
  microphones: DeviceOption[];
  features: Features;
  hits: number;
  cutout: CutoutState;
  fps: number;
  memoryMb: number; // 0 when the browser does not tell
  quality: number;
  latencyMs: number | null; // the measurable part of sound -> picture
  black: boolean;
  clean: boolean;
  fullscreen: boolean;
  editing: EditMode;
  problem: string;
  mixer: { values: Record<string, number>; known: string[]; mix: Mix };
  midi: { ports: string[]; problem: string; last: string };
  bindings: Record<string, Binding>;
  learning: string | null; // target waiting for a movement
}
export type Command =
  | { type: 'virtual'; id: string; value: number } // mixer moved in the panel
  | { type: 'press'; id: string }
  | { type: 'learn'; target: string | null }
  | { type: 'bind'; target: string; binding: Binding | null }
  | { type: 'bindings'; bindings: Record<string, Binding> }
  | { type: 'settings'; settings: Settings }
  | { type: 'edit'; mode: EditMode }
  | { type: 'brush'; radius: number }
  | { type: 'key'; key: string }
  | { type: 'retry' };

export const channel = () => new BroadcastChannel('dj-visuals');
