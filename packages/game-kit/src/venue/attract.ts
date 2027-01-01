/**
 * What the big screen shows while nobody plays: the game's own show, and between it, one after the
 * other, the studio with its packages, the best scores, how it is played, and how to play safely.
 * Pure: time comes in as durations.
 */
export type Slide = 'game' | 'studio' | 'best' | 'how' | 'safe' | 'today';

const SHOWN: readonly (readonly [Slide, number])[] = [
  ['game', 14],
  ['studio', 9],
  ['game', 8],
  ['best', 9],
  ['how', 9],
  ['game', 8],
  ['safe', 9],
];
/** One whole turn: a game stays at least this long. */
export const SHOW_SECONDS = SHOWN.reduce((sum, [, s]) => sum + s, 0);

/** The part of the game's own show that the day's challenge takes, where the studio wants it. */
const TODAY_AT = 2;

/** The slide after this many seconds; what has nothing to say gives its time to the game's show. */
export function slideAt(seconds: number, without: readonly Slide[] = [], today = false): Slide {
  let t = Math.max(0, seconds) % SHOW_SECONDS;
  for (const [i, [slide, length]] of SHOWN.entries()) {
    if (t < length) {
      if (today && i === TODAY_AT) return 'today';
      return without.includes(slide) ? 'game' : slide;
    }
    t -= length;
  }
  return 'game';
}

export interface TimeSign {
  readonly text: string;
  /** How much it stands out: it changes twice, and never flashes. */
  readonly level: 'calm' | 'two' | 'one' | 'over';
}
/** Whole minutes while there is plenty, then minutes and seconds. */
export function timeSign(seconds: number, minutes: (n: number) => string): TimeSign {
  if (seconds <= 0) return { text: '0:00', level: 'over' };
  if (seconds > 120) return { text: minutes(Math.ceil(seconds / 60)), level: 'calm' };
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return { text, level: seconds > 60 ? 'two' : 'one' };
}
