import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'Set up motion games on Android TV, step by step',
    answer: [
      'Install the same app twice: on the Android TV and on an Android phone. In the browser of the TV, type movenwow.com/app, open the finished download, allow this browser to install unknown apps and choose Install. Do the same on the phone. Then open the app on the TV, pick a game, press Play and scan the code with the phone.',
    ],
    alt: 'Skybound, as it looks on the screen: a runner on a wooden bridge in the jungle, with coins and a stone guardian ahead',
    parts: [
      {
        id: 'before',
        title: 'Before you begin',
        text: [
          {
            list: [
              'The TV, or the device in its HDMI socket, runs Android 8 or newer. If you are not sure, see [which TV you have](/guides/how-to-play-motion-games-on-tv/#your-tv).',
              'You have an Android phone that can stand beside the TV.',
              'Both are on the same Wi-Fi, and not on a guest network.',
              'The remote is at hand. A USB keyboard makes typing easier, but you do not need one.',
            ],
          },
          'The app is a preview. It comes from our website and not from the Play Store, which is why Android asks for your permission once more. What it is and what is not finished stands beside the button where you [download the app](/download/).',
        ],
      },
      {
        id: 'tv',
        title: 'How to install the app on the TV',
        text: [
          {
            steps: [
              'Open the browser of the TV and type movenwow.com/app. The download starts at once.',
              'Open the finished download. The browser shows it in a message or in its list of downloads.',
              'Android now says that this source may not install apps yet. Choose Settings in that message, and switch on the permission for this browser.',
              'Press Back. Choose Install, and when it is done, Open.',
              'Go back and switch the permission off again, if you like. The app goes on working.',
            ],
          },
        ],
      },
      {
        id: 'allow',
        title: 'Where is the switch for unknown apps?',
        text: [
          'Android blocks apps from outside a store until you allow the source. Since Android 8 you allow one source at a time, for example only your browser, on a screen called “Install unknown apps” [1]. On a TV this screen has more than one place.',
          {
            table: {
              caption: 'Where to look, if no message leads you there',
              head: ['On', 'Look here'],
              rows: [
                [
                  'Many Android TVs',
                  'Settings, Apps, “Security & restrictions”, as Sony describes it for its sets [2]',
                ],
                [
                  'TVs where it is not under Apps',
                  'The part of the settings about security or privacy. Look for “unknown sources” or “unknown apps”',
                ],
                [
                  'Phone or tablet',
                  'Search the settings for “unknown apps”, then choose your browser',
                ],
              ],
            },
          },
          {
            note: 'This switch is a protection. Allow only the one browser or downloader you are using, and only for a file whose origin you know. Switch it off again afterwards.',
          },
        ],
      },
      {
        id: 'no-browser',
        title: 'What if my TV has no browser?',
        text: [
          {
            list: [
              'Install a browser from the app store of the TV. Then go on as above.',
              'Or install a file downloader from that store, and type movenwow.com/app into it.',
              'Or use a USB stick. Download the file on a computer, from the button on our download page, and copy it to the stick. Put the stick into the TV and open the file with a file manager.',
            ],
          },
          'In each case the permission belongs to the app that opens the file: the browser, the downloader or the file manager.',
        ],
      },
      {
        id: 'phone',
        title: 'How to install it on the phone',
        text: [
          {
            steps: [
              'Open movenwow.com/download in the browser of the phone and press the button.',
              'Open the finished download. If Android asks, allow your browser as the source and go back.',
              'Press Install, then Open.',
              'Allow the camera when the app asks. Without it the phone cannot see you.',
            ],
          },
          'Take the newest version on both devices. An old one on the phone and a new one on the TV may not understand each other.',
        ],
      },
      {
        id: 'first-round',
        title: 'The first round',
        text: [
          {
            steps: [
              'Open the app on the TV, choose a game with the arrows of the remote and press Play. A QR code appears.',
              'Scan it with the camera of the phone, and tap “Open {brand}”.',
              'Stand the phone sideways near the TV, with the front camera facing you, 2 to 3 metres away.',
              'Hold one hand up high. The game counts down and begins.',
            ],
          },
          'How high, how far and what to do if phone and TV do not meet is in the guide to [your phone as the camera](/guides/use-your-phone-as-a-gaming-camera/). Moti, the guide in many of the games, is set to speak Tamil at first. You change that in the app under Settings, “Moti speaks”.',
        ],
      },
      {
        id: 'later',
        title: 'Updates, and taking it off again',
        text: [
          'When there is a newer version and the TV has internet, the menu shows “Update ready”. The first time, Android asks for the same kind of permission again, now for {brand} itself. It is called “Allow from this source”. Your scores stay.',
          'To remove the app, use the settings of the device, as with every other app. Scores, names, party photos and the paintings in the app go with it.',
          'Google is introducing a check of app developers on certified Android devices, step by step [3]. So the windows that Android shows while installing may change. If they look different from what stands here, please tell us.',
        ],
      },
    ],
    questions: [
      {
        q: 'Is it safe to allow unknown apps?',
        a: 'The switch lowers a barrier, so it deserves a moment’s thought. Use it for one source, for a file you went to get yourself, and switch it off again. Leave Google Play Protect on: it also checks apps from other sources [4].',
      },
      {
        q: 'The app opens, but the menu stays empty. Why?',
        a: 'The app draws its screens with a part of Android called Android System WebView, and yours is probably old. Open the Play Store on that device, update “Android System WebView” and Chrome, and start the app again.',
      },
      {
        q: 'Do I have to install anything on the router?',
        a: 'No. The two devices find each other on the Wi-Fi. Only if the router is set to keep devices apart must that be changed.',
      },
    ],
    next: [
      [
        '/guides/use-your-phone-as-a-gaming-camera/',
        'Your phone as the camera',
        'Place, pairing, and what its signs mean',
      ],
      [
        '/guides/camera-tracking-troubleshooting/',
        'When tracking goes wrong',
        'A missed jump, a late answer, the wrong person',
      ],
      ['/experiences/', 'Choose your first game', 'Movement, length and language of each'],
      ['/safety/', 'Play safely', 'Floor, shoes, lamps and children'],
    ],
    sources: [
      {
        name: 'Android Developers, installing unknown apps',
        url: 'https://developer.android.com/studio/publish',
        read: '2027-01-02',
      },
      {
        name: 'Sony, TV help guide, Security & restrictions',
        url: 'https://helpguide.sony.net/tv/gusltnr1/v1/en-us/01-02_05.html',
        read: '2027-01-02',
      },
      {
        name: 'Android Developers, questions on developer verification',
        url: 'https://developer.android.com/developer-verification/guides/faq',
        read: '2027-01-02',
      },
      {
        name: 'Google, Play Protect on Android TV',
        url: 'https://support.google.com/androidtv/answer/12188351?hl=en',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'ஆண்ட்ராய்டு டிவியில் செயலியை நிறுவி விளையாடத் தொடங்குவது எப்படி?',
    answer: [
      'ஒரே செயலியை இரண்டு இடங்களில் நிறுவ வேண்டும்: Android TV-யிலும் ஓர் Android ஃபோனிலும். டிவியின் உலாவியில் movenwow.com/app என்று தட்டச்சு செய்து, பதிவிறங்கிய கோப்பைத் திறந்து, அந்த உலாவிக்கு அனுமதி தந்து Install என்பதைத் தேர்ந்தெடுங்கள். ஃபோனிலும் அப்படியே செய்யுங்கள். பிறகு டிவியில் செயலியைத் திறந்து, ஒரு விளையாட்டில் Play அழுத்தி, தோன்றும் குறியீட்டை ஃபோனால் ஸ்கேன் செய்யுங்கள்.',
    ],
    alt: 'திரையில் Skybound: காட்டுக்குள் மரப் பாலத்தில் ஓடுபவர்; முன்னால் நாணயங்களும் ஒரு கல் காவலனும்',
    parts: [
      {
        id: 'before',
        title: 'தொடங்கும் முன்',
        text: [
          {
            list: [
              'டிவியில், அல்லது அதன் HDMI-யில் உள்ள சாதனத்தில், Android 8 அல்லது புதியது இருக்க வேண்டும். உறுதியாகத் தெரியவில்லை என்றால் [உங்கள் டிவி எந்த வகை](/guides/how-to-play-motion-games-on-tv/#your-tv) என்று பாருங்கள்.',
              'டிவியின் அருகில் நிறுத்தி வைக்க ஓர் Android ஃபோன் வேண்டும்.',
              'இரண்டும் ஒரே Wi-Fi-யில் இருக்க வேண்டும்; விருந்தினர் (guest) நெட்வொர்க்கில் அல்ல.',
              'ரிமோட் கையில் இருக்கட்டும். USB விசைப்பலகை இருந்தால் தட்டச்சு செய்வது எளிது; ஆனால் அது கட்டாயமில்லை.',
            ],
          },
          'இந்தச் செயலி ஒரு முன்னோட்டப் பதிப்பு. இது Play Store-இலிருந்து அல்ல, எங்கள் இணையதளத்திலிருந்து வருகிறது; அதனால்தான் Android உங்களிடம் கூடுதலாக ஓர் அனுமதி கேட்கிறது. இதில் இன்னும் முடிவடையாதவை எவை என்பது [செயலியைப் பதிவிறக்கும்](/download/) பக்கத்தில் உள்ளது.',
        ],
      },
      {
        id: 'tv',
        title: 'டிவியில் செயலியை நிறுவுவது எப்படி?',
        text: [
          {
            steps: [
              'டிவியின் உலாவியைத் திறந்து movenwow.com/app என்று தட்டச்சு செய்யுங்கள். பதிவிறக்கம் உடனே தொடங்கும்.',
              'பதிவிறக்கம் முடிந்ததும் கோப்பைத் திறக்கவும். அது உலாவியின் ஓர் அறிவிப்பிலோ பதிவிறக்கங்களின் பட்டியலிலோ இருக்கும்.',
              'இங்கிருந்து செயலிகளை நிறுவ இன்னும் அனுமதி இல்லை என்று Android சொல்லும். அந்த அறிவிப்பில் உள்ள Settings-ஐத் தேர்ந்தெடுத்து, இந்த உலாவிக்கான அனுமதியை இயக்குங்கள்.',
              'Back அழுத்தித் திரும்புங்கள். Install தேர்ந்தெடுங்கள்; முடிந்ததும் Open.',
              'விரும்பினால், அந்த அனுமதியை மீண்டும் நிறுத்திவிடலாம். செயலி தொடர்ந்து இயங்கும்.',
            ],
          },
        ],
      },
      {
        id: 'allow',
        title: 'அந்த அனுமதி எங்கே இருக்கிறது?',
        text: [
          'கடைக்கு வெளியிலிருந்து வரும் செயலிகளை, நீங்கள் அனுமதிக்கும் வரை Android தடுக்கிறது. Android 8 முதல் ஒவ்வொரு மூலத்துக்கும் தனியாக அனுமதி தரலாம்; உதாரணமாக உங்கள் உலாவிக்கு மட்டும். அந்தத் திரையின் பெயர் “Install unknown apps” [1]. டிவிகளில் அது ஒரே இடத்தில் இருப்பதில்லை.',
          {
            table: {
              caption: 'அறிவிப்பு உங்களை அங்கே அழைத்துச் செல்லாவிட்டால், எங்கே தேடுவது',
              head: ['சாதனம்', 'இங்கே பாருங்கள்'],
              rows: [
                [
                  'பல Android TV-கள்',
                  'Settings, Apps, “Security & restrictions”; தன் டிவிகளுக்கு Sony சொல்வது இதுதான் [2]',
                ],
                [
                  'Apps பகுதியில் இல்லாத டிவிகள்',
                  'அமைப்புகளில் பாதுகாப்பு (Security) அல்லது தனியுரிமை (Privacy) பகுதி. “unknown sources” அல்லது “unknown apps” என்ற சொற்களைத் தேடுங்கள்',
                ],
                ['ஃபோன், டேப்லெட்', 'அமைப்புகளில் “unknown apps” என்று தேடி, உங்கள் உலாவியைத் தேர்ந்தெடுங்கள்'],
              ],
            },
          },
          {
            note: 'இந்தத் தடை உங்கள் பாதுகாப்புக்கானது. நீங்கள் பயன்படுத்தும் ஓர் உலாவிக்கோ பதிவிறக்கிக்கோ மட்டும், எங்கிருந்து வந்தது என்று தெரிந்த கோப்புக்காக மட்டும் அனுமதி தாருங்கள். வேலை முடிந்ததும் நிறுத்திவிடுங்கள்.',
          },
        ],
      },
      {
        id: 'no-browser',
        title: 'டிவியில் உலாவி இல்லை என்றால்?',
        text: [
          {
            list: [
              'டிவியின் செயலிக் கடையிலிருந்து ஓர் உலாவியை நிறுவி, மேலே சொன்னபடி தொடருங்கள்.',
              'அல்லது அதே கடையிலிருந்து ஒரு கோப்புப் பதிவிறக்கியை நிறுவி, அதில் movenwow.com/app என்று தட்டச்சு செய்யுங்கள்.',
              'அல்லது USB ஸ்டிக்கைப் பயன்படுத்துங்கள். எங்கள் பதிவிறக்கப் பக்கத்தின் பொத்தானிலிருந்து கணினியில் கோப்பைப் பதிவிறக்கி, ஸ்டிக்கில் நகலெடுங்கள். அதை டிவியில் செருகி, கோப்பு நிர்வாகி மூலம் கோப்பைத் திறக்கவும்.',
            ],
          },
          'எந்தச் செயலி கோப்பைத் திறக்கிறதோ, அதற்குத்தான் அனுமதி தர வேண்டும்: உலாவி, பதிவிறக்கி அல்லது கோப்பு நிர்வாகி.',
        ],
      },
      {
        id: 'phone',
        title: 'ஃபோனில் நிறுவுவது எப்படி?',
        text: [
          {
            steps: [
              'ஃபோனின் உலாவியில் movenwow.com/download பக்கத்தைத் திறந்து பொத்தானை அழுத்துங்கள்.',
              'பதிவிறக்கம் முடிந்ததும் கோப்பைத் திறக்கவும். Android கேட்டால், உங்கள் உலாவிக்கு அனுமதி தந்து திரும்பி வாருங்கள்.',
              'Install, பின்னர் Open அழுத்துங்கள்.',
              'செயலி கேட்கும்போது கேமராவுக்கு அனுமதி தாருங்கள். அது இல்லாமல் ஃபோனால் உங்களைப் பார்க்க முடியாது.',
            ],
          },
          'இரண்டு சாதனங்களிலும் புதிய பதிப்பையே நிறுவுங்கள். ஒன்றில் பழையதும் மற்றொன்றில் புதியதும் இருந்தால் அவை இணையாமல் போகலாம்.',
        ],
      },
      {
        id: 'first-round',
        title: 'முதல் சுற்று',
        text: [
          {
            steps: [
              'டிவியில் செயலியைத் திறந்து, ரிமோட்டின் அம்புக்குறிகளால் ஒரு விளையாட்டைத் தேர்ந்தெடுத்து Play அழுத்துங்கள். QR குறியீடு தோன்றும்.',
              'ஃபோனின் கேமராவால் அதை ஸ்கேன் செய்து “Open {brand}” என்பதைத் தொடுங்கள்.',
              'முன்பக்கக் கேமரா உங்களைப் பார்க்கும்படி, ஃபோனை டிவியின் அருகில் கிடைமட்டமாக நிறுத்துங்கள்; தூரம் 2 முதல் 3 மீட்டர்.',
              'ஒரு கையை மேலே உயர்த்திப் பிடியுங்கள். எண்ணிக்கை முடிந்ததும் விளையாட்டு தொடங்கும்.',
            ],
          },
          'ஃபோனை எவ்வளவு உயரத்தில், எவ்வளவு தூரத்தில் வைப்பது, ஃபோனும் டிவியும் இணையாவிட்டால் என்ன செய்வது என்பவை [கேமராவாக உங்கள் ஃபோன்](/guides/use-your-phone-as-a-gaming-camera/) என்ற வழிகாட்டியில் உள்ளன. பல விளையாட்டுகளில் உங்களுக்கு வழிகாட்டும் Moti முதலில் தமிழில் பேசும்படி அமைக்கப்பட்டுள்ளது. செயலியின் Settings-இல் “Moti speaks” என்ற இடத்தில் அதை மாற்றலாம்.',
        ],
      },
      {
        id: 'later',
        title: 'புதுப்பிப்பும் நீக்குவதும்',
        text: [
          'புதிய பதிப்பு வந்து, டிவியில் இணையமும் இருந்தால், மெனுவில் “Update ready” என்று தோன்றும். முதல் முறை Android அதே போன்ற ஓர் அனுமதியை மீண்டும் கேட்கும்; இம்முறை {brand} செயலிக்காக. அதன் பெயர் “Allow from this source”. உங்கள் மதிப்பெண்கள் அப்படியே இருக்கும்.',
          'செயலியை நீக்க, மற்ற செயலிகளைப் போலவே சாதனத்தின் அமைப்புகளுக்குச் செல்லுங்கள். மதிப்பெண்கள், பெயர்கள், பார்ட்டிப் படங்கள், செயலியில் உள்ள ஓவியங்கள் ஆகியவையும் சேர்ந்து நீங்கிவிடும்.',
          'சான்றளிக்கப்பட்ட Android சாதனங்களில், செயலியை உருவாக்குபவர் யார் என்று சரிபார்க்கும் முறையை Google படிப்படியாகக் கொண்டுவருகிறது [3]. அதனால் நிறுவும்போது Android காட்டும் திரைகள் மாறலாம். இங்கே சொன்னதிலிருந்து அவை வேறுபட்டால் எங்களுக்குத் தெரிவியுங்கள்.',
        ],
      },
    ],
    questions: [
      {
        q: 'வெளியிலிருந்து வரும் செயலிக்கு அனுமதி தருவது பாதுகாப்பானதா?',
        a: 'அந்த அனுமதி ஒரு தடையை விலக்குகிறது; அதனால் யோசித்துச் செய்ய வேண்டும். ஒரே ஒரு மூலத்துக்கு, நீங்களே தேடிப் பெற்ற கோப்புக்காக மட்டும் அனுமதித்து, பிறகு நிறுத்திவிடுங்கள். Google Play Protect இயங்கிக்கொண்டே இருக்கட்டும்; வேறு இடங்களிலிருந்து வரும் செயலிகளையும் அது சரிபார்க்கிறது [4].',
      },
      {
        q: 'செயலி திறக்கிறது, ஆனால் மெனு காலியாக இருக்கிறது. ஏன்?',
        a: 'செயலி தன் திரைகளைக் காட்ட Android System WebView என்ற Android பகுதியைப் பயன்படுத்துகிறது. உங்களுடையது பழையதாக இருக்கலாம். அந்தச் சாதனத்தில் Play Store-ஐத் திறந்து “Android System WebView”, Chrome இரண்டையும் புதுப்பித்து, செயலியை மீண்டும் தொடங்குங்கள்.',
      },
      {
        q: 'ரூட்டரில் ஏதாவது நிறுவ வேண்டுமா?',
        a: 'வேண்டாம். இரண்டு சாதனங்களும் Wi-Fi-யில் ஒன்றையொன்று கண்டறியும். சாதனங்களைத் தனித்தனியாகப் பிரித்து வைக்கும்படி ரூட்டர் அமைக்கப்பட்டிருந்தால் மட்டும் அதை மாற்ற வேண்டும்.',
      },
    ],
    next: [
      [
        '/guides/use-your-phone-as-a-gaming-camera/',
        'கேமராவாக உங்கள் ஃபோன்',
        'வைக்கும் இடம், இணைக்கும் முறை, அறிவிப்புகளின் பொருள்',
      ],
      [
        '/guides/camera-tracking-troubleshooting/',
        'அசைவு சரியாகத் தெரியாதபோது',
        'கவனிக்கப்படாத குதிப்பு, தாமதம், தவறான நபர்',
      ],
      ['/experiences/', 'முதல் விளையாட்டைத் தேர்ந்தெடுக்க', 'ஒவ்வொன்றின் அசைவு, நேரம், மொழி'],
      ['/safety/', 'பாதுகாப்பாக விளையாட', 'தரை, காலணி, விளக்குகள், குழந்தைகள்'],
    ],
    sources: [
      {
        name: 'Android Developers, கடைக்கு வெளியிலிருந்து செயலிகளை நிறுவுதல்',
        url: 'https://developer.android.com/studio/publish',
        read: '2027-01-02',
      },
      {
        name: 'Sony டிவி உதவிப் பக்கம், Security & restrictions',
        url: 'https://helpguide.sony.net/tv/gusltnr1/v1/en-us/01-02_05.html',
        read: '2027-01-02',
      },
      {
        name: 'Android Developers, உருவாக்குபவர் சரிபார்ப்பு பற்றிய கேள்விகள்',
        url: 'https://developer.android.com/developer-verification/guides/faq',
        read: '2027-01-02',
      },
      {
        name: 'Google, Android TV-யில் Play Protect',
        url: 'https://support.google.com/androidtv/answer/12188351?hl=en',
        read: '2027-01-02',
      },
    ],
  },
};
