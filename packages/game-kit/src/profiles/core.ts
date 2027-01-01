/**
 * The players of this device, without an account: a nickname, one of our own pictures, an age group
 * that somebody chose by hand, and how they want to play. Nothing here is guessed from a camera and
 * nothing leaves the device. Pure.
 */
import '../zodConfig';
import { z } from 'zod';
import type { AgeGroup as AccountAge, Avatar, Player as AccountPlayer } from '../account/players';
import { defaultStyle, styleSchema, type PlayStyle } from '../player/style';
import { cleanName } from '../players/names';

/** 3 to 5, 6 to 10, 11 to 17, grown-ups, older people. */
export const AGES = ['preschool', 'kids', 'teens', 'adults', 'seniors'] as const;
export type Age = (typeof AGES)[number];
export const MOST_PLAYERS = 8;
/** The guest's id, here and under an account: whoever plays without saying who they are. */
export const GUEST_ID = 'guest';

/** How loud somebody wants it: everything, and Moti's voice (0 silent, 0.5 soft, 1 loud). */
export interface SoundWish {
  readonly on: boolean;
  readonly voice: number;
}
/** All that goes with a player when they take their turn. */
export interface Wishes {
  readonly style: PlayStyle;
  readonly sound: SoundWish;
}
export interface Profile extends Wishes {
  readonly id: string;
  /** '' : none was chosen, and the picture's own name stands there. */
  readonly name: string;
  readonly avatar: Avatar;
  /** null: nobody said. */
  readonly age: Age | null;
}

export const defaultSound: SoundWish = Object.freeze({ on: true, voice: 1 });
export const soundSchema = z.object({
  on: z.boolean().catch(true),
  voice: z.number().min(0).max(1).catch(1),
});
export const wishesSchema = z.object({ style: styleSchema, sound: soundSchema });
/** One that cannot be read has no name, no style and no place in the list. */
export const profileSchema = z.object({
  id: z.string().regex(/^l-[a-z0-9]{4,24}$/),
  name: z.string().max(40).transform(cleanName),
  avatar: z
    .string()
    .regex(/^[a-z]{2,12}$/)
    .transform((a) => a as Avatar),
  age: z.enum(AGES).nullable().catch(null),
  style: styleSchema,
  sound: soundSchema,
});
/** A damaged player alone is left out; the others stay. */
export const checkProfiles = (raw: unknown): Profile[] =>
  (Array.isArray(raw) ? raw : [])
    .map((p: unknown) => profileSchema.safeParse(p))
    .flatMap((r) => (r.success ? [r.data] : []))
    .filter((p, i, all) => all.findIndex((q) => q.id === p.id) === i)
    .slice(0, MOST_PLAYERS);

/**
 * Where an age group starts. Only a start: everything can be changed at once, and a first guess until
 * people have played. Nobody's body is judged by their age: to leave out jumps and squats is offered
 * to older players (`suggestsCalm`), never set for them.
 */
const START: Readonly<Record<Age, Partial<PlayStyle>>> = {
  preschool: {
    level: 'easy',
    slower: true,
    biggerTargets: true,
    longerWindows: true,
    calmEffects: true,
  },
  kids: { level: 'easy', longerWindows: true },
  teens: { level: 'normal' },
  // As every game starts by itself.
  adults: {},
  seniors: { level: 'easy', slower: true, longerWindows: true, calmEffects: true },
};
export const startStyle = (age: Age | null): PlayStyle => ({
  ...defaultStyle,
  ...(age ? START[age] : {}),
});
export const suggestsCalm = (age: Age | null): boolean => age === 'seniors';

/** What makes a game easier than its level says. */
export const EASIER = [
  'slower',
  'biggerTargets',
  'longerWindows',
  'noJump',
  'noSquat',
  'seated',
  'calmEffects',
] as const satisfies readonly (keyof PlayStyle)[];
export type Easier = (typeof EASIER)[number];
export const easierCount = (s: Readonly<PlayStyle>): number => EASIER.filter((e) => s[e]).length;

export const sameStyle = (a: Readonly<PlayStyle>, b: Readonly<PlayStyle>): boolean =>
  (Object.keys(defaultStyle) as (keyof PlayStyle)[]).every((k) => a[k] === b[k]);

/** A picture that nobody has yet, so that two players never look alike by accident. */
export const freeAvatar = (
  players: readonly Pick<Profile, 'avatar'>[],
  all: readonly Avatar[],
): Avatar => all.find((a) => !players.some((p) => p.avatar === a)) ?? all[0]!;

/**
 * An account's age groups are the law's (18, 13, 8), not ours. "Under 8" counts as 6 to 10: somebody
 * who wants the calmest start for a small child chooses it with "Make it easier".
 */
const AGE_OF: Readonly<Record<AccountAge, Age>> = {
  under8: 'kids',
  '8to12': 'kids',
  '13to17': 'teens',
  adult: 'adults',
};
export const accountAge = (age: AccountAge | null): Age | null => (age ? AGE_OF[age] : null);

/**
 * What the family said about a player under their account, in the words of the games. A level that
 * they chose counts as it is; without one the age group's start is taken. "Bigger text" has no
 * counterpart: no game changes its letters yet.
 */
export function accountStyle(
  p: Pick<AccountPlayer, 'ageGroup' | 'difficulty' | 'access'>,
): PlayStyle {
  const start = p.difficulty
    ? { ...defaultStyle, level: p.difficulty === 'hard' ? ('advanced' as const) : p.difficulty }
    : startStyle(accountAge(p.ageGroup));
  return {
    ...start,
    seated: start.seated || p.access.seated,
    calmEffects: start.calmEffects || p.access.lessFlash || p.access.lessMotion,
  };
}
