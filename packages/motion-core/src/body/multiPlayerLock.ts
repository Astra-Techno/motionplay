/**
 * Several players at once, each with their own place: who is who in every reading of the camera.
 *
 * - Unlocked (before a round): the place decides. Whoever stands on the left is the left player.
 *   Somebody who walks over to the other side takes their id along.
 * - Locked (the round): the seat belongs to the person, wherever they walk. When two people come so
 *   near to each other, or hide each other, that they could have been exchanged, only what they look
 *   like (shirt, size) may tell them apart. If that says nothing, **both are `unsure`** until it is
 *   known again. Nobody is ever guessed.
 *
 * Who is unsure is found again by their shirt. Two people who look alike go back to their own sides
 * and hold a hand up: then the place decides once more, and they know it (`sorted`).
 *
 * Bodies are measured exactly as `PlayerLock` does it (`personMatch.ts`, `playerIdentity.ts`). Pure;
 * time comes with each reading. No game uses this yet (TWO_PLAYER_ARCHITECTURE.md).
 */
import type { TimestampMs } from '../types';
import { appearanceDistance, compareColour } from './appearance';
import { defaultBodyConfig } from './config';
import {
  PREDICTION_MS,
  apart,
  aspectChanged,
  aspectOf,
  bodySignature,
  gateAfter,
  sizeRatio,
  trackPerson,
  type Candidate,
  type PersonTrack,
} from './personMatch';
import {
  learnIdentity,
  newIdentity,
  type PlayerCertainty,
  type PlayerIdentity,
} from './playerIdentity';
import { defaultPlayerLockConfig, type PlayerLockConfig } from './playerLock';
import type { BodyDetection } from './types';

export interface PlayerZone {
  /** Share of the camera's own (unmirrored) picture across, 0..1, both included. */
  readonly minX: number;
  readonly maxX: number;
}

export interface MultiPlayerLockConfig extends PlayerLockConfig {
  /** How many players at once (1..4). */
  readonly slots: number;
  /** Where each of them stands before the round, and raises a hand when asked who is who. */
  readonly zones?: readonly PlayerZone[];
  /** An empty place is taken by a raised hand only (default: by whoever stands there). */
  readonly requireHandClaim?: boolean;
}

export interface SlotPick {
  readonly slot: number;
  readonly detection: BodyDetection | null;
  /** Another person has this place from this reading on: measure them from scratch. */
  readonly switched: boolean;
  /** The same person after a break or at another place: measure how they stand again. */
  readonly remeasure: boolean;
  readonly following: boolean;
  /** The player of this place; null until somebody took it. */
  readonly playerId: string | null;
  readonly certainty: PlayerCertainty;
  /** They could be one of several people: nobody is followed until that is known again. */
  readonly mixed: boolean;
  /** Their own side of the picture and a raised hand would settle it. */
  readonly ask: 'raise_hand' | null;
  /** In this reading the raised hands on both sides said who is who, not what was seen. */
  readonly sorted: boolean;
}

/** Errors up to this (torso lengths), plus what somebody can speed up in the time, say nothing. */
const pathSlack = 0.45;
/** Torso lengths per second per second: a strong push off, about 12 m/s². */
const pushOff = 27;
/** What each such length beyond it costs. */
const pathWeight = 1;
/** One way to see it must be this much better than every other one. */
const clearCost = 0.35;
const sizeSlack = 0.1;
const sizeWeight = 1.2;
/** Size says who is who only for a short while: then they may stand nearer or farther away. */
const sizeKnownMs = 1000;
/** The pose model sometimes finds one person twice. */
const twiceApart = 0.25;
/** Nobody near, just a missed reading: still taken for seen, or for two readings of a slow camera. */
const coastMs = 250;
const coastMostMs = 1200;
const nearGate = 1.5;
const lostAfterMs = 1000;
/** A found player must be seen twice, and this long. */
const sureAgainMs = 60;
/** Without colours: back at the very place, this soon, of the same size, this long. */
const plainGate = 0.6;
const plainWithinMs = 3000;
const plainMs = 150;
const plainSize = 1.25;
const claimMs = 600;
const claimGapMs = 400;
/** Nobody is asked for a hand before the camera had its chance. */
const askAfterMs = 800;
/** Two bodies this far apart (torso lengths) hide nothing of each other. */
const separate = 1;
/** A step over the line does not change sides at once. */
const lineSlack = 0.04;

interface Hold {
  since: TimestampMs;
  t: TimestampMs;
  /** Which bodies it is about; something else starts it again. */
  key: string;
}

interface Member {
  who: PlayerIdentity;
  track: PersonTrack;
  /** Since when it could be somebody else; null while there is no such doubt. */
  mixedAt: TimestampMs | null;
  /** They were mixed up with a stranger: the place alone is no proof any more. */
  doubtPlace: boolean;
  /** Somebody was so near when they were last seen that they may be hidden. */
  near: boolean;
  /** Where the pose was measured. */
  measured: { readonly x: number; readonly y: number };
  sureAt: TimestampMs;
  claim: Hold | null;
  comeback: Hold | null;
}

/** Somebody in the picture who does not play. */
interface Stranger {
  track: PersonTrack;
  /** Seen in the same reading as these players, so they are none of them. */
  readonly not: Set<number>;
}

type Path = PersonTrack;
type Look = { readonly appearance?: PlayerIdentity['appearance']; readonly size: number };

const inZone = (x: number, z: PlayerZone | undefined, slack = 0): boolean =>
  !z || (x >= z.minX - slack && x <= z.maxX + slack);

const acrossOf = (b: Candidate): number => b.s.x / aspectOf(b.d);

/** How badly a body fits somebody's path; nothing while it is within what people can do. */
function pathMisfit(b: Candidate, f: Path, t: TimestampMs): number {
  const dt = t - f.seenAt;
  const ms = Math.min(dt, PREDICTION_MS);
  const went = { x: f.x + f.vx * ms, y: f.y + f.vy * ms };
  const miss = Math.min(
    apart(b.s, went, f.size),
    // Seen only once yet, so no direction: a walk starts anywhere.
    f.vx || f.vy ? Infinity : apart(b.s, f, f.size),
  );
  const allowed = pathSlack + (pushOff * (dt / 1000) ** 2) / 2;
  return Math.max(0, miss / allowed - 1) * pathWeight;
}

function looksMisfit(b: Candidate, f: Look, sizeCounts: boolean): number {
  const colour =
    f.appearance && b.d.appearance ? appearanceDistance(f.appearance, b.d.appearance) : 0;
  const size = sizeCounts
    ? Math.max(0, Math.abs(Math.log(b.s.size / f.size)) - sizeSlack) * sizeWeight
    : 0;
  return colour + size;
}

interface Answer {
  /** Body index per row, -1 for nobody. */
  readonly of: readonly number[];
  /** Rows for which another way to see it is about as good. */
  readonly open: readonly boolean[];
}

/**
 * All ways to hand the bodies out, where a cost of `Infinity` is impossible. As many bodies as
 * possible have to be somebody we know; then the cheapest way wins. A row is `open` when a way that
 * gives it another body is not clearly worse.
 */
function handOut(costs: readonly (readonly number[])[], bodies: number): Answer {
  const rows = costs.length;
  const ways: { of: number[]; cost: number; known: number }[] = [];
  const of = new Array<number>(rows).fill(-1);
  const used = new Array<boolean>(bodies).fill(false);
  const walk = (row: number, cost: number, known: number): void => {
    if (row === rows) {
      ways.push({ of: [...of], cost, known });
      return;
    }
    of[row] = -1;
    walk(row + 1, cost, known);
    for (let b = 0; b < bodies; b++) {
      const c = costs[row]![b]!;
      if (used[b] || !Number.isFinite(c)) continue;
      used[b] = true;
      of[row] = b;
      walk(row + 1, cost + c, known + 1);
      used[b] = false;
      of[row] = -1;
    }
  };
  walk(0, 0, 0);
  const most = Math.max(...ways.map((w) => w.known));
  const full = ways.filter((w) => w.known === most);
  const best = full.reduce((a, b) => (b.cost < a.cost ? b : a));
  return {
    of: best.of,
    open: best.of.map((b, row) =>
      full.some((w) => w.of[row] !== b && w.cost - best.cost < clearCost),
    ),
  };
}

export class MultiPlayerLock {
  private readonly cfg: MultiPlayerLockConfig;
  private readonly slots: (Member | null)[];
  private strangers: Stranger[] = [];
  private readonly claimSince: (TimestampMs | null)[];
  private ids = 0;
  private locked = false;
  private finding = false;
  private lastT = -Infinity;
  private now = -Infinity;
  private gaps: number[] = [];
  private seen = 0;
  /** The players of the last round: the same shirt gets the same id again. */
  private known: PlayerIdentity[] = [];
  private picks: SlotPick[];

  constructor(config: Partial<MultiPlayerLockConfig> = {}) {
    const slots = Math.min(4, Math.max(1, config.slots ?? 2));
    this.cfg = { ...defaultPlayerLockConfig, ...config, slots };
    this.slots = new Array<Member | null>(slots).fill(null);
    this.claimSince = new Array<TimestampMs | null>(slots).fill(null);
    this.picks = this.slots.map((_, slot) => this.report(slot));
  }

  /** From now on the places belong to the people who have them. */
  lock(): void {
    this.locked = true;
    this.claimSince.fill(null);
  }

  unlock(): void {
    this.locked = false;
    this.finding = false;
    this.claimSince.fill(null);
  }

  /** Everybody is forgotten. */
  reset(): void {
    this.slots.fill(null);
    this.strangers = [];
    this.claimSince.fill(null);
    this.known = [];
    this.locked = false;
    this.finding = false;
    this.lastT = -Infinity;
    this.now = -Infinity;
    this.gaps = [];
    this.seen = 0;
    this.picks = this.slots.map((_, slot) => this.report(slot));
  }

  /**
   * "Find us again": whoever is missing may come back in another shirt. The raised hand on their
   * own side is enough then.
   */
  findPlayers(): void {
    if (this.locked) this.finding = true;
  }

  isLocked(): boolean {
    return this.locked;
  }

  getIdentity(slot: number): PlayerIdentity | null {
    return this.slots[slot]?.who ?? null;
  }

  /** Bodies in the last reading, everybody counted once. */
  get people(): number {
    return this.seen;
  }

  /** The last answer, with the time that has gone by since. */
  getPicks(): readonly SlotPick[] {
    return this.picks;
  }

  /** No reading came: somebody silent for too long is not sure any more. */
  tick(nowMs: TimestampMs): void {
    if (!(nowMs > this.now)) return;
    this.now = nowMs;
    this.picks = this.picks.map((p) => {
      const now = this.report(p.slot);
      return now.certainty === p.certainty && now.ask === p.ask ? p : now;
    });
  }

  /** One reading: the body of every player, or null where that is not sure. */
  pick(detections: readonly BodyDetection[], timestampMs: TimestampMs): SlotPick[] {
    const t = timestampMs;
    if (!(t > this.lastT)) return this.slots.map((_, slot) => this.report(slot));
    const gap = t - this.lastT;
    if (Number.isFinite(gap)) this.gaps = [...this.gaps.slice(-4), gap];
    this.lastT = t;
    this.now = Math.max(this.now, t);
    const bodies = this.read(detections);
    this.seen = bodies.length;
    const taken: (Partial<SlotPick> & { body: Candidate })[] = [];
    if (this.locked) this.pickLocked(bodies, t, taken);
    else this.pickFree(bodies, t, taken);
    this.picks = this.slots.map((_, slot) => {
      const got = taken.find((p) => p.slot === slot);
      return { ...this.report(slot), ...(got ? { ...got, detection: got.body.d } : {}) };
    });
    for (const p of this.picks) delete (p as { body?: unknown }).body;
    return [...this.picks];
  }

  // ---- reading ------------------------------------------------------------------------------

  private read(detections: readonly BodyDetection[]): Candidate[] {
    const bodies: Candidate[] = [];
    for (const d of detections) {
      const s =
        bodySignature(d, this.cfg) ??
        (this.locked ? bodySignature(d, { ...this.cfg, sideOn: true }) : null);
      if (!s) continue;
      const twice = bodies.some(
        (b) =>
          apart(b.s, s, s.size) < twiceApart &&
          sizeRatio(b.s.size, s.size) < 1.3 &&
          compareColour(b.d.appearance, d.appearance) !== 'different',
      );
      if (!twice) bodies.push({ d, s });
    }
    return bodies;
  }

  private pace(): number {
    const g = [...this.gaps].sort((a, b) => a - b);
    return g[Math.floor(g.length / 2)] ?? 0;
  }

  private recent(f: Path, t: TimestampMs): boolean {
    return t - f.seenAt <= Math.max(defaultBodyConfig.lostMs, 2.2 * this.pace());
  }

  /** Could this body be them, by place and size? */
  private reaches(f: Path, b: Candidate, t: TimestampMs): boolean {
    const dt = t - f.seenAt;
    if (aspectChanged(aspectOf(b.d), f.aspect)) return false;
    if (sizeRatio(b.s.size, f.size) > this.cfg.sizeRatio) return false;
    const gate = Math.max(
      gateAfter({ ...this.cfg, rejoinGate: Infinity }, dt),
      pathSlack + (pushOff * (dt / 1000) ** 2) / 2,
    );
    const went = { x: f.x + f.vx * dt, y: f.y + f.vy * dt };
    return Math.min(apart(b.s, f, f.size), apart(b.s, went, f.size)) <= gate;
  }

  private differs(m: Member, b: Candidate): boolean {
    return compareColour(m.who.appearance, b.d.appearance) === 'different';
  }

  /** Follows everybody whose body is beyond doubt. */
  private followSure(
    bodies: readonly Candidate[],
    t: TimestampMs,
  ): { sure: Map<number, Candidate>; open: number[]; strangers: Map<Stranger, Candidate> } {
    const rows: { slot: number | null; stranger: Stranger | null; track: Path; look: Look }[] = [];
    this.slots.forEach((m, slot) => {
      if (!m || m.mixedAt !== null || !this.recent(m.track, t)) return;
      rows.push({
        slot,
        stranger: null,
        track: m.track,
        look: { appearance: m.who.appearance, size: m.track.size },
      });
    });
    const light = this.otherLight(rows, bodies, t);
    this.strangers = this.strangers.filter((s) => this.recent(s.track, t));
    for (const s of this.strangers)
      rows.push({ slot: null, stranger: s, track: s.track, look: s.track });
    const sure = new Map<number, Candidate>();
    const strangers = new Map<Stranger, Candidate>();
    const open: number[] = [];
    if (!rows.length || !bodies.length) return { sure, open, strangers };
    const costs = rows.map(({ slot, track, look }) =>
      bodies.map((b) => {
        if (!this.reaches(track, b, t)) return Infinity;
        if (!light && slot !== null && this.locked && this.differs(this.slots[slot]!, b))
          return Infinity;
        return pathMisfit(b, track, t) + looksMisfit(b, look, true);
      }),
    );
    const answer = handOut(costs, bodies.length);
    rows.forEach(({ slot, stranger }, row) => {
      const at = answer.of[row]!;
      if (slot !== null && answer.open[row]) open.push(slot);
      else if (at >= 0 && slot !== null) sure.set(slot, bodies[at]!);
      else if (at >= 0 && stranger) strangers.set(stranger, bodies[at]!);
    });
    if (light)
      for (const [slot] of sure) {
        const m = this.slots[slot]!;
        m.who = { ...m.who, appearance: null, samples: 0 };
      }
    return { sure, open, strangers };
  }

  /**
   * Every player looks different in the same moment, each alone at their own place: somebody switched
   * the light. Nobody takes two places at once.
   */
  private otherLight(
    rows: readonly { slot: number | null; track: Path }[],
    bodies: readonly Candidate[],
    t: TimestampMs,
  ): boolean {
    const members = this.slots.filter((m) => m !== null);
    if (members.length < 2 || rows.length !== members.length) return false;
    const used = new Set<Candidate>();
    for (const { slot, track } of rows) {
      const near = bodies.filter((b) => this.reaches(track, b, t));
      if (near.length !== 1 || used.has(near[0]!)) return false;
      used.add(near[0]!);
      if (!this.differs(this.slots[slot!]!, near[0]!)) return false;
      if (members.some((m) => compareColour(m!.who.appearance, near[0]!.d.appearance) === 'same'))
        return false;
    }
    return true;
  }

  private follow(
    slot: number,
    b: Candidate,
    bodies: readonly Candidate[],
    t: TimestampMs,
  ): { remeasure: boolean } {
    const m = this.slots[slot]!;
    const away = t - m.track.seenAt;
    const broke = m.mixedAt !== null || !this.recent(m.track, t);
    m.track = trackPerson(broke ? null : m.track, b, t, this.cfg.sizeTauMs);
    m.near = bodies.some((o) => o !== b && apart(o.s, b.s, m.track.size) <= nearGate);
    if (!m.near) m.who = learnIdentity(m.who, b.d, broke ? 0 : away, this.cfg.minVisibility);
    if (m.who.appearance) m.track.appearance = m.who.appearance;
    m.who = {
      ...m.who,
      size: m.track.size,
      home: { x: m.track.x, y: m.track.y, aspect: m.track.aspect },
    };
    m.mixedAt = null;
    m.doubtPlace = false;
    m.sureAt = t;
    m.claim = null;
    m.comeback = null;
    const moved = broke && apart(b.s, m.measured, m.track.size) > 1;
    if (moved) m.measured = { x: b.s.x, y: b.s.y };
    return { remeasure: moved };
  }

  private takeNew(slot: number, b: Candidate, who: PlayerIdentity, t: TimestampMs): void {
    this.slots[slot] = {
      who,
      track: trackPerson(null, b, t, this.cfg.sizeTauMs),
      mixedAt: null,
      doubtPlace: false,
      near: false,
      measured: { x: b.s.x, y: b.s.y },
      sureAt: t,
      claim: null,
      comeback: null,
    };
  }

  // ---- before a round: the place decides ----------------------------------------------------

  private pickFree(
    bodies: readonly Candidate[],
    t: TimestampMs,
    taken: (Partial<SlotPick> & { body: Candidate })[],
  ): void {
    const { sure, open } = this.followSure(bodies, t);
    for (const slot of open) this.slots[slot] = null; // two alike at the line: start over
    const used = new Set<Candidate>();
    const moving: { m: Member; body: Candidate; from: number }[] = [];
    for (const [slot, b] of sure) {
      this.follow(slot, b, bodies, t);
      if (inZone(acrossOf(b), this.cfg.zones?.[slot], lineSlack)) {
        used.add(b);
        taken.push({ slot, body: b, following: true });
      } else {
        moving.push({ m: this.slots[slot]!, body: b, from: slot });
        this.slots[slot] = null;
      }
    }
    for (const { m, body } of moving) {
      const to = this.slots.findIndex(
        (now, slot) => now === null && inZone(acrossOf(body), this.cfg.zones?.[slot]),
      );
      if (to < 0) {
        this.remember(m.who);
        continue;
      }
      this.slots[to] = m;
      used.add(body);
      taken.push({ slot: to, body, following: true, switched: true });
    }
    for (let slot = 0; slot < this.slots.length; slot++) {
      const m = this.slots[slot];
      if (m && t - m.track.seenAt <= this.cfg.switchAfterMs) continue;
      const here = bodies.filter(
        (b) => !used.has(b) && inZone(acrossOf(b), this.cfg.zones?.[slot]),
      );
      const ready = this.cfg.requireHandClaim ? here.filter((b) => b.s.handUp) : here;
      if (!ready.length) {
        this.claimSince[slot] = null;
        continue;
      }
      const body = ready.reduce((a, b) => (b.s.size > a.s.size ? b : a));
      if (this.cfg.requireHandClaim) {
        this.claimSince[slot] ??= t;
        if (t - this.claimSince[slot]! < this.cfg.raiseSwitchMs) continue;
      }
      if (m) this.remember(m.who);
      used.add(body);
      this.claimSince[slot] = null;
      this.takeNew(slot, body, this.whoIs(body), t);
      this.follow(slot, body, bodies, t);
      taken.push({ slot, body, following: true, switched: true });
    }
  }

  private remember(who: PlayerIdentity): void {
    this.known = [who, ...this.known.filter((k) => k.id !== who.id)].slice(0, this.cfg.slots);
  }

  /** The id from before when exactly one known player wore this shirt, else a new one. */
  private whoIs(b: Candidate): PlayerIdentity {
    const here = new Set(this.slots.map((m) => m?.who.id));
    const fits = this.known.filter(
      (k) => !here.has(k.id) && compareColour(k.appearance, b.d.appearance) === 'same',
    );
    if (fits.length === 1) {
      this.known = this.known.filter((k) => k !== fits[0]);
      return { ...fits[0]!, size: b.s.size };
    }
    return newIdentity(this.cfg.newId?.() ?? `p${++this.ids}`, b.s.size);
  }

  // ---- during a round: the person decides ---------------------------------------------------

  private pickLocked(
    bodies: readonly Candidate[],
    t: TimestampMs,
    taken: (Partial<SlotPick> & { body: Candidate })[],
  ): void {
    // A turned phone shows everybody at another place.
    for (const m of this.slots)
      if (m && bodies.some((b) => aspectChanged(aspectOf(b.d), m.track.aspect)) && !m.mixedAt)
        m.mixedAt = t;
    const { sure, open, strangers } = this.followSure(bodies, t);
    if (open.length) {
      for (const slot of open) {
        const m = this.slots[slot]!;
        m.mixedAt = t;
        m.doubtPlace = open.length < 2;
      }
      // The strangers near them may be them.
      this.strangers = this.strangers.filter((s) => strangers.has(s));
    }
    const used = new Set<Candidate>();
    const take = (slot: number, body: Candidate, sorted = false): void => {
      const { remeasure } = this.follow(slot, body, bodies, t);
      used.add(body);
      taken.push({ slot, body, following: true, remeasure, sorted });
    };
    for (const [slot, b] of sure) take(slot, b);
    for (const [s, b] of strangers) s.track = trackPerson(s.track, b, t, this.cfg.sizeTauMs);

    const free = bodies.filter((b) => !used.has(b));
    if (open.length === 0 && free.length) {
      const notPlaying = (b: Candidate, slot: number): boolean =>
        !this.finding && [...strangers].some(([s, body]) => body === b && s.not.has(slot));
      for (const { slot, body, sorted } of this.findMissing(free, notPlaying, t)) {
        take(slot, body, sorted);
        // They were no stranger after all.
        this.strangers = this.strangers.filter((s) => strangers.get(s) !== body);
      }
    }
    // Everybody else in the picture, and whom they were seen beside.
    for (const b of bodies) {
      if (used.has(b) || open.length) continue;
      let s = [...strangers].find(([, body]) => body === b)?.[0];
      if (!s) {
        s = { track: trackPerson(null, b, t, this.cfg.sizeTauMs), not: new Set() };
        this.strangers.push(s);
      }
      for (const { slot } of taken) s.not.add(slot!);
    }
    for (const m of this.slots)
      if (
        m &&
        m.track.seenAt < t &&
        bodies.some((b) => apart(b.s, m.track, m.track.size) < nearGate)
      )
        m.near = true;
    if (this.finding && this.slots.every((m) => !m || m.sureAt === t)) this.finding = false;
  }

  private missing(t: TimestampMs): { slot: number; m: Member }[] {
    const out: { slot: number; m: Member }[] = [];
    this.slots.forEach((m, slot) => {
      if (m && (m.mixedAt !== null || (m.track.seenAt < t && !this.recent(m.track, t))))
        out.push({ slot, m });
    });
    return out;
  }

  private findMissing(
    free: readonly Candidate[],
    notPlaying: (b: Candidate, slot: number) => boolean,
    t: TimestampMs,
  ): { slot: number; body: Candidate; sorted: boolean }[] {
    const missing = this.missing(t);
    if (!missing.length) return [];
    const apartFromAll = (b: Candidate): boolean =>
      free.every((o) => o === b || apart(o.s, b.s, Math.min(o.s.size, b.s.size)) > separate);
    const found: { slot: number; body: Candidate; sorted: boolean }[] = [];

    // 1. By what they look like. Only bodies that stand clear of each other.
    const costs = missing.map(({ slot, m }) =>
      free.map((b) => {
        if (this.finding || notPlaying(b, slot) || !apartFromAll(b)) return Infinity;
        const verdict = compareColour(m.who.appearance, b.d.appearance);
        if (verdict === 'different') return Infinity;
        const justNow = m.mixedAt !== null && t - m.mixedAt <= sizeKnownMs;
        const fits =
          sizeRatio(b.s.size, m.track.size) <= this.cfg.sizeRatio &&
          (verdict === 'same' ||
            (justNow && !m.doubtPlace) ||
            (!m.doubtPlace &&
              m.mixedAt === null &&
              m.who.appearance === null &&
              t - m.track.seenAt <= plainWithinMs &&
              sizeRatio(b.s.size, m.track.size) <= plainSize &&
              apart(b.s, m.track, m.track.size) <= plainGate));
        return fits
          ? looksMisfit(b, { ...m.track, ...m.who, size: m.track.size }, justNow)
          : Infinity;
      }),
    );
    const answer = handOut(costs, free.length);
    missing.forEach(({ slot, m }, row) => {
      const at = answer.of[row]!;
      // Whoever else could be this body must fit it clearly worse, also if nobody fits them.
      const rival = missing.some(
        (_, r) =>
          r !== row &&
          at >= 0 &&
          Number.isFinite(costs[r]![at]!) &&
          costs[r]![at]! - costs[row]![at]! < clearCost &&
          (answer.of[r]! < 0 || answer.open[r]),
      );
      if (at < 0 || answer.open[row] || rival) {
        m.comeback = null;
        return;
      }
      const body = free[at]!;
      const key = compareColour(m.who.appearance, body.d.appearance) === 'same' ? 'shirt' : 'plain';
      m.comeback = this.hold(m.comeback, key, t);
      const held = t - m.comeback.since;
      const enough = key === 'shirt' || m.mixedAt !== null ? sureAgainMs : plainMs;
      if (held >= enough && m.comeback.since < t) found.push({ slot, body, sorted: false });
    });

    // 2. By a raised hand on their own side.
    for (const { slot, m } of missing) {
      if (found.some((f) => f.slot === slot)) continue;
      const zone = this.cfg.zones?.[slot];
      const here = free.filter(
        (b) =>
          !found.some((f) => f.body === b) &&
          inZone(acrossOf(b), zone) &&
          apartFromAll(b) &&
          (this.finding || (!this.differs(m, b) && !notPlaying(b, slot))),
      );
      const b = here.length === 1 ? here[0]! : null;
      if (!b) {
        m.claim = null;
        continue;
      }
      if (!b.s.handUp) {
        if (m.claim && t - m.claim.t > claimGapMs) m.claim = null;
        continue;
      }
      m.claim = this.hold(m.claim, 'hand', t);
      if (t - m.claim.since < claimMs) continue;
      if (this.differs(m, b)) m.who = { ...m.who, appearance: null, samples: 0 };
      found.push({ slot, body: b, sorted: m.mixedAt !== null });
    }
    return found;
  }

  private hold(before: Hold | null, key: string, t: TimestampMs): Hold {
    const goesOn =
      before !== null &&
      before.key === key &&
      t - before.t <= Math.max(claimGapMs, 2.2 * this.pace());
    return { key, t, since: goesOn ? before.since : t };
  }

  private report(slot: number): SlotPick {
    const m = this.slots[slot] ?? null;
    const age = m ? this.now - m.track.seenAt : Infinity;
    const coast = Math.min(coastMostMs, Math.max(coastMs, 2.2 * this.pace()));
    const mixed = m !== null && m.mixedAt !== null;
    const certainty: PlayerCertainty =
      !m || (!mixed && age > lostAfterMs)
        ? 'lost'
        : mixed || age > coast || (m.near && m.track.seenAt < this.lastT)
          ? 'unsure'
          : 'sure';
    return {
      slot,
      detection: null,
      switched: false,
      remeasure: false,
      following: m !== null && !mixed && m.track.seenAt === this.lastT,
      playerId: m?.who.id ?? null,
      certainty,
      mixed,
      ask:
        this.locked && m && certainty !== 'sure' && this.now - m.sureAt >= askAfterMs
          ? 'raise_hand'
          : null,
      sorted: false,
    };
  }
}
