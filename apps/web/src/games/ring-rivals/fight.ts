/**
 * The rules of a fight against a robot: it glows, it swings, you get out of the way, it is open, you
 * hit. Pure: time and chance come from outside, and nothing here knows about pictures or cameras.
 */
import { answerTo, type Answer, type Blow, type Rival } from './rivals';

export type Side = 'left' | 'right';
export type Hit = 'straight' | 'side' | 'up' | 'kick';
export type Phase = 'ring' | 'guard' | 'windup' | 'strike' | 'open' | 'down' | 'break' | 'over';

export const rounds = 3;
export const roundMs = 45_000;
export const breakMs = 6000;
/** Before the first attack of a round. */
const settleMs = 1600;
/** From the start of the swing until it has gone past, or has landed. */
export const strikeMs = 460;
/** An answer counts this long: a camera sees a duck a little late, a child ducks a little early. */
export const answerMs = 750;
/** The first glow of a second blow is this much shorter. */
const againShare = 0.72;
/** One arm cannot land two punches faster than this. */
export const handMs = 320;
export const fullPower = 5;
/** What a blow takes from a robot that is wide open. One camera sees hooks best, so they give most. */
const worth: Readonly<Record<Hit, number>> = { straight: 6, side: 8, up: 8, kick: 9 };
const powerWorth = 34;
/** The robot switches off slowly before the winner is told. */
export const downMs = 3200;

export interface Attack {
  readonly blow: Blow;
  /** The robot's own arm or leg. */
  readonly side: Side;
  readonly answer: Answer;
}
export type FightEvent =
  | { readonly type: 'round'; readonly n: number }
  | { readonly type: 'windup'; readonly attack: Attack; readonly ms: number }
  | { readonly type: 'strike'; readonly attack: Attack }
  | { readonly type: 'avoided'; readonly attack: Attack; readonly points: number }
  | { readonly type: 'hurt'; readonly attack: Attack; readonly wrong: Answer | null }
  | {
      readonly type: 'hit';
      readonly hit: Hit;
      readonly hand: Side;
      /** `clean` while it is open, `blocked` on its guard, `power` with a full meter. */
      readonly how: 'clean' | 'blocked' | 'power';
      readonly points: number;
      readonly run: number;
    }
  | { readonly type: 'charged' }
  | { readonly type: 'break'; readonly n: number }
  | { readonly type: 'down'; readonly winner: 'you' | 'robot' }
  | { readonly type: 'over'; readonly result: Result };

export interface Result {
  readonly won: boolean;
  /** Knocked out, rather than on energy when the time was up. */
  readonly knockout: boolean;
  readonly stars: number;
  readonly score: number;
  readonly landed: number;
  readonly avoided: number;
  readonly attacks: number;
  readonly bestRun: number;
}

export class Fight {
  phase: Phase = 'ring';
  /** ms in this phase. */
  age = 0;
  round = 1;
  left = roundMs;
  /** 0 to 1. */
  you = 1;
  robot = 1;
  /** 0 to `fullPower`. */
  meter = 0;
  score = 0;
  run = 0;
  attack: Attack | null = null;
  /** How long this windup, guard or opening lasts. */
  span = settleMs;
  result: Result | null = null;
  private landed = 0;
  private avoided = 0;
  private attacks = 0;
  private bestRun = 0;
  private clock = 0;
  private winner: 'you' | 'robot' | null = null;
  private readonly lastAnswer: Record<Answer, number> = { duck: -1e9, dodge: -1e9, jump: -1e9 };
  private readonly lastHand: Record<Side, number> = { left: -1e9, right: -1e9 };
  private streak = 0;
  private lastBlow: Blow | null = null;

  constructor(
    readonly rival: Rival,
    private readonly random: () => number,
    private readonly tell: (e: FightEvent) => void = () => undefined,
  ) {}

  /** The bell: call once the player is ready. */
  begin(): void {
    this.to('guard', settleMs);
    this.tell({ type: 'round', n: this.round });
  }

  /** The camera or a key: the player is down, aside or in the air right now. */
  answer(a: Answer): void {
    this.lastAnswer[a] = this.clock;
  }

  /** A punch or a kick. */
  punch(hit: Hit, hand: Side): void {
    if (this.phase !== 'guard' && this.phase !== 'windup' && this.phase !== 'open') return;
    if (this.clock - this.lastHand[hand] < handMs) return;
    this.lastHand[hand] = this.clock;
    const open = this.phase === 'open';
    const power = open && this.meter >= fullPower;
    const strength = power ? powerWorth : worth[hit] * (open ? 1 : this.rival.leaks);
    const how = power ? 'power' : open ? 'clean' : 'blocked';
    let points = 10;
    if (open) {
      this.run++;
      this.landed++;
      this.bestRun = Math.max(this.bestRun, this.run);
      points = power ? 1000 : 100 + 50 * Math.min(8, this.run - 1);
      if (power) this.meter = 0;
      else if (++this.streak % 3 === 0) this.charge();
    }
    this.score += points;
    this.robot = Math.max(0, this.robot - strength / this.rival.energy);
    this.tell({ type: 'hit', hit, hand, how, points, run: this.run });
    if (this.robot <= 0) this.fall('you');
  }

  /** The fight stood still: a blow that was on its way is wound up again from the start. */
  resume(): void {
    if ((this.phase !== 'windup' && this.phase !== 'strike') || !this.attack) return;
    const ms = this.rival.windup;
    this.to('windup', ms);
    this.tell({ type: 'windup', attack: this.attack, ms });
  }

  advance(ms: number): void {
    // Long gaps are cut up, so that no phase is jumped over.
    for (let rest = ms; rest > 0; rest -= 50) this.step(Math.min(50, rest));
  }

  private step(ms: number): void {
    if (this.phase === 'ring' || this.phase === 'over') return;
    this.clock += ms;
    this.age += ms;
    if (this.phase === 'down') {
      if (this.age >= downMs) this.end(true);
      return;
    }
    if (this.phase === 'break') {
      if (this.age >= breakMs) {
        this.round++;
        this.left = roundMs;
        this.begin();
      }
      return;
    }
    this.left = Math.max(0, this.left - ms);
    // The bell waits for a blow that is on its way, and for the opening after it.
    if (this.left <= 0 && this.phase === 'guard') return this.bell();
    if (this.phase === 'strike') {
      if (this.age >= strikeMs) this.land();
    } else if (this.age >= this.span) {
      if (this.phase === 'guard') this.wind(this.rival.windup);
      else if (this.phase === 'windup') {
        this.to('strike', strikeMs);
        this.tell({ type: 'strike', attack: this.attack! });
      } else this.rest();
    }
  }

  private to(phase: Phase, span: number): void {
    this.phase = phase;
    this.age = 0;
    this.span = span;
  }

  private rest(): void {
    this.attack = null;
    const [a, b] = this.rival.rest;
    this.to('guard', a + (b - a) * this.random());
  }

  private wind(ms: number): void {
    const side: Side = this.random() < 0.5 ? 'left' : 'right';
    const { blows } = this.rival;
    // The first two rounds' first blows teach: never the same one three times in a row.
    let blow: Blow = 'hook';
    let pick = this.random() * (blows.hook + blows.straight + blows.sweep);
    for (const b of ['hook', 'straight', 'sweep'] as const) {
      if (pick < blows[b]) {
        blow = b;
        break;
      }
      pick -= blows[b];
    }
    const second = blow === 'hook' ? 'straight' : 'hook';
    if (this.attacks === 1 && blow === this.lastBlow && blows[second] > 0) blow = second;
    this.lastBlow = blow;
    this.attacks++;
    this.attack = { blow, side, answer: answerTo[blow] };
    this.to('windup', ms);
    this.tell({ type: 'windup', attack: this.attack, ms });
  }

  private land(): void {
    const attack = this.attack!;
    const did = (a: Answer) => this.clock - this.lastAnswer[a] <= answerMs;
    if (did(attack.answer)) {
      this.avoided++;
      this.score += 150;
      this.tell({ type: 'avoided', attack, points: 150 });
      this.charge();
      if (this.left > 0 && this.random() < this.rival.again)
        return this.wind(this.rival.windup * againShare);
      this.to('open', this.rival.open);
      return;
    }
    this.run = 0;
    this.streak = 0;
    this.you = Math.max(0, this.you - this.rival.power / 100);
    const wrong = (['duck', 'dodge', 'jump'] as const).find((a) => did(a)) ?? null;
    this.tell({ type: 'hurt', attack, wrong });
    if (this.you <= 1e-6) this.fall('robot');
    else this.rest();
  }

  private charge(): void {
    if (this.meter >= fullPower) return;
    if (++this.meter === fullPower) this.tell({ type: 'charged' });
  }

  private fall(winner: 'you' | 'robot'): void {
    this.winner = winner;
    this.attack = null;
    if (winner === 'you') this.score += 1000 + 10 * Math.round(this.leftOver() / 1000);
    this.to('down', downMs);
    this.tell({ type: 'down', winner });
  }

  /** What is left of all rounds, ms. */
  private leftOver(): number {
    return this.left + (rounds - this.round) * roundMs;
  }

  private bell(): void {
    this.attack = null;
    if (this.round >= rounds) {
      this.winner = this.you >= this.robot ? 'you' : 'robot';
      return this.end(false);
    }
    this.to('break', breakMs);
    this.tell({ type: 'break', n: this.round });
  }

  private end(knockout: boolean): void {
    const won = this.winner === 'you';
    this.score += won ? Math.round(this.you * 100) * 10 : 0;
    this.result = {
      won,
      knockout,
      stars: won ? 1 + (knockout ? 1 : 0) + (this.you >= 0.6 ? 1 : 0) : 0,
      score: this.score,
      landed: this.landed,
      avoided: this.avoided,
      attacks: this.attacks,
      bestRun: this.bestRun,
    };
    this.to('over', 0);
    this.tell({ type: 'over', result: this.result });
  }
}
