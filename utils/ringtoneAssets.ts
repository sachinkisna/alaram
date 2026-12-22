import type { RingtoneId } from '../types/alarm';

export interface RingtoneMeta {
  id: RingtoneId;
  name: string;
  subtitle: string;
  durationSec: number;
}

export const RINGTONES: RingtoneMeta[] = [
  {
    id: 'sunrise_chime',
    name: 'Sunrise Chime',
    subtitle: 'Warm pentatonic bell arpeggio',
    durationSec: 3.2,
  },
  {
    id: 'pulse_radar',
    name: 'Pulse Radar',
    subtitle: 'High-contrast dual-tone rhythmic pulse',
    durationSec: 2.0,
  },
  {
    id: 'alpine_bell',
    name: 'Alpine Bell',
    subtitle: 'Bright resonant harmonic triad',
    durationSec: 2.8,
  },
];

const cachedUris: Partial<Record<RingtoneId, string>> = {};

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < len ? bytes[i + 1] : 0;
    const b3 = i + 2 < len ? bytes[i + 2] : 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;
    result += chars[(triplet >> 18) & 63];
    result += chars[(triplet >> 12) & 63];
    result += i + 1 < len ? chars[(triplet >> 6) & 63] : '=';
    result += i + 2 < len ? chars[triplet & 63] : '=';
  }
  return result;
}

function encodeWavDataUri(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return `data:audio/wav;base64,${bytesToBase64(new Uint8Array(buffer))}`;
}

function synthesizeRingtone(id: RingtoneId): string {
  const sampleRate = 22050;

  if (id === 'sunrise_chime') {
    const duration = 3.2;
    const total = Math.floor(sampleRate * duration);
    const buf = new Float32Array(total);
    // Warm Cmaj9 pentatonic notes: C5, E5, G5, B5, D6
    const notes = [
      { freq: 523.25, start: 0.0, len: 1.0 },
      { freq: 659.25, start: 0.32, len: 1.0 },
      { freq: 783.99, start: 0.64, len: 1.0 },
      { freq: 987.77, start: 0.96, len: 1.1 },
      { freq: 1174.66, start: 1.32, len: 1.4 },
    ];

    for (const note of notes) {
      const startSample = Math.floor(note.start * sampleRate);
      const lenSamples = Math.floor(note.len * sampleRate);
      for (let i = 0; i < lenSamples && startSample + i < total; i++) {
        const t = i / sampleRate;
        const attack = Math.min(1, t / 0.018);
        const decay = Math.exp(-3.4 * t);
        const env = attack * decay;
        const fundamental = Math.sin(2 * Math.PI * note.freq * t);
        const harmonic2 = 0.28 * Math.sin(2 * Math.PI * note.freq * 2 * t);
        const harmonic3 = 0.1 * Math.sin(2 * Math.PI * note.freq * 3 * t);
        buf[startSample + i] += 0.34 * env * (fundamental + harmonic2 + harmonic3);
      }
    }
    return encodeWavDataUri(buf, sampleRate);
  }

  if (id === 'pulse_radar') {
    const duration = 2.0;
    const total = Math.floor(sampleRate * duration);
    const buf = new Float32Array(total);
    // Urgent crisp 4-beep pattern with clean pause
    const beeps = [0.05, 0.26, 0.47, 0.68, 1.15, 1.36];
    for (const start of beeps) {
      const startSample = Math.floor(start * sampleRate);
      const lenSamples = Math.floor(0.14 * sampleRate);
      for (let i = 0; i < lenSamples && startSample + i < total; i++) {
        const t = i / sampleRate;
        const env = Math.min(1, t / 0.008) * Math.min(1, (0.14 - t) / 0.015);
        const tone =
          0.65 * Math.sin(2 * Math.PI * 880 * t) +
          0.35 * Math.sin(2 * Math.PI * 1318.5 * t) +
          0.12 * Math.sin(2 * Math.PI * 1760 * t);
        buf[startSample + i] += 0.45 * env * tone;
      }
    }
    return encodeWavDataUri(buf, sampleRate);
  }

  // alpine_bell
  const duration = 2.8;
  const total = Math.floor(sampleRate * duration);
  const buf = new Float32Array(total);
  const strikes = [
    { freq: 698.46, start: 0.0, len: 1.3 }, // F5
    { freq: 1046.5, start: 0.45, len: 1.4 }, // C6
    { freq: 880.0, start: 0.95, len: 1.5 }, // A5
  ];

  for (const s of strikes) {
    const startSample = Math.floor(s.start * sampleRate);
    const lenSamples = Math.floor(s.len * sampleRate);
    for (let i = 0; i < lenSamples && startSample + i < total; i++) {
      const t = i / sampleRate;
      const attack = Math.min(1, t / 0.006);
      const decay = Math.exp(-2.8 * t);
      const env = attack * decay;
      // Bell-like inharmonic shimmer
      const tone =
        Math.sin(2 * Math.PI * s.freq * t) +
        0.38 * Math.sin(2 * Math.PI * s.freq * 2.0 * t) * Math.exp(-4.5 * t) +
        0.2 * Math.sin(2 * Math.PI * s.freq * 2.756 * t) * Math.exp(-6.5 * t);
      buf[startSample + i] += 0.34 * env * tone;
    }
  }

  return encodeWavDataUri(buf, sampleRate);
}

export function getRingtoneDataUri(id: RingtoneId): string {
  if (!cachedUris[id]) {
    cachedUris[id] = synthesizeRingtone(id);
  }
  return cachedUris[id]!;
}

export function getRingtoneName(id: RingtoneId): string {
  return RINGTONES.find((r) => r.id === id)?.name ?? 'Sunrise Chime';
}
