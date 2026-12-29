/**
 * The studio's own music: slow chords, a few chance notes and the sounds of the place, written here
 * for this game and played note by note. Long tones overlap, so there is no seam anywhere; more
 * joins in while the player paints. Pure: a theme and a seed always give the same song.
 */
import type { Note, Part, Song } from '@mp/game-kit';
import type { PaintMode } from '../core/types';
import { TONIC, noteAt, scales, type Scale } from './notes';

export type ThemeId =
  | 'studio'
  | 'kolam'
  | 'galaxy'
  | 'celebration'
  | 'forest'
  | 'garden'
  | 'pond'
  | 'under'
  | 'rain'
  | 'firefly';

interface Chord {
  /** Semitones above the low D. */
  readonly bass: number;
  /** Semitones above the tonic. */
  readonly tones: readonly number[];
}
interface Voice {
  readonly name: string;
  readonly notes: readonly number[];
}
interface Theme {
  readonly bpm: number;
  readonly scale: Scale;
  readonly chords: readonly Chord[];
  readonly pad: Voice;
  readonly padGain: number;
  /** Who plays the chance notes, how many there are (0..1), and how loud. */
  readonly solo: Voice;
  readonly many: number;
  readonly soloGain: number;
  /** Who joins in once the hands have found their way. */
  readonly runs: Voice;
  readonly bed?: { readonly sound: string; readonly gain: number };
  /** Sounds of the place that come now and then. */
  readonly guests?: readonly { readonly sound: string; readonly gain: number }[];
  readonly drone?: boolean;
  readonly drums?: boolean;
}

const warm: Voice = { name: 'pad', notes: [50, 62] };
const wide: Voice = { name: 'space', notes: [50, 62] };
const piano: Voice = { name: 'piano', notes: [50, 60, 70, 82] };
const harp: Voice = { name: 'harp', notes: [50, 60, 70, 82] };
const chime: Voice = { name: 'chime', notes: [74, 83, 92] };
const wood: Voice = { name: 'wood', notes: [62, 74, 86] };
const drops: Voice = { name: 'drop', notes: [74, 86] };

const open: readonly Chord[] = [
  { bass: 0, tones: [7, 14, 16] },
  { bass: -3, tones: [4, 9, 14] },
  { bass: 5, tones: [2, 9, 16] },
  { bass: -5, tones: [7, 14, 19] },
];
const dreamy: readonly Chord[] = [
  { bass: 0, tones: [7, 11, 16] },
  { bass: 4, tones: [4, 11, 14] },
  { bass: -5, tones: [2, 7, 14] },
  { bass: 0, tones: [4, 7, 14] },
];
const still: readonly Chord[] = [
  { bass: 0, tones: [0, 7, 14] },
  { bass: 5, tones: [5, 9, 14] },
  { bass: -5, tones: [2, 7, 9] },
  { bass: 0, tones: [5, 7, 12] },
];
const cloudy: readonly Chord[] = [
  { bass: 0, tones: [3, 10, 12] },
  { bass: 5, tones: [5, 8, 12] },
  { bass: -4, tones: [3, 8, 12] },
  { bass: -2, tones: [5, 10, 15] },
];
const far: readonly Chord[] = [open[1]!, open[0]!, open[2]!, open[3]!];

const themes: Readonly<Record<ThemeId, Theme>> = {
  studio: {
    bpm: 66,
    scale: scales.mohanam,
    chords: open,
    pad: warm,
    padGain: 0.42,
    solo: piano,
    many: 0.45,
    soloGain: 0.42,
    runs: harp,
  },
  kolam: {
    bpm: 72,
    scale: scales.mohanam,
    chords: [
      { bass: 0, tones: [0, 7, 12] },
      { bass: 0, tones: [4, 7, 16] },
      { bass: 0, tones: [7, 9, 14] },
      { bass: 0, tones: [2, 7, 16] },
    ],
    pad: warm,
    padGain: 0.24,
    solo: wood,
    many: 0.4,
    soloGain: 0.36,
    runs: harp,
    drone: true,
    drums: true,
  },
  galaxy: {
    bpm: 60,
    scale: scales.mohanam,
    chords: far,
    pad: wide,
    padGain: 0.42,
    solo: chime,
    many: 0.28,
    soloGain: 0.26,
    runs: piano,
  },
  celebration: {
    bpm: 72,
    scale: scales.mohanam,
    chords: open,
    pad: warm,
    padGain: 0.36,
    solo: harp,
    many: 0.75,
    soloGain: 0.42,
    runs: wood,
    drums: true,
  },
  forest: {
    bpm: 60,
    scale: scales.hamsadhwani,
    chords: dreamy,
    pad: warm,
    padGain: 0.32,
    solo: harp,
    many: 0.35,
    soloGain: 0.36,
    runs: chime,
    bed: { sound: 'bed_wind', gain: 0.55 },
    guests: [
      { sound: 'bird0', gain: 0.32 },
      { sound: 'bird1', gain: 0.24 },
      { sound: 'bird2', gain: 0.4 },
    ],
  },
  garden: {
    bpm: 66,
    scale: scales.mohanam,
    chords: open,
    pad: warm,
    padGain: 0.32,
    solo: wood,
    many: 0.5,
    soloGain: 0.36,
    runs: harp,
    bed: { sound: 'bed_wind', gain: 0.34 },
    guests: [
      { sound: 'bird0', gain: 0.36 },
      { sound: 'bird1', gain: 0.3 },
    ],
  },
  pond: {
    bpm: 60,
    scale: scales.saveri,
    chords: still,
    pad: warm,
    padGain: 0.3,
    solo: harp,
    many: 0.4,
    soloGain: 0.38,
    runs: wood,
    bed: { sound: 'bed_stream', gain: 0.55 },
    guests: [{ sound: 'drop74', gain: 0.3 }],
  },
  under: {
    bpm: 60,
    scale: scales.hamsadhwani,
    chords: dreamy,
    pad: wide,
    padGain: 0.36,
    solo: drops,
    many: 0.35,
    soloGain: 0.3,
    runs: harp,
    bed: { sound: 'bed_under', gain: 0.62 },
  },
  rain: {
    bpm: 60,
    scale: scales.hindolam,
    chords: cloudy,
    pad: warm,
    padGain: 0.32,
    solo: piano,
    many: 0.45,
    soloGain: 0.42,
    runs: drops,
    bed: { sound: 'bed_rain', gain: 0.55 },
  },
  firefly: {
    bpm: 60,
    scale: scales.mohanam,
    chords: far,
    pad: warm,
    padGain: 0.32,
    solo: chime,
    many: 0.35,
    soloGain: 0.24,
    runs: harp,
    bed: { sound: 'bed_night', gain: 0.6 },
    guests: [{ sound: 'bird2', gain: 0.22 }],
  },
};

/** The same numbers every time: a composer with a fixed taste. */
export function chance(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Beats of a whole song: over two minutes. Eights and tens both fit into it. */
export const BEATS = 160;
const CHORD = 8;
const FOUR = 4;
/** Everything together, beside the notes of the hands. */
const LEVEL = 2.2;

function compose(id: ThemeId): Song {
  const t = themes[id];
  const random = chance(id.length * 977 + id.charCodeAt(0) * 31 + id.charCodeAt(1));
  const parts = new Map<string, { sound: string; from: number; notes: Note[] }>();
  const add = (sound: string, from: number, note: Note): void => {
    const key = `${sound} ${from}`;
    let part = parts.get(key);
    if (!part) parts.set(key, (part = { sound, from, notes: [] }));
    part.notes.push({ ...note, volume: (note.volume ?? 1) * LEVEL });
  };
  const play = (
    v: Voice,
    midi: number,
    beat: number,
    volume: number,
    pan: number,
    from = 0,
  ): void => {
    const near = v.notes.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
    add(`${v.name}${near}`, from, {
      step: Math.round(beat * FOUR) % (BEATS * FOUR),
      rate: 2 ** ((midi - near) / 12),
      volume,
      pan,
    });
  };

  let walk = 7;
  for (let c = 0; c < BEATS / CHORD; c++) {
    // Every fifth time round the chords stand still for a moment, so the song never feels like a loop.
    const chord = t.chords[(c + Math.floor(c / 5)) % t.chords.length]!;
    const start = c * CHORD;
    chord.tones.forEach((tone, i) => {
      const volume = t.padGain * (0.85 + 0.3 * random()) * (tone > 12 ? 0.8 : 1);
      play(t.pad, TONIC + tone, start + i * 0.5, volume, (i - 1) * 0.55);
    });
    add('deep38', 0, {
      step: start * FOUR,
      rate: 2 ** (chord.bass / 12),
      volume: t.drone ? 0.22 : 0.34,
    });

    // Chance notes, close to each other, mostly from the chord.
    for (let beat = 0; beat < CHORD; beat += 2) {
      if (random() > t.many) continue;
      walk = Math.max(4, Math.min(14, walk + Math.round((random() - 0.5) * 5)));
      const at = start + beat + (random() < 0.4 ? 0.5 : 0) + (random() < 0.3 ? 1 : 0);
      const volume = t.soloGain * (0.6 + 0.4 * random());
      const pan = (random() - 0.5) * 0.9;
      const lift = t.solo === chime || t.solo === drops ? t.scale.length : 0;
      play(t.solo, noteAt(t.scale, walk + lift), at, volume, pan);
      if (random() < 0.45)
        play(t.solo, noteAt(t.scale, walk + lift + 2), at + 0.5, volume * 0.7, -pan);
    }
    // Soft runs over the chord, once the hands are at work.
    const high = t.runs === chime || t.runs === drops ? 12 : 0;
    const ladder = [...chord.tones, ...chord.tones.map((n) => n + 12)].sort((a, b) => a - b);
    for (let i = 0; i < CHORD; i++) {
      if (random() < 0.2) continue;
      const up = i < 5 ? i : 8 - i;
      const tone = ladder[Math.min(up, ladder.length - 1)]!;
      const volume = t.soloGain * 0.42 * (i === 0 ? 1.1 : 0.7 + 0.3 * random());
      play(t.runs, TONIC + high + tone, start + i, volume, 0.5 - i / 8, 0.4);
    }
    // And light above it all.
    if (c % 2 === 1)
      [0, 1, 2].forEach((i) =>
        play(chime, TONIC + 24 + chord.tones[i]!, start + 5 + i * 0.5, 0.13, 0.6, 0.75),
      );
    if (t.drone)
      for (let bar = 0; bar < CHORD; bar += 4) {
        add('string45', 0, { step: (start + bar) * FOUR, volume: 0.34, pan: -0.3 });
        add('string50', 0, { step: (start + bar + 1) * FOUR, volume: 0.36, pan: 0.2 });
        add('string50', 0, { step: (start + bar + 2) * FOUR, volume: 0.3, pan: 0.35 });
        add('string50', 0, { step: (start + bar + 3) * FOUR, rate: 0.5, volume: 0.3 });
      }
    if (t.drums)
      for (let bar = 0; bar < CHORD; bar += 4) {
        const hit = (sound: string, beat: number, volume: number, from: number): void =>
          add(sound, from, { step: (start + bar + beat) * FOUR, volume, pan: 0.1 });
        hit('drum_low', 0, 0.36, 0.5);
        hit('drum_mid', 1.5, 0.2, 0.5);
        hit('drum_mid', 2.5, 0.24, 0.5);
        hit('drum_high', 3.5, 0.16, 0.65);
        if (random() < 0.5) hit('drum_high', 3.25, 0.1, 0.65);
        for (const beat of [0.5, 1, 2, 3]) hit('shaker', beat, beat % 1 ? 0.2 : 0.3, 0.65);
      }
    // The place itself: guests come when they like.
    for (const guest of t.guests ?? [])
      if (random() < 0.3)
        add(guest.sound, 0, {
          step: Math.floor((start + random() * (CHORD - 1)) * FOUR),
          rate: 0.92 + 0.16 * random(),
          volume: guest.gain * (0.5 + 0.5 * random()),
          pan: (random() - 0.5) * 1.6,
        });
  }
  if (t.bed) {
    // The recording is ten seconds, two of them the crossfade: it follows itself after eight. Two
    // of them at different speeds only meet the same way again after forty beats.
    for (const beats of [8, 10]) {
      const rate = 8 / ((beats * 60) / t.bpm);
      for (let beat = 0; beat < BEATS; beat += beats)
        add(t.bed.sound, 0, {
          step: beat * FOUR,
          rate,
          volume: t.bed.gain * 0.72,
          pan: beats === 8 ? -0.5 : 0.5,
        });
    }
  }
  return {
    bpm: t.bpm,
    stepsPerBeat: FOUR,
    steps: BEATS * FOUR,
    parts: [...parts.values()].map((p): Part => ({ sound: p.sound, from: p.from, notes: p.notes })),
  };
}

const written = new Map<ThemeId, Song>();
export function songOf(id: ThemeId): Song {
  let song = written.get(id);
  if (!song) written.set(id, (song = compose(id)));
  return song;
}
export const scaleOf = (id: ThemeId): Scale => themes[id].scale;
export const themeIds = Object.keys(themes) as ThemeId[];

const places: readonly [RegExp, ThemeId][] = [
  [/fire|fly|night/, 'firefly'],
  [/rain/, 'rain'],
  [/under|sea|ocean|reef/, 'under'],
  [/koi|pond|water|lake|river/, 'pond'],
  [/garden|flower|meadow/, 'garden'],
];
/** The music of a mode and its place; Living Art begins in the forest. */
export function themeFor(mode: PaintMode, place: string | null): ThemeId {
  if (mode === 'symmetry') return 'kolam';
  if (mode === 'galaxy') return 'galaxy';
  if (mode === 'celebration') return 'celebration';
  if (mode !== 'living') return 'studio';
  return places.find(([words]) => words.test(place ?? ''))?.[1] ?? 'forest';
}
