/**
 * Synthesised sound effects: the small built-in calls (countdown tick, go,
 * good, warn, hit) are generated sample by sample instead of shipped as
 * files. They are ready the moment the AudioContext exists (no fetch, no
 * decode), they cost no download, and every game gets them through the
 * existing sounds API. Voice, music, crowd and instrument samples stay
 * sampled — synthesis is only for sounds a sine and a noise burst do well.
 *
 * Pure: `synthSamples` is deterministic and unit-tested; `synthBuffer` is
 * the thin WebAudio wrapper.
 */

export type SynthName = 'tick' | 'go' | 'good' | 'warn' | 'hit';
export const SYNTH_NAMES: readonly SynthName[] = ['tick', 'go', 'good', 'warn', 'hit'];

interface Tone {
  readonly at: number;
  readonly seconds: number;
  readonly fromHz: number;
  readonly toHz: number;
  readonly level: number;
  /** 0 = pure sine, 1 = soft square (odd harmonics, rolled off). */
  readonly square?: number;
}

const RECIPES: Readonly<Record<SynthName, readonly Tone[]>> = {
  tick: [{ at: 0, seconds: 0.09, fromHz: 880, toHz: 880, level: 0.5 }],
  go: [{ at: 0, seconds: 0.22, fromHz: 1175, toHz: 1568, level: 0.55 }],
  good: [
    { at: 0, seconds: 0.14, fromHz: 659, toHz: 659, level: 0.45 },
    { at: 0.09, seconds: 0.2, fromHz: 988, toHz: 988, level: 0.45 },
  ],
  warn: [
    { at: 0, seconds: 0.16, fromHz: 233, toHz: 196, level: 0.4, square: 0.6 },
    { at: 0.18, seconds: 0.16, fromHz: 233, toHz: 196, level: 0.4, square: 0.6 },
  ],
  hit: [{ at: 0, seconds: 0.16, fromHz: 190, toHz: 70, level: 0.8 }],
};

/** Seconds of audio a recipe makes, tail included. */
export function synthSeconds(name: SynthName): number {
  return Math.max(...RECIPES[name].map((t) => t.at + t.seconds));
}

/** Deterministic samples for one effect at the given sample rate. */
export function synthSamples(name: SynthName, sampleRate = 44100): Float32Array<ArrayBuffer> {
  const total = Math.ceil(synthSeconds(name) * sampleRate);
  const out = new Float32Array(total);
  // Seeded noise for the hit transient: same sound every time, no Math.random.
  let seed = 0x2f6e2b1;
  const noise = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff - 0.5;
  };
  for (const tone of RECIPES[name]) {
    const start = Math.floor(tone.at * sampleRate);
    const length = Math.floor(tone.seconds * sampleRate);
    let phase = 0;
    for (let i = 0; i < length && start + i < total; i++) {
      const t = i / length;
      const hz = tone.fromHz + (tone.toHz - tone.fromHz) * t;
      phase += (2 * Math.PI * hz) / sampleRate;
      // Fast attack, smooth decay: no clicks at either end.
      const envelope = Math.min(1, i / (0.004 * sampleRate)) * Math.pow(1 - t, 1.6);
      let sample = Math.sin(phase);
      if (tone.square) {
        sample += tone.square * (Math.sin(phase * 3) / 3 + Math.sin(phase * 5) / 5);
        sample /= 1 + tone.square * 0.53;
      }
      out[start + i] = (out[start + i] ?? 0) + sample * envelope * tone.level;
    }
  }
  if (name === 'hit') {
    // A short filtered-noise slap on top of the thump.
    const length = Math.floor(0.05 * sampleRate);
    let low = 0;
    for (let i = 0; i < length; i++) {
      low += 0.35 * (noise() - low);
      out[i] = (out[i] ?? 0) + low * Math.pow(1 - i / length, 2) * 0.9;
    }
  }
  // Never clip, whatever the recipe sums to.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0.95) {
    const scale = 0.95 / peak;
    for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) * scale;
  }
  return out;
}

/** The same effect as an AudioBuffer, ready for the sounds mixer. */
export function synthBuffer(ctx: BaseAudioContext, name: SynthName): AudioBuffer {
  const samples = synthSamples(name, ctx.sampleRate);
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.copyToChannel(samples, 0);
  return buffer;
}
