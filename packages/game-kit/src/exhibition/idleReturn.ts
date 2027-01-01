/**
 * A show looks after itself: after a restart, a power cut, or a visitor who pressed Home, the first
 * game comes back by itself. Somebody at the remote has the time to stop that: every key and every
 * touch begins the wait again, and a longer one. Pure: time comes in as durations.
 */
export type Place = 'home' | 'elsewhere' | 'game';

/** Right after the app opened: nobody asked for the home screen. */
export const FIRST_MS = 8_000;
export const HOME_MS = 45_000;
/** In the settings or at the camera choice somebody is probably reading. */
export const ELSEWHERE_MS = 180_000;

export class IdleReturn {
  private waited = 0;
  private limit = FIRST_MS;
  private place: Place | null = null;

  /** A key, a tap or the mouse. */
  touched(): void {
    this.waited = 0;
    this.limit = HOME_MS;
  }

  /** Whole seconds until the show goes on, 0 when it does now, null while it does not wait. */
  tick(place: Place, on: boolean, dtMs: number): number | null {
    if (place !== this.place) {
      if (this.place !== null) this.touched();
      this.place = place;
    }
    if (!on || place === 'game') {
      // Switched on later, or back from a game: never the short wait of a fresh start.
      this.touched();
      return null;
    }
    this.waited += Math.max(0, dtMs);
    const limit = place === 'home' ? this.limit : ELSEWHERE_MS;
    return Math.max(0, Math.ceil((limit - this.waited) / 1000));
  }
}
