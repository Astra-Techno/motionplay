/**
 * How it works, for investors and AV professionals. No values, thresholds or file names of the
 * software, and nothing measured that was not measured. Each fact has one place on the page:
 * privacy beside the four steps, exhibition mode in `built`, what was tried in `state`.
 */
import { counted } from '../catalogue';
import type { Local } from '../i18n';

interface Named {
  readonly name: string;
  readonly text: string;
}
interface TechnologyText {
  readonly hero: {
    readonly title: string;
    readonly lead: string;
    readonly alt: string;
    /** Of the film that shows player, points and game together, and what it is made of. */
    readonly whole: string;
    readonly note: string;
  };
  readonly path: {
    readonly title: string;
    /** Picture, points, gesture, experience. */
    readonly steps: readonly [Named, Named, Named, Named];
    readonly picture: string;
    readonly points: string;
  };
  readonly privacy: { readonly text: string; readonly go: string };
  readonly body: {
    readonly title: string;
    readonly tracking: string;
    /** Head, arms, legs: 11, 12 and 10 points. */
    readonly groups: readonly [Named, Named, Named];
    readonly measure: string;
    readonly gestures: string;
    readonly list: readonly Named[];
  };
  readonly camera: {
    readonly title: string;
    readonly lead: string;
    readonly rows: readonly (readonly [string, string])[];
  };
  readonly devices: {
    readonly title: string;
    readonly of: readonly (Named & { readonly id: 'tv' | 'computer' })[];
    readonly note: string;
  };
  readonly picture: { readonly title: string; readonly text: string; readonly alt: string };
  readonly engine: {
    readonly title: string;
    readonly lead: string;
    readonly own: string;
    /** From the top down. */
    readonly layers: readonly string[];
  };
  readonly built: readonly (Named & {
    readonly id: 'education' | 'exhibition' | 'twin';
    readonly go: string;
  })[];
  readonly state: {
    readonly title: string;
    /** Now, proposed, planned, and what one camera cannot do. */
    readonly parts: readonly [Part, Part, Part, Part];
  };
  readonly end: { readonly title: string; readonly lead: string };
}
interface Part {
  readonly name: string;
  readonly points: readonly string[];
}

export const technology: Local<TechnologyText> = {
  en: {
    hero: {
      title: 'One ordinary camera reads the whole body',
      lead: '{brand} turns the movement of a player into control of a 3D scene. This page shows how, and what is ready today.',
      alt: 'A player and the points and lines that the software follows on the body',
      whole:
        'A player going down for a low ball, with the points found on the body, and beside it the player of Wall Volley in the same move',
      note: 'An illustration. The player on this page is drawn, and the points are those that the games’ own tracker found on the pictures. The game was recorded separately and set beside the player at the same moment.',
    },
    path: {
      title: 'From a camera picture to a move on the screen',
      steps: [
        {
          name: 'Camera',
          text: 'The camera of an Android phone, or a webcam. No depth sensor, nothing to wear.',
        },
        {
          name: 'Body points',
          text: 'A machine-learning model finds the body and marks 33 points on it.',
        },
        { name: 'Gesture', text: 'The path of the points is read as a movement: a raised hand.' },
        { name: 'Game', text: 'The movement controls the scene: it chooses an answer.' },
      ],
      picture: 'The picture ends here',
      points: 'From here on there are only points and numbers',
    },
    privacy: {
      text: 'The picture is read on the device that takes it, then discarded. It is not stored and not sent. Skybound’s party mode and Dance Twin Studio can keep pictures on the device; when and how is described on a page of its own.',
      go: 'Camera privacy in detail',
    },
    body: {
      title: 'What the software recognises',
      tracking: 'Body tracking',
      groups: [
        { name: 'Head', text: 'Where it is and which way it turns. No expression, no identity.' },
        {
          name: 'Arms and hands',
          text: 'Shoulders to wrists, and the direction of the hand. No single fingers.',
        },
        { name: 'Hips, legs and feet', text: 'Where the player stands, and how.' },
      ],
      measure:
        'Before a round or in its first moments the software measures the player’s place, height and proportions. A child and a tall adult are asked for the same movement, not for the same distance.',
      gestures: 'Gesture recognition',
      list: [
        { name: 'Raised hand', text: 'Starts a round or confirms an answer' },
        { name: 'Step', text: 'Changes the lane, the board or the place on the court' },
        { name: 'Jump', text: 'Counts when hips and shoulders rise together' },
        { name: 'Squat', text: 'Goes under a gate or digs out a low ball' },
        { name: 'Swing', text: 'Both hands together: direction, moment and speed' },
      ],
    },
    camera: {
      title: 'Built for real rooms',
      lead: 'The software watches the conditions and tells the player or the operator in one sentence what to do.',
      rows: [
        ['The player leaves', 'The round pauses until the player is back'],
        ['Somebody walks past', 'The software tries to stay with the person who began'],
        ['The room is dim', 'The camera keeps a steady rate, and the screen asks for light'],
        ['The phone gets warm', 'It goes on at an even, lower rate'],
        ['The connection breaks', 'The phone looks for its TV and joins again by itself'],
        [
          'The device is slow',
          'The scene becomes simpler, because following the player comes first',
        ],
      ],
    },
    devices: {
      title: 'Two arrangements, no server between them',
      of: [
        {
          id: 'tv',
          name: 'TV and phone',
          text: 'The phone finds the body points and sends them over the local Wi-Fi. The Android TV reads the gestures and draws the scene. A code on the TV pairs the two.',
        },
        {
          id: 'computer',
          name: 'Computer and webcam',
          text: 'One computer does all the work in its browser and feeds a monitor, a TV or a projector planned for the site. Set up by us on request.',
        },
      ],
      note: 'An Android phone or tablet can also play alone, with its own camera and screen.',
    },
    picture: {
      title: '3D worlds, drawn on the spot',
      text: 'Stadium, valley, hall and stage are real-time 3D scenes. Much of their light and shade is worked out in advance, and the quality adapts to the device. Nothing is streamed.',
      alt: 'A jungle valley with a wooden bridge, drawn by the software',
    },
    engine: {
      title: 'The {brand} engine',
      lead: 'A game brings its own world and rules. What lies beneath is shared, so an improvement reaches all of them, and a new game needs no new installation.',
      own: 'World and rules of each game',
      layers: [
        'Exhibition mode',
        'Rounds: start, pause, result, next player',
        '3D scene, music and voice',
        'Gesture recognition',
        'Body tracking',
        'Camera and pairing of devices',
      ],
    },
    built: [
      {
        id: 'education',
        name: 'Educational engine',
        text: 'Questions, pictures and hints are content, separate from the software. The engine sets three answers in the room, waits for a decision and helps after a mistake. It holds 217 questions in Tamil and English. Teachers can write rounds of five questions on this website. No records of students are kept.',
        go: 'See Brain Jump',
      },
      {
        id: 'exhibition',
        name: 'Exhibition mode',
        text: 'The operator chooses the games and the time for each group once, from two to ten minutes. The installation then invites, demonstrates, plays and changes by itself, with the name and logo of the event, the best scores of the day and a count of rounds. A person still watches over the floor.',
        go: 'Solutions for events',
      },
      {
        id: 'twin',
        name: 'Dance Twin',
        text: 'The dancer’s points turn the joints of a character with very different proportions. Its limbs point where the dancer’s do, its feet stay on the stage and its hands do not pass through its body. The face moves by itself. The character is separate from the stage, so other uses can be built on it.',
        go: 'Try it with your camera',
      },
    ],
    state: {
      title: 'Where the technology stands today',
      parts: [
        {
          name: 'Available now',
          points: [
            counted('{Games} games and exhibition mode, as a preview build', 'en'),
            'Android app for TV, phone and tablet: Android 8 or newer, ARM devices',
            'Play without internet once the app is installed',
            'A TV with a phone as its camera, tried on real devices',
          ],
        },
        {
          name: 'Proposed, confirmed for each site',
          points: [
            'Projection, for halls that can be darkened',
            'LED walls, for large and bright places',
            'Other cameras, where a phone does not suit the site',
          ],
        },
        {
          name: 'Planned',
          points: [
            'More than one player at a time',
            'Accounts, licences, device activation and online payment',
            'Remote management, analytics and a portal for distributors',
          ],
        },
        {
          name: 'What one camera cannot do',
          points: [
            'Measure depth exactly: an arm stretched straight at the camera is read less well',
            'See a player through somebody standing in front',
            'Work in darkness or against a bright window',
            'Remove every delay: camera, network and TV each add a little',
          ],
        },
      ],
    },
    end: {
      title: 'See the technology on real equipment',
      lead: 'A session for investors, AV companies and technical partners, with time for questions.',
    },
  },
  ta: {
    hero: {
      title: 'ஒரே ஒரு சாதாரணக் கேமரா முழு உடலையும் கணிக்கிறது',
      lead: '{brand} விளையாடுபவரின் அசைவால் ஒரு 3D காட்சியை இயக்குகிறது. அது எப்படி நடக்கிறது, இன்று எது தயார் என்பதை இந்தப் பக்கம் காட்டுகிறது.',
      alt: 'விளையாடுபவரும், அவர் உடலில் மென்பொருள் பின்தொடரும் புள்ளிகளும் கோடுகளும்',
      whole:
        'தாழ்வான பந்தை எடுக்கக் குனியும் ஒருவர், அவர் உடலில் கண்டறியப்பட்ட புள்ளிகள், அருகில் அதே அசைவில் Wall Volley வீரர்',
      note: 'விளக்கப் படம். இந்தப் பக்கத்தில் விளையாடுபவர் கணினியில் வரையப்பட்டவர்; புள்ளிகள் விளையாட்டுகளின் கணிப்பு மென்பொருள் அந்தப் படங்களில் கண்டறிந்தவை. விளையாட்டு தனியாகப் பதிவு செய்யப்பட்டு, அதே தருணத்தில் அருகில் வைக்கப்பட்டது.',
    },
    path: {
      title: 'கேமராப் படத்திலிருந்து திரையில் ஓர் அசைவு வரை',
      steps: [
        {
          name: 'கேமரா',
          text: 'Android ஃபோனின் கேமரா, அல்லது ஒரு வெப்கேம். ஆழ உணரி இல்லை, அணிய எதுவும் இல்லை.',
        },
        {
          name: 'உடல் புள்ளிகள்',
          text: 'இயந்திரக் கற்றல் மாதிரி உடலைக் கண்டறிந்து அதில் 33 புள்ளிகளைக் குறிக்கிறது.',
        },
        {
          name: 'சைகை',
          text: 'புள்ளிகள் நகரும் விதம் ஓர் அசைவாகப் புரிந்துகொள்ளப்படுகிறது: உயர்த்திய கை.',
        },
        { name: 'விளையாட்டு', text: 'அந்த அசைவு காட்சியை இயக்குகிறது: ஒரு பதிலைத் தேர்ந்தெடுக்கிறது.' },
      ],
      picture: 'படம் இங்கேயே முடிகிறது',
      points: 'இதற்குப் பின் புள்ளிகளும் எண்களும் மட்டுமே',
    },
    privacy: {
      text: 'படம் எடுக்கும் சாதனத்திலேயே கணிக்கப்பட்டு, உடனே கைவிடப்படுகிறது. சேமிக்கப்படுவதில்லை, அனுப்பப்படுவதுமில்லை. Skybound பார்ட்டி முறையும் Dance Twin Studio-வும் சாதனத்திலேயே படங்களை வைத்திருக்கக்கூடும்; எப்போது, எப்படி என்பதைத் தனிப் பக்கம் விளக்குகிறது.',
      go: 'கேமரா தனியுரிமை பற்றி விரிவாக',
    },
    body: {
      title: 'மென்பொருள் எவற்றை அறிகிறது',
      tracking: 'உடல் கண்காணிப்பு',
      groups: [
        {
          name: 'தலை',
          text: 'எங்கே உள்ளது, எந்தப் பக்கம் திரும்புகிறது. முகபாவனையோ அடையாளமோ இல்லை.',
        },
        {
          name: 'கைகள்',
          text: 'தோள் முதல் மணிக்கட்டு வரை, கையின் திசையும். தனித்தனி விரல்கள் இல்லை.',
        },
        { name: 'இடுப்பு, கால்கள், பாதங்கள்', text: 'விளையாடுபவர் எங்கே, எப்படி நிற்கிறார்.' },
      ],
      measure:
        'சுற்றுக்கு முன் அல்லது அதன் தொடக்கத்தில், விளையாடுபவர் நிற்கும் இடம், உயரம், உடல் அளவுகள் அளக்கப்படுகின்றன. குழந்தையிடமும் உயரமான பெரியவரிடமும் ஒரே அசைவே கேட்கப்படுகிறது; ஒரே தூரம் அல்ல.',
      gestures: 'சைகைகளை அறிதல்',
      list: [
        { name: 'உயர்த்திய கை', text: 'சுற்றைத் தொடங்கும், அல்லது பதிலை உறுதி செய்யும்' },
        { name: 'அடி', text: 'தடத்தை, பலகையை, அல்லது களத்தில் நிற்கும் இடத்தை மாற்றும்' },
        { name: 'குதிப்பு', text: 'இடுப்பும் தோள்களும் சேர்ந்து உயரும்போது கணக்கில் வரும்' },
        { name: 'குனிதல்', text: 'கதவுக்கு அடியில் செல்லும், அல்லது தாழ்வான பந்தை எடுக்கும்' },
        { name: 'வீச்சு', text: 'இரு கைகளும் சேர்ந்து: திசை, கணம், வேகம்' },
      ],
    },
    camera: {
      title: 'உண்மையான அறைகளுக்காக வடிவமைக்கப்பட்டது',
      lead: 'சூழ்நிலையை மென்பொருள் கவனித்து, செய்ய வேண்டியதை விளையாடுபவரிடமோ ஆபரேட்டரிடமோ ஒரே வாக்கியத்தில் சொல்கிறது.',
      rows: [
        ['விளையாடுபவர் விலகினால்', 'அவர் திரும்பும் வரை சுற்று காத்திருக்கும்'],
        ['யாராவது குறுக்கே நடந்தால்', 'தொடங்கியவரையே பின்தொடர மென்பொருள் முயலும்'],
        ['வெளிச்சம் குறைந்தால்', 'கேமரா சீரான வேகத்தில் இயங்கும்; வெளிச்சம் தேவை என்று திரை சொல்லும்'],
        ['ஃபோன் சூடானால்', 'சீரான, குறைந்த வேகத்தில் தொடரும்'],
        ['இணைப்பு துண்டித்தால்', 'ஃபோன் தன் டிவியைத் தேடித் தானே மீண்டும் இணையும்'],
        ['சாதனம் மெதுவாக இருந்தால்', 'காட்சி எளிமையாகும்; விளையாடுபவரைப் பின்தொடர்வதற்கே முன்னுரிமை'],
      ],
    },
    devices: {
      title: 'இரண்டு அமைப்புகள்; நடுவில் சர்வர் இல்லை',
      of: [
        {
          id: 'tv',
          name: 'டிவியும் ஃபோனும்',
          text: 'ஃபோன் உடல் புள்ளிகளைக் கண்டறிந்து உள்ளூர் Wi-Fi வழியே அனுப்பும். Android TV சைகைகளைப் புரிந்து காட்சியை வரையும். டிவியில் தோன்றும் குறியீடு இரண்டையும் இணைக்கும்.',
        },
        {
          id: 'computer',
          name: 'கணினியும் வெப்கேமும்',
          text: 'எல்லா வேலையையும் ஒரே கணினி தன் உலாவியில் செய்து, ஒரு மானிட்டரில், டிவியில் அல்லது அந்த இடத்திற்குத் திட்டமிட்ட புரொஜெக்டரில் காட்டும். கேட்டுக்கொண்டால் நாங்களே அமைத்துத் தருகிறோம்.',
        },
      ],
      note: 'Android ஃபோனோ டேப்லெட்டோ தன் சொந்தக் கேமராவுடனும் திரையுடனும் தனியாகவும் இயங்கும்.',
    },
    picture: {
      title: 'அங்கேயே வரையப்படும் 3D உலகங்கள்',
      text: 'அரங்கம், பள்ளத்தாக்கு, கூடம், மேடை எல்லாம் நிகழ்நேர 3D காட்சிகள். வெளிச்சத்திலும் நிழலிலும் பெரும்பகுதி முன்கூட்டியே கணக்கிடப்படுகிறது; காட்சியின் தரம் சாதனத்திற்கு ஏற்ப மாறும். எதுவும் இணையத்திலிருந்து ஒளிபரப்பப்படுவதில்லை.',
      alt: 'மென்பொருள் வரைந்த காட்டுப் பள்ளத்தாக்கும் மரப்பாலமும்',
    },
    engine: {
      title: '{brand} இயங்குதளம்',
      lead: 'ஒவ்வொரு விளையாட்டும் தன் உலகத்தையும் விதிகளையும் கொண்டு வருகிறது. கீழே உள்ளவை பொதுவானவை; ஒரு மேம்பாடு எல்லாவற்றுக்கும் பயன்படும், புதிய விளையாட்டுக்குப் புதிய நிறுவல் தேவையில்லை.',
      own: 'ஒவ்வொரு விளையாட்டின் உலகமும் விதிகளும்',
      layers: [
        'கண்காட்சி முறை',
        'சுற்றுகள்: தொடக்கம், இடைநிறுத்தம், முடிவு, அடுத்தவர்',
        '3D காட்சி, இசை, குரல்',
        'சைகைகளை அறிதல்',
        'உடல் கண்காணிப்பு',
        'கேமராவும் சாதனங்களை இணைத்தலும்',
      ],
    },
    built: [
      {
        id: 'education',
        name: 'கல்விக்கான இயங்குதளம்',
        text: 'கேள்விகள், படங்கள், குறிப்புகள் ஆகியவை உள்ளடக்கம்; மென்பொருளிலிருந்து தனியானவை. மூன்று விடைகளை அறையில் அமைத்து, முடிவுக்காகக் காத்திருந்து, தவறினால் உதவுகிறது. தமிழிலும் ஆங்கிலத்திலும் 217 கேள்விகள் உள்ளன. ஆசிரியர்கள் ஐந்து கேள்விகள் கொண்ட சுற்றுகளை இந்த இணையதளத்தில் எழுதலாம். மாணவர் பதிவுகள் வைக்கப்படுவதில்லை.',
        go: 'Brain Jump பார்க்க',
      },
      {
        id: 'exhibition',
        name: 'கண்காட்சி முறை',
        text: 'விளையாட்டுகளையும், ஒவ்வொரு குழுவுக்கும் இரண்டு முதல் பத்து நிமிட நேரத்தையும் ஆபரேட்டர் ஒருமுறை அமைத்தால் போதும். பிறகு நிறுவல் தானே அழைத்து, இயங்கிக் காட்டி, விளையாட வைத்து, அடுத்த விளையாட்டுக்கு மாறும்; நிகழ்ச்சியின் பெயர், சின்னம், அன்றைய சிறந்த புள்ளிகள், சுற்றுகளின் எண்ணிக்கையுடன். ஆடுகளத்தைக் கவனிக்க ஒருவர் தேவை.',
        go: 'நிகழ்ச்சிகளுக்கான தீர்வுகள்',
      },
      {
        id: 'twin',
        name: 'Dance Twin',
        text: 'முற்றிலும் வேறுபட்ட அளவுகள் கொண்ட அனிமேஷன் கதாபாத்திரத்தின் மூட்டுகளை ஆடுபவரின் புள்ளிகள் இயக்குகின்றன. ஆடுபவரின் கைகால்கள் காட்டும் திசையையே அதன் கைகால்களும் காட்டும்; பாதங்கள் மேடையில் நிற்கும்; கைகள் உடலை ஊடுருவாது. முகம் தானாக அசையும். கதாபாத்திரம் மேடையிலிருந்து தனியானது; வேறு பயன்பாடுகளையும் உருவாக்கலாம்.',
        go: 'உங்கள் கேமராவுடன் முயன்று பார்க்க',
      },
    ],
    state: {
      title: 'இன்று இந்தத் தொழில்நுட்பம் எந்த நிலையில் உள்ளது',
      parts: [
        {
          name: 'இப்போது கிடைப்பவை',
          points: [
            counted('{games} விளையாட்டுகளும் கண்காட்சி முறையும், முன்னோட்டப் பதிப்பாக', 'ta'),
            'டிவி, ஃபோன், டேப்லெட்டுக்கான Android செயலி: Android 8 அல்லது புதியது, ARM சாதனங்கள்',
            'செயலியை நிறுவிய பின் இணையம் இல்லாமல் விளையாட்டு',
            'ஃபோனைக் கேமராவாகக் கொண்ட டிவி, உண்மையான சாதனங்களில் முயன்று பார்த்தது',
          ],
        },
        {
          name: 'முன்மொழிவுகள், ஒவ்வோர் இடத்திற்கும் உறுதி செய்யப்படும்',
          points: [
            'புரொஜெக்டர்: இருளாக்கக்கூடிய மண்டபங்களுக்கு',
            'LED சுவர்: பெரிய, வெளிச்சமான இடங்களுக்கு',
            'பிற கேமராக்கள்: ஃபோன் பொருந்தாத இடங்களுக்கு',
          ],
        },
        {
          name: 'திட்டத்தில் உள்ளவை',
          points: [
            'ஒரே நேரத்தில் ஒருவருக்கு மேற்பட்டோர் விளையாடுதல்',
            'கணக்குகள், உரிமங்கள், சாதனங்களைச் செயல்படுத்துதல், இணையவழிக் கட்டணம்',
            'தொலைநிலை நிர்வாகம், பகுப்பாய்வு, விநியோகஸ்தர்களுக்கான தளம்',
          ],
        },
        {
          name: 'ஒரே கேமராவால் செய்ய முடியாதவை',
          points: [
            'ஆழத்தைத் துல்லியமாக அளத்தல்: கேமராவை நோக்கி நேராக நீட்டிய கை குறைவாகவே அறியப்படும்',
            'முன்னால் நிற்பவருக்குப் பின் உள்ள விளையாடுபவரைப் பார்த்தல்',
            'இருட்டிலோ பிரகாசமான சன்னலுக்கு எதிராகவோ இயங்குதல்',
            'தாமதத்தை முழுவதும் நீக்குதல்: கேமரா, நெட்வொர்க், டிவி ஒவ்வொன்றும் சிறிது சேர்க்கும்',
          ],
        },
      ],
    },
    end: {
      title: 'உண்மையான உபகரணங்களில் தொழில்நுட்பத்தைப் பாருங்கள்',
      lead: 'முதலீட்டாளர்கள், AV நிறுவனங்கள், தொழில்நுட்பக் கூட்டாளர்கள் உண்மையான சாதனங்களில் மென்பொருளைப் பார்க்கலாம்.',
    },
  },
};
