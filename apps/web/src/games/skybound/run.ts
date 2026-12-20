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
/** Where the position guide draws a side lane's start: halfway through laneFor's hysteresis. */
export const laneEdge = 0.19;
/**
 * Body play lane from the upper body's sideways offset (torso lengths, + = right).
 * Hysteresis keeps a player standing near a boundary from flickering between lanes.
 */
export function laneFor(offset: number, lane: number): number {
  // Keep `laneEdge` halfway between these two thresholds.
  if (!Number.isFinite(offset)) return lane;
  const side = offset < 0 ? -1 : 1;
  const size = Math.abs(offset);
  if (size >= 0.24) return side;
  if (size <= 0.14 || lane !== side) return 0;
  return lane;
}
export type Entity = { kind: Hazard | 'coin'; at: number; x: number; y: number; taken: boolean };
export type Effect =
  'coin' | 'launch' | 'slide' | 'land' | 'impact' | 'fall' | 'rush' | 'clear' | 'dodge';
type Signal = (name: Effect, object?: Entity) => void;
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
  /**
   * `body` is camera play: lanes follow where the player stands, a crouch just before a jump
   * stays part of the jump, and a squat in the air never slams the runner down.
   * `practice` lays the same course without obstacles, at the starting speed: the coin trail
   * still bends between lanes and arcs over where the jumps would be.
   */
  constructor(
    private random: () => number,
    private signal: Signal = () => {},
    readonly body = false,
    readonly practice = false,
  ) {
    this.extend();
  }
  get score() {
    return Math.floor(this.distance) + this.bonus;
  }
  get done() {
    if (this.practice) return this.distance >= practiceDistance;
    return !!this.hit && this.hitTime >= 1.15;
  }
  private extend() {
    while (this.next < this.distance + 120) {
      const i = this.layout++;
      const at = this.next;
      const kinds: Hazard[] = ['barrier', 'barrier', 'barrier', 'hurdle', 'gap', 'overhang'];
      // Three closely spaced gates every few hundred metres reward a clean slalom.
      const slalom = i >= 12 && (i - 12) % 11 < 3;
      let kind: Hazard = slalom
        ? 'barrier'
        : (opening[i] ?? kinds[Math.floor(this.random() * kinds.length)]!);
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
        if (i >= 3 && (i === 3 || slalom || this.random() < 0.56)) add(kind, at, -old - this.route);
      } else add(kind, at, 0);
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
      const spacing =
        i < 5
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
    if (this.hit) return;
    late = this.body ? Math.max(0, Math.min(maxLate, late)) : 0;
    switch (action) {
      case 'left':
      case 'right':
        this.moveTo(this.lane + (action === 'left' ? -1 : 1));
        break;
      case 'jump':
        // The squat before a real jump often reads as a duck first. Keep the jump.
        if (this.body && this.slideTime > slideLength - windUp) this.slideTime = 0;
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
    if (!this.hit) this.moveTo(laneFor(offset, this.lane));
  }
  private moveTo(lane: number) {
    const to = clamp(lane, 1);
    if (to !== this.lane) this.signal('dodge');
    this.lane = to;
  }
  private startSlide(late = 0) {
    if (this.slideTime >= 0.18) return;
    this.slideTime = slideLength - late;
    this.slide = Math.max(this.slide, Math.min(1, late * 12));
    this.signal('slide');
  }
  private launch() {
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
  private crash(object: Entity) {
    this.hit = object.kind as Hazard;
    this.hitTime = 0;
    this.push = clamp((this.x - object.x) * 0.65, 1) || (this.lane === 1 ? -1 : 1) * 0.55;
    this.signal(this.hit === 'gap' ? 'fall' : 'impact', object);
  }
  private step(dt: number) {
    if (this.done) return;
    this.time += dt;
    if (this.hit) {
      this.hitTime += dt;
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
    this.speed +=
      (12 +
        (this.practice ? 0 : Math.min(9, this.distance / 125)) +
        (this.rush ? 2 : 0) -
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
          this.bonus += magnet ? 20 : 10;
          this.signal('coin', o);
          if (!magnet && ++this.charge >= chargeGoal) {
            this.charge = 0;
            this.rush = 6;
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
          this.bonus += 25;
          this.signal('clear', o);
        }
        continue;
      }
      if (ahead > clearance) continue;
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
        o.kind === 'barrier' ? dx < 1.27 : o.kind === 'hurdle' ? this.y < 1 : this.y + height > 1.08
      ) {
        this.crash(o);
        return;
      }
    }
  }
}
