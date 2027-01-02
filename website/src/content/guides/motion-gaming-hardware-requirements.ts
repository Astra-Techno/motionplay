import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'What you need for motion gaming: TV, phone, space',
    answer: [
      'Motion gaming with a camera needs four things: a screen, a camera, free floor and light. For {brand} at home that means an Android TV, or an Android TV device on any TV with HDMI, and an Android phone as the camera. Both need Android 8 or newer and the same Wi-Fi. Keep about 3 by 3 metres of floor free.',
    ],
    alt: 'A screen on a stand with a camera on top, and a player jumping inside a marked square on the floor',
    concept: true,
    parts: [
      {
        id: 'minimum',
        title: 'The smallest set-up that works',
        text: [
          'This is the minimum for a home or a first trial. If you have it all, [download the app](/download/) and begin. What a school, a mall or a hall needs is on the page with our [configurations for venues](/hardware/).',
          {
            table: {
              caption: 'What {brand} needs, and what makes it better',
              head: ['Part', 'Minimum', 'Better'],
              rows: [
                [
                  'TV',
                  'Android TV, or an Android TV device on HDMI, with Android 8 and an ARM processor',
                  'A TV with a game mode, which shortens the delay',
                ],
                [
                  'Camera',
                  'An Android phone or tablet with Android 8 and an ARM processor',
                  'The newest phone in the house',
                ],
                [
                  'Stand',
                  'Anything that holds the phone sideways and quite still, at about chest height',
                  'A small tripod with a phone holder',
                ],
                [
                  'Floor',
                  'About 3 by 3 metres, dry, level and empty',
                  'A little more, so that those who watch stand well aside',
                ],
                [
                  'Light',
                  'A well lit room, with the light falling on the player',
                  'A lamp behind the phone, and no window behind the player',
                ],
                [
                  'Network',
                  'TV and phone on the same Wi-Fi',
                  'A router in the same room. Internet is needed only for the download and for updates',
                ],
              ],
            },
          },
          'You can also leave out the TV: a phone or tablet is then camera and screen in one.',
        ],
      },
      {
        id: 'space',
        title: 'How much space do motion games need?',
        text: [
          'It depends on the camera and on the movements. Nex Playground names about 6 by 6 feet, or 1.8 by 1.8 metres, as the least [1]. For {brand} we recommend about 3 by 3 metres. This is how it is used:',
          {
            list: [
              'The player stands 2 to 3 metres from the phone. About 2.5 metres is a good place for a mark on the floor.',
              'On each side there is room for a quick step and a stretched arm.',
              'Above, nothing hangs within reach of a raised hand or a jump: no fan, no lamp.',
              'For Ring Rivals, and for a light bat in Six Ball Challenge, keep two metres clear on every side.',
            ],
          },
          'If the room is long and narrow, try Six Ball Challenge with empty hands first. You stand in one place and need no run-up. More on shoes, floor and children is in the [safety guidelines](/safety/).',
        ],
      },
      {
        id: 'phone',
        title: 'Which phone is good enough?',
        text: [
          'We name no models, because we have tried only a few. What counts is how often in a second the phone can work out where your body is. Twenty times or more is good. Below about twelve, quick moves are missed.',
          'Three things decide that: how fast the phone is, how much light there is, and how warm the phone gets. In a dark room many cameras take fewer pictures, and then even a fast phone follows slowly.',
        ],
      },
      {
        id: 'test',
        title: 'How to test what you already own',
        text: [
          {
            steps: [
              'Look up the Android version. On a phone it is in Settings, under “About phone” [2]. On a TV it is in the settings under About [3].',
              'Measure the floor, and look where the phone could stand.',
              'Install the app on TV and phone. The [set-up guide for Android TV](/guides/android-tv-motion-gaming-setup/) has every step.',
              'On the TV, open Settings in the app and switch on “Tracking test numbers”.',
              'Play a round and read the numbers. Afterwards switch them off again.',
            ],
          },
          {
            table: {
              caption: 'What the test numbers should say',
              head: ['On the screen', 'Good', 'Look into it'],
              rows: [
                ['Tracking', '20 readings a second or more', 'Under 12'],
                ['Body model', 'Under 50 ms', 'Over 90 ms'],
                ['Drawing', '45 fps or more', 'Under 25'],
                ['Wi-Fi round trip', 'Under 30 ms', 'Over 120 ms'],
              ],
            },
          },
          'These are our working values and not a standard. If a number is poor, [when tracking goes wrong](/guides/camera-tracking-troubleshooting/) tells you what to change.',
        ],
      },
      {
        id: 'not-needed',
        title: 'What you do not need',
        text: [
          {
            list: [
              'No console, no controller and nothing to wear.',
              'No special depth camera. The ordinary front camera of the phone is enough.',
              'No fast internet line. Once the app is installed, the games run without internet.',
            ],
          },
        ],
      },
    ],
    questions: [
      {
        q: 'Is a small Android TV stick or box fast enough?',
        a: 'We cannot promise it for every one. When a phone is the camera, the phone does the work of finding your body, and the stick only has to draw the game. If the picture jerks, open Settings in the app and set Picture to “TV (smooth)”.',
      },
      {
        q: 'Can a tablet be the camera?',
        a: 'Yes, an Android tablet with a camera does the same job as a phone. It is heavier, so make sure that the stand holds it.',
      },
      {
        q: 'Does the phone need a SIM card?',
        a: 'No. It talks to the TV over Wi-Fi. An older phone without a SIM card can be the camera, if it is fast enough.',
      },
    ],
    next: [
      [
        '/guides/android-tv-motion-gaming-setup/',
        'Set up on Android TV',
        'From the download to the first round',
      ],
      [
        '/guides/use-your-phone-as-a-gaming-camera/',
        'Your phone as the camera',
        'Where it stands and how it finds the TV',
      ],
      ['/experiences/', 'Compare the games', 'Which movements and how much floor each needs'],
      ['/hardware/', 'For a venue', 'Three configurations, with power and light'],
    ],
    sources: [
      {
        name: 'Nex Playground, distance and play area',
        url: 'https://support.nexplayground.com/en/articles/13146545-operating-conditions-player-distance-play-area-device-placement',
        read: '2027-01-02',
      },
      {
        name: 'Google, check your Android version',
        url: 'https://support.google.com/android/answer/7680439?hl=en',
        read: '2027-01-02',
      },
      {
        name: 'Sony, how to check the Android version of a TV',
        url: 'https://www.sony-asia.com/electronics/support/articles/00276061',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'அசைவு விளையாட்டுக்கு எவ்வளவு இடம், எந்த ஃபோன் தேவை?',
    answer: [
      'கேமராவின் முன் விளையாட நான்கு விஷயங்கள் தேவை: திரை, கேமரா, காலியான தரை, வெளிச்சம். வீட்டில் {brand} விளையாட, ஓர் Android TV அல்லது HDMI உள்ள எந்த டிவியிலும் இணைத்த Android TV சாதனமும், கேமராவாக ஓர் Android ஃபோனும் வேண்டும். இரண்டிலும் Android 8 அல்லது புதியது, ஒரே Wi-Fi. சுமார் 3 மீட்டருக்கு 3 மீட்டர் தரை காலியாக இருக்கட்டும்.',
    ],
    alt: 'தாங்கியில் ஒரு திரை, அதன் மேல் கேமரா; தரையில் குறித்த சதுரத்துக்குள் ஒருவர் குதிக்கிறார்',
    concept: true,
    parts: [
      {
        id: 'minimum',
        title: 'குறைந்தபட்ச அமைப்பு',
        text: [
          'வீட்டுக்கும் முதல் முயற்சிக்கும் இது போதும். எல்லாம் இருந்தால் [செயலியைப் பதிவிறக்கி](/download/) தொடங்குங்கள். பள்ளி, மால், அரங்கம் போன்ற இடங்களுக்கு என்ன வேண்டும் என்பது [பொது இடங்களுக்கான அமைப்புகள்](/hardware/) பக்கத்தில் உள்ளது.',
          {
            table: {
              caption: '{brand} விளையாட எவை தேவை, எவை இருந்தால் இன்னும் நல்லது',
              head: ['எது', 'குறைந்தபட்சம்', 'இன்னும் நல்லது'],
              rows: [
                [
                  'டிவி',
                  'Android 8-உம் ARM புராசசரும் கொண்ட Android TV, அல்லது HDMI-யில் இணைத்த Android TV சாதனம்',
                  'தாமதத்தைக் குறைக்கும் கேம் முறை உள்ள டிவி',
                ],
                [
                  'கேமரா',
                  'Android 8-உம் ARM புராசசரும் கொண்ட Android ஃபோன் அல்லது டேப்லெட்',
                  'வீட்டில் உள்ள மிகப் புதிய ஃபோன்',
                ],
                [
                  'தாங்கி',
                  'ஃபோனைக் கிடைமட்டமாக, மார்பளவு உயரத்தில், அசையாமல் பிடிக்கும் எதுவும்',
                  'ஃபோன் பிடிப்பானுடன் ஒரு சிறிய முக்காலி',
                ],
                [
                  'தரை',
                  'சுமார் 3 மீட்டருக்கு 3 மீட்டர்; உலர்ந்தது, சமமானது, காலியானது',
                  'இன்னும் சற்று அதிகம்; பார்ப்பவர்கள் நன்றாக ஒதுங்கி நிற்கலாம்',
                ],
                [
                  'வெளிச்சம்',
                  'நன்றாக வெளிச்சம் உள்ள அறை; ஒளி விளையாடுபவர் மீது விழ வேண்டும்',
                  'ஃபோனின் பின்னால் ஒரு விளக்கு; விளையாடுபவரின் பின்னால் ஜன்னல் இல்லாமல்',
                ],
                [
                  'நெட்வொர்க்',
                  'டிவியும் ஃபோனும் ஒரே Wi-Fi-யில்',
                  'அதே அறையில் ரூட்டர். இணையம் பதிவிறக்கத்துக்கும் புதுப்பிப்புக்கும் மட்டுமே',
                ],
              ],
            },
          },
          'டிவி இல்லாமலும் விளையாடலாம்: அப்போது ஒரு ஃபோனோ டேப்லெட்டோ கேமராவாகவும் திரையாகவும் இருக்கும்.',
        ],
      },
      {
        id: 'space',
        title: 'அசைவு விளையாட்டுக்கு எவ்வளவு இடம் வேண்டும்?',
        text: [
          'கேமராவையும் அசைவுகளையும் பொறுத்து இது மாறும். Nex Playground குறைந்தது சுமார் 6 அடிக்கு 6 அடி, அதாவது 1.8 மீட்டருக்கு 1.8 மீட்டர் என்கிறது [1]. {brand} விளையாட நாங்கள் பரிந்துரைப்பது சுமார் 3 மீட்டருக்கு 3 மீட்டர். அந்த இடம் இப்படிப் பயன்படுகிறது:',
          {
            list: [
              'விளையாடுபவர் ஃபோனிலிருந்து 2 முதல் 3 மீட்டர் தூரத்தில் நிற்கிறார். சுமார் 2.5 மீட்டரில் தரையில் ஒரு குறி இடுவது நல்லது.',
              'இரு பக்கமும் வேகமாக ஓர் அடி நகரவும் கையை நீட்டவும் இடம் வேண்டும்.',
              'மேலே, உயர்த்திய கைக்கும் குதிப்பதற்கும் எட்டும் உயரத்தில் மின்விசிறி, விளக்கு எதுவும் இருக்கக் கூடாது.',
              'Ring Rivals விளையாடவும், Six Ball Challenge-இல் இலேசான மட்டையைப் பயன்படுத்தவும் எல்லாப் பக்கமும் இரண்டு மீட்டர் காலியாக இருக்க வேண்டும்.',
            ],
          },
          'அறை நீளமாகவும் குறுகலாகவும் இருந்தால், முதலில் Six Ball Challenge-ஐ வெறும் கைகளுடன் முயன்று பாருங்கள். ஒரே இடத்தில் நின்றபடி விளையாடலாம். காலணி, தரை, குழந்தைகள் பற்றி [பாதுகாப்பு வழிகாட்டுதல்களில்](/safety/) மேலும் படிக்கலாம்.',
        ],
      },
      {
        id: 'phone',
        title: 'எந்த ஃபோன் போதுமானது?',
        text: [
          'சிலவற்றை மட்டுமே நாங்கள் முயன்று பார்த்திருப்பதால், எந்த மாடலின் பெயரையும் சொல்வதில்லை. உங்கள் உடல் எங்கே இருக்கிறது என்பதை ஃபோன் ஒரு விநாடியில் எத்தனை முறை கண்டறிகிறது என்பதே முக்கியம். இருபது முறை அல்லது அதற்கு மேல் என்றால் நல்லது. சுமார் பன்னிரண்டுக்குக் கீழே போனால் வேகமான அசைவுகள் தவறிவிடும்.',
          'ஃபோனின் வேகம், அறையின் வெளிச்சம், ஃபோன் எவ்வளவு சூடாகிறது ஆகிய மூன்றும் இதைத் தீர்மானிக்கின்றன. இருண்ட அறையில் பல கேமராக்கள் குறைவான படங்களையே எடுக்கின்றன; அப்போது வேகமான ஃபோனும் மெதுவாகவே பின்தொடரும்.',
        ],
      },
      {
        id: 'test',
        title: 'உங்களிடம் உள்ளதைச் சோதிப்பது எப்படி?',
        text: [
          {
            steps: [
              'Android பதிப்பைப் பாருங்கள். ஃபோனில் Settings-இல் “About phone” பகுதியில் இருக்கும் [2]. டிவியில் அதன் அமைப்புகளில் About பகுதியில் இருக்கும் [3].',
              'தரையை அளந்து, ஃபோனை எங்கே நிறுத்தலாம் என்று பாருங்கள்.',
              'டிவியிலும் ஃபோனிலும் செயலியை நிறுவுங்கள். ஒவ்வொரு படியும் [Android TV-யில் அமைக்கும் வழிகாட்டியில்](/guides/android-tv-motion-gaming-setup/) உள்ளது.',
              'டிவியில், செயலியின் Settings-ஐத் திறந்து “Tracking test numbers” என்பதை இயக்குங்கள்.',
              'ஒரு சுற்று விளையாடி, திரையில் தெரியும் எண்களைப் பாருங்கள். பிறகு அதை நிறுத்திவிடுங்கள்.',
            ],
          },
          {
            table: {
              caption: 'சோதனை எண்கள் எப்படி இருக்க வேண்டும்',
              head: ['திரையில்', 'நல்லது', 'கவனிக்க வேண்டியது'],
              rows: [
                ['Tracking (அசைவை அறிவது)', 'விநாடிக்கு 20 அல்லது அதற்கு மேல்', '12-க்குக் கீழ்'],
                ['Body model (ஒரு படத்துக்கு ஆகும் நேரம்)', '50 ms-க்குக் கீழ்', '90 ms-க்கு மேல்'],
                ['Drawing (திரையில் வரைவது)', '45 fps அல்லது அதற்கு மேல்', '25-க்குக் கீழ்'],
                ['Wi-Fi round trip (Wi-Fi தாமதம்)', '30 ms-க்குக் கீழ்', '120 ms-க்கு மேல்'],
              ],
            },
          },
          'இவை எங்கள் வேலைக்கான அளவுகள்; ஒரு தரநிலை அல்ல. ஏதேனும் ஓர் எண் சரியில்லை என்றால் என்ன செய்வது என்று [அசைவு சரியாகத் தெரியாதபோது](/guides/camera-tracking-troubleshooting/) என்ற வழிகாட்டி சொல்கிறது.',
        ],
      },
      {
        id: 'not-needed',
        title: 'தேவையில்லாதவை',
        text: [
          {
            list: [
              'கன்சோல், கன்ட்ரோலர், உடலில் அணியும் கருவி எதுவும் வேண்டாம்.',
              'ஆழத்தை அளக்கும் சிறப்புக் கேமரா வேண்டாம். ஃபோனின் சாதாரண முன்பக்கக் கேமரா போதும்.',
              'வேகமான இணைய இணைப்பு வேண்டாம். செயலியை நிறுவிய பிறகு விளையாட்டுகள் இணையம் இல்லாமலே இயங்கும்.',
            ],
          },
        ],
      },
    ],
    questions: [
      {
        q: 'சிறிய Android TV ஸ்டிக் அல்லது பெட்டி போதுமா?',
        a: 'எல்லாவற்றுக்கும் உறுதி சொல்ல முடியாது. ஃபோன் கேமராவாக இருக்கும்போது உடலைக் கண்டறியும் வேலையை ஃபோனே செய்கிறது; ஸ்டிக் விளையாட்டை வரைந்தால் போதும். படம் விட்டு விட்டு ஓடினால், செயலியின் Settings-இல் Picture என்பதை “TV (smooth)” என்று மாற்றுங்கள்.',
      },
      {
        q: 'டேப்லெட்டைக் கேமராவாகப் பயன்படுத்தலாமா?',
        a: 'பயன்படுத்தலாம். கேமரா உள்ள Android டேப்லெட் ஃபோனைப் போலவே வேலை செய்யும். அது கனமானது; தாங்கி அதைத் தாங்குமா என்று பார்த்துக்கொள்ளுங்கள்.',
      },
      {
        q: 'ஃபோனில் சிம் கார்டு இருக்க வேண்டுமா?',
        a: 'தேவையில்லை. ஃபோன் டிவியுடன் Wi-Fi வழியாகவே பேசுகிறது. சிம் இல்லாத பழைய ஃபோனும், போதிய வேகம் இருந்தால், கேமராவாகலாம்.',
      },
    ],
    next: [
      [
        '/guides/android-tv-motion-gaming-setup/',
        'Android TV-யில் அமைத்தல்',
        'பதிவிறக்கம் முதல் முதல் சுற்று வரை',
      ],
      [
        '/guides/use-your-phone-as-a-gaming-camera/',
        'கேமராவாக உங்கள் ஃபோன்',
        'அதை எங்கே வைப்பது, டிவியுடன் எப்படி இணைப்பது',
      ],
      ['/experiences/', 'விளையாட்டுகளை ஒப்பிட', 'ஒவ்வொன்றுக்கும் என்ன அசைவு, எவ்வளவு இடம்'],
      ['/hardware/', 'பொது இடங்களுக்கு', 'மூன்று அமைப்புகள்; மின்சாரம், வெளிச்சம் உட்பட'],
    ],
    sources: [
      {
        name: 'Nex Playground, தூரமும் விளையாடும் இடமும்',
        url: 'https://support.nexplayground.com/en/articles/13146545-operating-conditions-player-distance-play-area-device-placement',
        read: '2027-01-02',
      },
      {
        name: 'Google, Android பதிப்பைப் பார்க்கும் முறை',
        url: 'https://support.google.com/android/answer/7680439?hl=en',
        read: '2027-01-02',
      },
      {
        name: 'Sony, டிவியின் Android பதிப்பைப் பார்க்கும் முறை',
        url: 'https://www.sony-asia.com/electronics/support/articles/00276061',
        read: '2027-01-02',
      },
    ],
  },
};
