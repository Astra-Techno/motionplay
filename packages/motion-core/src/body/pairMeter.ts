/**
 * Counts what happens when two people play at once, so that somebody can measure it in a real room:
 * readings, crossings, moments in which it was not sure who is who, and exchanges. Pure.
 *
 * Whether two people were really exchanged, only a person can see. With different shirts it can be
 * suspected by itself (`suspected`); `noteSwap` is for whoever watches (`reported`).
 */
import type { TimestampMs } from '../types';
import { appearanceDistance } from './appearance';
import type { PlayerIdentity } from './playerIdentity';
import type { SlotPick } from './multiPlayerLock';
import { aspectOf, bodySignature } from './personMatch';
import type { BodyDetection } from './types';

export interface PairCounts {
  readonly readings: number;
  /** Readings a second over the last two seconds. */
  readonly perSecond: number;
  /** ...in which each of them was surely seen. */
  readonly seen: readonly [number, number];
  readonly people: number;
  /** They changed places in the picture, one past the other. */
  readonly crossings: number;
  /** Separate moments in which it was not known who is who, and how long they lasted. */
  readonly uncertain: number;
  readonly uncertainMs: number;
  readonly longestMs: number;
  /** Separate times one of them was gone. */
  readonly away: number;
  /** Raised hands on both sides had to settle it. */
  readonly sorted: number;
  readonly suspected: number;
  readonly reported: number;
}

const windowMs = 2000;
/** This far apart (torso lengths) the order of the two is clear. */
const clearlyApart = 0.6;
/** So much better does the other one's shirt fit. */
const shirtGap = 0.3;
const suspectAfter = 3;

export class PairMeter {
  private times: { t: TimestampMs; seen: readonly [boolean, boolean]; people: number }[] = [];
  private readings = 0;
  private order: number | null = null;
  private crossings = 0;
  private uncertain = 0;
  private uncertainMs = 0;
  private longestMs = 0;
  private since: TimestampMs | null = null;
  private lastT: TimestampMs | null = null;
  private away = 0;
  private readonly gone: [boolean, boolean] = [false, false];
  private sorted = 0;
  private sortedAt = -Infinity;
  private suspected = 0;
  private looksWrong = 0;
  private reported = 0;

  /** One reading, as the lock answered it; `who` as `getIdentity` gives it. */
  note(
    picks: readonly SlotPick[],
    who: readonly (PlayerIdentity | null)[],
    people: number,
    t: TimestampMs,
  ): void {
    const [a, b] = [picks[0]!, picks[1]!];
    const dt = this.lastT === null ? 0 : Math.max(0, t - this.lastT);
    this.lastT = t;
    this.readings++;
    this.times.push({ t, seen: [a.detection !== null, b.detection !== null], people });
    while (this.times.length && t - this.times[0]!.t > windowMs) this.times.shift();

    if (a.mixed || b.mixed) {
      if (this.since === null) {
        this.since = t;
        this.uncertain++;
      } else this.uncertainMs += dt;
      this.longestMs = Math.max(this.longestMs, t - this.since);
    } else this.since = null;
    [a, b].forEach((p, i) => {
      const gone = !p.mixed && p.certainty === 'lost' && p.playerId !== null;
      if (gone && !this.gone[i]) this.away++;
      this.gone[i] = gone;
    });
    if (a.sorted || b.sorted) {
      // One after the other, but it was one question.
      if (t - this.sortedAt > windowMs) this.sorted++;
      this.sortedAt = t;
    }
    if (!a.detection || !b.detection) return;
    this.noteOrder(a.detection, b.detection);
    this.noteShirts(a.detection, b.detection, who);
  }

  /** Somebody saw that the two numbers changed places. */
  noteSwap(): void {
    this.reported++;
  }

  /** A new test; the players stay. */
  clear(): void {
    Object.assign(this, new PairMeter());
  }

  counts(): PairCounts {
    const first = this.times[0]?.t ?? 0;
    const last = this.times.at(-1)?.t ?? 0;
    const span = (last - first) / 1000;
    const rate = (n: number): number => (span > 0 ? Math.max(0, n - 1) / span : 0);
    return {
      readings: this.readings,
      perSecond: rate(this.times.length),
      seen: [
        rate(this.times.filter((r) => r.seen[0]).length),
        rate(this.times.filter((r) => r.seen[1]).length),
      ],
      people: this.times.at(-1)?.people ?? 0,
      crossings: this.crossings,
      uncertain: this.uncertain,
      uncertainMs: this.uncertainMs,
      longestMs: this.longestMs,
      away: this.away,
      sorted: this.sorted,
      suspected: this.suspected,
      reported: this.reported,
    };
  }

  private noteOrder(a: BodyDetection, b: BodyDetection): void {
    const [sa, sb] = [bodySignature(a), bodySignature(b)];
    if (!sa || !sb || aspectOf(a) !== aspectOf(b)) return;
    const gap = (sa.x - sb.x) / Math.min(sa.size, sb.size);
    if (Math.abs(gap) < clearlyApart) return;
    const order = Math.sign(gap);
    if (this.order !== null && order !== this.order) this.crossings++;
    this.order = order;
  }

  private noteShirts(
    a: BodyDetection,
    b: BodyDetection,
    [wa, wb]: readonly (PlayerIdentity | null)[],
  ): void {
    if (!wa?.appearance || !wb?.appearance || !a.appearance || !b.appearance) return;
    const own =
      appearanceDistance(wa.appearance, a.appearance) +
      appearanceDistance(wb.appearance, b.appearance);
    const other =
      appearanceDistance(wa.appearance, b.appearance) +
      appearanceDistance(wb.appearance, a.appearance);
    this.looksWrong = own - other > shirtGap ? this.looksWrong + 1 : 0;
    if (this.looksWrong === suspectAfter) this.suspected++;
  }
}
