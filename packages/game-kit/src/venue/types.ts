/**
 * Commercial Studio Mode: the words its parts share. A studio day is a list of events that is only
 * added to (`DeskEvent`); everything a screen shows is worked out from that list (`DeskState`), so
 * a power cut, a reload or a second look at last month always gives the same numbers.
 *
 * No real names, phone numbers or pictures: a player has an alias, and may stay without one.
 * Money is whole paise. Times are epoch ms of this device. Ids are random (`crypto.randomUUID`).
 */

/** What the plan calls a package: how long, and what it costs. Kept in the studio's settings. */
export interface SessionPackage {
  readonly id: string;
  /** Shown to the operator and on the receipt, such as "20 minutes". */
  readonly name: string;
  /** Minutes of play; null has no end. */
  readonly minutes: number | null;
  /** 0 on anything but a demonstration: the owner has set no price yet, so it can't be sold. */
  readonly pricePaise: number;
  /** A demonstration for a visitor: always free, and counted apart. */
  readonly demo: boolean;
  readonly active: boolean;
}

export type PayMethod = 'cash' | 'upi' | 'card' | 'other';
/**
 * `waiting`: asked for, not seen. `confirmed`: the operator saw the money (cash in the drawer, the
 * payment in the studio's own UPI app). The app never confirms a UPI payment by itself.
 */
export type PayState = 'waiting' | 'confirmed' | 'cancelled';

export type SessionState = 'waiting' | 'running' | 'paused' | 'ending' | 'ended';
export type EndReason = 'time_up' | 'operator' | 'left' | 'emergency' | 'moved' | 'lost_power';
/** Why the time stands still although the session goes on. Only play uses up paid time. */
export type WaitReason = 'operator' | 'player_lost' | 'camera' | 'menu' | 'between_rounds';

export interface StudioSession {
  readonly id: string;
  readonly station: string;
  /** What the player is called on the screens; empty for nobody in particular. */
  readonly alias: string;
  readonly packageId: string | null;
  readonly packageName: string;
  readonly budgetMs: number | null;
  readonly playedMs: number;
  readonly state: SessionState;
  readonly demo: boolean;
  readonly createdAt: number;
  readonly startedAt: number | null;
  readonly endedAt: number | null;
  readonly endReason: EndReason | null;
  /** Game ids in the order they were played, without repeats in a row. */
  readonly games: readonly string[];
  readonly rounds: number;
  /** Times the tracking or the camera was lost long enough to stop the clock. */
  readonly interruptions: number;
  /** For a birthday or an event: a line on the screen, such as "Happy birthday, Anu!". */
  readonly greeting: string;
  /** After the player's own yes only: a code of theirs that finds earlier visits again. */
  readonly visitCode: string | null;
}

export interface Charge {
  readonly id: string;
  readonly sessionId: string;
  readonly pricePaise: number;
  readonly discountPaise: number;
  /** pricePaise - discountPaise. 0 with a reason is complimentary. */
  readonly duePaise: number;
  readonly complimentary: boolean;
  readonly reason: string;
  readonly method: PayMethod | null;
  readonly state: PayState;
  /** The operator's own note, such as the last digits of the UPI reference. Never a card number. */
  readonly reference: string;
  readonly refundedPaise: number;
  /** Counts up for each station without gaps, for the receipt. */
  readonly receipt: string | null;
  readonly at: number;
  /** What was sold, for the receipt and the numbers. */
  readonly packageName: string;
  readonly station: string;
  readonly confirmedAt: number | null;
}

/** One movement of money: in, back to the player (negative), or put right between two methods. */
export interface MoneyLine {
  readonly id: string;
  readonly at: number;
  readonly station: string;
  readonly chargeId: string;
  readonly kind: 'in' | 'back' | 'corrected';
  readonly method: PayMethod;
  readonly paise: number;
  readonly by: string;
}
export interface RoundLine {
  readonly id: string;
  readonly at: number;
  readonly station: string;
  readonly sessionId: string | null;
  readonly game: string;
  readonly mode: string;
  readonly level: string;
  readonly score: number;
  readonly seconds: number;
  readonly ended: 'done' | 'failed' | 'left' | 'practice';
  readonly alias: string;
}
export interface InterruptionLine {
  readonly id: string;
  readonly at: number;
  readonly station: string;
  readonly sessionId: string | null;
  readonly what: 'player_lost' | 'camera' | 'game_failed' | 'app_restarted';
  readonly ms: number;
}
/** How well a game ran on this device while a session was played. Numbers only. */
export interface PerformanceLine {
  readonly id: string;
  readonly at: number;
  readonly station: string;
  readonly game: string;
  readonly renderFps: number | null;
  readonly readingsPerSecond: number | null;
  readonly latencyMs: number | null;
}

export interface QueueEntry {
  readonly id: string;
  readonly alias: string;
  readonly packageId: string | null;
  readonly at: number;
  readonly greeting: string;
}

export type Role = 'owner' | 'operator';

/** Who did it and where: on every event, for the audit trail. */
export interface EventHead {
  readonly id: string;
  readonly at: number;
  readonly station: string;
  /** The role and the short name of the PIN that was used; `system` for what happens by itself. */
  readonly by: string;
}

export type DeskEventBody =
  | {
      readonly kind: 'session_created';
      readonly session: Pick<
        StudioSession,
        'id' | 'alias' | 'packageId' | 'packageName' | 'budgetMs' | 'demo' | 'greeting'
      > & { readonly visitCode: string | null };
      readonly fromQueue: string | null;
    }
  | { readonly kind: 'session_started'; readonly sessionId: string }
  | { readonly kind: 'session_paused'; readonly sessionId: string; readonly why: WaitReason }
  /** Without `why` every reason to wait is gone. */
  | { readonly kind: 'session_resumed'; readonly sessionId: string; readonly why?: WaitReason }
  | {
      readonly kind: 'session_extended';
      readonly sessionId: string;
      readonly ms: number;
      readonly reason: string;
    }
  /** Written now and then while it runs, and when it stops: what a power cut can take is small. */
  | { readonly kind: 'session_progress'; readonly sessionId: string; readonly playedMs: number }
  | {
      readonly kind: 'session_ended';
      readonly sessionId: string;
      readonly why: EndReason;
      readonly playedMs: number;
      readonly reason?: string;
    }
  /** Everything stands still, whether or not somebody plays. */
  | { readonly kind: 'emergency'; readonly on: boolean }
  /** An order to the game page, kept for the trail. */
  | {
      readonly kind: 'station_command';
      readonly what: 'change_game' | 'change_player' | 'reset_station';
      readonly detail: string;
    }
  | {
      readonly kind: 'round_played';
      readonly sessionId: string | null;
      readonly game: string;
      readonly mode: string;
      readonly level: string;
      readonly score: number;
      readonly seconds: number;
      readonly ended: 'done' | 'failed' | 'left' | 'practice';
      readonly alias: string;
    }
  | {
      readonly kind: 'interruption';
      readonly sessionId: string | null;
      readonly what: 'player_lost' | 'camera' | 'game_failed' | 'app_restarted';
      readonly ms: number;
    }
  | { readonly kind: 'charge_made'; readonly charge: Charge }
  | {
      readonly kind: 'payment_confirmed';
      readonly chargeId: string;
      readonly method: PayMethod;
      readonly reference: string;
      readonly receipt: string;
    }
  | { readonly kind: 'charge_cancelled'; readonly chargeId: string; readonly reason: string }
  /** It was taken in another way than was written down. */
  | {
      readonly kind: 'method_corrected';
      readonly chargeId: string;
      readonly from: PayMethod;
      readonly method: PayMethod;
      readonly reference: string;
      readonly reason: string;
    }
  | {
      readonly kind: 'refunded';
      readonly chargeId: string;
      readonly paise: number;
      readonly method: PayMethod;
      readonly reason: string;
    }
  | { readonly kind: 'queued'; readonly entry: QueueEntry }
  | { readonly kind: 'queue_left'; readonly entryId: string; readonly reason: string }
  | { readonly kind: 'queue_moved'; readonly entryId: string; readonly before: string | null }
  | {
      readonly kind: 'performance';
      readonly game: string;
      readonly renderFps: number | null;
      readonly readingsPerSecond: number | null;
      readonly latencyMs: number | null;
    }
  | { readonly kind: 'day_note'; readonly text: string }
  | { readonly kind: 'names_forgotten'; readonly before: number; readonly codes: boolean }
  | { readonly kind: 'imported'; readonly from: string; readonly events: number }
  | { readonly kind: 'settings_changed'; readonly what: readonly string[] }
  | {
      readonly kind:
        | 'signed_in'
        | 'signed_out'
        | 'pin_refused'
        | 'pin_changed'
        | 'staff_removed'
        | 'recovery_asked'
        | 'recovery_cancelled';
      readonly who: string;
    };

export type DeskEvent = EventHead & DeskEventBody;

export interface DeskState {
  readonly sessions: ReadonlyMap<string, StudioSession>;
  readonly charges: ReadonlyMap<string, Charge>;
  readonly queue: readonly QueueEntry[];
  /** The one session this station has now, if any. */
  readonly currentId: string | null;
  /** The last receipt number of this station. */
  readonly lastReceipt: number;
  /** Everything stands still until somebody with a PIN goes on. */
  readonly emergency: boolean;
  /** Why the current session waits, as far as it was written down. */
  readonly pausedBy: readonly WaitReason[];
  readonly money: readonly MoneyLine[];
  readonly rounds: readonly RoundLine[];
  readonly interruptions: readonly InterruptionLine[];
  readonly performance: readonly PerformanceLine[];
  /** The first day of each visit code, also of days that are not in this state. */
  readonly firstVisits?: ReadonlyMap<string, string>;
}

/**
 * What the operator can ask for, from this screen or from an authorised phone on the same Wi-Fi.
 * Every command has an id of its own: the same one twice does nothing the second time.
 */
export type DeskCommand =
  | {
      readonly do: 'start';
      readonly packageId: string;
      readonly alias: string;
      readonly greeting?: string;
      readonly queueId?: string;
      readonly pay:
        | { readonly how: 'paid'; readonly method: PayMethod; readonly reference: string }
        /** `method`: how they said they would pay, so that the waiting payment can show its code. */
        | { readonly how: 'later'; readonly method?: PayMethod }
        | { readonly how: 'free'; readonly reason: string };
      readonly discountPaise?: number;
      readonly discountReason?: string;
      /** Only after the player's own yes. */
      readonly visitCode?: string;
    }
  | { readonly do: 'pause' }
  | { readonly do: 'resume' }
  /** Everything stops at once and stays so until somebody with a PIN goes on. */
  | { readonly do: 'emergency' }
  /**
   * More time, also just after the time was up. With a package it is sold like a start, and the
   * package says how long; without one it is free and needs a reason.
   */
  | {
      readonly do: 'extend';
      readonly minutes: number;
      readonly reason: string;
      readonly packageId?: string;
      readonly pay?:
        | { readonly how: 'paid'; readonly method: PayMethod; readonly reference: string }
        | { readonly how: 'later'; readonly method?: PayMethod };
    }
  | { readonly do: 'end'; readonly reason: string }
  | { readonly do: 'change_game'; readonly game: string }
  | { readonly do: 'change_player' }
  | { readonly do: 'reset_station' }
  | {
      readonly do: 'confirm_payment';
      readonly chargeId: string;
      readonly method: PayMethod;
      readonly reference: string;
    }
  /** A payment that will never come. */
  | { readonly do: 'cancel_charge'; readonly chargeId: string; readonly reason: string }
  | {
      readonly do: 'correct_method';
      readonly chargeId: string;
      readonly method: PayMethod;
      readonly reference: string;
      readonly reason: string;
    }
  | {
      readonly do: 'refund';
      readonly chargeId: string;
      readonly paise: number;
      readonly method: PayMethod;
      readonly reason: string;
    }
  | {
      readonly do: 'queue_add';
      readonly alias: string;
      readonly packageId: string | null;
      readonly greeting?: string;
    }
  | { readonly do: 'queue_remove'; readonly entryId: string; readonly reason: string }
  | { readonly do: 'queue_move'; readonly entryId: string; readonly before: string | null };

export type CommandProblem =
  | 'not_signed_in'
  | 'not_allowed'
  | 'busy'
  | 'no_session'
  | 'unknown'
  | 'too_much'
  | 'reason_missing'
  | 'not_licensed'
  /** The owner has set no price for it yet. */
  | 'no_price'
  | 'not_saved';
export type CommandAnswer =
  { readonly ok: true } | { readonly ok: false; readonly why: CommandProblem };

/** What a dashboard shows of one station, asked every second. No money totals: those need the desk. */
export interface StationView {
  readonly station: { readonly id: string; readonly name: string; readonly app: string };
  readonly at: number;
  readonly camera: { readonly state: 'ok' | 'starting' | 'lost' | 'off'; readonly line: string };
  readonly game: { readonly id: string; readonly name: string; readonly phase: string } | null;
  readonly session:
    | (Pick<
        StudioSession,
        'id' | 'alias' | 'packageName' | 'state' | 'demo' | 'budgetMs' | 'playedMs'
      > & {
        readonly remainingMs: number | null;
        readonly waiting: readonly WaitReason[];
        readonly unpaid: boolean;
      })
    | null;
  readonly queue: readonly QueueEntry[];
  readonly games: readonly { readonly id: string; readonly name: string }[];
  readonly packages: readonly SessionPackage[];
  readonly emergency: boolean;
  readonly licence: {
    readonly state: 'off' | 'ok' | 'grace' | 'ended' | 'demo';
    readonly until: number | null;
  };
  /** Problems worth a look: dropped readings, heat, storage that fails. */
  readonly warnings: readonly string[];
}
