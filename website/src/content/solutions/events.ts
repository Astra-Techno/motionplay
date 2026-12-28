import type { ExperienceId } from '../../experiences';
import type { Local } from '../../i18n';
import type { PageFrame } from '../solution';

interface EventsText extends PageFrame {
  readonly kinds: {
    readonly title: string;
    readonly heads: readonly [string, string, string];
    /** Occasion, what guests do, the experiences for it, the size it needs. */
    readonly of: readonly {
      readonly name: string;
      readonly text: string;
      readonly play: readonly ExperienceId[];
      readonly size: string;
    }[];
  };
  /** One evening, from hour to hour: the programme of the host, and what the set does meanwhile. */
  readonly evening: {
    readonly title: string;
    readonly text: string;
    readonly from: number;
    readonly till: number;
    readonly rows: readonly {
      readonly name: string;
      /** From, till, what. `on`: guests play. */
      readonly parts: readonly (readonly [number, number, string, 'on' | 'off' | 'work'])[];
    }[];
    readonly note: string;
    readonly go: string;
  };
  readonly clip: {
    readonly title: string;
    readonly text: string;
    readonly alt: string;
    readonly points: readonly (readonly [string, string])[];
  };
  readonly contest: { readonly title: string; readonly cricket: string; readonly run: string };
  readonly hall: { readonly title: string; readonly rows: readonly (readonly [string, string])[] };
}

export const events: Local<EventsText> = {
  en: {
    hero: {
      title: 'Portable entertainment that guests take part in',
      lead: 'For weddings, birthdays, company evenings and exhibitions. One guest plays while the others watch and cheer, and nobody needs practice.',
      alt: 'An event hall with a projected interactive game and guests around it',
      facts: [
        ['One van', 'brings screen, camera and sound'],
        ['Two people', 'set it up in a few hours'],
        ['One operator', 'looks after it until it is packed'],
        ['20 to 30 turns', 'in an hour without gaps'],
      ],
    },
    kinds: {
      title: 'What is the occasion?',
      heads: ['What guests do', 'Experiences', 'Floor'],
      of: [
        {
          name: 'Weddings',
          text: 'A dance corner next to the reception, with the names of the couple on the screen.',
          play: ['dance-studio', 'dance-twin'],
          size: '3 x 3 m',
        },
        {
          name: 'Birthdays',
          text: 'Short games for mixed ages. It begins gently and leaves the contest for later.',
          play: ['skybound', 'cricket'],
          size: '3 x 3 m',
        },
        {
          name: 'Company evenings',
          text: 'A contest between tables, with a final before dinner.',
          play: ['cricket', 'wall-volley'],
          size: '5 x 6 m',
        },
        {
          name: 'Exhibitions and launches',
          text: 'A loop that runs without a host at the controls, all under your logo.',
          play: ['skybound', 'cricket', 'wall-volley'],
          size: '3 x 3 m or more',
        },
      ],
    },
    evening: {
      title: 'It fills the hours between your programme',
      text: 'A band or a speaker needs the whole hall at a fixed hour. This set runs before, between and after, and stops when the speeches begin.',
      from: 15,
      till: 23,
      rows: [
        {
          name: 'Your programme',
          parts: [
            [18, 19, 'Guests arrive', 'off'],
            [19, 20, 'Ceremony, speeches', 'work'],
            [20, 21.5, 'Dinner', 'off'],
            [21.5, 22.5, 'Music', 'off'],
          ],
        },
        {
          name: 'Our set',
          parts: [
            [15, 18, 'Set-up and test', 'work'],
            [18, 19, 'Play', 'on'],
            [19, 20, 'Quiet', 'off'],
            [20, 22.5, 'Play, then the final', 'on'],
            [22.5, 23, 'Pack', 'work'],
          ],
        },
      ],
      note: 'An example for a reception with projection.',
      go: 'Plan your own event',
    },
    clip: {
      title: 'A dance clip that belongs to the guest',
      text: 'In Dance Twin Studio a guest dances to a song of the evening while a character copies every move.',
      alt: 'Dance Twin Studio: a dancer and the character that copies the movement',
      points: [
        [
          '15, 30 or 60 seconds',
          'Recorded only when the guest asks, on sets that support recording. We confirm this for your set beforehand.',
        ],
        [
          'Your own song',
          'A song file of yours can be added. The rights to it are the organiser’s responsibility.',
        ],
        ['With consent', 'Everybody in the picture agrees first, and a parent for every child.'],
      ],
    },
    contest: {
      title: 'And something to win',
      cricket:
        'Six balls for each guest. The best score of the evening is the target for the next one.',
      run: 'For younger guests with energy to spare, away from the dining tables.',
    },
    offers: {
      title: 'Hired by the day, or part of your own offer',
      rows: [
        ['Day hire', 'One set with an operator and your choice of experiences.'],
        ['Exhibition stand', 'One set for all days of the fair.'],
        ['Launch or campaign', 'A set, and an agreed amount of content made for the brand.'],
        ['Planner cooperation', 'Repeated bookings, or a set that your own team learns to run.'],
      ],
    },
    hall: {
      title: 'What we ask about the hall',
      rows: [
        ['Screen', 'Projection of 100 to 150 inches, or a TV of up to 65 inches'],
        ['Floor', 'About 5 x 6 metres for projection, about 3 x 3 with a TV'],
        ['Light', 'Curtains closed and no stage light on the screen. In daylight a TV is better'],
        ['Power', 'Two sockets on one circuit; a battery backup where the hall uses a generator'],
        ['Clothes', 'Dancing suits formal clothes best. High heels come off before playing'],
        ['Outdoors', 'Not in daylight, wind or rain. A covered place after dark may work'],
      ],
    },
    faq: {
      title: 'What hosts and planners ask',
      list: [
        {
          q: 'We expect 500 guests. Can everybody play?',
          a: 'No. One guest plays at a time. At a large wedding most people will watch and cheer. If you want many to take part, plan more hours or ask us about a second set.',
        },
        {
          q: 'How do guests receive their dance clip?',
          a: 'The clip is saved on the device that ran the studio and handed over from there. With a TV and a phone as its camera, the clip shows only the character; to be in it themselves, guests dance in front of the phone or tablet that runs the studio.',
        },
        {
          q: 'When is our date fixed?',
          a: 'Once the terms are agreed in writing. Distance, duration and the size of the screen decide the price.',
        },
      ],
    },
    form: {
      title: 'Ask about your date',
      lead: 'Give us the day, the town, the occasion and the number of guests.',
    },
  },
  ta: {
    hero: {
      title: 'விருந்தினர்கள் பங்கேற்கும் நடமாடும் பொழுதுபோக்கு',
      lead: 'திருமணம், பிறந்தநாள், நிறுவன விழா, கண்காட்சி ஆகியவற்றிற்கு. ஒருவர் விளையாட, மற்றவர்கள் பார்த்து உற்சாகப்படுத்துகிறார்கள்; முன்பயிற்சி தேவையில்லை.',
      alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
      facts: [
        ['ஒரே வேன்', 'திரை, கேமரா, ஒலி அமைப்பு அனைத்திற்கும்'],
        ['இரண்டு பேர்', 'சில மணி நேரத்தில் அமைப்பார்கள்'],
        ['ஓர் ஆபரேட்டர்', 'மீண்டும் பொதியும் வரை கவனித்துக்கொள்வார்'],
        ['20 முதல் 30 பேர்', 'இடைவெளி இல்லாத ஒரு மணி நேரத்தில்'],
      ],
    },
    kinds: {
      title: 'என்ன நிகழ்ச்சி?',
      heads: ['விருந்தினர்கள் செய்வது', 'அனுபவங்கள்', 'இடம்'],
      of: [
        {
          name: 'திருமணங்கள்',
          text: 'வரவேற்பு நடக்கும் இடத்தின் அருகில் ஒரு நடன மூலை, மணமக்களின் பெயர் திரையில்.',
          play: ['dance-studio', 'dance-twin'],
          size: '3 x 3 மீ',
        },
        {
          name: 'பிறந்தநாள் விழாக்கள்',
          text: 'பல வயதினருக்கும் குறுகிய விளையாட்டுகள்; எளிதில் தொடங்கி, போட்டி பிற்பகுதியில்.',
          play: ['skybound', 'cricket'],
          size: '3 x 3 மீ',
        },
        {
          name: 'நிறுவன விழாக்கள்',
          text: 'மேசைக்கு மேசை ஒரு போட்டி; இரவு உணவுக்கு முன் இறுதிச் சுற்று.',
          play: ['cricket', 'wall-volley'],
          size: '5 x 6 மீ',
        },
        {
          name: 'கண்காட்சிகளும் அறிமுகங்களும்',
          text: 'யாரும் இயக்கத் தேவையில்லாத சுழற்சி; எல்லாம் உங்கள் சின்னத்துடன்.',
          play: ['skybound', 'cricket', 'wall-volley'],
          size: '3 x 3 மீ அல்லது அதிகம்',
        },
      ],
    },
    evening: {
      title: 'உங்கள் நிகழ்ச்சிகளுக்கு இடைப்பட்ட நேரத்தை நிரப்புகிறது',
      text: 'இசைக்குழுவுக்கும் பேச்சாளருக்கும் குறிப்பிட்ட நேரத்தில் மண்டபம் முழுவதன் கவனமும் தேவை. இந்தத் தொகுப்பு அதற்கு முன்னும் இடையிலும் பின்னும் நடக்கும்; உரைகள் தொடங்கும்போது நிற்கும்.',
      from: 15,
      till: 23,
      rows: [
        {
          name: 'உங்கள் நிகழ்ச்சி',
          parts: [
            [18, 19, 'விருந்தினர் வருகை', 'off'],
            [19, 20, 'சடங்கு, உரைகள்', 'work'],
            [20, 21.5, 'விருந்து', 'off'],
            [21.5, 22.5, 'இசை', 'off'],
          ],
        },
        {
          name: 'எங்கள் தொகுப்பு',
          parts: [
            [15, 18, 'அமைத்தல், சோதனை', 'work'],
            [18, 19, 'விளையாட்டு', 'on'],
            [19, 20, 'அமைதி', 'off'],
            [20, 22.5, 'விளையாட்டு, இறுதிச் சுற்று', 'on'],
            [22.5, 23, 'பொதிதல்', 'work'],
          ],
        },
      ],
      note: 'புரொஜெக்டர் திரையுடன் ஒரு வரவேற்பு நிகழ்ச்சிக்கான எடுத்துக்காட்டு.',
      go: 'உங்கள் நிகழ்ச்சியைத் திட்டமிட',
    },
    clip: {
      title: 'விருந்தினருக்கே சொந்தமான ஒரு நடனக் காணொளி',
      text: 'Dance Twin Studio-வில் விருந்தினர் அன்றைய பாடலுக்கு ஆட, ஓர் அனிமேஷன் கதாபாத்திரம் ஒவ்வோர் அசைவையும் பின்பற்றுகிறது.',
      alt: 'Dance Twin Studio: ஆடுபவரும் அவரது அசைவைப் பின்பற்றும் கதாபாத்திரமும்',
      points: [
        [
          '15, 30 அல்லது 60 விநாடிகள்',
          'பதிவு வசதி உள்ள தொகுப்புகளில், விருந்தினர் கேட்டால் மட்டுமே பதிவாகும். உங்கள் தொகுப்பில் அது இயங்குமா என்பதை முன்கூட்டியே உறுதி செய்கிறோம்.',
        ],
        ['உங்கள் பாடல்', 'உங்கள் பாடல் கோப்பைச் சேர்க்கலாம். அதற்கான உரிமை நிகழ்ச்சி நடத்துபவரின் பொறுப்பு.'],
        [
          'ஒப்புதலுடன்',
          'படத்தில் உள்ள எல்லோரும் முதலில் ஒப்புக்கொள்ள வேண்டும்; குழந்தைக்குப் பெற்றோர் ஒப்புதல் தர வேண்டும்.',
        ],
      ],
    },
    contest: {
      title: 'வெல்வதற்கும் ஒன்று',
      cricket: 'ஒவ்வொருவருக்கும் ஆறு பந்துகள். அன்றைய சிறந்த புள்ளியே அடுத்தவரின் இலக்கு.',
      run: 'சுறுசுறுப்பான இளைய விருந்தினர்களுக்கு; உணவு மேசைகளிலிருந்து தள்ளி.',
    },
    offers: {
      title: 'நாள் வாடகை, அல்லது உங்கள் சேவையின் பகுதியாக',
      rows: [
        ['நாள் வாடகை', 'ஆபரேட்டருடன் ஒரு தொகுப்பு; நீங்கள் தேர்ந்தெடுக்கும் அனுபவங்கள்.'],
        ['கண்காட்சி அரங்கு', 'கண்காட்சி நாட்கள் முழுவதும் ஒரு தொகுப்பு.'],
        ['அறிமுகம் அல்லது பிரசாரம்', 'ஒரு தொகுப்பும், பிராண்டிற்கென உருவாக்க ஒப்புக்கொண்ட உள்ளடக்கமும்.'],
        ['ஒருங்கிணைப்பாளர் கூட்டணி', 'தொடர் முன்பதிவுகள், அல்லது உங்கள் குழுவே இயக்கக் கற்கும் ஒரு தொகுப்பு.'],
      ],
    },
    hall: {
      title: 'மண்டபத்தைப் பற்றி நாங்கள் கேட்பவை',
      rows: [
        ['திரை', '100 முதல் 150 அங்குலப் புரொஜெக்டர் திரை, அல்லது 65 அங்குலம் வரை டிவி'],
        ['தரை', 'புரொஜெக்டருக்குச் சுமார் 5 x 6 மீட்டர், டிவிக்குச் சுமார் 3 x 3 மீட்டர்'],
        [
          'வெளிச்சம்',
          'திரைச்சீலைகள் மூடப்பட்டு, மேடை விளக்கு திரையில் படாமல். பகல் வெளிச்சத்தில் டிவியே சிறந்தது',
        ],
        ['மின்சாரம்', 'ஒரே சர்க்யூட்டில் இரண்டு இணைப்புகள்; ஜெனரேட்டர் உள்ள மண்டபங்களில் பேட்டரி காப்பு'],
        ['உடை', 'விழா உடைகளுக்கு நடனமே மிகவும் பொருந்தும். உயரமான காலணிகளை விளையாடும் முன் கழற்ற வேண்டும்'],
        [
          'திறந்த வெளி',
          'பகல் வெளிச்சம், காற்று, மழையில் முடியாது. இருட்டிய பிறகு கூரையுள்ள இடத்தில் சாத்தியமாகலாம்',
        ],
      ],
    },
    faq: {
      title: 'விழா நடத்துபவர்கள் கேட்பவை',
      list: [
        {
          q: '500 விருந்தினர்கள் வருகிறார்கள். எல்லோரும் விளையாட முடியுமா?',
          a: 'முடியாது. ஒரு நேரத்தில் ஒருவரே விளையாட முடியும். பெரிய திருமணத்தில் பெரும்பாலானோர் பார்த்து உற்சாகப்படுத்துவார்கள். நிறையப் பேர் பங்கேற்க வேண்டுமென்றால் கூடுதல் நேரம் ஒதுக்குங்கள், அல்லது இரண்டாவது தொகுப்பு பற்றிக் கேளுங்கள்.',
        },
        {
          q: 'விருந்தினர்களுக்கு நடனக் காணொளி எப்படிக் கிடைக்கும்?',
          a: 'Studio இயங்கிய சாதனத்தில் காணொளி சேமிக்கப்பட்டு அங்கிருந்து தரப்படும். டிவிக்கு ஃபோன் கேமராவாக இருக்கும்போது காணொளியில் கதாபாத்திரம் மட்டுமே இருக்கும்; தாங்களும் இடம்பெற விரும்புபவர்கள் Studio இயங்கும் ஃபோன் அல்லது டேப்லெட்டின் முன் ஆட வேண்டும்.',
        },
        {
          q: 'எங்கள் தேதி எப்போது உறுதியாகும்?',
          a: 'விதிமுறைகள் எழுத்து வடிவில் முடிவான பிறகு. தொலைவு, கால அளவு, திரையின் அளவு ஆகியவை விலையைத் தீர்மானிக்கும்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் தேதியைப் பற்றிக் கேளுங்கள்',
      lead: 'நாள், ஊர், நிகழ்ச்சி, விருந்தினர்களின் எண்ணிக்கை ஆகியவற்றைச் சொல்லுங்கள்.',
    },
  },
};
