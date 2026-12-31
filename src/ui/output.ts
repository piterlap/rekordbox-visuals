import { AudioFeatures } from '../analysis/features';
import { Voice } from '../analysis/voice';
import { channel, type Command, type DeviceOption, type OutputState } from '../control/link';
import { Learner } from '../control/learn';
import { Look } from '../control/look';
import { describe, isTarget, Mapping, sanitizeBindings } from '../control/mapping';
import { CHANNELS, isMixerControl, Mixer } from '../control/mixer';
import { ALL_PARAMS, EFFECTS, sanitize, type Settings } from '../control/params';
import { listenMidi, parseMidi } from '../input/midi';
import { Sections } from '../analysis/sections';
import { BeatFx } from '../control/beatfx';
import type { LogEntry } from '../control/link';
import { allPresets, applyPreset, nextPreset } from '../control/presets';
import { Cutout } from '../input/cutout';
import { SceneTimer } from '../control/scenes';
import { AudioSource, CameraSource, MicSource } from '../input/sources';
import { Pipeline } from '../render/pipeline';
import { Quality } from '../render/quality';
import { Editor } from './editor';
import { el, explain } from './dom';

const KEY = 'dj-visuals-settings';
const QUIET = { bass: 0, mid: 0, high: 0 };

const MAPPING_KEY = 'dj-visuals-mapping';

const EVENT_NAMES = { break: 'BREAK', build: 'BUILD-UP', drop: 'DROP', swap: 'Powrót basu po moim ruchu', stem: 'Powrót stemu' };

function loadMapping(): Mapping {
  try { return new Mapping(sanitizeBindings(JSON.parse(localStorage.getItem(MAPPING_KEY) ?? 'null'))); } catch { return new Mapping(); }
}
function hasSettings(): boolean {
  try { return localStorage.getItem(KEY) !== null; } catch { return false; }
}
function loadSettings(): Settings {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return sanitize(null); }
}

/** The TV window. Works on its own; the panel only watches and adjusts.
 *  host: on a phone the picture shares one page with the panel. */
export function startOutput(host?: HTMLElement): void {
  if (!host) document.title = 'Obraz na TV';
  if (!host) document.head.append(el('style', { textContent: `
    html, body { margin: 0; padding: 0; max-width: none; height: 100%; background: #000; overflow: hidden; cursor: none; }
    canvas { width: 100vw; height: 100vh; object-fit: contain; display: block; }` }));
  const canvas = el('canvas');
  (host ?? document.body).replaceChildren(canvas);

  let settings = loadSettings();
  const url = new URLSearchParams(location.search);
  // Phones start with the demo, so the first visit shows a picture before any permission questions.
  if (url.has('demo') || (host && !hasSettings())) settings = { ...settings, cameraId: 'demo', audioId: 'demo', mic: { ...settings.mic, source: 'demo' } };
  const camera = new CameraSource();
  // iPhones may not refresh a video that is not on the page.
  host?.append(camera.video);
  const audio = new AudioSource();
  const mic = new MicSource();
  const voice = new Voice();
  let micOn = false;
  /** '' means the voice is inside the music signal, so no second input is opened. */
  const micDevice = (s: Settings) => s.mic.source || 'off';
  const analysis = new AudioFeatures();
  const quality = new Quality();
  const link = channel();
  let pipeline: Pipeline | null = null;
  let black = false;
  let clean = false;
  let problem = '';
  let hits = 0;
  let dark = false;
  let lost = false;
  let features = analysis.update(QUIET, 0);
  let cameras: DeviceOption[] = [];
  let microphones: DeviceOption[] = [];

  const mixer = new Mixer();
  const look = new Look();
  const mapping = loadMapping();
  const timer = new SceneTimer();
  const cutout = new Cutout();
  const sections = new Sections();
  const beatFx = new BeatFx();
  const log: LogEntry[] = [];
  let logId = 0;
  const note = (text: string) => { log.push({ id: ++logId, time: Date.now(), text }); if (log.length > 40) log.shift(); };
  const control = (id: string, value: number | 'press'): boolean => {
    const { clock } = analysis;
    if (id.startsWith('fx-')) {
      const before = `${beatFx.on}${beatFx.label}`;
      if (value === 'press') beatFx.press(id); else beatFx.set(id, value);
      if (before !== `${beatFx.on}${beatFx.label}`) note(`Beat FX ${beatFx.label}: ${beatFx.on ? 'włączony' : 'wyłączony'}`);
    } else if (id === 'tap') { clock.tap(); if (clock.tapped) note(`Nabite tempo: ${clock.bpm.toFixed(1)} BPM`); }
    else if (id === 'tempo-double') clock.scale(2);
    else if (id === 'tempo-half') clock.scale(0.5);
    else if (id === 'tempo-auto') clock.automatic();
    else if (id === 'drop') sections.force();
    else if (id === 'demo-tempo') { audio.setTempo(Number(value)); clock.tempoMoved(); }
    else if (id.endsWith('-tempo')) clock.tempoMoved();
    else return false;
    return true;
  };
  let learner: Learner | null = null;
  let mix = mixer.mix();
  const midi = { ports: [] as string[], problem: '', last: '' };
  let midiStarted = false;

  const mixerChanged = () => { mix = mixer.mix(); audio.setMix(mix); };
  const saveMapping = () => { try { localStorage.setItem(MAPPING_KEY, JSON.stringify(mapping.bindings)); } catch { /* assignments last until the window closes */ } };
  const setTarget = (id: string, value: number | 'press') => {
    if (control(id, value)) return;
    if (id === 'preset-next' || id === 'preset-prev') key(id === 'preset-next' ? 'arrowright' : 'arrowleft');
    else if (id === 'mic') micOn = value !== 0;
    else if (id === 'mic-toggle') micOn = !micOn;
    else if (value === 'press') mixer.press(id);
    else if (isMixerControl(id)) mixer.set(id, value);
    else {
      const p = ALL_PARAMS.find((x) => id === `param:${x.id}`);
      if (p) settings.params[p.id] = p.step === 1 ? Math.round(p.min + value * (p.max - p.min)) : p.min + value * (p.max - p.min);
    }
  };
  const startMidi = async () => {
    if (midiStarted) return;
    midiStarted = true;
    midi.problem = '';
    try {
      await listenMidi((e) => {
        const m = parseMidi(e.data);
        if (!m) return;
        midi.last = `${m.kind === 'note' ? 'Note' : m.kind.toUpperCase()} ${m.number}, kanał MIDI ${m.channel}, wartość ${m.value}`;
        if (learner) return learner.receive(e);
        const changes = mapping.receive(e.data);
        for (const [id, v] of changes) setTarget(id, v);
        if (changes.length) mixerChanged();
      }, (ports) => { midi.ports = ports; });
    } catch (e) {
      midiStarted = false;
      midi.problem = explain(e, 'MIDI');
    }
  };

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* settings last until the window closes */ } };

  const apply = (next: Settings) => {
    const old = settings;
    settings = next;
    if (next.effect !== old.effect || next.auto !== old.auto) timer.restart();
    save();
    if (next.cameraId !== old.cameraId) void camera.select(next.cameraId).then(listDevices);
    if (next.audioId !== old.audioId) void audio.select(next.audioId).then(listDevices).then(mixerChanged);
    if (micDevice(next) !== micDevice(old)) void mic.select(micDevice(next)).then(listDevices);
    audio.setMonitor(next.monitor);
    cutout.set(next.cutout);
    // A turned or re-cropped picture is a new room for the motion detector.
    if (['mirror', 'rotate', 'brightness', 'contrast', 'crop'].some((k) =>
      JSON.stringify(next[k as keyof Settings]) !== JSON.stringify(old[k as keyof Settings]))) pipeline?.vision.sourceChanged();
    quality.fixed = next.quality < 0 ? null : next.quality;
    if (next.midi) void startMidi();
  };

  const key = (k: string) => {
    const effect = EFFECTS[Number(k) - 1];
    if (effect) apply({ ...settings, effect: effect.id });
    else if (k === 'arrowright' || k === 'arrowleft') {
      const p = nextPreset(allPresets(), settings.preset, k === 'arrowright' ? 1 : -1);
      if (p) apply(applyPreset(settings, p));
    } else if (k === 'b') black = !black;
    else if (k === ' ') clean = !clean;
    else if (k === 'm') micOn = !micOn;
    else if (k === 't') control('tap', 'press');
    else if (k === 'd') control('drop', 'press');
    else if (k === 'f') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => { problem = 'Pełny ekran włącz w oknie obrazu: kliknij je i naciśnij F.'; });
    }
  };
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.matches('input, select'))) return;
    audio.resume();
    mic.resume();
    if (['b', ' ', 'm', 'f', 't', 'd', 'arrowleft', 'arrowright', '1', '2', '3', '4', '5'].includes(e.key.toLowerCase())) { e.preventDefault(); key(e.key.toLowerCase()); }
  });
  for (const type of ['pointerdown', 'touchend', 'click']) addEventListener(type, () => { audio.resume(); mic.resume(); camera.wake(); });
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) problem = ''; });

  const listDevices = async () => {
    const all = await navigator.mediaDevices.enumerateDevices();
    const of = (kind: MediaDeviceKind) => all.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default')
      .map((d) => ({ id: d.deviceId, label: d.label || 'Urządzenie bez nazwy' }));
    cameras = of('videoinput');
    microphones = of('audioinput');
  };
  navigator.mediaDevices.addEventListener('devicechange', () => void listDevices());

  const editor = new Editor(canvas, () => settings, (s) => apply(s));
  link.onmessage = (e: MessageEvent<Command | OutputState>) => {
    const m = e.data;
    if (m.type === 'settings') apply(sanitize(m.settings));
    else if (m.type === 'key') key(m.key);
    else if (m.type === 'edit') editor.setMode(m.mode);
    else if (m.type === 'brush') editor.setBrush(m.radius);
    else if ((m.type === 'virtual' || m.type === 'press') && control(m.id, m.type === 'press' ? 'press' : m.value)) { /* tempo, Beat FX or drop */ }
    else if (m.type === 'virtual' || m.type === 'press') {
      // First touch without a controller: one open channel, like a deck that is playing.
      if (!CHANNELS.some((ch) => mixer.known.has(`ch${ch}-fader`))) for (const ch of CHANNELS) mixer.set(`ch${ch}-fader`, ch === 1 ? 1 : 0);
      if (m.type === 'press') mixer.press(m.id);
      else mixer.set(m.id, m.value);
      mixerChanged();
    } else if (m.type === 'learn') learner = m.target && isTarget(m.target) ? new Learner(m.target) : null;
    else if (m.type === 'bind') {
      const { [m.target]: _, ...rest } = mapping.bindings;
      mapping.bindings = sanitizeBindings(m.binding ? { ...rest, [m.target]: m.binding } : rest);
      saveMapping();
    } else if (m.type === 'bindings') {
      mapping.bindings = sanitizeBindings(m.bindings);
      saveMapping();
    } else if (m.type === 'retry') {
      if (!camera.state.ok) void camera.select(settings.cameraId).then(listDevices);
      if (!mic.state.ok) void mic.select(micDevice(settings)).then(listDevices);
      if (!audio.state.ok) void audio.select(settings.audioId).then(listDevices);
    }
  };

  // Rendering problems never reach the TV: the pipeline is rebuilt, the panel shows the reason.
  let retryAt = 0;
  const build = () => {
    try {
      pipeline = new Pipeline(canvas);
    } catch (e) {
      pipeline = null;
      problem = e instanceof Error ? e.message : String(e);
      retryAt = performance.now() + 3000;
    }
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; pipeline = null; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); });

  let loggedBpm = 0;
  let last = performance.now();
  let videoTime = -1;
  let lastVideoAt = 0;
  let source = -1;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.max(0.001, (now - last) / 1000);
    last = now;
    if (dt < 1) quality.frame(dt * 1000);
    const bands = audio.state.ok && audio.tap ? audio.tap.bands() : QUIET;
    features = analysis.update(bands, Math.min(dt, 0.1));
    if (features.hit) hits++;
    if (timer.update(features.hit, settings.auto)) apply({ ...settings, effect: EFFECTS[(EFFECTS.findIndex((e) => e.id === settings.effect) + 1) % EFFECTS.length]!.id });
    const step = Math.min(dt, 0.1);
    const event = sections.update(bands, features.hit, mix, step, features.beat);
    if (event) note(EVENT_NAMES[event]);
    if (Math.abs(features.bpm - loggedBpm) > 1.5 && features.sure) { loggedBpm = features.bpm; note(`Tempo: ${features.bpm.toFixed(1)} BPM`); }
    const fx = beatFx.update(features.beats, step / features.beat, mix);
    look.update(mix, Math.min(dt, 0.05), { tension: sections.tension, calm: sections.calm, drop: event === 'drop' });
    const mixed = settings.mic.source === '';
    const heard = (mixed ? audio.state.ok && audio.tap : mic.state.ok && mic.tap) || null;
    const said = settings.mic.source !== 'off' && heard ? heard.voice() : null;
    voice.update({
      db: said?.db ?? -100, on: micOn || (settings.mic.auto && !mixed), mixed, sensitivity: settings.mic.sensitivity,
    }, Math.min(dt, 0.1));
    if (lost) return;
    if (!pipeline) { if (now > retryAt) build(); return; }

    const v = camera.video;
    let newVideoFrame = 0;
    if (camera.changed !== source) {
      source = camera.changed;
      videoTime = -1;
      pipeline.vision.sourceChanged();
    }
    if (camera.state.ok && v.readyState >= 2 && v.videoWidth && v.currentTime !== videoTime) {
      videoTime = v.currentTime;
      newVideoFrame = Math.min(0.2, Math.max(0.008, (now - lastVideoAt) / 1000));
      lastVideoAt = now;
    } else if (now - lastVideoAt > 500) pipeline.vision.still();
    if (newVideoFrame) cutout.offer(v, now);
    try {
      const mask = cutout.take();
      if (mask) pipeline.vision.setPerson(mask);
      else if (!cutout.state.ready) pipeline.vision.setPerson(null);
      pipeline.setQuality(quality.level);
      pipeline.frame({ settings, audio: features, mix, look: look.value, fx, voice: { open: voice.open, level: voice.level, samples: said?.samples ?? null }, video: v, newVideoFrame, black, clean, edit: editor.state }, dt);
    } catch (e) {
      problem = e instanceof Error ? e.message : String(e);
      pipeline.dispose();
      pipeline = null;
      retryAt = now + 1000;
    }
  };

  const probe = document.createElement('canvas');
  [probe.width, probe.height] = [32, 18];
  const probeCtx = probe.getContext('2d', { willReadFrequently: true })!;
  setInterval(() => {
    void camera.watch();
    camera.wake();
    void audio.watch();
    void mic.watch();
    if (!camera.state.ok || camera.video.readyState < 2) { dark = false; return; }
    probeCtx.drawImage(camera.video, 0, 0, 32, 18);
    const px = probeCtx.getImageData(0, 0, 32, 18).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i]! * 0.21 + px[i + 1]! * 0.72 + px[i + 2]! * 0.07;
    dark = sum / (px.length / 4) < 28;
  }, 2000);

  let savedParams = JSON.stringify(settings.params);
  setInterval(() => { // knobs may move a parameter hundreds of times per second
    const now = JSON.stringify(settings.params);
    if (now !== savedParams) { savedParams = now; save(); }
  }, 1000);

  setInterval(() => {
    const learned = learner?.result(performance.now());
    if (learner && learned) {
      mapping.bindings = { ...mapping.bindings, [learner.target]: learned };
      midi.last = `Przypisano: ${describe(learned)}`;
      learner = null;
      saveMapping();
    }
    const state: OutputState = {
      type: 'state', fx: beatFx.state, section: sections.section, tapped: analysis.clock.tapped, log, settings, cameras, microphones, features, hits, black, clean, problem: [problem, pipeline?.problem].filter(Boolean).join(' '),
      mixer: { values: mixer.values, known: [...mixer.known], mix }, midi, bindings: mapping.bindings, learning: learner?.target ?? null,
      camera: { ...camera.state, dark }, audio: audio.state,
      mic: { ...mic.state, on: micOn, open: voice.open, level: voice.level },
      cutout: cutout.state, fps: Math.round(1000 / quality.avgMs), memoryMb: ((performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1e6, quality: quality.level,
      latencyMs: audio.tap ? Math.round(audio.tap.latencyMs() + quality.avgMs) : null,
      editing: editor.state.mode,
      fullscreen: host !== undefined || document.fullscreenElement !== null,
    };
    link.postMessage(state);
  }, 100);

  const stayAwake = () => {
    if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => { /* the system refused, e.g. on low battery */ });
  };
  document.addEventListener('visibilitychange', stayAwake);
  stayAwake();

  build();
  quality.fixed = settings.quality < 0 ? null : settings.quality;
  audio.setMonitor(settings.monitor);
  cutout.set(settings.cutout);
  requestAnimationFrame(frame);
  // One permission question at a time.
  void (async () => {
    await camera.select(settings.cameraId);
    await audio.select(settings.audioId);
    mixerChanged();
    await mic.select(micDevice(settings));
    await listDevices();
    if (settings.midi) await startMidi();
  })();
}
