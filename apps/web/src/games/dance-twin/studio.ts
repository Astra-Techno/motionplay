/**
 * The studio on the screen: free dancing with the twin, a song of your own, and a clip to keep.
 * What the buttons do is set by the game; what is kept between visits is only the length, never a
 * song, a picture or a clip.
 */
import { reactive } from 'vue';
import type { Clip } from '@mp/game-kit';

export type StudioStep =
  'off' | 'setup' | 'consent' | 'count' | 'record' | 'making' | 'review' | 'failed';
export const lengths = [15, 30, 60] as const;
export type Length = (typeof lengths)[number];

export const studio = reactive({
  step: 'off' as StudioStep,
  seconds: 30 as Length,
  /** The camera's picture behind the twin. */
  camera: false,
  canRecord: false,
  hasCamera: false,
  /** Somebody's own song, by its file name; '' plays ours. */
  song: '',
  loading: false,
  playing: false,
  note: '',
  /** 5, 4, 3 before the clip begins. */
  count: 0,
  /** Seconds left of the clip. */
  left: 0,
  /** The finished clip, for the preview. */
  url: '',
  saving: false,
  saved: '',
  /** Nobody is there: seconds until the clip is deleted, once that is near. */
  goesIn: null as number | null,
});
export type StudioView = typeof studio;

export const problems = {
  too_big: 'This file is too big. Choose one below 80 MB.',
  too_long: 'This song is longer than 12 minutes.',
  no_sound: 'This device cannot read the sound of this file. An MP3 works best.',
} as const;

/** Set by the game. */
export const act = {
  open: () => {},
  close: () => {},
  pickSong: (() => {}) as (file: File) => void,
  ourSong: () => {},
  listen: () => {},
  showCamera: (() => {}) as (on: boolean) => void,
  /** Everybody has said yes: the countdown begins. */
  begin: () => {},
  stop: () => {},
  save: () => {},
  again: () => {},
};
export const idle = { ...act };

/** Time to step back from the screen, or only to get ready (s). */
export const countFrom = (camera: boolean): number => (camera ? 5 : 3);

/**
 * Counts down and then runs until the clip is long enough. Pure; says what happens now.
 */
export class Take {
  private time = 0;
  private started = false;
  constructor(
    private readonly count: number,
    private readonly seconds: number,
  ) {}
  advance(dt: number): { count: number; left: number; event: 'start' | 'tick' | 'end' | null } {
    const before = this.time;
    this.time += dt;
    const count = Math.max(0, Math.ceil(this.count - this.time));
    const left = Math.max(0, Math.min(this.seconds, this.seconds - (this.time - this.count)));
    let event: 'start' | 'tick' | 'end' | null = null;
    if (!this.started && this.time >= this.count) {
      this.started = true;
      event = 'start';
    } else if (this.started && left === 0) event = 'end';
    else if (count > 0 && count !== Math.max(0, Math.ceil(this.count - before))) event = 'tick';
    return { count, left, event };
  }
}

/** Nobody in the picture and no key for this long: the clip goes, and the studio closes (s). */
export const forgetAfter = 60;
/** The screen counts the last seconds of it. */
const warnFor = 30;

/** Nobody's face may stay on the screen for the next person to see, or to save. Pure. */
export class Alone {
  private time = 0;
  /** Seconds left while that is worth saying, else null. 0: it goes now. */
  advance(dt: number, here: boolean): number | null {
    this.time = here ? 0 : this.time + dt;
    const left = Math.max(0, Math.ceil(forgetAfter - this.time));
    return left <= warnFor ? left : null;
  }
  reset(): void {
    this.time = 0;
  }
}

/** The clip on the screen, and its address in this page, which must be given back. */
export class Shelf {
  clip: Clip | null = null;
  constructor(
    private readonly make = (b: Blob) => URL.createObjectURL(b),
    private readonly forget = (url: string) => URL.revokeObjectURL(url),
  ) {}
  put(clip: Clip): void {
    this.clear();
    this.clip = clip;
    studio.url = this.make(clip.blob);
  }
  clear(): void {
    if (studio.url) this.forget(studio.url);
    studio.url = studio.saved = '';
    studio.saving = false;
    studio.goesIn = null;
    this.clip = null;
  }
}
