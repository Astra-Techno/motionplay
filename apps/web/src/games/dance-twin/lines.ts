/** What Moti, the dance twin, says. A line's key is also the file name of its recording. */
import type { VoiceLine } from '@mp/game-kit';

export const lines = {
  hello: {
    en: "Hi! I'm Moti. I copy your dance!",
    ta: 'வணக்கம்! நான் மோத்தி. நீங்க ஆடுறதை நானும் ஆடுவேன்!',
    mood: 'warm',
  },
  dance: { en: "Let's dance!", ta: 'வாங்க ஆடலாம்!', mood: 'excited' },
  nice: { en: 'Nice moves!', ta: 'நல்லா ஆடுறீங்க!', mood: 'encouraging' },
  wow: { en: 'Wow! More, more!', ta: 'அடடா! இன்னும், இன்னும்!', mood: 'excited' },
  star: { en: "You're a dance star!", ta: 'செம ஆட்டம்! கலக்கிட்டீங்க!', mood: 'excited' },
  move: { en: 'Come on, move your arms!', ta: 'வாங்க, கையை ஆட்டுங்க!', mood: 'encouraging' },
  follow: { en: 'Follow me!', ta: 'என்னை பார்த்து ஆடுங்க!', mood: 'excited' },
  like: { en: 'Yes, just like that!', ta: 'ஆமா, அப்படித்தான்!', mood: 'encouraging' },
  arms: { en: 'Look at my arms!', ta: 'என் கையை பாருங்க!', mood: 'encouraging' },
  done: {
    en: 'That was fun! Dance again?',
    ta: 'ரொம்ப ஜாலியா இருந்துச்சு! மறுபடி ஆடலாமா?',
    mood: 'warm',
  },
} as const satisfies Record<string, VoiceLine>;
export type DanceLine = keyof typeof lines;
