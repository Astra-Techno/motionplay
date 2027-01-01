/** The four robots: how they look on the menu and how they fight. Pure. */
import type { PlayLevel, PlayStyle } from '@mp/game-kit';

export const RIVALS = ['tinker', 'volt', 'anvil', 'crown'] as const;
export type RivalId = (typeof RIVALS)[number];

/** What a robot throws. A hook goes over a ducking head, a straight misses who steps aside, a sweep
 * goes along the floor. */
export type Blow = 'hook' | 'straight' | 'sweep';
export type Answer = 'duck' | 'dodge' | 'jump';
export const answerTo: Readonly<Record<Blow, Answer>> = {
  hook: 'duck',
  straight: 'dodge',
  sweep: 'jump',
};

export interface Rival {
  readonly id: RivalId;
  readonly name: string;
  readonly colour: string;
  /** 1 to 4, shown as dots. */
  readonly level: number;
  readonly energy: number;
  /** What one of its blows takes from your 100. */
  readonly power: number;
  /** Rest between two attacks, shortest and longest, ms. */
  readonly rest: readonly [number, number];
  /** The glove glows this long before the blow comes, ms. */
  readonly windup: number;
  /** Off balance after a miss, ms. */
  readonly open: number;
  /** Share of a punch that comes through its guard. */
  readonly leaks: number;
  /** How often a second blow follows at once, 0 to 1. */
  readonly again: number;
  readonly blows: Readonly<Record<Blow, number>>;
}

export const rivals: Readonly<Record<RivalId, Rival>> = {
  tinker: {
    id: 'tinker',
    name: 'Tinker',
    colour: '#2fc4b4',
    level: 1,
    energy: 130,
    power: 9,
    rest: [1500, 2300],
    windup: 1700,
    open: 2100,
    leaks: 0.5,
    again: 0,
    blows: { hook: 1, straight: 1, sweep: 0 },
  },
  volt: {
    id: 'volt',
    name: 'Volt',
    colour: '#a6ec2f',
    level: 2,
    energy: 190,
    power: 11,
    rest: [1000, 1800],
    windup: 1250,
    open: 1700,
    leaks: 0.3,
    again: 0.35,
    blows: { hook: 2, straight: 1, sweep: 0 },
  },
  anvil: {
    id: 'anvil',
    name: 'Anvil',
    colour: '#ff7a2e',
    level: 3,
    energy: 260,
    power: 19,
    rest: [1300, 2100],
    windup: 1300,
    open: 2000,
    leaks: 0.15,
    again: 0,
    blows: { hook: 1, straight: 2, sweep: 0 },
  },
  crown: {
    id: 'crown',
    name: 'Crown',
    colour: '#a77bff',
    level: 4,
    energy: 270,
    power: 14,
    rest: [800, 1500],
    windup: 1050,
    open: 1500,
    leaks: 0.2,
    again: 0.45,
    blows: { hook: 2, straight: 2, sweep: 1 },
  },
};

/** The shared words for how hard: each robot is a step of its own. */
const levelRival: Readonly<Record<PlayLevel, RivalId>> = {
  easy: 'tinker',
  normal: 'volt',
  advanced: 'anvil',
  // Starts easy; after a win the next robot is offered.
  adaptive: 'tinker',
};
export const rivalFor = (level: PlayLevel | null): RivalId => levelRival[level ?? 'easy'];
export const levelOf = (id: RivalId): PlayLevel =>
  id === 'tinker' ? 'easy' : id === 'volt' ? 'normal' : 'advanced';

type Wishes = Pick<PlayStyle, 'noJump' | 'noSquat' | 'seated' | 'slower' | 'longerWindows'>;
/**
 * The robot as this player wants it: no blow that asks for a move they leave out, and more time.
 * `null` when it fights as always. What is left out is not replaced by something harder.
 */
export function suited(rival: Rival, wishes: Wishes): Rival | null {
  const noJump = wishes.noJump || wishes.seated;
  const noSquat = wishes.noSquat || wishes.seated;
  const sweep = noJump ? 0 : rival.blows.sweep;
  const hook = noSquat ? 0 : rival.blows.hook;
  const calm = wishes.slower ? 1.35 : 1;
  const longer = (wishes.longerWindows ? 1.3 : 1) * (wishes.slower ? 1.15 : 1);
  if (sweep === rival.blows.sweep && hook === rival.blows.hook && calm === 1 && longer === 1)
    return null;
  return {
    ...rival,
    blows: { ...rival.blows, sweep, hook },
    rest: [rival.rest[0] * calm, rival.rest[1] * calm],
    windup: rival.windup * longer,
    open: rival.open * longer,
  };
}

export const nextRival = (id: RivalId): RivalId | null => RIVALS[RIVALS.indexOf(id) + 1] ?? null;
