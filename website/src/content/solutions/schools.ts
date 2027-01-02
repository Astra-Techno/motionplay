import type { Local } from '../../i18n';
import type { PageFrame } from '../solution';

interface Named {
  readonly name: string;
  readonly text: string;
}
interface SchoolsText extends PageFrame {
  /** Three real questions of the activity, one for each age group, to answer on the page. */
  readonly boards: {
    readonly title: string;
    readonly text: string;
    readonly choose: string;
    readonly ages: readonly [string, string, string];
    readonly right: string;
    readonly wrong: string;
    readonly hint: string;
    readonly how: readonly Named[];
  };
  readonly teacher: {
    readonly title: string;
    readonly text: string;
    readonly go: string;
    readonly film: string;
    readonly points: readonly string[];
  };
  readonly visit: {
    readonly title: string;
    readonly text: string;
    readonly steps: readonly (readonly [string, string, string])[];
    readonly note: string;
  };
  readonly more: { readonly title: string; readonly volley: string; readonly dance: string };
  readonly room: { readonly title: string; readonly rows: readonly (readonly [string, string])[] };
}

/** As in the software (apps/web/src/games/brain-jump/questions). `right`: which board. */
export const boardQuestions: readonly {
  readonly ask: Local<string>;
  readonly answers: readonly string[];
  readonly right: number;
  /** What a screen reader says for a board that shows a shape. */
  readonly names?: Local<readonly string[]>;
}[] = [
  {
    ask: { en: 'Find the circle!', ta: 'வட்டம் எங்கே?' },
    answers: ['▲', '●', '■'],
    right: 1,
    names: { en: ['Triangle', 'Circle', 'Square'], ta: ['முக்கோணம்', 'வட்டம்', 'சதுரம்'] },
  },
  {
    ask: { en: 'What comes after 8?', ta: '8-க்குப் பிறகு என்ன?' },
    answers: ['9', '4', '2'],
    right: 0,
  },
  { ask: { en: '15 − 7 = ?', ta: '15 − 7 = ?' }, answers: ['10', '5', '8'], right: 2 },
];

export const schools: Local<SchoolsText> = {
  en: {
    hero: {
      title: 'Learning that gets the whole class on its feet',
      lead: 'Maths and language practice in front of an ordinary TV, answered by walking to the right board and raising a hand.',
      alt: 'A classroom with a learning activity on a large screen',
      facts: [
        ['217 questions', 'ready to use, in Tamil and English'],
        ['3 age groups', 'from three to ten years'],
        ['3 x 3 metres', 'of free floor in a classroom'],
        ['No accounts', 'and no names or pictures kept in Brain Jump'],
      ],
    },
    boards: {
      title: 'One question, three boards. Try it.',
      text: 'On the page you tap a board. In the classroom a student walks to it, while the others call out what they think.',
      choose: 'Age group',
      ages: ['3 to 5', '5 to 7', '7 to 10'],
      right: 'That is the one. In class: a star, and the next question.',
      wrong: 'Not this one. In class a hint appears, and the student tries again.',
      hint: 'Choose a board',
      how: [
        {
          name: 'Practice with movement',
          text: 'Numbers, letters, first words and shapes, repeated standing up instead of on another worksheet.',
        },
        {
          name: 'Everybody takes part',
          text: 'One student moves, the class thinks along. A round is five questions, so many get a turn in one lesson.',
        },
        {
          name: 'Nobody loses',
          text: 'There is no clock and no ranking. Seated play is possible too.',
        },
      ],
    },
    teacher: {
      title: 'Today’s lesson, in five questions of your own',
      text: 'Teachers type their questions on this website and open the round in a browser. No program to learn, and nothing to install for it.',
      go: 'Write a round now',
      film: 'The learning activity Brain Jump, recorded in the software',
      points: [
        'For any subject, also for older students',
        'In Tamil, in English or both',
        'The round is a link that you keep and use again',
      ],
    },
    visit: {
      title: 'A demonstration morning at your school',
      text: 'We bring the equipment. You choose the class and the room.',
      steps: [
        ['30 min', 'Set-up', 'Screen, camera and floor line in one classroom.'],
        ['20 min', 'Teachers first', 'They play a round and look through the questions.'],
        ['40 min', 'One class', 'A real lesson with your teacher in charge.'],
        ['30 min', 'Your decision', 'Rooms, timetable, costs, and what you would change.'],
      ],
      note: 'An example. We fit it to your timetable.',
    },
    more: {
      title: 'The same set serves the sports hall and annual day',
      volley: 'Two-minute rounds for the activity hall, understood after watching once.',
      dance: 'For the stage, and for students who prefer dancing to sport.',
    },
    offers: {
      title: 'Four ways to begin',
      rows: [
        ['Demonstration', 'A visit with equipment, for one class and its teachers.'],
        [
          'Activity day',
          'Equipment and an operator for several classes, at a science day or summer camp.',
        ],
        ['Institutional licence', 'The software for an agreed number of rooms, per school year.'],
        [
          'Complete installation',
          'Equipment, set-up and an introduction for your teachers, with the licence.',
        ],
      ],
    },
    room: {
      title: 'What the classroom needs',
      rows: [
        ['Display', 'A TV of 43 to 65 inches with Android TV, or with an Android TV device'],
        ['Camera', 'An Android phone on a stand at chest height; version 8 or newer'],
        ['Floor', 'About 3 x 3 metres without bags and desks. The class stays behind a line'],
        ['Light', 'From the front, with no bright window behind the student'],
        ['Network', 'One Wi-Fi for both devices. The ready questions need no internet'],
        [
          'Supervision',
          'A teacher is present. The set can stay, or move between rooms on a trolley',
        ],
      ],
    },
    needs: {
      title: 'What keeps movement out of the classroom',
      list: [
        [
          'The period is short',
          'A round is five questions and begins when a student raises a hand. Nothing is handed out or put on.',
        ],
        [
          'Outside it is too hot, or it rains',
          'The activity stays indoors, wherever a few desks can be moved aside.',
        ],
        [
          'There is no budget for special devices',
          'It runs on an Android TV and an Android phone, which your school may already have. Trying it costs nothing.',
        ],
        [
          'Tamil should not be an afterthought',
          'Every ready topic can be played in Tamil or in English, and Tamil letters have a topic of their own.',
        ],
      ],
    },
    also: [
      {
        id: 'brain-jump',
        text: 'The learning activity of this page: eight topics for three age groups, standing or seated.',
      },
      {
        id: 'paint-your-world',
        text: 'Painting with the hands in the air, also as a kolam or a mandala, for an art lesson. New, and so far tried only on computers.',
      },
    ],
    run: {
      title: 'Set up once, then part of the school day',
      steps: [
        [
          'Installation',
          'The app goes on the TV and the phone, and the playing floor gets a line. Two teachers play a round themselves.',
        ],
        [
          'Before a lesson',
          'Switch on the TV, stand the phone beside it, scan the code on the screen. Choose the topics for this class.',
        ],
        [
          'In the lesson',
          'The teacher calls the next student and keeps the floor clear. If a student walks off, the round waits.',
        ],
        [
          'Afterwards',
          'The phone goes to its charger. There is nothing to file: Brain Jump keeps no names and no results.',
        ],
      ],
      limits: [
        'One student plays at a time. In a large class not everybody gets a turn in one period.',
        'The app is a preview. No teacher has reviewed its questions for us yet, and it has not been used in lessons over a longer time.',
        'The menus of the app are in English. Questions and boards can be in Tamil or English.',
        'The seated way to play is built in, but we have not tried it with a seated student yet.',
        'Regular use needs an institutional licence, agreed in writing. Evaluating it at your school does not.',
      ],
    },
    related: [
      ['/camera-privacy/', 'How the camera is used', 'With a ready text for parents'],
      ['/safety/', 'Safety guidelines', 'Floor, shoes, light and supervision'],
      ['/solutions/events/', 'Motion games for events', 'For annual day, with an operator'],
      [
        '/business/',
        'Offer it to schools as a business',
        'Six models compared, schools among them',
      ],
      ['/faq/#schools', 'Questions about schools', 'Own questions, smart boards, licence'],
    ],
    guides: [
      {
        to: '/guides/movement-based-learning/',
        title: 'Movement-based learning',
        line: 'Six classroom activities without a screen, and what research shows',
      },
      {
        to: '/guides/motion-gaming-privacy-and-safety/',
        title: 'Camera games and children',
        line: 'Ten questions to ask before they play',
      },
    ],
    faq: {
      title: 'What schools ask',
      list: [
        {
          q: 'Does it improve learning results?',
          a: '{brand} is an activity for practice, not a proven teaching method, and has not been studied yet. We welcome schools that want to look into its effect with us.',
        },
        {
          q: 'Does it follow our syllabus?',
          a: 'The ready questions cover general basics and are not tied to a board’s syllabus. Please let a teacher look through them before the first lesson. Adapting content to a syllabus is something we discuss with each school.',
        },
        {
          q: 'What happens with the camera picture?',
          a: 'It is read on the device in the room and then discarded. Brain Jump keeps no names and no results either. Other games can: Wall Volley keeps the names of a turn list, Dance Twin Studio a clip that somebody saves. Those stay on the device.',
          link: { to: '/camera-privacy/', text: 'Camera use, with a ready text for parents' },
        },
      ],
    },
    form: {
      title: 'Request a school demonstration',
      lead: 'Tell us about the classes and a day that suits you.',
    },
  },
  ta: {
    hero: {
      title: 'முழு வகுப்பையும் எழுந்து இயங்க வைக்கும் கற்றல்',
      lead: 'சாதாரண டிவியின் முன் கணித, மொழிப் பயிற்சி. மாணவர்கள் சரியான பலகைக்கு நடந்து சென்று கையை உயர்த்திப் பதிலளிக்கிறார்கள்.',
      alt: 'பெரிய திரையில் கற்றல் செயல்பாடு உள்ள வகுப்பறை',
      facts: [
        ['217 கேள்விகள்', 'தமிழிலும் ஆங்கிலத்திலும், ஆயத்தமாக'],
        ['3 வயதுப் பிரிவுகள்', 'மூன்று முதல் பத்து வயது வரை'],
        ['3 x 3 மீட்டர்', 'வகுப்பறையில் காலி இடம்'],
        ['கணக்குகள் இல்லை', 'Brain Jump பெயர்களையோ படங்களையோ சேமிப்பதில்லை'],
      ],
    },
    boards: {
      title: 'ஒரு கேள்வி, மூன்று பலகைகள். முயன்று பாருங்கள்.',
      text: 'இந்தப் பக்கத்தில் ஒரு பலகையைத் தட்டுகிறீர்கள். வகுப்பறையில் ஒரு மாணவர் அதை நோக்கி நடக்கிறார்; மற்றவர்கள் தங்கள் யோசனையைச் சொல்கிறார்கள்.',
      choose: 'வயதுப் பிரிவு',
      ages: ['3 முதல் 5', '5 முதல் 7', '7 முதல் 10'],
      right: 'சரி. வகுப்பில்: ஒரு நட்சத்திரம், பிறகு அடுத்த கேள்வி.',
      wrong: 'இது இல்லை. வகுப்பில் ஒரு குறிப்பு தோன்றும்; மாணவர் மீண்டும் முயல்வார்.',
      hint: 'ஒரு பலகையைத் தேர்ந்தெடுங்கள்',
      how: [
        {
          name: 'அசைவுடன் பயிற்சி',
          text: 'எண்கள், எழுத்துகள், முதல் சொற்கள், வடிவங்கள்: இன்னொரு பயிற்சித் தாளுக்குப் பதிலாக, எழுந்து நின்று.',
        },
        {
          name: 'எல்லோரும் பங்கேற்கலாம்',
          text: 'ஒரு மாணவர் இயங்க, வகுப்பு சேர்ந்து யோசிக்கிறது. ஒரு சுற்று ஐந்து கேள்விகள்; ஒரே பாடவேளையில் பலருக்கு வாய்ப்பு.',
        },
        {
          name: 'யாரும் தோற்பதில்லை',
          text: 'நேரக் கட்டுப்பாடும் தரவரிசையும் இல்லை. அமர்ந்தபடியும் விளையாடலாம்.',
        },
      ],
    },
    teacher: {
      title: 'இன்றைய பாடம், உங்கள் சொந்த ஐந்து கேள்விகளில்',
      text: 'ஆசிரியர்கள் இந்த இணையதளத்தில் கேள்விகளைத் தட்டச்சு செய்து, சுற்றை உலாவியில் திறக்கலாம். புதிதாக எதையும் கற்கவோ நிறுவவோ தேவையில்லை.',
      go: 'இப்போதே ஒரு சுற்றை எழுத',
      film: 'Brain Jump கற்றல் செயல்பாடு, மென்பொருளிலேயே பதிவு செய்யப்பட்டது',
      points: [
        'எந்தப் பாடத்திற்கும்; மேல் வகுப்புகளுக்கும்',
        'தமிழில், ஆங்கிலத்தில், அல்லது இரண்டிலும்',
        'சுற்று ஓர் இணைப்பாகக் கிடைக்கும்; வைத்திருந்து மீண்டும் பயன்படுத்தலாம்',
      ],
    },
    visit: {
      title: 'உங்கள் பள்ளியில் ஒரு டெமோ காலை',
      text: 'உபகரணங்களை நாங்கள் கொண்டு வருகிறோம். வகுப்பையும் அறையையும் நீங்கள் தேர்ந்தெடுக்கிறீர்கள்.',
      steps: [
        ['30 நிமிடம்', 'அமைத்தல்', 'ஒரு வகுப்பறையில் திரை, கேமரா, தரைக் கோடு.'],
        ['20 நிமிடம்', 'முதலில் ஆசிரியர்கள்', 'ஒரு சுற்று விளையாடி, கேள்விகளைப் பார்வையிடுகிறார்கள்.'],
        ['40 நிமிடம்', 'ஒரு வகுப்பு', 'உங்கள் ஆசிரியரின் பொறுப்பில் ஓர் உண்மையான பாடவேளை.'],
        ['30 நிமிடம்', 'உங்கள் முடிவு', 'அறைகள், கால அட்டவணை, செலவு, நீங்கள் மாற்ற விரும்புபவை.'],
      ],
      note: 'இது ஓர் எடுத்துக்காட்டு. உங்கள் கால அட்டவணைக்கு ஏற்ப மாற்றுகிறோம்.',
    },
    more: {
      title: 'அதே தொகுப்பு விளையாட்டு அரங்கிற்கும் ஆண்டு விழாவிற்கும்',
      volley: 'செயல்பாட்டு அரங்கிற்கு இரண்டு நிமிடச் சுற்றுகள்; ஒருமுறை பார்த்தாலே புரிந்துவிடும்.',
      dance: 'மேடைக்கும், விளையாட்டைவிட நடனத்தை விரும்பும் மாணவர்களுக்கும்.',
    },
    offers: {
      title: 'தொடங்க நான்கு வழிகள்',
      rows: [
        ['டெமோ', 'உபகரணங்களுடன் ஒரு வருகை; ஒரு வகுப்பிற்கும் அதன் ஆசிரியர்களுக்கும்.'],
        [
          'செயல்பாட்டு நாள்',
          'பல வகுப்புகளுக்கு உபகரணங்களும் ஆபரேட்டரும்; அறிவியல் நாளில் அல்லது கோடை முகாமில்.',
        ],
        ['நிறுவன உரிமம்', 'ஒப்புக்கொண்ட எண்ணிக்கையிலான அறைகளுக்கு, கல்வியாண்டு அடிப்படையில் மென்பொருள்.'],
        ['முழுமையான நிறுவல்', 'உபகரணங்கள், அமைத்தல், ஆசிரியர்களுக்கான அறிமுகம்; உரிமத்துடன்.'],
      ],
    },
    room: {
      title: 'வகுப்பறையில் தேவையானவை',
      rows: [
        ['திரை', '43 முதல் 65 அங்குல Android TV, அல்லது Android TV சாதனம் இணைத்த டிவி'],
        ['கேமரா', 'தாங்கியில் மார்பளவு உயரத்தில் ஓர் Android ஃபோன்; பதிப்பு 8 அல்லது புதியது'],
        ['தரை', 'பைகளும் மேசைகளும் இல்லாமல் சுமார் 3 x 3 மீட்டர். வகுப்பு ஒரு கோட்டிற்குப் பின்னால்'],
        ['வெளிச்சம்', 'முன்பக்கமிருந்து; மாணவருக்குப் பின்னால் பிரகாசமான சன்னல் இல்லாமல்'],
        ['நெட்வொர்க்', 'இரு சாதனங்களுக்கும் ஒரே Wi-Fi. ஆயத்தக் கேள்விகளுக்கு இணையம் தேவையில்லை'],
        ['மேற்பார்வை', 'ஆசிரியர் உடனிருப்பார். தொகுப்பை ஒரே அறையில் வைக்கலாம், அல்லது தள்ளுவண்டியில் நகர்த்தலாம்'],
      ],
    },
    needs: {
      title: 'வகுப்பில் அசைவுக்கு இடம் கிடைக்காத காரணங்கள்',
      list: [
        [
          'பாடவேளை குறுகியது',
          'ஒரு சுற்று ஐந்து கேள்விகள்; மாணவர் கையை உயர்த்தியதும் தொடங்குகிறது. எதையும் விநியோகிக்கவோ அணியவோ தேவையில்லை.',
        ],
        [
          'வெளியே கடும் வெயில், அல்லது மழை',
          'சில மேசைகளை நகர்த்த முடிந்தால் போதும்; செயல்பாடு வகுப்பறைக்கு உள்ளேயே நடக்கும்.',
        ],
        [
          'சிறப்புச் சாதனங்களுக்கு நிதி இல்லை',
          'ஓர் Android TV-யும் ஓர் Android ஃபோனும் போதும்; அவை உங்கள் பள்ளியில் ஏற்கனவே இருக்கலாம். முயன்று பார்க்கக் கட்டணம் இல்லை.',
        ],
        [
          'தமிழுக்கும் சம இடம் வேண்டும்',
          'ஆயத்தத் தலைப்புகள் எல்லாவற்றையும் தமிழிலோ ஆங்கிலத்திலோ விளையாடலாம்; தமிழ் எழுத்துகளுக்குத் தனித் தலைப்பும் உண்டு.',
        ],
      ],
    },
    also: [
      {
        id: 'brain-jump',
        text: 'இந்தப் பக்கத்தில் பார்த்த கற்றல் செயல்பாடு: மூன்று வயதுப் பிரிவுகளுக்கு எட்டுத் தலைப்புகள்; நின்றோ அமர்ந்தோ விளையாடலாம்.',
      },
      {
        id: 'paint-your-world',
        text: 'காற்றில் கைகளால் ஓவியம்; கோலமாகவும் மண்டலாவாகவும் வரையலாம். ஓவிய வகுப்பிற்கு ஏற்றது. புதியது; இதுவரை கணினிகளில் மட்டுமே சோதித்துள்ளோம்.',
      },
    ],
    run: {
      title: 'ஒருமுறை அமைத்தால், பள்ளி நாளின் ஒரு பகுதி',
      steps: [
        [
          'நிறுவுதல்',
          'டிவியிலும் ஃபோனிலும் செயலி நிறுவப்படும்; விளையாடும் இடத்திற்குத் தரையில் கோடு போடப்படும். ஆசிரியர்கள் இருவர் ஒரு சுற்று விளையாடிப் பார்ப்பார்கள்.',
        ],
        [
          'பாடவேளைக்கு முன்',
          'டிவியை இயக்கி, ஃபோனை அதன் அருகில் நிறுத்தி, திரையில் உள்ள குறியீட்டை ஸ்கேன் செய்யுங்கள். இந்த வகுப்பிற்கான தலைப்புகளைத் தேர்ந்தெடுங்கள்.',
        ],
        [
          'பாடவேளையில்',
          'ஆசிரியர் அடுத்த மாணவரை அழைத்து, தரையைக் காலியாக வைத்திருப்பார். மாணவர் விலகிச் சென்றால் சுற்று காத்திருக்கும்.',
        ],
        [
          'முடிந்த பிறகு',
          'ஃபோனைச் சார்ஜ் செய்யுங்கள். பதிவேடு எதுவும் தேவையில்லை: Brain Jump பெயர்களையும் முடிவுகளையும் சேமிப்பதில்லை.',
        ],
      ],
      limits: [
        'ஒரு நேரத்தில் ஒரு மாணவர். பெரிய வகுப்பில் ஒரே பாடவேளையில் எல்லோருக்கும் வாய்ப்பு கிடைக்காது.',
        'செயலி ஒரு முன்னோட்டப் பதிப்பு. அதன் கேள்விகளை எங்களுக்காக இன்னும் எந்த ஆசிரியரும் சரிபார்க்கவில்லை; நீண்ட காலம் பாடங்களில் பயன்படுத்தப்படவும் இல்லை.',
        'செயலியின் மெனுக்கள் ஆங்கிலத்தில் உள்ளன. கேள்விகளும் பலகைகளும் தமிழிலோ ஆங்கிலத்திலோ இருக்கலாம்.',
        'அமர்ந்து விளையாடும் முறை உள்ளது; ஆனால் அமர்ந்திருக்கும் மாணவருடன் அதை நாங்கள் இன்னும் முயன்று பார்க்கவில்லை.',
        'தொடர்ந்து பயன்படுத்த, எழுத்து வடிவில் ஒப்புக்கொண்ட நிறுவன உரிமம் தேவை. உங்கள் பள்ளியில் மதிப்பிட்டுப் பார்க்கத் தேவையில்லை.',
      ],
    },
    related: [
      ['/camera-privacy/', 'கேமரா பயன்படுத்தப்படும் விதம்', 'பெற்றோருக்கான ஆயத்த அறிவிப்புடன்'],
      ['/safety/', 'பாதுகாப்பு வழிகாட்டுதல்கள்', 'தரை, காலணி, வெளிச்சம், மேற்பார்வை'],
      ['/solutions/events/', 'நிகழ்ச்சிகளுக்கான அசைவு விளையாட்டுகள்', 'ஆண்டு விழாவிற்கு, ஆபரேட்டருடன்'],
      ['/business/', 'பள்ளிகளுக்கு வழங்கும் தொழில்', 'ஆறு மாதிரிகளின் ஒப்பீடு; பள்ளிகளும் அதில் ஒன்று'],
      ['/faq/#schools', 'பள்ளிகள் பற்றிய கேள்விகள்', 'சொந்தக் கேள்விகள், ஸ்மார்ட் போர்டு, உரிமம்'],
    ],
    guides: [
      {
        to: '/guides/movement-based-learning/',
        title: 'அசைவு வழிக் கற்றல்',
        line: 'திரை இல்லாமல் ஆறு வகுப்பறைச் செயல்பாடுகள்; ஆய்வுகள் சொல்வது என்ன',
      },
      {
        to: '/guides/motion-gaming-privacy-and-safety/',
        title: 'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        line: 'விளையாடும் முன் கேட்க வேண்டிய பத்துக் கேள்விகள்',
      },
    ],
    faq: {
      title: 'பள்ளிகள் கேட்பவை',
      list: [
        {
          q: 'இது கற்றல் முடிவுகளை மேம்படுத்துமா?',
          a: '{brand} ஒரு பயிற்சிச் செயல்பாடு; நிரூபிக்கப்பட்ட கற்பித்தல் முறை அல்ல, இன்னும் ஆய்வு செய்யப்படவும் இல்லை. இதன் விளைவை எங்களுடன் ஆராய விரும்பும் பள்ளிகளை வரவேற்கிறோம்.',
        },
        {
          q: 'எங்கள் பாடத்திட்டத்தைப் பின்பற்றுகிறதா?',
          a: 'ஆயத்தக் கேள்விகள் பொதுவான அடிப்படைகளைப் பற்றியவை; எந்த வாரியத்தின் பாடத்திட்டத்துடனும் இணைக்கப்படவில்லை. முதல் பாடவேளைக்கு முன் ஓர் ஆசிரியர் அவற்றைப் பார்வையிட வேண்டும். பாடத்திட்டத்திற்கு ஏற்ப மாற்றுவது பற்றி ஒவ்வொரு பள்ளியுடனும் பேசலாம்.',
        },
        {
          q: 'கேமராப் படம் என்ன ஆகிறது?',
          a: 'அறையில் உள்ள சாதனத்திலேயே கணிக்கப்பட்டு, உடனே நீக்கப்படுகிறது. Brain Jump பெயர்களையும் முடிவுகளையும் சேமிப்பதில்லை. மற்ற சில விளையாட்டுகள் சேமிக்கலாம்: Wall Volley விளையாடுபவர்களின் பெயர் வரிசையையும், Dance Twin Studio ஒருவர் சேமிக்கும் காணொளியையும். அவை சாதனத்திலேயே இருக்கும்.',
          link: { to: '/camera-privacy/', text: 'கேமரா பயன்பாடும் பெற்றோருக்கான ஆயத்த அறிவிப்பும்' },
        },
      ],
    },
    form: {
      title: 'பள்ளி டெமோ கேளுங்கள்',
      lead: 'வகுப்புகள், வசதியான நாள் பற்றிச் சொல்லுங்கள்.',
    },
  },
};
