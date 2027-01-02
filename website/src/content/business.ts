import { counted } from '../catalogue';
import type { Local } from '../i18n';
import type { Model } from '../lib/calculator';
import type { PartnerId } from '../nav';
import type { Asked } from './faq';
import type { ConfigId } from './hardware';

export const businessIds = [
  'rental',
  'station',
  'school',
  'mall',
  'distribution',
  'installation',
] as const;
export type BusinessId = (typeof businessIds)[number];
interface Link {
  readonly page: PartnerId;
  /** The example it is counted with; `own` when that is their customer's sum and not theirs. */
  readonly model: Model;
  readonly own: boolean;
  /** Preset in the enquiry form. */
  readonly solution: string;
  readonly category: string;
  readonly image: string;
  readonly keep: string;
  readonly configs: readonly ConfigId[];
}
/** Where a model goes on: partner page, figures, enquiry; and its picture. */
export const businessLinks: Readonly<Record<BusinessId, Link>> = {
  rental: {
    page: 'event-partner',
    model: 'event-rental',
    own: true,
    solution: 'event-partner',
    category: 'entrepreneur',
    image: 'scene-events',
    keep: '50% 48%',
    configs: ['station', 'arena'],
  },
  station: {
    page: 'operator',
    model: 'gaming-centre',
    own: true,
    solution: 'operator',
    category: 'entrepreneur',
    image: 'scene-play-areas',
    keep: '50% 45%',
    configs: ['station'],
  },
  school: {
    page: 'installation',
    model: 'school-installation',
    own: true,
    solution: 'schools',
    category: 'entrepreneur',
    image: 'scene-schools',
    keep: '50% 42%',
    configs: ['station'],
  },
  mall: {
    page: 'operator',
    model: 'mall-attraction',
    own: true,
    solution: 'malls',
    category: 'entrepreneur',
    image: 'scene-malls',
    keep: '50% 45%',
    configs: ['mega'],
  },
  distribution: {
    page: 'distributor',
    model: 'gaming-centre',
    own: false,
    solution: 'distributor',
    category: 'distributor',
    image: 'config-arena',
    keep: '50% 40%',
    configs: ['station', 'arena', 'mega'],
  },
  installation: {
    page: 'installation',
    model: 'mall-attraction',
    own: false,
    solution: 'installation',
    category: 'installer',
    image: 'config-mega',
    keep: '40% 45%',
    configs: ['arena', 'mega'],
  },
};

interface Named {
  readonly name: string;
  readonly text: string;
}
interface ModelText {
  readonly name: string;
  /** In the table: how it is paid, people to run it, and what one should have already. */
  readonly short: readonly [string, string, string];
  readonly lead: string;
  /** Customers, revenue, equipment, space, staff, what decides it. */
  readonly row: readonly [string, string, string, string, string, string];
  readonly process: readonly Named[];
  readonly support: string;
}
interface BusinessText {
  readonly hero: {
    readonly title: string;
    readonly lead: string;
    readonly alt: string;
    readonly go: string;
    readonly calculate: string;
    readonly facts: readonly (readonly [string, string])[];
  };
  readonly compare: {
    readonly title: string;
    readonly lead: string;
    /** Model, paid, set, people, fits when you have. */
    readonly heads: readonly [string, string, string, string, string];
    readonly open: string;
    readonly note: string;
  };
  readonly models: {
    readonly title: string;
    readonly heads: readonly [string, string, string, string, string, string];
    readonly process: string;
    readonly support: string;
    readonly page: string;
    readonly calculate: string;
    readonly ask: string;
  };
  readonly sum: {
    readonly title: string;
    readonly text: string;
    /** For those who sell to operators. */
    readonly theirs: string;
    readonly send: string;
    readonly ask: string;
    readonly questions: readonly string[];
  };
  readonly of: Readonly<Record<BusinessId, ModelText>>;
  readonly steps: { title: string; lead: string; abroad: string; list: readonly Named[] };
  readonly status: { title: string; list: readonly (readonly [string, string])[] };
  readonly faq: { title: string; list: readonly Asked[] };
  readonly form: { title: string; lead: string };
}

export const business: Local<BusinessText> = {
  en: {
    hero: {
      title: 'Six business models for motion gaming',
      lead: 'From one portable set to a region of your own: what you need, what you do each day, and what we contribute.',
      alt: 'An operator with a tablet in a gaming corner, and somebody batting at the station behind',
      go: 'Compare the six models',
      calculate: 'Calculate your revenue',
      facts: [
        ['One set', 'is enough for the first customer'],
        ['3 x 3 metres', 'for a station, at your place or theirs'],
        ['One person', 'runs a station or a portable set'],
        ['A trial first', 'before either side commits'],
      ],
    },
    compare: {
      title: 'Which one is yours?',
      lead: 'The last column is the quickest answer: start from what you already have.',
      heads: ['Model', 'You are paid', 'You begin with', 'People', 'It fits when you have'],
      open: 'Look at this model',
      note: 'All six are proposals; terms are agreed with each partner. No model promises an income, and none is a franchise.',
    },
    models: {
      title: 'A closer look',
      heads: ['Customers', 'Revenue', 'Equipment', 'Space', 'Staff', 'What decides it'],
      process: 'The work, step by step',
      support: 'What we contribute',
      page: 'See the partner page',
      calculate: 'Calculate this model',
      ask: 'Ask about this model',
    },
    sum: {
      title: 'What you sell is time in front of the screen',
      text: 'Income follows the rounds that are paid for in a day, or the dates on which a customer books the whole set. Begin with the example and make it yours.',
      theirs:
        'You sell to operators and venues, so this is the sum your customer will do. Bring it to the first meeting.',
      send: 'Send my figures',
      ask: 'Find out before you buy',
      questions: [
        'How many people come on a Tuesday, not only on a Sunday?',
        'What does the place cost in a month when nobody comes?',
        'What happens on a booked day when a screen or a phone fails?',
      ],
    },
    of: {
      rental: {
        name: 'Portable event rental',
        short: ['Per event', 'One operator', 'A vehicle, and friends in the events trade'],
        row: [
          'Families, event planners, schools, companies',
          'A fee per event, extra hours, travel',
          'TV on a stand or projector with a portable screen, phone as camera, speaker, cases, spare phone',
          'At the customer’s: from 3 x 3 metres with a TV, 5 x 6 with projection',
          'One operator for each event, a helper for projection',
          'How many dates you fill in a month',
        ],
        lead: 'You take one set to weddings, birthdays, school days and company events, run it and bring it home again.',
        process: [
          {
            name: 'Booking',
            text: 'Ask for floor size, light, sockets and the way in. Agree on the hours.',
          },
          {
            name: 'Arrival',
            text: 'Set up screen and camera, mark the floor, play one round yourself.',
          },
          {
            name: 'Event',
            text: 'One operator invites guests and changes the game with the mood.',
          },
          { name: 'Departure', text: 'Pack against a list and note any damage.' },
        ],
        support:
          'Introduction to setup and operation, a checklist for the site, and answers while you prepare your first events.',
      },
      station: {
        name: 'Permanent gaming attraction',
        short: ['Per round', 'One attendant', 'A venue with people in it, or a corner to rent'],
        row: [
          'Families, teenagers and groups who are already there',
          'Paid rounds, passes, birthday packages',
          'TV fixed to a wall or heavy stand, phone on a fixed mount, speaker, floor marking, barrier',
          'From 3 x 3 metres for each station, and room for the queue',
          'One attendant for each station during opening hours',
          'Paid rounds on an ordinary weekday',
        ],
        lead: 'You run one or more stations that stay in place, in your own centre or in a rented corner of a café, sports hall or play area.',
        process: [
          { name: 'Opening', text: 'Switch on, check camera and light, play one round.' },
          {
            name: 'Selling',
            text: 'Sell rounds at your own counter. The software does not take payments.',
          },
          {
            name: 'Playing',
            text: 'Staff call the next player and keep children and bags behind the line.',
          },
          {
            name: 'Closing',
            text: 'Compare the number of rounds in the software with the till.',
          },
        ],
        support:
          'Help with the layout, an introduction for your staff, and software updates as agreed in the licence.',
      },
      school: {
        name: 'School installation',
        short: ['Per day, per year', 'You, by appointment', 'The trust of schools near you'],
        row: [
          'Kindergartens, primary schools, tuition centres, camps',
          'Activity days, installation, yearly service',
          'TV of the school or yours, phone on a stand, floor marking, Wi-Fi router if needed',
          'A classroom or hall of the school, 3 x 3 metres free',
          'You on demonstration and activity days; a teacher in daily use',
          'Trust of school heads, and the school calendar',
        ],
        lead: 'You bring movement-based learning into the schools of your area, first as an activity day, later as an installation that stays.',
        process: [
          {
            name: 'Showing it',
            text: 'A short session with one class and its teachers, without obligation.',
          },
          {
            name: 'Planning',
            text: 'Find the room, the time in the timetable and the supervision.',
          },
          {
            name: 'Session or installation',
            text: 'Run the day, or set up and show the teachers how to start it.',
          },
          {
            name: 'Staying in touch',
            text: 'Return each term, check the equipment, collect wishes for questions.',
          },
        ],
        support:
          'Material for the first meeting, an introduction to the learning activity, and camera privacy information for parents.',
      },
      mall: {
        name: 'Shopping mall entertainment',
        short: [
          'Per round, or by the season',
          'Two at busy times',
          'Experience with malls and crowds',
        ],
        row: [
          'Shoppers, mall management, sponsors',
          'Paid rounds, a seasonal fee from the mall, sponsored weeks',
          'Large screen or LED wall, computer, camera, sound, barriers, cable covers',
          'From about 6 x 8 metres in the atrium; a first weekend needs less',
          'One attendant, two at busy times; an AV company for LED',
          'Rent for the floor against paid rounds',
        ],
        lead: 'You run an attraction in the atrium, for a season or a festival weekend.',
        process: [
          {
            name: 'Agreement with the mall',
            text: 'Place, power, hours, noise limits, rent or share of revenue.',
          },
          {
            name: 'Installation',
            text: 'Outside opening hours. Electrical work and heavy structures by professionals.',
          },
          {
            name: 'Daily operation',
            text: 'Two people at busy times: one with the player, one with the queue.',
          },
          {
            name: 'Changing it',
            text: 'A cricket week, a dance weekend. The equipment stays, the game changes.',
          },
        ],
        support:
          'Planning of the site together, a check of screen and camera before opening, and a person to call during the first days.',
      },
      distribution: {
        name: 'Regional distribution',
        short: [
          'Margin and licence share',
          'You and a service person',
          'Customers in a region who know you',
        ],
        row: [
          'Operators, schools, venues and AV dealers in your region',
          'Margin on equipment and installation, a share of licences',
          'One set for demonstrations, spare phones and cables, a vehicle',
          'A place to demonstrate, 3 x 3 metres, and a small store',
          'Someone who sells and someone who can repair',
          'Your existing contacts and service people',
        ],
        lead: 'You build the market in a region and are the first person customers call.',
        process: [
          {
            name: 'Learning',
            text: 'Work with the product until you can set it up and explain it without us.',
          },
          { name: 'Demonstrating', text: 'Show it where people already know you.' },
          {
            name: 'Selling and installing',
            text: 'Quote, supply and set up, alone or with a local company.',
          },
          {
            name: 'First support',
            text: 'Answer everyday questions and pass software faults on to us.',
          },
        ],
        support:
          'Introduction, sales material in English and Tamil, joint first meetings, and a direct line for technical questions.',
      },
      installation: {
        name: 'AV installation partnership',
        short: ['Per project', 'Your own team', 'A company for displays, sound or lighting'],
        row: [
          'Malls, venues, showrooms and schools you already work for',
          'Planning, equipment, installation, maintenance',
          'Displays, projectors and LED walls of your own range, plus a device and a camera',
          'The customer’s site; a trial area of about 3 x 5 metres at yours',
          'Your technicians, and an electrician where LED is used',
          'Projects where a screen should do more',
        ],
        lead: 'You already sell and install displays, sound or lighting. This adds something people can do with the screen.',
        process: [
          {
            name: 'Site visit',
            text: 'Floor, sight lines, daylight, power, fixing points, noise.',
          },
          {
            name: 'Trial setup',
            text: 'Try screen, computer and camera together before you promise anything.',
          },
          { name: 'Installation', text: 'Mounting, cabling, camera, marking of the floor.' },
          {
            name: 'Handover',
            text: 'Show the staff how to start and close it, and agree on service visits.',
          },
        ],
        support:
          'Requirements for screen, camera and computer, a joint trial, and a contact who knows the software from the inside.',
      },
    },
    steps: {
      title: 'How a partnership begins',
      lead: 'Five steps, as we propose them. Either side can stop after each one.',
      abroad: 'Your company is outside India?',
      list: [
        {
          name: 'You write to us',
          text: 'Your town, what you do today and the model that interests you.',
        },
        {
          name: 'You play it yourself',
          text: 'A demonstration in person where possible, otherwise by video.',
        },
        {
          name: 'We look at figures and site',
          text: 'Your calculation, the floor, the light, the people who would run it.',
        },
        {
          name: 'We try it for a limited time',
          text: 'One place or a few events, until real numbers replace assumptions.',
        },
        {
          name: 'We put it in writing',
          text: 'Licence, price, region, support, duties, and how the agreement ends.',
        },
      ],
    },
    status: {
      title: 'What is ready, and what is not',
      list: [
        [
          'Ready',
          counted(
            '{Games} games in one Android app, as a preview version that runs without internet, and an exhibition mode with event name and logo. The setup we have used on real devices ourselves is a TV with a phone as the camera; the newest games have so far been tried only on computers.',
            'en',
          ),
        ],
        [
          'To be tried at each site',
          'Projection, LED walls and other cameras. They are designed for, not yet verified by us.',
        ],
        [
          'In preparation',
          'Commercial licence, price list and support packages. Until then we agree them case by case.',
        ],
        [
          'Planned, without a date',
          'More than one player at a time, accounts, licence activation, online payment, remote management and a distributor portal. Do not build a business plan on them.',
        ],
      ],
    },
    faq: {
      title: 'What founders ask',
      list: [
        {
          q: 'How much can I earn?',
          a: 'We do not name a figure, and you should be careful with anyone who does. Your place, your price and your costs decide. Try your own numbers in the calculator, including a month in which they do not add up.',
          link: { to: '/business/calculator/', text: 'Work it out with your own figures' },
        },
        {
          q: 'What does it cost to begin?',
          a: 'You buy or hire the equipment locally, to our requirements. A TV and an Android phone may already be yours. The licence has no fixed price yet; write to us with your model and we answer with a proposal.',
          link: { to: '/hardware/', text: 'What belongs to each configuration' },
        },
        {
          q: 'Can I speak to operators who already run it?',
          a: 'Not yet. We are choosing our first operators now. Early partners work with us directly and influence what is built next.',
        },
        {
          q: 'Do I need technical knowledge?',
          a: 'Not for a TV: you connect it, put a phone on a stand and start an app. Projection and LED walls need an AV professional, and an electrician where the power supply calls for one.',
        },
        {
          q: 'Which permits do I need?',
          a: 'That depends on the place and the country. Permits, insurance, entertainment tax and the rights for music of your own are the operator’s responsibility. Ask your local authority before you sign a rental contract.',
        },
      ],
    },
    form: {
      title: 'Tell us what you have in mind',
      lead: 'A few lines are enough. You talk directly to the people who build the software.',
    },
  },
  ta: {
    hero: {
      title: 'அசைவு விளையாட்டுத் தொழிலுக்கு ஆறு வணிக மாதிரிகள்',
      lead: 'எடுத்துச் செல்லும் ஒரே தொகுப்பு முதல் ஒரு பகுதி முழுவதும் வரை: உங்களுக்குத் தேவையானவை, அன்றாட வேலை, எங்கள் பங்கு.',
      alt: 'விளையாட்டு நிலையத்தின் முன் டேப்லெட்டுடன் நிற்கும் ஆபரேட்டர்; பின்னால் ஒருவர் பேட் செய்கிறார்',
      go: 'ஆறு மாதிரிகளையும் ஒப்பிட',
      calculate: 'வருவாயைக் கணக்கிட',
      facts: [
        ['ஒரே தொகுப்பு', 'முதல் வாடிக்கையாளருக்குப் போதும்'],
        ['3 x 3 மீட்டர்', 'ஒரு நிலையத்திற்கு; உங்கள் இடத்திலோ அவர்கள் இடத்திலோ'],
        ['ஒருவர்', 'ஒரு நிலையத்தையோ நடமாடும் தொகுப்பையோ இயக்கலாம்'],
        ['முதலில் சோதனை', 'இரு தரப்பும் முடிவு செய்யும் முன்'],
      ],
    },
    compare: {
      title: 'உங்களுக்கு எது பொருந்தும்?',
      lead: 'கடைசி நெடுவரிசையே விரைவான விடை: உங்களிடம் ஏற்கனவே உள்ளதிலிருந்து தொடங்குங்கள்.',
      heads: ['மாதிரி', 'கட்டணம் கிடைப்பது', 'தொடங்கும் அமைப்பு', 'ஆட்கள்', 'உங்களிடம் இவை இருந்தால்'],
      open: 'இந்த மாதிரியைப் பார்க்க',
      note: 'ஆறும் முன்மொழிவுகள்; விதிமுறைகள் ஒவ்வொரு கூட்டாளருடனும் பேசி முடிவாகும். எந்த மாதிரியும் வருமானத்திற்கு உறுதியளிப்பதில்லை; எதுவும் ஃபிரான்சைஸ் அல்ல.',
    },
    models: {
      title: 'சற்று நெருக்கமாக',
      heads: ['வாடிக்கையாளர்கள்', 'வருவாய்', 'உபகரணங்கள்', 'இடம்', 'பணியாளர்கள்', 'எதைப் பொறுத்தது'],
      process: 'வேலை, படிப்படியாக',
      support: 'எங்கள் பங்கு',
      page: 'கூட்டாளர் பக்கத்தைப் பார்க்க',
      calculate: 'இந்த மாதிரியைக் கணக்கிட',
      ask: 'இந்த மாதிரி பற்றிக் கேட்க',
    },
    sum: {
      title: 'நீங்கள் விற்பது திரையின் முன் செலவிடும் நேரம்',
      text: 'ஒரு நாளில் எத்தனை சுற்றுகளுக்குக் கட்டணம் கிடைக்கிறது, அல்லது முழுத் தொகுப்பும் எத்தனை நாட்கள் முன்பதிவாகிறது என்பதைப் பொறுத்தே வருவாய் அமையும். எடுத்துக்காட்டில் தொடங்கி, அதை உங்கள் கணக்காக மாற்றுங்கள்.',
      theirs:
        'நிலையம் நடத்துபவர்களுக்கும் இடங்களுக்கும் நீங்கள் விற்கிறீர்கள்; எனவே இது உங்கள் வாடிக்கையாளர் போடும் கணக்கு. முதல் சந்திப்பிற்கு இதை எடுத்துச் செல்லுங்கள்.',
      send: 'என் எண்களை அனுப்ப',
      ask: 'வாங்கும் முன் அறிய வேண்டியவை',
      questions: [
        'ஞாயிற்றுக்கிழமை மட்டுமல்ல, செவ்வாய்க்கிழமை எத்தனை பேர் வருகிறார்கள்?',
        'யாருமே வராத மாதத்தில் அந்த இடத்திற்கு எவ்வளவு செலவாகும்?',
        'முன்பதிவான நாளில் திரையோ ஃபோனோ பழுதானால் என்ன செய்வீர்கள்?',
      ],
    },
    of: {
      rental: {
        name: 'நடமாடும் நிகழ்ச்சி வாடகை',
        short: ['நிகழ்ச்சிக்கு', 'ஓர் ஆபரேட்டர்', 'ஒரு வாகனமும், நிகழ்ச்சித் துறையில் நண்பர்களும்'],
        row: [
          'குடும்பங்கள், நிகழ்ச்சி நடத்துநர்கள், பள்ளிகள், நிறுவனங்கள்',
          'நிகழ்ச்சிக் கட்டணம், கூடுதல் நேரம், பயணச் செலவு',
          'தாங்கியுடன் டிவி அல்லது மடக்கும் திரையுடன் புரொஜெக்டர், கேமராவாக ஃபோன், ஒலிபெருக்கி, பெட்டிகள், கூடுதல் ஃபோன்',
          'வாடிக்கையாளரின் இடத்தில்: டிவியுடன் 3 x 3 மீட்டர் முதல், புரொஜெக்டருடன் 5 x 6 மீட்டர்',
          'ஒவ்வொரு நிகழ்ச்சிக்கும் ஓர் ஆபரேட்டர்; புரொஜெக்டருக்கு ஓர் உதவியாளர்',
          'மாதத்தில் எத்தனை நாட்கள் முன்பதிவாகின்றன',
        ],
        lead: 'திருமணம், பிறந்தநாள், பள்ளி விழா, நிறுவன நிகழ்ச்சிகளுக்கு ஒரு தொகுப்பைக் கொண்டு சென்று, இயக்கி, மீண்டும் எடுத்து வருகிறீர்கள்.',
        process: [
          {
            name: 'முன்பதிவு',
            text: 'தளத்தின் அளவு, வெளிச்சம், மின் இணைப்பு, உள்ளே செல்லும் வழி பற்றிக் கேட்டு, நேரத்தை முடிவு செய்யுங்கள்.',
          },
          {
            name: 'வருகை',
            text: 'திரையையும் கேமராவையும் அமைத்து, தளத்தைக் குறித்து, ஒரு சுற்று நீங்களே விளையாடிப் பாருங்கள்.',
          },
          {
            name: 'நிகழ்ச்சி',
            text: 'ஓர் ஆபரேட்டர் விருந்தினர்களை அழைத்து, சூழலுக்கு ஏற்ப விளையாட்டை மாற்றுகிறார்.',
          },
          {
            name: 'புறப்பாடு',
            text: 'பட்டியலைச் சரிபார்த்துப் பொதிந்து, சேதம் இருந்தால் குறித்துக்கொள்ளுங்கள்.',
          },
        ],
        support:
          'அமைக்கவும் இயக்கவும் அறிமுகப் பயிற்சி, இடத்தைச் சரிபார்க்கும் பட்டியல், முதல் நிகழ்ச்சிகளுக்குத் தயாராகும்போது உங்கள் கேள்விகளுக்கான பதில்கள்.',
      },
      station: {
        name: 'நிரந்தர விளையாட்டு நிலையம்',
        short: ['சுற்றுக்கு', 'ஒரு பணியாளர்', 'மக்கள் வரும் ஓர் இடம், அல்லது வாடகைக்கு ஒரு மூலை'],
        row: [
          'ஏற்கனவே அங்கு வரும் குடும்பங்கள், இளைஞர்கள், நண்பர் குழுக்கள்',
          'கட்டணச் சுற்றுகள், பல சுற்று அட்டைகள், பிறந்தநாள் தொகுப்புகள்',
          'சுவரில் அல்லது உறுதியான தாங்கியில் டிவி, நிலையான பிடிப்பில் ஃபோன், ஒலிபெருக்கி, தரைக் குறியீடு, தடுப்பு',
          'ஒவ்வொரு நிலையத்திற்கும் 3 x 3 மீட்டர் முதல்; கூடவே வரிசைக்கான இடம்',
          'திறந்திருக்கும் நேரத்தில் ஒவ்வொரு நிலையத்திற்கும் ஒருவர்',
          'சாதாரண வார நாளில் கிடைக்கும் கட்டணச் சுற்றுகள்',
        ],
        lead: 'ஒரே இடத்தில் நிலைத்திருக்கும் ஒன்று அல்லது பல நிலையங்களை நடத்துகிறீர்கள்: சொந்த மையத்தில், அல்லது உணவகம், விளையாட்டு அரங்கம், விளையாட்டு மையத்தில் வாடகைக்கு எடுத்த மூலையில்.',
        process: [
          {
            name: 'திறப்பு',
            text: 'இயக்கி, கேமராவையும் வெளிச்சத்தையும் சரிபார்த்து, ஒரு சுற்று விளையாடுங்கள்.',
          },
          {
            name: 'விற்பனை',
            text: 'சுற்றுகளை உங்கள் சொந்தக் கவுண்டரில் விற்கிறீர்கள். மென்பொருள் பணம் பெறுவதில்லை.',
          },
          {
            name: 'விளையாட்டு',
            text: 'ஊழியர் அடுத்தவரை அழைத்து, குழந்தைகளும் பைகளும் கோட்டிற்குப் பின்னால் இருப்பதைப் பார்த்துக்கொள்கிறார்.',
          },
          {
            name: 'மூடுதல்',
            text: 'மென்பொருள் காட்டும் சுற்றுகளின் எண்ணிக்கையை அன்றைய வசூலுடன் ஒப்பிடுங்கள்.',
          },
        ],
        support:
          'இட அமைப்பில் உதவி, ஊழியர்களுக்கு அறிமுகப் பயிற்சி, உரிமத்தில் ஒப்புக்கொண்டபடி மென்பொருள் புதுப்பிப்புகள்.',
      },
      school: {
        name: 'பள்ளி நிறுவல்',
        short: ['நாளுக்கு, ஆண்டுக்கு', 'நீங்கள், முன்பதிவின்படி', 'உங்கள் பகுதிப் பள்ளிகளின் நம்பிக்கை'],
        row: [
          'மழலையர், தொடக்கப் பள்ளிகள், பயிற்சி மையங்கள், முகாம்கள்',
          'செயல்பாட்டு நாட்கள், நிறுவல், ஆண்டுப் பராமரிப்பு',
          'பள்ளியின் அல்லது உங்கள் டிவி, தாங்கியில் ஃபோன், தரைக் குறியீடு, தேவைப்பட்டால் Wi-Fi ரூட்டர்',
          'பள்ளியின் வகுப்பறை அல்லது அரங்கு; 3 x 3 மீட்டர் காலி இடம்',
          'டெமோ, செயல்பாட்டு நாட்களில் நீங்கள்; அன்றாடப் பயன்பாட்டில் ஓர் ஆசிரியர்',
          'பள்ளித் தலைமையின் நம்பிக்கை, பள்ளி நாட்காட்டி',
        ],
        lead: 'உடலசைவு வழிக் கற்றலை உங்கள் பகுதிப் பள்ளிகளுக்குக் கொண்டு செல்கிறீர்கள்: முதலில் ஒரு செயல்பாட்டு நாளாக, பிறகு நிலையான நிறுவலாக.',
        process: [
          {
            name: 'காட்டுதல்',
            text: 'எந்தக் கட்டாயமும் இல்லாமல் ஒரு வகுப்பும் ஆசிரியர்களும் சிறிது நேரம் பயன்படுத்திப் பார்க்கிறார்கள்.',
          },
          {
            name: 'திட்டமிடல்',
            text: 'அறை, கால அட்டவணையில் நேரம், மேற்பார்வை ஆகியவற்றை முடிவு செய்யுங்கள்.',
          },
          {
            name: 'அமர்வு அல்லது நிறுவல்',
            text: 'செயல்பாட்டு நாளை நடத்துங்கள்; அல்லது அமைத்து, தொடங்கும் முறையை ஆசிரியர்களுக்குக் காட்டுங்கள்.',
          },
          {
            name: 'தொடர்பில் இருத்தல்',
            text: 'ஒவ்வொரு பருவத்திலும் உபகரணங்களைச் சரிபார்த்து, கேள்விகள் பற்றிய விருப்பங்களைச் சேகரியுங்கள்.',
          },
        ],
        support:
          'முதல் சந்திப்புக்கான தகவல்கள், கற்றல் செயல்பாடு பற்றிய அறிமுகம், பெற்றோருக்கான கேமரா தனியுரிமைத் தகவல்.',
      },
      mall: {
        name: 'வணிக வளாகப் பொழுதுபோக்கு',
        short: [
          'சுற்றுக்கு, அல்லது பருவத்திற்கு',
          'கூட்ட நேரத்தில் இருவர்',
          'வளாகங்களிலும் கூட்டத்திலும் அனுபவம்',
        ],
        row: [
          'வருகையாளர்கள், வளாக நிர்வாகம், விளம்பரதாரர்கள்',
          'கட்டணச் சுற்றுகள், பருவத்திற்கு வளாகம் தரும் கட்டணம், விளம்பரதாரர் வாரங்கள்',
          'பெரிய திரை அல்லது LED சுவர், கணினி, கேமரா, ஒலி அமைப்பு, தடுப்புகள், கேபிள் மூடிகள்',
          'மைய அரங்கில் சுமார் 6 x 8 மீட்டர் முதல்; முதல் வார இறுதிக்குக் குறைவாகவே போதும்',
          'ஒரு பணியாளர், கூட்ட நேரத்தில் இருவர்; LED-க்கு ஒரு AV நிறுவனம்',
          'இட வாடகைக்கு ஈடான கட்டணச் சுற்றுகள்',
        ],
        lead: 'வளாகத்தின் மைய அரங்கில், ஒரு பருவத்திற்கோ பண்டிகை வார இறுதிக்கோ ஒரு பொழுதுபோக்கு அம்சத்தை நடத்துகிறீர்கள்.',
        process: [
          {
            name: 'வளாகத்துடன் ஒப்பந்தம்',
            text: 'இடம், மின்சாரம், நேரம், ஒலி வரம்பு, வாடகை அல்லது வருவாய்ப் பங்கு.',
          },
          {
            name: 'நிறுவல்',
            text: 'வளாகம் மூடிய நேரத்தில். மின் வேலைகளும் கனமான அமைப்புகளும் தொழில்முறை நிபுணர்களால்.',
          },
          {
            name: 'அன்றாட இயக்கம்',
            text: 'கூட்ட நேரத்தில் இருவர்: ஒருவர் விளையாடுபவருடன், ஒருவர் வரிசையுடன்.',
          },
          {
            name: 'மாற்றம்',
            text: 'ஒரு கிரிக்கெட் வாரம், ஒரு நடன வார இறுதி. உபகரணங்கள் அப்படியே, விளையாட்டு மாறும்.',
          },
        ],
        support:
          'இடத்தைச் சேர்ந்து திட்டமிடுதல், திறப்பதற்கு முன் திரை, கேமரா சரிபார்ப்பு, முதல் நாட்களில் தொடர்பு கொள்ள ஒருவர்.',
      },
      distribution: {
        name: 'பிராந்திய விநியோகம்',
        short: [
          'இலாபம், உரிமத்தில் பங்கு',
          'நீங்களும் ஒரு சேவை ஊழியரும்',
          'உங்களை அறிந்த வாடிக்கையாளர்கள் உள்ள ஒரு பகுதி',
        ],
        row: [
          'உங்கள் பகுதியில் நிலையம் நடத்துபவர்கள், பள்ளிகள், பொழுதுபோக்கு இடங்கள், AV விற்பனையாளர்கள்',
          'உபகரண, நிறுவல் இலாபம், உரிமத்தில் ஒரு பங்கு',
          'செய்து காட்ட ஒரு தொகுப்பு, கூடுதல் ஃபோன்கள், கேபிள்கள், ஒரு வாகனம்',
          'செய்து காட்ட 3 x 3 மீட்டர் இடமும் ஒரு சிறிய கிடங்கும்',
          'விற்பனைக்கு ஒருவர், பழுது பார்க்க ஒருவர்',
          'ஏற்கனவே உள்ள தொடர்புகளும் சேவை ஊழியர்களும்',
        ],
        lead: 'ஒரு பகுதியில் சந்தையை உருவாக்கி, வாடிக்கையாளர் முதலில் அழைக்கும் நபராக இருக்கிறீர்கள்.',
        process: [
          {
            name: 'கற்றுக்கொள்ளுதல்',
            text: 'எங்கள் உதவியின்றி அமைக்கவும் விளக்கவும் முடியும் வரை பயன்படுத்திப் பாருங்கள்.',
          },
          {
            name: 'செய்து காட்டுதல்',
            text: 'உங்களை ஏற்கனவே அறிந்த இடங்களில் காட்டுங்கள்.',
          },
          {
            name: 'விற்பனையும் நிறுவலும்',
            text: 'விலைப்புள்ளி, வழங்கல், அமைத்தல்: தனியாகவோ உள்ளூர் நிறுவனத்துடனோ.',
          },
          {
            name: 'முதல்நிலை ஆதரவு',
            text: 'அன்றாடக் கேள்விகளுக்குப் பதில் தந்து, மென்பொருள் குறைகளை எங்களுக்கு அனுப்புங்கள்.',
          },
        ],
        support:
          'அறிமுகப் பயிற்சி, தமிழிலும் ஆங்கிலத்திலும் விற்பனைத் தகவல்கள், முதல் சந்திப்புகளில் உடனிருத்தல், தொழில்நுட்பக் கேள்விகளுக்கு நேரடித் தொடர்பு.',
      },
      installation: {
        name: 'AV நிறுவல் கூட்டாண்மை',
        short: ['திட்டத்திற்கு', 'உங்கள் சொந்தக் குழு', 'திரை, ஒலி அல்லது ஒளி அமைப்பு நிறுவனம்'],
        row: [
          'நீங்கள் ஏற்கனவே பணியாற்றும் வளாகங்கள், அரங்குகள், காட்சியறைகள், பள்ளிகள்',
          'திட்டமிடல், உபகரணம், நிறுவல், பராமரிப்பு',
          'உங்களிடம் உள்ள திரைகள், புரொஜெக்டர்கள், LED சுவர்கள்; கூடவே ஒரு சாதனமும் கேமராவும்',
          'வாடிக்கையாளரின் இடம்; உங்களிடம் சோதனைக்குச் சுமார் 3 x 5 மீட்டர்',
          'உங்கள் தொழில்நுட்பப் பணியாளர்கள்; LED உள்ள இடங்களில் எலக்ட்ரீஷியன்',
          'காட்சிக்கும் மேலான பயன் கேட்கும் திட்டங்கள்',
        ],
        lead: 'நீங்கள் ஏற்கனவே திரைகள், ஒலி, ஒளி அமைப்புகளை விற்று நிறுவுகிறீர்கள். அந்தத் திரையை மக்கள் பயன்படுத்தி மகிழ இது ஒரு வழியைச் சேர்க்கிறது.',
        process: [
          {
            name: 'இடத்தைப் பார்வையிடல்',
            text: 'தளம், பார்வைக் கோணம், பகல் வெளிச்சம், மின்சாரம், பொருத்தும் இடங்கள், ஒலி.',
          },
          {
            name: 'சோதனை அமைப்பு',
            text: 'எதையும் உறுதி சொல்லும் முன் திரை, கணினி, கேமராவை ஒன்றாக முயன்று பாருங்கள்.',
          },
          {
            name: 'நிறுவல்',
            text: 'பொருத்துதல், கேபிள் இணைப்பு, கேமரா, தளத்தைக் குறித்தல்.',
          },
          {
            name: 'ஒப்படைப்பு',
            text: 'தொடங்கவும் மூடவும் ஊழியர்களுக்குக் காட்டி, பராமரிப்பு வருகைகளை முடிவு செய்யுங்கள்.',
          },
        ],
        support:
          'திரை, கேமரா, கணினிக்கான தேவைகள், இணைந்து செய்யும் சோதனை, மென்பொருளை உள்ளிருந்து அறிந்த ஒரு தொடர்பாளர்.',
      },
    },
    steps: {
      title: 'கூட்டாண்மை எப்படித் தொடங்குகிறது',
      lead: 'நாங்கள் முன்மொழியும் ஐந்து படிகள். ஒவ்வொரு படிக்குப் பிறகும் இரு தரப்பும் நிறுத்திக்கொள்ளலாம்.',
      abroad: 'உங்கள் நிறுவனம் இந்தியாவுக்கு வெளியே உள்ளதா?',
      list: [
        {
          name: 'எங்களுக்கு எழுதுகிறீர்கள்',
          text: 'உங்கள் ஊர், தற்போதைய தொழில், ஆர்வமுள்ள மாதிரி.',
        },
        {
          name: 'நீங்களே விளையாடிப் பார்க்கிறீர்கள்',
          text: 'முடிந்தால் நேரில், இல்லையென்றால் காணொளி வழியாக ஒரு டெமோ.',
        },
        {
          name: 'எண்களையும் இடத்தையும் பார்க்கிறோம்',
          text: 'உங்கள் கணக்கீடு, தளம், வெளிச்சம், நடத்தப் போகும் ஊழியர்கள்.',
        },
        {
          name: 'குறிப்பிட்ட காலம் முயன்று பார்க்கிறோம்',
          text: 'ஓர் இடம் அல்லது சில நிகழ்ச்சிகள்; ஊகங்களுக்குப் பதில் உண்மையான எண்கள் கிடைக்கும் வரை.',
        },
        {
          name: 'எழுத்தில் ஒப்பந்தம் செய்கிறோம்',
          text: 'உரிமம், விலை, பகுதி, ஆதரவு, கடமைகள், ஒப்பந்தம் முடியும் முறை.',
        },
      ],
    },
    status: {
      title: 'இன்று கிடைப்பவை, இனி வருபவை',
      list: [
        [
          'தயார்',
          counted(
            'ஒரே Android செயலியில் {games} விளையாட்டுகள், இணையம் இல்லாமல் இயங்கும் முன்னோட்டப் பதிப்பாக; நிகழ்ச்சியின் பெயரும் சின்னமும் கொண்ட கண்காட்சி முறை. உண்மையான சாதனங்களில் நாங்களே பயன்படுத்திப் பார்த்தது, ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பு; புதிய விளையாட்டுகள் இதுவரை கணினியில் மட்டுமே சோதிக்கப்பட்டுள்ளன.',
            'ta',
          ),
        ],
        [
          'ஒவ்வோர் இடத்திலும் சோதிக்க வேண்டியவை',
          'புரொஜெக்டர், LED சுவர், பிற கேமராக்கள். இவற்றுக்கேற்ப வடிவமைத்துள்ளோம்; இன்னும் உறுதி செய்யவில்லை.',
        ],
        [
          'தயாரிப்பில்',
          'வணிக உரிமம், விலைப் பட்டியல், ஆதரவுத் தொகுப்புகள். அதுவரை ஒவ்வொன்றும் தனியாகப் பேசி முடிவு செய்யப்படும்.',
        ],
        [
          'திட்டத்தில், தேதி இன்னும் இல்லை',
          'ஒரே நேரத்தில் பலர் விளையாடுதல், கணக்குகள், உரிமச் செயலாக்கம், இணையக் கட்டணம், தொலைநிலை மேலாண்மை, விநியோகஸ்தர் தளம். இவற்றை நம்பித் தொழில் திட்டம் வகுக்க வேண்டாம்.',
        ],
      ],
    },
    faq: {
      title: 'பொதுவான கேள்விகள்',
      list: [
        {
          q: 'எவ்வளவு சம்பாதிக்கலாம்?',
          a: 'நாங்கள் எந்தத் தொகையையும் சொல்வதில்லை; அப்படிச் சொல்பவர்களிடம் கவனமாக இருங்கள். உங்கள் இடம், விலை, செலவுகளே முடிவு செய்யும். கணிப்பானில் உங்கள் சொந்த எண்களை முயன்று பாருங்கள்; கணக்கு சரிவராத மாதத்தையும் சேர்த்து.',
          link: { to: '/business/calculator/', text: 'உங்கள் எண்களில் கணக்கிட' },
        },
        {
          q: 'தொடங்க எவ்வளவு செலவாகும்?',
          a: 'எங்கள் தேவைப் பட்டியலின்படி உபகரணங்களை உள்ளூரில் வாங்கலாம் அல்லது வாடகைக்கு எடுக்கலாம். டிவியும் Android ஃபோனும் ஏற்கனவே உங்களிடம் இருக்கலாம். உரிமத்தின் விலை இன்னும் நிர்ணயிக்கப்படவில்லை; உங்கள் மாதிரியைக் குறிப்பிட்டு எழுதுங்கள், முன்மொழிவுடன் பதில் தருகிறோம்.',
          link: { to: '/hardware/', text: 'ஒவ்வோர் அமைப்பிலும் உள்ளவை' },
        },
        {
          q: 'ஏற்கனவே நடத்துபவர்களிடம் பேச முடியுமா?',
          a: 'இன்னும் இல்லை. நிலையங்களை முதலில் நடத்தப் போகிறவர்களை இப்போதுதான் தேர்ந்தெடுக்கிறோம். தொடக்கக் கூட்டாளர்கள் எங்களுடன் நேரடியாகப் பணியாற்றுகிறார்கள்; அடுத்து என்ன உருவாக வேண்டும் என்பதிலும் அவர்களுக்குப் பங்கு உண்டு.',
        },
        {
          q: 'தொழில்நுட்ப அறிவு தேவையா?',
          a: 'டிவிக்குத் தேவையில்லை: அதை இணைத்து, ஃபோனைத் தாங்கியில் வைத்து, செயலியைத் தொடங்கினால் போதும். புரொஜெக்டருக்கும் LED சுவருக்கும் AV நிபுணர் தேவை; மின் இணைப்பைப் பொறுத்து எலக்ட்ரீஷியனும் தேவை.',
        },
        {
          q: 'என்னென்ன அனுமதிகள் தேவை?',
          a: 'அது இடத்தையும் நாட்டையும் பொறுத்தது. அனுமதிகள், காப்பீடு, கேளிக்கை வரி, சொந்த இசைக்கான உரிமைகள் நிலையத்தை நடத்துபவரின் பொறுப்பு. வாடகை ஒப்பந்தத்தில் கையெழுத்திடும் முன் உள்ளாட்சி அலுவலகத்தில் கேளுங்கள்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் எண்ணத்தைச் சொல்லுங்கள்',
      lead: 'சில வரிகள் போதும். மென்பொருளை உருவாக்குபவர்களிடமே நேரடியாகப் பேசுகிறீர்கள்.',
    },
  },
};
