import { reactive } from 'vue';
import type { Phase, Result } from './fight';
import { roundMs } from './fight';
import type { Answer, RivalId } from './rivals';
import { noRecords, type Records } from './store';

export interface Said {
  /** Changes with every message, so that the same words can come again. */
  readonly n: number;
  readonly text: string;
  readonly sub: string;
  readonly tone: 'good' | 'power' | 'bad' | 'plain';
}

/** What the overlay shows. The game writes it; Vue only redraws what changed. */
export const hud = reactive({
  rival: 'tinker' as RivalId,
  phase: 'ring' as Phase,
  round: 1,
  /** Seconds left in this round. */
  left: roundMs / 1000,
  /** 0 to 1. */
  you: 1,
  robot: 1,
  meter: 0,
  score: 0,
  /** What to do right now against the blow that is coming. */
  cue: null as Answer | null,
  said: null as Said | null,
  /** Seconds until the next round, during a break. */
  rest: 0,
  result: null as Result | null,
  top: false,
  records: noRecords as Records,
});
