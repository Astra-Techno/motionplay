/**
 * How the camera's device is doing, as the Android app reports it once a second, and the one plain
 * sentence a player can act on. Pure: times are passed in.
 */
export interface CameraHealth {
  /** Pictures a second the camera itself gives, whether or not the model had time for them. */
  readonly cameraFps: number;
  readonly modelMs: number;
  readonly dark: boolean;
  /** Android's thermal status: 0 none, 3 severe (it slows the device down), up to 6. */
  readonly hot: number;
  /** A phone that is a TV's camera, not this device. */
  readonly phone: boolean;
  /** That phone's app is in the background, so its camera is closed. */
  readonly paused: boolean;
  /** Wi-Fi round trip to that phone, ms. */
  readonly roundTripMs?: number;
}

export type CameraProblem = 'paused' | 'hot' | 'dark' | 'weak_wifi' | 'slow_device';

/** A report older than this says nothing about now. */
const FRESH_MS = 3500;
/** A problem shows only after this long, and goes away after this long without it. */
const SHOW_AFTER_MS = 3000;
const CLEAR_AFTER_MS = 4000;
const SEVERE = 3;
/** Below this many readings a second fast moves are missed. */
const SLOW_HZ = 12;
const WEAK_WIFI_MS = 120;

export function findProblem(h: CameraHealth, readingsPerSecond: number): CameraProblem | null {
  if (h.paused) return 'paused';
  if (h.hot >= SEVERE) return 'hot';
  // A dark picture alone is no trouble while the readings keep coming.
  if (h.dark && readingsPerSecond < SLOW_HZ + 4) return 'dark';
  if ((h.roundTripMs ?? 0) > WEAK_WIFI_MS) return 'weak_wifi';
  if (readingsPerSecond > 0 && readingsPerSecond < SLOW_HZ && h.modelMs > 90) return 'slow_device';
  return null;
}

/** Keeps a problem from flickering on and off. */
export class CameraWatch {
  private shown: CameraProblem | null = null;
  private candidate: CameraProblem | null = null;
  private since = 0;
  private last: CameraHealth | null = null;
  private lastMs = -Infinity;

  note(h: CameraHealth, nowMs: number): void {
    this.last = h;
    this.lastMs = nowMs;
  }

  /** The newest report, while it still says something about now. */
  health(nowMs: number): CameraHealth | null {
    return nowMs - this.lastMs <= FRESH_MS ? this.last : null;
  }

  update(readingsPerSecond: number, nowMs: number): CameraProblem | null {
    const h = this.health(nowMs);
    const now = h ? findProblem(h, readingsPerSecond) : null;
    if (now === this.shown) {
      this.candidate = now;
      this.since = nowMs;
      return this.shown;
    }
    if (now !== this.candidate) {
      this.candidate = now;
      this.since = nowMs;
    }
    // A closed camera is certain, so it is said at once.
    const wait = now === 'paused' ? 0 : now === null ? CLEAR_AFTER_MS : SHOW_AFTER_MS;
    if (nowMs - this.since >= wait) this.shown = now;
    return this.shown;
  }
}

export function describeProblem(problem: CameraProblem | null, phone: boolean): string {
  const device = phone ? 'The phone' : 'This device';
  switch (problem) {
    case 'paused':
      return 'MotionPlay is not open on the phone. Open it there again, and keep its screen on.';
    case 'hot':
      return `${device} is hot and slows down. Let it cool a little: no charger, no sun, some air.`;
    case 'dark':
      return 'It is too dark for the camera. Turn on more light, best from in front of you.';
    case 'weak_wifi':
      return 'The Wi-Fi to the phone is slow. Bring the phone, the TV and the router closer together.';
    case 'slow_device':
      return `${device} is slow right now. Close other apps on it.`;
    case null:
      return '';
  }
}
