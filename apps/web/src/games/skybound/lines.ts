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
  checkpoint: {
    en: 'Up again! We go on from the last mark!',
    ta: 'எழுந்திருங்க! கடைசி அடையாளத்துல இருந்து போவோம்!',
    mood: 'encouraging',
  },
  mission: { en: 'You did it! Goal reached!', ta: 'சாதிச்சுட்டீங்க! இலக்கு முடிஞ்சது!', mood: 'excited' },
  noJumpSeen: {
    en: 'I did not see a jump! Both feet off the floor!',
    ta: 'குதிச்சது தெரியலையே! ரெண்டு காலும் மேல வரணும்!',
    mood: 'funny',
  },
  again: { en: 'Good run! Once more?', ta: 'நல்லா ஓடினீங்க! இன்னொரு தடவை?', mood: 'warm' },
} as const satisfies Record<string, VoiceLine>;
export type SkyLine = keyof typeof lines;
