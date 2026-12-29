/* eslint-disable @typescript-eslint/no-unused-vars -- to be filled in */
/** The sound of painting: every movement adds a note that fits, quietly. */
import type { BodySide, Game } from '@mp/game-kit';
import type { BrushVoice } from '../brushes/types';
import type { Tools } from '../state';

export interface HandSound {
  readonly side: BodySide;
  readonly painting: boolean;
  /** -1..1 across and up the canvas. */
  readonly x: number;
  readonly y: number;
  /** Units a second. */
  readonly pace: number;
  readonly voice: BrushVoice;
}
export type SoundMoment =
  'start' | 'open' | 'close' | 'pick' | 'undo' | 'redo' | 'clear' | 'circle' | 'save' | 'reveal';

export class StudioSound {
  constructor(private readonly game: Game) {}
  hand(_hand: HandSound, _now: number): void {}
  moment(_name: SoundMoment): void {}
  /** Every frame; `tools` tells the mode and the place. */
  frame(_now: number, _dt: number, _tools: Tools, _creating: boolean): void {
    void this.game;
  }
  dispose(): void {}
}
