/**
 * Wall Volley rules: one ball, one rebound wall, one player. Pure: no renderer, no wall clock,
 * random numbers come in from outside. Metres, seconds; x = right, y = up, z = towards the wall.
 *
 * The ball flies from the wall to the player's contact plane. While it is close, the player's
 * current shot (a pose held, or a swing just made) and their position decide whether it goes
 * back: set (both hands up) for a high ball, bump (forearms together) for a middle one, dig
 * (squat) for a low one, smash (a swing of either hand) for a high or middle one. The matching
 * shot is a PERFECT HIT; a smash is a POWER SMASH. The ball then flies back to the wall, where
 * glowing targets give extra points.
 */
export type Shot = 'set' | 'bump' | 'dig' | 'smash';
export type Height = 'high' | 'mid' | 'low';
export type Phase = 'serve' | 'incoming' | 'outgoing' | 'missed' | 'over';
export type Effect =
  | 'serve'
  | 'throw'
  | 'hit'
  | 'perfect'
  | 'smash'
  | 'wall'
  | 'target'
  | 'gold'
  | 'miss'
  | 'floor'
  | 'level'
  | 'combo'
  | PartyBall;

/**
 * Now and then the ball is something else for one turn. It is played like any other ball; when it
 * reaches the wall it bursts and gives extra points.
 */
export type PartyBall = 'coconut' | 'balloon' | 'firework';

export interface Vec {
  x: number;
  y: number;
  z: number;
}

export interface Target {
  readonly id: number;
  x: number;
  y: number;
  readonly r: number;
  /** Gold rings count twice. */
  readonly gold: boolean;
  /** Seconds since it appeared (for the grow-in animation). */
  age: number;
  /** Set when hit: seconds since then; the ring bursts and is replaced. */
  hitAge: number | null;
}

export interface Pop {
  readonly id: number;
  readonly text: string;
  readonly kind: 'perfect' | 'smash' | 'target' | 'combo' | 'points' | 'miss' | 'level' | 'hit';
}

/**
 * A practice ball: one kind, always the same, slowly. It costs no life and scores nothing, and
 * after the wall the next one waits a moment, so there is time to hear and see what to do.
 */
export interface Drill {
  readonly height: Height;
  /** The only shot that sends it back; null accepts any that suits the height. */
  readonly shot: Shot | null;
  /** The ball arrives away from the player, who has to step to it. */
  readonly step: boolean;
}

/** One of a player's first balls in the real game (`coach.ts`): slow, close, and a miss is free. */
export interface FirstBall {
  readonly height: Height;
  readonly step: boolean;
}

/** What this player's balls and rings are like; everything left out is as always. */
export interface Wishes {
  /** No ball above the head, or none that needs a squat: a middle one comes instead. */
  readonly noHigh?: boolean;
  readonly noLow?: boolean;
  /** The balls come to where the player is. */
  readonly near?: boolean;
  /** Larger rings, and a ball is reached from farther away. */
  readonly bigger?: boolean;
  /** Misses cost no life. */
  readonly endless?: boolean;
}

/** The wall's face is at this depth; the player's hands meet the ball at `contactZ`. */
export const wallZ = 10;
export const contactZ = 0.8;
/**
 * The character is drawn this much larger than life, so children see their moves from across the
 * room: with the camera in `arena.ts` it stands about 35 % taller on the screen than at first
 * (owner request 2026-12-24). The contact heights below fit it.
 */
export const playerScale = 1.45;
/** A floaty, arcade ball: slower arcs that stay in view and give small players time. */
export const gravity = 3.6;
/** The character's reach from side to side. */
export const courtHalf = 3.2;
/** Playable part of the wall: the ball and targets stay inside it. */
export const wallHalf = 4.4;
export const wallTop = 5.6;
export const wallBottom = 0.7;
export const ballRadius = 0.24;
export const startLives = 3;
/** Contact height for each kind of ball. */
export const heights: Readonly<Record<Height, number>> = { high: 2.86, mid: 1.62, low: 0.9 };
/** Which shots can send each kind of ball back, and which one is perfect. */
export const allowed: Readonly<Record<Height, readonly Shot[]>> = {
  high: ['smash', 'set'],
  mid: ['smash', 'bump', 'set', 'dig'],
  low: ['dig', 'bump'],
};
export const perfectShot: Readonly<Record<Height, Shot>> = { high: 'set', mid: 'bump', low: 'dig' };
/** Where each shot sends the ball on the wall, before aiming. */
const shotHeight: Readonly<Record<Shot, number>> = { set: 4.4, bump: 3.3, dig: 2.8, smash: 3 };
/** A pose seen this recently still counts (covers camera delay and a pose held a little early). */
export const poseMemory = 0.5;
/** A swing counts for this long. */
export const swingMemory = 0.45;
/** The ball can be played from this long before it reaches the contact plane until this long after. */
export const early = 0.14;
export const late = 0.3;
/** A shot seen in time meets the ball no sooner than this, so the hands are seen to reach it. */
const strikeTime = 0.08;
/** The ball bends towards the hands from this long before it arrives. */
const homeTime = 0.45;
/** Where each shot meets the ball, from the character's spot, when the real hands are not known. */
export const contactPoint: Readonly<Record<Shot, { readonly y: number; readonly z: number }>> = {
  set: { y: 2.86, z: 0.5 },
  bump: { y: 1.62, z: 0.95 },
  dig: { y: 1.02, z: 1 },
  smash: { y: 2.6, z: 0.62 },
};
/** A ball nobody has played yet loses its speed in front of the player, */
const lateDrag = 9;
/** and once it is missed it drops like a real one. */
const missGravity = 3;
/** Pause at the wall before a new ball, and after a miss. */
const serveTime = 1.1;
const drillServeTime = 1.7;
/** Practice balls fly at this speed. */
export const drillTempo = 0.6;
/** A player's first balls in a round come no faster than this. */
export const gentleTempo = 0.65;
/** A practice ball to step to arrives this far from the player. */
export const drillStep = 1.7;
const missTime = 1.5;
/** Points. */
export const points = { hit: 10, perfect: 40, smash: 60, target: 100 } as const;
/** Extra points for a party ball that reaches the wall. */
export const partyPoints: Readonly<Record<PartyBall, number>> = {
  coconut: 100,
  balloon: 100,
  firework: 200,
};
const partyKinds: readonly PartyBall[] = ['coconut', 'balloon', 'firework'];
/** The first party ball comes after this many hits, the next ones after `partyGap` or a few more. */
export const firstParty = 3;
export const partyGap = 4;
/** A balloon floats: it takes its time to arrive. */
const balloonTempo = 0.75;
/** Hits per level. */
export const hitsPerLevel = 8;
export const maxLevel = 9;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Flight time from the wall to the player at a level (slower for the youngest players). */
export function flightTime(level: number): number {
  return Math.max(1.3, 2.25 - (level - 1) * 0.12);
}
/** How far from the ball the character may stand and still reach it. */
export function reach(level: number): number {
  return Math.max(1.05, 1.45 - (level - 1) * 0.05);
}

/** Initial velocity for a ballistic flight from `a` to `b` in `t` seconds. */
export function launch(a: Vec, b: Vec, t: number): Vec {
  return {
    x: (b.x - a.x) / t,
    y: (b.y - a.y) / t + 0.5 * gravity * t,
    z: (b.z - a.z) / t,
  };
}

export class Rally {
  phase: Phase = 'serve';
  /** Ball position and velocity. */
  readonly ball: Vec = { x: 0, y: 3, z: wallZ - ballRadius };
  readonly velocity: Vec = { x: 0, y: 0, z: 0 };
  /** Spin for the drawing, radians. */
  spin = 0;
  /** Character position across the court and where it is heading. */
  x = 0;
  goal = 0;
  /** -1..1: leaning aims the ball left or right. */
  aim = 0;
  score = 0;
  lives = startLives;
  rally = 0;
  bestRally = 0;
  hits = 0;
  perfects = 0;
  smashes = 0;
  targetsHit = 0;
  level = 1;
  /** Seconds since the round began. */
  time = 0;
  /** Seconds in the current phase. */
  phaseTime = 0;
  /** The incoming ball: where it meets the contact plane, when, and what kind it is. */
  arrival: Vec = { x: 0, y: heights.mid, z: contactZ };
  arrivalTime = 0;
  height: Height = 'mid';
  /** Seconds of the current flight. */
  flight = 0;
  /** Last shot played (for the character's animation) and when. */
  lastShot: Shot | null = null;
  lastShotTime = -10;
  /** It was the matching shot for its ball. */
  lastPerfect = false;
  /** Where the last outgoing ball meets the wall. */
  aimPoint: Vec = { x: 0, y: 3, z: wallZ };
  /** Where the last ball hit the wall, and when (for the flash). */
  wallHit: Vec | null = null;
  wallHitTime = -10;
  /** Practice: the ball to play now; null in the real game. */
  drill: Drill | null = null;
  /** The ball being played now is one of the player's first: slow, and a miss costs no life. */
  gentle = false;
  private firstBall: FirstBall | null = null;
  /**
   * Real seconds a hit may come later than `late`: for a camera whose pictures arrive late (see
   * `age.ts`), or for somebody who wants more time. The ball hangs in front of them meanwhile.
   */
  extraLate = 0;
  /** Speed of the ball's flight: 1 as designed, lower is slower (same path, more time). See `pace.ts`. */
  tempo = 1;
  /**
   * Where the drawn character's hands are now (`both`: the middle between them, `lead`: the one a
   * swing would hit with), so the ball meets them wherever the player really holds them.
   */
  hands: { readonly both: Vec; readonly lead: Vec } | null = null;
  /** The shot that will play this ball, and the flight time at which it does. */
  armed: { shot: Shot; perfect: boolean; at: number } | null = null;
  /** This ball is a party ball. */
  party: PartyBall | null = null;
  partyHits = 0;
  private partyAt = firstParty;
  private lastParty = -1;
  readonly targets: Target[] = [];
  readonly pops: Pop[] = [];
  private readonly seen: Record<Shot, number> = { set: -10, bump: -10, dig: -10, smash: -10 };
  private nextId = 1;
  private popId = 1;

  constructor(
    private readonly random: () => number,
    private readonly signal: (effect: Effect, at?: Vec) => void = () => {},
    private readonly wishes: Wishes = {},
  ) {
    this.fillTargets();
    this.pickArrival();
  }

  get done(): boolean {
    return this.phase === 'over';
  }

  /** The shot the player shows right now (camera pose or a key), or a swing just made. */
  show(shot: Shot): void {
    this.seen[shot] = this.time;
  }

  /** Where the character should go, in metres across the court. */
  steer(x: number): void {
    this.goal = clamp(x, -courtHalf, courtHalf);
  }

  /** Seconds until the incoming ball reaches the player (negative once it has passed). */
  get timeToContact(): number {
    return this.phase === 'incoming' ? (this.arrivalTime - this.flight) / this.speed : Infinity;
  }
  /** Seconds until the hands meet the ball, once a shot is on its way; null before that. */
  get timeToStrike(): number | null {
    return this.phase === 'incoming' && this.armed
      ? Math.max(0, this.armed.at - this.flight) / this.speed
      : null;
  }
  /** Seconds until the wall sends the next ball (0 when none is waiting). */
  get timeToServe(): number {
    return this.phase === 'serve'
      ? Math.max(0, (this.drill ? drillServeTime : serveTime) - this.phaseTime)
      : 0;
  }
  private get speed(): number {
    if (this.drill) return drillTempo;
    if (this.gentle && this.phase === 'incoming') return Math.min(this.tempo, gentleTempo);
    const floats = this.party === 'balloon' && this.phase === 'incoming';
    return floats ? this.tempo * balloonTempo : this.tempo;
  }

  /** The game stopped for a while (the player left the view): the ball starts from the wall again. */
  restart(): void {
    if (this.phase === 'incoming' || this.phase === 'outgoing' || this.phase === 'serve')
      this.toServe();
  }

  /** Practice: the ball to play from the next serve on (this one, if it waits at the wall). */
  setDrill(drill: Drill): void {
    this.drill = drill;
    if (this.phase !== 'serve') return;
    this.phaseTime = 0;
    this.pickArrival();
  }

  /** The next ball is this one (this one now, if it waits at the wall); null: any, as usual. */
  teach(ball: FirstBall | null): void {
    this.firstBall = ball;
    if (this.phase === 'serve') this.pickArrival();
  }

  /** What the player should do next: the shot for this ball and which way to move. */
  get cue(): { shot: Shot; move: 'left' | 'right' | null; now: boolean } | null {
    if (this.phase !== 'incoming' && this.phase !== 'serve') return null;
    const dx = this.arrival.x - this.x;
    const far = Math.abs(dx) > reach(this.level) * 0.7;
    return {
      shot: this.drill?.shot ?? perfectShot[this.height],
      move: far ? (dx < 0 ? 'left' : 'right') : null,
      now: this.phase === 'incoming' && this.timeToContact < 0.8,
    };
  }

  advance(dt: number): void {
    if (this.phase === 'over') return;
    // Small steps keep the ball's path and the contact test the same at any frame rate.
    let left = Math.min(dt, 0.1);
    while (left > 1e-9) {
      const step = Math.min(left, 1 / 120);
      this.step(step);
      left -= step;
      if (this.done) break;
    }
  }

  private step(dt: number): void {
    this.time += dt;
    this.phaseTime += dt;
    // The character runs towards the goal, quickly but not instantly.
    const dx = this.goal - this.x;
    const speed = Math.min(Math.abs(dx) * 14, 7.5);
    this.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
    for (const t of this.targets) {
      t.age += dt;
      if (t.hitAge !== null) t.hitAge += dt;
    }
    for (let i = this.targets.length - 1; i >= 0; i--)
      if ((this.targets[i]!.hitAge ?? 0) > 0.6) this.targets.splice(i, 1);
    if (this.targets.filter((t) => t.hitAge === null).length < this.targetCount())
      this.fillTargets();
    switch (this.phase) {
      case 'serve':
        this.ball.z = wallZ - ballRadius;
        if (this.phaseTime >= (this.drill ? drillServeTime : serveTime))
          this.throwBall({ ...this.ball });
        break;
      case 'incoming':
        this.fly(dt);
        this.tryContact();
        this.home(dt);
        if (this.armed) {
          if (this.flight >= this.armed.at) this.strike();
        } else if (this.flight > this.arrivalTime + late + this.extraLate * this.speed) this.miss();
        break;
      case 'outgoing':
        this.fly(dt);
        if (this.ball.z >= wallZ - ballRadius) this.reachWall();
        break;
      case 'missed':
        this.fly(dt);
        if (this.ball.y < ballRadius && this.velocity.y < 0) {
          this.ball.y = ballRadius;
          this.velocity.y *= -0.45;
          this.velocity.z *= 0.7;
          this.velocity.x *= 0.7;
          if (Math.abs(this.velocity.y) > 0.6) this.signal('floor', { ...this.ball });
        }
        if (this.phaseTime >= missTime) {
          if (this.lives <= 0) {
            this.phase = 'over';
            return;
          }
          this.toServe();
        }
        break;
    }
  }

  private fly(real: number): void {
    const dt = this.phase === 'missed' ? real : real * this.speed;
    this.flight += dt;
    const late = this.phase === 'incoming' && !this.armed && this.flight > this.arrivalTime;
    if (late) {
      const keep = Math.exp(-lateDrag * dt);
      this.velocity.x *= keep;
      this.velocity.y *= keep;
      this.velocity.z *= keep;
    } else if (this.phase === 'missed') this.velocity.y -= gravity * (missGravity - 1) * dt;
    this.velocity.y -= gravity * dt;
    this.ball.x += this.velocity.x * dt;
    this.ball.y += this.velocity.y * dt;
    this.ball.z += this.velocity.z * dt;
    this.spin += dt * (6 + Math.hypot(this.velocity.x, this.velocity.z) * 0.8);
  }

  private toServe(): void {
    this.phase = 'serve';
    this.phaseTime = 0;
    this.ball.x = clamp(this.random() * 4 - 2, -wallHalf, wallHalf);
    this.ball.y = 3 + this.random();
    this.ball.z = wallZ - ballRadius;
    this.velocity.x = this.velocity.y = this.velocity.z = 0;
    this.pickArrival();
    this.signal('serve', { ...this.ball });
  }

  private pickHeight(): Height {
    // The first balls are middle ones; low and high ones come in as the level rises.
    if (this.hits < 2) return 'mid';
    const r = this.random();
    const high = this.level >= 2 ? 0.34 : 0.25;
    const low = this.level >= 3 ? 0.28 : 0.18;
    const height = r < high ? 'high' : r < high + low ? 'low' : 'mid';
    if (height === 'high' ? this.wishes.noHigh : height === 'low' && this.wishes.noLow)
      return 'mid';
    return height;
  }

  private pickArrival(): void {
    this.arrivalTime = flightTime(this.level);
    const given = this.drill ?? this.fitting(this.firstBall);
    this.gentle = !this.drill && !!given;
    this.party = given ? null : this.pickParty();
    if (given) {
      const { height, step } = given;
      this.height = height;
      const side = this.x > 0 ? -1 : 1;
      this.arrival = {
        x: clamp(this.x + (step ? side * drillStep : 0), -courtHalf, courtHalf),
        y: heights[height],
        z: contactZ,
      };
      return;
    }
    this.height = this.pickHeight();
    // A player on slower balls also gets less far to run.
    const spread = Math.min(courtHalf - 0.3, 0.9 + this.level * 0.3) * Math.min(1, this.tempo);
    // Not straight at the player every time: a ball to run to, but never two far ones in a row.
    let x = (this.random() * 2 - 1) * spread;
    if (Math.abs(x - this.x) > spread && this.random() < 0.5) x = (x + this.x) / 2;
    if (this.wishes.near) x = clamp(x, this.x - 0.4, this.x + 0.4);
    this.arrival = { x, y: heights[this.height], z: contactZ };
  }
  /** One of the first balls that this player's wishes leave out is a middle one. */
  private fitting(ball: FirstBall | null): FirstBall | null {
    if (!ball) return null;
    const { noHigh, noLow, near } = this.wishes;
    const out = (ball.height === 'high' && noHigh) || (ball.height === 'low' && noLow);
    return { height: out ? 'mid' : ball.height, step: ball.step && !near };
  }

  /** Never the same kind twice in a row. */
  private pickParty(): PartyBall | null {
    if (this.hits < this.partyAt) return null;
    this.partyAt = this.hits + partyGap + Math.floor(this.random() * 3);
    const step = this.lastParty < 0 ? this.random() * 3 : 1 + this.random() * 2;
    this.lastParty = (Math.max(0, this.lastParty) + Math.floor(step)) % partyKinds.length;
    return partyKinds[this.lastParty]!;
  }

  private throwBall(from: Vec): void {
    this.phase = 'incoming';
    this.phaseTime = 0;
    this.flight = 0;
    this.armed = null;
    Object.assign(this.ball, from);
    Object.assign(this.velocity, launch(from, this.arrival, this.arrivalTime));
    this.signal('throw', { ...this.arrival });
  }

  private get reach(): number {
    return reach(this.level) + (this.wishes.bigger ? 0.25 : 0);
  }
  /** The best shot the player shows now that suits this ball, when they stand near enough. */
  private shown(): Shot | null {
    const fresh = (shot: Shot) =>
      this.time - this.seen[shot] <= (shot === 'smash' ? swingMemory : poseMemory);
    const only = this.drill?.shot;
    const options = (only ? [only] : allowed[this.height]).filter(fresh);
    if (!options.length || Math.abs(this.ball.x - this.x) > this.reach) return null;
    const perfect = perfectShot[this.height];
    return options.includes('smash') ? 'smash' : options.includes(perfect) ? perfect : options[0]!;
  }

  /**
   * A shot seen from `early` before until `late` after the ball's arrival counts. It does not play
   * the ball at once: the ball first flies into the hands, so it never turns round in the air.
   */
  private tryContact(): void {
    const t = this.flight;
    if (t < this.arrivalTime - early) return;
    const shot = this.shown();
    if (!shot || (this.armed && (shot !== 'smash' || this.armed.shot === 'smash'))) return;
    // A swing or pose is used once.
    this.seen[shot] = -10;
    this.armed = {
      shot,
      perfect: shot === perfectShot[this.height],
      at: Math.max(this.armed?.at ?? this.arrivalTime, t + strikeTime),
    };
  }

  /** Bends the last part of the flight, so that the ball arrives where the hands are. */
  private home(dt: number): void {
    const at = this.armed?.at ?? this.arrivalTime;
    const left = at - this.flight;
    if (left <= 0.004 || left > homeTime) return;
    const shot = this.armed?.shot ?? this.shown();
    if (!shot) return;
    const v = launch(this.ball, this.meeting(shot), left);
    const step = dt * this.speed;
    const k = Math.min(1, Math.max(1 - Math.exp(-step * 16), step / left));
    this.velocity.x += (v.x - this.velocity.x) * k;
    this.velocity.y += (v.y - this.velocity.y) * k;
    this.velocity.z += (v.z - this.velocity.z) * k;
  }

  /** Where the ball meets the hands for this shot. */
  private meeting(shot: Shot): Vec {
    const usual = contactPoint[shot];
    const hand = shot === 'smash' ? this.hands?.lead : this.hands?.both;
    if (!hand)
      return { x: this.x + clamp(this.ball.x - this.x, -0.3, 0.3), y: usual.y, z: usual.z };
    // On top of the hands; in front of them for a smash. Never inside the body or far away.
    const r = ballRadius;
    return {
      x: clamp(hand.x, this.x - 1.1, this.x + 1.1),
      y: clamp(hand.y + (shot === 'smash' ? 0.1 : r), 0.35, 3.5),
      z: clamp(hand.z + (shot === 'smash' ? r : 0.08), 0.35, 1.5),
    };
  }

  private strike(): void {
    const { shot, perfect } = this.armed!;
    this.armed = null;
    // The last step may land a few centimetres beside the hands.
    const at = this.meeting(shot);
    const b = this.ball;
    if (Math.hypot(at.x - b.x, at.y - b.y, at.z - b.z) < 0.25) Object.assign(b, at);
    if (this.drill) this.practiceHit(shot);
    else this.hit(shot, perfect);
  }

  private practiceHit(shot: Shot): void {
    this.lastShot = shot;
    this.lastShotTime = this.time;
    this.pop('GREAT!', 'perfect');
    this.signal(shot === 'smash' ? 'smash' : 'perfect', { ...this.ball });
    this.sendBack(shot, true);
  }

  private hit(shot: Shot, perfect: boolean): void {
    this.rally++;
    this.hits++;
    this.bestRally = Math.max(this.bestRally, this.rally);
    this.lastShot = shot;
    this.lastShotTime = this.time;
    const multiplier = 1 + Math.floor(this.rally / 10);
    let gained = points.hit;
    if (shot === 'smash') {
      this.smashes++;
      gained += points.smash;
      this.pop('POWER SMASH!', 'smash');
      this.signal('smash', { ...this.ball });
    } else if (perfect) {
      this.perfects++;
      gained += points.perfect;
      this.pop('PERFECT HIT!', 'perfect');
      this.signal('perfect', { ...this.ball });
    } else {
      this.pop('NICE!', 'hit');
      this.signal('hit', { ...this.ball });
    }
    this.score += gained * multiplier;
    if (this.rally % 10 === 0) {
      this.pop('COMBO ×' + this.rally, 'combo');
      this.signal('combo');
    }
    const level = Math.min(maxLevel, 1 + Math.floor(this.hits / hitsPerLevel));
    if (level > this.level) {
      this.level = level;
      this.pop('LEVEL ' + level, 'level');
      this.signal('level');
    }
    this.sendBack(shot, perfect);
  }

  private sendBack(shot: Shot, perfect: boolean): void {
    this.lastPerfect = perfect;
    // Aim: where the character stands, pushed by leaning; a good shot is drawn to a near target.
    let x = clamp(this.x * 1.2 + this.aim * 1.8, -wallHalf + 0.3, wallHalf - 0.3);
    let y = shotHeight[shot] + (this.random() - 0.5) * 0.4;
    const pull = perfect || shot === 'smash' ? 1.9 : 1.1;
    let best: Target | null = null,
      bestD = pull;
    for (const t of this.targets) {
      if (t.hitAge !== null) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (best) {
      x = best.x + (this.random() - 0.5) * best.r * 0.5;
      y = best.y + (this.random() - 0.5) * best.r * 0.5;
    }
    this.aimPoint = { x, y, z: wallZ - ballRadius };
    const t = shot === 'smash' ? 0.55 : shot === 'set' ? 1.05 : 0.85;
    this.phase = 'outgoing';
    this.phaseTime = 0;
    this.flight = 0;
    Object.assign(this.velocity, launch(this.ball, this.aimPoint, t));
  }

  private reachWall(): void {
    this.ball.z = wallZ - ballRadius;
    this.wallHit = { ...this.ball };
    this.wallHitTime = this.time;
    this.signal('wall', { ...this.ball });
    if (this.drill) {
      this.toServe();
      return;
    }
    let ring = 0;
    for (const t of this.targets) {
      if (t.hitAge !== null) continue;
      if (Math.hypot(t.x - this.ball.x, t.y - this.ball.y) > t.r + ballRadius * 0.5) continue;
      t.hitAge = 0;
      this.targetsHit++;
      const gained = points.target * (t.gold ? 2 : 1) * (1 + Math.floor(this.rally / 10));
      this.score += gained;
      ring = gained;
      this.pop('TARGET HIT!', 'target');
      this.pop('+' + gained + ' POINTS', 'points');
      this.signal(t.gold ? 'gold' : 'target', { x: t.x, y: t.y, z: wallZ });
      break;
    }
    if (this.party) {
      const gained = partyPoints[this.party] * (1 + Math.floor(this.rally / 10));
      this.partyHits++;
      this.score += gained;
      this.pop(this.party.toUpperCase() + '!', 'target');
      this.pop('+' + (ring + gained) + ' POINTS', 'points');
      this.signal(this.party, { ...this.ball });
    }
    this.pickArrival();
    this.throwBall({ ...this.ball });
  }

  private miss(): void {
    if (this.drill) {
      this.phase = 'missed';
      this.phaseTime = 0;
      this.pop('TRY AGAIN!', 'miss');
      this.signal('miss', { ...this.ball });
      return;
    }
    const free = this.gentle || !!this.wishes.endless;
    if (!free) this.lives--;
    this.rally = 0;
    this.phase = 'missed';
    this.phaseTime = 0;
    this.pop(free ? 'TRY AGAIN!' : this.lives > 0 ? 'MISSED!' : 'LAST BALL!', 'miss');
    this.signal('miss', { ...this.ball });
  }

  private targetCount(): number {
    return this.level >= 4 ? 3 : 2;
  }

  private fillTargets(): void {
    let tries = 0;
    while (
      this.targets.filter((t) => t.hitAge === null).length < this.targetCount() &&
      tries++ < 40
    ) {
      const gold = this.random() < 0.22;
      const r = (gold ? 0.5 : 0.62) * (this.wishes.bigger ? 1.35 : 1);
      const x = (this.random() * 2 - 1) * (wallHalf - 0.8);
      const y = wallBottom + 1 + this.random() * (wallTop - wallBottom - 1.8);
      if (this.targets.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r + 0.6)) continue;
      this.targets.push({ id: this.nextId++, x, y, r, gold, age: 0, hitAge: null });
    }
  }

  private pop(text: string, kind: Pop['kind']): void {
    this.pops.push({ id: this.popId++, text, kind });
    if (this.pops.length > 8) this.pops.shift();
  }
}

/** Character position from the player's sideways offset (torso lengths, + = right). */
export function courtX(sideways: number): number {
  if (!Number.isFinite(sideways)) return 0;
  const dead = 0.05;
  const v = Math.abs(sideways) <= dead ? 0 : sideways - Math.sign(sideways) * dead;
  return clamp(v * 2.9, -courtHalf, courtHalf);
}
