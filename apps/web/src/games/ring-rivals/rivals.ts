/** The four robots: how they look on the menu and how they fight. Pure. */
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
  readonly line: string;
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
    line: 'Slow and friendly. Learn the moves here.',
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
    line: 'Quick hooks, sometimes two in a row.',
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
    line: 'Heavy hands. Let it swing, then hit.',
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
    line: 'The champion. It also sweeps low: jump!',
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

export const nextRival = (id: RivalId): RivalId | null => RIVALS[RIVALS.indexOf(id) + 1] ?? null;
