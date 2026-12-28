import type { ExperienceId } from '../../experiences';
import type { Local } from '../../i18n';
import type { PageFrame } from '../solution';

interface PlayAreasText extends PageFrame {
  /** An hour on one station as a strip of turns, for three kinds of days. */
  readonly hour: {
    readonly title: string;
    readonly text: string;
    readonly choose: string;
    readonly days: readonly { readonly name: string; readonly turns: number }[];
    readonly turns: string;
    readonly note: string;
    readonly go: string;
  };
  readonly games: {
    readonly title: string;
    readonly of: readonly { readonly id: ExperienceId; readonly text: string }[];
  };
  /** A birthday of ninety minutes: from minute, name, what happens. */
  readonly party: {
    readonly title: string;
    readonly text: string;
    readonly end: number;
    readonly minutes: string;
    readonly parts: readonly (readonly [number, string, string])[];
    readonly note: string;
    readonly go: string;
  };
  readonly corner: {
    readonly title: string;
    readonly text: string;
    readonly alt: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  readonly keep: { readonly title: string; readonly list: readonly (readonly [string, string])[] };
}

export const playAreas: Local<PlayAreasText> = {
  en: {
    hero: {
      title: 'A paid attraction on nine square metres',
      lead: 'Adventure, volleyball and cricket on one screen. You sell it by the round, by the hour or as part of a birthday.',
      alt: 'An indoor play area with motion gaming stations side by side',
      facts: [
        ['Pay per play', 'at your own price, paid at your counter'],
        ['2 to 3 minutes', 'for a turn with the change of players'],
        ['1 attendant', 'beside it whenever it is open'],
        ['6 experiences', 'changed with the remote control'],
      ],
    },
    hour: {
      title: 'What an hour on one station can hold',
      text: 'Each bar is one paid turn. The station earns with the bars, not with the hours it is switched on.',
      choose: 'Kind of day',
      days: [
        { name: 'Quiet weekday', turns: 6 },
        { name: 'Ordinary evening', turns: 14 },
        { name: 'Full Saturday', turns: 24 },
      ],
      turns: 'turns in this hour',
      note: 'Illustrative assumptions, not measured figures. An hour without any gap holds 20 to 30 turns.',
      go: 'Calculate with your own prices',
    },
    games: {
      title: 'Three that sell in short turns',
      of: [
        {
          id: 'skybound',
          text: 'The main attraction. Jumps, squats and side steps on a course that shows one obstacle at a time.',
        },
        { id: 'cricket', text: 'Six balls in about a minute. Made for a weekend contest.' },
        {
          id: 'wall-volley',
          text: 'Two minutes, three lives and a score to beat, also for the parents who came along.',
        },
      ],
    },
    party: {
      title: 'A birthday package, planned to the minute',
      text: 'The name of the party stands on the screen, the games are chosen beforehand, and the group has the station to itself.',
      end: 90,
      minutes: 'min',
      parts: [
        [0, 'Welcome', 'Name on the screen, floor line explained'],
        [10, 'Adventure', 'One easy run for everybody'],
        [35, 'Cake', 'The screen shows the best runs'],
        [55, 'Dance', 'No rules, for those who do not like contests'],
        [70, 'Final', 'Six balls each, the best score wins'],
      ],
      note: 'An example for eight to ten children.',
      go: 'Plan your own running order',
    },
    corner: {
      title: 'One corner, one socket, one person',
      text: 'We propose the {brand} Station. Nothing passes from guest to guest: no glasses, no vests, no controllers.',
      alt: 'Floor plan of three by three metres: the screen, the camera beneath it and the player',
      rows: [
        ['Display', 'TV of 43 to 65 inches, on the wall or on a weighted stand'],
        ['Camera', 'An Android phone in a fixed holder, and a charged spare'],
        ['Floor', 'About 3 x 3 metres, level and slip-resistant. The queue waits behind the line'],
        ['Light', 'Even, from the front; no coloured spotlights on the player'],
      ],
    },
    keep: {
      title: 'It works for you between the guests',
      list: [
        ['Invites the next one', 'With nobody in front, the station shows its games in turn.'],
        [
          'Keeps a daily contest going',
          'The five best scores of the day stand on the screen, without names.',
        ],
        [
          'Tells you how the day was',
          'Groups, rounds and minutes played, to compare with the till.',
        ],
      ],
    },
    offers: {
      title: 'Four ways to add it to your centre',
      rows: [
        ['Trial weekend', 'One station and an introduction for your staff, for two or three days.'],
        ['Commercial licence', 'The software for paid use on an agreed number of stations.'],
        ['Complete station', 'Display, camera, stand and set-up, together with the licence.'],
        ['Birthday add-on', 'A choice of games and a running order for the host, on your station.'],
      ],
    },
    faq: {
      title: 'What operators ask',
      list: [
        {
          q: 'What will a station earn?',
          a: 'That depends on your visitors, your price and your opening hours, so we publish no earnings figures. Work it out in the revenue calculator, then check your numbers in a trial weekend.',
        },
        {
          q: 'From what age can children play?',
          a: 'Brain Jump has questions for children from three years. The running and ball games ask for quick steps and squats. An adult stays with young children, and you may set a minimum age or height.',
        },
        {
          q: 'Will our insurance cover it?',
          a: 'Please ask your insurer before opening. We can give you a written description of the installation and its safety rules.',
        },
      ],
    },
    form: {
      title: 'Request a venue demonstration',
      lead: 'Tell us about your floor and the attractions you have.',
    },
  },
  ta: {
    hero: {
      title: 'ஒன்பது சதுர மீட்டரில் ஒரு புதிய கட்டணப் பொழுதுபோக்கு',
      lead: 'சாகசம், வாலிபால், கிரிக்கெட்: எல்லாம் ஒரே திரையில். ஒரு சுற்றுக்கு, ஒரு மணி நேரத்திற்கு, அல்லது பிறந்தநாள் தொகுப்பின் பகுதியாக வழங்கலாம்.',
      alt: 'அருகருகே அசைவு விளையாட்டு நிலையங்கள் உள்ள உள்ளரங்க விளையாட்டு மையம்',
      facts: [
        ['சுற்றுக்குக் கட்டணம்', 'உங்கள் விலையில், உங்கள் கவுண்டரில்'],
        ['2 முதல் 3 நிமிடங்கள்', 'ஆள் மாறும் நேரத்தையும் சேர்த்து ஒருவருக்கு'],
        ['ஒரு பணியாளர்', 'திறந்திருக்கும் நேரம் முழுவதும் அருகில்'],
        ['6 அனுபவங்கள்', 'ரிமோட் மூலம் மாற்றலாம்'],
      ],
    },
    hour: {
      title: 'ஒரு நிலையத்தில் ஒரு மணி நேரம்',
      text: 'ஒவ்வொரு கோடும் கட்டணம் பெற்ற ஒரு வாய்ப்பு. நிலையம் இயங்கும் நேரத்தால் அல்ல, இந்தக் கோடுகளால்தான் வருவாய் கிடைக்கிறது.',
      choose: 'எப்படிப்பட்ட நாள்',
      days: [
        { name: 'கூட்டமில்லாத வார நாள்', turns: 6 },
        { name: 'வழக்கமான மாலை', turns: 14 },
        { name: 'நிறைந்த சனிக்கிழமை', turns: 24 },
      ],
      turns: 'வாய்ப்புகள், இந்த ஒரு மணி நேரத்தில்',
      note: 'விளக்கத்திற்கான அனுமானங்கள்; அளவிடப்பட்ட எண்கள் அல்ல. இடைவெளியே இல்லாத ஒரு மணி நேரத்தில் 20 முதல் 30 பேர் விளையாடலாம்.',
      go: 'உங்கள் விலையில் கணக்கிட',
    },
    games: {
      title: 'குறுகிய சுற்றுகளில் மூன்று அனுபவங்கள்',
      of: [
        {
          id: 'skybound',
          text: 'முதன்மை அனுபவம். ஒரு நேரத்தில் ஒரே தடை வரும் பாதையில் குதித்து, குனிந்து, நகர்ந்து ஓடுதல்.',
        },
        { id: 'cricket', text: 'சுமார் ஒரு நிமிடத்தில் ஆறு பந்துகள். வார இறுதிப் போட்டிக்குப் பொருத்தம்.' },
        {
          id: 'wall-volley',
          text: 'இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள், முறியடிக்க ஒரு சாதனைப் புள்ளி; உடன் வந்த பெற்றோருக்கும்.',
        },
      ],
    },
    party: {
      title: 'நிமிடக் கணக்கில் திட்டமிட்ட பிறந்தநாள் தொகுப்பு',
      text: 'திரையில் விழாவின் பெயர், முன்பே தேர்ந்தெடுத்த விளையாட்டுகள்; அந்த நேரம் முழுவதும் நிலையம் அந்தக் குழுவுக்கு மட்டுமே.',
      end: 90,
      minutes: 'நிமி.',
      parts: [
        [0, 'வரவேற்பு', 'திரையில் பெயர், தரைக் கோடு பற்றிய விளக்கம்'],
        [10, 'சாகசம்', 'எல்லோருக்கும் ஓர் எளிய ஓட்டம்'],
        [35, 'கேக்', 'சிறந்த ஓட்டங்கள் திரையில்'],
        [55, 'நடனம்', 'விதிகள் இல்லை; போட்டியை விரும்பாதவர்களுக்கும்'],
        [70, 'இறுதிச் சுற்று', 'ஒவ்வொருவருக்கும் ஆறு பந்துகள்; அதிகப் புள்ளிக்கு வெற்றி'],
      ],
      note: 'எட்டு முதல் பத்துக் குழந்தைகளுக்கான ஓர் எடுத்துக்காட்டு.',
      go: 'உங்கள் வரிசையைத் திட்டமிட',
    },
    corner: {
      title: 'ஒரு மூலை, ஒரு மின் இணைப்பு, ஒரு பணியாளர்',
      text: '{brand} Station அமைப்பை முன்மொழிகிறோம். கண்ணாடி, உடை, கன்ட்ரோலர் என எதுவும் கைமாறுவதில்லை.',
      alt: 'மூன்றுக்கு மூன்று மீட்டர் தள வரைபடம்: திரை, அதன் கீழ் கேமரா, விளையாடுபவர்',
      rows: [
        ['திரை', '43 முதல் 65 அங்குல டிவி; சுவரில் அல்லது எடை கொண்ட தாங்கியில்'],
        ['கேமரா', 'நிலையான பிடிப்பில் ஓர் Android ஃபோன்; சார்ஜ் செய்த இன்னொன்று மாற்றாக'],
        ['தரை', 'சமமான, வழுக்காத சுமார் 3 x 3 மீட்டர். வரிசை கோட்டிற்குப் பின்னால்'],
        ['வெளிச்சம்', 'முன்பக்கமிருந்து சீராக; வண்ண விளக்குகள் வேண்டாம்'],
      ],
    },
    keep: {
      title: 'விளையாடுபவர் இல்லாதபோதும் அது வேலை செய்கிறது',
      list: [
        ['அடுத்தவரை அழைக்கிறது', 'முன்னால் யாரும் இல்லாதபோது விளையாட்டுகளை ஒவ்வொன்றாகக் காட்டுகிறது.'],
        ['தினசரிப் போட்டியை நடத்துகிறது', 'அன்றைய ஐந்து சிறந்த புள்ளிகள், பெயர்கள் இல்லாமல், திரையில்.'],
        [
          'நாள் எப்படி இருந்தது என்று சொல்கிறது',
          'விளையாடிய குழுக்கள், சுற்றுகள், நிமிடங்கள்; வசூலுடன் ஒப்பிடலாம்.',
        ],
      ],
    },
    offers: {
      title: 'உங்கள் மையத்தில் சேர்க்க நான்கு வழிகள்',
      rows: [
        ['சோதனை வார இறுதி', 'இரண்டு மூன்று நாட்களுக்கு ஒரு நிலையம்; பணியாளர்களுக்கான அறிமுகம்.'],
        ['வணிக உரிமம்', 'ஒப்புக்கொண்ட எண்ணிக்கையிலான நிலையங்களில் கட்டணப் பயன்பாட்டிற்கான மென்பொருள்.'],
        ['முழுமையான நிலையம்', 'திரை, கேமரா, தாங்கி, அமைத்தல்; உரிமத்துடன்.'],
        ['பிறந்தநாள் சேர்க்கை', 'உங்கள் நிலையத்திலேயே, விளையாட்டுகளின் தேர்வும் நடத்துபவருக்கான வரிசையும்.'],
      ],
    },
    faq: {
      title: 'மையங்கள் கேட்பவை',
      list: [
        {
          q: 'ஒரு நிலையம் எவ்வளவு சம்பாதிக்கும்?',
          a: 'அது உங்களிடம் வருபவர்கள், உங்கள் கட்டணம், திறந்திருக்கும் நேரம் ஆகியவற்றைப் பொறுத்தது; எனவே வருமானத் தொகைகளை நாங்கள் வெளியிடுவதில்லை. வருவாய்க் கணிப்பானில் கணக்கிட்டு, ஒரு சோதனை வார இறுதியில் உங்கள் எண்களைச் சரிபாருங்கள்.',
        },
        {
          q: 'எந்த வயதிலிருந்து குழந்தைகள் விளையாடலாம்?',
          a: 'Brain Jump-இல் மூன்று வயது முதல் கேள்விகள் உள்ளன. ஓட்டத்திற்கும் பந்து விளையாட்டுகளுக்கும் விரைவான அசைவுகள் தேவை. சிறு குழந்தைகளுடன் பெரியவர் ஒருவர் இருக்க வேண்டும்; குறைந்தபட்ச வயதையோ உயரத்தையோ நீங்கள் நிர்ணயிக்கலாம்.',
        },
        {
          q: 'எங்கள் காப்பீடு இதற்குப் பொருந்துமா?',
          a: 'திறப்பதற்கு முன் காப்பீட்டு நிறுவனத்திடம் கேளுங்கள். அமைப்பையும் பாதுகாப்பு விதிகளையும் எழுத்து வடிவில் நாங்கள் தர முடியும்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் மையத்தில் டெமோ கேளுங்கள்',
      lead: 'உங்கள் தளம், இப்போதுள்ள பொழுதுபோக்குகள் பற்றிச் சொல்லுங்கள்.',
    },
  },
};
