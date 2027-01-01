/** Where the longest run ever is kept on this device, in metres; one for each kind of course. */
import type { PlayLevel } from '@mp/game-kit';

export const bestKey = 'skybound.distance.v1';
/** Easy runs keep their own best, so they never replace the full game's record. */
export const easyBestKey = 'skybound.easy.v1';

/** What the run asked for decides which list it is on. */
export interface Kind {
  readonly level: PlayLevel;
  /** Without jumps or squats, slower or more forgiving: a game of its own. */
  readonly gentle: boolean;
}
export function bestKeyOf({ level, gentle }: Kind): string {
  if (gentle) return `skybound.${level}.gentle.v1`;
  if (level === 'normal') return bestKey;
  return level === 'easy' ? easyBestKey : `skybound.${level}.v1`;
}
const levels = ['easy', 'normal', 'advanced', 'adaptive'] as const;
export const bestKeys: readonly string[] = levels.flatMap((level) =>
  [false, true].map((gentle) => bestKeyOf({ level, gentle })),
);
