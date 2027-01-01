/** The family's players under one account: a name and one of our own pictures each. Pure. */
import { fieldsOf, isFields, listOf } from './keys';

export const AVATARS = [
  'fox',
  'tiger',
  'elephant',
  'peacock',
  'robot',
  'rocket',
  'star',
  'kite',
  'lotus',
  'owl',
  'turtle',
  'dragon',
] as const;
export type Avatar = (typeof AVATARS)[number];
export const AGE_GROUPS = ['under8', '8to12', '13to17', 'adult'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];
export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof LEVELS)[number];
export const COMFORTS = ['seated', 'lessFlash', 'lessMotion', 'bigText'] as const;
export type Comfort = (typeof COMFORTS)[number];
export const LONGEST_NAME = 20;

export interface Player {
  readonly id: string;
  readonly name: string;
  readonly avatar: Avatar;
  readonly ageGroup: AgeGroup | null;
  readonly lang: 'en' | 'ta' | null;
  readonly difficulty: Level | null;
  readonly access: Readonly<Record<Comfort, boolean>>;
}

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null =>
  list.find((x) => x === v) ?? null;

export function checkPlayer(raw: unknown): Player | null {
  if (!isFields(raw)) return null;
  const { id, name, avatar } = raw;
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) || typeof name !== 'string')
    return null;
  const access = fieldsOf(raw['access']);
  return {
    id,
    name: name.slice(0, 40),
    avatar: oneOf(AVATARS, avatar) ?? 'star',
    ageGroup: oneOf(AGE_GROUPS, raw['ageGroup']),
    lang: oneOf(['en', 'ta'] as const, raw['lang']),
    difficulty: oneOf(LEVELS, raw['difficulty']),
    access: Object.fromEntries(COMFORTS.map((c) => [c, access[c] === true])) as Record<
      Comfort,
      boolean
    >,
  };
}
export const checkPlayers = (raw: unknown): readonly Player[] =>
  listOf(raw)
    .map(checkPlayer)
    .filter((p): p is Player => p !== null)
    .slice(0, 100);

/** Under 18: figures of their rounds carry no account and no device. */
export const isChild = (p: Player | null): boolean => p?.ageGroup != null && p.ageGroup !== 'adult';

/** One line, single spaces, at most 20 letters as people count them; '' when nothing is left. */
export const playerName = (text: string): string =>
  [...text.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()]
    .slice(0, LONGEST_NAME)
    .join('')
    .trim();

/** A picture that nobody in the family has yet. */
export const freeAvatar = (players: readonly Player[]): Avatar =>
  AVATARS.find((a) => !players.some((p) => p.avatar === a)) ?? AVATARS[0];
