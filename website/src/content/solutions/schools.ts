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
        ['No accounts', 'and no pictures of students kept'],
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
          a: 'It is read on the device in the room and not stored. Names and results are not kept either. We have a ready text for parents.',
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
        ['கணக்குகள் இல்லை', 'மாணவர்களின் படங்களும் சேமிக்கப்படுவதில்லை'],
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
          a: 'அறையில் உள்ள சாதனத்திலேயே கணிக்கப்படுகிறது; சேமிக்கப்படுவதில்லை. பெயர்களும் முடிவுகளும் சேமிக்கப்படுவதில்லை. பெற்றோருக்கான ஆயத்த அறிவிப்பு எங்களிடம் உள்ளது.',
        },
      ],
    },
    form: {
      title: 'பள்ளி டெமோ கேளுங்கள்',
      lead: 'வகுப்புகள், வசதியான நாள் பற்றிச் சொல்லுங்கள்.',
    },
  },
};
