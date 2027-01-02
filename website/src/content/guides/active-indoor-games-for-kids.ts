import type { GuideText } from '.';
import type { Local } from '../../i18n';

const sources = {
  nondi: 'https://bharatiyakhel.in/nondi/',
  activity: 'https://www.who.int/europe/news-room/fact-sheets/item/physical-activity',
  under5:
    'https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more',
};

export const guide: Local<GuideText> = {
  en: {
    title: 'Active indoor games for kids in a small space',
    answer: [
      'Most active indoor games need a strip of free floor and almost nothing else. Animal walks and a balloon kept in the air suit children from three, statue and a seated kannamoochi from five, pandi from six. Clear the floor first, keep away from ceiling fans and stay in the room. A game on the TV can be one more choice for a wet afternoon.',
    ],
    alt: 'Somebody dances in front of a large screen, and a cartoon girl under a rainbow dances along',
    concept: true,
    parts: [
      {
        id: 'by-age',
        title: 'Which game suits which age?',
        text: [
          'The ages are our suggestion. You know your child better than a table does. If you came for games on the television, go straight to [motion games for the family](/solutions/home/).',
          {
            table: {
              caption: 'Ten games for a flat or a small house',
              head: ['Game', 'From age', 'Free floor', 'What you need'],
              rows: [
                ['Animal walks', '3', 'A strip 3 metres long', 'Nothing'],
                ['Balloon in the air', '3', '2 by 2 metres', 'One balloon, and an adult beside it'],
                ['Islands', '4', 'A strip 3 metres long', 'Tape for the islands'],
                ['Sock throw', '4', '2 to 3 metres', 'Rolled socks and a bucket'],
                ['Statue', '5', '2 by 2 metres', 'Music'],
                ['Mirror', '5', 'Two arm lengths', 'Nothing'],
                ['Kannamoochi with claps', '5', 'One cleared room', 'A soft scarf'],
                ['Pandi or nondi', '6', 'A strip 1 by 3 metres', 'Tape or chalk, a flat counter'],
                ['Number orders', '7', 'Two arm lengths', 'Nothing'],
                [
                  'Wall Volley, Skybound and others',
                  'You decide',
                  '3 by 3 metres',
                  'Android TV and phone',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'how-to-play',
        title: 'How do you play them?',
        text: [
          { head: 'For the youngest' },
          {
            list: [
              'Animal walks: call out an animal and everybody crosses the room like it. Bear on hands and feet, crab backwards, frog in small hops, elephant with a swinging arm.',
              'Balloon in the air: it must not touch the floor. Count the touches together and try to beat your own number.',
              'Islands: stick small squares of tape on the floor, one step apart. The floor between them is water. Move them a little further apart each time.',
              'Sock throw: everybody throws five pairs into the bucket. Older children stand a step further back, and the game is fair again.',
            ],
          },
          { head: 'For five and older' },
          {
            list: [
              'Statue: dance while the music plays and freeze when it stops. Whoever moves chooses the next song, so nobody has to sit out.',
              'Mirror: two children face each other. One moves slowly, the other copies at the same time. Change after a minute.',
              'Kannamoochi with claps: in a small room nobody should run blindfolded. So the seeker sits in the middle with the scarf over the eyes. The others stand around and one claps. The seeker points to the sound, and if it is right, they change places.',
              'Number orders: one is a jump, two a squat, three a full turn, four a touch of the toes. Call out the numbers faster and faster, then let a child give the orders.',
            ],
          },
          { head: 'Pandi on a tiled floor' },
          'Every street draws its own boxes, with its own rules [1]. This is a short form for indoors.',
          {
            steps: [
              'Mark eight boxes with tape: three in a row, two side by side, one alone, two side by side.',
              'Throw the counter into the first box. A bottle cap or a flat piece of cardboard does not scratch the tiles.',
              'Hop over that box and through the others on one foot. Where two boxes lie side by side, both feet may come down.',
              'Turn round at the end, hop back and pick up the counter on the way.',
              'Next time throw into the second box. Whoever steps on a line or misses the box gives the turn to the next child.',
            ],
          },
        ],
      },
      {
        id: 'safe-room',
        title: 'How do you make the room safe?',
        text: [
          {
            list: [
              'Floor: take away rugs that slide, toys, stools and the small table with the glass top. Wipe up water at once.',
              'Feet: barefoot or in shoes that grip. Socks slip on tiles.',
              'Fan: no jumping and no throwing under a ceiling fan, and never from a bed or a sofa.',
              'Doors: close the way to the kitchen, the stairs and the balcony.',
              'Balloon: pick up every piece when it bursts. Small children put them into their mouths.',
              'Heat: on a hot day play early or after sunset, with water at hand. At noon the mirror and the sock throw are enough.',
            ],
          },
          { note: 'An adult stays in the room. Stop when somebody is tired, dizzy or in pain.' },
        ],
      },
      {
        id: 'how-much',
        title: 'How much movement does a child need?',
        text: [
          'For five to seventeen years the World Health Organization recommends an average of at least 60 minutes a day in which the heart beats faster, over the week [2]. For three and four years it names 180 minutes of movement of any kind, 60 of them lively, and no more than one hour a day sitting in front of a screen [3].',
          'Ten minutes before school and two rounds in the evening are a beginning. When the sun is down and the rain has stopped, the street or the park still has more room.',
        ],
      },
      {
        id: 'on-tv',
        title: 'And games on the TV?',
        text: [
          'In a motion game the child stands, steps and jumps, and a camera reads the movement. It is still a screen, so agree how many rounds there are before you switch it on.',
          '{brand} is one such way. It needs an Android TV, an Android phone as the camera and about 3 by 3 metres of free floor. One child plays at a time and the others wait behind a line. All {games} games are free to play today.',
          {
            list: [
              '[Brain Jump](/experiences/brain-jump/) asks questions for three to five, five to seven and seven to ten years, in Tamil or English. The child walks to an answer and raises a hand. There is no clock.',
              'In [Dance Twin](/experiences/dance-twin/) a character copies the child for about 40 seconds. There are no wrong steps.',
            ],
          },
          'Play a round yourself before the children do. What to ask about the camera is in our guide to [camera games and children](/guides/motion-gaming-privacy-and-safety/).',
          { go: '/solutions/home/', text: 'See what a family needs' },
        ],
      },
    ],
    questions: [
      {
        q: 'What can we play without disturbing the neighbours below?',
        a: 'Mirror, sock throw, statue and the slow animals, such as the bear and the elephant. Leave pandi, the frog and every other jump for the hours when nobody below is asleep.',
      },
      {
        q: 'How do children of different ages play together?',
        a: 'Change the task, and keep the game. The older one throws from further back, balances on one foot or counts backwards. Or the older one gives the orders and the younger one moves.',
      },
      {
        q: 'How long should one game last?',
        a: 'Stop while they still want more. With small children that is often after five minutes. Two or three short games with a drink of water between them go better than one long one.',
      },
    ],
    next: [
      [
        '/guides/movement-based-learning/',
        'Learning with movement',
        'Numbers, words and shapes on your feet',
      ],
      [
        '/guides/motion-gaming-privacy-and-safety/',
        'Camera games and children',
        'Ten questions before they play',
      ],
      [
        '/guides/how-to-play-motion-games-on-tv/',
        'Motion games on your TV',
        'Which way suits the TV you have',
      ],
      ['/safety/', 'Playing safely', 'Floor, distance, shoes and breaks'],
    ],
    sources: [
      { name: 'Bharatiya Khel, rules of nondi', url: sources.nondi, read: '2027-01-02' },
      {
        name: 'World Health Organization, physical activity',
        url: sources.activity,
        read: '2027-01-02',
      },
      {
        name: 'World Health Organization, movement, sitting and sleep under five',
        url: sources.under5,
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'குழந்தைகளுக்கு வீட்டுக்குள் ஓடி ஆடும் விளையாட்டுகள்',
    answer: [
      'வீட்டுக்குள் ஓடி ஆடப் பெரிய இடம் தேவையில்லை; கொஞ்சம் காலியான தரை போதும். விலங்குகளைப் போல் நடப்பதும் பலூனைக் கீழே விழாமல் தட்டுவதும் மூன்று வயதிலிருந்தே பிடிக்கும். சிலை விளையாட்டும் கைதட்டல் கண்ணாமூச்சியும் ஐந்து வயதிலிருந்து, பாண்டி ஆறு வயதிலிருந்து. முதலில் தரையைக் காலி செய்யுங்கள், மின்விசிறிக்குக் கீழே குதிக்க விடாதீர்கள், நீங்களும் உடனிருங்கள். மழை நாளில் டிவியில் ஓர் அசைவு விளையாட்டும் உதவும்.',
    ],
    alt: 'பெரிய திரையின் முன் ஒருவர் ஆட, வானவில்லின் கீழ் ஒரு கார்ட்டூன் சிறுமியும் சேர்ந்து ஆடுகிறாள்',
    concept: true,
    parts: [
      {
        id: 'by-age',
        title: 'எந்த வயதுக்கு எந்த விளையாட்டு?',
        text: [
          'இங்கே உள்ள வயது எங்கள் பரிந்துரை மட்டுமே. உங்கள் குழந்தையைப் பற்றி உங்களுக்குத்தான் நன்றாகத் தெரியும். டிவியில் விளையாடுவதைத் தேடி வந்திருந்தால், நேராக [குடும்பத்திற்கான அசைவு விளையாட்டுகள்](/solutions/home/) பக்கத்துக்குச் செல்லலாம்.',
          {
            table: {
              caption: 'சிறிய வீட்டுக்கும் அடுக்குமாடிக் குடியிருப்புக்கும் ஏற்ற பத்து விளையாட்டுகள்',
              head: ['விளையாட்டு', 'எந்த வயதிலிருந்து', 'தேவையான இடம்', 'தேவையான பொருள்'],
              rows: [
                ['விலங்கு நடை', '3', '3 மீட்டர் நீளம்', 'எதுவும் வேண்டாம்'],
                ['பறக்கும் பலூன்', '3', '2 x 2 மீட்டர்', 'ஒரு பலூன்; அருகில் பெரியவர் ஒருவர்'],
                ['தீவுகள்', '4', '3 மீட்டர் நீளம்', 'தீவுகளைக் குறிக்க டேப்'],
                ['காலுறைப் பந்து', '4', '2 முதல் 3 மீட்டர்', 'சுருட்டிய காலுறைகள், ஒரு வாளி'],
                ['சிலை', '5', '2 x 2 மீட்டர்', 'பாட்டு'],
                ['கண்ணாடி விளையாட்டு', '5', 'கைகளை நீட்டும் அளவு', 'எதுவும் வேண்டாம்'],
                ['கைதட்டல் கண்ணாமூச்சி', '5', 'காலி செய்த ஓர் அறை', 'மென்மையான துணி'],
                ['பாண்டி (நொண்டி)', '6', '1 x 3 மீட்டர்', 'டேப் அல்லது சாக்பீஸ், தட்டையான சில்லு'],
                ['எண் கட்டளை', '7', 'கைகளை நீட்டும் அளவு', 'எதுவும் வேண்டாம்'],
                [
                  'Wall Volley, Skybound போன்றவை',
                  'முடிவு உங்களுடையது',
                  '3 x 3 மீட்டர்',
                  'Android TV, ஃபோன்',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'how-to-play',
        title: 'எப்படி விளையாடுவது?',
        text: [
          { head: 'சின்னக் குழந்தைகளுக்கு' },
          {
            list: [
              'விலங்கு நடை: ஒரு விலங்கின் பெயரைச் சொல்லுங்கள்; எல்லோரும் அதைப் போலவே அறையைக் கடக்க வேண்டும். கரடி நான்கு கால்களில், நண்டு பின்னோக்கி, தவளை குட்டிக் குட்டித் தாவல்களில், யானை தும்பிக்கையை ஆட்டிக்கொண்டு.',
              'பறக்கும் பலூன்: பலூன் தரையைத் தொடக் கூடாது. எத்தனை முறை தட்டினீர்கள் என்று சேர்ந்து எண்ணி, அடுத்த முறை அதை முந்தப் பாருங்கள்.',
              'தீவுகள்: ஓர் அடி வைக்கும் இடைவெளியில் தரையில் டேப்பால் சின்னச் சதுரங்கள் ஒட்டுங்கள். இடையில் இருப்பதெல்லாம் தண்ணீர். ஒவ்வொரு சுற்றிலும் தீவுகளை இன்னும் கொஞ்சம் தள்ளி வையுங்கள்.',
              'காலுறைப் பந்து: ஒவ்வொருவரும் ஐந்து உருண்டைகளை வாளிக்குள் போட வேண்டும். பெரிய குழந்தைகள் ஓர் அடி பின்னால் நின்று எறிந்தால் போட்டி சமமாகிவிடும்.',
            ],
          },
          { head: 'ஐந்து வயதுக்கு மேல்' },
          {
            list: [
              'சிலை: பாட்டு ஓடும்போது ஆடுங்கள்; நின்றதும் சிலையாகிவிடுங்கள். அசைந்தவர் வெளியேற வேண்டாம்; அடுத்த பாட்டைத் தேர்ந்தெடுக்கட்டும்.',
              'கண்ணாடி விளையாட்டு: இருவர் எதிரெதிரே நிற்க வேண்டும். ஒருவர் மெதுவாக அசைய, மற்றவர் அதே நேரத்தில் அதையே செய்வார். ஒரு நிமிடம் கழித்து மாறிக்கொள்ளுங்கள்.',
              'கைதட்டல் கண்ணாமூச்சி: சின்ன அறையில் கண்ணைக் கட்டிக்கொண்டு ஓடுவது ஆபத்து. அதனால் கண்ணைக் கட்டியவர் நடுவில் உட்காரட்டும். சுற்றி நிற்பவர்களில் ஒருவர் கைதட்ட, சத்தம் வந்த பக்கத்தை அவர் கைகாட்ட வேண்டும். சரியாக இருந்தால் இருவரும் இடம் மாறலாம்.',
              'எண் கட்டளை: ஒன்று என்றால் குதிக்க வேண்டும், இரண்டு என்றால் குனிந்து உட்கார வேண்டும், மூன்று என்றால் ஒரு சுற்று, நான்கு என்றால் கால் விரலைத் தொட வேண்டும். எண்களை வேகமாகச் சொல்லிக்கொண்டே போங்கள். பிறகு கட்டளையிடும் வேலையைக் குழந்தையிடம் கொடுங்கள்.',
            ],
          },
          { head: 'டைல்ஸ் தரையில் பாண்டி' },
          'கட்டங்களும் விதிகளும் தெருவுக்குத் தெரு மாறும் [1]. வீட்டுக்குள் விளையாட ஓர் எளிய முறை இதோ.',
          {
            steps: [
              'டேப்பால் எட்டுக் கட்டங்கள் போடுங்கள்: ஒன்றன்பின் ஒன்றாக மூன்று, அருகருகே இரண்டு, தனியாக ஒன்று, மீண்டும் அருகருகே இரண்டு.',
              'முதல் கட்டத்தில் சில்லைப் போடுங்கள். பாட்டில் மூடியோ தட்டையான அட்டைத் துண்டோ என்றால் டைல்ஸில் கீறல் விழாது.',
              'அந்தக் கட்டத்தைத் தாண்டி, மற்றக் கட்டங்களில் ஒற்றைக் காலில் நொண்டிச் செல்லுங்கள். அருகருகே இரண்டு கட்டங்கள் உள்ள இடத்தில் இரண்டு கால்களையும் ஊன்றலாம்.',
              'கடைசியில் திரும்பி, நொண்டிக்கொண்டே வந்து, வழியில் சில்லை எடுத்துக்கொள்ளுங்கள்.',
              'அடுத்து இரண்டாம் கட்டத்தில் போடுங்கள். கோட்டை மிதித்தாலோ சில்லு கட்டத்துக்கு வெளியே விழுந்தாலோ அடுத்தவர் முறை.',
            ],
          },
        ],
      },
      {
        id: 'safe-room',
        title: 'அறையைப் பாதுகாப்பாக்குவது எப்படி?',
        text: [
          {
            list: [
              'தரை: வழுக்கும் விரிப்புகள், பொம்மைகள், முக்காலி, கண்ணாடி மேசை ஆகியவற்றை எடுத்துவிடுங்கள். தண்ணீர் சிந்தினால் உடனே துடையுங்கள்.',
              'கால்: வெறுங்கால், அல்லது வழுக்காத காலணி. காலுறை டைல்ஸில் வழுக்கும்.',
              'மின்விசிறி: அதன் கீழே குதிக்கவோ எதையும் எறியவோ கூடாது. கட்டிலிலோ சோஃபாவிலோ ஏறிக் குதிக்கவே கூடாது.',
              'கதவுகள்: சமையலறை, மாடிப்படி, பால்கனிக்குச் செல்லும் கதவுகளை மூடிவிடுங்கள்.',
              'பலூன்: வெடித்தால் எல்லாத் துண்டுகளையும் உடனே பொறுக்கிவிடுங்கள். சின்னக் குழந்தைகள் வாயில் போட்டுக்கொள்வார்கள்.',
              'வெயில்: காலையிலோ மாலையிலோ விளையாடுங்கள்; தண்ணீர் பக்கத்திலேயே இருக்கட்டும். நண்பகலில் கண்ணாடி விளையாட்டும் காலுறைப் பந்தும் போதும்.',
            ],
          },
          {
            note: 'பெரியவர் ஒருவர் அறையிலேயே இருக்க வேண்டும். களைப்பு, தலைச்சுற்றல், வலி வந்தால் நிறுத்திவிடுங்கள்.',
          },
        ],
      },
      {
        id: 'how-much',
        title: 'குழந்தைக்கு எவ்வளவு உடல் அசைவு தேவை?',
        text: [
          'ஐந்து முதல் பதினேழு வயதினர், இதயம் வேகமாகத் துடிக்கும் அளவுக்கு, வாரச் சராசரியாக நாளுக்குக் குறைந்தது 60 நிமிடம் இயங்க வேண்டும் என்று உலகச் சுகாதார நிறுவனம் (WHO) பரிந்துரைக்கிறது [2]. மூன்று, நான்கு வயதினருக்கு அது சொல்வது: நாளுக்கு 180 நிமிடம் ஏதாவது ஒரு வகையில் அசைவு, அதில் 60 நிமிடம் சுறுசுறுப்பாக; திரையின் முன் உட்கார்ந்திருப்பது ஒரு மணி நேரத்துக்கு மேல் வேண்டாம் [3].',
          'பள்ளிக்குக் கிளம்பும் முன் பத்து நிமிடம், மாலையில் இரண்டு சுற்று: இது ஒரு நல்ல தொடக்கம். வெயில் தாழ்ந்து மழையும் விட்ட பிறகு தெருவிலும் பூங்காவிலும் இன்னும் நிறைய இடம் இருக்கிறது.',
        ],
      },
      {
        id: 'on-tv',
        title: 'டிவியில் விளையாடலாமா?',
        text: [
          'அசைவு விளையாட்டில் குழந்தை நின்று, நகர்ந்து, குதித்து விளையாடுகிறது; அதைக் கேமரா கவனிக்கிறது. ஆனாலும் அதுவும் ஒரு திரைதான். எத்தனை சுற்று என்பதை டிவியை இயக்கும் முன்பே பேசி வைத்துக்கொள்ளுங்கள்.',
          'அப்படிப்பட்ட ஒரு வழி {brand}. ஓர் Android TV, கேமராவாக ஓர் Android ஃபோன், சுமார் 3 x 3 மீட்டர் காலியான தரை தேவை. ஒரு நேரத்தில் ஒரு குழந்தை விளையாடும்; மற்றவர்கள் கோட்டுக்குப் பின்னால் காத்திருக்க வேண்டும். {games} விளையாட்டுகளையும் இன்று இலவசமாக விளையாடலாம்.',
          {
            list: [
              '[Brain Jump](/experiences/brain-jump/): மூன்று முதல் ஐந்து, ஐந்து முதல் ஏழு, ஏழு முதல் பத்து வயதினருக்கான கேள்விகள், தமிழிலோ ஆங்கிலத்திலோ. குழந்தை சரியான பலகைக்கு நேராக நகர்ந்து கையை உயர்த்தும். நேரக் கட்டுப்பாடு இல்லை.',
              '[Dance Twin](/experiences/dance-twin/): குழந்தை ஆடுவதை ஒரு பாத்திரம் சுமார் 40 விநாடிகள் அப்படியே பின்பற்றும். தவறான அசைவு என்று எதுவும் இல்லை.',
            ],
          },
          'குழந்தைகளுக்கு முன் நீங்கள் ஒரு சுற்று விளையாடிப் பாருங்கள். கேமராவைப் பற்றி என்ன கேட்க வேண்டும் என்பது [கேமரா விளையாட்டுகளும் குழந்தைகளும்](/guides/motion-gaming-privacy-and-safety/) வழிகாட்டியில் உள்ளது.',
          { go: '/solutions/home/', text: 'வீட்டில் என்னென்ன தேவை என்று பார்க்க' },
        ],
      },
    ],
    questions: [
      {
        q: 'கீழ் வீட்டாருக்குத் தொந்தரவு இல்லாமல் என்ன விளையாடலாம்?',
        a: 'கண்ணாடி விளையாட்டு, காலுறைப் பந்து, சிலை, கரடி, யானை போன்ற மெதுவான விலங்கு நடைகள். பாண்டியையும் தவளைத் தாவலையும் கீழே யாரும் தூங்காத நேரத்தில் வைத்துக்கொள்ளுங்கள்.',
      },
      {
        q: 'வெவ்வேறு வயதுக் குழந்தைகள் சேர்ந்து விளையாடுவது எப்படி?',
        a: 'விளையாட்டு ஒன்றே; சவால் மட்டும் வேறு. பெரியவர் இன்னும் தள்ளி நின்று எறியட்டும், ஒற்றைக் காலில் நிற்கட்டும், அல்லது தலைகீழாக எண்ணட்டும். இல்லையென்றால் பெரியவர் கட்டளையிட, சின்னவர் செய்யட்டும்.',
      },
      {
        q: 'ஒரு விளையாட்டை எவ்வளவு நேரம் விளையாடலாம்?',
        a: 'இன்னும் வேண்டும் என்று கேட்கும்போதே நிறுத்திவிடுங்கள். சின்னக் குழந்தைகளுக்கு ஐந்து நிமிடமே போதுமானதாக இருக்கும். ஒரே விளையாட்டை நீட்டுவதை விட, இடையில் தண்ணீர் குடித்துவிட்டு இரண்டு மூன்று சின்ன விளையாட்டுகள் விளையாடுவது நல்லது.',
      },
    ],
    next: [
      [
        '/guides/movement-based-learning/',
        'அசைவு வழிக் கற்றல்',
        'எண்கள், சொற்கள், வடிவங்களை எழுந்து நின்று கற்க',
      ],
      [
        '/guides/motion-gaming-privacy-and-safety/',
        'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        'விளையாடும் முன் பத்துக் கேள்விகள்',
      ],
      [
        '/guides/how-to-play-motion-games-on-tv/',
        'உங்கள் டிவியில் அசைவு விளையாட்டுகள்',
        'உங்கள் டிவிக்கு எந்த வழி பொருந்தும்',
      ],
      ['/safety/', 'பாதுகாப்பாக விளையாட', 'தரை, தூரம், காலணி, ஓய்வு'],
    ],
    sources: [
      { name: 'Bharatiya Khel: நொண்டி விளையாட்டின் விதிகள்', url: sources.nondi, read: '2027-01-02' },
      { name: 'உலகச் சுகாதார நிறுவனம்: உடல் இயக்கம்', url: sources.activity, read: '2027-01-02' },
      {
        name: 'உலகச் சுகாதார நிறுவனம்: ஐந்து வயதுக்கு உட்பட்டோரின் அசைவு, உட்கார்ந்திருத்தல், உறக்கம்',
        url: sources.under5,
        read: '2027-01-02',
      },
    ],
  },
};
