/**
 * Chooses which of the bodies the camera sees is the player, so someone walking past does not
 * take over. Pure; time comes in with each frame.
 *
 * - Unlocked (title and end screens): follows the person it already follows. Someone else
 *   takes over when that person has been gone a moment, or by holding a hand up (the hands-free
 *   "start"), so whoever starts the game is the one being followed.
 * - Locked (from the countdown until the round ends): follows only the locked player. While they
 *   are hidden or out of view nobody is followed. They are taken back by themselves only when it is
 *   surely them: near where they were last seen or at their spot, of their size, and in their shirt
 *   when the camera knows its colour. Anywhere else they hold a hand up. Somebody in another shirt,
 *   or who was seen beside the player, is not taken that way. `findPlayer()` is the button: then
 *   whoever holds a hand up is the player. If the lock was carried off by a passer (the model mixed
 *   the two bodies up), it returns to the person standing at the player's spot.
 *
 * Who the player is (`PlayerIdentity`) outlives the lock: another game's lock can take it over.
 * How two bodies are compared is in `personMatch.ts`.
 */
import type { TimestampMs } from '../types';
import { compareColour, type ColourVerdict } from './appearance';
import { defaultBodyConfig } from './config';
import {
  MATCH_MARGIN,
  PREDICTION_MS,
  apart,
  aspectChanged,
  aspectOf,
  bodySignature,
  defaultPersonLimits,
  gateAfter,
  looksCost,
  pathCost,
  sizeRatio,
  trackPerson,
  type BodySignature,
  type Candidate,
  type PersonLimits,
  type PersonTrack,
} from './personMatch';
import {
  learnIdentity,
  newIdentity,
  proportionsOf,
  shapeGap,
  type PlayerCertainty,
  type PlayerIdentity,
} from './playerIdentity';
import type { BodyDetection } from './types';

export interface PlayerLockConfig extends PersonLimits {
  /** Unlocked: the followed person gone this long lets someone else take over. */
  readonly switchAfterMs: number;
  /** Unlocked: another person holding a hand up this long takes over. */
  readonly raiseSwitchMs: number;
  /**
   * Unlocked: a raised hand takes over only when that person looks at least this large compared
   * with the followed one (1 = as large). 0 lets anybody, however far away, take over.
   */
  readonly raiseMinSize: number;
  /**
   * Unlocked: somebody who looks this much larger than the followed person (so stands nearer the
   * camera) for `nearerMs` takes over without raising a hand. `Infinity` switches this off.
   */
  readonly nearerSize: number;
  readonly nearerMs: number;
  /** Only somebody in the middle of the picture can become the player. */
  readonly protectPlayer: boolean;
  /** Names the next player; the default counts within this lock: p1, p2... */
  readonly newId?: () => string;
}

export const defaultPlayerLockConfig: PlayerLockConfig = Object.freeze({
  ...defaultPersonLimits,
  switchAfterMs: 500,
  raiseSwitchMs: 500,
  raiseMinSize: 0,
  nearerSize: Infinity,
  nearerMs: 700,
  protectPlayer: false,
});

/** With an audience behind the player: see `raiseMinSize` and `nearerSize`. */
export const crowdPlayerLock: Partial<PlayerLockConfig> = Object.freeze({
  raiseMinSize: 0.75,
  nearerSize: 1.3,
});

export interface PlayerLockView {
  readonly locked: boolean;
  /** Someone is followed right now (false while a locked player is out of view). */
  readonly following: boolean;
  /** Bodies in the last frame with both shoulders seen. */
  readonly people: number;
  /** The player of this session; null until there is one. Kept while they are away. */
  readonly playerId: string | null;
  readonly certainty: PlayerCertainty;
  /** Locked, and too long without being sure: the game should stand still. */
  readonly wait: boolean;
  /** Somebody is in view, but not in the middle, where this game takes its player. */
  readonly offCentre: boolean;
  /** After `findPlayer()`: still looking, or the person in view has to raise a hand. */
  readonly finding: 'looking' | 'raise_hand' | null;
}

export interface PlayerPick {
  /** The player's body, or null when the player is not in this frame. */
  readonly detection: BodyDetection | null;
  /** A different person is followed from this frame on: measure them from scratch. */
  readonly switched: boolean;
  /** The same player, but at another place or after a break: measure their standing pose again. */
  readonly remeasure?: boolean;
}

interface Hold {
  x: number;
  y: number;
  size: number;
  since: TimestampMs;
  t: TimestampMs;
  /** The shirt matched in at least one of these readings. */
  same: boolean;
}

const nobody: PlayerPick = { detection: null, switched: false };

/** For a shifted view, confirm a stationary player before changing the lock's reference. */
const rotationHoldMs = 150;
/** How slowly the player's usual spot follows them: a passer is gone long before it moves. */
const homeTauMs = 6000;
/** The followed body is this far (torso lengths) from the usual spot: farther than a dodge. */
const awayGate = 2;
/** Someone must stand at the player's spot this long before the lock returns to them. */
const homeHoldMs = 300;
/** Returning to the player's spot needs a closer size match than following does. */
const homeSizeRatio = 1.35;
/** Nobody near, just a missed reading: the player is still taken for seen this long... */
const coastMs = 250;
/** ...or for two readings of a slow camera, up to this. */
const coastMostMs = 1200;
/** Somebody else stands where the player was: much shorter. */
const doubtMs = 150;
/** Somebody is near the player within this many torso lengths. */
const nearGate = 1.5;
/** From this long without the player on, one reading is not enough to take them back. */
const longGapMs = 600;
/** Taken back after doubt: their size then is known better than during a dodge. */
const returnSizeRatio = 1.25;
/** Without a shirt to go by, the person taken back must be there this long. */
const plainReturnMs = 150;
/** Not seen for this long: `lost`, no longer `unsure`. */
const lostAfterMs = 1000;
/** Alone and never out of sight, a shirt must look different this often and this long. */
const mismatchReadings = 5;
const mismatchMs = 700;
/** This long after somebody else was seen, one different shirt is enough. */
const companyMs = 1500;
/** In their own shirt the player may have moved on while hidden: this much farther per second... */
const reachPerSecond = 2.5;
/** ...up to this many torso lengths... */
const reachMost = 3;
/** ...and only this soon. Later, away from their place, they raise a hand. */
const reachMs = 5000;
/** The hand that says "it is me" is held this long. */
const claimMs = 600;
/** In their own shirt the player may come back nearer or farther away. */
const claimSizeRatio = 2.2;
/** Two people are told apart for sure when the other way round fits this much worse. */
const clearMargin = 0.5;
/** Weight of a different build (0..1) inside candidate matching costs. */
const shapeWeight = 0.3;

export class PlayerLock {
  private readonly cfg: PlayerLockConfig;
  private identity: PlayerIdentity | null = null;
  private followed: PersonTrack | null = null;
  private locked = false;
  private people = 0;
  private lastT = -Infinity;
  /** The newest time heard of, also from `tick`. */
  private now = -Infinity;
  private gaps: number[] = [];
  /** Since the player was last followed, somebody else stood so near that it could be them. */
  private doubt = false;
  /** Since then the player was out of sight, not only too near somebody to be told apart. */
  private hidden = false;
  /** Both people of a crossing are seen again, each clearly on their own path. */
  private clear = false;
  private comeback: Hold | null = null;
  private claim: Hold | null = null;
  private finding: 'looking' | 'raise_hand' | null = null;
  private findingSince: TimestampMs | null = null;
  private offCentre = false;
  /** Unlocked with a player known from before: somebody else is in view since then. */
  private othersSince: TimestampMs | null = null;
  private companyAt = -Infinity;
  private mismatches: { count: number; since: TimestampMs } | null = null;
  private ids = 0;
  /** Keep only shoulder signatures while two paths overlap, never the camera frames. */
  private overlap: { first: BodySignature; second: BodySignature; t: number } | null = null;
  private rotation: { s: BodySignature; aspect: number; since: TimestampMs } | null = null;
  /** Another person holding a hand up, and since when (unlocked only). */
  private challenger: { x: number; y: number; size: number; since: TimestampMs } | null = null;
  /** Somebody nearer the camera than the followed person, and since when (unlocked only). */
  private nearer: { x: number; y: number; size: number; since: TimestampMs } | null = null;
  /** The pose model returns up to two people. Track both paths through a crossing. */
  private bystander: PersonTrack | null = null;
  /** Locked only: where the player usually stands, and since when someone is there without us. */
  private home: { x: number; y: number; size: number; aspect: number; t: TimestampMs } | null =
    null;
  private homeHold: Hold | null = null;

  constructor(config: Partial<PlayerLockConfig> = {}) {
    this.cfg = { ...defaultPlayerLockConfig, ...config };
  }

  /** Keep following only the current player (the round starts). */
  lock(): void {
    this.locked = true;
    this.challenger = null;
    this.nearer = null;
    this.othersSince = null;
  }

  /** Let someone else take over again (back on the title or end screen). */
  unlock(): void {
    if (this.locked && this.identity) this.identity = this.exportIdentity();
    this.locked = false;
    this.bystander = null;
    this.home = null;
    this.forgetMoment();
  }

  /** Forget the player entirely ("Change player", the end of a session). */
  reset(): void {
    this.leave();
    this.identity = null;
    this.home = null;
  }

  /** Nobody is followed until the next reading, but the player stays known ("Start again"). */
  release(): void {
    this.identity = this.exportIdentity();
    this.unlock();
    this.leave();
  }

  /**
   * "Find me again": look for the player anew, wherever they stand now. Somebody who looks like
   * them is taken at once; anybody else has to hold a hand up. The player stays the same one.
   */
  findPlayer(): void {
    if (!this.locked) return;
    if (this.identity) this.identity = this.exportIdentity();
    this.followed = null;
    this.bystander = null;
    this.home = null;
    this.forgetMoment();
    this.finding = 'looking';
  }

  /** What another lock needs to know this player again; null while there is none. */
  exportIdentity(): PlayerIdentity | null {
    const who = this.identity;
    if (!who) return null;
    const at = this.home ?? this.followed;
    return at ? { ...who, size: at.size, home: { x: at.x, y: at.y, aspect: at.aspect } } : who;
  }

  /** Go on with a player from before (the last game, the last camera). */
  restoreIdentity(who: PlayerIdentity): void {
    this.leave();
    this.identity = who;
  }

  private leave(): void {
    this.followed = null;
    this.people = 0;
    this.lastT = -Infinity;
    this.now = -Infinity;
    this.gaps = [];
    this.locked = false;
    this.bystander = null;
    this.companyAt = -Infinity;
    this.forgetMoment();
  }

  private forgetMoment(): void {
    this.overlap = null;
    this.rotation = null;
    this.challenger = null;
    this.nearer = null;
    this.homeHold = null;
    this.comeback = null;
    this.claim = null;
    this.finding = null;
    this.findingSince = null;
    this.othersSince = null;
    this.mismatches = null;
    this.offCentre = false;
    this.doubt = false;
    this.hidden = false;
    this.clear = false;
  }

  /** Expire the last frame without forgetting who the game is waiting for. */
  tick(nowMs: TimestampMs, lostMs: number): void {
    this.now = Math.max(this.now, nowMs);
    if (nowMs - this.lastT <= lostMs) return;
    this.people = 0;
    this.offCentre = false;
    this.bystander = null;
    this.overlap = null;
    this.rotation = null;
    this.challenger = null;
    this.nearer = null;
    this.claim = null;
    this.comeback = null;
  }

  getView(): PlayerLockView {
    const following = this.people > 0 && this.followed?.seenAt === this.lastT;
    const since = this.followed ? this.now - this.followed.seenAt : Infinity;
    const coasting = since <= (this.doubt ? doubtMs : this.coast());
    const certainty: PlayerCertainty = this.locked
      ? coasting && !this.doubt
        ? 'sure'
        : since <= lostAfterMs
          ? 'unsure'
          : 'lost'
      : following
        ? 'sure'
        : 'lost';
    return {
      locked: this.locked,
      following,
      people: this.people,
      playerId: this.identity?.id ?? null,
      certainty,
      wait: this.locked && !coasting,
      offCentre: this.offCentre,
      finding: this.finding,
    };
  }

  /** Picks the player among the bodies of one frame. */
  pick(detections: readonly BodyDetection[], timestampMs: TimestampMs): PlayerPick {
    const t = timestampMs;
    if (t <= this.lastT) return nobody;
    const gap = t - this.lastT;
    if (Number.isFinite(gap)) this.gaps = [...this.gaps.slice(-4), gap];
    this.lastT = t;
    this.now = t;
    const bodies: Candidate[] = [];
    for (const d of detections) {
      // During a round half a body is enough to know where the player is: one shoulder hidden
      // behind somebody is no reason to lose them.
      const s =
        bodySignature(d, this.cfg) ??
        (this.locked ? bodySignature(d, { ...this.cfg, sideOn: true }) : null);
      if (s) bodies.push({ d, s });
    }
    this.people = bodies.length;
    if (bodies.length > 1) this.companyAt = t;
    this.clear = false;
    const before = this.followed;
    const seenAt = before?.seenAt ?? t;
    const picked = this.locked ? this.chooseLocked(bodies, t, gap) : this.chooseFree(bodies, t);
    if (picked.detection) {
      const other = bodies.length === 2 && bodies.find((b) => b.d !== picked.detection);
      this.bystander = other ? this.track(picked.switched ? null : this.bystander, other, t) : null;
      if (this.bystander && this.followed)
        this.bystander.bornApart ??= apart(this.bystander, this.followed, this.followed.size);
      this.doubt = false;
      this.hidden = false;
      this.comeback = null;
      this.claim = null;
      this.finding = null;
      this.findingSince = null;
      this.othersSince = null;
      this.offCentre = false;
      this.learn(picked, bodies, t, before === this.followed ? t - seenAt : 0);
    } else if (this.locked) {
      this.followOthers(bodies, t);
    }
    return picked;
  }

  // ---- title and end screens --------------------------------------------------------------

  private chooseFree(all: readonly Candidate[], t: TimestampMs): PlayerPick {
    const bodies = this.cfg.protectPlayer
      ? all.filter(({ d, s }) => Math.abs(s.x / aspectOf(d) - 0.5) <= 0.26)
      : all;
    this.offCentre = all.length > 0 && bodies.length === 0;
    const f = this.followed;
    if (!f) {
      const known = this.largest(bodies.filter((b) => this.looksLikePlayer(b, all)));
      if (known) return this.takeBack(known, t);
      const first = this.largest(bodies);
      if (!first) return nobody;
      // The player of the last game is expected: others wait a moment for them.
      this.othersSince ??= t;
      if (this.identity && t - this.othersSince <= this.cfg.switchAfterMs) return nobody;
      return this.takeNew(first, t);
    }
    const match = this.closest(all, f, t);
    const front = match && this.nearerPerson(bodies, match, t);
    if (front) return this.takeNew(front, t);
    const raiser = this.raisedChallenger(bodies, match?.s ?? null, t);
    if (raiser) return this.takeNew(raiser, t);
    if (!match) {
      if (t - f.seenAt <= this.cfg.switchAfterMs) return nobody;
      const next = this.largest(bodies);
      if (!next) return nobody;
      const same = compareColour(this.identity?.appearance, next.d.appearance) === 'same';
      return same ? this.takeBack(next, t) : this.takeNew(next, t);
    }
    this.followed = this.track(f, match, t);
    return { detection: match.d, switched: false };
  }

  /** Somebody new is the player from now on. */
  private takeNew(b: Candidate, t: TimestampMs): PlayerPick {
    const id = this.cfg.newId?.() ?? `p${++this.ids}`;
    this.identity = newIdentity(id, b.s.size);
    this.follow(b, t);
    return { detection: b.d, switched: true };
  }

  /** The player we know, found at another place or by another camera. */
  private takeBack(b: Candidate, t: TimestampMs): PlayerPick {
    this.follow(b, t);
    return { detection: b.d, switched: false, remeasure: true };
  }

  private follow(match: Candidate, t: TimestampMs): void {
    this.followed = this.track(null, match, t);
    this.overlap = null;
    this.challenger = null;
    this.nearer = null;
    this.mismatches = null;
  }

  private track(f: PersonTrack | null, b: Candidate, t: TimestampMs): PersonTrack {
    return trackPerson(f, b, t, this.cfg.sizeTauMs);
  }

  /** What is surely the player teaches what they look like: only while nobody is near. */
  private learn(
    { detection }: PlayerPick,
    bodies: readonly Candidate[],
    t: TimestampMs,
    dt: number,
  ): void {
    const f = this.followed;
    if (!f || !detection) return;
    this.identity ??= newIdentity(this.cfg.newId?.() ?? `p${++this.ids}`, f.size);
    const alone = bodies.every((b) => b.d === detection || apart(b.s, f, f.size) > nearGate);
    if (alone) this.identity = learnIdentity(this.identity, detection, dt, this.cfg.minVisibility);
    const { appearance } = this.identity;
    if (appearance) f.appearance = appearance;
    if (this.locked && alone) this.updateHome(f, t);
  }

  // ---- during a round ---------------------------------------------------------------------

  private chooseLocked(bodies: readonly Candidate[], t: TimestampMs, gap: number): PlayerPick {
    const f = this.followed;
    if (!f) {
      if (!this.identity) {
        // A round without a known player: somebody alone, or whoever holds a hand up.
        const lone = bodies.length === 1 ? bodies[0]! : this.claimed(bodies, t);
        return lone ? this.takeNew(lone, t) : nobody;
      }
      const back = this.atOldSpot(bodies, t) ?? this.claimed(bodies, t);
      return back ? this.takeBack(back, t) : nobody;
    }
    let match = this.closest(bodies, f, t);
    let turned = false;
    if (!match && bodies.length === 1) {
      match = this.shiftedAfterRotation(bodies[0]!, f, t, gap);
      turned = match !== null;
    } else this.rotation = null;
    const player = this.atHome(bodies, match, f);
    if (player) {
      this.homeHold = this.hold(this.homeHold, player, t);
      if (t - this.homeHold.since >= homeHoldMs && (this.homeHold.same || !this.shirtKnown())) {
        this.homeHold = null;
        this.follow(player, t);
        return { detection: player.d, switched: false };
      }
    } else this.homeHold = null;
    if (match && (turned || this.confirmed(match, f, t))) {
      this.followed = this.track(f, match, t);
      return { detection: match.d, switched: false };
    }
    if (match) return nobody; // seen once: the next reading decides
    this.comeback = null;
    const claimed = this.claimed(bodies, t);
    return claimed ? this.takeBack(claimed, t) : nobody;
  }

  private shirtKnown(): boolean {
    return this.identity?.appearance != null;
  }

  private verdict(b: Candidate): ColourVerdict {
    return compareColour(this.identity?.appearance, b.d.appearance);
  }

  /** The usual time between two readings, ms. */
  private pace(): number {
    const g = [...this.gaps].sort((a, b) => a - b);
    return g[Math.floor(g.length / 2)] ?? 0;
  }

  private coast(): number {
    return Math.min(coastMostMs, Math.max(coastMs, 2.2 * this.pace()));
  }

  /** Without the player: does somebody stand so near that it could be them? And where do others go? */
  private followOthers(bodies: readonly Candidate[], t: TimestampMs): void {
    if (bodies.length < 2) this.hidden = true;
    const f = this.followed;
    const other = this.bystander;
    const passer = other && this.recent(other, t) ? other : null;
    if (f) {
      const near = (p: { x: number; y: number }) => apart(p, f, f.size) <= nearGate;
      if (bodies.some((b) => near(b.s)) || (passer && near(passer))) this.doubt = true;
    }
    // Two people too alike to tell apart: both paths stay as they were.
    if (!passer || this.overlap) return;
    const cost = (b: Candidate) => this.cost(b, passer, t);
    const same = bodies
      .filter((b) => this.isBystander(b, t))
      .reduce<Candidate | null>((best, b) => (best && cost(best) <= cost(b) ? best : b), null);
    if (same && passer.seenAt < t) this.bystander = this.track(passer, same, t);
  }

  private recent(track: PersonTrack, t: TimestampMs): boolean {
    return t - track.seenAt <= Math.max(defaultBodyConfig.lostMs, 2.2 * this.pace());
  }

  /** Is this body the person who was seen beside the player a moment ago? */
  private isBystander(b: Candidate, t: TimestampMs): boolean {
    const o = this.bystander;
    return (
      !!o &&
      this.recent(o, t) &&
      apart(b.s, o, o.size) <= gateAfter(this.cfg, t - o.seenAt) &&
      sizeRatio(b.s.size, o.size) <= this.cfg.sizeRatio
    );
  }

  private hold(prev: Hold | null, b: Candidate, t: TimestampMs): Hold {
    const { x, y, size } = b.s;
    const same = this.verdict(b) === 'same';
    const goesOn =
      prev !== null &&
      t - prev.t <= Math.max(defaultBodyConfig.lostMs, 2.2 * this.pace()) &&
      apart(b.s, prev, prev.size) <= this.cfg.followGate &&
      sizeRatio(size, prev.size) <= this.cfg.sizeRatio;
    return goesOn
      ? { x, y, size, t, since: prev.since, same: prev.same || same }
      : { x, y, size, t, since: t, same };
  }

  /** After doubt or a long gap one plausible reading is not enough to steer from. */
  private confirmed(match: Candidate, f: PersonTrack, t: TimestampMs): boolean {
    const long = t - f.seenAt > Math.max(longGapMs, 2.2 * this.pace());
    if ((!this.doubt && !long) || this.clear) return true;
    this.doubt = true;
    this.comeback = this.hold(this.comeback, match, t);
    const { since, same } = this.comeback;
    if (this.shirtKnown() && !same) return false; // no colour yet is not the right colour
    // Two separate detections, beyond a burst of near-identical timestamps.
    return t - since >= (same ? 25 : plainReturnMs);
  }

  /** The player's shirt, or without one somebody alone of their size at their spot. */
  private looksLikePlayer(b: Candidate, bodies: readonly Candidate[]): boolean {
    const who = this.identity;
    if (!who) return false;
    const ratio = sizeRatio(b.s.size, who.size);
    if (who.appearance) return this.verdict(b) === 'same' && ratio <= claimSizeRatio;
    return (
      bodies.length === 1 && ratio <= homeSizeRatio && (this.finding !== null || this.onSpot(b))
    );
  }

  private onSpot(b: Candidate): boolean {
    const h = this.identity?.home;
    return (
      !!h &&
      !aspectChanged(aspectOf(b.d), h.aspect) &&
      apart(b.s, h, this.identity!.size) <= this.cfg.rejoinGate
    );
  }

  /** Nobody is followed (a new camera, or "Find me again"): is the player there anyway? */
  private atOldSpot(bodies: readonly Candidate[], t: TimestampMs): Candidate | null {
    const who = this.identity!;
    const fits = bodies.filter(
      (b) =>
        this.verdict(b) !== 'different' &&
        sizeRatio(b.s.size, who.size) <= (this.finding ? homeSizeRatio : returnSizeRatio) &&
        (this.onSpot(b) || (this.finding !== null && this.looksLikePlayer(b, bodies))),
    );
    const b = fits.length === 1 ? fits[0]! : null;
    if (!b) {
      this.comeback = null;
      return null;
    }
    this.comeback = this.hold(this.comeback, b, t);
    const { since, same } = this.comeback;
    if (this.shirtKnown() && !same) return null;
    return t - since >= (same ? 25 : plainReturnMs) ? b : null;
  }

  /**
   * "It is me": the player came back to another place and holds a hand up. Not for somebody in
   * another shirt, nor for who was seen beside the player; after the button for anybody.
   */
  private claimed(bodies: readonly Candidate[], t: TimestampMs): Candidate | null {
    if (this.finding && bodies.length) {
      this.findingSince ??= t;
      if (t - this.findingSince >= claimMs) this.finding = 'raise_hand';
    }
    const hands = bodies.filter((b) => b.s.handUp);
    const known = this.identity;
    const mine = hands.filter((b) => {
      if (this.finding || !known) return true;
      const verdict = this.verdict(b);
      if (verdict === 'different' || this.isBystander(b, t)) return false;
      const ratio = sizeRatio(b.s.size, this.followed?.size ?? known.size);
      if (ratio > (verdict === 'same' ? claimSizeRatio : this.cfg.sizeRatio)) return false;
      return bodies.every(
        (o) => o === b || (verdict === 'same' && this.verdict(o) === 'different'),
      );
    });
    const b = mine.length === 1 ? mine[0]! : null;
    if (!b) {
      this.claim = null;
      return null;
    }
    this.claim = this.hold(this.claim, b, t);
    if (t - this.claim.since < claimMs) return null;
    // The button was pressed and somebody in another shirt says it is them (a jacket came off).
    if (known && this.verdict(b) === 'different')
      this.identity = { ...newIdentity(known.id, b.s.size) };
    this.home = null;
    return b;
  }

  /**
   * The lock is far from where the player stands (or lost them there) while someone of the
   * player's size stands at that spot: that is the player, and the lock followed a passer.
   */
  private atHome(
    bodies: readonly Candidate[],
    match: Candidate | null,
    f: PersonTrack,
  ): Candidate | null {
    const h = this.home;
    if (!h) return null;
    const far = (p: { x: number; y: number }) => apart(p, h, h.size);
    if (far(match?.s ?? f) <= awayGate) return null;
    let best: Candidate | null = null;
    for (const b of bodies) {
      if (b === match || aspectChanged(aspectOf(b.d), h.aspect)) continue;
      if (far(b.s) > this.cfg.rejoinGate || sizeRatio(b.s.size, h.size) > homeSizeRatio) continue;
      const verdict = this.verdict(b);
      if (verdict === 'different') continue;
      if (match) {
        // The one being followed wears the player's shirt, and this one does not.
        if (this.verdict(match) === 'same' && verdict !== 'same') continue;
        // Only somebody who turned up at the spot, away from the one being followed, was hidden
        // there. Who walked up to it, or stepped out from behind the player, is a spectator.
        const o = this.bystander;
        if (o && (far({ x: o.bornX, y: o.bornY }) > 1 || (o.bornApart ?? 0) < 1)) continue;
      }
      if (!best || far(b.s) < far(best.s)) best = b;
    }
    return best;
  }

  private updateHome(s: PersonTrack, t: TimestampMs): void {
    const h = this.home;
    if (!h || aspectChanged(s.aspect, h.aspect)) {
      this.home = { x: s.x, y: s.y, size: s.size, aspect: s.aspect, t };
      return;
    }
    // Not while the lock may have been carried off: the spot is how it finds back.
    if (this.homeHold) return;
    const k = 1 - Math.exp(-Math.min(t - h.t, defaultBodyConfig.lostMs) / homeTauMs);
    h.x += (s.x - h.x) * k;
    h.y += (s.y - h.y) * k;
    h.size += (s.size - h.size) * k;
    h.t = t;
  }

  /** Compare the player's position in the new picture before passing it to BodyMotion. */
  private rotatedCost(
    s: BodySignature,
    f: PersonTrack,
    ratio: number,
    maxRatio = this.cfg.sizeRatio,
  ): number {
    // Some cameras crop to maintain the subject size. Others swap width and height,
    // changing all distances from the centre by the old/new frame height ratio.
    const crop =
      sizeRatio(s.size, f.size) <= maxRatio
        ? Math.hypot(s.x - f.x * ratio, s.y - f.y) / f.size
        : Infinity;
    const scale = Math.sqrt(ratio);
    const size = f.size * scale;
    if (sizeRatio(s.size, size) > maxRatio) return crop;
    const x = (f.x - f.aspect / 2) * scale + (f.aspect * ratio) / 2;
    const y = (f.y - 0.5) * scale + 0.5;
    return Math.min(crop, Math.hypot(s.x - x, s.y - y) / size);
  }

  /** A phone turn may shift the aim. Extend the gate to at most one torso for a lone,
   * steady player, with a tighter size check than during normal movement. */
  private shiftedAfterRotation(
    candidate: Candidate,
    f: PersonTrack,
    t: TimestampMs,
    gap: number,
  ): Candidate | null {
    const previous = this.rotation;
    this.rotation = null;
    if (this.verdict(candidate) === 'different') return null;
    const { s } = candidate;
    const aspect = aspectOf(candidate.d);
    const ratio = aspect / f.aspect;
    if (Math.abs(ratio - 1) <= 0.02) return null;
    const { stillTolerance, lostMs } = defaultBodyConfig;
    const maxRatio = Math.min(this.cfg.sizeRatio, 1 + stillTolerance);
    if (this.rotatedCost(s, f, ratio, maxRatio) > Math.min(1, this.cfg.rejoinGate)) return null;
    const stable =
      previous &&
      previous.aspect === aspect &&
      gap <= lostMs &&
      Math.hypot(s.x - previous.s.x, s.y - previous.s.y, s.size - previous.s.size) <=
        previous.s.size * stillTolerance;
    if (stable && t - previous.since >= rotationHoldMs) return candidate;
    this.rotation = stable ? previous : { s, aspect, since: t };
    return null;
  }

  /**
   * Whether a body's shirt rules it out. With nobody else about and the player never out of sight, a
   * different colour is the light: only when it stays different is it somebody else.
   */
  private otherShirt(b: Candidate, f: PersonTrack, company: boolean, t: TimestampMs): boolean {
    const verdict = this.verdict(b);
    if (verdict !== 'different') {
      if (verdict !== 'unknown') this.mismatches = null;
      return false;
    }
    if (company || this.doubt || t - f.seenAt > this.coast()) {
      // Unlocked and side by side the nearer path decides, as people pick up each other's light.
      return this.locked || !company;
    }
    this.mismatches ??= { count: 0, since: t };
    this.mismatches.count++;
    return this.mismatches.count >= mismatchReadings && t - this.mismatches.since >= mismatchMs;
  }

  /** A lone result during occlusion can be the passer. Keep following their
   * path even outside the player's gate. A tie leaves both paths unchanged. */
  private singleCandidate(
    b: Candidate,
    f: PersonTrack,
    other: PersonTrack | null,
    eligible: boolean,
    t: TimestampMs,
  ): Candidate | null {
    if (!other || sizeRatio(b.s.size, other.size) > this.cfg.sizeRatio) return eligible ? b : null;
    const cost = eligible ? this.cost(b, f, t) : Infinity;
    const alternative = this.cost(b, other, t);
    if (alternative + MATCH_MARGIN < cost) this.bystander = this.track(other, b, t);
    return cost + MATCH_MARGIN < alternative ? b : null;
  }

  private cost(b: Candidate, f: PersonTrack, t: TimestampMs): number {
    const reversing = f === this.followed;
    return pathCost(b.s, f, t, this.cfg.rejoinGate, reversing) + looksCost(b, f);
  }

  /** Gate by actual displacement. Prediction only ranks competing detections. */
  private closest(bodies: readonly Candidate[], f: PersonTrack, t: TimestampMs): Candidate | null {
    const c = this.cfg;
    const dt = t - f.seenAt;
    const ratio = bodies.length ? aspectOf(bodies[0]!.d) / f.aspect : 1;
    const rotated = bodies.length > 0 && aspectChanged(ratio, 1);
    const gate = rotated ? c.followGate : gateAfter(c, dt);
    const overlap = rotated ? null : this.overlap;
    this.overlap = null;
    const other =
      this.locked && !rotated && this.bystander && this.recent(this.bystander, t)
        ? this.bystander
        : null;
    const company = bodies.length > 1 || other !== null || t - this.companyAt <= companyMs;
    // Taken back after somebody was in the way, or after a while: then the size must fit better.
    const returning = this.locked && (this.doubt || dt > Math.max(longGapMs, 2.2 * this.pace()));
    const largestChange = returning ? returnSizeRatio : c.sizeRatio;
    let best: Candidate | null = null;
    let second: Candidate | null = null;
    let bestCost = Infinity;
    let secondCost = Infinity;
    for (const b of bodies) {
      const s = b.s;
      const distance = rotated ? this.rotatedCost(s, f, ratio) : apart(s, f, f.size);
      const sizeFits =
        sizeRatio(s.size, f.size) <= largestChange ||
        (returning && this.home !== null && sizeRatio(s.size, this.home.size) <= largestChange);
      if (this.otherShirt(b, f, company, t)) continue;
      const shape = this.identity
        ? shapeGap(this.identity.proportions, proportionsOf(b.d, c.minVisibility))
        : 0;
      const reach =
        returning && dt <= reachMs && this.verdict(b) === 'same'
          ? Math.min(reachMost, c.rejoinGate + (reachPerSecond * dt) / 1000)
          : 0;
      const eligible =
        distance <= Math.max(gate, reach) && (rotated || sizeFits) && !(returning && shape >= 1);
      if (bodies.length === 1) return this.singleCandidate(b, f, other, eligible, t);
      if (!eligible) continue;
      let cost = rotated ? distance : pathCost(s, f, t, c.rejoinGate, f === this.followed);
      if (overlap && !other && dt <= defaultBodyConfig.lostMs) {
        // Which candidate's path passed through a shoulder position in the ambiguous frame?
        const fraction = (overlap.t - f.seenAt) / dt;
        const x = f.x + (s.x - f.x) * fraction;
        const y = f.y + (s.y - f.y) * fraction;
        const error = Math.min(
          Math.hypot(overlap.first.x - x, overlap.first.y - y),
          Math.hypot(overlap.second.x - x, overlap.second.y - y),
        );
        cost = 0.2 * cost + error / ((1 - fraction) * f.size);
      }
      cost += looksCost(b, f) + shape * shapeWeight;
      if (other && bodies.length === 2) {
        // Compare both complete assignments. Nearest to the old player position
        // alone picks the passer when the two exchange places between samples.
        cost += this.cost(bodies[bodies[0] === b ? 1 : 0]!, other, t);
      }
      if (cost < bestCost) {
        second = best;
        secondCost = bestCost;
        best = b;
        bestCost = cost;
      } else if (cost < secondCost) {
        second = b;
        secondCost = cost;
      }
    }
    if (this.locked && best && second) {
      const a = best.s;
      const b = second.s;
      const touching = apart(a, b, f.size) < 0.5;
      const uncertain = secondCost - bestCost < MATCH_MARGIN;
      const noDirection = Math.hypot(f.vx, f.vy) * dt < 0.08 * f.size;
      if (uncertain || (!other && !overlap && touching && noDirection && dt <= PREDICTION_MS)) {
        // Hold the previous pose briefly instead of starting a move from the wrong body.
        this.overlap = { first: a, second: b, t };
        return null;
      }
    }
    if (best && bodies.length === 2) {
      const rest = bodies[bodies[0] === best ? 1 : 0]!;
      this.clear =
        (this.verdict(best) === 'same' && this.verdict(rest) === 'different') ||
        ((other !== null || overlap !== null) &&
          secondCost - bestCost > (this.hidden ? clearMargin : MATCH_MARGIN));
    }
    return best;
  }

  private largest<B extends { s: BodySignature }>(bodies: readonly B[]): B | null {
    let best: B | null = null;
    for (const b of bodies) if (!best || b.s.size > best.s.size) best = b;
    return best;
  }

  /** Someone who stands clearly nearer the camera than the followed person, for a while. */
  private nearerPerson(
    bodies: readonly Candidate[],
    player: Candidate,
    t: TimestampMs,
  ): Candidate | null {
    const front = this.largest(bodies);
    if (!front || front === player || front.s.size < player.s.size * this.cfg.nearerSize) {
      this.nearer = null;
      return null;
    }
    const { x, y, size } = front.s;
    const prev = this.nearer;
    const same =
      prev !== null &&
      Math.hypot(x - prev.x, y - prev.y) <= this.cfg.followGate * prev.size &&
      sizeRatio(size, prev.size) <= this.cfg.sizeRatio;
    this.nearer = { x, y, size, since: same ? prev.since : t };
    return t - this.nearer.since >= this.cfg.nearerMs ? front : null;
  }

  /** Someone other than the followed person who has held a hand up long enough. */
  private raisedChallenger<B extends { s: BodySignature }>(
    bodies: readonly B[],
    player: BodySignature | null,
    t: TimestampMs,
  ): B | null {
    if (player?.handUp) {
      this.challenger = null; // the player is starting the game themselves
      return null;
    }
    const prev = this.challenger;
    let found: B | null = null;
    for (const b of bodies) {
      if (b.s === player || !b.s.handUp) continue;
      if (player && b.s.size < player.size * this.cfg.raiseMinSize) continue;
      // The same person as last frame, if they are near where the hand was raised.
      if (prev && Math.hypot(b.s.x - prev.x, b.s.y - prev.y) <= this.cfg.followGate * prev.size) {
        found = b;
        break;
      }
      found ??= b;
    }
    if (!found) {
      this.challenger = null;
      return null;
    }
    const s = found.s;
    const same =
      prev !== null &&
      Math.hypot(s.x - prev.x, s.y - prev.y) <= this.cfg.followGate * prev.size &&
      sizeRatio(s.size, prev.size) <= this.cfg.sizeRatio;
    this.challenger = { x: s.x, y: s.y, size: s.size, since: same ? prev.since : t };
    return t - this.challenger.since >= this.cfg.raiseSwitchMs ? found : null;
  }
}
