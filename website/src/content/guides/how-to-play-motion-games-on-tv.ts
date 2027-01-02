import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'How to play motion games on your TV: the options',
    answer: [
      'There are four ways: a game console with motion controllers, a camera box on the HDMI socket, a phone app whose picture goes to the TV, or an Android TV with a phone as its camera. Which one suits you depends on the TV you have, on how many want to play at the same time, and on what you are ready to buy.',
    ],
    alt: 'A living room: one person plays a running game in front of the TV, another watches from the sofa',
    concept: true,
    parts: [
      {
        id: 'four-ways',
        title: 'The four ways, side by side',
        text: [
          {
            table: {
              caption: 'What each way needs besides the TV',
              head: ['Way', 'What you need', 'Who plays', 'Suits'],
              rows: [
                [
                  'Console with motion controllers, for example Nintendo Switch Sports',
                  'The console, its controllers and the game',
                  'One to four on one console [1]',
                  'Families who also want other console games',
                ],
                [
                  'Camera box, for example Nex Playground',
                  'The box and a free HDMI socket. Wi-Fi to load the games [2]',
                  'Up to four [2]',
                  'Those who want one finished thing, where it is sold',
                ],
                [
                  'Phone app, for example Active Arcade',
                  'A phone or tablet, and a cable or AirPlay to bring its picture to the TV [3]',
                  'One, in some games two [3]',
                  'iPhone owners, and a first try',
                ],
                [
                  'Android TV with a phone as its camera, for example {brand}',
                  'An Android phone on the same Wi-Fi as the TV',
                  'One at a time, the others take turns',
                  'Homes that already have both devices',
                ],
              ],
            },
          },
          'The fourth way is ours, so read us with that in mind. If you have an Android TV and an Android phone, [download the app](/download/) and try it. All {games} games are free to play today.',
        ],
      },
      {
        id: 'your-tv',
        title: 'Which way works with my TV?',
        text: [
          {
            table: {
              caption: 'Start from the TV you have',
              head: ['Your TV', 'What is possible'],
              rows: [
                [
                  'Android TV or Google TV',
                  'All four ways. For {brand} the app goes on the TV itself',
                ],
                [
                  'Another smart TV with HDMI',
                  'Console, camera box or a phone by cable. {brand} does not run on the TV itself, but it does on an Android TV device in the HDMI socket',
                ],
                [
                  'An older TV with HDMI, without apps',
                  'The same. The TV only has to show the picture',
                ],
                [
                  'A TV without HDMI',
                  'None of the four as it is. A tablet can be screen and camera in one',
                ],
              ],
            },
          },
          'Not sure which TV you have? Open its settings and look under About. On Sony’s sets, for example, the line “Android TV OS version” stands there [4]. A device in the HDMI socket counts as well: Google’s own streamer also runs Android TV OS [5].',
        ],
      },
      {
        id: 'choose',
        title: 'Which one should I choose?',
        text: [
          {
            list: [
              'Two to four want to play at the same moment: a console or Nex Playground. In {brand} one person plays at a time.',
              'You want to buy nothing: a phone app, or {brand} if the TV runs Android TV.',
              'You want exact control of a racket or a sword: a console. Sensors in the hand feel a turn of the wrist that a camera misses.',
              'You want empty hands and the whole body in the game: one of the three camera ways.',
              'You want to read the game in Tamil: three of our games can do that. The menus are in English.',
            ],
          },
          'Prices, rules for public use and what is sold in India are in our [comparison of Kinect, Nex Playground and others](/guides/kinect-and-nex-playground-alternatives/).',
        ],
      },
      {
        id: 'cost',
        title: 'What does it cost to begin?',
        text: [
          'Count everything, not only the device. A console needs a game and, for more players, perhaps more controllers. Nex Playground comes with five games, and the others need a pass that runs for three or twelve months [6]. A phone app costs little or nothing, but the phone needs a stand and perhaps a cable.',
          'For {brand} the app is free today. Android TV and phone are the real cost if you do not have them yet.',
        ],
      },
      {
        id: 'before-buying',
        title: 'Check this before you buy anything',
        text: [
          {
            steps: [
              'Measure the floor in front of the TV. Nex Playground asks for about 6 by 6 feet, which is 1.8 by 1.8 metres [7]. {brand} needs about 3 by 3 metres.',
              'Look for a free HDMI socket and a power socket near it.',
              'Ask who will play together, and how often.',
              'See whether the device is sold, and repaired, in your country.',
              'Try out how it feels to play with a camera. Our [live demonstration](/demos/dance/) runs in a browser, and nothing is installed.',
            ],
          },
          'How much light and which phone you need is in [what you need for motion gaming](/guides/motion-gaming-hardware-requirements/).',
        ],
      },
    ],
    questions: [
      {
        q: 'Can I send the phone’s picture to the TV without a cable?',
        a: 'Often yes, by screen mirroring. But the picture then arrives a little later, and in a motion game you notice that. A cable is the better choice. With {brand} on an Android TV there is no mirroring: the TV draws the game itself, and the phone only watches.',
      },
      {
        q: 'Do motion games need a smart TV?',
        a: 'Not by themselves. A console, a camera box or an Android TV device does the work, and the TV shows the picture. Only an app that runs on the TV itself needs the right system on it.',
      },
    ],
    next: [
      [
        '/guides/android-tv-motion-gaming-setup/',
        'Set up on Android TV',
        'Every step, also for a TV without a browser',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'What you need',
        'TV, phone, free floor, light and Wi-Fi',
      ],
      [
        '/guides/kinect-and-nex-playground-alternatives/',
        'The products compared',
        'Prices, players, public use and India',
      ],
      ['/experiences/', 'Our games', 'What each one asks of your body'],
    ],
    sources: [
      {
        name: 'Nintendo Switch Sports, store page',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-sports-switch/',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, how it works',
        url: 'https://www.nexplayground.com/how-it-works',
        read: '2027-01-02',
      },
      {
        name: 'Active Arcade in the App Store',
        url: 'https://apps.apple.com/us/app/id1553158383',
        read: '2027-01-02',
      },
      {
        name: 'Sony, how to check the Android version of a TV',
        url: 'https://www.sony-asia.com/electronics/support/articles/00276061',
        read: '2027-01-02',
      },
      {
        name: 'Google TV Streamer, technical data',
        url: 'https://store.google.com/product/google_tv_streamer_specs?hl=en-us',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, Play Pass',
        url: 'https://www.nexplayground.com/play-pass',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, distance and play area',
        url: 'https://support.nexplayground.com/en/articles/13146545-operating-conditions-player-distance-play-area-device-placement',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'டிவியில் அசைவு விளையாட்டு விளையாட என்னென்ன வழிகள்?',
    answer: [
      'நான்கு வழிகள் உள்ளன: அசைவை உணரும் கன்ட்ரோலர்கள் கொண்ட கன்சோல், HDMI-யில் இணைக்கும் கேமராப் பெட்டி, தன் படத்தை டிவிக்கு அனுப்பும் ஃபோன் செயலி, ஃபோனைக் கேமராவாகக் கொண்ட Android TV. உங்களிடம் எந்த டிவி உள்ளது, ஒரே நேரத்தில் எத்தனை பேர் விளையாட வேண்டும், எதை வாங்கத் தயார் என்பதைப் பொறுத்து உங்களுக்கு ஏற்றது மாறும்.',
    ],
    alt: 'ஒரு வரவேற்பறை: ஒருவர் டிவியின் முன் ஓட்ட விளையாட்டை விளையாடுகிறார், மற்றொருவர் சோஃபாவில் அமர்ந்து பார்க்கிறார்',
    concept: true,
    parts: [
      {
        id: 'four-ways',
        title: 'நான்கு வழிகளும் ஒரே பார்வையில்',
        text: [
          {
            table: {
              caption: 'டிவி தவிர ஒவ்வொன்றுக்கும் என்ன தேவை',
              head: ['வழி', 'தேவையானவை', 'எத்தனை பேர்', 'யாருக்குப் பொருந்தும்'],
              rows: [
                [
                  'அசைவுக் கன்ட்ரோலர் உள்ள கன்சோல்; உதாரணம்: Nintendo Switch Sports',
                  'கன்சோல், அதன் கன்ட்ரோலர்கள், விளையாட்டு',
                  'ஒரே கன்சோலில் ஒருவர் முதல் நால்வர் வரை [1]',
                  'மற்ற கன்சோல் விளையாட்டுகளும் வேண்டும் என்ற குடும்பங்களுக்கு',
                ],
                [
                  'கேமராப் பெட்டி; உதாரணம்: Nex Playground',
                  'அந்தப் பெட்டியும் காலியான ஒரு HDMI இணைப்பும்; விளையாட்டுகளை ஏற்ற Wi-Fi [2]',
                  'நால்வர் வரை [2]',
                  'எல்லாம் ஒரே கருவியில் வேண்டும் என்பவர்களுக்கு, அது விற்கப்படும் நாடுகளில்',
                ],
                [
                  'ஃபோன் செயலி; உதாரணம்: Active Arcade',
                  'ஃபோன் அல்லது டேப்லெட்; அதன் படத்தை டிவிக்குக் கொண்டுவரக் கேபிள் அல்லது AirPlay [3]',
                  'ஒருவர்; சிலவற்றில் இருவர் [3]',
                  'iPhone வைத்திருப்பவர்களுக்கும் முதல் முயற்சிக்கும்',
                ],
                [
                  'ஃபோனைக் கேமராவாகக் கொண்ட Android TV; உதாரணம்: {brand}',
                  'டிவி உள்ள அதே Wi-Fi-யில் ஓர் Android ஃபோன்',
                  'ஒரு நேரத்தில் ஒருவர்; மற்றவர்கள் முறை மாற்றி',
                  'இரண்டு சாதனங்களும் ஏற்கெனவே உள்ள வீடுகளுக்கு',
                ],
              ],
            },
          },
          'நான்காவது வழி எங்களுடையது; அதை மனதில் வைத்துப் படியுங்கள். உங்களிடம் Android TV-யும் Android ஃபோனும் இருந்தால் [செயலியைப் பதிவிறக்கி](/download/) முயன்று பாருங்கள். எல்லா {games} விளையாட்டுகளையும் இன்று இலவசமாக விளையாடலாம்.',
        ],
      },
      {
        id: 'your-tv',
        title: 'என் டிவியில் எந்த வழி சரிவரும்?',
        text: [
          {
            table: {
              caption: 'உங்களிடம் உள்ள டிவியிலிருந்து தொடங்குங்கள்',
              head: ['உங்கள் டிவி', 'எவை முடியும்'],
              rows: [
                [
                  'Android TV அல்லது Google TV',
                  'நான்கு வழிகளும் முடியும். {brand} செயலியை டிவியிலேயே நிறுவலாம்',
                ],
                [
                  'HDMI உள்ள வேறு ஸ்மார்ட் டிவி',
                  'கன்சோல், கேமராப் பெட்டி, கேபிளில் இணைத்த ஃபோன். {brand} அந்த டிவியிலேயே இயங்காது; HDMI-யில் ஓர் Android TV சாதனத்தை இணைத்தால் அதில் இயங்கும்',
                ],
                [
                  'HDMI உள்ள, செயலிகள் இல்லாத பழைய டிவி',
                  'மேலே சொன்னவை அனைத்தும். டிவி படத்தைக் காட்டினால் போதும்',
                ],
                [
                  'HDMI இல்லாத டிவி',
                  'நான்கில் எதுவும் நேரடியாக முடியாது. ஒரு டேப்லெட்டையே திரையாகவும் கேமராவாகவும் பயன்படுத்தலாம்',
                ],
              ],
            },
          },
          'உங்கள் டிவி எந்த வகை என்று தெரியவில்லையா? அதன் அமைப்புகளில் About பகுதியைப் பாருங்கள். உதாரணமாக, Sony டிவிகளில் “Android TV OS version” என்ற வரி அங்கே இருக்கும் [4]. HDMI-யில் இணைக்கும் சாதனமும் போதும்: Google-இன் சொந்த ஸ்ட்ரீமரும் Android TV OS-இல்தான் இயங்குகிறது [5].',
        ],
      },
      {
        id: 'choose',
        title: 'எதைத் தேர்ந்தெடுப்பது?',
        text: [
          {
            list: [
              'இரண்டு முதல் நான்கு பேர் ஒரே நேரத்தில் விளையாட வேண்டும்: கன்சோல் அல்லது Nex Playground. {brand} விளையாட்டுகளில் ஒரு நேரத்தில் ஒருவர் மட்டுமே.',
              'புதிதாக எதையும் வாங்க விருப்பமில்லை: ஒரு ஃபோன் செயலி; டிவி Android TV என்றால் {brand}.',
              'மட்டையையோ வாளையோ துல்லியமாகக் கையாள வேண்டும்: கன்சோல். மணிக்கட்டு திரும்புவதைக் கையில் உள்ள சென்சார் உணரும்; கேமரா தவறவிடலாம்.',
              'வெறும் கைகளுடன் முழு உடலும் விளையாட வேண்டும்: கேமராவைப் பயன்படுத்தும் மூன்று வழிகளில் ஒன்று.',
              'திரையில் தமிழ் வேண்டும்: எங்கள் விளையாட்டுகளில் மூன்று தமிழிலும் உள்ளன. மெனுக்கள் ஆங்கிலத்தில்.',
            ],
          },
          'விலை, பொது இடங்களில் பயன்படுத்தும் விதிகள், இந்தியாவில் எவை கிடைக்கின்றன என்பவை எங்கள் [Kinect, Nex Playground ஒப்பீட்டில்](/guides/kinect-and-nex-playground-alternatives/) உள்ளன.',
        ],
      },
      {
        id: 'cost',
        title: 'தொடங்க எவ்வளவு செலவாகும்?',
        text: [
          'கருவியின் விலையை மட்டும் பார்க்காதீர்கள். கன்சோலுக்கு விளையாட்டையும் வாங்க வேண்டும்; பலர் விளையாடக் கூடுதல் கன்ட்ரோலர்கள் தேவைப்படலாம். Nex Playground ஐந்து விளையாட்டுகளுடன் வருகிறது; மற்றவற்றுக்கு மூன்று அல்லது பன்னிரண்டு மாதச் சந்தா வேண்டும் [6]. ஃபோன் செயலிக்குச் செலவு குறைவு அல்லது இல்லை; ஆனால் ஃபோனுக்கு ஒரு தாங்கியும், ஒருவேளை கேபிளும் தேவை.',
          '{brand} செயலி இன்று இலவசம். Android TV-யும் ஃபோனும் உங்களிடம் இல்லையென்றால், அவற்றை வாங்குவதே உண்மையான செலவு.',
        ],
      },
      {
        id: 'before-buying',
        title: 'வாங்கும் முன் இவற்றைப் பாருங்கள்',
        text: [
          {
            steps: [
              'டிவியின் முன் உள்ள தரையை அளந்து பாருங்கள். Nex Playground சுமார் 6 அடிக்கு 6 அடி, அதாவது 1.8 மீட்டருக்கு 1.8 மீட்டர் கேட்கிறது [7]. {brand} விளையாடச் சுமார் 3 மீட்டருக்கு 3 மீட்டர் தேவை.',
              'காலியான HDMI இணைப்பும் அதன் அருகில் மின் இணைப்பும் உள்ளனவா என்று பாருங்கள்.',
              'யார் யார் சேர்ந்து விளையாடுவார்கள், எவ்வளவு அடிக்கடி என்று யோசியுங்கள்.',
              'அந்தக் கருவி உங்கள் நாட்டில் விற்கப்படுகிறதா, பழுதானால் சரிசெய்ய முடியுமா என்று விசாரியுங்கள்.',
              'கேமரா முன் விளையாடுவது எப்படி இருக்கும் என்று முயன்று பாருங்கள். எங்கள் [நேரடி டெமோ](/demos/dance/) உலாவியிலேயே இயங்கும்; எதையும் நிறுவத் தேவையில்லை.',
            ],
          },
          'எவ்வளவு வெளிச்சம், எப்படிப்பட்ட ஃபோன் வேண்டும் என்பதை [அசைவு விளையாட்டுக்குத் தேவையானவை](/guides/motion-gaming-hardware-requirements/) என்ற வழிகாட்டி சொல்கிறது.',
        ],
      },
    ],
    questions: [
      {
        q: 'கேபிள் இல்லாமல் ஃபோனின் படத்தை டிவிக்கு அனுப்பலாமா?',
        a: 'பெரும்பாலும் முடியும்; அதற்குத் திரைப் பகிர்வு (screen mirroring) என்று பெயர். ஆனால் படம் சற்றுத் தாமதமாக வரும்; அசைவு விளையாட்டில் அது தெரியும். அதனால் கேபிளே நல்லது. Android TV-யில் {brand} விளையாடும்போது இந்தப் பகிர்வு தேவையில்லை: விளையாட்டை டிவியே காட்டுகிறது; ஃபோன் உங்களைப் பார்க்க மட்டுமே.',
      },
      {
        q: 'அசைவு விளையாட்டுக்கு ஸ்மார்ட் டிவி கட்டாயமா?',
        a: 'கட்டாயமில்லை. கன்சோல், கேமராப் பெட்டி அல்லது Android TV சாதனம்தான் விளையாட்டை இயக்குகிறது; டிவி படத்தைக் காட்டினால் போதும். டிவியிலேயே நிறுவும் செயலிக்கு மட்டும் அதற்கேற்ற இயங்குதளம் டிவியில் இருக்க வேண்டும்.',
      },
    ],
    next: [
      [
        '/guides/android-tv-motion-gaming-setup/',
        'Android TV-யில் அமைத்தல்',
        'ஒவ்வொரு படியும்; உலாவி இல்லாத டிவிக்கும்',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'என்னென்ன தேவை',
        'டிவி, ஃபோன், காலியான தரை, வெளிச்சம், Wi-Fi',
      ],
      [
        '/guides/kinect-and-nex-playground-alternatives/',
        'தயாரிப்புகளின் ஒப்பீடு',
        'விலை, எத்தனை பேர், பொதுப் பயன்பாடு, இந்தியா',
      ],
      ['/experiences/', 'எங்கள் விளையாட்டுகள்', 'ஒவ்வொன்றிலும் உடலை எப்படி அசைக்க வேண்டும்'],
    ],
    sources: [
      {
        name: 'Nintendo Switch Sports, விற்பனைப் பக்கம்',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-sports-switch/',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, இயங்கும் விதம்',
        url: 'https://www.nexplayground.com/how-it-works',
        read: '2027-01-02',
      },
      {
        name: 'App Store-இல் Active Arcade',
        url: 'https://apps.apple.com/us/app/id1553158383',
        read: '2027-01-02',
      },
      {
        name: 'Sony, டிவியின் Android பதிப்பைப் பார்க்கும் முறை',
        url: 'https://www.sony-asia.com/electronics/support/articles/00276061',
        read: '2027-01-02',
      },
      {
        name: 'Google TV Streamer, தொழில்நுட்ப விவரங்கள்',
        url: 'https://store.google.com/product/google_tv_streamer_specs?hl=en-us',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, Play Pass சந்தா',
        url: 'https://www.nexplayground.com/play-pass',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, தூரமும் விளையாடும் இடமும்',
        url: 'https://support.nexplayground.com/en/articles/13146545-operating-conditions-player-distance-play-area-device-placement',
        read: '2027-01-02',
      },
    ],
  },
};
