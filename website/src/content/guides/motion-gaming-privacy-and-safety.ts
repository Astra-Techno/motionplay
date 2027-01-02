import type { GuideText } from '.';
import type { Local } from '../../i18n';

const sources = {
  act: 'https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf',
  rules: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655&reg=48&lang=2',
  students: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2202901&reg=48&lang=2',
  under5:
    'https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more',
};

export const guide: Local<GuideText> = {
  en: {
    title: 'Are camera games safe for children? What to ask',
    answer: [
      'They can be, if three things are clear: what happens to the camera picture, what the game keeps, and whether the floor is free with an adult beside it. The name of a product does not tell you that. Put the ten questions below to any camera game. If its maker gives no plain answer, choose another game.',
    ],
    alt: 'The body as a game sees it: points joined by lines, one arm raised, without a face and without a room',
    concept: true,
    parts: [
      {
        id: 'ten-questions',
        title: 'Ten questions for any camera game',
        text: [
          'The last column holds our own answers for the Android app. [How {brand} uses the camera](/camera-privacy/) has them in full.',
          {
            table: {
              caption: 'What to ask, and why',
              head: ['Question', 'Why it matters', 'In {brand}'],
              rows: [
                [
                  '1. Where is the picture read?',
                  'On the device it stays in your room. On a server it travels first.',
                  'On the device that has the camera. The app sends no camera picture to anybody.',
                ],
                [
                  '2. Is the picture kept?',
                  'What is not kept cannot be lost or passed on later.',
                  'In ordinary play it is discarded at once. Questions 3 and 4 name the exceptions.',
                ],
                [
                  '3. Does it ever take a photo by itself?',
                  'It may depend on a setting you have never opened.',
                  'Yes, in one place: the party mode of Skybound, when the device has its own camera. It is on from the start and can be switched off in the settings.',
                ],
                [
                  '4. What else does it remember?',
                  'A name beside a score also tells something about a child.',
                  'Settings, scores and progress; names if you give them; clips and paintings that are saved. Wall Volley keeps the figures of its body check under a name for 30 days. All of it stays on the device.',
                ],
                [
                  '5. Does it know who is playing?',
                  'Recognising a face is more than a game needs.',
                  'No. It works with 33 points of the body and compares no faces.',
                ],
                [
                  '6. Does it listen?',
                  'A microphone hears the whole room.',
                  'Only where a name is asked for aloud, and for voice control, which is off until you switch it on. The speech recognition of the device may send that sound to its provider. Both can be left out.',
                ],
                [
                  '7. Can strangers reach my child?',
                  'Chats and open game rooms bring in people you do not know.',
                  'No. The app has no chat and no online opponents, and needs no account.',
                ],
                [
                  '8. Does it advertise or sell?',
                  'Children press what is colourful.',
                  'No adverts and nothing to buy in the app today.',
                ],
                [
                  '9. How do I delete everything?',
                  'You should be able to do it without writing to anybody.',
                  'Skybound clears its names and photos in its settings, Wall Volley its list of names beside the turns. The body check figures go after 30 days. Removing the app removes everything except clips and pictures saved in the gallery of the phone.',
                ],
                [
                  '10. What does it ask of body and floor?',
                  'The game does not know about the table behind your child.',
                  'Steps, squats and jumps on about 3 by 3 metres, one player at a time, with an adult watching. See [playing safely](/safety/).',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'check',
        title: 'How can I check the answers myself?',
        text: [
          {
            steps: [
              'Read the privacy page before you install. It should speak about the camera in words you understand.',
              'Look at what the app asks for. A camera game needs the camera. It does not need your contacts or your location.',
              'Play a round alone, and press every button a child would press.',
              'Switch off the internet and play again. If the game still works, it does not need a distant server to read the picture. {brand} works like this once it is installed.',
              'Afterwards look into the settings and the gallery. Is there a name, a photo or a clip that you did not expect?',
            ],
          },
        ],
      },
      {
        id: 'the-room',
        title: 'What makes the room safe?',
        text: [
          {
            list: [
              'Clear about 3 by 3 metres. Nothing to trip over, no glass, and no ceiling fan within reach of raised arms.',
              'Barefoot or in shoes that grip. No socks.',
              'One child plays. Brothers and sisters wait behind a line, where no arm reaches them.',
              'An adult watches, and stands beside a small child.',
              'Stop at once when a child is dizzy, in pain or short of breath. Take breaks before anybody has to ask.',
            ],
          },
          'If the game asks the child to come closer or step back, help by moving the camera or the child. Do not move the furniture while somebody is playing.',
        ],
      },
      {
        id: 'other-children',
        title: 'What changes at school or at a party?',
        text: [
          'At home you decide for your own child. As soon as other children play, their parents decide. Tell them beforehand that there is a camera, and ask before any photo or clip. Turn the party photos off if you have not asked. Ready texts are on our camera page, one [for parents of a class](/camera-privacy/#schools) and one [for a notice at an event](/camera-privacy/#operators).',
          { head: 'In India, in short' },
          {
            list: [
              'In the Digital Personal Data Protection Act a child is anybody under 18. Whoever processes personal data of a child needs the verifiable consent of a parent or guardian first. Tracking children and advertising aimed at them are not allowed [1].',
              'The Act does not apply to what a person does with data for a personal or domestic purpose [1].',
              'The Rules for it were notified on 14 November 2025, with eighteen months to adapt [2]. For schools there are certain exemptions, for teaching and for the safety of the children [3].',
            ],
          },
          {
            note: 'This is a summary and no legal advice. Which duties your school, club or company has is a question for a lawyer.',
          },
          { go: '/camera-privacy/', text: 'Read how {brand} uses the camera' },
        ],
      },
    ],
    questions: [
      {
        q: 'My child is two. Is that too early?',
        a: 'We would wait. For one-year-olds the World Health Organization recommends no sitting in front of a screen at all, and from two to four years no more than an hour a day [4]. A motion game is not sitting, but it is a screen, and a toddler does not stay in a marked square. Our youngest questions begin at three.',
      },
      {
        q: 'Is a camera game in the browser any different?',
        a: 'The questions are the same. The browser adds one safeguard: it asks before a page may use the camera, and you can take the permission back. Our own [demonstrations](/demos/dance/) start the camera only when you press the button, and the picture stays on your device.',
      },
      {
        q: 'What if my child does not want to be seen by the camera?',
        a: 'Then that is the answer. In a group there are other jobs: keeping the score, calling out answers or choosing the next game.',
      },
    ],
    next: [
      [
        '/camera-privacy/',
        'Our camera use in full',
        'What is kept, game by game, with ready notices',
      ],
      ['/safety/', 'Safety guidelines', 'Floor, shoes, health, light and power'],
      [
        '/guides/active-indoor-games-for-kids/',
        'Active indoor games',
        'Most of them without any device',
      ],
      [
        '/guides/movement-based-learning/',
        'Movement-based learning',
        'For teachers, with and without a screen',
      ],
    ],
    sources: [
      {
        name: 'Digital Personal Data Protection Act 2023, sections 2, 3 and 9 (Ministry of Electronics and IT)',
        url: sources.act,
        read: '2027-01-02',
      },
      {
        name: 'Press Information Bureau, the DPDP Rules 2025',
        url: sources.rules,
        read: '2027-01-02',
      },
      {
        name: 'Press Information Bureau, personal data of students',
        url: sources.students,
        read: '2027-01-02',
      },
      {
        name: 'World Health Organization, movement, sitting and sleep under five',
        url: sources.under5,
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'கேமரா விளையாட்டுகள் குழந்தைகளுக்குப் பாதுகாப்பானவையா? கேட்க வேண்டியவை',
    answer: [
      'மூன்று விஷயங்கள் தெளிவாக இருந்தால் பாதுகாப்பாக விளையாடலாம்: கேமராப் படம் என்ன ஆகிறது, விளையாட்டு எதைச் சேமிக்கிறது, தரை காலியாக இருந்து பெரியவர் ஒருவர் உடன் இருக்கிறாரா. ஒரு தயாரிப்பின் பெயரை வைத்து இதை அறிய முடியாது. எந்தக் கேமரா விளையாட்டாக இருந்தாலும் கீழே உள்ள பத்துக் கேள்விகளைக் கேளுங்கள். தயாரிப்பாளரிடமிருந்து தெளிவான பதில் இல்லையென்றால், வேறு விளையாட்டைத் தேர்ந்தெடுங்கள்.',
    ],
    alt: 'விளையாட்டு பார்க்கும் உடல்: கோடுகளால் இணைந்த புள்ளிகள், உயர்த்திய ஒரு கை; முகமும் இல்லை, அறையும் இல்லை',
    concept: true,
    parts: [
      {
        id: 'ten-questions',
        title: 'எந்தக் கேமரா விளையாட்டுக்கும் பத்துக் கேள்விகள்',
        text: [
          'கடைசி நெடுவரிசையில் எங்கள் Android செயலிக்கான பதில்கள். முழு விவரம் [{brand} கேமராவைப் பயன்படுத்தும் விதம்](/camera-privacy/) பக்கத்தில்.',
          {
            table: {
              caption: 'என்ன கேட்க வேண்டும், ஏன்',
              head: ['கேள்வி', 'ஏன் முக்கியம்', '{brand} செயலியில்'],
              rows: [
                [
                  '1. படம் எங்கே கணிக்கப்படுகிறது?',
                  'சாதனத்திலேயே என்றால் அது உங்கள் அறையை விட்டு வெளியே போகாது. சர்வரில் என்றால் முதலில் அங்கே பயணிக்கும்.',
                  'கேமரா உள்ள சாதனத்திலேயே. கேமராப் படத்தைச் செயலி யாருக்கும் அனுப்புவதில்லை.',
                ],
                [
                  '2. படம் சேமிக்கப்படுகிறதா?',
                  'சேமிக்காத ஒன்று பிறகு தொலையவோ மற்றவரிடம் போகவோ முடியாது.',
                  'வழக்கமான விளையாட்டில் உடனே கைவிடப்படுகிறது. விதிவிலக்குகள் 3, 4-ஆம் கேள்விகளில்.',
                ],
                [
                  '3. தானாகவே புகைப்படம் எடுக்குமா?',
                  'நீங்கள் திறந்தே பார்க்காத ஓர் அமைப்பு இதை முடிவு செய்யலாம்.',
                  'ஓர் இடத்தில் எடுக்கும்: சாதனத்திலேயே கேமரா இருந்தால், Skybound பார்ட்டி முறையில். இது தொடக்கத்திலிருந்தே இயங்கும்; அமைப்புகளில் அணைக்கலாம்.',
                ],
                [
                  '4. வேறு எதை நினைவில் வைக்கும்?',
                  'புள்ளிக்குப் பக்கத்தில் உள்ள பெயரும் குழந்தையைப் பற்றிய தகவல்தான்.',
                  'அமைப்புகள், புள்ளிகள், முன்னேற்றம்; நீங்கள் கொடுத்தால் பெயர்கள்; சேமித்தால் காணொளிகளும் ஓவியங்களும். Wall Volley, உடல் சரிபார்ப்பின் அளவுகளைப் பெயருடன் 30 நாட்கள் வைத்திருக்கும். எல்லாம் அந்தச் சாதனத்திலேயே.',
                ],
                [
                  '5. யார் விளையாடுகிறார் என்று அதற்குத் தெரியுமா?',
                  'முகத்தை அடையாளம் காண்பது ஒரு விளையாட்டுக்குத் தேவையே இல்லை.',
                  'தெரியாது. உடலின் 33 புள்ளிகளை மட்டும் பயன்படுத்துகிறது; முகங்களை ஒப்பிடுவதில்லை.',
                ],
                [
                  '6. பேசுவதைக் கேட்குமா?',
                  'மைக்ரோஃபோனுக்கு அறை முழுவதும் கேட்கும்.',
                  'குரலால் பெயர் கேட்கும் இடத்திலும், நீங்கள் இயக்கினால் மட்டும் செயல்படும் குரல் கட்டுப்பாட்டிலும் மட்டுமே. சாதனத்தின் குரல் அறிதல் வசதி அந்த ஒலியைத் தன் நிறுவனத்துக்கு அனுப்பக்கூடும். இரண்டையும் பயன்படுத்தாமலும் விளையாடலாம்.',
                ],
                [
                  '7. முன்பின் தெரியாதவர்கள் என் குழந்தையைத் தொடர்புகொள்ள முடியுமா?',
                  'அரட்டை வசதியும் பொது விளையாட்டு அறைகளும் அந்நியர்களை உள்ளே கொண்டுவரும்.',
                  'முடியாது. செயலியில் அரட்டை இல்லை, இணையம் வழி எதிராளிகள் இல்லை, கணக்கும் தேவையில்லை.',
                ],
                [
                  '8. விளம்பரமோ விற்பனையோ உண்டா?',
                  'வண்ணமாக இருப்பதைக் குழந்தைகள் அழுத்திவிடுவார்கள்.',
                  'இன்று செயலியில் விளம்பரம் இல்லை; வாங்குவதற்கும் எதுவும் இல்லை.',
                ],
                [
                  '9. எல்லாவற்றையும் அழிப்பது எப்படி?',
                  'யாருக்கும் கடிதம் எழுதாமல் நீங்களே செய்ய முடிய வேண்டும்.',
                  'Skybound-இன் பெயர்களையும் படங்களையும் அதன் அமைப்புகளில் அழிக்கலாம்; Wall Volley-இன் பெயர்களை அதன் வரிசைப் பட்டியலில். உடல் சரிபார்ப்பு அளவுகள் 30 நாட்களில் அழியும். செயலியை நீக்கினால் எல்லாம் போய்விடும்; ஃபோனின் கேலரியில் சேமித்த காணொளிகளும் படங்களும் மட்டும் இருக்கும்.',
                ],
                [
                  '10. உடலுக்கும் தரைக்கும் என்ன தேவை?',
                  'குழந்தைக்குப் பின்னால் உள்ள மேசை விளையாட்டுக்குத் தெரியாது.',
                  'சுமார் 3 x 3 மீட்டர் இடத்தில் நகர்தல், குனிதல், குதித்தல்; ஒரு நேரத்தில் ஒருவர்; பெரியவர் ஒருவர் கவனிக்க வேண்டும். [பாதுகாப்பாக விளையாட](/safety/) பக்கத்தைப் பாருங்கள்.',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'check',
        title: 'பதில்களை நானே சரிபார்ப்பது எப்படி?',
        text: [
          {
            steps: [
              'நிறுவும் முன் தனியுரிமைப் பக்கத்தைப் படியுங்கள். கேமராவைப் பற்றி உங்களுக்குப் புரியும் சொற்களில் அது பேச வேண்டும்.',
              'செயலி கேட்கும் அனுமதிகளைப் பாருங்கள். கேமரா விளையாட்டுக்குக் கேமரா தேவை; உங்கள் தொடர்புப் பட்டியலோ இருப்பிடமோ தேவையில்லை.',
              'முதலில் நீங்கள் தனியாக ஒரு சுற்று விளையாடி, குழந்தை அழுத்தக்கூடிய எல்லாப் பொத்தான்களையும் அழுத்திப் பாருங்கள்.',
              'இணையத்தை நிறுத்திவிட்டு மீண்டும் விளையாடுங்கள். அப்போதும் இயங்கினால், படத்தைக் கணிக்க அதற்குத் தொலைவில் உள்ள சர்வர் தேவையில்லை. {brand} நிறுவிய பிறகு இப்படித்தான் இயங்குகிறது.',
              'கடைசியாக அமைப்புகளையும் கேலரியையும் பாருங்கள். நீங்கள் எதிர்பார்க்காத பெயரோ படமோ காணொளியோ இருக்கிறதா?',
            ],
          },
        ],
      },
      {
        id: 'the-room',
        title: 'அறை பாதுகாப்பாக இருக்க என்ன செய்வது?',
        text: [
          {
            list: [
              'சுமார் 3 x 3 மீட்டர் இடத்தைக் காலி செய்யுங்கள். கால் தடுக்கும் பொருளோ கண்ணாடியோ இருக்கக் கூடாது; உயர்த்திய கைக்கு மின்விசிறி எட்டக் கூடாது.',
              'வெறுங்கால், அல்லது வழுக்காத காலணி. காலுறை வேண்டாம்.',
              'ஒரு குழந்தை விளையாட, மற்றவர்கள் கை படாத தூரத்தில் ஒரு கோட்டுக்குப் பின்னால் காத்திருக்கட்டும்.',
              'பெரியவர் ஒருவர் கவனிக்க வேண்டும்; சின்னக் குழந்தை என்றால் பக்கத்திலேயே நிற்க வேண்டும்.',
              'தலைச்சுற்றல், வலி, மூச்சு வாங்குதல் இருந்தால் உடனே நிறுத்துங்கள். குழந்தை கேட்கும் முன்பே ஓய்வு கொடுங்கள்.',
            ],
          },
          'கிட்ட வரச் சொல்லியோ தள்ளி நிற்கச் சொல்லியோ விளையாட்டு கேட்டால், கேமராவையோ குழந்தையையோ நகர்த்துங்கள். ஒருவர் விளையாடிக்கொண்டிருக்கும்போது மேசை நாற்காலியை நகர்த்த வேண்டாம்.',
        ],
      },
      {
        id: 'other-children',
        title: 'பள்ளியிலோ விழாவிலோ என்ன மாறுகிறது?',
        text: [
          'வீட்டில் உங்கள் குழந்தைக்காக நீங்கள் முடிவு செய்கிறீர்கள். மற்றக் குழந்தைகளும் விளையாடினால், முடிவு அவர்களின் பெற்றோருடையது. கேமரா இருப்பதை முன்கூட்டியே சொல்லுங்கள்; எந்தப் படமோ காணொளியோ எடுக்கும் முன் கேளுங்கள். கேட்கவில்லை என்றால் பார்ட்டிப் படங்களை அணைத்து வையுங்கள். எங்கள் கேமராப் பக்கத்தில் [வகுப்பின் பெற்றோருக்கும்](/camera-privacy/#schools) [நிகழ்ச்சியில் வைக்கும் அறிவிப்புக்கும்](/camera-privacy/#operators) ஆயத்த வாசகங்கள் உள்ளன.',
          { head: 'இந்தியச் சட்டம், சுருக்கமாக' },
          {
            list: [
              'டிஜிட்டல் தனிநபர் தரவுப் பாதுகாப்புச் சட்டத்தின்படி 18 வயது நிறையாத எவரும் குழந்தை. குழந்தையின் தனிப்பட்ட தரவைக் கையாளும் முன் பெற்றோர் அல்லது பாதுகாவலரின் சரிபார்க்கத்தக்க ஒப்புதல் தேவை. குழந்தைகளின் நடவடிக்கைகளைக் கண்காணிப்பதும் அவர்களைக் குறிவைத்து விளம்பரம் செய்வதும் கூடாது [1].',
              'ஒருவர் தன் சொந்த அல்லது வீட்டுத் தேவைக்காகத் தரவைக் கையாள்வதற்கு இந்தச் சட்டம் பொருந்தாது [1].',
              'இதற்கான விதிகள் 2025 நவம்பர் 14 அன்று அறிவிக்கப்பட்டன; மாறிக்கொள்ளப் பதினெட்டு மாத அவகாசம் தரப்பட்டது [2]. கற்பித்தலுக்கும் குழந்தைகளின் பாதுகாப்புக்கும் பள்ளிகளுக்குச் சில விலக்குகள் உண்டு [3].',
            ],
          },
          {
            note: 'இது ஒரு சுருக்கம் மட்டுமே; சட்ட ஆலோசனை அல்ல. உங்கள் பள்ளிக்கோ சங்கத்துக்கோ நிறுவனத்துக்கோ உள்ள கடமைகளை ஒரு வழக்கறிஞரிடம் கேளுங்கள்.',
          },
          { go: '/camera-privacy/', text: '{brand} கேமராவைப் பயன்படுத்தும் விதம்' },
        ],
      },
    ],
    questions: [
      {
        q: 'என் குழந்தைக்கு இரண்டு வயது. இப்போதே விளையாடலாமா?',
        a: 'கொஞ்சம் காத்திருப்பது நல்லது. ஒரு வயதுக் குழந்தைகள் திரையின் முன் உட்காரவே வேண்டாம் என்றும், இரண்டு முதல் நான்கு வயதில் நாளுக்கு ஒரு மணி நேரத்துக்கு மேல் வேண்டாம் என்றும் உலகச் சுகாதார நிறுவனம் பரிந்துரைக்கிறது [4]. அசைவு விளையாட்டில் உட்கார்ந்திருப்பதில்லை; ஆனாலும் அதுவும் ஒரு திரைதான். குறித்த கட்டத்துக்குள் நிற்பதும் இந்த வயதில் கடினம். எங்களிடம் உள்ள கேள்விகள் மூன்று வயதிலிருந்துதான் தொடங்குகின்றன.',
      },
      {
        q: 'உலாவியில் ஓடும் கேமரா விளையாட்டு வேறுபட்டதா?',
        a: 'கேட்க வேண்டிய கேள்விகள் அவையேதான். உலாவி ஒரு கூடுதல் பாதுகாப்பைத் தருகிறது: ஒரு பக்கம் கேமராவைப் பயன்படுத்தும் முன் அது உங்களிடம் கேட்கும்; அனுமதியை நீங்கள் திரும்பப் பெறலாம். எங்கள் [டெமோக்கள்](/demos/dance/) நீங்கள் பொத்தானை அழுத்தினால் மட்டுமே கேமராவைத் தொடங்கும்; படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
      },
      {
        q: 'கேமரா முன் நிற்க என் குழந்தைக்கு விருப்பமில்லை என்றால்?',
        a: 'அப்படியே விட்டுவிடுங்கள். குழுவாக இருக்கும்போது வேறு வேலைகள் உண்டு: புள்ளிகளை எண்ணலாம், விடைகளைச் சொல்லலாம், அடுத்த விளையாட்டைத் தேர்ந்தெடுக்கலாம்.',
      },
    ],
    next: [
      [
        '/camera-privacy/',
        'நாங்கள் கேமராவைப் பயன்படுத்தும் விதம்',
        'ஒவ்வொரு விளையாட்டும் சேமிப்பவை, ஆயத்த அறிவிப்புகள்',
      ],
      ['/safety/', 'பாதுகாப்பு வழிகாட்டுதல்கள்', 'தரை, காலணி, உடல்நலம், வெளிச்சம், மின்சாரம்'],
      [
        '/guides/active-indoor-games-for-kids/',
        'வீட்டுக்குள் ஓடி ஆட',
        'பெரும்பாலானவற்றுக்கு எந்தச் சாதனமும் வேண்டாம்',
      ],
      ['/guides/movement-based-learning/', 'அசைவு வழிக் கற்றல்', 'ஆசிரியர்களுக்கு; திரையுடனும் இல்லாமலும்'],
    ],
    sources: [
      {
        name: 'டிஜிட்டல் தனிநபர் தரவுப் பாதுகாப்புச் சட்டம் 2023, பிரிவுகள் 2, 3, 9 (மத்திய மின்னணு, தகவல் தொழில்நுட்ப அமைச்சகம்)',
        url: sources.act,
        read: '2027-01-02',
      },
      { name: 'பத்திரிகைத் தகவல் அலுவலகம்: DPDP விதிகள் 2025', url: sources.rules, read: '2027-01-02' },
      {
        name: 'பத்திரிகைத் தகவல் அலுவலகம்: மாணவர்களின் தனிப்பட்ட தரவு',
        url: sources.students,
        read: '2027-01-02',
      },
      {
        name: 'உலகச் சுகாதார நிறுவனம்: ஐந்து வயதுக்கு உட்பட்டோரின் அசைவு, உட்கார்ந்திருத்தல், உறக்கம்',
        url: sources.under5,
        read: '2027-01-02',
      },
    ],
  },
};
