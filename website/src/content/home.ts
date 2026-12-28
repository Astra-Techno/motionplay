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
  readonly experiences: { title: string; lead: string; how: string; places: string; all: string };
  readonly business: {
    title: string;
    lead: string;
    list: readonly Named[];
    go: string;
    alt: string;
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
  readonly steps: { title: string; list: readonly Named[]; note: string };
  readonly benefits: { title: string; list: readonly Named[] };
  readonly proof: {
    title: string;
    lead: string;
    honest: string;
    choose: string;
    live: string;
    liveText: string;
  };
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
          name: 'Camera-based body tracking',
          text: 'Nothing to wear, hold, charge or hand back. The next player simply steps in.',
        },
        {
          name: 'Interaction in real time',
          text: 'Jumps, steps, swings and raised hands are read continuously while people play.',
        },
        {
          name: 'Flexible display options',
          text: 'Runs today on an Android TV. Projection and LED configurations are planned for each site.',
        },
        {
          name: 'Processing on the spot',
          text: 'Camera pictures are read on the device itself. They are not stored and not sent anywhere.',
        },
        {
          name: 'Works without internet',
          text: 'Once installed, the Android app plays offline. A TV and a phone only need the same local network.',
        },
        {
          name: 'Reusable installation',
          text: 'One set of equipment serves every experience, and new ones arrive as software.',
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
          text: 'Students answer questions in maths and languages by walking to the right board and raising a hand, in Tamil or English.',
          alt: 'A classroom with a large screen showing a learning activity',
        },
        'play-areas': {
          title: 'A new attraction without new machinery',
          text: 'Adventure, sport and dance on one screen, in short paid rounds that keep a queue moving.',
          alt: 'An indoor play area with a motion gaming station',
        },
        malls: {
          title: 'Give visitors a reason to stop',
          text: 'Permanent installations, weekend tournaments and seasonal attractions that draw a crowd around one screen.',
          alt: 'A mall atrium with a large interactive cricket attraction',
        },
        events: {
          title: 'Entertainment that arrives in one vehicle',
          text: 'For weddings, birthdays, launches and exhibitions, with the name and logo of the event on the screen.',
          alt: 'An event hall with a projected interactive game and guests around it',
        },
        corporate: {
          title: 'Team events people take part in',
          text: 'Contests between departments, booth attractions and office events that need no sports ground and no training.',
          alt: 'An office lounge with colleagues around an interactive game',
        },
        home: {
          title: 'Active play on the TV you already have',
          text: 'Sport, adventure, dance and learning for the whole family, with an Android phone as the camera.',
          alt: 'A living room with a game on the television',
        },
      },
    },
    experiences: {
      title: 'Six experiences, one installation',
      lead: 'Recorded in the software, exactly as players see it.',
      how: 'Played by',
      places: 'Suited to',
      all: 'Explore all experiences',
    },
    business: {
      title: 'Build your next business around interactive entertainment.',
      lead: 'Seven ways to work with us, from a single portable set to a region of your own. Terms are agreed case by case.',
      list: [
        {
          name: 'Pay-per-play gaming stations',
          text: 'Paid rounds in a venue with regular visitors.',
        },
        {
          name: 'Entertainment centre installations',
          text: 'A permanent attraction inside an existing play or sports centre.',
        },
        { name: 'Portable event rental', text: 'One set of equipment, booked by the day.' },
        { name: 'School activity packages', text: 'Activity days, or an installation that stays.' },
        {
          name: 'Shopping mall attractions',
          text: 'Atrium installations, tournaments and seasons.',
        },
        {
          name: 'Sponsored brand activations',
          text: 'An experience that carries the sponsor’s name through a campaign.',
        },
        {
          name: 'Regional distribution',
          text: 'Sales, installation and first support in your region.',
        },
      ],
      go: 'Discover business opportunities',
      alt: 'An operator welcoming visitors at an interactive gaming station',
    },
    hardware: {
      title: 'Three configurations, from a corner to an arena',
      lead: 'Planned around the space, the light and the number of visitors.',
      rows: {
        space: 'Space',
        screen: 'Display',
        setup: 'Setup',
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
      note: 'Proposed configurations. A TV with a phone as the camera has been tried by us; projector and LED configurations are checked for each site before anything is promised.',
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
      note: 'Different configurations need different equipment and setup.',
    },
    benefits: {
      title: 'What it brings to a business',
      list: [
        {
          name: 'A new offering',
          text: 'Something your visitors have not seen at the place next door.',
        },
        {
          name: 'Flexible commercial models',
          text: 'Pay per play, rental, licence or sponsorship, alone or combined.',
        },
        {
          name: 'Reusable equipment',
          text: 'Standard screens and cameras that keep their use when plans change.',
        },
        {
          name: 'Several experiences per installation',
          text: 'Change from cricket to dance in seconds, without moving anything.',
        },
        { name: 'Active participation', text: 'Visitors take part with the whole body.' },
        {
          name: 'Educational use',
          text: 'Activities in two languages, and questions that teachers write themselves.',
        },
        {
          name: 'Made to fit an event',
          text: 'Event name, logo, chosen experiences and the day’s best scores on the screen.',
        },
        {
          name: 'A growing catalogue',
          text: 'Further experiences are added as software updates.',
        },
      ],
    },
    proof: {
      title: 'See it for yourself',
      lead: 'Choose a recording, or step in front of your own camera.',
      honest:
        'All recordings come from the software itself. Pictures of installations are concept pictures and marked as such. Footage of players follows when the people in it have agreed.',
      choose: 'Recordings',
      live: 'Try the live body tracking',
      liveText: 'In your browser, with your camera. The picture stays on your device.',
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
          name: 'கேமராவழி உடல் அசைவுக் கண்காணிப்பு',
          text: 'அணியவோ, பிடிக்கவோ, சார்ஜ் செய்யவோ எதுவும் இல்லை. அடுத்தவர் முன்னே வந்து நின்றால் போதும்.',
        },
        {
          name: 'உடனடி எதிர்வினை',
          text: 'குதித்தல், நகர்தல், வீசுதல், கை உயர்த்துதல் எல்லாம் விளையாடும்போதே தொடர்ந்து கணிக்கப்படுகின்றன.',
        },
        {
          name: 'பல வகைத் திரைகள்',
          text: 'இன்று Android TV-யில் இயங்குகிறது. புரொஜெக்டர், LED அமைப்புகள் ஒவ்வொரு இடத்திற்கும் ஏற்பத் திட்டமிடப்படும்.',
        },
        {
          name: 'சாதனத்திலேயே செயலாக்கம்',
          text: 'கேமராப் படங்கள் அந்தச் சாதனத்திலேயே கணிக்கப்படுகின்றன. அவை சேமிக்கப்படுவதில்லை; எங்கும் அனுப்பப்படுவதில்லை.',
        },
        {
          name: 'இணையம் இல்லாமலும் இயங்கும்',
          text: 'நிறுவிய பின் Android செயலிக்கு இணையம் தேவையில்லை. டிவியும் ஃபோனும் ஒரே உள்ளூர் நெட்வொர்க்கில் இருந்தால் போதும்.',
        },
        {
          name: 'மீண்டும் பயன்படுத்தக்கூடிய அமைப்பு',
          text: 'ஒரே உபகரணத் தொகுப்பு எல்லா அனுபவங்களுக்கும் போதும். புதியவை மென்பொருளாக வந்து சேரும்.',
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
          text: 'கணிதம், மொழிக் கேள்விகளுக்கு மாணவர்கள் சரியான பலகைக்கு நடந்து சென்று கையை உயர்த்திப் பதிலளிக்கிறார்கள்; தமிழில் அல்லது ஆங்கிலத்தில்.',
          alt: 'பெரிய திரையில் கற்றல் செயல்பாடு உள்ள வகுப்பறை',
        },
        'play-areas': {
          title: 'புதிய இயந்திரங்கள் இல்லாமல் ஒரு புதிய ஈர்ப்பு',
          text: 'சாகசம், விளையாட்டு, நடனம்: எல்லாம் ஒரே திரையில், வரிசை நகரும்படி குறுகிய கட்டணச் சுற்றுகளாக.',
          alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
        },
        malls: {
          title: 'வருபவர்கள் நின்று பார்க்க ஒரு காரணம்',
          text: 'நிரந்தர நிறுவல்கள், வார இறுதிப் போட்டிகள், பருவகால ஈர்ப்புகள்: ஒரே திரையைச் சுற்றிக் கூட்டம் சேரும்.',
          alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
        },
        events: {
          title: 'ஒரே வாகனத்தில் வந்து சேரும் பொழுதுபோக்கு',
          text: 'திருமணம், பிறந்தநாள், அறிமுக விழா, கண்காட்சி: நிகழ்ச்சியின் பெயரும் சின்னமும் திரையில் தோன்றும்.',
          alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
        },
        corporate: {
          title: 'எல்லோரும் பங்கேற்கும் குழு நிகழ்வுகள்',
          text: 'துறைகளுக்கிடையிலான போட்டிகள், கண்காட்சி அரங்குகள், அலுவலக நிகழ்வுகள்; மைதானமோ பயிற்சியோ தேவையில்லை.',
          alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
        },
        home: {
          title: 'உங்களிடம் உள்ள டிவியிலேயே உடலியக்க விளையாட்டு',
          text: 'முழுக் குடும்பத்திற்கும் விளையாட்டு, சாகசம், நடனம், கற்றல்; Android ஃபோனே கேமரா.',
          alt: 'டிவியில் விளையாட்டு ஓடும் வரவேற்பறை',
        },
      },
    },
    experiences: {
      title: 'ஆறு அனுபவங்கள், ஒரே நிறுவல்',
      lead: 'விளையாடுபவர் பார்ப்பதைப் போலவே, மென்பொருளில் பதிவு செய்யப்பட்டவை.',
      how: 'விளையாடும் முறை',
      places: 'பொருத்தமான இடங்கள்',
      all: 'எல்லா அனுபவங்களையும் பார்க்க',
    },
    business: {
      title: 'உங்கள் அடுத்த தொழிலை ஊடாடும் பொழுதுபோக்கைக் கொண்டு உருவாக்குங்கள்.',
      lead: 'எடுத்துச் செல்லக்கூடிய ஒரு தொகுப்பு முதல் ஒரு பகுதி முழுவதற்குமான விநியோகம் வரை, எங்களுடன் இணைய ஏழு வழிகள். விதிமுறைகள் ஒவ்வொன்றுக்கும் தனியாகப் பேசி முடிவு செய்யப்படும்.',
      list: [
        {
          name: 'கட்டண விளையாட்டு நிலையங்கள்',
          text: 'தொடர்ந்து மக்கள் வரும் இடத்தில் கட்டணச் சுற்றுகள்.',
        },
        {
          name: 'பொழுதுபோக்கு மைய நிறுவல்கள்',
          text: 'ஏற்கனவே உள்ள மையத்திற்குள் ஒரு நிரந்தர ஈர்ப்பு.',
        },
        { name: 'நிகழ்ச்சி வாடகை', text: 'ஒரே உபகரணத் தொகுப்பு, நாள் வாடகைக்கு.' },
        { name: 'பள்ளிச் செயல்பாட்டுத் தொகுப்புகள்', text: 'செயல்பாட்டு நாட்கள் அல்லது நிரந்தர நிறுவல்.' },
        { name: 'வணிக வளாக ஈர்ப்புகள்', text: 'மைய அரங்க நிறுவல்கள், போட்டிகள், பண்டிகைக் காலங்கள்.' },
        {
          name: 'விளம்பரதாரர் நிகழ்வுகள்',
          text: 'ஒரு பிரசாரம் முழுவதும் விளம்பரதாரரின் பெயரைத் தாங்கும் அனுபவம்.',
        },
        { name: 'பிராந்திய விநியோகம்', text: 'உங்கள் பகுதியில் விற்பனை, நிறுவல், முதல்நிலை ஆதரவு.' },
      ],
      go: 'வணிக வாய்ப்புகளைப் பார்க்க',
      alt: 'ஊடாடும் விளையாட்டு நிலையத்தில் வருபவர்களை வரவேற்கும் இயக்குநர்',
    },
    hardware: {
      title: 'ஒரு மூலையிலிருந்து ஓர் அரங்கம் வரை, மூன்று அமைப்புகள்',
      lead: 'இடம், வெளிச்சம், வருபவர்களின் எண்ணிக்கை ஆகியவற்றிற்கு ஏற்பத் திட்டமிடப்படும்.',
      rows: {
        space: 'இடம்',
        screen: 'திரை',
        setup: 'அமைக்கும் நேரம்',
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
          power: 'மின் பொறியாளரால் திட்டமிடப்படும்',
          needs: 'LED சுவர், கணினி, கேமரா, ஒலி அமைப்பு, தடுப்புகள்',
        },
      ],
      note: 'இவை முன்மொழியப்படும் அமைப்புகள். ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பை நாங்கள் பயன்படுத்திப் பார்த்துள்ளோம்; புரொஜெக்டர், LED அமைப்புகள் ஒவ்வொரு இடத்திலும் சரிபார்த்த பிறகே உறுதி செய்யப்படும்.',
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
      note: 'அமைப்பைப் பொறுத்து உபகரணங்களும் நிறுவும் முறையும் மாறும்.',
    },
    benefits: {
      title: 'ஒரு வணிகத்திற்கு இது தருவது',
      list: [
        { name: 'புதிய சேவை', text: 'பக்கத்து இடத்தில் உங்கள் வாடிக்கையாளர் பார்த்திராத ஒன்று.' },
        {
          name: 'நெகிழ்வான வணிக மாதிரிகள்',
          text: 'விளையாட்டுக்குக் கட்டணம், வாடகை, உரிமம், விளம்பரதாரர்: தனியாகவோ சேர்த்தோ.',
        },
        {
          name: 'மீண்டும் பயன்படும் உபகரணங்கள்',
          text: 'வழக்கமான திரைகளும் கேமராக்களும்; திட்டம் மாறினாலும் பயன் குறையாது.',
        },
        {
          name: 'ஒரே நிறுவலில் பல அனுபவங்கள்',
          text: 'எதையும் நகர்த்தாமல் சில விநாடிகளில் கிரிக்கெட்டிலிருந்து நடனத்திற்கு மாறலாம்.',
        },
        { name: 'செயலில் பங்கேற்பு', text: 'வருபவர்கள் முழு உடலாலும் பங்கேற்கிறார்கள்.' },
        {
          name: 'கல்விப் பயன்பாடு',
          text: 'இரு மொழிகளில் செயல்பாடுகள்; ஆசிரியர்களே எழுதும் கேள்விகள்.',
        },
        {
          name: 'நிகழ்ச்சிக்கு ஏற்ற வடிவமைப்பு',
          text: 'நிகழ்ச்சியின் பெயர், சின்னம், தேர்ந்தெடுத்த அனுபவங்கள், அன்றைய சிறந்த புள்ளிகள் திரையில்.',
        },
        { name: 'வளரும் தொகுப்பு', text: 'மேலும் அனுபவங்கள் மென்பொருள் புதுப்பிப்புகளாகச் சேரும்.' },
      ],
    },
    proof: {
      title: 'நீங்களே பாருங்கள்',
      lead: 'ஒரு பதிவைத் தேர்ந்தெடுங்கள், அல்லது உங்கள் கேமராவின் முன் நின்று பாருங்கள்.',
      honest:
        'எல்லாப் பதிவுகளும் மென்பொருளிலிருந்தே எடுக்கப்பட்டவை. நிறுவல்களின் படங்கள் கருத்துப் படங்கள்; அவ்வாறே குறிக்கப்பட்டுள்ளன. விளையாடுபவர்களின் காணொளிகள் அவர்களின் ஒப்புதலுக்குப் பிறகு சேர்க்கப்படும்.',
      choose: 'பதிவுகள்',
      live: 'நேரடி அசைவுக் கண்காணிப்பை முயன்று பார்க்க',
      liveText: 'உங்கள் உலாவியில், உங்கள் கேமராவுடன். படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
    },
    end: {
      title: 'உங்கள் இடத்தை மாற்றத் தயாரா?',
      lead: 'இடம், மக்கள், நாள் பற்றிச் சொல்லுங்கள். தெளிவான முன்மொழிவுடன் பதில் தருகிறோம்.',
    },
  },
};
