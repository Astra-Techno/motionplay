/**
 * Decides what the voice says and when. A more important line cuts in; a less important one is
 * dropped, because late advice about a ball is wrong advice. A line that is still right a moment
 * later may wait its turn. Pure: speaking and time come from outside.
 */
import { speaks, spoken } from './hush';

export interface Said<K extends string = string> {
  readonly key: K;
  readonly name: string;
}

export type Level = 'praise' | 'call' | 'must';
const rank: Readonly<Record<Level, number>> = { praise: 0, call: 1, must: 2 };

export interface SayOptions {
  readonly level?: Level;
  readonly name?: string;
  /** Not again within this many milliseconds (per line). */
  readonly gapMs?: number;
  /** While something else is said, wait for it this long instead of being dropped. */
  readonly waitMs?: number;
}

interface Waiting<K extends string> {
  readonly list: readonly Said<K>[];
  readonly level: Level;
  readonly until: number;
}
/** More than this many lines waiting would be a speech. */
const MOST_WAITING = 2;

export class Announcer<K extends string = string> {
  private run = 0;
  private speaking: Level | null = null;
  private current: K | null = null;
  private readonly lastAt = new Map<K, number>();
  private waiting: Waiting<K>[] = [];

  constructor(
    /** Speaks the lines one after another; resolves when done (or at once with no voice). */
    private readonly speak: (lines: readonly Said<K>[]) => Promise<void>,
    private readonly stop: () => void,
    private readonly now: () => number,
  ) {}

  get busy(): boolean {
    return this.speaking !== null;
  }

  /** Returns whether it will be heard. Several keys are said in one breath. */
  say(keys: K | readonly K[], options: SayOptions = {}): boolean {
    const list = typeof keys === 'string' ? [keys] : keys;
    if (!list.length) return false;
    const level = options.level ?? 'praise';
    const t = this.now();
    const first = list[0]!;
    if (options.gapMs && t - (this.lastAt.get(first) ?? -Infinity) < options.gapMs) return false;
    const said = list.map((key) => ({ key, name: options.name ?? '' }));
    // Praise never interrupts; anything else replaces what is not more important.
    if (this.speaking !== null && (level === 'praise' || rank[level] < rank[this.speaking])) {
      // The same words twice in a row sound broken.
      const twice = this.current === first || this.waiting.some((w) => w.list[0]!.key === first);
      if (!options.waitMs || twice) return false;
      this.waiting.push({ list: said, level, until: t + options.waitMs });
      this.waiting.sort((a, b) => rank[b.level] - rank[a.level]);
      this.waiting.length = Math.min(this.waiting.length, MOST_WAITING);
      return this.waiting.some((w) => w.list === said);
    }
    void this.start(said, level);
    return true;
  }

  /** Says it and waits until it has been said (or was cut off). */
  async sayAndWait(key: K, name = ''): Promise<void> {
    await this.start([{ key, name }], 'must');
  }

  readonly hush = (): void => {
    spoken(this.hush);
    this.waiting = [];
    if (!this.busy) return;
    this.run++;
    this.speaking = null;
    this.current = null;
    this.stop();
  };

  private async start(list: readonly Said<K>[], level: Level): Promise<void> {
    const run = ++this.run;
    this.speaking = level;
    this.current = list[0]!.key;
    speaks(this.hush);
    const t = this.now();
    for (const s of list) this.lastAt.set(s.key, t);
    await this.speak(list).catch(() => undefined);
    if (run !== this.run) return;
    this.speaking = null;
    this.current = null;
    const end = this.now();
    let next: Waiting<K> | undefined;
    while ((next = this.waiting.shift())) {
      if (next.until < end) continue; // too late to be right
      void this.start(next.list, next.level);
      return;
    }
    spoken(this.hush);
  }
}
