/**
 * On a phone that plays alone, the 3D picture and the body model share one graphics chip. When the
 * readings fall behind, the picture has to give way. Pure; fed a few times a second.
 *
 * A device that keeps up (a tablet, a TV with a phone as its camera) never gets here, and one that
 * once fell behind stays on the light picture: going back would only make it fall behind again.
 */

/** The oldest reading a player ever sees: the camera-to-game delay and the wait for the next one. */
export const LATE_READING_MS = 330;
/** This long in a row; loading a game or measuring the model's speed is over sooner. */
const lateForMs = 3000;
/** Not fed for this long: the app was in the background, which says nothing about its speed. */
const awayMs = 1000;
/** While the camera looks for the player nothing on the screen moves fast. */
export const WAITING_FPS = 20;
export const PLAYING_FPS = 30;

export class TrackerShare {
  private lateSince: number | null = null;
  private lastMs = -Infinity;
  private behind = false;

  /** Frames a second to draw at most; null leaves the picture alone. */
  update(
    readings: { readonly hz: number; readonly delayMs: number },
    waiting: boolean,
    nowMs: number,
  ): number | null {
    // No readings at all is no data, not a slow device: the camera closed, or it starts again.
    const age = readings.hz > 0 ? readings.delayMs + 1000 / readings.hz : 0;
    if (nowMs - this.lastMs > awayMs) this.lateSince = null;
    this.lastMs = nowMs;
    if (age <= LATE_READING_MS) this.lateSince = null;
    else this.lateSince ??= nowMs;
    if (this.lateSince !== null && nowMs - this.lateSince >= lateForMs) this.behind = true;
    if (!this.behind) return null;
    return waiting ? WAITING_FPS : PLAYING_FPS;
  }
}
