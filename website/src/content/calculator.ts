import type { Local } from '../i18n';
import type { InputKey, Level, Model } from '../lib/calculator';

interface Field {
  readonly name: string;
  readonly hint?: string;
}
interface CalculatorText {
  readonly hero: { title: string; lead: string };
  readonly models: {
    readonly label: string;
    readonly of: Readonly<
      Record<
        Model,
        {
          name: string;
          line: string;
          /** Names that differ from `fields`. */
          fields: Partial<Record<InputKey, Field>>;
          /** What the level of demand changes. */
          sales: string;
        }
      >
    >;
  };
  readonly currency: string;
  readonly example: string;
  readonly changed: string;
  readonly reset: string;
  readonly groups: { sales: string; costs: string; investment: string };
  readonly fields: Readonly<Record<InputKey, Field>>;
  readonly faults: { number: string; minus: string; most: string; whole: string };
  readonly level: { label: string; note: string; of: Readonly<Record<Level, string>> };
  /** The three levels side by side, and what holds for all of them. */
  readonly result: {
    title: string;
    surplus: string;
    revenue: string;
    costs: string;
    annualRevenue: string;
    annualSurplus: string;
    payback: string;
    paybackNone: string;
    paybackZero: string;
    paybackLong: string;
    months: string;
    breakEven: string;
    breakEvenNone: string;
    breakEvenZero: string;
    year: string;
  };
  readonly keep: { print: string; copy: string; copied: string; failed: string };
  readonly how: { title: string; list: readonly (readonly [string, string])[] };
  readonly form: { title: string; lead: string };
  /** The short one on the home page. */
  readonly short: {
    costs: string;
    revenue: string;
    surplus: string;
    shortfall: string;
    payback: string;
    note: string;
    full: string;
    ask: string;
  };
  /** {model} {level} {revenue} {costs} {surplus} and the two parts after it. */
  readonly sentence: { surplus: string; short: string };
}

export const calculatorText: Local<CalculatorText> = {
  en: {
    hero: {
      title: 'Work out the business before you buy anything',
      lead: 'Enter your own prices, visitors and costs. They stay in your browser until you send an enquiry.',
    },
    models: {
      label: 'Which business do you have in mind?',
      of: {
        'gaming-centre': {
          name: 'Gaming station',
          line: 'Paid rounds in your venue or a rented corner',
          fields: {},
          sales: 'paid rounds',
        },
        'event-rental': {
          name: 'Event rental',
          line: 'One set of equipment, booked by the event',
          fields: {
            price: { name: 'Price per event' },
            staff: { name: 'Operators and helpers' },
            venue: { name: 'Storage' },
            other: { name: 'Transport and other costs' },
          },
          sales: 'events',
        },
        'school-installation': {
          name: 'School programme',
          line: 'Class sessions at schools, paid by the session',
          fields: {
            price: { name: 'Price per class session' },
            stations: { name: 'Sets in use at the same time' },
            sessionsPerDay: { name: 'Paid class sessions per set and day' },
            daysPerMonth: { name: 'School days per month' },
            staff: { name: 'Operators and trainers' },
            venue: { name: 'Office or storage' },
            other: { name: 'Transport and other costs' },
          },
          sales: 'class sessions',
        },
        'mall-attraction': {
          name: 'Mall attraction',
          line: 'Paid rounds on rented floor space',
          fields: {
            venue: { name: 'Rent or revenue share to the mall' },
            staff: { name: 'Operators, all shifts' },
          },
          sales: 'paid rounds',
        },
      },
    },
    currency: 'Currency',
    example:
      'Example figures, made up to show how it works. They are not market data, not our prices and not a forecast.',
    changed: 'These are your own figures.',
    reset: 'Back to the example figures',
    groups: {
      sales: 'What comes in',
      costs: 'What it costs each month',
      investment: 'What you pay once',
    },
    fields: {
      price: { name: 'Price per round' },
      sessionsPerDay: { name: 'Paid rounds per station and day' },
      eventsPerMonth: { name: 'Events per month' },
      daysPerMonth: { name: 'Open days per month' },
      stations: { name: 'Number of stations' },
      staff: { name: 'Staff' },
      venue: { name: 'Rent and electricity' },
      rental: { name: 'Hired equipment', hint: 'Only if you hire instead of buying' },
      software: { name: 'Software licence', hint: 'Not fixed yet. Agreed with each partner' },
      maintenance: { name: 'Maintenance and repairs' },
      marketing: { name: 'Marketing' },
      other: { name: 'Other costs' },
      investment: {
        name: 'Equipment and setup, in total',
        hint: 'Screens, devices, sound, floor, transport cases',
      },
    },
    faults: {
      number: 'Please enter a number. Until then we count 0.',
      minus: 'This cannot be below zero. We count 0.',
      most: 'We count {n}, the most this page allows.',
      whole: 'Only whole numbers. We count {n}.',
    },
    level: {
      label: 'Demand',
      note: 'Low counts 60\u00a0% of the {sales} you entered, high counts 130\u00a0%. Rent and wages stay the same, so plan with the low one.',
      of: { low: 'Low', expected: 'Expected', high: 'High' },
    },
    result: {
      title: 'What is left each month',
      surplus: 'Operating surplus',
      revenue: 'Revenue',
      costs: 'Costs',
      annualRevenue: 'Revenue in a year',
      annualSurplus: 'Surplus in a year',
      payback: 'Equipment paid for after',
      paybackNone: 'Never at this level',
      paybackZero: 'No cost entered',
      paybackLong: 'More than ten years',
      months: '{n} months',
      breakEven: 'Needed to cover the costs',
      breakEvenNone: 'These figures bring in no money, so no number of visitors covers the costs.',
      breakEvenZero: 'No monthly costs entered.',
      year: 'A year is counted as twelve such months. Real years have seasons.',
    },
    keep: {
      print: 'Print or save as PDF',
      copy: 'Copy a link to this calculation',
      copied: 'The link is copied. It holds your figures; they are not stored with us.',
      failed: 'Copying did not work. Here is the link:',
    },
    how: {
      title: 'How it is calculated',
      list: [
        ['Revenue', 'Price x rounds a day x open days x stations, or price x events in the month.'],
        ['Operating surplus', 'Revenue minus all monthly costs.'],
        [
          'Break-even',
          'Monthly costs divided by what one daily round, or one event, brings in over a month.',
        ],
        ['Equipment payback', 'Equipment and setup divided by the monthly surplus.'],
        [
          'Not included',
          'Taxes, loan costs and the wear of the equipment. If you run it yourself, enter your own pay under staff.',
        ],
      ],
    },
    form: {
      title: 'Go through these figures with us',
      lead: 'Your calculation goes with the enquiry. We review it with you and suggest a first step.',
    },
    short: {
      costs: 'Operating expenses per month',
      revenue: 'Estimated monthly revenue',
      surplus: 'Estimated operating surplus',
      shortfall: 'Estimated shortfall per month',
      payback: 'Estimated equipment payback',
      note: 'Illustrative assumptions, not guaranteed earnings. The starting figures are made up; put in your own.',
      full: 'Open the complete calculator',
      ask: 'Discuss these figures',
    },
    sentence: {
      surplus:
        '{model}, demand: {level}. {revenue} revenue less {costs} costs leaves {surplus} a month before tax and financing.',
      short:
        '{model}, demand: {level}. {revenue} revenue against {costs} costs: {surplus} are missing each month.',
    },
  },
  ta: {
    hero: {
      title: 'எதையும் வாங்கும் முன் தொழிலைக் கணக்கிட்டுப் பாருங்கள்',
      lead: 'உங்கள் விலை, வருகை, செலவுகளை உள்ளிடுங்கள். கோரிக்கையை அனுப்பும் வரை அவை உங்கள் உலாவியிலேயே இருக்கும்.',
    },
    models: {
      label: 'எந்தத் தொழிலைப் பற்றி யோசிக்கிறீர்கள்?',
      of: {
        'gaming-centre': {
          name: 'விளையாட்டு நிலையம்',
          line: 'சொந்த இடத்திலோ வாடகை இடத்திலோ கட்டணச் சுற்றுகள்',
          fields: {},
          sales: 'சுற்றுகளில்',
        },
        'event-rental': {
          name: 'நிகழ்ச்சி வாடகை',
          line: 'ஒரே உபகரணத் தொகுப்பு, நிகழ்ச்சிக்கு இவ்வளவு என்ற கட்டணத்தில்',
          fields: {
            price: { name: 'ஒரு நிகழ்ச்சிக்கான கட்டணம்' },
            staff: { name: 'ஆபரேட்டர்கள், உதவியாளர்கள்' },
            venue: { name: 'உபகரணங்களை வைக்கும் இடம்' },
            other: { name: 'போக்குவரத்து, பிற செலவுகள்' },
          },
          sales: 'நிகழ்ச்சிகளில்',
        },
        'school-installation': {
          name: 'பள்ளித் திட்டம்',
          line: 'பள்ளிகளில் வகுப்பு அமர்வுகள், அமர்வுக்கு இவ்வளவு என்ற கட்டணத்தில்',
          fields: {
            price: { name: 'ஒரு வகுப்பு அமர்வுக்கான கட்டணம்' },
            stations: { name: 'ஒரே நேரத்தில் பயன்படும் தொகுப்புகள்' },
            sessionsPerDay: { name: 'ஒரு தொகுப்பில் நாளொன்றுக்குக் கட்டண அமர்வுகள்' },
            daysPerMonth: { name: 'மாதத்தில் பள்ளி நாட்கள்' },
            staff: { name: 'ஆபரேட்டர்கள், பயிற்றுநர்கள்' },
            venue: { name: 'அலுவலகம் அல்லது வைப்பிடம்' },
            other: { name: 'போக்குவரத்து, பிற செலவுகள்' },
          },
          sales: 'அமர்வுகளில்',
        },
        'mall-attraction': {
          name: 'வணிக வளாகப் பொழுதுபோக்கு',
          line: 'வளாகத்தின் வாடகை இடத்தில் கட்டணச் சுற்றுகள்',
          fields: {
            venue: { name: 'வளாகத்திற்கான வாடகை அல்லது வருவாய்ப் பங்கு' },
            staff: { name: 'ஆபரேட்டர்கள், எல்லா நேரப் பணிகளுக்கும்' },
          },
          sales: 'சுற்றுகளில்',
        },
      },
    },
    currency: 'நாணயம்',
    example:
      'கணக்கிடும் முறையைக் காட்ட நாங்களே எழுதிய மாதிரி எண்கள். சந்தைத் தரவுகளோ, எங்கள் விலைகளோ, முன்கணிப்போ அல்ல.',
    changed: 'இவை உங்கள் சொந்த எண்கள்.',
    reset: 'மாதிரி எண்களுக்குத் திரும்ப',
    groups: {
      sales: 'வரவு',
      costs: 'மாதாந்திரச் செலவுகள்',
      investment: 'ஒருமுறை செலவு',
    },
    fields: {
      price: { name: 'ஒரு சுற்றுக்கான கட்டணம்' },
      sessionsPerDay: { name: 'ஒரு நிலையத்தில் நாளொன்றுக்குக் கட்டணச் சுற்றுகள்' },
      eventsPerMonth: { name: 'மாதத்திற்கு நிகழ்ச்சிகள்' },
      daysPerMonth: { name: 'மாதத்தில் திறந்திருக்கும் நாட்கள்' },
      stations: { name: 'நிலையங்களின் எண்ணிக்கை' },
      staff: { name: 'ஊழியர்கள்' },
      venue: { name: 'இட வாடகை, மின்சாரம்' },
      rental: { name: 'வாடகை உபகரணங்கள்', hint: 'வாங்காமல் வாடகைக்கு எடுத்தால் மட்டும்' },
      software: {
        name: 'மென்பொருள் உரிமம்',
        hint: 'விலை இன்னும் முடிவாகவில்லை. ஒவ்வொரு கூட்டாளருடனும் பேசப்படும்',
      },
      maintenance: { name: 'பராமரிப்பு, பழுதுபார்ப்பு' },
      marketing: { name: 'விளம்பரம்' },
      other: { name: 'பிற செலவுகள்' },
      investment: {
        name: 'உபகரணங்களும் நிறுவலும், மொத்தமாக',
        hint: 'திரைகள், சாதனங்கள், ஒலி அமைப்பு, தரை விரிப்பு, எடுத்துச் செல்லும் பெட்டிகள்',
      },
    },
    faults: {
      number: 'ஓர் எண்ணை உள்ளிடவும். அதுவரை 0 எனக் கணக்கிடுகிறோம்.',
      minus: 'பூஜ்ஜியத்திற்குக் குறைவாக இருக்க முடியாது. 0 எனக் கணக்கிடுகிறோம்.',
      most: 'இந்தப் பக்கம் ஏற்கும் அதிக அளவான {n} எனக் கணக்கிடுகிறோம்.',
      whole: 'முழு எண்கள் மட்டும். {n} எனக் கணக்கிடுகிறோம்.',
    },
    level: {
      label: 'தேவை அளவு',
      note: 'குறைவு என்பது நீங்கள் உள்ளிட்ட {sales} 60\u00a0%, அதிகம் என்பது 130\u00a0%. வாடகையும் சம்பளமும் மாறுவதில்லை; எனவே குறைந்த அளவைக் கொண்டு திட்டமிடுங்கள்.',
      of: { low: 'குறைவு', expected: 'எதிர்பார்ப்பு', high: 'அதிகம்' },
    },
    result: {
      title: 'மாதந்தோறும் மிஞ்சுவது',
      surplus: 'செயல்பாட்டு உபரி',
      revenue: 'வருவாய்',
      costs: 'செலவுகள்',
      annualRevenue: 'ஓர் ஆண்டு வருவாய்',
      annualSurplus: 'ஓர் ஆண்டு உபரி',
      payback: 'உபகரணச் செலவு திரும்பும் காலம்',
      paybackNone: 'இந்த அளவில் திரும்பாது',
      paybackZero: 'செலவு உள்ளிடப்படவில்லை',
      paybackLong: 'பத்து ஆண்டுகளுக்கு மேல்',
      months: '{n} மாதங்கள்',
      breakEven: 'செலவை ஈடுகட்டத் தேவை',
      breakEvenNone: 'இந்த எண்களில் வருவாய் எதுவும் இல்லை. எத்தனை பேர் வந்தாலும் செலவை ஈடுகட்ட முடியாது.',
      breakEvenZero: 'மாதாந்திரச் செலவு எதுவும் உள்ளிடப்படவில்லை.',
      year: 'இதைப் போன்ற பன்னிரண்டு மாதங்கள் ஓர் ஆண்டாகக் கணக்கிடப்படுகின்றன. உண்மையான ஆண்டில் பருவ மாற்றங்கள் இருக்கும்.',
    },
    keep: {
      print: 'அச்சிட அல்லது PDF ஆகச் சேமிக்க',
      copy: 'இந்தக் கணக்கீட்டின் இணைப்பை நகலெடுக்க',
      copied: 'இணைப்பு நகலெடுக்கப்பட்டது. உங்கள் எண்கள் அதில் உள்ளன; எங்களிடம் சேமிக்கப்படுவதில்லை.',
      failed: 'நகலெடுக்க முடியவில்லை. இணைப்பு இதோ:',
    },
    how: {
      title: 'எப்படிக் கணக்கிடப்படுகிறது',
      list: [
        [
          'வருவாய்',
          'கட்டணம் x ஒரு நாளின் சுற்றுகள் x திறந்திருக்கும் நாட்கள் x நிலையங்கள்; அல்லது கட்டணம் x மாத நிகழ்ச்சிகள்.',
        ],
        ['செயல்பாட்டு உபரி', 'வருவாயிலிருந்து எல்லா மாதாந்திரச் செலவுகளையும் கழித்தால் கிடைப்பது.'],
        [
          'செலவை ஈடுகட்டும் அளவு',
          'மாதாந்திரச் செலவுகளை, தினமும் ஒரு சுற்று அல்லது ஒரு நிகழ்ச்சி மாதத்தில் தரும் தொகையால் வகுத்தால் கிடைப்பது.',
        ],
        ['உபகரணச் செலவு திரும்பும் காலம்', 'உபகரண, நிறுவல் செலவை மாத உபரியால் வகுத்தால் கிடைப்பது.'],
        [
          'சேர்க்கப்படாதவை',
          'வரிகள், கடன் செலவு, உபகரணங்களின் தேய்மானம். நீங்களே நடத்தினால், உங்கள் சொந்தச் சம்பளத்தை ஊழியர்கள் பகுதியில் சேருங்கள்.',
        ],
      ],
    },
    form: {
      title: 'இந்த எண்களை எங்களுடன் சேர்ந்து பாருங்கள்',
      lead: 'உங்கள் கணக்கீடும் இந்தக் கோரிக்கையுடன் அனுப்பப்படும். அதை உங்களுடன் சேர்ந்து பார்த்து, முதல் படியைப் பரிந்துரைக்கிறோம்.',
    },
    short: {
      costs: 'மாதாந்திர இயக்கச் செலவுகள்',
      revenue: 'உத்தேச மாத வருவாய்',
      surplus: 'உத்தேச இயக்க உபரி',
      shortfall: 'உத்தேச மாதப் பற்றாக்குறை',
      payback: 'உபகரண முதலீடு திரும்பும் காலம்',
      note: 'இவை விளக்கத்திற்கான அனுமானங்கள்; உறுதியளிக்கப்பட்ட வருமானம் அல்ல. தொடக்க எண்கள் எடுத்துக்காட்டுகளே; உங்கள் எண்களை இடுங்கள்.',
      full: 'முழுக் கணிப்பானைத் திறக்க',
      ask: 'இந்த எண்களைப் பற்றிப் பேச',
    },
    sentence: {
      surplus:
        '{model}, தேவை அளவு: {level}. மாத வருவாய் {revenue}, செலவுகள் {costs}; வரிக்கும் கடன் செலவுக்கும் முன் மிஞ்சுவது {surplus}.',
      short:
        '{model}, தேவை அளவு: {level}. மாத வருவாய் {revenue}, செலவுகள் {costs}; பற்றாக்குறை {surplus}.',
    },
  },
};
