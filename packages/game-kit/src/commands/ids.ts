/**
 * Everything a player can ask the app to do, whichever way they ask: a button, a key, a remote, a
 * hand in the air or a word. One list, so that every way means the same and obeys the same rules.
 *
 * What is not here cannot be asked by voice or by hand: nothing that buys, pays, deletes, signs
 * in or out, or belongs to the staff of a studio.
 */
import type { PlayLevel } from '../player/style';

export type CommandSource = 'touch' | 'keyboard' | 'remote' | 'gesture' | 'voice' | 'companion';
/** Both can be heard wrong, so they are asked back where a button is not. */
export const HEARD: readonly CommandSource[] = ['voice', 'companion'];

export interface CommandRule {
  /** It would end a round that runs: whoever is only heard is asked first. */
  readonly ends?: true;
  /** Asked again this soon it counts once; 0: every time, as with a volume. */
  readonly onceMs?: number;
}
const ends = { ends: true } as const;
export const COMMANDS = {
  OPEN_GAME: ends,
  START_GAME: {},
  PAUSE_GAME: {},
  RESUME_GAME: {},
  RESTART_GAME: ends,
  END_GAME: ends,
  GO_HOME: ends,
  GO_BACK: ends,
  NEXT_GAME: ends,
  PREVIOUS_GAME: ends,
  SHOW_GAMES: ends,
  SHOW_SCORE: {},
  SHOW_HELP: {},
  SHOW_INSTRUCTIONS: {},
  CHANGE_PLAYER: ends,
  INCREASE_DIFFICULTY: {},
  DECREASE_DIFFICULTY: {},
  SET_DIFFICULTY: {},
  INCREASE_VOLUME: { onceMs: 0 },
  DECREASE_VOLUME: { onceMs: 0 },
  MUTE_AUDIO: {},
  UNMUTE_AUDIO: {},
  OPEN_SETTINGS: ends,
  OPEN_CAMERA_SETUP: {},
  RECALIBRATE: ends,
  OPEN_FEEDBACK: ends,
  DISABLE_VOICE: {},
} as const satisfies Record<string, CommandRule>;
export type CommandId = keyof typeof COMMANDS;
export const COMMAND_IDS = Object.keys(COMMANDS) as CommandId[];
export const isCommand = (v: unknown): v is CommandId =>
  typeof v === 'string' && Object.hasOwn(COMMANDS, v);

export interface CommandContext {
  /** OPEN_GAME: which one. */
  readonly game?: string;
  /** SET_DIFFICULTY */
  readonly level?: PlayLevel;
  /** The player has said yes to ending the round. */
  readonly sure?: boolean;
}
