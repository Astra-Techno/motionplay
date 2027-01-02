/**
 * How much Moti talks on this device, for every game at once: the owner of a studio hears the same
 * lines all day. What must be said (safety, the end of the time, the end of a round) is always
 * said. Pure: the settings tell it (see `settings.ts`).
 */
import type { Level } from './announcer';

export const TALKS = ['much', 'normal', 'little', 'off'] as const;
export type Talk = (typeof TALKS)[number];

interface Chatter {
  readonly levels: readonly Level[];
  /** The pause before the same line, times this. */
  readonly gap: number;
  /** Nothing but a must-line comes sooner after the last line. */
  readonly quietMs: number;
}
const rules: Readonly<Record<Talk, Chatter>> = {
  much: { levels: ['praise', 'call', 'must'], gap: 0.6, quietMs: 0 },
  normal: { levels: ['praise', 'call', 'must'], gap: 1, quietMs: 0 },
  little: { levels: ['call', 'must'], gap: 2.5, quietMs: 6000 },
  off: { levels: ['must'], gap: 1, quietMs: 0 },
};

let now: Talk = 'normal';
export const setTalk = (talk: Talk): void => void (now = talk);
export const chatter = (): Chatter => rules[now];
