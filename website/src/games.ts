/**
 * What the planner and the results page know about the games. Ring Rivals, Motion Warriors and Paint Your World are
 * left out on purpose: nobody has timed a turn of them with real players yet, so a length or an age that fits would be
 * a guess. The planner says so.
 */
import type { ExperienceId } from './experiences';
import type { SolutionId } from './nav';

export const gameIds = [
  'skybound',
  'cricket',
  'wall-volley',
  'dance-twin',
  'brain-jump',
] as const satisfies readonly ExperienceId[];
export type GameId = (typeof gameIds)[number];

export interface GameFacts {
  /** Minutes one turn takes, with the change to the next player. */
  readonly turn: number;
  /** How well it fits each age group (0 to 3). */
  readonly fits: Readonly<Record<'little' | 'kids' | 'teens' | 'adults', number>>;
}
export const games: Readonly<Record<GameId, GameFacts>> = {
  skybound: { turn: 2, fits: { little: 1, kids: 3, teens: 3, adults: 2 } },
  cricket: { turn: 2.5, fits: { little: 0, kids: 2, teens: 3, adults: 3 } },
  'wall-volley': { turn: 3, fits: { little: 1, kids: 3, teens: 2, adults: 2 } },
  'dance-twin': { turn: 1.5, fits: { little: 3, kids: 2, teens: 2, adults: 2 } },
  'brain-jump': { turn: 3, fits: { little: 3, kids: 2, teens: 0, adults: 0 } },
};

/** Kinds of event in the planner, and what the enquiry is then about. */
export const placeIds = ['corporate', 'exhibition', 'celebration', 'school'] as const;
export type PlaceId = (typeof placeIds)[number];
export const solutionOf: Readonly<Record<PlaceId, SolutionId>> = {
  corporate: 'corporate',
  exhibition: 'malls',
  celebration: 'events',
  school: 'schools',
};
