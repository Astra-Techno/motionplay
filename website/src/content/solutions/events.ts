import type { Local } from '../../i18n';
import type { SolutionText } from '../solution';

export const events: Local<SolutionText> = {
  en: {
    hero: {
      title: 'Portable entertainment that guests take part in',
      lead: 'For weddings, birthdays, company evenings and exhibitions. Nobody needs practice before the first turn.',
      alt: 'An event hall with a projected interactive game and guests around it',
    },
    problem: {
      title: 'Between the programme points, guests wait.',
      text: 'A band, a speaker or a magician needs the attention of the whole hall at a fixed hour. The time before and after belongs to nobody.',
      answer:
        'This set runs beside your programme and stops when the speeches begin. An operator looks after it until it is packed again.',
      points: [
        {
          name: 'Weddings',
          text: 'A dance corner next to the reception, with the names of the couple on the screen.',
        },
        {
          name: 'Birthdays',
          text: 'Short games for mixed ages, in an order that begins gently and leaves the contest for later.',
        },
        {
          name: 'Company evenings',
          text: 'A contest between tables, with a final before dinner.',
        },
        {
          name: 'Exhibitions and launches',
          text: 'A loop that runs without a host, under your logo: demonstration play, a round for whoever steps in, then the next visitor.',
        },
      ],
    },
    experiences: {
      title: 'Cricket with a score, and a dance clip to keep',
      why: [
        'Six balls for each guest, in a game that most Indian guests know. The best score of the evening is the target for the next one.',
        'A character copies the dancer. If they ask for it, 15, 30 or 60 seconds are saved as a clip.',
        'For younger guests with energy to spare, away from the dining tables.',
      ],
    },
    setup: {
      title: 'A set that is built up in the hall',
      text: 'We propose the {brand} Arena, with projection onto a free-standing screen, and try it in your kind of hall before we confirm it. In daylight or a small room a TV on a stand is better; that set we have tried ourselves.',
      alt: 'A free-standing projection screen with a projector and a camera',
      rows: [
        ['Display', 'Projection of 100 to 150 inches, or a TV of up to 65 inches'],
        ['Area', 'About 5 by 6 metres for projection, about 3 by 3 with a TV'],
        ['Light', 'Curtains closed and no stage light on the screen; a soft lamp for the player'],
        ['Power', 'Two sockets on one circuit; a battery backup where the hall uses a generator'],
        [
          'Setup',
          'Two people and a few hours for projection. We ask for photos of the hall beforehand',
        ],
        [
          'Clothes and floor',
          'Long garments and high heels call for dancing, not for the run. A taped line keeps chairs and serving staff clear',
        ],
      ],
    },
    model: {
      title: 'Hired by the day, or part of your offer',
      lead: 'Proposed arrangements. Distance, duration and configuration decide the price, and a date is firm once the terms are agreed in writing.',
      rows: [
        ['Day hire', 'One set with an operator and your choice of games'],
        ['Exhibition stand', 'One set for all days of the fair'],
        ['Launch or campaign', 'A set and an agreed amount of content made for the brand'],
        ['Planner cooperation', 'Repeated bookings, or a set that your own team learns to run'],
      ],
    },
    faq: {
      title: 'What hosts and planners ask',
      list: [
        {
          q: 'We expect 500 guests. Can everybody play?',
          a: 'No. One guest plays at a time, and an hour holds about 20 to 30 turns at best. At a large wedding most people will watch and cheer. If you want many to take part, plan more hours or ask us about a second set.',
        },
        {
          q: 'How do guests receive their dance clip?',
          a: 'It is saved on the device that ran the studio, and handed over from there. With a TV and a phone as its camera, the clip shows only the character; to be in it themselves, guests dance in front of the phone or tablet that runs the studio. Everybody in the picture must agree first, and a parent for every child.',
        },
        {
          q: 'Which music may we use?',
          a: 'The experiences bring their own sound. The studio also accepts a song file of yours, but no protected files from streaming services. The rights to that song are the organiser’s responsibility.',
        },
        {
          q: 'Can it stand outdoors?',
          a: 'Not in daylight, wind or rain. A covered place after dark may work, but we would look at it first.',
        },
        {
          q: 'Is this the finished product?',
          a: 'The software is a preview build, and we say so before you book. Ask for a demonstration before you promise it to your guests.',
        },
      ],
    },
    form: {
      title: 'Ask about your date',
      lead: 'Give us the day, the town, the occasion and the number of guests. We tell you what suits the hall, and also what does not.',
    },
  },
  ta: {
    hero: {
      title: 'விருந்தினர்கள் பங்கேற்கும் நடமாடும் பொழுதுபோக்கு',
      lead: 'திருமணம், பிறந்தநாள், நிறுவன விழா, கண்காட்சி ஆகியவற்றிற்கு. விளையாட முன்பயிற்சி தேவையில்லை.',
      alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
    },
    problem: {
      title: 'நிகழ்ச்சிகளுக்கு இடையில் விருந்தினர்கள் காத்திருக்கிறார்கள்.',
      text: 'இசைக்குழுவுக்கும் பேச்சாளருக்கும் குறிப்பிட்ட நேரத்தில் மண்டபம் முழுவதன் கவனமும் தேவை. அதற்கு முன்னும் பின்னும் உள்ள நேரம் யாருக்கும் உரியதாக இல்லை.',
      answer:
        'இந்தத் தொகுப்பு உங்கள் நிகழ்ச்சியுடன் நடக்கும்; உரைகள் தொடங்கும்போது நிற்கும். மீண்டும் எடுத்துச் செல்லும் வரை ஓர் இயக்குநர் கவனித்துக்கொள்வார்.',
      points: [
        {
          name: 'திருமணங்கள்',
          text: 'வரவேற்பு நடக்கும் இடத்தின் அருகில் ஒரு நடன மூலை, மணமக்களின் பெயர் திரையில்.',
        },
        {
          name: 'பிறந்தநாள் விழாக்கள்',
          text: 'பல வயதினருக்கும் குறுகிய விளையாட்டுகள்; எளிதில் தொடங்கி, போட்டியைப் பிற்பகுதிக்கு வைக்கும் வரிசையில்.',
        },
        {
          name: 'நிறுவன விழாக்கள்',
          text: 'மேசைக்கு மேசை ஒரு போட்டி; இரவு உணவுக்கு முன் இறுதிச் சுற்று.',
        },
        {
          name: 'கண்காட்சிகளும் அறிமுகங்களும்',
          text: 'உங்கள் சின்னத்துடன், தொகுப்பாளர் இல்லாமல் இயங்கும் சுழற்சி: செயல்விளக்கம், உள்ளே வருபவருக்கு ஒரு சுற்று, பிறகு அடுத்தவர்.',
        },
      ],
    },
    experiences: {
      title: 'புள்ளிகளுடன் கிரிக்கெட், நினைவாக ஒரு நடனக் காணொளி',
      why: [
        'ஒவ்வொருவருக்கும் ஆறு பந்துகள். விதிகள் பெரும்பாலானோருக்குத் தெரியும்; அன்றைய சிறந்த புள்ளியே அடுத்தவரின் இலக்கு.',
        'ஆடுபவரை ஒரு பாத்திரம் பின்பற்றுகிறது. அவர் கேட்டால் மட்டுமே 15, 30 அல்லது 60 விநாடிக் காணொளி சேமிக்கப்படும்.',
        'சுறுசுறுப்பான இளைய விருந்தினர்களுக்கு; உணவு மேசைகளிலிருந்து தள்ளி.',
      ],
    },
    setup: {
      title: 'மண்டபத்திலேயே அமைக்கப்படும் தொகுப்பு',
      text: 'தனித்து நிற்கும் திரையில் புரொஜெக்டர் மூலம் காட்டும் {brand} Arena அமைப்பை முன்மொழிகிறோம்; உங்களுடையதைப் போன்ற மண்டபத்தில் முயன்ற பிறகே உறுதி செய்கிறோம். பகல் வெளிச்சத்திலும் சிறிய அறையிலும் தாங்கியில் வைத்த டிவியே சிறந்தது; அதை நாங்கள் பயன்படுத்திப் பார்த்துள்ளோம்.',
      alt: 'புரொஜெக்டரும் கேமராவும் கொண்ட தனித்து நிற்கும் திரை',
      rows: [
        ['திரை', '100 முதல் 150 அங்குலப் புரொஜெக்டர் திரை, அல்லது 65 அங்குலம் வரை டிவி'],
        ['பரப்பு', 'புரொஜெக்டருக்குச் சுமார் 5 x 6 மீட்டர், டிவிக்குச் சுமார் 3 x 3 மீட்டர்'],
        [
          'வெளிச்சம்',
          'திரைச்சீலைகள் மூடப்பட்டு, மேடை விளக்கு திரையில் படாமல்; விளையாடுபவருக்கு மென்மையான விளக்கு',
        ],
        ['மின்சாரம்', 'ஒரே சர்க்யூட்டில் இரண்டு இணைப்புகள்; ஜெனரேட்டர் உள்ள மண்டபங்களில் பேட்டரி காப்பு'],
        ['அமைத்தல்', 'புரொஜெக்டர் தொகுப்பிற்கு இருவர், சில மணி நேரம். மண்டபத்தின் படங்களை முன்கூட்டியே கேட்போம்'],
        [
          'உடையும் தளமும்',
          'பட்டுச் சேலைக்கும் உயரமான காலணிக்கும் ஓட்டத்தைவிட நடனமே பொருந்தும். நாற்காலிகளும் பரிமாறுபவர்களும் விலகியிருக்கத் தரையில் ஒரு கோடு',
        ],
      ],
    },
    model: {
      title: 'நாள் வாடகை, அல்லது உங்கள் சேவையின் பகுதியாக',
      lead: 'முன்மொழியப்படும் ஏற்பாடுகள். தொலைவு, கால அளவு, அமைப்பு ஆகியவை விலையைத் தீர்மானிக்கும்; விதிமுறைகள் எழுத்து வடிவில் முடிவான பிறகே தேதி உறுதியாகும்.',
      rows: [
        ['நாள் வாடகை', 'இயக்குநருடன் ஒரு தொகுப்பு; நீங்கள் தேர்ந்தெடுக்கும் விளையாட்டுகள்'],
        ['கண்காட்சி அரங்கு', 'கண்காட்சி நாட்கள் முழுவதும் ஒரு தொகுப்பு'],
        ['அறிமுகம் அல்லது பிரசாரம்', 'ஒரு தொகுப்பும், பிராண்டிற்கென உருவாக்க ஒப்புக்கொண்ட உள்ளடக்கமும்'],
        ['ஒருங்கிணைப்பாளர் கூட்டணி', 'தொடர் முன்பதிவுகள், அல்லது உங்கள் குழுவே இயக்கக் கற்கும் ஒரு தொகுப்பு'],
      ],
    },
    faq: {
      title: 'விழா நடத்துபவர்கள் கேட்பவை',
      list: [
        {
          q: '500 விருந்தினர்கள் வருகிறார்கள். எல்லோரும் விளையாட முடியுமா?',
          a: 'முடியாது. ஒரு நேரத்தில் ஒருவர்; ஒரு மணி நேரத்தில் அதிகபட்சம் 20 முதல் 30 வாய்ப்புகள். பெரிய திருமணத்தில் பெரும்பாலானோர் பார்த்து உற்சாகப்படுத்துவார்கள். நிறையப் பேர் பங்கேற்க வேண்டுமென்றால் கூடுதல் நேரம் ஒதுக்குங்கள், அல்லது இரண்டாவது தொகுப்பு பற்றிக் கேளுங்கள்.',
        },
        {
          q: 'விருந்தினர்களுக்கு நடனக் காணொளி எப்படிக் கிடைக்கும்?',
          a: 'Studio இயங்கிய சாதனத்தில் சேமித்து அங்கிருந்து தரப்படும். டிவிக்கு ஃபோன் கேமராவாக இருக்கும்போது காணொளியில் பாத்திரம் மட்டுமே இருக்கும்; தாங்களும் இடம்பெற விரும்புபவர்கள் Studio இயங்கும் ஃபோன் அல்லது டேப்லெட்டின் முன் ஆட வேண்டும். படத்தில் உள்ள எல்லோரும் முதலில் ஒப்புக்கொள்ள வேண்டும்; குழந்தைக்குப் பெற்றோர் ஒப்புதல் தர வேண்டும்.',
        },
        {
          q: 'எந்த இசையைப் பயன்படுத்தலாம்?',
          a: 'அனுபவங்களுக்குச் சொந்த ஒலியும் இசையும் உண்டு. Studio-வில் உங்கள் பாடல் கோப்பையும் சேர்க்கலாம்; ஸ்ட்ரீமிங் சேவைகளின் பாதுகாக்கப்பட்ட கோப்புகளைச் சேர்க்க முடியாது. அந்தப் பாடலுக்கான உரிமை நிகழ்ச்சி நடத்துபவரின் பொறுப்பு.',
        },
        {
          q: 'திறந்த வெளியில் வைக்கலாமா?',
          a: 'பகல் வெளிச்சம், காற்று, மழை ஆகியவற்றில் முடியாது. இருட்டிய பிறகு கூரையுள்ள இடத்தில் சாத்தியமாகலாம்; முதலில் இடத்தைப் பார்க்க வேண்டும்.',
        },
        {
          q: 'இது முழுமையடைந்த தயாரிப்பா?',
          a: 'மென்பொருள் ஒரு முன்னோட்டப் பதிப்பு; முன்பதிவுக்கு முன்பே அதைச் சொல்கிறோம். விருந்தினர்களுக்கு வாக்களிக்கும் முன் ஒரு டெமோ கேளுங்கள்.',
        },
      ],
    },
    form: {
      title: 'உங்கள் தேதியைப் பற்றிக் கேளுங்கள்',
      lead: 'நாள், ஊர், நிகழ்ச்சி, விருந்தினர்களின் எண்ணிக்கை ஆகியவற்றைச் சொல்லுங்கள். மண்டபத்திற்கு எது பொருந்தும், எது பொருந்தாது என்பதைச் சொல்கிறோம்.',
    },
  },
};
