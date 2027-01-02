import type { GuideText } from '.';
import type { Local } from '../../i18n';

const sources = {
  panel:
    'https://thecommunityguide.cdc.gov/pages/tffrs-physical-activity-classroom-based-physically-active-lesson-interventions.html',
  review: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6592532/',
  strategies:
    'https://www.cdc.gov/physical-activity-education/media/pdfs/2019_04_25_Strategies-for-CPA_508tagged.pdf',
  guide:
    'https://www.cdc.gov/physical-activity-education/media/pdfs/Guide_for_Classroom_PA_508.pdf',
};

export const guide: Local<GuideText> = {
  en: {
    title: 'Movement-based learning: activities for your class',
    answer: [
      'Movement-based learning means that students do part of a lesson with the body: they walk to an answer, hop along a number line or form a letter together. It fits the subject you are teaching anyway, takes five to fifteen minutes and needs little more than chalk or tape. Research finds small gains in learning on average [1], which is no guarantee for any one class.',
    ],
    alt: 'A classroom: one student moves in front of a screen with three number boards, others sit on the floor and watch, and the teacher stands beside them',
    concept: true,
    parts: [
      {
        id: 'meaning',
        title: 'What counts as movement-based learning?',
        text: [
          'There are two ways to bring movement into a classroom: as part of the lesson itself, or as a short break outside it [3]. This guide is about the first. The hop, the step and the raised hand are the answer to a question of the subject.',
          'If you are looking for a game that your school can try, see [movement-based learning games for schools](/solutions/schools/).',
        ],
      },
      {
        id: 'activities',
        title: 'Six activities for tomorrow, without a screen',
        text: [
          {
            table: {
              caption: 'What each one teaches and needs. Times and sizes are our estimates.',
              head: ['Activity', 'Subject', 'Class', 'Minutes', 'You need'],
              rows: [
                [
                  'Number line: hop forward to add, back to subtract',
                  'Maths, classes 1 to 3',
                  'Any size, one hops and all count',
                  '10',
                  'Chalk or tape',
                ],
                [
                  'Four corners: walk to answer A, B, C or D',
                  'Any subject',
                  'Up to 40, half of them at a time',
                  '10',
                  'Four sheets of paper',
                ],
                [
                  'Body shapes: form a triangle, a letter, an angle',
                  'Shapes, letters',
                  'Groups of four to six',
                  '10',
                  'A rope, if you have one',
                ],
                [
                  'Throw and spell: one letter with each throw [4]',
                  'Spelling, Tamil or English',
                  'Pairs',
                  '5 to 8',
                  'One soft ball for each pair',
                ],
                [
                  'Sorting walk: carry a word to the right sign',
                  'Nouns and verbs, living and not living',
                  '20 to 40',
                  '10',
                  'Word cards, two signs',
                ],
                [
                  'Stand, squat, stretch: true, false, not sure',
                  'Revision of any lesson',
                  'Any size, beside the desk',
                  '5',
                  'Nothing',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'run-one',
        title: 'How do you run one? The number line',
        text: [
          {
            steps: [
              'Draw a line with the numbers 0 to 10 on the floor, one small step apart. That is about four metres.',
              'Give the sum: 3 and 4. One student stands on the 3.',
              'Before anybody moves, the class shows the answer with the fingers. So everybody has calculated.',
              'The student hops four numbers on while the class counts aloud.',
              'The next student gets a subtraction and hops back.',
              'After ten minutes everybody writes three of the sums into the notebook.',
            ],
          },
          { head: 'When the room is full' },
          {
            list: [
              'Let one row move while the others show the answer with their hands. Then change.',
              'Agree on three rules before you begin: walk and do not run, keep an arm’s length, and freeze when the hand goes up.',
              'Clear the bags out of the aisle. Check for sharp edges near the place where they move.',
              'Plan a part for everybody. A student who cannot hop moves a counter along the line, reads the sum or keeps the count.',
              'Never take the activity away as a punishment. The health authority CDC in the United States asks schools for the same [3].',
            ],
          },
        ],
      },
      {
        id: 'with-screen',
        title: 'With a screen: answering by walking',
        text: [
          '[Brain Jump](/experiences/brain-jump/) is our own quiz of this kind. It shows a question and three boards. One student walks to the left, the middle or the right and holds up a hand. A round has five questions and no clock. 217 questions on numbers, letters, words, colours and shapes are ready, in Tamil and English, for ages three to ten.',
          'One student stands at the screen at a time. Let the class answer with one, two or three fingers before the student raises a hand, otherwise forty children only watch.',
          'For your own lesson, [write five questions of your own](/demos/class/). They become a round that opens in a browser, and you can keep the link.',
          {
            list: [
              'You need an Android TV, an Android phone as the camera and about 3 by 3 metres of free floor.',
              'No teacher has reviewed the ready questions for us yet. Please read them before the lesson.',
              'The game keeps no names and no results, so it also gives you no report.',
            ],
          },
          'What parents will want to know about the camera is in our guide to [camera games and children](/guides/motion-gaming-privacy-and-safety/).',
          { go: '/solutions/schools/', text: 'Ask for a trial at your school' },
        ],
      },
      {
        id: 'research',
        title: 'What does research show, and what not?',
        text: [
          {
            list: [
              'In the United States an expert panel, the Community Preventive Services Task Force, recommends active lessons led by trained teachers. It rests on a review of 42 studies. Children moved more in school and spent more of the lesson on the task. In the American studies they also did a little better in maths and reading [1].',
              'The same panel found no consistent effect on thinking skills, fitness or weight. How well it works for older students is an open question [1].',
              'Another review of 25 studies says that active classrooms “may slightly improve” achievement. It calls the evidence imprecise and sees a risk of bias in the studies [2].',
            ],
          },
          'These were mostly lessons by teachers in ordinary classrooms. None of them tested {brand}, and we promise no learning results.',
        ],
      },
    ],
    questions: [
      {
        q: 'Is this the same as activity-based learning?',
        a: 'It is one part of it. Activity-based learning is learning by doing, and much of that happens sitting down, with cards, models or experiments. Here the doing is a movement of the whole body.',
      },
      {
        q: 'Will I get the class back to its seats?',
        a: 'Plan the ending as well. Let the last task finish at the desk: “Walk to your place and write down the word you carried.” A fixed signal that you practise on the first day helps more than a loud voice.',
      },
      {
        q: 'How often should we do it?',
        a: 'Begin with one activity a week in one subject and keep what works. The lessons in the studies mostly lasted 10 to 30 minutes, on up to five days a week [1].',
      },
    ],
    next: [
      ['/demos/class/', 'Write your own questions', 'Five questions become a round for your class'],
      [
        '/guides/motion-gaming-privacy-and-safety/',
        'Camera games and children',
        'What schools and parents should ask',
      ],
      [
        '/guides/active-indoor-games-for-kids/',
        'Active indoor games',
        'For breaks and rainy days, without a screen',
      ],
      ['/solutions/schools/', 'For your school', 'What a trial needs and how it goes'],
    ],
    sources: [
      {
        name: 'Community Preventive Services Task Force, physically active lessons',
        url: sources.panel,
        read: '2027-01-02',
      },
      {
        name: 'Bedard and others 2019, review of physically active classrooms (PLOS ONE)',
        url: sources.review,
        read: '2027-01-02',
      },
      {
        name: 'CDC, strategies for classroom physical activity',
        url: sources.strategies,
        read: '2027-01-02',
      },
      { name: 'CDC, guide to classroom physical activity', url: sources.guide, read: '2027-01-02' },
    ],
  },
  ta: {
    title: 'அசைவு வழிக் கற்றல்: உங்கள் வகுப்புக்கான செயல்பாடுகள்',
    answer: [
      'பாடத்தின் ஒரு பகுதியை உடல் அசைவுடன் செய்வதே அசைவு வழிக் கற்றல்: மாணவர்கள் சரியான விடையை நோக்கி நடப்பார்கள், எண் கோட்டில் தாவுவார்கள், சேர்ந்து நின்று ஓர் எழுத்தை உருவாக்குவார்கள். நீங்கள் நடத்தும் பாடத்திலேயே ஐந்து முதல் பதினைந்து நிமிடங்களில் செய்யலாம்; சாக்பீஸோ டேப்போ போதும். சராசரியாகக் கற்றலில் சிறிய முன்னேற்றம் உண்டு என்கின்றன ஆய்வுகள் [1]; ஒவ்வொரு வகுப்புக்கும் அது உறுதி அல்ல.',
    ],
    alt: 'வகுப்பறையில் மூன்று எண் பலகைகள் தெரியும் திரையின் முன் ஒரு மாணவர் அசைகிறார்; மற்றவர்கள் தரையில் அமர்ந்து பார்க்கிறார்கள்; அருகில் ஆசிரியர்',
    concept: true,
    parts: [
      {
        id: 'meaning',
        title: 'அசைவு வழிக் கற்றல் என்பது எது?',
        text: [
          'வகுப்பறைக்குள் உடல் அசைவைக் கொண்டுவர இரண்டு வழிகள் உண்டு: பாடத்தின் ஒரு பகுதியாக, அல்லது பாடத்துக்கு இடையே ஒரு சிறிய இடைவேளையாக [3]. இந்த வழிகாட்டி முதல் வழியைப் பற்றியது. இங்கே தாவுவதும் நடப்பதும் கையை உயர்த்துவதும் ஒரு பாடக் கேள்விக்கான விடை.',
          'உங்கள் பள்ளியில் முயன்று பார்க்க ஒரு விளையாட்டைத் தேடுகிறீர்கள் என்றால் [பள்ளிகளுக்கான அசைவு வழிக் கற்றல் விளையாட்டுகள்](/solutions/schools/) பக்கத்தைப் பாருங்கள்.',
        ],
      },
      {
        id: 'activities',
        title: 'நாளைக்கே செய்ய ஆறு செயல்பாடுகள், திரை இல்லாமல்',
        text: [
          {
            table: {
              caption: 'எந்தப் பாடம், என்ன தேவை. நேரமும் எண்ணிக்கையும் எங்கள் மதிப்பீடு.',
              head: ['செயல்பாடு', 'பாடம்', 'வகுப்பு', 'நிமிடங்கள்', 'தேவையானவை'],
              rows: [
                [
                  'எண் கோடு: கூட்ட முன்னோக்கித் தாவு, கழிக்கப் பின்னோக்கித் தாவு',
                  'கணிதம், 1 முதல் 3-ஆம் வகுப்பு',
                  'எத்தனை பேரும்; ஒருவர் தாவ, எல்லோரும் எண்ணுவார்கள்',
                  '10',
                  'சாக்பீஸ் அல்லது டேப்',
                ],
                [
                  'நான்கு மூலைகள்: A, B, C, D விடைகளில் ஒன்றை நோக்கி நடக்க',
                  'எந்தப் பாடமும்',
                  '40 பேர் வரை; பாதிப் பாதியாக',
                  '10',
                  'நான்கு தாள்கள்',
                ],
                [
                  'உடல் வடிவம்: சேர்ந்து நின்று முக்கோணம், எழுத்து, கோணம் அமைக்க',
                  'வடிவங்கள், எழுத்துகள்',
                  'நான்கு முதல் ஆறு பேர் கொண்ட குழுக்கள்',
                  '10',
                  'கிடைத்தால் ஒரு கயிறு',
                ],
                [
                  'எறிந்து எழுத்துக் கூட்டு: ஒவ்வொரு எறிதலுக்கும் ஓர் எழுத்து [4]',
                  'தமிழ் அல்லது ஆங்கிலச் சொற்கள்',
                  'இருவர் இருவராக',
                  '5 முதல் 8',
                  'ஒவ்வொரு ஜோடிக்கும் ஒரு மென்மையான பந்து',
                ],
                [
                  'வகைப்படுத்தும் நடை: சொல் அட்டையைச் சரியான பலகைக்குக் கொண்டு செல்ல',
                  'பெயர்ச்சொல், வினைச்சொல்; உயிருள்ளவை, உயிரற்றவை',
                  '20 முதல் 40 பேர்',
                  '10',
                  'சொல் அட்டைகள், இரண்டு பலகைகள்',
                ],
                [
                  'நில், குனி, கையை உயர்த்து: சரி, தவறு, தெரியவில்லை',
                  'எந்தப் பாடத்தின் மீள்பார்வைக்கும்',
                  'எத்தனை பேரும், இருக்கையின் அருகிலேயே',
                  '5',
                  'எதுவும் வேண்டாம்',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'run-one',
        title: 'எப்படி நடத்துவது? எண் கோடு ஓர் எடுத்துக்காட்டு',
        text: [
          {
            steps: [
              'தரையில் ஒரு கோடு வரைந்து, ஒரு சிறிய அடி இடைவெளியில் 0 முதல் 10 வரை எழுதுங்கள். சுமார் நான்கு மீட்டர் நீளம் வரும்.',
              'கணக்கைச் சொல்லுங்கள்: 3-உம் 4-உம். ஒரு மாணவர் 3-இல் நிற்பார்.',
              'அவர் நகரும் முன், வகுப்பில் எல்லோரும் விடையை விரல்களில் காட்ட வேண்டும். அப்போதுதான் எல்லோரும் கணக்குப் போட்டிருப்பார்கள்.',
              'வகுப்பு சத்தமாக எண்ண, மாணவர் நான்கு எண்கள் முன்னோக்கித் தாவுவார்.',
              'அடுத்த மாணவருக்கு ஒரு கழித்தல் கணக்கு; அவர் பின்னோக்கித் தாவுவார்.',
              'பத்து நிமிடம் கழித்து, எல்லோரும் அவற்றில் மூன்று கணக்குகளை நோட்டில் எழுதுவார்கள்.',
            ],
          },
          { head: 'வகுப்பறை நிரம்பியிருந்தால்' },
          {
            list: [
              'ஒரு வரிசை மட்டும் அசையட்டும்; மற்றவர்கள் விடையைக் கைகளால் காட்டட்டும். பிறகு மாற்றுங்கள்.',
              'தொடங்கும் முன் மூன்று விதிகள்: ஓடாமல் நடக்க வேண்டும், ஒரு கை தூரம் தள்ளி நிற்க வேண்டும், ஆசிரியர் கையை உயர்த்தினால் அப்படியே நிற்க வேண்டும்.',
              'நடக்கும் வழியில் பைகள் இருக்கக் கூடாது. அருகில் கூர்மையான முனைகள் இல்லையா என்று பாருங்கள்.',
              'ஒவ்வொருவருக்கும் ஒரு பங்கு வேண்டும். தாவ முடியாத மாணவர் கோட்டின் மேல் சில்லை நகர்த்தலாம், கணக்கை வாசிக்கலாம், அல்லது எண்ணிக்கையைக் கவனிக்கலாம்.',
              'தண்டனையாக இந்தச் செயல்பாட்டை மறுக்காதீர்கள். அமெரிக்கச் சுகாதார அமைப்பான CDC-யும் பள்ளிகளிடம் இதையே கேட்டுக்கொள்கிறது [3].',
            ],
          },
        ],
      },
      {
        id: 'with-screen',
        title: 'திரையுடன்: நடந்து சென்று விடை சொல்ல',
        text: [
          'நாங்கள் உருவாக்கிய [Brain Jump](/experiences/brain-jump/) இப்படிப்பட்ட ஒரு வினாடி வினா. திரையில் ஒரு கேள்வியும் மூன்று பலகைகளும் தெரியும். ஒரு மாணவர் இடம், நடு, வலம் என்று ஒரு பக்கம் நகர்ந்து கையை உயர்த்துவார். ஒரு சுற்றில் ஐந்து கேள்விகள்; நேரக் கட்டுப்பாடு இல்லை. எண்கள், எழுத்துகள், சொற்கள், நிறங்கள், வடிவங்கள் பற்றிய 217 கேள்விகள் தமிழிலும் ஆங்கிலத்திலும் ஆயத்தமாக உள்ளன; மூன்று முதல் பத்து வயதினருக்கானவை.',
          'திரையின் முன் ஒரு நேரத்தில் ஒரு மாணவர்தான் நிற்க முடியும். அவர் கையை உயர்த்தும் முன், வகுப்பு ஒன்று, இரண்டு, மூன்று விரல்களால் தன் விடையைக் காட்டட்டும்; இல்லையென்றால் நாற்பது பேர் வெறுமனே பார்த்துக்கொண்டிருப்பார்கள்.',
          'உங்கள் பாடத்துக்கு [நீங்களே ஐந்து கேள்விகளை எழுதலாம்](/demos/class/). அவை உலாவியில் திறக்கும் ஒரு சுற்றாக மாறும்; இணைப்பை வைத்திருந்து மீண்டும் பயன்படுத்தலாம்.',
          {
            list: [
              'ஓர் Android TV, கேமராவாக ஓர் Android ஃபோன், சுமார் 3 x 3 மீட்டர் காலியான தரை தேவை.',
              'ஆயத்தக் கேள்விகளை எங்களுக்காக எந்த ஆசிரியரும் இன்னும் சரிபார்க்கவில்லை. பாடத்துக்கு முன் ஒருமுறை படித்துப் பாருங்கள்.',
              'பெயர்களையோ முடிவுகளையோ விளையாட்டு சேமிப்பதில்லை; அதனால் அறிக்கை எதுவும் கிடைக்காது.',
            ],
          },
          'கேமராவைப் பற்றிப் பெற்றோர் கேட்கக்கூடியவை [கேமரா விளையாட்டுகளும் குழந்தைகளும்](/guides/motion-gaming-privacy-and-safety/) வழிகாட்டியில் உள்ளன.',
          { go: '/solutions/schools/', text: 'உங்கள் பள்ளியில் முயன்று பார்க்க' },
        ],
      },
      {
        id: 'research',
        title: 'ஆய்வுகள் என்ன சொல்கின்றன, என்ன சொல்லவில்லை?',
        text: [
          {
            list: [
              'அமெரிக்காவின் Community Preventive Services Task Force என்ற வல்லுநர் குழு, பயிற்சி பெற்ற ஆசிரியர்கள் நடத்தும் அசைவுப் பாடங்களைப் பரிந்துரைக்கிறது. 42 ஆய்வுகளைத் தொகுத்த ஒரு மதிப்பாய்வே அதற்கு அடிப்படை. அவற்றில் குழந்தைகள் பள்ளியில் கூடுதலாக இயங்கினார்கள், பாடத்தில் கூடுதல் நேரம் கவனம் செலுத்தினார்கள். அமெரிக்காவில் நடந்த ஆய்வுகளில் கணிதத்திலும் வாசிப்பிலும் சற்றே முன்னேறினார்கள் [1].',
              'சிந்தனைத் திறன், உடற்தகுதி, உடல் எடை ஆகியவற்றில் தெளிவான மாற்றம் எதையும் அதே குழு காணவில்லை. மேல் வகுப்பு மாணவர்களுக்கு இது எவ்வளவு பயன்படும் என்பதும் இன்னும் தெரியவில்லை [1].',
              '25 ஆய்வுகளைப் பார்த்த இன்னொரு மதிப்பாய்வு, இத்தகைய வகுப்புகள் கற்றல் அடைவைச் “சற்றே மேம்படுத்தலாம்” என்கிறது. கிடைத்த சான்றுகள் துல்லியமற்றவை என்றும் ஆய்வுகளில் ஒருபக்கச் சாய்வு இருக்கலாம் என்றும் அதுவே குறிப்பிடுகிறது [2].',
            ],
          },
          'இவை பெரும்பாலும் சாதாரண வகுப்பறைகளில் ஆசிரியர்கள் நடத்திய பாடங்கள். எந்த ஆய்வும் {brand} பற்றியது அல்ல; கற்றல் முடிவுகளுக்கு நாங்கள் எந்த உறுதியும் தருவதில்லை.',
        ],
      },
    ],
    questions: [
      {
        q: 'செயல்வழிக் கற்றலும் இதுவும் ஒன்றா?',
        a: 'இது அதில் ஒரு பகுதி. செயல்வழிக் கற்றல் என்பது செய்து பார்த்துக் கற்பது; அட்டைகள், மாதிரிகள், சோதனைகள் என்று அதில் பெரும்பகுதி உட்கார்ந்தபடியே நடக்கும். இங்கே முழு உடலும் அசைகிறது.',
      },
      {
        q: 'வகுப்பை மீண்டும் இருக்கைக்குக் கொண்டுவர முடியுமா?',
        a: 'முடிவையும் சேர்த்தே திட்டமிடுங்கள். கடைசிப் பணி இருக்கையில் முடியட்டும்: “உங்கள் இடத்துக்குப் போய், கையில் இருக்கும் சொல்லை நோட்டில் எழுதுங்கள்.” முதல் நாளிலேயே பழக்கிய ஒரு சைகை, உரத்த குரலை விட நன்றாக வேலை செய்யும்.',
      },
      {
        q: 'எவ்வளவு அடிக்கடி செய்யலாம்?',
        a: 'ஒரு பாடத்தில் வாரத்துக்கு ஒரு செயல்பாட்டுடன் தொடங்கி, பலன் தருவதைத் தொடருங்கள். ஆய்வுகளில் இருந்த பாடங்கள் பெரும்பாலும் 10 முதல் 30 நிமிடங்கள், வாரத்தில் ஐந்து நாட்கள் வரை நடந்தன [1].',
      },
    ],
    next: [
      ['/demos/class/', 'உங்கள் கேள்விகளை எழுத', 'ஐந்து கேள்விகள் உங்கள் வகுப்புக்கு ஒரு சுற்றாகும்'],
      [
        '/guides/motion-gaming-privacy-and-safety/',
        'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        'பள்ளிகளும் பெற்றோரும் கேட்க வேண்டியவை',
      ],
      [
        '/guides/active-indoor-games-for-kids/',
        'வீட்டுக்குள் ஓடி ஆட',
        'இடைவேளைக்கும் மழை நாளுக்கும், திரை இல்லாமல்',
      ],
      ['/solutions/schools/', 'உங்கள் பள்ளிக்கு', 'முயன்று பார்க்க என்ன தேவை, எப்படி நடக்கும்'],
    ],
    sources: [
      {
        name: 'Community Preventive Services Task Force: அசைவுடன் கூடிய பாடங்கள்',
        url: sources.panel,
        read: '2027-01-02',
      },
      {
        name: 'Bedard மற்றும் பிறர், 2019: அசைவு வகுப்பறைகள் பற்றிய மதிப்பாய்வு (PLOS ONE)',
        url: sources.review,
        read: '2027-01-02',
      },
      {
        name: 'CDC: வகுப்பறையில் உடல் இயக்கத்துக்கான வழிமுறைகள்',
        url: sources.strategies,
        read: '2027-01-02',
      },
      { name: 'CDC: வகுப்பறை உடல் இயக்க வழிகாட்டி', url: sources.guide, read: '2027-01-02' },
    ],
  },
};
