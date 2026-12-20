/** All distances are metres along or across the aqueduct. No renderer or wall clock. */
export type Hazard = 'barrier' | 'hurdle' | 'overhang' | 'gap';
export type Action = 'left' | 'right' | 'jump' | 'slide';
export const laneWidth = 2.25;
export const chargeGoal = 24;
export const fixedStep = 1 / 120;
const jumpSpeed = 9.9,
  gravity = 24;
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));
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
  constructor(
    private random: () => number,
    private signal: Signal = () => {},
  ) {
    this.extend();
  }
  get score() {
    return Math.floor(this.distance) + this.bonus;
  }
  get done() {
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
  input(action: Action) {
    if (this.hit) return;
    switch (action) {
      case 'left':
      case 'right': {
        const to = clamp(this.lane + (action === 'left' ? -1 : 1), 1);
        if (to !== this.lane) this.signal('dodge');
        this.lane = to;
        break;
      }
      case 'jump':
        this.jumpBuffer = 0.13;
        break;
      case 'slide':
        this.jumpBuffer = 0;
        if (this.y > 0) this.vy = Math.min(this.vy, -14);
        if (this.slideTime < 0.18) {
          this.slideTime = 0.76;
          this.signal('slide');
        }
    }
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
      (12 + Math.min(9, this.distance / 125) + (this.rush ? 2 : 0) - this.speed) *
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
    if (this.jumpBuffer > 0 && this.y === 0 && this.slideTime < 0.46) {
      this.vy = jumpSpeed;
      this.jumpBuffer = this.slideTime = 0;
      this.signal('launch');
    }
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.slide += clamp((this.slideTime > 0 ? 1 : 0) - this.slide, dt * 12);
    if (this.vy !== 0 || this.y > 0) {
      this.y += this.vy * dt - 0.5 * gravity * dt * dt;
      this.vy -= gravity * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        this.signal('land');
      }
    }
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
