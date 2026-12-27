/** How far a talking mouth is open. Pure. */

/** Readings of a recording's loudness a second. */
export const ENVELOPE_HZ = 25;

/** 0..1 for a voice whose sound can't be read (the device's own): syllables, words and breaths. */
export function syllables(seconds: number): number {
  const beat = 0.5 - 0.5 * Math.cos(seconds * 2 * Math.PI * 4.6);
  const accent = 0.72 + 0.28 * Math.sin(seconds * 3.1 + 1.3) * Math.sin(seconds * 1.7);
  const word = Math.sin(seconds * 2 * Math.PI * 0.83 + 0.6) > -0.86 ? 1 : 0.1;
  return Math.max(0, Math.min(1, beat * accent * word));
}

/** Loudness of a recording, ENVELOPE_HZ times a second, scaled so that its loud parts are 1. */
export function envelopeOf(samples: Float32Array, rate: number): Float32Array {
  const step = Math.max(1, Math.round(rate / ENVELOPE_HZ));
  const out = new Float32Array(Math.ceil(samples.length / step));
  let top = 0;
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    const from = i * step;
    const to = Math.min(samples.length, from + step);
    for (let j = from; j < to; j++) sum += samples[j]! * samples[j]!;
    out[i] = Math.sqrt(sum / Math.max(1, to - from));
    top = Math.max(top, out[i]!);
  }
  if (top > 0) for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i]! / (top * 0.8));
  return out;
}

export const loudnessAt = (envelope: Float32Array, seconds: number): number =>
  envelope[Math.floor(seconds * ENVELOPE_HZ)] ?? 0;
