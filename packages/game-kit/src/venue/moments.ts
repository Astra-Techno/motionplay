/**
 * What the player of this session did best, for the thank-you at its end: one line for every game.
 * Kept on this device until the next session begins, so that a reload forgets nothing. No alias and
 * nothing else about a person.
 */
import '../zodConfig';
import { z } from 'zod';
import type { RoundReport } from '../game/report';
import { defaultStore, readStored, repaired, writeStored, type Store } from '../store/storage';
import { countsForBoard, type BoardPlaces } from './boards';

export const MOMENTS_KEY = 'motionplay.studioMoments.v1';
const MOST = 12;

const place = z.number().int().min(1).nullable().catch(null);
const momentSchema = z.object({
  game: z.string().max(40),
  /** 0: played, but nothing was counted. */
  score: z.number().catch(0),
  /** The best place any of its rounds had, today and this week. */
  day: place,
  week: place,
});
const schema = z.object({
  session: z.string().max(80).catch(''),
  moments: z.array(momentSchema).max(MOST).catch([]),
});
export type Moment = z.infer<typeof momentSchema>;
type Kept = z.infer<typeof schema>;

const load = (store: Store | null): Kept =>
  repaired(schema, readStored(MOMENTS_KEY, store) ?? {}, { session: '', moments: [] });

const better = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : Math.min(a, b);

/** In the order the games were first played. */
export const momentsOf = (
  session: string,
  store: Store | null = defaultStore(),
): readonly Moment[] => {
  const kept = load(store);
  return kept.session === session ? kept.moments : [];
};

/** A round of this session. Practice and broken-off rounds only say that the game was played. */
export function noteMoment(
  session: string,
  round: Pick<RoundReport, 'game' | 'score' | 'ended'>,
  places: BoardPlaces,
  store: Store | null = defaultStore(),
): readonly Moment[] {
  const before = momentsOf(session, store);
  const was = before.find((m) => m.game === round.game);
  const now: Moment = {
    game: round.game,
    score: Math.max(was?.score ?? 0, countsForBoard(round) ? round.score : 0),
    day: better(was?.day ?? null, places.day),
    week: better(was?.week ?? null, places.week),
  };
  const moments = was ? before.map((m) => (m === was ? now : m)) : [...before, now].slice(0, MOST);
  writeStored(MOMENTS_KEY, { session, moments }, store);
  return moments;
}

export function forgetMoments(store: Store | null = defaultStore()): void {
  writeStored(MOMENTS_KEY, { session: '', moments: [] }, store);
}
