/** Whose turn it is, shared by the game and its screens. Saved on this device only. */
import { computed, reactive } from 'vue';
import { stillToday } from '@mp/game-kit';
import {
  fitDays,
  loadProfiles,
  nameless,
  profileOf,
  saveProfiles,
  withProfile,
  type Profile,
} from './profiles';
import { soloWear, type Wear } from './shirts';
import { loadBattle, saveBattle, type Battle } from './teams';
import {
  changeShirt,
  defaultPlayer,
  find,
  finishTurn,
  join,
  loadTurns,
  noTurns,
  ranked,
  rename,
  saveTurns,
  type TurnResult,
  type Turns,
} from './turns';

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const turnState = reactive({
  data: loadTurns(storage(), Date.now()) as Turns,
  /** The round that just ended. */
  last: null as TurnResult | null,
  /** Asking a new player's name out loud. */
  asking: 'idle' as 'idle' | 'asking' | 'listening' | 'missed',
});
/** Teams that have played since the game was opened: their first balls came slowly. */
const warm = new Set<number>();

export const board = computed(() => ranked(turnState.data.players));
export const current = computed(() => turnState.data.current);

function commit(data: Turns): void {
  turnState.data = data;
  saveTurns(storage(), data);
}
export const choose = (name: string): void => commit(join(turnState.data, name));
/** A new player at the end of the line, "Player 3" until they say or type a name. */
export function addPlayer(): string {
  const name = defaultPlayer(turnState.data);
  commit(join(turnState.data, name));
  return name;
}
export const nameCurrent = (name: string): void =>
  commit(rename(turnState.data, turnState.data.current, name));
export const nextShirt = (): void => commit(changeShirt(turnState.data, turnState.data.current));
/** What this player wears ('' or unknown: the game's own shirt). */
export const wearOf = (name: string): Wear =>
  (name && find(turnState.data.players, name)?.wear) || soloWear;
export function recordTurn(rally: number, score: number): TurnResult {
  const result = finishTurn(turnState.data, { rally, score, at: Date.now() });
  commit(result.turns);
  turnState.last = result;
  return result;
}
export function clearPlayers(): void {
  commit(noTurns);
  turnState.last = null;
  warm.clear();
  // Their measured limits stand under their names, so they go with them. Whoever plays here without
  // a name stays measured.
  profiles = nameless(profiles);
  saveProfiles(storage(), profiles);
}
/** Somebody else plays without a name now: the speed and the limits of the last one go. */
export function forgetNameless(): void {
  const unnamed = nameless(profiles);
  profiles = Object.fromEntries(Object.entries(profiles).filter(([key]) => !(key in unnamed)));
  saveProfiles(storage(), profiles);
}
/** Everybody, also the one who plays without a name. */
export function forgetPlayers(): void {
  clearPlayers();
  profiles = {};
  saveProfiles(storage(), profiles);
}
/** The names of another evening go, and limits measured too long ago to be used. */
export function tidyPlayers(now: number): void {
  const last = Math.max(0, ...turnState.data.players.map((p) => p.at));
  // An old list is left out when the game opens, but it lay in the storage until now.
  commit(last && !stillToday(last, now) ? noTurns : turnState.data);
  profiles = Object.fromEntries(
    Object.entries(profiles).filter(([, p]) => now - p.at <= fitDays * 86_400_000),
  );
  saveProfiles(storage(), profiles);
}

// ---- How each player moves ('' without turns): their body check and ball speed.
let profiles = loadProfiles(storage(), Date.now());
export const paceFor = (name: string): number => profileOf(profiles, name).pace;
export function keepProfile(
  name: string,
  change: Partial<Pick<Profile, 'fit' | 'moves' | 'pace'>>,
): void {
  profiles = withProfile(profiles, name, change, Date.now());
  saveProfiles(storage(), profiles);
}

// ---- Team battle.
export const battleState = reactive({ data: loadBattle(storage(), Date.now()) });
export function commitBattle(data: Battle): void {
  battleState.data = data;
  saveBattle(storage(), data);
}

export const isUnnamed = (name: string): boolean => /^Player \d+$/.test(name);

/**
 * What this device knows about the player by now. "Player 3" of another night was somebody else, so
 * without a round tonight nothing is known about them.
 */
export function knownAbout(name: string): Pick<Profile, 'fit' | 'moves'> {
  const stranger = isUnnamed(name) && !find(turnState.data.players, name)?.rounds;
  return stranger ? { fit: null, moves: [] } : profileOf(profiles, name);
}
/** True once: a team's first round since the game was opened. */
export function teamIsNew(team: number): boolean {
  const first = !warm.has(team);
  warm.add(team);
  return first;
}
