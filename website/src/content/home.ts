import type { CatalogueId, GroupId } from '../catalogue';
import type { Local } from '../i18n';
import type { PartnerId, SolutionId } from '../nav';

interface Named {
  readonly name: string;
  readonly text: string;
}
/** The five rows of a business model: equipment, customers, income, running it, partnership. */
type Row = readonly [string, string, string, string, string];
interface HomeText {
  readonly hero: {
    title: string;
    /** Three short sentences under the title. */
    shout: readonly [string, string, string];
    lead: string;
    get: string;
    demo: string;
    free: string;
    /** To the demonstration in the browser, further down. */
    first: string;
    alt: string;
  };
  /** The standard sentence about the platform, as search engines and assistants should find it. */
  readonly what: { title: string; answer: string; today: string };
  readonly steps: {
    title: string;
    list: readonly { name: string; text: string; alt: string }[];
    caption: string;
    go: string;
    camera: string;
  };
  readonly need: {
    title: string;
    lead: string;
    rows: readonly Named[];
    note: string;
    hardware: string;
    install: string;
  };
  /** Large words on coral: nothing small here. */
  readonly free: {
    title: string;
    text: string;
    tv: string;
    phone: string;
    get: string;
    version: string;
  };
  /** `{games}` is filled by `counted()`. */
  readonly games: {
    title: string;
    lead: string;
    /** Skybound, under the large film. */
    large: string;
    see: string;
    all: string;
    of: Readonly<Record<CatalogueId, string>>;
    note: string;
  };
  readonly action: {
    title: string;
    lead: string;
    alt: string;
    caption: string;
    /** Of the picture `live`, once it is there. */
    picture: string;
    live: string;
    liveText: string;
    all: string;
  };
  readonly answers: {
    title: string;
    list: readonly { q: string; a: string; go?: string; path?: string }[];
    all: string;
  };
  /**
   * PLACE FOR THE GUIDES: links to pages under /guides/, shown beneath the questions as soon as the list holds one,
   * for example { path: '/guides/android-tv-motion-gaming-setup/', name: 'Set it up on Android TV, step by step' }.
   * Only addresses that exist.
   */
  readonly guides: readonly { path: string; name: string }[];
  readonly industries: {
    title: string;
    lead: string;
    see: string;
    /** One sentence on what it is good for, and the picture. */
    of: Readonly<Record<SolutionId, { title: string; alt: string }>>;
  };
  readonly business: {
    title: string;
    lead: string;
    alt: string;
    rows: Row;
    list: readonly { name: string; page: PartnerId; of: Row }[];
    go: string;
    /** One set of equipment, seven days. */
    week: { title: string; note: string; days: readonly (readonly [string, string, string])[] };
  };
  readonly calculator: { title: string; lead: string };
  /** Names of the groups of games: here and on the page with all of them. */
  readonly experiences: {
    groups: Readonly<Record<GroupId, string>>;
  };
  readonly hardware: {
    title: string;
    lead: string;
    rows: {
      screen: string;
      needs: string;
      space: string;
      carry: string;
      suits: string;
      setup: string;
      power: string;
    };
    of: readonly {
      id: 'station' | 'arena' | 'mega';
      name: string;
      text: string;
      alt: string;
      space: string;
      screen: string;
      setup: string;
      power: string;
      needs: string;
      carry: string;
      suits: string;
      /** What has been tried so far. */
      status: string;
    }[];
    note: string;
    go: string;
    quote: string;
  };
  readonly partners: {
    title: string;
    lead: string;
    list: readonly { id: PartnerId; name: string; text: string }[];
    go: string;
  };
  readonly end: { title: string; lead: string };
}

export const home: Local<HomeText> = {
  en: {
    hero: {
      title: 'Your Body Is the Controller.',
      shout: ['Move More.', 'Play More.', 'Wow More.'],
      lead: 'Jump, duck, swing or step aside, and the game on your TV follows. An Android phone is the camera: no controller, no console.',
      get: 'Download and Play Free',
      demo: 'Request a Business Demo',
      free: 'Free to play today. No account and no card.',
      first: 'Try it in your browser first',
      alt: 'A player in front of a large screen, controlling the game with body movement',
    },
    what: {
      title: 'What is {brand}?',
      answer:
        '{brand} is a camera-based motion gaming platform that enables players to control interactive games through body movements instead of handheld controllers.',
      today:
        'Today it is one free Android app with {games} games, for the TV, the phone and the tablet.',
    },
    steps: {
      title: 'How does it work?',
      list: [
        {
          name: 'The camera sees you',
          text: 'The phone stands beside the TV and looks at you. On a phone or tablet alone, its own camera does the same.',
          alt: 'A player with one hand raised, as the camera sees them',
        },
        {
          name: 'The app finds your body',
          text: 'Software on the same device finds 33 points, from nose to toes. In the Android app the picture is then discarded and goes nowhere.',
          alt: 'The same player with the points and lines that the software follows',
        },
        {
          name: 'The game answers',
          text: 'Your jump is its jump, your swing is its swing. In most games one raised hand starts the round.',
          alt: 'Only the points and lines, with the way that the raised hand went',
        },
      ],
      caption:
        'A rendered player. The points are those that the games’ own tracker found in this picture.',
      go: 'How the technology works',
      camera: 'What happens to the camera picture',
    },
    need: {
      title: 'What do you need?',
      lead: 'You may well have all of it at home.',
      rows: [
        {
          name: 'A screen',
          text: 'An Android TV, or any TV with an Android TV box on HDMI. Android 8 or newer.',
        },
        {
          name: 'A camera',
          text: 'An Android phone beside the TV, on the same Wi-Fi. A phone or tablet can also be screen and camera at once.',
        },
        {
          name: 'About 3 x 3 m',
          text: 'Free, dry, level floor, and light on the player.',
        },
        {
          name: 'Internet, once',
          text: 'For the download. After that the games run without it.',
        },
      ],
      note: 'The app is a preview from our own website, not from an app store. There is none for iPhone or iPad.',
      hardware: 'Screens, cameras and space in detail',
      install: 'Every step of the installation',
    },
    free: {
      title: 'Free to play today.',
      text: 'All {games} games. No account, no card.',
      tv: 'On the TV, type in the browser',
      phone: 'On the phone',
      get: 'Download the app',
      version: 'Version',
    },
    games: {
      title: '{Games} games in one app.',
      lead: 'Adventure, sport, dance, learning and art. One person plays at a time, and the next is already warming up.',
      large:
        'A wooden bridge above a jungle valley. Step aside, jump and duck, and the whole room sees it coming.',
      see: 'See the game',
      all: 'Compare all games',
      of: {
        skybound: 'An adventure run above a jungle valley: step aside, jump and duck.',
        cricket: 'One over under stadium lights. Swing with both hands when the ball arrives.',
        'wall-volley':
          'Two minutes against a rebound wall. Reach up, pass low or smash to keep the rally going.',
        'ring-rivals':
          'Boxing against robots. Wait until the glove glows, get out of the way, then punch.',
        'motion-warriors':
          'A cartoon duel with the computer: punch, guard, dodge, duck and charge your power.',
        'brain-jump':
          'A quiz in Tamil and English. Children step to the right board and raise a hand.',
        'dance-twin':
          'A character dances exactly as you do. There are no steps to learn and none to get wrong.',
        'paint-your-world':
          'Each hand becomes a brush of light. No score, no clock, no way to lose.',
      },
      note: 'The pictures are from the games, played by a program for the recording. The newest games have so far been tried on computers only.',
    },
    action: {
      title: 'No TV at hand?\nTry it here.',
      lead: 'Stand in front of your own camera and a character copies every move. It runs in your browser: nothing to install, and the picture stays on your device.',
      alt: 'A dancer and, beside them, a character that makes the same movement',
      caption: 'Dance Twin Studio with a rendered dancer',
      picture:
        'A person moving in front of a laptop, and the character on its screen in the same pose',
      live: 'Start the live demonstration',
      liveText: 'Needs a computer or phone with a camera.',
      all: 'More live demonstrations',
    },
    answers: {
      title: 'Good to know',
      list: [
        {
          q: 'Do I need a controller?',
          a: 'No. Nothing is held or worn. The TV remote is only for the menus.',
        },
        {
          q: 'Am I being recorded?',
          a: 'Not in ordinary play. Skybound’s party mode takes a photo for its board, and Dance Twin records a clip if you start one. Both stay on your device.',
          go: 'Camera and privacy',
          path: '/camera-privacy/',
        },
        {
          q: 'Can children play?',
          a: 'Yes, with an adult watching. Brain Jump has questions for ages 3 to 5, 5 to 7 and 7 to 10.',
          go: 'Playing safely',
          path: '/safety/',
        },
        {
          q: 'Can several people play?',
          a: 'One at a time. Skybound and Wall Volley keep the turns and the names.',
        },
        {
          q: 'Does it work without internet?',
          a: 'Yes, once it is installed. TV and phone only have to be on the same Wi-Fi.',
        },
        {
          q: 'May I earn money with it?',
          a: 'Yes, after a written agreement with us. Playing at home and trying it out are free.',
          go: 'For businesses',
          path: '/business/',
        },
      ],
      all: 'All questions and answers',
    },
    guides: [],
    industries: {
      title: 'One app, many places.',
      lead: 'At home it is free. Schools, venues and events get a set-up that fits their space, and a written agreement.',
      see: 'Explore solution',
      of: {
        schools: {
          title: 'Lessons that get a class moving',
          alt: 'A classroom with a large screen showing a learning activity',
        },
        'play-areas': {
          title: 'A new attraction without new machinery',
          alt: 'An indoor play area with a motion gaming station',
        },
        malls: {
          title: 'Give visitors a reason to stop',
          alt: 'A mall atrium with a large interactive cricket attraction',
        },
        events: {
          title: 'Entertainment that arrives in one vehicle',
          alt: 'An event hall with a projected interactive game and guests around it',
        },
        corporate: {
          title: 'Team events people take part in',
          alt: 'An office lounge with colleagues around an interactive game',
        },
        home: {
          title: 'Active play on the TV you already have',
          alt: 'A living room with a game on the television',
        },
      },
    },
    business: {
      title: 'Your next business starts with motion.',
      lead: 'One installation serves many customers: a school on Monday, a wedding on Saturday. Choose the model that fits what you already have.',
      alt: 'An operator with a tablet in a gaming corner, and somebody batting at the station behind',
      rows: ['Equipment', 'Customers', 'Revenue', 'Running it', 'Partnership'],
      list: [
        {
          name: 'Operate your own gaming attraction',
          page: 'operator',
          of: [
            'One or more stations: TV, camera, sound, marked floor',
            'Families, teenagers and groups, in your venue or a rented corner',
            'Paid rounds, passes, birthday packages',
            'Staff during opening hours, a counter of your own',
            'Commercial operator',
          ],
        },
        {
          name: 'Start an event rental business',
          page: 'event-partner',
          of: [
            'One portable set: screen, camera, speaker, transport cases',
            'Families, event planners, schools, companies',
            'A fee per event, extra hours, travel',
            'One operator, a vehicle, setup before the guests arrive',
            'Event partner',
          ],
        },
        {
          name: 'Become a regional distribution or installation partner',
          page: 'distributor',
          of: [
            'A set for demonstrations; displays from your own range',
            'Operators, schools, malls and venues in your region',
            'Sales, installation, maintenance',
            'Site visits, installation, first support',
            'Regional distributor or installation partner',
          ],
        },
      ],
      go: 'Explore business models',
      week: {
        title: 'One set, seven days',
        note: 'An example of how one portable set can be used. Not a record of bookings.',
        days: [
          ['Mon', 'School', 'Class sessions'],
          ['Tue', 'Tuition centre', 'Activity day'],
          ['Wed', 'Office', 'Team contest'],
          ['Thu', 'Workshop', 'Service, planning'],
          ['Fri', 'Café', 'Paid rounds'],
          ['Sat', 'Wedding hall', 'Event booking'],
          ['Sun', 'Shopping mall', 'Sponsored day'],
        ],
      },
    },
    calculator: {
      title: 'What could it earn?',
      lead: 'Move the figures until they look like your town, your prices and your costs.',
    },
    experiences: {
      groups: {
        sports: 'Sports',
        adventure: 'Adventure',
        learning: 'Learning',
        entertainment: 'Entertainment',
        art: 'Art',
      },
    },
    hardware: {
      title: 'Built for every space.',
      lead: 'Three configurations, from the corner of a room to the middle of a mall.',
      rows: {
        screen: 'Display',
        needs: 'Equipment',
        space: 'Space',
        carry: 'Portability',
        suits: 'Suited to',
        setup: 'Installation',
        power: 'Power',
      },
      of: [
        {
          id: 'station',
          name: '{brand} Station',
          text: 'The compact configuration for homes, classrooms, shops and play areas.',
          alt: 'A television on a stand with a camera beneath it',
          space: 'About 3 x 3 m',
          screen: 'TV, 43 to 65 inches',
          setup: 'One person, under an hour',
          power: 'One ordinary socket',
          needs: 'TV on a stand, Android TV device, phone or camera',
          carry: 'Moves on wheels or in a car',
          suits: 'Schools, play areas, cafés, homes',
          status: 'Tried with a TV and a phone as the camera',
        },
        {
          id: 'arena',
          name: '{brand} Arena',
          text: 'The portable large format for halls, stages and events.',
          alt: 'A free-standing projection screen with a projector and a camera',
          space: 'About 5 x 6 m, away from daylight',
          screen: 'Projection, 100 to 150 inches',
          setup: 'Two people, a few hours',
          power: 'Two sockets on one circuit',
          needs: 'Projector, portable screen, camera, processing device, sound',
          carry: 'Packs into one van',
          suits: 'Weddings, school days, exhibitions, company events',
          status: 'Proposed, projection still to be tried',
        },
        {
          id: 'mega',
          name: '{brand} Mega',
          text: 'The large installation for malls, venues and exhibitions.',
          alt: 'A large modular LED wall with a marked play area in front',
          space: 'Planned on site, from about 6 x 8 m',
          screen: 'Modular LED wall',
          setup: 'Professional installation',
          power: 'Planned by an electrician',
          needs: 'LED wall, processing computer, camera, sound, barriers',
          carry: 'Stays in place, or travels with a crew',
          suits: 'Malls, large venues, trade fairs',
          status: 'Proposed, LED still to be tried',
        },
      ],
      note: 'Measures are planning values. They become firm after a look at your site.',
      go: 'Compare the configurations',
      quote: 'Request a configuration quote',
    },
    partners: {
      title: 'Let’s build the future of interactive entertainment.',
      lead: 'Terms are agreed with each partner, for each region.',
      list: [
        { id: 'operator', name: 'Commercial operators', text: 'Your venue, your prices' },
        { id: 'event-partner', name: 'Event partners', text: 'A new line in your offer' },
        {
          id: 'installation',
          name: 'School and venue installers',
          text: 'Your displays, our software',
        },
        { id: 'distributor', name: 'Regional distributors', text: 'A market of your own' },
        {
          id: 'international',
          name: 'International partners',
          text: 'Your language, your country',
        },
      ],
      go: 'Become a {brand} partner',
    },
    end: {
      title: 'Ready to bring {brand} to your space?',
      lead: 'Tell us how to reach you, and we take it from there.',
    },
  },
  ta: {
    hero: {
      title: 'உங்கள் உடலே கன்ட்ரோலர்.',
      shout: ['இன்னும் அசையுங்கள்.', 'இன்னும் விளையாடுங்கள்.', 'இன்னும் வியந்திடுங்கள்.'],
      lead: 'குதியுங்கள், குனியுங்கள், கையை வீசுங்கள்; டிவியில் உள்ள விளையாட்டு உங்களைப் பின்தொடரும். Android ஃபோனே கேமரா: கன்ட்ரோலரோ கன்சோலோ வேண்டாம்.',
      get: 'பதிவிறக்கி இலவசமாக விளையாட',
      demo: 'வணிக டெமோ கேட்க',
      free: 'இன்று இலவசமாக விளையாடலாம். கணக்கோ கார்டோ தேவையில்லை.',
      first: 'முதலில் உலாவியில் முயன்று பார்க்க',
      alt: 'பெரிய திரை முன் உடல் அசைவால் விளையாட்டை இயக்கும் ஒருவர்',
    },
    what: {
      title: '{brand} என்றால் என்ன?',
      answer:
        '{brand} என்பது கேமராவால் இயங்கும் அசைவு விளையாட்டுத் தளம். கையில் பிடிக்கும் கன்ட்ரோலருக்குப் பதிலாக, உடல் அசைவுகளாலேயே விளையாட்டுகளை இயக்கலாம்.',
      today:
        'இன்று அது {games} விளையாட்டுகள் கொண்ட ஓர் இலவச Android செயலி; டிவி, ஃபோன், டேப்லெட்டில் இயங்கும்.',
    },
    steps: {
      title: 'எப்படி இயங்குகிறது?',
      list: [
        {
          name: 'கேமரா உங்களைப் பார்க்கிறது',
          text: 'டிவி அருகே நிற்கும் ஃபோன் உங்களைப் பார்க்கும். ஃபோனில் அல்லது டேப்லெட்டில் மட்டும் விளையாடினால், அதன் சொந்தக் கேமராவே போதும்.',
          alt: 'ஒரு கையை உயர்த்தி நிற்கும் ஒருவர், கேமரா பார்ப்பது போல',
        },
        {
          name: 'செயலி உங்கள் உடலைக் கண்டறிகிறது',
          text: 'அதே சாதனத்தில் உள்ள மென்பொருள், மூக்கு முதல் கால்விரல் வரை 33 புள்ளிகளைக் கண்டறிகிறது. Android செயலியில் படம் உடனே நீக்கப்படும்; எங்கும் அனுப்பப்படாது.',
          alt: 'அதே ஒருவர், மென்பொருள் பின்தொடரும் புள்ளிகளுடனும் கோடுகளுடனும்',
        },
        {
          name: 'விளையாட்டு பதிலளிக்கிறது',
          text: 'நீங்கள் குதித்தால் அதுவும் குதிக்கும்; நீங்கள் வீசினால் அதுவும் வீசும். பெரும்பாலான விளையாட்டுகளில் ஒரு கையை உயர்த்தினால் சுற்று தொடங்கும்.',
          alt: 'புள்ளிகளும் கோடுகளும் மட்டும்; உயர்ந்த கை சென்ற பாதையும்',
        },
      ],
      caption:
        'கணினியில் உருவாக்கப்பட்ட வீரர். புள்ளிகள், விளையாட்டுகளின் கணிப்பு மென்பொருள் இந்தப் படத்தில் கண்டறிந்தவை.',
      go: 'தொழில்நுட்பம் இயங்கும் விதம்',
      camera: 'கேமராப் படம் என்ன ஆகிறது?',
    },
    need: {
      title: 'என்னென்ன தேவை?',
      lead: 'பெரும்பாலும் வீட்டில் ஏற்கெனவே இருப்பவைதான்.',
      rows: [
        {
          name: 'ஒரு திரை',
          text: 'Android TV, அல்லது HDMI-இல் Android TV பாக்ஸ் இணைத்த எந்த டிவியும். Android 8 அல்லது புதியது.',
        },
        {
          name: 'ஒரு கேமரா',
          text: 'டிவி அருகே ஓர் Android ஃபோன், அதே Wi-Fi-இல். ஃபோன் அல்லது டேப்லெட் ஒன்றே திரையாகவும் கேமராவாகவும் இருக்கலாம்.',
        },
        {
          name: 'சுமார் 3 x 3 மீ',
          text: 'காலியான, ஈரமில்லாத, சமமான தளம்; விளையாடுபவர் மேல் வெளிச்சம்.',
        },
        {
          name: 'ஒரு முறை இணையம்',
          text: 'பதிவிறக்க மட்டும். பிறகு இணையம் இல்லாமலே விளையாடலாம்.',
        },
      ],
      note: 'இது எங்கள் இணையதளத்திலிருந்து கிடைக்கும் முன்னோட்டச் செயலி; ஆப் ஸ்டோரில் இல்லை. iPhone, iPad-க்கான செயலி இல்லை.',
      hardware: 'திரை, கேமரா, இடம் பற்றி விரிவாக',
      install: 'நிறுவும் ஒவ்வொரு படியும்',
    },
    free: {
      title: 'இன்று இலவசம்.',
      text: '{games} விளையாட்டுகளும் உங்களுக்கு. கணக்கோ கார்டோ வேண்டாம்.',
      tv: 'டிவியின் உலாவியில் தட்டச்சிடுங்கள்',
      phone: 'ஃபோனில்',
      get: 'செயலியைப் பதிவிறக்க',
      version: 'பதிப்பு',
    },
    games: {
      title: 'ஒரே செயலியில் {games} விளையாட்டுகள்.',
      lead: 'சாகசம், விளையாட்டு, நடனம், கற்றல், ஓவியம். ஒரு நேரத்தில் ஒருவர் விளையாடுவார்; அடுத்தவர் தயாராகிக்கொண்டிருப்பார்.',
      large:
        'காட்டுப் பள்ளத்தாக்கின் மேல் ஒரு மரப்பாலம். விலகி, குதித்து, குனிந்து தப்பியுங்கள்; அடுத்து வருவதை அறை முழுவதும் பார்க்கும்.',
      see: 'விளையாட்டைப் பார்க்க',
      all: 'எல்லா விளையாட்டுகளையும் ஒப்பிட',
      of: {
        skybound: 'காட்டுப் பள்ளத்தாக்கின் மேல் ஒரு சாகச ஓட்டம்: விலகுங்கள், குதியுங்கள், குனியுங்கள்.',
        cricket: 'மைதான விளக்குகளின் கீழ் ஓர் ஓவர். பந்து வரும்போது இரு கைகளாலும் வீசுங்கள்.',
        'wall-volley':
          'சுவருக்கு எதிராக இரண்டு நிமிடங்கள். கையை உயர்த்தி, தாழ்வாக வாங்கி, ஓங்கி அடித்துப் பந்தை விழாமல் காப்பாற்றுங்கள்.',
        'ring-rivals':
          'ரோபோக்களுடன் குத்துச்சண்டை. கையுறை ஒளிரும்வரை காத்திருங்கள், விலகுங்கள், பிறகு குத்துங்கள்.',
        'motion-warriors':
          'கணினியுடன் ஒரு கார்ட்டூன் சண்டை: குத்து, தடுப்பு, விலகல், குனிதல், சக்தியைத் திரட்டுதல்.',
        'brain-jump':
          'தமிழிலும் ஆங்கிலத்திலும் ஒரு வினாடி வினா. குழந்தைகள் சரியான பலகைக்கு நகர்ந்து கையை உயர்த்துவார்கள்.',
        'dance-twin': 'நீங்கள் ஆடுவதை அப்படியே ஆடும் ஒரு பாத்திரம். கற்க வேண்டிய அடவுகள் இல்லை; தவறும் இல்லை.',
        'paint-your-world': 'ஒவ்வொரு கையும் ஒளியின் தூரிகை. புள்ளி இல்லை, நேரம் இல்லை, தோல்வி இல்லை.',
      },
      note: 'படங்கள் விளையாட்டுகளிலிருந்து எடுக்கப்பட்டவை; பதிவுக்காக ஒரு நிரல் விளையாடியது. மிகப் புதிய விளையாட்டுகள் இதுவரை கணினிகளில் மட்டுமே முயன்று பார்க்கப்பட்டுள்ளன.',
    },
    action: {
      title: 'டிவி இல்லையா?\nஇங்கேயே முயலுங்கள்.',
      lead: 'உங்கள் கேமரா முன் நில்லுங்கள்; ஒவ்வோர் அசைவையும் ஒரு பாத்திரம் அப்படியே செய்யும். உங்கள் உலாவியிலேயே இயங்கும்: எதையும் நிறுவ வேண்டாம், படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
      alt: 'நடனமாடும் ஒருவரும், அவர் அருகே அதே அசைவைச் செய்யும் பாத்திரமும்',
      caption: 'Dance Twin Studio; நடனமாடுபவர் கணினியில் உருவாக்கப்பட்டவர்',
      picture: 'மடிக்கணினி முன் அசையும் ஒருவரும், திரையில் அதே நிலையில் உள்ள பாத்திரமும்',
      live: 'நேரடி டெமோவைத் தொடங்க',
      liveText: 'கேமரா உள்ள கணினி அல்லது ஃபோன் தேவை.',
      all: 'மேலும் நேரடி டெமோக்கள்',
    },
    answers: {
      title: 'தெரிந்துகொள்ள வேண்டியவை',
      list: [
        {
          q: 'கன்ட்ரோலர் தேவையா?',
          a: 'தேவையில்லை. கையில் பிடிக்கவோ அணியவோ எதுவும் இல்லை. டிவி ரிமோட் மெனுவுக்கு மட்டுமே.',
        },
        {
          q: 'என்னைப் பதிவு செய்கிறதா?',
          a: 'சாதாரணமாக விளையாடும்போது இல்லை. Skybound-இன் பார்ட்டி முறை ஒரு புகைப்படம் எடுக்கும்; Dance Twin-இல் நீங்களே தொடங்கினால் காணொளி பதிவாகும். இரண்டும் உங்கள் சாதனத்திலேயே இருக்கும்.',
          go: 'கேமராவும் தனியுரிமையும்',
          path: '/camera-privacy/',
        },
        {
          q: 'குழந்தைகள் விளையாடலாமா?',
          a: 'ஆம், பெரியவர் ஒருவரின் கண்காணிப்பில். Brain Jump-இல் 3 முதல் 5, 5 முதல் 7, 7 முதல் 10 வயதுக்கான கேள்விகள் உள்ளன.',
          go: 'பாதுகாப்பாக விளையாட',
          path: '/safety/',
        },
        {
          q: 'பலர் சேர்ந்து விளையாடலாமா?',
          a: 'ஒரு நேரத்தில் ஒருவர். Skybound, Wall Volley இரண்டிலும் பெயர் சொல்லி மாறி மாறி விளையாடலாம்.',
        },
        {
          q: 'இணையம் இல்லாமல் இயங்குமா?',
          a: 'நிறுவிய பிறகு இயங்கும். டிவியும் ஃபோனும் ஒரே Wi-Fi-இல் இருந்தால் போதும்.',
        },
        {
          q: 'இதை வைத்துச் சம்பாதிக்கலாமா?',
          a: 'எங்களுடன் எழுத்துப்பூர்வ ஒப்பந்தம் செய்த பிறகு. வீட்டில் விளையாடுவதும் முயன்று பார்ப்பதும் இலவசம்.',
          go: 'வணிகங்களுக்கு',
          path: '/business/',
        },
      ],
      all: 'எல்லாக் கேள்விகளும் பதில்களும்',
    },
    guides: [],
    industries: {
      title: 'ஒரே செயலி, பல இடங்கள்.',
      lead: 'வீட்டில் இலவசம். பள்ளிகள், வணிக இடங்கள், நிகழ்ச்சிகளுக்கு அவற்றின் இடத்திற்கேற்ற அமைப்பும் எழுத்துப்பூர்வ ஒப்பந்தமும்.',
      see: 'தீர்வைப் பார்க்க',
      of: {
        schools: {
          title: 'வகுப்பை எழுந்து இயங்க வைக்கும் பாடங்கள்',
          alt: 'பெரிய திரையில் கற்றல் செயல்பாடு உள்ள வகுப்பறை',
        },
        'play-areas': {
          title: 'புதிய இயந்திரங்கள் இல்லாமல் ஒரு புதிய பொழுதுபோக்கு',
          alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
        },
        malls: {
          title: 'வருபவர்கள் நின்று பார்க்க ஒரு காரணம்',
          alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
        },
        events: {
          title: 'ஒரே வாகனத்தில் வந்து சேரும் பொழுதுபோக்கு',
          alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
        },
        corporate: {
          title: 'எல்லோரும் பங்கேற்கும் குழு நிகழ்வுகள்',
          alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
        },
        home: {
          title: 'உங்களிடம் உள்ள டிவியிலேயே உடலியக்க விளையாட்டு',
          alt: 'டிவியில் விளையாட்டு ஓடும் வரவேற்பறை',
        },
      },
    },
    business: {
      title: 'உங்கள் அடுத்த தொழில் அசைவில் தொடங்குகிறது.',
      lead: 'ஒரே நிறுவல், பல வாடிக்கையாளர்கள்: திங்களன்று பள்ளி, சனிக்கிழமை திருமணம். உங்களிடம் ஏற்கெனவே இருப்பதற்குப் பொருந்தும் மாதிரியைத் தேர்ந்தெடுங்கள்.',
      alt: 'விளையாட்டு நிலையத்தின் முன் டேப்லெட்டுடன் நிற்கும் ஆபரேட்டர்; பின்னால் ஒருவர் பேட் செய்கிறார்',
      rows: ['உபகரணங்கள்', 'வாடிக்கையாளர்கள்', 'வருவாய்', 'நடத்தும் முறை', 'கூட்டாண்மை'],
      list: [
        {
          name: 'உங்கள் சொந்த விளையாட்டு மையத்தை நடத்துங்கள்',
          page: 'operator',
          of: [
            'ஒன்று அல்லது அதிக நிலையங்கள்: டிவி, கேமரா, ஒலி, குறியிட்ட தளம்',
            'குடும்பங்கள், இளைஞர்கள், குழுக்கள்; உங்கள் இடத்தில் அல்லது வாடகை இடத்தில்',
            'கட்டணச் சுற்றுகள், பாஸ்கள், பிறந்தநாள் தொகுப்புகள்',
            'திறந்திருக்கும் நேரத்தில் பணியாளர், உங்கள் சொந்தக் கவுன்டர்',
            'வணிக ஆபரேட்டர்',
          ],
        },
        {
          name: 'நிகழ்ச்சி வாடகைத் தொழிலைத் தொடங்குங்கள்',
          page: 'event-partner',
          of: [
            'எடுத்துச் செல்லக்கூடிய ஒரு தொகுப்பு: திரை, கேமரா, ஸ்பீக்கர், பெட்டிகள்',
            'குடும்பங்கள், நிகழ்ச்சி அமைப்பாளர்கள், பள்ளிகள், நிறுவனங்கள்',
            'நிகழ்ச்சிக்கான கட்டணம், கூடுதல் நேரம், பயணம்',
            'ஓர் ஆபரேட்டர், ஒரு வாகனம்; விருந்தினர் வரும் முன் அமைத்தல்',
            'நிகழ்ச்சிக் கூட்டாளர்',
          ],
        },
        {
          name: 'உங்கள் பகுதியின் விநியோக அல்லது நிறுவல் கூட்டாளர் ஆகுங்கள்',
          page: 'distributor',
          of: [
            'டெமோவுக்கு ஒரு தொகுப்பு; திரைகள் உங்களுடையவை',
            'உங்கள் பகுதியின் ஆபரேட்டர்கள், பள்ளிகள், வணிக வளாகங்கள், அரங்குகள்',
            'விற்பனை, நிறுவல், பராமரிப்பு',
            'இடத்தைப் பார்வையிடுதல், நிறுவுதல், முதல் ஆதரவு',
            'பகுதி விநியோகஸ்தர் அல்லது நிறுவல் கூட்டாளர்',
          ],
        },
      ],
      go: 'வணிக மாதிரிகளைப் பார்க்க',
      week: {
        title: 'ஒரே தொகுப்பு, ஏழு நாட்கள்',
        note: 'ஒரு தொகுப்பை எப்படிப் பயன்படுத்தலாம் என்பதற்கான எடுத்துக்காட்டு. உண்மையான முன்பதிவுகள் அல்ல.',
        days: [
          ['திங்', 'பள்ளி', 'வகுப்பு அமர்வுகள்'],
          ['செவ்', 'டியூஷன் மையம்', 'செயல்பாட்டு நாள்'],
          ['புத', 'அலுவலகம்', 'குழுப் போட்டி'],
          ['வியா', 'பணிமனை', 'பராமரிப்பு, திட்டமிடல்'],
          ['வெள்', 'கஃபே', 'கட்டணச் சுற்றுகள்'],
          ['சனி', 'திருமண மண்டபம்', 'நிகழ்ச்சி முன்பதிவு'],
          ['ஞாயி', 'வணிக வளாகம்', 'விளம்பர ஆதரவு நாள்'],
        ],
      },
    },
    calculator: {
      title: 'எவ்வளவு வருவாய் கிடைக்கலாம்?',
      lead: 'உங்கள் ஊர், உங்கள் விலை, உங்கள் செலவுகளுக்குப் பொருந்தும் வரை எண்களை மாற்றிப் பாருங்கள்.',
    },
    experiences: {
      groups: {
        sports: 'விளையாட்டு',
        adventure: 'சாகசம்',
        learning: 'கற்றல்',
        entertainment: 'பொழுதுபோக்கு',
        art: 'ஓவியம்',
      },
    },
    hardware: {
      title: 'ஒவ்வோர் இடத்திற்கும் ஏற்றது.',
      lead: 'அறையின் ஒரு மூலை முதல் வணிக வளாகத்தின் நடுப்பகுதி வரை, மூன்று அமைப்புகள்.',
      rows: {
        screen: 'திரை',
        needs: 'உபகரணங்கள்',
        space: 'இடம்',
        carry: 'எடுத்துச் செல்லுதல்',
        suits: 'பொருத்தமான இடங்கள்',
        setup: 'நிறுவல்',
        power: 'மின்சாரம்',
      },
      of: [
        {
          id: 'station',
          name: '{brand} Station',
          text: 'வீடு, வகுப்பறை, கடை, விளையாட்டு மையங்களுக்கான சிறிய அமைப்பு.',
          alt: 'தாங்கியில் ஒரு டிவியும் அதன் கீழ் கேமராவும்',
          space: 'சுமார் 3 x 3 மீ',
          screen: 'டிவி, 43 முதல் 65 அங்குலம்',
          setup: 'ஒருவர், ஒரு மணி நேரத்திற்குள்',
          power: 'ஒரு சாதாரண மின் இணைப்பு',
          needs: 'தாங்கியுடன் டிவி, Android TV சாதனம், ஃபோன் அல்லது கேமரா',
          carry: 'சக்கரங்களில் நகர்த்தலாம், காரில் ஏற்றலாம்',
          suits: 'பள்ளிகள், விளையாட்டு மையங்கள், கஃபேக்கள், வீடுகள்',
          status: 'டிவியும் கேமராவாக ஃபோனும் கொண்டு முயன்று பார்க்கப்பட்டது',
        },
        {
          id: 'arena',
          name: '{brand} Arena',
          text: 'மண்டபம், மேடை, நிகழ்ச்சிகளுக்கான எடுத்துச் செல்லக்கூடிய பெரிய அமைப்பு.',
          alt: 'புரொஜெக்டரும் கேமராவும் கொண்ட தனித்து நிற்கும் திரை',
          space: 'சுமார் 5 x 6 மீ, பகல் வெளிச்சம் படாத இடம்',
          screen: 'புரொஜெக்டர் திரை, 100 முதல் 150 அங்குலம்',
          setup: 'இருவர், சில மணி நேரம்',
          power: 'ஒரே சர்க்யூட்டில் இரண்டு இணைப்புகள்',
          needs: 'புரொஜெக்டர், மடக்கும் திரை, கேமரா, கணிப்புச் சாதனம், ஒலி அமைப்பு',
          carry: 'ஒரு வேனில் அடங்கும்',
          suits: 'திருமணங்கள், பள்ளி விழாக்கள், கண்காட்சிகள், நிறுவன நிகழ்ச்சிகள்',
          status: 'முன்மொழிவு; புரொஜெக்டரில் இனிமேல்தான் முயல வேண்டும்',
        },
        {
          id: 'mega',
          name: '{brand} Mega',
          text: 'வணிக வளாகங்கள், பெரிய அரங்குகள், கண்காட்சிகளுக்கான அமைப்பு.',
          alt: 'முன்னால் விளையாடும் பகுதி குறிக்கப்பட்ட பெரிய LED சுவர்',
          space: 'இடத்தைப் பார்த்துத் திட்டமிடப்படும், சுமார் 6 x 8 மீ முதல்',
          screen: 'LED சுவர்',
          setup: 'தொழில்முறை நிறுவல்',
          power: 'எலக்ட்ரீஷியன் திட்டமிடுவார்',
          needs: 'LED சுவர், கணினி, கேமரா, ஒலி அமைப்பு, தடுப்புகள்',
          carry: 'நிலையாக இருக்கும், அல்லது குழுவுடன் பயணிக்கும்',
          suits: 'வணிக வளாகங்கள், பெரிய அரங்குகள், வர்த்தகக் கண்காட்சிகள்',
          status: 'முன்மொழிவு; LED சுவரில் இனிமேல்தான் முயல வேண்டும்',
        },
      ],
      note: 'அளவுகள் திட்டமிடலுக்கானவை. உங்கள் இடத்தைப் பார்த்த பிறகு உறுதி செய்யப்படும்.',
      go: 'அமைப்புகளை ஒப்பிட',
      quote: 'அமைப்புக்கான விலைப்புள்ளி கேட்க',
    },
    partners: {
      title: 'ஊடாடும் பொழுதுபோக்கின் எதிர்காலத்தைச் சேர்ந்து உருவாக்குவோம்.',
      lead: 'விதிமுறைகள் ஒவ்வொரு கூட்டாளருடனும், ஒவ்வொரு பகுதிக்கும் பேசி முடிவு செய்யப்படும்.',
      list: [
        { id: 'operator', name: 'வணிக ஆபரேட்டர்கள்', text: 'உங்கள் இடம், உங்கள் விலை' },
        {
          id: 'event-partner',
          name: 'நிகழ்ச்சிக் கூட்டாளர்கள்',
          text: 'உங்கள் சேவையில் ஒரு புதிய பிரிவு',
        },
        {
          id: 'installation',
          name: 'பள்ளி, அரங்கு நிறுவல் கூட்டாளர்கள்',
          text: 'உங்கள் திரைகள், எங்கள் மென்பொருள்',
        },
        { id: 'distributor', name: 'பகுதி விநியோகஸ்தர்கள்', text: 'உங்களுக்கென ஒரு சந்தை' },
        {
          id: 'international',
          name: 'சர்வதேசக் கூட்டாளர்கள்',
          text: 'உங்கள் மொழி, உங்கள் நாடு',
        },
      ],
      go: '{brand} கூட்டாளர் ஆக',
    },
    end: {
      title: '{brand}-ஐ உங்கள் இடத்திற்குக் கொண்டு வரத் தயாரா?',
      lead: 'உங்களைத் தொடர்பு கொள்ளும் வழியைச் சொல்லுங்கள், மற்றதை நாங்கள் பார்த்துக்கொள்கிறோம்.',
    },
  },
};
