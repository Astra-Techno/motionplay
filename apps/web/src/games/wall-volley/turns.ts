/**
 * Taking turns: who plays next and tonight's best rally of each player. Pure; storage and time
 * come in as arguments. Everything stays on the device.
 */
import { cleanName, EVENING_GAP_MS, stillToday } from '@mp/game-kit';
import { checkWear, freshWear, type Wear } from './shirts';

export const turnsKey = 'wallvolley.turns.v1';
/** More players than this do not fit the screen; the one who played longest ago makes room. */
export const maxPlayers = 12;
/** A new night starts by itself this long after the last round. */
export const nightGapMs = EVENING_GAP_MS;

export interface TurnPlayer {
  readonly name: string;
  /** Best rally tonight; 0 before the first round. */
  readonly rally: number;
  /** Score of the round with the best rally: breaks ties. */
  readonly score: number;
  readonly rounds: number;
  /** When they last played (wall clock); 0 if not yet. */
  readonly at: number;
  /** Their own shirt: colour and number. */
  readonly wear: Wear;
}

export interface Turns {
  /** In the order they take turns. */
  readonly players: readonly TurnPlayer[];
  /** Whose turn it is; '' when there is nobody yet. */
  readonly current: string;
}
export const noTurns: Turns = Object.freeze({ players: [], current: '' });

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

export function loadTurns(storage: Store, now: number): Turns {
  try {
    const raw = JSON.parse(storage?.getItem(turnsKey) ?? 'null') as {
      players?: unknown;
      current?: unknown;
    } | null;
    if (!Array.isArray(raw?.players)) return noTurns;
    const players: TurnPlayer[] = [];
    for (const p of raw.players.slice(0, maxPlayers) as Partial<TurnPlayer>[]) {
      const name = typeof p?.name === 'string' ? cleanName(p.name) : '';
      if (!name || find(players, name)) continue;
      players.push({
        name,
        rally: count(p.rally),
        score: count(p.score),
        rounds: count(p.rounds),
        at: count(p.at),
        wear: checkWear(
          (p.wear ?? {}) as Partial<Wear>,
          players.map((q) => q.wear),
        ),
      });
    }
    const last = Math.max(0, ...players.map((p) => p.at));
    if (!players.length || (last && !stillToday(last, now))) return noTurns;
    const current = typeof raw.current === 'string' ? find(players, raw.current)?.name : undefined;
    return { players, current: current ?? players[0]!.name };
  } catch {
    return noTurns;
  }
}

export function saveTurns(storage: Store, turns: Turns): void {
  try {
    storage?.setItem(turnsKey, JSON.stringify(turns));
  } catch {
    /* Without storage the names last for this visit. */
  }
}

/** Names are the same whatever their capitals: "anu" is Anu. */
export function find(players: readonly TurnPlayer[], name: string): TurnPlayer | undefined {
  const key = name.toLocaleLowerCase();
  return players.find((p) => p.name.toLocaleLowerCase() === key);
}

export function defaultPlayer(turns: Turns): string {
  for (let n = turns.players.length + 1; ; n++)
    if (!find(turns.players, `Player ${n}`)) return `Player ${n}`;
}

/** Adds a player at the end of the line (or finds them) and makes it their turn. */
export function join(turns: Turns, rawName: string): Turns {
  const name = cleanName(rawName) || defaultPlayer(turns);
  const known = find(turns.players, name);
  if (known) return { ...turns, current: known.name };
  let players = [...turns.players];
  if (players.length >= maxPlayers) {
    const oldest = players.reduce((a, b) => (b.at < a.at ? b : a));
    players = players.filter((p) => p !== oldest);
  }
  const wear = freshWear(players.map((p) => p.wear));
  players.push({ name, rally: 0, score: 0, rounds: 0, at: 0, wear });
  return { players, current: name };
}

/** Gives a player their real name. The name of someone already in line makes it that one's turn. */
export function rename(turns: Turns, from: string, rawName: string): Turns {
  const name = cleanName(rawName);
  if (!name) return turns;
  const known = find(turns.players, name);
  if (known && known.name !== from) {
    // The placeholder that never played is not needed any more.
    const players = turns.players.filter((p) => p.name !== from || p.rounds > 0);
    return { players, current: known.name };
  }
  return {
    players: turns.players.map((p) => (p.name === from ? { ...p, name } : p)),
    current: turns.current === from ? name : turns.current,
  };
}

/** The player's next shirt that nobody else wears; their number stays. */
export function changeShirt(turns: Turns, name: string): Turns {
  const player = turns.players.find((p) => p.name === name);
  if (!player) return turns;
  const others = turns.players.filter((p) => p !== player).map((p) => p.wear);
  const { shirt } = freshWear(others, player.wear.shirt + 1);
  return {
    ...turns,
    players: turns.players.map((p) => (p === player ? { ...p, wear: { ...p.wear, shirt } } : p)),
  };
}

/** Whoever comes after this player in line. */
export function after(turns: Turns, name: string): string {
  const i = turns.players.findIndex((p) => p.name === name);
  return turns.players.length ? turns.players[(i + 1) % turns.players.length]!.name : '';
}

export function ranked(players: readonly TurnPlayer[]): TurnPlayer[] {
  return players
    .filter((p) => p.rounds > 0)
    .sort((a, b) => b.rally - a.rally || b.score - a.score || a.at - b.at);
}

export interface TurnResult {
  readonly turns: Turns;
  readonly name: string;
  /** 1 for the best rally of the night. */
  readonly rank: number;
  /** In first place, ahead of someone else. */
  readonly leads: boolean;
}

/** The current player's round is over: keep their best rally and pass the turn on. */
export function finishTurn(
  turns: Turns,
  result: { rally: number; score: number; at: number },
): TurnResult {
  const name = turns.current;
  const players = turns.players.map((p) => {
    if (p.name !== name) return p;
    const better =
      !p.rounds || result.rally > p.rally || (result.rally === p.rally && result.score > p.score);
    return {
      ...p,
      rounds: p.rounds + 1,
      at: result.at,
      ...(better ? { rally: result.rally, score: result.score } : {}),
    };
  });
  const order = ranked(players);
  const rank = order.findIndex((p) => p.name === name) + 1;
  const played: Turns = { players, current: name };
  return {
    turns: { players, current: after(played, name) },
    name,
    rank,
    leads: rank === 1 && order.length > 1,
  };
}
