import { AudioFeatures } from '../analysis/features';
import { channel, type Command, type DeviceOption, type OutputState } from '../control/link';
import { sanitize, type Settings } from '../control/params';
import { AudioSource, CameraSource } from '../input/sources';
import { Pipeline } from '../render/pipeline';
import { Quality } from '../render/quality';
import { el } from './dom';

const KEY = 'dj-visuals-settings';
const QUIET = { bass: 0, mid: 0, high: 0 };

function loadSettings(): Settings {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return sanitize(null); }
}

/** The TV window. Works on its own; the panel only watches and adjusts. */
export function startOutput(): void {
  document.title = 'Obraz na TV';
  document.head.append(el('style', { textContent: `
    html, body { margin: 0; padding: 0; max-width: none; height: 100%; background: #000; overflow: hidden; cursor: none; }
    canvas { width: 100vw; height: 100vh; object-fit: contain; display: block; }` }));
  const canvas = el('canvas');
  document.body.replaceChildren(canvas);

  let settings = loadSettings();
  const url = new URLSearchParams(location.search);
  if (url.has('demo')) settings = { ...settings, cameraId: 'demo', audioId: 'demo' };
  const camera = new CameraSource();
  const audio = new AudioSource();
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

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* settings last until the window closes */ } };

  const apply = (next: Settings) => {
    const old = settings;
    settings = next;
    save();
    if (next.cameraId !== old.cameraId) void camera.select(next.cameraId).then(listDevices);
    if (next.audioId !== old.audioId) void audio.select(next.audioId).then(listDevices);
    audio.setMonitor(next.monitor);
    // A turned or re-cropped picture is a new room for the motion detector.
    if (['mirror', 'rotate', 'brightness', 'contrast', 'crop'].some((k) =>
      JSON.stringify(next[k as keyof Settings]) !== JSON.stringify(old[k as keyof Settings]))) pipeline?.vision.sourceChanged();
    quality.fixed = next.quality < 0 ? null : next.quality;
  };

  const key = (k: string) => {
    if (k === 'b') black = !black;
    else if (k === ' ') clean = !clean;
    else if (k === 'f') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => { problem = 'Pełny ekran włącz w oknie obrazu: kliknij je i naciśnij F.'; });
    }
  };
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    audio.tap?.resume();
    if (['b', ' ', 'f'].includes(e.key.toLowerCase())) { e.preventDefault(); key(e.key.toLowerCase()); }
  });
  addEventListener('pointerdown', () => audio.tap?.resume());
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) problem = ''; });

  const listDevices = async () => {
    const all = await navigator.mediaDevices.enumerateDevices();
    const of = (kind: MediaDeviceKind) => all.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default')
      .map((d) => ({ id: d.deviceId, label: d.label || 'Urządzenie bez nazwy' }));
    cameras = of('videoinput');
    microphones = of('audioinput');
  };
  navigator.mediaDevices.addEventListener('devicechange', () => void listDevices());

  link.onmessage = (e: MessageEvent<Command | OutputState>) => {
    const m = e.data;
    if (m.type === 'settings') apply(sanitize(m.settings));
    else if (m.type === 'key') key(m.key);
    else if (m.type === 'retry') {
      if (!camera.state.ok) void camera.select(settings.cameraId).then(listDevices);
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

  let last = performance.now();
  let videoTime = -1;
  let lastVideoAt = 0;
  let source = -1;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.max(0.001, (now - last) / 1000);
    last = now;
    if (dt < 1) quality.frame(dt * 1000);
    features = analysis.update(audio.state.ok && audio.tap ? audio.tap.bands() : QUIET, Math.min(dt, 0.1));
    if (features.hit) hits++;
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
    try {
      pipeline.setQuality(quality.level);
      pipeline.frame({ settings, audio: features, video: v, newVideoFrame, black, clean }, dt);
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
    void audio.watch();
    if (!camera.state.ok || camera.video.readyState < 2) { dark = false; return; }
    probeCtx.drawImage(camera.video, 0, 0, 32, 18);
    const px = probeCtx.getImageData(0, 0, 32, 18).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i]! * 0.21 + px[i + 1]! * 0.72 + px[i + 2]! * 0.07;
    dark = sum / (px.length / 4) < 28;
  }, 2000);

  setInterval(() => {
    const state: OutputState = {
      type: 'state', settings, cameras, microphones, features, hits, black, clean, problem,
      camera: { ...camera.state, dark }, audio: audio.state,
      fps: Math.round(1000 / quality.avgMs), quality: quality.level,
      latencyMs: audio.tap ? Math.round(audio.tap.latencyMs() + quality.avgMs) : null,
      fullscreen: document.fullscreenElement !== null,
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
  requestAnimationFrame(frame);
  // One permission question at a time.
  void (async () => {
    await camera.select(settings.cameraId);
    await audio.select(settings.audioId);
    await listDevices();
  })();
}
