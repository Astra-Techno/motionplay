import type { Local } from '../../i18n';
import type { SolutionText } from '../solution';

export const events: Local<SolutionText> = {
  en: {
    hero: {
      title: 'Portable entertainment that guests take part in',
      lead: 'For weddings, birthdays, company evenings, launches and exhibitions. The name of the event is on the screen, and nobody needs practice before the first turn.',
      alt: 'An event hall with a projected interactive game and guests around it',
    },
    problem: {
      title: 'Between the programme points, guests wait.',
      text: [
        'A band, a speaker or a magician needs the attention of the whole hall at a fixed hour. The time before and after belongs to nobody.',
        'Planners look for something that can run beside the programme for hours, manages with the sockets and the floor of the hall, and is out of the building the same night.',
      ],
    },
    answer: {
      title: 'It runs beside your programme and stops when the speeches begin',
      lead: 'One set is brought to the hall, built up before the guests arrive and looked after by an operator until it is packed again.',
      points: [
        {
          name: 'Weddings',
          text: 'A dance corner next to the reception, with the names of the couple on the screen. It pauses for the ceremony and the meal.',
        },
        {
          name: 'Birthdays',
          text: 'Short games for mixed ages, in an order that begins gently and leaves the contest for later.',
        },
        {
          name: 'Corporate events',
          text: 'A contest between tables, with the logo of the host on the screen and a final before dinner.',
        },
        {
          name: 'Exhibitions',
          text: 'A loop for stands without a host: demonstration play while it is quiet, a round for whoever steps in, then the next visitor.',
        },
        {
          name: 'Product launches',
          text: 'Name and logo of the product accompany every round. Scenes or games made for the product are quoted separately.',
        },
        {
          name: 'Portable rental',
          text: 'Screen, camera, playing device and sound travel together. You hire a day, or a run of days, and store nothing.',
        },
      ],
    },
    experiences: {
      title: 'A dance clip to keep, and two games with a score',
      lead: 'Dance for every generation, cricket and the run for the cousins who want to win.',
      why: [
        'Guests dance to a chosen song and a character copies them. If they ask for it, 15, 30 or 60 seconds are saved as a clip on the device. An operator runs the studio; it is not part of the unattended exhibition mode.',
        'Six balls for each guest, in a game that most Indian guests need no introduction to. The best score of the evening is the target for the next one.',
        'For younger guests with energy to spare, best placed away from the dining tables.',
      ],
    },
    setup: {
      title: 'A set that is built up in the hall',
      text: 'The {brand} Arena projects onto a free-standing screen. In daylight or a small room a TV on a stand is the better choice, and it is the set we have tried ourselves.',
      alt: 'A free-standing projection screen with a projector and a camera',
      rows: [
        ['Display', 'Projection of 100 to 150 inches, or a TV of up to 65 inches'],
        ['Area', 'About 5 by 6 metres for projection, about 3 by 3 with a TV'],
        ['Light', 'Curtains closed and no stage light on the screen; a soft lamp for the player'],
        ['Power', 'Two sockets on one circuit; a battery backup where the hall uses a generator'],
        ['Setup', 'Two people and a few hours for the projection set'],
        [
          'Status',
          'Projection is a proposal and is tried in your kind of hall before we confirm it',
        ],
      ],
    },
    running: {
      title: 'From the first call to the last box',
      points: [
        {
          name: 'Before the date',
          text: 'We ask for photos of the hall, the position of the sockets, the height of the ceiling and the way from the vehicle to the room.',
        },
        {
          name: 'During the event',
          text: 'The operator invites guests, keeps the turns fair and pauses the games whenever the stage needs silence.',
        },
        {
          name: 'Clothes and floor',
          text: 'Long garments, garlands and high heels call for dancing, not for the run. A taped line keeps chairs, children and serving staff clear of the player.',
        },
        {
          name: 'Consent for clips',
          text: 'Before each recording everybody in the picture must agree, and a parent for every child. A clip that nobody wants to keep is deleted at once.',
        },
        {
          name: 'If something fails',
          text: 'We propose a spare phone and a TV as reserve for a projection evening. After a power cut, a TV set only has to be switched on and joined to the phone again.',
        },
        {
          name: 'Packing up',
          text: 'The set leaves after the last guests. From the hall we need lights on and a clear way to the door.',
        },
      ],
    },
    model: {
      title: 'Hired by the day, or part of your offer',
      lead: 'Proposed for hosts, exhibitors and event planners. Distance, duration and configuration decide the price.',
      heads: ['Arrangement', 'What it includes', 'Occasion'],
      rows: [
        [
          'Day hire',
          'One set with an operator, your choice of games and the name of the event',
          'Weddings, birthdays, college festivals',
        ],
        [
          'Exhibition stand',
          'One set for the days of the fair, with the demonstration loop and your logo',
          'Exhibitors with a stand of their own',
        ],
        [
          'Launch or campaign',
          'A set and an agreed amount of content made for the brand',
          'Product launches and roadshows',
        ],
        [
          'Planner cooperation',
          'Repeated bookings, or a set that your own team learns to run',
          'Planners with dates throughout the year',
        ],
      ],
      note: 'All arrangements are proposals. A date is firm once price, deposit and cancellation are agreed in writing.',
    },
    faq: {
      title: 'What hosts and planners ask',
      list: [
        {
          q: 'We expect 500 guests. Can everybody play?',
          a: 'No. One guest plays at a time, and an hour holds about 20 to 30 turns at best. At a large wedding most people will watch and cheer. If you want many to take part, plan more hours or ask us about a second set.',
        },
        {
          q: 'Do guests receive their dance clip?',
          a: 'On request it is saved on the device that ran the studio, and handed over from there. When a phone serves as the camera of a TV, the clip shows only the character, because no picture is sent to the TV. To be in the clip themselves, guests dance in front of the phone or tablet that runs the studio. We test recording on the equipment before your date.',
        },
        {
          q: 'Which music may we use?',
          a: 'The experiences bring their own sound. The studio also accepts a song file of yours, but no protected files from streaming services. The rights to that song, in the hall and in any clip that is shared, are the organiser’s responsibility.',
        },
        {
          q: 'Can it stand outdoors?',
          a: 'Not in daylight, wind or rain. A covered place after dark may work; the screen needs darkness while the camera needs light on the player, so we would look at it first.',
        },
        {
          q: 'Is this the finished product?',
          a: 'The software is a preview build and we say so before you book. A TV with a phone as the camera has been tried by us. Ask for a demonstration before you promise it to your guests.',
        },
        {
          q: 'Is there a presenter?',
          a: 'The operator explains the games and looks after safety. Entertaining the hall from the stage is the work of your host, and the two should meet before the doors open.',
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
      lead: 'திருமணம், பிறந்தநாள், நிறுவன விழா, அறிமுக விழா, கண்காட்சி ஆகியவற்றிற்கு. நிகழ்ச்சியின் பெயர் திரையில் தெரியும்; விளையாட முன்பயிற்சி தேவையில்லை.',
      alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
    },
    problem: {
      title: 'நிகழ்ச்சிகளுக்கு இடையில் விருந்தினர்கள் காத்திருக்கிறார்கள்.',
      text: [
        'இசைக்குழுவுக்கும் பேச்சாளருக்கும் குறிப்பிட்ட நேரத்தில் மண்டபம் முழுவதன் கவனமும் தேவை. அதற்கு முன்னும் பின்னும் உள்ள நேரம் யாருக்கும் உரியதாக இல்லை.',
        'நிகழ்ச்சியின் பக்கத்திலேயே பல மணி நேரம் நடக்கக்கூடியதும், மண்டபத்தின் மின் இணைப்பும் இடமும் போதுமானதும், அன்றிரவே எடுத்துச் செல்லக்கூடியதுமான ஒன்றை ஒருங்கிணைப்பாளர்கள் தேடுகிறார்கள்.',
      ],
    },
    answer: {
      title: 'உங்கள் நிகழ்ச்சியுடன் நடக்கும்; உரைகள் தொடங்கும்போது நிற்கும்',
      lead: 'ஒரு தொகுப்பு மண்டபத்திற்கு வருகிறது, விருந்தினர்கள் வரும் முன் அமைக்கப்படுகிறது, மீண்டும் எடுத்துச் செல்லும் வரை ஓர் இயக்குநர் கவனித்துக்கொள்கிறார்.',
      points: [
        {
          name: 'திருமணங்கள்',
          text: 'வரவேற்பு நடக்கும் இடத்தின் அருகில் ஒரு நடன மூலை, மணமக்களின் பெயர் திரையில். சடங்குகளின்போதும் விருந்தின்போதும் நிறுத்தி வைக்கலாம்.',
        },
        {
          name: 'பிறந்தநாள் விழாக்கள்',
          text: 'பல வயதினருக்கும் குறுகிய விளையாட்டுகள்; எளிதில் தொடங்கி, போட்டியைப் பிற்பகுதிக்கு வைக்கும் வரிசையில்.',
        },
        {
          name: 'நிறுவன விழாக்கள்',
          text: 'மேசைக்கு மேசை ஒரு போட்டி, திரையில் நிறுவனத்தின் சின்னம், இரவு உணவுக்கு முன் இறுதிச் சுற்று.',
        },
        {
          name: 'கண்காட்சிகள்',
          text: 'தொகுப்பாளர் இல்லாத அரங்குகளுக்குத் தொடர் சுழற்சி: அமைதியான நேரத்தில் செயல்விளக்கம், உள்ளே வருபவருக்கு ஒரு சுற்று, பிறகு அடுத்தவர்.',
        },
        {
          name: 'தயாரிப்பு அறிமுகங்கள்',
          text: 'ஒவ்வொரு சுற்றிலும் தயாரிப்பின் பெயரும் சின்னமும் தெரியும். அதற்கெனவே உருவாக்கப்படும் காட்சிகளுக்கும் விளையாட்டுகளுக்கும் தனி விலைப்புள்ளி.',
        },
        {
          name: 'வாடகைத் தொகுப்பு',
          text: 'திரை, கேமரா, விளையாட்டுச் சாதனம், ஒலி அமைப்பு ஒன்றாக வரும். ஒரு நாளுக்கோ சில நாட்களுக்கோ எடுக்கலாம்; நீங்கள் எதையும் சேமித்து வைக்க வேண்டாம்.',
        },
      ],
    },
    experiences: {
      title: 'நினைவாக ஒரு நடனக் காணொளி, புள்ளிகளுடன் இரண்டு விளையாட்டுகள்',
      lead: 'குடும்பத்தினருக்கு நடனம்; வெற்றி பெற விரும்பும் இளைஞர்களுக்குக் கிரிக்கெட்டும் ஓட்டமும்.',
      why: [
        'தேர்ந்தெடுத்த பாடலுக்கு விருந்தினர் ஆடுகிறார்; ஒரு பாத்திரம் அதைப் பின்பற்றுகிறது. அவர் கேட்டால் மட்டுமே 15, 30 அல்லது 60 விநாடிக் காணொளி சாதனத்தில் சேமிக்கப்படும். இதை ஓர் இயக்குநர் நடத்துவார்; ஆளில்லாமல் இயங்கும் கண்காட்சி முறையில் இது இல்லை.',
        'ஒவ்வொருவருக்கும் ஆறு பந்துகள். விதிகள் பெரும்பாலானோருக்குத் தெரியும்; அன்றைய சிறந்த புள்ளியே அடுத்தவரின் இலக்கு.',
        'சுறுசுறுப்பான இளைய விருந்தினர்களுக்கு; உணவு மேசைகளிலிருந்து தள்ளி அமைப்பது நல்லது.',
      ],
    },
    setup: {
      title: 'மண்டபத்திலேயே அமைக்கப்படும் தொகுப்பு',
      text: '{brand} Arena தனித்து நிற்கும் திரையில் புரொஜெக்டர் மூலம் காட்டுகிறது. பகல் வெளிச்சத்திலும் சிறிய அறையிலும் தாங்கியில் வைத்த டிவியே சிறந்தது; நாங்கள் பயன்படுத்திப் பார்த்ததும் அதுவே.',
      alt: 'புரொஜெக்டரும் கேமராவும் கொண்ட தனித்து நிற்கும் திரை',
      rows: [
        ['திரை', '100 முதல் 150 அங்குலப் புரொஜெக்டர் திரை, அல்லது 65 அங்குலம் வரை டிவி'],
        ['பரப்பு', 'புரொஜெக்டருக்குச் சுமார் 5 x 6 மீட்டர், டிவிக்குச் சுமார் 3 x 3 மீட்டர்'],
        [
          'வெளிச்சம்',
          'திரைச்சீலைகள் மூடப்பட்டு, மேடை விளக்கு திரையில் படாமல்; விளையாடுபவருக்கு மென்மையான விளக்கு',
        ],
        ['மின்சாரம்', 'ஒரே சர்க்யூட்டில் இரண்டு இணைப்புகள்; ஜெனரேட்டர் உள்ள மண்டபங்களில் பேட்டரி காப்பு'],
        ['அமைத்தல்', 'புரொஜெக்டர் தொகுப்பிற்கு இருவர், சில மணி நேரம்'],
        [
          'நிலை',
          'புரொஜெக்டர் அமைப்பு ஒரு முன்மொழிவு; உங்களுடையதைப் போன்ற மண்டபத்தில் முயன்ற பிறகே உறுதி செய்கிறோம்',
        ],
      ],
    },
    running: {
      title: 'முதல் அழைப்பிலிருந்து கடைசிப் பெட்டி வரை',
      points: [
        {
          name: 'நிகழ்ச்சிக்கு முன்',
          text: 'மண்டபத்தின் படங்கள், மின் இணைப்புகளின் இடம், கூரையின் உயரம், வாகனத்திலிருந்து அறைக்கு வரும் வழி ஆகியவற்றைக் கேட்போம்.',
        },
        {
          name: 'நிகழ்ச்சியின்போது',
          text: 'இயக்குநர் விருந்தினர்களை அழைப்பார், எல்லோருக்கும் முறைப்படி வாய்ப்புத் தருவார், மேடைக்கு அமைதி தேவைப்படும்போது நிறுத்தி வைப்பார்.',
        },
        {
          name: 'உடையும் தளமும்',
          text: 'பட்டுச் சேலை, மாலை, உயரமான காலணி அணிந்தவர்களுக்கு ஓட்டத்தைவிட நடனமே பொருந்தும். நாற்காலிகளும் குழந்தைகளும் பரிமாறுபவர்களும் விளையாடுபவரிடமிருந்து விலகியிருக்கத் தரையில் ஒரு கோடு.',
        },
        {
          name: 'காணொளிக்கு ஒப்புதல்',
          text: 'ஒவ்வொரு பதிவுக்கும் முன் படத்தில் உள்ள எல்லோரும் ஒப்புக்கொள்ள வேண்டும்; குழந்தைக்குப் பெற்றோர் ஒப்புதல் தர வேண்டும். வேண்டாத காணொளி உடனே நீக்கப்படும்.',
        },
        {
          name: 'ஏதாவது பழுதானால்',
          text: 'புரொஜெக்டர் நிகழ்ச்சிக்கு மாற்று ஃபோனும் ஒரு டிவியும் வைத்திருக்க முன்மொழிகிறோம். மின்தடைக்குப் பின் டிவியை இயக்கி ஃபோனை மீண்டும் இணைத்தால் போதும்.',
        },
        {
          name: 'எடுத்துச் செல்லுதல்',
          text: 'கடைசி விருந்தினர் சென்ற பிறகு தொகுப்பு எடுத்துச் செல்லப்படும். அதுவரை விளக்குகளும் வாசலுக்குத் தடையில்லாத வழியும் தேவை.',
        },
      ],
    },
    model: {
      title: 'நாள் வாடகை, அல்லது உங்கள் சேவையின் பகுதியாக',
      lead: 'விழா நடத்துபவர்கள், கண்காட்சியாளர்கள், ஒருங்கிணைப்பாளர்களுக்கான முன்மொழிவுகள். தொலைவு, கால அளவு, அமைப்பு ஆகியவை விலையைத் தீர்மானிக்கும்.',
      heads: ['ஏற்பாடு', 'உள்ளடங்கியவை', 'எந்த நிகழ்ச்சிக்கு'],
      rows: [
        [
          'நாள் வாடகை',
          'இயக்குநருடன் ஒரு தொகுப்பு, நீங்கள் தேர்ந்தெடுக்கும் விளையாட்டுகள், நிகழ்ச்சியின் பெயர்',
          'திருமணம், பிறந்தநாள், கல்லூரி விழா',
        ],
        [
          'கண்காட்சி அரங்கு',
          'கண்காட்சி நாட்கள் முழுவதும் ஒரு தொகுப்பு; செயல்விளக்கச் சுழற்சியும் உங்கள் சின்னமும்',
          'சொந்த அரங்கு உள்ள நிறுவனங்கள்',
        ],
        [
          'அறிமுகம் அல்லது பிரசாரம்',
          'ஒரு தொகுப்பும், பிராண்டிற்கென உருவாக்க ஒப்புக்கொண்ட உள்ளடக்கமும்',
          'தயாரிப்பு அறிமுகங்கள், சுற்றுப்பயணப் பிரசாரங்கள்',
        ],
        [
          'ஒருங்கிணைப்பாளர் கூட்டணி',
          'தொடர் முன்பதிவுகள், அல்லது உங்கள் குழுவே இயக்கக் கற்கும் ஒரு தொகுப்பு',
          'ஆண்டு முழுவதும் நிகழ்ச்சிகள் நடத்துபவர்கள்',
        ],
      ],
      note: 'இவை அனைத்தும் முன்மொழிவுகள். விலை, முன்பணம், ரத்து விதிகள் எழுத்து வடிவில் முடிவான பிறகே தேதி உறுதியாகும்.',
    },
    faq: {
      title: 'விழா நடத்துபவர்கள் கேட்பவை',
      list: [
        {
          q: '500 விருந்தினர்கள் வருகிறார்கள். எல்லோரும் விளையாட முடியுமா?',
          a: 'முடியாது. ஒரு நேரத்தில் ஒருவர்; ஒரு மணி நேரத்தில் அதிகபட்சம் 20 முதல் 30 வாய்ப்புகள். பெரிய திருமணத்தில் பெரும்பாலானோர் பார்த்து உற்சாகப்படுத்துவார்கள். நிறையப் பேர் பங்கேற்க வேண்டுமென்றால் கூடுதல் நேரம் ஒதுக்குங்கள், அல்லது இரண்டாவது தொகுப்பு பற்றிக் கேளுங்கள்.',
        },
        {
          q: 'விருந்தினர்களுக்கு அவர்களின் நடனக் காணொளி கிடைக்குமா?',
          a: 'அவர்கள் கேட்டால், Studio இயங்கிய சாதனத்தில் சேமித்து அங்கிருந்து தரப்படும். டிவிக்கு ஃபோன் கேமராவாக இருக்கும்போது படம் டிவிக்கு அனுப்பப்படுவதில்லை; ஆகவே காணொளியில் பாத்திரம் மட்டுமே இருக்கும். தாங்களும் இடம்பெற விரும்புபவர்கள் Studio இயங்கும் ஃபோன் அல்லது டேப்லெட்டின் முன் ஆட வேண்டும். உங்கள் தேதிக்கு முன் அந்தச் சாதனத்தில் பதிவைச் சோதித்துப் பார்ப்போம்.',
        },
        {
          q: 'எந்த இசையைப் பயன்படுத்தலாம்?',
          a: 'அனுபவங்களுக்குச் சொந்த ஒலியும் இசையும் உண்டு. Studio-வில் உங்கள் பாடல் கோப்பையும் சேர்க்கலாம்; ஸ்ட்ரீமிங் சேவைகளின் பாதுகாக்கப்பட்ட கோப்புகளைச் சேர்க்க முடியாது. மண்டபத்திலும், பகிரப்படும் காணொளியிலும் அந்தப் பாடலுக்கான உரிமை நிகழ்ச்சி நடத்துபவரின் பொறுப்பு.',
        },
        {
          q: 'திறந்த வெளியில் வைக்கலாமா?',
          a: 'பகல் வெளிச்சம், காற்று, மழை ஆகியவற்றில் முடியாது. இருட்டிய பிறகு கூரையுள்ள இடத்தில் சாத்தியமாகலாம். திரைக்கு இருள் தேவை, விளையாடுபவர் மீது வெளிச்சம் தேவை; ஆகவே முதலில் இடத்தைப் பார்க்க வேண்டும்.',
        },
        {
          q: 'இது முழுமையடைந்த தயாரிப்பா?',
          a: 'மென்பொருள் ஒரு முன்னோட்டப் பதிப்பு; முன்பதிவுக்கு முன்பே அதைச் சொல்கிறோம். ஃபோனைக் கேமராவாகக் கொண்ட டிவியை நாங்கள் பயன்படுத்திப் பார்த்துள்ளோம். விருந்தினர்களுக்கு வாக்களிக்கும் முன் ஒரு டெமோ கேளுங்கள்.',
        },
        {
          q: 'தொகுப்பாளர் ஒருவர் வருவாரா?',
          a: 'இயக்குநர் விளையாட்டுகளை விளக்கிப் பாதுகாப்பைக் கவனிப்பார். மேடையிலிருந்து மண்டபத்தை உற்சாகப்படுத்துவது உங்கள் தொகுப்பாளரின் பணி; கதவுகள் திறக்கும் முன் இருவரும் சந்தித்துப் பேசுவது நல்லது.',
        },
      ],
    },
    form: {
      title: 'உங்கள் தேதியைப் பற்றிக் கேளுங்கள்',
      lead: 'நாள், ஊர், நிகழ்ச்சி, விருந்தினர்களின் எண்ணிக்கை ஆகியவற்றைச் சொல்லுங்கள். மண்டபத்திற்கு எது பொருந்தும், எது பொருந்தாது என்பதைச் சொல்கிறோம்.',
    },
  },
};
