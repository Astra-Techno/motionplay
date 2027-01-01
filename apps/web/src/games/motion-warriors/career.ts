/**
 * Motion Warriors career progression: ranks, XP, unlocks, difficulty
 * recommendation and training scores. Pure data and maths only — no DOM,
 * storage, Vue or Babylon — so every rule here is unit-tested directly.
 * Persistence (persistence.ts) stores what this module decides.
 */
import type { PlayLevel } from '@mp/game-kit';
import type { ArenaId, Difficulty, FighterId } from './types';

export type RankId = 'rookie' | 'fighter' | 'warrior' | 'champion' | 'master' | 'legend';

export interface RankDefinition {
  readonly id: RankId;
  /** 0-based position in RANKS; unlock rules are written against this. */
  readonly index: number;
  /** XP needed to reach this rank. */
  readonly xp: number;
}

/** Rookie to legend. Thresholds roughly double so later ranks stay earned. */
export const RANKS: readonly RankDefinition[] = [
  { id: 'rookie', index: 0, xp: 0 },
  { id: 'fighter', index: 1, xp: 100 },
  { id: 'warrior', index: 2, xp: 300 },
  { id: 'champion', index: 3, xp: 700 },
  { id: 'master', index: 4, xp: 1400 },
  { id: 'legend', index: 5, xp: 2600 },
];

export interface RankInfo {
  readonly id: RankId;
  readonly index: number;
  /** XP threshold of the current rank. */
  readonly threshold: number;
  /** XP threshold of the next rank, or null at legend. */
  readonly nextThreshold: number | null;
  /** 0..1 progress from this rank to the next; 1 at legend. */
  readonly progress: number;
}

const cleanXp = (xp: number): number => (Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0);

/** The rank a total XP has reached, with progress towards the next one. */
export function rankForXp(xp: number): RankInfo {
  const total = cleanXp(xp);
  let current = RANKS[0]!;
  for (const rank of RANKS) if (total >= rank.xp) current = rank;
  const next = RANKS[current.index + 1] ?? null;
  return {
    id: current.id,
    index: current.index,
    threshold: current.xp,
    nextThreshold: next?.xp ?? null,
    progress: next ? (total - current.xp) / (next.xp - current.xp) : 1,
  };
}

export const rankIndexForXp = (xp: number): number => rankForXp(xp).index;

/** What one finished match contributes. Accuracy is 0..1. */
export interface MatchResultInput {
  /** true = player won, false = rival won, 'draw' = level. */
  readonly won: boolean | 'draw';
  /** Punches landed / punches thrown, 0..1. */
  readonly accuracy: number;
  readonly perfectDodges: number;
  readonly bestCombo: number;
  readonly difficulty: Difficulty;
}

const DIFFICULTY_XP: Readonly<Record<Difficulty, number>> = {
  kids: 0.6,
  beginner: 0.8,
  normal: 1,
  hard: 1.3,
  master: 1.6,
};

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

const cappedCount = (v: number, cap: number): number =>
  Number.isFinite(v) ? Math.min(cap, Math.max(0, Math.floor(v))) : 0;

/**
 * XP for one match. Losing still pays: a child who keeps stepping up should
 * keep climbing, just slower. Style (accuracy, perfect dodges, combos) is
 * capped so farming one trick cannot out-earn winning.
 */
export function xpForMatch(result: MatchResultInput): number {
  const base = result.won === true ? 50 : result.won === 'draw' ? 30 : 20;
  const style =
    clamp01(result.accuracy) * 30 +
    cappedCount(result.perfectDodges, 10) * 2 +
    cappedCount(result.bestCombo, 10) * 2;
  const scaled = (base + style) * (DIFFICULTY_XP[result.difficulty] ?? 1);
  return Math.max(5, Math.round(scaled));
}

/**
 * A points score for the venue leaderboard: bigger and more spread out than
 * XP, so one great match can top a hall's board. Same caps as XP.
 */
export function matchScore(result: MatchResultInput): number {
  const base = result.won === true ? 1000 : result.won === 'draw' ? 600 : 300;
  const style =
    clamp01(result.accuracy) * 500 +
    cappedCount(result.perfectDodges, 10) * 50 +
    cappedCount(result.bestCombo, 10) * 40;
  return Math.round((base + style) * (DIFFICULTY_XP[result.difficulty] ?? 1));
}

export interface Unlocks {
  readonly fighters: readonly FighterId[];
  readonly arenas: readonly ArenaId[];
  readonly costumes: readonly string[];
}

/** Costume ids in unlock order; display names live in i18n.ts. */
export const COSTUMES: readonly { readonly id: string; readonly rankIndex: number }[] = [
  { id: 'classic', rankIndex: 0 },
  { id: 'festival', rankIndex: 1 },
  { id: 'golden', rankIndex: 3 },
  { id: 'shadow', rankIndex: 4 },
  { id: 'celestial', rankIndex: 5 },
];

/**
 * Everything a total XP has unlocked. Agni and Cyber fight from the start in
 * the Ancient Temple; Cyber City opens at rank 1 (fighter), Titan at rank 2
 * (warrior), and a costume at most ranks after that.
 */
export function unlocksForXp(xp: number): Unlocks {
  const rank = rankIndexForXp(xp);
  return {
    fighters: rank >= 2 ? ['agni', 'cyber', 'titan'] : ['agni', 'cyber'],
    arenas: rank >= 1 ? ['temple', 'cyber-city'] : ['temple'],
    costumes: COSTUMES.filter((c) => rank >= c.rankIndex).map((c) => c.id),
  };
}

/** Only what crossing from one XP total to another newly unlocked. */
export function newlyUnlocked(beforeXp: number, afterXp: number): Unlocks {
  const before = unlocksForXp(beforeXp);
  const after = unlocksForXp(afterXp);
  const fresh = <T extends string>(now: readonly T[], was: readonly T[]): T[] =>
    now.filter((id) => !was.includes(id));
  return {
    fighters: fresh(after.fighters, before.fighters),
    arenas: fresh(after.arenas, before.arenas),
    costumes: fresh(after.costumes, before.costumes),
  };
}

/** The kit's shared words for how hard, and this game's own five steps. */
const LEVELS: Readonly<Record<PlayLevel, Difficulty | null>> = {
  easy: 'beginner',
  normal: 'normal',
  advanced: 'hard',
  // Follows the results: see `recommendDifficulty`.
  adaptive: null,
};
export const difficultyFor = (level: PlayLevel): Difficulty | null => LEVELS[level];
export const levelOf = (difficulty: Difficulty): PlayLevel =>
  difficulty === 'normal'
    ? 'normal'
    : difficulty === 'hard' || difficulty === 'master'
      ? 'advanced'
      : 'easy';

export interface RecommendationStats {
  readonly matches: number;
  readonly wins: number;
  readonly losses: number;
  /** 0..1 punches landed. */
  readonly accuracy: number;
  /** 0..1 rival attacks blocked or dodged, when known. */
  readonly defence?: number;
}

/**
 * A difficulty suggestion from recent form, never a lock: the player can
 * always choose. New players start at beginner; a player who is clearly
 * struggling drops to kids rather than being beaten up by the rival, and
 * master is reserved for a long, dominant record.
 */
export function recommendDifficulty(stats: RecommendationStats): Difficulty {
  const matches = cappedCount(stats.matches, 100000);
  if (matches < 3) return 'beginner';
  const decided = cappedCount(stats.wins, 100000) + cappedCount(stats.losses, 100000);
  const winRate = decided > 0 ? cappedCount(stats.wins, 100000) / decided : 0.5;
  const accuracy = clamp01(stats.accuracy);
  const defence = stats.defence === undefined ? accuracy : clamp01(stats.defence);
  const form = winRate * 0.55 + accuracy * 0.25 + defence * 0.2;
  if (matches >= 5 && winRate < 0.2 && accuracy < 0.35) return 'kids';
  if (matches >= 20 && winRate >= 0.8 && accuracy >= 0.7) return 'master';
  if (form >= 0.68) return 'hard';
  if (form >= 0.45) return 'normal';
  if (form >= 0.28) return 'beginner';
  return 'kids';
}

/** Landed / thrown as 0..1; no attempts yet reads as 0, not NaN. */
export const accuracyOf = (landed: number, thrown: number): number =>
  thrown > 0 ? clamp01(landed / thrown) : 0;

/** Blocked-or-dodged / faced as 0..1; nothing faced yet reads as 0. */
export const defenceOf = (defended: number, faced: number): number =>
  faced > 0 ? clamp01(defended / faced) : 0;

export interface TrainingInput {
  readonly hits: number;
  readonly attempts: number;
  readonly perfectDodges?: number;
  readonly bestCombo?: number;
}

/** Training score out of 1000: mostly accuracy, with style on top. */
export function trainingScore(input: TrainingInput): number {
  const accuracy = accuracyOf(input.hits, input.attempts);
  const volume = Math.min(1, cappedCount(input.attempts, 1000) / 30);
  const style =
    cappedCount(input.perfectDodges ?? 0, 10) * 15 + cappedCount(input.bestCombo ?? 0, 10) * 10;
  return Math.min(1000, Math.round(accuracy * 600 * volume + accuracy * 150 + style));
}

export type TrainingGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export function trainingGrade(score: number): TrainingGrade {
  if (score >= 850) return 'S';
  if (score >= 650) return 'A';
  if (score >= 450) return 'B';
  if (score >= 250) return 'C';
  return 'D';
}
