/** Names of the moves for the screen. */
import type { BodyHint, BodyMove, BodyTrouble, SessionPhase } from '@mp/motion-core';

import { playerWords } from '../player/words';

export const MOVES = [
  { key: 'dodge-left', label: 'Dodge left' },
  { key: 'dodge-right', label: 'Dodge right' },
  { key: 'jump', label: 'Jump' },
  { key: 'duck', label: 'Duck' },
  { key: 'punch-left', label: 'Left punch' },
  { key: 'punch-right', label: 'Right punch' },
  { key: 'kick-left', label: 'Left kick' },
  { key: 'kick-right', label: 'Right kick' },
  { key: 'swing', label: 'Bat swing' },
] as const;

export type MoveKey = (typeof MOVES)[number]['key'];

export function moveKey(move: BodyMove): MoveKey {
  switch (move.type) {
    case 'dodge':
      return `dodge-${move.side}`;
    case 'punch':
      return `punch-${move.hand}`;
    case 'kick':
      return `kick-${move.leg}`;
    default:
      return move.type;
  }
}

/** What to tell the player; empty when everything is fine. */
export function describeHint(hint: BodyHint): string {
  switch (hint) {
    case 'no_body':
      return 'Step into view with both shoulders and hips in the picture';
    case 'move_to_middle':
      return playerWords.toMiddle.en;
    case 'step_back':
      return 'Step back so the camera sees your whole body';
    case 'come_closer':
      return 'Come a little closer';
    case 'stand_still':
      return 'Stand still while the bar fills';
    case 'ok':
      return '';
  }
}

/** Why the camera cannot start with the player yet, and what helps; empty when nothing is wrong. */
export function describeTrouble(trouble: BodyTrouble | 'flat' | null): string {
  switch (trouble) {
    case 'flat':
      return 'The phone lies flat, so its camera sees only the ceiling. Stand it up, facing you.';
    case 'moving':
      return 'Too much movement. Lean the phone on something so it cannot move, then stand still.';
    case 'hidden':
      return 'I keep losing sight of you. Step back until your shoulders and hips show, with light on you.';
    case 'slow':
      return 'The camera is slow right now. Turn on more light and close other apps.';
    case null:
      return '';
  }
}

/** The big message between rounds; null while playing. */
export function describePhase(
  phase: SessionPhase,
  keyboard = false,
): { title: string; action: string } | null {
  const act = keyboard ? 'Press Enter' : 'Raise one hand high';
  switch (phase) {
    case 'ready':
      return { title: 'Ready?', action: `${act} to start` };
    case 'paused':
      return { title: 'Paused', action: `${act} to continue` };
    case 'finished':
      return { title: 'Well done!', action: `${act} to play again` };
    case 'countdown':
      return { title: '', action: '' };
    case 'playing':
      return null;
  }
}
