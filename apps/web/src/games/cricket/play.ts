/**
 * Ways to play beside the Six Ball Challenge: practice, a chase, and a small cup against made-up
 * teams; and help with the bat. Pure, but for what the start screen shows; nothing of it is kept.
 */
import { reactive } from 'vue';
import type { PlayLevel, PlayStyle } from '@mp/game-kit';
import type { Pace } from './over';

export const ways = ['six', 'practice', 'chase', 'cup'] as const;
export type Way = (typeof ways)[number];

/** Made-up teams, so nobody's name or colours are used. */
export const rivals = [
  { en: 'Coconut Crew', ta: 'தேங்காய் அணி' },
  { en: 'Monsoon Mates', ta: 'மழை நண்பர்கள்' },
  { en: 'Temple Town Tigers', ta: 'கோயில் நகரப் புலிகள்' },
] as const;
export const matches = rivals.length;

export interface Cup {
  /** The match that is on, or comes next: 0, 1, 2. */
  readonly match: number;
  /** What each team has made, one after the other harder. */
  readonly totals: readonly number[];
  readonly state: 'on' | 'won' | 'out';
}
/** Runs a made-up team has from its six balls: a fast ball is harder to hit, so it asks for less. */
const first: Readonly<Record<Pace, readonly [number, number]>> = {
  slow: [8, 12],
  medium: [7, 11],
  fast: [6, 10],
};
/** Every match asks for this much more. */
const step = 5;
const between = ([a, b]: readonly [number, number], random: () => number): number =>
  a + Math.min(b - a, Math.floor(random() * (b - a + 1)));

export const newCup = (pace: Pace, random: () => number): Cup => ({
  match: 0,
  totals: rivals.map((_, i) => between(first[pace], random) + step * i),
  state: 'on',
});
/** To beat in a chase: between the first and the second match of a cup. */
export const chaseTarget = (pace: Pace, random: () => number): number =>
  between(first[pace], random) + Math.floor(random() * (step + 1));

/** The match is over. Level runs are not enough: the other team was first. */
export function afterMatch(cup: Cup, runs: number): Cup {
  if (cup.state !== 'on') return cup;
  if (runs <= cup.totals[cup.match]!) return { ...cup, state: 'out' };
  const match = cup.match + 1;
  return match === matches ? { ...cup, state: 'won' } : { ...cup, match };
}

export const play = reactive({
  way: 'six' as Way,
  /** More time and more power for every ball that is touched. */
  assist: false,
  /** The ball gets faster and slower with the player. */
  follows: false,
  cup: null as Cup | null,
});
const paceOfLevel: Readonly<Record<PlayLevel, Pace>> = {
  easy: 'slow',
  normal: 'medium',
  advanced: 'fast',
  adaptive: 'slow',
};
type Wishes = Pick<PlayStyle, 'level' | 'slower' | 'longerWindows' | 'biggerTargets'>;
/** Everything from the start; the ball the player's style asks for, or null to leave it. */
export function freshPlay(style: Wishes): Pace | null {
  Object.assign(play, {
    way: 'six',
    assist: style.longerWindows || style.biggerTargets,
    follows: style.level === 'adaptive',
    cup: null,
  });
  return style.slower ? 'slow' : style.level && paceOfLevel[style.level];
}
export const levelOf = (pace: Pace, follows: boolean): PlayLevel =>
  follows ? 'adaptive' : pace === 'slow' ? 'easy' : pace === 'medium' ? 'normal' : 'advanced';
/** Which of today's lists a round is on. Help with the bat makes it another game. */
export const listOf = (pace: Pace, follows: boolean, assist: boolean): string =>
  (follows ? 'follows' : pace) + (assist ? '+help' : '');
export const lists: readonly string[] = [false, true].flatMap((assist) =>
  (['slow', 'medium', 'fast'] as const)
    .map((p) => listOf(p, false, assist))
    .concat(listOf('slow', true, assist)),
);

const order: readonly Pace[] = ['slow', 'medium', 'fast'];
/** The next ball for somebody whose ball follows them: two good ones faster, a miss slower. */
export function nextPace(pace: Pace, last: readonly { readonly runs: number }[]): Pace {
  const at = order.indexOf(pace);
  const [b, a] = [last.at(-1), last.at(-2)];
  if (b && b.runs === 0) return order[Math.max(0, at - 1)]!;
  if (a && b && a.runs >= 4 && b.runs >= 4) return order[Math.min(order.length - 1, at + 1)]!;
  return pace;
}
