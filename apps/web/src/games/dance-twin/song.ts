/**
 * Dance Twin's music, written for this game: which instrument (art/band, made by
 * scripts/dance_twin_music.mjs) plays on which step. A bright pop groove; the livelier the dance,
 * the more instruments join in. Pure data.
 */
import type { Note, Song } from '@mp/game-kit';
import bass from './art/band/bass.wav';
import bell from './art/band/bell.wav';
import hat from './art/band/hat.wav';
import keys from './art/band/keys.wav';
import kick from './art/band/kick.wav';
import ride from './art/band/ride.wav';
import rise from './art/band/rise.wav';
import snare from './art/band/snare.wav';

/** Their own names, so they never replace a built-in sound. */
export const instruments = {
  dtBass: bass,
  dtBell: bell,
  dtHat: hat,
  dtKeys: keys,
  dtKick: kick,
  dtRide: ride,
  dtRise: rise,
  dtSnare: snare,
};

export const bpm = 116;
/** Sixteenths: four beats of four steps. */
const bar = 16;
const bars = 16;
/** Bars of music in one round. */
const roundBars = 20;
export const roundSeconds = (roundBars * 4 * 60) / bpm;

type Hit = readonly [step: number, volume: number];
type Tone = readonly [step: number, semitones: number, volume?: number];
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

const beats = (hits: readonly Hit[], where: readonly number[], pan = 0): Note[] =>
  where.flatMap((b) => hits.map(([step, volume]) => ({ step: b * bar + step, volume, pan })));
/** Notes above (or below) the instrument's own C. */
const tune = (lines: readonly (readonly Tone[])[], volume: number, pan = 0, first = 0): Note[] =>
  lines.flatMap((tones, b) =>
    tones.map(([step, semitones, v = 1]) => ({
      step: (first + b) * bar + step,
      rate: 2 ** (semitones / 12),
      volume: v * volume,
      pan,
    })),
  );

// C  Am  F  G, then F  G  Em  Am: the bass note, and the chord around middle C.
const verse = [0, -3, 5, 7] as const;
const lift = [5, 7, 4, -3] as const;
const roots = [...verse, ...verse, ...lift, ...verse];
const chords: Readonly<Record<number, readonly number[]>> = {
  0: [0, 4, 7],
  [-3]: [-3, 0, 4],
  5: [0, 5, 9],
  7: [-1, 2, 7],
  4: [-1, 4, 7],
};

const riff: readonly (readonly Tone[])[] = [
  [
    [0, 7],
    [3, 9, 0.8],
    [6, 12],
    [10, 9, 0.8],
    [12, 7],
  ],
  [
    [0, 9],
    [3, 7, 0.8],
    [6, 4],
  ],
  [
    [0, 5],
    [3, 7, 0.8],
    [6, 9],
    [10, 7, 0.8],
    [12, 5],
  ],
  [
    [0, 7],
    [4, 2, 0.8],
    [6, 7, 0.8],
    [10, 11],
  ],
];
const answer: readonly (readonly Tone[])[] = [
  riff[0]!,
  [
    [0, 9],
    [3, 7, 0.8],
    [6, 4],
    [10, 4, 0.7],
    [12, 7, 0.8],
  ],
  [
    [0, 9],
    [3, 9, 0.7],
    [6, 7],
    [10, 5, 0.8],
    [12, 4],
  ],
  [
    [0, 2],
    [4, 2, 0.7],
    [6, 4, 0.8],
    [8, 0],
  ],
];
const high: readonly (readonly Tone[])[] = [
  [
    [0, 9],
    [6, 12],
    [12, 14, 0.9],
  ],
  [
    [0, 11],
    [6, 14],
    [12, 11, 0.8],
  ],
  [
    [0, 12],
    [4, 11, 0.8],
    [6, 7],
    [12, 4, 0.8],
  ],
  [
    [0, 9],
    [6, 7, 0.8],
    [8, 9],
  ],
];

/** The last bar of every eight fills with the snare. */
const all = range(0, bars);
const plain = all.filter((b) => b % 8 !== 7);
const fills = all.filter((b) => b % 8 === 7);

export const twinSong: Song = {
  bpm,
  stepsPerBeat: 4,
  steps: bars * bar,
  parts: [
    {
      sound: 'dtKick',
      notes: beats(
        [
          [0, 0.52],
          [4, 0.44],
          [8, 0.52],
          [11, 0.22],
          [12, 0.44],
        ],
        all,
      ),
    },
    {
      sound: 'dtBass',
      notes: tune(
        roots.map(
          (r) =>
            [
              [0, r],
              [3, r, 0.7],
              [6, r + 12, 0.8],
              [8, r],
              [11, r, 0.7],
              [14, r + 7, 0.75],
            ] as const,
        ),
        0.36,
      ),
    },
    {
      sound: 'dtHat',
      notes: beats(
        [
          [2, 0.7],
          [6, 0.7],
          [10, 0.7],
          [14, 0.7],
        ],
        all,
        0.25,
      ),
    },
    {
      sound: 'dtSnare',
      from: 0.12,
      notes: [
        ...beats(
          [
            [4, 0.95],
            [12, 0.95],
          ],
          plain,
        ),
        ...beats(
          [
            [4, 0.95],
            [8, 0.4],
            [10, 0.5],
            [12, 0.95],
            [13, 0.45],
            [14, 0.6],
            [15, 0.7],
          ],
          fills,
        ),
      ],
    },
    {
      sound: 'dtKeys',
      from: 0.2,
      notes: tune(
        roots.map((r) =>
          (
            [
              [2, 0.9],
              [5, 0.6],
              [10, 0.9],
            ] as const
          ).flatMap(([step, v]) => chords[r]!.map((n) => [step, n, v] as const)),
        ),
        0.34,
        -0.25,
      ),
    },
    { sound: 'dtBell', from: 0.3, notes: tune([...riff, ...answer], 0.85, 0.12) },
    { sound: 'dtBell', from: 0.3, notes: tune(high, 0.88, 0.12, 8) },
    { sound: 'dtBell', from: 0.3, notes: tune(answer, 0.85, 0.12, 12) },
    {
      sound: 'dtHat',
      from: 0.45,
      notes: beats(
        [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15].map((s) => [s, s % 4 === 0 ? 0.35 : 0.22]),
        all,
        -0.25,
      ),
    },
    {
      sound: 'dtRide',
      from: 0.6,
      notes: beats(
        [
          [2, 0.4],
          [10, 0.4],
        ],
        all,
        0.35,
      ),
    },
    // A second voice above the tune when the whole band plays.
    {
      sound: 'dtBell',
      from: 0.75,
      notes: tune(high, 0.36, -0.4, 8).map((n) => ({ ...n, step: n.step + 2 })),
    },
    {
      sound: 'dtRise',
      notes: [
        { step: 7 * bar + 8, volume: 0.35 },
        { step: 15 * bar + 8, volume: 0.35 },
      ],
    },
  ],
};
