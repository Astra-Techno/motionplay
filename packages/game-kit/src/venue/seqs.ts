/**
 * Which entries of each station are already here, as ranges of their own counts. An entry that
 * comes twice (written again after a crash, or from the same file twice) is known by it. Pure.
 */
export type SeqRanges = Readonly<Record<string, readonly (readonly [number, number])[]>>;

export class Seqs {
  private readonly all = new Map<string, [number, number][]>();

  constructor(from: SeqRanges = {}) {
    for (const [station, ranges] of Object.entries(from))
      this.all.set(
        station,
        ranges.map(([a, b]) => [a, b]),
      );
  }

  has(station: string, seq: number): boolean {
    return (this.all.get(station) ?? []).some(([a, b]) => seq >= a && seq <= b);
  }

  /** False when it was there already. */
  add(station: string, seq: number): boolean {
    if (this.has(station, seq)) return false;
    const ranges = this.all.get(station) ?? [];
    ranges.push([seq, seq]);
    ranges.sort((x, y) => x[0] - y[0]);
    const joined: [number, number][] = [];
    for (const r of ranges) {
      const last = joined.at(-1);
      if (last && r[0] === last[1] + 1) last[1] = r[1];
      else joined.push(r);
    }
    this.all.set(station, joined);
    return true;
  }

  next(station: string): number {
    return (this.all.get(station)?.at(-1)?.[1] ?? 0) + 1;
  }

  toJSON(): SeqRanges {
    return Object.fromEntries([...this.all].map(([k, v]) => [k, v.map(([a, b]) => [a, b])]));
  }
}
