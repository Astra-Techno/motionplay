import type { ExperienceId } from '../../experiences';
import type { Local } from '../../i18n';
import type { PageFrame } from '../solution';

interface EventsText extends PageFrame {
  readonly kinds: {
    readonly title: string;
    readonly heads: readonly [string, string, string];
    /** Occasion, what guests do, the experiences for it, the size it needs. */
    readonly of: readonly {
      readonly name: string;
      readonly text: string;
      readonly play: readonly ExperienceId[];
      readonly size: string;
    }[];
  };
  /** One evening, from hour to hour: the programme of the host, and what the set does meanwhile. */
  readonly evening: {
    readonly title: string;
    readonly text: string;
    readonly from: number;
    readonly till: number;
    readonly rows: readonly {
      readonly name: string;
      /** From, till, what. `on`: guests play. */
      readonly parts: readonly (readonly [number, number, string, 'on' | 'off' | 'work'])[];
    }[];
    readonly note: string;
    readonly go: string;
  };
  readonly clip: {
    readonly title: string;
    readonly text: string;
    readonly alt: string;
    readonly points: readonly (readonly [string, string])[];
  };
  readonly contest: { readonly title: string; readonly cricket: string; readonly run: string };
  readonly hall: { readonly title: string; readonly rows: readonly (readonly [string, string])[] };
}

export const events: Local<EventsText> = {
  en: {
    hero: {
      title: 'Portable entertainment that guests take part in',
      lead: 'For weddings, birthdays, company evenings and exhibitions. One guest plays while the others watch and cheer, and nobody needs practice.',
      alt: 'An event hall with a projected interactive game and guests around it',
      facts: [
        ['One van', 'brings screen, camera and sound'],
        ['Two people', 'set it up in a few hours'],
        ['One operator', 'looks after it until it is packed'],
        ['20 to 30 turns', 'in an hour without gaps'],
      ],
    },
    kinds: {
      title: 'What is the occasion?',
      heads: ['What guests do', 'Experiences', 'Floor'],
      of: [
        {
          name: 'Weddings',
          text: 'A dance corner next to the reception, with the names of the couple on the screen.',
          play: ['dance-studio', 'dance-twin'],
          size: '3 x 3 m',
        },
        {
          name: 'Birthdays',
          text: 'Short games for mixed ages. It begins gently and leaves the contest for later.',
          play: ['skybound', 'cricket'],
          size: '3 x 3 m',
        },
        {
          name: 'Company evenings',
          text: 'A contest between tables, with a final before dinner.',
          play: ['cricket', 'wall-volley'],
          size: '5 x 6 m',
        },
        {
          name: 'Exhibitions and launches',
          text: 'A loop that runs without a host at the controls, all under your logo.',
          play: ['skybound', 'cricket', 'wall-volley'],
          size: '3 x 3 m or more',
        },
      ],
    },
    evening: {
      title: 'It fills the hours between your programme',
      text: 'A band or a speaker needs the whole hall at a fixed hour. This set runs before, between and after, and stops when the speeches begin.',
      from: 15,
      till: 23,
      rows: [
        {
          name: 'Your programme',
          parts: [
            [18, 19, 'Guests arrive', 'off'],
            [19, 20, 'Ceremony, speeches', 'work'],
            [20, 21.5, 'Dinner', 'off'],
            [21.5, 22.5, 'Music', 'off'],
          ],
        },
        {
          name: 'Our set',
          parts: [
            [15, 18, 'Set-up and test', 'work'],
            [18, 19, 'Play', 'on'],
            [19, 20, 'Quiet', 'off'],
            [20, 22.5, 'Play, then the final', 'on'],
            [22.5, 23, 'Pack', 'work'],
          ],
        },
      ],
      note: 'An example for a reception with projection.',
      go: 'Plan your own event',
    },
    clip: {
      title: 'A dance clip that belongs to the guest',
      text: 'In Dance Twin Studio a guest dances to a song of the evening while a character copies every move.',
      alt: 'Dance Twin Studio: a dancer and the character that copies the movement',
      points: [
        [
          '15, 30 or 60 seconds',
          'Recorded only when the guest asks, on sets that support recording. We confirm this for your set beforehand.',
        ],
        [
          'Your own song',
          'A song file of yours can be added. The rights to it are the organiser’s responsibility.',
        ],
        ['With consent', 'Everybody in the picture agrees first, and a parent for every child.'],
      ],
    },
    contest: {
      title: 'And something to win',
      cricket:
        'Six balls for each guest. The best score of the evening is the target for the next one.',
      run: 'For younger guests with energy to spare, away from the dining tables.',
    },
    offers: {
      title: 'Hired by the day, or part of your own offer',
      rows: [
        ['Day hire', 'One set with an operator and your choice of experiences.'],
        ['Exhibition stand', 'One set for all days of the fair.'],
        ['Launch or campaign', 'A set, and an agreed amount of content made for the brand.'],
        ['Planner cooperation', 'Repeated bookings, or a set that your own team learns to run.'],
      ],
    },
    hall: {
      title: 'What we ask about the hall',
      rows: [
        ['Screen', 'Projection of 100 to 150 inches, or a TV of up to 65 inches'],
        ['Floor', 'About 5 x 6 metres for projection, about 3 x 3 with a TV'],
        ['Light', 'Curtains closed and no stage light on the screen. In daylight a TV is better'],
        ['Power', 'Two sockets on one circuit; a battery backup where the hall uses a generator'],
        ['Clothes', 'Dancing suits formal clothes best. High heels come off before playing'],
        ['Outdoors', 'Not in daylight, wind or rain. A covered place after dark may work'],
      ],
    },
    needs: {
      title: 'What makes entertainment at an event difficult',
      list: [
        [
          'Guests of every age, and many are strangers',
          'Whoever raises a hand has begun. The others have something to watch and to talk about.',
        ],
        [
          'The Wi-Fi of the hall cannot be relied on',
          'The games need no internet. TV and phone talk to each other through a small router of their own.',
        ],
        [
          'Things that are handed round get lost',
          'Guests hold nothing and wear nothing. In the cricket game they swing empty hands.',
        ],
        [
          'Not everybody wants to be photographed',
          'Ordinary play keeps no picture. The photos of Skybound’s party mode can be switched off before the first guest arrives.',
        ],
      ],
    },
    also: [
      {
        id: 'wall-volley',
        text: 'Two teams in turn, with names: the bride’s side against the groom’s.',
      },
      {
        id: 'paint-your-world',
        text: 'Guests paint around the name of the occasion, for a wedding, a birthday or a launch. New, and so far tried only on computers.',
      },
    ],
    run: {
      title: 'From your first call to the empty corner',
      steps: [
        [
          'Some days before',
          'You send photos of the corner, the name for the screen and a logo. We agree the games and the hours.',
        ],
        [
          'Set-up',
          'The screen, the camera and the floor line are in place and tested before guests arrive.',
        ],
        [
          'While guests play',
          'The operator calls the next one, keeps the floor clear and turns the sound off for the speeches.',
        ],
        [
          'Afterwards',
          'Names and scores are cleared from the set. Packing takes about half an hour.',
        ],
      ],
      limits: [
        'The day hire is a proposed offer. Every event is agreed in writing first.',
        'We have tried a TV with a phone as the camera on real devices. Projection is designed for, not yet verified by us.',
        'The app is a preview. Please do not make it the only item of your programme.',
        'Songs of your own need the usual permissions for music at events.',
      ],
    },
    related: [
      ['/business/event-partner/', 'For event planners', 'Add motion games to your own service'],
      ['/hardware/', 'Screens and floor plans', 'TV, projection and LED wall, to scale'],
      ['/solutions/corporate/', 'Games for team days', 'Formats for offices and booths'],
      ['/camera-privacy/', 'How the camera is used', 'With a ready notice for your guests'],
      [
        '/faq/#business',
        'Questions about the business',
        'Your event, turns in an hour, where to see it',
      ],
    ],
    guides: [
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
      title: 'What hosts and planners ask',
      list: [
        {
          q: 'We expect 500 guests. Can everybody play?',
          a: 'No. One guest plays at a time. At a large wedding most people will watch and cheer. If you want many to take part, plan more hours or ask us about a second set.',
        },
        {
          q: 'How do guests receive their dance clip?',
          a: 'The clip is saved on the device that ran the studio and handed over from there. With a TV and a phone as its camera, the clip shows only the character; to be in it themselves, guests dance in front of the phone or tablet that runs the studio.',
        },
        {
          q: 'Are delivery, set-up and an operator included?',
          a: 'In the day hire that we propose, yes: the set, the set-up, one operator and the packing. How many hours and days it covers is written into the quotation.',
        },
        {
          q: 'Do you come to our town?',
          a: 'We work from Sivakasi in Tamil Nadu. Tell us the town and the date, and we answer whether we can come and what the journey adds to the price.',
        },
        {
          q: 'When is our date fixed?',
          a: 'Once the terms are agreed in writing. Distance, duration and the size of the screen decide the price.',
        },
      ],
    },
    form: {
      title: 'Ask about your date',
      lead: 'Give us the day, the town, the occasion and the number of guests.',
    },
  },
  ta: {
    hero: {
      title: 'விருந்தினர்கள் பங்கேற்கும் நடமாடும் பொழுதுபோக்கு',
      lead: 'திருமணம், பிறந்தநாள், நிறுவன விழா, கண்காட்சி ஆகியவற்றிற்கு. ஒருவர் விளையாட, மற்றவர்கள் பார்த்து உற்சாகப்படுத்துகிறார்கள்; முன்பயிற்சி தேவையில்லை.',
      alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
      facts: [
        ['ஒரே வேன்', 'திரை, கேமரா, ஒலி அமைப்பு அனைத்திற்கும்'],
        ['இரண்டு பேர்', 'சில மணி நேரத்தில் அமைப்பார்கள்'],
        ['ஓர் ஆபரேட்டர்', 'மீண்டும் பொதியும் வரை கவனித்துக்கொள்வார்'],
        ['20 முதல் 30 பேர்', 'இடைவெளி இல்லாத ஒரு மணி நேரத்தில்'],
      ],
    },
    kinds: {
      title: 'என்ன நிகழ்ச்சி?',
      heads: ['விருந்தினர்கள் செய்வது', 'அனுபவங்கள்', 'இடம்'],
      of: [
        {
          name: 'திருமணங்கள்',
          text: 'வரவேற்பு நடக்கும் இடத்தின் அருகில் ஒரு நடன மூலை, மணமக்களின் பெயர் திரையில்.',
          play: ['dance-studio', 'dance-twin'],
          size: '3 x 3 மீ',
        },
        {
          name: 'பிறந்தநாள் விழாக்கள்',
          text: 'பல வயதினருக்கும் குறுகிய விளையாட்டுகள்; எளிதில் தொடங்கி, போட்டி பிற்பகுதியில்.',
          play: ['skybound', 'cricket'],
          size: '3 x 3 மீ',
        },
        {
          name: 'நிறுவன விழாக்கள்',
          text: 'மேசைக்கு மேசை ஒரு போட்டி; இரவு உணவுக்கு முன் இறுதிச் சுற்று.',
          play: ['cricket', 'wall-volley'],
          size: '5 x 6 மீ',
        },
        {
          name: 'கண்காட்சிகளும் அறிமுகங்களும்',
          text: 'யாரும் இயக்கத் தேவையில்லாத சுழற்சி; எல்லாம் உங்கள் சின்னத்துடன்.',
          play: ['skybound', 'cricket', 'wall-volley'],
          size: '3 x 3 மீ அல்லது அதிகம்',
        },
      ],
    },
    evening: {
      title: 'உங்கள் நிகழ்ச்சிகளுக்கு இடைப்பட்ட நேரத்தை நிரப்புகிறது',
      text: 'இசைக்குழுவுக்கும் பேச்சாளருக்கும் குறிப்பிட்ட நேரத்தில் மண்டபம் முழுவதன் கவனமும் தேவை. இந்தத் தொகுப்பு அதற்கு முன்னும் இடையிலும் பின்னும் நடக்கும்; உரைகள் தொடங்கும்போது நிற்கும்.',
      from: 15,
      till: 23,
      rows: [
        {
          name: 'உங்கள் நிகழ்ச்சி',
          parts: [
            [18, 19, 'விருந்தினர் வருகை', 'off'],
            [19, 20, 'சடங்கு, உரைகள்', 'work'],
            [20, 21.5, 'விருந்து', 'off'],
            [21.5, 22.5, 'இசை', 'off'],
          ],
        },
        {
          name: 'எங்கள் தொகுப்பு',
          parts: [
            [15, 18, 'அமைத்தல், சோதனை', 'work'],
            [18, 19, 'விளையாட்டு', 'on'],
            [19, 20, 'அமைதி', 'off'],
            [20, 22.5, 'விளையாட்டு, இறுதிச் சுற்று', 'on'],
            [22.5, 23, 'பொதிதல்', 'work'],
          ],
        },
      ],
      note: 'புரொஜெக்டர் திரையுடன் ஒரு வரவேற்பு நிகழ்ச்சிக்கான எடுத்துக்காட்டு.',
      go: 'உங்கள் நிகழ்ச்சியைத் திட்டமிட',
    },
    clip: {
      title: 'விருந்தினருக்கே சொந்தமான ஒரு நடனக் காணொளி',
      text: 'Dance Twin Studio-வில் விருந்தினர் அன்றைய பாடலுக்கு ஆட, ஓர் அனிமேஷன் கதாபாத்திரம் ஒவ்வோர் அசைவையும் பின்பற்றுகிறது.',
      alt: 'Dance Twin Studio: ஆடுபவரும் அவரது அசைவைப் பின்பற்றும் கதாபாத்திரமும்',
      points: [
        [
          '15, 30 அல்லது 60 விநாடிகள்',
          'பதிவு வசதி உள்ள தொகுப்புகளில், விருந்தினர் கேட்டால் மட்டுமே பதிவாகும். உங்கள் தொகுப்பில் அது இயங்குமா என்பதை முன்கூட்டியே உறுதி செய்கிறோம்.',
        ],
        ['உங்கள் பாடல்', 'உங்கள் பாடல் கோப்பைச் சேர்க்கலாம். அதற்கான உரிமை நிகழ்ச்சி நடத்துபவரின் பொறுப்பு.'],
        [
          'ஒப்புதலுடன்',
          'படத்தில் உள்ள எல்லோரும் முதலில் ஒப்புக்கொள்ள வேண்டும்; குழந்தைக்குப் பெற்றோர் ஒப்புதல் தர வேண்டும்.',
        ],
      ],
    },
    contest: {
      title: 'வெல்வதற்கும் ஒன்று',
      cricket: 'ஒவ்வொருவருக்கும் ஆறு பந்துகள். அன்றைய சிறந்த புள்ளியே அடுத்தவரின் இலக்கு.',
      run: 'சுறுசுறுப்பான இளைய விருந்தினர்களுக்கு; உணவு மேசைகளிலிருந்து தள்ளி.',
    },
    offers: {
      title: 'நாள் வாடகை, அல்லது உங்கள் சேவையின் பகுதியாக',
      rows: [
        ['நாள் வாடகை', 'ஆபரேட்டருடன் ஒரு தொகுப்பு; நீங்கள் தேர்ந்தெடுக்கும் அனுபவங்கள்.'],
        ['கண்காட்சி அரங்கு', 'கண்காட்சி நாட்கள் முழுவதும் ஒரு தொகுப்பு.'],
        ['அறிமுகம் அல்லது பிரசாரம்', 'ஒரு தொகுப்பும், பிராண்டிற்கென உருவாக்க ஒப்புக்கொண்ட உள்ளடக்கமும்.'],
        ['ஒருங்கிணைப்பாளர் கூட்டணி', 'தொடர் முன்பதிவுகள், அல்லது உங்கள் குழுவே இயக்கக் கற்கும் ஒரு தொகுப்பு.'],
      ],
    },
    hall: {
      title: 'மண்டபத்தைப் பற்றி நாங்கள் கேட்பவை',
      rows: [
        ['திரை', '100 முதல் 150 அங்குலப் புரொஜெக்டர் திரை, அல்லது 65 அங்குலம் வரை டிவி'],
        ['தரை', 'புரொஜெக்டருக்குச் சுமார் 5 x 6 மீட்டர், டிவிக்குச் சுமார் 3 x 3 மீட்டர்'],
        [
          'வெளிச்சம்',
          'திரைச்சீலைகள் மூடப்பட்டு, மேடை விளக்கு திரையில் படாமல். பகல் வெளிச்சத்தில் டிவியே சிறந்தது',
        ],
        ['மின்சாரம்', 'ஒரே சர்க்யூட்டில் இரண்டு இணைப்புகள்; ஜெனரேட்டர் உள்ள மண்டபங்களில் பேட்டரி காப்பு'],
        ['உடை', 'விழா உடைகளுக்கு நடனமே மிகவும் பொருந்தும். உயரமான காலணிகளை விளையாடும் முன் கழற்ற வேண்டும்'],
        [
          'திறந்த வெளி',
          'பகல் வெளிச்சம், காற்று, மழையில் முடியாது. இருட்டிய பிறகு கூரையுள்ள இடத்தில் சாத்தியமாகலாம்',
        ],
      ],
    },
    needs: {
      title: 'ஒரு விழாவில் பொழுதுபோக்கை அமைப்பது ஏன் கடினம்',
      list: [
        [
          'எல்லா வயதினரும்; பலர் ஒருவரையொருவர் அறியாதவர்கள்',
          'கையை உயர்த்தினால் விளையாட்டு தொடங்கிவிடும். மற்றவர்களுக்குப் பார்க்கவும் பேசவும் ஒன்று கிடைக்கும்.',
        ],
        [
          'மண்டபத்தின் Wi-Fi-ஐ நம்ப முடியாது',
          'விளையாட்டுகளுக்கு இணையம் தேவையில்லை. டிவியும் ஃபோனும் தங்களுக்கான ஒரு சிறிய ரூட்டர் வழியாக இணைகின்றன.',
        ],
        [
          'கைமாறும் பொருட்கள் தொலைந்துபோகின்றன',
          'விருந்தினர்கள் எதையும் பிடிக்கவோ அணியவோ வேண்டாம். கிரிக்கெட்டிலும் வெறும் கைகளை வீசினால் போதும்.',
        ],
        [
          'எல்லோரும் படம் எடுக்கப்படுவதை விரும்புவதில்லை',
          'வழக்கமான விளையாட்டில் எந்தப் படமும் சேமிக்கப்படுவதில்லை. Skybound பார்ட்டி முறையின் படங்களை முதல் விருந்தினர் வரும் முன்பே அணைத்து வைக்கலாம்.',
        ],
      ],
    },
    also: [
      {
        id: 'wall-volley',
        text: 'பெயர்களுடன் மாறி மாறி விளையாடும் இரண்டு அணிகள்: மணமகள் வீட்டாரா, மணமகன் வீட்டாரா?',
      },
      {
        id: 'paint-your-world',
        text: 'திருமணம், பிறந்தநாள், அறிமுக விழா என நிகழ்ச்சியின் பெயரைச் சுற்றி விருந்தினர்கள் வரைவார்கள். புதியது; இதுவரை கணினிகளில் மட்டுமே சோதித்துள்ளோம்.',
      },
    ],
    run: {
      title: 'முதல் அழைப்பு முதல் மூலை மீண்டும் காலியாகும் வரை',
      steps: [
        [
          'சில நாட்களுக்கு முன்',
          'இடத்தின் படங்கள், திரையில் வர வேண்டிய பெயர், ஒரு சின்னம் ஆகியவற்றை அனுப்புங்கள். விளையாட்டுகளையும் நேரத்தையும் சேர்ந்து முடிவு செய்வோம்.',
        ],
        ['அமைத்தல்', 'விருந்தினர்கள் வரும் முன்பே திரை, கேமரா, தரைக் கோடு அமைக்கப்பட்டுச் சோதிக்கப்படும்.'],
        [
          'விருந்தினர்கள் விளையாடும்போது',
          'ஆபரேட்டர் அடுத்தவரை அழைத்து, தரையைக் காலியாக வைத்திருப்பார்; உரைகளின்போது ஒலியை நிறுத்துவார்.',
        ],
        [
          'முடிந்த பிறகு',
          'பெயர்களும் புள்ளிகளும் தொகுப்பிலிருந்து அழிக்கப்படும். பொதிய சுமார் அரை மணி நேரம் ஆகும்.',
        ],
      ],
      limits: [
        'நாள் வாடகை ஒரு முன்மொழிவு. ஒவ்வொரு நிகழ்ச்சியும் முதலில் எழுத்து வடிவில் ஒப்புக்கொள்ளப்படும்.',
        'ஃபோனைக் கேமராவாகக் கொண்ட டிவியை உண்மையான சாதனங்களில் சோதித்துள்ளோம். புரொஜெக்டருக்கு ஏற்ப வடிவமைத்துள்ளோம்; இன்னும் உறுதி செய்யவில்லை.',
        'செயலி ஒரு முன்னோட்டப் பதிப்பு. உங்கள் விழாவின் ஒரே நிகழ்ச்சியாக இதை வைக்க வேண்டாம்.',
        'உங்கள் சொந்தப் பாடல்களுக்கு, நிகழ்ச்சிகளில் இசைக்கான வழக்கமான அனுமதிகள் தேவை.',
      ],
    },
    related: [
      [
        '/business/event-partner/',
        'நிகழ்ச்சி ஏற்பாட்டாளர்களுக்கு',
        'உங்கள் சேவையில் அசைவு விளையாட்டுகளைச் சேர்க்க',
      ],
      ['/hardware/', 'திரைகளும் தள வரைபடங்களும்', 'டிவி, புரொஜெக்டர், LED சுவர்; ஒரே அளவுகோலில்'],
      [
        '/solutions/corporate/',
        'குழு நாட்களுக்கான விளையாட்டுகள்',
        'அலுவலகங்களுக்கும் கண்காட்சி அரங்குகளுக்கும்',
      ],
      ['/camera-privacy/', 'கேமரா பயன்படுத்தப்படும் விதம்', 'விருந்தினர்களுக்கான ஆயத்த அறிவிப்புடன்'],
      [
        '/faq/#business',
        'தொழில் பற்றிய கேள்விகள்',
        'உங்கள் நிகழ்ச்சி, ஒரு மணி நேரத்தில் எத்தனை பேர், எங்கே பார்ப்பது',
      ],
    ],
    guides: [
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
      title: 'விழா நடத்துபவர்கள் கேட்பவை',
      list: [
        {
          q: '500 விருந்தினர்கள் வருகிறார்கள். எல்லோரும் விளையாட முடியுமா?',
          a: 'முடியாது. ஒரு நேரத்தில் ஒருவரே விளையாட முடியும். பெரிய திருமணத்தில் பெரும்பாலானோர் பார்த்து உற்சாகப்படுத்துவார்கள். நிறையப் பேர் பங்கேற்க வேண்டுமென்றால் கூடுதல் நேரம் ஒதுக்குங்கள், அல்லது இரண்டாவது தொகுப்பு பற்றிக் கேளுங்கள்.',
        },
        {
          q: 'விருந்தினர்களுக்கு நடனக் காணொளி எப்படிக் கிடைக்கும்?',
          a: 'Studio இயங்கிய சாதனத்தில் காணொளி சேமிக்கப்பட்டு அங்கிருந்து தரப்படும். டிவிக்கு ஃபோன் கேமராவாக இருக்கும்போது காணொளியில் கதாபாத்திரம் மட்டுமே இருக்கும்; தாங்களும் இடம்பெற விரும்புபவர்கள் Studio இயங்கும் ஃபோன் அல்லது டேப்லெட்டின் முன் ஆட வேண்டும்.',
        },
        {
          q: 'கொண்டு வருவது, அமைப்பது, ஆபரேட்டர் எல்லாம் சேர்த்தா?',
          a: 'நாங்கள் முன்மொழியும் நாள் வாடகையில் ஆம்: தொகுப்பு, அமைத்தல், ஓர் ஆபரேட்டர், மீண்டும் பொதிதல். எத்தனை மணி நேரம், எத்தனை நாட்கள் என்பது விலைப்புள்ளியில் எழுதப்படும்.',
        },
        {
          q: 'எங்கள் ஊருக்கு வருவீர்களா?',
          a: 'நாங்கள் தமிழ்நாட்டின் சிவகாசியிலிருந்து இயங்குகிறோம். ஊரையும் தேதியையும் சொல்லுங்கள்; வர முடியுமா, பயணத்தால் விலை எவ்வளவு கூடும் என்று பதிலளிக்கிறோம்.',
        },
        {
          q: 'எங்கள் தேதி எப்போது உறுதியாகும்?',
          a: 'விதிமுறைகள் எழுத்து வடிவில் முடிவான பிறகு. தொலைவு, கால அளவு, திரையின் அளவு ஆகியவை விலையைத் தீர்மானிக்கும்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் தேதியைப் பற்றிக் கேளுங்கள்',
      lead: 'நாள், ஊர், நிகழ்ச்சி, விருந்தினர்களின் எண்ணிக்கை ஆகியவற்றைச் சொல்லுங்கள்.',
    },
  },
};
