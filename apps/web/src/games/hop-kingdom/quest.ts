import {
  RULES,
  calculateSpawnPoints,
  createInitialHopState,
  createPlatformerSpawn,
  getRequiredMove,
  isMoveInTimingWindow,
  type PlatformerSpawn,
  type PlatformerMove,
  type Lane,
  type PlatformerEntityKind,
} from './rules';
const tutorial: PlatformerEntityKind[] = [
  'mystery-cube',
  'beetle',
  'swooping-owl',
  'acorn-shell',
  'coin-trail',
];
const cues = {
  'mystery-cube': 'PUNCH GOLD CUBE!',
  beetle: 'JUMP BEETLE!',
  'swooping-owl': 'DUCK OWL!',
  'acorn-shell': 'KICK SHELL!',
  'coin-trail': 'STEP',
};
export const duration = RULES.roundSeconds * 1000;
export type Result = 'hit' | 'miss' | 'skip' | 'frenzy';
export class Quest {
  state = createInitialHopState();
  best = 0;
  charge = 0;
  time = 0;
  next = 0;
  number = 0;
  target: PlatformerSpawn | null = null;
  last: PlatformerEntityKind | null = null;
  lane: Lane = 0;
  private stepUntil = 0;
  private heldLane: Lane = 0;
  pending: { move: PlatformerMove; start: number; at: number; from: number } | null = null;
  resolved: PlatformerMove | null = null;
  recoverUntil = 0;
  // Distance to the object pivot, including the reach and front face of each model.
  get contactDepth() {
    const move = this.pending?.move ?? this.resolved;
    if (move === 'dodge' || move === 'duck') return 0.35;
    if (move === 'jump') return 0.15;
    return this.last === 'mystery-cube' ? 2.04 : this.last === 'acorn-shell' ? 1.43 : 1.08;
  }
  get depth() {
    const p = this.pending;
    if (!p) return 18 * Math.max(0, 1 - this.progress) ** 1.48 + this.contactDepth;
    const end = this.contactDepth;
    return end + (p.from - end) * Math.max(0, (p.at - this.time) / (p.at - p.start));
  }
  points = 0;
  doubled = false;
  constructor(private readonly random: () => number) {}
  get cue() {
    const t = this.target;
    if (!t) return this.time > duration - 4500 ? 'RING THE BELL!' : 'GET READY!';
    return t.kind === 'coin-trail' ? (t.lane === 1 ? 'STEP RIGHT!' : 'STEP LEFT!') : cues[t.kind];
  }
  get progress() {
    const t = this.target;
    return t ? (this.time - t.spawnTimeMs) / (t.impactTimeMs - t.spawnTimeMs) : 0;
  }
  tick(now: number, held: 'left' | 'right' | null = null): Result | null {
    const s = this.state;
    s.frenzyRemainingMs = Math.max(0, s.frenzyRemainingMs - Math.max(0, now - this.time));
    this.time = now;
    this.heldLane = held === 'left' ? -1 : held === 'right' ? 1 : 0;
    if (!this.target && now >= duration - 3900) this.lane = 0;
    if (this.pending) {
      if (now >= this.pending.at) return this.contact();
      return null;
    }
    if (this.target && now > this.target.impactTimeMs + RULES.lateWindowMs) {
      const obstacle = this.target.kind !== 'coin-trail';
      this.resolved = null;
      if (obstacle) {
        s.hearts = Math.max(0, s.hearts - 1);
        this.lane = this.target.lane;
        this.recoverUntil = now + 560;
        this.next = Math.max(this.next, now + 570);
      }
      s.streak = 0;
      this.target = null;
      this.stepUntil = 0;
      return obstacle ? 'miss' : 'skip';
    }
    if (!this.target && now >= this.next && now < duration - 5400) {
      const raw = createPlatformerSpawn(this.number, now, this.random);
      const kind =
        tutorial[this.number] ??
        (this.last === raw.kind
          ? tutorial[(tutorial.indexOf(raw.kind) + 1) % tutorial.length]!
          : raw.kind);
      const lane = kind === 'coin-trail' ? raw.lane || 1 : raw.lane;
      this.target = {
        ...raw,
        kind,
        lane,
        requiredMove: getRequiredMove(kind),
        grantsStarBerry: kind === 'mystery-cube' && raw.grantsStarBerry,
      };
      this.number++;
      this.last = kind;
      this.resolved = null;
      this.lane = 0;
      this.stepUntil = 0;
      this.next = raw.impactTimeMs + 480;
    }
    // Accept a sustained lean once the obstacle enters range.
    const side = this.steering;
    if (this.target && side && isMoveInTimingWindow(now, this.target.impactTimeMs)) {
      const same = this.target.lane === side;
      if (same === (this.target.kind === 'coin-trail'))
        this.move('dodge', side === -1 ? 'left' : 'right');
    }
    return null;
  }
  get steering(): Lane {
    if (!this.target || this.pending) return 0;
    return this.heldLane || (this.time < this.stepUntil ? this.lane : 0);
  }
  move(move: PlatformerMove, side?: 'left' | 'right'): PlatformerMove | null {
    const t = this.target;
    if (!t || this.pending) return null;
    const step = move === 'dodge';
    if (step && !side) return null;
    if (step && side) {
      this.lane = side === 'left' ? -1 : 1;
      this.stepUntil = this.time + 610;
    }
    if (!isMoveInTimingWindow(this.time, t.impactTimeMs)) return null;
    if (t.kind === 'coin-trail') {
      if (!step || (side === 'left' ? -1 : 1) !== t.lane) return null;
    } else if (move !== t.requiredMove && !step && !(move === 'punch' && t.requiredMove === 'kick'))
      return null;
    if (step && t.kind !== 'coin-trail' && this.lane === t.lane) return null;
    this.lane = step && side ? (side === 'left' ? -1 : 1) : t.lane;
    const actual = step ? move : t.requiredMove;
    const delay = { punch: 135, kick: 175, jump: 390, duck: 160, dodge: 210 }[actual];
    this.pending = { move: actual, start: this.time, at: this.time + delay, from: this.depth };
    return actual;
  }
  private contact(): Result {
    const t = this.target!;
    this.resolved = this.pending!.move;
    this.pending = null;
    this.next = Math.max(this.next, this.time + 540);
    this.recoverUntil = this.time + 260;
    const s = this.state;
    this.doubled = s.frenzyRemainingMs > 0;
    this.points = calculateSpawnPoints(t.kind, this.doubled);
    s.score += this.points;
    s.streak++;
    this.best = Math.max(s.streak, this.best);
    s.coins += t.kind === 'coin-trail' ? 3 : 1;
    this.target = null;
    if (++this.charge >= RULES.frenzyEveryHits || t.grantsStarBerry) {
      this.charge = 0;
      s.frenzyRemainingMs = RULES.frenzyDurationMs;
      return 'frenzy';
    }
    return 'hit';
  }
}
