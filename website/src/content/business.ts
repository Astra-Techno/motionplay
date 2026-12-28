import type { Local } from '../i18n';
import type { Model } from '../lib/calculator';
import type { PartnerId } from '../nav';

export const businessIds = [
  'rental',
  'station',
  'school',
  'mall',
  'distribution',
  'installation',
] as const;
export type BusinessId = (typeof businessIds)[number];
/** Where a model goes on: its partner page, and the figures it is counted with. */
export const businessLinks: Readonly<Record<BusinessId, { page: PartnerId; model?: Model }>> = {
  rental: { page: 'event-partner', model: 'event-rental' },
  station: { page: 'operator', model: 'gaming-centre' },
  school: { page: 'installation', model: 'school-installation' },
  mall: { page: 'operator', model: 'mall-attraction' },
  distribution: { page: 'distributor' },
  installation: { page: 'installation' },
};

interface Named {
  readonly name: string;
  readonly text: string;
}
interface ModelText {
  readonly name: string;
  /** Short, for the comparison: customers, income, equipment, what decides it. */
  readonly short: readonly [string, string, string, string];
  readonly lead: string;
  readonly process: readonly Named[];
  readonly equipment: string;
  readonly customers: string;
  readonly income: string;
  readonly support: string;
}
interface BusinessText {
  readonly hero: { title: string; lead: string; alt: string; go: string; calculate: string };
  readonly what: { title: string; text: readonly string[] };
  readonly compare: {
    title: string;
    lead: string;
    heads: readonly [string, string, string, string, string];
  };
  readonly depth: {
    title: string;
    choose: string;
    process: string;
    equipment: string;
    customers: string;
    income: string;
    support: string;
    note: string;
    page: string;
    calculate: string;
  };
  readonly of: Readonly<Record<BusinessId, ModelText>>;
  readonly sum: {
    title: string;
    lead: string;
    normal: string;
    weak: string;
    /** {n} is the number of paid rounds. */
    rounds: string;
    days: string;
    revenue: string;
    costs: string;
    left: string;
    short: string;
    note: string;
    ask: string;
    questions: readonly string[];
    go: string;
  };
  readonly both: {
    title: string;
    we: { name: string; list: readonly Named[] };
    you: { name: string; list: readonly Named[] };
  };
  readonly status: {
    title: string;
    lead: string;
    list: readonly { state: string; about: string; items: readonly Named[] }[];
  };
  readonly steps: {
    title: string;
    lead: string;
    after: string;
    list: readonly { name: string; text: string; result: string }[];
  };
  readonly already: { title: string; lead: string };
  readonly faq: { title: string; list: readonly { q: string; a: string }[] };
  readonly form: { title: string; lead: string };
}

export const business: Local<BusinessText> = {
  en: {
    hero: {
      title: 'Start your own interactive entertainment business',
      lead: 'Six ways to earn with {brand}, from one portable set to a region of your own. This page shows what each one takes, what is ready today and what is not.',
      alt: 'An operator welcoming visitors at an interactive gaming station',
      go: 'Talk to us about a start',
      calculate: 'Work out the figures',
    },
    what: {
      title: 'What you sell is time in front of the screen',
      text: [
        'A visitor steps onto a marked floor, raises a hand and plays. A round lasts between 40 seconds and two minutes, then the next person takes over. There is nothing to put on, hand back or clean between two players.',
        'One person plays at a time and the others watch. That sets the limits of the business: income depends on how many rounds are paid for in a day, or on how many days a customer books the whole set.',
      ],
    },
    compare: {
      title: 'Six models, side by side',
      lead: 'All of them are proposals. Terms are agreed with each partner.',
      heads: ['Model', 'Your customers', 'Income', 'Equipment', 'What decides it'],
    },
    depth: {
      title: 'What the work looks like',
      choose: 'Choose a model',
      process: 'From the first call to the end of the day',
      equipment: 'Equipment',
      customers: 'Customers',
      income: 'Income',
      support: 'Our support',
      note: 'Support is described as we propose it. Extent and price are written into each agreement.',
      page: 'See the partner page',
      calculate: 'Calculate this model',
    },
    of: {
      rental: {
        name: 'Portable event rental operator',
        short: [
          'Families, event planners, schools, companies',
          'A fee per event',
          'One portable set',
          'How many dates you fill in a month',
        ],
        lead: 'You bring one set of equipment to weddings, birthdays, school days and company events, run it and take it home again.',
        process: [
          {
            name: 'Booking',
            text: 'Ask for floor size, light, sockets and the way in. Agree on hours and experiences.',
          },
          {
            name: 'Arrival',
            text: 'Set up screen and camera, mark the floor, enter the name of the event, play one round yourself.',
          },
          {
            name: 'Event',
            text: 'One operator invites guests, keeps the floor clear and changes the experience when the mood changes.',
          },
          {
            name: 'Departure',
            text: 'Pack against a list, note damage and what the host said.',
          },
        ],
        equipment:
          'A TV of 43 to 65 inches on a stand, or a projector with a portable screen. Android TV device, phone or camera, speaker, floor tape, cables, cases and a spare phone.',
        customers:
          'Hosts of private parties, event planners and decorators, schools on annual day, companies with staff events and exhibition stands.',
        income:
          'A fee per event, extra hours, travel, and the name and logo of the event on the screen as an option.',
        support:
          'Introduction to setup and operation, a checklist for the site, and answers from us while you prepare your first events.',
      },
      station: {
        name: 'Permanent gaming station operator',
        short: [
          'Visitors of a place with regular footfall',
          'Paid rounds, passes, birthday packages',
          'A fixed Station, larger where space allows',
          'Paid rounds on an ordinary weekday',
        ],
        lead: 'You run one or more stations that stay in place: in your own centre, or in a corner you rent inside a café, a sports hall or a play area.',
        process: [
          {
            name: 'Opening',
            text: 'Switch on, check the camera and the light, play one round, clear the floor.',
          },
          {
            name: 'Selling',
            text: 'Sell rounds at the counter. Payment runs through your own till; the software does not take payments.',
          },
          {
            name: 'Playing',
            text: 'A member of staff calls the next player and keeps children and bags behind the line.',
          },
          {
            name: 'Closing',
            text: 'Read the number of rounds from the software and compare it with the till.',
          },
        ],
        equipment:
          'A TV fixed to a wall or a heavy stand, Android TV device, phone or camera on a fixed mount, speaker, floor marking and a barrier for those waiting.',
        customers:
          'Families, teenagers and groups of friends who are already there, and birthday parties that book ahead.',
        income:
          'Rounds, passes for several rounds, birthday packages, and competitions with an entry fee where local rules allow them.',
        support:
          'Help with the layout, an introduction for your staff, and software updates as part of the licence.',
      },
      school: {
        name: 'School installation partner',
        short: [
          'Schools, tuition centres, summer camps',
          'Activity days, installation, yearly service',
          'Station, on a trolley or in a room',
          'Trust of school heads, and the school calendar',
        ],
        lead: 'You bring movement-based learning into schools of your area: first as an activity day, later as an installation that stays.',
        process: [
          {
            name: 'Showing it',
            text: 'Play a short session with one class and its teachers, without any obligation for the school.',
          },
          {
            name: 'Planning',
            text: 'Find the room, the time in the timetable and the class groups. Agree on supervision.',
          },
          {
            name: 'Session or installation',
            text: 'Run the activity day, or set up the equipment and show the teachers how to start it.',
          },
          {
            name: 'Staying in touch',
            text: 'Return each term, check the equipment and collect wishes for questions.',
          },
        ],
        equipment:
          'A TV that the school owns or you supply, Android TV device, phone on a stand, floor marking, and a Wi-Fi router where the school network cannot be used.',
        customers:
          'Kindergartens and primary schools first, because the present questions are made for them. Tuition centres and camps as well.',
        income:
          'A fee per activity day or class session, the installation, and a yearly service agreement. The institutional licence is in preparation.',
        support:
          'Material for the first meeting, an introduction to the learning activity, and camera privacy information to hand to parents.',
      },
      mall: {
        name: 'Mall entertainment operator',
        short: [
          'Shoppers, mall management, sponsors',
          'Paid rounds, attraction fees, sponsorship',
          'Arena or Mega, staffed all day',
          'Rent for the floor against paid rounds',
        ],
        lead: 'You run an attraction in the atrium or on a festival weekend, paid for by visitors, by the mall or by a sponsor.',
        process: [
          {
            name: 'Agreement with the mall',
            text: 'Place, power, opening hours, noise limits, rent or share of revenue, safety rules.',
          },
          {
            name: 'Installation',
            text: 'Set up outside opening hours. Electrical work and heavy structures by professionals.',
          },
          {
            name: 'Daily operation',
            text: 'Two people at busy times: one with the player, one with the queue.',
          },
          {
            name: 'Changing it',
            text: 'A cricket week, a dance weekend, a festival. The equipment stays, the experience changes.',
          },
        ],
        equipment:
          'Large screen or modular LED wall, computer, camera, sound, barriers and cable covers. Planned for the site; daylight in the atrium decides about the screen.',
        customers:
          'Shoppers who play, mall managers who want an attraction, and brands that want their name on it.',
        income:
          'Paid rounds, a fee from the mall for a season, sponsored weeks. Often a mix, so that one weak source does not decide everything.',
        support:
          'Planning of the site together, a check of screen and camera before opening, and a person to call during the first days.',
      },
      distribution: {
        name: 'Regional distributor',
        short: [
          'Operators, schools and venues in your region',
          'Margin on equipment, installation and licences',
          'A set for demonstrations',
          'Your existing contacts and service people',
        ],
        lead: 'You build the market in a region: you demonstrate, sell, install and are the first person customers call.',
        process: [
          {
            name: 'Learning',
            text: 'Work with the product yourself until you can set it up and explain it without us.',
          },
          {
            name: 'Demonstrating',
            text: 'Show it at venues and schools that already know you.',
          },
          {
            name: 'Selling and installing',
            text: 'Quote, supply and set up, alone or with a local installation company.',
          },
          {
            name: 'First support',
            text: 'Answer everyday questions yourself and pass software faults on to us.',
          },
        ],
        equipment:
          'One portable set for demonstrations, spare camera phones and cables, and a vehicle.',
        customers: 'Play areas, schools, malls, event companies and AV dealers of your region.',
        income:
          'Margin on equipment and installation, a share of licences, service agreements. The conditions are in preparation.',
        support:
          'Introduction, sales material in English and Tamil, joint first meetings, and a direct line for technical questions.',
      },
      installation: {
        name: 'AV and installation partner',
        short: [
          'Your present AV and display customers',
          'Planning, equipment, installation, service',
          'What you install today, plus a camera',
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
            text: 'Try screen, computer and camera together before anything is promised to the customer.',
          },
          {
            name: 'Installation',
            text: 'Mounting, cabling, calibration of the camera and marking of the floor.',
          },
          {
            name: 'Handover',
            text: 'Show the staff how to start, pause and close, and agree on service visits.',
          },
        ],
        equipment:
          'Displays, projectors and LED walls from your own range, an Android device or computer, and a camera that sees the whole player.',
        customers: 'Malls, venues, showrooms, schools and companies you already work for.',
        income:
          'Planning, equipment, installation and maintenance in your own name; the software licence is added.',
        support:
          'Requirements for screen, camera and computer, a joint trial, and a contact who knows the software from the inside.',
      },
    },
    sum: {
      title: 'Do the sum before you buy the screen',
      lead: 'One gaming station, with example figures.',
      normal: 'A normal month',
      weak: 'A weak month',
      rounds: '{n} paid rounds a day at {price}',
      days: '{n} open days',
      revenue: 'Revenue',
      costs: 'Staff, rent, licence and other costs',
      left: 'Left over',
      short: 'Missing',
      note: 'The figures are made up to show the calculation. They are no market data, no prices of ours and no forecast. Before tax, financing and depreciation.',
      ask: 'What a careful person finds out first',
      questions: [
        'How many people come on a Tuesday, not only on a Sunday?',
        'How many rounds fit into a busy hour, with the change between two players?',
        'What does the place cost in a month when nobody comes?',
        'Who runs it when you are ill or at a wedding yourself?',
        'What happens on a booked day when a screen or a phone fails?',
      ],
      go: 'Open the revenue calculator',
    },
    both: {
      title: 'Who brings what',
      we: {
        name: '{company}',
        list: [
          {
            name: 'The software',
            text: 'Six experiences, the exhibition mode with event name and logo, and further experiences as updates.',
          },
          {
            name: 'Planning help',
            text: 'Requirements for space, light, screen and camera, and an honest opinion on your site.',
          },
          {
            name: 'An introduction',
            text: 'Setup, operation and safety, for you and the people who will run it.',
          },
          {
            name: 'A direct line',
            text: 'You talk to the people who build the software. No call centre in between.',
          },
        ],
      },
      you: {
        name: 'The partner',
        list: [
          {
            name: 'A place or customers',
            text: 'A venue with visitors, or people who already book, buy or teach with you.',
          },
          {
            name: 'The equipment',
            text: 'Bought or hired locally, to our requirements. Standard screens and devices, some of which you may own.',
          },
          {
            name: 'People on site',
            text: 'Someone who welcomes players and watches the floor whenever the station is open.',
          },
          {
            name: 'Local duties',
            text: 'Permits, insurance, taxes, and music rights where you play your own music in public.',
          },
        ],
      },
    },
    status: {
      title: 'What is ready, and what is not',
      lead: '{brand} is at an early stage. Decide with this list in hand.',
      list: [
        {
          state: 'Ready',
          about: 'You can see it in a demonstration.',
          items: [
            {
              name: 'Six experiences in one Android app',
              text: 'Preview version. Runs without internet once installed.',
            },
            {
              name: 'Exhibition mode',
              text: 'Event name and logo, chosen experiences, session length, best scores of the day, number of rounds.',
            },
            {
              name: 'TV with a phone as the camera',
              text: 'The setup we have used on real devices ourselves.',
            },
          ],
        },
        {
          state: 'To be tried at each site',
          about: 'Designed for, not yet verified by us.',
          items: [
            {
              name: 'Projection, LED walls and other cameras',
              text: 'Tested together before a customer is promised anything.',
            },
          ],
        },
        {
          state: 'In preparation',
          about: 'We work on it and agree it case by case until then.',
          items: [
            {
              name: 'Commercial licence and price list',
              text: 'Conditions for operators, schools and distributors.',
            },
            {
              name: 'Support packages',
              text: 'What is included, how fast we answer and what it costs.',
            },
          ],
        },
        {
          state: 'Planned',
          about: 'No date yet. Do not build a business plan on it.',
          items: [
            {
              name: 'More than one player at a time',
              text: 'Today one person plays while others watch.',
            },
            {
              name: 'Accounts, licence activation, online payment',
              text: 'Until then payment runs through your own till.',
            },
            {
              name: 'Remote management and a distributor portal',
              text: 'Until then stations are looked after on site.',
            },
          ],
        },
      ],
    },
    steps: {
      title: 'How a partnership begins',
      lead: 'Five steps, as we propose them. Either side can stop after each one.',
      after: 'Afterwards',
      list: [
        {
          name: 'You write to us',
          text: 'What you do today, which model interests you, which place or customers you have in mind.',
          result: 'We answer with questions and a first opinion.',
        },
        {
          name: 'You play it yourself',
          text: 'A demonstration in person where possible, otherwise by video, with your own questions.',
          result: 'You know whether your customers would want this.',
        },
        {
          name: 'We look at figures and site',
          text: 'Your calculation, the floor, the light, the power, the people who would run it.',
          result: 'Both sides know what is realistic and what is not.',
        },
        {
          name: 'We try it for a limited time',
          text: 'One place or a few events, with an agreed length and scope.',
          result: 'Real numbers take the place of assumptions.',
        },
        {
          name: 'We put it in writing',
          text: 'Licence, price, region, support, duties of each side, and how the agreement ends.',
          result: 'You start on terms you have read.',
        },
      ],
    },
    already: {
      title: 'Already in business?',
      lead: 'Five pages for people who bring customers, a venue or a trade of their own.',
    },
    faq: {
      title: 'What founders ask',
      list: [
        {
          q: 'How much can I earn?',
          a: 'We do not name a figure, and you should be careful with anyone who does. Income depends on your place, your price and your costs. The calculator lets you try your own numbers, including a month in which they do not add up.',
        },
        {
          q: 'What does it cost to begin?',
          a: 'The equipment is bought locally, and part of it may already be in your house or shop: a TV, an Android phone. The price of the commercial licence is not fixed yet. Write to us with your model and we answer with a proposal.',
        },
        {
          q: 'Can I speak to operators who already run it?',
          a: 'The product is at an early stage and we have no references to show. For an early partner that means more say in how it develops, and more uncertainty than with an established product. That is why we suggest a limited trial first.',
        },
        {
          q: 'Do I need technical knowledge?',
          a: 'For a Station: you connect a TV, put a phone on a stand and start an app. For projection and LED walls you need an AV professional, and an electrician where the power supply calls for one.',
        },
        {
          q: 'Can several people play at once?',
          a: 'No. One person plays at a time, the others watch and wait. Please calculate with that.',
        },
        {
          q: 'Will I be the only partner in my town?',
          a: 'That can be part of an agreement. We discuss the area, the period and what both sides do for it with each partner.',
        },
        {
          q: 'Which permits do I need?',
          a: 'That depends on the place and the country. Permits, insurance, entertainment tax and music rights are the operator’s responsibility. Ask your local authority before you sign a rental contract.',
        },
      ],
    },
    form: {
      title: 'Tell us what you have in mind',
      lead: 'A few lines are enough: your town, what you do today and which model you are thinking of. We answer openly, also when we think it does not fit.',
    },
  },
  ta: {
    hero: {
      title: 'சொந்தமாக ஊடாடும் பொழுதுபோக்குத் தொழிலைத் தொடங்குங்கள்',
      lead: 'எடுத்துச் செல்லும் ஒரே தொகுப்பு முதல் ஒரு பகுதி முழுவதும் வரை, {brand} மூலம் வருவாய் ஈட்ட ஆறு வழிகள். ஒவ்வொன்றுக்கும் என்ன தேவை, இன்று எது தயார், எது இல்லை என்பதை இந்தப் பக்கம் காட்டுகிறது.',
      alt: 'ஊடாடும் விளையாட்டு நிலையத்தில் வருபவர்களை வரவேற்கும் இயக்குநர்',
      go: 'தொடங்குவது பற்றிப் பேச',
      calculate: 'கணக்கிட்டுப் பார்க்க',
    },
    what: {
      title: 'நீங்கள் விற்பது திரையின் முன் செலவிடும் நேரம்',
      text: [
        'வருபவர் குறிக்கப்பட்ட தளத்தில் நின்று, கையை உயர்த்தி விளையாடத் தொடங்குகிறார். ஒரு சுற்று 40 விநாடி முதல் இரண்டு நிமிடம் வரை; பிறகு அடுத்தவர் வருகிறார். இரண்டு பேருக்கு இடையில் அணியவோ, திருப்பித் தரவோ, துடைக்கவோ எதுவும் இல்லை.',
        'ஒரு நேரத்தில் ஒருவர் விளையாடுவார், மற்றவர்கள் பார்ப்பார்கள். தொழிலின் எல்லை அதுவே: ஒரு நாளில் எத்தனை சுற்றுகளுக்குக் கட்டணம் கிடைக்கிறது, அல்லது முழுத் தொகுப்பும் எத்தனை நாட்கள் முன்பதிவாகிறது என்பதைப் பொறுத்தே வருவாய் அமையும்.',
      ],
    },
    compare: {
      title: 'ஆறு மாதிரிகள், ஒரே பார்வையில்',
      lead: 'இவை அனைத்தும் முன்மொழிவுகள். விதிமுறைகள் ஒவ்வொரு கூட்டாளருடனும் பேசி முடிவு செய்யப்படும்.',
      heads: ['மாதிரி', 'வாடிக்கையாளர்கள்', 'வருவாய்', 'உபகரணங்கள்', 'எதைப் பொறுத்தது'],
    },
    depth: {
      title: 'அன்றாட வேலை எப்படி இருக்கும்',
      choose: 'ஒரு மாதிரியைத் தேர்ந்தெடுங்கள்',
      process: 'முதல் அழைப்பு முதல் நாளின் முடிவு வரை',
      equipment: 'உபகரணங்கள்',
      customers: 'வாடிக்கையாளர்கள்',
      income: 'வருவாய்',
      support: 'எங்கள் ஆதரவு',
      note: 'ஆதரவு நாங்கள் முன்மொழியும் வடிவில் விவரிக்கப்பட்டுள்ளது. அதன் அளவும் விலையும் ஒவ்வொரு ஒப்பந்தத்திலும் எழுதப்படும்.',
      page: 'கூட்டாளர் பக்கத்தைப் பார்க்க',
      calculate: 'இந்த மாதிரியைக் கணக்கிட',
    },
    of: {
      rental: {
        name: 'நிகழ்ச்சி வாடகை இயக்குநர்',
        short: [
          'குடும்பங்கள், நிகழ்ச்சி நடத்துநர்கள், பள்ளிகள், நிறுவனங்கள்',
          'நிகழ்ச்சிக்கு ஒரு கட்டணம்',
          'எடுத்துச் செல்லும் ஒரு தொகுப்பு',
          'மாதத்தில் எத்தனை நாட்கள் முன்பதிவாகின்றன',
        ],
        lead: 'திருமணம், பிறந்தநாள், பள்ளி விழா, நிறுவன நிகழ்ச்சிகளுக்கு ஒரு தொகுப்பைக் கொண்டு சென்று, இயக்கி, மீண்டும் எடுத்து வருகிறீர்கள்.',
        process: [
          {
            name: 'முன்பதிவு',
            text: 'தளத்தின் அளவு, வெளிச்சம், மின் இணைப்பு, உள்ளே கொண்டு செல்லும் வழி பற்றிக் கேளுங்கள். நேரத்தையும் அனுபவங்களையும் முடிவு செய்யுங்கள்.',
          },
          {
            name: 'வருகை',
            text: 'திரையையும் கேமராவையும் அமைத்து, தளத்தைக் குறித்து, நிகழ்ச்சியின் பெயரை உள்ளிட்டு, ஒரு சுற்று நீங்களே விளையாடிப் பாருங்கள்.',
          },
          {
            name: 'நிகழ்ச்சி',
            text: 'ஓர் இயக்குநர் விருந்தினர்களை அழைத்து, தளத்தைக் காலியாக வைத்து, சூழலுக்கு ஏற்ப அனுபவத்தை மாற்றுகிறார்.',
          },
          {
            name: 'புறப்பாடு',
            text: 'பட்டியலைச் சரிபார்த்துப் பொதிந்து, சேதங்களையும் வாடிக்கையாளரின் கருத்தையும் குறித்துக்கொள்ளுங்கள்.',
          },
        ],
        equipment:
          'தாங்கியுடன் 43 முதல் 65 அங்குல டிவி, அல்லது மடக்கும் திரையுடன் புரொஜெக்டர். Android TV சாதனம், ஃபோன் அல்லது கேமரா, ஒலிபெருக்கி, தரை ஒட்டுப்பட்டை, கேபிள்கள், பெட்டிகள், ஒரு கூடுதல் ஃபோன்.',
        customers:
          'குடும்ப விழா நடத்துபவர்கள், நிகழ்ச்சி ஒருங்கிணைப்பாளர்கள், அலங்கார நிறுவனங்கள், ஆண்டு விழா நடத்தும் பள்ளிகள், ஊழியர் நிகழ்ச்சிகளும் கண்காட்சி அரங்குகளும் நடத்தும் நிறுவனங்கள்.',
        income:
          'நிகழ்ச்சிக் கட்டணம், கூடுதல் நேரம், பயணச் செலவு; விருப்பமாகத் திரையில் நிகழ்ச்சியின் பெயரும் சின்னமும்.',
        support:
          'அமைப்பதற்கும் இயக்குவதற்கும் அறிமுகப் பயிற்சி, இடத்தைச் சரிபார்க்கும் பட்டியல், முதல் நிகழ்ச்சிகளுக்குத் தயாராகும்போது உங்கள் கேள்விகளுக்கான பதில்கள்.',
      },
      station: {
        name: 'நிரந்தர விளையாட்டு நிலைய இயக்குநர்',
        short: [
          'தொடர்ந்து மக்கள் வரும் இடத்தின் பார்வையாளர்கள்',
          'கட்டணச் சுற்றுகள், பல சுற்று அட்டைகள், பிறந்தநாள் தொகுப்புகள்',
          'நிலையான Station; இடம் இருந்தால் பெரியது',
          'சாதாரண வார நாளில் கிடைக்கும் கட்டணச் சுற்றுகள்',
        ],
        lead: 'ஒரே இடத்தில் நிலைத்திருக்கும் ஒன்று அல்லது பல நிலையங்களை நடத்துகிறீர்கள்: உங்கள் சொந்த மையத்தில், அல்லது உணவகம், விளையாட்டு அரங்கம், விளையாட்டு மையத்தில் வாடகைக்கு எடுத்த ஒரு மூலையில்.',
        process: [
          {
            name: 'திறப்பு',
            text: 'இயக்கி, கேமராவையும் வெளிச்சத்தையும் சரிபார்த்து, ஒரு சுற்று விளையாடி, தளத்தைக் காலியாக்குங்கள்.',
          },
          {
            name: 'விற்பனை',
            text: 'சுற்றுகள் கவுண்டரில் விற்கப்படும். கட்டணம் உங்கள் சொந்தக் கணக்கில் வரும்; மென்பொருள் பணம் பெறுவதில்லை.',
          },
          {
            name: 'விளையாட்டு',
            text: 'ஊழியர் ஒருவர் அடுத்தவரை அழைத்து, குழந்தைகளும் பைகளும் கோட்டிற்குப் பின்னால் இருப்பதைப் பார்த்துக்கொள்கிறார்.',
          },
          {
            name: 'மூடுதல்',
            text: 'மென்பொருள் காட்டும் சுற்றுகளின் எண்ணிக்கையை அன்றைய வசூலுடன் ஒப்பிடுங்கள்.',
          },
        ],
        equipment:
          'சுவரில் அல்லது உறுதியான தாங்கியில் டிவி, Android TV சாதனம், நிலையான பிடிப்பில் ஃபோன் அல்லது கேமரா, ஒலிபெருக்கி, தரைக் குறியீடு, காத்திருப்பவர்களுக்கான தடுப்பு.',
        customers:
          'ஏற்கனவே அங்கு வரும் குடும்பங்கள், இளைஞர்கள், நண்பர் குழுக்கள்; முன்பதிவு செய்யும் பிறந்தநாள் விழாக்கள்.',
        income:
          'சுற்றுகள், பல சுற்றுகளுக்கான அட்டைகள், பிறந்தநாள் தொகுப்புகள், உள்ளூர் விதிகள் அனுமதிக்கும் இடத்தில் நுழைவுக் கட்டணப் போட்டிகள்.',
        support:
          'இட அமைப்பில் உதவி, ஊழியர்களுக்கு அறிமுகப் பயிற்சி, உரிமத்தின் பகுதியாக மென்பொருள் புதுப்பிப்புகள்.',
      },
      school: {
        name: 'பள்ளி நிறுவல் கூட்டாளர்',
        short: [
          'பள்ளிகள், பயிற்சி மையங்கள், கோடை முகாம்கள்',
          'செயல்பாட்டு நாட்கள், நிறுவல், ஆண்டுப் பராமரிப்பு',
          'தள்ளுவண்டியில் அல்லது அறையில் Station',
          'பள்ளித் தலைமையின் நம்பிக்கை, பள்ளி நாட்காட்டி',
        ],
        lead: 'உடலசைவு வழிக் கற்றலை உங்கள் பகுதிப் பள்ளிகளுக்குக் கொண்டு செல்கிறீர்கள்: முதலில் ஒரு செயல்பாட்டு நாளாக, பிறகு நிலையான நிறுவலாக.',
        process: [
          {
            name: 'காட்டுதல்',
            text: 'பள்ளிக்கு எந்தக் கட்டாயமும் இல்லாமல், ஒரு வகுப்பும் ஆசிரியர்களும் சிறிது நேரம் பயன்படுத்திப் பார்க்கிறார்கள்.',
          },
          {
            name: 'திட்டமிடல்',
            text: 'அறை, கால அட்டவணையில் நேரம், வகுப்புக் குழுக்கள், மேற்பார்வை ஆகியவற்றை முடிவு செய்யுங்கள்.',
          },
          {
            name: 'அமர்வு அல்லது நிறுவல்',
            text: 'செயல்பாட்டு நாளை நடத்துங்கள்; அல்லது உபகரணங்களை அமைத்து, தொடங்கும் முறையை ஆசிரியர்களுக்குக் காட்டுங்கள்.',
          },
          {
            name: 'தொடர்பில் இருத்தல்',
            text: 'ஒவ்வொரு பருவத்திலும் சென்று உபகரணங்களைச் சரிபார்த்து, கேள்விகள் பற்றிய விருப்பங்களைச் சேகரியுங்கள்.',
          },
        ],
        equipment:
          'பள்ளியின் டிவி அல்லது நீங்கள் வழங்கும் டிவி, Android TV சாதனம், தாங்கியில் ஃபோன், தரைக் குறியீடு; பள்ளி நெட்வொர்க்கைப் பயன்படுத்த முடியாத இடத்தில் ஒரு Wi-Fi ரூட்டர்.',
        customers:
          'முதலில் மழலையர், தொடக்கப் பள்ளிகள்; இப்போதுள்ள கேள்விகள் அவர்களுக்காக அமைந்தவை. பயிற்சி மையங்களும் முகாம்களும் கூட.',
        income:
          'செயல்பாட்டு நாள் அல்லது வகுப்பு அமர்வுக் கட்டணம், நிறுவல், ஆண்டுப் பராமரிப்பு ஒப்பந்தம். நிறுவன உரிமம் தயாரிப்பில் உள்ளது.',
        support:
          'முதல் சந்திப்புக்கான தகவல்கள், கற்றல் செயல்பாடு பற்றிய அறிமுகம், பெற்றோருக்குத் தரக்கூடிய கேமரா தனியுரிமைத் தகவல்.',
      },
      mall: {
        name: 'வணிக வளாகப் பொழுதுபோக்கு இயக்குநர்',
        short: [
          'வருகையாளர்கள், வளாக நிர்வாகம், விளம்பரதாரர்கள்',
          'கட்டணச் சுற்றுகள், ஈர்ப்புக் கட்டணம், விளம்பரம்',
          'Arena அல்லது Mega; நாள் முழுவதும் ஊழியர்களுடன்',
          'இட வாடகைக்கு ஈடான கட்டணச் சுற்றுகள்',
        ],
        lead: 'வளாகத்தின் மைய அரங்கிலோ பண்டிகை வார இறுதியிலோ ஓர் ஈர்ப்பை நடத்துகிறீர்கள். கட்டணம் வருகையாளர்களிடமிருந்தோ, வளாகத்திடமிருந்தோ, விளம்பரதாரரிடமிருந்தோ வரும்.',
        process: [
          {
            name: 'வளாகத்துடன் ஒப்பந்தம்',
            text: 'இடம், மின்சாரம், நேரம், ஒலி வரம்பு, வாடகை அல்லது வருவாய்ப் பங்கு, பாதுகாப்பு விதிகள்.',
          },
          {
            name: 'நிறுவல்',
            text: 'வளாகம் மூடிய நேரத்தில் அமைக்கப்படும். மின் வேலைகளும் கனமான அமைப்புகளும் தொழில்முறை நிபுணர்களால்.',
          },
          {
            name: 'அன்றாட இயக்கம்',
            text: 'கூட்ட நேரத்தில் இருவர்: ஒருவர் விளையாடுபவருடன், ஒருவர் வரிசையுடன்.',
          },
          {
            name: 'மாற்றம்',
            text: 'ஒரு கிரிக்கெட் வாரம், ஒரு நடன வார இறுதி, ஒரு பண்டிகை. உபகரணங்கள் அப்படியே, அனுபவம் மாறும்.',
          },
        ],
        equipment:
          'பெரிய திரை அல்லது LED சுவர், கணினி, கேமரா, ஒலி அமைப்பு, தடுப்புகள், கேபிள் மூடிகள். இடத்தைப் பார்த்துத் திட்டமிடப்படும்; அரங்கின் பகல் வெளிச்சமே திரை வகையை முடிவு செய்யும்.',
        customers:
          'விளையாடும் வருகையாளர்கள், ஓர் ஈர்ப்பை விரும்பும் வளாக நிர்வாகிகள், தங்கள் பெயர் அதில் இடம்பெற விரும்பும் நிறுவனங்கள்.',
        income:
          'கட்டணச் சுற்றுகள், ஒரு பருவத்திற்கு வளாகம் தரும் கட்டணம், விளம்பரதாரர் வாரங்கள். பல வழிகள் இணைந்தால், ஒன்று குறைந்தாலும் தொழில் தாங்கும்.',
        support:
          'இடத்தைச் சேர்ந்து திட்டமிடுதல், திறப்பதற்கு முன் திரை, கேமரா சரிபார்ப்பு, முதல் நாட்களில் தொடர்பு கொள்ள ஒருவர்.',
      },
      distribution: {
        name: 'பிராந்திய விநியோகஸ்தர்',
        short: [
          'உங்கள் பகுதியின் இயக்குநர்கள், பள்ளிகள், பொழுதுபோக்கு இடங்கள்',
          'உபகரணம், நிறுவல், உரிமத்தில் இலாபப் பங்கு',
          'செயல்முறை காட்ட ஒரு தொகுப்பு',
          'ஏற்கனவே உள்ள தொடர்புகளும் சேவை ஊழியர்களும்',
        ],
        lead: 'ஒரு பகுதியில் சந்தையை உருவாக்குகிறீர்கள்: செய்து காட்டி, விற்று, நிறுவி, வாடிக்கையாளர் முதலில் அழைக்கும் நபராக இருக்கிறீர்கள்.',
        process: [
          {
            name: 'கற்றுக்கொள்ளுதல்',
            text: 'எங்கள் உதவியின்றி அமைக்கவும் விளக்கவும் முடியும் வரை நீங்களே பயன்படுத்திப் பாருங்கள்.',
          },
          {
            name: 'செய்து காட்டுதல்',
            text: 'உங்களை ஏற்கனவே அறிந்த இடங்களிலும் பள்ளிகளிலும் காட்டுங்கள்.',
          },
          {
            name: 'விற்பனையும் நிறுவலும்',
            text: 'விலைப்புள்ளி, வழங்கல், அமைத்தல்: தனியாகவோ உள்ளூர் நிறுவல் நிறுவனத்துடனோ.',
          },
          {
            name: 'முதல்நிலை ஆதரவு',
            text: 'அன்றாடக் கேள்விகளுக்கு நீங்களே பதில் தந்து, மென்பொருள் குறைகளை எங்களுக்கு அனுப்புங்கள்.',
          },
        ],
        equipment:
          'செய்து காட்ட எடுத்துச் செல்லும் ஒரு தொகுப்பு, கூடுதல் கேமரா ஃபோன்கள், கேபிள்கள், ஒரு வாகனம்.',
        customers:
          'உங்கள் பகுதியின் விளையாட்டு மையங்கள், பள்ளிகள், வணிக வளாகங்கள், நிகழ்ச்சி நிறுவனங்கள், AV விற்பனையாளர்கள்.',
        income:
          'உபகரண, நிறுவல் இலாபம், உரிமத்தில் ஒரு பங்கு, பராமரிப்பு ஒப்பந்தங்கள். இதற்கான விதிமுறைகள் தயாரிப்பில் உள்ளன.',
        support:
          'அறிமுகப் பயிற்சி, தமிழிலும் ஆங்கிலத்திலும் விற்பனைத் தகவல்கள், முதல் சந்திப்புகளில் உடனிருத்தல், தொழில்நுட்பக் கேள்விகளுக்கு நேரடித் தொடர்பு.',
      },
      installation: {
        name: 'AV, நிறுவல் கூட்டாளர்',
        short: [
          'உங்கள் தற்போதைய AV, திரை வாடிக்கையாளர்கள்',
          'திட்டமிடல், உபகரணம், நிறுவல், பராமரிப்பு',
          'இன்று நீங்கள் நிறுவுபவை, கூடவே ஒரு கேமரா',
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
            text: 'வாடிக்கையாளருக்கு எதையும் உறுதி சொல்லும் முன் திரை, கணினி, கேமராவை ஒன்றாக முயன்று பாருங்கள்.',
          },
          {
            name: 'நிறுவல்',
            text: 'பொருத்துதல், கேபிள் இணைப்பு, கேமராவைச் சரியமைத்தல், தளத்தைக் குறித்தல்.',
          },
          {
            name: 'ஒப்படைப்பு',
            text: 'தொடங்கவும் நிறுத்தவும் மூடவும் ஊழியர்களுக்குக் காட்டி, பராமரிப்பு வருகைகளை முடிவு செய்யுங்கள்.',
          },
        ],
        equipment:
          'உங்களிடம் உள்ள திரைகள், புரொஜெக்டர்கள், LED சுவர்கள்; ஒரு Android சாதனம் அல்லது கணினி; விளையாடுபவரை முழுமையாகப் பார்க்கும் ஒரு கேமரா.',
        customers: 'நீங்கள் ஏற்கனவே பணியாற்றும் வணிக வளாகங்கள், அரங்குகள், காட்சியறைகள், பள்ளிகள், நிறுவனங்கள்.',
        income: 'திட்டமிடல், உபகரணம், நிறுவல், பராமரிப்பு உங்கள் சொந்தப் பெயரில்; அதனுடன் மென்பொருள் உரிமம்.',
        support:
          'திரை, கேமரா, கணினிக்கான தேவைகள், இணைந்து செய்யும் சோதனை, மென்பொருளை உள்ளிருந்து அறிந்த ஒரு தொடர்பாளர்.',
      },
    },
    sum: {
      title: 'திரையை வாங்கும் முன் கணக்கைப் போடுங்கள்',
      lead: 'ஒரு விளையாட்டு நிலையம், மாதிரி எண்களுடன்.',
      normal: 'வழக்கமான மாதம்',
      weak: 'மந்தமான மாதம்',
      rounds: 'நாளொன்றுக்கு {n} கட்டணச் சுற்றுகள், ஒன்றுக்கு {price}',
      days: 'திறந்திருக்கும் நாட்கள்: {n}',
      revenue: 'வருவாய்',
      costs: 'ஊழியர், வாடகை, உரிமம், பிற செலவுகள்',
      left: 'மிஞ்சுவது',
      short: 'பற்றாக்குறை',
      note: 'கணக்கிடும் முறையைக் காட்ட எழுதப்பட்ட எண்கள் இவை. சந்தைத் தரவுகளோ, எங்கள் விலைகளோ, முன்கணிப்போ அல்ல. வரி, கடன் செலவு, தேய்மானம் சேர்க்கப்படவில்லை.',
      ask: 'கவனமாகத் திட்டமிடுபவர் முதலில் அறிய வேண்டியவை',
      questions: [
        'ஞாயிற்றுக்கிழமை மட்டுமல்ல, செவ்வாய்க்கிழமை எத்தனை பேர் வருகிறார்கள்?',
        'கூட்டமான ஒரு மணி நேரத்தில், ஆள் மாறும் நேரத்தையும் சேர்த்து, எத்தனை சுற்றுகள் நடத்தலாம்?',
        'யாருமே வராத மாதத்தில் அந்த இடத்திற்கு எவ்வளவு செலவாகும்?',
        'உங்களுக்கு உடல்நலம் சரியில்லாதபோது யார் நடத்துவார்கள்?',
        'முன்பதிவான நாளில் திரையோ ஃபோனோ பழுதானால் என்ன செய்வீர்கள்?',
      ],
      go: 'வருவாய்க் கணிப்பானைத் திறக்க',
    },
    both: {
      title: 'யார் எதைத் தருகிறார்கள்',
      we: {
        name: '{company}',
        list: [
          {
            name: 'மென்பொருள்',
            text: 'ஆறு அனுபவங்கள், நிகழ்ச்சியின் பெயரும் சின்னமும் கொண்ட கண்காட்சி முறை, புதுப்பிப்புகளாக வரும் புதிய அனுபவங்கள்.',
          },
          {
            name: 'திட்டமிடலில் உதவி',
            text: 'இடம், வெளிச்சம், திரை, கேமராவுக்கான தேவைகள்; உங்கள் இடம் பற்றி வெளிப்படையான கருத்து.',
          },
          {
            name: 'அறிமுகப் பயிற்சி',
            text: 'அமைத்தல், இயக்குதல், பாதுகாப்பு: உங்களுக்கும் நடத்தப் போகும் ஊழியர்களுக்கும்.',
          },
          {
            name: 'நேரடித் தொடர்பு',
            text: 'மென்பொருளை உருவாக்குபவர்களிடமே பேசுகிறீர்கள். இடையில் அழைப்பு மையம் இல்லை.',
          },
        ],
      },
      you: {
        name: 'கூட்டாளர்',
        list: [
          {
            name: 'இடம் அல்லது வாடிக்கையாளர்கள்',
            text: 'மக்கள் வரும் ஓர் இடம்; அல்லது உங்களிடம் ஏற்கனவே முன்பதிவு செய்பவர்கள், வாங்குபவர்கள், கற்பவர்கள்.',
          },
          {
            name: 'உபகரணங்கள்',
            text: 'எங்கள் தேவைப் பட்டியலின்படி உள்ளூரில் வாங்கலாம் அல்லது வாடகைக்கு எடுக்கலாம். வழக்கமான திரைகளும் சாதனங்களும்; சில ஏற்கனவே உங்களிடம் இருக்கலாம்.',
          },
          {
            name: 'இடத்தில் ஊழியர்கள்',
            text: 'நிலையம் திறந்திருக்கும் நேரமெல்லாம் விளையாடுபவர்களை வரவேற்று, தளத்தைக் கவனிக்கும் ஒருவர்.',
          },
          {
            name: 'உள்ளூர்க் கடமைகள்',
            text: 'அனுமதிகள், காப்பீடு, வரிகள்; பொது இடத்தில் சொந்த இசையை ஒலிக்கச் செய்தால் அதற்கான உரிமைகள்.',
          },
        ],
      },
    },
    status: {
      title: 'எது தயார், எது இன்னும் இல்லை',
      lead: '{brand} தொடக்க நிலையில் உள்ளது. இந்தப் பட்டியலைப் பார்த்து முடிவு செய்யுங்கள்.',
      list: [
        {
          state: 'தயார்',
          about: 'டெமோவில் நேரில் பார்க்கலாம்.',
          items: [
            {
              name: 'ஒரே Android செயலியில் ஆறு அனுபவங்கள்',
              text: 'முன்னோட்டப் பதிப்பு. நிறுவிய பின் இணையம் தேவையில்லை.',
            },
            {
              name: 'கண்காட்சி முறை',
              text: 'நிகழ்ச்சியின் பெயர், சின்னம், தேர்ந்தெடுத்த அனுபவங்கள், அமர்வு நேரம், அன்றைய சிறந்த புள்ளிகள், சுற்றுகளின் எண்ணிக்கை.',
            },
            {
              name: 'ஃபோனைக் கேமராவாகக் கொண்ட டிவி',
              text: 'உண்மையான சாதனங்களில் நாங்களே பயன்படுத்திப் பார்த்த அமைப்பு.',
            },
          ],
        },
        {
          state: 'ஒவ்வோர் இடத்திலும் சோதிக்க வேண்டியவை',
          about: 'இதற்கேற்ப வடிவமைக்கப்பட்டது; நாங்கள் இன்னும் உறுதி செய்யவில்லை.',
          items: [
            {
              name: 'புரொஜெக்டர், LED சுவர், பிற கேமராக்கள்',
              text: 'வாடிக்கையாளருக்கு எதையும் உறுதி சொல்லும் முன் ஒன்றாகச் சோதிக்கப்படும்.',
            },
          ],
        },
        {
          state: 'தயாரிப்பில்',
          about: 'பணி நடக்கிறது; அதுவரை ஒவ்வொன்றும் தனியாகப் பேசி முடிவு செய்யப்படும்.',
          items: [
            {
              name: 'வணிக உரிமமும் விலைப் பட்டியலும்',
              text: 'இயக்குநர்கள், பள்ளிகள், விநியோகஸ்தர்களுக்கான விதிமுறைகள்.',
            },
            {
              name: 'ஆதரவுத் தொகுப்புகள்',
              text: 'என்னென்ன அடங்கும், எவ்வளவு விரைவில் பதில், எவ்வளவு செலவு.',
            },
          ],
        },
        {
          state: 'திட்டத்தில்',
          about: 'தேதி இன்னும் இல்லை. இதை நம்பித் தொழில் திட்டம் வகுக்க வேண்டாம்.',
          items: [
            {
              name: 'ஒரே நேரத்தில் பலர் விளையாடுதல்',
              text: 'இன்று ஒருவர் விளையாட, மற்றவர்கள் பார்க்கிறார்கள்.',
            },
            {
              name: 'கணக்குகள், உரிமச் செயலாக்கம், இணையக் கட்டணம்',
              text: 'அதுவரை கட்டணம் உங்கள் சொந்தக் கணக்கில் பெறப்படும்.',
            },
            {
              name: 'தொலைநிலை மேலாண்மை, விநியோகஸ்தர் தளம்',
              text: 'அதுவரை நிலையங்கள் நேரிலேயே பராமரிக்கப்படும்.',
            },
          ],
        },
      ],
    },
    steps: {
      title: 'கூட்டாண்மை எப்படித் தொடங்குகிறது',
      lead: 'நாங்கள் முன்மொழியும் ஐந்து படிகள். ஒவ்வொரு படிக்குப் பிறகும் இரு தரப்பும் நிறுத்திக்கொள்ளலாம்.',
      after: 'அதன் பிறகு',
      list: [
        {
          name: 'எங்களுக்கு எழுதுகிறீர்கள்',
          text: 'இன்று என்ன செய்கிறீர்கள், எந்த மாதிரியில் ஆர்வம், எந்த இடம் அல்லது வாடிக்கையாளர்கள் மனதில் உள்ளனர்.',
          result: 'கேள்விகளுடனும் முதற்கட்டக் கருத்துடனும் பதில் தருகிறோம்.',
        },
        {
          name: 'நீங்களே விளையாடிப் பார்க்கிறீர்கள்',
          text: 'முடிந்தால் நேரில், இல்லையென்றால் காணொளி வழியாக ஒரு டெமோ; உங்கள் கேள்விகளுடன்.',
          result: 'உங்கள் வாடிக்கையாளர்கள் இதை விரும்புவார்களா என்பது தெரியும்.',
        },
        {
          name: 'எண்களையும் இடத்தையும் பார்க்கிறோம்',
          text: 'உங்கள் கணக்கீடு, தளம், வெளிச்சம், மின்சாரம், நடத்தப் போகும் ஊழியர்கள்.',
          result: 'எது சாத்தியம், எது இல்லை என்பது இரு தரப்புக்கும் தெரியும்.',
        },
        {
          name: 'குறிப்பிட்ட காலம் முயன்று பார்க்கிறோம்',
          text: 'ஓர் இடம் அல்லது சில நிகழ்ச்சிகள்; கால அளவும் வரம்பும் முன்பே முடிவு செய்யப்படும்.',
          result: 'ஊகங்களுக்குப் பதில் உண்மையான எண்கள் கிடைக்கும்.',
        },
        {
          name: 'எழுத்தில் ஒப்பந்தம் செய்கிறோம்',
          text: 'உரிமம், விலை, பகுதி, ஆதரவு, இரு தரப்புக் கடமைகள், ஒப்பந்தம் முடியும் முறை.',
          result: 'நீங்கள் படித்தறிந்த விதிமுறைகளுடன் தொடங்குகிறீர்கள்.',
        },
      ],
    },
    already: {
      title: 'ஏற்கனவே தொழிலில் இருக்கிறீர்களா?',
      lead: 'சொந்த வாடிக்கையாளர்கள், இடம் அல்லது தொழில் அனுபவம் உள்ளவர்களுக்கான ஐந்து பக்கங்கள்.',
    },
    faq: {
      title: 'பொதுவான கேள்விகள்',
      list: [
        {
          q: 'எவ்வளவு சம்பாதிக்கலாம்?',
          a: 'நாங்கள் எந்தத் தொகையையும் சொல்வதில்லை; அப்படிச் சொல்பவர்களிடம் கவனமாக இருங்கள். வருவாய் உங்கள் இடம், விலை, செலவுகளைப் பொறுத்தது. கணிப்பானில் உங்கள் சொந்த எண்களை முயன்று பாருங்கள்; கணக்கு சரிவராத மாதத்தையும் சேர்த்து.',
        },
        {
          q: 'தொடங்க எவ்வளவு செலவாகும்?',
          a: 'உபகரணங்கள் உள்ளூரில் வாங்கப்படும். டிவி, Android ஃபோன் போன்ற சில உங்களிடம் ஏற்கனவே இருக்கலாம். வணிக உரிமத்தின் விலை இன்னும் நிர்ணயிக்கப்படவில்லை. உங்கள் மாதிரியைக் குறிப்பிட்டு எழுதுங்கள்; முன்மொழிவுடன் பதில் தருகிறோம்.',
        },
        {
          q: 'ஏற்கனவே நடத்துபவர்களிடம் பேச முடியுமா?',
          a: 'தயாரிப்பு தொடக்க நிலையில் உள்ளது; காட்டக்கூடிய முன்னுதாரணங்கள் எங்களிடம் இல்லை. தொடக்கக் கூட்டாளருக்கு இதன் வளர்ச்சியில் அதிகப் பங்கு உண்டு; நிலைபெற்ற தயாரிப்பைவிட நிச்சயமின்மையும் அதிகம். அதனால்தான் முதலில் குறிப்பிட்ட காலச் சோதனையைப் பரிந்துரைக்கிறோம்.',
        },
        {
          q: 'தொழில்நுட்ப அறிவு தேவையா?',
          a: 'Station அமைப்புக்கு: டிவியை இணைத்து, ஃபோனைத் தாங்கியில் வைத்து, செயலியைத் தொடங்கினால் போதும். புரொஜெக்டருக்கும் LED சுவருக்கும் AV நிபுணர் தேவை; மின் இணைப்பைப் பொறுத்து மின் பணியாளரும் தேவை.',
        },
        {
          q: 'ஒரே நேரத்தில் பலர் விளையாடலாமா?',
          a: 'இல்லை. ஒரு நேரத்தில் ஒருவர் விளையாடுவார்; மற்றவர்கள் பார்த்துக் காத்திருப்பார்கள். அதைக் கொண்டே கணக்கிடுங்கள்.',
        },
        {
          q: 'என் ஊரில் நான் மட்டுமே கூட்டாளராக இருப்பேனா?',
          a: 'அது ஒப்பந்தத்தின் ஒரு பகுதியாக இருக்கலாம். பகுதி, காலம், அதற்காக இரு தரப்பும் செய்ய வேண்டியவை பற்றி ஒவ்வொரு கூட்டாளருடனும் பேசுகிறோம்.',
        },
        {
          q: 'என்னென்ன அனுமதிகள் தேவை?',
          a: 'அது இடத்தையும் நாட்டையும் பொறுத்தது. அனுமதிகள், காப்பீடு, கேளிக்கை வரி, இசை உரிமைகள் இயக்குநரின் பொறுப்பு. வாடகை ஒப்பந்தத்தில் கையெழுத்திடும் முன் உள்ளாட்சி அலுவலகத்தில் கேளுங்கள்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் எண்ணத்தைச் சொல்லுங்கள்',
      lead: 'சில வரிகள் போதும்: உங்கள் ஊர், தற்போதைய தொழில், நீங்கள் யோசிக்கும் மாதிரி. பொருந்தாது என்று நினைத்தாலும் அதை வெளிப்படையாகச் சொல்வோம்.',
    },
  },
};
