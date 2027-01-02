/**
 * Lines that mean the same, like cards: none is said twice until all the others were, and never the
 * same twice in a row. Pure.
 */
export class LineDeck<K extends string = string> {
  private readonly left = new Map<string, K[]>();
  private readonly last = new Map<string, K>();

  /** `random`: 0..1, like `game.random`. */
  constructor(private readonly random: () => number) {}

  /** The next line of a set; `set` is the set's name. Null only for an empty one. */
  draw(set: string, lines: readonly K[]): K | null {
    if (!lines.length) return null;
    let free = (this.left.get(set) ?? []).filter((k) => lines.includes(k));
    if (!free.length) {
      const last = this.last.get(set);
      free = lines.length > 1 ? lines.filter((k) => k !== last) : [...lines];
    }
    const k = free[Math.min(free.length - 1, Math.floor(this.random() * free.length))]!;
    const fresh = !(this.left.get(set)?.length ?? 0);
    // A new turn begins: the one said last comes back into it, for the end.
    const all = fresh ? lines : free;
    this.left.set(
      set,
      all.filter((x) => x !== k),
    );
    this.last.set(set, k);
    return k;
  }
  /** Somebody else is here: everything is new again. */
  clear(): void {
    this.left.clear();
    this.last.clear();
  }
}
