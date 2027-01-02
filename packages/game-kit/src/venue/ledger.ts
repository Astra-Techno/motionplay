/**
 * Works out a studio's sessions, money and queue from the list of what happened. The list is only
 * added to, so the same list always gives the same state: after a reload, a power cut, or on another
 * computer. An event that makes no sense (a refund of more than was paid, a session nobody made) is
 * left out instead of bending the numbers. Pure: every time comes from the event itself.
 */
import type {
  Charge,
  DeskEvent,
  DeskState,
  InterruptionLine,
  MoneyLine,
  PerformanceLine,
  QueueEntry,
  RoundLine,
  StudioSession,
  WaitReason,
} from './types';

/** The state while it is being worked out. Only this file changes it. */
export interface Ledger extends DeskState {
  /** Whose queue, current session and receipts these are. */
  readonly self: string;
  sessions: Map<string, StudioSession>;
  charges: Map<string, Charge>;
  queue: QueueEntry[];
  currentId: string | null;
  lastReceipt: number;
  emergency: boolean;
  pausedBy: WaitReason[];
  money: MoneyLine[];
  rounds: RoundLine[];
  interruptions: InterruptionLine[];
  performance: PerformanceLine[];
}

export const emptyLedger = (self: string): Ledger => ({
  self,
  sessions: new Map(),
  charges: new Map(),
  queue: [],
  currentId: null,
  lastReceipt: 0,
  emergency: false,
  pausedBy: [],
  money: [],
  rounds: [],
  interruptions: [],
  performance: [],
});

/** "S1-00042": the number behind the last dash. */
export const receiptNumber = (receipt: string): number => Number(/-(\d+)$/.exec(receipt)?.[1] ?? 0);
export const receiptText = (code: string, n: number): string =>
  `${code}-${String(n).padStart(5, '0')}`;

const whole = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);

/** Takes one event in. False: it was left out, because it does not fit what was before. */
export function apply(ledger: Ledger, event: DeskEvent): boolean {
  const own = event.station === ledger.self;
  const edit = (id: string | null, change: Partial<StudioSession>): boolean => {
    const was = id === null ? undefined : ledger.sessions.get(id);
    if (!was) return false;
    ledger.sessions.set(was.id, { ...was, ...change });
    return true;
  };
  const charge = (id: string, change: (c: Charge) => Partial<Charge> | null): boolean => {
    const was = ledger.charges.get(id);
    const to = was && change(was);
    if (!was || !to) return false;
    ledger.charges.set(id, { ...was, ...to });
    return true;
  };
  const line = { id: event.id, at: event.at, station: event.station };
  switch (event.kind) {
    case 'session_created': {
      const { session } = event;
      if (ledger.sessions.has(session.id) || (own && ledger.currentId !== null)) return false;
      ledger.sessions.set(session.id, {
        ...session,
        budgetMs: session.budgetMs === null ? null : whole(session.budgetMs),
        station: event.station,
        playedMs: 0,
        state: 'waiting',
        createdAt: event.at,
        startedAt: null,
        endedAt: null,
        endReason: null,
        games: [],
        rounds: 0,
        interruptions: 0,
      });
      if (!own) return true;
      ledger.currentId = session.id;
      ledger.pausedBy = [];
      if (event.fromQueue !== null)
        ledger.queue = ledger.queue.filter((q) => q.id !== event.fromQueue);
      return true;
    }
    case 'session_started': {
      const s = ledger.sessions.get(event.sessionId);
      if (s?.state !== 'waiting') return false;
      return edit(s.id, { state: 'running', startedAt: event.at });
    }
    case 'session_paused': {
      const s = ledger.sessions.get(event.sessionId);
      if (!s || s.state === 'ended') return false;
      if (own && ledger.currentId === s.id && !ledger.pausedBy.includes(event.why))
        ledger.pausedBy = [...ledger.pausedBy, event.why];
      return edit(s.id, { state: 'paused' });
    }
    case 'session_resumed': {
      const s = ledger.sessions.get(event.sessionId);
      if (s?.state !== 'paused') return false;
      if (own && ledger.currentId === s.id) {
        const { why } = event;
        ledger.pausedBy = why === undefined ? [] : ledger.pausedBy.filter((w) => w !== why);
        if (ledger.pausedBy.length) return true;
      }
      return edit(s.id, { state: going(s) });
    }
    case 'session_extended': {
      const s = ledger.sessions.get(event.sessionId);
      if (!s || !(event.ms > 0)) return false;
      const over = s.state === 'ended';
      // Nobody else may have begun meanwhile: a station has one session.
      if (over && own && ledger.currentId !== null) return false;
      const budgetMs =
        s.budgetMs === null ? null : Math.max(s.budgetMs, s.playedMs) + whole(event.ms);
      const next = { ...s, budgetMs, endedAt: null, endReason: null };
      if (over && own) {
        ledger.currentId = s.id;
        ledger.pausedBy = [];
      }
      return edit(s.id, {
        ...next,
        state: s.state === 'waiting' || s.state === 'paused' ? s.state : going(next),
      });
    }
    case 'session_progress': {
      const s = ledger.sessions.get(event.sessionId);
      if (!s || s.state === 'ended') return false;
      // Played time only grows: a late or a second note never gives time back or takes it twice.
      const next = { ...s, playedMs: Math.max(s.playedMs, whole(event.playedMs)) };
      return edit(s.id, { ...next, state: s.state === 'running' ? going(next) : s.state });
    }
    case 'session_ended': {
      const s = ledger.sessions.get(event.sessionId);
      if (!s || s.state === 'ended') return false;
      if (ledger.currentId === s.id) {
        ledger.currentId = null;
        ledger.pausedBy = [];
      }
      return edit(s.id, {
        state: 'ended',
        endedAt: event.at,
        endReason: event.why,
        playedMs: Math.max(s.playedMs, whole(event.playedMs)),
      });
    }
    case 'round_played': {
      const { sessionId, game, mode, level, score, seconds, ended, alias } = event;
      ledger.rounds.push({
        ...line,
        sessionId,
        game,
        mode,
        level,
        score,
        seconds,
        ended,
        alias,
      });
      const s = event.sessionId === null ? undefined : ledger.sessions.get(event.sessionId);
      if (s && event.ended !== 'practice')
        edit(s.id, {
          rounds: s.rounds + 1,
          games: s.games.at(-1) === event.game ? s.games : [...s.games, event.game],
        });
      return true;
    }
    case 'interruption': {
      const { sessionId, what, ms } = event;
      ledger.interruptions.push({ ...line, sessionId, what, ms });
      const s = event.sessionId === null ? undefined : ledger.sessions.get(event.sessionId);
      if (s && (event.what === 'player_lost' || event.what === 'camera'))
        edit(s.id, { interruptions: s.interruptions + 1 });
      return true;
    }
    case 'performance': {
      const { game, renderFps, readingsPerSecond, latencyMs } = event;
      ledger.performance.push({ ...line, game, renderFps, readingsPerSecond, latencyMs });
      return true;
    }
    case 'emergency':
      if (own) ledger.emergency = event.on;
      return own;
    case 'charge_made':
      if (ledger.charges.has(event.charge.id)) return false;
      ledger.charges.set(event.charge.id, { ...event.charge, refundedPaise: 0 });
      return true;
    case 'payment_confirmed':
      return charge(event.chargeId, (c) => {
        if (c.state !== 'waiting') return null;
        ledger.money.push({
          ...line,
          chargeId: c.id,
          kind: 'in',
          method: event.method,
          paise: c.duePaise,
          by: event.by,
        });
        if (own) ledger.lastReceipt = Math.max(ledger.lastReceipt, receiptNumber(event.receipt));
        return {
          state: 'confirmed',
          method: event.method,
          reference: event.reference,
          receipt: event.receipt,
          confirmedAt: event.at,
        };
      });
    case 'charge_cancelled':
      return charge(event.chargeId, (c) =>
        c.state === 'waiting' ? { state: 'cancelled', reason: event.reason } : null,
      );
    case 'method_corrected':
      return charge(event.chargeId, (c) => {
        if (c.state !== 'confirmed' || c.method === null || c.method === event.method) return null;
        const left = c.duePaise - c.refundedPaise;
        const move = { ...line, chargeId: c.id, kind: 'corrected' as const, by: event.by };
        ledger.money.push(
          { ...move, method: c.method, paise: -left },
          { ...move, id: `${event.id}+`, method: event.method, paise: left },
        );
        return { method: event.method, reference: event.reference };
      });
    case 'refunded':
      return charge(event.chargeId, (c) => {
        const left = c.duePaise - c.refundedPaise;
        if (c.state !== 'confirmed' || !(event.paise > 0) || event.paise > left) return null;
        ledger.money.push({
          ...line,
          chargeId: c.id,
          kind: 'back',
          method: event.method,
          paise: -event.paise,
          by: event.by,
        });
        return { refundedPaise: c.refundedPaise + event.paise };
      });
    case 'queued':
      if (!own || ledger.queue.some((q) => q.id === event.entry.id)) return false;
      ledger.queue = [...ledger.queue, event.entry];
      return true;
    case 'queue_left':
      if (!own) return false;
      ledger.queue = ledger.queue.filter((q) => q.id !== event.entryId);
      return true;
    case 'queue_moved': {
      const entry = own ? ledger.queue.find((q) => q.id === event.entryId) : undefined;
      if (!entry) return false;
      const rest = ledger.queue.filter((q) => q !== entry);
      const at = event.before === null ? -1 : rest.findIndex((q) => q.id === event.before);
      rest.splice(at < 0 ? rest.length : at, 0, entry);
      ledger.queue = rest;
      return true;
    }
    default:
      return true; // for the trail only, or written by a newer version
  }
}

/** Running, or `ending` once the time is used up: what runs may end, nothing new begins. */
const going = (s: Pick<StudioSession, 'budgetMs' | 'playedMs'>): 'running' | 'ending' =>
  s.budgetMs !== null && s.playedMs >= s.budgetMs ? 'ending' : 'running';

/** The state after a whole list. `self`: the station whose queue and current session count. */
export function replay(events: readonly DeskEvent[], self: string): Ledger {
  const ledger = emptyLedger(self);
  for (const e of events) apply(ledger, e);
  return ledger;
}
