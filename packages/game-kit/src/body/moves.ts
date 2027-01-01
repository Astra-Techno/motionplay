/** Names of the moves for the screen. */
import type { BodyHint, BodyMove, BodyTrouble, SessionPhase } from '@mp/motion-core';
import { inWords, t } from '../i18n';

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
  if (hint === 'ok') return '';
  return hint === 'move_to_middle' ? inWords(playerWords.toMiddle) : t(`hint.${hint}`);
}

/** Why the camera cannot start with the player yet, and what helps; empty when nothing is wrong. */
export const describeTrouble = (trouble: BodyTrouble | 'flat' | null): string =>
  trouble === null ? '' : t(`trouble.${trouble}`);

/** The big message between rounds; null while playing. */
export function describePhase(
  phase: SessionPhase,
  keyboard = false,
): { title: string; action: string } | null {
  const by = keyboard ? 'key' : 'hand';
  switch (phase) {
    case 'ready':
      return { title: t('round.ready'), action: t(`round.${by}.start`) };
    case 'paused':
      return { title: t('round.paused'), action: t(`round.${by}.continue`) };
    case 'finished':
      return { title: t('round.finished'), action: t(`round.${by}.again`) };
    case 'countdown':
      return { title: '', action: '' };
    case 'playing':
      return null;
  }
}
