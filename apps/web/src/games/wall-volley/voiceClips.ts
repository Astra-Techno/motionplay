/**
 * Recorded voice lines, if there are any: `art/voice/<en|ta>/<line key>.(mp3|ogg|wav|m4a)`, for example
 * `art/voice/ta/callSet.mp3`. A recording is used instead of the device's own voice, so a TV
 * without a Tamil voice can speak Tamil. Adding a file is all it takes; missing lines fall back.
 */
import { readClips as clipsOf, type Clips as SharedClips } from '@mp/game-kit';
import { lines, type LineKey } from './lines';

const files = import.meta.glob<string>('./art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export type Clips = SharedClips<LineKey>;

/** File paths to addresses, by language and line; anything that is not a line is ignored. */
export const readClips = (found: Readonly<Record<string, string>>): Clips => clipsOf(found, lines);
export const voiceClips = readClips(files);
