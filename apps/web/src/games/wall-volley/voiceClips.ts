/**
 * Recorded voice lines, if there are any: `art/voice/<en|ta>/<line key>.(mp3|ogg|wav|m4a)`, for example
 * `art/voice/ta/callSet.mp3`. A recording is used instead of the device's own voice, so a TV
 * without a Tamil voice can speak Tamil. Adding a file is all it takes; missing lines fall back.
 */
import { lines, type Language, type LineKey } from './lines';

const files = import.meta.glob<string>('./art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export type Clips = Readonly<Record<Language, Partial<Record<LineKey, string>>>>;

/** File paths to addresses, by language and line; anything that is not a line is ignored. */
export function readClips(found: Readonly<Record<string, string>>): Clips {
  const out: Record<Language, Partial<Record<LineKey, string>>> = { en: {}, ta: {} };
  for (const [path, url] of Object.entries(found)) {
    const m = /\/(en|ta)\/(\w+)\.\w+$/.exec(path);
    if (m && m[2]! in lines) out[m[1] as Language][m[2] as LineKey] = url;
  }
  return out;
}
export const voiceClips = readClips(files);
