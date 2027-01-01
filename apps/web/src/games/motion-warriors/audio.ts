/**
 * Motion Warriors sound effects and music, synthesised in code instead of
 * shipped as files — the same recipe family as wall-volley's sfx.ts. Each
 * effect is a deterministic pure function of its name: seeded noise, swept
 * sines and one-pole filters, so it sounds the same on every device with
 * no download. There are no audio files in this game at all.
 *
 * `warriorSfxSamples` is pure and unit-tested (peak, silence, determinism);
 * `warriorSfxUrl` wraps the samples as a WAV blob URL for the kit's
 * `loadSounds({ punch: warriorSfxUrl('punch'), ... })` path. URLs are
 * cached per name and sample rate, so synthesis happens once per sound,
 * never per play and never per frame; the kit's mixer owns the (standard,
 * unavoidable) buffer source per note.
 *
 * Music is four synthesised instruments (kick, hat, bass, pluck) played
 * by the kit's band from a deterministic per-arena song (`warriorSong`):
 * parts join as the band energy rises from menu to fight. Songs are
 * cached per arena and volume step, so a volume slider never rebuilds
 * or re-synthesises anything per input event beyond the step change.
 */
import type { ArenaId } from './types';

export type WarriorSfxName =
  | 'punch'
  | 'block'
  | 'dodge-whoosh'
  | 'power-fire'
  | 'power-plasma'
  | 'power-earth'
  | 'bell'
  | 'count-tick'
  | 'crowd-cheer'
  | 'ui-select';

export const WARRIOR_SFX_NAMES: readonly WarriorSfxName[] = [
  'punch',
  'block',
  'dodge-whoosh',
  'power-fire',
  'power-plasma',
  'power-earth',
  'bell',
  'count-tick',
  'crowd-cheer',
  'ui-select',
];

/** The band's instruments: one synthesised note each, pitched by playback rate. */
export type WarriorMusicName = 'music-kick' | 'music-hat' | 'music-bass' | 'music-pluck';

export const WARRIOR_MUSIC_NAMES: readonly WarriorMusicName[] = [
  'music-kick',
  'music-hat',
  'music-bass',
  'music-pluck',
];

export type WarriorSoundName = WarriorSfxName | WarriorMusicName;

const SECONDS: Readonly<Record<WarriorSoundName, number>> = {
  punch: 0.2,
  block: 0.16,
  'dodge-whoosh': 0.38,
  'power-fire': 0.75,
  'power-plasma': 0.6,
  'power-earth': 0.95,
  bell: 1.3,
  'count-tick': 0.09,
  'crowd-cheer': 1.7,
  'ui-select': 0.14,
  'music-kick': 0.28,
  'music-hat': 0.07,
  'music-bass': 0.45,
  'music-pluck': 0.55,
};

/** Small string hash so each effect gets its own stable noise seed. */
const seedOf = (name: string): number => {
  let seed = 0x51ab3;
  for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0;
  return seed;
};

/** Deterministic samples for one effect or instrument at the given sample rate. */
export function warriorSfxSamples(name: WarriorSoundName, sampleRate = 44100): Float32Array {
  const seconds = SECONDS[name];
  const total = Math.max(1, Math.ceil(seconds * sampleRate));
  const out = new Float32Array(total);

  let seed = seedOf(name);
  const noise = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff - 0.5;
  };

  // One-pole low-pass states, reused as the recipe needs them.
  let lowA = 0;
  let lowB = 0;
  const lowpass = (state: number, raw: number, bright: number): number =>
    state + bright * (raw - state);

  let phase = 0;
  let phase2 = 0;
  /** A sine whose pitch glides from one frequency to another over the clip. */
  const sweep = (fromHz: number, toHz: number, t: number, which: 1 | 2): number => {
    const hz = fromHz + (toHz - fromHz) * t;
    if (which === 1) {
      phase += (2 * Math.PI * hz) / sampleRate;
      return Math.sin(phase);
    }
    phase2 += (2 * Math.PI * hz) / sampleRate;
    return Math.sin(phase2);
  };

  for (let i = 0; i < total; i++) {
    const t = i / total; // 0..1 through the clip
    const attack = Math.min(1, i / (0.003 * sampleRate));
    let sample = 0;

    switch (name) {
      case 'punch': {
        // A fist landing: low body thump plus a short bright slap.
        sample = sweep(190, 58, t, 1) * Math.pow(1 - t, 2.4) * 0.95;
        if (t < 0.18) {
          lowA = lowpass(lowA, noise(), 0.55);
          sample += lowA * Math.pow(1 - t / 0.18, 2) * 1.5;
        }
        break;
      }
      case 'block': {
        // Forearms taking the hit: duller, shorter, no slap to speak of.
        sample = sweep(145, 82, t, 1) * Math.pow(1 - t, 2.8) * 0.9;
        if (t < 0.12) {
          lowA = lowpass(lowA, noise(), 0.16);
          sample += lowA * Math.pow(1 - t / 0.12, 2) * 1.2;
        }
        break;
      }
      case 'dodge-whoosh': {
        // Air past the ear: band-passed noise (low-pass minus slower
        // low-pass) swelling and falling as the body moves through.
        const raw = noise();
        lowA = lowpass(lowA, raw, 0.32);
        lowB = lowpass(lowB, raw, 0.045);
        sample = (lowA - lowB) * Math.pow(Math.sin(Math.PI * t), 1.6) * 2.6;
        break;
      }
      case 'power-fire': {
        // A fireball leaving the hands: rising roar under a climbing tone.
        lowA = lowpass(lowA, noise(), 0.1 + 0.35 * t);
        const roar = lowA * Math.sin(Math.PI * Math.min(1, t * 1.15)) * 2.2;
        const tone = sweep(180, 760, t, 1) * Math.pow(1 - t, 1.4) * 0.32;
        sample = roar + tone;
        break;
      }
      case 'power-plasma': {
        // An electric zap: a falling square-ish buzz with bright crackle.
        const hz = 1400 - 1050 * t;
        phase += (2 * Math.PI * hz) / sampleRate;
        const buzz =
          (Math.sin(phase) + 0.45 * Math.sin(2 * phase) + 0.2 * Math.sin(3 * phase)) *
          Math.pow(1 - t, 1.7) *
          0.55;
        lowA = lowpass(lowA, noise(), 0.85);
        sample = buzz + lowA * Math.pow(1 - t, 2.2) * 0.8;
        break;
      }
      case 'power-earth': {
        // The ground answering: sub-bass drop and a long low rumble.
        const sub = sweep(78, 34, t, 1) * Math.pow(1 - t, 1.5) * 0.95;
        lowA = lowpass(lowA, noise(), 0.05);
        const rumble = lowA * Math.pow(1 - t, 1.2) * 2.4;
        sample = sub + rumble;
        break;
      }
      case 'bell': {
        // Round bell: inharmonic partials over a clear strike tone.
        const strike = Math.pow(1 - t, 2.6);
        sample =
          (sweep(880, 880, t, 1) * 0.55 +
            sweep(1318, 1318, t, 2) * 0.3 +
            Math.sin(phase * 2.74) * 0.18) *
          strike;
        if (t < 0.02) sample += noise() * (1 - t / 0.02) * 0.25;
        break;
      }
      case 'count-tick': {
        sample = sweep(1046, 1046, t, 1) * Math.pow(1 - t, 1.8) * 0.7;
        break;
      }
      case 'crowd-cheer': {
        // A hall erupting: band-passed noise swelling in, wobbling at a few
        // rates at once the way many voices do, then settling.
        const raw = noise();
        lowA = lowpass(lowA, raw, 0.22);
        lowB = lowpass(lowB, raw, 0.03);
        const secondsIn = t * seconds;
        const wobble =
          0.72 +
          0.16 * Math.sin(2 * Math.PI * 2.7 * secondsIn) +
          0.12 * Math.sin(2 * Math.PI * 4.3 * secondsIn + 1.7);
        const swell = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 1.3);
        sample = (lowA - lowB) * swell * wobble * 3.1;
        break;
      }
      case 'ui-select': {
        // Two quick rising notes: chosen, confirmed.
        const second = t >= 0.45;
        sample = sweep(second ? 988 : 659, second ? 988 : 659, t, 1) * Math.pow(1 - t, 1.5) * 0.65;
        break;
      }
      case 'music-kick': {
        // A temple drum: pitch falls fast, body rings a little longer.
        sample = sweep(124, 46, t, 1) * Math.pow(1 - t, 1.9) * 0.95;
        if (t < 0.1) {
          lowA = lowpass(lowA, noise(), 0.3);
          sample += lowA * Math.pow(1 - t / 0.1, 2) * 0.8;
        }
        break;
      }
      case 'music-hat': {
        // A short bright tick: high-passed noise (raw minus its low-pass).
        const raw = noise();
        lowA = lowpass(lowA, raw, 0.08);
        sample = (raw - lowA) * Math.pow(1 - t, 2.2) * 0.55;
        break;
      }
      case 'music-bass': {
        // A1 (55 Hz) with soft harmonics; the band pitches it by rate.
        const body = sweep(55, 55, t, 1);
        sample =
          (body + 0.42 * Math.sin(2 * phase) + 0.16 * Math.sin(3 * phase)) *
          Math.pow(1 - t, 1.35) *
          0.72;
        break;
      }
      case 'music-pluck': {
        // A3 (220 Hz) plucked string: bright attack, quick settle.
        const body = sweep(220, 220, t, 1);
        sample =
          (body + 0.5 * Math.sin(2 * phase) * Math.pow(1 - t, 2) + 0.22 * Math.sin(3 * phase)) *
          Math.pow(1 - t, 1.8) *
          0.6;
        break;
      }
    }

    // Fast attack, and a short fade at the very end: no clicks either way.
    const tail = Math.min(1, (total - i) / (0.006 * sampleRate));
    out[i] = sample * attack * tail;
  }

  // Never clip, whatever the recipe sums to. 0.905 rather than 0.91 so
  // Float32 rounding cannot push the stored peak back over 0.91.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0.905) {
    const scale = 0.905 / peak;
    for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) * scale;
  }
  return out;
}

/** The samples as a 16-bit mono WAV file, ready for `decodeAudioData`. */
export function warriorWavBytes(samples: Float32Array, sampleRate = 44100): Uint8Array {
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

const urlCache = new Map<string, string>();

/**
 * A URL `loadSounds` can fetch and decode, with no file behind it. Cached
 * per name and sample rate: synthesis runs once, however often a sound
 * plays. Low/lite tiers synthesise at 22050 Hz (half the generation work
 * and blob size; the mixer resamples on decode either way).
 */
export function warriorSfxUrl(name: WarriorSoundName, sampleRate = 44100): string {
  const key = `${name}@${sampleRate}`;
  const cached = urlCache.get(key);
  if (cached) return cached;
  const wav = warriorWavBytes(warriorSfxSamples(name, sampleRate), sampleRate);
  let url: string;
  try {
    url = URL.createObjectURL(new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' }));
  } catch {
    // No blob URLs (very old browser): a data URL decodes the same way.
    let binary = '';
    for (let i = 0; i < wav.length; i += 8192)
      binary += String.fromCharCode(...wav.subarray(i, i + 8192));
    url = 'data:audio/wav;base64,' + btoa(binary);
  }
  urlCache.set(key, url);
  return url;
}

const urlsCache = new Map<number, Readonly<Record<WarriorSoundName, string>>>();

/** Every effect and instrument as a name-to-URL map, for one `loadSounds` call. */
export function warriorSfxUrls(sampleRate = 44100): Readonly<Record<WarriorSoundName, string>> {
  const cached = urlsCache.get(sampleRate);
  if (cached) return cached;
  const out = {} as Record<WarriorSoundName, string>;
  for (const name of WARRIOR_SFX_NAMES) out[name] = warriorSfxUrl(name, sampleRate);
  for (const name of WARRIOR_MUSIC_NAMES) out[name] = warriorSfxUrl(name, sampleRate);
  urlsCache.set(sampleRate, out);
  return out;
}

// ------------------------------------------------------------------ music

/**
 * Structural copy of the kit's Song/Part/Note (band.ts), so this module
 * stays free of kit/Babylon imports and unit-tests in plain Node. The
 * kit's `band.play` accepts it as-is.
 */
export interface WarriorNote {
  readonly step: number;
  readonly rate?: number;
  readonly volume?: number;
  readonly pan?: number;
}
export interface WarriorPart {
  readonly sound: WarriorMusicName;
  readonly notes: readonly WarriorNote[];
  readonly from?: number;
}
export interface WarriorSong {
  readonly bpm: number;
  readonly stepsPerBeat: number;
  readonly steps: number;
  readonly parts: readonly WarriorPart[];
}

/** A-minor pentatonic as playback rates over the A1 bass / A3 pluck. */
const PENTA = [1, 1.1892, 1.3348, 1.4983, 1.7818, 2] as const;

const notes = (
  steps: readonly number[],
  volume: number,
  rates?: readonly number[],
): WarriorNote[] =>
  steps.map((step, i) => ({
    step,
    volume,
    ...(rates ? { rate: rates[i % rates.length] } : {}),
  }));

/** Every `every` steps from `from`, across the whole loop. */
const grid = (from: number, every: number, steps: number): number[] => {
  const out: number[] = [];
  for (let s = from; s < steps; s += every) out.push(s);
  return out;
};

/**
 * One deterministic loop per arena, generated from patterns (no audio
 * files, no randomness): temple is a slower drum-and-pluck groove, cyber
 * city a driving four-on-the-floor arp. Kick always plays; hat, bass and
 * pluck join as band energy rises (menu calm, fight full). Volume is
 * baked into note levels and quantised to the settings slider's 5% steps
 * so the cache below stays tiny.
 */
function buildSong(arena: ArenaId, volume: number): WarriorSong {
  const steps = 64; // four bars of sixteenths
  if (arena === 'temple') {
    return {
      bpm: 96,
      stepsPerBeat: 4,
      steps,
      parts: [
        // Drum: beats 1 and 3, with a answering hit before each barline.
        {
          sound: 'music-kick',
          notes: notes([...grid(0, 16, steps), ...grid(14, 16, steps)], 0.5 * volume),
        },
        { sound: 'music-hat', from: 0.25, notes: notes(grid(4, 8, steps), 0.16 * volume) },
        {
          sound: 'music-bass',
          from: 0.4,
          notes: notes([0, 6, 8, 16, 22, 24, 32, 38, 40, 48, 54, 56], 0.5 * volume, [
            PENTA[0],
            PENTA[0],
            PENTA[3],
            PENTA[0],
            PENTA[0],
            PENTA[2],
            PENTA[5],
            PENTA[3],
            PENTA[2],
            PENTA[0],
            PENTA[0],
            PENTA[3],
          ]),
        },
        {
          sound: 'music-pluck',
          from: 0.6,
          notes: notes([4, 10, 12, 20, 26, 28, 36, 42, 44, 52, 58, 60], 0.34 * volume, [
            PENTA[3],
            PENTA[4],
            PENTA[5],
            PENTA[4],
            PENTA[3],
            PENTA[2],
            PENTA[3],
            PENTA[4],
            PENTA[5],
            PENTA[4],
            PENTA[2],
            PENTA[1],
          ]),
        },
      ],
    };
  }
  return {
    bpm: 116,
    stepsPerBeat: 4,
    steps,
    parts: [
      { sound: 'music-kick', notes: notes(grid(0, 4, steps), 0.46 * volume) },
      { sound: 'music-hat', from: 0.3, notes: notes(grid(2, 4, steps), 0.15 * volume) },
      {
        sound: 'music-bass',
        from: 0.4,
        notes: notes(grid(0, 2, steps), 0.42 * volume, [
          PENTA[0],
          PENTA[0],
          PENTA[5],
          PENTA[0],
          PENTA[3],
          PENTA[0],
          PENTA[2],
          PENTA[4],
        ]),
      },
      {
        sound: 'music-pluck',
        from: 0.6,
        notes: notes(grid(0, 2, steps), 0.26 * volume, [
          PENTA[5],
          PENTA[3],
          PENTA[4],
          PENTA[3],
          PENTA[2],
          PENTA[3],
          PENTA[4],
          PENTA[1],
        ]),
      },
    ],
  };
}

const songCache = new Map<string, WarriorSong>();

/** The arena's loop at a 0..1 music volume; cached, so identity is stable. */
export function warriorSong(arena: ArenaId, volume: number): WarriorSong {
  const step = Math.max(0, Math.min(20, Math.round(volume * 20)));
  const key = `${arena}:${step}`;
  const cached = songCache.get(key);
  if (cached) return cached;
  const song = buildSong(arena, step / 20);
  songCache.set(key, song);
  return song;
}
