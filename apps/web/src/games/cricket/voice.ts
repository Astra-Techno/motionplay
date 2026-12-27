/** Recordings of this game's lines: `art/voice/<en|ta>/<line>.(mp3|ogg|wav|m4a)`; adding a file is enough. */
import { readClips } from '@mp/game-kit';
import { motiLines } from './moti';

export const voiceClips = readClips(
  import.meta.glob<string>('./art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  motiLines,
);
