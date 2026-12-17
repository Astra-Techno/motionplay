/** Meteor Dodge rules. No 3D and no clock: time comes in as durations. Lanes: -1 left, 0, 1 right. */
export type Lane = -1 | 0 | 1;
/** rock: get out of its lanes. low: jump. high: duck. crystal: punch or kick it for points. */
export type MeteorKind = 'rock' | 'low' | 'high' | 'crystal';

export interface Meteor {
  readonly id: number;
  readonly kind: MeteorKind;
  /** Lanes it flies through. */
  readonly lanes: readonly Lane[];
  readonly travelMs: number;
  /** Time until it reaches the player; negative once past. */
  arrivesIn: number;
  state: 'coming' | 'passed' | 'gone';
}

export interface PlayerPose {
  readonly lane: Lane;
  readonly airborne: boolean;
  readonly ducking: boolean;
}

export type MeteorEvent = {
  readonly type: 'launch' | 'warn' | 'avoided' | 'hit' | 'missed';
  readonly meteor: Meteor;
};

export const RULES = Object.freeze({
  shields: 5,
  roundSeconds: 90,
  pointsAvoid: 10,
  pointsSmash: 20,
  /** Easy start, then faster over the round. */
  gapMs: [3000, 1800] as const,
  travelMs: [2800, 2000] as const,
  /** Being a little early or late is fine: a jump is short, and the camera sees it slightly late. */
  earlyMs: 600,
  earlyDodgeMs: 350,
  lateMs: 150,
  smashFromMs: 1000,
  warnMs: 1300,
  keepMs: 600,
});

const FIRST: readonly MeteorKind[] = ['rock', 'low', 'high', 'crystal'];
const ROCK_LANES: readonly (readonly Lane[])[] = [[0], [-1, 0], [0, 1]];
const ALL: readonly Lane[] = [-1, 0, 1];

export class MeteorRules {
  meteors: Meteor[] = [];
  shields: number = RULES.shields;
  private played = 0;
  private nextIn = 500;
  private id = 0;
  private kinds: MeteorKind[] = [];
  private readonly warned = new Set<number>();
  /** Time since the player last was in the air, ducked, or in each lane. */
  private since = { air: Infinity, duck: Infinity, lanes: [Infinity, Infinity, Infinity] };

  constructor(private readonly random: () => number) {}

  reset(): void {
    this.meteors = [];
    this.shields = RULES.shields;
    this.played = 0;
    this.nextIn = 500;
    this.kinds = [];
    this.warned.clear();
    this.since = { air: Infinity, duck: Infinity, lanes: [Infinity, Infinity, Infinity] };
  }

  update(dtMs: number, player: PlayerPose): MeteorEvent[] {
    const events: MeteorEvent[] = [];
    this.played += dtMs;
    const s = this.since;
    s.air = player.airborne ? 0 : s.air + dtMs;
    s.duck = player.ducking ? 0 : s.duck + dtMs;
    s.lanes = s.lanes.map((v, i) => (i === player.lane + 1 ? 0 : v + dtMs));

    this.nextIn -= dtMs;
    if (this.nextIn <= 0) {
      const meteor = this.launch();
      events.push({ type: 'launch', meteor });
      this.nextIn += this.ramp(RULES.gapMs);
    }
    for (const m of this.meteors) {
      m.arrivesIn -= dtMs;
      if (m.state !== 'coming') continue;
      if (m.arrivesIn <= RULES.warnMs && !this.warned.has(m.id)) {
        this.warned.add(m.id);
        events.push({ type: 'warn', meteor: m });
      }
      if (m.arrivesIn > -RULES.lateMs) continue;
      m.state = 'passed';
      if (m.kind === 'crystal') {
        events.push({ type: 'missed', meteor: m });
      } else if (this.isSafe(m)) {
        events.push({ type: 'avoided', meteor: m });
      } else {
        m.state = 'gone';
        this.shields = Math.max(0, this.shields - 1);
        events.push({ type: 'hit', meteor: m });
      }
    }
    this.meteors = this.meteors.filter((m) => m.state !== 'gone' && m.arrivesIn > -RULES.keepMs);
    return events;
  }

  /** A punch or a kick: smashes the nearest crystal in reach. */
  attack(): Meteor | null {
    const target = this.meteors.find(
      (m) => m.kind === 'crystal' && m.state === 'coming' && m.arrivesIn <= RULES.smashFromMs,
    );
    if (!target) return null;
    target.state = 'gone';
    this.meteors = this.meteors.filter((m) => m !== target);
    return target;
  }

  private isSafe(m: Meteor): boolean {
    const s = this.since;
    if (m.kind === 'low') return s.air <= RULES.earlyMs;
    if (m.kind === 'high') return s.duck <= RULES.earlyMs;
    return ALL.some((l) => !m.lanes.includes(l) && s.lanes[l + 1]! <= RULES.earlyDodgeMs);
  }

  private ramp([from, to]: readonly [number, number]): number {
    const k = Math.min(1, this.played / (RULES.roundSeconds * 1000));
    return from + (to - from) * k;
  }

  private launch(): Meteor {
    const n = this.kinds.length;
    let kind = FIRST[n]; // every kind once first, then mixed
    while (!kind || (kind === this.kinds[n - 1] && kind === this.kinds[n - 2])) {
      const r = this.random();
      kind = r < 0.4 ? 'rock' : r < 0.6 ? 'low' : r < 0.8 ? 'high' : 'crystal';
    }
    this.kinds.push(kind);
    const lanes =
      kind === 'rock'
        ? ROCK_LANES[Math.min(2, Math.floor(this.random() * 3))]!
        : kind === 'crystal'
          ? ([0] as const)
          : ALL;
    const travelMs = this.ramp(RULES.travelMs);
    const meteor: Meteor = {
      id: ++this.id,
      kind,
      lanes,
      travelMs,
      arrivesIn: travelMs,
      state: 'coming',
    };
    this.meteors.push(meteor);
    return meteor;
  }
}
