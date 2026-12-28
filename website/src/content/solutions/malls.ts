import type { Local } from '../../i18n';
import type { ConfigId } from '../hardware';
import type { PageFrame } from '../solution';

interface MallsText extends PageFrame {
  readonly tournament: {
    readonly title: string;
    readonly alt: string;
    readonly steps: readonly (readonly [string, string])[];
  };
  /** An example year: first and last month (1 to 12), name, what stands in the atrium. */
  readonly year: {
    readonly title: string;
    readonly text: string;
    readonly months: readonly string[];
    readonly plan: readonly (readonly [number, number, string, string])[];
    readonly note: string;
  };
  readonly sponsor: {
    readonly title: string;
    readonly text: string;
    /** What a sponsor's screen could show; clearly nobody's name. */
    readonly screen: { readonly event: string; readonly logo: string; readonly line: string };
    readonly now: string;
    readonly nowList: readonly string[];
    readonly extra: string;
    readonly extraList: readonly string[];
  };
  readonly grow: {
    readonly title: string;
    readonly text: string;
    readonly scale: string;
    readonly of: readonly {
      readonly id: ConfigId;
      readonly name: string;
      readonly time: string;
      readonly text: string;
      readonly size: string;
    }[];
  };
  readonly evening: { readonly title: string; readonly dance: string; readonly run: string };
  readonly building: {
    readonly title: string;
    readonly rows: readonly (readonly [string, string])[];
  };
}

export const malls: Local<MallsText> = {
  en: {
    hero: {
      title: 'An attraction the whole atrium can watch',
      lead: 'A visitor steps onto the marked floor and bats, dances or runs on a large screen, while the levels above look on.',
      alt: 'A mall atrium with a large interactive cricket attraction',
      facts: [
        ['LED wall', 'or a large TV for a first weekend'],
        ['From 6 x 8 metres', 'for a permanent place'],
        ['6 balls a turn', 'so that many visitors get one'],
        ['Your event name', 'and one logo on the screen'],
      ],
    },
    tournament: {
      title: 'A cricket tournament without a ground',
      alt: 'Six Ball Challenge, recorded in the software: a batsman hits a six in a full stadium',
      steps: [
        ['Heats', 'Six balls for each entrant, all weekend. Your team registers the names.'],
        ['The mark to beat', 'Runs stand in figures that are read from the upper floors.'],
        ['The final', 'The best of the weekend meet on stage on Sunday evening.'],
      ],
    },
    year: {
      title: 'One installation, a programme for twelve months',
      text: 'The equipment stays. The title, the experience and the decoration change with the season.',
      months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      plan: [
        [1, 1, 'Pongal', 'Dance floor'],
        [2, 3, 'Sponsor’s contest', 'Under a brand’s logo'],
        [4, 5, 'Summer cricket', 'Weekly tournament'],
        [6, 7, 'Back to school', 'Learning rounds'],
        [8, 9, 'Shop anniversary', 'Prizes from tenants'],
        [10, 11, 'Festival of lights', 'Dance and adventure'],
        [12, 12, 'Year end', 'Final of the best'],
      ],
      note: 'An example. Festivals move with the calendar, and each mall sets its own programme.',
    },
    sponsor: {
      title: 'Space that a sponsor can pay for',
      text: 'A visitor plays under the brand’s name while friends film it. Permits, prizes and contest rules remain with the sponsor.',
      screen: { event: 'Weekend Cup', logo: 'Sponsor’s logo', line: 'Best score today' },
      now: 'Set in minutes',
      nowList: ['The name of the event', 'One logo', 'Which experiences run, and for how long'],
      extra: 'Developed on request',
      extraList: ['A stadium or kit in the brand’s colours', 'A game made for a campaign'],
    },
    grow: {
      title: 'Begin with a weekend, stay if it works',
      text: 'Each step uses what the one before has shown: how many played, how long they stayed, what the shops nearby noticed.',
      scale: 'Floors drawn to the same scale',
      of: [
        {
          id: 'station',
          name: 'Weekend',
          time: 'Two or three days',
          text: 'A large TV and an operator. The quickest way to an answer.',
          size: '3 x 3 m',
        },
        {
          id: 'arena',
          name: 'Season',
          time: 'Several weeks',
          text: 'Projection in a shaded place, with a changing programme.',
          size: '5 x 6 m',
        },
        {
          id: 'mega',
          name: 'Permanent',
          time: 'After a site survey',
          text: 'An LED wall, sized by the distance from which it is watched.',
          size: 'From 6 x 8 m',
        },
      ],
    },
    evening: {
      title: 'And for visitors who would never enter a contest',
      dance: 'Forty seconds of dancing, with a character that copies every move.',
      run: 'Fast scenery that catches the eye from the escalator.',
    },
    building: {
      title: 'What we settle with your building team',
      rows: [
        [
          'Ways and exits',
          'Escape routes, lift lobbies and shop fronts are drawn on the plan first',
        ],
        ['Structure', 'Load, fixing, power and fire rules are cleared with your engineers'],
        ['Daylight', 'Checked at different hours, for the screen and for the camera'],
        ['Safety line', 'One visitor plays behind a barrier, on a level floor that does not slip'],
        [
          'Staff and sound',
          'One attendant, two on tournament days. The volume is agreed with the shops nearby',
        ],
        ['Camera', 'A sign says that a camera is used and that its picture is not stored'],
      ],
    },
    offers: {
      title: 'Temporary, seasonal or permanent',
      rows: [
        ['Tournament weekend', 'Equipment, an operator and a timetable.'],
        ['Seasonal installation', 'Several weeks, with a changing choice of experiences.'],
        ['Sponsored activation', 'The attraction as part of a sponsor’s campaign, in your space.'],
        ['Permanent attraction', 'Site survey, installation, licence and agreed support.'],
      ],
    },
    faq: {
      title: 'What mall managers ask',
      list: [
        {
          q: 'Will it bring more visitors?',
          a: 'A trial weekend answers that for your mall. The software counts rounds and playing time; nobody is recognised.',
        },
        {
          q: 'Who pays whom?',
          a: 'That is agreed case by case: a fee from the mall, rent from an operator, a share of the takings, or a sponsor who carries the cost.',
        },
        {
          q: 'Who is liable if somebody falls?',
          a: 'That has to be settled in writing between the mall, the operator and their insurers before the first day. We supply the safety rules for the playing floor, but no insurance or legal advice.',
        },
        {
          q: 'How long does it take to open?',
          a: 'A weekend with a TV needs little preparation. For an LED wall, the supplier and the approvals of the building decide. We name a schedule after the site survey, not before.',
        },
      ],
    },
    form: {
      title: 'Request a proposal for your mall',
      lead: 'Send us the location in the building, the free area and the dates you have in mind.',
    },
  },
  ta: {
    hero: {
      title: 'மைய அரங்கம் முழுவதும் பார்க்கும் ஒரு பொழுதுபோக்கு',
      lead: 'வருபவர் ஒருவர் குறிக்கப்பட்ட தளத்தில் நின்று, பெரிய திரையில் கிரிக்கெட் ஆடுகிறார், நடனமாடுகிறார் அல்லது ஓடுகிறார்; மேல் தளங்களில் உள்ளவர்கள் பார்க்கிறார்கள்.',
      alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
      facts: [
        ['LED சுவர்', 'அல்லது முதல் வார இறுதிக்கு ஒரு பெரிய டிவி'],
        ['6 x 8 மீட்டர் முதல்', 'நிரந்தர இடத்திற்கு'],
        ['ஒருவருக்கு 6 பந்துகள்', 'எனவே பலருக்கும் வாய்ப்பு'],
        ['உங்கள் நிகழ்ச்சியின் பெயர்', 'ஒரு சின்னத்துடன் திரையில்'],
      ],
    },
    tournament: {
      title: 'மைதானம் இல்லாமல் ஒரு கிரிக்கெட் போட்டி',
      alt: 'Six Ball Challenge, மென்பொருளிலேயே பதிவு செய்யப்பட்டது: நிறைந்த அரங்கில் ஒரு சிக்ஸர்',
      steps: [
        [
          'தகுதிச் சுற்றுகள்',
          'வார இறுதி முழுவதும் ஒவ்வொருவருக்கும் ஆறு பந்துகள். பெயர்ப் பதிவை உங்கள் குழு கவனிக்கும்.',
        ],
        ['முறியடிக்க வேண்டிய இலக்கு', 'மேல் தளங்களிலிருந்தும் படிக்கக்கூடிய பெரிய எண்களில் ரன்கள்.'],
        ['இறுதிப் போட்டி', 'வார இறுதியின் சிறந்தவர்கள் ஞாயிறு மாலை மேடையில் சந்திக்கிறார்கள்.'],
      ],
    },
    year: {
      title: 'ஒரே நிறுவல், பன்னிரண்டு மாதங்களுக்கு நிகழ்ச்சிகள்',
      text: 'உபகரணங்கள் மாறாது. தலைப்பும் அனுபவமும் அலங்காரமும் பருவத்திற்கு ஏற்ப மாறும்.',
      months: ['ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'],
      plan: [
        [1, 1, 'பொங்கல்', 'நடன மேடை'],
        [2, 3, 'விளம்பரதாரர் போட்டி', 'ஒரு பிராண்டின் சின்னத்துடன்'],
        [4, 5, 'கோடை கிரிக்கெட்', 'வாராந்திரப் போட்டி'],
        [6, 7, 'பள்ளித் திறப்பு', 'கற்றல் சுற்றுகள்'],
        [8, 9, 'ஆண்டு விழா', 'கடைகள் தரும் பரிசுகள்'],
        [10, 11, 'தீபாவளிக் காலம்', 'நடனமும் சாகசமும்'],
        [12, 12, 'ஆண்டு இறுதி', 'சிறந்தவர்களின் இறுதிப் போட்டி'],
      ],
      note: 'இது ஓர் எடுத்துக்காட்டு. பண்டிகைத் தேதிகள் ஆண்டுதோறும் மாறும்; ஒவ்வொரு வளாகமும் தன் நிகழ்ச்சிகளை முடிவு செய்யும்.',
    },
    sponsor: {
      title: 'விளம்பரதாரர் கட்டணம் செலுத்தக்கூடிய இடம்',
      text: 'பிராண்டின் பெயரின் கீழ் ஒருவர் விளையாட, நண்பர்கள் அதைப் படம்பிடிக்கிறார்கள். அனுமதிகள், பரிசுகள், போட்டி விதிகள் விளம்பரதாரரின் பொறுப்பு.',
      screen: { event: 'வார இறுதிக் கோப்பை', logo: 'விளம்பரதாரர் சின்னம்', line: 'இன்றைய சிறந்த புள்ளி' },
      now: 'சில நிமிடங்களில் அமைக்கலாம்',
      nowList: ['நிகழ்ச்சியின் பெயர்', 'ஒரு சின்னம்', 'எந்த அனுபவங்கள், எவ்வளவு நேரம்'],
      extra: 'கேட்டால் உருவாக்கப்படும்',
      extraList: ['பிராண்டின் வண்ணங்களில் அரங்கம் அல்லது சீருடை', 'ஒரு பிரசாரத்திற்கென ஒரு விளையாட்டு'],
    },
    grow: {
      title: 'ஒரு வார இறுதியில் தொடங்குங்கள்; பலனளித்தால் தொடருங்கள்',
      text: 'ஒவ்வொரு படியும் முந்தைய படி காட்டியதைப் பயன்படுத்துகிறது: எத்தனை பேர் விளையாடினார்கள், எவ்வளவு நேரம் நின்றார்கள், அருகிலுள்ள கடைகள் என்ன கவனித்தன.',
      scale: 'தளங்கள் ஒரே அளவுகோலில் வரையப்பட்டுள்ளன',
      of: [
        {
          id: 'station',
          name: 'வார இறுதி',
          time: 'இரண்டு மூன்று நாட்கள்',
          text: 'ஒரு பெரிய டிவியும் ஓர் ஆபரேட்டரும். விடை அறிய விரைவான வழி.',
          size: '3 x 3 மீ',
        },
        {
          id: 'arena',
          name: 'பருவம்',
          time: 'பல வாரங்கள்',
          text: 'நிழலான இடத்தில் புரொஜெக்டர் திரை, மாறும் நிகழ்ச்சிகளுடன்.',
          size: '5 x 6 மீ',
        },
        {
          id: 'mega',
          name: 'நிரந்தரம்',
          time: 'இட ஆய்வுக்குப் பிறகு',
          text: 'LED சுவர்; பார்க்கும் தொலைவைப் பொறுத்து அளவு.',
          size: '6 x 8 மீ முதல்',
        },
      ],
    },
    evening: {
      title: 'போட்டிகளில் கலந்துகொள்ளத் தயங்குபவர்களுக்கு',
      dance: 'நாற்பது விநாடி நடனம்; ஒவ்வோர் அசைவையும் பின்பற்றும் ஒரு கதாபாத்திரம்.',
      run: 'எஸ்கலேட்டரில் செல்பவர்களின் கவனத்தையும் ஈர்க்கும் வேகமான காட்சிகள்.',
    },
    building: {
      title: 'உங்கள் கட்டடக் குழுவுடன் முடிவு செய்பவை',
      rows: [
        ['வழிகள்', 'அவசர வழிகள், லிஃப்ட் முகப்புகள், கடை வாசல்கள் முதலில் வரைபடத்தில் குறிக்கப்படும்'],
        [
          'கட்டமைப்பு',
          'எடை, பொருத்துதல், மின்சாரம், தீ பாதுகாப்பு விதிகள் உங்கள் பொறியாளர்களுடன் உறுதி செய்யப்படும்',
        ],
        ['பகல் வெளிச்சம்', 'பல நேரங்களில் சரிபார்க்கப்படும்; திரைக்காகவும் கேமராவுக்காகவும்'],
        ['பாதுகாப்புக் கோடு', 'ஒருவர் தடுப்பிற்கு உள்ளே விளையாடுவார்; தளம் சமமாக, வழுக்காமல் இருக்கும்'],
        [
          'பணியாளரும் ஒலியும்',
          'ஒரு பணியாளர், போட்டி நாட்களில் இருவர். ஒலியளவு அருகிலுள்ள கடைகளுடன் பேசி முடிவாகும்',
        ],
        [
          'கேமரா',
          'கேமரா பயன்படுத்தப்படுவதையும் படம் சேமிக்கப்படுவதில்லை என்பதையும் ஓர் அறிவிப்புப் பலகை சொல்லும்',
        ],
      ],
    },
    offers: {
      title: 'தற்காலிகம், பருவகாலம் அல்லது நிரந்தரம்',
      rows: [
        ['போட்டி வார இறுதி', 'உபகரணங்கள், ஆபரேட்டர், கால அட்டவணை.'],
        ['பருவகால நிறுவல்', 'பல வாரங்கள்; மாறும் அனுபவங்களுடன்.'],
        ['விளம்பரதாரர் நிகழ்வு', 'உங்கள் இடத்தில், விளம்பரதாரரின் பிரசாரத்தின் பகுதியாக.'],
        ['நிரந்தர அம்சம்', 'இட ஆய்வு, நிறுவல், உரிமம், ஒப்புக்கொண்ட ஆதரவு.'],
      ],
    },
    faq: {
      title: 'வளாக மேலாளர்கள் கேட்பவை',
      list: [
        {
          q: 'இதனால் வருகை அதிகரிக்குமா?',
          a: 'உங்கள் வளாகத்திற்கான பதிலை ஒரு சோதனை வார இறுதி தரும். மென்பொருள் சுற்றுகளையும் விளையாடிய நேரத்தையும் எண்ணும்; யாரும் அடையாளம் காணப்படுவதில்லை.',
        },
        {
          q: 'யார் யாருக்குக் கட்டணம் செலுத்துவார்கள்?',
          a: 'அது ஒவ்வொன்றுக்கும் தனியாக முடிவாகும்: வளாகம் தரும் கட்டணம், இயக்குபவர் தரும் வாடகை, வசூலில் பங்கு, அல்லது செலவை ஏற்கும் விளம்பரதாரர்.',
        },
        {
          q: 'யாராவது விழுந்தால் யார் பொறுப்பு?',
          a: 'முதல் நாளுக்கு முன்பே வளாகம், இயக்குபவர், காப்பீட்டு நிறுவனங்கள் ஆகியோர் எழுத்து வடிவில் முடிவு செய்ய வேண்டும். விளையாட்டுத் தளத்திற்கான பாதுகாப்பு விதிகளை நாங்கள் தருகிறோம்; காப்பீடு அல்லது சட்ட ஆலோசனை தருவதில்லை.',
        },
        {
          q: 'திறக்க எவ்வளவு காலம் ஆகும்?',
          a: 'டிவியுடன் ஒரு வார இறுதிக்குக் குறைந்த தயாரிப்பே போதும். LED சுவருக்குத் திரை வழங்குநரும் கட்டட அனுமதிகளும் தீர்மானிக்கும். இட ஆய்வுக்குப் பிறகே கால அட்டவணை தருகிறோம்.',
        },
      ],
    },
    form: {
      title: 'வளாகத்திற்கு முன்மொழிவு கேளுங்கள்',
      lead: 'கட்டடத்தில் எந்த இடம், எவ்வளவு பரப்பு, எந்தத் தேதிகள் என்பதைச் சொல்லுங்கள்.',
    },
  },
};
