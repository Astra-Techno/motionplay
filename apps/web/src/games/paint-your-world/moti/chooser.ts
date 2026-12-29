/**
 * When Moti speaks and which line: seldom, at a calm moment, and nothing twice until everything of
 * its kind has been said. Pure; time and chance come from outside.
 */
import type { PaintMode } from '../core/types';
import type { MotiMood } from '../state';
import type { LineKey } from './lines';

export type MotiMoment =
  | 'welcome'
  | 'start'
  | 'first'
  | 'both'
  | 'tryBoth'
  | 'praise'
  | 'colour'
  | 'idle'
  | 'lost'
  | 'erase'
  | 'circle'
  | 'save'
  | 'finish';
type Speaking = Exclude<MotiMood, 'silent'>;

/** Lines for every mood; `funny` and `calm` add their own and are asked first. */
interface Choice {
  readonly friendly: readonly LineKey[];
  readonly funny?: readonly LineKey[];
  readonly calm?: readonly LineKey[];
}
const choices: Readonly<Record<MotiMoment, Choice>> = {
  welcome: { friendly: ['welcome1', 'welcome2'], calm: ['welcome1'] },
  start: {
    friendly: ['start1', 'start3'],
    funny: ['start2', 'start1'],
    calm: ['start3', 'start1'],
  },
  first: { friendly: ['first1', 'first2'], funny: ['first3', 'first2'], calm: ['praise1'] },
  both: { friendly: ['both1'], funny: ['both2'], calm: ['both1'] },
  tryBoth: { friendly: ['tryBoth1', 'tryBoth2'] },
  praise: {
    friendly: ['praise1', 'praise2', 'praise3', 'praise4', 'praise5'],
    funny: ['praise6', 'praise7', 'praise8', 'praise3', 'praise4'],
    calm: ['praise9', 'praise10', 'praise5', 'praise1'],
  },
  colour: { friendly: ['colour1', 'colour2'] },
  idle: { friendly: ['idle1'], funny: ['idle2', 'idle1'], calm: ['idle1'] },
  lost: { friendly: ['lost1'], funny: ['lost2', 'lost1'], calm: ['lost1'] },
  erase: { friendly: ['erase1'], funny: ['erase2'], calm: ['erase1'] },
  circle: { friendly: ['circle1'], funny: ['circle2', 'circle1'], calm: ['circle1'] },
  save: { friendly: ['save1'], funny: ['save2'], calm: ['save1'] },
  finish: {
    friendly: ['finish1', 'finish2'],
    funny: ['finish3', 'finish1'],
    calm: ['finish4', 'finish2'],
  },
};
/** Words that only fit one mode; they come before the general ones. */
const forMode: Partial<Record<PaintMode, Partial<Record<MotiMoment, Choice>>>> = {
  living: {
    start: { friendly: ['startLiving'] },
    praise: { friendly: ['living1'], funny: ['living2', 'living1'], calm: ['living1'] },
  },
  galaxy: {
    start: { friendly: ['startGalaxy'] },
    praise: { friendly: ['galaxy1'], funny: ['galaxy2', 'galaxy1'], calm: ['galaxy1'] },
  },
  symmetry: {
    start: { friendly: ['startKolam'] },
    praise: { friendly: ['kolam1'], funny: ['kolam2', 'kolam1'], calm: ['kolam1'] },
  },
  celebration: {
    start: { friendly: ['startParty'] },
    praise: { friendly: ['party1'] },
  },
};
const of = (c: Choice | undefined, mood: Speaking): readonly LineKey[] =>
  c ? (c[mood] ?? c.friendly) : [];

export function linesFor(moment: MotiMoment, mood: Speaking, mode: PaintMode): readonly LineKey[] {
  return [...of(forMode[mode]?.[moment], mood), ...of(choices[moment], mood)];
}

interface Manner {
  /** Seconds since the last line of any kind. */
  readonly quiet: number;
  /** Seconds a moment stays right while Moti waits for a calm one. */
  readonly holds: number;
  /** Seconds until it is said, to let a sound or a picture come first. */
  readonly after: number;
  /** How often in a session. */
  readonly times: number;
  /** Moti may say it while somebody is just beginning a stroke. */
  readonly anytime?: boolean;
}
/** No two lines are closer together than this, s. */
export const REST = 14;
const manners: Readonly<Record<MotiMoment, Manner>> = {
  welcome: { quiet: REST, holds: 6, after: 1.2, times: 1 },
  start: { quiet: REST, holds: 5, after: 1.4, times: 4 },
  first: { quiet: REST, holds: 14, after: 1.8, times: 1 },
  both: { quiet: 20, holds: 6, after: 1.5, times: 1 },
  tryBoth: { quiet: 25, holds: 4, after: 0, times: 2 },
  praise: { quiet: 38, holds: 8, after: 0, times: 40 },
  colour: { quiet: 30, holds: 4, after: 0, times: 2 },
  idle: { quiet: 30, holds: 4, after: 0, times: 3 },
  lost: { quiet: REST, holds: 3, after: 2.5, times: 6, anytime: true },
  erase: { quiet: 20, holds: 5, after: 1, times: 1 },
  circle: { quiet: 30, holds: 3, after: 0.8, times: 2 },
  save: { quiet: REST, holds: 6, after: 0.8, times: 4, anytime: true },
  finish: { quiet: REST, holds: 16, after: 3, times: 9, anytime: true },
};
/** Calm: twice the silence, and no hints. */
const CALM = 2;
const hints: ReadonlySet<MotiMoment> = new Set<MotiMoment>(['tryBoth', 'colour', 'circle']);
/** What matters more pushes the other out while it waits. */
const weight: Partial<Record<MotiMoment, number>> = { finish: 3, lost: 2, save: 2, start: 2 };
/** A stroke must be this old before Moti talks into it, s. */
export const SETTLED = 1.6;

export class Chooser {
  private readonly said = new Set<LineKey>();
  private readonly count = new Map<MotiMoment, number>();
  private last: LineKey | null = null;
  private lastAt = -1000;
  private waiting: { moment: MotiMoment; from: number; until: number } | null = null;

  constructor(private readonly random: () => number) {}

  /** Another visitor: everything is new again. */
  reset(): void {
    this.said.clear();
    this.count.clear();
    this.waiting = null;
  }

  /** Something happened; whether it gets a word is decided by `next`. */
  tell(moment: MotiMoment, now: number): void {
    const { after, holds, times } = manners[moment];
    if ((this.count.get(moment) ?? 0) >= times) return;
    const w = this.waiting;
    if (w && w.until > now) {
      if (w.moment === moment || (weight[moment] ?? 1) < (weight[w.moment] ?? 1)) return;
      // Of two equal ones the earlier keeps its place.
      if ((weight[moment] ?? 1) === (weight[w.moment] ?? 1)) return;
    }
    this.waiting = { moment, from: now + after, until: now + after + holds };
  }
  /** It is not true any more (the player is back). */
  forget(moment: MotiMoment): void {
    if (this.waiting?.moment === moment) this.waiting = null;
  }

  /**
   * The line to say now, if there is one. `stroke`: seconds since the stroke being painted began;
   * null while no brush is down.
   */
  next(now: number, mood: MotiMood, mode: PaintMode, stroke: number | null): LineKey | null {
    const w = this.waiting;
    if (!w || now < w.from) return null;
    if (now > w.until || mood === 'silent' || (mood === 'calm' && hints.has(w.moment))) {
      this.waiting = null;
      return null;
    }
    const { quiet, anytime } = manners[w.moment];
    if (now - this.lastAt < quiet * (mood === 'calm' && quiet > REST ? CALM : 1)) return null;
    if (!anytime && stroke !== null && stroke < SETTLED) return null;
    this.waiting = null;
    const line = this.pick(linesFor(w.moment, mood, mode));
    if (!line) return null;
    this.said.add(line);
    this.count.set(w.moment, (this.count.get(w.moment) ?? 0) + 1);
    this.last = line;
    this.lastAt = now;
    return line;
  }

  private pick(list: readonly LineKey[]): LineKey | null {
    let free = list.filter((k) => !this.said.has(k));
    if (!free.length) {
      for (const k of list) this.said.delete(k);
      free = list.filter((k) => k !== this.last);
      if (!free.length) free = [...list];
    }
    if (!free.length) return null;
    // What fits the mood best stands first and is a little likelier.
    return free[Math.floor(this.random() ** 1.6 * free.length)] ?? free[0]!;
  }
}
