/**
 * The challenges of a day and of a week. Every device makes them itself from the date, without the
 * internet: the same date, games and wishes give the same ones. What was not done is simply gone:
 * no rows of days, no countdown, nothing to lose. Pure.
 */
import { spanKey, type Span } from './days';
import type { Challenge, GoalGame, Need, Wishes, Words } from './types';

/** One that belongs to no game: other games than the last one. */
export const THREE_GAMES = {
  id: 'three-games',
  text: { en: 'Play three different games', ta: 'மூன்று வெவ்வேறு விளையாட்டுகளை விளையாடுங்கள்' },
  need: { stat: 'games', n: 3 },
} as const satisfies { id: string; text: Words; need: Need };

export interface Offer {
  /** `game:id`, or the id alone for one of the kit. */
  readonly key: string;
  /** Empty for one of the kit. */
  readonly game: string;
  readonly text: Words;
  readonly need: Need;
}

export const MOST: Readonly<Record<Span, number>> = { day: 3, week: 2 };
/** All of a day together, in guessed minutes. */
export const DAY_MINUTES = 10;

/** The same words give the same number on every device (FNV-1a). */
export function seeded(words: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) {
    h ^= words.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Words that differ only in their last letter must not stay neighbours.
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

const WISHES = ['noJump', 'noSquat', 'seated', 'slower'] as const;
function fits(game: GoalGame, c: Challenge, wishes: Wishes): boolean {
  if (WISHES.some((w) => wishes[w] && (!game.suits?.includes(w) || c.not?.includes(w))))
    return false;
  const { levels } = c.need;
  // Somebody who chose a level is asked for nothing above or beside it.
  return (
    !levels || (wishes.level === null ? levels.includes('easy') : levels.includes(wishes.level))
  );
}

export function challengesOf(
  span: Span,
  ms: number,
  games: readonly GoalGame[],
  wishes: Wishes,
): readonly Offer[] {
  const key = spanKey(span, ms);
  const all = games
    .flatMap((game) =>
      (game.goals?.challenges ?? [])
        .filter((c) => c.span === span && fits(game, c, wishes))
        .map((c) => ({ c, game: game.id, at: seeded(`${key}|${game.id}|${c.id}`) })),
    )
    // Order by the seed alone: one game more or less changes only its own place.
    .sort((a, b) => a.at - b.at || (a.game + a.c.id < b.game + b.c.id ? -1 : 1));
  const taken: Offer[] = [];
  let minutes = 0;
  const kit = span === 'week' && games.length >= THREE_GAMES.need.n;
  for (const { c, game } of all) {
    if (taken.length + +kit >= MOST[span]) break;
    if (taken.some((t) => t.game === game)) continue;
    if (span === 'day' && minutes + c.minutes > DAY_MINUTES) continue;
    minutes += c.minutes;
    taken.push({ key: `${game}:${c.id}`, game, text: c.text, need: c.need });
  }
  if (kit)
    taken.push({ key: THREE_GAMES.id, game: '', text: THREE_GAMES.text, need: THREE_GAMES.need });
  return taken;
}
