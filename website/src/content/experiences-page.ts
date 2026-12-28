/** The overview of all experiences: what each is chosen for, the comparison, the demonstrations. */
import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';
import type { DemoId } from '../nav';

interface PageText {
  readonly hero: { readonly title: string; readonly lead: string };
  readonly how: string;
  readonly places: string;
  readonly choose: string;
  readonly more: string;
  /** What speaks for this one. */
  readonly when: Readonly<Record<ExperienceId, string>>;
  readonly table: {
    readonly title: string;
    readonly lead: string;
    /** Experience, round, movement, floor, suits, languages. */
    readonly heads: readonly [string, string, string, string, string, string];
    readonly rows: Readonly<
      Record<ExperienceId, readonly [string, string, string, string, string]>
    >;
    readonly note: string;
  };
  readonly show: {
    readonly title: string;
    readonly text: readonly string[];
    readonly points: readonly { readonly name: string; readonly text: string }[];
    readonly go: string;
  };
  readonly demos: {
    readonly title: string;
    readonly lead: string;
    readonly note: string;
    readonly needs: Readonly<Record<DemoId, string>>;
  };
  readonly end: { readonly title: string; readonly lead: string };
}
const voice = 'Screen in English; voice in Tamil or English';
const kural = 'திரை ஆங்கிலத்தில்; குரல் தமிழ் அல்லது ஆங்கிலம்';

export const experiencesPage: Local<PageText> = {
  en: {
    hero: {
      title: 'Six experiences for one screen and one floor',
      lead: 'Adventure, sport, learning and dance share the same camera, display and playing area. One person plays, the others watch, and changing from one to the next takes seconds.',
    },
    how: 'Played by',
    places: 'Suited to',
    choose: 'Reason to choose it',
    more: 'See the experience',
    when: {
      skybound: 'It is understood from a distance, and in party mode every turn lasts the same.',
      'wall-volley':
        'The speed adjusts to each player, so beginners and regulars share one station.',
      cricket: 'Six balls are a complete turn, so many people get one.',
      'brain-jump': 'It has a lesson in it, which matters to schools and to parents.',
      'dance-twin': 'It answers people who only walk past, before anybody has explained it.',
      'dance-studio': 'Guests take a clip home. Plan a host beside the screen.',
    },
    table: {
      title: 'Side by side',
      lead: 'What an operator asks first: how long a turn takes, how people move and how much floor it needs.',
      heads: ['Experience', 'One round', 'Movement', 'Free floor', 'Suited to', 'Languages'],
      rows: {
        skybound: [
          '60 seconds in party mode',
          'Step aside, jump, squat',
          '3 x 3 m',
          'Play areas, malls, events',
          voice,
        ],
        'wall-volley': [
          'Two minutes, three lives',
          'Step, reach, pass, squat, smash',
          '3 x 3 m',
          'Play areas, schools, offices',
          voice,
        ],
        cricket: [
          'Six balls, about a minute',
          'One swing with both hands',
          '3 x 3 m; with a light bat, two metres clear on every side',
          'Malls, events, offices',
          voice,
        ],
        'brain-jump': [
          'Five questions, no clock',
          'Walk and raise a hand, or seated',
          '3 x 3 m, with an adjustable step',
          'Schools, play areas, home',
          'Tamil and English, on the screen and spoken',
        ],
        'dance-twin': ['About 40 seconds', 'Free dance', '3 x 3 m', 'Events, malls, home', voice],
        'dance-studio': [
          'No limit; clips of 15, 30 or 60 seconds',
          'Free dance',
          '3 x 3 m',
          'Events, home',
          voice,
        ],
      },
      note: 'The floor is measured for a television with the camera about 2.5 metres from the player. Projection and LED configurations need more, and are planned for each site. Tamil is spoken where the device has a Tamil voice.',
    },
    show: {
      title: 'Several experiences in one day, without anybody changing them',
      text: [
        'Exhibition mode takes the experiences you choose and shows them in turn. While nobody plays, the screen demonstrates the current one by itself. A raised hand starts a round.',
        'Dance Twin Studio stays outside this mode, so that visitors are not filmed.',
      ],
      points: [
        {
          name: 'Time for each group',
          text: 'From two to ten minutes, or without a limit. A round is never cut off.',
        },
        {
          name: 'Your event on the screen',
          text: 'Its name and logo, and the best scores of the day without names.',
        },
        {
          name: 'Figures at the end of the day',
          text: 'Groups, rounds and minutes for each experience, counted on the device.',
        },
      ],
      go: 'How exhibition mode works',
    },
    demos: {
      title: 'Live demonstrations',
      lead: 'They run in your browser, on a computer or a phone. Nothing has to be installed.',
      note: 'Where a camera is used, the browser asks for your permission first. The picture is read on your device; it is not stored and not sent.',
      needs: {
        dance: 'Uses your camera',
        gestures: 'Uses your camera; arrow keys work too',
        challenge: 'With your camera or by tapping',
        class: 'With your camera or by tapping',
        room: 'No live camera; a photo you choose stays on your device',
        planner: 'No camera',
        'party-page': 'No camera',
      },
    },
    end: {
      title: 'Play all six before you choose',
      lead: 'Tell us about your place and the people who come there. We bring the experiences that fit and let you play.',
    },
  },
  ta: {
    hero: {
      title: 'ஒரே திரைக்கும் ஒரே இடத்திற்கும் ஆறு அனுபவங்கள்',
      lead: 'சாகசம், விளையாட்டு, கற்றல், நடனம் அனைத்தும் அதே கேமராவையும் திரையையும் ஆடுகளத்தையும் பயன்படுத்துகின்றன. ஒருவர் விளையாட, மற்றவர்கள் பார்க்கலாம்; ஒன்றிலிருந்து மற்றொன்றுக்கு மாறச் சில விநாடிகள் போதும்.',
    },
    how: 'விளையாடும் முறை',
    places: 'பொருத்தமான இடங்கள்',
    choose: 'தேர்ந்தெடுக்கக் காரணம்',
    more: 'அனுபவத்தைப் பார்க்க',
    when: {
      skybound: 'தொலைவிலிருந்தே புரியும்; பார்ட்டி முறையில் எல்லோருக்கும் ஒரே அளவு நேரம்.',
      'wall-volley': 'வேகம் ஒவ்வொருவருக்கும் ஏற்ப மாறும்; புதியவர்களும் பழகியவர்களும் ஒரே நிலையத்தில் ஆடலாம்.',
      cricket: 'ஆறு பந்துகளே ஒரு முழு ஆட்டம்; அதனால் பலருக்கும் வாய்ப்புக் கிடைக்கும்.',
      'brain-jump': 'இதில் ஒரு பாடம் இருக்கிறது; பள்ளிகளுக்கும் பெற்றோருக்கும் அது முக்கியம்.',
      'dance-twin': 'யாரும் விளக்கும் முன்பே, கடந்து செல்பவர்களுக்கும் அது பதிலளிக்கும்.',
      'dance-studio':
        'விருந்தினர்கள் ஒரு காணொளியை எடுத்துச் செல்லலாம். திரையருகே உதவ ஒருவரைத் திட்டமிடுங்கள்.',
    },
    table: {
      title: 'ஒரே பார்வையில் ஒப்பீடு',
      lead: 'இயக்குநர் முதலில் கேட்பவை: ஒரு முறைக்கு எவ்வளவு நேரம், எப்படி அசைய வேண்டும், எவ்வளவு இடம் தேவை.',
      heads: ['அனுபவம்', 'ஒரு சுற்று', 'அசைவு', 'காலி இடம்', 'பொருத்தமான இடங்கள்', 'மொழிகள்'],
      rows: {
        skybound: [
          'பார்ட்டி முறையில் 60 விநாடிகள்',
          'நகர்தல், குதித்தல், குனிதல்',
          '3 x 3 மீ',
          'விளையாட்டு மையங்கள், வணிக வளாகங்கள், நிகழ்ச்சிகள்',
          kural,
        ],
        'wall-volley': [
          'இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள்',
          'நகர்தல், எட்டுதல், தட்டுதல், குனிதல், ஓங்கி அடித்தல்',
          '3 x 3 மீ',
          'விளையாட்டு மையங்கள், பள்ளிகள், அலுவலகங்கள்',
          kural,
        ],
        cricket: [
          'ஆறு பந்துகள், சுமார் ஒரு நிமிடம்',
          'இரு கைகளாலும் ஒரு வீச்சு',
          '3 x 3 மீ; லேசான மட்டையுடன் என்றால் எல்லாப் பக்கமும் இரண்டு மீட்டர் காலி இடம்',
          'வணிக வளாகங்கள், நிகழ்ச்சிகள், அலுவலகங்கள்',
          kural,
        ],
        'brain-jump': [
          'ஐந்து கேள்விகள், நேர வரம்பு இல்லை',
          'நடந்து கையை உயர்த்துதல், அல்லது அமர்ந்தபடி',
          '3 x 3 மீ; அடியின் அளவை மாற்றலாம்',
          'பள்ளிகள், விளையாட்டு மையங்கள், வீடு',
          'தமிழும் ஆங்கிலமும்; திரையிலும் குரலிலும்',
        ],
        'dance-twin': [
          'சுமார் 40 விநாடிகள்',
          'சுதந்திர நடனம்',
          '3 x 3 மீ',
          'நிகழ்ச்சிகள், வணிக வளாகங்கள், வீடு',
          kural,
        ],
        'dance-studio': [
          'வரம்பு இல்லை; காணொளி 15, 30 அல்லது 60 விநாடிகள்',
          'சுதந்திர நடனம்',
          '3 x 3 மீ',
          'நிகழ்ச்சிகள், வீடு',
          kural,
        ],
      },
      note: 'இந்த இட அளவு டிவி அமைப்பிற்கானது; கேமரா விளையாடுபவரிடமிருந்து சுமார் 2.5 மீட்டர் தொலைவில். புரொஜெக்டர், LED அமைப்புகளுக்கு அதிக இடம் தேவை; அவை ஒவ்வோர் இடத்திற்கும் தனியாகத் திட்டமிடப்படும். சாதனத்தில் தமிழ்க் குரல் வசதி இருந்தால் தமிழ் பேசப்படும்.',
    },
    show: {
      title: 'ஒரே நாளில் பல அனுபவங்கள்; மாற்ற யாரும் தேவையில்லை',
      text: [
        'நீங்கள் தேர்ந்தெடுக்கும் அனுபவங்களைக் கண்காட்சி முறை மாறி மாறிக் காட்டும். யாரும் விளையாடாதபோது, அப்போதைய அனுபவம் தானே இயங்கிக் காட்டும். கையை உயர்த்தினால் சுற்று தொடங்கும்.',
        'வருபவர்கள் பதிவு செய்யப்படாதிருக்க, Dance Twin Studio இந்த முறையில் இடம்பெறாது.',
      ],
      points: [
        {
          name: 'ஒவ்வொரு குழுவுக்கும் நேரம்',
          text: 'இரண்டு முதல் பத்து நிமிடங்கள், அல்லது வரம்பில்லாமல். சுற்று ஒருபோதும் நடுவில் நிறுத்தப்படாது.',
        },
        {
          name: 'திரையில் உங்கள் நிகழ்ச்சி',
          text: 'நிகழ்ச்சியின் பெயரும் சின்னமும்; பெயர்கள் இல்லாமல் அன்றைய சிறந்த புள்ளிகள்.',
        },
        {
          name: 'நாள் முடிவில் எண்ணிக்கை',
          text: 'ஒவ்வோர் அனுபவத்திற்கும் குழுக்கள், சுற்றுகள், நிமிடங்கள்; சாதனத்திலேயே கணக்கிடப்படும்.',
        },
      ],
      go: 'கண்காட்சி முறை எப்படி இயங்குகிறது',
    },
    demos: {
      title: 'நேரடி டெமோக்கள்',
      lead: 'கணினியிலோ ஃபோனிலோ, உங்கள் உலாவியிலேயே இயங்கும். எதையும் நிறுவத் தேவையில்லை.',
      note: 'கேமரா தேவைப்படும் இடங்களில் உலாவி முதலில் உங்கள் அனுமதியைக் கேட்கும். படம் உங்கள் சாதனத்திலேயே கணிக்கப்படுகிறது; சேமிக்கப்படுவதில்லை, அனுப்பப்படுவதில்லை.',
      needs: {
        dance: 'உங்கள் கேமராவுடன்',
        gestures: 'உங்கள் கேமராவுடன்; அம்புக்குறி விசைகளும் இயங்கும்',
        challenge: 'கேமராவுடன், அல்லது தொட்டு',
        class: 'கேமராவுடன், அல்லது தொட்டு',
        room: 'நேரடிக் கேமரா இல்லை; நீங்கள் தரும் படம் உங்கள் சாதனத்திலேயே இருக்கும்',
        planner: 'கேமரா தேவையில்லை',
        'party-page': 'கேமரா தேவையில்லை',
      },
    },
    end: {
      title: 'தேர்ந்தெடுக்கும் முன் ஆறையும் விளையாடிப் பாருங்கள்',
      lead: 'உங்கள் இடத்தையும் அங்கே வருபவர்களையும் பற்றிச் சொல்லுங்கள். பொருத்தமான அனுபவங்களைக் கொண்டு வந்து உங்களை விளையாடச் செய்கிறோம்.',
    },
  },
};
