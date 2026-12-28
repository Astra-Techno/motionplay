import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';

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
/** Which game stands in for a picture that is still missing. */
export const configInstead: Readonly<Record<ConfigId, ExperienceId>> = {
  station: 'wall-volley',
  arena: 'cricket',
  mega: 'skybound',
};

interface HardwareText {
  readonly hero: { title: string; lead: string; go: string; compare: string };
  readonly scale: string;
  readonly plan: {
    readonly title: string;
    readonly metre: string;
    readonly screen: string;
    readonly camera: string;
    readonly player: string;
    readonly floor: string;
    readonly line: string;
    readonly projector: string;
    readonly note: string;
  };
  readonly rows: Readonly<
    Record<
      'camera' | 'processing' | 'sound' | 'light' | 'transport' | 'installs' | 'suited' | 'tried',
      string
    >
  >;
  readonly of: Readonly<
    Record<
      ConfigId,
      {
        title: string;
        lead: string;
        camera: string;
        processing: string;
        sound: string;
        light: string;
        transport: string;
        installs: string;
        suited: string;
        tried: string;
      }
    >
  >;
  readonly compare: { title: string; lead: string; point: string };
  readonly tested: {
    title: string;
    lead: string;
    yes: { name: string; list: readonly string[] };
    no: { name: string; list: readonly string[] };
  };
  readonly check: {
    title: string;
    lead: string;
    print: string;
    groups: readonly { name: string; items: readonly string[] }[];
  };
  readonly form: { title: string; lead: string };
}

export const hardware: Local<HardwareText> = {
  en: {
    hero: {
      title: 'Three configurations, planned around your floor',
      lead: 'Screen, camera, processing device and free space. These four parts are the same in a classroom and in a mall; only their size changes.',
      go: 'Ask for a quotation',
      compare: 'Compare all three',
    },
    scale: 'The three footprints, drawn to the same scale. The dot is the player.',
    plan: {
      title: 'Example floor plan, seen from above',
      metre: 'm',
      screen: 'Screen',
      camera: 'Camera at chest height, looking at the player',
      player: 'Player, about 2.5\u00a0m from the camera',
      floor: 'Free floor for moving and jumping',
      line: 'Line for those watching. Nobody stands behind the player, in the camera’s view',
      projector: 'Projector with a short throw, above the player’s head or close to the screen',
      note: 'Example with approximate measures. The plan for your site is drawn after a visit or from your photos.',
    },
    rows: {
      camera: 'Camera',
      processing: 'Processing',
      sound: 'Sound',
      light: 'Light',
      transport: 'Transport',
      installs: 'Who installs it',
      suited: 'Suited to',
      tried: 'Status',
    },
    of: {
      station: {
        title: 'The one that fits in a corner',
        lead: 'A TV, a small device and a phone. You may own most of it already.',
        camera:
          'An Android phone on a stand below or beside the TV. The phone finds the body and sends only its points to the TV',
        processing: 'An Android TV device or a TV with Android, version 8 or newer, ARM processor',
        sound: 'The speakers of the TV. A small extra speaker in a noisy place',
        light:
          'Ordinary room light on the player from the front. No bright window behind the player',
        transport: 'TV, stand and a bag. A 43-inch TV goes into many cars, larger ones need a van',
        installs: 'You, with our instructions',
        suited: 'Homes, classrooms, shops, cafés, small play areas',
        tried: 'Used by us on real devices',
      },
      arena: {
        title: 'A large picture that travels',
        lead: 'Projection on a portable screen, for halls and stages where a TV would look small.',
        camera:
          'Phone or camera in front of the screen, below the picture, so that it does not cover the game',
        processing:
          'An Android device or a computer with a browser, tried together with the camera',
        sound: 'Two active speakers or the sound system of the hall',
        light:
          'The screen in the shade, a soft light on the player from the front that does not reach the screen',
        transport: 'Folding screen, projector case, speakers, stands: one van',
        installs: 'Two trained people. The first time together with us',
        suited: 'Weddings, school days, exhibitions, company events',
        tried: 'Proposed. Projector and camera are tried before the first use',
      },
      mega: {
        title: 'An attraction people see from afar',
        lead: 'A modular LED wall that stays bright in a lit hall, with a marked play area in front.',
        camera:
          'A fixed camera with a wide view, placed so that visitors do not walk through the picture',
        processing: 'A computer with a good graphics card, in a locked and ventilated case',
        sound: 'Directed speakers, set to the noise limits of the venue',
        light:
          'LED remains readable in artificial light. The camera still needs even light on the player',
        transport: 'Modules in cases, frame, weights, cables. Planned with the LED supplier',
        installs: 'An AV company and an electrician, with structural checks as the venue asks',
        suited: 'Malls, large venues, trade fairs, festivals',
        tried: 'Proposed. Planned and tried for each project',
      },
    },
    compare: {
      title: 'Side by side',
      lead: 'Indicative. Figures become firm once we know your site.',
      point: 'Point',
    },
    tested: {
      title: 'What we have tried, and what we have not',
      lead: 'The list grows with every trial. Ask us for its present state.',
      yes: {
        name: 'Tried by us on real devices',
        list: [
          'A TV with the Android app and an Android phone as the camera, both on one local network',
          'These were our own devices. Other TVs and phones can behave differently, so please try yours before you decide',
        ],
      },
      no: {
        name: 'Designed for, still to be verified',
        list: [
          'Projectors, including the delay some of them add to the picture',
          'LED walls and their computers',
          'Webcams and other cameras at large distances',
          'Public operation over many days in a row',
        ],
      },
    },
    check: {
      title: 'Before we come',
      lead: 'Twelve points that decide how well it will work. Tick what is clear; the open ones are what we talk about.',
      print: 'Print the list',
      groups: [
        {
          name: 'Space',
          items: [
            'Free floor measured, width and depth, without pillars or steps',
            'Ceiling height known, with room for a raised arm and a jump',
            'Floor level and not slippery',
            'Way in measured: doors, stairs, lift',
          ],
        },
        {
          name: 'Light',
          items: [
            'Photos taken at the hour when it will be used',
            'Windows and lamps behind the player noted',
            'Clear whether the light can be dimmed or moved',
          ],
        },
        {
          name: 'Power and network',
          items: [
            'Sockets and their circuit known',
            'Local Wi-Fi available for TV and phone, or a router planned',
          ],
        },
        {
          name: 'People and rules',
          items: [
            'A person named who will run it',
            'Permission of the venue, noise limits and opening hours clear',
            'Place chosen for those who watch and wait',
          ],
        },
      ],
    },
    form: {
      title: 'Ask for a quotation',
      lead: 'Tell us the size of the space, how it is lit and what you plan to do there. Under project details you can add space and budget.',
    },
  },
  ta: {
    hero: {
      title: 'உங்கள் தளத்திற்கு ஏற்பத் திட்டமிடப்படும் மூன்று அமைப்புகள்',
      lead: 'திரை, கேமரா, கணிப்புச் சாதனம், காலி இடம். வகுப்பறையிலும் வணிக வளாகத்திலும் இந்த நான்கும் ஒன்றே; அளவு மட்டுமே மாறும்.',
      go: 'விலைப்புள்ளி கேட்க',
      compare: 'மூன்றையும் ஒப்பிட',
    },
    scale: 'மூன்று அமைப்புகளின் தளப் பரப்பு, ஒரே அளவுகோலில். புள்ளி விளையாடுபவரைக் குறிக்கிறது.',
    plan: {
      title: 'மாதிரித் தள வரைபடம், மேலிருந்து',
      metre: 'மீ',
      screen: 'திரை',
      camera: 'விளையாடுபவரை நோக்கி, மார்பளவு உயரத்தில் கேமரா',
      player: 'விளையாடுபவர், கேமராவிலிருந்து சுமார் 2.5\u00a0மீ',
      floor: 'நகரவும் குதிக்கவும் காலி இடம்',
      line: 'பார்ப்பவர்களுக்கான கோடு. விளையாடுபவரின் பின்னால், கேமராவின் பார்வைக்குள் யாரும் நிற்கக் கூடாது',
      projector: 'குறுகிய தொலைவுப் புரொஜெக்டர், தலைக்கு மேல் அல்லது திரைக்கு அருகில்',
      note: 'தோராயமான அளவுகளுடன் ஓர் உதாரணம். உங்கள் இடத்திற்கான வரைபடம் நேரில் பார்த்த பின் அல்லது உங்கள் படங்களிலிருந்து வரையப்படும்.',
    },
    rows: {
      camera: 'கேமரா',
      processing: 'கணிப்புச் சாதனம்',
      sound: 'ஒலி',
      light: 'வெளிச்சம்',
      transport: 'போக்குவரத்து',
      installs: 'நிறுவுபவர்',
      suited: 'பொருத்தமான இடங்கள்',
      tried: 'நிலை',
    },
    of: {
      station: {
        title: 'ஒரு மூலையில் அடங்கும் அமைப்பு',
        lead: 'ஒரு டிவி, ஒரு சிறிய சாதனம், ஒரு ஃபோன். இவற்றில் பெரும்பாலானவை ஏற்கனவே உங்களிடம் இருக்கலாம்.',
        camera:
          'டிவிக்குக் கீழே அல்லது அருகே தாங்கியில் ஓர் Android ஃபோன். உடலின் நிலையை ஃபோனே கண்டறிந்து, புள்ளிகளை மட்டும் டிவிக்கு அனுப்புகிறது',
        processing: 'Android TV சாதனம் அல்லது Android கொண்ட டிவி; பதிப்பு 8 அல்லது புதியது, ARM செயலி',
        sound: 'டிவியின் ஒலிபெருக்கிகள். இரைச்சலான இடத்தில் ஒரு சிறிய கூடுதல் ஒலிபெருக்கி',
        light: 'விளையாடுபவர் மீது முன்பக்கமிருந்து சாதாரண அறை வெளிச்சம். பின்னால் பிரகாசமான சன்னல் கூடாது',
        transport: 'டிவி, தாங்கி, ஒரு பை. 43 அங்குல டிவி பல கார்களில் அடங்கும்; பெரியவற்றுக்கு வேன் தேவை',
        installs: 'எங்கள் வழிகாட்டுதலுடன் நீங்களே',
        suited: 'வீடுகள், வகுப்பறைகள், கடைகள், காபி கடைகள், சிறிய விளையாட்டு மையங்கள்',
        tried: 'உண்மையான சாதனங்களில் நாங்கள் பயன்படுத்தியது',
      },
      arena: {
        title: 'எங்கும் எடுத்துச் செல்லும் பெரிய திரை',
        lead: 'டிவி சிறியதாகத் தெரியும் மண்டபங்களுக்கும் மேடைகளுக்கும், மடக்கும் திரையில் புரொஜெக்டர் காட்சி.',
        camera: 'விளையாட்டை மறைக்காதபடி திரையின் முன், படத்திற்குக் கீழே ஃபோன் அல்லது கேமரா',
        processing: 'Android சாதனம் அல்லது உலாவியுடன் ஒரு கணினி; கேமராவுடன் சேர்த்துச் சோதிக்கப்படும்',
        sound: 'இரண்டு active ஒலிபெருக்கிகள் அல்லது மண்டபத்தின் ஒலி அமைப்பு',
        light: 'திரை நிழலில்; திரையில் படாத மென்மையான வெளிச்சம் விளையாடுபவர் மீது முன்பக்கமிருந்து',
        transport: 'மடக்கும் திரை, புரொஜெக்டர் பெட்டி, ஒலிபெருக்கிகள், தாங்கிகள்: ஒரு வேன்',
        installs: 'பயிற்சி பெற்ற இருவர். முதல்முறை எங்களுடன் சேர்ந்து',
        suited: 'திருமணங்கள், பள்ளி விழாக்கள், கண்காட்சிகள், நிறுவன நிகழ்ச்சிகள்',
        tried: 'முன்மொழிவு. முதல் பயன்பாட்டுக்கு முன் புரொஜெக்டரும் கேமராவும் சோதிக்கப்படும்',
      },
      mega: {
        title: 'தூரத்திலிருந்தே தெரியும் ஈர்ப்பு',
        lead: 'வெளிச்சமான அரங்கிலும் தெளிவாகத் தெரியும் LED சுவர்; அதன் முன் குறிக்கப்பட்ட விளையாடும் பகுதி.',
        camera: 'அகன்ற பார்வை கொண்ட நிலையான கேமரா; வருபவர்கள் அதன் பார்வையைக் கடக்காத இடத்தில்',
        processing: 'நல்ல graphics card கொண்ட கணினி; பூட்டிய, காற்றோட்டமுள்ள பெட்டியில்',
        sound: 'குறிப்பிட்ட திசையில் ஒலிக்கும் ஒலிபெருக்கிகள்; இடத்தின் ஒலி வரம்புக்குள்',
        light:
          'செயற்கை வெளிச்சத்திலும் LED தெளிவாகத் தெரியும். கேமராவுக்கு விளையாடுபவர் மீது சீரான வெளிச்சம் தேவை',
        transport: 'பெட்டிகளில் LED பகுதிகள், சட்டகம், எடைகள், கேபிள்கள். LED நிறுவனத்துடன் திட்டமிடப்படும்',
        installs: 'AV நிறுவனமும் மின் பணியாளரும்; இடம் கேட்கும் கட்டமைப்புச் சோதனைகளுடன்',
        suited: 'வணிக வளாகங்கள், பெரிய அரங்குகள், வர்த்தகக் கண்காட்சிகள், திருவிழாக்கள்',
        tried: 'முன்மொழிவு. ஒவ்வொரு திட்டத்திற்கும் தனியாகத் திட்டமிட்டுச் சோதிக்கப்படும்',
      },
    },
    compare: {
      title: 'ஒரே பார்வையில் ஒப்பீடு',
      lead: 'உத்தேசமானவை. உங்கள் இடத்தை அறிந்த பிறகே அளவுகள் உறுதியாகும்.',
      point: 'அம்சம்',
    },
    tested: {
      title: 'நாங்கள் முயன்று பார்த்தவை, இன்னும் பார்க்காதவை',
      lead: 'ஒவ்வொரு சோதனையுடனும் இந்தப் பட்டியல் வளரும். இன்றைய நிலையை எங்களிடம் கேளுங்கள்.',
      yes: {
        name: 'உண்மையான சாதனங்களில் முயன்று பார்த்தவை',
        list: [
          'Android செயலியுடன் டிவி, கேமராவாக Android ஃபோன், இரண்டும் ஒரே உள்ளூர் நெட்வொர்க்கில்',
          'இவை எங்கள் சொந்தச் சாதனங்கள். பிற டிவிகளும் ஃபோன்களும் வேறுவிதமாக இயங்கலாம்; முடிவு செய்யும் முன் உங்களுடையவற்றில் முயன்று பாருங்கள்',
        ],
      },
      no: {
        name: 'வடிவமைக்கப்பட்டவை, இன்னும் உறுதி செய்ய வேண்டியவை',
        list: [
          'புரொஜெக்டர்கள்; சிலவற்றில் காட்சி தாமதமாவதையும் சேர்த்து',
          'LED சுவர்களும் அவற்றின் கணினிகளும்',
          'அதிகத் தொலைவில் வெப்கேம்களும் பிற கேமராக்களும்',
          'பொது இடத்தில் பல நாட்கள் தொடர்ந்து இயக்குதல்',
        ],
      },
    },
    check: {
      title: 'நாங்கள் வருவதற்கு முன்',
      lead: 'எவ்வளவு நன்றாக இயங்கும் என்பதை முடிவு செய்யும் பன்னிரண்டு அம்சங்கள். தெளிவானவற்றைக் குறியிடுங்கள்; மீதியைப் பற்றிப் பேசுவோம்.',
      print: 'பட்டியலை அச்சிட',
      groups: [
        {
          name: 'இடம்',
          items: [
            'தூண்கள், படிகள் இல்லாத காலி இடத்தின் அகலமும் ஆழமும் அளக்கப்பட்டன',
            'கை உயர்த்திக் குதிக்கப் போதுமானதா என்று கூரை உயரம் பார்க்கப்பட்டது',
            'தளம் சமமானது, வழுக்காதது',
            'உள்ளே கொண்டு வரும் வழி அளக்கப்பட்டது: கதவு, படிக்கட்டு, மின்தூக்கி',
          ],
        },
        {
          name: 'வெளிச்சம்',
          items: [
            'பயன்படுத்தப் போகும் நேரத்தில் படங்கள் எடுக்கப்பட்டன',
            'விளையாடுபவரின் பின்னால் உள்ள சன்னல்களும் விளக்குகளும் குறிக்கப்பட்டன',
            'வெளிச்சத்தைக் குறைக்கவோ மாற்றவோ முடியுமா என்பது தெரியும்',
          ],
        },
        {
          name: 'மின்சாரமும் நெட்வொர்க்கும்',
          items: [
            'மின் இணைப்புகளும் அவற்றின் சர்க்யூட்டும் தெரியும்',
            'டிவிக்கும் ஃபோனுக்கும் Wi-Fi உள்ளது, அல்லது ரூட்டர் திட்டமிடப்பட்டுள்ளது',
          ],
        },
        {
          name: 'ஊழியர்களும் விதிகளும்',
          items: [
            'நடத்தப் போகும் ஒருவர் முடிவு செய்யப்பட்டார்',
            'இடத்தின் அனுமதி, ஒலி வரம்பு, நேரம் ஆகியவை தெளிவாக உள்ளன',
            'பார்ப்பவர்களும் காத்திருப்பவர்களும் நிற்கும் இடம் தேர்ந்தெடுக்கப்பட்டது',
          ],
        },
      ],
    },
    form: {
      title: 'விலைப்புள்ளி கேளுங்கள்',
      lead: 'இடத்தின் அளவு, வெளிச்சம், அங்கு நீங்கள் செய்ய நினைப்பது பற்றிச் சொல்லுங்கள். திட்ட விவரங்களில் இடத்தையும் முதலீட்டையும் சேர்க்கலாம்.',
    },
  },
};
