/**
 * Paint Your World: a page of its own, because it is still in testing and stands beside the six
 * experiences, not among them. Figures and settings are those of the software
 * (apps/web/src/games/paint-your-world): check there before changing one.
 */
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';

/** The film and picture names in media/, in the order of the page. */
export const paintFilms = [
  'paint-free',
  'paint-living',
  'paint-galaxy',
  'paint-symmetry',
  'paint-celebration',
] as const;
export const paintPlaces = [
  'malls',
  'events',
  'schools',
  'corporate',
  'home',
] as const satisfies readonly SolutionId[];

type Row = readonly [string, string];
interface Mode {
  readonly name: string;
  readonly text: string;
  readonly alt: string;
}
interface PaintText {
  readonly name: string;
  readonly line: string;
  readonly alt: string;
  readonly status: { readonly name: string; readonly text: string };
  readonly ask: string;
  readonly simulated: string;
  readonly facts: readonly Row[];
  readonly idea: { readonly title: string; readonly text: string };
  readonly modes: { readonly title: string; readonly lead: string; readonly all: readonly Mode[] };
  readonly scenes: { readonly name: string; readonly alts: readonly string[] };
  readonly turn: { readonly title: string; readonly alt: string; readonly steps: readonly Row[] };
  readonly place: { readonly title: string; readonly lead: string; readonly rows: readonly Row[] };
  readonly everyone: {
    readonly title: string;
    readonly lead: string;
    readonly rows: readonly Row[];
  };
  readonly event: {
    readonly title: string;
    readonly text: string;
    readonly alt: string;
    readonly points: readonly string[];
    readonly show: Row;
  };
  readonly uses: {
    readonly title: string;
    readonly lead: string;
    /** In the order of `paintPlaces`, then the places without an industry page. */
    readonly texts: readonly string[];
    readonly more: readonly Row[];
  };
  readonly end: { readonly title: string; readonly lead: string; readonly message: string };
  readonly overview: { readonly kind: string; readonly text: string; readonly go: string };
}

export const paint: Local<PaintText> = {
  en: {
    name: 'Paint Your World',
    line: 'Stand in front of a screen, lift your hands, and paint with light.',
    alt: 'Two hands paint a glowing heart, a garden, a galaxy and a mandala on a large screen',
    status: {
      name: 'In testing, not yet released',
      text: 'It runs today as a test version. We are happy to show it; it cannot be ordered yet.',
    },
    ask: 'Request a demo',
    simulated: 'Real gameplay, recorded with a simulated player.',
    facts: [
      ['What it is', 'An art experience, without score or clock'],
      ['Creative modes', 'Five'],
      ['Brushes', 'Fifteen'],
      ['Languages', 'English and Tamil'],
    ],
    idea: {
      title: 'No controller, no paint, no wrong stroke',
      text: 'An ordinary camera follows both wrists, and each hand becomes a brush. Lines of neon, gold, water, flowers or butterflies stay on the screen where the hand has been. Whoever has never held a brush has a picture after a minute, and the people behind them see it grow.',
    },
    modes: {
      title: 'Five ways to paint',
      lead: 'Each film shows the mode as it is played. The small lights are the hands.',
      all: [
        {
          name: 'Free Paint',
          text: 'An empty night sky and every brush. Both hands paint at once, each in its own colours if you like.',
          alt: 'Two hands draw the halves of a neon heart, then waves of gold and swarms of butterflies',
        },
        {
          name: 'Living Art',
          text: 'What is painted grows. A hand going up raises a tree, a wave of the hand plants flowers, and butterflies come to an open hand. Six places, from a garden to the sea floor.',
          alt: 'Trees rise and flowers open in an evening garden where the hands have passed',
        },
        {
          name: 'Galaxy Creator',
          text: 'A sweep leaves a nebula, a resting hand lights a star, and a circle becomes a planet. A quick throw sends a comet.',
          alt: 'Purple and blue nebulas, a ringed planet and a bright star painted by hand',
        },
        {
          name: 'Magic Symmetry',
          text: 'One movement is repeated around the centre and closes into a mandala, a kolam or a rangoli.',
          alt: 'A golden mandala with neon petals and a ring of flowers',
        },
        {
          name: 'Celebration Art',
          text: 'Guests paint around the name of the occasion. Circles let lanterns or balloons fly, and hands that open wide throw confetti.',
          alt: 'Marigold garlands, oil lamps and lanterns around strokes of light',
        },
      ],
    },
    scenes: {
      name: 'Living Art at the pond, on the sea floor and in the rain. Pictures from the software.',
      alts: [
        'Water lilies and koi on a moonlit pond with lanterns',
        'Corals, anemones and small fish in blue light',
        'Palms and flowers in the rain with a rainbow',
      ],
    },
    turn: {
      title: 'From the first step to the finished picture',
      alt: 'The canvas with a line of neon and the menus for brush, colour, width, effects, scene and symmetry',
      steps: [
        [
          'Lift your hands',
          'The camera finds the player and two lights appear on the canvas. Nobody has to put anything on.',
        ],
        [
          'Paint',
          'Colours, brushes, width and backgrounds are chosen by resting a hand on them. Undo takes a line back.',
        ],
        [
          'Keep it',
          'The picture is saved as an image on the device, or as a short film of how it was painted, where the device can do that.',
        ],
      ],
    },
    place: {
      title: 'What it needs',
      lead: 'The same equipment as our other experiences. It has been tested on computers; trials on more devices follow before release.',
      rows: [
        [
          'Camera',
          'The camera of an Android phone, a tablet or a laptop, or a webcam. No depth sensor and nothing to wear.',
        ],
        ['Screen', 'A television, a tablet, a monitor or a projector.'],
        ['Player', 'One at a time, standing or sitting 1.5 to 3 metres from the camera.'],
        [
          'Light',
          'Even light from the front. A bright window behind the player makes the hands hard to see.',
        ],
        [
          'Pictures of people',
          'The camera picture is read on the device and is not stored. Only the painting can be saved.',
        ],
      ],
    },
    everyone: {
      title: 'For different bodies and different days',
      lead: 'Every choice is made in the settings and stays for the next player until it is changed.',
      rows: [
        [
          'Seated',
          'Painting from a chair or a wheelchair. The canvas fits itself to the reach of the arms.',
        ],
        ['One hand', 'Everything, menus included, works with a single hand.'],
        [
          'Reduced motion',
          'Calm backgrounds and no moving light, also when the device itself asks for it.',
        ],
        ['High contrast', 'Clearer words and buttons.'],
        ['Time to choose', 'How long a hand rests on a button before it counts can be set.'],
        ['Tamil', 'All screens in English or Tamil, changed at any moment.'],
      ],
    },
    event: {
      title: 'Your occasion on the canvas',
      text: 'For a wedding, a launch or a school day, Celebration Art carries the occasion instead of ours. The organiser sets it up once, on the device itself.',
      alt: 'The celebration canvas in wedding colours, with roses around the edge and golden strokes',
      points: [
        'Name of the event and a line of welcome',
        'Names of guests, one by one or together',
        'Your logo, two colours and a background picture',
        'Your own music from the device',
        'Seven looks, from birthday to festival',
      ],
      show: [
        'Exhibition mode',
        'In a hall it runs by itself. The canvas paints while nobody is there, a visitor steps in and begins, each session ends after the time you set, and the next one starts on a clean canvas. Visitors never see what others have made.',
      ],
    },
    uses: {
      title: 'Where it can stand',
      lead: 'We propose it for places where people wait, walk past or celebrate. First installations will be planned one by one.',
      texts: [
        'A picture that grows in front of the shop windows makes people stop, and nobody has to win.',
        'At weddings, launches and festivals guests of every age paint around the name of the day.',
        'Art lessons and annual days: symmetry, colour and kolam patterns with the whole arm.',
        'A quiet attraction for team days and reception areas, in the colours of the company.',
        'A calm evening in front of the family television.',
      ],
      more: [
        [
          'Reception areas and wellness corners',
          'A few slow minutes for guests who wait. It is recreation, not a treatment, and we make no health claims.',
        ],
      ],
    },
    end: {
      title: 'See it with your own hands',
      lead: 'Tell us where you would like to use it. We show the test version on a call or on a large screen, and say openly what is finished and what is not.',
      message: 'I would like a demo of Paint Your World.',
    },
    overview: {
      kind: 'In testing',
      text: 'The next experience is not a game. Hands paint light, gardens and galaxies in the air, without score or clock. It is a test version and not yet released.',
      go: 'See Paint Your World',
    },
  },
  ta: {
    name: 'Paint Your World',
    line: 'திரையின் முன் நின்று கைகளை உயர்த்துங்கள். ஒளியால் ஓவியம் வரையுங்கள்.',
    alt: 'இரண்டு கைகள் பெரிய திரையில் ஒளிரும் இதயம், தோட்டம், விண்மீன் மண்டலம், மண்டலக் கோலம் ஆகியவற்றை வரைகின்றன',
    status: {
      name: 'சோதனையில் உள்ளது, இன்னும் வெளியிடப்படவில்லை',
      text: 'இன்று இது சோதனைப் பதிப்பாக இயங்குகிறது. உங்களுக்குக் காட்டத் தயாராக உள்ளோம்; ஆர்டர் செய்ய இன்னும் இயலாது.',
    },
    ask: 'டெமோ கேளுங்கள்',
    simulated: 'உண்மையான மென்பொருள் காட்சி; உருவகப்படுத்தப்பட்ட பயனருடன் பதிவு செய்யப்பட்டது.',
    facts: [
      ['இது என்ன', 'மதிப்பெண்ணும் நேரக் கணக்கும் இல்லாத கலை அனுபவம்'],
      ['வரையும் முறைகள்', 'ஐந்து'],
      ['தூரிகைகள்', 'பதினைந்து'],
      ['மொழிகள்', 'தமிழ், ஆங்கிலம்'],
    ],
    idea: {
      title: 'கன்ட்ரோலர் இல்லை, சாயம் இல்லை, தவறான கோடும் இல்லை',
      text: 'சாதாரண கேமரா இரண்டு மணிக்கட்டுகளையும் பின்தொடர்கிறது; ஒவ்வொரு கையும் ஒரு தூரிகை ஆகிறது. கை சென்ற வழியில் நியான், தங்கம், நீர், பூக்கள், பட்டாம்பூச்சிகள் திரையில் நிற்கின்றன. தூரிகையே பிடிக்காதவரும் ஒரு நிமிடத்தில் ஓர் ஓவியத்தை உருவாக்கலாம்; பின்னால் நிற்பவர்கள் அது வளர்வதைப் பார்க்கிறார்கள்.',
    },
    modes: {
      title: 'வரைய ஐந்து வழிகள்',
      lead: 'ஒவ்வொரு முறையும் எப்படி இயங்குகிறது என்பதை வீடியோ காட்டுகிறது. சிறிய ஒளிப் புள்ளிகளே கைகள்.',
      all: [
        {
          name: 'சுதந்திர ஓவியம்',
          text: 'வெறும் இரவு வானமும் எல்லாத் தூரிகைகளும். இரண்டு கைகளும் ஒரே நேரத்தில், விரும்பினால் தனித்தனி வண்ணங்களில் வரையலாம்.',
          alt: 'இரண்டு கைகள் நியான் இதயத்தின் இரு பாதிகளையும், பின்பு தங்க அலைகளையும் பட்டாம்பூச்சிகளையும் வரைகின்றன',
        },
        {
          name: 'உயிருள்ள ஓவியம்',
          text: 'வரைவது வளர்கிறது. மேலே செல்லும் கை ஒரு மரத்தை எழுப்பும், கையை அசைத்தால் பூக்கள் முளைக்கும், விரித்த கையைத் தேடி பட்டாம்பூச்சிகள் வரும். தோட்டம் முதல் கடலடி வரை ஆறு இடங்கள்.',
          alt: 'மாலை நேரத் தோட்டத்தில் கைகள் சென்ற வழியில் மரங்களும் பூக்களும் வளர்கின்றன',
        },
        {
          name: 'பிரபஞ்சப் படைப்பாளி',
          text: 'கையை வீசினால் விண்முகில், கை நின்றால் நட்சத்திரம், வட்டம் வரைந்தால் கோள். வேகமாக எறிந்தால் வால்மீன் பறக்கும்.',
          alt: 'கையால் வரைந்த ஊதா, நீல விண்முகில்களும் வளையம் உள்ள கோளும் ஒளிரும் நட்சத்திரமும்',
        },
        {
          name: 'மாயக் கோலம்',
          text: 'ஒரே அசைவு மையத்தைச் சுற்றித் திரும்பத் திரும்ப வந்து மண்டலமாகவும், கோலமாகவும், ரங்கோலியாகவும் நிறைவடைகிறது.',
          alt: 'நியான் இதழ்களும் பூ வளையமும் கொண்ட தங்க மண்டலக் கோலம்',
        },
        {
          name: 'கொண்டாட்டக் கலை',
          text: 'விழாவின் பெயரைச் சுற்றி விருந்தினர்கள் வரைகிறார்கள். வட்டம் வரைந்தால் விளக்குகளோ பலூன்களோ பறக்கும்; கைகளை அகல விரித்தால் வண்ணத் தூள்கள் சிதறும்.',
          alt: 'சாமந்தி மாலைகளும் அகல் விளக்குகளும் சூழ ஒளிக் கோடுகள்',
        },
      ],
    },
    scenes: {
      name: 'உயிருள்ள ஓவியம்: குளம், கடலடி, மழை. மென்பொருளில் எடுத்த படங்கள்.',
      alts: [
        'நிலவொளிக் குளத்தில் அல்லிப் பூக்களும் மீன்களும் விளக்குகளும்',
        'நீல ஒளியில் பவளங்களும் சிறு மீன்களும்',
        'மழையில் பனை மரங்களும் பூக்களும் வானவில்லும்',
      ],
    },
    turn: {
      alt: 'நியான் கோடும் தூரிகை, வண்ணம், அகலம், விளைவுகள், காட்சி, சமச்சீர் மெனுக்களும் உள்ள திரை',
      title: 'முதல் அடி முதல் முடிந்த ஓவியம் வரை',
      steps: [
        [
          'கைகளை உயர்த்துங்கள்',
          'கேமரா உங்களைக் கண்டறிந்ததும் திரையில் இரண்டு ஒளிப் புள்ளிகள் தோன்றும். எதையும் அணிய வேண்டாம்.',
        ],
        [
          'வரையுங்கள்',
          'வண்ணம், தூரிகை, அகலம், பின்னணி ஆகியவற்றின் மீது கையைச் சற்று நிறுத்தினால் அது தேர்வாகும். தவறினால் கடைசிக் கோட்டைத் திரும்பப் பெறலாம்.',
        ],
        [
          'சேமியுங்கள்',
          'ஓவியம் சாதனத்திலேயே படமாகச் சேமிக்கப்படும். சாதனம் அனுமதித்தால், அது வரையப்பட்ட விதம் சிறு வீடியோவாகவும் கிடைக்கும்.',
        ],
      ],
    },
    place: {
      title: 'என்ன தேவை',
      lead: 'எங்கள் மற்ற அனுபவங்களுக்கான அதே சாதனங்கள் போதும். இதுவரை கணினிகளில் சோதிக்கப்பட்டுள்ளது; வெளியீட்டுக்கு முன் மேலும் பல சாதனங்களில் சோதிப்போம்.',
      rows: [
        [
          'கேமரா',
          'ஆண்ட்ராய்டு போன், டேப்லெட் அல்லது மடிக்கணினியின் கேமரா, அல்லது வெப்கேம். ஆழ உணரி தேவையில்லை; எதையும் அணியத் தேவையில்லை.',
        ],
        ['திரை', 'டிவி, டேப்லெட், மானிட்டர் அல்லது புரொஜெக்டர்.'],
        ['பயனர்', 'ஒரு நேரத்தில் ஒருவர்; கேமராவிலிருந்து 1.5 முதல் 3 மீட்டர் தூரத்தில் நின்றோ அமர்ந்தோ வரையலாம்.'],
        [
          'வெளிச்சம்',
          'முன்பக்கத்திலிருந்து சீரான வெளிச்சம். பின்னால் பிரகாசமான ஜன்னல் இருந்தால் கைகள் தெளிவாகத் தெரியாது.',
        ],
        [
          'பயனரின் படம்',
          'கேமரா காட்சி சாதனத்திலேயே படிக்கப்படுகிறது; சேமிக்கப்படுவதில்லை. ஓவியத்தை மட்டுமே சேமிக்க முடியும்.',
        ],
      ],
    },
    everyone: {
      title: 'எல்லோருக்கும் ஏற்ற அமைப்புகள்',
      lead: 'அமைப்புகளில் ஒருமுறை தேர்ந்தெடுத்தால், மாற்றும் வரை அடுத்தவருக்கும் அப்படியே இருக்கும்.',
      rows: [
        [
          'அமர்ந்து வரைதல்',
          'நாற்காலியிலோ சக்கர நாற்காலியிலோ அமர்ந்து வரையலாம். கைகள் எட்டும் அளவுக்கு ஏற்ப ஓவியப் பரப்பு அமையும்.',
        ],
        ['ஒரு கை', 'மெனு உட்பட எல்லாமே ஒரே கையால் இயங்கும்.'],
        [
          'குறைந்த அசைவு',
          'அமைதியான பின்னணி, நகராத ஒளி. சாதனத்தில் இந்த அமைப்பு இருந்தால் தானாகவே பின்பற்றும்.',
        ],
        ['அதிக வேறுபாடு', 'எழுத்துகளும் பொத்தான்களும் இன்னும் தெளிவாகத் தெரியும்.'],
        ['தேர்ந்தெடுக்கும் நேரம்', 'பொத்தானின் மீது கை எவ்வளவு நேரம் நிற்க வேண்டும் என்பதை மாற்றலாம்.'],
        ['தமிழ்', 'எல்லாத் திரைகளும் தமிழிலும் ஆங்கிலத்திலும்; எப்போது வேண்டுமானாலும் மாற்றலாம்.'],
      ],
    },
    event: {
      title: 'உங்கள் விழா, உங்கள் பெயரில்',
      text: 'திருமணம், அறிமுக விழா, பள்ளி விழா எதுவாக இருந்தாலும், கொண்டாட்டக் கலை உங்கள் நிகழ்வின் பெயரைத் தாங்கி நிற்கும். ஏற்பாட்டாளர் சாதனத்திலேயே ஒருமுறை அமைத்தால் போதும்.',
      alt: 'ஓரங்களில் ரோஜாக்களும் தங்கக் கோடுகளும் கொண்ட திருமண வண்ண ஓவியப் பரப்பு',
      points: [
        'நிகழ்வின் பெயரும் வரவேற்பு வரியும்',
        'விருந்தினர் பெயர்கள், ஒவ்வொன்றாகவோ ஒன்றாகவோ',
        'உங்கள் லோகோ, இரண்டு வண்ணங்கள், பின்னணிப் படம்',
        'சாதனத்தில் உள்ள உங்கள் சொந்த இசை',
        'பிறந்தநாள் முதல் திருவிழா வரை ஏழு தோற்றங்கள்',
      ],
      show: [
        'கண்காட்சி முறை',
        'அரங்குகளில் இது தானாகவே இயங்கும். யாரும் இல்லாதபோது திரை தானே வரையும்; ஒருவர் முன்னே வந்ததும் அவர் தொடங்கலாம்; நீங்கள் அமைத்த நேரம் முடிந்ததும் அடுத்தவருக்குப் புதிய திரை கிடைக்கும். ஒருவர் வரைந்ததை மற்றவர் பார்ப்பதில்லை.',
      ],
    },
    uses: {
      title: 'எங்கெல்லாம் பொருந்தும்',
      lead: 'மக்கள் காத்திருக்கும், கடந்து செல்லும், கொண்டாடும் இடங்களுக்கு இதைப் பரிந்துரைக்கிறோம். முதல் நிறுவல்கள் ஒவ்வொன்றாகத் திட்டமிடப்படும்.',
      texts: [
        'கடைகளின் முன் வளரும் ஓர் ஓவியம் மக்களை நிற்க வைக்கும்; யாரும் வெல்ல வேண்டிய அவசியம் இல்லை.',
        'திருமணம், அறிமுக விழா, திருவிழாக்களில் எல்லா வயது விருந்தினர்களும் அந்த நாளின் பெயரைச் சுற்றி வரையலாம்.',
        'ஓவிய வகுப்புக்கும் ஆண்டு விழாவுக்கும்: சமச்சீர், வண்ணம், கோலம் ஆகியவற்றை முழுக் கையாலும் பழகலாம்.',
        'குழு நாட்களுக்கும் வரவேற்பறைக்கும், நிறுவனத்தின் வண்ணங்களில் ஓர் அமைதியான ஈர்ப்பு.',
        'வீட்டுத் தொலைக்காட்சியின் முன் குடும்பத்துடன் ஓர் அமைதியான மாலை.',
      ],
      more: [
        [
          'வரவேற்பறைகளும் ஓய்விடங்களும்',
          'காத்திருக்கும் விருந்தினர்களுக்குச் சில நிதானமான நிமிடங்கள். இது பொழுதுபோக்கு மட்டுமே, சிகிச்சை அல்ல; உடல்நலப் பலன்கள் எதையும் நாங்கள் கூறுவதில்லை.',
        ],
      ],
    },
    end: {
      title: 'உங்கள் கைகளாலேயே பாருங்கள்',
      lead: 'எங்கே பயன்படுத்த விரும்புகிறீர்கள் என்று சொல்லுங்கள். வீடியோ அழைப்பிலோ பெரிய திரையிலோ சோதனைப் பதிப்பைக் காட்டுவோம்; எது முடிந்தது, எது முடியவில்லை என்பதையும் வெளிப்படையாகச் சொல்வோம்.',
      message: 'Paint Your World டெமோ வேண்டும்.',
    },
    overview: {
      kind: 'சோதனையில்',
      text: 'அடுத்த அனுபவம் ஒரு விளையாட்டு அல்ல. மதிப்பெண்ணோ நேரக் கணக்கோ இல்லாமல், கைகளால் காற்றில் ஒளியையும் தோட்டங்களையும் விண்மீன்களையும் வரையலாம். இது சோதனைப் பதிப்பு; இன்னும் வெளியிடப்படவில்லை.',
      go: 'Paint Your World பாருங்கள்',
    },
  },
};
