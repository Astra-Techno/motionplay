/**
 * The quick body check before the practice (the button on the title screen): hands up, hands together, squat. Each is
 * held for a moment and measured, and the game's moves then ask for a comfortable part of what
 * this player can do, instead of one guess for everybody. A step that does not work out keeps
 * the usual limit after a few seconds, so nobody gets stuck. Pure.
 */
import { usualFit, type Fit, type Measures } from './poses';

export type CheckStep = 'up' | 'together' | 'squat';
export const checkSteps: readonly CheckStep[] = ['up', 'together', 'squat'];
/** The pose is held this long... */
export const holdMs = 600;
/** ...and a step is given up after this long. */
export const stepMs = 9000;
/** Time to read and hear the step first; also lets the move before it end. */
const settleMs = 700;

/** How much of the pose is there, larger is more; null when the arms are not seen. */
export function amount(step: CheckStep, m: Measures): number | null {
  if (step === 'up') return m.handsUp;
  if (step === 'squat') return m.drop;
  return m.handsApart === null ? null : -m.handsApart;
}
/** Below this it is not the pose yet (standing with hanging arms, for example). */
export const least: Readonly<Record<CheckStep, number>> = {
  up: 0.15,
  together: -0.85,
  squat: 0.16,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The limit for a pose this player held at `held`: easier than that, within safe bounds. */
export function fitted(step: CheckStep, held: number, fit: Fit): Fit {
  switch (step) {
    case 'up':
      return { ...fit, setAbove: clamp(held * 0.6, 0.15, 0.5) };
    case 'together':
      return { ...fit, bumpApart: clamp(-held * 1.5 + 0.1, 0.5, 0.9) };
    case 'squat':
      return { ...fit, digDrop: clamp(held * 0.6, 0.15, 0.34) };
  }
}

export interface CheckHooks {
  show(step: CheckStep, first: boolean): void;
  /** The step was measured (not given up). */
  good(step: CheckStep): void;
}

export class BodyCheck {
  fit: Fit = usualFit;
  /** Steps that were measured. */
  measured = 0;
  private index = 0;
  private age = 0;
  private held = 0;
  /** The least of the pose during the hold: what the player keeps up, not a short peak. */
  private lowest = Infinity;
  private over = false;

  constructor(private readonly hooks: CheckHooks) {
    hooks.show(checkSteps[0]!, true);
  }

  get step(): CheckStep {
    return checkSteps[Math.min(this.index, checkSteps.length - 1)]!;
  }
  /** 1 for the first step. */
  get number(): number {
    return Math.min(this.index, checkSteps.length - 1) + 1;
  }
  /** 0..1 of the hold. */
  get progress(): number {
    return Math.min(1, this.held / holdMs);
  }
  get done(): boolean {
    return this.over;
  }

  advance(ms: number, m: Measures): void {
    if (this.over) return;
    this.age += ms;
    if (this.age < settleMs) return;
    const now = amount(this.step, m);
    if (now !== null && now >= least[this.step]) {
      this.held += ms;
      this.lowest = Math.min(this.lowest, now);
      // Still going further up or down: measure from here.
      if (now > this.lowest + 0.18) {
        this.held = 0;
        this.lowest = now;
      }
      if (this.held >= holdMs) {
        this.fit = fitted(this.step, this.lowest, this.fit);
        this.measured++;
        this.hooks.good(this.step);
        this.next();
      }
      return;
    }
    this.held = 0;
    this.lowest = Infinity;
    if (this.age >= stepMs) this.next();
  }

  skip(): void {
    this.over = true;
  }

  private next(): void {
    this.index++;
    this.age = this.held = 0;
    this.lowest = Infinity;
    const step = checkSteps[this.index];
    if (step) this.hooks.show(step, false);
    else this.over = true;
  }
}
