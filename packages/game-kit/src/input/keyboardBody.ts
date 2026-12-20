/**
 * Plays any game with the keyboard, to try it without a camera. Makes the same body state and moves
 * as the camera does, so games cannot tell the difference. Pure: keys and time come in from outside.
 */
import type { BodyEvent, BodyMove, BodySide, BodyState, SessionPhase } from '@mp/motion-core';
import { NO_BODY } from '../game/runtime';

type Action = 'left' | 'right' | 'jump' | 'duck' | 'punch' | 'kick' | 'start' | 'pause';

const KEYS: Readonly<Record<string, Action>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ArrowDown: 'duck',
  KeyS: 'duck',
  KeyF: 'punch',
  KeyK: 'kick',
  Enter: 'start',
  KeyP: 'pause',
};

export const KEY_HELP: readonly (readonly [keys: string, what: string])[] = [
  ['← →', 'dodge'],
  ['↑', 'jump'],
  ['↓', 'duck'],
  ['F', 'punch'],
  ['K', 'kick'],
  ['P', 'pause'],
  ['M', 'sound'],
];

const AIR_MS = 650;
/** Just longer than the raised hand and the "out of view" time the session waits for. */
const START_MS = 1150;
// Session holdGapMs plus one capped keyboard update and a small margin.
const REARM_MS = 310;
const AWAY_MS = 800;

export class KeyboardBody {
  private readonly down = new Set<Action>();
  private time = 0;
  private air = 0;
  private start = 0;
  private away = 0;
  private sequence = 0;
  private hand: BodySide = 'left';
  private leg: BodySide = 'left';

  constructor(private readonly onMove: (move: BodyEvent) => void) {}

  /** Returns false for keys that mean nothing here. */
  press(code: string, phase: SessionPhase): boolean {
    let action = KEYS[code];
    if (!action) return false;
    const waiting = phase === 'ready' || phase === 'paused' || phase === 'finished';
    if (code === 'Space' && waiting) action = 'start';
    if (this.down.has(action)) return true; // key repeat
    this.down.add(action);
    switch (action) {
      case 'left':
      case 'right':
        this.down.delete(action === 'left' ? 'right' : 'left'); // the last key wins
        this.emit({ type: 'dodge', side: action });
        break;
      case 'jump':
        if (this.air > 0) break;
        this.air = AIR_MS;
        this.emit({ type: 'jump' });
        break;
      case 'duck':
        this.emit({ type: 'duck' });
        break;
      case 'punch':
        this.hand = this.hand === 'left' ? 'right' : 'left';
        this.emit({ type: 'punch', hand: this.hand, direction: 'forward' });
        break;
      case 'kick':
        this.leg = this.leg === 'left' ? 'right' : 'left';
        this.emit({ type: 'kick', leg: this.leg });
        break;
      case 'start':
        // After pausing or finishing the session requires a neutral interval
        // before accepting another held hand. Preserve an immediate key tap.
        if (waiting) {
          const needsGap = phase === 'finished' || (phase === 'paused' && this.away > 0);
          this.start = START_MS + (needsGap ? REARM_MS : 0);
        }
        break;
      case 'pause':
        this.pause(phase);
        break;
    }
    return true;
  }

  release(code: string): void {
    const action = KEYS[code];
    if (action) this.down.delete(action);
    if (code === 'Space') this.down.delete('start');
  }

  /** The window lost the keyboard: nothing stays pressed, and a running round waits. */
  leave(phase: SessionPhase): void {
    this.down.clear();
    this.pause(phase);
  }

  update(dtMs: number): void {
    this.time += dtMs;
    this.air = Math.max(0, this.air - dtMs);
    this.start = Math.max(0, this.start - dtMs);
    this.away = Math.max(0, this.away - dtMs);
  }

  getState(): BodyState {
    const dodging = this.down.has('left') ? 'left' : this.down.has('right') ? 'right' : null;
    const k = this.air / AIR_MS;
    return {
      ...NO_BODY,
      timestampMs: this.time,
      hint: this.away > 0 ? 'no_body' : 'ok',
      readyProgress: 1,
      sideways: dodging === 'left' ? -1 : dodging === 'right' ? 1 : 0,
      rise: 4 * k * (1 - k) * 0.5,
      drop: this.down.has('duck') ? 0.6 : 0,
      dodging,
      airborne: this.air > 0,
      ducking: this.down.has('duck'),
      raised: this.start > 0 && this.start <= START_MS ? 'right' : null,
    };
  }

  private pause(phase: SessionPhase): void {
    if (phase !== 'playing' && phase !== 'countdown') return;
    this.start = 0;
    this.away = AWAY_MS;
  }

  private emit(move: BodyMove): void {
    this.onMove({ ...move, sequence: ++this.sequence, timestampMs: this.time });
  }
}
