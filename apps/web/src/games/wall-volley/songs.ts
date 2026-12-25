/**
 * Wall Volley's music, written for this game: which instrument (art/band, made by
 * scripts/wall_volley_music.mjs) plays on which step. A swinging six-eight street beat with a
 * tune in five notes. Pure data.
 */
import type { Note, Part, Song } from '@mp/game-kit';
import bass from './art/band/bass.wav';
import cha from './art/band/cha.wav';
import clap from './art/band/clap.wav';
import dum from './art/band/dum.wav';
import pluck from './art/band/pluck.wav';
import reed from './art/band/reed.wav';
import tak from './art/band/tak.wav';
import tik from './art/band/tik.wav';

export const instruments = { bass, cha, clap, dum, pluck, reed, tak, tik };

/** Steps in a bar: four beats of three. */
const bar = 12;
type Hit = readonly [step: number, volume: number];
type Tone = readonly [step: number, semitones: number, volume?: number];

/** One bar of a drum in every bar from `first` to before `last`. */
const beats = (hits: readonly Hit[], bars: readonly number[], pan = 0): Note[] =>
  bars.flatMap((b) => hits.map(([step, volume]) => ({ step: b * bar + step, volume, pan })));
/** Notes above (or below) the instrument's own C. */
const tune = (bars: readonly (readonly Tone[])[], volume: number, pan = 0): Note[] =>
  bars.flatMap((tones, b) =>
    tones.map(([step, semitones, v = 1]) => ({
      step: b * bar + step,
      rate: 2 ** (semitones / 12),
      volume: v * volume,
      pan,
    })),
  );
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** The fourth bar of every four ends in a roll. */
const plain = (bars: number) => range(bars).filter((b) => b % 4 !== 3);
const rolls = (bars: number) => range(bars).filter((b) => b % 4 === 3);

const drums = (bars: number, loud: number): Part[] => [
  {
    sound: 'dum',
    notes: [
      ...beats(
        [
          [0, 1],
          [5, 0.55],
          [6, 0.95],
          [9, 0.7],
          [11, 0.5],
        ],
        plain(bars),
      ),
      ...beats(
        [
          [0, 1],
          [3, 0.7],
          [6, 0.9],
          [9, 0.9],
        ],
        rolls(bars),
      ),
    ].map((n) => ({ ...n, volume: n.volume! * loud })),
  },
  {
    sound: 'tak',
    notes: [
      ...beats(
        [
          [2, 0.5],
          [3, 0.8],
          [8, 0.55],
          [9, 0.8],
        ],
        plain(bars),
        0.2,
      ),
      ...beats(
        [
          [2, 0.5],
          [3, 0.8],
          [6, 0.6],
          [7, 0.55],
          [8, 0.65],
          [9, 0.75],
          [10, 0.7],
          [11, 0.85],
        ],
        rolls(bars),
        0.2,
      ),
    ].map((n) => ({ ...n, volume: n.volume! * loud })),
  },
];

const danceBars = 8;
const danceTune: readonly (readonly Tone[])[] = [
  [
    [0, 7],
    [2, 7, 0.7],
    [3, 9],
    [5, 7, 0.7],
    [6, 4],
    [9, 2],
  ],
  [
    [0, 0],
    [3, 2],
    [5, 4, 0.7],
    [6, 7],
    [9, 7],
  ],
  [
    [0, 9],
    [2, 9, 0.7],
    [3, 12],
    [5, 9, 0.7],
    [6, 7],
    [9, 4],
  ],
  [
    [0, 2],
    [3, 4],
    [5, 2, 0.7],
    [6, 0],
    [9, 0, 0.8],
  ],
  [
    [0, 12],
    [2, 12, 0.7],
    [3, 14],
    [5, 12, 0.7],
    [6, 9],
    [9, 7],
  ],
  [
    [0, 9],
    [3, 7],
    [5, 4, 0.7],
    [6, 7],
    [9, 9],
  ],
  [
    [0, 7],
    [2, 4, 0.7],
    [3, 2],
    [5, 4, 0.7],
    [6, 7],
    [8, 4, 0.7],
    [9, 2],
  ],
  [
    [0, 0],
    [3, 0, 0.8],
    [5, 2, 0.7],
    [6, 0],
  ],
];
/** The bar's deepest note. */
const roots = [0, 0, -3, -5, 0, -3, -5, 0];
const chordOf: Readonly<Record<number, readonly number[]>> = {
  0: [0, 4, 7],
  [-3]: [-3, 0, 4],
  [-5]: [-5, 2, 7],
};

/** The dance after a round: everybody plays at once. */
export const danceSong: Song = {
  bpm: 128,
  stepsPerBeat: 3,
  steps: danceBars * bar,
  parts: [
    ...drums(danceBars, 1),
    {
      sound: 'tik',
      notes: beats(
        range(bar).map((s) => [s, s % 3 === 0 ? 0.4 : 0.22] as const),
        range(danceBars),
        -0.3,
      ),
    },
    {
      sound: 'cha',
      notes: beats(
        [
          [2, 0.5],
          [5, 0.6],
          [8, 0.5],
          [11, 0.6],
        ],
        range(danceBars),
        0.35,
      ),
    },
    {
      sound: 'clap',
      notes: beats(
        [
          [3, 0.7],
          [9, 0.75],
        ],
        range(danceBars),
      ),
    },
    {
      sound: 'bass',
      notes: tune(
        roots.map(
          (r) =>
            [
              [0, r],
              [5, r, 0.6],
              [6, r + 12, 0.7],
              [9, r],
            ] as const,
        ),
        0.45,
      ),
    },
    {
      sound: 'pluck',
      notes: tune(
        roots.map((r) => [2, 8].flatMap((s) => chordOf[r]!.map((n) => [s, n, 0.8] as const))),
        0.32,
        -0.2,
      ),
    },
    { sound: 'reed', notes: tune(danceTune, 0.62, 0.1) },
  ],
};

const rallyBars = 8;
const rallyTune: readonly (readonly Tone[])[] = [
  [
    [0, 0],
    [3, 4],
    [6, 7],
  ],
  [
    [3, 9, 0.8],
    [6, 7],
    [9, 4, 0.8],
  ],
  [
    [0, 2],
    [3, 4],
    [6, 2],
  ],
  [],
  [
    [0, 0],
    [3, 4],
    [6, 9],
  ],
  [
    [3, 12, 0.8],
    [6, 9],
    [9, 7, 0.8],
  ],
  [
    [0, 4],
    [3, 2],
    [6, 0],
  ],
  [
    [6, -5, 0.8],
    [9, -3, 0.8],
  ],
];
const rallyRoots = [0, -3, -5, -5, 0, -3, -5, 0];
/** Plays softly under the rally; every few hits in a row another instrument joins in. */
export const rallySong: Song = {
  bpm: 112,
  stepsPerBeat: 3,
  steps: rallyBars * bar,
  parts: [
    {
      sound: 'dum',
      notes: beats(
        [
          [0, 0.55],
          [6, 0.45],
        ],
        range(rallyBars),
      ),
    },
    {
      sound: 'tik',
      notes: beats(
        [
          [3, 0.25],
          [9, 0.25],
        ],
        range(rallyBars),
        -0.3,
      ),
    },
    {
      sound: 'cha',
      from: 0.1,
      notes: beats(
        [
          [2, 0.3],
          [5, 0.35],
          [8, 0.3],
          [11, 0.35],
        ],
        range(rallyBars),
        0.35,
      ),
    },
    {
      sound: 'bass',
      from: 0.2,
      notes: tune(
        rallyRoots.map(
          (r) =>
            [
              [0, r],
              [5, r, 0.6],
              [6, r],
            ] as const,
        ),
        0.32,
      ),
    },
    {
      sound: 'tak',
      from: 0.35,
      notes: beats(
        [
          [3, 0.4],
          [8, 0.25],
          [9, 0.4],
        ],
        range(rallyBars),
        0.2,
      ),
    },
    {
      sound: 'pluck',
      from: 0.5,
      notes: tune(
        rallyRoots.map((r) => [2, 8].flatMap((s) => chordOf[r]!.map((n) => [s, n] as const))),
        0.24,
        -0.2,
      ),
    },
    {
      sound: 'clap',
      from: 0.65,
      notes: beats(
        [
          [3, 0.4],
          [9, 0.4],
        ],
        range(rallyBars),
      ),
    },
    { sound: 'reed', from: 0.8, notes: tune(rallyTune, 0.36, 0.1) },
  ],
};
/** A rally this long has the whole band playing. */
export const fullBandRally = 20;
