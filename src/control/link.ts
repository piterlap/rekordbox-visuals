import type { Features } from '../analysis/features';
import type { Settings } from './params';

export interface DeviceOption { id: string; label: string }
export interface SourceState { ok: boolean; label: string; problem: string }

/** Everything the panel shows. Sent by the output window a few times per second. */
export interface OutputState {
  type: 'state';
  settings: Settings;
  camera: SourceState & { dark: boolean };
  audio: SourceState;
  cameras: DeviceOption[];
  microphones: DeviceOption[];
  features: Features;
  hits: number;
  fps: number;
  quality: number;
  latencyMs: number | null; // the measurable part of sound -> picture
  black: boolean;
  clean: boolean;
  fullscreen: boolean;
  problem: string;
}
export type Command =
  | { type: 'settings'; settings: Settings }
  | { type: 'key'; key: string }
  | { type: 'retry' };

export const channel = () => new BroadcastChannel('dj-visuals');
