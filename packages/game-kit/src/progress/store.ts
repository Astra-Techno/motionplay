/**
 * The books of this device's players, kept in its own storage and nowhere else. In a hall or a
 * studio nothing is kept: the part that listens (`live.ts`) does not write then.
 */
import '../zodConfig';
import { z } from 'zod';
import { exhibition } from '../exhibition/store';
import { createStore, defaultStore, type Store } from '../store/local';
import { emptyBook, hasGameExtra, hasKitExtra, type Book } from './book';
import { KIT_EXTRAS } from './extras';
import { playerNow } from './who';

export const GOALS_KEY = 'motionplay.goals.v1';
export const SWITCH_KEY = 'motionplay.goalsOn.v1';
/** More players than a family has; the ones who played last stay. */
const MOST_PLAYERS = 24;

const numbers = z.record(z.string(), z.number());
const docSchema = z
  .object({
    best: numbers.optional().catch(undefined),
    count: z.record(z.string(), numbers).optional().catch(undefined),
    set: z.record(z.string(), z.array(z.string())).optional().catch(undefined),
  })
  .transform(({ best, count, set }) => ({
    ...(best ? { best } : {}),
    ...(count ? { count } : {}),
    ...(set ? { set } : {}),
  }));
const spanSchema = z.object({
  key: z.string(),
  got: numbers.catch({}),
  done: z.array(z.string()).catch([]),
  games: z.array(z.string()).catch([]),
});
const bookSchema = z.object({
  docs: z.record(z.string(), docSchema).catch({}),
  marks: z.record(z.string(), z.record(z.string(), z.string())).catch({}),
  spans: z.array(spanSchema).catch([]),
  menu: z.string().catch(''),
  frame: z.string().catch(''),
});
const schema = z.object({
  players: z
    .record(
      z.string(),
      bookSchema.catch(() => ({ ...emptyBook, docs: {}, marks: {}, spans: [] })),
    )
    .catch({}),
});
type Kept = z.infer<typeof schema>;
const switchSchema = z.object({ on: z.boolean().catch(true) });

/** For a test, or for the one shared below. */
export function createGoalStore(store: Store | null = defaultStore()) {
  const kept = createStore<Kept>(
    GOALS_KEY,
    schema as unknown as z.ZodType<Kept>,
    { players: {} },
    store,
  );
  const without = (player: string) =>
    Object.entries(kept.state.players).filter(([id]) => id !== player);
  return {
    reload: kept.reload,
    of: (player: string): Book => (kept.state.players[player] as Book | undefined) ?? emptyBook,
    /** False when it could not be remembered; it counts until the page is closed. */
    put(player: string, book: Book): boolean {
      const rest = without(player).slice(0, MOST_PLAYERS - 1);
      // The newest stands first.
      return kept.set({
        players: Object.fromEntries([[player, book as Kept['players'][string]], ...rest]),
      });
    },
    /** One player, or everybody. */
    forget(player?: string): void {
      kept.set({ players: player === undefined ? {} : Object.fromEntries(without(player)) });
    },
  };
}

const shared = createGoalStore();
const onOff = createStore(SWITCH_KEY, switchSchema, { on: true });
if (typeof addEventListener === 'function')
  addEventListener('storage', (e) => {
    if (e.key === GOALS_KEY) shared.reload();
    if (e.key === SWITCH_KEY) onOff.reload();
  });

/** Reactive. */
export const bookOf = (player: string = playerNow.value): Book => shared.of(player);
export const putBook = shared.put;
/** The goals of one player, or of everybody, are deleted. The games' own records are not touched. */
export const forgetGoals = shared.forget;

/** Off: nothing is counted and nothing shown. What was reached stays until somebody deletes it. */
export const goalsOn = (): boolean => onOff.state.on;
export const switchGoals = (on: boolean): void => void onOff.set({ on });

/** An extra that is not there, or not earned by this player, is the plain look. */
export function wornOf(kind: 'menu' | 'frame', player: string = playerNow.value): string {
  const id = bookOf(player)[kind];
  return id && hasKitExtra(bookOf(player), id) ? id : '';
}
export function wear(kind: 'menu' | 'frame', id: string): void {
  putBook(playerNow.value, { ...bookOf(), [kind]: id });
}

/** For a game: whether the player has earned this extra of it. Never in a hall: nobody has there. */
export const hasExtra = (game: string, extra: { readonly after: string }): boolean =>
  !exhibition.on && hasGameExtra(bookOf(), game, extra);

/** The colour of what is worn, or null for the plain look. Reactive; plain in a hall. */
export const wornColour = (kind: 'menu' | 'frame', player?: string): string | null =>
  (!exhibition.on && KIT_EXTRAS.find((x) => x.id === wornOf(kind, player))?.colour) || null;
