/**
 * Motion Warriors save data: settings, career, stats and the venue board,
 * kept on this device only. No names, no initials, no personal data — the
 * leaderboard is score and date and nothing else, because a hall's TV is
 * shared by strangers.
 *
 * The core is pure: `defaultSave`, `parseSave`, `serializeSave`,
 * `recordMatch` and `resetSave` never touch storage, and `parseSave`
 * tolerates anything (corruption, old versions, hand-edited values) by
 * falling back field by field. `loadSave`/`storeSave` are the thin,
 * guarded localStorage adapter on top.
 */
import {
  accuracyOf,
  defenceOf,
  matchScore,
  rankIndexForXp,
  unlocksForXp,
  xpForMatch,
  type MatchResultInput,
} from './career';
import {
  DIFFICULTIES,
  type ArenaId,
  type Difficulty,
  type FighterId,
  type Language,
} from './types';

export const SAVE_KEY = 'motion-warriors.save';
export const SAVE_VERSION = 2;
/** Entries kept on the venue board. */
export const LEADERBOARD_SIZE = 10;

export interface WarriorSettings {
  readonly language: Language;
  readonly difficulty: Difficulty;
  /** Lower, seated-friendly gesture thresholds. */
  readonly seated: boolean;
  readonly reducedFlash: boolean;
  readonly reducedMotion: boolean;
  /** 0..1 */
  readonly musicVolume: number;
  /** 0..1 */
  readonly sfxVolume: number;
  /** 0..1 */
  readonly voiceVolume: number;
}

export interface CareerSave {
  readonly xp: number;
  /** Derived from xp by career.ts; stored so screens need no maths. */
  readonly rankIndex: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly unlockedFighters: readonly FighterId[];
  readonly unlockedArenas: readonly ArenaId[];
  readonly unlockedCostumes: readonly string[];
}

export interface StatsSave {
  readonly matches: number;
  readonly punchesThrown: number;
  readonly punchesLanded: number;
  readonly attacksFaced: number;
  readonly attacksDefended: number;
  readonly perfectDodges: number;
  readonly bestCombo: number;
  /** 0..1, maintained from the counters above. */
  readonly accuracy: number;
  /** 0..1, maintained from the counters above. */
  readonly defence: number;
}

/** One anonymous venue score. Deliberately no name or initials. */
export interface LeaderboardEntry {
  readonly score: number;
  /** ISO date string of the match. */
  readonly date: string;
}

export interface VenueSave {
  /** Matches played in venue/exhibition mode on this device. */
  readonly sessions: number;
  /** Best scores first, at most LEADERBOARD_SIZE. */
  readonly leaderboard: readonly LeaderboardEntry[];
}

export interface WarriorSave {
  readonly version: typeof SAVE_VERSION;
  readonly settings: WarriorSettings;
  readonly career: CareerSave;
  readonly stats: StatsSave;
  readonly venue: VenueSave;
}

export function defaultSave(): WarriorSave {
  const unlocks = unlocksForXp(0);
  return {
    version: SAVE_VERSION,
    settings: {
      language: 'en',
      difficulty: 'beginner',
      seated: false,
      reducedFlash: false,
      reducedMotion: false,
      musicVolume: 0.8,
      sfxVolume: 1,
      voiceVolume: 1,
    },
    career: {
      xp: 0,
      rankIndex: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      unlockedFighters: unlocks.fighters,
      unlockedArenas: unlocks.arenas,
      unlockedCostumes: unlocks.costumes,
    },
    stats: {
      matches: 0,
      punchesThrown: 0,
      punchesLanded: 0,
      attacksFaced: 0,
      attacksDefended: 0,
      perfectDodges: 0,
      bestCombo: 0,
      accuracy: 0,
      defence: 0,
    },
    venue: { sessions: 0, leaderboard: [] },
  };
}

/** A fresh save; persist it with `storeSave(resetSave())` to wipe progress. */
export const resetSave = (): WarriorSave => defaultSave();

// --- Sanitising: every field falls back on its own -------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const count = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback;

const volume = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;

const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

function parseSettings(raw: unknown): WarriorSettings {
  const base = defaultSave().settings;
  if (!isRecord(raw)) return base;
  return {
    language: oneOf(raw.language, ['en', 'ta'] as const, base.language),
    difficulty: oneOf(raw.difficulty, DIFFICULTIES, base.difficulty),
    seated: flag(raw.seated, base.seated),
    reducedFlash: flag(raw.reducedFlash, base.reducedFlash),
    reducedMotion: flag(raw.reducedMotion, base.reducedMotion),
    musicVolume: volume(raw.musicVolume, base.musicVolume),
    sfxVolume: volume(raw.sfxVolume, base.sfxVolume),
    voiceVolume: volume(raw.voiceVolume, base.voiceVolume),
  };
}

function parseCareer(raw: unknown): CareerSave {
  const base = defaultSave().career;
  if (!isRecord(raw)) return base;
  const xp = count(raw.xp);
  // Rank and unlocks are re-derived from XP, so a tampered or stale save can
  // never claim a fighter it has not earned — nor lose one it has.
  const unlocks = unlocksForXp(xp);
  return {
    xp,
    rankIndex: rankIndexForXp(xp),
    wins: count(raw.wins),
    losses: count(raw.losses),
    draws: count(raw.draws),
    unlockedFighters: unlocks.fighters,
    unlockedArenas: unlocks.arenas,
    unlockedCostumes: unlocks.costumes,
  };
}

function parseStats(raw: unknown): StatsSave {
  const base = defaultSave().stats;
  if (!isRecord(raw)) return base;
  const punchesLanded = count(raw.punchesLanded);
  const punchesThrown = Math.max(count(raw.punchesThrown), punchesLanded);
  const attacksDefended = count(raw.attacksDefended);
  const attacksFaced = Math.max(count(raw.attacksFaced), attacksDefended);
  return {
    matches: count(raw.matches),
    punchesThrown,
    punchesLanded,
    attacksFaced,
    attacksDefended,
    perfectDodges: count(raw.perfectDodges),
    bestCombo: count(raw.bestCombo),
    accuracy: accuracyOf(punchesLanded, punchesThrown),
    defence: defenceOf(attacksDefended, attacksFaced),
  };
}

function parseVenue(raw: unknown): VenueSave {
  if (!isRecord(raw)) return { sessions: 0, leaderboard: [] };
  const entries: LeaderboardEntry[] = [];
  if (Array.isArray(raw.leaderboard)) {
    for (const entry of raw.leaderboard) {
      if (!isRecord(entry)) continue;
      // Only score and date survive, whatever else was written in.
      const score = count(entry.score, -1);
      if (score < 0 || typeof entry.date !== 'string' || entry.date.length === 0) continue;
      entries.push({ score, date: entry.date.slice(0, 32) });
    }
  }
  entries.sort((a, b) => b.score - a.score);
  return { sessions: count(raw.sessions), leaderboard: entries.slice(0, LEADERBOARD_SIZE) };
}

/**
 * Version 1 was a flat shape from the first prototype:
 * `{ version: 1, language, difficulty, xp, wins, losses, bestScore }`.
 * Everything it knew carries over; the rest takes defaults, and a lone
 * bestScore becomes the first leaderboard entry (dated at migration time,
 * since v1 never recorded when it happened).
 */
function migrateV1(raw: Record<string, unknown>): WarriorSave {
  const base = defaultSave();
  const bestScore = count(raw.bestScore);
  return parseSaveObject({
    version: SAVE_VERSION,
    settings: { ...base.settings, language: raw.language, difficulty: raw.difficulty },
    career: { ...base.career, xp: raw.xp, wins: raw.wins, losses: raw.losses },
    stats: { ...base.stats, matches: count(raw.wins) + count(raw.losses) },
    venue: {
      sessions: 0,
      leaderboard: bestScore > 0 ? [{ score: bestScore, date: new Date().toISOString() }] : [],
    },
  });
}

function parseSaveObject(raw: unknown): WarriorSave {
  if (!isRecord(raw)) return defaultSave();
  if (raw.version === 1) return migrateV1(raw);
  // Unknown future versions still parse field by field: known fields are
  // kept, unknown ones ignored, rather than wiping a player's progress.
  return {
    version: SAVE_VERSION,
    settings: parseSettings(raw.settings),
    career: parseCareer(raw.career),
    stats: parseStats(raw.stats),
    venue: parseVenue(raw.venue),
  };
}

/**
 * Parse a stored save. Accepts the JSON string from storage (or an already
 * parsed value); null, empty, corrupt or wrong-shaped input all yield a
 * usable save instead of throwing.
 */
export function parseSave(json: string | null | undefined | unknown): WarriorSave {
  if (typeof json === 'string') {
    if (json.trim() === '') return defaultSave();
    try {
      return parseSaveObject(JSON.parse(json) as unknown);
    } catch {
      return defaultSave();
    }
  }
  return parseSaveObject(json);
}

/** Serialise, sanitising first so what is stored is always a valid v2 save. */
export function serializeSave(save: WarriorSave): string {
  return JSON.stringify(parseSaveObject(save));
}

/** A finished match, as persistence needs it. Counters default to 0. */
export interface RecordedMatch extends MatchResultInput {
  readonly punchesThrown?: number;
  readonly punchesLanded?: number;
  readonly attacksFaced?: number;
  readonly attacksDefended?: number;
  /** Leaderboard score; computed from the result when omitted. */
  readonly score?: number;
  /** ISO date for the leaderboard entry; defaults to now. */
  readonly date?: string;
  /** True when played in venue/exhibition mode: bumps the session count. */
  readonly venue?: boolean;
  /** Set false to keep this match off the leaderboard (e.g. training). */
  readonly onLeaderboard?: boolean;
}

/**
 * Fold one finished match into the save, returning a new save. XP, rank and
 * unlocks move together via career.ts; accuracy and defence are re-derived
 * from lifetime counters so they stay correctly weighted.
 */
export function recordMatch(save: WarriorSave, result: RecordedMatch): WarriorSave {
  const clean = parseSaveObject(save);
  const xp = clean.career.xp + xpForMatch(result);
  const unlocks = unlocksForXp(xp);

  const punchesLanded = clean.stats.punchesLanded + count(result.punchesLanded);
  const punchesThrown = Math.max(
    clean.stats.punchesThrown + count(result.punchesThrown),
    punchesLanded,
  );
  const attacksDefended = clean.stats.attacksDefended + count(result.attacksDefended);
  const attacksFaced = Math.max(
    clean.stats.attacksFaced + count(result.attacksFaced),
    attacksDefended,
  );

  const score =
    result.score !== undefined && Number.isFinite(result.score)
      ? Math.max(0, Math.round(result.score))
      : matchScore(result);
  const leaderboard =
    result.onLeaderboard === false
      ? clean.venue.leaderboard
      : [...clean.venue.leaderboard, { score, date: result.date ?? new Date().toISOString() }]
          .sort((a, b) => b.score - a.score)
          .slice(0, LEADERBOARD_SIZE);

  return {
    version: SAVE_VERSION,
    settings: clean.settings,
    career: {
      xp,
      rankIndex: rankIndexForXp(xp),
      wins: clean.career.wins + (result.won === true ? 1 : 0),
      losses: clean.career.losses + (result.won === false ? 1 : 0),
      draws: clean.career.draws + (result.won === 'draw' ? 1 : 0),
      unlockedFighters: unlocks.fighters,
      unlockedArenas: unlocks.arenas,
      unlockedCostumes: unlocks.costumes,
    },
    stats: {
      matches: clean.stats.matches + 1,
      punchesThrown,
      punchesLanded,
      attacksFaced,
      attacksDefended,
      perfectDodges: clean.stats.perfectDodges + count(result.perfectDodges),
      bestCombo: Math.max(clean.stats.bestCombo, count(result.bestCombo)),
      accuracy: accuracyOf(punchesLanded, punchesThrown),
      defence: defenceOf(attacksDefended, attacksFaced),
    },
    venue: {
      sessions: clean.venue.sessions + (result.venue ? 1 : 0),
      leaderboard,
    },
  };
}

/**
 * In a hall the players are strangers: of their match only the venue's own board changes. The
 * owner's career, numbers and settings stay as they were.
 */
export const recordVisitorMatch = (save: WarriorSave, result: RecordedMatch): WarriorSave => ({
  ...save,
  venue: recordMatch(save, { ...result, venue: true }).venue,
});

/** Count one venue session without a match result (e.g. attract-mode play). */
export function recordVenueSession(save: WarriorSave): WarriorSave {
  const clean = parseSaveObject(save);
  return { ...clean, venue: { ...clean.venue, sessions: clean.venue.sessions + 1 } };
}

/** Apply a settings change, sanitised, returning a new save. */
export function updateSettings(save: WarriorSave, patch: Partial<WarriorSettings>): WarriorSave {
  const clean = parseSaveObject(save);
  return { ...clean, settings: parseSettings({ ...clean.settings, ...patch }) };
}

// --- Storage adapter --------------------------------------------------------

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const device = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};

/** Load from this device; defaults when storage is missing or unreadable. */
export function loadSave(storage: Store | null = device()): WarriorSave {
  try {
    return parseSave(storage?.getItem(SAVE_KEY) ?? null);
  } catch {
    return defaultSave();
  }
}

/** Store on this device. False when storage is missing or full/blocked. */
export function storeSave(save: WarriorSave, storage: Store | null = device()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SAVE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
}
