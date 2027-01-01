/** One line for each event, in plain words, for whoever looks up what happened. */
import type { DeskEvent, DeskState } from '../venue/types';
import { ENDS, METHOD_NAMES, rupees, w, WAITS } from './words';

export function eventWords(e: DeskEvent, state: DeskState, money: boolean): string {
  const alias = (id: string | null): string =>
    (id === null ? '' : state.sessions.get(id)?.alias) || w('a player');
  const receipt = (id: string): string => state.charges.get(id)?.receipt ?? w('open payment');
  const paise = (n: number): string => (money ? rupees(n) : w('money'));
  switch (e.kind) {
    case 'session_created':
      return w('Session for {name}: {package}', {
        name: alias(e.session.id),
        package: e.session.packageName,
      });
    case 'session_started':
      return w('Started: {name}', { name: alias(e.sessionId) });
    case 'session_paused':
      return w('Paused: {why}', { why: w(WAITS[e.why]) });
    case 'session_resumed':
      return w('Went on');
    case 'session_extended':
      return w('{n} minutes more for {name}: {reason}', {
        n: Math.round(e.ms / 60_000),
        name: alias(e.sessionId),
        reason: e.reason,
      });
    case 'session_progress':
      return w('{n} minutes played', { n: Math.round(e.playedMs / 60_000) });
    case 'session_ended':
      return w('Ended: {name}, {why}, {n} minutes played', {
        name: alias(e.sessionId),
        why: w(ENDS[e.why]),
        n: Math.round(e.playedMs / 60_000),
      });
    case 'emergency':
      return e.on ? w('EMERGENCY STOP') : w('Emergency stop ended');
    case 'station_command':
      return w(
        {
          change_game: 'Change of game: {detail}',
          change_player: 'Change of player',
          reset_station: 'Station reset',
        }[e.what],
        { detail: e.detail },
      );
    case 'round_played':
      return w('Round of {game}: {score}', { game: e.game, score: Math.round(e.score) });
    case 'interruption':
      return w(
        {
          player_lost: 'Player not seen for {s} s',
          camera: 'Camera trouble for {s} s',
          game_failed: 'A game failed',
          app_restarted: 'The app started again',
        }[e.what],
        { s: Math.round(e.ms / 1000) },
      );
    case 'performance':
      return w('{game}: {fps} pictures a second', { game: e.game, fps: e.renderFps ?? '–' });
    case 'charge_made':
      return e.charge.complimentary
        ? w('For nothing: {reason}', { reason: e.charge.reason })
        : e.charge.discountPaise
          ? w('{amount} asked for, {less} off: {reason}', {
              amount: paise(e.charge.duePaise),
              less: paise(e.charge.discountPaise),
              reason: e.charge.reason,
            })
          : w('{amount} asked for', { amount: paise(e.charge.duePaise) });
    case 'payment_confirmed':
      return w('Money seen: {receipt}, {method}', {
        receipt: e.receipt,
        method: w(METHOD_NAMES[e.method]),
      });
    case 'charge_cancelled':
      return w('Closed as not paid: {reason}', { reason: e.reason });
    case 'method_corrected':
      return w('{receipt} put right from {from} to {to}: {reason}', {
        receipt: receipt(e.chargeId),
        from: w(METHOD_NAMES[e.from]),
        to: w(METHOD_NAMES[e.method]),
        reason: e.reason,
      });
    case 'refunded':
      return w('{amount} given back on {receipt}: {reason}', {
        amount: paise(e.paise),
        receipt: receipt(e.chargeId),
        reason: e.reason,
      });
    case 'queued':
      return w('Into the queue: {name}', { name: e.entry.alias || w('a player') });
    case 'queue_left':
      return w('Out of the queue');
    case 'queue_moved':
      return w('Queue changed');
    case 'day_note':
      return e.text;
    case 'names_forgotten':
      return w('Names of players deleted');
    case 'imported':
      return w('Copy of {station} added: {n} entries', { station: e.from, n: e.events });
    case 'settings_changed':
      return w('Settings changed: {what}', { what: e.what.join(', ') });
    case 'signed_in':
      return w('Signed in');
    case 'signed_out':
      return w('Signed out');
    case 'pin_refused':
      return w('Wrong PIN ({n} in a row)', { n: e.who });
    case 'pin_changed':
      return w('PIN set for {name}', { name: e.who });
    case 'staff_removed':
      return w('{name} removed from the staff', { name: e.who });
    case 'recovery_asked':
      return w('Somebody asked for a new owner PIN');
    case 'recovery_cancelled':
      return w('The request for a new owner PIN ended');
  }
}
