import type { Local } from '../i18n';
import type { SolutionId } from '../nav';

interface Named {
  readonly name: string;
  readonly text: string;
}
interface HomeText {
  readonly hero: { title: string; lead: string; go: string; watch: string; alt: string };
  readonly tracking: { title: string; lead: string; alt: string; points: readonly Named[] };
  readonly industries: {
    title: string;
    lead: string;
    see: string;
    of: Readonly<Record<SolutionId, { title: string; text: string; alt: string }>>;
  };
  /** Film, words and way to each of the six in one place, with the live demonstration beside it. */
  readonly experiences: {
    title: string;
    lead: string;
    choose: string;
    how: string;
    places: string;
    see: string;
    all: string;
    live: string;
    liveText: string;
  };
  readonly business: {
    title: string;
    lead: string;
    list: readonly Named[];
    go: string;
    alt: string;
    /** What it adds that no other section says. */
    adds: { title: string; list: readonly Named[] };
  };
  readonly hardware: {
    title: string;
    lead: string;
    rows: { space: string; screen: string; setup: string; power: string; needs: string };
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
    }[];
    note: string;
    go: string;
  };
  readonly steps: { title: string; list: readonly Named[] };
  readonly end: { title: string; lead: string };
}

export const home: Local<HomeText> = {
  en: {
    hero: {
      title: 'Transform any space into an interactive experience.',
      lead: 'Camera-powered gaming, immersive entertainment and active learning solutions designed for homes, schools, entertainment venues and businesses.',
      go: 'Explore business solutions',
      watch: 'Watch {brand} in action',
      alt: 'A player in front of a large screen, controlling the game with body movement',
    },
    tracking: {
      title: 'No controllers. Just movement.',
      lead: 'An ordinary camera sees the player. Software on the device finds 33 points of the body and turns them into the next move on the screen.',
      alt: 'A player and the points and lines that the software follows on the body',
      points: [
        {
          name: 'Quick changeover',
          text: 'Nothing to wear, charge or hand back. The next player simply steps in.',
        },
        {
          name: 'Read in real time',
          text: 'Jumps, steps, swings and raised hands are read continuously while people play.',
        },
        {
          name: 'Processed on the spot',
          text: 'Camera pictures are read on the device itself. They do not go to a server or to us.',
        },
        {
          name: 'Independent of the internet',
          text: 'Once installed, the Android app plays offline.',
        },
      ],
    },
    industries: {
      title: 'One technology. Multiple industries.',
      lead: 'The same platform, configured for the people who use it and the business behind it.',
      see: 'See the solution',
      of: {
        schools: {
          title: 'Lessons that get a class moving',
          text: 'Maths and languages, answered with the whole body, in Tamil or English.',
          alt: 'A classroom with a large screen showing a learning activity',
        },
        'play-areas': {
          title: 'A new attraction without new machinery',
          text: 'Short paid rounds keep the queue moving, and one corner of the floor is enough.',
          alt: 'An indoor play area with a motion gaming station',
        },
        malls: {
          title: 'Give visitors a reason to stop',
          text: 'Cricket in the middle of the atrium: one visitor bats, the others watch and wait for their turn.',
          alt: 'A mall atrium with a large interactive cricket attraction',
        },
        events: {
          title: 'Entertainment that arrives in one vehicle',
          text: 'For weddings, birthdays, launches and exhibitions, ready before the guests arrive.',
          alt: 'An event hall with a projected interactive game and guests around it',
        },
        corporate: {
          title: 'Team events people take part in',
          text: 'Contests between departments, booth attractions and office events that need no sports ground and no training.',
          alt: 'An office lounge with colleagues around an interactive game',
        },
        home: {
          title: 'Active play on the TV you already have',
          text: 'Sport, adventure, dance and learning, for children, parents and grandparents.',
          alt: 'A living room with a game on the television',
        },
      },
    },
    experiences: {
      title: 'Six experiences, one installation',
      lead: 'Recorded in the software, as players see it. One person plays at a time while the others watch and cheer.',
      choose: 'Choose an experience',
      how: 'Played by',
      places: 'Suited to',
      see: 'About this experience',
      all: 'Compare all six',
      live: 'Try it with your camera',
      liveText: 'Live in your browser, nothing to install.',
    },
    business: {
      title: 'Build your next business around interactive entertainment.',
      lead: 'From a single portable set to a region of your own. Terms are agreed case by case.',
      list: [
        { name: 'Operate', text: 'Run paid stations in your own venue or a rented space.' },
        { name: 'Rent out', text: 'Take one portable set to events, schools and companies.' },
        { name: 'Distribute and install', text: 'Sell, set up and support in your region.' },
      ],
      go: 'Discover business opportunities',
      alt: 'An operator welcoming visitors at an interactive gaming station',
      adds: {
        title: 'What keeps the equipment in use',
        list: [
          {
            name: 'Several uses in a day',
            text: 'Lessons in the morning, sport in the afternoon, a party in the evening.',
          },
          {
            name: 'Reusable equipment',
            text: 'Standard screens and cameras that keep their use when plans change.',
          },
          {
            name: 'Made to fit an event',
            text: 'Its name, its logo and the day’s best scores on the screen.',
          },
          {
            name: 'Six experiences in one app',
            text: 'Change from sport to learning to dance without changing the equipment.',
          },
        ],
      },
    },
    hardware: {
      title: 'Three configurations, from a corner to an arena',
      lead: 'Planned around the space, the light and the number of visitors.',
      rows: {
        space: 'Space',
        screen: 'Display',
        setup: 'Setup, planning value',
        power: 'Power',
        needs: 'Indicative equipment',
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
        },
      ],
      note: 'Proposed configurations. Projection and LED are confirmed after a site check.',
      go: 'Compare the configurations',
    },
    steps: {
      title: 'From empty floor to first player in three steps',
      list: [
        {
          name: 'Install the display and camera',
          text: 'The screen stands at one end of a free floor, the camera at chest height facing the player.',
        },
        {
          name: 'Connect {brand}',
          text: 'The software runs on the TV or computer. A phone used as the camera joins by scanning a code.',
        },
        {
          name: 'Launch interactive experiences',
          text: 'Choose one experience or a rotation of several. Players begin by raising a hand.',
        },
      ],
    },
    end: {
      title: 'Ready to transform your space?',
      lead: 'Tell us about the place, the people and the date. We answer with a concrete proposal.',
    },
  },
  ta: {
    hero: {
      title: 'எந்த இடத்தையும் ஊடாடும் அனுபவமாக மாற்றுங்கள்.',
      lead: 'வீடுகள், பள்ளிகள், பொழுதுபோக்கு மையங்கள், வணிக நிறுவனங்களுக்காக: கேமராவால் இயங்கும் விளையாட்டு, பொழுதுபோக்கு, செயல்வழிக் கற்றல் தீர்வுகள்.',
      go: 'வணிகத் தீர்வுகளைப் பார்க்க',
      watch: '{brand} செயல்படுவதைப் பார்க்க',
      alt: 'பெரிய திரையின் முன் உடல் அசைவால் விளையாட்டை இயக்கும் ஒருவர்',
    },
    tracking: {
      title: 'கன்ட்ரோலர் இல்லை. அசைவு மட்டுமே.',
      lead: 'சாதாரணக் கேமரா விளையாடுபவரைப் பார்க்கிறது. சாதனத்தில் உள்ள மென்பொருள் உடலின் 33 புள்ளிகளைக் கண்டறிந்து, திரையில் அடுத்த அசைவாக மாற்றுகிறது.',
      alt: 'விளையாடுபவரும், அவர் உடலில் மென்பொருள் பின்தொடரும் புள்ளிகளும் கோடுகளும்',
      points: [
        {
          name: 'விரைவான மாற்றம்',
          text: 'அணியவோ, சார்ஜ் செய்யவோ, திருப்பித் தரவோ எதுவும் இல்லை. அடுத்தவர் முன்னே வந்து நின்றால் போதும்.',
        },
        {
          name: 'உடனடிக் கணிப்பு',
          text: 'குதித்தல், நகர்தல், வீசுதல், கை உயர்த்துதல் எல்லாம் விளையாடும்போதே தொடர்ந்து கணிக்கப்படுகின்றன.',
        },
        {
          name: 'சாதனத்திலேயே செயலாக்கம்',
          text: 'கேமராப் படங்கள் அந்தச் சாதனத்திலேயே கணிக்கப்படுகின்றன. அவை எந்த சர்வருக்கும், எங்களுக்கும் அனுப்பப்படுவதில்லை.',
        },
        {
          name: 'இணையத்தைச் சார்ந்ததல்ல',
          text: 'நிறுவிய பின் Android செயலி இணையம் இல்லாமல் இயங்கும்.',
        },
      ],
    },
    industries: {
      title: 'ஒரே தொழில்நுட்பம். பல துறைகள்.',
      lead: 'பயன்படுத்துபவர்களுக்கும், அதன் பின்னால் உள்ள வணிகத்திற்கும் ஏற்ப அமைக்கப்படும் ஒரே தளம்.',
      see: 'தீர்வைப் பார்க்க',
      of: {
        schools: {
          title: 'வகுப்பை எழுந்து இயங்க வைக்கும் பாடங்கள்',
          text: 'கணிதமும் மொழிகளும்: முழு உடலாலும் பதில் சொல்லலாம், தமிழில் அல்லது ஆங்கிலத்தில்.',
          alt: 'பெரிய திரையில் கற்றல் செயல்பாடு உள்ள வகுப்பறை',
        },
        'play-areas': {
          title: 'புதிய இயந்திரங்கள் இல்லாமல் ஒரு புதிய பொழுதுபோக்கு',
          text: 'குறுகிய கட்டணச் சுற்றுகளால் வரிசை நகர்ந்துகொண்டே இருக்கும்; தளத்தின் ஒரு மூலை போதும்.',
          alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
        },
        malls: {
          title: 'வருபவர்கள் நின்று பார்க்க ஒரு காரணம்',
          text: 'வளாகத்தின் நடுவே கிரிக்கெட்: ஒருவர் ஆட, மற்றவர்கள் பார்த்தபடி தங்கள் முறைக்குக் காத்திருக்கிறார்கள்.',
          alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
        },
        events: {
          title: 'ஒரே வாகனத்தில் வந்து சேரும் பொழுதுபோக்கு',
          text: 'திருமணம், பிறந்தநாள், அறிமுக விழா, கண்காட்சி: விருந்தினர்கள் வரும் முன்பே தயார்.',
          alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
        },
        corporate: {
          title: 'எல்லோரும் பங்கேற்கும் குழு நிகழ்வுகள்',
          text: 'துறைகளுக்கிடையிலான போட்டிகள், கண்காட்சி அரங்குகள், அலுவலக நிகழ்வுகள்; மைதானமோ பயிற்சியோ தேவையில்லை.',
          alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
        },
        home: {
          title: 'உங்களிடம் உள்ள டிவியிலேயே உடலியக்க விளையாட்டு',
          text: 'விளையாட்டு, சாகசம், நடனம், கற்றல்: குழந்தைகள், பெற்றோர், தாத்தா பாட்டி எல்லோருக்கும்.',
          alt: 'டிவியில் விளையாட்டு ஓடும் வரவேற்பறை',
        },
      },
    },
    experiences: {
      title: 'ஆறு அனுபவங்கள், ஒரே நிறுவல்',
      lead: 'விளையாடுபவர் பார்ப்பதைப் போலவே, மென்பொருளில் பதிவு செய்யப்பட்டவை. ஒரு நேரத்தில் ஒருவர் விளையாட, மற்றவர்கள் பார்த்து உற்சாகப்படுத்தலாம்.',
      choose: 'ஓர் அனுபவத்தைத் தேர்ந்தெடுக்க',
      how: 'விளையாடும் முறை',
      places: 'பொருத்தமான இடங்கள்',
      see: 'இந்த அனுபவம் பற்றி',
      all: 'ஆறையும் ஒப்பிட',
      live: 'உங்கள் கேமராவுடன் முயன்று பார்க்க',
      liveText: 'உங்கள் உலாவியில் நேரடியாக; எதையும் நிறுவ வேண்டாம்.',
    },
    business: {
      title: 'உங்கள் அடுத்த தொழிலை ஊடாடும் பொழுதுபோக்கைக் கொண்டு உருவாக்குங்கள்.',
      lead: 'எடுத்துச் செல்லக்கூடிய ஒரு தொகுப்பு முதல் ஒரு பகுதி முழுவதற்குமான விநியோகம் வரை. விதிமுறைகள் ஒவ்வொன்றுக்கும் தனியாகப் பேசி முடிவு செய்யப்படும்.',
      list: [
        {
          name: 'நிலையம் நடத்துதல்',
          text: 'உங்கள் சொந்த இடத்தில் அல்லது வாடகை இடத்தில் கட்டண நிலையங்களை நடத்துங்கள்.',
        },
        {
          name: 'வாடகைக்கு விடுதல்',
          text: 'எடுத்துச் செல்லக்கூடிய ஒரே தொகுப்பை நிகழ்ச்சிகள், பள்ளிகள், நிறுவனங்களுக்குக் கொண்டு செல்லுங்கள்.',
        },
        {
          name: 'விநியோகமும் நிறுவலும்',
          text: 'உங்கள் பகுதியில் விற்பனை செய்து, நிறுவி, ஆதரவளியுங்கள்.',
        },
      ],
      go: 'வணிக வாய்ப்புகளைப் பார்க்க',
      alt: 'ஊடாடும் விளையாட்டு நிலையத்தில் வருபவர்களை வரவேற்கும் ஆபரேட்டர்',
      adds: {
        title: 'உபகரணங்கள் தொடர்ந்து பயன்பட உதவுபவை',
        list: [
          {
            name: 'ஒரே நாளில் பல பயன்கள்',
            text: 'காலையில் பாடங்கள், மதியம் விளையாட்டு, மாலையில் விழா.',
          },
          {
            name: 'மீண்டும் பயன்படும் உபகரணங்கள்',
            text: 'வழக்கமான திரைகளும் கேமராக்களும்; திட்டம் மாறினாலும் பயன் குறையாது.',
          },
          {
            name: 'நிகழ்ச்சிக்கு ஏற்ற வடிவமைப்பு',
            text: 'அதன் பெயர், சின்னம், அன்றைய சிறந்த புள்ளிகள் திரையில்.',
          },
          {
            name: 'ஒரே செயலியில் ஆறு அனுபவங்கள்',
            text: 'உபகரணங்களை மாற்றாமல் விளையாட்டிலிருந்து கற்றலுக்கும் நடனத்திற்கும் மாறலாம்.',
          },
        ],
      },
    },
    hardware: {
      title: 'ஒரு மூலையிலிருந்து ஓர் அரங்கம் வரை, மூன்று அமைப்புகள்',
      lead: 'இடம், வெளிச்சம், வருபவர்களின் எண்ணிக்கை ஆகியவற்றிற்கு ஏற்பத் திட்டமிடப்படும்.',
      rows: {
        space: 'இடம்',
        screen: 'திரை',
        setup: 'அமைக்கும் நேரம், திட்டமிடலுக்கான மதிப்பு',
        power: 'மின்சாரம்',
        needs: 'உத்தேச உபகரணங்கள்',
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
        },
      ],
      note: 'இவை முன்மொழியப்படும் அமைப்புகள். புரொஜெக்டர், LED அமைப்புகள் இடத்தைச் சரிபார்த்த பிறகு உறுதி செய்யப்படும்.',
      go: 'அமைப்புகளை ஒப்பிட',
    },
    steps: {
      title: 'காலியான இடத்திலிருந்து முதல் விளையாட்டு வரை, மூன்று படிகள்',
      list: [
        {
          name: 'திரையையும் கேமராவையும் நிறுவுதல்',
          text: 'காலியான தளத்தின் ஒரு முனையில் திரை; விளையாடுபவரை நோக்கி மார்பளவு உயரத்தில் கேமரா.',
        },
        {
          name: '{brand}-ஐ இணைத்தல்',
          text: 'மென்பொருள் டிவியில் அல்லது கணினியில் இயங்கும். கேமராவாகப் பயன்படும் ஃபோன் ஒரு குறியீட்டை ஸ்கேன் செய்து இணையும்.',
        },
        {
          name: 'அனுபவங்களைத் தொடங்குதல்',
          text: 'ஓர் அனுபவத்தையோ பலவற்றின் சுழற்சியையோ தேர்ந்தெடுங்கள். கையை உயர்த்தினால் விளையாட்டு தொடங்கும்.',
        },
      ],
    },
    end: {
      title: 'உங்கள் இடத்தை மாற்றத் தயாரா?',
      lead: 'இடம், மக்கள், நாள் பற்றிச் சொல்லுங்கள். தெளிவான முன்மொழிவுடன் பதில் தருகிறோம்.',
    },
  },
};
