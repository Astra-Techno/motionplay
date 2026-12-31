/**
 * Skybound's own optimisation helpers, pure so they can be unit-tested:
 * the coin sound synthesised instead of shipped, and the sun-shaft layout
 * scattered from a seed instead of placement data. The shared helpers
 * (LOD, pooling, trim sheets, scatter) live in @mp/game-kit.
 */
import { scatter } from '@mp/game-kit';

// ---------------------------------------------------------- audio synthesis

/**
 * The coin pickup, generated sample by sample: the two notes the shipped
 * recording played (B5 then E6, measured from coin.wav before it was
 * removed), each with a fast attack, an exponential ring and a faint
 * octave above for the metal. Same length (0.22 s) and peak (~0.36) as
 * the recording, so the mix in game.ts needs no change. It reaches the
 * player through the existing loadSounds path as a WAV blob URL.
 */
export const coinSeconds = 0.22;

export function coinSamples(sampleRate = 22050): Float32Array {
  const total = Math.ceil(coinSeconds * sampleRate);
  const out = new Float32Array(total);
  const notes = [
    { at: 0, hz: 987.77, level: 0.34, ring: 0.055 },
    { at: 0.085, hz: 1318.51, level: 0.36, ring: 0.075 },
  ] as const;
  for (const note of notes) {
    const start = Math.floor(note.at * sampleRate);
    for (let i = 0; start + i < total; i++) {
      const t = i / sampleRate;
      const attack = Math.min(1, i / (0.003 * sampleRate));
      const envelope = attack * Math.exp(-t / note.ring);
      const phase = 2 * Math.PI * note.hz * t;
      const sample = Math.sin(phase) + 0.18 * Math.sin(phase * 2) + 0.05 * Math.sin(phase * 3);
      out[start + i] = (out[start + i] ?? 0) + (sample / 1.23) * envelope * note.level;
    }
  }
  return out;
}

/** The coin as 16-bit PCM WAV bytes, the format loadSounds decodes. */
export function coinWavBytes(sampleRate = 22050): Uint8Array<ArrayBuffer> {
  const samples = coinSamples(sampleRate);
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i);
  };
  text(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  return bytes;
}

/** A blob URL for loadSounds; revoke it once the load settles. */
export function coinWavUrl(): string {
  return URL.createObjectURL(new Blob([coinWavBytes()], { type: 'audio/wav' }));
}

// --------------------------------------------------- procedural sun shafts

export interface ShaftRay {
  /** Where the ray leaves the crowns, and how wide and bright it is. */
  readonly x: number;
  readonly z: number;
  readonly wide: number;
  readonly alpha: number;
}

/**
 * One valley piece's sun shafts, laid out by the kit's seeded scatter:
 * the same piece always gets the same rays, with no placement data and
 * no Math.random. Rays stay evenly spaced along the piece (so they do
 * not clump); the scatter decides each ray's offset, width and strength.
 */
export function shaftRays(piece: number, rays: number): ShaftRay[] {
  return scatter(0x5eed + piece * 7919, rays, 1, 1).map((point, i) => {
    const u = (point.scale - 0.7) / 0.6; // scatter scale is 0.7..1.3
    return {
      x: 6.1 + point.x * 5,
      z: -7 + (14 * (i + 0.5)) / rays,
      wide: 0.5 + 0.7 * u,
      alpha: 0.13 + 0.09 * u,
    };
  });
}
