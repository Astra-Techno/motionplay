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
        ['{Games} games', 'changed with the remote control'],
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
      title: 'Three games with short turns',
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
    needs: {
      title: 'What a play area or gaming zone has to solve',
      list: [
        [
          'Regular guests know every machine',
          'One station holds {games} games. You change what is on without buying the next machine.',
        ],
        [
          'Brothers, sisters and parents want different things',
          'Running for the quick ones, cricket for the grown-ups, dance and painting for those who do not like points.',
        ],
        [
          'Repairs close an attraction for weeks',
          'The parts are a TV, a phone and a stand. An electronics shop in your town can replace each of them.',
        ],
        [
          'Nobody knows beforehand whether it pays',
          'Begin with one station for a few days and count the paid rounds before you buy.',
        ],
      ],
    },
    also: [
      {
        id: 'dance-twin',
        text: 'Forty seconds of dancing with a character that copies every move. No points to lose.',
      },
      {
        id: 'brain-jump',
        text: 'Learning rounds for ages three to ten, in Tamil and English.',
      },
      {
        id: 'paint-your-world',
        text: 'Painting with both hands, without a score. New, and so far tried only on computers.',
      },
      {
        id: 'ring-rivals',
        text: 'Boxing against four robots, in rounds of 45 seconds. New, and not yet tried with a camera on real devices.',
      },
      {
        id: 'motion-warriors',
        text: 'A cartoon fighting match against the computer. As new as Ring Rivals, and not yet tried on real devices either.',
      },
    ],
    run: {
      title: 'From setting up to closing time',
      steps: [
        [
          'Installation',
          'Fix the TV and the phone holder, mark the floor, install the app on both devices. In exhibition mode you choose once which games run and how many minutes a group gets.',
        ],
        [
          'Opening',
          'Dry the floor, check the light, play one round yourself. The phone stays on its charger.',
        ],
        [
          'During the day',
          'The attendant takes the money, calls the next player and keeps the floor clear. A phone that gets too warm is swapped for the spare.',
        ],
        [
          'Closing',
          'Note the rounds and minutes that the app has counted, charge both phones, switch off.',
        ],
      ],
      limits: [
        'One player at a time on each station.',
        'Payment stays at your counter. The app has no coin box, no card reader and no booking.',
        'We have tried the TV with a phone as the camera ourselves, but it has not yet run in public for many days in a row.',
        'In dim or coloured light quick moves are missed.',
        'The app is a preview. Charging for rounds needs our written agreement first.',
      ],
    },
    related: [
      ['/business/operator/', 'Run a paid station', 'Duties, staff, trial period and licence'],
      ['/business/', 'Six business models compared', 'If you are still choosing one'],
      ['/safety/', 'Safety guidelines', 'With a daily checklist for your staff'],
      ['/solutions/events/', 'Motion games for events', 'The same set, taken to a party'],
      [
        '/faq/#business',
        'Questions about the business',
        'Turns in an hour, licence, where to see it',
      ],
    ],
    guides: [
      {
        to: '/guides/start-a-motion-gaming-business/',
        title: 'Start a motion gaming business',
        line: 'Place, costs, permits and a trial before you buy',
      },
      {
        to: '/guides/motion-gaming-for-events/',
        title: 'Motion games at an event',
        line: 'Turns in an hour, space, power, queue and staff',
      },
      {
        to: '/guides/motion-gaming-privacy-and-safety/',
        title: 'Camera games and children',
        line: 'Ten questions to ask before they play',
      },
    ],
    faq: {
      title: 'What operators ask',
      list: [
        {
          q: 'What will a station earn?',
          a: 'That depends on your visitors, your price and your opening hours, so we publish no earnings figures. Work it out in the revenue calculator, then check your numbers in a trial weekend.',
          link: { to: '/business/calculator/', text: 'Open the revenue calculator' },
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
        ['{games} விளையாட்டுகள்', 'ரிமோட் மூலம் மாற்றலாம்'],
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
    needs: {
      title: 'ஒரு கேமிங் ஸோன் அல்லது விளையாட்டு மையம் தீர்க்க வேண்டியவை',
      list: [
        [
          'அடிக்கடி வருபவர்களுக்கு எல்லா இயந்திரங்களும் பழகிவிட்டன',
          'ஒரே நிலையத்தில் {games} விளையாட்டுகள். அடுத்த இயந்திரத்தை வாங்காமலேயே விளையாட்டை மாற்றலாம்.',
        ],
        [
          'பிள்ளைகளுக்கும் பெற்றோருக்கும் விருப்பங்கள் வேறு',
          'வேகமானவர்களுக்கு ஓட்டம், பெரியவர்களுக்குக் கிரிக்கெட், புள்ளிகளை விரும்பாதவர்களுக்கு நடனமும் ஓவியமும்.',
        ],
        [
          'பழுதானால் வாரக்கணக்கில் மூட வேண்டியுள்ளது',
          'பாகங்கள்: ஒரு டிவி, ஒரு ஃபோன், ஒரு தாங்கி. எதையும் உங்கள் ஊர் மின்னணுக் கடையிலேயே மாற்றிக்கொள்ளலாம்.',
        ],
        [
          'லாபம் தருமா என்பது முன்கூட்டியே தெரியாது',
          'சில நாட்களுக்கு ஒரு நிலையத்துடன் தொடங்கி, வாங்கும் முன் கட்டணச் சுற்றுகளை எண்ணிப் பாருங்கள்.',
        ],
      ],
    },
    also: [
      {
        id: 'dance-twin',
        text: 'ஒவ்வோர் அசைவையும் பின்பற்றும் கதாபாத்திரத்துடன் நாற்பது விநாடி நடனம். இழக்கப் புள்ளிகள் இல்லை.',
      },
      {
        id: 'brain-jump',
        text: 'மூன்று முதல் பத்து வயது வரையிலான கற்றல் சுற்றுகள்; தமிழிலும் ஆங்கிலத்திலும்.',
      },
      {
        id: 'paint-your-world',
        text: 'இரு கைகளாலும் ஓவியம்; புள்ளிகள் இல்லை. புதியது; இதுவரை கணினிகளில் மட்டுமே சோதித்துள்ளோம்.',
      },
      {
        id: 'ring-rivals',
        text: 'நான்கு ரோபோக்களுடன் குத்துச்சண்டை; 45 விநாடிச் சுற்றுகள். புதியது; உண்மையான சாதனங்களில் கேமராவுடன் இன்னும் சோதிக்கவில்லை.',
      },
      {
        id: 'motion-warriors',
        text: 'கணினிக்கு எதிரான கார்ட்டூன் சண்டை விளையாட்டு. Ring Rivals போலவே புதியது; இதையும் உண்மையான சாதனங்களில் இன்னும் சோதிக்கவில்லை.',
      },
    ],
    run: {
      title: 'நிறுவுவது முதல் மாலை மூடுவது வரை',
      steps: [
        [
          'நிறுவுதல்',
          'டிவியையும் ஃபோன் பிடிப்பையும் பொருத்தி, தரையைக் குறித்து, இரு சாதனங்களிலும் செயலியை நிறுவுங்கள். எந்த விளையாட்டுகள், ஒரு குழுவுக்கு எத்தனை நிமிடங்கள் என்பதைக் கண்காட்சி முறையில் ஒருமுறை தேர்ந்தெடுத்தால் போதும்.',
        ],
        [
          'திறக்கும்போது',
          'தரையை உலர்த்தி, வெளிச்சத்தைப் பார்த்து, நீங்களே ஒரு சுற்று விளையாடுங்கள். ஃபோன் சார்ஜரிலேயே இருக்கட்டும்.',
        ],
        [
          'நாள் முழுவதும்',
          'பணியாளர் கட்டணம் பெற்று, அடுத்தவரை அழைத்து, தரையைக் காலியாக வைத்திருப்பார். ஃபோன் அதிகம் சூடானால் மாற்று ஃபோனை வைக்கலாம்.',
        ],
        [
          'மூடும்போது',
          'செயலி எண்ணிய சுற்றுகளையும் நிமிடங்களையும் குறித்துக்கொண்டு, இரண்டு ஃபோன்களையும் சார்ஜ் செய்து, அணைத்துவிடுங்கள்.',
        ],
      ],
      limits: [
        'ஒவ்வொரு நிலையத்திலும் ஒரு நேரத்தில் ஒருவர் மட்டுமே.',
        'கட்டணம் உங்கள் கவுண்டரில்தான். செயலியில் நாணயப் பெட்டியோ அட்டை வசதியோ முன்பதிவோ இல்லை.',
        'ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பை நாங்களே பயன்படுத்திப் பார்த்துள்ளோம்; ஆனால் பொது இடத்தில் பல நாட்கள் தொடர்ந்து இன்னும் இயக்கவில்லை.',
        'மங்கிய அல்லது வண்ண வெளிச்சத்தில் வேகமான அசைவுகள் தவறவிடப்படும்.',
        'செயலி ஒரு முன்னோட்டப் பதிப்பு. சுற்றுகளுக்குக் கட்டணம் வாங்க, எங்கள் எழுத்துப்பூர்வ சம்மதம் முதலில் தேவை.',
      ],
    },
    related: [
      ['/business/operator/', 'கட்டண நிலையம் நடத்த', 'பொறுப்புகள், பணியாளர், சோதனைக் காலம், உரிமம்'],
      ['/business/', 'ஆறு வணிக மாதிரிகளின் ஒப்பீடு', 'எது பொருந்தும் என்று இன்னும் யோசிப்பவர்களுக்கு'],
      ['/safety/', 'பாதுகாப்பு வழிகாட்டுதல்கள்', 'பணியாளர்களுக்கான தினசரிச் சரிபார்ப்புப் பட்டியலுடன்'],
      ['/solutions/events/', 'நிகழ்ச்சிகளுக்கான அசைவு விளையாட்டுகள்', 'அதே தொகுப்பு, விழா நடக்கும் இடத்தில்'],
      ['/faq/#business', 'தொழில் பற்றிய கேள்விகள்', 'ஒரு மணி நேரத்தில் எத்தனை பேர், உரிமம், எங்கே பார்ப்பது'],
    ],
    guides: [
      {
        to: '/guides/start-a-motion-gaming-business/',
        title: 'அசைவு விளையாட்டுத் தொழில் தொடங்க',
        line: 'இடம், செலவுகள், அனுமதிகள், வாங்கும் முன் ஒரு சோதனை',
      },
      {
        to: '/guides/motion-gaming-for-events/',
        title: 'நிகழ்ச்சியில் அசைவு விளையாட்டுகள்',
        line: 'மணிக்கு எத்தனை பேர், இடம், மின்சாரம், வரிசை, பணியாளர்கள்',
      },
      {
        to: '/guides/motion-gaming-privacy-and-safety/',
        title: 'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        line: 'விளையாடும் முன் கேட்க வேண்டிய பத்துக் கேள்விகள்',
      },
    ],
    faq: {
      title: 'மையங்கள் கேட்பவை',
      list: [
        {
          q: 'ஒரு நிலையம் எவ்வளவு சம்பாதிக்கும்?',
          a: 'அது உங்களிடம் வருபவர்கள், உங்கள் கட்டணம், திறந்திருக்கும் நேரம் ஆகியவற்றைப் பொறுத்தது; எனவே வருமானத் தொகைகளை நாங்கள் வெளியிடுவதில்லை. வருவாய்க் கணிப்பானில் கணக்கிட்டு, ஒரு சோதனை வார இறுதியில் உங்கள் எண்களைச் சரிபாருங்கள்.',
          link: { to: '/business/calculator/', text: 'வருவாய்க் கணிப்பானைத் திறக்க' },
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
