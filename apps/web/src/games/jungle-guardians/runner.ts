import { RULES, selectHatchling, type JungleBranch, type HatchlingId } from './rules';
export type Lane = -1 | 0 | 1;
export type Obstacle = 'log' | 'vine' | 'gem' | 'boulder' | 'gate' | 'relic' | 'fruit' | 'gold';
export interface Encounter {
  id: number;
  lane: Lane;
  at: number;
  kind: Obstacle;
  done: boolean;
}
export type Action = 'left' | 'right' | 'jump' | 'duck' | 'kick' | 'punch';
export const GAP = 2.45;
export const heightAt = (z: number) => 0.44 * Math.sin((Math.PI * z) / 48);
export const bend = (z: number) => 4.4 * Math.sin((Math.PI * z) / 48);
export const distanceAt = (sec: number) => sec * 8 + 0.028 * sec * sec;
export const FINISH = distanceAt(87);
export interface Contact {
  item: Encounter;
  points: number;
  broken: boolean;
  miss: boolean;
}
const lanes: Lane[] = [-1, 0, 1];
export class Run {
  ms = 0;
  x = 0;
  lane: Lane = 0;
  airborne = 0;
  sliding = 0;
  striking = 0;
  kicking = false;
  stumble = 0;
  score = 0;
  chain = 0;
  fruit = 0;
  relics = 0;
  path: JungleBranch = 'canopy-trail';
  hatch: HatchlingId | null = null;
  items: Encounter[] = [];
  private next = 0;
  private serial = 0;
  private lastLane: Lane = 0;
  private readonly shower: number;
  constructor(private rng: () => number) {
    this.shower = 12 + Math.floor(rng() * 10);
    this.extend();
  }
  get distance() {
    return Math.min(FINISH, distanceAt(this.ms / 1000));
  }
  get jump() {
    const t = this.airborne / 950;
    return 8.8 * t * (1 - t);
  }
  get progress() {
    return Math.min(1, this.distance / FINISH);
  }
  get finale() {
    return this.ms >= 87000;
  }
  get nextThreat() {
    return this.items.find(
      (i) =>
        !i.done &&
        i.at >= this.distance &&
        i.kind !== 'fruit' &&
        i.kind !== 'gold' &&
        i.kind !== 'relic' &&
        (i.kind === 'gate' || i.lane === this.lane),
    );
  }
  private cameraTarget: number | null = null;
  // Shoulder displacement is in torso lengths. Give immediate visual feedback
  // inside the transition band, then lock onto a lane until the player returns.
  steer(offset: number) {
    if (this.finale || !Number.isFinite(offset)) return;
    const magnitude = Math.abs(offset);
    const side = offset < 0 ? -1 : 1;
    if (magnitude >= 0.24) this.lane = side;
    else if (magnitude <= 0.14 || this.lane !== side) this.lane = 0;
    const amount = Math.max(0, Math.min(1, (magnitude - 0.09) / 0.15));
    this.cameraTarget = this.lane || side * amount * 0.52;
  }
  act(action: Action) {
    if (this.finale) return;
    if (action === 'left' || action === 'right') {
      this.lane = Math.max(-1, Math.min(1, this.lane + (action === 'left' ? -1 : 1))) as Lane;
    } else if (action === 'jump') {
      if (!this.airborne) {
        this.airborne = 950;
        this.sliding = 0;
      }
    } else if (action === 'duck') {
      this.sliding = 900;
      this.airborne = 0;
    } else {
      this.striking = 530;
      this.kicking = action === 'kick';
    }
  }
  private put(kind: Obstacle, lane: Lane, time: number) {
    this.items.push({ kind, lane, at: distanceAt(time), done: false, id: this.serial++ });
  }
  // Generate beyond the fog. Once a fork is crossed, only the unseen trail is rerolled.
  private extend() {
    while (this.next < 43 && distanceAt(2 * this.next) < this.distance + 65) {
      const n = this.next++,
        time = 2 * n + 2;
      if (n === 14 || n === 29) {
        this.put('gate', 0, time);
        this.lastLane = 0;
        continue;
      }
      if (n === 0) {
        for (const side of [-1, 1] as const)
          for (let j = 0; j < 4; j++) this.put('fruit', side, 1.5 + j * 0.44);
        continue;
      }
      if (n === 1) continue;
      const roll = this.rng();
      const safe: Lane = this.lastLane === 0 ? (roll < 0.5 ? -1 : 1) : 0;
      const hazard: Obstacle =
        n === 2
          ? 'boulder'
          : n === 3
            ? 'log'
            : n === 4
              ? 'vine'
              : n === 5
                ? 'gem'
                : this.path === 'crystal-cave'
                  ? roll < 0.65
                    ? 'gem'
                    : 'boulder'
                  : this.path === 'splash-lagoon'
                    ? roll < 0.5
                      ? 'vine'
                      : 'log'
                    : roll < 0.25
                      ? 'log'
                      : roll < 0.5
                        ? 'vine'
                        : roll < 0.78
                          ? 'boulder'
                          : 'gem';
      const target: Lane = n === 2 ? 0 : this.lastLane;
      const golden = n >= this.shower && n < this.shower + 3;
      if (!golden) {
        this.put(hazard, target, time);
        if (n > 6 && this.rng() < 0.58) {
          const other = lanes.find((l) => l !== safe && l !== target)!;
          this.put(hazard === 'boulder' ? 'log' : 'boulder', other, time);
        }
      }
      for (let j = 0; j < 4; j++) {
        const when = time - 0.64 + j * 0.39;
        this.put(golden ? 'gold' : j === 2 && n % 6 === 0 ? 'relic' : 'fruit', safe, when);
        if (golden) for (const lane of lanes) if (lane !== safe) this.put('gold', lane, when);
      }
      this.lastLane = safe;
    }
    this.items.sort((a, b) => a.at - b.at);
  }
  tick(dt: number, heldDuck = false) {
    const events: Contact[] = [];
    while (dt > 0) {
      const step = Math.min(16, dt);
      dt -= step;
      if (this.ms >= RULES.roundSeconds * 1000) break;
      this.ms = Math.min(RULES.roundSeconds * 1000, this.ms + step);
      this.x +=
        ((this.cameraTarget ?? this.lane) * GAP - this.x) *
        (1 - Math.exp(-step / (this.cameraTarget === null ? 68 : 24)));
      this.airborne = Math.max(0, this.airborne - step);
      this.sliding = heldDuck && !this.airborne ? 900 : Math.max(0, this.sliding - step);
      this.striking = Math.max(0, this.striking - step);
      this.stumble = Math.max(0, this.stumble - step);
      const d = this.distance;
      if (this.next < 43 && distanceAt(this.next * 2) < d + 65) this.extend();
      for (const item of this.items) {
        const dz = item.at - d;
        if (dz > 2.3) break;
        if (item.done) continue;
        const near = Math.abs(this.x - item.lane * GAP) < 1.02;
        const smash = near && item.kind === 'gem' && this.striking > 0;
        if (dz > (smash ? 2.3 : 0.45)) continue;
        if (item.kind === 'gate') {
          if (Math.abs(this.x) <= 0.75) {
            this.stumble = 580;
            this.chain = 0;
            events.push({ item, points: 0, broken: false, miss: true });
          } else {
            this.path = this.x < 0 ? 'crystal-cave' : 'splash-lagoon';
            events.push({ item, points: 0, broken: false, miss: false });
          }
          item.done = true;
          continue;
        }
        const pickup = ['fruit', 'gold', 'relic'].includes(item.kind);
        if (!near || (pickup && this.jump > 1.45)) {
          if (dz < -0.6) item.done = true;
          continue;
        }
        const cleared =
          smash ||
          pickup ||
          (item.kind === 'log' &&
            (this.jump > 0.8 || (this.cameraTarget !== null && this.airborne > 850))) ||
          (item.kind === 'vine' && this.sliding > 0);
        // Keep a missed obstacle open for one slow pose sample. Successful
        // contacts still resolve immediately, including a newly detected jump.
        if (!cleared && this.cameraTarget !== null && dz > -(8 + (0.056 * this.ms) / 1000) * 0.08)
          continue;
        item.done = true;
        if (!cleared) {
          this.chain = 0;
          this.stumble = 580;
          events.push({ item, points: 0, broken: false, miss: true });
          continue;
        }
        this.chain++;
        if (pickup) this.fruit++;
        if (item.kind === 'relic') this.relics++;
        const points =
          (item.kind === 'gold' ? 30 : item.kind === 'relic' ? 75 : pickup ? 15 : 25) *
          (1 + Math.min(3, Math.floor(this.chain / 10)));
        this.score += points;
        events.push({ item, points, broken: smash, miss: false });
      }
      if (this.finale && !this.hatch)
        this.hatch = selectHatchling(Math.min(1, this.fruit / 85), this.rng);
      if (this.ms >= RULES.roundSeconds * 1000) break;
    }
    while (this.items[0] && this.items[0].at < this.distance - 10) this.items.shift();
    return events;
  }
}
