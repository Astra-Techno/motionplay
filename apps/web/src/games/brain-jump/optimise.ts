/**
 * Brain Jump's own optimisation choices, kept pure so they can be tested
 * without a screen: how much detail each quality tier builds, where the
 * seeded flower beds may grow, and the two small sounds the game used to
 * borrow as .wav files from Dance Twin, now synthesised at the same pitch.
 *
 * The yard itself is in stage.ts. Shared helpers (pool, trim sheet, scatter,
 * freeze, billboard, quantization) come from '@mp/game-kit'.
 */

/** The kit's quality tiers, named again so this file stays dependency-free. */
export type YardTier = 'high' | 'medium' | 'low' | 'lite';

export interface YardDetail {
  /** Petals in the celebration burst (one pooled mesh). */
  readonly petals: number;
  /** Segments in each kolam's hold ring. */
  readonly ringSegments: number;
  /** Sides on a slate frame's corner knobs. */
  readonly knobSides: number;
  /** Pixels across one kolam in the shared atlas. */
  readonly kolamPx: number;
  /** Slate canvas scale against the full 512 x 360 painting. */
  readonly slateScale: number;
  /** Seeded flowers along the grass. */
  readonly flowers: number;
  /** Soft spots that make one cloud (rings x around, in stage.ts). */
  readonly cloudRings: number;
  readonly cloudAround: number;
}

/**
 * Level of detail by tier, decided once when the yard is built. High keeps
 * exactly the look the game shipped with; weaker tiers build less of the
 * same scene (fewer petals and flowers, coarser rings and knobs, smaller
 * painted textures) rather than a different one. Slate text stays large:
 * even on lite a letter is painted about 200px tall.
 */
export function detailForTier(tier: YardTier): YardDetail {
  switch (tier) {
    case 'high':
      return {
        petals: 110,
        ringSegments: 48,
        knobSides: 22,
        kolamPx: 512,
        slateScale: 1,
        flowers: 46,
        cloudRings: 5,
        cloudAround: 24,
      };
    case 'medium':
      return {
        petals: 90,
        ringSegments: 40,
        knobSides: 18,
        kolamPx: 512,
        slateScale: 1,
        flowers: 36,
        cloudRings: 5,
        cloudAround: 20,
      };
    case 'low':
      return {
        petals: 60,
        ringSegments: 32,
        knobSides: 14,
        kolamPx: 256,
        slateScale: 0.75,
        flowers: 24,
        cloudRings: 3,
        cloudAround: 16,
      };
    case 'lite':
      return {
        petals: 40,
        ringSegments: 24,
        knobSides: 10,
        kolamPx: 256,
        slateScale: 0.625,
        flowers: 14,
        cloudRings: 3,
        cloudAround: 12,
      };
  }
}

export interface FlowerBed {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  /** Which petal colour, into the yard's marigold palette. */
  readonly colour: number;
}

/**
 * Where seeded scatter points may become flowers: on the grass at the sides
 * of the yard and in front of the school, never on the swept earth, a kolam
 * or a slate's legs. Points arrive from the kit's deterministic `scatter`
 * (x across 34 units, z across 14, centred on the yard); the same seed lays
 * out the same beds every visit, so no placement data is shipped.
 */
export function flowerBeds(
  points: readonly { readonly x: number; readonly z: number; readonly scale: number }[],
  most: number,
): FlowerBed[] {
  const beds: FlowerBed[] = [];
  for (const [i, p] of points.entries()) {
    const z = p.z + 6;
    const onGrass = Math.abs(p.x) > 9.5 || z > 9;
    if (!onGrass || Math.abs(p.x) > 16.5 || z < -0.5 || z > 12.5) continue;
    beds.push({ x: p.x, z, scale: p.scale, colour: i % 5 });
    if (beds.length >= most) break;
  }
  return beds;
}

// ------------------------------------------------------------ synthesised SFX

/**
 * The bell (C5, 523Hz) and the keys (C4, 262Hz) Brain Jump chimes with,
 * generated sample by sample instead of fetched as two .wav files (49KB)
 * borrowed from Dance Twin. Same pitch, length and loudness as the samples,
 * so the chime patterns in game.ts keep their notes; the kit's mixer still
 * plays them, so mute and volume behave as before. Voice and the win
 * fanfare stay sampled.
 */
export type ChimeKind = 'bell' | 'keys';

const CHIMES: Readonly<
  Record<
    ChimeKind,
    {
      readonly hz: number;
      readonly seconds: number;
      readonly decay: number;
      /** Harmonic number to strength: a bell's partials are not whole. */
      readonly partials: readonly (readonly [number, number])[];
    }
  >
> = {
  bell: {
    hz: 523.25,
    seconds: 0.5,
    decay: 0.16,
    partials: [
      [1, 1],
      [2.76, 0.35],
      [5.4, 0.12],
    ],
  },
  keys: {
    hz: 261.63,
    seconds: 0.62,
    decay: 0.24,
    partials: [
      [1, 1],
      [2, 0.45],
      [3, 0.18],
      [4, 0.07],
    ],
  },
};

/** Deterministic samples for one chime; peak matches the old samples (0.59). */
export function chimeSamples(kind: ChimeKind, sampleRate = 22050): Float32Array {
  const { hz, seconds, decay, partials } = CHIMES[kind];
  const total = Math.ceil(seconds * sampleRate);
  const out = new Float32Array(total);
  const strength = partials.reduce((sum, [, gain]) => sum + gain, 0);
  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    // A 3ms attack so the note starts without a click, then a smooth fall.
    const envelope = Math.min(1, t / 0.003) * Math.exp(-t / decay);
    let sample = 0;
    for (const [multiple, gain] of partials)
      sample += gain * Math.sin(2 * Math.PI * hz * multiple * t);
    out[i] = (sample / strength) * envelope * 0.59;
  }
  return out;
}

/** The chime as a 16-bit PCM .wav, the format the samples shipped in. */
export function chimeWav(kind: ChimeKind, sampleRate = 22050): Uint8Array {
  const samples = chimeSamples(kind, sampleRate);
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const word = (at: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
  };
  word(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) =>
    view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true),
  );
  return bytes;
}

/** A URL the kit's sound loader can fetch: a blob where the browser has one. */
export function chimeUrl(kind: ChimeKind): string {
  const wav = chimeWav(kind);
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function')
    return URL.createObjectURL(new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' }));
  let binary = '';
  for (let i = 0; i < wav.length; i += 8192)
    binary += String.fromCharCode(...wav.subarray(i, i + 8192));
  return `data:audio/wav;base64,${btoa(binary)}`;
}
