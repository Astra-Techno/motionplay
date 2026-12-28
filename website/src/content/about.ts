import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';

interface Named {
  readonly name: string;
  readonly text: string;
}
interface AboutText {
  readonly hero: { title: string; lead: string; alt: string };
  readonly idea: { title: string; text: readonly string[] };
  readonly founder: { role: string; lead: string; title: string; points: readonly Named[] };
  readonly engine: { title: string; lead: string };
  readonly state: {
    title: string;
    lead: string;
    now: { title: string; list: readonly string[] };
    next: { title: string; list: readonly string[] };
    note: string;
  };
  readonly claims: { title: string; list: readonly Named[] };
  readonly looking: { title: string; lead: string; list: readonly (Named & { path: string })[] };
  readonly facts: { title: string; rows: readonly (readonly [string, string])[] };
  readonly end: { title: string; lead: string };
}

/** Recorded in the software; its film stands at the top of the page. */
export const aboutFilm: ExperienceId = 'wall-volley';

export const about: Local<AboutText> = {
  en: {
    hero: {
      title: 'Motion-based experiences, developed in Sivakasi',
      lead: '{company} makes software that turns an ordinary screen and an ordinary camera into something people play with their whole body. We are at an early stage, and this page says what that means.',
      alt: 'Wall Volley, recorded in the software: a player returns a ball against a wall of light',
    },
    idea: {
      title: 'An ordinary TV and an ordinary phone are enough.',
      text: [
        'Interactive installations can need depth sensors, controllers or wearables. Each of them has to be bought, charged, cleaned and replaced.',
        '{brand} starts with equipment that is sold everywhere. A television shows the experience. An Android phone is the camera, finds the position of the player’s body and sends only that position to the TV.',
        'This decision shapes the rest: what a school has to buy, how quickly a station can be set up, and what happens when a part fails. The spare part is another phone or another TV.',
      ],
    },
    founder: {
      role: 'Founder',
      lead: 'Software architect with more than 15 years of experience.',
      title: 'How the product is built',
      points: [
        {
          name: 'Shared parts are written once',
          text: 'Body tracking, camera, menus, sound and scores belong to one engine. An experience is a module on top of it, so a new one does not disturb the others.',
        },
        {
          name: 'The work happens on the spot',
          text: 'The body is found on the device in the room. No server of ours takes part while people play, and nobody’s picture has to leave the building.',
        },
        {
          name: 'Tamil and English from the beginning',
          text: 'The learning activities and this website exist in both languages. Texts are kept apart from the program, so that further languages can be added.',
        },
        {
          name: 'Every change is tested',
          text: 'Automatic tests check the rules of the games, the reading of movements and the app whenever the software changes. What they cannot judge has to be tried with players, on a TV and a phone.',
        },
      ],
    },
    engine: {
      title: 'Six experiences on one engine',
      lead: 'Adventure, sport, learning and dance share the same tracking, the same menus and the same installation.',
    },
    state: {
      title: 'Where the product stands',
      lead: 'As of December 2026.',
      now: {
        title: 'What exists today',
        list: [
          'Six experiences that can be played, on an Android TV with a phone as the camera',
          'An Android app for TV and phone, as a preview build, which runs without internet once installed',
          'An exhibition mode with event name, logo, chosen experiences and the best scores of the day',
          '217 learning questions in Tamil and English for three age groups, and questions that teachers write themselves',
          'Live body tracking in the browser, to try on this website',
        ],
      },
      next: {
        title: 'What comes next',
        list: [
          'First installations with schools and venues, and what we learn from them',
          'A release version of the app, signed for commercial use',
          'Trials with projectors, LED walls and further cameras',
          'Licences and device activation',
          'Remote management of several stations, and experiences for more than one player',
        ],
      },
      note: 'What comes next is a plan and not a promise. We name dates when a feature can be shown.',
    },
    claims: {
      title: 'What we do not claim',
      list: [
        {
          name: 'That it improves marks or health',
          text: 'Students answer by moving, and players are active. What this does for learning or fitness has not been studied for {brand}.',
        },
        {
          name: 'That it earns a certain income',
          text: 'We publish no earnings. The revenue calculator works with your own assumptions and says so.',
        },
        {
          name: 'That every configuration is proven',
          text: 'We have tried a TV with a phone as its camera. Projection and LED installations are designed and offered as projects, and checked for each site.',
        },
        {
          name: 'That others already vouch for us',
          text: 'You will find no customer logos, awards or certificates here. We will show installations when they exist and their owners agree.',
        },
        {
          name: 'That the app is finished',
          text: 'It is a preview for evaluation. Its open points are listed on the download page.',
        },
      ],
    },
    looking: {
      title: 'Whom we would like to meet',
      lead: 'The first partners influence what is built next.',
      list: [
        {
          name: 'Schools and venues for first installations',
          text: 'A room, a contact person and honest feedback. We plan the station together with you and agree the terms beforehand.',
          path: '/contact/?kind=demo',
        },
        {
          name: 'Operators and event companies',
          text: 'People who know their visitors, and want to add paid stations or event rentals to what they do.',
          path: '/business/operator/',
        },
        {
          name: 'Distributors',
          text: 'Companies that already sell to schools, entertainment venues or AV customers in their region.',
          path: '/business/distributor/',
        },
        {
          name: 'Hardware and installation partners',
          text: 'Makers and installers of displays, projectors, cameras and stands, to test configurations with us.',
          path: '/business/installation/',
        },
      ],
    },
    facts: {
      title: 'At a glance',
      rows: [
        ['Place', '{place}'],
        ['Founder', '{founder}'],
        ['Field', 'Camera-based interactive experiences for education, entertainment and business'],
        ['Stage', 'Early stage, preview build available'],
        ['Languages', 'Tamil and English'],
        ['Public presentation', 'StartupTN, 8 January 2027'],
      ],
    },
    end: {
      title: 'Ask us anything that is missing here',
      lead: 'Investors, partners and journalists are welcome to write as well.',
    },
  },
  ta: {
    hero: {
      title: 'உடலசைவால் இயங்கும் அனுபவங்கள், சிவகாசியில் உருவாகின்றன',
      lead: 'சாதாரணத் திரையையும் சாதாரணக் கேமராவையும், மக்கள் முழு உடலாலும் விளையாடும் ஒன்றாக மாற்றும் மென்பொருளை {company} உருவாக்குகிறது. நாங்கள் தொடக்க நிலையில் இருக்கிறோம்; அதன் பொருள் என்ன என்பதை இந்தப் பக்கம் சொல்கிறது.',
      alt: 'மென்பொருளில் பதிவு செய்யப்பட்ட Wall Volley: ஒளிரும் சுவரை நோக்கிப் பந்தைத் திருப்பி அடிக்கும் ஒருவர்',
    },
    idea: {
      title: 'ஒரு சாதாரண டிவியும் ஒரு சாதாரண ஃபோனும் போதும்.',
      text: [
        'ஊடாடும் நிறுவல்களுக்கு ஆழ உணரிகள், கன்ட்ரோலர்கள், உடலில் அணியும் கருவிகள் தேவைப்படலாம். அவை ஒவ்வொன்றையும் வாங்க வேண்டும், சார்ஜ் செய்ய வேண்டும், சுத்தம் செய்ய வேண்டும், மாற்ற வேண்டும்.',
        'எங்கும் கிடைக்கும் உபகரணங்களிலிருந்து {brand} தொடங்குகிறது. டிவி அனுபவத்தைக் காட்டுகிறது. ஓர் Android ஃபோன் கேமராவாக இருந்து, விளையாடுபவரின் உடல் நிலையைக் கண்டறிந்து, அந்த நிலையை மட்டும் டிவிக்கு அனுப்புகிறது.',
        'இந்த முடிவே மற்ற அனைத்தையும் தீர்மானிக்கிறது: ஒரு பள்ளி எதை வாங்க வேண்டும், ஒரு நிலையத்தை எவ்வளவு விரைவில் அமைக்கலாம், ஒரு பாகம் பழுதானால் என்ன செய்வது. மாற்றுப் பாகம் இன்னொரு ஃபோன் அல்லது இன்னொரு டிவி.',
      ],
    },
    founder: {
      role: 'நிறுவனர்',
      lead: '15 ஆண்டுகளுக்கும் மேலான அனுபவம் கொண்ட மென்பொருள் கட்டமைப்பாளர் (Software Architect).',
      title: 'தயாரிப்பு எப்படி உருவாக்கப்படுகிறது',
      points: [
        {
          name: 'பொதுவான பகுதிகள் ஒருமுறை மட்டுமே',
          text: 'உடல் அசைவுக் கண்காணிப்பு, கேமரா, மெனு, ஒலி, புள்ளிகள் ஆகியவை ஒரே இன்ஜினில் உள்ளன. ஒவ்வோர் அனுபவமும் அதன் மேல் இயங்கும் தனித் தொகுதி. எனவே புதிய ஒன்றைச் சேர்ப்பது மற்றவற்றைப் பாதிப்பதில்லை.',
        },
        {
          name: 'செயலாக்கம் அதே இடத்தில்',
          text: 'அறையில் உள்ள சாதனமே உடலின் நிலையைக் கண்டறிகிறது. மக்கள் விளையாடும்போது எங்கள் சர்வர் எதுவும் பங்கேற்பதில்லை; யாருடைய படமும் கட்டடத்தை விட்டு வெளியேறத் தேவையில்லை.',
        },
        {
          name: 'தொடக்கம் முதலே தமிழும் ஆங்கிலமும்',
          text: 'கற்றல் செயல்பாடுகளும் இந்த இணையதளமும் இரு மொழிகளிலும் உள்ளன. உரைகள் நிரலிலிருந்து தனியாக வைக்கப்படுவதால், மேலும் பல மொழிகளைச் சேர்க்க முடியும்.',
        },
        {
          name: 'ஒவ்வொரு மாற்றமும் சோதிக்கப்படுகிறது',
          text: 'மென்பொருள் மாறும்போதெல்லாம் விளையாட்டு விதிகளையும் அசைவுக் கணிப்பையும் செயலியையும் தானியங்கிச் சோதனைகள் சரிபார்க்கின்றன. அவற்றால் மதிப்பிட முடியாதவற்றை டிவியிலும் ஃபோனிலும் நேரடியாக விளையாடியே சோதிக்க வேண்டும்.',
        },
      ],
    },
    engine: {
      title: 'ஒரே இன்ஜினில் ஆறு அனுபவங்கள்',
      lead: 'சாகசம், விளையாட்டு, கற்றல், நடனம்: எல்லாவற்றிற்கும் அதே கண்காணிப்பு, அதே மெனு, அதே நிறுவல்.',
    },
    state: {
      title: 'தயாரிப்பு இப்போது எந்த நிலையில் உள்ளது',
      lead: 'டிசம்பர் 2026 நிலவரம்.',
      now: {
        title: 'இன்று உள்ளவை',
        list: [
          'ஃபோனைக் கேமராவாகக் கொண்ட Android டிவியில் விளையாடக்கூடிய ஆறு அனுபவங்கள்',
          'டிவிக்கும் ஃபோனுக்குமான Android செயலி, முன்னோட்டப் பதிப்பாக; நிறுவிய பின் இணையம் தேவையில்லை',
          'நிகழ்ச்சியின் பெயர், சின்னம், தேர்ந்தெடுத்த அனுபவங்கள், அன்றைய சிறந்த புள்ளிகளுடன் கண்காட்சி முறை',
          'மூன்று வயதுப் பிரிவுகளுக்குத் தமிழிலும் ஆங்கிலத்திலும் 217 கற்றல் கேள்விகள்; ஆசிரியர்கள் தாங்களே எழுதும் கேள்விகளும்',
          'இந்த இணையதளத்தில் முயன்று பார்க்க, உலாவியிலேயே நேரடி உடல் அசைவுக் கண்காணிப்பு',
        ],
      },
      next: {
        title: 'அடுத்து வருபவை',
        list: [
          'பள்ளிகளிலும் மையங்களிலும் முதல் நிறுவல்கள்; அவற்றிலிருந்து நாங்கள் கற்பவை',
          'வணிகப் பயன்பாட்டிற்காகக் கையொப்பமிட்ட வெளியீட்டுப் பதிப்பு',
          'புரொஜெக்டர், LED சுவர், பிற கேமராக்களுடன் சோதனைகள்',
          'உரிமங்களும் சாதனச் செயல்படுத்தலும்',
          'பல நிலையங்களைத் தொலைவிலிருந்து நிர்வகித்தல்; ஒன்றுக்கும் மேற்பட்டவர்கள் விளையாடும் அனுபவங்கள்',
        ],
      },
      note: 'அடுத்து வருபவை எங்கள் திட்டம்; உறுதிமொழி அல்ல. ஒரு வசதியைக் காட்ட முடிந்த பிறகே அதற்கான தேதியைச் சொல்வோம்.',
    },
    claims: {
      title: 'நாங்கள் சொல்லாதவை',
      list: [
        {
          name: 'மதிப்பெண்ணையோ உடல்நலத்தையோ மேம்படுத்தும் என்று',
          text: 'மாணவர்கள் அசைவால் பதிலளிக்கிறார்கள்; விளையாடுபவர்கள் சுறுசுறுப்பாக இயங்குகிறார்கள். இது கற்றலுக்கோ உடற்தகுதிக்கோ என்ன தருகிறது என்பது {brand} தொடர்பாக இன்னும் ஆராயப்படவில்லை.',
        },
        {
          name: 'குறிப்பிட்ட வருமானம் கிடைக்கும் என்று',
          text: 'வருமான எண்களை நாங்கள் வெளியிடுவதில்லை. வருவாய்க் கணிப்பான் உங்கள் சொந்த அனுமானங்களைக் கொண்டே கணக்கிடுகிறது; அதை அங்கேயே சொல்கிறோம்.',
        },
        {
          name: 'எல்லா அமைப்புகளும் நிரூபிக்கப்பட்டவை என்று',
          text: 'ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பை நாங்கள் பயன்படுத்திப் பார்த்துள்ளோம். புரொஜெக்டர், LED நிறுவல்கள் தனித் திட்டங்களாக வடிவமைக்கப்பட்டு வழங்கப்படுகின்றன; ஒவ்வோர் இடத்திலும் சரிபார்க்கப்படும்.',
        },
        {
          name: 'மற்றவர்கள் ஏற்கனவே எங்களுக்குச் சான்று தருகிறார்கள் என்று',
          text: 'வாடிக்கையாளர் சின்னங்கள், விருதுகள், சான்றிதழ்கள் எதையும் இங்கே காண மாட்டீர்கள். நிறுவல்கள் உருவாகி, உரிமையாளர்கள் சம்மதிக்கும்போது அவற்றைக் காட்டுவோம்.',
        },
        {
          name: 'செயலி முழுமை பெற்றுவிட்டது என்று',
          text: 'இது மதிப்பிட்டுப் பார்ப்பதற்கான முன்னோட்டம். இன்னும் முடியாதவை பதிவிறக்கப் பக்கத்தில் பட்டியலிடப்பட்டுள்ளன.',
        },
      ],
    },
    looking: {
      title: 'நாங்கள் சந்திக்க விரும்புபவர்கள்',
      lead: 'அடுத்து என்ன உருவாக வேண்டும் என்பதில் முதல் கூட்டாளர்களுக்குப் பங்கு உண்டு.',
      list: [
        {
          name: 'முதல் நிறுவல்களுக்கான பள்ளிகளும் மையங்களும்',
          text: 'ஓர் அறை, தொடர்புக்கு ஒருவர், வெளிப்படையான கருத்து. நிலையத்தை உங்களுடன் சேர்ந்து திட்டமிட்டு, விதிமுறைகளை முன்பே பேசி முடிவு செய்வோம்.',
          path: '/contact/?kind=demo',
        },
        {
          name: 'இயக்குநர்களும் நிகழ்ச்சி நிறுவனங்களும்',
          text: 'தங்கள் வாடிக்கையாளர்களை அறிந்து, கட்டண நிலையங்களையோ நிகழ்ச்சி வாடகையையோ தங்கள் சேவையில் சேர்க்க விரும்புபவர்கள்.',
          path: '/business/operator/',
        },
        {
          name: 'விநியோகஸ்தர்கள்',
          text: 'தங்கள் பகுதியில் பள்ளிகளுக்கோ பொழுதுபோக்கு மையங்களுக்கோ AV வாடிக்கையாளர்களுக்கோ ஏற்கனவே விற்பனை செய்யும் நிறுவனங்கள்.',
          path: '/business/distributor/',
        },
        {
          name: 'உபகரண, நிறுவல் கூட்டாளர்கள்',
          text: 'திரை, புரொஜெக்டர், கேமரா, தாங்கி ஆகியவற்றைத் தயாரிப்பவர்களும் நிறுவுபவர்களும்; அமைப்புகளை எங்களுடன் சேர்ந்து சோதிக்க.',
          path: '/business/installation/',
        },
      ],
    },
    facts: {
      title: 'ஒரே பார்வையில்',
      rows: [
        ['இடம்', '{place}'],
        ['நிறுவனர்', '{founder}'],
        ['துறை', 'கல்வி, பொழுதுபோக்கு, வணிகத்திற்கான கேமராவழி ஊடாடும் அனுபவங்கள்'],
        ['நிலை', 'தொடக்க நிலை; முன்னோட்டப் பதிப்பு கிடைக்கிறது'],
        ['மொழிகள்', 'தமிழ், ஆங்கிலம்'],
        ['பொது அறிமுகம்', 'StartupTN, 8 ஜனவரி 2027'],
      ],
    },
    end: {
      title: 'இங்கே இல்லாத எதையும் எங்களிடம் கேளுங்கள்',
      lead: 'முதலீட்டாளர்கள், கூட்டாளர்கள், பத்திரிகையாளர்கள் அனைவரும் எழுதலாம்.',
    },
  },
};
