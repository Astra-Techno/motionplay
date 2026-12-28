import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';

interface Named {
  readonly name: string;
  readonly text: string;
}
interface AboutText {
  readonly hero: { title: string; lead: string };
  readonly idea: { title: string; text: readonly string[] };
  readonly founder: { role: string; lead: string; go: string; alt: string };
  readonly engine: { title: string; lead: string; alt: string; points: readonly Named[] };
  readonly road: {
    title: string;
    /** When, and what: the first one stands today, the others are planned. */
    steps: readonly { when: string; title: string; list: readonly string[] }[];
    note: string;
  };
  readonly outward: {
    title: string;
    lead: string;
    list: readonly (Named & { go: string; path: string })[];
  };
  readonly end: { title: string; lead: string };
}

/** Recorded in the software: the film beside what the engine does. */
export const aboutFilm: ExperienceId = 'wall-volley';

/**
 * Who we are, what stands and where it goes. Each fact in one section only. About the founder only
 * what is confirmed: experience, profession, place.
 */
export const about: Local<AboutText> = {
  en: {
    hero: {
      title: 'Made in Sivakasi.\nMade for any screen.',
      lead: '{company} turns an ordinary screen and an ordinary camera into something people play with their whole body.',
    },
    idea: {
      title: 'Why should play need a controller?',
      text: [
        'Interactive installations can need depth sensors, controllers or wearables. All of these have to be bought, charged, cleaned and replaced. {brand} starts with equipment that is sold everywhere: a television shows the experience, and an Android phone is the camera.',
        'This decision shapes the rest: what a school has to buy, how quickly a station can be set up, and what happens when a part fails. The spare part is another phone or another TV.',
      ],
    },
    founder: {
      role: 'Founder',
      lead: 'Software architect with more than 15 years of experience, based in {place}.',
      go: 'Write to {founder}',
      alt: '{founder}, founder of {brand}',
    },
    engine: {
      title: 'One engine beneath every experience',
      lead: 'New experiences are to come without new hardware. That is why the software is built in layers.',
      alt: 'Wall Volley, recorded in the software: a player returns a ball against a wall of light',
      points: [
        {
          name: 'Shared parts are written once',
          text: 'Tracking, camera, menus, sound and scores belong to the engine. Each experience is a module on top of it.',
        },
        {
          name: 'The work happens on the spot',
          text: 'The body is found on the device in the room. No server takes part while people play, and no picture is sent.',
        },
        {
          name: 'Languages stand apart',
          text: 'Tamil and English came first. Texts are kept outside the program, so that further languages can follow.',
        },
        {
          name: 'Every change is tested',
          text: 'Automatic tests check the rules, the reading of movements and the app. What they cannot judge is tried with players.',
        },
      ],
    },
    road: {
      title: 'What stands, and what comes next',
      steps: [
        {
          when: 'Today',
          title: 'A product you can play',
          list: [
            'Six experiences and an exhibition mode for halls',
            'An Android app for TV and phone, as a preview build',
            '217 learning questions, and rounds that teachers write themselves',
          ],
        },
        {
          when: '8 January 2027',
          title: 'Presentation at StartupTN',
          list: ['Live, with a player in front of the screen'],
        },
        {
          when: 'Then',
          title: 'First installations',
          list: [
            'With schools and venues',
            'A release version of the app, signed for commercial use',
            'Trials with projectors, LED walls and further cameras',
          ],
        },
        {
          when: 'Later',
          title: 'Many places at once',
          list: ['Licences and remote management', 'More than one player'],
        },
      ],
      note: 'Planned steps. We name dates when a feature can be shown.',
    },
    outward: {
      title: 'From Sivakasi outward',
      lead: 'We grow through people who already know their town, their customers or their country.',
      list: [
        {
          name: 'Tamil Nadu',
          text: 'First installations with schools and venues that have a room, a contact person and an honest opinion.',
          go: 'Arrange a demonstration',
          path: '/contact/?kind=demo',
        },
        {
          name: 'India',
          text: 'Operators, event companies, distributors and AV installers who add {brand} to what they already offer.',
          go: 'See the business models',
          path: '/business/',
        },
        {
          name: 'Other countries',
          text: 'Partners who bring the language, the rules and the first customer of their country.',
          go: 'For international partners',
          path: '/business/international/',
        },
      ],
    },
    end: {
      title: 'Ask us anything that is missing here',
      lead: 'Investors, partners and journalists are welcome to write as well.',
    },
  },
  ta: {
    hero: {
      title: 'சிவகாசியில் உருவானது.\nஎந்தத் திரைக்கும் ஏற்றது.',
      lead: '{company} சாதாரணத் திரையையும் சாதாரணக் கேமராவையும், மக்கள் முழு உடலாலும் விளையாடும் அனுபவமாக மாற்றுகிறது.',
    },
    idea: {
      title: 'விளையாட ஏன் ஒரு கன்ட்ரோலர் தேவை?',
      text: [
        'ஊடாடும் நிறுவல்களுக்கு ஆழ உணரிகள், கன்ட்ரோலர்கள், உடலில் அணியும் கருவிகள் தேவைப்படலாம்; அவற்றை வாங்க, சார்ஜ் செய்ய, சுத்தம் செய்ய, மாற்ற வேண்டும். எங்கும் கிடைக்கும் உபகரணங்களிலிருந்து {brand} தொடங்குகிறது: டிவி அனுபவத்தைக் காட்டுகிறது, ஓர் Android ஃபோனே கேமரா.',
        'இந்த முடிவே மற்ற அனைத்தையும் தீர்மானிக்கிறது: ஒரு பள்ளி எதை வாங்க வேண்டும், ஒரு நிலையத்தை எவ்வளவு விரைவில் அமைக்கலாம், ஒரு பாகம் பழுதானால் என்ன செய்வது. மாற்றுப் பாகம் இன்னொரு ஃபோன் அல்லது இன்னொரு டிவி.',
      ],
    },
    founder: {
      role: 'நிறுவனர்',
      lead: '15 ஆண்டுகளுக்கும் மேலான அனுபவம் கொண்ட மென்பொருள் கட்டமைப்பாளர் (Software Architect). இடம்: {place}.',
      go: '{founder}-க்கு எழுத',
      alt: '{founder}, {brand} நிறுவனர்',
    },
    engine: {
      title: 'ஒவ்வோர் அனுபவத்திற்கும் அடியில் ஒரே இயங்குதளம்',
      lead: 'புதிய உபகரணம் இல்லாமலே புதிய அனுபவங்கள் வர வேண்டும். அதனால்தான் மென்பொருள் அடுக்குகளாக உருவாக்கப்பட்டுள்ளது.',
      alt: 'மென்பொருளில் பதிவு செய்யப்பட்ட Wall Volley: ஒளிரும் சுவரை நோக்கிப் பந்தைத் திருப்பி அடிக்கும் ஒருவர்',
      points: [
        {
          name: 'பொதுவான பகுதிகள் ஒருமுறை மட்டுமே',
          text: 'அசைவுக் கண்காணிப்பு, கேமரா, மெனு, ஒலி, புள்ளிகள் ஆகியவை இயங்குதளத்தில் உள்ளன. ஒவ்வோர் அனுபவமும் அதன் மேல் இயங்கும் தனித் தொகுதி.',
        },
        {
          name: 'செயலாக்கம் அதே இடத்தில்',
          text: 'அறையில் உள்ள சாதனமே உடலின் நிலையைக் கண்டறிகிறது. விளையாடும்போது எந்தச் சர்வரும் பங்கேற்பதில்லை; எந்தப் படமும் அனுப்பப்படுவதில்லை.',
        },
        {
          name: 'மொழிகள் தனியாக',
          text: 'முதலில் தமிழும் ஆங்கிலமும். உரைகள் நிரலுக்கு வெளியே வைக்கப்படுவதால், மேலும் பல மொழிகளைச் சேர்க்க முடியும்.',
        },
        {
          name: 'ஒவ்வொரு மாற்றமும் சோதிக்கப்படுகிறது',
          text: 'விளையாட்டு விதிகளையும் அசைவுக் கணிப்பையும் செயலியையும் தானியங்கிச் சோதனைகள் சரிபார்க்கின்றன. அவற்றால் மதிப்பிட முடியாதவை விளையாடியே சோதிக்கப்படுகின்றன.',
        },
      ],
    },
    road: {
      title: 'இன்று உள்ளவையும் அடுத்து வருபவையும்',
      steps: [
        {
          when: 'இன்று',
          title: 'விளையாடிப் பார்க்கக்கூடிய தயாரிப்பு',
          list: [
            'ஆறு அனுபவங்களும், அரங்குகளுக்கான கண்காட்சி முறையும்',
            'டிவிக்கும் ஃபோனுக்குமான Android செயலி, முன்னோட்டப் பதிப்பாக',
            '217 கற்றல் கேள்விகள்; ஆசிரியர்களே எழுதும் சுற்றுகள்',
          ],
        },
        {
          when: '8 ஜனவரி 2027',
          title: 'StartupTN-இல் அறிமுகம்',
          list: ['திரையின் முன் ஒருவர் விளையாட, நேரடியாக'],
        },
        {
          when: 'அதன் பின்',
          title: 'முதல் நிறுவல்கள்',
          list: [
            'பள்ளிகளிலும் மையங்களிலும்',
            'வணிகப் பயன்பாட்டிற்காகக் கையொப்பமிட்ட வெளியீட்டுப் பதிப்பு',
            'புரொஜெக்டர், LED சுவர், பிற கேமராக்களுடன் சோதனைகள்',
          ],
        },
        {
          when: 'பின்னர்',
          title: 'ஒரே நேரத்தில் பல இடங்கள்',
          list: ['உரிமங்களும் தொலை நிர்வாகமும்', 'ஒன்றுக்கும் மேற்பட்டவர்கள் விளையாடுதல்'],
        },
      ],
      note: 'திட்டமிட்டுள்ள படிகள். ஒரு வசதியைக் காட்ட முடியும்போது அதற்கான தேதியைச் சொல்வோம்.',
    },
    outward: {
      title: 'சிவகாசியிலிருந்து வெளியே',
      lead: 'தங்கள் ஊரையும் வாடிக்கையாளர்களையும் நாட்டையும் ஏற்கனவே அறிந்தவர்களுடன் சேர்ந்து வளர்கிறோம்.',
      list: [
        {
          name: 'தமிழ்நாடு',
          text: 'ஓர் அறை, தொடர்புக்கு ஒருவர், வெளிப்படையான கருத்து ஆகியவற்றைத் தரக்கூடிய பள்ளிகளிலும் மையங்களிலும் முதல் நிறுவல்கள்.',
          go: 'டெமோவுக்கு ஏற்பாடு செய்ய',
          path: '/contact/?kind=demo',
        },
        {
          name: 'இந்தியா',
          text: 'தங்கள் சேவையில் {brand}-ஐச் சேர்க்கும் நிலைய உரிமையாளர்கள், நிகழ்ச்சி நிறுவனங்கள், விநியோகஸ்தர்கள், AV நிறுவுநர்கள்.',
          go: 'வணிக மாதிரிகளைப் பார்க்க',
          path: '/business/',
        },
        {
          name: 'பிற நாடுகள்',
          text: 'தங்கள் நாட்டின் மொழி, விதிமுறைகள், முதல் வாடிக்கையாளர் ஆகியவற்றைக் கொண்டு வரும் கூட்டாளர்கள்.',
          go: 'சர்வதேசக் கூட்டாளர்களுக்கு',
          path: '/business/international/',
        },
      ],
    },
    end: {
      title: 'இங்கே இல்லாத எதையும் எங்களிடம் கேளுங்கள்',
      lead: 'முதலீட்டாளர்கள், கூட்டாளர்கள், பத்திரிகையாளர்கள் அனைவரும் எழுதலாம்.',
    },
  },
};
