import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'Use your phone as the camera for TV games',
    answer: [
      'Stand an Android phone sideways beside the TV, at about chest height, with the front camera facing you, 2 to 3 metres away. Open a game on the TV, scan the QR code with the phone and tap “Open {brand}”. The phone then watches you, and the TV shows the game. Only the points of your body go to the TV, not the picture.',
    ],
    alt: 'A player facing the camera with one arm raised, against a plain dark background',
    concept: true,
    parts: [
      {
        id: 'place',
        title: 'Where should the phone stand?',
        text: [
          'Both devices need the app first. If it is not there yet, begin with [the installation on Android TV](/guides/android-tv-motion-gaming-setup/).',
          {
            table: {
              caption: 'The right place for the phone',
              head: ['', 'Do this', 'Because'],
              rows: [
                [
                  'Position',
                  'Close to the TV, beside it or in front of it',
                  'You look at the TV, so the camera sees you from the front',
                ],
                [
                  'Direction',
                  'Sideways, with the front camera facing you',
                  'The picture is wide, and a step aside stays in it',
                ],
                [
                  'Height',
                  'About as high as your chest',
                  'Head and feet both fit into the picture',
                ],
                [
                  'Distance',
                  '2 to 3 metres from you',
                  'Nearer, and your feet or raised hands are cut off',
                ],
                [
                  'Hold',
                  'Firm. It must not shake or slip',
                  'If the phone moves, the game believes that you have moved',
                ],
                [
                  'Light',
                  'A lamp behind the phone, no window behind you',
                  'The camera needs to see you, not your outline',
                ],
              ],
            },
          },
          'A tripod is handy. A shelf and something heavy for the phone to lean on will do as well. Do not lay it flat, or it sees only the ceiling.',
        ],
      },
      {
        id: 'pair',
        title: 'How to pair phone and TV',
        text: [
          {
            steps: [
              'Put both on the same Wi-Fi.',
              'On the TV, open the app, choose a game and press Play. A QR code appears with the words “No camera on this TV. Use your phone as the camera”.',
              'Scan the code with the camera app of the phone, and open the page it offers.',
              'Tap “Open {brand}”. If the app is not on the phone, the same page offers the download.',
              'Put the phone in its place and step into the picture. The game on the TV starts by itself.',
            ],
          },
          {
            head: 'Without the code',
          },
          'Open the app on the phone and tap “Use as TV camera” at the bottom left. If there is only one TV with the app open, the phone joins it at once. If there are several, pick yours from the list. You can also type the address that the TV shows beside the code, and tap “Connect”.',
        ],
      },
      {
        id: 'signs',
        title: 'What do the signs on the phone mean?',
        text: [
          'The phone shows its picture with your body drawn on it, and beside it a big sign that you can read from where you stand.',
          {
            table: {
              caption: 'The four signs',
              head: ['Colour and words', 'Meaning', 'What to do'],
              rows: [
                [
                  'Blue: “STARTING”',
                  'The camera is opening. On a slow phone this takes a little',
                  'Wait',
                ],
                [
                  'Green: “CAMERA ON”, “1 player seen”',
                  'It sees you',
                  'Play. If it says “2 players seen”, ask the other person to step aside',
                ],
                [
                  'Yellow: “CAMERA ON”, “Nobody in view”',
                  'The camera works, but nobody is in the picture',
                  'Step into the picture, or turn the phone towards you',
                ],
                [
                  'Red: “CAMERA OFF”',
                  'The camera is not allowed, or gives no picture',
                  'Tap “Allow camera” or “Try again”, and close other camera apps',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'not-found',
        title: 'If phone and TV do not find each other',
        text: [
          {
            table: {
              caption: 'What you see, and what helps',
              head: ['What you see', 'Try this'],
              rows: [
                [
                  'The phone says “Looking for {brand} on a TV on this Wi-Fi…” and finds nothing',
                  'Open the app on the TV. Compare the names of the two Wi-Fi networks. Switch off mobile data and VPN on the phone for a moment',
                ],
                [
                  'The page behind the code does not open',
                  'The phone cannot reach the TV. Leave the guest network, or type the address from the TV by hand',
                ],
                [
                  'The TV says “Connect the TV to your home Wi-Fi or network cable.”',
                  'The TV itself has no network. Set it up in the settings of the TV',
                ],
                [
                  'The phone says “Lost” and the name of the TV',
                  'Keep the app open on both. The phone goes on trying by itself',
                ],
              ],
            },
          },
          'If all of that is right and it still fails, the router may be keeping its devices apart. This is called AP isolation or client isolation. It is common in guest and public networks, and devices then cannot find each other although the internet works [1]. Switch it off for your home network, or use a small router of your own. It needs no internet connection.',
        ],
      },
      {
        id: 'longer',
        title: 'For a long evening',
        text: [
          {
            list: [
              'Keep the screen of the phone on and the app in front. In another app, its camera is closed.',
              'Charge the phone before you begin. If it gets hot while charging, unplug it and let it cool: a hot phone follows your movements more slowly.',
              'Silence calls and messages, so that nothing covers the picture.',
              'When you are done, tap “Stop”. The phone is then a phone again.',
            ],
          },
        ],
      },
    ],
    questions: [
      {
        q: 'Can I use the better camera on the back of the phone?',
        a: 'Yes, with “Switch camera” on the phone. But then its screen faces the wall, and you cannot see the signs. Begin with the front camera and change only if the picture is too narrow or too dark.',
      },
      {
        q: 'Can somebody else’s phone take over during the evening?',
        a: 'Yes. In the app on the TV, open Settings. Beside Camera, choose “Use another phone”, and scan the new code with the other phone.',
      },
      {
        q: 'What happens if I open another app on the phone?',
        a: 'The camera stops, and the TV says that the app is not open on the phone. Go back to it, and the camera starts again.',
      },
    ],
    next: [
      [
        '/guides/camera-tracking-troubleshooting/',
        'When tracking goes wrong',
        'It sees you, but misses a move or answers late',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'Is my phone fast enough?',
        'How to test it with numbers',
      ],
      ['/camera-privacy/', 'How the camera is used', 'What the phone reads, sends and keeps'],
      ['/experiences/', 'Choose a game', 'What each one asks of your body'],
    ],
    sources: [
      {
        name: 'TP-Link, what AP isolation is',
        url: 'https://www.tp-link.com/us/blog/2586/what-is-ap-isolation-and-when-to-enable-it-/',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'ஃபோனை டிவி விளையாட்டுக்குக் கேமராவாகப் பயன்படுத்துவது எப்படி?',
    answer: [
      'ஓர் Android ஃபோனை டிவியின் அருகில், மார்பளவு உயரத்தில், கிடைமட்டமாக நிறுத்துங்கள். முன்பக்கக் கேமரா 2 முதல் 3 மீட்டர் தூரத்தில் உள்ள உங்களைப் பார்க்க வேண்டும். டிவியில் ஒரு விளையாட்டைத் திறந்து, QR குறியீட்டை ஃபோனால் ஸ்கேன் செய்து “Open {brand}” என்பதைத் தொடுங்கள். ஃபோன் உங்களைப் பார்க்கும்; டிவி விளையாட்டைக் காட்டும். உடலின் புள்ளிகள் மட்டுமே டிவிக்குச் செல்லும், படம் அல்ல.',
    ],
    alt: 'வெறுமையான இருண்ட பின்னணியில், கேமராவைப் பார்த்தபடி ஒரு கையை உயர்த்தி நிற்கும் ஒருவர்',
    concept: true,
    parts: [
      {
        id: 'place',
        title: 'ஃபோனை எங்கே வைப்பது?',
        text: [
          'முதலில் இரண்டு சாதனங்களிலும் செயலி இருக்க வேண்டும். இன்னும் இல்லையென்றால் [Android TV-யில் நிறுவும் முறையிலிருந்து](/guides/android-tv-motion-gaming-setup/) தொடங்குங்கள்.',
          {
            table: {
              caption: 'ஃபோனுக்கு ஏற்ற இடம்',
              head: ['', 'இப்படிச் செய்யுங்கள்', 'காரணம்'],
              rows: [
                [
                  'இடம்',
                  'டிவியின் பக்கத்தில் அல்லது முன்னால், அதை ஒட்டி',
                  'நீங்கள் டிவியைப் பார்ப்பதால், கேமரா உங்களை நேராகப் பார்க்கும்',
                ],
                [
                  'திசை',
                  'கிடைமட்டமாக; முன்பக்கக் கேமரா உங்களைப் பார்க்கும்படி',
                  'படம் அகலமாக இருக்கும்; பக்கத்தில் ஓர் அடி நகர்ந்தாலும் படத்துக்குள் இருப்பீர்கள்',
                ],
                ['உயரம்', 'ஏறத்தாழ உங்கள் மார்பளவு', 'தலையும் பாதங்களும் படத்துக்குள் அடங்கும்'],
                [
                  'தூரம்',
                  'உங்களிடமிருந்து 2 முதல் 3 மீட்டர்',
                  'இன்னும் அருகில் என்றால் பாதங்களோ உயர்த்திய கைகளோ படத்தில் தெரியாது',
                ],
                [
                  'பிடிமானம்',
                  'உறுதியாக; ஆடவோ சரியவோ கூடாது',
                  'ஃபோன் அசைந்தால், நீங்கள் அசைந்ததாக விளையாட்டு நினைக்கும்',
                ],
                [
                  'வெளிச்சம்',
                  'ஃபோனின் பின்னால் ஒரு விளக்கு; உங்கள் பின்னால் ஜன்னல் வேண்டாம்',
                  'கேமராவுக்கு நீங்கள் தெளிவாகத் தெரிய வேண்டும், வெறும் நிழலுருவமாக அல்ல',
                ],
              ],
            },
          },
          'முக்காலி இருந்தால் வசதி. ஓர் அலமாரியில், கனமான ஒரு பொருளின் மேல் சாய்த்து வைத்தாலும் போதும். ஃபோனைப் படுக்க வைக்காதீர்கள்; அப்போது அதற்குக் கூரை மட்டுமே தெரியும்.',
        ],
      },
      {
        id: 'pair',
        title: 'ஃபோனையும் டிவியையும் இணைப்பது எப்படி?',
        text: [
          {
            steps: [
              'இரண்டையும் ஒரே Wi-Fi-யில் இணைக்கவும்.',
              'டிவியில் செயலியைத் திறந்து, ஒரு விளையாட்டைத் தேர்ந்தெடுத்து Play அழுத்துங்கள். “No camera on this TV. Use your phone as the camera” என்ற வரியுடன் ஒரு QR குறியீடு தோன்றும்.',
              'ஃபோனின் கேமரா செயலியால் குறியீட்டை ஸ்கேன் செய்து, அது காட்டும் பக்கத்தைத் திறக்கவும்.',
              '“Open {brand}” என்பதைத் தொடுங்கள். ஃபோனில் செயலி இல்லையென்றால், அதே பக்கத்தில் பதிவிறக்கும் இணைப்பும் உண்டு.',
              'ஃபோனை அதன் இடத்தில் வைத்துவிட்டு, படத்துக்குள் வாருங்கள். டிவியில் விளையாட்டு தானாகவே தொடங்கும்.',
            ],
          },
          {
            head: 'குறியீடு இல்லாமல்',
          },
          'ஃபோனில் செயலியைத் திறந்து, கீழே இடப்பக்கம் உள்ள “Use as TV camera” என்பதைத் தொடுங்கள். செயலி திறந்திருக்கும் டிவி ஒன்றுதான் என்றால், ஃபோன் உடனே அதனுடன் இணையும். பல டிவிகள் என்றால், பட்டியலில் உங்களுடையதைத் தேர்ந்தெடுங்கள். குறியீட்டின் அருகில் டிவி காட்டும் முகவரியைத் தட்டச்சு செய்து “Connect” என்பதைத் தொடலாம்.',
        ],
      },
      {
        id: 'signs',
        title: 'ஃபோனில் தெரியும் அறிவிப்புகளின் பொருள் என்ன?',
        text: [
          'ஃபோன் தான் பார்க்கும் படத்தை, உங்கள் உடலின் கோடுகளுடன் காட்டுகிறது. அதன் அருகில், நீங்கள் நிற்கும் இடத்திலிருந்தே படிக்கக்கூடிய பெரிய அறிவிப்பு இருக்கும்.',
          {
            table: {
              caption: 'நான்கு அறிவிப்புகள்',
              head: ['நிறமும் சொற்களும்', 'பொருள்', 'என்ன செய்வது'],
              rows: [
                [
                  'நீலம்: “STARTING”',
                  'கேமரா திறந்துகொண்டிருக்கிறது. மெதுவான ஃபோனில் சற்று நேரமாகும்',
                  'காத்திருங்கள்',
                ],
                [
                  'பச்சை: “CAMERA ON”, “1 player seen”',
                  'உங்களைப் பார்க்கிறது',
                  'விளையாடுங்கள். “2 players seen” என்றால், மற்றவரை ஒதுங்கி நிற்கச் சொல்லுங்கள்',
                ],
                [
                  'மஞ்சள்: “CAMERA ON”, “Nobody in view”',
                  'கேமரா இயங்குகிறது; ஆனால் படத்தில் யாரும் இல்லை',
                  'படத்துக்குள் வாருங்கள், அல்லது ஃபோனை உங்கள் பக்கம் திருப்புங்கள்',
                ],
                [
                  'சிவப்பு: “CAMERA OFF”',
                  'கேமராவுக்கு அனுமதி இல்லை, அல்லது படம் வரவில்லை',
                  '“Allow camera” அல்லது “Try again” என்பதைத் தொடுங்கள்; கேமராவைப் பயன்படுத்தும் மற்ற செயலிகளை மூடுங்கள்',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'not-found',
        title: 'ஃபோனும் டிவியும் ஒன்றையொன்று கண்டறியாவிட்டால்',
        text: [
          {
            table: {
              caption: 'நீங்கள் பார்ப்பதும், அதற்கு உதவுவதும்',
              head: ['நீங்கள் பார்ப்பது', 'இதை முயலுங்கள்'],
              rows: [
                [
                  'ஃபோன் “Looking for {brand} on a TV on this Wi-Fi…” என்று தேடிக்கொண்டே இருக்கிறது',
                  'டிவியில் செயலியைத் திறக்கவும். இரண்டின் Wi-Fi பெயரும் ஒன்றா என்று பாருங்கள். ஃபோனில் மொபைல் டேட்டாவையும் VPN-ஐயும் சற்று நேரம் நிறுத்துங்கள்',
                ],
                [
                  'குறியீட்டை ஸ்கேன் செய்த பிறகு பக்கம் திறக்கவில்லை',
                  'ஃபோனால் டிவியை அடைய முடியவில்லை. விருந்தினர் நெட்வொர்க்கிலிருந்து வெளியே வாருங்கள், அல்லது டிவி காட்டும் முகவரியை நீங்களே தட்டச்சு செய்யுங்கள்',
                ],
                [
                  'டிவி “Connect the TV to your home Wi-Fi or network cable.” என்கிறது',
                  'டிவியே நெட்வொர்க்கில் இல்லை. டிவியின் அமைப்புகளில் அதை இணைக்கவும்',
                ],
                [
                  'ஃபோன் “Lost” என்று டிவியின் பெயருடன் சொல்கிறது',
                  'இரண்டிலும் செயலியைத் திறந்தே வையுங்கள். ஃபோன் தானாகவே மீண்டும் முயலும்',
                ],
              ],
            },
          },
          'இவை அனைத்தும் சரியாக இருந்தும் இணையவில்லை என்றால், ரூட்டர் சாதனங்களைத் தனித்தனியாகப் பிரித்து வைத்திருக்கலாம். இதற்கு AP isolation அல்லது client isolation என்று பெயர். விருந்தினர், பொது நெட்வொர்க்குகளில் இது வழக்கம்; அப்போது இணையம் இயங்கினாலும் சாதனங்கள் ஒன்றையொன்று கண்டறிய முடியாது [1]. உங்கள் வீட்டு நெட்வொர்க்கில் அதை நிறுத்துங்கள், அல்லது உங்களுக்கென ஒரு சிறிய ரூட்டரைப் பயன்படுத்துங்கள். அதற்கு இணைய இணைப்பு தேவையில்லை.',
        ],
      },
      {
        id: 'longer',
        title: 'நீண்ட நேரம் விளையாடும்போது',
        text: [
          {
            list: [
              'ஃபோனின் திரை அணையாமல், செயலி திறந்தே இருக்கட்டும். வேறு செயலிக்குச் சென்றால் கேமரா நின்றுவிடும்.',
              'தொடங்கும் முன் ஃபோனைச் சார்ஜ் செய்யுங்கள். சார்ஜ் ஆகும்போது சூடானால், இணைப்பை எடுத்துவிட்டுச் சற்று ஆறவிடுங்கள்: சூடான ஃபோன் அசைவுகளை மெதுவாகவே பின்தொடரும்.',
              'அழைப்புகளும் செய்திகளும் படத்தை மறைக்காதபடி ஒலியையும் அறிவிப்புகளையும் நிறுத்தி வையுங்கள்.',
              'முடிந்ததும் “Stop” என்பதைத் தொடுங்கள். பிறகு அது உங்கள் வழக்கமான ஃபோன்தான்.',
            ],
          },
        ],
      },
    ],
    questions: [
      {
        q: 'ஃபோனின் பின்பக்கம் உள்ள நல்ல கேமராவைப் பயன்படுத்தலாமா?',
        a: 'பயன்படுத்தலாம்; ஃபோனில் “Switch camera” என்பதைத் தொடுங்கள். ஆனால் அப்போது திரை சுவர் பக்கம் இருக்கும்; அறிவிப்புகளை உங்களால் பார்க்க முடியாது. முன்பக்கக் கேமராவிலேயே தொடங்குங்கள். படம் மிகக் குறுகலாகவோ இருட்டாகவோ இருந்தால் மட்டும் மாற்றுங்கள்.',
      },
      {
        q: 'இடையில் வேறொருவரின் ஃபோனுக்கு மாறலாமா?',
        a: 'மாறலாம். டிவியில் செயலியின் Settings-ஐத் திறந்து, Camera என்ற வரியில் “Use another phone” என்பதைத் தேர்ந்தெடுங்கள். புதிய குறியீட்டை அந்த ஃபோனால் ஸ்கேன் செய்யுங்கள்.',
      },
      {
        q: 'ஃபோனில் வேறு செயலியைத் திறந்தால் என்ன ஆகும்?',
        a: 'கேமரா நின்றுவிடும்; ஃபோனில் செயலி திறந்திருக்கவில்லை என்று டிவி சொல்லும். மீண்டும் செயலிக்கு வந்தால் கேமராவும் இயங்கத் தொடங்கும்.',
      },
    ],
    next: [
      [
        '/guides/camera-tracking-troubleshooting/',
        'அசைவு சரியாகத் தெரியாதபோது',
        'உங்களைப் பார்க்கிறது; ஆனால் அசைவைத் தவறவிடுகிறது, தாமதிக்கிறது',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'என் ஃபோனுக்கு வேகம் போதுமா?',
        'எண்களைக் கொண்டு சோதிக்கும் முறை',
      ],
      ['/camera-privacy/', 'கேமரா பயன்படும் விதம்', 'ஃபோன் எதைப் பார்க்கிறது, அனுப்புகிறது, சேமிக்கிறது'],
      ['/experiences/', 'ஒரு விளையாட்டைத் தேர்ந்தெடுக்க', 'ஒவ்வொன்றிலும் உடலை எப்படி அசைக்க வேண்டும்'],
    ],
    sources: [
      {
        name: 'TP-Link, AP isolation என்றால் என்ன',
        url: 'https://www.tp-link.com/us/blog/2586/what-is-ap-isolation-and-when-to-enable-it-/',
        read: '2027-01-02',
      },
    ],
  },
};
