/**
 * What the screen says about who the player is, in English and Tamil. Both are shown: the children
 * read one, whoever helps them the other. The Tamil has not been checked by a Tamil reader yet.
 */
export const playerWords = {
  findMe: { en: 'Find me again', ta: 'என்னை மீண்டும் கண்டுபிடி' },
  changePlayer: { en: 'Change player', ta: 'வேறு வீரர்' },
  changeSure: {
    en: 'This round ends. Press again to change player',
    ta: 'இந்தச் சுற்று முடியும். மாற்ற மீண்டும் அழுத்தவும்',
  },
  comeBack: {
    en: 'Paused. Go back to your starting spot, or raise one hand high.',
    ta: 'நிறுத்தப்பட்டது. தொடங்கிய இடத்திற்குத் திரும்புங்கள், அல்லது ஒரு கையை உயர்த்துங்கள்.',
  },
  stepAside: {
    en: 'Paused. Let the other person step aside, then go back to your spot.',
    ta: 'நிறுத்தப்பட்டது. மற்றவர் விலகட்டும், பிறகு உங்கள் இடத்திற்குத் திரும்புங்கள்.',
  },
  raiseHand: {
    en: 'Is it you? Raise one hand high, and the game goes on.',
    ta: 'நீங்கள்தானா? ஒரு கையை உயர்த்துங்கள், விளையாட்டு தொடரும்.',
  },
  looking: { en: 'Looking for you…', ta: 'உங்களைத் தேடுகிறேன்…' },
  toMiddle: {
    en: 'I can see you. Move to the middle of the picture.',
    ta: 'உங்களைப் பார்க்கிறேன். படத்தின் நடுவிற்கு வாருங்கள்.',
  },
} as const;

export type PlayerLine = (typeof playerWords)[keyof typeof playerWords];
