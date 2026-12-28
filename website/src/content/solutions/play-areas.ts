import type { Local } from '../../i18n';
import type { SolutionText } from '../solution';

export const playAreas: Local<SolutionText> = {
  en: {
    hero: {
      title: 'A paid attraction on nine square metres',
      lead: 'Adventure, volleyball and cricket on one screen, played by moving in front of a camera. You sell it by the round, by the hour or as part of a birthday.',
      alt: 'An indoor play area with a motion gaming station',
    },
    problem: {
      title: 'Regular guests know every machine by heart.',
      text: [
        'Something new usually means another machine: a delivery, a fixed place, moving parts that wear, and one game that stays the same until it is sold on.',
        'The floor is full already. Whatever comes next has to be small, explain itself quickly and still have something to offer when the same family returns next month.',
      ],
    },
    answer: {
      title: 'Six attractions share one corner',
      lead: 'Your attendant takes the payment and calls the next guest. The screen shows where to stand, when to raise a hand and how to play.',
      points: [
        {
          name: 'Pay per play',
          text: 'You decide the price and the length of a turn. Payment stays at your counter; the software takes no money.',
        },
        {
          name: 'Indoor adventure and sport',
          text: 'A run above a jungle valley, a rally against the wall and an over of cricket, all changed with the remote control.',
        },
        {
          name: 'Daily competitions',
          text: 'Exhibition mode shows the five best scores of the day for a game. They carry no names, so winners are noted at the counter.',
        },
        {
          name: 'Birthday packages',
          text: 'The name of the party stands on the screen. You choose the games beforehand and set how long each group plays.',
        },
        {
          name: 'Demonstration when idle',
          text: 'While nobody is playing, the station shows its games in turn and invites the next guest to step in.',
        },
        {
          name: 'Figures for the evening',
          text: 'Groups, rounds and minutes are counted for each game, ready to be compared with the till.',
        },
      ],
    },
    experiences: {
      title: 'Adventure first, then two kinds of sport',
      lead: 'Our proposal for the first month. The other three are in the same app and can join the rotation at any time.',
      why: [
        'The main attraction. Jumps, squats and side steps on an easy course that shows one obstacle at a time.',
        'Two minutes, three lives and a score to beat. For teenagers and for the parents who came along.',
        'An over takes about a minute, which suits a contest on a weekend afternoon. Guests swing with empty hands.',
      ],
    },
    setup: {
      title: 'What goes into the corner',
      text: 'We propose the {brand} Station. The 3 by 3 metres belong to the player alone, so plan the waiting guests beside them.',
      alt: 'A television on a stand with a camera beneath it',
      rows: [
        ['Display', 'TV of 43 to 65 inches, on the wall or on a weighted stand'],
        ['Camera', 'An Android phone in a fixed holder at chest height, on its charger all day'],
        ['Playing floor', 'About 3 by 3 metres, with a mark 2.5 metres from the camera'],
        ['Waiting guests', 'To the side of the player, outside the camera picture'],
        ['Light', 'Even light from the front; no coloured spotlights on the player'],
        ['Power and network', 'One ordinary socket, and a small router for the station alone'],
      ],
    },
    running: {
      title: 'A busy Saturday, thought through',
      points: [
        {
          name: 'Staff',
          text: 'We recommend an attendant beside the station whenever it is open. The task is quickly learned: keep the floor clear, start the next guest, watch the time.',
        },
        {
          name: 'Queue',
          text: 'One guest plays at a time. Plan two to three minutes for each turn with the change of players, and measure it at a full hour before you print a price.',
        },
        {
          name: 'Noise',
          text: 'The sound comes from the TV and can be turned down or switched off. The instructions stay readable on the screen.',
        },
        {
          name: 'Floor and shoes',
          text: 'Guests jump here. The surface has to be level, dry and slip-resistant, and toys stay outside the tape.',
        },
        {
          name: 'Cleaning',
          text: 'No glasses, vests or controllers pass from guest to guest. What remains is the floor.',
        },
        {
          name: 'Faults',
          text: 'The phone is the part most easily replaced. Keep a second one with the app charged at the counter; it joins the TV by scanning a code.',
        },
      ],
    },
    model: {
      title: 'Four ways to add it to your centre',
      lead: 'Proposed models. The price follows from the number of stations and from who provides the equipment.',
      heads: ['Model', 'What it includes', 'Suited to'],
      rows: [
        [
          'Trial weekend',
          'One station and an introduction for your staff, for two or three days',
          'Centres that want to watch their own guests first',
        ],
        [
          'Commercial licence',
          'The software for paid use on an agreed number of stations',
          'Operators who already own TVs and phones',
        ],
        [
          'Complete station',
          'Display, camera, stand and setup, together with the licence',
          'New centres and areas that are being rebuilt',
        ],
        [
          'Birthday add-on',
          'A choice of games and a running order for the host, on your station',
          'Centres that sell parties',
        ],
      ],
      note: 'The commercial licence is in preparation; its terms are agreed with each operator. We publish no income forecasts.',
    },
    faq: {
      title: 'What operators ask',
      list: [
        {
          q: 'What will a station earn?',
          a: 'We do not know, and we do not publish example earnings. It depends on your visitors, your price and your opening hours. The revenue calculator on this website works with your own numbers, and a trial weekend gives you better ones.',
        },
        {
          q: 'How many guests can play in an hour?',
          a: 'At two to three minutes for each turn, an hour without any gap holds 20 to 30 turns. A real day has gaps, so calculate with fewer.',
        },
        {
          q: 'Can friends play against each other?',
          a: 'They take turns and compare scores. One player at a time is a firm limit today. More than one is planned, and we give no date for it.',
        },
        {
          q: 'Is the software ready for daily operation?',
          a: 'It is a preview build. We have tried it on a TV with a phone as the camera, but a full opening day in a public centre is still to be proven. This is the reason we propose a trial before any licence.',
        },
        {
          q: 'From what age can children play?',
          a: 'Brain Jump has questions for children from three years. The running and ball games ask for quick steps and squats. An adult stays with young children, and you may set a minimum age or height as you do elsewhere in your centre.',
        },
        {
          q: 'Will our insurance cover it?',
          a: 'Please ask your insurer before opening. Describe it as an attraction in which one guest jumps and moves on a marked floor. We can give you a written description of the installation and its safety rules.',
        },
        {
          q: 'Does it work with our entry cards or cashless system?',
          a: 'No. The attendant starts a session after the guest has paid in your present system. Online payment is planned, without a date.',
        },
      ],
    },
    form: {
      title: 'Request a venue demonstration',
      lead: 'Tell us about your floor, your opening hours and the attractions you have. We propose a place for the station and a way to try it.',
    },
  },
  ta: {
    hero: {
      title: 'ஒன்பது சதுர மீட்டரில் ஒரு கட்டண ஈர்ப்பு',
      lead: 'சாகசம், வாலிபால், கிரிக்கெட்: ஒரே திரையில், கேமராவின் முன் உடலசைவால் விளையாடப்படுபவை. ஒரு சுற்றுக்கு, ஒரு மணி நேரத்திற்கு, அல்லது பிறந்தநாள் தொகுப்பின் பகுதியாக நீங்கள் வழங்கலாம்.',
      alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
    },
    problem: {
      title: 'வழக்கமாக வருபவர்களுக்கு எல்லா இயந்திரங்களும் பழகிவிட்டன.',
      text: [
        'புதிதாக ஒன்று வேண்டுமென்றால் பெரும்பாலும் இன்னோர் இயந்திரம்: அதைக் கொண்டுவர வேண்டும், நிரந்தர இடம் வேண்டும், பாகங்கள் தேயும், விளையாட்டோ என்றும் ஒன்றேதான்.',
        'தளம் ஏற்கனவே நிறைந்துள்ளது. அடுத்து வருவது சிறியதாகவும், விரைவில் புரிவதாகவும், அதே குடும்பம் அடுத்த மாதம் வரும்போது வேறொன்றைத் தருவதாகவும் இருக்க வேண்டும்.',
      ],
    },
    answer: {
      title: 'ஒரே மூலையில் ஆறு ஈர்ப்புகள்',
      lead: 'உங்கள் பணியாளர் கட்டணம் பெற்று அடுத்தவரை அழைக்கிறார். எங்கே நிற்க வேண்டும், எப்போது கையை உயர்த்த வேண்டும், எப்படி விளையாட வேண்டும் என்பதைத் திரை காட்டுகிறது.',
      points: [
        {
          name: 'சுற்றுக்குக் கட்டணம்',
          text: 'விலையையும் நேரத்தையும் நீங்களே முடிவு செய்கிறீர்கள். பணம் உங்கள் கவுண்டரிலேயே பெறப்படுகிறது; மென்பொருள் பணம் வாங்குவதில்லை.',
        },
        {
          name: 'உள்ளரங்கச் சாகசமும் விளையாட்டும்',
          text: 'காட்டுப் பள்ளத்தாக்கின் மேல் ஓட்டம், சுவருக்கு எதிரான வாலிபால், ஓர் ஓவர் கிரிக்கெட்; ரிமோட் மூலம் மாற்றலாம்.',
        },
        {
          name: 'தினசரிப் போட்டிகள்',
          text: 'கண்காட்சி முறை ஒவ்வொரு விளையாட்டிலும் அன்றைய ஐந்து சிறந்த புள்ளிகளைக் காட்டும். பெயர்கள் இருக்காது; வெற்றியாளர்களைக் கவுண்டரில் குறித்துக்கொள்ளலாம்.',
        },
        {
          name: 'பிறந்தநாள் தொகுப்புகள்',
          text: 'விழாவின் பெயர் திரையில் தோன்றும். விளையாட்டுகளையும் ஒவ்வொரு குழுவுக்கான நேரத்தையும் முன்கூட்டியே அமைக்கலாம்.',
        },
        {
          name: 'காலி நேரத்தில் செயல்விளக்கம்',
          text: 'யாரும் விளையாடாதபோது நிலையம் விளையாட்டுகளை ஒவ்வொன்றாகக் காட்டி அடுத்தவரை அழைக்கிறது.',
        },
        {
          name: 'நாளின் முடிவில் எண்ணிக்கை',
          text: 'ஒவ்வொரு விளையாட்டின் குழுக்கள், சுற்றுகள், நிமிடங்கள் கணக்கிடப்படுகின்றன; வசூலுடன் ஒப்பிட்டுப் பார்க்கலாம்.',
        },
      ],
    },
    experiences: {
      title: 'முதலில் சாகசம், பிறகு இரண்டு விளையாட்டுகள்',
      lead: 'முதல் மாதத்திற்கான எங்கள் பரிந்துரை. மற்ற மூன்றும் அதே செயலியில் உள்ளன; எப்போது வேண்டுமானாலும் சேர்க்கலாம்.',
      why: [
        'முதன்மை ஈர்ப்பு. ஒரு நேரத்தில் ஒரே தடை வரும் எளிய பாதையில் குதித்து, குனிந்து, நகர்ந்து ஓடுதல்.',
        'இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள், முறியடிக்க ஒரு புள்ளி. இளைஞர்களுக்கும் உடன் வந்த பெற்றோருக்கும்.',
        'ஓர் ஓவர் சுமார் ஒரு நிமிடம்; வார இறுதிப் போட்டிக்குப் பொருத்தம். வெறும் கைகளை வீசினாலே போதும்.',
      ],
    },
    setup: {
      title: 'அந்த மூலையில் என்னென்ன தேவை',
      text: '{brand} Station அமைப்பை முன்மொழிகிறோம். 3 x 3 மீட்டர் விளையாடுபவருக்கு மட்டுமே; காத்திருப்பவர்களுக்குப் பக்கத்தில் தனி இடம் ஒதுக்குங்கள்.',
      alt: 'தாங்கியில் ஒரு டிவியும் அதன் கீழ் கேமராவும்',
      rows: [
        ['திரை', '43 முதல் 65 அங்குல டிவி; சுவரில் அல்லது எடை கொண்ட தாங்கியில்'],
        ['கேமரா', 'மார்பளவு உயரத்தில் பொருத்திய Android ஃபோன்; நாள் முழுவதும் சார்ஜரில்'],
        ['விளையாடும் தளம்', 'சுமார் 3 x 3 மீட்டர்; கேமராவிலிருந்து 2.5 மீட்டரில் ஒரு குறி'],
        ['வரிசை', 'விளையாடுபவரின் பக்கவாட்டில், கேமராவின் பார்வைக்கு வெளியே'],
        ['வெளிச்சம்', 'முன்பக்கமிருந்து சீரான வெளிச்சம்; வண்ண விளக்குகள் வேண்டாம்'],
        ['மின்சாரம், நெட்வொர்க்', 'ஒரு சாதாரண மின் இணைப்பும், நிலையத்திற்கென ஒரு சிறிய Wi-Fi ரூட்டரும்'],
      ],
    },
    running: {
      title: 'பரபரப்பான ஒரு சனிக்கிழமைக்கான திட்டம்',
      points: [
        {
          name: 'பணியாளர்',
          text: 'நிலையம் திறந்திருக்கும் நேரம் முழுவதும் ஒருவர் அருகில் இருப்பது நல்லது. தளத்தைக் காலியாக வைப்பது, அடுத்தவரைத் தொடங்கச் செய்வது, நேரத்தைக் கவனிப்பது: விரைவில் கற்றுக்கொள்ளக்கூடிய பணி.',
        },
        {
          name: 'வரிசை',
          text: 'ஒரு நேரத்தில் ஒருவர். ஆள் மாறும் நேரத்தையும் சேர்த்து ஒருவருக்கு இரண்டு முதல் மூன்று நிமிடங்கள் வைத்துக்கொள்ளுங்கள்; விலையை நிர்ணயிக்கும் முன் கூட்ட நேரத்தில் அளந்து பாருங்கள்.',
        },
        {
          name: 'ஒலி',
          text: 'ஒலி டிவியிலிருந்து வருகிறது; குறைக்கவோ நிறுத்தவோ முடியும். வழிகாட்டல்கள் திரையில் தெரிந்துகொண்டே இருக்கும்.',
        },
        {
          name: 'தளமும் காலணியும்',
          text: 'இங்கே குதிப்பார்கள். தளம் சமமாக, உலர்ந்து, வழுக்காமல் இருக்க வேண்டும்; பொம்மைகள் எல்லைக் கோட்டிற்கு வெளியே.',
        },
        {
          name: 'சுத்தம்',
          text: 'கண்ணாடி, உடை, கன்ட்ரோலர் என ஒருவரிடமிருந்து இன்னொருவருக்கு எதுவும் கைமாறுவதில்லை. தரையைச் சுத்தம் செய்தால் போதும்.',
        },
        {
          name: 'பழுது',
          text: 'எளிதில் மாற்றக்கூடிய பகுதி ஃபோன்தான். செயலியுடன் இன்னொரு ஃபோனைச் சார்ஜ் செய்து கவுண்டரில் வைத்திருங்கள்; ஒரு குறியீட்டை ஸ்கேன் செய்தால் அது டிவியுடன் இணையும்.',
        },
      ],
    },
    model: {
      title: 'உங்கள் மையத்தில் சேர்க்க நான்கு வழிகள்',
      lead: 'முன்மொழியப்படும் மாதிரிகள். நிலையங்களின் எண்ணிக்கையையும் உபகரணங்களை யார் தருகிறார் என்பதையும் பொறுத்து விலை அமையும்.',
      heads: ['மாதிரி', 'உள்ளடங்கியவை', 'யாருக்கு'],
      rows: [
        [
          'சோதனை வார இறுதி',
          'இரண்டு மூன்று நாட்களுக்கு ஒரு நிலையம்; பணியாளர்களுக்கான அறிமுகம்',
          'முதலில் தங்கள் வாடிக்கையாளர்களைக் கவனிக்க விரும்பும் மையங்கள்',
        ],
        [
          'வணிக உரிமம்',
          'ஒப்புக்கொண்ட எண்ணிக்கையிலான நிலையங்களில் கட்டணப் பயன்பாட்டிற்கான மென்பொருள்',
          'சொந்த டிவியும் ஃபோனும் உள்ள மையங்கள்',
        ],
        [
          'முழுமையான நிலையம்',
          'திரை, கேமரா, தாங்கி, அமைத்தல், உரிமம்',
          'புதிய மையங்கள், புதுப்பிக்கப்படும் பகுதிகள்',
        ],
        [
          'பிறந்தநாள் சேர்க்கை',
          'உங்கள் நிலையத்திலேயே, விளையாட்டுகளின் தேர்வும் நடத்துபவருக்கான வரிசையும்',
          'விழாக்களை நடத்தித் தரும் மையங்கள்',
        ],
      ],
      note: 'வணிக உரிமம் தயாரிப்பில் உள்ளது; விதிமுறைகள் ஒவ்வொரு மையத்துடனும் பேசி முடிவு செய்யப்படும். வருமானக் கணிப்புகளை நாங்கள் வெளியிடுவதில்லை.',
    },
    faq: {
      title: 'மையங்கள் கேட்பவை',
      list: [
        {
          q: 'ஒரு நிலையம் எவ்வளவு சம்பாதிக்கும்?',
          a: 'எங்களுக்குத் தெரியாது; உதாரண வருமானங்களை வெளியிடுவதும் இல்லை. உங்கள் வாடிக்கையாளர்கள், விலை, திறந்திருக்கும் நேரம் ஆகியவற்றைப் பொறுத்தது. இந்த இணையதளத்தின் வருவாய்க் கணிப்பானில் உங்கள் எண்களைக் கொண்டு கணக்கிடலாம்; சோதனை வார இறுதி இன்னும் நம்பகமான எண்களைத் தரும்.',
        },
        {
          q: 'ஒரு மணி நேரத்தில் எத்தனை பேர் விளையாடலாம்?',
          a: 'ஒருவருக்கு இரண்டு முதல் மூன்று நிமிடங்கள் என்றால், இடைவெளியே இல்லாத ஒரு மணி நேரத்தில் 20 முதல் 30 பேர். உண்மையில் இடைவெளிகள் இருக்கும்; குறைவாகவே கணக்கிடுங்கள்.',
        },
        {
          q: 'நண்பர்கள் ஒருவருக்கொருவர் எதிராக விளையாடலாமா?',
          a: 'முறை மாற்றி விளையாடிப் புள்ளிகளை ஒப்பிடலாம். இன்று ஒரு நேரத்தில் ஒருவர் மட்டுமே. பலர் விளையாடும் வசதி திட்டத்தில் உள்ளது; தேதி எதுவும் சொல்வதில்லை.',
        },
        {
          q: 'தினசரிப் பயன்பாட்டிற்கு மென்பொருள் தயாரா?',
          a: 'இது முன்னோட்டப் பதிப்பு. ஃபோனைக் கேமராவாகக் கொண்ட டிவியில் பயன்படுத்திப் பார்த்துள்ளோம்; பொது மையத்தில் ஒரு முழு நாள் இயங்குவது இனிமேல்தான் நிரூபிக்கப்பட வேண்டும். அதனால்தான் உரிமத்திற்கு முன் ஒரு சோதனையை முன்மொழிகிறோம்.',
        },
        {
          q: 'எந்த வயதிலிருந்து குழந்தைகள் விளையாடலாம்?',
          a: 'Brain Jump-இல் மூன்று வயது முதல் கேள்விகள் உள்ளன. ஓட்டத்திற்கும் பந்து விளையாட்டுகளுக்கும் விரைவான அசைவுகள் தேவை. சிறு குழந்தைகளுடன் பெரியவர் ஒருவர் இருக்க வேண்டும்; உங்கள் மையத்தின் மற்ற ஈர்ப்புகளைப் போலக் குறைந்தபட்ச வயதையோ உயரத்தையோ நீங்கள் நிர்ணயிக்கலாம்.',
        },
        {
          q: 'எங்கள் காப்பீடு இதற்குப் பொருந்துமா?',
          a: 'திறப்பதற்கு முன் காப்பீட்டு நிறுவனத்திடம் கேளுங்கள். குறிக்கப்பட்ட தளத்தில் ஒருவர் குதித்து விளையாடும் ஈர்ப்பு என்று விவரியுங்கள். அமைப்பையும் பாதுகாப்பு விதிகளையும் எழுத்து வடிவில் நாங்கள் தர முடியும்.',
        },
        {
          q: 'எங்கள் நுழைவு அட்டை அல்லது கட்டண முறையுடன் இணையுமா?',
          a: 'இல்லை. உங்கள் தற்போதைய முறையில் கட்டணம் செலுத்திய பிறகு பணியாளர் விளையாட்டைத் தொடங்குவார். இணையவழிக் கட்டணம் திட்டத்தில் உள்ளது; தேதி முடிவாகவில்லை.',
        },
      ],
    },
    form: {
      title: 'உங்கள் மையத்தில் டெமோ கேளுங்கள்',
      lead: 'உங்கள் தளம், திறந்திருக்கும் நேரம், தற்போதைய ஈர்ப்புகள் பற்றிச் சொல்லுங்கள். நிலையத்திற்கான இடத்தையும் முயன்று பார்க்கும் வழியையும் முன்மொழிகிறோம்.',
    },
  },
};
