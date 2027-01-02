import type { GuideText } from '.';
import type { Local } from '../../i18n';

const sources = {
  noise:
    'https://ueppcb.uk.gov.in/pages/view/17/25-noise-pollution(regulation-and-control)-rules,-2000',
  music: 'https://iprs.org/all-about-licensing/',
  wedding: 'https://iprs.org/get-your-license/',
};

export const guide: Local<GuideText> = {
  en: {
    title: 'How to plan a motion game station for an event',
    answer: [
      'Plan one station as four places: the screen, the player, the line and the queue. Give the player about 3 by 3 metres, light from the front and nobody in the picture behind. Give the equipment its own socket and its own Wi-Fi. For the turns in an hour, divide 60 minutes by one round plus one change of players, and time that change in a rehearsal.',
    ],
    alt: 'A reception hall: one guest plays in front of a large screen while others stand behind a marked line and cheer',
    concept: true,
    parts: [
      {
        id: 'turns',
        title: 'How many guests get a turn?',
        text: [
          'This guide is for people who set up a station themselves. If somebody should bring and run it for you, see [motion games for events](/solutions/events/).',
          'In {brand} one person plays at a time, so the clock decides. Two numbers are enough: the length of a round, which the game gives, and the change, which you time yourself. The change runs from the end of one round to the start of the next: leaving, stepping in, raising a hand and the count of three.',
          {
            table: {
              caption: 'Turns in an hour, calculated. These are no results from real events.',
              head: ['Game and round', 'Change 30 s', 'Change 60 s', 'Change 90 s'],
              rows: [
                ['Dance Twin, about 41 s', '50', '35', '27'],
                ['Skybound in party mode, 60 s', '40', '30', '24'],
                ['Six Ball Challenge, about 60 s', '40', '30', '24'],
                ['Wall Volley, up to 120 s', '24', '20', '17'],
              ],
            },
          },
          'Plan with the last column. An example: 24 turns an hour for three open hours are 72 turns. With 150 guests about half of them play once and the others watch. Take off the speeches and the dinner as well. The [event planner](/demos/planner/) puts games into an order for your ages and hours.',
        ],
      },
      {
        id: 'place',
        title: 'Where should the station stand?',
        text: [
          {
            list: [
              'Floor: about 3 by 3 metres, level and dry, with free height for raised arms. Tape marks the area and the spot for the player, about 2.5 metres from the camera.',
              'Behind the player: a wall or a curtain. The software can notice two people at most, and somebody close behind may take over the game.',
              'Queue: along the side and behind a line, never through the picture. Keep the way to the exit free.',
              'Light: on the player from the front. No window behind, and no stage light into the camera or onto the screen.',
              'Camera: the phone stands sideways near the TV at chest height, on a stand that nobody can knock over, with its charger plugged in.',
            ],
          },
          'For the screen itself, see [venue setups with floor plans](/hardware/). We have tried a TV with a phone as the camera. Projection still has to be tested at your place.',
        ],
      },
      {
        id: 'technics',
        title: 'What about power, network and sound?',
        text: [
          {
            list: [
              'Power: add up the watts on the labels and ask the hall’s electrician which socket can carry them. Do not share it with the kitchen or the stage light.',
              'Cables: along the wall, and covered wherever somebody walks.',
              'Back-up: when a hall changes over to its generator, a TV and its box start again from the beginning. Ask for a battery supply that bridges the gap.',
              'Network: bring a small Wi-Fi router for the phone and the TV. It needs no internet. Guest networks in halls often keep devices apart from each other.',
              'Spare: a second phone with the app on it, a charger and a long HDMI cable.',
              'Loudspeakers: in India they need written permission. From 10 at night to 6 in the morning they are allowed only inside closed rooms such as a banquet hall [1].',
              'Music: playing songs in public needs a licence, says the society IPRS [2]. For wedding festivities, which the law exempts, it issues a free certificate [3].',
            ],
          },
        ],
      },
      {
        id: 'schedule',
        title: 'What has to be done, and when?',
        text: [
          {
            table: {
              caption: 'From the first visit to the empty corner',
              head: ['When', 'What'],
              rows: [
                [
                  'A week before',
                  'Visit the hall at the hour of the event. Measure, take photos of windows and sockets, agree the place of the queue.',
                ],
                [
                  'Two days before',
                  'Put the newest app on TV and phone and play a round on exactly this equipment. Print the camera notice.',
                ],
                [
                  'Three hours before',
                  'Set up, tape the floor, cover the cables. Switch on [exhibition mode](/technology/#exhibition) with the name of the event.',
                ],
                [
                  'One hour before',
                  'Rehearse with ten people in a real queue. Time five changes and take the middle one into your calculation.',
                ],
                [
                  'During the event',
                  'One person looks after the screen. As soon as there is a queue, a second one looks after that, and they swap every hour. The game stops for speeches.',
                ],
                [
                  'Afterwards',
                  'Clear names and photos, switch off, pack, and write down what went wrong.',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'people',
        title: 'Who does what at the station?',
        text: [
          {
            list: [
              'At the screen: call the next guest, check shoes and loose ends of clothing, keep the floor empty and know how to pause the game.',
              'At the queue: explain the movement while people wait. Whoever has understood it before stepping in saves the next ten.',
              'With children: a parent says yes first and stays near. Ask before any photo or clip, or leave both switched off.',
              'With the bat: in a crowd, cricket is played with empty hands.',
            ],
          },
          'Put the [notice about the camera](/camera-privacy/#operators) where people read it before they step in. The full list for the day is in our [safety guidelines](/safety/).',
        ],
      },
      {
        id: 'agreement',
        title: 'Do I need an agreement?',
        text: [
          'For your own party, without payment, no. Before you charge guests, hire out equipment with the app or run it at a customer’s event, you need [our written agreement](/terms/#preview-app). Ask early: the app is a preview, and a test at the place comes first. Do not make it the only item of the evening.',
          { go: '/demos/planner/', text: 'Plan the games for your guests' },
        ],
      },
    ],
    questions: [
      {
        q: 'Which game should open the evening?',
        a: 'One that nobody can lose. Dance Twin has no wrong steps and lasts about 40 seconds, so the first shy guest is soon done. Keep a contest such as Six Ball Challenge for the time when people know each other.',
      },
      {
        q: 'What do we do if the power fails?',
        a: 'Keep people out of the dark area, switch the TV off at the plug and wait until the supply is steady. Then start the router, the TV and the phone, in this order. Scores on the device are kept. Have the next item of the programme ready.',
      },
      {
        q: 'Is one station enough for 300 guests?',
        a: 'As something to watch, yes. For a turn each, no: at 24 turns an hour that would take more than twelve hours. Say so to the host before the event, or plan a second station with a queue of its own.',
      },
    ],
    next: [
      ['/solutions/events/', 'Motion games for your event', 'If we should bring and run it'],
      [
        '/guides/motion-gaming-privacy-and-safety/',
        'Camera games and children',
        'What parents will ask you',
      ],
      [
        '/guides/start-a-motion-gaming-business/',
        'Make a business of it',
        'Costs, permits and a trial',
      ],
      ['/hardware/', 'Venue setups', 'Station, Arena and Mega with floor plans'],
    ],
    sources: [
      {
        name: 'Noise Pollution Rules 2000, rule 5 (Uttarakhand Pollution Control Board)',
        url: sources.noise,
        read: '2027-01-02',
      },
      { name: 'IPRS, who needs a licence for music', url: sources.music, read: '2027-01-02' },
      { name: 'IPRS, licences and free certificates', url: sources.wedding, read: '2027-01-02' },
    ],
  },
  ta: {
    title: 'நிகழ்ச்சியில் அசைவு விளையாட்டு நிலையம் அமைக்கத் திட்டமிடுவது எப்படி?',
    answer: [
      'ஒரு நிலையத்தை நான்கு இடங்களாகத் திட்டமிடுங்கள்: திரை, விளையாடுபவர், கோடு, வரிசை. விளையாடுபவருக்குச் சுமார் 3 x 3 மீட்டர் இடமும் முன்பக்க வெளிச்சமும் வேண்டும்; பின்னால் யாரும் படத்தில் வரக் கூடாது. சாதனங்களுக்குத் தனி மின் இணைப்பும் தனி Wi-Fi-யும் கொடுங்கள். ஒரு சுற்றின் நேரத்தையும் ஆள் மாறும் நேரத்தையும் கூட்டி 60 நிமிடத்தை அதனால் வகுத்தால், ஒரு மணி நேரத்தில் எத்தனை பேர் என்பது தெரியும். ஆள் மாறும் நேரத்தை ஒத்திகையில் அளந்துகொள்ளுங்கள்.',
    ],
    alt: 'வரவேற்பு மண்டபம்: பெரிய திரையின் முன் ஒரு விருந்தினர் விளையாட, மற்றவர்கள் கோட்டுக்குப் பின்னால் நின்று உற்சாகப்படுத்துகிறார்கள்',
    concept: true,
    parts: [
      {
        id: 'turns',
        title: 'எத்தனை விருந்தினர்களால் விளையாட முடியும்?',
        text: [
          'நிலையத்தைத் தாங்களே அமைப்பவர்களுக்கான வழிகாட்டி இது. வேறு ஒருவர் கொண்டுவந்து நடத்த வேண்டும் என்றால் [நிகழ்ச்சிகளுக்கான அசைவு விளையாட்டுகள்](/solutions/events/) பக்கத்தைப் பாருங்கள்.',
          '{brand} விளையாட்டுகளில் ஒரு நேரத்தில் ஒருவர்தான் விளையாடுவார்; எனவே நேரம்தான் எல்லாவற்றையும் தீர்மானிக்கும். இரண்டு எண்கள் போதும்: ஒரு சுற்றின் நேரம், ஆள் மாறும் நேரம். முதலாவதை விளையாட்டு சொல்லும்; இரண்டாவதை நீங்களே அளக்க வேண்டும். ஒருவர் வெளியே வந்து, அடுத்தவர் உள்ளே சென்று, கையை உயர்த்தி, மூன்று எண்ணி முடிக்கும் வரை ஆகும் நேரம் அது.',
          {
            table: {
              caption: 'ஒரு மணி நேரத்தில் எத்தனை பேர்: கணக்கிட்ட எண்கள். நடந்த நிகழ்ச்சிகளின் முடிவுகள் அல்ல.',
              head: [
                'விளையாட்டும் சுற்றும்',
                'ஆள் மாற 30 விநாடி',
                'ஆள் மாற 60 விநாடி',
                'ஆள் மாற 90 விநாடி',
              ],
              rows: [
                ['Dance Twin, சுமார் 41 விநாடி', '50', '35', '27'],
                ['Skybound பார்ட்டி முறை, 60 விநாடி', '40', '30', '24'],
                ['Six Ball Challenge, சுமார் 60 விநாடி', '40', '30', '24'],
                ['Wall Volley, அதிகபட்சம் 120 விநாடி', '24', '20', '17'],
              ],
            },
          },
          'கடைசி நெடுவரிசையை வைத்துத் திட்டமிடுங்கள். எடுத்துக்காட்டு: மணிக்கு 24 பேர், மூன்று மணி நேரம் என்றால் 72 பேர். 150 விருந்தினர்கள் வந்தால் பாதிப் பேர் ஒருமுறை விளையாடுவார்கள்; மற்றவர்கள் பார்த்து மகிழ்வார்கள். உரைகளுக்கும் விருந்துக்கும் ஆகும் நேரத்தையும் கழித்துக்கொள்ளுங்கள். வயதுக்கும் நேரத்துக்கும் ஏற்ப விளையாட்டுகளை வரிசைப்படுத்த [நிகழ்ச்சித் திட்டமிடல் கருவி](/demos/planner/) உதவும்.',
        ],
      },
      {
        id: 'place',
        title: 'நிலையத்தை எங்கே அமைப்பது?',
        text: [
          {
            list: [
              'தரை: சமமான, உலர்ந்த, சுமார் 3 x 3 மீட்டர் இடம்; உயர்த்திய கைகளுக்கு மேலே தடை இருக்கக் கூடாது. பகுதியையும், கேமராவிலிருந்து சுமார் 2.5 மீட்டரில் நிற்க வேண்டிய இடத்தையும் டேப்பால் குறியுங்கள்.',
              'விளையாடுபவருக்குப் பின்னால்: சுவர் அல்லது திரைச்சீலை. மென்பொருளுக்கு அதிகபட்சம் இரண்டு பேர்தான் தெரியும்; மிக அருகில் நிற்பவர் விளையாட்டை எடுத்துக்கொள்ளக்கூடும்.',
              'வரிசை: பக்கவாட்டில், கோட்டுக்குப் பின்னால். கேமராவின் பார்வைக்குள் யாரும் நடக்கக் கூடாது; வெளியேறும் வழி எப்போதும் காலியாக இருக்க வேண்டும்.',
              'வெளிச்சம்: முன்பக்கமிருந்து விளையாடுபவர் மீது. பின்னால் சன்னல் வேண்டாம்; மேடை விளக்கு கேமரா மீதோ திரை மீதோ படக் கூடாது.',
              'கேமரா: ஃபோனைப் படுக்கைவாட்டில், டிவியின் அருகில், மார்பளவு உயரத்தில் வையுங்கள். யாரும் இடித்துத் தள்ளாத தாங்கியும், செருகிய சார்ஜரும் வேண்டும்.',
            ],
          },
          'திரையைத் தேர்ந்தெடுக்க [தள வரைபடங்களுடன் கூடிய அமைப்புகள்](/hardware/) பக்கத்தைப் பாருங்கள். ஃபோனைக் கேமராவாகக் கொண்ட டிவியை நாங்கள் முயன்று பார்த்திருக்கிறோம்; புரொஜெக்டரை உங்கள் இடத்தில்தான் சோதிக்க வேண்டும்.',
        ],
      },
      {
        id: 'technics',
        title: 'மின்சாரம், நெட்வொர்க், ஒலி: எதைக் கவனிக்க வேண்டும்?',
        text: [
          {
            list: [
              'மின்சாரம்: சாதனங்களில் எழுதியுள்ள வாட் அளவுகளைக் கூட்டி, எந்த இணைப்பு அதைத் தாங்கும் என்று மண்டபத்தின் மின்பணியாளரிடம் கேளுங்கள். சமையலறையோ மேடை விளக்கோ அதே இணைப்பில் இருக்கக் கூடாது.',
              'கேபிள்கள்: சுவரோரமாக; ஆட்கள் நடக்கும் இடத்தில் மூடி வைக்க வேண்டும்.',
              'காப்பு மின்சாரம்: மண்டபம் ஜெனரேட்டருக்கு மாறும்போது டிவியும் அதன் பெட்டியும் முதலிலிருந்து தொடங்கும். அந்த இடைவெளியைச் சமாளிக்க ஒரு UPS வேண்டும்.',
              'நெட்வொர்க்: ஃபோனுக்கும் டிவிக்கும் மட்டும் ஒரு சிறிய Wi-Fi ரூட்டரைக் கொண்டு செல்லுங்கள். இணைய இணைப்பு தேவையில்லை. மண்டபங்களின் விருந்தினர் Wi-Fi-யில் சாதனங்கள் ஒன்றையொன்று பார்க்க முடியாமல் போவது வழக்கம்.',
              'மாற்று: செயலி நிறுவிய இன்னொரு ஃபோன், ஒரு சார்ஜர், ஒரு நீண்ட HDMI கேபிள்.',
              'ஒலிபெருக்கி: இந்தியாவில் எழுத்துப்பூர்வ அனுமதி தேவை. இரவு 10 மணி முதல் காலை 6 மணி வரை, மண்டபம் போன்ற மூடிய அரங்குகளுக்குள் மட்டுமே பயன்படுத்தலாம் [1].',
              'இசை: பொது இடத்தில் பாடல்களை ஒலிக்கச் செய்ய உரிமம் தேவை என்கிறது IPRS அமைப்பு [2]. சட்டம் விலக்கு அளிக்கும் திருமண விழாக்களுக்கு அது இலவசச் சான்று தருகிறது [3].',
            ],
          },
        ],
      },
      {
        id: 'schedule',
        title: 'எப்போது என்ன செய்வது?',
        text: [
          {
            table: {
              caption: 'மண்டபத்தைப் பார்ப்பதிலிருந்து எல்லாவற்றையும் எடுத்துவைக்கும் வரை',
              head: ['எப்போது', 'என்ன'],
              rows: [
                [
                  'ஒரு வாரம் முன்',
                  'நிகழ்ச்சி நடக்கும் அதே நேரத்தில் மண்டபத்தைப் பாருங்கள். அளந்து, சன்னல்களையும் மின் இணைப்புகளையும் படம் எடுத்து, வரிசைக்கான இடத்தை முடிவு செய்யுங்கள்.',
                ],
                [
                  'இரண்டு நாள் முன்',
                  'டிவியிலும் ஃபோனிலும் புதிய பதிப்பை நிறுவி, அதே சாதனங்களில் ஒரு சுற்று விளையாடிப் பாருங்கள். கேமரா பற்றிய அறிவிப்பை அச்சிடுங்கள்.',
                ],
                [
                  'மூன்று மணி நேரம் முன்',
                  'அமைத்து, தரையில் டேப் ஒட்டி, கேபிள்களை மூடுங்கள். நிகழ்ச்சியின் பெயருடன் [கண்காட்சி முறையை](/technology/#exhibition) இயக்குங்கள்.',
                ],
                [
                  'ஒரு மணி நேரம் முன்',
                  'பத்துப் பேரை உண்மையான வரிசையில் நிற்கவைத்து ஒத்திகை பாருங்கள். ஐந்து முறை ஆள் மாறும் நேரத்தை அளந்து, நடுவில் வரும் எண்ணைக் கணக்கில் பயன்படுத்துங்கள்.',
                ],
                [
                  'நிகழ்ச்சியின்போது',
                  'ஒருவர் திரையைக் கவனிப்பார். வரிசை உருவானால் இரண்டாவது நபர் அதைக் கவனிக்க வேண்டும்; மணிக்கு ஒருமுறை இருவரும் மாறிக்கொள்ளலாம். உரைகளின்போது விளையாட்டை நிறுத்துங்கள்.',
                ],
                [
                  'முடிந்த பிறகு',
                  'பெயர்களையும் படங்களையும் அழித்து, சாதனங்களை அணைத்து, எடுத்துவையுங்கள். என்ன தவறு நடந்தது என்று குறித்துவையுங்கள்.',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'people',
        title: 'நிலையத்தில் யாருக்கு என்ன வேலை?',
        text: [
          {
            list: [
              'திரையருகில் இருப்பவர்: அடுத்தவரை அழைப்பார், காலணியையும் தொங்கும் துணிகளையும் கவனிப்பார், தரையைக் காலியாக வைத்திருப்பார்; விளையாட்டை இடைநிறுத்தவும் அவருக்குத் தெரிந்திருக்க வேண்டும்.',
              'வரிசையருகில் இருப்பவர்: காத்திருப்பவர்களுக்கு அசைவுகளைச் சொல்லிக் கொடுப்பார். முன்பே புரிந்துகொண்டு வருபவர் எல்லோருடைய நேரத்தையும் மிச்சப்படுத்துகிறார்.',
              'குழந்தைகள்: பெற்றோர் முதலில் சம்மதம் சொல்லி, அருகிலேயே இருக்க வேண்டும். படமோ காணொளியோ எடுக்கும் முன் கேளுங்கள்; இல்லையென்றால் இரண்டையும் அணைத்து வையுங்கள்.',
              'மட்டை: கூட்டத்தில் கிரிக்கெட்டை வெறுங்கைகளால் மட்டுமே விளையாட வேண்டும்.',
            ],
          },
          '[கேமரா பற்றிய அறிவிப்பை](/camera-privacy/#operators) உள்ளே நுழையும் முன் படிக்கக்கூடிய இடத்தில் வையுங்கள். அன்றைய முழுச் சரிபார்ப்புப் பட்டியல் [பாதுகாப்பு வழிகாட்டுதல்கள்](/safety/) பக்கத்தில் உள்ளது.',
        ],
      },
      {
        id: 'agreement',
        title: 'ஒப்பந்தம் தேவையா?',
        text: [
          'உங்கள் சொந்த விழாவில், கட்டணம் இல்லாமல் என்றால் தேவையில்லை. விருந்தினர்களிடம் கட்டணம் வாங்கும் முன்பும், செயலியுடன் சாதனங்களை வாடகைக்கு விடும் முன்பும், வாடிக்கையாளரின் நிகழ்ச்சியில் பயன்படுத்தும் முன்பும் [எங்கள் எழுத்துப்பூர்வ ஒப்பந்தம்](/terms/#preview-app) தேவை. முன்கூட்டியே கேளுங்கள்: செயலி இன்னும் முன்னோட்டப் பதிப்புதான்; நிகழ்ச்சி நடக்கும் இடத்தில் முதலில் சோதிக்க வேண்டும். அன்றைய நிகழ்ச்சியில் இது மட்டுமே இருக்கும்படி திட்டமிட வேண்டாம்.',
          { go: '/demos/planner/', text: 'விருந்தினர்களுக்கான விளையாட்டுகளைத் திட்டமிட' },
        ],
      },
    ],
    questions: [
      {
        q: 'முதலில் எந்த விளையாட்டை வைக்கலாம்?',
        a: 'யாரும் தோற்க முடியாத ஒன்றை. Dance Twin-இல் தவறான அசைவு என்று எதுவும் இல்லை; சுமார் 40 விநாடிகளில் முடிந்துவிடும்; கூச்சப்படுபவரும் தயங்காமல் வருவார். Six Ball Challenge போன்ற போட்டியை, எல்லோரும் பழகிய பிறகு வைத்துக்கொள்ளுங்கள்.',
      },
      {
        q: 'மின்சாரம் போய்விட்டால் என்ன செய்வது?',
        a: 'இருட்டான பகுதிக்குள் யாரும் வராமல் பார்த்துக்கொள்ளுங்கள். டிவியின் சுவிட்சை அணைத்து, மின்சாரம் சீராகும் வரை காத்திருங்கள். பிறகு ரூட்டர், டிவி, ஃபோன் என்ற வரிசையில் இயக்குங்கள். சாதனத்தில் உள்ள புள்ளிகள் அப்படியே இருக்கும். அடுத்த நிகழ்ச்சியைத் தயாராக வைத்திருங்கள்.',
      },
      {
        q: '300 விருந்தினர்களுக்கு ஒரு நிலையம் போதுமா?',
        a: 'பார்த்து மகிழப் போதும். ஒவ்வொருவரும் விளையாடப் போதாது: மணிக்கு 24 பேர் என்றால் பன்னிரண்டு மணி நேரத்துக்கு மேல் ஆகும். விழா நடத்துபவரிடம் இதை முன்பே சொல்லிவிடுங்கள்; அல்லது தனி வரிசையுடன் இரண்டாவது நிலையத்தைத் திட்டமிடுங்கள்.',
      },
    ],
    next: [
      [
        '/solutions/events/',
        'உங்கள் நிகழ்ச்சிக்கான அசைவு விளையாட்டுகள்',
        'நாங்கள் கொண்டுவந்து நடத்த வேண்டும் என்றால்',
      ],
      [
        '/guides/motion-gaming-privacy-and-safety/',
        'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        'பெற்றோர் உங்களிடம் கேட்கக்கூடியவை',
      ],
      ['/guides/start-a-motion-gaming-business/', 'இதையே தொழிலாக்க', 'செலவுகள், அனுமதிகள், சோதனை'],
      ['/hardware/', 'பொது இடங்களுக்கான அமைப்புகள்', 'Station, Arena, Mega; தள வரைபடங்களுடன்'],
    ],
    sources: [
      {
        name: 'ஒலி மாசு விதிகள் 2000, விதி 5 (உத்தராகண்ட் மாசுக் கட்டுப்பாட்டு வாரியம்)',
        url: sources.noise,
        read: '2027-01-02',
      },
      { name: 'IPRS: இசைக்கு யாருக்கு உரிமம் தேவை', url: sources.music, read: '2027-01-02' },
      { name: 'IPRS: உரிமங்களும் இலவசச் சான்றுகளும்', url: sources.wedding, read: '2027-01-02' },
    ],
  },
};
