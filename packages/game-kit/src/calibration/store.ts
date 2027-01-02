/**
 * What was measured about this session's player, kept while the page is open, so that the next round
 * and the next game start at once. Made-up id and body sizes only; in memory, never stored or sent.
 * It goes with the player (see `player/store.ts`).
 */
import type { PlayerCalibration } from '@mp/motion-core';
import { onPlayerReset } from '../player/store';

let kept: { readonly calibration: PlayerCalibration; readonly source: string } | null = null;

/** `source`: which camera measured it. Another one stands elsewhere. */
export function keepCalibration(calibration: PlayerCalibration | null, source: string): void {
  if (calibration) kept = { calibration, source };
}
export const keptCalibration = (source: string): PlayerCalibration | null =>
  kept?.source === source ? kept.calibration : null;

onPlayerReset(() => (kept = null));
