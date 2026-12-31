import { ALL_PARAMS, DEFAULTS, EFFECTS, sanitize, type EffectId, type MicSettings, type Settings } from './params';

const MIC_LOOK = ['variant', 'height', 'thickness', 'glow', 'position', 'dim'] as const;
export type MicLook = Pick<MicSettings, (typeof MIC_LOOK)[number]>;
/** A look: the effect and its sliders. Never cameras, sound inputs or the projector. */
export interface Preset { name: string; effect: EffectId; auto: number; params: Record<string, number>; mic: MicLook; style?: number; lines?: number }

const KEY = 'dj-visuals-presets';
const micLook = (m: MicSettings): MicLook => Object.fromEntries(MIC_LOOK.map((k) => [k, m[k]])) as unknown as MicLook;
const paramsOf = (effect: EffectId) => EFFECTS.find((e) => e.id === effect)!.params.map((p) => p.id);
const ready = (name: string, effect: EffectId, params: Record<string, number>, auto = 0): Preset => ({
  name, effect, auto, mic: micLook(DEFAULTS.mic),
  params: { ...Object.fromEntries(paramsOf(effect).map((id) => [id, DEFAULTS.params[id]!])), ...params },
});

export const BUILT_IN: readonly Preset[] = [
  ready('House', 'fluid', { palette: 0, visible: 0.4, motion: 1.1, swirl: 0.4, fade: 0.35, viscosity: 0.35 }, 32),
  ready('Deep', 'fluid', { palette: 1, visible: 0.2, motion: 0.7, swirl: 0.2, fade: 0.15, viscosity: 0.7 }),
  ready('Neonowy wir', 'fluid', { palette: 2, visible: 0.6, motion: 1.6, swirl: 0.9, fade: 0.55, viscosity: 0.1 }),
  ready('Ognisko', 'fire', { visible: 0.3, 'fire-height': 0.45, 'fire-turbulence': 0.35 }),
  ready('Piekło', 'fire', { visible: 0.55, 'fire-motion': 1.7, 'fire-height': 0.95, 'fire-turbulence': 0.9, 'fire-sparks': 1 }),
  ready('Ściana kopii', 'grid', { palette: 3, visible: 0.7, 'grid-layout': 3, 'grid-step': 0, 'grid-random': 0.5 }),
  ready('Smugi w rytmie', 'trails', { palette: 0, visible: 0.6, 'trail-step': 1, 'trail-length': 0.8, 'trail-blur': 0.65, 'trail-drift': 0.6 }),
  ready('Duchy drzew', 'gods', { 'god-count': 3, 'god-trip': 0.7, 'god-leaves': 0.8 }),
];

export function presetFrom(s: Settings, name: string): Preset {
  return { name, effect: s.effect, auto: s.auto, mic: micLook(s.mic), style: s.style, lines: s.lines, params: Object.fromEntries(paramsOf(s.effect).map((id) => [id, s.params[id]!])) };
}

export const applyPreset = (s: Settings, p: Preset): Settings =>
  ({ ...s, preset: p.name, style: p.style ?? s.style, lines: p.lines ?? s.lines, effect: p.effect, auto: p.auto, mic: { ...s.mic, ...p.mic }, params: { ...s.params, ...p.params } });

export function nextPreset(list: readonly Preset[], current: string, by: 1 | -1): Preset | undefined {
  const at = list.findIndex((p) => p.name === current);
  return at < 0 ? list.at(by > 0 ? 0 : -1) : list[(at + by + list.length) % list.length];
}

const known = new Set(ALL_PARAMS.map((p) => p.id));
function clean(input: unknown): Preset | null {
  if (!input || typeof input !== 'object') return null;
  const p = input as Record<string, unknown>;
  const name = typeof p.name === 'string' ? p.name.trim().slice(0, 40) : '';
  if (!name || !EFFECTS.some((e) => e.id === p.effect)) return null;
  const own = 'style' in p ? sanitize({ style: p.style, lines: p.lines }) : null; // older files do not know it
  const safe = sanitize({ effect: p.effect, auto: p.auto, mic: p.mic, params: p.params });
  const given = Object.keys(p.params && typeof p.params === 'object' ? p.params : {}).filter((id) => known.has(id));
  return { name, effect: safe.effect, auto: safe.auto, mic: micLook(safe.mic), ...(own && { style: own.style, lines: own.lines }), params: Object.fromEntries(given.map((id) => [id, safe.params[id]!])) };
}

export const exportPresets = (list: readonly Preset[]) => JSON.stringify({ app: 'dj-visuals', presets: list }, null, 2);
export function importPresets(json: string): Preset[] {
  let data: unknown;
  try { data = JSON.parse(json); } catch { throw new Error('To nie jest plik z presetami.'); }
  const raw = (data as { presets?: unknown } | null)?.presets;
  const list = (Array.isArray(raw) ? raw : []).map(clean).filter((p) => p !== null);
  if (!list.length) throw new Error('W tym pliku nie ma presetów.');
  return list;
}

/** The user's own presets. Both windows read the same storage. */
export function loadPresets(): Preset[] {
  try { return importPresets(localStorage.getItem(KEY) ?? ''); } catch { return []; }
}
export function storePresets(list: readonly Preset[]): boolean {
  try { localStorage.setItem(KEY, exportPresets(list)); return true; } catch { return false; }
}
export const allPresets = () => { const own = loadPresets(); return [...BUILT_IN.filter((b) => !own.some((p) => p.name === b.name)), ...own]; };
