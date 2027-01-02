/**
 * Buttons for hands: every element with `data-hand` can be chosen by resting a hand on it.
 * `data-hand="slow"` takes half as long again (the corner of the canvas, and what can't be undone).
 * The page reads the places of the buttons a few times a second, not every frame.
 */
import type { BodySide } from '@mp/game-kit';
import { pointers, settings } from '../state';
import { Dwell, buttonAt, type Box } from './dwell';

const sides = ['left', 'right'] as const;
const LOOK_AGAIN_MS = 160;
/** Share of the smaller side of the screen that a hand must move after a choice. */
const MOVE_ON = 0.06;

export interface HandButtons {
  frame(dtMs: number): void;
  /** Nothing can be chosen for so long; the places are read again. */
  rest(ms: number): void;
  readonly progress: Readonly<Record<BodySide, number>>;
}

export function createHandButtons(root: () => HTMLElement | null): HandButtons {
  let buttons: HTMLElement[] = [];
  let boxes: Box[] = [];
  let origin = { left: 0, top: 0, reach: 20, move: 40 };
  /**
   * Where a hand chose last. The next screen may have a button at the very same place: a hand that
   * only stays there did not mean that one. It has to move first.
   */
  const chose: Record<BodySide, { x: number; y: number } | null> = { left: null, right: null };
  let wait = 0;
  const hands = { left: new Dwell<HTMLElement>(), right: new Dwell<HTMLElement>() };
  const lit: Record<BodySide, HTMLElement | null> = { left: null, right: null };
  const progress: Record<BodySide, number> = { left: 0, right: 0 };

  function look(): void {
    wait = LOOK_AGAIN_MS;
    const el = root();
    buttons = [];
    boxes = [];
    if (!el) return;
    const all = el.getBoundingClientRect();
    const small = Math.min(all.width, all.height);
    origin = { left: all.left, top: all.top, reach: small * 0.022, move: small * MOVE_ON };
    // An open question has the hands to itself.
    const only = el.querySelector<HTMLElement>('[data-remote-only]');
    for (const b of (only ?? el).querySelectorAll<HTMLElement>('[data-hand]')) {
      if (b.matches(':disabled') || b.closest('[inert]')) continue;
      const r = b.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      buttons.push(b);
      boxes.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    }
  }
  function light(side: BodySide, el: HTMLElement | null, share: number): void {
    const before = lit[side];
    if (before && before !== el && lit[side === 'left' ? 'right' : 'left'] !== before) {
      delete before.dataset['held'];
      before.style.removeProperty('--held');
    }
    lit[side] = el;
    if (!el) return;
    el.dataset['held'] = '';
    el.style.setProperty('--held', share.toFixed(3));
  }

  return {
    progress,
    rest(ms) {
      for (const side of sides) {
        hands[side].rest(ms);
        light(side, null, 0);
      }
      wait = 0;
    },
    frame(dtMs) {
      wait -= dtMs;
      if (!pointers.left.active && !pointers.right.active) {
        for (const side of sides) {
          pointers[side].over = false;
          progress[side] = 0;
          if (lit[side]) light(side, null, 0);
          hands[side].update(null, dtMs, 1);
          chose[side] = null;
        }
        return;
      }
      if (wait <= 0) look();
      for (const side of sides) {
        const p = pointers[side];
        const hand = hands[side];
        const at = p.active
          ? buttonAt(
              p.x + origin.left,
              p.y + origin.top,
              boxes,
              hand.target ? buttons.indexOf(hand.target) : -1,
              origin.reach,
            )
          : -1;
        const over = buttons[at] ?? null;
        p.over = over !== null;
        const last = chose[side];
        if (last && (!p.active || Math.hypot(p.x - last.x, p.y - last.y) > origin.move))
          chose[side] = null;
        // The brush is lifted first; only a hand that does not paint can choose.
        const need = settings.dwell * (over?.dataset['hand'] === 'slow' ? 1.5 : 1);
        const chosen = hand.update(over, p.painting || chose[side] ? 0 : dtMs, need);
        progress[side] = over ? hand.progress : 0;
        light(side, over, progress[side]);
        if (!chosen) continue;
        chosen.dataset['chosen'] = '';
        setTimeout(() => delete chosen.dataset['chosen'], 420);
        for (const s of sides) {
          hands[s].rest(350);
          if (pointers[s].active) chose[s] = { x: pointers[s].x, y: pointers[s].y };
        }
        wait = 0;
        chosen.click();
        return;
      }
    },
  };
}
