import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'What is motion gaming, and how does it work?',
    answer: [
      'Motion gaming means playing by moving your body. You jump, step, swing or punch, and the game does the same at once. The movement is read in one of three ways: by sensors in something you hold, by sensors you wear, or by a camera that looks at you. With a camera there is nothing to hold and nothing to put on.',
    ],
    alt: 'A player in front of a screen, with points drawn on the head, shoulders, arms, hips and legs',
    concept: true,
    parts: [
      {
        id: 'kinds',
        title: 'The three kinds',
        text: [
          {
            table: {
              caption: 'How the game learns about your movement',
              head: ['Kind', 'What it uses', 'Good at', 'Less good at'],
              rows: [
                [
                  'Held controller',
                  'Sensors in a controller, as in Nintendo Switch Sports [1]',
                  'The angle and speed of one hand',
                  'The rest of your body, which it does not see',
                ],
                [
                  'Worn sensor',
                  'Straps or rings, as in Ring Fit Adventure, which has one strap for the leg and one ring for the hands [2]',
                  'The part of the body it sits on',
                  'Everything else, and somebody has to put it on first',
                ],
                [
                  'Camera',
                  'A picture of the player, as in Nex Playground [3] or {brand}',
                  'The whole body at once, with empty hands',
                  'Fast fingers, poor light, and whatever is hidden from its view',
                ],
              ],
            },
          },
          'Virtual reality headsets mostly belong to the first kind: they follow the head and the controllers. This guide is about games on a screen that everybody in the room can see.',
        ],
      },
      {
        id: 'from-picture',
        title: 'How a camera turns movement into play',
        text: [
          'The way from a jump to a jump on the screen has four steps, and it repeats many times in a second.',
          {
            steps: [
              'The camera takes a picture of the player.',
              'Software finds the body in it and marks points such as shoulders, elbows, hips and knees. {brand} uses 33 of them.',
              'The game compares the points with those of a moment ago. If both hips and both shoulders rise quickly, that is a jump. If a wrist moves fast towards the camera, that is a punch.',
              'The figure on the screen does the same.',
            ],
          },
          {
            picture: {
              name: 'step-gesture',
              alt: 'A player raises an arm, and the figure on the screen answers',
              caption: 'The game uses only the points. It does not need to know who is playing.',
              concept: true,
            },
          },
          'Finding points is something other than recognising a face. A game needs to know where your knee is, not who you are. Whether the picture is also kept or sent is up to each maker, so it is worth asking. Our guide on [camera games and children](/guides/motion-gaming-privacy-and-safety/) has the questions, and [how {brand} uses the camera](/camera-privacy/) answers them for us.',
        ],
      },
      {
        id: 'limits',
        title: 'What one camera cannot do well',
        text: [
          {
            list: [
              'It sees a flat picture. Left and right are clear, and up and down. How far away something is can only be estimated, so a step towards the screen is harder to read than a step aside.',
              'It sees only what is in view. Feet behind a table are gone, and so is an arm behind your back.',
              'It needs light. In a dim room the picture is grainy or blurred, and the points begin to shake.',
              'It answers a little later than a button. Taking the picture, finding the points and showing the result each take a moment, and a TV can add more. A [game mode on the TV](/guides/camera-tracking-troubleshooting/) often helps.',
            ],
          },
        ],
      },
      {
        id: 'controllers',
        title: 'Movement or a controller?',
        text: [
          {
            table: {
              caption: 'Which one suits what you have in mind',
              head: ['If you want', 'Better choice', 'Why'],
              rows: [
                ['Guests to join in within seconds', 'Movement', 'Nobody has to learn buttons'],
                ['To get everybody off the sofa', 'Movement', 'Sitting still does not work'],
                [
                  'Exact aim, or a long story',
                  'Controller',
                  'Buttons are precise, and hours of play are not tiring',
                ],
                [
                  'To play in a narrow room',
                  'Controller',
                  'Camera games need free floor, for {brand} about 3 by 3 metres',
                ],
                [
                  'Two to four people at the same time',
                  'Look closely',
                  'Some motion games allow it. In {brand} one person plays at a time and others take turns',
                ],
              ],
            },
          },
          'Motion games are also exercise of a kind, but they are games first. {brand} makes no promise about fitness or health.',
        ],
      },
      {
        id: 'begin',
        title: 'How to try it',
        text: [
          'The quickest way is a browser. Our [live demonstration](/demos/dance/) lets a figure follow your movement, with the camera of your computer or phone. Nothing is installed, and the picture stays on your device.',
          'For a real game on a big screen you need an Android TV and an Android phone as its camera. All {games} games are free to play today.',
          { go: '/download/', text: 'Download the app' },
        ],
      },
    ],
    questions: [
      {
        q: 'Is motion gaming the same as gesture control?',
        a: 'Not quite. Gesture control gives orders with the hand, such as “next” or “open”. In motion gaming the whole body plays. Many motion games use a gesture for the menu: in {brand} you raise a hand to begin.',
      },
      {
        q: 'Do I need a special camera?',
        a: 'It depends on the product. Kinect and Nex Playground bring their own camera. {brand} uses the ordinary camera of an Android phone or tablet.',
      },
      {
        q: 'Is Kinect still made?',
        a: 'No. Microsoft has ended the production of Kinect for Windows [4]. What you can use instead is in our [comparison](/guides/kinect-and-nex-playground-alternatives/).',
      },
    ],
    next: [
      [
        '/guides/how-to-play-motion-games-on-tv/',
        'Motion games on your TV',
        'Which way suits the TV you have',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'What you need',
        'TV, phone, free floor, light and Wi-Fi',
      ],
      ['/experiences/', 'All games', 'What each one asks of your body'],
      ['/technology/', 'Our technology', 'How {brand} reads movement in detail'],
    ],
    sources: [
      {
        name: 'Nintendo Switch Sports, store page',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-sports-switch/',
        read: '2027-01-02',
      },
      {
        name: 'Ring Fit Adventure, questions and answers',
        url: 'https://www.nintendo.com/en-gb/Support/Purchases-Subscriptions/Games/Ring-Fit-Adventure-Q-A-1664663.html',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, how it works',
        url: 'https://www.nexplayground.com/how-it-works',
        read: '2027-01-02',
      },
      {
        name: 'Microsoft Q&A, answer on the end of Kinect for Windows',
        url: 'https://learn.microsoft.com/en-us/answers/questions/396575/is-kinect-2-dead-is-there-any-support-will-it-work',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'அசைவு விளையாட்டு என்றால் என்ன? எப்படி இயங்குகிறது?',
    answer: [
      'உடலை அசைத்து விளையாடுவதே அசைவு விளையாட்டு (மோஷன் கேமிங்). நீங்கள் குதித்தால், நகர்ந்தால், கை வீசினால் விளையாட்டும் உடனே அதையே செய்யும். அசைவை அறிய மூன்று வழிகள் உண்டு: கையில் பிடிக்கும் கருவியின் சென்சார்கள், உடலில் அணியும் சென்சார்கள், உங்களைப் பார்க்கும் கேமரா. கேமரா என்றால் எதையும் பிடிக்கவோ அணியவோ தேவையில்லை.',
    ],
    alt: 'திரையின் முன் ஒருவர்; தலை, தோள்கள், கைகள், இடுப்பு, கால்களில் புள்ளிகள் வரையப்பட்டுள்ளன',
    concept: true,
    parts: [
      {
        id: 'kinds',
        title: 'மூன்று வகைகள்',
        text: [
          {
            table: {
              caption: 'உங்கள் அசைவை விளையாட்டு அறியும் விதம்',
              head: ['வகை', 'எதைப் பயன்படுத்துகிறது', 'எதில் சிறந்தது', 'எதில் குறை'],
              rows: [
                [
                  'கையில் பிடிக்கும் கன்ட்ரோலர்',
                  'கன்ட்ரோலரில் உள்ள சென்சார்கள்; உதாரணம்: Nintendo Switch Sports [1]',
                  'ஒரு கையின் கோணமும் வேகமும்',
                  'உடலின் மற்ற பகுதிகளை அது பார்ப்பதில்லை',
                ],
                [
                  'உடலில் அணியும் சென்சார்',
                  'பட்டை அல்லது வளையம்; உதாரணம்: Ring Fit Adventure, காலுக்கு ஒரு பட்டையும் கைகளுக்கு ஒரு வளையமும் [2]',
                  'அது பொருத்தப்பட்ட உடல் பகுதி',
                  'மற்ற பகுதிகள் தெரியாது; முதலில் அதை அணிய வேண்டும்',
                ],
                [
                  'கேமரா',
                  'விளையாடுபவரின் படம்; உதாரணம்: Nex Playground [3], {brand}',
                  'வெறும் கைகளுடன், முழு உடலும் ஒரே நேரத்தில்',
                  'வேகமான விரல் அசைவுகள், குறைந்த வெளிச்சம், கேமராவுக்கு மறைந்திருப்பவை',
                ],
              ],
            },
          },
          'விர்ச்சுவல் ரியாலிட்டி ஹெட்செட்டுகள் பெரும்பாலும் முதல் வகை: தலையையும் கன்ட்ரோலர்களையும் பின்தொடர்கின்றன. அறையில் உள்ள அனைவரும் பார்க்கக்கூடிய திரையில் விளையாடுவதைப் பற்றியதே இந்த வழிகாட்டி.',
        ],
      },
      {
        id: 'from-picture',
        title: 'கேமரா அசைவை விளையாட்டாக மாற்றும் விதம்',
        text: [
          'நீங்கள் குதிப்பதிலிருந்து திரையில் உள்ள பாத்திரம் குதிப்பது வரை நான்கு படிகள். ஒரு விநாடிக்குள் இவை பல முறை நடக்கின்றன.',
          {
            steps: [
              'கேமரா விளையாடுபவரைப் படம் எடுக்கிறது.',
              'மென்பொருள் படத்தில் உடலைக் கண்டறிந்து தோள்கள், முழங்கைகள், இடுப்பு, முழங்கால்கள் போன்ற புள்ளிகளைக் குறிக்கிறது. {brand} 33 புள்ளிகளைப் பயன்படுத்துகிறது.',
              'சற்று முன் இருந்த புள்ளிகளுடன் விளையாட்டு அவற்றை ஒப்பிடுகிறது. இடுப்பும் தோள்களும் சேர்ந்து வேகமாக உயர்ந்தால் அது குதிப்பு. மணிக்கட்டு கேமராவை நோக்கி வேகமாக வந்தால் அது குத்து.',
              'திரையில் உள்ள பாத்திரமும் அதையே செய்கிறது.',
            ],
          },
          {
            picture: {
              name: 'step-gesture',
              alt: 'ஒருவர் கையை உயர்த்த, திரையில் உள்ள பாத்திரம் அதற்குப் பதிலளிக்கிறது',
              caption:
                'விளையாட்டுக்குப் புள்ளிகள் மட்டும் போதும். யார் விளையாடுகிறார் என்று அதற்குத் தெரியத் தேவையில்லை.',
              concept: true,
            },
          },
          'புள்ளிகளைக் கண்டறிவதும் முகத்தை அடையாளம் காண்பதும் வேறு வேறு. உங்கள் முழங்கால் எங்கே இருக்கிறது என்பதே விளையாட்டுக்குத் தேவை; நீங்கள் யார் என்பதல்ல. படம் சேமிக்கப்படுகிறதா, அனுப்பப்படுகிறதா என்பது ஒவ்வொரு தயாரிப்பாளரையும் பொறுத்தது; அதனால் கேட்டுத் தெரிந்துகொள்வது நல்லது. கேட்க வேண்டிய கேள்விகள் [கேமரா விளையாட்டுகளும் குழந்தைகளும்](/guides/motion-gaming-privacy-and-safety/) என்ற வழிகாட்டியில் உள்ளன. எங்கள் பதில்கள் [{brand} கேமராவைப் பயன்படுத்தும் விதம்](/camera-privacy/) பக்கத்தில்.',
        ],
      },
      {
        id: 'limits',
        title: 'ஒரே கேமராவால் சரியாகச் செய்ய முடியாதவை',
        text: [
          {
            list: [
              'அது பார்ப்பது தட்டையான படம். இடம், வலம், மேல், கீழ் தெளிவாகத் தெரியும். எவ்வளவு தூரம் என்பதை ஊகிக்க மட்டுமே முடியும்; அதனால் பக்கவாட்டில் நகர்வதை விட, திரையை நோக்கி வைக்கும் அடியை அறிவது கடினம்.',
              'அதன் பார்வையில் இருப்பது மட்டுமே தெரியும். மேசைக்குப் பின்னால் உள்ள பாதங்களும், முதுகுக்குப் பின்னால் உள்ள கையும் தெரியாது.',
              'வெளிச்சம் தேவை. மங்கலான அறையில் படம் தெளிவற்றுப் போகும்; புள்ளிகள் நடுங்கத் தொடங்கும்.',
              'பொத்தானை விடச் சற்றுத் தாமதமாகவே பதில் வரும். படம் எடுத்தல், புள்ளிகளைக் கண்டறிதல், திரையில் காட்டுதல் ஒவ்வொன்றுக்கும் சிறிது நேரம் ஆகும்; டிவியும் தாமதத்தைக் கூட்டலாம். [டிவியின் கேம் முறை](/guides/camera-tracking-troubleshooting/) பெரும்பாலும் உதவும்.',
            ],
          },
        ],
      },
      {
        id: 'controllers',
        title: 'அசைவா, கன்ட்ரோலரா?',
        text: [
          {
            table: {
              caption: 'நீங்கள் நினைப்பதற்கு எது பொருந்தும்',
              head: ['உங்களுக்கு வேண்டியது', 'சிறந்த தேர்வு', 'காரணம்'],
              rows: [
                [
                  'விருந்தினர்கள் சில விநாடிகளில் சேர்ந்து விளையாட',
                  'அசைவு',
                  'எந்தப் பொத்தானையும் கற்கத் தேவையில்லை',
                ],
                ['அனைவரும் சோஃபாவை விட்டு எழ', 'அசைவு', 'உட்கார்ந்தபடி விளையாட முடியாது'],
                [
                  'துல்லியமாகக் குறி வைக்க, நீண்ட கதை விளையாட்டு விளையாட',
                  'கன்ட்ரோலர்',
                  'பொத்தான்கள் துல்லியமானவை; பல மணி நேரம் விளையாடினாலும் உடல் களைக்காது',
                ],
                [
                  'குறுகிய அறையில் விளையாட',
                  'கன்ட்ரோலர்',
                  'கேமரா விளையாட்டுகளுக்குக் காலியான தரை தேவை; {brand} விளையாட சுமார் 3 மீட்டருக்கு 3 மீட்டர்',
                ],
                [
                  'இரண்டு முதல் நான்கு பேர் ஒரே நேரத்தில் விளையாட',
                  'கவனித்துத் தேர்ந்தெடுங்கள்',
                  'சில அசைவு விளையாட்டுகளில் முடியும். {brand} விளையாட்டுகளில் ஒரு நேரத்தில் ஒருவர்; மற்றவர்கள் முறை மாற்றி விளையாடலாம்',
                ],
              ],
            },
          },
          'அசைவு விளையாட்டுகளில் உடலும் இயங்குகிறது; ஆனாலும் அவை முதலில் விளையாட்டுகளே. உடற்தகுதி, ஆரோக்கியம் பற்றி {brand} எந்த வாக்குறுதியும் தருவதில்லை.',
        ],
      },
      {
        id: 'begin',
        title: 'முயன்று பார்க்க',
        text: [
          'மிக விரைவான வழி உங்கள் உலாவி. எங்கள் [நேரடி டெமோவில்](/demos/dance/) கணினி அல்லது ஃபோனின் கேமரா முன் நீங்கள் அசைய, ஒரு பாத்திரம் உங்களைப் பின்பற்றும். எதையும் நிறுவத் தேவையில்லை; படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
          'பெரிய திரையில் முழு விளையாட்டுக்கு ஓர் Android TV-யும், அதற்குக் கேமராவாக ஓர் Android ஃபோனும் தேவை. எல்லா {games} விளையாட்டுகளையும் இன்று இலவசமாக விளையாடலாம்.',
          { go: '/download/', text: 'செயலியைப் பதிவிறக்க' },
        ],
      },
    ],
    questions: [
      {
        q: 'அசைவு விளையாட்டும் சைகைக் கட்டுப்பாடும் ஒன்றா?',
        a: 'முழுமையாக அல்ல. சைகைக் கட்டுப்பாட்டில் “அடுத்தது”, “திற” போன்ற கட்டளைகளைக் கையால் தருகிறோம். அசைவு விளையாட்டில் முழு உடலும் விளையாடுகிறது. பல விளையாட்டுகள் மெனுவுக்குச் சைகையைப் பயன்படுத்துகின்றன: {brand} விளையாட்டைத் தொடங்கக் கையை உயர்த்தினால் போதும்.',
      },
      {
        q: 'சிறப்புக் கேமரா தேவையா?',
        a: 'அது தயாரிப்பைப் பொறுத்தது. Kinect, Nex Playground ஆகியவை தங்கள் கேமராவுடனே வருகின்றன. {brand} ஓர் Android ஃபோன் அல்லது டேப்லெட்டின் சாதாரணக் கேமராவைப் பயன்படுத்துகிறது.',
      },
      {
        q: 'Kinect இன்னும் தயாரிக்கப்படுகிறதா?',
        a: 'இல்லை. Kinect for Windows தயாரிப்பை Microsoft நிறுத்திவிட்டது [4]. அதற்குப் பதிலாக எவற்றைப் பயன்படுத்தலாம் என்பது எங்கள் [ஒப்பீட்டில்](/guides/kinect-and-nex-playground-alternatives/) உள்ளது.',
      },
    ],
    next: [
      [
        '/guides/how-to-play-motion-games-on-tv/',
        'உங்கள் டிவியில் அசைவு விளையாட்டுகள்',
        'உங்களிடம் உள்ள டிவிக்கு எந்த வழி பொருந்தும்',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'என்னென்ன தேவை',
        'டிவி, ஃபோன், காலியான தரை, வெளிச்சம், Wi-Fi',
      ],
      ['/experiences/', 'எல்லா விளையாட்டுகளும்', 'ஒவ்வொன்றிலும் உடலை எப்படி அசைக்க வேண்டும்'],
      ['/technology/', 'எங்கள் தொழில்நுட்பம்', '{brand} அசைவை அறியும் விதம், விரிவாக'],
    ],
    sources: [
      {
        name: 'Nintendo Switch Sports, விற்பனைப் பக்கம்',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-sports-switch/',
        read: '2027-01-02',
      },
      {
        name: 'Ring Fit Adventure, கேள்வி பதில்',
        url: 'https://www.nintendo.com/en-gb/Support/Purchases-Subscriptions/Games/Ring-Fit-Adventure-Q-A-1664663.html',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, இயங்கும் விதம்',
        url: 'https://www.nexplayground.com/how-it-works',
        read: '2027-01-02',
      },
      {
        name: 'Microsoft Q&A, Kinect for Windows நிறுத்தப்பட்டது பற்றிய பதில்',
        url: 'https://learn.microsoft.com/en-us/answers/questions/396575/is-kinect-2-dead-is-there-any-support-will-it-work',
        read: '2027-01-02',
      },
    ],
  },
};
