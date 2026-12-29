/**
 * The voice through a round: which line fits what just happened. Pure apart from the announcer.
 */
import type { Announcer } from './announcer';
import type { LineKey } from './lines';
import type { CheckStep } from './bodyCheck';
import type { Lesson } from './practice';
import type { Move } from './coach';
import type { Effect, Rally, Shot } from './rally';

const callFor: Readonly<Record<Shot, LineKey>> = {
  bump: 'callBump',
  set: 'callSet',
  dig: 'callDig',
  smash: 'teachSmash',
};
const teachFor: Readonly<Record<Lesson, LineKey>> = {
  bump: 'teachBump',
  set: 'teachSet',
  dig: 'teachDig',
  smash: 'teachSmash',
  step: 'teachStep',
};
const checkFor: Readonly<Record<CheckStep, LineKey>> = {
  up: 'teachSet',
  together: 'teachBump',
  squat: 'teachDig',
};
/** A player this far into a rally hears the same call only when the ball changes. */
const settled = 4;

export class Guide {
  private lastCall: Shot | null = null;
  private saidBest = false;
  private saidTen = false;

  constructor(private readonly voice: Announcer) {}

  startRound(): void {
    this.lastCall = null;
    this.saidBest = false;
    this.saidTen = false;
  }

  /** The body check's next step; `good` after one that worked. */
  check(step: CheckStep, first: boolean, good: boolean): void {
    const keys: LineKey[] = first ? ['check'] : good ? ['good'] : [];
    this.voice.say([...keys, checkFor[step]], { level: 'must' });
  }
  teach(lesson: Lesson, again: boolean, first: boolean): void {
    const keys: LineKey[] = first ? ['practice'] : again ? ['again'] : [];
    this.voice.say([...keys, teachFor[lesson]], { level: 'must' });
  }
  praiseLesson(): void {
    this.voice.say('good', { level: 'must' });
  }
  realGame(): void {
    this.voice.say('realGame', { level: 'must' });
  }

  /** `best` is the longest rally before this round; `hint` a move the player has not done yet. */
  signal(effect: Effect, r: Rally, best: number, hint: Move | null = null): void {
    switch (effect) {
      case 'throw': {
        // Only where the player must act: which way to run, and the move for this ball.
        const cue = r.cue;
        if (!cue) return;
        const keys: LineKey[] = [];
        if (r.party) keys.push(r.party);
        if (cue.move) keys.push(cue.move === 'left' ? 'goLeft' : 'goRight');
        if (hint) keys.push(teachFor[hint]);
        else if (cue.shot !== this.lastCall || r.rally < settled) keys.push(callFor[cue.shot]);
        this.lastCall = hint ? null : cue.shot;
        this.voice.say(keys, { level: 'call' });
        return;
      }
      case 'combo':
        this.voice.say(
          r.rally === 10
            ? 'combo10'
            : r.rally === 20
              ? 'combo20'
              : r.rally === 30
                ? 'combo30'
                : 'comboMore',
          { level: 'call' },
        );
        return;
      case 'smash':
        this.voice.say('smash', { gapMs: 7000 });
        return;
      case 'perfect':
        if (!this.saidBest && best > 0 && r.rally > best) {
          this.saidBest = this.voice.say('best', { level: 'call' });
          return;
        }
        this.voice.say('perfect', { gapMs: 9000 });
        return;
      case 'gold':
        this.voice.say('gold', { gapMs: 5000 });
        return;
      case 'target':
        this.voice.say('ring', { gapMs: 12_000 });
        return;
      case 'level':
        // The combo line at the same moment says more.
        if (r.rally % 10 !== 0) this.voice.say('faster', { gapMs: 15_000 });
        return;
      case 'miss':
        this.lastCall = null;
        if (r.lives > 0) this.voice.say(r.lives === 1 ? 'lastLife' : 'miss', { level: 'call' });
        return;
    }
  }

  time(secondsLeft: number): void {
    if (this.saidTen || secondsLeft > 10 || secondsLeft < 8) return;
    this.saidTen = this.voice.say('tenSeconds', { level: 'praise' });
  }
}
