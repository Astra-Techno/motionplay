import type { Local } from '../../i18n';
import type { PageFrame } from '../solution';

interface CorporateText extends PageFrame {
  /** Three ways to play it at work, compared line by line. */
  readonly formats: {
    readonly title: string;
    readonly lines: readonly [string, string, string, string];
    readonly of: readonly {
      readonly name: string;
      readonly text: string;
      readonly facts: readonly [string, string, string, string];
    }[];
  };
  readonly battle: {
    readonly title: string;
    readonly text: string;
    readonly teams: readonly [string, string];
    readonly round: string;
    readonly total: string;
    readonly note: string;
    readonly alt: string;
  };
  readonly booth: {
    readonly title: string;
    readonly text: string;
    readonly steps: readonly (readonly [string, string])[];
    readonly go: string;
  };
  readonly more: {
    readonly title: string;
    readonly cricket: string;
    readonly dance: string;
    readonly quiz: { readonly name: string; readonly text: string; readonly go: string };
  };
  readonly desk: {
    readonly title: string;
    readonly rows: readonly (readonly [string, string])[];
  };
}

/** Points of six rounds, three for each team: made up, and said so beneath. */
export const battleRounds: readonly (readonly [number, number])[] = [
  [18, 12],
  [9, 21],
  [23, 16],
];

export const corporate: Local<CorporateText> = {
  en: {
    hero: {
      title: 'A company tournament, held in the canteen',
      lead: 'Colleagues bat, rally and dance in front of a screen while their teams cheer. For team days, office events and exhibition booths.',
      alt: 'An office lounge with colleagues around an interactive game',
      facts: [
        ['One hour', 'for twenty colleagues, one turn each'],
        ['No kit', 'nobody changes clothes or prepares'],
        ['Its own network', 'and no software on company computers'],
        ['Nothing stored', 'of the camera picture in ordinary play'],
      ],
    },
    formats: {
      title: 'Choose the format, we bring the set',
      lines: ['Time', 'People', 'Space', 'You take home'],
      of: [
        {
          name: 'Lunch-break cup',
          text: 'Cricket rounds over several lunch breaks, with the final at the annual day.',
          facts: [
            'Four breaks of 40 minutes',
            'Teams of departments',
            'A corner of 3 x 3 m',
            'A table of all departments',
          ],
        },
        {
          name: 'Team evening',
          text: 'A contest first, dancing later. An operator runs the set, your host calls the teams.',
          facts: [
            'Half a day',
            '20 to 60 taking part',
            'A canteen of 5 x 6 m that can be darkened',
            'A shared story',
          ],
        },
        {
          name: 'Exhibition booth',
          text: 'A visitor plays under your logo while your colleague talks with the person who came along.',
          facts: [
            'All days of the fair',
            'One visitor at a time',
            '3 x 3 m with a large TV',
            'Rounds counted, no names kept',
          ],
        },
      ],
    },
    battle: {
      title: 'Accounts can beat engineering',
      text: 'In Wall Volley two teams send a different player each round and their points are added up. A quiet beginner’s points count as much as those of the office champion.',
      teams: ['Accounts', 'Engineering'],
      round: 'Round',
      total: 'Total',
      note: 'Example of a result after three rounds for each team.',
      alt: 'Wall Volley, recorded in the software: a player returns a ball against a wall of light',
    },
    booth: {
      title: 'On the booth, it runs without a host at the controls',
      text: 'Your event name and logo stay on the screen all day. One person watches the floor and talks.',
      steps: [
        ['It plays by itself', 'The experiences you choose are shown in turn.'],
        ['A visitor steps in', 'The game notices and explains itself.'],
        ['One round', 'A minute or two, with friends filming.'],
        ['The next one', 'The best scores of the day stay on the screen.'],
      ],
      go: 'How exhibition mode works',
    },
    more: {
      title: 'For the ones who never sign up for sports day',
      cricket: 'Six balls. A sheet at the end shows how each one was timed.',
      dance: 'The audience looks at the character, which makes the first step easier.',
      quiz: {
        name: 'A quiz about your own company',
        text: 'Write five questions on this website. Colleagues answer by walking to the right board.',
        go: 'Write the questions',
      },
    },
    desk: {
      title: 'For purchasing, IT and safety',
      rows: [
        ['Offer', 'In writing, with everything your purchasing department needs'],
        [
          'IT and data',
          'The set brings its own router. No accounts, no company computers, no camera picture stored',
        ],
        [
          'Room',
          'High enough to jump with raised arms, and away from meetings: cheering cannot be turned down',
        ],
        [
          'Taking part',
          'Voluntary, in flat shoes. Anyone unwell, injured or advised against exercise keeps the score',
        ],
      ],
    },
    offers: {
      title: 'For one afternoon or for the whole year',
      rows: [
        [
          'Team event',
          'A set and an operator for half a day or a day, with a timetable for the teams.',
        ],
        ['Competition series', 'Several dates at one office or at several, with the same rules.'],
        ['Booth attraction', 'A set for the days of the fair, under your name.'],
        ['Recreation room', 'A TV station that stays, with a licence for your own staff.'],
      ],
    },
    needs: {
      title: 'Why office games are hard to organise',
      list: [
        [
          'The office has no sports hall',
          'With a TV, 3 by 3 metres of a canteen, a lobby or a large meeting room are enough.',
        ],
        [
          'One person in HR has to do everything',
          'An operator brings the set and runs it. You name the teams and the times.',
        ],
        [
          'People work in shifts or at several offices',
          'The rounds can be spread over days and places. Your host notes the results, because sets do not share a scoreboard.',
        ],
      ],
    },
    also: [
      {
        id: 'wall-volley',
        text: 'The team game from above: two minutes for a turn, three rounds for each team.',
      },
      {
        id: 'skybound',
        text: 'An adventure run of sixty seconds with names and a top ten, for the break or the booth.',
      },
      {
        id: 'ring-rivals',
        text: 'Boxing against robots. Nobody hits a colleague. New, and not yet tried with a camera on real devices.',
      },
    ],
    run: {
      title: 'Before the day, on the day, and every day',
      steps: [
        [
          'Before',
          'We look at photos of the room with you: floor, light, sockets, and the way in.',
        ],
        [
          'Set-up',
          'The set is in place before the first team comes. Nothing is installed on your computers.',
        ],
        [
          'On the day',
          'Turns follow your timetable. Plan two to three minutes for each, with the change of players.',
        ],
        [
          'In a recreation room',
          'One of your people switches it on, looks at the floor in the morning and keeps the phone charged.',
        ],
      ],
      limits: [
        'We have no references from companies yet and would rather show you the set itself.',
        'We have tried a TV with a phone as the camera on real devices. Projection is designed for, not yet verified by us.',
        'The app is a preview, and its menus are in English.',
        'Use at a company event and in a recreation room is agreed in writing first.',
      ],
    },
    related: [
      ['/hardware/', 'Screens and floor plans', 'To see what fits into your room'],
      [
        '/solutions/events/',
        'Motion games for events',
        'Company evenings, launches and exhibitions',
      ],
      ['/camera-privacy/', 'How the camera is used', 'For your data protection officer'],
      ['/safety/', 'Safety guidelines', 'For whoever is responsible on the day'],
      ['/faq/', 'Questions and answers', 'About the games, devices and licence'],
    ],
    guides: [
      {
        to: '/guides/motion-gaming-for-events/',
        title: 'Motion games at an event',
        line: 'Turns in an hour, space, power, queue and staff',
      },
    ],
    faq: {
      title: 'What companies ask',
      list: [
        {
          q: 'There are 300 of us. Is one set enough?',
          a: 'For everybody to have a turn, no. The camera follows one player at a time. Let departments send players, spread the rounds over several days, or ask about a second set. Two sets do not share a scoreboard, so your host adds the results together.',
        },
        {
          q: 'Does it improve teamwork?',
          a: 'We have no study that says so. It gives people from different departments a reason to stand together for an hour.',
        },
        {
          q: 'Can we give a valuable prize to the best score?',
          a: 'We advise against tying a large prize to one score. Light, position and camera affect how well a movement is read. For a serious final, give everybody the same place and more than one attempt.',
        },
      ],
    },
    form: {
      title: 'Plan a team event',
      lead: 'Tell us the occasion, the number of colleagues, the room and some possible dates.',
    },
  },
  ta: {
    hero: {
      title: 'அலுவலக உணவகத்திலேயே ஒரு நிறுவனப் போட்டி',
      lead: 'சக ஊழியர்கள் திரையின் முன் கிரிக்கெட், வாலிபால், நடனம் ஆட, அவரவர் குழு உற்சாகப்படுத்துகிறது. குழு நாட்கள், அலுவலக விழாக்கள், கண்காட்சி அரங்குகளுக்கு.',
      alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
      facts: [
        ['ஒரு மணி நேரம்', 'இருபது பேருக்கு, ஆளுக்கு ஒரு சுற்று'],
        ['தனி உடை வேண்டாம்', 'தயாரிப்பும் தேவையில்லை'],
        ['தனி நெட்வொர்க்', 'நிறுவனக் கணினிகளில் மென்பொருள் இல்லை'],
        ['சேமிப்பு இல்லை', 'வழக்கமான விளையாட்டில் கேமராப் படம் வைக்கப்படுவதில்லை'],
      ],
    },
    formats: {
      title: 'வடிவத்தைத் தேர்ந்தெடுங்கள்; தொகுப்பை நாங்கள் கொண்டு வருகிறோம்',
      lines: ['நேரம்', 'பங்கேற்பவர்கள்', 'இடம்', 'உங்களுக்குக் கிடைப்பது'],
      of: [
        {
          name: 'மதிய இடைவேளைக் கோப்பை',
          text: 'பல மதிய இடைவேளைகளில் கிரிக்கெட் சுற்றுகள், ஆண்டு விழாவில் இறுதிப் போட்டி.',
          facts: [
            '40 நிமிடங்கள் வீதம் நான்கு இடைவேளைகள்',
            'துறைகளின் அணிகள்',
            '3 x 3 மீ மூலை',
            'எல்லாத் துறைகளின் புள்ளிப் பட்டியல்',
          ],
        },
        {
          name: 'குழு மாலை',
          text: 'முதலில் போட்டி, பிறகு நடனம். ஆபரேட்டர் தொகுப்பை இயக்க, உங்கள் தொகுப்பாளர் அணிகளை அழைப்பார்.',
          facts: [
            'அரை நாள்',
            '20 முதல் 60 பேர்',
            'வெளிச்சத்தைக் குறைக்கக்கூடிய 5 x 6 மீ உணவகம்',
            'எல்லோரும் பகிரும் ஒரு நினைவு',
          ],
        },
        {
          name: 'கண்காட்சி அரங்கு',
          text: 'உங்கள் சின்னத்தின் கீழ் ஒருவர் விளையாடும்போது, உடன் வந்தவருடன் உங்கள் ஊழியர் பேச முடியும்.',
          facts: [
            'கண்காட்சி நாட்கள் முழுவதும்',
            'ஒரு நேரத்தில் ஒருவர்',
            'பெரிய டிவியுடன் 3 x 3 மீ',
            'சுற்றுகளின் எண்ணிக்கை; பெயர்கள் இல்லை',
          ],
        },
      ],
    },
    battle: {
      title: 'கணக்குத் துறை பொறியியல் துறையை வெல்லலாம்',
      text: 'Wall Volley-இல் இரண்டு அணிகள் ஒவ்வொரு சுற்றுக்கும் வேறொருவரை அனுப்புகின்றன; புள்ளிகள் கூட்டப்படுகின்றன. புதிதாக ஆடுபவரின் புள்ளிகளும் அலுவலக வீரரின் புள்ளிகளும் சம மதிப்புள்ளவை.',
      teams: ['கணக்கு', 'பொறியியல்'],
      round: 'சுற்று',
      total: 'மொத்தம்',
      note: 'ஒவ்வோர் அணிக்கும் மூன்று சுற்றுகளுக்குப் பிறகு ஓர் எடுத்துக்காட்டு முடிவு.',
      alt: 'Wall Volley, மென்பொருளிலேயே பதிவு செய்யப்பட்டது: ஒளிச் சுவரில் பந்தைத் திருப்பி அடிக்கும் வீரர்',
    },
    booth: {
      title: 'கண்காட்சி அரங்கில் யாரும் இயக்கத் தேவையில்லை',
      text: 'உங்கள் நிகழ்ச்சியின் பெயரும் சின்னமும் நாள் முழுவதும் திரையில். ஒருவர் தளத்தைக் கவனித்தபடி வருபவர்களுடன் பேசலாம்.',
      steps: [
        ['தானாகவே காட்டும்', 'நீங்கள் தேர்ந்தெடுத்த அனுபவங்கள் ஒவ்வொன்றாக.'],
        ['ஒருவர் உள்ளே வருகிறார்', 'விளையாட்டு அதை உணர்ந்து தன்னை விளக்குகிறது.'],
        ['ஒரு சுற்று', 'ஓரிரு நிமிடங்கள்; நண்பர்கள் படம்பிடிக்கிறார்கள்.'],
        ['அடுத்தவர்', 'அன்றைய சிறந்த புள்ளிகள் திரையிலேயே இருக்கும்.'],
      ],
      go: 'கண்காட்சி முறை இயங்கும் விதம்',
    },
    more: {
      title: 'விளையாட்டு நாளுக்குப் பெயர் கொடுக்காதவர்களுக்கும்',
      cricket: 'ஆறு பந்துகள். ஒவ்வொன்றும் எந்த நேரத்தில் அடிக்கப்பட்டது என்பதை முடிவுத் தாள் காட்டும்.',
      dance: 'பார்வையாளர்கள் திரையில் உள்ள கதாபாத்திரத்தைப் பார்ப்பதால் ஆடுபவரின் தயக்கம் குறையும்.',
      quiz: {
        name: 'உங்கள் நிறுவனம் பற்றிய ஒரு கேள்விச் சுற்று',
        text: 'இந்த இணையதளத்தில் ஐந்து கேள்விகளை எழுதுங்கள். சரியான பலகைக்கு நடந்து சென்று பதிலளிக்க வேண்டும்.',
        go: 'கேள்விகளை எழுத',
      },
    },
    desk: {
      title: 'கொள்முதல், தகவல் தொழில்நுட்பம், பாதுகாப்புத் துறைகளுக்கு',
      rows: [
        ['விலைப்புள்ளி', 'எழுத்து வடிவில்; உங்கள் கொள்முதல் துறைக்குத் தேவையான அனைத்துடன்'],
        [
          'தகவல் பாதுகாப்பு',
          'தொகுப்பு தன் சொந்த ரூட்டரைக் கொண்டு வரும். கணக்குகள் இல்லை, நிறுவனக் கணினிகள் இல்லை, கேமராப் படம் சேமிக்கப்படுவதில்லை',
        ],
        [
          'அறை',
          'கைகளை உயர்த்திக் குதிக்கப் போதுமான உயரம்; கூட்ட அறைகளிலிருந்து தள்ளி: ஆரவாரத்தைக் குறைக்க முடியாது',
        ],
        [
          'பங்கேற்பு',
          'விருப்பமுள்ளவர்கள், தட்டையான காலணியுடன். உடல்நலம் சரியில்லாதவர்களும் காயமுள்ளவர்களும் புள்ளிகளைக் குறிக்கலாம்',
        ],
      ],
    },
    offers: {
      title: 'ஒரு பிற்பகலுக்கு, அல்லது ஆண்டு முழுவதற்கும்',
      rows: [
        ['குழு நிகழ்வு', 'அரை நாள் அல்லது ஒரு நாளுக்கு ஒரு தொகுப்பும் ஆபரேட்டரும்; அணிகளுக்கான கால அட்டவணை.'],
        ['தொடர் போட்டி', 'ஓர் அலுவலகத்தில் அல்லது பல அலுவலகங்களில் பல நாட்கள்; ஒரே விதிகள்.'],
        ['அரங்கப் பொழுதுபோக்கு', 'கண்காட்சி நாட்களுக்கு ஒரு தொகுப்பு, உங்கள் பெயரில்.'],
        ['ஓய்வறை நிலையம்', 'நிரந்தர டிவி நிலையம்; உங்கள் ஊழியர்களின் பயன்பாட்டிற்கான உரிமத்துடன்.'],
      ],
    },
    needs: {
      title: 'அலுவலக விளையாட்டுகளை ஏற்பாடு செய்வது ஏன் கடினம்',
      list: [
        [
          'அலுவலகத்தில் விளையாட்டு அரங்கம் இல்லை',
          'டிவியுடன், உணவகத்திலோ முகப்பிலோ பெரிய கூட்ட அறையிலோ 3 x 3 மீட்டர் போதும்.',
        ],
        [
          'மனிதவளத் துறையில் ஒருவரே எல்லாவற்றையும் செய்ய வேண்டியுள்ளது',
          'ஆபரேட்டர் தொகுப்பைக் கொண்டு வந்து இயக்குவார். அணிகளையும் நேரத்தையும் நீங்கள் சொன்னால் போதும்.',
        ],
        [
          'ஷிஃப்ட் முறையில் அல்லது பல அலுவலகங்களில் வேலை',
          'சுற்றுகளைப் பல நாட்களுக்கும் இடங்களுக்கும் பிரிக்கலாம். தொகுப்புகளுக்குப் பொதுவான புள்ளிப் பலகை இல்லாததால், முடிவுகளை உங்கள் தொகுப்பாளர் குறித்துக்கொள்வார்.',
        ],
      ],
    },
    also: [
      {
        id: 'wall-volley',
        text: 'மேலே பார்த்த குழு விளையாட்டு: ஒருவருக்கு இரண்டு நிமிடங்கள், ஒவ்வோர் அணிக்கும் மூன்று சுற்றுகள்.',
      },
      {
        id: 'skybound',
        text: 'பெயர்களுடனும் சிறந்த பத்துப் பேரின் பட்டியலுடனும் அறுபது விநாடிச் சாகச ஓட்டம்; இடைவேளைக்கும் கண்காட்சி அரங்கிற்கும்.',
      },
      {
        id: 'ring-rivals',
        text: 'ரோபோக்களுடன் குத்துச்சண்டை; சக ஊழியர் யாருக்கும் அடி விழாது. புதியது; உண்மையான சாதனங்களில் கேமராவுடன் இன்னும் சோதிக்கவில்லை.',
      },
    ],
    run: {
      title: 'நிகழ்ச்சிக்கு முன், நிகழ்ச்சி நாளில், ஒவ்வொரு நாளும்',
      steps: [
        [
          'முன்பு',
          'அறையின் படங்களை உங்களுடன் பார்க்கிறோம்: தரை, வெளிச்சம், மின் இணைப்புகள், உள்ளே கொண்டு வரும் வழி.',
        ],
        [
          'அமைத்தல்',
          'முதல் அணி வரும் முன்பே தொகுப்பு தயாராக இருக்கும். உங்கள் கணினிகளில் எதுவும் நிறுவப்படாது.',
        ],
        [
          'நிகழ்ச்சி நாளில்',
          'உங்கள் கால அட்டவணைப்படி சுற்றுகள். ஆள் மாறும் நேரத்தையும் சேர்த்து ஒருவருக்கு இரண்டு முதல் மூன்று நிமிடங்கள் என்று திட்டமிடுங்கள்.',
        ],
        [
          'ஓய்வறையில்',
          'உங்கள் ஊழியர் ஒருவர் அதை இயக்கி, காலையில் தரையைப் பார்த்து, ஃபோனைச் சார்ஜ் செய்து வைப்பார்.',
        ],
      ],
      limits: [
        'முன்பு பயன்படுத்திய நிறுவனங்களின் பரிந்துரைகள் எங்களிடம் இன்னும் இல்லை; தொகுப்பையே நேரில் காட்ட விரும்புகிறோம்.',
        'ஃபோனைக் கேமராவாகக் கொண்ட டிவியை உண்மையான சாதனங்களில் சோதித்துள்ளோம். புரொஜெக்டருக்கு ஏற்ப வடிவமைத்துள்ளோம்; இன்னும் உறுதி செய்யவில்லை.',
        'செயலி ஒரு முன்னோட்டப் பதிப்பு; அதன் மெனுக்கள் ஆங்கிலத்தில் உள்ளன.',
        'நிறுவன நிகழ்ச்சியிலும் ஓய்வறையிலும் பயன்படுத்துவது முதலில் எழுத்து வடிவில் ஒப்புக்கொள்ளப்படும்.',
      ],
    },
    related: [
      ['/hardware/', 'திரைகளும் தள வரைபடங்களும்', 'உங்கள் அறைக்கு எது பொருந்தும் என்று பார்க்க'],
      [
        '/solutions/events/',
        'நிகழ்ச்சிகளுக்கான அசைவு விளையாட்டுகள்',
        'நிறுவன விழாக்கள், அறிமுகங்கள், கண்காட்சிகள்',
      ],
      ['/camera-privacy/', 'கேமரா பயன்படுத்தப்படும் விதம்', 'தரவுப் பாதுகாப்புப் பொறுப்பாளருக்கு'],
      ['/safety/', 'பாதுகாப்பு வழிகாட்டுதல்கள்', 'அன்று பொறுப்பில் இருப்பவருக்கு'],
      ['/faq/', 'கேள்விகளும் பதில்களும்', 'விளையாட்டுகள், சாதனங்கள், உரிமம்'],
    ],
    guides: [
      {
        to: '/guides/motion-gaming-for-events/',
        title: 'நிகழ்ச்சியில் அசைவு விளையாட்டுகள்',
        line: 'மணிக்கு எத்தனை பேர், இடம், மின்சாரம், வரிசை, பணியாளர்கள்',
      },
    ],
    faq: {
      title: 'நிறுவனங்கள் கேட்பவை',
      list: [
        {
          q: 'நாங்கள் 300 பேர். ஒரு தொகுப்பு போதுமா?',
          a: 'எல்லோருக்கும் ஒரு சுற்று என்றால் போதாது. கேமரா ஒரு நேரத்தில் ஒருவரை மட்டுமே பின்தொடரும். துறைகள் தங்கள் வீரர்களை அனுப்பலாம், சுற்றுகளைப் பல நாட்களுக்குப் பிரிக்கலாம், அல்லது இரண்டாவது தொகுப்பு பற்றிக் கேட்கலாம். இரண்டு தொகுப்புகளுக்கும் பொதுவான புள்ளிப் பலகை இல்லை; முடிவுகளை உங்கள் தொகுப்பாளர் கூட்ட வேண்டும்.',
        },
        {
          q: 'இது குழுப்பணியை மேம்படுத்துமா?',
          a: 'அப்படிச் சொல்ல எங்களிடம் ஆய்வு இல்லை. வெவ்வேறு துறைகளைச் சேர்ந்தவர்கள் ஒரு மணி நேரம் சேர்ந்து நிற்க இது ஒரு காரணம் தருகிறது.',
        },
        {
          q: 'அதிகப் புள்ளி பெறுபவருக்கு விலையுயர்ந்த பரிசு தரலாமா?',
          a: 'பெரிய பரிசை ஒரே புள்ளியுடன் இணைப்பதை நாங்கள் பரிந்துரைப்பதில்லை. வெளிச்சம், நிற்கும் இடம், கேமரா ஆகியவை அசைவு கணிக்கப்படுவதைப் பாதிக்கும். முக்கியமான இறுதிப் போட்டியில் எல்லோருக்கும் ஒரே இடத்தையும் ஒன்றுக்கு மேற்பட்ட வாய்ப்புகளையும் தாருங்கள்.',
        },
      ],
    },
    form: {
      title: 'குழு நிகழ்வைத் திட்டமிடுங்கள்',
      lead: 'நிகழ்ச்சி, ஊழியர்களின் எண்ணிக்கை, அறை, சாத்தியமான தேதிகள் பற்றிச் சொல்லுங்கள்.',
    },
  },
};
