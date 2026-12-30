import type { Features } from '../analysis/features';
import type { LookState } from '../control/look';
import type { Mix } from '../control/mixer';
import type { ParamDef } from '../control/params';
import type { Gpu, Size, Target } from '../render/gl';

export interface FrameInput {
  time: number;
  camera: Target; // prepared picture: mirrored, rotated, cropped
  motion: Target; // xy = flow in screen heights/s, z = motion 0..1, w = presence 0..1
  center: Target; // 1x1, xy = where the DJ is
  audio: Features;
  params: Record<string, number>;
  look: LookState; // knobs and stem layers
  mix: Mix;
}

export interface Effect {
  id: string;
  name: string;
  params: readonly ParamDef[];
  init(gpu: Gpu, size: Size): void;
  update(input: FrameInput, dt: number): void;
  render(input: FrameInput, target: Target): void;
  /** 0 = best quality. Keeps the current picture. */
  setQuality(level: number): void;
  dispose(): void;
}
