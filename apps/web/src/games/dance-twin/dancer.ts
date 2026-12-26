/**
 * Decides whose dance the twin shows: the guest's, seen as in a mirror, or its own while nobody is
 * there. It glides from one to the other. Pure.
 */
import type { BodySkeleton, BodyState } from '@mp/game-kit';
import { Hop, mirrored } from './guest';
import { Follower, between } from './twin/follow';
import { mirror, ownDance, poseOf, steps, type Step } from './twin/steps';

export interface DancerNow {
  readonly pose: BodySkeleton;
  /** Metres off the floor. */
  readonly jump: number;
  readonly squat: number;
  /** The guest is copied right now. */
  readonly copying: boolean;
}
/** Seconds to glide to the guest, and back. */
const [toGuest, toOwn] = [0.45, 0.8];
/** The camera may lose the guest for this long before the twin goes on by itself (s). */
const patience = 0.5;
/** A step picked with a key lasts this long (s). */
const stepSeconds = 0.9;

const star = poseOf(steps.star);
const waves = [poseOf(steps.wave), poseOf(mirror(steps.wave))] as const;
const smooth = (v: number) => v * v * (3 - 2 * v);

export class Dancer {
  private readonly follower = new Follower();
  private readonly hop = new Hop();
  private guest: BodySkeleton | null = null;
  private share = 0;
  private away = 99;
  private act: BodySkeleton | null = null;
  private actLeft = 0;
  private starLeft = 0;

  /** The big finish. */
  finish(seconds = 2.4): void {
    this.starLeft = seconds;
  }
  /** Shows one step, for playing with the keys. */
  show(step: Step): void {
    this.act = poseOf(step);
    this.actLeft = stepSeconds;
  }
  reset(): void {
    this.starLeft = this.actLeft = 0;
  }

  /** `waiting`: the round is paused, so the twin waves the guest back instead of dancing on. */
  advance(dt: number, beat: number, player: BodyState | null, waiting = false): DancerNow {
    const reading = this.follower.advance(dt * 1000, player?.skeleton ?? null);
    if (reading) this.guest = mirrored(reading);
    this.away = reading ? 0 : this.away + dt;
    const here = this.guest !== null && this.away < patience;
    this.share = here
      ? Math.min(1, this.share + dt / toGuest)
      : Math.max(0, this.share - dt / toOwn);
    if (!here && this.share === 0) this.guest = null;

    this.actLeft = Math.max(0, this.actLeft - dt);
    this.starLeft = Math.max(0, this.starLeft - dt);
    const own =
      this.actLeft > 0 && this.act
        ? this.act
        : waiting
          ? waves[Math.floor(beat / 4) % 2]!
          : ownDance(beat);
    const jump = reading && player ? this.hop.advance(dt, player.rise) : (this.hop.reset(), 0);
    const pose =
      this.starLeft > 0
        ? star
        : !this.guest || this.share === 0
          ? own
          : this.share >= 1
            ? this.guest
            : between(own, this.guest, smooth(this.share));
    return {
      pose,
      jump: this.starLeft > 0 ? 0 : jump * this.share,
      squat: reading && player ? Math.min(1, player.drop / 0.8) : 0,
      copying: here,
    };
  }
}
