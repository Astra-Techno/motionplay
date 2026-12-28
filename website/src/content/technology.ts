/**
 * How it works, for investors and AV professionals. No values, thresholds or file names of the
 * software, and nothing measured that was not measured.
 */
import type { Local } from '../i18n';

interface Named {
  readonly name: string;
  readonly text: string;
}
interface TechnologyText {
  readonly hero: { readonly title: string; readonly lead: string; readonly alt: string };
  readonly path: {
    readonly title: string;
    readonly lead: string;
    /** Picture, points, gesture, experience. */
    readonly steps: readonly [Named, Named, Named, Named];
    readonly picture: string;
    readonly points: string;
  };
  readonly body: {
    readonly title: string;
    readonly text: readonly string[];
    /** Head, arms, legs: 11, 12 and 10 points. */
    readonly groups: readonly [Named, Named, Named];
  };
  readonly gestures: {
    readonly title: string;
    readonly lead: string;
    readonly list: readonly Named[];
  };
  readonly camera: {
    readonly title: string;
    readonly lead: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  readonly devices: {
    readonly title: string;
    readonly lead: string;
    readonly of: readonly {
      readonly id: 'tv' | 'computer';
      readonly name: string;
      readonly text: string;
      readonly parts: readonly [Named, Named, Named];
    }[];
    readonly note: string;
  };
  readonly picture: {
    readonly title: string;
    readonly text: readonly string[];
    readonly alt: string;
  };
  readonly engine: {
    readonly title: string;
    readonly lead: string;
    readonly own: string;
    /** From the top down. */
    readonly layers: readonly Named[];
  };
  readonly built: readonly {
    readonly id: 'education' | 'exhibition' | 'twin';
    readonly title: string;
    readonly text: string;
    readonly points: readonly string[];
    readonly go: string;
  }[];
  readonly privacy: {
    readonly title: string;
    readonly lead: string;
    readonly heads: readonly [string, string, string];
    readonly rows: readonly (readonly [string, string, string])[];
    readonly note: string;
    readonly go: string;
  };
  readonly state: {
    readonly title: string;
    readonly lead: string;
    readonly now: { readonly name: string; readonly points: readonly string[] };
    readonly planned: { readonly name: string; readonly points: readonly string[] };
    readonly limits: { readonly name: string; readonly points: readonly string[] };
  };
  readonly end: { readonly title: string; readonly lead: string };
}

export const technology: Local<TechnologyText> = {
  en: {
    hero: {
      title: 'One ordinary camera reads the whole body',
      lead: '{brand} finds the player in the camera picture, follows 33 points of the body and turns their movement into control of a 3D scene. All of it runs on the devices in the room.',
      alt: 'A player and the points and lines that the software follows on the body',
    },
    path: {
      title: 'From a camera picture to a move on the screen',
      lead: 'These four steps repeat many times a second for as long as somebody plays.',
      steps: [
        {
          name: 'Camera',
          text: 'The camera of an Android phone, or a webcam. No depth sensor, no markers, nothing to wear.',
        },
        {
          name: 'Body points',
          text: 'A machine-learning model on the device finds the body and marks 33 points on it.',
        },
        {
          name: 'Gestures',
          text: 'The path of the points is read as a movement: here, a raised hand.',
        },
        {
          name: 'Experience',
          text: 'The movement controls the scene: here, it chooses the answer on a board.',
        },
      ],
      picture: 'The picture ends here',
      points: 'From here on there are only points and numbers',
    },
    body: {
      title: '33 points describe where a body is and how it stands',
      text: [
        'Before a round the player stands still for a moment. The software measures their place, height and proportions, and reads every movement against these. A child and a tall adult are asked for the same movement, not for the same distance.',
        'When several people are in the picture, the software follows the one who began the round until it ends.',
      ],
      groups: [
        {
          name: 'Head',
          text: 'Where the head is and which way it turns. No expression, and no recognition of who it is.',
        },
        {
          name: 'Arms and hands',
          text: 'Shoulders, elbows, wrists and the direction of the hand. Single fingers are not followed.',
        },
        {
          name: 'Hips, legs and feet',
          text: 'Steps, jumps, squats and raised knees.',
        },
      ],
    },
    gestures: {
      title: 'The same points answer different questions',
      lead: 'Each experience asks only for the movements it needs. New movements are added in software, without new equipment.',
      list: [
        { name: 'Raised hand', text: 'Starts a round, or confirms an answer.' },
        { name: 'Step', text: 'Changes the lane, the board or the place on the court.' },
        { name: 'Jump', text: 'Counts when hips and shoulders rise together.' },
        { name: 'Squat', text: 'Goes under a gate, or digs out a low ball.' },
        {
          name: 'Swing',
          text: 'Both hands together, with the direction, the moment and the speed.',
        },
      ],
    },
    camera: {
      title: 'Camera control for rooms that are not a studio',
      lead: 'Halls are dim, people walk through the picture and phones get warm. The software watches for this and tells the player or the operator in one sentence what to do.',
      rows: [
        ['The player leaves', 'The round pauses, and goes on when the player is back'],
        ['Somebody walks past', 'The software stays with the person who began'],
        [
          'The room is too dark',
          'The camera is asked for a steady rate, and the screen asks for light',
        ],
        ['The phone gets warm', 'It goes on at an even, lower rate instead of an uneven one'],
        ['The connection breaks', 'The phone looks for its TV again and joins by itself'],
        [
          'The device is slow',
          'The picture becomes simpler, so that following the player comes first',
        ],
      ],
    },
    devices: {
      title: 'Two arrangements, no server between them',
      lead: 'The work is divided so that the camera picture never has to travel over a network.',
      of: [
        {
          id: 'tv',
          name: 'TV and phone',
          text: 'The usual arrangement for a home, a classroom or a station. The TV shows a code, the phone scans it, and the two are paired.',
          parts: [
            { name: 'Phone', text: 'Sees the player and finds the body points.' },
            { name: 'Local Wi-Fi', text: 'Carries the points. No picture, no internet.' },
            { name: 'Android TV', text: 'Reads the gestures and draws the experience.' },
          ],
        },
        {
          id: 'computer',
          name: 'Computer and webcam',
          text: 'One computer does all the work. Any screen that it can feed shows the experience.',
          parts: [
            { name: 'Webcam', text: 'Hands its picture to the computer it is connected to.' },
            {
              name: 'Computer',
              text: 'Finds the points, reads the gestures and draws, in the browser.',
            },
            { name: 'Screen', text: 'A monitor, a TV, or a projector planned for the site.' },
          ],
        },
      ],
      note: 'An Android phone or tablet can also play alone, with its own camera and screen. We have tried the TV with a phone as its camera on real devices. The other arrangements are built or designed for, and are checked at each site before we recommend them.',
    },
    picture: {
      title: '3D worlds, drawn on the spot',
      text: [
        'Stadium, valley, hall and stage are real-time 3D scenes. The device in the room draws them as people play; nothing is streamed.',
        'Much of the light and shade is worked out in advance. A TV device therefore shows nearly the same scene as a strong computer, and the detail adapts while the experience runs.',
      ],
      alt: 'A jungle valley with a wooden bridge, drawn by the software',
    },
    engine: {
      title: 'The {brand} engine: one base under every experience',
      lead: 'An experience brings its own world and its own rules. What lies beneath is shared, so an improvement reaches all of them, and a new experience needs no new installation.',
      own: 'World and rules of each experience',
      layers: [
        {
          name: 'Exhibition mode',
          text: 'Invitation, rotation, time for each group, best scores and counts',
        },
        {
          name: 'Rounds',
          text: 'Start by a raised hand, countdown, pause, result and next player',
        },
        {
          name: 'Scene, sound and voice',
          text: '3D rendering, music that follows the play, lines in Tamil and English',
        },
        { name: 'Gestures', text: 'Steps, jumps, squats, swings, raised hands and free dance' },
        { name: 'Body tracking', text: '33 points, one player followed among several people' },
        {
          name: 'Camera and devices',
          text: 'Phone or webcam, pairing, light, rate and connection',
        },
      ],
    },
    built: [
      {
        id: 'education',
        title: 'An engine for lessons',
        text: 'Questions, answers, pictures and hints are content, separate from the software that shows them. The engine arranges three answers in the room, waits for a decision and helps after a mistake.',
        points: [
          '217 questions in Tamil and English, in three age groups',
          'A round of five questions written by a teacher',
          'Standing or seated answers, with an adjustable step',
          'No accounts and no records of students',
        ],
        go: 'See Brain Jump',
      },
      {
        id: 'exhibition',
        title: 'Exhibition mode for unattended halls',
        text: 'The operator chooses the experiences and the times once. After that the installation invites, plays, says goodbye and invites again. An operator is still needed for the safety of the floor.',
        points: [
          'Name and logo of the event on the screen',
          'Demonstration play while nobody is there',
          'A time for each group, without cutting off a round',
          'Best scores of the day and a count of rounds, without names and pictures',
        ],
        go: 'Solutions for events',
      },
      {
        id: 'twin',
        title: 'Dance Twin: a body carried over to a character',
        text: 'The points of the dancer become turns of the joints of a character with very different proportions: a large head, short arms. Its limbs point where the dancer’s do, its feet stay on the stage, and its hands do not pass through its body.',
        points: [
          'Arms, legs, turns, jumps and squats are copied',
          'Face, eyes and fingers move by themselves',
          'The character is separate from its stage, so other uses can be built on it',
        ],
        go: 'Try it with your camera',
      },
    ],
    privacy: {
      title: 'Privacy by design',
      lead: 'What is never sent cannot be lost on the way. The picture is read where it is taken.',
      heads: ['What', 'What happens to it', 'Where it goes'],
      rows: [
        [
          'Camera picture',
          'Read to find the body, then discarded. Not stored',
          'It stays on the device',
        ],
        [
          'Body points',
          'Used for the next movement and replaced by the following ones',
          'With a phone as camera, to the TV over the local network',
        ],
        [
          'Scores, settings, counts',
          'Kept on the device until the operator clears them',
          'They stay on the device',
        ],
        [
          'Names and photos in Skybound’s party mode',
          'Only in this mode, announced on the screen. Photos can be switched off',
          'They stay on the device',
        ],
        [
          'Clips of Dance Twin Studio',
          'Recorded only after the screen has asked for agreement',
          'Saved on the device by whoever recorded it',
        ],
      ],
      note: 'This describes the Android app, and a computer with its own webcam. Exhibition mode keeps no names and no pictures and offers no recording.',
      go: 'Camera privacy in detail',
    },
    state: {
      title: 'Where the technology stands today',
      lead: '{brand} is a preview build. This is what it does, what is planned, and what one camera will not do.',
      now: {
        name: 'Available now',
        points: [
          'Six experiences for one player at a time',
          'Android app for TV, phone and tablet, from Android 8, on ARM devices',
          'Phone as the camera of a TV, paired by a code',
          'Play without internet once the app is installed',
          'Exhibition mode with event name, logo, rotation and counts',
          'Activities in Tamil and English, and questions written by teachers',
        ],
      },
      planned: {
        name: 'Planned',
        points: [
          'More than one player at a time',
          'Accounts, licences and activation of devices',
          'Subscriptions and online payment',
          'Remote management and analytics for operators',
          'A portal for distributors',
        ],
      },
      limits: {
        name: 'What one camera cannot do',
        points: [
          'Measure depth exactly. It is estimated, so an arm stretched straight at the camera is read less well than one to the side',
          'Follow fingers, or read a face',
          'See through people. Somebody standing in front hides the player',
          'Work in darkness, or against a bright window',
          'Remove every delay. Camera, network and TV each add a little, and the TV’s own share depends on its settings',
        ],
      },
    },
    end: {
      title: 'Ask us the difficult questions',
      lead: 'For investors, AV companies and technical partners: we show the software on real equipment and say what is ready and what is not.',
    },
  },
  ta: {
    hero: {
      title: 'ஒரே ஒரு சாதாரணக் கேமரா முழு உடலையும் கணிக்கிறது',
      lead: '{brand} கேமராப் படத்தில் விளையாடுபவரைக் கண்டறிந்து, உடலின் 33 புள்ளிகளைப் பின்தொடர்ந்து, அவற்றின் அசைவால் ஒரு 3D காட்சியை இயக்குகிறது. அனைத்தும் அறையில் உள்ள சாதனங்களிலேயே நடக்கிறது.',
      alt: 'விளையாடுபவரும், அவர் உடலில் மென்பொருள் பின்தொடரும் புள்ளிகளும் கோடுகளும்',
    },
    path: {
      title: 'கேமராப் படத்திலிருந்து திரையில் ஓர் அசைவு வரை',
      lead: 'யாராவது விளையாடும் வரை, இந்த நான்கு படிகளும் ஒவ்வொரு விநாடியும் பலமுறை நிகழ்கின்றன.',
      steps: [
        {
          name: 'கேமரா',
          text: 'Android ஃபோனின் கேமரா, அல்லது ஒரு வெப்கேம். ஆழ உணரி இல்லை, குறியீடுகள் இல்லை, அணிய எதுவும் இல்லை.',
        },
        {
          name: 'உடல் புள்ளிகள்',
          text: 'சாதனத்திலேயே இயங்கும் இயந்திரக் கற்றல் மாதிரி, உடலைக் கண்டறிந்து அதில் 33 புள்ளிகளைக் குறிக்கிறது.',
        },
        {
          name: 'சைகைகள்',
          text: 'புள்ளிகள் நகரும் விதம் ஓர் அசைவாகப் புரிந்துகொள்ளப்படுகிறது: இங்கே, உயர்த்திய கை.',
        },
        {
          name: 'அனுபவம்',
          text: 'அந்த அசைவு காட்சியை இயக்குகிறது: இங்கே, பலகையில் உள்ள பதிலைத் தேர்ந்தெடுக்கிறது.',
        },
      ],
      picture: 'படம் இங்கேயே முடிகிறது',
      points: 'இதற்குப் பின் புள்ளிகளும் எண்களும் மட்டுமே',
    },
    body: {
      title: 'உடல் எங்கே, எப்படி இருக்கிறது என்பதை 33 புள்ளிகள் சொல்கின்றன',
      text: [
        'சுற்றுக்கு முன் விளையாடுபவர் சில கணங்கள் அசையாமல் நிற்கிறார். அவர் நிற்கும் இடம், உயரம், உடல் அளவுகள் ஆகியவற்றை மென்பொருள் அளந்து, ஒவ்வோர் அசைவையும் அவற்றுடன் ஒப்பிடுகிறது. குழந்தையிடமும் உயரமான பெரியவரிடமும் ஒரே அசைவே கேட்கப்படுகிறது; ஒரே தூரம் அல்ல.',
        'படத்தில் பலர் இருந்தால், சுற்றைத் தொடங்கியவரையே அது முடியும் வரை மென்பொருள் பின்தொடரும்.',
      ],
      groups: [
        {
          name: 'தலை',
          text: 'தலை எங்கே உள்ளது, எந்தப் பக்கம் திரும்புகிறது. முகபாவனை இல்லை; யார் என்று அடையாளம் காண்பதும் இல்லை.',
        },
        {
          name: 'கைகள்',
          text: 'தோள்கள், முழங்கைகள், மணிக்கட்டுகள், கையின் திசை. தனித்தனி விரல்கள் பின்தொடரப்படுவதில்லை.',
        },
        {
          name: 'இடுப்பு, கால்கள், பாதங்கள்',
          text: 'அடிகள், குதிப்புகள், குனிதல், உயர்த்திய முழங்கால்கள்.',
        },
      ],
    },
    gestures: {
      title: 'அதே புள்ளிகள், வெவ்வேறு கேள்விகளுக்கான பதில்கள்',
      lead: 'ஒவ்வோர் அனுபவமும் தனக்குத் தேவையான அசைவுகளை மட்டுமே கேட்கிறது. புதிய அசைவுகள் மென்பொருளில் சேர்க்கப்படும்; புதிய உபகரணங்கள் தேவையில்லை.',
      list: [
        { name: 'உயர்த்திய கை', text: 'சுற்றைத் தொடங்கும், அல்லது பதிலை உறுதி செய்யும்.' },
        { name: 'அடி', text: 'தடத்தை, பலகையை, அல்லது களத்தில் நிற்கும் இடத்தை மாற்றும்.' },
        { name: 'குதிப்பு', text: 'இடுப்பும் தோள்களும் சேர்ந்து உயரும்போது கணக்கில் வரும்.' },
        { name: 'குனிதல்', text: 'கதவுக்கு அடியில் செல்லும், அல்லது தாழ்வான பந்தை எடுக்கும்.' },
        { name: 'வீச்சு', text: 'இரு கைகளும் சேர்ந்து; திசை, கணம், வேகம் ஆகியவற்றுடன்.' },
      ],
    },
    camera: {
      title: 'ஸ்டுடியோ அல்லாத இடங்களுக்கான கேமராக் கட்டுப்பாடு',
      lead: 'அரங்குகளில் வெளிச்சம் குறைவு, மக்கள் குறுக்கே நடப்பார்கள், ஃபோன்கள் சூடாகும். மென்பொருள் இவற்றைக் கவனித்து, செய்ய வேண்டியதை ஒரே வாக்கியத்தில் சொல்கிறது.',
      rows: [
        ['விளையாடுபவர் விலகினால்', 'சுற்று நிற்கும்; அவர் திரும்பியதும் தொடரும்'],
        ['யாராவது குறுக்கே நடந்தால்', 'தொடங்கியவரையே மென்பொருள் பின்தொடரும்'],
        ['அறை இருட்டாக இருந்தால்', 'கேமராவிடம் சீரான வேகம் கேட்கப்படும்; வெளிச்சம் தேவை என்று திரை சொல்லும்'],
        ['ஃபோன் சூடானால்', 'ஏற்ற இறக்கமின்றி, சீரான குறைந்த வேகத்தில் தொடரும்'],
        ['இணைப்பு துண்டித்தால்', 'ஃபோன் தன் டிவியை மீண்டும் தேடித் தானே இணையும்'],
        ['சாதனம் மெதுவாக இருந்தால்', 'காட்சி எளிமையாகும்; விளையாடுபவரைப் பின்தொடர்வதற்கே முன்னுரிமை'],
      ],
    },
    devices: {
      title: 'இரண்டு அமைப்புகள்; நடுவில் சர்வர் இல்லை',
      lead: 'கேமராப் படம் நெட்வொர்க் வழியே பயணிக்கவே தேவையில்லாதபடி வேலை பிரிக்கப்பட்டுள்ளது.',
      of: [
        {
          id: 'tv',
          name: 'டிவியும் ஃபோனும்',
          text: 'வீடு, வகுப்பறை, விளையாட்டு நிலையங்களுக்கான வழக்கமான அமைப்பு. டிவி ஒரு குறியீட்டைக் காட்டும்; ஃபோன் அதை ஸ்கேன் செய்ததும் இரண்டும் இணையும்.',
          parts: [
            { name: 'ஃபோன்', text: 'விளையாடுபவரைப் பார்த்து உடல் புள்ளிகளைக் கண்டறியும்.' },
            { name: 'உள்ளூர் Wi-Fi', text: 'புள்ளிகளை மட்டும் கொண்டு செல்லும். படம் இல்லை, இணையம் இல்லை.' },
            { name: 'Android TV', text: 'சைகைகளைப் புரிந்து, அனுபவத்தைத் திரையில் வரையும்.' },
          ],
        },
        {
          id: 'computer',
          name: 'கணினியும் வெப்கேமும்',
          text: 'எல்லா வேலையையும் ஒரே கணினி செய்கிறது. அதனுடன் இணைக்கக்கூடிய எந்தத் திரையிலும் அனுபவம் தெரியும்.',
          parts: [
            { name: 'வெப்கேம்', text: 'இணைக்கப்பட்ட கணினிக்குப் படத்தைத் தரும்.' },
            {
              name: 'கணினி',
              text: 'புள்ளிகள், சைகைகள், காட்சி மூன்றையும் உலாவியிலேயே கையாளும்.',
            },
            { name: 'திரை', text: 'மானிட்டர், டிவி, அல்லது அந்த இடத்திற்குத் திட்டமிட்ட புரொஜெக்டர்.' },
          ],
        },
      ],
      note: 'Android ஃபோனோ டேப்லெட்டோ தன் சொந்தக் கேமராவுடனும் திரையுடனும் தனியாகவும் இயங்கும். ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பை உண்மையான சாதனங்களில் நாங்கள் பயன்படுத்திப் பார்த்துள்ளோம். மற்ற அமைப்புகள் உருவாக்கப்பட்டவை அல்லது திட்டமிடப்பட்டவை; ஒவ்வோர் இடத்திலும் சரிபார்த்த பிறகே பரிந்துரைக்கிறோம்.',
    },
    picture: {
      title: 'அங்கேயே வரையப்படும் 3D உலகங்கள்',
      text: [
        'அரங்கம், பள்ளத்தாக்கு, கூடம், மேடை எல்லாம் நிகழ்நேர 3D காட்சிகள். விளையாடும்போதே அறையில் உள்ள சாதனம் அவற்றை வரைகிறது; எதுவும் இணையத்திலிருந்து ஒளிபரப்பப்படுவதில்லை.',
        'வெளிச்சத்திலும் நிழலிலும் பெரும்பகுதி முன்கூட்டியே கணக்கிடப்படுகிறது. அதனால் டிவி சாதனத்திலும் வலுவான கணினியிலும் ஏறக்குறைய ஒரே காட்சி தெரியும்; நுணுக்கத்தின் அளவு இயங்கும்போதே சாதனத்திற்கு ஏற்ப மாறும்.',
      ],
      alt: 'மென்பொருள் வரைந்த காட்டுப் பள்ளத்தாக்கும் மரப்பாலமும்',
    },
    engine: {
      title: '{brand} இயங்குதளம்: எல்லா அனுபவங்களுக்கும் ஒரே அடித்தளம்',
      lead: 'ஒவ்வோர் அனுபவமும் தன் உலகத்தையும் விதிகளையும் கொண்டு வருகிறது. அதன் கீழே உள்ளவை பொதுவானவை; ஒரு மேம்பாடு எல்லாவற்றுக்கும் பயன்படும், புதிய அனுபவத்திற்குப் புதிய நிறுவல் தேவையில்லை.',
      own: 'ஒவ்வோர் அனுபவத்தின் உலகமும் விதிகளும்',
      layers: [
        {
          name: 'கண்காட்சி முறை',
          text: 'அழைப்பு, சுழற்சி, குழுவுக்கான நேரம், சிறந்த புள்ளிகள், எண்ணிக்கை',
        },
        {
          name: 'சுற்றுகள்',
          text: 'கையை உயர்த்தித் தொடக்கம், எண்ணிக்கை, இடைநிறுத்தம், முடிவு, அடுத்தவர்',
        },
        {
          name: 'காட்சி, ஒலி, குரல்',
          text: '3D காட்சி, ஆட்டத்தைப் பின்பற்றும் இசை, தமிழிலும் ஆங்கிலத்திலும் வசனங்கள்',
        },
        { name: 'சைகைகள்', text: 'அடிகள், குதிப்புகள், குனிதல், வீச்சுகள், உயர்த்திய கை, சுதந்திர நடனம்' },
        { name: 'உடல் கண்காணிப்பு', text: '33 புள்ளிகள்; பலர் நடுவில் ஒருவரைப் பின்தொடர்தல்' },
        { name: 'கேமராவும் சாதனங்களும்', text: 'ஃபோன் அல்லது வெப்கேம், இணைத்தல், வெளிச்சம், வேகம், தொடர்பு' },
      ],
    },
    built: [
      {
        id: 'education',
        title: 'பாடங்களுக்கான இயங்குதளம்',
        text: 'கேள்விகள், விடைகள், படங்கள், குறிப்புகள் ஆகியவை உள்ளடக்கம்; அவற்றைக் காட்டும் மென்பொருளிலிருந்து தனியானவை. மூன்று விடைகளை அறையில் அமைத்து, முடிவுக்காகக் காத்திருந்து, தவறினால் உதவுகிறது.',
        points: [
          'தமிழிலும் ஆங்கிலத்திலும் 217 கேள்விகள், மூன்று வயதுப் பிரிவுகளில்',
          'ஆசிரியரே எழுதும் ஐந்து கேள்விகள் கொண்ட சுற்று',
          'நின்றோ அமர்ந்தோ பதிலளிக்கலாம்; அடியின் அளவை மாற்றலாம்',
          'மாணவர் கணக்குகளோ பதிவுகளோ இல்லை',
        ],
        go: 'Brain Jump பார்க்க',
      },
      {
        id: 'exhibition',
        title: 'தானாக இயங்கும் அரங்குகளுக்குக் கண்காட்சி முறை',
        text: 'அனுபவங்களையும் நேரங்களையும் இயக்குநர் ஒருமுறை அமைத்தால் போதும். பிறகு நிறுவல் தானே அழைத்து, விளையாட வைத்து, விடைகொடுத்து, மீண்டும் அழைக்கும். ஆடுகளத்தின் பாதுகாப்புக்கு ஒருவர் தேவை.',
        points: [
          'திரையில் நிகழ்ச்சியின் பெயரும் சின்னமும்',
          'யாரும் இல்லாதபோது தானே இயங்கிக் காட்டுதல்',
          'சுற்றை நடுவில் நிறுத்தாமல் ஒவ்வொரு குழுவுக்கும் நேரம்',
          'அன்றைய சிறந்த புள்ளிகளும் சுற்றுகளின் எண்ணிக்கையும்; பெயர்களும் படங்களும் இல்லாமல்',
        ],
        go: 'நிகழ்ச்சிகளுக்கான தீர்வுகள்',
      },
      {
        id: 'twin',
        title: 'Dance Twin: ஓர் உடலின் அசைவு ஒரு பாத்திரத்திற்கு',
        text: 'பெரிய தலை, குட்டையான கைகள் என முற்றிலும் வேறுபட்ட அளவுகள் கொண்ட பாத்திரத்தின் மூட்டுகளை, ஆடுபவரின் புள்ளிகள் இயக்குகின்றன. ஆடுபவரின் கைகால்கள் காட்டும் திசையையே அதன் கைகால்களும் காட்டும்; பாதங்கள் மேடையில் நிற்கும்; கைகள் உடலை ஊடுருவாது.',
        points: [
          'கைகள், கால்கள், சுழற்சிகள், குதிப்புகள், குனிதல் பின்பற்றப்படும்',
          'முகம், கண்கள், விரல்கள் தானாக அசையும்',
          'பாத்திரம் மேடையிலிருந்து தனியானது; அதைக் கொண்டு வேறு பயன்பாடுகளையும் உருவாக்கலாம்',
        ],
        go: 'உங்கள் கேமராவுடன் முயன்று பார்க்க',
      },
    ],
    privacy: {
      title: 'வடிவமைப்பிலேயே அமைந்த தனியுரிமை',
      lead: 'அனுப்பப்படாத ஒன்று வழியில் கசிய முடியாது. படம் எடுக்கப்படும் இடத்திலேயே கணிக்கப்படுகிறது.',
      heads: ['எது', 'அதற்கு என்ன ஆகிறது', 'எங்கே செல்கிறது'],
      rows: [
        [
          'கேமராப் படம்',
          'உடலைக் கண்டறியக் கணிக்கப்பட்டு உடனே கைவிடப்படுகிறது. சேமிக்கப்படுவதில்லை',
          'சாதனத்தை விட்டு வெளியேறாது',
        ],
        [
          'உடல் புள்ளிகள்',
          'அடுத்த அசைவுக்குப் பயன்பட்டு, அடுத்த புள்ளிகளால் மாற்றப்படுகின்றன',
          'ஃபோன் கேமராவாக இருந்தால், உள்ளூர் நெட்வொர்க் வழியே டிவிக்கு',
        ],
        [
          'புள்ளிகள், அமைப்புகள், எண்ணிக்கைகள்',
          'இயக்குநர் அழிக்கும் வரை சாதனத்தில் இருக்கும்',
          'சாதனத்திலேயே இருக்கும்',
        ],
        [
          'Skybound பார்ட்டி முறையில் பெயர்களும் படங்களும்',
          'இந்த முறையில் மட்டும்; திரையில் அறிவிக்கப்படும். படங்களை நிறுத்தலாம்',
          'சாதனத்திலேயே இருக்கும்',
        ],
        [
          'Dance Twin Studio காணொளிகள்',
          'திரை ஒப்புதல் கேட்ட பிறகே பதிவாகும்',
          'பதிவு செய்தவரால் சாதனத்தில் சேமிக்கப்படும்',
        ],
      ],
      note: 'இது Android செயலிக்கும், சொந்த வெப்கேம் உள்ள கணினிக்கும் பொருந்தும். கண்காட்சி முறையில் பெயர்களோ படங்களோ சேமிக்கப்படுவதில்லை; பதிவு செய்யும் வசதியும் இல்லை.',
      go: 'கேமரா தனியுரிமை பற்றி விரிவாக',
    },
    state: {
      title: 'இன்று இந்தத் தொழில்நுட்பம் எந்த நிலையில் உள்ளது',
      lead: '{brand} இப்போது ஒரு முன்னோட்டப் பதிப்பு. அது இன்று செய்பவை, திட்டத்தில் உள்ளவை, ஒரே கேமராவால் செய்ய முடியாதவை ஆகியவை இங்கே.',
      now: {
        name: 'இப்போது கிடைப்பவை',
        points: [
          'ஒரு நேரத்தில் ஒருவர் விளையாடும் ஆறு அனுபவங்கள்',
          'டிவி, ஃபோன், டேப்லெட்டுக்கான Android செயலி; Android 8 முதல், ARM சாதனங்களில்',
          'குறியீட்டால் இணைந்து டிவியின் கேமராவாக இயங்கும் ஃபோன்',
          'செயலியை நிறுவிய பின் இணையம் இல்லாமல் விளையாட்டு',
          'நிகழ்ச்சிப் பெயர், சின்னம், சுழற்சி, எண்ணிக்கையுடன் கண்காட்சி முறை',
          'தமிழிலும் ஆங்கிலத்திலும் செயல்பாடுகள்; ஆசிரியர்கள் எழுதும் கேள்விகள்',
        ],
      },
      planned: {
        name: 'திட்டத்தில் உள்ளவை',
        points: [
          'ஒரே நேரத்தில் ஒருவருக்கு மேற்பட்டோர் விளையாடுதல்',
          'கணக்குகள், உரிமங்கள், சாதனங்களைச் செயல்படுத்துதல்',
          'சந்தாக்களும் இணையவழிக் கட்டணமும்',
          'இயக்குநர்களுக்குத் தொலைநிலை நிர்வாகமும் பகுப்பாய்வும்',
          'விநியோகஸ்தர்களுக்கான தளம்',
        ],
      },
      limits: {
        name: 'ஒரே கேமராவால் செய்ய முடியாதவை',
        points: [
          'ஆழத்தைத் துல்லியமாக அளக்க முடியாது. அது ஒரு கணிப்பே; கேமராவை நோக்கி நேராக நீட்டிய கை, பக்கவாட்டில் நீட்டியதைவிடக் குறைவாகவே அறியப்படும்',
          'விரல்களைப் பின்தொடரவோ முகத்தைக் கணிக்கவோ இயலாது',
          'மனிதர்களை ஊடுருவிப் பார்க்க முடியாது. முன்னால் நிற்பவர் விளையாடுபவரை மறைத்துவிடுவார்',
          'இருட்டிலோ பிரகாசமான சன்னலுக்கு எதிராகவோ இயங்காது',
          'தாமதத்தை முழுவதும் நீக்க முடியாது. கேமரா, நெட்வொர்க், டிவி ஒவ்வொன்றும் சிறிது சேர்க்கும்; டிவியின் பங்கு அதன் அமைப்புகளைப் பொறுத்தது',
        ],
      },
    },
    end: {
      title: 'கடினமான கேள்விகளை எங்களிடம் கேளுங்கள்',
      lead: 'முதலீட்டாளர்கள், AV நிறுவனங்கள், தொழில்நுட்பக் கூட்டாளர்களுக்கு: உண்மையான சாதனங்களில் மென்பொருளைக் காட்டி, எது தயார், எது இல்லை என்பதையும் சொல்கிறோம்.',
    },
  },
};
