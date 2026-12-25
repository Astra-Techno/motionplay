/** Moti's lines after a ball, as written in the game's concept. Text only: no voice yet. Pure. */
import type { Why } from './explain';

export interface Line {
  /** The shout, in large letters. */
  readonly shout: string;
  readonly rest: string;
}
export const motiLines = {
  six: { shout: 'அடேங்கப்பா!', rest: 'பந்து ஊருக்கு வெளிய போயிடுச்சு!' },
  four: { shout: 'சூப்பரு மச்சி!', rest: 'என்ன ஒரு ஷாட்டு!' },
  miss: { shout: 'என்ன தலைவா,', rest: 'கொசு அடிக்கிறியா?' },
} as const satisfies Record<string, Line>;

/** The player's own misses; when the camera lost them it is no time for jokes. */
const ownMiss: readonly Why[] = ['tooEarly', 'tooLate', 'tooSoft', 'noSwing', 'keyboard'];

export function motiSays(runs: number, why: Why): Line | null {
  if (runs === 6) return motiLines.six;
  if (runs === 4) return motiLines.four;
  return runs === 0 && ownMiss.includes(why) ? motiLines.miss : null;
}
