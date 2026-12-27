/**
 * What Moti does: it copies the child like a mirror while an answer is open, and acts by itself in
 * between: it waves, points up at the question, cheers, and thinks along after a wrong answer. Pure.
 */
import type { BodySkeleton, BodyState } from '@mp/game-kit';
import { Hop, mirrored } from '../dance-twin/guest';
import { Follower, between } from '../dance-twin/twin/follow';
import { mirror, poseOf, steps, type Step } from '../dance-twin/twin/steps';

export type Act = 'copy' | 'wave' | 'point' | 'cheer' | 'think' | 'here';

export interface MotiNow {
  readonly pose: BodySkeleton;
  /** Metres off the floor. */
  readonly jump: number;
  readonly squat: number;
  readonly copying: boolean;
}

/** Moti faces the child: its own right is on the screen's left. */
const own = {
  rest: {
    right: [
      [0.36, -1, 0.05],
      [0.1, -1, 0.3],
    ],
    left: [
      [0.36, -1, 0.05],
      [0.1, -1, 0.3],
    ],
  },
  /** One arm up to the question, eyes on the child. */
  point: {
    left: [
      [0.55, 0.9, 0.2],
      [0.12, 1, 0.1],
    ],
    right: [
      [0.85, -0.75, -0.25],
      [-0.75, -0.55, 0.45],
    ],
    lean: [0.06, 0],
    head: [-0.14, 0.1],
  },
  /** A hand at the chin, the head tilted: "hmm, let me see". */
  think: {
    right: [
      [0.35, -1, 0.45],
      [-0.55, 0.85, 0.5],
    ],
    left: [
      [0.4, -1, 0.35],
      [-0.9, 0.05, 0.5],
    ],
    head: [0.24, -0.1],
    lean: [-0.05, 0.03],
  },
  /** Both arms wave the child over. */
  here: {
    right: [
      [0.8, 0.1, 0.5],
      [0.1, 0.9, 0.6],
    ],
    left: [
      [0.8, 0.1, 0.5],
      [0.1, 0.9, 0.6],
    ],
    lean: [0, 0.08],
  },
  hand: {
    left: [
      [0.3, 1, 0.1],
      [0.05, 1, 0.05],
    ],
    head: [0, 0],
  },
} satisfies Record<string, Step>;

const poses = {
  rest: poseOf(own.rest),
  point: poseOf(own.point),
  think: poseOf(own.think),
  here: poseOf(own.here),
  hand: poseOf(own.hand),
  star: poseOf(steps.star),
  wave: poseOf(steps.wave),
  waveOut: poseOf({
    ...steps.wave,
    right: [
      [1, 0.3, 0.25],
      [0.95, 0.7, 0.2],
    ],
  }),
  groove: poseOf(steps.groove),
  grooveBack: poseOf(mirror(steps.groove)),
};

const smooth = (v: number) => v * v * (3 - 2 * v);
/** 0 to 1 and back, `beats` times a second. */
const swing = (t: number, beats: number) => 0.5 - 0.5 * Math.cos(t * beats * Math.PI * 2);

export class Moti {
  private readonly follower = new Follower();
  private readonly hop = new Hop();
  private act: Act = 'wave';
  private since = 0;
  private now: BodySkeleton = poses.rest;
  private from: BodySkeleton = poses.rest;
  private glide = 1;
  private copied = false;
  private handLeft = 0;

  /** The keys have no body to copy: Moti raises its own hand for them. */
  raise(): void {
    this.handLeft = 0.7;
  }

  advance(dt: number, act: Act, player: BodyState | null): MotiNow {
    this.since += dt;
    this.handLeft = Math.max(0, this.handLeft - dt);
    const reading = this.follower.advance(dt * 1000, player?.skeleton ?? null);
    const copying = act === 'copy' && reading !== null;
    if (act !== this.act || copying !== this.copied) {
      this.act = act;
      this.copied = copying;
      this.since = 0;
      this.from = this.now;
      this.glide = 0;
    }
    this.glide = Math.min(1, this.glide + dt / 0.35);
    const goal = copying && reading ? mirrored(reading) : this.own(act);
    this.now = this.glide < 1 ? between(this.from, goal, smooth(this.glide)) : goal;
    const up = copying && player ? this.hop.advance(dt, player.rise) : (this.hop.reset(), 0);
    return {
      pose: this.now,
      jump: act === 'cheer' ? 0.16 * Math.abs(Math.sin(this.since * 6.2)) : up,
      squat: copying && player ? Math.min(1, player.drop / 0.8) : 0,
      copying,
    };
  }

  private own(act: Act): BodySkeleton {
    const t = this.since;
    switch (act) {
      case 'wave':
        return between(poses.wave, poses.waveOut, swing(t, 1.3));
      case 'point':
        return poses.point;
      case 'cheer':
        return t < 1.5 ? poses.star : between(poses.groove, poses.grooveBack, swing(t, 1.1));
      case 'think':
        return poses.think;
      case 'here':
        return between(poses.here, poses.star, 0.45 * swing(t, 1.2));
      case 'copy':
        return this.handLeft > 0 ? poses.hand : poses.rest;
    }
  }
}
