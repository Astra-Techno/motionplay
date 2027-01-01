/**
 * Achievements of the two games that keep a career. They follow from what those games have saved, so
 * the games know nothing of them, and two devices together can reach one that neither has alone. Pure.
 *
 * A code never changes its meaning: it is kept with the account. Names: words.ts, `achievementNames`.
 */
import { total, type Doc } from './document';

interface Rule {
  readonly code: string;
  reached(doc: Doc): boolean;
}
const beaten = (d: Doc): readonly string[] => d.set?.['beaten'] ?? [];

export const ACHIEVEMENTS = {
  'motion-warriors': [
    { code: 'first-win', reached: (d) => total(d, 'wins') >= 1 },
    { code: 'ten-dodges', reached: (d) => total(d, 'perfectDodges') >= 10 },
    // The rank Warrior, where the third fighter opens (the game's career.ts).
    { code: 'warrior-rank', reached: (d) => total(d, 'xp') >= 300 },
  ],
  'ring-rivals': [
    { code: 'first-robot', reached: (d) => beaten(d).length >= 1 },
    { code: 'champion', reached: (d) => beaten(d).includes('crown') },
    { code: 'all-robots', reached: (d) => beaten(d).length >= 4 },
  ],
} as const satisfies Readonly<Record<string, readonly Rule[]>>;
type Games = typeof ACHIEVEMENTS;
export type AchievementCode = Games[keyof Games][number]['code'];

export const reached = (game: string, doc: Doc): readonly string[] =>
  Object.hasOwn(ACHIEVEMENTS, game)
    ? ACHIEVEMENTS[game as keyof Games].filter((r) => r.reached(doc)).map((r) => r.code)
    : [];
