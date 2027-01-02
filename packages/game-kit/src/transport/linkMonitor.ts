/**
 * What the game knows about its link to the paired phone: the round trip time, when the phone was
 * last heard, and what it says about its camera. The host asks with `link_probe`, the phone answers
 * with `link_report` the same way the moves travel. Pure: time is injected.
 */
import type { LinkReportMessage } from '../../../shared/src/index';

/** Round trips kept for the median, and how long one answer may take. */
const KEEP = 5;
const FORGET_MS = 10_000;

export class LinkMonitor {
  private nonce = 0;
  private readonly asked = new Map<number, number>();
  private trips: number[] = [];
  private heardAt = -Infinity;
  private camera: boolean | null = null;
  private fps: number | null = null;

  constructor(private readonly now: () => number) {}

  /** Number for the next probe. */
  ask(): number {
    const t = this.now();
    for (const [n, at] of this.asked) if (t - at > FORGET_MS) this.asked.delete(n);
    this.asked.set(++this.nonce, t);
    return this.nonce;
  }

  /** Anything came from the phone: an answer, a result, a picture. */
  heard(): void {
    this.heardAt = this.now();
  }

  report(m: Pick<LinkReportMessage, 'nonce' | 'camera' | 'fps'>): void {
    this.heard();
    this.camera = m.camera;
    this.fps = m.camera ? (m.fps ?? null) : 0;
    const at = m.nonce === undefined ? undefined : this.asked.get(m.nonce);
    if (m.nonce === undefined || at === undefined) return;
    this.asked.delete(m.nonce);
    this.trips.push(Math.max(0, this.now() - at));
    if (this.trips.length > KEEP) this.trips.shift();
  }

  /** ms since the phone was last heard; Infinity before that. */
  quietMs(): number {
    return this.now() - this.heardAt;
  }

  /** Median of the last answers, there and back; null before the first. */
  roundTripMs(): number | null {
    if (this.trips.length === 0) return null;
    const sorted = [...this.trips].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)]!;
  }

  /** Whether the phone's camera gives pictures; null until the phone said so. */
  phoneCamera(): boolean | null {
    return this.camera;
  }

  cameraFps(): number | null {
    return this.fps;
  }

  /** Another phone, or a new start of the same one. */
  reset(): void {
    this.asked.clear();
    this.trips = [];
    this.heardAt = -Infinity;
    this.camera = this.fps = null;
  }
}
