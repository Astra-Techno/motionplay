/**
 * What players and parents read about safe play and privacy, in both languages. The Tamil has not
 * been checked by a reader yet. Use with `inWords` from the kit's i18n.
 */
export interface Words {
  readonly en: string;
  readonly ta: string;
}

/** Before a session begins: short enough to be read while standing there. */
export const SAFE_PLAY: readonly Words[] = [
  {
    en: 'Keep 2 metres free on every side.',
    ta: 'எல்லா பக்கமும் 2 மீட்டர் இடம் விடுங்கள்.',
  },
  {
    en: 'Play with empty hands and tied shoes.',
    ta: 'கையில் எதுவும் இல்லாமல், ஷூ லேஸ் கட்டி விளையாடுங்கள்.',
  },
  {
    en: 'Stop at once if you feel pain or feel dizzy.',
    ta: 'வலி அல்லது தலைசுற்றல் இருந்தால் உடனே நிறுத்துங்கள்.',
  },
  {
    en: 'Small children play only with an adult beside them.',
    ta: 'சிறு குழந்தைகள் பெரியவர் அருகில் இருக்கும்போது மட்டும் விளையாடலாம்.',
  },
];
/** The two that count most, while a game opens at home or in an exhibition; a session shows all four. */
export const SAFE_START: readonly Words[] = [0, 2].flatMap((i) => SAFE_PLAY[i] ?? []);
/** For everybody who only watches. */
export const SPECTATORS: Words = {
  en: 'Watching? Please stay behind the line, outside the camera’s picture.',
  ta: 'பார்ப்பவர்கள் கோட்டுக்குப் பின்னால், கேமராவில் தெரியாத இடத்தில் நில்லுங்கள்.',
};
/** With the rules of safe play, before every session. True because no game films in a hall or studio. */
export const PRIVACY: Words = {
  en: 'The camera only follows your moves. No picture or video of you is kept.',
  ta: 'கேமரா உங்கள் அசைவுகளை மட்டும் பின்தொடர்கிறது. உங்கள் படமோ வீடியோவோ சேமிக்கப்படாது.',
};
/** Asked before a visit code is written down. */
export const VISIT_CODE: Words = {
  en: 'Shall we keep a code, so that we find your scores next time? No name, no phone number. Say no and nothing changes.',
  ta: 'அடுத்த முறை உங்கள் ஸ்கோரைக் கண்டுபிடிக்க ஒரு குறியீட்டை வைத்துக்கொள்ளலாமா? பெயரோ, போன் நம்பரோ வேண்டாம். வேண்டாம் என்றால் எதுவும் மாறாது.',
};
