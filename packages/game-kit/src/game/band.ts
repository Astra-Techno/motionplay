/**
 * Music from single beats: a song says which sound plays on which step, and the band plays it in
 * time. Unlike a recording, instruments can join and leave while it runs, and the game knows where
 * the beat is. The planning is pure; `createBand` only hands the notes to the browser's audio.
 */
export interface Note {
  /** Step within the song, from 0. */
  readonly step: number;
  /** 1 = as recorded; 2 is an octave higher. */
  readonly rate?: number;
  readonly volume?: number;
  readonly pan?: number;
}
export interface Part {
  /** A sound added with `loadSounds`. */
  readonly sound: string;
  readonly notes: readonly Note[];
  /** Plays only while the band's energy is at least this (0 to 1, default 0: always). */
  readonly from?: number;
}
export interface Song {
  /** Beats a minute. */
  readonly bpm: number;
  /** Steps in one beat: 4 for sixteenths, 3 for a swinging six-eight. */
  readonly stepsPerBeat: number;
  /** Length in steps; then it starts again. */
  readonly steps: number;
  readonly parts: readonly Part[];
}

export interface Band {
  /**
   * Starts a song from its first step; null stops the music. The same song goes on playing. What
   * played before is gone at once, or fades over so many seconds.
   */
  play(song: Song | null, fadeSeconds?: number): void;
  /** How many of the song's parts play along, 0 to 1. Heard from the next beat. */
  energy: number;
  /** Beats since the song began, with fractions; null while nothing plays. */
  readonly beat: number | null;
}

/** A note to start at this time (seconds, on the audio clock). */
export interface PlannedNote {
  readonly sound: string;
  readonly at: number;
  readonly rate: number;
  readonly volume: number;
  readonly pan: number;
}

/** Works out which notes are due. Pure: the clock comes from the caller. */
export class Conductor {
  private next = 0;
  private readonly byStep: { part: Part; note: Note }[][];
  readonly stepSeconds: number;
  /** The energy each beat plays with is fixed when the beat begins. */
  private level: number | null = null;

  constructor(
    readonly song: Song,
    readonly startedAt: number,
  ) {
    this.stepSeconds = 60 / song.bpm / song.stepsPerBeat;
    this.byStep = Array.from({ length: song.steps }, () => []);
    for (const part of song.parts)
      for (const note of part.notes) this.byStep[note.step % song.steps]!.push({ part, note });
  }

  /** Everything that starts before `until`. Steps missed while the page slept are dropped. */
  due(now: number, until: number, energy: number): PlannedNote[] {
    const out: PlannedNote[] = [];
    const first = Math.ceil((now - this.startedAt) / this.stepSeconds - 1e-6);
    if (first > this.next) {
      this.next = first;
      this.level = null;
    }
    for (;;) {
      const at = this.startedAt + this.next * this.stepSeconds;
      if (at >= until) return out;
      if (this.next % this.song.stepsPerBeat === 0 || this.level === null) this.level = energy;
      const level = this.level ?? 0;
      for (const { part, note } of this.byStep[this.next % this.song.steps]!)
        if ((part.from ?? 0) <= level + 1e-6)
          out.push({
            sound: part.sound,
            at,
            rate: note.rate ?? 1,
            volume: note.volume ?? 1,
            pan: note.pan ?? 0,
          });
      this.next++;
    }
  }

  beatAt(now: number): number {
    return Math.max(0, (now - this.startedAt) / this.stepSeconds / this.song.stepsPerBeat);
  }
}

/** Notes are handed over this long before they sound, so a slow frame is not heard. */
const aheadSeconds = 0.35;
const everyMs = 90;

export interface BandOutput {
  /** The audio clock; null while there is no sound (nothing allowed or no device). */
  now(): number | null;
  start(note: PlannedNote): void;
  /** Silences what was handed over, at once or over so many seconds. */
  cut(fadeSeconds?: number): void;
}

export function createBand(output: BandOutput): Band & { dispose(): void } {
  let song: Song | null = null;
  let conductor: Conductor | null = null;
  let energy = 0;
  // Without sound the beat still runs, so lights and dancers keep time.
  let silentSince = 0;
  const wall = () => performance.now() / 1000;

  function tick(): void {
    if (!song) return;
    const now = output.now();
    if (now === null) {
      conductor = null;
      return;
    }
    // A moment's notice, so the first note is not late.
    conductor ??= new Conductor(song, now + 0.06);
    for (const note of conductor.due(now, now + aheadSeconds, energy)) output.start(note);
  }
  const timer = setInterval(tick, everyMs);

  return {
    play(next, fadeSeconds) {
      if (next === song) return;
      output.cut(fadeSeconds);
      song = next;
      conductor = null;
      silentSince = wall();
      tick();
    },
    get energy() {
      return energy;
    },
    set energy(value) {
      energy = Math.max(0, Math.min(1, value));
    },
    get beat() {
      if (!song) return null;
      const now = output.now();
      if (conductor && now !== null) return conductor.beatAt(now);
      return ((wall() - silentSince) * song.bpm) / 60;
    },
    dispose() {
      clearInterval(timer);
      song = null;
      output.cut();
    },
  };
}
