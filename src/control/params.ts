export interface ParamDef {
  id: string;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  default: number;
  names?: string[]; // shown instead of the number
}

export const PALETTE_NAMES = ['Zachód słońca', 'Laguna', 'Neon', 'Złoto i szmaragd', 'Lód'];

export const FLUID_PARAMS: readonly ParamDef[] = [
  { id: 'visible', label: 'Ile mnie widać', hint: 'moja sylwetka na tle płynu', min: 0, max: 1, step: 0.01, default: 0.35 },
  { id: 'motion', label: 'Siła ruchu', hint: 'jak mocno ręce mieszają płyn', min: 0, max: 2, step: 0.01, default: 1 },
  { id: 'swirl', label: 'Wirowość', hint: 'od gładkich fal do drobnych wirów', min: 0, max: 1, step: 0.01, default: 0.45 },
  { id: 'fade', label: 'Zanikanie', hint: 'jak szybko kolor znika', min: 0, max: 1, step: 0.01, default: 0.4 },
  { id: 'viscosity', label: 'Lepkość', hint: 'od wody do miodu', min: 0, max: 1, step: 0.01, default: 0.3 },
  { id: 'palette', label: 'Paleta', hint: 'zestaw kolorów', min: 0, max: PALETTE_NAMES.length - 1, step: 1, default: 0, names: PALETTE_NAMES },
];

export const MIC_VARIANTS = ['line', 'mirror', 'circle'] as const;
export interface MicSettings {
  source: string; // '' = the music input, 'demo', 'off' or a device id
  auto: boolean; // separate input: the voice opens the line without any button
  variant: (typeof MIC_VARIANTS)[number];
  sensitivity: number;
  height: number;
  thickness: number;
  glow: number;
  position: number; // from the top
  dim: number; // how much the background fades
}
const MIC_LIMITS = { sensitivity: [0.2, 3, 1], height: [0.2, 1.5, 1], thickness: [0.3, 3, 1], glow: [0, 2, 1], position: [0.2, 0.8, 0.6], dim: [0, 1, 0.6] } as const;

export interface Settings {
  mic: MicSettings;
  params: Record<string, number>;
  cameraId: string; // device id, '' = system default, 'demo', 'off'
  audioId: string;
  mirror: boolean;
  rotate: number;
  brightness: number;
  contrast: number;
  /** Part of the picture that is ignored on each side, 0..0.45. */
  crop: { left: number; right: number; top: number; bottom: number };
  quality: number; // -1 = automatic
  monitor: boolean; // play the demo beat aloud
  midi: boolean; // connect to the controller
}

export const DEFAULTS: Settings = {
  mic: { source: '', auto: false, variant: 'line', sensitivity: 1, height: 1, thickness: 1, glow: 1, position: 0.6, dim: 0.6 },
  params: Object.fromEntries(FLUID_PARAMS.map((p) => [p.id, p.default])),
  cameraId: '', audioId: '', mirror: true, rotate: 0, brightness: 1, contrast: 1,
  crop: { left: 0, right: 0, top: 0, bottom: 0 }, quality: -1, monitor: false, midi: false,
};

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const text = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);
const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const object = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;

/** Accepts anything, returns complete and safe settings. */
export function sanitize(input: unknown): Settings {
  const s = object(input);
  const params = object(s.params);
  const crop = object(s.crop);
  const mic = object(s.mic);
  const micNumber = (id: keyof typeof MIC_LIMITS) => num(mic[id], MIC_LIMITS[id][0], MIC_LIMITS[id][1], MIC_LIMITS[id][2]);
  const side = (id: keyof Settings['crop']) => num(crop[id], 0, 0.45, 0);
  return {
    mic: {
      source: text(mic.source, ''), auto: flag(mic.auto, false), variant: MIC_VARIANTS.find((v) => v === mic.variant) ?? 'line',
      sensitivity: micNumber('sensitivity'), height: micNumber('height'), thickness: micNumber('thickness'),
      glow: micNumber('glow'), position: micNumber('position'), dim: micNumber('dim'),
    },
    params: Object.fromEntries(FLUID_PARAMS.map((p) => [p.id, num(params[p.id], p.min, p.max, p.default)])),
    cameraId: text(s.cameraId, DEFAULTS.cameraId),
    audioId: text(s.audioId, DEFAULTS.audioId),
    mirror: flag(s.mirror, DEFAULTS.mirror),
    rotate: [0, 90, 180, 270].includes(s.rotate as number) ? (s.rotate as number) : 0,
    brightness: num(s.brightness, 0.3, 3, 1),
    contrast: num(s.contrast, 0.5, 2, 1),
    crop: { left: side('left'), right: side('right'), top: side('top'), bottom: side('bottom') },
    quality: [-1, 0, 1, 2].includes(s.quality as number) ? (s.quality as number) : -1,
    monitor: flag(s.monitor, DEFAULTS.monitor),
    midi: flag(s.midi, DEFAULTS.midi),
  };
}
