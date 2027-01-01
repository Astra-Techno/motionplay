/** What the studio says about saving, films and the gallery. */
import { settings } from '../state';

const words = {
  kept: ['Kept in your gallery', 'உங்கள் கேலரியில் வைத்தாச்சு'],
  keptAlready: ['This picture is in your gallery already', 'இந்தப் படம் ஏற்கனவே கேலரியில் இருக்கு'],
  full: [
    'The gallery is full. Delete a picture you no longer need, then try again.',
    'கேலரி நிறைஞ்சிடுச்சு. வேண்டாத படத்தை நீக்கிட்டு மறுபடி முயற்சி பண்ணுங்க.',
  ],
  blocked: [
    'This device does not let us keep pictures. You can still save them.',
    'இந்த சாதனம் கேலரியை அனுமதிக்கல. ஆனா படத்தை சேமிக்கலாம்.',
  ],
  off: ['The gallery is off in exhibition mode', 'கண்காட்சி முறையில் கேலரி இல்லை'],
  notSaved: ['The picture could not be saved', 'படத்தை சேமிக்க முடியல'],
  normalSize: [
    'Saved in the normal size. Larger was not possible for this picture here.',
    'சாதாரண அளவில் சேமிச்சாச்சு. இந்தப் படத்தை இங்கே பெரிதாக்க முடியல.',
  ],
  noFilm: [
    'This device cannot make films. You can still save the picture.',
    'இந்த சாதனத்தில் வீடியோ எடுக்க முடியாது. ஆனா படத்தை சேமிக்கலாம்.',
  ],
  filmFailed: ['The film did not work out', 'வீடியோ எடுக்க முடியல'],
  filmHidden: [
    'The film stopped because the app was in the background',
    'ஆப் பின்னாடி போனதால வீடியோ நின்னுடுச்சு',
  ],
  noReplay: ['This picture cannot be painted again', 'இந்தப் படத்தை மறுபடி வரைந்து காட்ட முடியல'],
} as const;
export const said = (key: keyof typeof words): string =>
  words[key][settings.language === 'ta' ? 1 : 0];
