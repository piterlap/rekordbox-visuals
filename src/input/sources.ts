import type { SourceState } from '../control/link';
import type { Mix } from '../control/mixer';
import { explain } from '../ui/dom';
import { openAudio, tapStream, type AudioTap } from './audio';
import { openCamera } from './camera';
import { demoBeat, demoPerson, demoVoice, type DemoBeat } from './demoShow';

const RETRY_MS = 3000;

/** Keeps one device open: reconnects by itself after unplugging, never throws. */
abstract class Source {
  state: SourceState = { ok: false, label: '', problem: '' };
  protected wanted: string | null = null;
  private run = 0;
  private denied = false;
  private busy = false;
  private lastTry = 0;

  constructor(private what: string, private kind: MediaDeviceKind, private preferred: RegExp) {}

  protected abstract open(id: string): Promise<MediaStreamTrack>;
  protected abstract close(): void;

  /** '' = automatic, 'demo', 'off' or a device id. */
  async select(id: string): Promise<void> {
    this.wanted = id;
    this.denied = false;
    await this.connect();
  }

  /** Called regularly; reopens a lost device. */
  async watch(): Promise<void> {
    if (this.state.ok || this.denied || this.busy || this.wanted === null || this.wanted === 'off') return;
    if (performance.now() - this.lastTry > RETRY_MS) await this.connect();
  }

  private async connect(): Promise<void> {
    const mine = ++this.run;
    const id = this.wanted!;
    this.busy = true;
    this.lastTry = performance.now();
    this.close();
    this.state = { ok: false, label: '', problem: '' };
    try {
      if (id === 'off') return;
      let track = await this.open(id);
      if (mine !== this.run) return track.stop();
      if (id === '') {
        const best = (await navigator.mediaDevices.enumerateDevices())
          .find((d) => d.kind === this.kind && this.preferred.test(d.label));
        if (mine !== this.run) return;
        if (best && best.label !== track.label) {
          this.close();
          track = await this.open(best.deviceId);
          if (mine !== this.run) return track.stop();
        }
      }
      track.addEventListener('ended', () => {
        if (mine === this.run) this.state = { ok: false, label: '', problem: `${this.what}: urządzenie odłączone, czekam na powrót.` };
      });
      this.state = { ok: true, label: id === 'demo' ? 'Demo' : track.label, problem: '' };
    } catch (e) {
      if (mine !== this.run) return;
      this.denied = e instanceof Error && e.name === 'NotAllowedError';
      this.state = { ok: false, label: '', problem: explain(e, this.what.toLowerCase()) };
    } finally {
      if (mine === this.run) this.busy = false;
    }
  }
}

export class CameraSource extends Source {
  readonly video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
  private stream: MediaStream | null = null;
  changed = 0; // grows with every new source

  constructor() { super('Kamera', 'videoinput', /iphone|gopro/i); }

  protected async open(id: string): Promise<MediaStreamTrack> {
    const stream = id === 'demo' ? demoPerson() : await openCamera(id || null);
    this.stream = stream;
    this.video.srcObject = stream;
    this.changed++;
    // A stream replaced in the meantime rejects play(); the newer call takes over.
    this.video.play().catch(() => {});
    return stream.getVideoTracks()[0]!;
  }
  /** Phones pause the picture when the page goes to the background. */
  wake(): void { if (this.state.ok && this.video.paused) this.video.play().catch(() => {}); }
  protected close(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}

export class AudioSource extends Source {
  tap: AudioTap | null = null;
  private beat: DemoBeat | null = null;
  private monitor = false;
  private tempo = 124;

  constructor() { super('Dźwięk', 'audioinput', /flx10|ddj/i); }

  protected async open(id: string): Promise<MediaStreamTrack> {
    if (id === 'demo') {
      const beat = (this.beat = demoBeat());
      beat.setMonitor(this.monitor);
      beat.setTempo(this.tempo);
      const tap = await tapStream(beat.stream);
      this.tap = tap;
    } else this.tap = await openAudio(id || null);
    return this.tap.track;
  }
  protected close(): void {
    this.tap?.stop();
    this.beat?.stop();
    this.tap = this.beat = null;
  }
  setTempo(bpm: number): void { this.tempo = bpm; this.beat?.setTempo(bpm); }
  /** Browsers may keep sound asleep until the first touch. */
  resume(): void { this.tap?.resume(); this.beat?.resume(); }
  /** The demo beat goes through the virtual mixer, like music through a real one. */
  setMix(mix: Mix): void { this.beat?.setMix(mix); }
  setMonitor(on: boolean): void {
    this.monitor = on;
    this.beat?.setMonitor(on);
  }
}

/** A microphone on its own input. When the voice comes with the music, this stays off. */
export class MicSource extends Source {
  tap: AudioTap | null = null;
  private demo: ReturnType<typeof demoVoice> | null = null;

  constructor() { super('Mikrofon', 'audioinput', /$^/); }

  protected async open(id: string): Promise<MediaStreamTrack> {
    if (id === 'demo') {
      const voice = (this.demo = demoVoice());
      this.tap = await tapStream(voice.stream);
    } else this.tap = await openAudio(id);
    return this.tap.track;
  }
  protected close(): void {
    this.tap?.stop();
    this.demo?.stop();
    this.tap = this.demo = null;
  }
  resume(): void { this.tap?.resume(); this.demo?.resume(); }
}
