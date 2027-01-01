/**
 * The player of this session, kept while the page is open so that the next game knows them again.
 * Only what `PlayerIdentity` holds: a made-up id, a coarse shirt colour, sizes and a spot. It is
 * never written to storage, sent or logged, and it goes when somebody presses "Change player", when
 * a session ends, or when nobody has been in view for a while.
 */
import type { PlayerIdentity } from '@mp/motion-core';

export type PlayerResetReason = 'change_player' | 'next_visitor' | 'session_end' | 'nobody_here';

/** Nobody in view for this long: whoever comes next is somebody new. */
export const FORGET_PLAYER_MS = 3 * 60_000;

let kept: { readonly player: PlayerIdentity; readonly source: string } | null = null;
let seenAt = -Infinity;
let ids = 0;
const listeners = new Set<(reason: PlayerResetReason) => void>();

/** A new made-up id for this page: p1, p2... */
export const newPlayerId = (): string => `p${++ids}`;

/**
 * `source`: which camera saw them. Another camera stands elsewhere and has other colours, so what
 * one saw says nothing to another.
 */
export function keepPlayer(
  player: PlayerIdentity | null,
  source: string,
  inView: boolean,
  nowMs: number,
): void {
  if (player) kept = { player, source };
  if (inView) seenAt = nowMs;
}

export function keptPlayer(source: string, nowMs: number): PlayerIdentity | null {
  if (kept && nowMs - seenAt > FORGET_PLAYER_MS) resetPlayer('nobody_here');
  return kept?.source === source ? kept.player : null;
}

/** The session's player is gone for good. A game that is open hears of it and starts anew. */
export function resetPlayer(reason: PlayerResetReason): void {
  kept = null;
  seenAt = -Infinity;
  for (const l of [...listeners]) l(reason);
}

export function onPlayerReset(listener: (reason: PlayerResetReason) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
