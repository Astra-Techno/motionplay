/** The six experiences in a few lines, for the home page, the overview and the industry pages. */
import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';

export interface ExperienceShort {
  readonly category: string;
  readonly about: string;
  /** How it is played. */
  readonly how: string;
  readonly places: string;
}
export const experiences: Local<Record<ExperienceId, ExperienceShort>> = {
  en: {
    skybound: {
      category: 'Adventure',
      about:
        'A run along a wooden bridge above a jungle valley, past stone guardians and under timber gates.',
      how: 'Step aside, jump and squat',
      places: 'Play areas, malls, events',
    },
    'wall-volley': {
      category: 'Sport',
      about:
        'A volleyball rally against the wall for one player. Two minutes, three lives, rings to aim at.',
      how: 'Step to the ball, then set, pass or smash with bare hands',
      places: 'Play areas, schools, offices',
    },
    cricket: {
      category: 'Sport',
      about: 'Six deliveries under stadium lights. The result shows how each ball was timed.',
      how: 'Swing with both hands, with a light bat or without',
      places: 'Malls, events, offices',
    },
    'brain-jump': {
      category: 'Learning',
      about:
        'Numbers, letters, words and shapes in Tamil and English. A wrong answer brings a hint, never a loss.',
      how: 'Walk to one of three boards and raise a hand',
      places: 'Schools, play areas, home',
    },
    'dance-twin': {
      category: 'Dance',
      about:
        'A character on the stage copies the dancer as they move. There are no steps to learn.',
      how: 'Dance freely with the whole body',
      places: 'Events, malls, home',
    },
    'dance-studio': {
      category: 'Dance and video',
      about:
        'Free dance to your own music, and a short clip saved on devices that support recording.',
      how: 'Dance freely; the clip is recorded only on request',
      places: 'Events, home',
    },
  },
  ta: {
    skybound: {
      category: 'சாகசம்',
      about:
        'காட்டுப் பள்ளத்தாக்கின் மேல் ஒரு மரப்பாலத்தில் ஓட்டம்; கற்காவலர்களைக் கடந்து, மரக் கதவுகளுக்கு அடியில் குனிந்து.',
      how: 'பக்கவாட்டில் நகர்ந்து, குதித்து, குனிந்து',
      places: 'விளையாட்டு மையங்கள், வணிக வளாகங்கள், நிகழ்ச்சிகள்',
    },
    'wall-volley': {
      category: 'விளையாட்டு',
      about:
        'சுவருக்கு எதிராக ஒருவர் ஆடும் வாலிபால். இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள், குறி வைக்க வளையங்கள்.',
      how: 'பந்தை நோக்கி நகர்ந்து, வெறும் கைகளால் அடித்து',
      places: 'விளையாட்டு மையங்கள், பள்ளிகள், அலுவலகங்கள்',
    },
    cricket: {
      category: 'விளையாட்டு',
      about: 'அரங்க விளக்கொளியில் ஆறு பந்துகள். ஒவ்வொரு பந்தின் நேரக் கணிப்பும் முடிவில் தெரியும்.',
      how: 'இரு கைகளையும் வீசி; லேசான மட்டையுடன் அல்லது இல்லாமல்',
      places: 'வணிக வளாகங்கள், நிகழ்ச்சிகள், அலுவலகங்கள்',
    },
    'brain-jump': {
      category: 'கற்றல்',
      about:
        'எண்கள், எழுத்துகள், சொற்கள், வடிவங்கள்: தமிழிலும் ஆங்கிலத்திலும். தவறான பதிலுக்குக் குறிப்பு கிடைக்கும்; தோல்வி இல்லை.',
      how: 'மூன்று பலகைகளில் ஒன்றின் முன் சென்று கையை உயர்த்தி',
      places: 'பள்ளிகள், விளையாட்டு மையங்கள், வீடு',
    },
    'dance-twin': {
      category: 'நடனம்',
      about:
        'ஆடுபவரின் அசைவுகளை மேடையில் ஆடும் அனிமேஷன் கதாபாத்திரம் அப்படியே பின்பற்றுகிறது. கற்க வேண்டிய நடன அசைவுகள் இல்லை.',
      how: 'முழு உடலாலும் சுதந்திரமாக ஆடி',
      places: 'நிகழ்ச்சிகள், வணிக வளாகங்கள், வீடு',
    },
    'dance-studio': {
      category: 'நடனமும் வீடியோவும்',
      about:
        'உங்கள் சொந்த இசைக்குச் சுதந்திரமாக ஆடலாம்; பதிவு வசதி உள்ள சாதனங்களில் ஒரு சிறு காணொளியையும் சேமிக்கலாம்.',
      how: 'சுதந்திரமாக ஆடி; நீங்கள் கேட்டால் மட்டுமே பதிவாகும்',
      places: 'நிகழ்ச்சிகள், வீடு',
    },
  },
};
