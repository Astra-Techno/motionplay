/** Says in plain words why a ball went as it did, and writes the test down as text. Pure. */
import type { SwingReading } from '@mp/game-kit';
import { contactMs, type BallResult, type Pace } from './over';

/** What the camera saw around one ball. Times are ms after the ball should have been hit. */
export interface BallView {
  readonly readings: readonly SwingReading[];
}

export type Why =
  | 'hit'
  | 'tooEarly'
  | 'tooLate'
  | 'playerLost'
  | 'handsHidden'
  | 'handsApart'
  | 'tooSoft'
  | 'fewReadings'
  | 'noSwing'
  | 'keyboard';

export interface Explained {
  readonly why: Why;
  readonly text: string;
  /** What to do about it, for the card after the ball; '' when there is nothing. */
  readonly tip: string;
  /** Readings per second around the ball; null with the keyboard. */
  readonly rate: number | null;
  /** Highest speed of the hands, arm lengths per second. */
  readonly best: number;
  /** Share of the readings with the hands in view, 0..1. */
  readonly seen: number;
}

/** The stretch of a ball that is drawn: a swing far too early must show in it too. */
export const viewFromMs = -1200;
export const viewToMs = 600;
/** The reasons look only from the backswing on. */
const lookFromMs = -800;
/** What `swing.ts` asks of a swing (kit defaults): only to say how much was missing. */
const minSpeed = 2.6;

export function explain(r: BallResult, view: BallView | null): Explained {
  const all = (view?.readings ?? []).filter((q) => q.t >= lookFromMs && q.t <= viewToMs);
  const share = (hands: SwingReading['hands']) =>
    all.length ? all.filter((q) => q.hands === hands).length / all.length : 0;
  const span = all.length > 1 ? (all.at(-1)!.t - all[0]!.t) / 1000 : 0;
  const best = Math.max(0, ...all.filter((q) => q.travel > 0.25).map((q) => q.speed));
  const base = {
    rate: view ? (span > 0.3 ? Math.round((all.length - 1) / span) : all.length) : null,
    best: Math.round(best * 10) / 10,
    seen: view ? 1 - share('no_body') - share('hidden') : 1,
  };
  const say = (why: Why, text: string, tip = ''): Explained => ({ why, text, tip, ...base });
  if (r.verdict !== 'missed') {
    if (r.verdict === 'perfect') return say('hit', 'Right on time');
    const by = Math.round(Math.abs(r.off!) / 10) * 10;
    return say('hit', `${by} ms too ${r.verdict}`);
  }
  if (r.off !== null) {
    const s = (Math.abs(r.off) / 1000).toFixed(1);
    return r.off < 0
      ? say('tooEarly', `${s} s before the ball`, 'Wait for the ring to close')
      : say('tooLate', `${s} s after the ball`, 'Start a little sooner');
  }
  if (!view) return say('keyboard', 'No swing');
  if (share('no_body') > 0.35 || !all.length)
    return say('playerLost', 'The camera lost you', 'Stand in the middle of the picture');
  if (share('hidden') > 0.4)
    return say('handsHidden', 'Your hands were hidden', 'Turn a little towards the camera');
  if (share('apart') > 0.4 && best >= minSpeed * 0.8)
    return say('handsApart', 'Your hands were apart', 'Hold the bat with both hands');
  // With few readings a swing can fall between two of them; standing still shows at any rate.
  if (base.rate !== null && (base.rate < 5 || (base.rate < 10 && best >= minSpeed * 0.4)))
    return say(
      'fewReadings',
      `Only ${base.rate} readings a second`,
      'Too few to see every swing: add light',
    );
  if (best >= minSpeed * 0.4)
    return say('tooSoft', 'The swing was too small', 'Swing bigger and faster');
  return say('noSwing', 'I saw no swing', 'Swing as the ring closes');
}

export interface TestRecord {
  readonly when: string;
  readonly side: string;
  readonly turned: number;
  readonly pace: Pace;
  readonly delay: number;
  readonly spare: number;
  readonly runs: number;
  /** Usual during the test: pictures a second on the TV, and ms to read one camera picture. */
  readonly fps?: number | null;
  readonly modelMs?: number | null;
  /** Share of the readings with a real bat in them; null when nobody looked for one. */
  readonly bat?: number | null;
  readonly balls: readonly { readonly result: BallResult; readonly said: Explained }[];
}

const signed = (v: number) => (v >= 0 ? '+' : '') + Math.round(v);

/** The whole test as a few short lines: small enough for a QR code, readable by a person. */
export function recordText(t: TestRecord): string {
  const head = [
    'MotionPlay swing test 3',
    t.when,
    t.side,
    `turned ${Math.round(t.turned * 100)}%`,
    t.pace,
    `delay ${Math.round(t.delay)}`,
    `extra ${t.spare}`,
    `runs ${t.runs}`,
    ...(t.fps ? [`tv ${t.fps}fps`] : []),
    ...(t.modelMs ? [`model ${t.modelMs}ms`] : []),
    ...(t.bat == null ? [] : [`bat ${Math.round(t.bat * 100)}%`]),
  ].join('|');
  // off/measured in ms, p power, v best speed, readings a second, h hands in view.
  const lines = t.balls.map(({ result: r, said: s }) =>
    [
      r.n,
      r.verdict,
      s.why === 'hit' ? '' : s.why,
      r.raw === null
        ? ''
        : `${signed(r.off!)}/${signed(r.raw)} p${r.power.toFixed(1)} ${r.path}${r.stroke ? `/${r.stroke}` : ''}`,
      `v${s.best}`,
      s.rate === null ? 'keys' : `${s.rate}/s`,
      `h${Math.round(s.seen * 100)}`,
      `${r.runs}r`,
    ]
      .filter((v) => v !== '')
      .join(' '),
  );
  return [head, ...lines].join('\n');
}

/** Where a swing sits on the timing bar, 0 (early) .. 1 (late); the middle is perfect. */
export const onBar = (off: number): number =>
  Math.min(1, Math.max(0, 0.5 + off / (2 * contactMs * 1.25)));

/** One line of advice after the six balls: the one thing that spoiled most of them. */
export function advice(balls: readonly { result: BallResult; said: Explained }[]): string {
  const count = (test: (b: (typeof balls)[number]) => boolean) => balls.filter(test).length;
  const lost = count((b) => ['playerLost', 'handsHidden'].includes(b.said.why));
  const soft = count((b) => ['tooSoft', 'handsApart'].includes(b.said.why));
  const slow = count((b) => b.said.rate !== null && b.said.rate < 12);
  const hits = count((b) => b.result.verdict !== 'missed');
  const early = count((b) => (b.result.off ?? 0) < -110);
  const late = count((b) => (b.result.off ?? 0) > 110);
  if (lost >= 2) return 'The camera often lost sight of you. Move the phone back or add light.';
  if (slow >= 3) return 'The phone sent few readings. Add light, or let the phone cool down.';
  if (soft >= 2) return 'Some swings were too small to see. Swing big, with both hands together.';
  if (early >= 3) return 'You swing early. Wait until the ring closes on the ball.';
  if (late >= 3) return 'You swing late. Start as the ring gets small.';
  if (hits >= 5) return 'Every swing was seen. Try a faster ball.';
  return 'Watch the ring: swing as it closes on the ball.';
}
