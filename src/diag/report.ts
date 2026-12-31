import type { CameraInfo } from '../input/camera';
import type { AudioInfo } from '../input/audio';
import { classifyChannels, type Measurements } from './audioVerdict';
import { keyOf, type Behaviour, type Candidate } from './detect';
import { QUESTIONS, STEPS } from './steps';

export interface ControlResult {
  status: 'ok' | 'missing' | 'skipped';
  message: Candidate | null;
  behaviour: Behaviour | null;
  duplicateOf: string | null;
  others: Candidate[];
  raw: number[][]; // [ms since step start, ...MIDI bytes]
}

export interface Session {
  demo: boolean;
  controls: Record<string, ControlResult>;
  answers: Record<string, string>;
  ambient: string[];
  initialMessages: number[][];
  midi: { ports: string[]; total: number } | null;
  camera: CameraInfo | null;
  audio: { info: AudioInfo; measurements: Measurements } | null;
  performance: { avgFps: number; longFrames: number; seconds: number } | null;
}

export const emptySession = (demo: boolean): Session => ({
  demo, controls: {}, answers: {}, ambient: [], initialMessages: [],
  midi: null, camera: null, audio: null, performance: null,
});

/** Phones are usually named after their owner; the report goes into the repository. */
export const cleanLabel = (label: string) => (/iphone/i.test(label) ? 'iPhone' : label);

const FX_IDS = ['fx-echo', 'fx-reverb', 'fx-trans', 'fx-phaser', 'fx-flanger'];

/** Can the current Beat FX be told from its message alone? null = not enough data. */
export function fxReadable(s: Session): boolean | null {
  const keys = FX_IDS.map((id) => {
    const m = s.controls[id]?.message;
    return m && (m.kind === 'note' ? keyOf(m) : `${keyOf(m)}=${m.last}`);
  });
  if (keys.some((k) => !k)) return null;
  return new Set(keys).size === keys.length;
}

const yesNo = (v: boolean | null, yes: string, no: string) =>
  v === null ? 'nie sprawdzono' : v ? `TAK, ${yes}` : `NIE, ${no}`;

export function summarize(s: Session): string {
  const lines: string[] = ['Raport z iteracji 0'];
  if (s.demo) lines.push('UWAGA: tryb DEMO, dane są sztuczne i nie pochodzą ze sprzętu.');

  const results = STEPS.map((step) => ({ step, r: s.controls[step.id] }));
  const names = (status: ControlResult['status']) =>
    results.filter((x) => x.r?.status === status).map((x) => x.step.label);
  const ok = names('ok').length;
  const missing = names('missing');
  const tested = ok + missing.length;
  lines.push('', `MIDI dociera do Chrome: ${yesNo(s.midi && s.midi.total > 0 ? true : tested ? ok > 0 : null, `odebrano ${s.midi?.total ?? 0} komunikatów`, 'nic nie przyszło')}`);
  lines.push(`Rozpoznane kontrolki: ${ok} z ${STEPS.length}`);
  if (missing.length) lines.push(`Nic nie wysłały: ${missing.join(', ')}`);
  const skipped = STEPS.length - tested;
  if (skipped) lines.push(`Pominięte lub niesprawdzone: ${skipped}`);
  lines.push(`Aktualny Beat FX da się odczytać z komunikatu: ${yesNo(fxReadable(s), 'każdy efekt ma własny', 'efekty wysyłają to samo')}`);
  lines.push(`Komunikaty tuż po starcie, bez ruszania gałek: ${s.midi ? s.initialMessages.length : 'nie sprawdzono'}`);

  lines.push('', s.camera
    ? `Kamera: ${s.camera.label}, ${s.camera.width}×${s.camera.height}, ${s.camera.fps} kl./s`
    : 'Kamera: nie sprawdzono');

  if (s.audio) {
    const { info, measurements } = s.audio;
    lines.push(`Dźwięk: ${info.label}, Chrome dostał ${info.channelsGranted} kan. (maksimum według Chrome: ${info.channelsMax ?? 'nieznane'})`);
    const role = { master: 'master', 'pre-fader': 'muzyka niezależna od fadera', none: 'brak muzyki', unknown: 'muzyki nie sprawdzono' };
    for (const c of classifyChannels(measurements)) {
      const mic = c.hasMic === null ? 'mikrofonu nie sprawdzono' : c.hasMic ? 'słychać mikrofon' : 'bez mikrofonu';
      lines.push(`  kanał ${c.channel}: ${role[c.role]}, ${mic}`);
    }
  } else lines.push('Dźwięk: nie sprawdzono');

  if (s.performance) lines.push(`Płynność tej strony: średnio ${s.performance.avgFps} kl./s, przycięcia: ${s.performance.longFrames}, czas: ${Math.round(s.performance.seconds / 60)} min`);
  lines.push('');
  for (const q of QUESTIONS) lines.push(`${q.text}\n  → ${s.answers[q.id] || 'brak odpowiedzi'}`);
  return lines.join('\n');
}

export function toJson(s: Session): string {
  const label = (id: string) => STEPS.find((x) => x.id === id)?.label ?? id;
  return JSON.stringify({
    format: 1,
    createdAt: new Date().toISOString(),
    browser: navigator.userAgent,
    ...s,
    channelVerdict: s.audio ? classifyChannels(s.audio.measurements) : null,
    fxReadable: fxReadable(s),
    controls: Object.fromEntries(Object.entries(s.controls).map(([id, r]) => [id, { label: label(id), ...r }])),
  }, null, 2);
}
