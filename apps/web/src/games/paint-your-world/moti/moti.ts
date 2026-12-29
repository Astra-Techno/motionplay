/* eslint-disable @typescript-eslint/no-unused-vars -- to be filled in */
/** Moti, the studio's small companion: a few kind words at the right moment, never many. */
import type { Game } from '@mp/game-kit';

export type MotiMoment =
  | 'welcome'
  | 'start'
  | 'first'
  | 'both'
  | 'praise'
  | 'idle'
  | 'lost'
  | 'erase'
  | 'circle'
  | 'save'
  | 'finish';

export class Moti {
  constructor(private readonly game: Game) {}
  /** Something happened; Moti decides whether it is worth a word (shown in `view.moti`). */
  moment(_name: MotiMoment): void {
    void this.game;
  }
  frame(_dt: number): void {}
  dispose(): void {}
}
