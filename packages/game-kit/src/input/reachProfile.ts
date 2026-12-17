/**
 * Saved "Fit to my reach" bounds, per camera source (zod-validated localStorage).
 * Stored as a motion-core CalibrationProfile (only the bounds of the fitted hands),
 * so the shared schema and aspect check apply. Hands that were not fitted are null
 * and keep the orientation-aware defaults.
 */
import {
  createCalibrationProfile,
  parseCalibrationProfile,
  profileMatchesSource,
  type CalibrationProfile,
  type HandId,
  type ReachResult,
} from '@mp/motion-core';

export const REACH_STORAGE_PREFIX = 'motionplay.reach.v1:';

export interface ReachStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): ReachStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const keyFor = (sourceId: string): string => REACH_STORAGE_PREFIX + sourceId;

/** The fitted reach to use for this source and aspect, or null (none saved, invalid, or aspect changed). */
export function loadReach(
  sourceId: string,
  aspect: number,
  storage: ReachStorage | null = defaultStorage(),
): CalibrationProfile | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(keyFor(sourceId));
    if (raw === null) return null;
    const profile = parseCalibrationProfile(JSON.parse(raw));
    if (!profile || !profileMatchesSource(profile, sourceId, aspect)) return null;
    return profile;
  } catch {
    return null;
  }
}

export function saveReach(
  profile: CalibrationProfile,
  storage: ReachStorage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(keyFor(profile.sourceId), JSON.stringify(profile));
  } catch {
    /* quota or blocked storage: the fit still applies for this session */
  }
}

export function clearReach(
  sourceId: string,
  storage: ReachStorage | null = defaultStorage(),
): void {
  try {
    storage?.removeItem(keyFor(sourceId));
  } catch {
    /* ignore */
  }
}

/** A profile carrying only the fitted hands' bounds (the others null). */
export function reachProfileFrom(
  sourceId: string,
  aspect: number,
  mirror: boolean,
  result: ReachResult,
): CalibrationProfile {
  const hand = (id: HandId): { bounds: NonNullable<ReachResult['hands'][HandId]> } | null => {
    const b = result.hands[id];
    return b ? { bounds: b } : null;
  };
  return createCalibrationProfile({
    sourceId,
    sourceAspect: aspect,
    mirror,
    hands: { left: hand('left'), right: hand('right') },
  });
}

/** `base` (defaults) with every hand the saved reach fitted replaced by its bounds. */
export function applyReach(
  base: CalibrationProfile,
  reach: CalibrationProfile | null,
): CalibrationProfile {
  if (!reach) return base;
  return {
    ...base,
    hands: {
      left: reach.hands.left ?? base.hands.left,
      right: reach.hands.right ?? base.hands.right,
    },
  };
}
