/** Small solid shapes gathered into one mesh, every point with its own colour. Pure numbers. */
export type P3 = readonly [x: number, y: number, z: number];

/** "#ff6a13" as red, green and blue from 0 to 1. */
export const rgb = (hex: string): P3 => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];
const unit = ([x, y, z]: P3): P3 => {
  const k = Math.hypot(x, y, z) || 1;
  return [x / k, y / k, z / k];
};
const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

export class Sculpt {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  get points(): number {
    return this.positions.length / 3;
  }
  point(p: P3, n: P3, c: P3, alpha = 1): number {
    this.positions.push(...p);
    this.normals.push(...n);
    this.colors.push(...c, alpha);
    return this.points - 1;
  }
  /** Four corners in turn, seen from the side `n` points to. */
  quad(corners: readonly [P3, P3, P3, P3], n: P3, colours: P3 | readonly [P3, P3, P3, P3]): void {
    const own = Array.isArray(colours[0]);
    const k = this.points;
    corners.forEach((p, i) => this.point(p, n, (own ? colours[i] : colours) as P3));
    this.indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /**
   * An egg; with `square` under 1 it gets flat sides and round corners, like a pad or a bat's
   * blade. `keep` leaves out the points where something else has to show.
   */
  egg(
    at: P3,
    size: P3,
    colour: string,
    options: {
      square?: number;
      around?: number;
      keep?: (x: number, y: number, z: number) => boolean;
    } = {},
  ): this {
    const { square: e = 1, around = 14, keep } = options;
    const rows = Math.max(4, Math.round(around / 2));
    const c = rgb(colour);
    const first = this.points;
    const kept: boolean[] = [];
    for (let r = 0; r <= rows; r++) {
      const v = -Math.PI / 2 + (r / rows) * Math.PI;
      for (let i = 0; i <= around; i++) {
        const u = (i / around) * Math.PI * 2;
        const form = (k: number): P3 => [
          power(Math.cos(v), k) * power(Math.cos(u), k),
          power(Math.sin(v), k),
          power(Math.cos(v), k) * power(Math.sin(u), k),
        ];
        const s = form(e),
          n = form(2 - e);
        const p: P3 = [s[0] * size[0], s[1] * size[1], s[2] * size[2]];
        kept.push(keep ? keep(...p) : true);
        this.point(
          [at[0] + p[0], at[1] + p[1], at[2] + p[2]],
          unit([n[0] / size[0], n[1] / size[1], n[2] / size[2]]),
          c,
        );
      }
    }
    const w = around + 1;
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < around; i++) {
        const a = r * w + i;
        if (!kept[a] && !kept[a + 1] && !kept[a + w] && !kept[a + w + 1]) continue;
        const k = first + a;
        this.indices.push(k, k + w + 1, k + w, k, k + 1, k + w + 1);
      }
    return this;
  }
  /** A round stick from `a` to `b`, open at both ends unless `caps`. */
  stick(a: P3, b: P3, ra: number, rb: number, colour: string, sides = 8, caps = false): this {
    const c = rgb(colour);
    const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const side = unit(cross(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const up = cross(side, along);
    const first = this.points;
    for (const [p, r] of [
      [a, ra],
      [b, rb],
    ] as const)
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * Math.PI * 2;
        const n = [0, 1, 2].map((k) => side[k]! * Math.cos(t) + up[k]! * Math.sin(t));
        this.point([p[0] + n[0]! * r, p[1] + n[1]! * r, p[2] + n[2]! * r], n as unknown as P3, c);
      }
    for (let i = 0; i < sides; i++) {
      const k = first + i,
        m = k + sides + 1;
      this.indices.push(k, k + 1, m + 1, k, m + 1, m);
    }
    if (caps)
      for (const [p, n, row] of [
        [a, along.map((v) => -v) as unknown as P3, first],
        [b, along, first + sides + 1],
      ] as const) {
        const mid = this.point(p, n, c);
        for (let i = 0; i < sides; i++) {
          if (n === along) this.indices.push(mid, row + i, row + i + 1);
          else this.indices.push(mid, row + i + 1, row + i);
        }
      }
    return this;
  }
  /** A thin band round the y axis. */
  band(at: P3, rx: number, rz: number, thick: number, colour: string, around = 16): this {
    const spot = (i: number): P3 => {
      const t = (i / around) * Math.PI * 2;
      return [at[0] + Math.cos(t) * rx, at[1], at[2] + Math.sin(t) * rz];
    };
    for (let i = 0; i < around; i++) this.stick(spot(i), spot(i + 1), thick, thick, colour, 5);
    return this;
  }
}
