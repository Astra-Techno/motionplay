/** Turns ages, guests and hours into an order of games that everybody gets a turn in. Pure. */
import { gameIds, games, type GameFacts, type GameId, type PlaceId } from '../games';

export interface EventWish {
  readonly place: PlaceId;
  readonly youngest: number;
  readonly oldest: number;
  readonly guests: number;
  readonly hours: number;
}
export interface PlanPart {
  readonly game: GameId;
  /** Minutes from the start. */
  readonly from: number;
  readonly minutes: number;
  /** Turns that fit in. */
  readonly turns: number;
}
export interface Plan {
  readonly parts: readonly PlanPart[];
  /** Turns each guest gets, about; below 1 not everybody plays. */
  readonly each: number;
  /** Not everybody gets a turn: this many hours would do. */
  readonly needHours: number | null;
}
export const limits = { age: [3, 80], guests: [2, 200], hours: [1, 6] } as const;

type Group = keyof GameFacts['fits'];
const groupOf = (age: number): Group =>
  age < 6 ? 'little' : age < 13 ? 'kids' : age < 18 ? 'teens' : 'adults';
const edges = [3, 6, 13, 18, 81] as const;

/** How well a game suits the guests: every age group that is there counts. */
export function fitOf(game: GameId, youngest: number, oldest: number): number {
  let sum = 0;
  let groups = 0;
  for (let i = 0; i + 1 < edges.length; i++) {
    const [from, to] = [edges[i]!, edges[i + 1]!];
    if (oldest < from || youngest >= to) continue;
    // A group that is only touched counts less than one that most guests are in.
    const share = (Math.min(oldest + 1, to) - Math.max(youngest, from)) / (oldest + 1 - youngest);
    sum += games[game].fits[groupOf(from)] * share;
    groups += share;
  }
  return groups ? sum / groups : 0;
}

export function planEvent(wish: EventWish): Plan {
  const youngest = Math.min(wish.youngest, wish.oldest);
  const oldest = Math.max(wish.youngest, wish.oldest);
  const minutes = Math.round(wish.hours * 60);
  // A new game about every half hour keeps the ones who wait curious.
  const many = Math.min(5, Math.max(2, Math.round(minutes / 35)));
  const bonus = (g: GameId) => (wish.place === 'school' && g === 'brain-jump' ? 1.5 : 0);
  const best = gameIds
    .map((game, i) => ({ game, i, fit: fitOf(game, youngest, oldest) + bonus(game) }))
    .filter((g) => g.fit >= 0.8)
    .sort((a, b) => b.fit - a.fit || a.i - b.i)
    .slice(0, many)
    .map((g) => g.game);
  // Everybody can join in the dance: it opens the event. The best game ends it.
  const order = [...best];
  const dance = order.indexOf('dance-twin');
  if (dance > 0) order.unshift(...order.splice(dance, 1));
  if (order.length > 2) order.push(...order.splice(order.indexOf(order[1]!), 1));

  const parts: PlanPart[] = [];
  let from = 0;
  order.forEach((game, i) => {
    const left = minutes - from;
    const long = i === order.length - 1 ? left : Math.round(minutes / order.length / 5) * 5;
    parts.push({ game, from, minutes: long, turns: Math.floor(long / games[game].turn) });
    from += long;
  });
  const turns = parts.reduce((n, p) => n + p.turns, 0);
  const each = turns / Math.max(1, wish.guests);
  const need = Math.ceil((wish.guests / (turns / wish.hours)) * 2) / 2;
  return { parts, each, needHours: each < 1 ? need : null };
}
