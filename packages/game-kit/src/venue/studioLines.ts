/**
 * What Moti says in a studio, around the games. Nothing of it has been recorded: the device's own
 * voice says it where it has one, else it is only shown. A recording is used as soon as it lies in
 * `assets/voice/studio/<en|ta>/<key>.mp3`. The Tamil has not been checked by a Tamil reader yet.
 */
import { readClips, type VoiceLines } from '../voice/lines';

export type StudioLine =
  | 'welcome'
  | 'event'
  | 'birthday'
  | 'safety'
  | 'choose'
  | 'two_minutes'
  | 'last_round'
  | 'more_time'
  | 'thank_you'
  | 'next_player'
  | 'stand_back'
  | 'lost'
  | 'found';

export const studioLines: VoiceLines<StudioLine> = {
  welcome: {
    en: 'Welcome! I am Moti. Today you are the controller.',
    ta: 'வணக்கம்! நான் மோதி. இன்று உங்கள் உடல்தான் ரிமோட்.',
    mood: 'warm',
  },
  event: {
    en: 'A very special welcome to all of you!',
    ta: 'உங்கள் அனைவருக்கும் சிறப்பான வரவேற்பு!',
    mood: 'excited',
  },
  birthday: {
    en: 'Happy birthday! Today everybody claps for you!',
    ta: 'பிறந்தநாள் வாழ்த்துகள்! இன்று எல்லோரும் உங்களுக்காகக் கைதட்டுகிறார்கள்!',
    mood: 'excited',
  },
  safety: {
    en: 'Look around you. Is there room on every side? If anything hurts, just stop.',
    ta: 'சுற்றிப் பாருங்கள். எல்லாப் பக்கமும் இடம் இருக்கிறதா? ஏதாவது வலித்தால் உடனே நிறுத்துங்கள்.',
    mood: 'calm',
  },
  choose: {
    en: 'Which game would you like? Raise one hand when its card is bright.',
    ta: 'எந்த விளையாட்டு வேண்டும்? அதன் அட்டை ஒளிரும்போது ஒரு கையை உயர்த்துங்கள்.',
    mood: 'curious',
  },
  two_minutes: {
    en: 'Two minutes left. Make them count!',
    ta: 'இன்னும் இரண்டு நிமிடங்கள். கலக்குங்கள்!',
    mood: 'encouraging',
  },
  last_round: {
    en: 'This is the last round. Enjoy it!',
    ta: 'இதுதான் கடைசி ஆட்டம். மகிழ்ச்சியாக விளையாடுங்கள்!',
    mood: 'warm',
  },
  more_time: {
    en: 'You have more time. On we go!',
    ta: 'உங்களுக்கு இன்னும் நேரம் இருக்கிறது. தொடரலாம்!',
    mood: 'excited',
  },
  thank_you: {
    en: 'Thank you for playing. That was lovely!',
    ta: 'விளையாடியதற்கு நன்றி. மிகவும் அருமை!',
    mood: 'warm',
  },
  next_player: {
    en: 'Next player, please step in.',
    ta: 'அடுத்த வீரர் முன்னால் வாருங்கள்.',
    mood: 'warm',
  },
  stand_back: {
    en: 'Dear watchers, one step back, please. The player needs room.',
    ta: 'பார்ப்பவர்களே, ஒரு அடி பின்னால் செல்லுங்கள். விளையாடுபவருக்கு இடம் வேண்டும்.',
    mood: 'calm',
  },
  lost: {
    en: 'I cannot see you. Come back to your spot. Your time waits for you.',
    ta: 'உங்களைக் காணவில்லை. உங்கள் இடத்திற்குத் திரும்புங்கள். உங்கள் நேரம் காத்திருக்கும்.',
    mood: 'calm',
  },
  found: {
    en: 'There you are! Let us go on.',
    ta: 'இதோ வந்துவிட்டீர்கள்! தொடரலாம்.',
    mood: 'warm',
  },
};

const found = import.meta.glob<string>('../../assets/voice/studio/*/*.{mp3,ogg,m4a,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const studioClips = readClips(found, studioLines);

/** The operator writes the greeting: a birthday is known by its word, in both languages. */
export const isBirthday = (greeting: string): boolean => /birth\s*day|பிறந்த\s*நாள்/iu.test(greeting);
