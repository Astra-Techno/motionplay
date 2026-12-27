/** What Moti calls out during a run. A line's key is also the file name of its recording. */
import type { VoiceLine } from '@mp/game-kit';

export const lines = {
  run: { en: 'Run!', ta: 'ஓடுங்க!', mood: 'excited' },
  rush: {
    en: 'Rush! Nothing can stop you!',
    ta: 'செம வேகம்! யாரும் நிறுத்த முடியாது!',
    mood: 'excited',
  },
  far: { en: 'Five hundred metres!', ta: 'ஐநூறு மீட்டர்!', mood: 'excited' },
  veryFar: { en: 'A thousand metres! Amazing!', ta: 'ஆயிரம் மீட்டர்! கலக்குறீங்க!', mood: 'excited' },
  crash: { en: 'Ouch! So close!', ta: 'அய்யோ! கொஞ்சத்துல போச்சு!', mood: 'funny' },
  best: { en: 'A new best! Super!', ta: 'புது சாதனை! சூப்பர்!', mood: 'excited' },
  again: { en: 'Good run! Once more?', ta: 'நல்லா ஓடினீங்க! இன்னொரு தடவை?', mood: 'warm' },
} as const satisfies Record<string, VoiceLine>;
export type SkyLine = keyof typeof lines;
