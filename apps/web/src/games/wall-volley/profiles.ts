/**
 * What the game knows about how each player moves: their measured limits and the ball speed that
 * suited them last. By name ('' without turns), numbers only, on this device. Pure; storage and
 * time come in as arguments.
 */
import { usualFit, type Fit } from './poses';
import { allMoves, type Move } from './coach';
import { firstPace, fastest, slowest } from './pace';

export const profilesKey = 'wallvolley.profiles.v1';
export const maxProfiles = 24;
/** A child grows and '' may be someone else: measured limits are used for this long. */
export const fitDays = 30;

export interface Profile {
  readonly fit: Fit | null;
  /** The moves this player has done: they need no hint. */
  readonly moves: readonly Move[];
  readonly pace: number;
  readonly at: number;
}
export type Profiles = Readonly<Record<string, Profile>>;
type Store = Pick<Storage, 'getItem' | 'setItem'> | null;

const keyOf = (name: string) => 'p:' + name.toLocaleLowerCase();
const within = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && v >= lo && v <= hi;

function readFit(v: unknown): Fit | null {
  const f = v as Partial<Fit> | null;
  return f &&
    within(f.setAbove, 0.1, 0.6) &&
    within(f.bumpApart, 0.4, 1) &&
    within(f.digDrop, 0.1, 0.4)
    ? { setAbove: f.setAbove, bumpApart: f.bumpApart, digDrop: f.digDrop }
    : null;
}

/** Kept before there were hints: whoever was measured had also practised. */
const readMoves = (v: unknown, fit: Fit | null): readonly Move[] =>
  Array.isArray(v) ? allMoves.filter((m) => v.includes(m)) : fit ? allMoves : [];

export function loadProfiles(storage: Store, now: number): Profiles {
  try {
    const raw = JSON.parse(storage?.getItem(profilesKey) ?? '{}') as Record<
      string,
      Partial<Profile>
    > | null;
    const out: Record<string, Profile> = {};
    for (const [key, p] of Object.entries(raw ?? {}).slice(0, maxProfiles)) {
      if (!key.startsWith('p:') || !p || !within(p.at, 1, Infinity)) continue;
      const old = now - p.at > fitDays * 86_400_000;
      const fit = old ? null : readFit(p.fit);
      out[key] = {
        fit,
        moves: old ? [] : readMoves(p.moves, fit),
        pace: !old && within(p.pace, slowest, fastest) ? p.pace : firstPace,
        at: p.at,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveProfiles(storage: Store, all: Profiles): void {
  try {
    storage?.setItem(profilesKey, JSON.stringify(all));
  } catch {
    /* Without storage they last for this visit. */
  }
}

/** Only what is known about the player who gave no name. */
export const nameless = (all: Profiles): Profiles => {
  const one = all[keyOf('')];
  return one ? { [keyOf('')]: one } : {};
};

export const profileOf = (all: Profiles, name: string): Profile =>
  all[keyOf(name)] ?? { fit: null, moves: [], pace: firstPace, at: 0 };
export const fitOf = (all: Profiles, name: string): Fit => profileOf(all, name).fit ?? usualFit;

export function withProfile(
  all: Profiles,
  name: string,
  change: Partial<Pick<Profile, 'fit' | 'moves' | 'pace'>>,
  now: number,
): Profiles {
  const next = { ...all, [keyOf(name)]: { ...profileOf(all, name), ...change, at: now } };
  const keys = Object.keys(next);
  if (keys.length <= maxProfiles) return next;
  // The one who played longest ago makes room.
  const oldest = keys.reduce((a, b) => (next[b]!.at < next[a]!.at ? b : a));
  delete next[oldest];
  return next;
}
