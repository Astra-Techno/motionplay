/**
 * Which note a moving hand plays. Height chooses the note in the scale of the place, across is left
 * and right, the pace decides how often and how loud, and the music's beat says when: whatever the
 * hands do, it fits. Pure; time, beat and chance come from outside.
 */
import type { BodySide } from '@mp/game-kit';
import type { BrushVoice } from '../brushes/types';

export interface HandSound {
  readonly side: BodySide;
  readonly painting: boolean;
  /** -1..1 across and up the canvas. */
  readonly x: number;
  readonly y: number;
  /** Units a second. */
  readonly pace: number;
  readonly voice: BrushVoice;
}

/** A sound to start `delay` seconds from now. */
export interface PlayedNote {
  readonly sound: string;
  readonly rate: number;
  readonly volume: number;
  readonly pan: number;
  readonly delay: number;
  /** How long it is heard, s. */
  readonly seconds: number;
}

/** Semitones above D. Five tones and no half steps, or a single one: nothing can sound wrong. */
export const scales = {
  /** Mohanam: open and bright. */
  mohanam: [0, 2, 4, 7, 9],
  /** Hamsadhwani: festive, a little dreamy. */
  hamsadhwani: [0, 2, 4, 7, 11],
  /** Shuddha Saveri: calm water. */
  saveri: [0, 2, 5, 7, 9],
  /** Hindolam: rain at a window. */
  hindolam: [0, 3, 5, 8, 10],
} as const;
export type Scale = readonly number[];

/** The studio's key: D below the middle of the piano. */
export const TONIC = 50;
/** The note on this step of the scale, counted from the tonic; steps go on through the octaves. */
export function noteAt(scale: Scale, step: number): number {
  const n = scale.length;
  const octave = Math.floor(step / n);
  return TONIC + octave * 12 + scale[step - octave * n]!;
}

export interface Instrument {
  /** Its recordings by pitch. */
  readonly files: readonly (readonly [note: number, sound: string])[];
  readonly gain: number;
  readonly seconds: number;
  /** Octaves above the hand's own place. */
  readonly octave: number;
  /** It plays at most on every so many quarters of a beat. */
  readonly every: number;
}
const tuned = (name: string, notes: readonly number[]): Instrument['files'] =>
  notes.map((n) => [n, `${name}${n}`] as const);
export const instruments: Readonly<Record<Exclude<BrushVoice, 'none' | 'percussion'>, Instrument>> =
  {
    chime: { files: tuned('chime', [74, 83, 92]), gain: 0.5, seconds: 1.5, octave: 1, every: 1 },
    piano: {
      files: tuned('piano', [50, 60, 70, 82]),
      gain: 0.75,
      seconds: 1.7,
      octave: 0,
      every: 1,
    },
    harp: { files: tuned('harp', [50, 60, 70, 82]), gain: 0.7, seconds: 1.4, octave: 0, every: 1 },
    pad: { files: tuned('air', [50, 62, 74]), gain: 0.85, seconds: 2.6, octave: 0, every: 4 },
    water: { files: tuned('drop', [74, 86]), gain: 0.7, seconds: 0.6, octave: 1, every: 1 },
    nature: { files: tuned('wood', [62, 74, 86]), gain: 0.75, seconds: 0.8, octave: 0, every: 1 },
  };
/** Hand drums from low to high, and how each likes to be hit. */
const drums = [
  { sound: 'drum_low', gain: 0.7, seconds: 0.6 },
  { sound: 'drum_mid', gain: 0.6, seconds: 0.5 },
  { sound: 'drum_high', gain: 0.5, seconds: 0.35 },
  { sound: 'shaker', gain: 0.6, seconds: 0.2 },
] as const;

/** The nearest recording, and how much faster it must run. */
export function pitched(i: Instrument, note: number): { sound: string; rate: number } {
  let best = i.files[0]!;
  for (const f of i.files) if (Math.abs(f[0] - note) < Math.abs(best[0] - note)) best = f;
  return { sound: best[1], rate: 2 ** ((note - best[0]) / 12) };
}

/** Steps between the lowest and the highest place of a hand: two octaves. */
export const STEPS = 10;
export const stepFor = (y: number): number =>
  Math.max(0, Math.min(STEPS, Math.round(((y * 1.12 + 1) / 2) * STEPS)));

/** Semitones that sound well together. */
const sweet = new Set([0, 3, 4, 5, 7, 8, 9]);
/** The nearest step to this one that sounds well with the other hand's note. */
export function harmony(scale: Scale, step: number, other: number): number {
  for (const off of [0, -1, 1, -2, 2]) {
    const gap = Math.abs(noteAt(scale, step + off) - other) % 12;
    if (sweet.has(gap)) return step + off;
  }
  return step;
}

/** Not more sounds at once than fit, and never a crowd that is louder than one hand. */
export class Voices {
  private readonly ends: Float64Array;
  constructor(readonly most = 10) {
    this.ends = new Float64Array(most).fill(-1);
  }
  sounding(now: number): number {
    let n = 0;
    for (const end of this.ends) if (end > now) n++;
    return n;
  }
  /** Takes a place until then; false when all are taken. */
  take(now: number, seconds: number): boolean {
    for (let i = 0; i < this.ends.length; i++)
      if (this.ends[i]! <= now) {
        this.ends[i] = now + seconds;
        return true;
      }
    return false;
  }
}

/** Never faster than this, s: under six notes a second for each hand. */
export const SHORTEST = 0.17;
/** Quarters of a beat between two notes, by the pace of the hand. */
export function strideFor(pace: number): number {
  if (pace < 0.4) return 0;
  if (pace < 2.2) return 4;
  return pace < 7 ? 2 : 1;
}
/** What a hand plays that moves without going up or down. */
const wander = [0, 2, 1, 3, 1, 2] as const;

interface HandState {
  down: boolean;
  slot: number;
  /** When the last note began, s. */
  at: number;
  step: number;
  note: number;
  played: number;
  level: number;
}
const fresh = (): HandState => ({
  down: false,
  slot: -1,
  at: -10,
  step: -99,
  note: 0,
  played: 0,
  level: 0.4,
});

/** The music's clock, for a moment. */
export interface Pulse {
  /** Beats since it began. */
  readonly beat: number;
  readonly bpm: number;
}

export class HandMusic {
  scale: Scale = scales.mohanam;
  /** Semitones added to everything, to go with somebody's own song. */
  shift = 0;
  private readonly hands = { left: fresh(), right: fresh() };
  private before = 0;
  private step = 0.016;
  constructor(
    private readonly random: () => number,
    readonly voices = new Voices(),
  ) {}

  /** Once a frame before the hands: how far apart frames are. */
  frame(now: number): void {
    this.step = Math.min(0.15, Math.max(0.004, now - this.before));
    this.before = now;
  }

  /** The hand's note for this frame, if it plays one. `now` in seconds. */
  hand(h: HandSound, now: number, pulse: Pulse): PlayedNote | null {
    const s = this.hands[h.side];
    const { voice } = h;
    if (!h.painting || voice === 'none') {
      s.down = false;
      s.level += (0.4 - s.level) * 0.05;
      return null;
    }
    const quarter = 15 / pulse.bpm;
    const at = pulse.beat * 4;
    let delay = 0;
    if (!s.down) {
      // The first touch answers at once; from then on the beat leads.
      s.down = true;
      s.slot = Math.round(at);
      if (now - s.at < SHORTEST * 1.4) return null;
    } else {
      const next = Math.floor(at) + 1;
      const wait = (next - at) * quarter;
      if (s.slot > next + 8) s.slot = -1; // the music began again
      if (next <= s.slot || wait > Math.max(0.03, this.step * 1.15)) return null;
      s.slot = next;
      const step = stepFor(h.y);
      const every = voice === 'percussion' ? 1 : instruments[voice].every;
      const stride = strideFor(h.pace);
      if (!stride) return null;
      // A clear step up or down may come a little earlier than the pace alone would let it.
      const wish = Math.max(every, Math.abs(step - s.step) >= 2 ? Math.min(stride, 2) : stride);
      if (next % wish !== 0 || now + wait - s.at < SHORTEST) return null;
      // A fast hand leaves a note out now and then: a melody breathes, a machine doesn't.
      if (wish === 1 && next % 4 !== 0 && this.random() < 0.18) return null;
      delay = wait;
    }
    const note = this.compose({ ...h, voice }, s, now, pulse, delay);
    if (!note || !this.voices.take(now + delay, note.seconds)) return null;
    s.at = now + delay;
    s.played++;
    return note;
  }

  private compose(
    h: HandSound & { readonly voice: Exclude<BrushVoice, 'none'> },
    s: HandState,
    now: number,
    pulse: Pulse,
    delay: number,
  ): PlayedNote | null {
    const wish = 0.32 + 0.6 * Math.min(1, h.pace / 9);
    s.level += (wish - s.level) * 0.3;
    const strong = Math.round(pulse.beat * 4) % 4 === 0 ? 1.08 : 0.94;
    const crowd = 1 / (1 + 0.07 * this.voices.sounding(now));
    const volume = s.level * strong * crowd * (0.94 + 0.12 * this.random());
    const pan = Math.max(-0.75, Math.min(0.75, h.x * 0.75));
    const step = stepFor(h.y);
    if (h.voice === 'percussion') {
      const drum = drums[Math.min(3, Math.floor((step / (STEPS + 1)) * 4))]!;
      s.step = step;
      return {
        sound: drum.sound,
        rate: 0.985 + 0.03 * this.random(),
        volume: volume * drum.gain,
        pan,
        delay,
        seconds: drum.seconds,
      };
    }
    const instrument = instruments[h.voice];
    const same = step === s.step;
    s.step = step;
    let up = step + (same ? wander[s.played % wander.length]! : 0);
    // Together the left hand keeps below the right, and in harmony with it.
    const other = this.hands[h.side === 'left' ? 'right' : 'left'];
    const together = now - other.at < 2 && other.played > 0;
    const octave = instrument.octave + (h.side === 'left' && together ? 0 : 1);
    up += octave * this.scale.length;
    if (together) up = harmony(this.scale, up, other.note);
    s.note = noteAt(this.scale, up);
    const { sound, rate } = pitched(instrument, s.note + this.shift);
    // High notes carry further: a little softer.
    const high = 1 - 0.3 * Math.max(0, Math.min(1, (s.note - 74) / 28));
    return {
      sound,
      rate,
      volume: volume * instrument.gain * high,
      pan,
      delay,
      seconds: instrument.seconds / Math.sqrt(rate),
    };
  }
}
