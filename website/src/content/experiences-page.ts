/**
 * The overview of all experiences. What is seen stands beside each film (content/experiences.ts),
 * how it runs only in the table, exhibition mode in detail on the technology page.
 */
import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';
import type { DemoId } from '../nav';

interface PageText {
  readonly hero: { readonly title: string; readonly lead: string };
  readonly more: string;
  /** Cricket stands first, for the places that live from people who stop and watch. */
  readonly cricket: string;
  readonly table: {
    /** Round, movement, suits. The reason to choose it stands as a sentence of its own. */
    readonly heads: readonly [string, string, string];
    readonly rows: Readonly<Record<ExperienceId, readonly [string, string, string, string]>>;
    readonly note: string;
  };
  readonly show: { readonly title: string; readonly text: string; readonly go: string };
  readonly demos: {
    readonly title: string;
    readonly lead: string;
    readonly needs: Readonly<Record<DemoId, string>>;
  };
  readonly end: { readonly title: string; readonly lead: string };
}

export const experiencesPage: Local<PageText> = {
  en: {
    hero: {
      title: 'Six experiences for one screen and one floor',
      lead: 'Adventure, sport, learning and dance. One person plays, the others watch, and changing from one to the next takes seconds.',
    },
    more: 'See the experience',
    cricket:
      'The bowler runs up, the batter swings with both hands, and the crowd in the stadium answers every four and six. It is watched as much as it is played.',
    table: {
      heads: ['One round', 'Movement', 'Suited to'],
      rows: {
        skybound: [
          '60 seconds in party mode',
          'Step aside, jump, squat',
          'Play areas, malls, events',
          'Understood from a distance, and every party turn lasts the same',
        ],
        'wall-volley': [
          'Two minutes, three lives',
          'Step, reach, pass, squat, smash',
          'Play areas, schools, offices',
          'The speed adjusts to each player',
        ],
        cricket: [
          'Six balls, about a minute',
          'One swing with both hands',
          'Malls, events, offices',
          'Short turns, so many people get one',
        ],
        'brain-jump': [
          'Five questions, no clock',
          'Walk and raise a hand, or seated',
          'Schools, play areas, home',
          'Learning content for three age groups',
        ],
        'dance-twin': [
          'About 40 seconds',
          'Free dance',
          'Events, malls, home',
          'It answers people who only walk past',
        ],
        'dance-studio': [
          'No limit; clips of 15 to 60 seconds',
          'Free dance',
          'Events, home',
          'Free dance to music of your own; a clip on devices that support recording',
        ],
      },
      note: 'With a television each needs about 3 x 3 m of free floor; cricket with a light bat needs two metres clear on every side. Projection and LED need more and are planned for each site. The screen is in English and the voice in Tamil or English, as far as the device has one; Brain Jump shows both languages.',
    },
    show: {
      title: 'Several experiences in one day, changed by themselves',
      text: 'Exhibition mode shows the experiences you choose in turn and demonstrates them while nobody plays. Dance Twin Studio stays outside this mode, so that visitors are not filmed.',
      go: 'How exhibition mode works',
    },
    demos: {
      title: 'Live demonstrations',
      lead: 'They run in your browser, on a computer or a phone. Your camera picture stays on your device.',
      needs: {
        dance: 'With your camera',
        gestures: 'With your camera or arrow keys',
        challenge: 'With your camera or by tapping',
        class: 'With your camera or by tapping',
        room: 'With a photo of yours',
        planner: 'No camera',
        'party-page': 'No camera',
      },
    },
    end: {
      title: 'Play all six before you choose',
      lead: 'Tell us about your place and the people who come there.',
    },
  },
  ta: {
    hero: {
      title: 'ஒரே திரைக்கும் ஒரே இடத்திற்கும் ஆறு அனுபவங்கள்',
      lead: 'சாகசம், விளையாட்டு, கற்றல், நடனம். ஒருவர் விளையாட, மற்றவர்கள் பார்க்கலாம்; ஒன்றிலிருந்து மற்றொன்றுக்கு மாறச் சில விநாடிகள் போதும்.',
    },
    more: 'அனுபவத்தைப் பார்க்க',
    cricket:
      'பந்து வீச்சாளர் ஓடி வருகிறார், ஆடுபவர் இரு கைகளையும் வீசுகிறார், ஒவ்வொரு நான்குக்கும் ஆறுக்கும் அரங்கின் கூட்டம் ஆரவாரிக்கிறது. விளையாடுபவர்களைப் போலவே பார்ப்பவர்களுக்கும் இது ஒரு நிகழ்ச்சி.',
    table: {
      heads: ['ஒரு சுற்று', 'அசைவு', 'பொருத்தமான இடங்கள்'],
      rows: {
        skybound: [
          'பார்ட்டி முறையில் 60 விநாடிகள்',
          'நகர்தல், குதித்தல், குனிதல்',
          'விளையாட்டு மையங்கள், வணிக வளாகங்கள், நிகழ்ச்சிகள்',
          'தொலைவிலிருந்தே புரியும்; பார்ட்டி முறையில் எல்லோருக்கும் ஒரே அளவு நேரம்',
        ],
        'wall-volley': [
          'இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள்',
          'நகர்தல், எட்டுதல், தட்டுதல், குனிதல், ஓங்கி அடித்தல்',
          'விளையாட்டு மையங்கள், பள்ளிகள், அலுவலகங்கள்',
          'வேகம் ஒவ்வொருவருக்கும் ஏற்ப மாறும்',
        ],
        cricket: [
          'ஆறு பந்துகள், சுமார் ஒரு நிமிடம்',
          'இரு கைகளாலும் ஒரு வீச்சு',
          'வணிக வளாகங்கள், நிகழ்ச்சிகள், அலுவலகங்கள்',
          'குறுகிய முறைகள்; பலருக்கும் வாய்ப்புக் கிடைக்கும்',
        ],
        'brain-jump': [
          'ஐந்து கேள்விகள், நேர வரம்பு இல்லை',
          'நடந்து கையை உயர்த்துதல், அல்லது அமர்ந்தபடி',
          'பள்ளிகள், விளையாட்டு மையங்கள், வீடு',
          'மூன்று வயதுப் பிரிவுகளுக்கான கற்றல் உள்ளடக்கம்',
        ],
        'dance-twin': [
          'சுமார் 40 விநாடிகள்',
          'சுதந்திர நடனம்',
          'நிகழ்ச்சிகள், வணிக வளாகங்கள், வீடு',
          'கடந்து செல்பவர்களுக்கும் அது பதிலளிக்கும்',
        ],
        'dance-studio': [
          'வரம்பு இல்லை; காணொளி 15 முதல் 60 விநாடிகள்',
          'சுதந்திர நடனம்',
          'நிகழ்ச்சிகள், வீடு',
          'சொந்த இசைக்குச் சுதந்திர நடனம்; பதிவு வசதி உள்ள சாதனங்களில் காணொளி',
        ],
      },
      note: 'டிவி அமைப்பில் ஒவ்வொன்றுக்கும் சுமார் 3 x 3 மீ காலி இடம் தேவை; லேசான மட்டையுடன் கிரிக்கெட் என்றால் எல்லாப் பக்கமும் இரண்டு மீட்டர். புரொஜெக்டர், LED அமைப்புகளுக்கு அதிக இடம் தேவை; அவை ஒவ்வோர் இடத்திற்கும் தனியாகத் திட்டமிடப்படும். திரை ஆங்கிலத்தில்; குரல் சாதனத்தில் உள்ளபடி தமிழிலோ ஆங்கிலத்திலோ; Brain Jump இரு மொழிகளிலும் காட்டும்.',
    },
    show: {
      title: 'ஒரே நாளில் பல அனுபவங்கள்; தானாகவே மாறும்',
      text: 'நீங்கள் தேர்ந்தெடுக்கும் அனுபவங்களைக் கண்காட்சி முறை மாறி மாறிக் காட்டும்; யாரும் விளையாடாதபோது அவை தானே இயங்கிக் காட்டும். வருபவர்கள் பதிவு செய்யப்படாதிருக்க, Dance Twin Studio இந்த முறையில் இடம்பெறாது.',
      go: 'கண்காட்சி முறை எப்படி இயங்குகிறது',
    },
    demos: {
      title: 'நேரடி டெமோக்கள்',
      lead: 'கணினியிலோ ஃபோனிலோ, உங்கள் உலாவியிலேயே இயங்கும். கேமராப் படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
      needs: {
        dance: 'உங்கள் கேமராவுடன்',
        gestures: 'கேமராவுடன், அல்லது அம்புக்குறி விசைகளால்',
        challenge: 'கேமராவுடன், அல்லது தொட்டு',
        class: 'கேமராவுடன், அல்லது தொட்டு',
        room: 'உங்கள் புகைப்படத்துடன்',
        planner: 'கேமரா தேவையில்லை',
        'party-page': 'கேமரா தேவையில்லை',
      },
    },
    end: {
      title: 'தேர்ந்தெடுக்கும் முன் ஆறையும் விளையாடிப் பாருங்கள்',
      lead: 'உங்கள் இடத்தையும் அங்கே வருபவர்களையும் பற்றிச் சொல்லுங்கள்.',
    },
  },
};
