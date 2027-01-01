import type { Local } from '../i18n';
import type { PartnerId, SolutionId } from '../nav';

interface Named {
  readonly name: string;
  readonly text: string;
}
/** The five rows of a business model: equipment, customers, income, running it, partnership. */
type Row = readonly [string, string, string, string, string];
interface HomeText {
  /** The title in three lines: spaces, experiences, businesses. */
  readonly hero: {
    title: readonly [string, string, string];
    lead: string;
    go: string;
    demo: string;
    watch: string;
    alt: string;
  };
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
  readonly experiences: {
    title: string;
    lead: string;
    /** Instead of `lead`, once there are pictures of players in front of the games. */
    leadPlayed: string;
    /** Under the large film. */
    large: string;
    see: string;
    all: string;
    groups: { sports: string; adventure: string; learning: string; entertainment: string };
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
  readonly technology: {
    title: string;
    lead: string;
    alt: string;
    caption: string;
    points: readonly Named[];
    go: string;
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
    app: string;
    free: string;
    version: string;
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
      title: ['Transform spaces.', 'Create experiences.', 'Build businesses.'],
      lead: 'Turn ordinary screens into immersive gaming, active learning and interactive entertainment experiences using camera-powered motion technology.',
      go: 'Explore business opportunities',
      demo: 'Request a live demo',
      watch: 'Watch {brand} in action',
      alt: 'A player in front of a large screen, controlling the game with body movement',
    },
    industries: {
      title: 'One platform.\nEndless possibilities.',
      lead: 'The same software, set up for the people who play and for the business behind it.',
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
      title: 'More than gaming.\nA new way to interact.',
      lead: 'Six experiences come with every installation. All pictures and films here were recorded in the software.',
      leadPlayed:
        'Six experiences come with every installation. The games are recorded in the software; the players and rooms around them are drawn.',
      large:
        'A wooden bridge above a jungle valley. The player steps aside, jumps and ducks, and the whole room sees it coming.',
      see: 'See the experience',
      all: 'Compare all six',
      groups: {
        sports: 'Sports',
        adventure: 'Adventure',
        learning: 'Learning',
        entertainment: 'Entertainment',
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
    technology: {
      title: 'Your body is the controller.',
      lead: 'An ordinary camera sees the player, software on the device reads the movement, and the game answers. There is nothing to hold, wear or hand back.',
      alt: 'A player with the points and lines that the software follows on the body',
      caption: 'A rendered player. The points are those that the games’ own tracker finds.',
      points: [
        { name: '33 points', text: 'From nose to toes, the whole body is followed.' },
        {
          name: 'Gestures in real time',
          text: 'Jumps, steps, swings and raised hands are read while people play.',
        },
        {
          name: 'Interactive 3D',
          text: 'Stadium, jungle and stage are drawn live, not played back.',
        },
        {
          name: 'Processed on the spot',
          text: 'Camera pictures stay on the device. They do not go to a server or to us.',
        },
        { name: 'Works offline', text: 'Once installed, the Android app needs no internet.' },
        {
          name: 'Quick changeover',
          text: 'The next player steps in, and the next round begins.',
        },
      ],
      go: 'How the technology works',
    },
    action: {
      title: 'See {brand} in action',
      lead: 'Stand in front of your own camera and a character copies every move. It runs in your browser: nothing to install, and the picture stays on your device.',
      alt: 'A dancer and, beside them, a character that makes the same movement',
      caption: 'Dance Twin Studio with a rendered dancer',
      picture:
        'A person moving in front of a laptop, and the character on its screen in the same pose',
      live: 'Start the live demonstration',
      liveText: 'Needs a computer or phone with a camera.',
      all: 'More live demonstrations',
      app: 'Download the Android app',
      free: 'All games are free to play. No card and no account needed.',
      version: 'Version',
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
      title: ['இடங்களை மாற்றுங்கள்.', 'அனுபவங்களை உருவாக்குங்கள்.', 'தொழிலை வளர்த்திடுங்கள்.'],
      lead: 'சாதாரணத் திரைகளை விளையாட்டு, செயல்வழிக் கற்றல், ஊடாடும் பொழுதுபோக்கு அனுபவங்களாக மாற்றும், கேமராவால் இயங்கும் அசைவுத் தொழில்நுட்பம்.',
      go: 'வணிக வாய்ப்புகளைப் பார்க்க',
      demo: 'நேரடி டெமோ கேட்க',
      watch: '{brand} செயல்படுவதைப் பார்க்க',
      alt: 'பெரிய திரை முன் உடல் அசைவால் விளையாட்டை இயக்கும் ஒருவர்',
    },
    industries: {
      title: 'ஒரே தளம்.\nஎண்ணற்ற வாய்ப்புகள்.',
      lead: 'விளையாடுபவர்களுக்கும், அதன் பின்னால் உள்ள வணிகத்திற்கும் ஏற்ப அமைக்கப்படும் ஒரே மென்பொருள்.',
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
      title: 'விளையாட்டை விட அதிகம்.\nஊடாட ஒரு புதிய வழி.',
      lead: 'ஒவ்வொரு நிறுவலுடனும் ஆறு அனுபவங்கள். இங்குள்ள படங்களும் காணொளிகளும் மென்பொருளில் பதிவு செய்யப்பட்டவை.',
      leadPlayed:
        'ஒவ்வொரு நிறுவலுடனும் ஆறு அனுபவங்கள். விளையாட்டுகள் மென்பொருளில் பதிவு செய்யப்பட்டவை; விளையாடுபவர்களும் அறைகளும் கணினியில் வரையப்பட்டவை.',
      large:
        'காட்டுப் பள்ளத்தாக்கின் மேல் ஒரு மரப்பாலம். விளையாடுபவர் நகர்ந்து, குதித்து, குனிந்து தப்பிக்கிறார்; அடுத்து வருவதை அறை முழுவதும் பார்க்கிறது.',
      see: 'அனுபவத்தைப் பார்க்க',
      all: 'ஆறையும் ஒப்பிட',
      groups: {
        sports: 'விளையாட்டு',
        adventure: 'சாகசம்',
        learning: 'கற்றல்',
        entertainment: 'பொழுதுபோக்கு',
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
    technology: {
      title: 'உங்கள் உடலே கன்ட்ரோலர்.',
      lead: 'சாதாரணக் கேமரா விளையாடுபவரைப் பார்க்கிறது, சாதனத்தில் உள்ள மென்பொருள் அசைவைக் கணிக்கிறது, விளையாட்டு உடனே பதிலளிக்கிறது. கையில் பிடிக்கவோ அணியவோ எதுவும் இல்லை.',
      alt: 'ஒரு விளையாட்டு வீரரும், மென்பொருள் அவர் உடலில் பின்தொடரும் புள்ளிகளும் கோடுகளும்',
      caption: 'கணினியில் உருவாக்கப்பட்ட வீரர். புள்ளிகள் விளையாட்டுகளின் கணிப்பு மென்பொருள் கண்டறிந்தவை.',
      points: [
        { name: '33 புள்ளிகள்', text: 'மூக்கு முதல் கால்விரல் வரை முழு உடலும் பின்தொடரப்படுகிறது.' },
        {
          name: 'உடனடிச் சைகைக் கணிப்பு',
          text: 'குதித்தல், நகர்தல், வீசுதல், கை உயர்த்துதல் எல்லாம் விளையாடும்போதே கணிக்கப்படுகின்றன.',
        },
        {
          name: 'ஊடாடும் 3D',
          text: 'மைதானம், காடு, மேடை எல்லாம் நேரடியாக வரையப்படுகின்றன; பதிவு செய்த காணொளி அல்ல.',
        },
        {
          name: 'சாதனத்திலேயே செயலாக்கம்',
          text: 'கேமராப் படங்கள் சாதனத்தை விட்டு வெளியே செல்வதில்லை; எந்த சர்வருக்கும், எங்களுக்கும் வராது.',
        },
        {
          name: 'இணையம் இல்லாமலும் இயங்கும்',
          text: 'நிறுவிய பின் Android செயலிக்கு இணையம் தேவையில்லை.',
        },
        {
          name: 'விரைவான மாற்றம்',
          text: 'அடுத்தவர் முன்னே வந்து நின்றால், அடுத்த சுற்று தொடங்கும்.',
        },
      ],
      go: 'தொழில்நுட்பம் இயங்கும் விதம்',
    },
    action: {
      title: '{brand} செயல்படுவதைப் பாருங்கள்',
      lead: 'உங்கள் கேமரா முன் நில்லுங்கள்; ஒவ்வோர் அசைவையும் ஒரு பாத்திரம் அப்படியே செய்யும். உங்கள் உலாவியிலேயே இயங்கும்: எதையும் நிறுவ வேண்டாம், படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
      alt: 'நடனமாடும் ஒருவரும், அவர் அருகே அதே அசைவைச் செய்யும் பாத்திரமும்',
      caption: 'Dance Twin Studio; நடனமாடுபவர் கணினியில் உருவாக்கப்பட்டவர்',
      picture: 'மடிக்கணினி முன் அசையும் ஒருவரும், திரையில் அதே நிலையில் உள்ள பாத்திரமும்',
      live: 'நேரடி டெமோவைத் தொடங்க',
      liveText: 'கேமரா உள்ள கணினி அல்லது ஃபோன் தேவை.',
      all: 'மேலும் நேரடி டெமோக்கள்',
      app: 'Android செயலியைப் பதிவிறக்க',
      free: 'எல்லா விளையாட்டுகளையும் இலவசமாக விளையாடலாம். கார்டோ கணக்கோ தேவையில்லை.',
      version: 'பதிப்பு',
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
