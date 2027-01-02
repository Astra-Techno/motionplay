/**
 * What a studio wants to know of a day or a month, worked out from the desk's state: money by the
 * way it came, by package and by station; sessions, games, interruptions, and how well the device
 * kept up. Nothing about a person: a visit is only known again by a code the player asked for. Pure.
 */
import { dayOf } from '../exhibition/tally';
import type { DeskState, EndReason, PayMethod } from './types';

export const METHODS: readonly PayMethod[] = ['cash', 'upi', 'card', 'other'];

export interface Takings {
  readonly byMethod: Readonly<Record<PayMethod, number>>;
  /** What came in, what went back, and what is left. */
  readonly inPaise: number;
  readonly backPaise: number;
  readonly netPaise: number;
  /** Asked for in this time and not seen yet. */
  readonly waitingPaise: number;
  readonly waiting: number;
  readonly discountPaise: number;
  readonly complimentary: number;
  readonly byPackage: readonly {
    readonly name: string;
    readonly sold: number;
    readonly paise: number;
  }[];
  readonly byStation: readonly { readonly station: string; readonly paise: number }[];
}
export interface GameLine {
  readonly game: string;
  readonly rounds: number;
  readonly minutes: number;
  readonly failures: number;
  /** Averages over the sessions this was measured in; null: never. */
  readonly fps: number | null;
  readonly readings: number | null;
  readonly latencyMs: number | null;
}
export interface StudioNumbers {
  readonly sessions: number;
  readonly demos: number;
  readonly playMinutes: number;
  /** Played time of a finished paid session, minutes; null without one. */
  readonly averageMinutes: number | null;
  /** Share of the finished paid sessions with an end whose time was used up, 0..1. */
  readonly completion: number | null;
  /** Share of the rounds that came to their own end, 0..1. */
  readonly roundsDone: number | null;
  readonly ends: Readonly<Partial<Record<EndReason, number>>>;
  readonly games: readonly GameLine[];
  readonly interruptions: Readonly<
    Record<'player_lost' | 'camera' | 'game_failed' | 'app_restarted', number>
  >;
  /** Sessions begun in each hour of the day, 0..23. */
  readonly hours: readonly number[];
  readonly visits: { readonly withCode: number; readonly again: number };
}

export interface Span {
  readonly from: number;
  /** Not included. */
  readonly to: number;
}
export const dayStart = (day: string): number => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).getTime();
};
export function daySpan(day: string): Span {
  const from = new Date(dayStart(day));
  return {
    from: from.getTime(),
    to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1).getTime(),
  };
}
export function monthSpan(at: number): Span {
  const d = new Date(at);
  return {
    from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(),
    to: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(),
  };
}

export function takings(state: DeskState, span: Span): Takings {
  const within = (at: number): boolean => at >= span.from && at < span.to;
  const byMethod: Record<PayMethod, number> = { cash: 0, upi: 0, card: 0, other: 0 };
  const byPackage = new Map<string, { sold: number; paise: number }>();
  const byStation = new Map<string, number>();
  let inPaise = 0;
  let backPaise = 0;
  for (const m of state.money) {
    if (!within(m.at)) continue;
    byMethod[m.method] += m.paise;
    byStation.set(m.station, (byStation.get(m.station) ?? 0) + m.paise);
    if (m.kind === 'in') inPaise += m.paise;
    if (m.kind === 'back') backPaise -= m.paise;
    if (m.kind === 'corrected') continue;
    const name = state.charges.get(m.chargeId)?.packageName ?? '';
    const p = byPackage.get(name) ?? { sold: 0, paise: 0 };
    byPackage.set(name, { sold: p.sold + (m.kind === 'in' ? 1 : 0), paise: p.paise + m.paise });
  }
  let waitingPaise = 0;
  let waiting = 0;
  let discountPaise = 0;
  let complimentary = 0;
  for (const c of state.charges.values()) {
    if (!within(c.at) || c.state === 'cancelled') continue;
    if (c.complimentary) complimentary++;
    else discountPaise += c.discountPaise;
    if (c.state !== 'waiting') continue;
    waiting++;
    waitingPaise += c.duePaise;
  }
  return {
    byMethod,
    inPaise,
    backPaise,
    netPaise: inPaise - backPaise,
    waitingPaise,
    waiting,
    discountPaise,
    complimentary,
    byPackage: [...byPackage]
      .map(([name, p]) => ({ name, ...p }))
      .sort((a, b) => b.paise - a.paise),
    byStation: [...byStation]
      .map(([station, paise]) => ({ station, paise }))
      .sort((a, b) => b.paise - a.paise),
  };
}

const mean = (values: readonly (number | null)[]): number | null => {
  const known = values.filter((v) => v !== null);
  return known.length
    ? Math.round((10 * known.reduce((a, b) => a + b, 0)) / known.length) / 10
    : null;
};

export function numbers(state: DeskState, span: Span): StudioNumbers {
  const within = (at: number): boolean => at >= span.from && at < span.to;
  const all = [...state.sessions.values()];
  const sessions = all.filter((s) => within(s.createdAt));
  const paid = sessions.filter((s) => !s.demo);
  const ended = paid.filter((s) => s.state === 'ended');
  const timed = ended.filter((s) => s.budgetMs !== null);
  const ends: Partial<Record<EndReason, number>> = {};
  for (const s of sessions) if (s.endReason) ends[s.endReason] = (ends[s.endReason] ?? 0) + 1;
  const hours = new Array<number>(24).fill(0);
  for (const s of sessions) hours[new Date(s.createdAt).getHours()]!++;

  const rounds = state.rounds.filter((r) => within(r.at) && r.ended !== 'practice');
  const performance = state.performance.filter((p) => within(p.at));
  const interruptions = { player_lost: 0, camera: 0, game_failed: 0, app_restarted: 0 };
  for (const i of state.interruptions) if (within(i.at)) interruptions[i.what]++;
  const games = [...new Set([...rounds, ...performance].map((r) => r.game))].map((game) => {
    const own = rounds.filter((r) => r.game === game);
    const measured = performance.filter((p) => p.game === game);
    return {
      game,
      rounds: own.length,
      minutes: Math.round(own.reduce((n, r) => n + r.seconds, 0) / 60),
      failures: own.filter((r) => r.ended === 'failed').length,
      fps: mean(measured.map((p) => p.renderFps)),
      readings: mean(measured.map((p) => p.readingsPerSecond)),
      latencyMs: mean(measured.map((p) => p.latencyMs)),
    };
  });

  // Only codes: a player who never asked for one is never recognised.
  const first = new Map(state.firstVisits ?? []);
  for (const s of all) {
    const [code, day] = [s.visitCode, dayOf(s.createdAt)];
    if (code && day < (first.get(code) ?? '9')) first.set(code, day);
  }
  const coded = sessions.filter((s) => s.visitCode !== null);
  const visits = new Set(coded.map((s) => `${s.visitCode} ${dayOf(s.createdAt)}`));
  const again = [...visits].filter((v) => {
    const [code, day] = v.split(' ') as [string, string];
    return first.get(code)! < day;
  });
  return {
    sessions: paid.length,
    demos: sessions.length - paid.length,
    playMinutes: Math.round(sessions.reduce((n, s) => n + s.playedMs, 0) / 60_000),
    averageMinutes: mean(ended.map((s) => s.playedMs / 60_000)),
    completion: timed.length
      ? timed.filter((s) => s.playedMs >= s.budgetMs!).length / timed.length
      : null,
    roundsDone: rounds.length
      ? rounds.filter((r) => r.ended === 'done').length / rounds.length
      : null,
    ends,
    games: games.sort((a, b) => b.rounds - a.rounds || a.game.localeCompare(b.game)),
    interruptions,
    hours,
    visits: { withCode: visits.size, again: again.length },
  };
}
