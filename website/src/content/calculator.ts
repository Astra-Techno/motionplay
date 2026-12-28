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
  readonly groups: { sales: string; costs: string; investment: string; costsHint: string };
  readonly fields: Readonly<Record<InputKey, Field>>;
  readonly faults: { number: string; minus: string; most: string; whole: string };
  readonly level: { label: string; note: string; of: Readonly<Record<Level, string>> };
  readonly result: {
    title: string;
    none: string;
    short: string;
    perMonth: string;
    revenue: string;
    costs: string;
    breakEven: string;
    breakEvenNone: string;
    breakEvenZero: string;
    payback: string;
    paybackNone: string;
    paybackZero: string;
    paybackLong: string;
    months: string;
    fixed: string;
  };
  readonly three: {
    title: string;
    lead: string;
    share: string;
    rows: {
      revenue: string;
      costs: string;
      surplus: string;
      annualRevenue: string;
      annualSurplus: string;
      payback: string;
    };
    never: string;
    none: string;
    honest: string;
  };
  readonly keep: { print: string; copy: string; copied: string; failed: string; note: string };
  readonly how: {
    title: string;
    lead: string;
    list: readonly { name: string; text: string }[];
    missing: { title: string; list: readonly { name: string; text: string }[] };
  };
  readonly form: { title: string; lead: string };
  /** {model} {level} {revenue} {costs} {surplus} and the two parts after it. */
  readonly sentence: { surplus: string; short: string };
}

export const calculatorText: Local<CalculatorText> = {
  en: {
    hero: {
      title: 'Work out the business before you buy anything',
      lead: 'Enter your own prices, visitors and costs. The page shows what is left each month, how much business covers the costs and how long the equipment takes to pay for itself.',
    },
    models: {
      label: 'Which business do you have in mind?',
      of: {
        'gaming-centre': {
          name: 'Gaming station',
          line: 'Paid rounds in a venue of your own or in a rented corner',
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
          line: 'Paid rounds on rented floor space with many people passing',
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
      'The fields start with example figures. We made them up to show how the calculation works. They are not market data, not our prices and not a forecast.',
    changed: 'These are your own figures.',
    reset: 'Back to the example figures',
    groups: {
      sales: 'What comes in',
      costs: 'What it costs each month',
      investment: 'What you pay once',
      costsHint: 'Costs that arise whether many people come or few.',
    },
    fields: {
      price: { name: 'Price per round' },
      sessionsPerDay: { name: 'Paid rounds per station and day' },
      eventsPerMonth: { name: 'Events per month' },
      daysPerMonth: { name: 'Open days per month', hint: '0 to 31' },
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
      note: 'Low counts 60\u00a0% of the {sales} you entered, high counts 130\u00a0%. The costs stay the same.',
      of: { low: 'Low', expected: 'Expected', high: 'High' },
    },
    result: {
      title: 'Left over each month',
      none: 'Income and costs are equal. Nothing is left over.',
      short: 'Missing each month',
      perMonth: 'a month',
      revenue: 'Revenue',
      costs: 'Costs',
      breakEven: 'Needed to cover the costs',
      breakEvenNone: 'These figures bring in nothing, so no number of visitors covers the costs.',
      breakEvenZero: 'No monthly costs entered.',
      payback: 'Equipment paid for',
      paybackNone: 'Never at this level of demand. No surplus is left to pay for it.',
      paybackZero: 'No equipment cost entered.',
      paybackLong: 'After more than ten years',
      months: 'After {n} months',
      fixed: 'if every month is like this one',
    },
    three: {
      title: 'The same business in a weak, a normal and a strong month',
      lead: 'Plan with the weak month. Rent and wages are due in that month too.',
      share: '{n} of your figure',
      rows: {
        revenue: 'Revenue',
        costs: 'Costs',
        surplus: 'Operating surplus',
        annualRevenue: 'Revenue in a year',
        annualSurplus: 'Operating surplus in a year',
        payback: 'Equipment paid for',
      },
      never: 'Not at this level',
      none: 'No cost entered',
      honest: 'A year is counted as twelve months like the one above. Real years have seasons.',
    },
    keep: {
      print: 'Print or save as PDF',
      copy: 'Copy a link to this calculation',
      copied: 'The link is copied. It holds your figures; they are not stored with us.',
      failed: 'Copying did not work. Here is the link:',
      note: 'Your figures stay in your browser until you send an enquiry.',
    },
    how: {
      title: 'How it is calculated',
      lead: 'Four simple steps that you can check with a pocket calculator.',
      list: [
        {
          name: 'Revenue',
          text: 'Price x paid rounds per station and day x open days x stations. For event rental: price x events in the month.',
        },
        {
          name: 'Operating surplus',
          text: 'Revenue minus all monthly costs. Below zero, money is missing each month.',
        },
        {
          name: 'Break-even',
          text: 'Monthly costs divided by what one daily round, or one event, brings in over a month. Rounded up to a whole number.',
        },
        {
          name: 'Equipment payback',
          text: 'Equipment and setup divided by the monthly surplus. Without a surplus there is no payback.',
        },
      ],
      missing: {
        title: 'What is not included',
        list: [
          { name: 'Taxes', text: 'GST, VAT, sales tax and income tax are not deducted.' },
          { name: 'Financing', text: 'Interest and instalments of a loan come on top.' },
          {
            name: 'Depreciation',
            text: 'Screens and devices lose value and are replaced one day.',
          },
          {
            name: 'Your own time',
            text: 'If you run the station yourself, enter what you would pay someone else under staff.',
          },
        ],
      },
    },
    form: {
      title: 'Go through these figures with us',
      lead: 'Your calculation goes with the enquiry, so the conversation starts with your numbers. We tell you openly what we can confirm and what has to be tried first.',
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
      lead: 'உங்கள் விலை, வருகை, செலவுகளை உள்ளிடுங்கள். மாதந்தோறும் எவ்வளவு மிஞ்சும், செலவை ஈடுகட்ட எவ்வளவு வணிகம் தேவை, உபகரணச் செலவு எவ்வளவு காலத்தில் திரும்பும் என்பதை இந்தப் பக்கம் காட்டும்.',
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
            staff: { name: 'இயக்குநர்கள், உதவியாளர்கள்' },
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
            staff: { name: 'இயக்குநர்கள், பயிற்றுநர்கள்' },
            venue: { name: 'அலுவலகம் அல்லது வைப்பிடம்' },
            other: { name: 'போக்குவரத்து, பிற செலவுகள்' },
          },
          sales: 'அமர்வுகளில்',
        },
        'mall-attraction': {
          name: 'வணிக வளாக ஈர்ப்பு',
          line: 'பலர் கடந்து செல்லும் வாடகை இடத்தில் கட்டணச் சுற்றுகள்',
          fields: {
            venue: { name: 'வளாகத்திற்கான வாடகை அல்லது வருவாய்ப் பங்கு' },
            staff: { name: 'இயக்குநர்கள், எல்லா நேரப் பணிகளுக்கும்' },
          },
          sales: 'சுற்றுகளில்',
        },
      },
    },
    currency: 'நாணயம்',
    example:
      'தொடக்கத்தில் மாதிரி எண்கள் உள்ளன. கணக்கிடும் முறையைக் காட்ட நாங்களே எழுதியவை அவை. சந்தைத் தரவுகளோ, எங்கள் விலைகளோ, முன்கணிப்போ அல்ல.',
    changed: 'இவை உங்கள் சொந்த எண்கள்.',
    reset: 'மாதிரி எண்களுக்குத் திரும்ப',
    groups: {
      sales: 'வரவு',
      costs: 'மாதாந்திரச் செலவுகள்',
      investment: 'ஒருமுறை செலவு',
      costsHint: 'பலர் வந்தாலும் சிலர் வந்தாலும் ஏற்படும் செலவுகள்.',
    },
    fields: {
      price: { name: 'ஒரு சுற்றுக்கான கட்டணம்' },
      sessionsPerDay: { name: 'ஒரு நிலையத்தில் நாளொன்றுக்குக் கட்டணச் சுற்றுகள்' },
      eventsPerMonth: { name: 'மாதத்திற்கு நிகழ்ச்சிகள்' },
      daysPerMonth: { name: 'மாதத்தில் திறந்திருக்கும் நாட்கள்', hint: '0 முதல் 31' },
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
      note: 'குறைவு என்பது நீங்கள் உள்ளிட்ட {sales} 60\u00a0%, அதிகம் என்பது 130\u00a0%. செலவுகள் மாறுவதில்லை.',
      of: { low: 'குறைவு', expected: 'எதிர்பார்ப்பு', high: 'அதிகம்' },
    },
    result: {
      title: 'மாதந்தோறும் மிஞ்சுவது',
      none: 'வரவும் செலவும் சமம். எதுவும் மிஞ்சாது.',
      short: 'மாதந்தோறும் பற்றாக்குறை',
      perMonth: 'மாதத்திற்கு',
      revenue: 'வருவாய்',
      costs: 'செலவுகள்',
      breakEven: 'செலவை ஈடுகட்டத் தேவை',
      breakEvenNone: 'இந்த எண்களில் வருவாய் எதுவும் இல்லை. எத்தனை பேர் வந்தாலும் செலவை ஈடுகட்ட முடியாது.',
      breakEvenZero: 'மாதாந்திரச் செலவு எதுவும் உள்ளிடப்படவில்லை.',
      payback: 'உபகரணச் செலவு திரும்பும் காலம்',
      paybackNone: 'இந்தத் தேவை அளவில் திரும்பாது. அதற்கான உபரி எதுவும் இல்லை.',
      paybackZero: 'உபகரணச் செலவு உள்ளிடப்படவில்லை.',
      paybackLong: 'பத்து ஆண்டுகளுக்கு மேல்',
      months: '{n} மாதங்கள்',
      fixed: 'ஒவ்வொரு மாதமும் இதே போல் இருந்தால்',
    },
    three: {
      title: 'ஒரே தொழில்: மந்தமான, வழக்கமான, நல்ல மாதங்களில்',
      lead: 'மந்தமான மாதத்தைக் கொண்டு திட்டமிடுங்கள். அந்த மாதத்திலும் வாடகையும் சம்பளமும் தர வேண்டியிருக்கும்.',
      share: 'உங்கள் எண்ணில் {n}',
      rows: {
        revenue: 'வருவாய்',
        costs: 'செலவுகள்',
        surplus: 'செயல்பாட்டு உபரி',
        annualRevenue: 'ஓர் ஆண்டு வருவாய்',
        annualSurplus: 'ஓர் ஆண்டு செயல்பாட்டு உபரி',
        payback: 'உபகரணச் செலவு திரும்பும் காலம்',
      },
      never: 'இந்த அளவில் திரும்பாது',
      none: 'செலவு உள்ளிடப்படவில்லை',
      honest:
        'மேலே உள்ளதைப் போன்ற பன்னிரண்டு மாதங்கள் ஓர் ஆண்டாகக் கணக்கிடப்படுகின்றன. உண்மையான ஆண்டில் பருவ மாற்றங்கள் இருக்கும்.',
    },
    keep: {
      print: 'அச்சிட அல்லது PDF ஆகச் சேமிக்க',
      copy: 'இந்தக் கணக்கீட்டின் இணைப்பை நகலெடுக்க',
      copied: 'இணைப்பு நகலெடுக்கப்பட்டது. உங்கள் எண்கள் அதில் உள்ளன; எங்களிடம் சேமிக்கப்படுவதில்லை.',
      failed: 'நகலெடுக்க முடியவில்லை. இணைப்பு இதோ:',
      note: 'நீங்கள் கேள்வியை அனுப்பும் வரை உங்கள் எண்கள் உங்கள் உலாவியிலேயே இருக்கும்.',
    },
    how: {
      title: 'எப்படிக் கணக்கிடப்படுகிறது',
      lead: 'சாதாரணக் கால்குலேட்டரில் நீங்களே சரிபார்க்கக்கூடிய நான்கு எளிய படிகள்.',
      list: [
        {
          name: 'வருவாய்',
          text: 'கட்டணம் x ஒரு நிலையத்தில் நாளொன்றுக்குச் சுற்றுகள் x திறந்திருக்கும் நாட்கள் x நிலையங்கள். நிகழ்ச்சி வாடகைக்கு: கட்டணம் x அந்த மாத நிகழ்ச்சிகள்.',
        },
        {
          name: 'செயல்பாட்டு உபரி',
          text: 'வருவாயிலிருந்து எல்லா மாதாந்திரச் செலவுகளையும் கழித்தால் கிடைப்பது. பூஜ்ஜியத்திற்குக் கீழ் சென்றால் மாதந்தோறும் பற்றாக்குறை.',
        },
        {
          name: 'செலவை ஈடுகட்டும் அளவு',
          text: 'மாதாந்திரச் செலவுகளை, தினமும் ஒரு சுற்று அல்லது ஒரு நிகழ்ச்சி மாதத்தில் தரும் தொகையால் வகுத்தால் கிடைப்பது. அடுத்த முழு எண்ணுக்கு உயர்த்தப்படுகிறது.',
        },
        {
          name: 'உபகரணச் செலவு திரும்பும் காலம்',
          text: 'உபகரண, நிறுவல் செலவை மாத உபரியால் வகுத்தால் கிடைப்பது. உபரி இல்லையென்றால் செலவு திரும்பாது.',
        },
      ],
      missing: {
        title: 'கணக்கில் சேர்க்கப்படாதவை',
        list: [
          { name: 'வரிகள்', text: 'GST, VAT, விற்பனை வரி, வருமான வரி கழிக்கப்படவில்லை.' },
          { name: 'கடன் செலவு', text: 'கடனுக்கான வட்டியும் தவணைகளும் தனி.' },
          {
            name: 'தேய்மானம்',
            text: 'திரைகளும் சாதனங்களும் மதிப்பிழக்கும்; ஒரு நாள் மாற்ற வேண்டியிருக்கும்.',
          },
          {
            name: 'உங்கள் சொந்த உழைப்பு',
            text: 'நிலையத்தை நீங்களே நடத்தினால், வேறொருவருக்குத் தரக்கூடிய சம்பளத்தை ஊழியர்கள் பகுதியில் சேருங்கள்.',
          },
        ],
      },
    },
    form: {
      title: 'இந்த எண்களை எங்களுடன் சேர்ந்து பாருங்கள்',
      lead: 'உங்கள் கணக்கீடு கேள்வியுடன் சேர்ந்து வரும்; எனவே உரையாடல் உங்கள் எண்களிலிருந்தே தொடங்கும். எதை உறுதியாகச் சொல்ல முடியும், எதை முதலில் முயன்று பார்க்க வேண்டும் என்பதை வெளிப்படையாகச் சொல்வோம்.',
    },
    sentence: {
      surplus:
        '{model}, தேவை அளவு: {level}. மாத வருவாய் {revenue}, செலவுகள் {costs}; வரிக்கும் கடன் செலவுக்கும் முன் மிஞ்சுவது {surplus}.',
      short:
        '{model}, தேவை அளவு: {level}. மாத வருவாய் {revenue}, செலவுகள் {costs}; பற்றாக்குறை {surplus}.',
    },
  },
};
