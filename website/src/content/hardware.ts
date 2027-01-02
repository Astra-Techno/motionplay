import type { Local } from '../i18n';
import type { PageLink } from './solution';

export const configIds = ['station', 'arena', 'mega'] as const;
export type ConfigId = (typeof configIds)[number];

/**
 * Example floor plans in metres, seen from above, the screen at the top. The outer measures are
 * those of content/home.ts; the camera is always about 2.5 m from the player.
 */
export interface Plan {
  readonly wide: number;
  readonly deep: number;
  readonly screen: number;
  /** Distance of each from the screen. */
  readonly camera: number;
  readonly player: number;
  readonly projector?: number;
  /** The free floor: left, top, width, depth. */
  readonly floor: readonly [number, number, number, number];
}
export const plans: Readonly<Record<ConfigId, Plan>> = {
  station: { wide: 3, deep: 3, screen: 1.45, camera: 0.15, player: 2.35, floor: [0, 0, 3, 3] },
  arena: {
    wide: 5,
    deep: 6,
    screen: 3.3,
    camera: 0.35,
    player: 2.85,
    projector: 1.2,
    floor: [0.8, 1.45, 3.4, 2.75],
  },
  mega: { wide: 6, deep: 8, screen: 4.4, camera: 0.6, player: 3.1, floor: [0.8, 1.6, 4.4, 3.4] },
};

export const partKeys = ['camera', 'processing', 'sound', 'light', 'transport', 'suited'] as const;
type PartKey = (typeof partKeys)[number];

interface HardwareText {
  readonly hero: {
    title: string;
    lead: string;
    go: string;
    scale: string;
    /** This page is for venues: where a family goes on. */
    home: string;
    homeGo: string;
  };
  readonly inside: { title: string; lead: string };
  readonly plan: {
    readonly title: string;
    readonly metre: string;
    readonly screen: string;
    readonly camera: string;
    readonly player: string;
    readonly floor: string;
    readonly line: string;
    readonly projector: string;
    /** For a plan without numbers, away from this page. */
    readonly plain: string;
  };
  /** Space, display, power and setup are named in content/home.ts and in the settings. */
  readonly rows: Readonly<Record<PartKey | 'installs', string>>;
  /** `installs` goes on from the setup of content/home.ts. */
  readonly of: Readonly<Record<ConfigId, Record<PartKey | 'title' | 'installs', string>>>;
  readonly note: string;
  readonly tested: { title: string; list: readonly (readonly [string, string])[] };
  readonly check: {
    title: string;
    lead: string;
    print: string;
    groups: readonly { name: string; items: readonly string[] }[];
  };
  readonly related: readonly PageLink[];
  readonly form: { title: string; lead: string };
}

export const hardware: Local<HardwareText> = {
  en: {
    hero: {
      title: 'Three configurations, planned around your floor',
      lead: 'Screen, camera, processing device and free space: the same four parts in a classroom and in a mall, only larger. One person plays at a time in all three.',
      go: 'Ask for a quotation',
      scale: 'All three to the same scale. The blue line is the screen, the dot the player.',
      home: 'These are setups for venues. At home your own Android TV and phone are enough:',
      homeGo: 'Motion games for the family',
    },
    inside: {
      title: 'What stands where, and what is inside',
      lead: 'Example floor plans seen from above, and the parts that belong to them.',
    },
    plan: {
      title: 'Example floor plan, seen from above',
      metre: 'm',
      screen: 'Screen',
      camera: 'Camera, at chest height',
      player: 'Player, about 2.5\u00a0m from the camera',
      floor: 'Free floor for moving and jumping',
      line: 'Line for those watching. Only the player stands inside it',
      projector: 'Projector with a short throw, above the player’s head or close to the screen',
      plain: 'Seen from above: the thick line is the screen, the dot is the player.',
    },
    rows: {
      suited: 'Suited to',
      camera: 'Camera',
      processing: 'Processing',
      sound: 'Sound',
      light: 'Light',
      transport: 'Transport',
      installs: 'Set up by',
    },
    of: {
      station: {
        title: 'Fits in a corner',
        suited: 'Homes, classrooms, shops, cafés, small play areas',
        camera: 'An Android phone on a stand below or beside the TV',
        processing: 'An Android TV device or a TV with Android, version 8 or newer, ARM processor',
        sound: 'The speakers of the TV, a small extra one in a noisy place',
        light: 'Ordinary room light from the front, no bright window behind the player',
        transport: 'A 43-inch TV goes into many cars, larger ones need a van',
        installs: 'You, with our instructions',
      },
      arena: {
        title: 'A large picture that travels',
        suited: 'Weddings, school days, exhibitions, company events',
        camera: 'Phone or camera in front of the screen, below the picture',
        processing: 'An Android device or a computer with a browser',
        sound: 'Two active speakers or the sound system of the hall',
        light: 'Screen in the shade, a soft light on the player that does not reach it',
        transport: 'One van: folding screen, projector case, speakers, stands',
        installs: 'The first time together with us',
      },
      mega: {
        title: 'Seen from afar',
        suited: 'Malls, large venues, trade fairs, festivals',
        camera: 'A fixed camera with a wide view, where visitors do not walk through the picture',
        processing: 'A computer with a good graphics card, in a locked and ventilated case',
        sound: 'Directed speakers, set to the noise limits of the venue',
        light: 'Readable in a lit hall; the camera still needs even light on the player',
        transport: 'Modules, frame, weights, barriers and cables, planned with the LED supplier',
        installs: 'By an AV company and an electrician, with structural checks as the venue asks',
      },
    },
    note: 'Proposed configurations with approximate measures. Figures become firm once we know your site, from a visit or from your photos.',
    tested: {
      title: 'Verification status',
      list: [
        [
          'Tried by us on real devices',
          'A TV with the Android app and an Android phone as the camera, on one local network. Other TVs and phones can behave differently, so please try yours before you decide.',
        ],
        [
          'Designed for, still to be verified',
          'Projectors and the delay some of them add to the picture, LED walls and their computers, webcams and other cameras at large distances, public operation over many days in a row.',
        ],
      ],
    },
    check: {
      title: 'Before we come',
      lead: 'Tick what is already clear. We settle the rest together.',
      print: 'Print the list',
      groups: [
        {
          name: 'Space',
          items: [
            'Free floor measured, without pillars or steps, level and not slippery',
            'Ceiling high enough for a raised arm and a jump',
            'Way in measured: doors, stairs, lift',
          ],
        },
        {
          name: 'Light',
          items: [
            'Photos taken at the hour when it will be used, with windows and lamps',
            'Clear whether the light can be dimmed or moved',
          ],
        },
        {
          name: 'Power and network',
          items: ['Sockets and their circuit known', 'Local Wi-Fi available, or a router planned'],
        },
        {
          name: 'People and rules',
          items: [
            'A person named who will run it',
            'Permission of the venue, noise limits and opening hours clear',
          ],
        },
      ],
    },
    related: [
      ['/safety/', 'Safety guidelines', 'Distances, power, projection and crowds'],
      ['/technology/', 'How the camera reads movement', 'And what one camera cannot see'],
      ['/business/installation/', 'For AV companies', 'What the software asks of a site'],
      ['/business/calculator/', 'Revenue calculator', 'What a setup has to bring in'],
      ['/faq/#devices', 'Questions about devices', 'Projectors, TVs, phones, space'],
    ],
    form: {
      title: 'Ask for a quotation',
      lead: 'The price depends on the display, on what you already own and on the place. Tell us its size, how it is lit and what you plan to do there.',
    },
  },
  ta: {
    hero: {
      title: 'உங்கள் தளத்திற்கு ஏற்பத் திட்டமிடப்படும் மூன்று அமைப்புகள்',
      lead: 'திரை, கேமரா, கணிப்புச் சாதனம், காலி இடம்: வகுப்பறையிலும் வணிக வளாகத்திலும் இந்த நான்கும் ஒன்றே; அளவு மட்டுமே மாறும். மூன்றிலும் ஒரு நேரத்தில் ஒருவர் விளையாடலாம்.',
      go: 'விலைப்புள்ளி கேட்க',
      scale: 'மூன்றும் ஒரே அளவுகோலில். நீலக் கோடு திரை, புள்ளி விளையாடுபவர்.',
      home: 'இவை பொது இடங்களுக்கான அமைப்புகள். வீட்டில் உங்கள் சொந்த Android TV-யும் ஃபோனும் போதும்:',
      homeGo: 'குடும்பத்திற்கான அசைவு விளையாட்டுகள்',
    },
    inside: {
      title: 'எது எங்கே நிற்கும், உள்ளே என்ன இருக்கும்',
      lead: 'மேலிருந்து பார்த்த மாதிரித் தள வரைபடங்களும், அவற்றிற்கான பாகங்களும்.',
    },
    plan: {
      title: 'மாதிரித் தள வரைபடம், மேலிருந்து',
      metre: 'மீ',
      screen: 'திரை',
      camera: 'கேமரா, மார்பளவு உயரத்தில்',
      player: 'விளையாடுபவர், கேமராவிலிருந்து சுமார் 2.5\u00a0மீ',
      floor: 'நகரவும் குதிக்கவும் காலி இடம்',
      line: 'பார்ப்பவர்களுக்கான கோடு. அதற்கு உள்ளே விளையாடுபவர் மட்டுமே',
      projector: 'குறுகிய தொலைவுப் புரொஜெக்டர், தலைக்கு மேல் அல்லது திரைக்கு அருகில்',
      plain: 'மேலிருந்து: தடித்த கோடு திரை, புள்ளி விளையாடுபவர்.',
    },
    rows: {
      suited: 'ஏற்ற இடங்கள்',
      camera: 'கேமரா',
      processing: 'கணிப்புச் சாதனம்',
      sound: 'ஒலி',
      light: 'வெளிச்சம்',
      transport: 'எடுத்துச் செல்ல',
      installs: 'நிறுவுபவர்',
    },
    of: {
      station: {
        title: 'ஒரு மூலையில் அடங்கும்',
        suited: 'வீடுகள், வகுப்பறைகள், கடைகள், காபி கடைகள், சிறிய விளையாட்டு மையங்கள்',
        camera: 'டிவிக்குக் கீழே அல்லது அருகே தாங்கியில் ஓர் Android ஃபோன்',
        processing: 'Android TV சாதனம் அல்லது Android கொண்ட டிவி; பதிப்பு 8 அல்லது புதியது, ARM செயலி',
        sound: 'டிவியின் ஒலிபெருக்கிகள்; இரைச்சலான இடத்தில் ஒரு சிறிய கூடுதல் ஒலிபெருக்கி',
        light: 'முன்பக்கமிருந்து சாதாரண அறை வெளிச்சம்; விளையாடுபவரின் பின்னால் பிரகாசமான சன்னல் கூடாது',
        transport: '43 அங்குல டிவி பல கார்களில் அடங்கும்; பெரியவற்றுக்கு வேன் தேவை',
        installs: 'எங்கள் வழிகாட்டுதலுடன் நீங்களே',
      },
      arena: {
        title: 'எடுத்துச் செல்லும் பெரிய திரை',
        suited: 'திருமணங்கள், பள்ளி விழாக்கள், கண்காட்சிகள், நிறுவன நிகழ்ச்சிகள்',
        camera: 'திரையின் முன், படத்திற்குக் கீழே ஃபோன் அல்லது கேமரா',
        processing: 'Android சாதனம் அல்லது உலாவியுடன் ஒரு கணினி',
        sound: 'இரண்டு active ஒலிபெருக்கிகள் அல்லது மண்டபத்தின் ஒலி அமைப்பு',
        light: 'திரை நிழலில்; திரையில் படாத மென்மையான வெளிச்சம் விளையாடுபவர் மீது',
        transport: 'ஒரு வேன்: மடக்கும் திரை, புரொஜெக்டர் பெட்டி, ஒலிபெருக்கிகள், தாங்கிகள்',
        installs: 'முதல்முறை எங்களுடன் சேர்ந்து',
      },
      mega: {
        title: 'தூரத்திலிருந்தே தெரியும்',
        suited: 'வணிக வளாகங்கள், பெரிய அரங்குகள், வர்த்தகக் கண்காட்சிகள், திருவிழாக்கள்',
        camera: 'அகன்ற பார்வை கொண்ட நிலையான கேமரா; வருபவர்கள் அதன் பார்வையைக் கடக்காத இடத்தில்',
        processing: 'நல்ல graphics card கொண்ட கணினி; பூட்டிய, காற்றோட்டமுள்ள பெட்டியில்',
        sound: 'குறிப்பிட்ட திசையில் ஒலிக்கும் ஒலிபெருக்கிகள்; இடத்தின் ஒலி வரம்புக்குள்',
        light: 'வெளிச்சமான அரங்கிலும் தெளிவாகத் தெரியும்; கேமராவுக்கு விளையாடுபவர் மீது சீரான வெளிச்சம் தேவை',
        transport: 'LED பகுதிகள், சட்டகம், எடைகள், தடுப்புகள், கேபிள்கள்; LED நிறுவனத்துடன் திட்டமிடப்படும்',
        installs: 'AV நிறுவனமும் எலக்ட்ரீஷியனும், இடம் கேட்கும் கட்டமைப்புச் சோதனைகளுடன்',
      },
    },
    note: 'தோராயமான அளவுகளுடன் முன்மொழியப்படும் அமைப்புகள். நேரில் பார்த்தோ உங்கள் படங்களிலிருந்தோ இடத்தை அறிந்த பிறகே அளவுகள் உறுதியாகும்.',
    tested: {
      title: 'சரிபார்ப்பின் நிலை',
      list: [
        [
          'உண்மையான சாதனங்களில் முயன்று பார்த்தவை',
          'Android செயலியுடன் டிவி, கேமராவாக Android ஃபோன், இரண்டும் ஒரே உள்ளூர் நெட்வொர்க்கில். பிற டிவிகளும் ஃபோன்களும் வேறுவிதமாக இயங்கலாம்; முடிவு செய்யும் முன் உங்களுடையவற்றில் முயன்று பாருங்கள்.',
        ],
        [
          'வடிவமைக்கப்பட்டவை, இன்னும் உறுதி செய்ய வேண்டியவை',
          'புரொஜெக்டர்களும் சிலவற்றில் ஏற்படும் காட்சித் தாமதமும், LED சுவர்களும் அவற்றின் கணினிகளும், அதிகத் தொலைவில் வெப்கேம்களும் பிற கேமராக்களும், பொது இடத்தில் பல நாட்கள் தொடர்ந்து இயக்குதல்.',
        ],
      ],
    },
    check: {
      title: 'நாங்கள் வருவதற்கு முன்',
      lead: 'ஏற்கனவே தெளிவானவற்றைக் குறியிடுங்கள். மீதியைச் சேர்ந்து முடிவு செய்வோம்.',
      print: 'பட்டியலை அச்சிட',
      groups: [
        {
          name: 'இடம்',
          items: [
            'தூண்கள், படிகள் இல்லாத, சமமான, வழுக்காத காலி இடம் அளக்கப்பட்டது',
            'கை உயர்த்திக் குதிக்கக் கூரை உயரம் போதுமானது',
            'உள்ளே கொண்டு வரும் வழி அளக்கப்பட்டது: கதவு, படிக்கட்டு, மின்தூக்கி',
          ],
        },
        {
          name: 'வெளிச்சம்',
          items: [
            'பயன்படுத்தப் போகும் நேரத்தில், சன்னல்களும் விளக்குகளும் தெரியும்படி படங்கள் எடுக்கப்பட்டன',
            'வெளிச்சத்தைக் குறைக்கவோ மாற்றவோ முடியுமா என்பது தெரியும்',
          ],
        },
        {
          name: 'மின்சாரமும் நெட்வொர்க்கும்',
          items: [
            'மின் இணைப்புகளும் அவற்றின் சர்க்யூட்டும் தெரியும்',
            'உள்ளூர் Wi-Fi உள்ளது, அல்லது ரூட்டர் திட்டமிடப்பட்டுள்ளது',
          ],
        },
        {
          name: 'ஊழியர்களும் விதிகளும்',
          items: [
            'நடத்தப் போகும் ஒருவர் முடிவு செய்யப்பட்டார்',
            'இடத்தின் அனுமதி, ஒலி வரம்பு, நேரம் ஆகியவை தெளிவாக உள்ளன',
          ],
        },
      ],
    },
    related: [
      ['/safety/', 'பாதுகாப்பு வழிகாட்டுதல்கள்', 'இடைவெளி, மின்சாரம், புரொஜெக்டர், கூட்டம்'],
      ['/technology/', 'கேமரா அசைவை அறியும் விதம்', 'ஒரே கேமராவால் பார்க்க முடியாதவையும்'],
      ['/business/installation/', 'AV நிறுவனங்களுக்கு', 'இடத்தில் மென்பொருளுக்குத் தேவையானவை'],
      ['/business/calculator/', 'வருவாய்க் கணிப்பான்', 'ஓர் அமைப்பு எவ்வளவு ஈட்ட வேண்டும்'],
      ['/faq/#devices', 'சாதனங்கள் பற்றிய கேள்விகள்', 'புரொஜெக்டர், டிவி, ஃபோன், இடம்'],
    ],
    form: {
      title: 'விலைப்புள்ளி கேளுங்கள்',
      lead: 'திரை, உங்களிடம் ஏற்கனவே உள்ளவை, இடம் ஆகியவற்றைப் பொறுத்து விலை அமையும். இடத்தின் அளவு, வெளிச்சம், அங்கு நீங்கள் செய்ய நினைப்பது பற்றிச் சொல்லுங்கள்.',
    },
  },
};
