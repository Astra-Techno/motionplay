/**
 * Three small hit sounds made in code instead of shipped as files: the ball
 * off the hands (`pok`), a balloon bursting (`pop`) and the ball meeting the
 * wall (`thunk`). Each is a falling sine with a short seeded-noise slap —
 * the same recipe family as the kit's synthesised calls — so they are ready
 * with no download and sound the same on every device. Crowd, chime, rocket
 * and the band stay sampled: a sine does those badly.
 *
 * Pure: `sfxSamples` is deterministic and unit-tested; `sfxUrl` wraps the
 * samples as a WAV blob URL for the existing `loadSounds` path.
 */

export type SfxName = 'pok' | 'pop' | 'thunk';

interface Recipe {
  readonly seconds: number;
  readonly fromHz: number;
  readonly toHz: number;
  readonly level: number;
  /** How fast the tone dies: higher is shorter. */
  readonly decay: number;
  /** Seconds of noise slap on top, and how bright it is (0 dull, 1 bright). */
  readonly slap: number;
  readonly bright: number;
}

const RECIPES: Readonly<Record<SfxName, Recipe>> = {
  // A volleyball off forearms: a hollow knock, not a beep.
  pok: { seconds: 0.16, fromHz: 330, toHz: 150, level: 0.85, decay: 2.2, slap: 0.03, bright: 0.35 },
  // A balloon: mostly the burst, with a short squeak of pitch under it.
  pop: { seconds: 0.2, fromHz: 900, toHz: 280, level: 0.4, decay: 4, slap: 0.07, bright: 0.9 },
  // The padded wall: low and soft, longer than the hands.
  thunk: { seconds: 0.28, fromHz: 125, toHz: 58, level: 0.9, decay: 1.8, slap: 0.04, bright: 0.18 },
};

/** Deterministic samples for one effect at the given sample rate. */
export function sfxSamples(name: SfxName, sampleRate = 44100): Float32Array {
  const recipe = RECIPES[name];
  const total = Math.ceil(recipe.seconds * sampleRate);
  const out = new Float32Array(total);
  // Seeded noise for the slap: same sound every time, no Math.random.
  let seed = 0x51ab3;
  const noise = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff - 0.5;
  };
  let phase = 0;
  let low = 0;
  const slapLength = Math.floor(recipe.slap * sampleRate);
  for (let i = 0; i < total; i++) {
    const t = i / total;
    const hz = recipe.fromHz + (recipe.toHz - recipe.fromHz) * t;
    phase += (2 * Math.PI * hz) / sampleRate;
    // Fast attack, smooth decay: no clicks at either end.
    const attack = Math.min(1, i / (0.003 * sampleRate));
    let sample = Math.sin(phase) * attack * Math.pow(1 - t, recipe.decay) * recipe.level;
    if (i < slapLength) {
      const raw = noise();
      low += recipe.bright * (raw - low);
      sample += low * Math.pow(1 - i / slapLength, 2) * 1.4;
    }
    out[i] = sample;
  }
  // Never clip, whatever the recipe sums to.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0.91) {
    const scale = 0.91 / peak;
    for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) * scale;
  }
  return out;
}

/** The samples as a 16-bit mono WAV file, ready for `decodeAudioData`. */
export function encodeWav(samples: Float32Array, sampleRate = 44100): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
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

/** A URL `loadSounds` can fetch and decode, with no file behind it. */
export function sfxUrl(name: SfxName): string {
  const wav = encodeWav(sfxSamples(name));
  try {
    return URL.createObjectURL(new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' }));
  } catch {
    // No blob URLs (very old browser): a data URL decodes the same way.
    let binary = '';
    for (let i = 0; i < wav.length; i += 8192)
      binary += String.fromCharCode(...wav.subarray(i, i + 8192));
    return 'data:audio/wav;base64,' + btoa(binary);
  }
}
