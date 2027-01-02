/**
 * Listens to the rounds of every game and keeps the player's book. The goals of the games come when
 * they are needed first. At home only: in a hall or a studio nothing of a visitor is written.
 */
import { shallowRef } from 'vue';
import { trackingSettings } from '../calibration/settings';
import { exhibition } from '../exhibition/store';
import { onRoundReport, type RoundReport } from '../game/report';
import type { GameEntry } from '../game/types';
import { playStyle } from '../player/style';
import { bestName, withRound, type News } from './book';
import { challengesOf, type Offer } from './challenges';
import type { Span } from './days';
import { bookOf, goalsOn, putBook } from './store';
import type { GameGoals, GoalGame, Wishes } from './types';
import { GUEST, playerNow } from './who';

type Entry = Pick<GameEntry, 'id' | 'title' | 'suits' | 'goals'>;
/** What has come already; null for a game that has none. */
const here = new Map<string, GameGoals | null>();
const coming = new Map<string, Promise<void>>();
function fetchOne(g: Entry): Promise<void> {
  let p = coming.get(g.id);
  if (!p) {
    p = (g.goals?.() ?? Promise.resolve(null)).then(
      (goals) => void here.set(g.id, goals),
      (error: unknown) => {
        // The game works without them; whoever needs them next asks again.
        console.error(`[goals] ${g.id}`, error);
        coming.delete(g.id);
      },
    );
    coming.set(g.id, p);
  }
  return p;
}
const asGoalGames = (games: readonly Entry[]): readonly GoalGame[] =>
  games.map((g) => ({
    id: g.id,
    title: g.title,
    ...(g.suits ? { suits: g.suits } : {}),
    goals: here.get(g.id) ?? null,
  }));
/** The goals of these games; called while a game opens, so that they are there before its round ends. */
export async function loadGoals(games: readonly Entry[]): Promise<readonly GoalGame[]> {
  await Promise.all(games.map(fetchOne));
  return asGoalGames(games);
}

/** What the player's body should not have to do, from the style and from the camera's settings. */
export const wishesNow = (): Wishes => ({
  level: playStyle.level,
  noJump: playStyle.noJump,
  noSquat: playStyle.noSquat,
  seated: playStyle.seated || trackingSettings.posture === 'seated',
  slower: playStyle.slower,
});

export const offersNow = (
  games: readonly GoalGame[],
  ms: number,
  wishes: Wishes = wishesNow(),
): Readonly<Record<Span, readonly Offer[]>> => ({
  day: challengesOf('day', ms, games, wishes),
  week: challengesOf('week', ms, games, wishes),
});

/** Goals are counted and shown: switched on, and nobody's visitor is playing. */
export const goalsHere = (): boolean => goalsOn() && !exhibition.on;

export interface RoundNews {
  readonly game: string;
  readonly news: readonly News[];
}
/** What the last round brought; null while the next one runs. */
export const roundNews = shallowRef<RoundNews | null>(null);

function olderBest(goals: GameGoals | null, r: RoundReport): number {
  const key = goals?.best?.older?.[bestName(goals, r)];
  // What was on the device before there were players belongs to the guest.
  if (!key || playerNow.value !== GUEST) return 0;
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

/** Starts to listen; returns a function that stops it. Once for the app. */
export function watchRounds(games: readonly Entry[], now: () => number = Date.now): () => void {
  function note(report: RoundReport, player: string, ms: number): void {
    const all = asGoalGames(games);
    const goals = here.get(report.game) ?? null;
    const { book, news } = withRound(bookOf(player), {
      report,
      goals,
      ms,
      offers: offersNow(all, ms),
      older: olderBest(goals, report),
    });
    putBook(player, book);
    roundNews.value = { game: report.game, news };
  }
  return onRoundReport((report) => {
    roundNews.value = null;
    if (!goalsHere() || report.ended === 'left') return;
    const player = playerNow.value;
    const ms = now();
    // At once if possible: the game saves its own new best right after its report.
    if (games.every((g) => here.has(g.id))) note(report, player, ms);
    else void loadGoals(games).then(() => note(report, player, ms));
  });
}
