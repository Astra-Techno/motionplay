/** The games in a few lines, for the home page, the overview and the industry pages. */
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
    'ring-rivals': {
      category: 'Sport',
      about:
        'A boxing match against a robot in a full hall. Its glove glows before every blow, and after a miss it stands open.',
      how: 'Duck, step aside, jump and punch the air',
      places: 'Home, play areas, offices',
    },
    'motion-warriors': {
      category: 'Action',
      about:
        'Three cartoon fighters with the powers of fire, plasma and earth, and one opponent, played by the computer.',
      how: 'Punch, guard, dodge, duck and push both hands forward',
      places: 'Home, events, play areas',
    },
    'paint-your-world': {
      category: 'Art',
      about:
        'Each hand is a brush of light. Five ways to paint, from a garden that grows to a kolam, without score or clock.',
      how: 'Lift a hand to paint, let it hang to stop',
      places: 'Home, schools, events',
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
    'ring-rivals': {
      category: 'விளையாட்டு',
      about:
        'நிறைந்த அரங்கில் ஒரு ரோபோவுடன் குத்துச்சண்டை. ஒவ்வொரு அடிக்கும் முன் அதன் கையுறை ஒளிரும்; குறி தவறியதும் அது தடுப்பின்றி நிற்கும்.',
      how: 'குனிந்து, விலகி, குதித்து, காற்றில் குத்தி',
      places: 'வீடு, விளையாட்டு மையங்கள், அலுவலகங்கள்',
    },
    'motion-warriors': {
      category: 'சண்டை',
      about:
        'நெருப்பு, பிளாஸ்மா, பூமி ஆகிய சக்திகள் கொண்ட மூன்று அனிமேஷன் வீரர்கள்; எதிரியாகக் கணினி ஆடும் ஒரு வீரர்.',
      how: 'குத்தி, தடுத்து, விலகி, குனிந்து, இரு கைகளையும் முன்னே தள்ளி',
      places: 'வீடு, நிகழ்ச்சிகள், விளையாட்டு மையங்கள்',
    },
    'paint-your-world': {
      category: 'கலை',
      about:
        'ஒவ்வொரு கையும் ஓர் ஒளித் தூரிகை. வளரும் தோட்டம் முதல் கோலம் வரை, வரைய ஐந்து வழிகள்; மதிப்பெண்ணும் நேரக் கணக்கும் இல்லை.',
      how: 'வரையக் கையை உயர்த்தி, நிறுத்தக் கீழே விட்டு',
      places: 'வீடு, பள்ளிகள், நிகழ்ச்சிகள்',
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
