/**
 * What the desk answers to a command: the events it makes, or why not. Nothing is changed here; the
 * controller writes the events down first and only then takes them in. Pure: time, ids and the
 * settings are passed in.
 */
import { cleanName } from '../players/names';
import { receiptText } from './ledger';
import { sellable, type StudioSettings } from './settings';
import type {
  Charge,
  CommandProblem,
  DeskCommand,
  DeskEventBody,
  DeskState,
  EndReason,
  PayMethod,
  Role,
  SessionPackage,
  StationView,
} from './types';

export interface RuleContext {
  readonly settings: StudioSettings;
  readonly licence: StationView['licence']['state'];
  readonly now: number;
  readonly id: () => string;
  /** The games of this app. */
  readonly games: readonly string[];
  /** What the current session has really played by now; null when nobody knows better. */
  readonly playedMs: number | null;
}
export type Decision =
  | { readonly ok: true; readonly events: readonly DeskEventBody[] }
  | { readonly ok: false; readonly why: CommandProblem };

const no = (why: CommandProblem): Decision => ({ ok: false, why });
const yes = (...events: DeskEventBody[]): Decision & { readonly ok: true } => ({
  ok: true,
  events,
});

/** A session that ended because its time was up can be taken up again this long. */
export const REOPEN_MS = 30 * 60_000;
export const MOST_QUEUED = 60;
const MOST_EXTRA_MINUTES = 240;
const ENDS: readonly EndReason[] = ['left', 'emergency', 'moved', 'lost_power'];

export const cleanLine = (text: string, most = 80): string =>
  [...text.replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, most).join('');
/** A reference, but never a whole card number: of 13 digits or more only the last four stay. */
export const cleanReference = (text: string): string =>
  cleanLine(text, 40).replace(/\d(?:[ -]?\d){12,}/g, (n) => `…${n.replace(/\D/g, '').slice(-4)}`);

const isPaise = (n: number): boolean => Number.isSafeInteger(n) && n >= 0;

type Pay =
  | { readonly how: 'paid'; readonly method: PayMethod; readonly reference: string }
  | { readonly how: 'later'; readonly method?: PayMethod }
  | { readonly how: 'free'; readonly reason: string };

export function decide(
  state: DeskState,
  command: DeskCommand,
  who: { readonly role: Role; readonly name: string } | null,
  ctx: RuleContext,
): Decision {
  const { settings } = ctx;
  const current = state.currentId === null ? null : (state.sessions.get(state.currentId) ?? null);
  // Anybody may stop everything; going on needs a PIN.
  if (command.do === 'emergency') return state.emergency ? yes() : stopAll();
  if (!who) return no('not_signed_in');
  const mayGive =
    settings.discounts === 'everyone' || (settings.discounts === 'owner' && who.role === 'owner');

  function progress(): DeskEventBody[] {
    if (!current || ctx.playedMs === null || ctx.playedMs <= current.playedMs) return [];
    return [{ kind: 'session_progress', sessionId: current.id, playedMs: ctx.playedMs }];
  }
  function stopAll(): Decision {
    return yes(
      { kind: 'emergency', on: true },
      ...(current
        ? [
            ...progress(),
            { kind: 'session_paused', sessionId: current.id, why: 'operator' } as const,
          ]
        : []),
    );
  }
  /** The charge for a package, and its payment when the money was seen. */
  function sell(
    sessionId: string,
    p: SessionPackage,
    pay: Pay,
    discount: number,
    discountReason: string,
  ): Decision {
    if (!isPaise(discount)) return no('unknown');
    if (discount > p.pricePaise) return no('too_much');
    const free = pay.how === 'free' || discount === p.pricePaise;
    const reason = cleanLine(pay.how === 'free' ? pay.reason : discountReason);
    if (free || discount > 0) {
      if (!mayGive) return no('not_allowed');
      if (!reason) return no('reason_missing');
    }
    const discountPaise = free ? p.pricePaise : discount;
    const charge: Charge = {
      id: ctx.id(),
      sessionId,
      pricePaise: p.pricePaise,
      discountPaise,
      duePaise: p.pricePaise - discountPaise,
      complimentary: free,
      reason,
      method: free ? null : (pay.method ?? null),
      state: free ? 'confirmed' : 'waiting',
      reference: '',
      refundedPaise: 0,
      receipt: null,
      at: ctx.now,
      packageName: p.name,
      station: settings.stationId,
      confirmedAt: free ? ctx.now : null,
    };
    const made: DeskEventBody = { kind: 'charge_made', charge };
    if (free || pay.how !== 'paid') return yes(made);
    return yes(made, paid(charge.id, pay.method, pay.reference));
  }
  const paid = (chargeId: string, method: PayMethod, reference: string): DeskEventBody => ({
    kind: 'payment_confirmed',
    chargeId,
    method,
    reference: cleanReference(reference),
    receipt: receiptText(settings.stationCode, state.lastReceipt + 1),
  });
  /** Why this package can't be given now, or null. */
  function shut(p: SessionPackage | undefined): CommandProblem | null {
    if (!p?.active) return 'unknown';
    if (!sellable(p)) return 'no_price';
    return !p.demo && (ctx.licence === 'ended' || ctx.licence === 'demo') ? 'not_licensed' : null;
  }

  switch (command.do) {
    case 'start': {
      if (current || state.emergency) return no('busy');
      const p = settings.packages.find((x) => x.id === command.packageId);
      const problem = shut(p);
      if (problem || !p) return no(problem ?? 'unknown');
      const queued =
        command.queueId === undefined ? null : state.queue.find((q) => q.id === command.queueId);
      if (queued === undefined) return no('unknown');
      const sessionId = ctx.id();
      const money = p.demo
        ? yes()
        : sell(sessionId, p, command.pay, command.discountPaise ?? 0, command.discountReason ?? '');
      if (!money.ok) return money;
      const code = settings.visitCodesOn ? cleanVisitCode(command.visitCode ?? '') : '';
      return yes(
        {
          kind: 'session_created',
          session: {
            id: sessionId,
            alias: settings.aliasesOn ? cleanName(command.alias || (queued?.alias ?? '')) : '',
            packageId: p.id,
            packageName: p.name,
            budgetMs: p.minutes === null ? null : p.minutes * 60_000,
            demo: p.demo,
            greeting: cleanLine(command.greeting || (queued?.greeting ?? ''), 60),
            visitCode: code || null,
          },
          fromQueue: queued?.id ?? null,
        },
        ...money.events,
        { kind: 'session_started', sessionId },
      );
    }
    case 'pause':
      if (!current) return no('no_session');
      if (state.pausedBy.includes('operator')) return yes();
      return yes(...progress(), { kind: 'session_paused', sessionId: current.id, why: 'operator' });
    case 'resume': {
      const on: DeskEventBody[] = state.emergency ? [{ kind: 'emergency', on: false }] : [];
      if (!current) return state.emergency ? yes(...on) : no('no_session');
      if (current.state !== 'paused') return yes(...on);
      return yes(...on, { kind: 'session_resumed', sessionId: current.id });
    }
    case 'extend': {
      const s = current ?? lastEnded(state, settings.stationId, ctx.now);
      if (!s) return no('no_session');
      const reason = cleanLine(command.reason);
      let minutes = command.minutes;
      let sold: readonly DeskEventBody[] = [];
      if (command.packageId !== undefined) {
        const p = settings.packages.find((x) => x.id === command.packageId);
        const problem = shut(p);
        if (problem || !p || p.demo || p.minutes === null) return no(problem ?? 'unknown');
        minutes = p.minutes;
        const money = sell(s.id, p, command.pay ?? { how: 'later' }, 0, '');
        if (!money.ok) return money;
        sold = money.events;
      } else if (!reason) return no('reason_missing');
      if (!Number.isFinite(minutes) || minutes <= 0) return no('unknown');
      if (minutes > MOST_EXTRA_MINUTES) return no('too_much');
      return yes(
        ...progress(),
        {
          kind: 'session_extended',
          sessionId: s.id,
          ms: Math.round(minutes * 60_000),
          reason: reason || 'sold',
        },
        ...sold,
      );
    }
    case 'end':
      if (!current) return no('no_session');
      return yes({
        kind: 'session_ended',
        sessionId: current.id,
        why: ENDS.find((e) => e === command.reason) ?? 'operator',
        playedMs: Math.max(current.playedMs, Math.round(ctx.playedMs ?? 0)),
        reason: cleanLine(command.reason),
      });
    case 'change_game': {
      const open = settings.games.length
        ? ctx.games.filter((g) => settings.games.includes(g))
        : ctx.games;
      if (!open.includes(command.game)) return no('unknown');
      return yes({ kind: 'station_command', what: 'change_game', detail: command.game });
    }
    case 'change_player':
    case 'reset_station':
      return yes({ kind: 'station_command', what: command.do, detail: '' });
    case 'confirm_payment':
      if (state.charges.get(command.chargeId)?.state !== 'waiting') return no('unknown');
      return yes(paid(command.chargeId, command.method, command.reference));
    case 'cancel_charge': {
      const reason = cleanLine(command.reason);
      if (state.charges.get(command.chargeId)?.state !== 'waiting') return no('unknown');
      if (!reason) return no('reason_missing');
      // It makes the session free, so it needs the same right.
      if (!mayGive && who.role !== 'owner') return no('not_allowed');
      return yes({ kind: 'charge_cancelled', chargeId: command.chargeId, reason });
    }
    case 'correct_method': {
      const c = state.charges.get(command.chargeId);
      const reason = cleanLine(command.reason);
      if (c?.state !== 'confirmed' || c.method === null || c.method === command.method)
        return no('unknown');
      if (!reason) return no('reason_missing');
      return yes({
        kind: 'method_corrected',
        chargeId: c.id,
        from: c.method,
        method: command.method,
        reference: cleanReference(command.reference),
        reason,
      });
    }
    case 'refund': {
      const c = state.charges.get(command.chargeId);
      if (c?.state !== 'confirmed') return no('unknown');
      if (!isPaise(command.paise) || command.paise === 0) return no('unknown');
      if (command.paise > c.duePaise - c.refundedPaise) return no('too_much');
      // Counted over the whole payment, so that many small refunds are no way around it.
      if (who.role !== 'owner' && c.refundedPaise + command.paise > settings.refundLimitPaise)
        return no('not_allowed');
      const reason = cleanLine(command.reason);
      if (!reason) return no('reason_missing');
      return yes({
        kind: 'refunded',
        chargeId: c.id,
        paise: command.paise,
        method: command.method,
        reason,
      });
    }
    case 'queue_add': {
      if (!settings.queueOn) return no('not_allowed');
      if (state.queue.length >= MOST_QUEUED) return no('too_much');
      const { packageId } = command;
      if (packageId !== null && !settings.packages.some((p) => p.id === packageId))
        return no('unknown');
      return yes({
        kind: 'queued',
        entry: {
          id: ctx.id(),
          alias: settings.aliasesOn ? cleanName(command.alias) : '',
          packageId,
          at: ctx.now,
          greeting: cleanLine(command.greeting ?? '', 60),
        },
      });
    }
    case 'queue_remove':
      if (!state.queue.some((q) => q.id === command.entryId)) return no('unknown');
      return yes({
        kind: 'queue_left',
        entryId: command.entryId,
        reason: cleanLine(command.reason),
      });
    case 'queue_move':
      if (!state.queue.some((q) => q.id === command.entryId)) return no('unknown');
      return yes({ kind: 'queue_moved', entryId: command.entryId, before: command.before });
    default:
      return no('unknown');
  }
}

export const cleanVisitCode = (text: string): string =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);

/** The station's last session, when its time was just up. */
function lastEnded(state: DeskState, station: string, now: number) {
  let last = null;
  for (const s of state.sessions.values())
    if (s.station === station && (!last || s.createdAt >= last.createdAt)) last = s;
  const ok = last?.endReason === 'time_up' && now - (last.endedAt ?? 0) <= REOPEN_MS;
  return ok ? last : null;
}
