import { bandLevels, rmsDb, type Bands } from '../analysis/bands';

export interface AudioInfo {
  label: string;
  sampleRate: number;
  channelsGranted: number;
  channelsMax: number | null;
  processingOff: boolean;
}

export interface AudioTap {
  info: AudioInfo;
  track: MediaStreamTrack;
  /** Browsers may start audio only after a click or key press. */
  resume(): void;
  /** Measurable input delay in ms: device, audio engine and half of the analysis window. */
  latencyMs(): number;
  /** RMS in dBFS for every channel, measured on the newest 2048 samples. */
  levels(): number[];
  bands(): Bands;
  stop(): void;
}

export const AUDIO_CONSTRAINTS = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: { ideal: 32 }, // ask for everything; the browser decides how much it gives
};

export async function openAudio(deviceId: string | null): Promise<AudioTap> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { ...AUDIO_CONSTRAINTS, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) },
  });
  return tapStream(stream);
}

export async function tapStream(stream: MediaStream): Promise<AudioTap> {
  const track = stream.getAudioTracks()[0]!;
  const settings = track.getSettings();
  const ctx = new AudioContext();
  void ctx.resume();
  const source = ctx.createMediaStreamSource(stream);
  const channels = settings.channelCount ?? source.channelCount;
  const splitter = ctx.createChannelSplitter(Math.max(1, channels));
  source.connect(splitter);
  const make = () => {
    const a = ctx.createAnalyser();
    a.fftSize = 2048;
    a.smoothingTimeConstant = 0;
    return a;
  };
  // Nothing is connected to ctx.destination: the input is never played back.
  const perChannel = Array.from({ length: Math.max(1, channels) }, (_, i) => {
    const a = make();
    splitter.connect(a, i);
    return a;
  });
  const mix = make();
  source.connect(mix);
  const time = new Float32Array(2048);
  const freq = new Float32Array(mix.frequencyBinCount);
  return {
    info: {
      label: track.label,
      sampleRate: ctx.sampleRate,
      channelsGranted: channels,
      channelsMax: track.getCapabilities?.().channelCount?.max ?? null,
      processingOff: !settings.echoCancellation && !settings.noiseSuppression && !settings.autoGainControl,
    },
    track,
    resume: () => { if (ctx.state !== 'running') void ctx.resume(); },
    latencyMs: () => {
      const device = (track.getSettings() as { latency?: number }).latency ?? 0;
      return (device + ctx.baseLatency + 1024 / ctx.sampleRate) * 1000;
    },
    levels: () => perChannel.map((a) => { a.getFloatTimeDomainData(time); return rmsDb(time); }),
    bands: () => { mix.getFloatFrequencyData(freq); return bandLevels(freq, ctx.sampleRate); },
    stop: () => { track.stop(); void ctx.close(); },
  };
}
