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
  /** The row of the table: customers, income, equipment, what decides it. Said nowhere else. */
  readonly row: readonly [string, string, string, string];
  /** What opens beneath the row. */
  readonly lead: string;
  readonly process: readonly Named[];
  readonly support: string;
}
interface BusinessText {
  readonly hero: { title: string; lead: string; alt: string; go: string };
  readonly what: {
    title: string;
    text: string;
    ask: string;
    questions: readonly string[];
    go: string;
  };
  readonly compare: {
    title: string;
    lead: string;
    heads: readonly [string, string, string, string, string];
    process: string;
    support: string;
    page: string;
    calculate: string;
    abroad: string;
  };
  readonly of: Readonly<Record<BusinessId, ModelText>>;
  readonly steps: { title: string; lead: string; list: readonly Named[] };
  readonly status: { title: string; list: readonly (readonly [string, string])[] };
  readonly faq: { title: string; list: readonly { q: string; a: string }[] };
  readonly form: { title: string; lead: string };
}

export const business: Local<BusinessText> = {
  en: {
    hero: {
      title: 'Start your own interactive entertainment business',
      lead: 'Six ways to earn with {brand}, from one portable set to a region of your own.',
      alt: 'An operator welcoming visitors at an interactive gaming station',
      go: 'Talk to us about a start',
    },
    what: {
      title: 'What you sell is time in front of the screen',
      text: 'One person plays for 40 seconds to two minutes while the others watch, then the next one steps in. Income therefore depends on how many rounds are paid for in a day, or on how many dates a customer books the whole set.',
      ask: 'Find out before you buy',
      questions: [
        'How many people come on a Tuesday, not only on a Sunday?',
        'What does the place cost in a month when nobody comes?',
        'What happens on a booked day when a screen or a phone fails?',
      ],
      go: 'Open the revenue calculator',
    },
    compare: {
      title: 'Six models, side by side',
      lead: 'All of them are proposals. Open a model to see the working day and our support.',
      heads: ['Model', 'Customers', 'Income', 'Equipment', 'What decides it'],
      process: 'The work, step by step',
      support: 'Our support',
      page: 'See the partner page',
      calculate: 'Calculate this model',
      abroad: 'Your company is outside India?',
    },
    of: {
      rental: {
        name: 'Portable event rental operator',
        row: [
          'Families, event planners, schools, companies',
          'A fee per event, extra hours, travel',
          'TV on a stand or projector with a portable screen, phone as camera, speaker, cases, spare phone',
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
            text: 'One operator invites guests and changes the experience with the mood.',
          },
          { name: 'Departure', text: 'Pack against a list and note any damage.' },
        ],
        support:
          'Introduction to setup and operation, a checklist for the site, and answers while you prepare your first events.',
      },
      station: {
        name: 'Permanent gaming station operator',
        row: [
          'Families, teenagers and groups who are already there',
          'Paid rounds, passes, birthday packages',
          'TV fixed to a wall or heavy stand, phone on a fixed mount, speaker, floor marking, barrier',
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
          'Help with the layout, an introduction for your staff, and software updates as part of the licence.',
      },
      school: {
        name: 'School installation partner',
        row: [
          'Kindergartens, primary schools, tuition centres, camps',
          'Activity days, installation, yearly service',
          'TV of the school or yours, phone on a stand, floor marking, Wi-Fi router if needed',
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
        name: 'Mall entertainment operator',
        row: [
          'Shoppers, mall management, sponsors',
          'Paid rounds, a seasonal fee from the mall, sponsored weeks',
          'Large screen or LED wall, computer, camera, sound, barriers, cable covers',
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
            text: 'A cricket week, a dance weekend. The equipment stays, the experience changes.',
          },
        ],
        support:
          'Planning of the site together, a check of screen and camera before opening, and a person to call during the first days.',
      },
      distribution: {
        name: 'Regional distributor',
        row: [
          'Operators, schools, venues and AV dealers in your region',
          'Margin on equipment and installation, a share of licences',
          'One set for demonstrations, spare phones and cables, a vehicle',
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
        name: 'AV and installation partner',
        row: [
          'Malls, venues, showrooms and schools you already work for',
          'Planning, equipment, installation, maintenance',
          'Displays, projectors and LED walls of your own range, plus a device and a camera',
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
          'Six experiences in one Android app, as a preview version that runs without internet, and an exhibition mode with event name and logo. The setup we have used on real devices ourselves is a TV with a phone as the camera.',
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
        },
        {
          q: 'What does it cost to begin?',
          a: 'You buy or hire the equipment locally, to our requirements. A TV and an Android phone may already be yours. The licence has no fixed price yet; write to us with your model and we answer with a proposal.',
        },
        {
          q: 'Can I speak to operators who already run it?',
          a: 'Not yet, we have no references to show. An early partner has more say in how the product develops, and more uncertainty than with an established one.',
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
      lead: 'A few lines are enough. You talk to the people who build the software, and we say openly when we think it does not fit.',
    },
  },
  ta: {
    hero: {
      title: 'சொந்தமாக ஊடாடும் பொழுதுபோக்குத் தொழிலைத் தொடங்குங்கள்',
      lead: 'எடுத்துச் செல்லும் ஒரே தொகுப்பு முதல் ஒரு பகுதி முழுவதும் வரை, {brand} மூலம் வருவாய் ஈட்ட ஆறு வழிகள்.',
      alt: 'ஊடாடும் விளையாட்டு நிலையத்தில் வருபவர்களை வரவேற்கும் இயக்குநர்',
      go: 'தொடங்குவது பற்றிப் பேச',
    },
    what: {
      title: 'நீங்கள் விற்பது திரையின் முன் செலவிடும் நேரம்',
      text: 'ஒருவர் 40 விநாடி முதல் இரண்டு நிமிடம் வரை விளையாட, மற்றவர்கள் பார்க்கிறார்கள்; பிறகு அடுத்தவர் வருகிறார். எனவே ஒரு நாளில் எத்தனை சுற்றுகளுக்குக் கட்டணம் கிடைக்கிறது, அல்லது முழுத் தொகுப்பும் எத்தனை நாட்கள் முன்பதிவாகிறது என்பதைப் பொறுத்தே வருவாய் அமையும்.',
      ask: 'வாங்கும் முன் அறிய வேண்டியவை',
      questions: [
        'ஞாயிற்றுக்கிழமை மட்டுமல்ல, செவ்வாய்க்கிழமை எத்தனை பேர் வருகிறார்கள்?',
        'யாருமே வராத மாதத்தில் அந்த இடத்திற்கு எவ்வளவு செலவாகும்?',
        'முன்பதிவான நாளில் திரையோ ஃபோனோ பழுதானால் என்ன செய்வீர்கள்?',
      ],
      go: 'வருவாய்க் கணிப்பானைத் திறக்க',
    },
    compare: {
      title: 'ஆறு மாதிரிகள், ஒரே பார்வையில்',
      lead: 'இவை அனைத்தும் முன்மொழிவுகள். அன்றாட வேலையையும் எங்கள் ஆதரவையும் பார்க்க ஒரு மாதிரியைத் திறக்கவும்.',
      heads: ['மாதிரி', 'வாடிக்கையாளர்கள்', 'வருவாய்', 'உபகரணங்கள்', 'எதைப் பொறுத்தது'],
      process: 'வேலை, படிப்படியாக',
      support: 'எங்கள் ஆதரவு',
      page: 'கூட்டாளர் பக்கத்தைப் பார்க்க',
      calculate: 'இந்த மாதிரியைக் கணக்கிட',
      abroad: 'உங்கள் நிறுவனம் இந்தியாவுக்கு வெளியே உள்ளதா?',
    },
    of: {
      rental: {
        name: 'நிகழ்ச்சி வாடகை இயக்குநர்',
        row: [
          'குடும்பங்கள், நிகழ்ச்சி நடத்துநர்கள், பள்ளிகள், நிறுவனங்கள்',
          'நிகழ்ச்சிக் கட்டணம், கூடுதல் நேரம், பயணச் செலவு',
          'தாங்கியுடன் டிவி அல்லது மடக்கும் திரையுடன் புரொஜெக்டர், கேமராவாக ஃபோன், ஒலிபெருக்கி, பெட்டிகள், கூடுதல் ஃபோன்',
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
            text: 'ஓர் இயக்குநர் விருந்தினர்களை அழைத்து, சூழலுக்கு ஏற்ப அனுபவத்தை மாற்றுகிறார்.',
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
        name: 'நிரந்தர விளையாட்டு நிலைய இயக்குநர்',
        row: [
          'ஏற்கனவே அங்கு வரும் குடும்பங்கள், இளைஞர்கள், நண்பர் குழுக்கள்',
          'கட்டணச் சுற்றுகள், பல சுற்று அட்டைகள், பிறந்தநாள் தொகுப்புகள்',
          'சுவரில் அல்லது உறுதியான தாங்கியில் டிவி, நிலையான பிடிப்பில் ஃபோன், ஒலிபெருக்கி, தரைக் குறியீடு, தடுப்பு',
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
          'இட அமைப்பில் உதவி, ஊழியர்களுக்கு அறிமுகப் பயிற்சி, உரிமத்தின் பகுதியாக மென்பொருள் புதுப்பிப்புகள்.',
      },
      school: {
        name: 'பள்ளி நிறுவல் கூட்டாளர்',
        row: [
          'மழலையர், தொடக்கப் பள்ளிகள், பயிற்சி மையங்கள், முகாம்கள்',
          'செயல்பாட்டு நாட்கள், நிறுவல், ஆண்டுப் பராமரிப்பு',
          'பள்ளியின் அல்லது உங்கள் டிவி, தாங்கியில் ஃபோன், தரைக் குறியீடு, தேவைப்பட்டால் Wi-Fi ரூட்டர்',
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
        name: 'வணிக வளாகப் பொழுதுபோக்கு இயக்குநர்',
        row: [
          'வருகையாளர்கள், வளாக நிர்வாகம், விளம்பரதாரர்கள்',
          'கட்டணச் சுற்றுகள், பருவத்திற்கு வளாகம் தரும் கட்டணம், விளம்பரதாரர் வாரங்கள்',
          'பெரிய திரை அல்லது LED சுவர், கணினி, கேமரா, ஒலி அமைப்பு, தடுப்புகள், கேபிள் மூடிகள்',
          'இட வாடகைக்கு ஈடான கட்டணச் சுற்றுகள்',
        ],
        lead: 'வளாகத்தின் மைய அரங்கில், ஒரு பருவத்திற்கோ பண்டிகை வார இறுதிக்கோ ஓர் ஈர்ப்பை நடத்துகிறீர்கள்.',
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
            text: 'ஒரு கிரிக்கெட் வாரம், ஒரு நடன வார இறுதி. உபகரணங்கள் அப்படியே, அனுபவம் மாறும்.',
          },
        ],
        support:
          'இடத்தைச் சேர்ந்து திட்டமிடுதல், திறப்பதற்கு முன் திரை, கேமரா சரிபார்ப்பு, முதல் நாட்களில் தொடர்பு கொள்ள ஒருவர்.',
      },
      distribution: {
        name: 'பிராந்திய விநியோகஸ்தர்',
        row: [
          'உங்கள் பகுதியின் இயக்குநர்கள், பள்ளிகள், பொழுதுபோக்கு இடங்கள், AV விற்பனையாளர்கள்',
          'உபகரண, நிறுவல் இலாபம், உரிமத்தில் ஒரு பங்கு',
          'செய்து காட்ட ஒரு தொகுப்பு, கூடுதல் ஃபோன்கள், கேபிள்கள், ஒரு வாகனம்',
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
        name: 'AV, நிறுவல் கூட்டாளர்',
        row: [
          'நீங்கள் ஏற்கனவே பணியாற்றும் வளாகங்கள், அரங்குகள், காட்சியறைகள், பள்ளிகள்',
          'திட்டமிடல், உபகரணம், நிறுவல், பராமரிப்பு',
          'உங்களிடம் உள்ள திரைகள், புரொஜெக்டர்கள், LED சுவர்கள்; கூடவே ஒரு சாதனமும் கேமராவும்',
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
      title: 'எது தயார், எது இன்னும் இல்லை',
      list: [
        [
          'தயார்',
          'ஒரே Android செயலியில் ஆறு அனுபவங்கள், இணையம் இல்லாமல் இயங்கும் முன்னோட்டப் பதிப்பாக; நிகழ்ச்சியின் பெயரும் சின்னமும் கொண்ட கண்காட்சி முறை. உண்மையான சாதனங்களில் நாங்களே பயன்படுத்திப் பார்த்தது, ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பு.',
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
        },
        {
          q: 'தொடங்க எவ்வளவு செலவாகும்?',
          a: 'எங்கள் தேவைப் பட்டியலின்படி உபகரணங்களை உள்ளூரில் வாங்கலாம் அல்லது வாடகைக்கு எடுக்கலாம். டிவியும் Android ஃபோனும் ஏற்கனவே உங்களிடம் இருக்கலாம். உரிமத்தின் விலை இன்னும் நிர்ணயிக்கப்படவில்லை; உங்கள் மாதிரியைக் குறிப்பிட்டு எழுதுங்கள், முன்மொழிவுடன் பதில் தருகிறோம்.',
        },
        {
          q: 'ஏற்கனவே நடத்துபவர்களிடம் பேச முடியுமா?',
          a: 'இப்போது முடியாது; காட்டக்கூடிய முன்னுதாரணங்கள் எங்களிடம் இல்லை. தொடக்கக் கூட்டாளருக்குத் தயாரிப்பின் வளர்ச்சியில் அதிகப் பங்கு உண்டு; நிலைபெற்ற தயாரிப்பைவிட நிச்சயமின்மையும் அதிகம்.',
        },
        {
          q: 'தொழில்நுட்ப அறிவு தேவையா?',
          a: 'டிவிக்குத் தேவையில்லை: அதை இணைத்து, ஃபோனைத் தாங்கியில் வைத்து, செயலியைத் தொடங்கினால் போதும். புரொஜெக்டருக்கும் LED சுவருக்கும் AV நிபுணர் தேவை; மின் இணைப்பைப் பொறுத்து மின் பணியாளரும் தேவை.',
        },
        {
          q: 'என்னென்ன அனுமதிகள் தேவை?',
          a: 'அது இடத்தையும் நாட்டையும் பொறுத்தது. அனுமதிகள், காப்பீடு, கேளிக்கை வரி, சொந்த இசைக்கான உரிமைகள் இயக்குநரின் பொறுப்பு. வாடகை ஒப்பந்தத்தில் கையெழுத்திடும் முன் உள்ளாட்சி அலுவலகத்தில் கேளுங்கள்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் எண்ணத்தைச் சொல்லுங்கள்',
      lead: 'சில வரிகள் போதும். மென்பொருளை உருவாக்குபவர்களிடமே பேசுகிறீர்கள்; பொருந்தாது என்று நினைத்தால் அதையும் வெளிப்படையாகச் சொல்வோம்.',
    },
  },
};
