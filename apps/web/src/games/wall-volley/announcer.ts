/**
 * Decides what the voice says and when. One line at a time: a more important one cuts in, a less
 * important one is dropped (never queued, because late advice about a ball is wrong advice).
 * Pure: speaking and time come from outside.
 */
import type { LineKey } from './lines';

export interface Said {
  readonly key: LineKey;
  readonly name: string;
}

export type Level = 'praise' | 'call' | 'must';
const rank: Readonly<Record<Level, number>> = { praise: 0, call: 1, must: 2 };

export interface SayOptions {
  readonly level?: Level;
  readonly name?: string;
  /** Not again within this many milliseconds (per line). */
  readonly gapMs?: number;
}

export class Announcer {
  private run = 0;
  private speaking: Level | null = null;
  private readonly lastAt = new Map<LineKey, number>();

  constructor(
    /** Speaks the lines one after another; resolves when done (or at once with no voice). */
    private readonly speak: (lines: readonly Said[]) => Promise<void>,
    private readonly stop: () => void,
    private readonly now: () => number,
  ) {}

  get busy(): boolean {
    return this.speaking !== null;
  }

  /** Returns whether it will be heard. Several keys are said in one breath. */
  say(keys: LineKey | readonly LineKey[], options: SayOptions = {}): boolean {
    const list = typeof keys === 'string' ? [keys] : keys;
    if (!list.length) return false;
    const level = options.level ?? 'praise';
    const t = this.now();
    if (options.gapMs && t - (this.lastAt.get(list[0]!) ?? -Infinity) < options.gapMs) return false;
    // Praise never interrupts; anything else replaces what is not more important.
    if (this.speaking !== null) {
      if (rank[level] < rank[this.speaking]) return false;
      if (level === 'praise') return false;
    }
    void this.start(
      list.map((key) => ({ key, name: options.name ?? '' })),
      level,
    );
    for (const key of list) this.lastAt.set(key, t);
    return true;
  }

  /** Says it and waits until it has been said (or was cut off). */
  async sayAndWait(key: LineKey, name = ''): Promise<void> {
    this.lastAt.set(key, this.now());
    await this.start([{ key, name }], 'must');
  }

  hush(): void {
    if (!this.busy) return;
    this.run++;
    this.speaking = null;
    this.stop();
  }

  private async start(list: readonly Said[], level: Level): Promise<void> {
    const run = ++this.run;
    this.speaking = level;
    await this.speak(list).catch(() => undefined);
    if (run === this.run) this.speaking = null;
  }
}
