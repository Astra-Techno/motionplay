/** All distances are metres along or across the aqueduct. No renderer or wall clock. */
export type Hazard = 'barrier' | 'hurdle' | 'overhang' | 'gap';
export type Action = 'left' | 'right' | 'jump' | 'slide';
export const laneWidth = 2.25;
export const chargeGoal = 24;
export const fixedStep = 1 / 120;
const jumpSpeed = 9.9,
  gravity = 24;
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));
/** Slide length in seconds; a jump may start once less than `slideJumpable` remains. */
const slideLength = 0.76,
  slideJumpable = 0.46;
/** Body play: the longest camera delay a jump or slide is counted back for. */
export const maxLate = 0.1;
/** Body play: a jump this soon after a slide began treats the crouch as its wind-up. */
export const windUp = 0.25;
/** Body play: a squat this close to touchdown slides on landing instead of dropping. */
const landingSlide = 0.2;
/** Practice: how far a run goes before it ends by itself (nothing can stop it there). */
export const practiceDistance = 600;
/** Easy: a finish line instead of an endless run. */
export const easyDistance = 800;
/** Easy: a steady pace below the normal starting speed of 12. */
export const easySpeed = 10;
/** Easy: metres between obstacle rows (about four seconds at `easySpeed`). */
export const easySpacing = 40;
/**
 * Easy: nothing stands on the road for over six seconds, and the first wall is in a side lane.
 * Somebody who only watches sees how it goes before anything reaches them.
 */
export const easyFirst = 66;
/** Party: length of one round in seconds; the run ends when the time is up. */
export const partySeconds = 60;
/** Easy and Party: a crash stops the runner this long, then they get up and run on. */
export const partyRecover = 1.15;
/** Party: metres between obstacle rows (about three seconds at the starting pace). */
export const partySpacing = 30;
/** Party: the pace reached at the end of a round, starting from `easySpeed`. */
export const partyTopSpeed = 12.5;
/** After a crash, obstacles this close ahead are taken away so the runner can restart. */
const partyClear = 8;
/** After a pause, nothing stands on the road for this many metres: time to find the way again. */
export const resumeClear = 20;
/** Easy, body play: a slower phone camera may report a move this late and still be counted. */
export const easyMaxLate = 0.2;
/** The remote clock removes the fastest path's delay, including some detection time.
 * A pose is at least as old as its own inference. The two estimates overlap. */
export function cameraDelay(nowMs: number, captureMs: number, inferenceMs = 0): number {
  return Math.max(0, nowMs - captureMs, inferenceMs) / 1000;
}
/** Easy: share of each obstacle's depth that can touch the runner (the rest is forgiven). */
const easyContact = 0.6;
/** Where the position guide draws a side lane's start: halfway through laneFor's hysteresis. */
export const laneEdge = 0.19;
/**
 * Body play lane from the upper body's sideways offset (torso lengths, + = right).
 * Hysteresis keeps a player standing near a boundary from flickering between lanes.
 */
export function laneFor(offset: number, lane: number, easyCamera = false): number {
  // Keep `laneEdge` halfway between these two thresholds.
  if (!Number.isFinite(offset)) return lane;
  const side = offset < 0 ? -1 : 1;
  const size = Math.abs(offset);
  // Widen the quiet band around the same guide line without waiting on a filter.
  if (size >= (easyCamera ? 0.27 : 0.24)) return side;
  if (size <= (easyCamera ? 0.11 : 0.14) || lane !== side) return 0;
  return lane;
}
export type Entity = { kind: Hazard | 'coin'; at: number; x: number; y: number; taken: boolean };
export type Effect =
  | 'checkpoint'
  | 'coin'
  | 'launch'
  | 'slide'
  | 'land'
  | 'impact'
  | 'fall'
  | 'rush'
  | 'clear'
  | 'dodge';
type Signal = (name: Effect, object?: Entity) => void;
/** Checkpoints: a run in Full or Advanced goes on from the last of these marks, this often. */
export const checkpointEvery = 250;
export const checkpointLives = 3;
/** Advanced: rows that ask for two moves at once come from this row on, and this often. */
const mixFrom = 6;
const mixShare = 0.4;
/** Adaptive: the pace goes up with every three clean rows, and down after a crash. */
const adaptStep = 0.7,
  adaptMost = 4.5,
  adaptLeast = -1.5;
/** A move this long before a crash was meant for that obstacle (s). */
const meantFor = 1.6;
/** A move the camera tells this soon after a crash was only too late (s). */
const heardLate = 0.9;
/** What the course asks for. Everything left out is as always. */
export interface Course {
  /** No logs and no gaps. */
  readonly noJump?: boolean;
  /** No gates to slide under. */
  readonly noSquat?: boolean;
  /** A calmer pace, as a share of the usual one. */
  readonly pace?: number;
  /** Near misses are forgiven, as in Easy. */
  readonly forgiving?: boolean;
  /** Rows that combine a wall with a log or a gate. */
  readonly mix?: boolean;
  readonly checkpoints?: boolean;
  /** Easy course only: the pace follows how it goes. */
  readonly adapt?: boolean;
}
/** Why a jump or a slide did not help: not seen at all, done too soon, or too late. */
export type Missed = 'unseen' | 'early' | 'late';

/** Easy: one side wall, low logs and low gates, never a ravine or a double wall. */
const easyKinds: Hazard[] = ['barrier', 'barrier', 'hurdle', 'overhang'];
const easyOpening: Hazard[] = ['barrier', 'barrier', 'hurdle', 'barrier', 'hurdle', 'overhang'];
const opening: Hazard[] = [
  'barrier',
  'hurdle',
  'overhang',
  'barrier',
  'gap',
  'barrier',
  'overhang',
  'hurdle',
];

export class Run {
  distance = 0;
  speed = 12;
  time = 0;
  x = 0;
  lane = 0;
  lateral = 0;
  y = 0;
  vy = 0;
  slide = 0;
  slideTime = 0;
  coins = 0;
  rush = 0;
  charge = 0;
  clears = 0;
  bonus = 0;
  hit: Hazard | null = null;
  hitTime = 0;
  push = 0;
  readonly objects: Entity[] = [];
  private layout = 0;
  private next = 36;
  private route = 0;
  private last: Hazard | null = null;
  private previous = 0;
  private residue = 0;
  private jumpBuffer = 0;
  private grace = 0;
  private lastClear = -1;
  private slideBuffer = 0;
  /** Easy and Party: crashes so far. Each one costs the time spent getting up. */
  stumbles = 0;
  /** Clean walls in a row, and the longest such row. */
  walls = 0;
  bestWalls = 0;
  rushes = 0;
  jumps = 0;
  slides = 0;
  /** Of the crash on the screen, or the last one. */
  missed: Missed | null = null;
  /** The farthest point so far: after a checkpoint the metres in between count once. */
  farthest = 0;
  /** Adaptive: metres per second on top of Easy. */
  extra = 0;
  private cleanRows = 0;
  private readonly moved = { jump: -10, slide: -10 };
  readonly easy: boolean;
  readonly party: boolean;
  /**
   * `body` is camera play: lanes follow where the player stands, a crouch just before a jump
   * stays part of the jump, and a squat in the air never slams the runner down.
   * `practice` lays the same course without obstacles, at the starting speed: the coin trail
   * still bends between lanes and arcs over where the jumps would be.
   * `easy` (ignored with `practice`) keeps a few well-spaced simple obstacles at a slow steady
   * pace, forgives near misses and late camera moves, and ends at a finish line. A crash only
   * stops the runner for a moment.
   * `party` (ignored with `practice`) plays the Easy course and its coaching for `partySeconds`,
   * slowly speeding up, with no finish line.
   */
  constructor(
    private random: () => number,
    private signal: Signal = () => {},
    readonly body = false,
    readonly practice = false,
    easy = false,
    party = false,
    readonly course: Course = {},
  ) {
    this.party = party && !practice;
    this.easy = (easy || this.party) && !practice;
    this.speed *= course.pace ?? 1;
    if (this.easy) {
      this.speed = easySpeed * (course.pace ?? 1);
      this.next = easyFirst;
      this.route = this.random() < 0.5 ? -1 : 1;
    }
    this.extend();
  }
  get score() {
    return Math.floor(Math.max(this.distance, this.farthest)) + this.bonus;
  }
  /** Runs left with checkpoints, or null without them. */
  get lives(): number | null {
    return this.again ? checkpointLives - this.stumbles : null;
  }
  private get again(): boolean {
    return !!this.course.checkpoints && !this.easy && !this.practice;
  }
  get done() {
    if (this.practice) return this.distance >= practiceDistance;
    if (this.party) return this.time >= partySeconds;
    if (this.easy) return !this.hit && this.distance >= easyDistance;
    return !!this.hit && this.hitTime >= 1.15 && (!this.again || this.stumbles >= checkpointLives);
  }
  /** This kind of obstacle is not on this player's course: what stands there instead. */
  private allowed(kind: Hazard): Hazard {
    const { noJump, noSquat } = this.course;
    if (kind === 'overhang') return !noSquat ? kind : noJump ? 'barrier' : 'hurdle';
    if (kind === 'barrier' || !noJump) return kind;
    return noSquat ? 'barrier' : 'overhang';
  }
  /** Party: seconds left in the round. */
  get timeLeft() {
    return this.party ? Math.max(0, partySeconds - this.time) : Infinity;
  }
  /** Only coach a move that still needs doing. Coins at a wall mark the suggested exit. */
  get cue(): { action: Action; timing: 'soon' | 'now' } | null {
    if (!this.easy || this.hit || this.done) return null;
    for (const o of this.objects) {
      if (o.taken || o.kind === 'coin' || o.kind === 'gap' || o.at <= this.distance) continue;
      const seconds = (o.at - this.distance) / this.speed;
      if (seconds > 2.2) return null;
      if (o.kind === 'barrier') {
        if (o.x !== this.lane * laneWidth) return null;
        const exit = this.objects.find((c) => c.kind === 'coin' && c.at === o.at);
        return {
          action: (exit?.x ?? 0) < o.x ? 'left' : 'right',
          timing: seconds <= 1.35 ? 'now' : 'soon',
        };
      }
      const jump = o.kind === 'hurdle';
      if (jump ? this.y > 0 : this.slideTime > 0) return null;
      // Even an immediate reaction to Now must still clear the far edge of the obstacle.
      return { action: jump ? 'jump' : 'slide', timing: seconds <= 0.68 ? 'now' : 'soon' };
    }
    return null;
  }
  private extend() {
    while (this.next < this.distance + 120) {
      const i = this.layout++;
      const at = this.next;
      const kinds: Hazard[] = ['barrier', 'barrier', 'barrier', 'hurdle', 'gap', 'overhang'];
      // Three closely spaced gates every few hundred metres reward a clean slalom.
      const slalom = !this.easy && i >= 12 && (i - 12) % 11 < 3;
      const pool = this.easy ? easyKinds : kinds;
      let kind: Hazard = slalom
        ? 'barrier'
        : ((this.easy ? easyOpening : opening)[i] ??
          pool[Math.floor(this.random() * pool.length)]!);
      kind = this.allowed(kind);
      if (kind === this.last && kind !== 'barrier') kind = 'barrier';
      const add = (type: Entity['kind'], d: number, lane: number, y = 0) => {
        if (this.practice && type !== 'coin') return;
        this.objects.push({ kind: type, at: d, x: lane * laneWidth, y, taken: false });
      };
      if (kind === 'barrier') {
        const old = this.route;
        // Leave at least one exit just one lane away, even on a double wall.
        this.route = old !== 0 ? 0 : i === 0 ? 1 : this.random() < 0.5 ? -1 : 1;
        add(kind, at, old);
        if (!this.easy && i >= 3 && (i === 3 || slalom || this.random() < 0.56))
          add(kind, at, -old - this.route);
      } else {
        add(kind, at, 0);
        // The lane with the coins stays free: step there and jump, or step there and slide.
        if (this.course.mix && !this.easy && i >= mixFrom && kind !== 'gap')
          if (this.random() < mixShare) {
            const others = [-1, 0, 1].filter((l) => l !== this.route);
            add('barrier', at, others[this.random() < 0.5 ? 0 : 1]!);
          }
      }
      const arc = kind === 'hurdle' || kind === 'gap';
      const span = arc ? 5 : kind === 'overhang' || slalom ? 3 : 4;
      // A bend in the coins indicates a route. Both lanes of a single wall remain playable.
      for (let d = this.previous + 9; d < at - span - 1; d += 2.8) {
        add('coin', d, this.route, 0.88);
      }
      for (let j = -2; j <= 2; j++) {
        const k = j * 0.5;
        add(
          'coin',
          at + k * span,
          this.route,
          arc ? 0.98 + 1.94 * (1 - k * k) : kind === 'overhang' ? 0.52 : 0.85,
        );
      }
      this.previous = at;
      this.last = kind;
      const spacing = this.party
        ? partySpacing
        : this.easy
          ? easySpacing
          : i < 5
            ? 30
            : i < 12
              ? 24
              : slalom && (i - 12) % 11 < 2
                ? 12
                : this.random() < 0.38
                  ? 18
                  : 24;
      this.next += spacing;
    }
  }
  /** `late` is how many seconds ago the camera saw the move (body play only, capped). */
  input(action: Action, late = 0) {
    if (action === 'jump' || action === 'slide') this.moved[action] = this.time - late;
    if (this.hit) {
      // The camera tells of a move after the crash it was meant to avoid.
      const wanted = this.hit === 'overhang' ? 'slide' : this.hit === 'barrier' ? null : 'jump';
      if (action === wanted && this.hitTime < heardLate) this.missed = 'late';
      return;
    }
    late = this.body ? Math.max(0, Math.min(this.easy ? easyMaxLate : maxLate, late)) : 0;
    switch (action) {
      case 'left':
      case 'right':
        this.moveTo(this.lane + (action === 'left' ? -1 : 1));
        break;
      case 'jump':
        // The squat before a real jump often reads as a duck first. Keep the jump.
        // slideTime already accounts for the age of the squat frame. Compare the
        // capture instants so two equally delayed frames stay the same distance apart.
        if (this.body && this.slideTime > 0 && slideLength - this.slideTime - late < windUp) {
          this.slideTime = this.slide = 0;
        }
        this.jumpBuffer = 0.13;
        if (late > 0 && this.y === 0 && this.slideTime < slideJumpable) {
          // Start the jump where it would be had the camera seen it at once.
          this.launch();
          this.y = jumpSpeed * late - 0.5 * gravity * late * late;
          this.vy = jumpSpeed - gravity * late;
        }
        break;
      case 'slide':
        this.jumpBuffer = 0;
        if (this.y > 0) {
          if (this.body) {
            // Knees bend on a real landing: no fast drop. A squat right before
            // touchdown still slides as soon as the runner lands.
            this.slideBuffer = landingSlide;
            break;
          }
          this.vy = Math.min(this.vy, -14);
        }
        this.startSlide(late);
    }
  }
  /** Body play: put the runner in the lane where the player stands. */
  steer(offset: number) {
    if (!this.hit) this.moveTo(laneFor(offset, this.lane, this.body && this.easy));
  }
  private moveTo(lane: number) {
    const to = clamp(lane, 1);
    if (to !== this.lane) this.signal('dodge');
    this.lane = to;
  }
  private startSlide(late = 0) {
    if (this.slideTime >= 0.18) return;
    this.slides++;
    this.slideTime = slideLength - late;
    this.slide = Math.max(this.slide, Math.min(1, late * 12));
    this.signal('slide');
  }
  private launch() {
    this.jumps++;
    this.vy = jumpSpeed;
    this.jumpBuffer = this.slideTime = 0;
    this.slideBuffer = 0;
    this.signal('launch');
  }
  advance(seconds: number) {
    this.residue += seconds;
    while (this.residue + 1e-10 >= fixedStep) {
      this.residue -= fixedStep;
      this.step(fixedStep);
    }
  }
  /** Takes away what stands in the next `metres`; the coins stay. */
  clearAhead(metres: number) {
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i]!;
      if (o.kind !== 'coin' && !o.taken && o.at < this.distance + metres) this.objects.splice(i, 1);
    }
  }
  private crash(object: Entity) {
    this.stumbles++;
    this.hit = object.kind as Hazard;
    this.hitTime = 0;
    this.walls = this.cleanRows = 0;
    this.extra = Math.max(adaptLeast, this.extra - 2 * adaptStep);
    this.missed = this.whyMissed(object);
    this.push = clamp((this.x - object.x) * 0.65, 1) || (this.lane === 1 ? -1 : 1) * 0.55;
    this.signal(this.hit === 'gap' ? 'fall' : 'impact', object);
  }
  private whyMissed({ kind }: Entity): Missed | null {
    if (kind === 'barrier') return null;
    const slide = kind === 'overhang';
    const ago = this.time - this.moved[slide ? 'slide' : 'jump'];
    if (ago > meantFor) return 'unseen';
    // Still on the way up or down into the slide: a moment more would have done it.
    return (slide ? this.slideTime > 0 : this.vy > 0) ? 'late' : 'early';
  }
  /** Checkpoints: back to the last mark, with a clear start. */
  private back() {
    this.farthest = Math.max(this.farthest, this.distance);
    const mark = Math.floor(this.distance / checkpointEvery) * checkpointEvery;
    this.objects.length = 0;
    this.distance = this.previous = mark;
    this.next = mark + 36;
    this.route = this.lane = 0;
    this.x = 0;
    this.last = null;
    this.extend();
    this.getUp();
    this.signal('checkpoint');
  }
  /** Easy and Party: the runner gets up after a crash, with the way ahead cleared. */
  private recover() {
    this.clearAhead(partyClear);
    this.getUp();
  }
  private getUp() {
    this.hit = null;
    this.hitTime = this.push = 0;
    this.y = this.vy = 0;
    this.slide = this.slideTime = 0;
    this.jumpBuffer = this.slideBuffer = this.grace = 0;
    this.speed = easySpeed * 0.5;
  }
  private step(dt: number) {
    if (this.done) return;
    this.time += dt;
    if (this.hit) {
      this.hitTime += dt;
      if (this.easy && this.hitTime >= partyRecover) {
        this.recover();
        return;
      }
      if (this.again && this.stumbles < checkpointLives && this.hitTime >= partyRecover) {
        this.back();
        return;
      }
      if (this.hit === 'gap') {
        this.vy -= gravity * dt;
        this.y += this.vy * dt;
        this.distance += Math.min(this.speed, 6) * Math.exp(-2 * this.hitTime) * dt;
      } else {
        this.vy -= gravity * dt;
        this.y = Math.max(0, this.y + this.vy * dt);
      }
      return;
    }
    this.rush = Math.max(0, this.rush - dt);
    const base = this.party
      ? easySpeed + (partyTopSpeed - easySpeed) * Math.min(1, this.time / partySeconds)
      : this.easy
        ? easySpeed
        : 12;
    const pace = (this.course.pace ?? 1) * (1 + (this.course.adapt ? this.extra / easySpeed : 0));
    this.speed +=
      ((base + (this.practice || this.easy ? 0 : Math.min(9, this.distance / 125))) * pace +
        (this.rush && !(this.easy && this.body) ? 2 : 0) -
        this.speed) *
      (1 - Math.exp(-dt * 4));
    this.distance += this.speed * dt;
    if (this.next < this.distance + 120) {
      for (let i = this.objects.length - 1; i >= 0; i--)
        if (this.objects[i]!.at < this.distance - 18) this.objects.splice(i, 1);
      this.extend();
    }
    const prev = this.x;
    this.x += clamp(this.lane * laneWidth - this.x, dt * 13.8);
    this.lateral = (this.x - prev) / dt;
    this.slideTime = Math.max(0, this.slideTime - dt);
    if (this.jumpBuffer > 0 && this.y === 0 && this.slideTime < slideJumpable) this.launch();
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.slide += clamp((this.slideTime > 0 ? 1 : 0) - this.slide, dt * 12);
    if (this.vy !== 0 || this.y > 0) {
      this.y += this.vy * dt - 0.5 * gravity * dt * dt;
      this.vy -= gravity * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        this.signal('land');
        if (this.slideBuffer > 0) this.startSlide();
      }
    }
    this.slideBuffer = Math.max(0, this.slideBuffer - dt);
    const height = 1.79 - this.slide * 1.01;
    for (const o of this.objects) {
      if (o.taken) continue;
      const ahead = o.at - this.distance;
      const dx = Math.abs(this.x - o.x);
      if (o.kind === 'coin') {
        const magnet = this.rush > 0;
        if (
          Math.abs(ahead) < (magnet ? 1.5 : 0.56) &&
          dx < (magnet ? 5 : 0.71) &&
          o.y >= this.y - (magnet ? 3 : 0.25) &&
          o.y < this.y + height + (magnet ? 3 : 0.29)
        ) {
          o.taken = true;
          this.coins++;
          // What was collected before a checkpoint brought the runner back counts once.
          if (this.distance >= this.farthest) this.bonus += magnet ? 20 : 10;
          this.signal('coin', o);
          if (!magnet && ++this.charge >= chargeGoal) {
            this.charge = 0;
            this.rush = 6;
            this.rushes++;
            this.signal('rush');
          }
        }
        continue;
      }
      const clearance = { gap: 2.83, hurdle: 0.61, barrier: 1.02, overhang: 0.79 }[o.kind];
      if (ahead < -clearance) {
        o.taken = true;
        if (o.at !== this.lastClear) {
          this.lastClear = o.at;
          this.clears++;
          if (this.distance >= this.farthest) this.bonus += 25;
          if (o.kind === 'barrier') this.bestWalls = Math.max(this.bestWalls, ++this.walls);
          if (++this.cleanRows % 3 === 0) this.extra = Math.min(adaptMost, this.extra + adaptStep);
          this.signal('clear', o);
        }
        continue;
      }
      if (ahead > clearance) continue;
      // Easy forgives the front and back of each obstacle and a near miss.
      const kind = this.easy || !!this.course.forgiving;
      if (kind && Math.abs(ahead) > clearance * easyContact) continue;
      if (o.kind === 'gap') {
        // A toe at the lip buys a short coyote interval, landing mid-gap does not.
        if (this.y === 0) {
          this.grace += dt;
          if (this.grace > 0.055 || ahead < 2.05) {
            this.crash(o);
            return;
          }
        } else this.grace = 0;
      } else if (
        kind
          ? o.kind === 'barrier'
            ? dx < 1
            : o.kind === 'hurdle'
              ? this.y < 0.7
              : this.y + height > 1.3
          : o.kind === 'barrier'
            ? dx < 1.27
            : o.kind === 'hurdle'
              ? this.y < 1
              : this.y + height > 1.08
      ) {
        this.crash(o);
        return;
      }
    }
  }
}
