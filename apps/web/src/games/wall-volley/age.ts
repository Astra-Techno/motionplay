/**
 * How old a move is when the game hears of it: the camera's picture travels, is read, and may have
 * just missed the move. Pure. A slow phone must not make a smash at the right moment count as late.
 */
const keep = 20;
/** Longer than this is a pause, not the camera's pace. */
const pauseMs = 1500;
/** The usual hit window already allows for this much. */
export const usualAge = 0.12;
/** The ball can hang in front of the player this much longer, and no more (s). */
export const mostExtra = 0.35;

export class ReadingAge {
  private ages: number[] = [];
  private last: number | null = null;

  /** `taken`: when the newest picture was taken, on the clock of `now`. Called for every frame. */
  update(taken: number, now: number): void {
    if (!(taken > 0) || taken === this.last) return;
    const gap = this.last === null ? 0 : taken - this.last;
    this.last = taken;
    if (now < taken || gap <= 0 || gap > pauseMs) return;
    this.ages = [...this.ages.slice(1 - keep), Math.min(pauseMs, now - taken + gap)];
  }
  /** As long as the slow readings take (a hitch is left out), in seconds; 0 while not known. */
  get seconds(): number {
    if (this.ages.length < 3) return 0;
    const sorted = [...this.ages].sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) * 0.85)]! / 1000;
  }
  /** How much longer a ball has to wait for its hit. */
  get extra(): number {
    return Math.min(mostExtra, Math.max(0, this.seconds - usualAge));
  }
}
