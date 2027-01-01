/**
 * Colours that go together, whatever the player does. A palette is a closed loop of a few colours; a
 * stroke walks along it by its length and by time. Values are light: above 1 glows white. Pure.
 */
import type { PaletteId, RGB, StrokeStyle } from './types';

export interface PaletteDefinition {
  readonly id: PaletteId;
  readonly name: { readonly en: string; readonly ta: string };
  /** At least one; the last leads back to the first. */
  readonly stops: readonly RGB[];
  /** Units of line for one walk through the whole palette. */
  readonly along: number;
  /** One colour with its own light and shade, or a mix. */
  readonly kind: 'colour' | 'mix' | 'magic';
}

const hex = (h: string): RGB => {
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const row = (...h: string[]): RGB[] => h.map(hex);

const list: readonly PaletteDefinition[] = [
  {
    id: 'auto',
    name: { en: 'Surprise', ta: 'தானாக' },
    stops: row('ff5fa8', 'ffb347', '6fe7dd', '6a8bff', 'c86bff'),
    along: 26,
    kind: 'magic',
  },
  {
    id: 'rainbow',
    name: { en: 'Rainbow', ta: 'வானவில்' },
    stops: row('ff3b5c', 'ff9a2e', 'ffe24a', '43e97b', '2fc6ff', '7a5cff', 'f03bd0'),
    along: 13,
    kind: 'mix',
  },
  {
    id: 'sunset',
    name: { en: 'Sunset', ta: 'மாலை வானம்' },
    stops: row('ff7a3d', 'ffb65c', 'ff5c8a', 'b24bd6', 'ff5470'),
    along: 12,
    kind: 'mix',
  },
  {
    id: 'ocean',
    name: { en: 'Ocean', ta: 'கடல்' },
    stops: row('1fd1f9', '2a7bff', '42f5d7', '1b5bd8', '7fe9ff'),
    along: 12,
    kind: 'mix',
  },
  {
    id: 'galaxy',
    name: { en: 'Galaxy', ta: 'விண்மீன்' },
    stops: row('8b5cff', 'e056fd', '4a6bff', 'ff6ec7', '5ee7ff'),
    along: 14,
    kind: 'mix',
  },
  {
    id: 'forest',
    name: { en: 'Forest', ta: 'காடு' },
    stops: row('3ddc84', 'a8e063', '1fa87a', 'e6f27c', '2bbf9b'),
    along: 12,
    kind: 'mix',
  },
  {
    id: 'festival',
    name: { en: 'Festival', ta: 'திருவிழா' },
    stops: row('ff2e63', 'ffb400', '08d9a0', 'ff7a00', '9b3bff'),
    along: 10,
    kind: 'mix',
  },
  {
    id: 'gold',
    name: { en: 'Gold and white', ta: 'பொன்' },
    stops: row('ffc24a', 'fff1c9', 'e89a2c', 'ffe08a'),
    along: 8,
    kind: 'mix',
  },
  {
    id: 'pastel',
    name: { en: 'Pastel', ta: 'மென்மை' },
    stops: row('ffb3c7', 'ffe0b3', 'c5f0d0', 'b8d8ff', 'dcc6ff'),
    along: 12,
    kind: 'mix',
  },
  {
    id: 'mono',
    name: { en: 'Silver', ta: 'வெள்ளி' },
    stops: row('f4f7ff', 'a9b6d6', 'ffffff', 'c9d4ee'),
    along: 10,
    kind: 'mix',
  },
  {
    id: 'rose',
    name: { en: 'Rose', ta: 'ரோஜா' },
    stops: row('ff4d8d', 'ff7fb0'),
    along: 9,
    kind: 'colour',
  },
  {
    id: 'coral',
    name: { en: 'Orange', ta: 'ஆரஞ்சு' },
    stops: row('ff7043', 'ff9b5e'),
    along: 9,
    kind: 'colour',
  },
  {
    id: 'lemon',
    name: { en: 'Yellow', ta: 'மஞ்சள்' },
    stops: row('ffd93b', 'ffee8a'),
    along: 9,
    kind: 'colour',
  },
  {
    id: 'mint',
    name: { en: 'Green', ta: 'பச்சை' },
    stops: row('3fe08b', '8df2b4'),
    along: 9,
    kind: 'colour',
  },
  {
    id: 'sky',
    name: { en: 'Blue', ta: 'நீலம்' },
    stops: row('3aa0ff', '7cc8ff'),
    along: 9,
    kind: 'colour',
  },
  {
    id: 'violet',
    name: { en: 'Violet', ta: 'ஊதா' },
    stops: row('9a6bff', 'c49bff'),
    along: 9,
    kind: 'colour',
  },
];

/** The event's own colours, set by the organiser. */
let eventStops: readonly RGB[] = row('ffc24a', 'ff5c8a', 'fff1c9');
export function setEventColours(colours: readonly string[]): void {
  const good = colours
    .filter((c) => /^#?[0-9a-f]{6}$/i.test(c))
    .map((c) => hex(c.replace('#', '')));
  if (good.length) eventStops = good;
}
const eventPalette = (): PaletteDefinition => ({
  id: 'event',
  name: { en: 'Event', ta: 'விழா' },
  stops: eventStops,
  along: 10,
  kind: 'mix',
});

export const palettes: readonly PaletteDefinition[] = list;
export const paletteOf = (id: PaletteId): PaletteDefinition =>
  id === 'event' ? eventPalette() : (list.find((p) => p.id === id) ?? list[0]!);

/** What "Surprise" picks from: each stroke a new one, never the same twice in a row. */
const harmonies: readonly PaletteId[] = ['sunset', 'ocean', 'galaxy', 'pastel', 'rainbow', 'gold'];
export const autoPalette = (seed: number): PaletteId =>
  harmonies[Math.floor(Math.abs(seed)) % harmonies.length]!;

const smooth = (u: number): number => u * u * (3 - 2 * u);

/** The colour at `at` (0..1, and round again). */
export function colourAt(palette: PaletteDefinition, at: number): RGB {
  const { stops } = palette;
  const n = stops.length;
  const p = (((at % 1) + 1) % 1) * n;
  const i = Math.floor(p) % n;
  const [a, b] = [stops[i]!, stops[(i + 1) % n]!];
  const u = smooth(p - Math.floor(p));
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

/** Where on the palette a stroke is, `s` units along. The left hand paints the other half. */
export function hueAt(
  style: Pick<StrokeStyle, 'hand' | 'seed'>,
  palette: PaletteDefinition,
  s: number,
): number {
  const hand = style.hand === 'left' ? 0.5 : 0;
  return hand + ((style.seed * 0.137) % 1) + s / palette.along;
}

export const resolvePalette = (style: Pick<StrokeStyle, 'palette' | 'seed'>): PaletteDefinition =>
  paletteOf(style.palette === 'auto' ? autoPalette(style.seed) : style.palette);
