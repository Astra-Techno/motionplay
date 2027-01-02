/**
 * The voice between rounds and while a round waits: tells the player where to stand and how to
 * start, without repeating itself or talking to an empty room. Pure apart from the announcer.
 */
import type { BodyState } from '@mp/game-kit';
import type { Announcer } from './announcer';
import type { LineKey } from './lines';

type Hint = BodyState['hint'];

/** What to say for what the camera sees: after how long, and not again within. */
const advice: Readonly<Record<Hint, { key: LineKey; afterMs: number; gapMs: number }>> = {
  no_body: { key: 'stepIn', afterMs: 2500, gapMs: Infinity },
  // Not in this game: it takes its player from anywhere in the picture.
  move_to_middle: { key: 'stepIn', afterMs: 2500, gapMs: Infinity },
  step_back: { key: 'stepBack', afterMs: 900, gapMs: 7000 },
  come_closer: { key: 'comeCloser', afterMs: 900, gapMs: 7000 },
  stand_still: { key: 'holdStill', afterMs: 300, gapMs: 9000 },
  ok: { key: 'raiseHand', afterMs: 1200, gapMs: 14_000 },
};
/** A paused round calls the player back this often, this many times. */
const callBackMs = 12_000;
const callBacks = 3;

export class Usher {
  private hint: Hint | null = null;
  private since = 0;
  private pausedMs = 0;
  private called = 0;
  constructor(private readonly voice: Announcer) {}

  /** Title and results screens; `quiet` while something else is being said or asked. */
  waiting(ms: number, hint: Hint, quiet: boolean): void {
    this.track(ms, hint);
    const a = advice[hint];
    if (quiet || this.voice.busy || this.since < a.afterMs) return;
    this.voice.say(a.key, { gapMs: a.gapMs });
  }

  /** The round is paused because the player left. */
  paused(ms: number, hint: Hint): void {
    this.track(ms, hint);
    if (this.pausedMs === 0) {
      this.called = 1;
      this.voice.say('paused', { level: 'must' });
    }
    this.pausedMs += ms;
    if (hint === 'no_body') {
      if (this.called < callBacks && this.pausedMs > callBackMs * this.called) {
        this.called++;
        this.voice.say('paused', { level: 'must' });
      }
    } else if (hint !== 'ok' && this.since >= advice[hint].afterMs)
      this.voice.say(advice[hint].key, { level: 'call', gapMs: advice[hint].gapMs });
  }

  /** The round goes on. */
  resumed(): void {
    if (this.pausedMs > 0) this.voice.say('welcomeBack', { level: 'must' });
    this.pausedMs = 0;
  }
  reset(): void {
    this.pausedMs = 0;
    this.since = 0;
  }

  private track(ms: number, hint: Hint): void {
    this.since = hint === this.hint ? this.since + ms : 0;
    this.hint = hint;
  }
}
