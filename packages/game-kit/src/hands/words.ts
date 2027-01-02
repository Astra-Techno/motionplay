/** What the hands' layer says. The Tamil has not been checked by a Tamil reader yet. */
export const handsWords = {
  use: { en: 'Use my hands here', ta: 'கைகளால் தேர்ந்தெடு' },
  off: { en: 'Off', ta: 'இல்லை' },
  starting: { en: 'The camera starts…', ta: 'கேமரா தொடங்குகிறது…' },
  on: { en: 'On: the camera sees you', ta: 'கேமரா உங்களைப் பார்க்கிறது' },
  nobody: { en: 'On: step in front of the camera', ta: 'கேமராவின் முன் வாருங்கள்' },
  asleep: { en: 'The camera rests. Press to go on', ta: 'கேமரா ஓய்வில். தொடர அழுத்தவும்' },
  failed: { en: 'The camera did not start', ta: 'கேமரா தொடங்கவில்லை' },
  first: { en: 'After a game with the camera', ta: 'கேமராவுடன் ஒரு விளையாட்டுக்குப் பிறகு' },
  again: { en: 'Move away, then hold again:', ta: 'கையை நகர்த்தி, மீண்டும் வைக்கவும்:' },
  holdAgain: { en: 'Hold again:', ta: 'மீண்டும் வைக்கவும்:' },
  pausing: { en: 'Hold your arms crossed to pause', ta: 'நிறுத்த கைகளைக் குறுக்காக வைத்திருங்கள்' },
  point: {
    en: 'Hold a hand in front of you to choose',
    ta: 'தேர்ந்தெடுக்க ஒரு கையை முன்னால் நீட்டுங்கள்',
  },
  crossHint: { en: 'Cross your arms to pause', ta: 'நிறுத்த கைகளைக் குறுக்காக வைக்கவும்' },
  games: { en: 'Another game', ta: 'வேறு விளையாட்டு' },
} as const;
export type HandsLine = (typeof handsWords)[keyof typeof handsWords];
