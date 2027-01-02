/**
 * Two people who play at the same time. Each has a seat (left or right) with their own id, their own
 * calibration, their own moves and their own half of the 1280x720 play space. Before the round the
 * seat is the side of the picture somebody stands on; from the countdown on it is the person's, also
 * when they walk over to the other side.
 *
 * The rule for the round: **whenever it is not sure who is who, nobody plays.**
 *
 * - mixed up (they crossed or hid each other, and look alike): both stand still at once
 * - one is gone: that side stands still; after about a second the whole round waits, clock and score
 *   as they are, so nobody gains or loses by it
 * - both are back and sure: 3, 2, 1, and on
 *
 * Pure; time comes with the readings and the frames. The lock is `multiPlayerLock.ts`. No game uses
 * this yet (docs/commercial-edition/TWO_PLAYER_ARCHITECTURE.md).
 */
import type { TimestampMs } from '../types';
import { BodyMotion } from './bodyMotion';
import {
  CalibrationReader,
  type CalibrationReport,
  type CameraConditions,
} from './calibrationReport';
import { ComfortLearner } from './comfort';
import type { BodyConfig } from './config';
import { MultiPlayerLock, type MultiPlayerLockConfig, type SlotPick } from './multiPlayerLock';
import type { PlayerCertainty } from './playerIdentity';
import { GameSession, type SessionConfig, type SessionView } from './session';
import type { BodyDetection, BodyEvent, BodySide, BodyState } from './types';

/** The player's left and right, as they see themselves on the screen. */
export const SEATS: readonly BodySide[] = ['left', 'right'];
/** The middle of each half of the 1280x720 play space: where the standing hips are drawn. */
export const SEAT_X: Readonly<Record<BodySide, number>> = { left: 320, right: 960 };

export interface TwoPlayersOptions {
  /** Flip the picture, so that the player's right is right on the screen (default true). */
  readonly mirror?: boolean;
  readonly lock?: Partial<MultiPlayerLockConfig>;
  /** For both; goes over what two players need (`SEAT_CONFIG`). */
  readonly body?: Partial<BodyConfig>;
  readonly session?: Partial<SessionConfig>;
}

export interface SeatView {
  readonly side: BodySide;
  readonly playerId: string | null;
  readonly certainty: PlayerCertainty;
  /** It is not known which of the two this is. */
  readonly mixed: boolean;
  /** They should go to their own side and hold a hand up. */
  readonly raiseHand: boolean;
  /** Joints are in this seat's half, wherever the person stands in the room. */
  readonly state: BodyState;
}

export interface TwoPlayersFrame {
  readonly timestampMs: TimestampMs;
  readonly lateMs: number;
  readonly seats: Readonly<Record<BodySide, SeatView>>;
  /** Each move belongs to one seat, and none came from a reading that was not sure. */
  readonly events: readonly (BodyEvent & { readonly seat: BodySide })[];
  /** The bodies as they were followed in this reading; for drawing and counting. */
  readonly picks: Readonly<Record<BodySide, SlotPick>>;
}

/**
 * What the round waits for: `who` is who, one of them (`left`, `right`), `both`, or nothing.
 */
export type PairWait = 'who' | BodySide | 'both' | null;

export interface PairRoundView extends SessionView {
  readonly waitFor: PairWait;
  /** Sides that play right now. The other one just stands still; nothing is lost there. */
  readonly active: readonly BodySide[];
}

/** What is different with two: each has half the room, and a new spot is normal. */
export const SEAT_CONFIG: Partial<BodyConfig> = Object.freeze({
  asideHoldMaxMs: 1200,
  pxPerUnit: 130,
});
/** Both back in view this long: 3, 2, 1. */
const backMs = 500;

interface Seat {
  readonly side: BodySide;
  readonly slot: number;
  readonly motion: BodyMotion;
  readonly reader: CalibrationReader;
  readonly comfort: ComfortLearner;
}

export class TwoPlayers {
  readonly lock: MultiPlayerLock;
  private readonly seats: readonly Seat[];
  private readonly session: GameSession;
  private lateMs = 0;
  private round: PairRoundView;

  constructor(options: TwoPlayersOptions = {}) {
    const mirror = options.mirror ?? true;
    const low = { minX: 0, maxX: 0.5 };
    const high = { minX: 0.5, maxX: 1 };
    this.lock = new MultiPlayerLock({
      // Zones are in the camera's own picture: there the player's left is on the right.
      zones: mirror ? [high, low] : [low, high],
      ...options.lock,
      slots: 2,
    });
    this.seats = SEATS.map((side, slot) => ({
      side,
      slot,
      motion: new BodyMotion({
        mirror,
        config: { ...SEAT_CONFIG, ...options.body, hipX: SEAT_X[side] },
      }),
      reader: new CalibrationReader(side === 'left' ? 0.25 : 0.75),
      comfort: new ComfortLearner(),
    }));
    this.session = new GameSession({ autoResumeMs: backMs, ...options.session });
    this.round = this.view(this.session.getView());
  }

  /** One reading of the camera: every body in the picture. `lateMs`: how old the picture is. */
  note(
    detections: readonly BodyDetection[],
    timestampMs: TimestampMs,
    lateMs = 0,
  ): TwoPlayersFrame {
    this.lateMs = lateMs;
    const picks = this.lock.pick(detections, timestampMs);
    const events: (BodyEvent & { seat: BodySide })[] = [];
    for (const seat of this.seats) {
      const pick = picks[seat.slot]!;
      if (pick.switched) {
        seat.motion.reset();
        seat.reader.clear();
        seat.comfort.clear();
      } else if (pick.remeasure) {
        // They stand somewhere else now, as tall as before: nobody has to stand still for it.
        const pose = seat.motion.exportPose();
        seat.motion.reset();
        seat.motion.expectPose(pose);
      }
      const sample = seat.motion.update(pick.detection, timestampMs, lateMs);
      seat.reader.note(sample.state);
      if (pick.detection) seat.comfort.note(sample.state);
      seat.motion.setScale(seat.comfort.scale(seat.reader.seated));
      // A move that ends because its player is gone is no move.
      if (pick.detection)
        for (const e of sample.events) events.push(Object.assign({}, e, { seat: seat.side }));
    }
    return {
      timestampMs,
      lateMs,
      seats: this.both((s) => this.seat(s)),
      events,
      picks: this.both((s) => picks[s.slot]!),
    };
  }

  /** Readings may have stopped; call it regularly, on the clock of their arrival. */
  tick(nowMs: TimestampMs): void {
    this.lock.tick(nowMs - this.lateMs);
    for (const s of this.seats) s.motion.tick(nowMs - this.lateMs);
  }

  /**
   * The round, once per picture on the screen. Both hold a hand up to begin (or `startRequested`).
   */
  update(dtMs: number, startRequested = false): PairRoundView {
    const now = this.both((s) => this.seat(s));
    const both = SEATS.map((side) => now[side]);
    const sure = both.every((s) => s.certainty === 'sure');
    const before = this.session.getView().phase;
    const mixed = this.lock.isLocked() && both.some((s) => s.mixed);
    if (mixed && (before === 'playing' || before === 'countdown')) this.session.pause();
    const ok = sure && both.every((s) => s.state.hint === 'ok');
    const up = (s: SeatView) => s.state.raised ?? (s.state.raising || null);
    const view = this.session.update(
      {
        hint: ok
          ? 'ok'
          : sure && both.every((s) => s.state.hint === 'ok' || s.state.hint === 'stand_still')
            ? 'stand_still'
            : 'no_body',
        raised: both.every(up) ? up(both[0]!) : null,
        raising: both.every(up) ? up(both[0]!) : null,
      },
      dtMs,
      startRequested,
      !sure,
    );
    if (view.phase === 'ready' || view.phase === 'finished') {
      if (this.lock.isLocked()) this.lock.unlock();
    } else if (!this.lock.isLocked()) this.lock.lock();
    return (this.round = this.view(view));
  }

  /** The game's own end, for example when a goal is reached. */
  finish(): void {
    this.session.finish();
  }
  pause(): void {
    this.session.pause();
  }
  /** Back to the start: the sides decide again. */
  reset(): void {
    this.session.reset();
    this.lock.unlock();
    this.round = this.view(this.session.getView());
  }
  /** Two other people: everything about the last two is forgotten. */
  changePlayers(): void {
    this.lock.reset();
    for (const s of this.seats) {
      s.motion.reset();
      s.reader.clear();
      s.comfort.clear();
    }
    this.reset();
  }
  /** "Find us again", when somebody changed their shirt. */
  findPlayers(): void {
    this.lock.findPlayers();
  }

  getSeat(side: BodySide): SeatView {
    return this.seat(this.seats.find((s) => s.side === side)!);
  }
  getRound(): PairRoundView {
    return this.round;
  }
  /** Each player's own; the spot it asks for is the middle of their half. */
  getCalibration(side: BodySide, conditions?: CameraConditions): CalibrationReport {
    const s = this.seats.find((seat) => seat.side === side)!;
    s.reader.note(s.motion.getState());
    return s.reader.report(conditions, s.comfort.range());
  }

  private both<T>(of: (seat: Seat) => T): Record<BodySide, T> {
    return { left: of(this.seats[0]!), right: of(this.seats[1]!) };
  }

  private seat(s: Seat): SeatView {
    const p = this.lock.getPicks()[s.slot]!;
    const state = s.motion.getState();
    return {
      side: s.side,
      playerId: p.playerId,
      certainty: p.certainty,
      mixed: p.mixed,
      raiseHand: p.ask !== null,
      state: s.reader.seated ? { ...state, seated: true } : state,
    };
  }

  private view(v: SessionView): PairRoundView {
    const now = this.seats.map((s) => this.seat(s));
    const gone = now.filter((s) => s.certainty !== 'sure' || s.state.hint === 'no_body');
    return {
      ...v,
      waitFor: now.some((s) => s.mixed)
        ? 'who'
        : gone.length === 2
          ? 'both'
          : (gone[0]?.side ?? null),
      active:
        v.phase === 'playing' && !now.some((s) => s.mixed)
          ? now.filter((s) => !gone.includes(s) && s.state.hint === 'ok').map((s) => s.side)
          : [],
    };
  }
}
