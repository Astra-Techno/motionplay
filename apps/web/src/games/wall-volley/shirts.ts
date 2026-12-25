/**
 * Every named player has a shirt of their own: a colour nobody else wears and a number. Pure.
 */
export interface Shirt {
  readonly name: string;
  readonly main: string;
  /** Shoulders and sleeves. */
  readonly deep: string;
  /** Sides, collar and cuffs. */
  readonly trim: string;
  /** The colour is light: a number on it is written dark. */
  readonly light?: boolean;
}

/** In the order players get them; the first is the shirt of someone who plays alone. */
export const shirts: readonly Shirt[] = [
  { name: 'Orange', main: '#ff6a13', deep: '#e04a06', trim: '#1e8bff' },
  { name: 'Green', main: '#1fc552', deep: '#12943a', trim: '#ffd23f' },
  { name: 'Pink', main: '#ff4fa3', deep: '#d62a7f', trim: '#ffe08a' },
  { name: 'Yellow', main: '#ffcc1a', deep: '#eba000', trim: '#1e8bff', light: true },
  { name: 'Purple', main: '#9347ff', deep: '#6b22d6', trim: '#ffd23f' },
  { name: 'Red', main: '#ee2a30', deep: '#b81220', trim: '#ffffff' },
  { name: 'Blue', main: '#25bdff', deep: '#0c8ad6', trim: '#ffd23f' },
  { name: 'White', main: '#f3f5ff', deep: '#c5cfee', trim: '#ff4fa3', light: true },
  { name: 'Teal', main: '#12ccb4', deep: '#089383', trim: '#ff6a13' },
  { name: 'Lime', main: '#abea26', deep: '#77b00c', trim: '#6b22d6', light: true },
  { name: 'Black', main: '#32384f', deep: '#1c2134', trim: '#ff6a13' },
  { name: 'Maroon', main: '#a3235a', deep: '#701438', trim: '#ffcc1a' },
];
/** Numbers in the order they are given out. */
const numbers = [7, 10, 9, 11, 5, 8, 3, 1, 4, 23, 2, 99];

export interface Wear {
  /** Index in `shirts`. */
  readonly shirt: number;
  readonly number: number;
}
/** Someone who plays without a name. */
export const soloWear: Wear = { shirt: 0, number: 7 };

/** The first free shirt from `start` on, and the first free number. */
export function freshWear(taken: readonly Wear[], start = 0): Wear {
  let shirt = start % shirts.length;
  for (let i = 0; i < shirts.length; i++) {
    const at = (start + i) % shirts.length;
    if (!taken.some((w) => w.shirt === at)) {
      shirt = at;
      break;
    }
  }
  return {
    shirt,
    number: numbers.find((n) => !taken.some((w) => w.number === n)) ?? taken.length + 1,
  };
}

/** A stored shirt that makes sense and nobody ahead in line wears; otherwise a fresh one. */
export function checkWear(raw: Partial<Wear>, taken: readonly Wear[]): Wear {
  const { shirt, number } = raw;
  const known =
    Number.isInteger(shirt) &&
    shirt! >= 0 &&
    shirt! < shirts.length &&
    Number.isInteger(number) &&
    number! >= 1 &&
    number! <= 99;
  return known && !taken.some((w) => w.shirt === shirt || w.number === number)
    ? { shirt: shirt!, number: number! }
    : freshWear(taken);
}

/** "#ff6a13" as red, green and blue from 0 to 1. */
export const rgb = (hex: string): readonly [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

/**
 * The colours of a sculpted part (red, green, blue, 1 for every point) in another shirt: points in
 * the first shirt's colours change, skin, pads and white edges stay.
 */
export function dye(colors: Float32Array, to: Shirt): Float32Array {
  const from = shirts[0]!;
  const pairs = (['main', 'deep', 'trim'] as const).map((k) => [rgb(from[k]), rgb(to[k])] as const);
  const out = colors.slice();
  for (let i = 0; i < colors.length; i += 4)
    for (const [a, b] of pairs)
      if (
        Math.abs(colors[i]! - a[0]) +
          Math.abs(colors[i + 1]! - a[1]) +
          Math.abs(colors[i + 2]! - a[2]) <
        0.03
      ) {
        out.set(b, i);
        break;
      }
  return out;
}
