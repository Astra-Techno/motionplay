/**
 * When Moti speaks around the games, and how: one list for all of them. A moment is chatter unless
 * it helps somebody to go on; what has to be said has a level that no setting takes away. Pure: time
 * and chance come in.
 */
import type { Level } from '../voice/announcer';
import { LineDeck } from '../voice/deck';
import type { CompanionLine } from './lines';

export type CompanionMoment =
  | 'welcome'
  | 'back'
  | 'first'
  | 'cheer'
  | 'done'
  | 'almost'
  | 'practised'
  | 'best'
  | 'reached'
  | 'challenge'
  | 'lost'
  | 'found'
  | 'camera'
  | 'cameraBack'
  | 'rest'
  | 'birthday'
  | 'goodbye';

interface Manner {
  readonly lines: readonly CompanionLine[];
  /** `praise` is chatter, `call` helps, `must` is said at every setting. */
  readonly level: Level;
  /** Nobody may have spoken for so long, ms: a game's own words always come first. */
  readonly quietMs: number;
  /** Not again within this, ms. */
  readonly gapMs: number;
  /** Only if nobody else had a word for it since it came: the game's own Moti goes first. */
  readonly fills?: true;
}
const S = 1000;
const MINUTE = 60 * S;
export const MANNERS: Readonly<Record<CompanionMoment, Manner>> = {
  welcome: {
    lines: ['welcome1', 'welcome2', 'welcome3'],
    level: 'praise',
    quietMs: 0,
    gapMs: 10 * MINUTE,
  },
  back: { lines: ['back1', 'back2', 'back3'], level: 'praise', quietMs: 2 * S, gapMs: 4 * MINUTE },
  first: {
    lines: ['first1', 'first2'],
    level: 'praise',
    quietMs: 2.5 * S,
    gapMs: MINUTE,
    fills: true,
  },
  cheer: {
    lines: ['cheer1', 'cheer2', 'cheer3', 'cheer4', 'cheer5'],
    level: 'praise',
    quietMs: 25 * S,
    gapMs: 50 * S,
  },
  done: {
    lines: ['done1', 'done2', 'done3', 'done4'],
    level: 'praise',
    quietMs: 2 * S,
    gapMs: 20 * S,
    fills: true,
  },
  almost: {
    lines: ['almost1', 'almost2', 'almost3', 'almost4'],
    level: 'praise',
    quietMs: 2 * S,
    gapMs: 20 * S,
    fills: true,
  },
  practised: {
    lines: ['practised1', 'practised2'],
    level: 'praise',
    quietMs: 2 * S,
    gapMs: MINUTE,
    fills: true,
  },
  best: { lines: ['best1', 'best2'], level: 'call', quietMs: 1.2 * S, gapMs: 20 * S, fills: true },
  reached: { lines: ['reached1', 'reached2'], level: 'call', quietMs: 1.2 * S, gapMs: 20 * S },
  challenge: {
    lines: ['challenge1', 'challenge2'],
    level: 'call',
    quietMs: 1.2 * S,
    gapMs: 20 * S,
  },
  lost: {
    lines: ['lost1', 'lost2', 'lost3'],
    level: 'call',
    quietMs: 4 * S,
    gapMs: 15 * S,
    fills: true,
  },
  found: {
    lines: ['found1', 'found2'],
    level: 'praise',
    quietMs: 1 * S,
    gapMs: 15 * S,
    fills: true,
  },
  camera: { lines: ['camera1', 'camera2'], level: 'call', quietMs: 2 * S, gapMs: 20 * S },
  cameraBack: { lines: ['cameraBack1'], level: 'praise', quietMs: 1 * S, gapMs: 20 * S },
  rest: { lines: ['rest1', 'rest2'], level: 'call', quietMs: 2 * S, gapMs: 20 * MINUTE },
  birthday: { lines: ['birthday'], level: 'call', quietMs: 0, gapMs: 5 * MINUTE },
  goodbye: { lines: ['goodbye1', 'goodbye2'], level: 'must', quietMs: 0.5 * S, gapMs: 10 * S },
};

/** Chooses the line of a moment, or says that now is not the time. */
export class MomentChooser {
  private readonly deck: LineDeck<CompanionLine>;
  private readonly at = new Map<CompanionMoment, number>();

  constructor(random: () => number) {
    this.deck = new LineDeck(random);
  }

  /**
   * `say`: now. `wait`: not yet. `drop`: not any more, because somebody else has spoken to it.
   * `lastWordAt`: when somebody last said something; now, while somebody is speaking.
   */
  judge(
    moment: CompanionMoment,
    since: number,
    now: number,
    lastWordAt: number,
  ): 'say' | 'wait' | 'drop' {
    const m = MANNERS[moment];
    // The game may say its line a moment before the kit hears of the end.
    if (m.fills && lastWordAt > since - 400) return 'drop';
    if (now - (this.at.get(moment) ?? -Infinity) < m.gapMs) return 'drop';
    return now - lastWordAt >= m.quietMs ? 'say' : 'wait';
  }
  take(moment: CompanionMoment, now: number): CompanionLine {
    this.at.set(moment, now);
    return this.deck.draw(moment, MANNERS[moment].lines)!;
  }
  /** Another visitor: all of it is new to them. */
  clear(): void {
    this.at.clear();
    this.deck.clear();
  }
}
