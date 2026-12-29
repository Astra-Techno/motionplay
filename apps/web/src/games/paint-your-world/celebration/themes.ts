/** The celebrations: what each says, and what it begins with. Pure. */
import type { BrushId, PaletteId, RGB } from '../core/types';
import type { ThemeId } from './stages';

export type { ThemeId } from './stages';

export interface Theme {
  readonly id: ThemeId;
  readonly name: { readonly en: string; readonly ta: string };
  /** The title when the organiser gave none. */
  readonly greeting: { readonly en: string; readonly ta: string };
  /** A quiet line over it. */
  readonly line: { readonly en: string; readonly ta: string };
  readonly brush: BrushId;
  readonly palette: PaletteId;
  readonly colours: readonly [RGB, RGB];
  /** The letters, from their upper to their lower edge. */
  readonly letters: readonly [string, string, string];
  /** What a circle sets free. */
  readonly frees: 'balloons' | 'lanterns';
  /** Paper and light of its lanterns; the warm ones without it. */
  readonly lantern?: { readonly paper: string; readonly light: string };
  /** Cells and colours of the burst between two hands. */
  readonly burst: {
    readonly cells: readonly number[];
    readonly paper: boolean;
    readonly colours: readonly RGB[];
  };
}
const hex = (h: string): RGB => {
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const row = (h: string): RGB[] => h.split(' ').map(hex);
const goldLetters = ['#fffaf0', '#ffe3a0', '#e9b04e'] as const;

export const themes: readonly Theme[] = [
  {
    id: 'birthday',
    name: { en: 'Birthday', ta: 'பிறந்தநாள்' },
    greeting: { en: 'Happy Birthday', ta: 'இனிய பிறந்தநாள்' },
    line: { en: 'Today is all yours', ta: 'இன்று உங்கள் நாள்' },
    brush: 'neon',
    palette: 'rainbow',
    colours: [hex('ff5f9e'), hex('5f8bff')],
    letters: ['#ffffff', '#ffe9d2', '#ffc27a'],
    frees: 'balloons',
    burst: {
      cells: [32, 32, 32, 33, 1],
      paper: true,
      colours: row('ff5f9e ffc24a 5ad7e8 8f7bff fff1dc'),
    },
  },
  {
    id: 'wedding',
    name: { en: 'Wedding', ta: 'திருமணம்' },
    greeting: { en: 'Happily Ever After', ta: 'இனிய இல்லறம்' },
    line: { en: 'Two hearts, one light', ta: 'இரு மனம், ஒரு ஒளி' },
    brush: 'gold',
    palette: 'gold',
    colours: [hex('ffd9a0'), hex('ffb7b2')],
    letters: goldLetters,
    frees: 'lanterns',
    lantern: { paper: 'd98a52 ffd9a0 fffaf0', light: 'ffb066 ffd9a0 fff6e6' },
    burst: { cells: [15, 15, 15, 13], paper: true, colours: row('ffb3b8 ffe3cc fff4ea ffc9b0') },
  },
  {
    id: 'anniversary',
    name: { en: 'Anniversary', ta: 'மணநாள்' },
    greeting: { en: 'Happy Anniversary', ta: 'இனிய மணநாள்' },
    line: { en: 'Still shining together', ta: 'இணைந்தே ஜொலிக்கிறோம்' },
    brush: 'gold',
    palette: 'sunset',
    colours: [hex('ff5d78'), hex('ffc66b')],
    letters: goldLetters,
    frees: 'balloons',
    burst: { cells: [34, 60, 61, 15], paper: true, colours: row('ff4f70 ffcf7a ffe9bd ff8a8a') },
  },
  {
    id: 'corporate',
    name: { en: 'Company event', ta: 'நிறுவன விழா' },
    greeting: { en: 'Together We Shine', ta: 'சேர்ந்தே ஜொலிப்போம்' },
    line: { en: 'Welcome', ta: 'நல்வரவு' },
    brush: 'liquid',
    palette: 'ocean',
    colours: [hex('3aa0ff'), hex('43e0c8')],
    letters: ['#ffffff', '#eef5ff', '#b8d2f5'],
    frees: 'lanterns',
    lantern: { paper: '2a78c8 9fdcf5 ffffff', light: '3a9cff 8fe0ff f2fdff' },
    burst: { cells: [32, 61, 1], paper: true, colours: row('ffffff 8fc4ff 6fe7dd ffd98a') },
  },
  {
    id: 'school',
    name: { en: 'School event', ta: 'பள்ளி விழா' },
    greeting: { en: 'Shine Bright', ta: 'ஜொலிக்கலாம் வாங்க' },
    line: { en: 'Every colour counts', ta: 'ஒவ்வொரு நிறமும் அழகு' },
    brush: 'rainbow',
    palette: 'rainbow',
    colours: [hex('ff7d5a'), hex('5b9dff')],
    letters: ['#ffffff', '#fff3d0', '#ffd27a'],
    frees: 'balloons',
    burst: {
      cells: [32, 32, 33, 1],
      paper: true,
      colours: row('ff6b6b ffd24a 4fd6a0 5b9dff ff9ad0'),
    },
  },
  {
    id: 'festival',
    name: { en: 'Festival', ta: 'திருவிழா' },
    greeting: { en: 'Festival of Light', ta: 'ஒளித் திருவிழா' },
    line: { en: 'Light one more lamp', ta: 'இன்னும் ஒரு விளக்கு' },
    brush: 'neon',
    palette: 'festival',
    colours: [hex('ff9a2e'), hex('ff3b6b')],
    letters: ['#fffbe8', '#ffdc8a', '#ff9f3c'],
    frees: 'lanterns',
    burst: { cells: [12, 15, 15, 1], paper: true, colours: row('ffa51e ff7d1c ff5f8a ffe27a') },
  },
  {
    id: 'launch',
    name: { en: 'Launch', ta: 'புதிய அறிமுகம்' },
    greeting: { en: 'Something New Begins', ta: 'புதிய தொடக்கம்' },
    line: { en: 'Be the first to light it up', ta: 'முதல் ஒளி உங்களுடையது' },
    brush: 'electric',
    palette: 'galaxy',
    colours: [hex('5b8cff'), hex('c06bff')],
    letters: ['#ffffff', '#f1f4ff', '#a9bdf5'],
    frees: 'lanterns',
    lantern: { paper: '5a4bd0 b9b0ff ffffff', light: '6f7bff b9a8ff f6f2ff' },
    burst: { cells: [60, 61, 32, 1], paper: true, colours: row('ffffff d6e2ff 9fb8ff d9b0ff') },
  },
];
export const themeOf = (id: string | null | undefined): Theme =>
  themes.find((t) => t.id === id) ?? themes[0]!;
/** Nobody said what is celebrated. */
export const plainTitle = { en: 'Celebrate!', ta: 'கொண்டாடுவோம்!' } as const;
export const plainLine = { en: 'Paint the party', ta: 'வண்ணத்தில் ஒரு விழா' } as const;
