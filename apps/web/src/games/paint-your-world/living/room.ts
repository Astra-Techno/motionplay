/**
 * Keeps the picture in balance: a coarse map of how much grows where. New things look for free room
 * near the hand; where there is none, nothing is added. Pure.
 */

/** A round place a thing takes up. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

export class Room {
  private readonly cols: number;
  private readonly rows: number;
  private readonly load: Float32Array;

  constructor(
    private readonly cell = 0.5,
    private readonly halfW = 17,
    private readonly halfH = 17,
  ) {
    this.cols = Math.ceil((halfW * 2) / cell);
    this.rows = Math.ceil((halfH * 2) / cell);
    this.load = new Float32Array(this.cols * this.rows);
  }

  clear(): void {
    this.load.fill(0);
  }
  /** Calls back for every cell of the spot with how much of it is covered (0..1). */
  private each(s: Spot, see: (index: number, share: number) => void): void {
    const { cell, cols, rows } = this;
    const [cx, cy] = [(s.x + this.halfW) / cell, (s.y + this.halfH) / cell];
    const [rx, ry] = [Math.max(0.6, s.rx / cell), Math.max(0.6, s.ry / cell)];
    for (let r = Math.max(0, Math.floor(cy - ry)); r <= Math.min(rows - 1, cy + ry); r++)
      for (let c = Math.max(0, Math.floor(cx - rx)); c <= Math.min(cols - 1, cx + rx); c++) {
        const d = ((c + 0.5 - cx) / rx) ** 2 + ((r + 0.5 - cy) / ry) ** 2;
        if (d < 1) see(r * cols + c, 1 - d);
      }
  }
  /** Something is there (`amount` 1), or has gone (-1). */
  add(s: Spot, amount = 1): void {
    this.each(s, (i, share) => {
      this.load[i] = Math.max(0, this.load[i]! + share * amount);
    });
  }
  /** 0 empty, 1 as full as one thing makes it, more where things lie over each other. */
  crowd(s: Spot): number {
    let [sum, all] = [0, 0];
    this.each(s, (i, share) => {
      sum += this.load[i]! * share;
      all += share * share;
    });
    return all ? sum / all : 0;
  }

  /**
   * The best of these places: free, and close to what the hand meant. `far` is what a place costs
   * for not being the wished one. Null when every one is too full.
   */
  best<T>(
    places: readonly T[],
    spot: (place: T) => Spot,
    far: (place: T) => number,
    most: number,
  ): T | null {
    let found: T | null = null;
    let least = Infinity;
    for (const place of places) {
      const full = this.crowd(spot(place));
      if (full > most) continue;
      const cost = full + far(place);
      if (cost < least) [found, least] = [place, cost];
    }
    return found;
  }
}
