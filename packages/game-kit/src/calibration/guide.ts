/**
 * Turns report after report into one calm instruction: it stays long enough to be read, and Moti says
 * it once it has stood for a while, not for every flicker. Somebody who stands ready hears nothing. Pure.
 */
import type {
  CalibrationAdvice,
  CalibrationItemName,
  CalibrationLevel,
  CalibrationReport,
} from '@mp/motion-core';

/** A new instruction waits for this long; nobody can follow one that changes three times a second. */
const HOLD_MS = 700;
/** Shown this long before it is said. */
const SAY_AFTER_MS = 1800;
/** The same words again only after this long. */
export const SAY_GAP_MS = 12_000;

export class AdviceGuide {
  private shown: CalibrationAdvice | null = null;
  private next: CalibrationAdvice | null = null;
  private nextSince = 0;
  private shownSince = 0;
  private said: CalibrationAdvice | null = null;
  private helped = false;
  private readonly saidAt = new Map<CalibrationAdvice, number>();

  /** The instruction on the screen now. */
  get advice(): CalibrationAdvice | null {
    return this.shown;
  }

  clear(): void {
    this.shown = this.next = this.said = null;
    this.helped = false;
  }

  /** Call a few times a second; returns what Moti should say now, if anything. */
  update(report: CalibrationReport, nowMs: number): CalibrationAdvice | null {
    const now = report.advice;
    if (now === this.shown) this.next = null;
    else if (now !== this.next) {
      this.next = now;
      this.nextSince = nowMs;
    }
    // The first one at once, and the good news too: nobody should walk on once they are found.
    const found = now === 'ready' || now === 'hands';
    const due = this.shown === null || found || nowMs - this.nextSince >= HOLD_MS;
    if (this.next !== null && due) {
      this.shown = this.next;
      this.next = null;
      this.shownSince = nowMs;
      this.said = null;
    }
    const say = this.shown;
    if (say === null || say === this.said) return null;
    if (say === 'ready') {
      this.said = say;
      // Only after something was asked for: it is the answer to that.
      const answer = this.helped;
      this.helped = false;
      return answer ? say : null;
    }
    if (nowMs - this.shownSince < SAY_AFTER_MS) return null;
    if (nowMs - (this.saidAt.get(say) ?? -Infinity) < SAY_GAP_MS) return null;
    this.said = say;
    this.saidAt.set(say, nowMs);
    this.helped = true;
    return say;
  }
}

export type MarkName = 'body' | 'place' | 'light' | 'camera';
const MARKS: Readonly<Record<MarkName, readonly CalibrationItemName[]>> = {
  body: ['body'],
  place: ['position', 'framing', 'height'],
  light: ['light'],
  camera: ['connection'],
};
const rank: Readonly<Record<CalibrationLevel, number>> = { ok: 0, warn: 1, bad: 2 };

/** Four marks for the screen out of all the numbers. */
export function marksOf(
  r: CalibrationReport,
): readonly { readonly name: MarkName; readonly level: CalibrationLevel }[] {
  return (Object.keys(MARKS) as MarkName[]).map((name) => ({
    name,
    level: MARKS[name]
      .map((k) => r.items[k].level)
      .reduce((worst, l) => (rank[l] > rank[worst] ? l : worst)),
  }));
}
