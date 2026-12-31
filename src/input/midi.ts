export type MidiKind = 'note' | 'cc' | 'pitch' | 'program' | 'pressure';

export interface MidiMessage {
  kind: MidiKind;
  channel: number; // 1-16
  number: number;
  value: number;
}

/** Decodes a channel message. System messages (clock, sensing, SysEx) return null. */
export function parseMidi(data: ArrayLike<number>): MidiMessage | null {
  const status = data[0];
  if (status === undefined || status < 0x80 || status >= 0xf0) return null;
  const channel = (status & 0x0f) + 1;
  const a = data[1];
  const b = data[2];
  if (a === undefined) return null;
  const type = status >> 4;
  if (type === 0xc) return { kind: 'program', channel, number: 0, value: a };
  if (type === 0xd) return { kind: 'pressure', channel, number: 0, value: a };
  if (b === undefined) return null;
  switch (type) {
    case 0x8: return { kind: 'note', channel, number: a, value: 0 };
    case 0x9: return { kind: 'note', channel, number: a, value: b };
    case 0xa: return { kind: 'pressure', channel, number: a, value: b };
    case 0xb: return { kind: 'cc', channel, number: a, value: b };
    default: return { kind: 'pitch', channel, number: 0, value: (b << 7) | a };
  }
}

export interface MidiEventIn { t: number; port: string; data: number[] }

/** Listens to every MIDI input. Never opens outputs, so nothing is ever sent to the controller. */
export async function listenMidi(
  onEvent: (e: MidiEventIn) => void,
  onPorts: (names: string[]) => void,
): Promise<void> {
  const access = await navigator.requestMIDIAccess({ sysex: false });
  const attach = () => {
    const names: string[] = [];
    access.inputs.forEach((input) => {
      if (input.state !== 'connected') return;
      const port = input.name ?? input.id;
      names.push(port);
      input.onmidimessage = (ev) => {
        if (ev.data) onEvent({ t: performance.now(), port, data: [...ev.data] });
      };
    });
    onPorts(names);
  };
  access.onstatechange = attach; // replugging the controller works without a reload
  attach();
}
