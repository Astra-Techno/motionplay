/** The visitor as the drawn figure shows them. */
import type { BodyState } from '@mp/motion-core';
import type { ActNow } from './acts';

/** Metres for one body length. */
const torso = 0.5;
export function liveAct(state: BodyState): ActNow | null {
  if (!state.skeleton) return null;
  return {
    pose: state.skeleton,
    lift: Math.max(0, state.rise) * torso,
    x: Math.max(-0.5, Math.min(0.5, state.sideways * torso)),
  };
}
