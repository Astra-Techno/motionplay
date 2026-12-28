import type { Local } from '../../i18n';
import type { SolutionText } from '../solution';

export const corporate: Local<SolutionText> = {
  en: {
    hero: {
      title: 'A company tournament, held in the canteen',
      lead: 'Colleagues bat, rally and dance in front of a screen while their teams cheer. For team days, office events and exhibition booths.',
      alt: 'An office lounge with colleagues around an interactive game',
    },
    problem: {
      title: 'The same people sign up for the sports day every year.',
      text: 'A match needs a ground, a free day and colleagues who already like sport. Everybody else watches from the edge, or stays at the desk.',
      answer:
        'Here nobody changes clothes or prepares. A turn is over in a minute or two, and accounts can beat engineering.',
      points: [
        {
          name: 'Team building',
          text: 'In Wall Volley two teams send a different player each time, and their points are added up.',
        },
        {
          name: 'Corporate competitions',
          text: 'Cricket rounds over several lunch breaks, with the final at the annual day.',
        },
        {
          name: 'Exhibition booths',
          text: 'A visitor plays under your logo while your colleague talks with the person who came along.',
        },
        {
          name: 'A quiz of your own',
          text: 'Five questions written on this website, answered by walking to the right board.',
        },
      ],
    },
    experiences: {
      title: 'Cricket, volleyball and dance for the whole team',
      why: [
        'The contest that needs the least explanation. A sheet at the end shows how each of the six balls was timed.',
        'A quiet beginner’s points count as much as those of the office champion.',
        'For the later part of the evening. The audience looks at the character, which makes the first step easier.',
      ],
    },
    setup: {
      title: 'In the canteen, the lobby or on the stand',
      text: 'We propose the {brand} Arena for a canteen or an auditorium that can be darkened, confirmed after a check of your room. A bright booth or a lobby calls for a large TV.',
      alt: 'A free-standing projection screen with a projector and a camera',
      rows: [
        ['Display', 'Projection of 100 to 150 inches, or a TV of up to 65 inches'],
        [
          'Room',
          'About 5 by 6 metres for projection, 3 by 3 for a TV, high enough to jump with raised arms',
        ],
        ['Time', 'About an hour for twenty colleagues with one turn each'],
        [
          'Noise',
          'The loudspeakers can be kept low, cheering cannot. Choose a room away from meetings',
        ],
        [
          'IT and data',
          'Its own router, no software on company computers, no camera picture stored',
        ],
        ['People', 'An operator runs the set. One person from your side calls the teams'],
        [
          'Taking part',
          'Voluntary, in flat shoes. Anyone who is unwell, injured or advised against exercise keeps the score',
        ],
      ],
    },
    model: {
      title: 'For one afternoon or for the whole year',
      lead: 'Proposed models, with a written offer that your purchasing department can use. The licence for permanent use is in preparation.',
      rows: [
        [
          'Team event',
          'A set and an operator for half a day or a day, with a timetable for the teams',
        ],
        [
          'Competition series',
          'Several dates at one office or at several, with the same games and rules',
        ],
        [
          'Booth attraction',
          'A set for the days of the fair, with a loop that changes games by itself',
        ],
        ['Recreation room', 'A TV station that stays, with a licence for use by your own staff'],
      ],
    },
    faq: {
      title: 'What companies ask',
      list: [
        {
          q: 'There are 300 of us. Is one set enough?',
          a: 'For everybody to have a turn, no. The camera follows one player at a time. Let departments send players, spread the rounds over several days, or ask about a second set. Two sets do not share a scoreboard, so your host adds the results together.',
        },
        {
          q: 'Does it improve teamwork?',
          a: 'We have no study that says so. It gives people from different departments a reason to stand together for an hour.',
        },
        {
          q: 'Can we give a valuable prize to the best score?',
          a: 'We advise against tying a large prize to one score. Light, position and camera affect how well a movement is read. For a serious final, give everybody the same place and more than one attempt.',
        },
        {
          q: 'Which version would we use?',
          a: 'Today’s version is a preview build for demonstrations and agreed trials. You see it in the room of your event, or in one like it, before you announce anything.',
        },
      ],
    },
    form: {
      title: 'Plan a team event',
      lead: 'Tell us the occasion, the number of colleagues, the room and some possible dates. We suggest games, a timetable and the right size of screen.',
    },
  },
  ta: {
    hero: {
      title: 'அலுவலக உணவகத்திலேயே ஒரு நிறுவனப் போட்டி',
      lead: 'சக ஊழியர்கள் திரையின் முன் கிரிக்கெட், வாலிபால், நடனம் ஆட, அவரவர் குழு உற்சாகப்படுத்துகிறது. குழு நாட்கள், அலுவலக விழாக்கள், கண்காட்சி அரங்குகளுக்கு.',
      alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
    },
    problem: {
      title: 'ஒவ்வோர் ஆண்டும் விளையாட்டு நாளுக்குப் பெயர் கொடுப்பவர்கள் அதே சிலர்தான்.',
      text: 'ஓர் ஆட்டத்திற்கு மைதானம், ஒரு முழு நாள், ஏற்கனவே விளையாட்டில் ஆர்வமுள்ளவர்கள் தேவை. மற்றவர்கள் ஓரத்தில் நின்று பார்க்கிறார்கள், அல்லது தங்கள் மேசையிலேயே இருந்துவிடுகிறார்கள்.',
      answer:
        'இங்கே உடை மாற்றவோ தயாராகவோ தேவையில்லை. ஒருவரின் சுற்று ஓரிரு நிமிடங்களில் முடியும்; கணக்குத் துறை பொறியியல் துறையை வெல்லலாம்.',
      points: [
        {
          name: 'குழு ஒற்றுமை',
          text: 'Wall Volley-இல் இரண்டு அணிகள் ஒவ்வொரு முறையும் வேறொருவரை அனுப்புகின்றன; புள்ளிகள் கூட்டப்படுகின்றன.',
        },
        {
          name: 'நிறுவனப் போட்டிகள்',
          text: 'பல மதிய இடைவேளைகளில் கிரிக்கெட் சுற்றுகள், ஆண்டு விழாவில் இறுதிப் போட்டி.',
        },
        {
          name: 'கண்காட்சி அரங்குகள்',
          text: 'உங்கள் சின்னத்தின் கீழ் ஒருவர் விளையாடும்போது, உடன் வந்தவருடன் உங்கள் ஊழியர் பேச முடியும்.',
        },
        {
          name: 'உங்கள் சொந்தக் கேள்விச் சுற்று',
          text: 'இந்த இணையதளத்தில் எழுதும் ஐந்து கேள்விகள்; சரியான பலகைக்கு நடந்து சென்று பதிலளிக்க வேண்டும்.',
        },
      ],
    },
    experiences: {
      title: 'குழு முழுவதற்கும் கிரிக்கெட், வாலிபால், நடனம்',
      why: [
        'மிகக் குறைந்த விளக்கம் தேவைப்படும் போட்டி. ஆறு பந்துகளும் எந்த நேரத்தில் அடிக்கப்பட்டன என்பதை முடிவுத் தாள் காட்டும்.',
        'புதிதாக ஆடுபவரின் புள்ளிகளும் அலுவலக வீரரின் புள்ளிகளும் சம மதிப்புள்ளவை.',
        'மாலையின் பிற்பகுதிக்கு. பார்வையாளர்கள் திரையில் உள்ள அனிமேஷன் கதாபாத்திரத்தைப் பார்ப்பதால் ஆடுபவரின் தயக்கம் குறையும்.',
      ],
    },
    setup: {
      title: 'உணவகம், வரவேற்பறை அல்லது கண்காட்சி அரங்கு',
      text: 'வெளிச்சத்தைக் குறைக்கக்கூடிய உணவகத்திற்கும் கூட்ட அரங்கிற்கும் {brand} Arena அமைப்பை முன்மொழிகிறோம்; உங்கள் அறையைச் சரிபார்த்த பிறகு அது உறுதி செய்யப்படும். வெளிச்சமான அரங்கிற்கும் வரவேற்புப் பகுதிக்கும் பெரிய டிவி பொருந்தும்.',
      alt: 'புரொஜெக்டரும் கேமராவும் கொண்ட தனித்து நிற்கும் திரை',
      rows: [
        ['திரை', '100 முதல் 150 அங்குலப் புரொஜெக்டர் திரை, அல்லது 65 அங்குலம் வரை டிவி'],
        [
          'அறை',
          'புரொஜெக்டருக்குச் சுமார் 5 x 6 மீட்டர், டிவிக்கு 3 x 3 மீட்டர்; கைகளை உயர்த்திக் குதிக்கப் போதுமான உயரம்',
        ],
        ['நேரம்', 'இருபது பேருக்கு ஆளுக்கு ஒரு சுற்று என்றால் சுமார் ஒரு மணி நேரம்'],
        [
          'ஒலி',
          'ஒலிபெருக்கியின் ஒலியைக் குறைக்கலாம், ஆரவாரத்தைக் குறைக்க முடியாது. கூட்ட அறைகளிலிருந்து தள்ளியுள்ள இடம் நல்லது',
        ],
        [
          'தகவல் தொழில்நுட்பம்',
          'தனி ரூட்டர்; நிறுவனக் கணினிகளில் மென்பொருள் இல்லை; கேமராப் படம் சேமிக்கப்படுவதில்லை',
        ],
        ['பொறுப்பாளர்கள்', 'ஆபரேட்டர் தொகுப்பை இயக்குவார். உங்கள் தரப்பில் ஒருவர் அணிகளை அழைப்பார்'],
        [
          'பங்கேற்பு',
          'விருப்பமுள்ளவர்கள், தட்டையான காலணியுடன். உடல்நலம் சரியில்லாதவர்கள், காயமுள்ளவர்கள், உடற்பயிற்சி வேண்டாமென அறிவுறுத்தப்பட்டவர்கள் புள்ளிகளைக் குறிக்கலாம்',
        ],
      ],
    },
    model: {
      title: 'ஒரு பிற்பகலுக்கு, அல்லது ஆண்டு முழுவதற்கும்',
      lead: 'முன்மொழியப்படும் மாதிரிகள்; உங்கள் கொள்முதல் துறை பயன்படுத்தக்கூடிய எழுத்துப்பூர்வ விலைப்புள்ளியுடன். நிரந்தரப் பயன்பாட்டிற்கான உரிமம் தயாரிப்பில் உள்ளது.',
      rows: [
        ['குழு நிகழ்வு', 'அரை நாள் அல்லது ஒரு நாளுக்கு ஒரு தொகுப்பும் ஆபரேட்டரும்; அணிகளுக்கான கால அட்டவணை'],
        ['தொடர் போட்டி', 'ஓர் அலுவலகத்தில் அல்லது பல அலுவலகங்களில் பல நாட்கள்; ஒரே விளையாட்டுகள், ஒரே விதிகள்'],
        [
          'அரங்கப் பொழுதுபோக்கு',
          'கண்காட்சி நாட்களுக்கு ஒரு தொகுப்பு; விளையாட்டுகளைத் தானாகவே மாற்றும் சுழற்சியுடன்',
        ],
        ['ஓய்வறை நிலையம்', 'நிரந்தர டிவி நிலையம்; உங்கள் ஊழியர்களின் பயன்பாட்டிற்கான உரிமத்துடன்'],
      ],
    },
    faq: {
      title: 'நிறுவனங்கள் கேட்பவை',
      list: [
        {
          q: 'நாங்கள் 300 பேர். ஒரு தொகுப்பு போதுமா?',
          a: 'எல்லோருக்கும் ஒரு சுற்று என்றால் போதாது. கேமரா ஒரு நேரத்தில் ஒருவரை மட்டுமே பின்தொடரும். துறைகள் தங்கள் வீரர்களை அனுப்பலாம், சுற்றுகளைப் பல நாட்களுக்குப் பிரிக்கலாம், அல்லது இரண்டாவது தொகுப்பு பற்றிக் கேட்கலாம். இரண்டு தொகுப்புகளுக்கும் பொதுவான புள்ளிப் பலகை இல்லை; முடிவுகளை உங்கள் தொகுப்பாளர் கூட்ட வேண்டும்.',
        },
        {
          q: 'இது குழுப்பணியை மேம்படுத்துமா?',
          a: 'அப்படிச் சொல்ல எங்களிடம் ஆய்வு இல்லை. வெவ்வேறு துறைகளைச் சேர்ந்தவர்கள் ஒரு மணி நேரம் சேர்ந்து நிற்க இது ஒரு காரணம் தருகிறது.',
        },
        {
          q: 'அதிகப் புள்ளி பெறுபவருக்கு விலையுயர்ந்த பரிசு தரலாமா?',
          a: 'பெரிய பரிசை ஒரே புள்ளியுடன் இணைப்பதை நாங்கள் பரிந்துரைப்பதில்லை. வெளிச்சம், நிற்கும் இடம், கேமரா ஆகியவை அசைவு கணிக்கப்படுவதைப் பாதிக்கும். முக்கியமான இறுதிப் போட்டியில் எல்லோருக்கும் ஒரே இடத்தையும் ஒன்றுக்கு மேற்பட்ட வாய்ப்புகளையும் தாருங்கள்.',
        },
        {
          q: 'எந்தப் பதிப்பைப் பயன்படுத்துவோம்?',
          a: 'இன்றைய பதிப்பு டெமோக்களுக்கும் ஒப்புக்கொண்ட சோதனைகளுக்குமான முன்னோட்டப் பதிப்பு. நீங்கள் நிகழ்ச்சியை அறிவிக்கும் முன், அது நடக்கவிருக்கும் அறையில் அல்லது அதைப் போன்ற ஓர் அறையில் பார்க்கலாம்.',
        },
      ],
    },
    form: {
      title: 'குழு நிகழ்வைத் திட்டமிடுங்கள்',
      lead: 'நிகழ்ச்சி, ஊழியர்களின் எண்ணிக்கை, அறை, சாத்தியமான தேதிகள் பற்றிச் சொல்லுங்கள். விளையாட்டுகள், கால அட்டவணை, பொருத்தமான திரை அளவு ஆகியவற்றைப் பரிந்துரைக்கிறோம்.',
    },
  },
};
