/**
 * Everything the voice says, in English and Tamil. Short, spoken Tamil, the way one talks to a
 * child. A line's key is also the file name of its recording (see `voiceClips.ts`).
 * `{name}` is the player's name; a recording leaves it out.
 */
import { shownText, type Language, type VoiceLine } from '@mp/game-kit';

export { localeOf, type Language } from '@mp/game-kit';

export const lines = {
  // Getting ready.
  stepIn: { en: 'Step in front of the camera!', ta: 'கேமரா முன்னாடி வாங்க!' },
  holdStill: { en: 'Stand still.', ta: 'அசையாம நில்லுங்க.' },
  stepBack: { en: 'Step back a little.', ta: 'கொஞ்சம் பின்னாடி போங்க.' },
  comeCloser: { en: 'Come a little closer.', ta: 'கொஞ்சம் கிட்ட வாங்க.' },
  raiseHand: { en: 'Raise one hand to start!', ta: 'ஆரம்பிக்க ஒரு கையை தூக்குங்க!' },
  // Body check and practice.
  check: { en: "Let's see how high you reach!", ta: 'நீங்க எவ்ளோ உயரம்னு பார்க்கலாம்!' },
  practice: { en: "Let's practise first!", ta: 'முதல்ல பழகலாம்!' },
  teachBump: {
    en: 'Join both hands, down low!',
    ta: 'ரெண்டு கையையும் கீழ சேர்த்து வைங்க!',
  },
  teachSet: { en: 'Put both hands up high!', ta: 'ரெண்டு கையையும் மேல தூக்குங்க!' },
  teachDig: { en: 'Squat down low!', ta: 'கீழ உட்காருங்க!' },
  teachSmash: { en: 'Swing one hand and smash it!', ta: 'ஒரு கையை வீசி அடிங்க!' },
  teachStep: { en: 'Step to the glowing ring!', ta: 'ஒளிரும் வட்டத்துக்கு நகருங்க!' },
  again: { en: 'Once more!', ta: 'இன்னொரு தடவை!' },
  good: { en: 'Super!', ta: 'சூப்பர்!' },
  realGame: { en: 'Now the real game!', ta: 'இப்போ நிஜ ஆட்டம்!' },
  // The next ball.
  callBump: { en: 'Hands together!', ta: 'கையை சேருங்க!' },
  callSet: { en: 'Hands up!', ta: 'கை மேல!' },
  callDig: { en: 'Squat!', ta: 'உட்காருங்க!' },
  goLeft: { en: 'Left!', ta: 'இடது பக்கம்!' },
  goRight: { en: 'Right!', ta: 'வலது பக்கம்!' },
  // Praise.
  perfect: { en: 'Perfect!', ta: 'அருமை!' },
  smash: { en: 'Power smash!', ta: 'செம அடி!' },
  ring: { en: 'You hit the ring!', ta: 'வளையத்துல பட்டுச்சு!' },
  gold: { en: 'Gold ring!', ta: 'தங்க வளையம்!' },
  combo10: { en: 'Ten in a row!', ta: 'தொடர்ந்து பத்து!' },
  combo20: { en: 'Twenty in a row! Amazing!', ta: 'தொடர்ந்து இருபது! கலக்குறீங்க!' },
  combo30: { en: 'Thirty! Unbelievable!', ta: 'முப்பது! நம்பவே முடியல!' },
  comboMore: { en: 'You are unstoppable!', ta: 'உங்களை நிறுத்தவே முடியாது!' },
  faster: { en: 'Faster now!', ta: 'இப்போ வேகமா!' },
  best: { en: 'New best rally!', ta: 'புது சாதனை!' },
  // Easy arms, and the short challenge.
  useLeft: { en: 'Now your left arm!', ta: 'இப்போ இடது கை!' },
  useRight: { en: 'Now your right arm!', ta: 'இப்போ வலது கை!' },
  restArms: { en: 'Let your arms hang for a moment!', ta: 'கொஞ்சம் கைய தொங்க விடுங்க!' },
  quickGo: { en: 'As many hits as you can!', ta: 'எவ்ளோ முடியுமோ அவ்ளோ அடிங்க!' },
  // Lives and time.
  miss: { en: 'No problem, next ball!', ta: 'பரவாயில்ல, அடுத்த பந்து!' },
  lastLife: { en: 'Last chance! Watch the ball!', ta: 'கடைசி வாய்ப்பு! பந்தை பாருங்க!' },
  tenSeconds: { en: 'Ten seconds left!', ta: 'இன்னும் பத்து வினாடி!' },
  // Party balls.
  coconut: { en: 'A coconut!', ta: 'தேங்காய் வருது!' },
  balloon: { en: 'A balloon!', ta: 'பலூன் வருது!' },
  firework: { en: 'A firework ball!', ta: 'பட்டாசு பந்து!' },
  // The dance after a round.
  dance: { en: 'Dance time! Show me your moves!', ta: 'இப்போ ஆட்டம் போடலாம்! ஆடுங்க!' },
  danceNice: { en: 'Nice moves!', ta: 'நல்லா ஆடுறீங்க!' },
  danceStar: { en: 'You are a dance star!', ta: 'செம ஆட்டம்! கலக்கிட்டீங்க!' },
  wellDone: { en: 'Well played!', ta: 'நல்லா விளையாடினீங்க!' },
  // The player stepped out of view.
  paused: {
    en: "I can't see you. Come back in front of the camera!",
    ta: 'உங்களைக் காணோம்! கேமரா முன்னாடி வாங்க!',
  },
  welcomeBack: { en: 'Welcome back! Get ready!', ta: 'வந்துட்டீங்களா! தயாரா இருங்க!' },
  // Turns.
  askName: { en: "What's your name?", ta: 'உங்க பேர் என்ன?' },
  hello: { en: 'Hi {name}!', ta: 'வணக்கம் {name}!' },
  yourTurn: { en: '{name}, your turn!', ta: '{name}, உங்க முறை!' },
  teamWins: { en: '{name} wins!', ta: '{name} ஜெயிச்சுட்டாங்க!' },
  draw: { en: "It's a draw! What a match!", ta: 'ரெண்டு அணியும் சமம்! செம போட்டி!' },
  topRally: { en: '{name} is in first place!', ta: '{name} தான் முதல் இடம்!' },
} as const satisfies Record<string, VoiceLine>;

export type LineKey = keyof typeof lines;

export function textOf(key: LineKey, language: Language, name = ''): string {
  return shownText(lines[key], language, name);
}
