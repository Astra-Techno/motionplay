import type { Local } from '../i18n';
import type { PartnerId } from '../nav';
import type { Asked } from './faq';

interface Named {
  readonly name: string;
  readonly text: string;
}
/** What a partner page has beyond the three parts that all share differs from page to page. */
export interface PartnerText {
  readonly hero: { title: string; lead: string; alt: string };
  readonly fit: { title: string; yes: readonly string[]; no: readonly string[] };
  /** Who does what: the phase, the partner, we. */
  readonly roles: { lead: string; rows: readonly (readonly [string, string, string])[] };
  /** What only this page has; how it is shown is in `partnerLooks`. */
  readonly own?: {
    title: string;
    lead: string;
    heads?: readonly string[];
    rows: readonly (readonly string[])[];
  };
  readonly need?: { rows: readonly (readonly [string, string])[]; alt: string };
  readonly decide?: readonly Named[];
  readonly faq: readonly Asked[];
  readonly form: { title: string; lead: string };
}
interface PartnerLook {
  readonly category: string;
  /** Name in media/. */
  readonly image?: string;
  /** The picture beside `need`. */
  readonly config?: 'station' | 'arena' | 'mega';
  /** `phases` stand side by side, `table` has heads. */
  readonly own?: 'phases' | 'table';
  /** Leads to the calculator where both sides decide, to the hardware beneath `own`. */
  readonly link?: '/business/calculator/' | '/hardware/';
  /** Pages for the partner's own customers, and the next one to compare with (parts/pages/ways.ts). */
  readonly related: readonly string[];
}
export const partnerLooks: Readonly<Record<PartnerId, PartnerLook>> = {
  'event-partner': {
    category: 'event_planner',
    image: 'scene-events',
    config: 'arena',
    link: '/business/calculator/',
    related: ['/solutions/events/', '/solutions/corporate/', '/business/operator/', '/business/'],
  },
  operator: {
    category: 'play_area',
    image: 'business',
    config: 'station',
    link: '/business/calculator/',
    related: [
      '/solutions/play-areas/',
      '/solutions/malls/',
      '/business/event-partner/',
      '/business/',
    ],
  },
  distributor: {
    category: 'distributor',
    image: 'scene-play-areas',
    own: 'phases',
    related: [
      '/business/installation/',
      '/business/international/',
      '/solutions/schools/',
      '/business/calculator/',
    ],
  },
  installation: {
    category: 'installer',
    image: 'scene-malls',
    own: 'table',
    link: '/hardware/',
    related: ['/solutions/malls/', '/solutions/schools/', '/business/distributor/', '/business/'],
  },
  international: {
    category: 'distributor',
    own: 'table',
    related: [
      '/business/distributor/',
      '/business/installation/',
      '/business/calculator/',
      '/business/',
    ],
  },
};

/** The same on every page. */
export const partnerWords: Local<{
  yes: string;
  no: string;
  roles: string;
  you: string;
  we: string;
  phase: string;
  need: string;
  decide: string;
  faq: string;
}> = {
  en: {
    yes: 'It fits if you',
    no: 'It does not fit if you',
    roles: 'Who does what',
    you: 'You',
    we: 'We',
    phase: 'Phase',
    need: 'What you need for it',
    decide: 'How we decide together',
    faq: 'What partners ask',
  },
  ta: {
    yes: 'இப்படியென்றால் பொருந்தும்',
    no: 'இப்படியென்றால் பொருந்தாது',
    roles: 'யார் எதைச் செய்கிறார்கள்',
    you: 'நீங்கள்',
    we: 'நாங்கள்',
    phase: 'கட்டம்',
    need: 'உங்களுக்குத் தேவையானவை',
    decide: 'இணைந்து எப்படி முடிவு செய்கிறோம்',
    faq: 'கூட்டாளர்கள் கேட்பவை',
  },
};

export const partners: Local<Readonly<Record<PartnerId, PartnerText>>> = {
  en: {
    'event-partner': {
      hero: {
        title: 'Add interactive entertainment to the events you plan',
        lead: 'For event planners, decorators and rental companies who want to offer their clients something that guests do themselves.',
        alt: 'An event hall with an interactive game on a large screen and guests around it',
      },
      fit: {
        title: 'For people whose weekends are already booked',
        yes: [
          'plan or equip events regularly',
          'can send one person who stays with the screen',
          'can store and transport a TV or a projector safely',
        ],
        no: [
          'look for a show that runs without anybody beside it',
          'work mostly outdoors in daylight',
          'need many guests playing at the same moment',
        ],
      },
      roles: {
        lead: 'As we propose it. You remain the contact for your client from the first call to the invoice.',
        rows: [
          [
            'Offer',
            'Present it to your client, set the price, take the booking',
            'Recordings and text for your offer',
          ],
          [
            'Preparation',
            'Check floor, light and power with the hall, best with a photo of the corner',
            'Say whether the hall is suitable, help you set event name, logo and experiences',
          ],
          [
            'The event',
            'Set up, run it, look after guests and safety',
            'Can be reached during your first events, by arrangement',
          ],
          [
            'Afterwards',
            'Pack, invoice, tell us what guests liked',
            'Correct faults in the software and pass on updates',
          ],
        ],
      },
      need: {
        alt: 'A free-standing projection screen with a projector and a camera',
        rows: [
          [
            'Equipment',
            'A TV for small rooms. For halls a projector and a portable screen, after a joint trial',
          ],
          ['Floor', 'About 3 by 3 metres free for the player, more for those watching'],
          ['Light', 'No direct sunlight on the screen, light on the player from the front'],
          ['People', 'One operator, a second person to set up the large format'],
        ],
      },
      decide: [
        {
          name: 'A rehearsal',
          text: 'You play it yourself, and we go through one of your real event dates.',
        },
        {
          name: 'One event',
          text: 'A first event for a client who knows you, with a plan B that you have agreed.',
        },
        {
          name: 'The terms',
          text: 'Licence per event or per month, support and liability, in writing.',
        },
      ],
      faq: [
        {
          q: 'Do I have to buy the equipment?',
          a: 'No. TVs, projectors and sound can be hired in most towns. For regular bookings your own tried set is safer, because you know every cable.',
        },
        {
          q: 'What happens if something fails during the event?',
          a: 'Plan for it: a second phone, spare cables, and a TV as a replacement for the projector. The software needs no internet, so a weak connection in the hall does not stop it.',
        },
        {
          q: 'Which music may I use?',
          a: 'The experiences bring their own sound. If you play your own music for dancing, the usual rules for music at public events apply, as they do for a DJ.',
        },
      ],
      form: {
        title: 'Talk about your next events',
        lead: 'Tell us which events you do, in which towns, and one date that would suit a trial.',
      },
    },
    operator: {
      hero: {
        title: 'Run paid stations in your venue',
        lead: 'For owners of play areas, gaming centres, sports halls, cafés and family restaurants who want an attraction that needs no new building.',
        alt: 'An operator with a tablet in a gaming corner, and somebody batting at the station behind',
      },
      fit: {
        title: 'For places that already have visitors',
        yes: [
          'have regular visitors on weekdays as well',
          'can keep a corner free all day',
          'want to try prices, competitions and birthday offers',
        ],
        no: [
          'would open a venue only for this one station',
          'have no space that is safe from direct sunlight',
          'want to leave it without supervision',
        ],
      },
      roles: {
        lead: 'As we propose it. Your visitors deal with you, and the takings are yours to collect.',
        rows: [
          [
            'Planning',
            'Send measurements and photos of the place',
            'Suggest where screen, camera, player and queue go',
          ],
          [
            'Opening',
            'Buy or provide the equipment, mark the floor',
            'Introduce your staff to setup, operation and safety',
          ],
          [
            'Every day',
            'Sell rounds, call players, keep the floor clear',
            'Answer technical questions during agreed hours',
          ],
          ['Over the year', 'Tell us what visitors ask for', 'Provide software updates as agreed'],
        ],
      },
      need: {
        alt: 'A television on a stand with a camera beneath it',
        rows: [
          [
            'Display',
            'TV of 43 to 65 inches with an Android TV device, fixed so that nobody can tip it',
          ],
          ['Camera', 'An Android phone on a fixed mount, always on the charger'],
          ['Floor', 'About 3 by 3 metres, level, not slippery, with a line for those waiting'],
          ['Staff', 'One person who can see the station. At busy times someone only for it'],
          ['Permits', 'Trade licence, insurance and entertainment tax as your authority asks'],
        ],
      },
      decide: [
        {
          name: 'Your figures',
          text: 'Visitors, price of a round, rent of the corner. We go through the calculation with you.',
        },
        {
          name: 'A trial period',
          text: 'One station for an agreed time, with equipment you own or hire. You note paid rounds, the weakest day, the waiting time and who comes back.',
        },
        {
          name: 'The decision',
          text: 'Stay, enlarge or stop. These numbers decide, and the licence follows from them.',
        },
      ],
      faq: [
        {
          q: 'How do visitors pay?',
          a: 'At your counter, with the methods you use today. Payment inside the software is planned, without a date.',
        },
        {
          q: 'What does the licence cost?',
          a: 'The commercial licence is in preparation and has no fixed price yet. Enter different amounts in the calculator to see what your place can carry.',
          link: { to: '/business/calculator/', text: 'Open the revenue calculator' },
        },
        {
          q: 'How many players can I serve in an hour?',
          a: 'Plan two to three minutes for each turn, which gives 20 to 30 turns in an hour without gaps. The trial shows the real number for your place.',
        },
        {
          q: 'Is it safe for children?',
          a: 'Our safety page describes the space and the supervision that children need. Your local rules and your insurance come on top.',
          link: { to: '/safety/', text: 'Safety guidelines, with a daily checklist' },
        },
        {
          q: 'Can I run several stations?',
          a: 'Yes, each with its own screen, camera and floor. Keep them far enough apart that a camera sees only its own player.',
        },
      ],
      form: {
        title: 'Tell us about your venue',
        lead: 'Size of the free area, visitors on a normal weekday and what you offer today. Photos can follow later.',
      },
    },
    distributor: {
      hero: {
        title: 'Build the market in your region',
        lead: 'For companies that already supply schools, play areas, malls or AV customers and want to add a product that is explained by playing it.',
        alt: 'An indoor play area with a motion gaming station',
      },
      fit: {
        title: 'For companies that sell and support',
        yes: [
          'can demonstrate and install with your own people or a fixed partner',
          'are registered to invoice, supply and give warranty on equipment',
          'want to grow with a product at an early stage',
        ],
        no: [
          'only want to list it in a catalogue',
          'need a finished price list and stock agreement today',
          'cannot offer first support in the region’s language',
        ],
      },
      roles: {
        lead: 'As we propose it. The conditions for distributors are in preparation, so early partners help to write them.',
        rows: [
          [
            'Market',
            'Name customers and priorities in your region',
            'Recordings, texts and calculation examples in English and Tamil',
          ],
          [
            'Sale',
            'Demonstrate, advise, quote, supply equipment',
            'Take part in first meetings, answer technical questions',
          ],
          [
            'Installation',
            'Set up, or work with a local installation company',
            'Requirements and a check of configurations that are new',
          ],
          [
            'Support',
            'First answers to customers, visits on site',
            'Faults in the software, updates, questions you cannot answer',
          ],
        ],
      },
      own: {
        title: 'How a region can grow',
        lead: 'Four stages. The next one begins when the one before has worked.',
        rows: [
          [
            'A demonstration set',
            'You use it yourself, then we show it to a few of your customers together and listen to what they ask.',
          ],
          [
            'First installations',
            'A few customers in different industries, under a first agreement limited in time.',
          ],
          [
            'A routine',
            'Fixed packages, spare parts on the shelf, people who install without asking us.',
          ],
          [
            'An agreed area',
            'We settle area, goals, period, a clear way out and whether you are the only one there.',
          ],
        ],
      },
      faq: [
        {
          q: 'What margin can I expect?',
          a: 'There is no table of margins yet. Equipment and installation are your own business at your own prices. The share of licences is agreed with each partner.',
        },
        {
          q: 'Do I have to keep stock?',
          a: 'A demonstration set and a few spare parts are enough to begin. Screens and devices are standard goods that you buy when a customer orders.',
        },
        {
          q: 'Is there a portal for orders and licences?',
          a: 'Not yet. A distributor portal is planned, without a date. Until then we work by mail, phone and written orders.',
        },
      ],
      form: {
        title: 'Tell us about your region',
        lead: 'Where you work, whom you supply and who in your company would look after it.',
      },
    },
    installation: {
      hero: {
        title: 'Give the screens you install something to do',
        lead: 'For AV integrators, display and LED companies, sound and lighting firms whose customers want more than a moving picture.',
        alt: 'A mall atrium with a large interactive installation',
      },
      fit: {
        title: 'You know the screen. We know the software.',
        yes: [
          'plan and install displays, projection or LED walls',
          'have about 3 by 5 metres in your workshop to try a combination',
          'offer maintenance, and work with an electrician where regulations ask for one',
        ],
        no: ['need a certified device list before a first trial'],
      },
      roles: {
        lead: 'As we propose it. The project is yours, the software and its behaviour are ours.',
        rows: [
          [
            'Site visit',
            'Measure, photograph, check power, fixing and daylight',
            'Say which play area and camera position the software needs',
          ],
          [
            'Trial',
            'Provide screen, computer or device and camera',
            'Adjust and test the software on this combination with you',
          ],
          [
            'Installation',
            'Mount, cable, secure, mark the floor',
            'Go through the start and the settings with you',
          ],
          [
            'Service',
            'Maintenance contract with your customer',
            'Updates, and analysis of faults in the software',
          ],
        ],
      },
      own: {
        title: 'What the software asks of the site',
        lead: 'For the first conversation with your customer.',
        heads: ['Point', 'Needed', 'What to look out for'],
        rows: [
          [
            'Screen',
            'Readable from the player’s position, with little delay',
            'Switch off picture processing in the display, for example by its game mode',
          ],
          [
            'Camera',
            'A wide view with little delay that sees the player from head to feet, at chest height, about 2.5 metres away',
            'No people walking behind the player, no lamp shining into the lens',
          ],
          [
            'Light',
            'On the player, from the front, steady',
            'Projection wants darkness and the camera wants light: separate the two',
          ],
          [
            'Computer',
            'Android 8 or newer on an ARM device, or a computer with a browser',
            'Try the experience on the very device you intend to supply',
          ],
          [
            'Network',
            'A local network when a phone is the camera. No internet during play',
            'Guest networks often keep devices apart from each other',
          ],
          [
            'Floor',
            'Level, not slippery, clear and marked',
            'Cover cables, keep a distance to the screen, plan barriers for the queue',
          ],
        ],
      },
      decide: [
        {
          name: 'A technical call',
          text: 'Your equipment, our requirements, open questions on both sides.',
        },
        {
          name: 'A joint trial',
          text: 'One configuration in your workshop. We write down what worked and what did not.',
        },
        {
          name: 'A first project',
          text: 'With a customer who wants to be among the first, and a written scope.',
        },
      ],
      faq: [
        {
          q: 'Which cameras and projectors have you tested?',
          a: 'We have used a TV with an Android phone as the camera on real devices. Projectors, LED walls and other cameras are designed for, not yet verified by us.',
          link: { to: '/hardware/', text: 'Verification status of each configuration' },
        },
        {
          q: 'Is there an interface to show control or signage?',
          a: 'Not today. Tell us what your project needs, and we will say whether we can build it and what it would take.',
        },
        {
          q: 'Who is liable for the installation?',
          a: 'Mounting, electrics and safety on site are the responsibility of the company that installs. We answer for the software. The details are part of the written agreement.',
        },
      ],
      form: {
        title: 'Describe a project',
        lead: 'A site you have in mind, the display you would use, or simply the equipment you know best.',
      },
    },
    international: {
      hero: {
        title: 'Bring it to your country',
        lead: 'For companies outside India that see a market for movement-based entertainment and learning, and want to find out with us what it takes there.',
        alt: 'A dancer and an animated character that copies the movement',
      },
      fit: {
        title: 'A partner who knows the place',
        yes: [
          'already sell, install or run something for venues or schools',
          'can buy and service standard screens and devices locally',
          'enjoy working out a new product together',
        ],
        no: [
          'expect finished approvals and documents for your country',
          'need local staff of ours on site',
          'want to start with a large order',
        ],
      },
      roles: {
        lead: 'As we propose it. Most of it works at a distance, because the software needs no visit from us.',
        rows: [
          [
            'Finding out',
            'Tell us about customers, prices and rules in your country',
            'Demonstration by video, access to the preview version',
          ],
          [
            'Adapting',
            'Translate or check texts and spoken lines with native speakers',
            'Put the language into the software and the website',
          ],
          [
            'Trying',
            'Provide the place, the equipment and somebody technical',
            'Introduce your people by video and watch the first days with you',
          ],
          [
            'Growing',
            'Sales, installation and first support',
            'Updates as agreed, answers to technical questions',
          ],
        ],
      },
      own: {
        title: 'What travels, and what is settled in each country',
        lead: 'The software is delivered online. Screens, power and regulations are settled locally.',
        heads: ['Subject', 'The same everywhere', 'Settled for your country'],
        rows: [
          [
            'Language',
            'English and Tamil exist today; texts are kept separate, so that further languages can be added',
            'Translation, spoken lines, and learning content that suits your schools',
          ],
          [
            'Equipment',
            'Standard TVs, Android devices and phones, no special hardware of ours',
            'Purchase, warranty and spare parts from local dealers',
          ],
          [
            'Power',
            'Low demands for a TV, planned for larger installations',
            'Voltage, plugs, and who may connect a fixed installation',
          ],
          [
            'Safety and data',
            'Camera pictures are read on the device and do not go to a server',
            'Rules for venues, for children and for data protection, checked by you or your lawyer',
          ],
        ],
      },
      decide: [
        { name: 'A video call', text: 'We show the product live, you show us your market.' },
        {
          name: 'A trial',
          text: 'One venue or school with a TV, an Android TV device and a phone, for about two weeks.',
        },
        {
          name: 'A written plan',
          text: 'Languages, rights, prices, duties and the law that applies.',
        },
      ],
      faq: [
        {
          q: 'Do you have partners in other countries?',
          a: 'We are at the beginning and do not name partners. If you write to us, you talk to the maker of the software directly.',
        },
        {
          q: 'Is it approved for our market?',
          a: 'We hold no approvals for particular countries. The equipment is bought from local dealers, so it should already meet the rules for sale there. Which rules apply to a public installation has to be checked in your country.',
        },
        {
          q: 'Which currency do we pay in?',
          a: 'That is part of the agreement. The calculator already works in rupees, US dollars, pounds, euros and Australian dollars.',
        },
        {
          q: 'How do we work across time zones?',
          a: 'In writing, and in calls by appointment at times that suit both sides.',
        },
      ],
      form: {
        title: 'Introduce your company',
        lead: 'Your country, what you do there and which of our solutions you see a need for. English is best for us.',
      },
    },
  },
  ta: {
    'event-partner': {
      hero: {
        title: 'உங்கள் விழாக்களில் ஊடாடும் பொழுதுபோக்கு',
        lead: 'விருந்தினர்களே பங்கேற்கும் ஒன்றைத் தங்கள் வாடிக்கையாளர்களுக்குத் தர விரும்பும் நிகழ்ச்சி ஒருங்கிணைப்பாளர்கள், அலங்கார நிறுவனங்கள், வாடகை நிறுவனங்களுக்காக.',
        alt: 'பெரிய திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
      },
      fit: {
        title: 'வார இறுதிகள் ஏற்கனவே முன்பதிவாகும் நிறுவனங்களுக்கு',
        yes: [
          'தொடர்ந்து நிகழ்ச்சிகளை நடத்துகிறீர்கள்',
          'திரையின் அருகே இருக்க ஒருவரை அனுப்ப முடியும்',
          'டிவி அல்லது புரொஜெக்டரைப் பாதுகாப்பாக வைத்து எடுத்துச் செல்ல முடியும்',
        ],
        no: [
          'யாரும் அருகில் இல்லாமல் நடக்கும் காட்சியை எதிர்பார்க்கிறீர்கள்',
          'பெரும்பாலும் பகல் வெளிச்சத்தில் திறந்த வெளியில் பணியாற்றுகிறீர்கள்',
          'ஒரே நேரத்தில் பல விருந்தினர்கள் விளையாட வேண்டும் என விரும்புகிறீர்கள்',
        ],
      },
      roles: {
        lead: 'இது எங்கள் முன்மொழிவு. முதல் அழைப்பு முதல் விலைப்பட்டியல் வரை உங்கள் வாடிக்கையாளரின் தொடர்பு நீங்களே.',
        rows: [
          [
            'சேவை வழங்கல்',
            'வாடிக்கையாளரிடம் அறிமுகப்படுத்தி, கட்டணம் நிர்ணயித்து, முன்பதிவு செய்தல்',
            'உங்கள் முன்மொழிவுக்கான காணொளிப் பதிவுகளும் விளக்க உரைகளும்',
          ],
          [
            'தயாரிப்பு',
            'தளம், வெளிச்சம், மின்சாரம் பற்றி மண்டபத்திடம் உறுதி செய்தல்; திரை நிற்கும் இடத்தின் படம் இருந்தால் நல்லது',
            'மண்டபம் பொருத்தமானதா என்ற கருத்து; நிகழ்ச்சியின் பெயர், சின்னம், அனுபவங்களை அமைக்க உதவி',
          ],
          [
            'நிகழ்ச்சி',
            'அமைத்து, நடத்தி, விருந்தினர்களையும் பாதுகாப்பையும் கவனித்தல்',
            'முன்கூட்டியே பேசியபடி, முதல் நிகழ்ச்சிகளின்போது தொடர்பில் இருத்தல்',
          ],
          [
            'அதன் பிறகு',
            'பொதிந்து, கட்டணம் பெற்று, விருந்தினர்கள் எதை விரும்பினர் என்பதைச் சொல்லுதல்',
            'மென்பொருள் குறைகளைச் சரிசெய்து, புதுப்பிப்புகளை வழங்குதல்',
          ],
        ],
      },
      need: {
        alt: 'புரொஜெக்டரும் கேமராவும் கொண்ட தனித்து நிற்கும் திரை',
        rows: [
          [
            'உபகரணங்கள்',
            'சிறிய அறைகளுக்கு டிவி. மண்டபங்களுக்குப் புரொஜெக்டரும் மடக்கும் திரையும்; முதலில் இணைந்து சோதித்த பிறகு',
          ],
          ['தளம்', 'விளையாடுபவருக்குச் சுமார் 3 x 3 மீட்டர் காலி இடம்; பார்ப்பவர்களுக்குக் கூடுதல் இடம்'],
          ['வெளிச்சம்', 'திரையில் நேரடி வெயில் படக்கூடாது; விளையாடுபவர் மீது முன்பக்கமிருந்து வெளிச்சம்'],
          ['ஊழியர்கள்', 'ஓர் ஆபரேட்டர்; பெரிய அமைப்பை அமைக்க இன்னொருவர்'],
        ],
      },
      decide: [
        {
          name: 'ஓர் ஒத்திகை',
          text: 'நீங்களே விளையாடிப் பார்க்கிறீர்கள்; உங்கள் உண்மையான ஒரு நிகழ்ச்சி நாளைச் சேர்ந்து திட்டமிடுகிறோம்.',
        },
        {
          name: 'ஒரு நிகழ்ச்சி',
          text: 'உங்களை அறிந்த வாடிக்கையாளருக்கு முதல் நிகழ்ச்சி; மாற்றுத் திட்டமும் முன்பே முடிவு செய்யப்படும்.',
        },
        { name: 'விதிமுறைகள்', text: 'நிகழ்ச்சிக்கு அல்லது மாதத்திற்கு உரிமம், ஆதரவு, பொறுப்பு: எழுத்தில்.' },
      ],
      faq: [
        {
          q: 'உபகரணங்களை நான் வாங்க வேண்டுமா?',
          a: 'கட்டாயமில்லை. டிவி, புரொஜெக்டர், ஒலி அமைப்பு பெரும்பாலான ஊர்களில் வாடகைக்குக் கிடைக்கும். தொடர்ந்து முன்பதிவுகள் இருந்தால், சோதித்துப் பழகிய சொந்தத் தொகுப்பு பாதுகாப்பானது.',
        },
        {
          q: 'நிகழ்ச்சியின்போது ஏதாவது பழுதானால்?',
          a: 'முன்கூட்டியே திட்டமிடுங்கள்: இரண்டாவது ஃபோன், கூடுதல் கேபிள்கள், புரொஜெக்டருக்கு மாற்றாக ஒரு டிவி. மென்பொருளுக்கு இணையம் தேவையில்லை; மண்டபத்தில் இணைப்பு பலவீனமாக இருந்தாலும் நிற்காது.',
        },
        {
          q: 'எந்த இசையைப் பயன்படுத்தலாம்?',
          a: 'அனுபவங்களில் அவற்றுக்கான ஒலி உள்ளது. நடனத்திற்கு உங்கள் சொந்த இசையை ஒலிக்கச் செய்தால், பொது நிகழ்ச்சிகளுக்கான வழக்கமான இசை உரிமை விதிகள் பொருந்தும்.',
        },
      ],
      form: {
        title: 'உங்கள் அடுத்த நிகழ்ச்சிகள் பற்றிப் பேசுவோம்',
        lead: 'எத்தகைய நிகழ்ச்சிகளை, எந்த ஊர்களில் நடத்துகிறீர்கள், சோதனைக்கு எந்த நாள் வசதி என்பதைச் சொல்லுங்கள்.',
      },
    },
    operator: {
      hero: {
        title: 'உங்கள் இடத்தில் கட்டண நிலையங்களை நடத்துங்கள்',
        lead: 'புதிய கட்டடம் தேவைப்படாத ஒரு பொழுதுபோக்கு அம்சத்தை விரும்பும் விளையாட்டு மையங்கள், விளையாட்டு அரங்குகள், காபி கடைகள், குடும்ப உணவகங்களின் உரிமையாளர்களுக்காக.',
        alt: 'விளையாட்டு நிலையத்தின் முன் டேப்லெட்டுடன் நிற்கும் ஆபரேட்டர்; பின்னால் ஒருவர் பேட் செய்கிறார்',
      },
      fit: {
        title: 'ஏற்கனவே மக்கள் வரும் இடங்களுக்கு',
        yes: [
          'வார நாட்களிலும் தொடர்ந்து வாடிக்கையாளர்களைப் பெறுகிறீர்கள்',
          'நாள் முழுவதும் ஒரு மூலையைக் காலியாக வைக்க முடியும்',
          'கட்டணம், போட்டிகள், பிறந்தநாள் சலுகைகளை முயன்று பார்க்க விரும்புகிறீர்கள்',
        ],
        no: [
          'இந்த ஒரு நிலையத்திற்காக மட்டும் ஓர் இடத்தைத் திறக்க நினைக்கிறீர்கள்',
          'நேரடி வெயில் படாத இடம் உங்களிடம் இல்லை',
          'மேற்பார்வை இல்லாமல் விட விரும்புகிறீர்கள்',
        ],
      },
      roles: {
        lead: 'இது எங்கள் முன்மொழிவு. வாடிக்கையாளர்கள் உங்களுடையவர்கள்; வசூலும் நேரடியாக உங்களிடமே.',
        rows: [
          [
            'திட்டமிடல்',
            'இடத்தின் அளவுகளையும் படங்களையும் அனுப்புதல்',
            'திரை, கேமரா, விளையாடுபவர், வரிசை எங்கே என்ற பரிந்துரை',
          ],
          [
            'திறப்பு',
            'உபகரணங்களை வாங்கி அல்லது வழங்கி, தளத்தைக் குறித்தல்',
            'அமைத்தல், இயக்குதல், பாதுகாப்பு பற்றி ஊழியர்களுக்கு அறிமுகம்',
          ],
          [
            'ஒவ்வொரு நாளும்',
            'சுற்றுகளை விற்று, விளையாடுபவர்களை அழைத்து, தளத்தைக் காலியாக வைத்தல்',
            'ஒப்புக்கொண்ட நேரங்களில் தொழில்நுட்பக் கேள்விகளுக்குப் பதில்',
          ],
          [
            'ஆண்டு முழுவதும்',
            'வருபவர்கள் விரும்புவதை எங்களிடம் சொல்லுதல்',
            'ஒப்புக்கொண்டபடி மென்பொருள் புதுப்பிப்புகள்',
          ],
        ],
      },
      need: {
        alt: 'தாங்கியில் ஒரு டிவியும் அதன் கீழ் கேமராவும்',
        rows: [
          ['திரை', 'Android TV சாதனத்துடன் 43 முதல் 65 அங்குல டிவி; சாயாதபடி உறுதியாகப் பொருத்தியது'],
          ['கேமரா', 'நிலையான பிடிப்பில், எப்போதும் சார்ஜரில் ஓர் Android ஃபோன்'],
          ['தளம்', 'சுமார் 3 x 3 மீட்டர், சமமானது, வழுக்காதது; காத்திருப்பவர்களுக்கு ஒரு கோடு'],
          ['ஊழியர்', 'நிலையத்தைப் பார்க்கக்கூடிய ஒருவர்; கூட்ட நேரத்தில் அதற்கென்றே ஒருவர்'],
          ['அனுமதிகள்', 'உங்கள் உள்ளாட்சி கேட்கும் தொழில் உரிமம், காப்பீடு, கேளிக்கை வரி'],
        ],
      },
      decide: [
        {
          name: 'உங்கள் எண்கள்',
          text: 'வருகை, ஒரு சுற்றின் கட்டணம், அந்த மூலையின் வாடகை. கணக்கீட்டை உங்களுடன் சேர்ந்து பார்க்கிறோம்.',
        },
        {
          name: 'சோதனைக் காலம்',
          text: 'சொந்த அல்லது வாடகை உபகரணங்களுடன், ஒப்புக்கொண்ட காலத்திற்கு ஒரு நிலையம். கட்டணச் சுற்றுகள், மிக மந்தமான நாள், காத்திருக்கும் நேரம், மீண்டும் வருபவர்கள் ஆகியவற்றைக் குறித்து வைக்கிறீர்கள்.',
        },
        {
          name: 'முடிவு',
          text: 'தொடரலாம், விரிவாக்கலாம் அல்லது நிறுத்தலாம். இந்த எண்களே முடிவு செய்யும்; உரிமமும் அவற்றின் அடிப்படையில் அமையும்.',
        },
      ],
      faq: [
        {
          q: 'வருபவர்கள் எப்படிக் கட்டணம் செலுத்துவார்கள்?',
          a: 'உங்கள் கவுண்டரில், இன்று நீங்கள் பயன்படுத்தும் முறைகளில். மென்பொருளுக்குள் கட்டணம் செலுத்தும் வசதி திட்டத்தில் உள்ளது; தேதி இன்னும் இல்லை.',
        },
        {
          q: 'உரிமத்தின் விலை என்ன?',
          a: 'வணிக உரிமம் தயாரிப்பில் உள்ளது; நிலையான விலை இன்னும் இல்லை. உங்கள் இடம் எவ்வளவு தாங்கும் என்பதைக் கணிப்பானில் பல தொகைகளை உள்ளிட்டுப் பாருங்கள்.',
          link: { to: '/business/calculator/', text: 'வருவாய்க் கணிப்பானைத் திறக்க' },
        },
        {
          q: 'ஒரு மணி நேரத்தில் எத்தனை பேர் விளையாடலாம்?',
          a: 'ஒருவருக்கு இரண்டு முதல் மூன்று நிமிடங்கள் என்று திட்டமிடுங்கள்; இடைவெளியே இல்லாத ஒரு மணி நேரத்தில் 20 முதல் 30 பேர். உங்கள் இடத்திற்கான உண்மையான எண்ணிக்கையைச் சோதனைக் காலம் காட்டும்.',
        },
        {
          q: 'குழந்தைகளுக்குப் பாதுகாப்பானதா?',
          a: 'குழந்தைகளுக்குத் தேவையான இடத்தையும் மேற்பார்வையையும் எங்கள் பாதுகாப்புப் பக்கம் விளக்குகிறது. உள்ளூர் விதிகளும் காப்பீடும் கூடுதலாகப் பொருந்தும்.',
          link: { to: '/safety/', text: 'பாதுகாப்பு வழிகாட்டுதல்கள், தினசரிச் சரிபார்ப்புப் பட்டியலுடன்' },
        },
        {
          q: 'பல நிலையங்களை நடத்தலாமா?',
          a: 'நடத்தலாம்; ஒவ்வொன்றுக்கும் தனித் திரை, கேமரா, தளம் தேவை. ஒரு கேமரா தன் முன் விளையாடுபவரை மட்டும் பார்க்கும்படி போதிய இடைவெளி விடுங்கள்.',
        },
      ],
      form: {
        title: 'உங்கள் இடம் பற்றிச் சொல்லுங்கள்',
        lead: 'காலி இடத்தின் அளவு, சாதாரண வார நாளில் வருகை, இன்று நீங்கள் வழங்கும் சேவைகள். படங்களைப் பிறகு அனுப்பலாம்.',
      },
    },
    distributor: {
      hero: {
        title: 'உங்கள் பகுதியில் சந்தையை உருவாக்குங்கள்',
        lead: 'பள்ளிகள், விளையாட்டு மையங்கள், வணிக வளாகங்கள், AV வாடிக்கையாளர்களுக்கு ஏற்கனவே பொருட்களை வழங்கி, விளையாடிக் காட்டி விளக்கும் ஒரு புதிய தயாரிப்பைச் சேர்க்க விரும்பும் நிறுவனங்களுக்காக.',
        alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
      },
      fit: {
        title: 'விற்பனையும் ஆதரவும் தரும் நிறுவனங்களுக்கு',
        yes: [
          'சொந்த ஊழியர்களுடனோ நிலையான கூட்டாளருடனோ செய்து காட்டி நிறுவ முடியும்',
          'விலைப்பட்டியல் தரவும், பொருள் வழங்கவும், உத்தரவாதம் தரவும் பதிவு செய்த நிறுவனம் வைத்திருக்கிறீர்கள்',
          'தொடக்க நிலையில் உள்ள தயாரிப்புடன் சேர்ந்து வளர விரும்புகிறீர்கள்',
        ],
        no: [
          'பொருள் பட்டியலில் சேர்க்க மட்டும் விரும்புகிறீர்கள்',
          'முழுமையான விலைப் பட்டியலும் இருப்பு ஒப்பந்தமும் உங்களுக்கு உடனடியாகத் தேவை',
          'உள்ளூர் மொழியில் முதல்நிலை ஆதரவு தர உங்களால் இயலாது',
        ],
      },
      roles: {
        lead: 'இது எங்கள் முன்மொழிவு. விநியோகஸ்தர்களுக்கான விதிமுறைகள் தயாரிப்பில் உள்ளன; தொடக்கக் கூட்டாளர்கள் அவற்றை உருவாக்க உதவுவார்கள்.',
        rows: [
          [
            'சந்தை',
            'உங்கள் பகுதியின் வாடிக்கையாளர்களையும் முன்னுரிமைகளையும் சொல்லுதல்',
            'தமிழிலும் ஆங்கிலத்திலும் காணொளிப் பதிவுகள், விளக்க உரைகள், கணக்கீட்டு உதாரணங்கள்',
          ],
          [
            'விற்பனை',
            'செய்து காட்டி, ஆலோசனை தந்து, விலைப்புள்ளி அளித்து, உபகரணங்களை வழங்குதல்',
            'முதல் சந்திப்புகளில் பங்கேற்று, தொழில்நுட்பக் கேள்விகளுக்குப் பதிலளித்தல்',
          ],
          [
            'நிறுவல்',
            'நீங்களே அமைத்தல், அல்லது உள்ளூர் நிறுவல் நிறுவனத்துடன் பணியாற்றுதல்',
            'தேவைப் பட்டியல்; புதிய அமைப்புகளைச் சரிபார்த்தல்',
          ],
          [
            'ஆதரவு',
            'வாடிக்கையாளர்களுக்கு முதல் பதில், நேரடி வருகை',
            'மென்பொருள் குறைகள், புதுப்பிப்புகள், உங்களால் பதிலளிக்க முடியாத கேள்விகள்',
          ],
        ],
      },
      own: {
        title: 'ஒரு பகுதி எப்படி வளரலாம்',
        lead: 'நான்கு கட்டங்கள். முந்தையது சரியாக நடந்த பிறகே அடுத்தது தொடங்கும்.',
        rows: [
          [
            'செய்து காட்ட ஒரு தொகுப்பு',
            'முதலில் நீங்களே பயன்படுத்துகிறீர்கள்; பிறகு உங்கள் வாடிக்கையாளர்கள் சிலருக்குச் சேர்ந்து காட்டி, அவர்கள் கேட்பதைக் கவனிக்கிறோம்.',
          ],
          [
            'முதல் நிறுவல்கள்',
            'வெவ்வேறு துறைகளில் சில வாடிக்கையாளர்கள்; குறிப்பிட்ட காலத்திற்கான முதல் ஒப்பந்தத்தின் கீழ்.',
          ],
          [
            'வழக்கமான நடைமுறை',
            'நிலையான தொகுப்புகள், கையிருப்பில் உதிரிப் பாகங்கள், எங்களைக் கேட்காமலேயே நிறுவும் ஊழியர்கள்.',
          ],
          [
            'ஒப்புக்கொண்ட பகுதி',
            'பகுதி, இலக்குகள், காலம், விலகும் வழி, நீங்கள் மட்டுமா என்பதை முடிவு செய்கிறோம்.',
          ],
        ],
      },
      faq: [
        {
          q: 'எவ்வளவு இலாப விகிதம் கிடைக்கும்?',
          a: 'இலாப விகிதப் பட்டியல் இன்னும் இல்லை. உபகரணமும் நிறுவலும் உங்கள் விலையில் உங்கள் சொந்த வணிகம். உரிமத்தில் உங்கள் பங்கு ஒவ்வொரு கூட்டாளருடனும் பேசி முடிவு செய்யப்படும்.',
        },
        {
          q: 'பொருட்களை இருப்பு வைக்க வேண்டுமா?',
          a: 'தொடங்க, செய்து காட்டும் ஒரு தொகுப்பும் சில உதிரிப் பாகங்களும் போதும். திரைகளும் சாதனங்களும் வழக்கமான பொருட்கள்; வாடிக்கையாளர் கேட்கும்போது வாங்கலாம்.',
        },
        {
          q: 'ஆர்டர், உரிமங்களுக்கு இணையத் தளம் உள்ளதா?',
          a: 'இன்னும் இல்லை. விநியோகஸ்தர் தளம் திட்டத்தில் உள்ளது; தேதி இல்லை. அதுவரை மின்னஞ்சல், தொலைபேசி, எழுத்து வழி ஆர்டர்கள் மூலம் பணியாற்றுகிறோம்.',
        },
      ],
      form: {
        title: 'உங்கள் பகுதி பற்றிச் சொல்லுங்கள்',
        lead: 'எங்கே பணியாற்றுகிறீர்கள், யாருக்கு வழங்குகிறீர்கள், உங்கள் நிறுவனத்தில் யார் இதைக் கவனிப்பார்கள் என்பதைக் குறிப்பிடுங்கள்.',
      },
    },
    installation: {
      hero: {
        title: 'நீங்கள் நிறுவும் திரைகளுக்கு ஒரு புதிய பயன்',
        lead: 'வெறும் காட்சியைவிட அதிகம் விரும்பும் வாடிக்கையாளர்களைக் கொண்ட AV நிறுவனங்கள், திரை மற்றும் LED நிறுவனங்கள், ஒலி ஒளி அமைப்பாளர்களுக்காக.',
        alt: 'பெரிய ஊடாடும் நிறுவல் உள்ள வணிக வளாக மைய அரங்கம்',
      },
      fit: {
        title: 'திரை உங்களுக்குத் தெரியும். மென்பொருள் எங்களுக்குத் தெரியும்.',
        yes: [
          'திரைகள், புரொஜெக்டர்கள் அல்லது LED சுவர்களைத் திட்டமிட்டு நிறுவுகிறீர்கள்',
          'சோதித்துப் பார்க்க உங்கள் பட்டறையில் சுமார் 3 x 5 மீட்டர் இடம் உள்ளது',
          'பராமரிப்பும் வழங்குகிறீர்கள்; விதிமுறைகள் கேட்கும் இடத்தில் எலக்ட்ரீஷியனுடன் பணியாற்றுகிறீர்கள்',
        ],
        no: ['முதல் சோதனைக்கு முன்பே சான்றளிக்கப்பட்ட சாதனங்களின் பட்டியல் உங்களுக்குத் தேவை'],
      },
      roles: {
        lead: 'இது எங்கள் முன்மொழிவு. திட்டம் உங்களுடையது; மென்பொருளும் அதன் செயல்பாடும் எங்கள் பொறுப்பு.',
        rows: [
          [
            'இடப் பார்வை',
            'அளந்து, படமெடுத்து, மின்சாரம், பொருத்தும் இடம், பகல் வெளிச்சத்தைச் சரிபார்த்தல்',
            'மென்பொருளுக்குத் தேவையான விளையாடும் பகுதியையும் கேமரா இடத்தையும் சொல்லுதல்',
          ],
          [
            'சோதனை',
            'திரை, கணினி அல்லது சாதனம், கேமராவை வழங்குதல்',
            'அந்த அமைப்பில் மென்பொருளை உங்களுடன் சரிசெய்து சோதித்தல்',
          ],
          [
            'நிறுவல்',
            'பொருத்தி, கேபிள் இணைத்து, பாதுகாப்பாக்கி, தளத்தைக் குறித்தல்',
            'தொடக்கத்தையும் அமைப்புகளையும் உங்களுடன் சேர்ந்து பார்த்தல்',
          ],
          [
            'பராமரிப்பு',
            'உங்கள் வாடிக்கையாளருடன் பராமரிப்பு ஒப்பந்தம்',
            'புதுப்பிப்புகள்; மென்பொருள் குறைகளை ஆராய்தல்',
          ],
        ],
      },
      own: {
        title: 'மென்பொருளுக்கு இடத்தில் தேவைப்படுபவை',
        lead: 'வாடிக்கையாளருடனான முதல் பேச்சுக்கு இது உதவும்.',
        heads: ['அம்சம்', 'தேவை', 'கவனிக்க வேண்டியது'],
        rows: [
          [
            'திரை',
            'விளையாடுபவர் நிற்கும் இடத்திலிருந்து படிக்கக்கூடிய அளவு; தாமதம் மிகக் குறைவு',
            'திரையின் படச் செயலாக்கத்தை அணைக்கவும்; உதாரணமாக அதன் game mode மூலம்',
          ],
          [
            'கேமரா',
            'அகன்ற பார்வை, குறைந்த தாமதம்; மார்பளவு உயரத்தில், சுமார் 2.5 மீட்டர் தொலைவில், தலை முதல் கால் வரை பார்க்க வேண்டும்',
            'விளையாடுபவரின் பின்னால் யாரும் நடக்கக் கூடாது; லென்ஸில் விளக்கு வெளிச்சம் படக் கூடாது',
          ],
          [
            'வெளிச்சம்',
            'விளையாடுபவர் மீது முன்பக்கமிருந்து, சீராக',
            'புரொஜெக்டருக்கு இருள் தேவை, கேமராவுக்கு வெளிச்சம் தேவை: இரண்டையும் பிரித்து அமைக்கவும்',
          ],
          [
            'கணினி',
            'ARM சாதனத்தில் Android 8 அல்லது புதியது; அல்லது உலாவியுடன் ஒரு கணினி',
            'வழங்கப் போகும் அதே சாதனத்தில் முயன்று பாருங்கள்',
          ],
          [
            'நெட்வொர்க்',
            'ஃபோன் கேமராவாக இருந்தால் உள்ளூர் நெட்வொர்க். விளையாடும்போது இணையம் தேவையில்லை',
            'விருந்தினர் நெட்வொர்க்குகள் பெரும்பாலும் சாதனங்களை ஒன்றையொன்று காணவிடாது',
          ],
          [
            'தளம்',
            'சமமானது, வழுக்காதது, காலியானது, குறிக்கப்பட்டது',
            'கேபிள்களை மூடுங்கள், திரையிலிருந்து இடைவெளி விடுங்கள், வரிசைக்குத் தடுப்புகளைத் திட்டமிடுங்கள்',
          ],
        ],
      },
      decide: [
        { name: 'தொழில்நுட்ப உரையாடல்', text: 'உங்கள் உபகரணங்கள், எங்கள் தேவைகள், இரு தரப்புக் கேள்விகள்.' },
        {
          name: 'இணைந்த சோதனை',
          text: 'உங்கள் பட்டறையில் ஓர் அமைப்பு. எது இயங்கியது, எது இயங்கவில்லை என்பதை எழுதி வைக்கிறோம்.',
        },
        {
          name: 'முதல் திட்டம்',
          text: 'முதல் சிலரில் ஒருவராக இருக்க விரும்பும் வாடிக்கையாளருடன்; பணியின் வரம்பு எழுத்தில்.',
        },
      ],
      faq: [
        {
          q: 'எந்தக் கேமராக்களையும் புரொஜெக்டர்களையும் சோதித்துள்ளீர்கள்?',
          a: 'Android ஃபோனைக் கேமராவாகக் கொண்ட டிவியை உண்மையான சாதனங்களில் பயன்படுத்தியுள்ளோம். புரொஜெக்டர், LED சுவர், பிற கேமராக்களுக்கு ஏற்ப வடிவமைத்துள்ளோம்; இன்னும் உறுதி செய்யவில்லை.',
          link: { to: '/hardware/', text: 'ஒவ்வோர் அமைப்பின் சரிபார்ப்பு நிலை' },
        },
        {
          q: 'show control அல்லது signage அமைப்புடன் இணைக்க முடியுமா?',
          a: 'இன்று முடியாது. உங்கள் திட்டத்திற்கு என்ன தேவை என்று சொல்லுங்கள்; அதை உருவாக்க முடியுமா, அதற்கு என்ன தேவை என்பதைச் சொல்வோம்.',
        },
        {
          q: 'நிறுவலுக்கு யார் பொறுப்பு?',
          a: 'பொருத்துதல், மின் இணைப்பு, இடத்தில் பாதுகாப்பு ஆகியவை நிறுவும் நிறுவனத்தின் பொறுப்பு. மென்பொருளுக்கு நாங்கள் பொறுப்பு. விவரங்கள் எழுத்து ஒப்பந்தத்தில் இடம்பெறும்.',
        },
      ],
      form: {
        title: 'ஒரு திட்டத்தை விவரியுங்கள்',
        lead: 'நீங்கள் யோசிக்கும் இடம், பயன்படுத்த விரும்பும் திரை, அல்லது உங்களுக்கு நன்கு தெரிந்த உபகரணங்கள்.',
      },
    },
    international: {
      hero: {
        title: 'உங்கள் நாட்டிற்கு இதைக் கொண்டு செல்லுங்கள்',
        lead: 'உடலசைவு வழிப் பொழுதுபோக்குக்கும் கற்றலுக்கும் தங்கள் நாட்டில் சந்தை இருப்பதாகக் கருதி, அங்கு என்ன தேவை என்பதை எங்களுடன் சேர்ந்து அறிய விரும்பும் வெளிநாட்டு நிறுவனங்களுக்காக.',
        alt: 'நடனமாடும் ஒருவரும் அவர் அசைவைப் பின்பற்றும் அனிமேஷன் கதாபாத்திரமும்',
      },
      fit: {
        title: 'அந்த இடத்தை அறிந்த ஒரு கூட்டாளர்',
        yes: [
          'பொழுதுபோக்கு இடங்களுக்கோ பள்ளிகளுக்கோ ஏற்கனவே விற்கிறீர்கள், நிறுவுகிறீர்கள் அல்லது சேவை தருகிறீர்கள்',
          'வழக்கமான திரைகளையும் சாதனங்களையும் உள்ளூரில் வாங்கிப் பராமரிக்க முடியும்',
          'ஒரு புதிய தயாரிப்பைச் சேர்ந்து உருவாக்க விரும்புகிறீர்கள்',
        ],
        no: [
          'உங்கள் நாட்டிற்கான அனுமதிகளும் ஆவணங்களும் தயாராக இருக்கும் என எதிர்பார்க்கிறீர்கள்',
          'எங்கள் ஊழியர்கள் அங்கே நேரில் இருக்க வேண்டும் என விரும்புகிறீர்கள்',
          'பெரிய ஆர்டருடன் தொடங்க விரும்புகிறீர்கள்',
        ],
      },
      roles: {
        lead: 'இது எங்கள் முன்மொழிவு. மென்பொருளுக்கு எங்கள் நேரடி வருகை தேவையில்லை; பெரும்பாலானவற்றைத் தொலைவிலிருந்தே செய்யலாம்.',
        rows: [
          [
            'அறிந்துகொள்ளுதல்',
            'உங்கள் நாட்டின் வாடிக்கையாளர்கள், விலைகள், விதிகள் பற்றிச் சொல்லுதல்',
            'காணொளி வழி டெமோ; முன்னோட்டப் பதிப்பைப் பயன்படுத்த வசதி',
          ],
          [
            'பொருத்தமாக்குதல்',
            'அந்த மொழியைத் தாய்மொழியாகக் கொண்டவர்களுடன் உரைகளையும் குரல் வரிகளையும் மொழிபெயர்த்தல் அல்லது சரிபார்த்தல்',
            'அந்த மொழியை மென்பொருளிலும் இணையதளத்திலும் சேர்த்தல்',
          ],
          [
            'முயன்று பார்த்தல்',
            'இடம், உபகரணங்கள், தொழில்நுட்பம் அறிந்த ஒருவரை வழங்குதல்',
            'உங்கள் ஊழியர்களுக்குக் காணொளி வழி அறிமுகம்; முதல் நாட்களைச் சேர்ந்து கவனித்தல்',
          ],
          [
            'வளர்ச்சி',
            'விற்பனை, நிறுவல், முதல்நிலை ஆதரவு',
            'ஒப்புக்கொண்டபடி புதுப்பிப்புகள், தொழில்நுட்பக் கேள்விகளுக்குப் பதில்',
          ],
        ],
      },
      own: {
        title: 'எது எங்கும் ஒன்றே, எது நாட்டிற்கு நாடு மாறும்',
        lead: 'மென்பொருள் இணையம் வழியாக வழங்கப்படும். திரைகள், மின்சாரம், விதிகள் ஆகியவை உள்ளூரிலேயே முடிவு செய்யப்படும்.',
        heads: ['பொருள்', 'எங்கும் ஒன்றே', 'உங்கள் நாட்டிற்காக முடிவு செய்வது'],
        rows: [
          [
            'மொழி',
            'இன்று ஆங்கிலமும் தமிழும் உள்ளன; மேலும் மொழிகளைச் சேர்க்க வசதியாக உரைகள் தனியாக உள்ளன',
            'மொழிபெயர்ப்பு, குரல் வரிகள், உங்கள் பள்ளிகளுக்கு ஏற்ற கற்றல் உள்ளடக்கம்',
          ],
          [
            'உபகரணங்கள்',
            'வழக்கமான டிவி, Android சாதனங்கள், ஃபோன்கள்; எங்கள் தனி வன்பொருள் எதுவும் இல்லை',
            'உள்ளூர் விற்பனையாளர்களிடம் வாங்குதல், உத்தரவாதம், உதிரிப் பாகங்கள்',
          ],
          [
            'மின்சாரம்',
            'டிவிக்குக் குறைந்த மின்தேவை; பெரிய நிறுவல்களுக்குத் தனித் திட்டம்',
            'மின்னழுத்தம், பிளக் வகை, நிலையான இணைப்பை யார் தரலாம் என்பது',
          ],
          [
            'பாதுகாப்பும் தரவும்',
            'கேமராப் படங்கள் சாதனத்திலேயே கணிக்கப்படுகின்றன; சர்வருக்குச் செல்வதில்லை',
            'பொது இடங்கள், குழந்தைகள், தரவுப் பாதுகாப்புக்கான விதிகள்; நீங்களோ உங்கள் வழக்கறிஞரோ சரிபார்க்க வேண்டும்',
          ],
        ],
      },
      decide: [
        {
          name: 'காணொளி அழைப்பு',
          text: 'நாங்கள் தயாரிப்பை நேரடியாகக் காட்டுகிறோம்; நீங்கள் உங்கள் சந்தையை விளக்குகிறீர்கள்.',
        },
        {
          name: 'ஒரு சோதனை',
          text: 'டிவி, Android TV சாதனம், ஃபோனுடன் ஒரு பொழுதுபோக்கு இடம் அல்லது பள்ளி; சுமார் இரண்டு வாரங்களுக்கு.',
        },
        { name: 'எழுத்து வழித் திட்டம்', text: 'மொழிகள், உரிமைகள், விலைகள், கடமைகள், பொருந்தும் சட்டம்.' },
      ],
      faq: [
        {
          q: 'வேறு நாடுகளில் கூட்டாளர்கள் இருக்கிறார்களா?',
          a: 'நாங்கள் தொடக்க நிலையில் இருக்கிறோம்; கூட்டாளர்கள் எவரையும் குறிப்பிடுவதில்லை. எங்களுக்கு எழுதினால், மென்பொருளை உருவாக்கியவரிடமே நேரடியாகப் பேசுவீர்கள்.',
        },
        {
          q: 'எங்கள் நாட்டில் இதற்கு அனுமதி உள்ளதா?',
          a: 'குறிப்பிட்ட நாடுகளுக்கான அனுமதிகள் எங்களிடம் இல்லை. உபகரணங்கள் உள்ளூர் விற்பனையாளர்களிடம் வாங்கப்படுவதால், அங்கு விற்பனைக்கான விதிகளுக்கு ஏற்றதாக இருக்க வேண்டும். பொது நிறுவலுக்கு எந்த விதிகள் பொருந்தும் என்பதை உங்கள் நாட்டில் சரிபார்க்க வேண்டும்.',
        },
        {
          q: 'எந்த நாணயத்தில் செலுத்துவது?',
          a: 'அது ஒப்பந்தத்தின் ஒரு பகுதி. கணிப்பான் ஏற்கனவே ரூபாய், அமெரிக்க டாலர், பவுண்டு, யூரோ, ஆஸ்திரேலிய டாலரில் கணக்கிடுகிறது.',
        },
        {
          q: 'நேர வேறுபாட்டை எப்படிச் சமாளிப்பது?',
          a: 'எழுத்து வழியாகவும், இரு தரப்புக்கும் வசதியான நேரத்தில் முன்கூட்டியே முடிவு செய்த அழைப்புகளிலும் பணியாற்றுகிறோம்.',
        },
      ],
      form: {
        title: 'உங்கள் நிறுவனம் பற்றிச் சொல்லுங்கள்',
        lead: 'உங்கள் நாடு, அங்கு நீங்கள் செய்யும் தொழில், எந்தத் தீர்வுக்குத் தேவை இருப்பதாகக் கருதுகிறீர்கள். தமிழிலோ ஆங்கிலத்திலோ எழுதலாம்.',
      },
    },
  },
};
