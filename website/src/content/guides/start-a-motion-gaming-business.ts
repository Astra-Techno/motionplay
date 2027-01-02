import type { GuideText } from '.';
import type { Local } from '../../i18n';

const sources = {
  trade: 'https://tnurbanepay.tn.gov.in/Trade-UG-2024.pdf',
  tax: 'https://www.indiacode.nic.in/bitstream/123456789/19362/1/tamil_nadu_local_authorities_entertainments_tax_act_word.pdf',
  resort: 'https://www.casemine.com/act/in/5a9cce1b4a93265347813230',
  shops: 'https://labour.tn.gov.in/pdf/Shop_Act_Registration_procedure.pdf',
  gst: 'https://cbic-gst.gov.in/sectoral-faq.html',
  fire: 'https://tnfrs.tn.gov.in/?p=7179',
  food: 'https://fssai.gov.in/upload/uploadfiles/files/Press%20Release_FSSAI%20Reforms_130326.pdf',
  music: 'https://iprs.org/all-about-licensing/',
  udyam: 'https://www.udyamregistration.gov.in/',
};

export const guide: Local<GuideText> = {
  en: {
    title: 'How to start a motion gaming business in India',
    answer: [
      'Begin with one station in a place that already has visitors. Try it for a few weeks, write down the paid rounds of every day, and only then rent or buy more. Ask the local body about permits before you sign for a place. With {brand} you need a written agreement with us before you charge anybody, and there is no ready package to buy yet.',
    ],
    alt: 'An operator with a tablet stands in a gaming corner, and behind him somebody bats in front of a screen',
    concept: true,
    parts: [
      {
        id: 'model',
        title: 'Which model suits you?',
        text: [
          {
            table: {
              caption: 'Five ways to earn with motion games',
              head: ['Model', 'It suits you if', 'The largest costs', 'What decides'],
              rows: [
                [
                  'A corner in your own shop, café or play area',
                  'you already have visitors on weekdays',
                  'Equipment, attention of your staff',
                  'How many of your visitors play',
                ],
                [
                  'A gaming zone of its own',
                  'you know a place with many people passing',
                  'Rent, fitting out, staff',
                  'The quiet months',
                ],
                [
                  'Hire for events',
                  'you have a vehicle and know event planners',
                  'Transport, operators',
                  'Booked days in a month',
                ],
                [
                  'Sessions at schools',
                  'schools near you trust you',
                  'Your time, travel',
                  'Terms, exams and holidays',
                ],
                [
                  'Space in a mall',
                  'you can stay open every day',
                  'Rent or a share of the takings',
                  'Weekdays, not Sundays',
                ],
              ],
            },
          },
          'What we would contribute to each is on the page with our [six business models](/business/).',
        ],
      },
      {
        id: 'place',
        title: 'What should the place have?',
        text: [
          {
            list: [
              'About 3 by 3 metres of level floor for each station, with a queue beside it and a free way out.',
              'People who come anyway. Count them on a Tuesday afternoon as well as on a Sunday evening.',
              'No direct sun on the screen or behind the player.',
              'A safe power supply, and an answer to what happens in a power cut.',
              'Neighbours who can live with cheering. Ask them before you sign.',
            ],
          },
          'What belongs around the station is in our guide to [planning a game station](/guides/motion-gaming-for-events/).',
        ],
      },
      {
        id: 'costs',
        title: 'What does it cost to start?',
        text: [
          'We name no amounts, because rent in Sivakasi and rent in Chennai have nothing in common. Get a real offer for each of these lines instead.',
          {
            table: {
              caption: 'Cost lines to fill in',
              head: ['Paid', 'What belongs to it', 'Ask'],
              rows: [
                [
                  'Once',
                  'Deposit, floor, paint and lights, TV, Android TV device, phone and stand, battery back-up, sound, sign',
                  'Owner of the place, electrician, shops',
                ],
                [
                  'Every month',
                  'Rent or a share for the owner, wages with your own among them, electricity, repairs, insurance, licences for software and music',
                  'Owner, insurer, makers of the software',
                ],
                [
                  'Easily forgotten',
                  'Rent for the weeks before you open, a spare phone, somebody for your days off, new permits each year, tax and an accountant',
                  'Somebody who already runs a shop',
                ],
              ],
            },
          },
          'Put your offers into the [revenue calculator](/business/calculator/). Look at low demand first. If the sum does not work there, change the plan and not the demand.',
        ],
      },
      {
        id: 'permits',
        title: 'Which licences and permits do I need?',
        text: [
          'That differs by state and by town. The examples are from Tamil Nadu and from central law, as the named pages said on 2 January 2027.',
          {
            table: {
              caption: 'What to ask, and where',
              head: ['Subject', 'What the page says', 'Ask'],
              rows: [
                [
                  'Trade licence',
                  'Cities and towns take the application online. The licence runs from April to March [1].',
                  'Corporation, municipality or panchayat',
                ],
                [
                  'Entertainment tax',
                  'The Act names 10 % on admission to an amusement arcade and 20 % on payments to a recreation parlour [2].',
                  'The same office: which one are you, and is the rate still the same?',
                ],
                [
                  'Place of public entertainment',
                  'An Act of 1888 asks for a licence for closed places from 500 square feet, and for smaller ones in many towns if the public plays a game there [3].',
                  'The same office, or the tahsildar outside towns',
                ],
                [
                  'Shops and establishments',
                  'Registration is online, in a form for ten or more workers [4].',
                  'Labour Department, also if you have fewer',
                ],
                [
                  'GST',
                  'Registration above 20 lakh rupees of turnover a year, 10 lakh in special category states [5].',
                  'A tax adviser, also about the rate',
                ],
                [
                  'Fire safety',
                  'The fire licence is given before opening, in buildings up to 18.3 metres by the District Officer [6].',
                  'Fire and Rescue Services: does your place need one?',
                ],
                [
                  'Snacks and drinks',
                  'Since 1 April 2026 a food business up to 1.5 crore rupees of turnover needs registration, above that a licence [7].',
                  'FSSAI, or the food safety officer',
                ],
                [
                  'Music',
                  'IPRS names gaming arcades and malls among the places that need a licence [8].',
                  'IPRS, and whoever holds the rights to the recordings',
                ],
              ],
            },
          },
          'Registering as a small enterprise with Udyam is free and needs no papers to be uploaded [9]. Nobody has to be paid for it.',
          {
            note: 'This is a list of questions. It is neither legal nor tax advice, and rules change.',
          },
        ],
      },
      {
        id: 'safety',
        title: 'Insurance, staff and safety',
        text: [
          {
            list: [
              'Insurance: ask for cover if a visitor is hurt, and for the equipment. Say that people jump, and have what is excluded shown to you in writing.',
              'Staff: one person sees the station whenever it is open. At busy hours that is a job of its own.',
              'Children: a parent stays. Photos and clips only after a yes.',
              'Every morning: floor, cables, stand, one test round. The [daily checklist](/safety/#daily-check) is ready to print.',
            ],
          },
        ],
      },
      {
        id: 'trial',
        title: 'How do I try it before I buy?',
        text: [
          {
            steps: [
              'Play it yourself. The [app is free to try](/download/) at home and for evaluation.',
              'Write to us. Before the first paid round we agree the trial in writing.',
              'Run one station for a few weeks, with equipment you own or hire, on weekdays too.',
              'Note every day: paid rounds, longest wait, who came back, how long the station stood still and why.',
              'Put the weakest week into the calculator, with the offers you collected.',
              'Decide: stay, enlarge, move or stop. Stopping after a trial is a good result too. You learned it cheaply.',
            ],
          },
          { head: 'Where {brand} stands today' },
          'The app is a preview. One person plays at a time. We have tried it on a few real devices only, and there is no operator you could visit. The commercial licence and its prices are still being prepared, and we promise no income.',
          { go: '/business/calculator/', text: 'Work out your own figures' },
        ],
      },
    ],
    questions: [
      {
        q: 'Is this a franchise?',
        a: 'No. None of our models is one. You keep your own name, your prices and your takings. What we agree with an [operator](/business/operator/) is a licence and who does what.',
      },
      {
        q: 'Should I rent a shop first?',
        a: 'We would not. A corner in a place with visitors shows you the same things for less. A rental contract runs on when the visitors stay away.',
      },
      {
        q: 'May I offer other makers’ games as well?',
        a: 'That is between you and them. Check the terms of each game for public or paid use before you put it into your zone, a game bought for home included.',
      },
    ],
    next: [
      ['/business/', 'Six business models', 'What you do and what we contribute'],
      ['/business/operator/', 'Run a paid station', 'Duties, staff, trial and licence'],
      [
        '/guides/motion-gaming-for-events/',
        'Motion games at an event',
        'Space, power, queue and turns in an hour',
      ],
      [
        '/solutions/play-areas/',
        'For an existing play area',
        'What one more station can look like',
      ],
    ],
    sources: [
      {
        name: 'Urban local bodies of Tamil Nadu, user guide for the trade licence',
        url: sources.trade,
        read: '2027-01-02',
      },
      {
        name: 'India Code, Tamil Nadu Local Authorities Entertainments Tax Act 2017',
        url: sources.tax,
        read: '2027-01-02',
      },
      {
        name: 'Places of Public Resort Act 1888, text on a private law site',
        url: sources.resort,
        read: '2027-01-02',
      },
      {
        name: 'Labour Department of Tamil Nadu, registration of shops and establishments',
        url: sources.shops,
        read: '2027-01-02',
      },
      {
        name: 'Central Board of Indirect Taxes and Customs, GST questions by sector',
        url: sources.gst,
        read: '2027-01-02',
      },
      {
        name: 'Tamil Nadu Fire and Rescue Services, certificate and fire licence',
        url: sources.fire,
        read: '2027-01-02',
      },
      {
        name: 'FSSAI, press release on the turnover limits of 2026',
        url: sources.food,
        read: '2027-01-02',
      },
      { name: 'IPRS, who needs a licence for music', url: sources.music, read: '2027-01-02' },
      { name: 'Udyam registration, Ministry of MSME', url: sources.udyam, read: '2027-01-02' },
    ],
  },
  ta: {
    title: 'அசைவு விளையாட்டுகளுடன் கேமிங் தொழில் தொடங்குவது எப்படி?',
    answer: [
      'ஏற்கனவே ஆட்கள் வந்து போகும் ஓர் இடத்தில் ஒரே ஒரு நிலையத்துடன் தொடங்குங்கள். சில வாரங்கள் நடத்திப் பார்த்து, ஒவ்வொரு நாளும் கட்டணம் கிடைத்த சுற்றுகளை எழுதிவையுங்கள்; அதன் பிறகே பெரிய இடத்தையோ கூடுதல் சாதனங்களையோ யோசியுங்கள். வாடகை ஒப்பந்தத்தில் கையெழுத்திடும் முன் அனுமதிகளைப் பற்றி உள்ளாட்சி அலுவலகத்தில் கேளுங்கள். {brand} விளையாட்டுகளுக்குக் கட்டணம் வாங்கும் முன் எங்களுடன் எழுத்துப்பூர்வ ஒப்பந்தம் தேவை; ஆயத்தத் தொகுப்பு எதுவும் இன்னும் விற்பனைக்கு இல்லை.',
    ],
    alt: 'விளையாட்டு மூலையில் டேப்லெட்டுடன் நிற்கும் ஆபரேட்டர்; அவருக்குப் பின்னால் திரையின் முன் ஒருவர் பேட் செய்கிறார்',
    concept: true,
    parts: [
      {
        id: 'model',
        title: 'எந்தத் தொழில் மாதிரி உங்களுக்குப் பொருந்தும்?',
        text: [
          {
            table: {
              caption: 'அசைவு விளையாட்டுகளைத் தொழிலாக்க ஐந்து வழிகள்',
              head: ['மாதிரி', 'யாருக்குப் பொருந்தும்', 'பெரிய செலவுகள்', 'எதைப் பொறுத்தது'],
              rows: [
                [
                  'உங்கள் கடை, காபி கடை அல்லது விளையாட்டு மையத்தில் ஒரு மூலை',
                  'வார நாட்களிலும் ஆட்கள் வரும் இடம் உள்ளவர்களுக்கு',
                  'சாதனங்கள், உங்கள் பணியாளர்களின் கவனம்',
                  'வருபவர்களில் எத்தனை பேர் விளையாடுகிறார்கள்',
                ],
                [
                  'தனி கேமிங் ஸோன்',
                  'மக்கள் நடமாட்டம் அதிகமுள்ள இடம் தெரிந்தவர்களுக்கு',
                  'வாடகை, உள் அலங்காரம், பணியாளர்கள்',
                  'கூட்டம் இல்லாத மாதங்கள்',
                ],
                [
                  'நிகழ்ச்சிகளுக்கு வாடகை',
                  'வாகனமும் நிகழ்ச்சி ஏற்பாட்டாளர்களின் அறிமுகமும் உள்ளவர்களுக்கு',
                  'போக்குவரத்து, ஆபரேட்டர்கள்',
                  'மாதத்தில் முன்பதிவாகும் நாட்கள்',
                ],
                [
                  'பள்ளிகளில் அமர்வுகள்',
                  'அருகிலுள்ள பள்ளிகளின் நம்பிக்கையைப் பெற்றவர்களுக்கு',
                  'உங்கள் நேரம், பயணம்',
                  'பருவங்கள், தேர்வுகள், விடுமுறைகள்',
                ],
                [
                  'வணிக வளாகத்தில் ஓர் இடம்',
                  'எல்லா நாளும் திறந்திருக்க முடிந்தவர்களுக்கு',
                  'வாடகை அல்லது வருவாயில் பங்கு',
                  'ஞாயிறு அல்ல, வார நாட்கள்',
                ],
              ],
            },
          },
          'ஒவ்வொன்றிலும் எங்கள் பங்கு என்ன என்பது [ஆறு வணிக மாதிரிகள்](/business/) பக்கத்தில் உள்ளது.',
        ],
      },
      {
        id: 'place',
        title: 'இடம் எப்படி இருக்க வேண்டும்?',
        text: [
          {
            list: [
              'ஒவ்வொரு நிலையத்துக்கும் சுமார் 3 x 3 மீட்டர் சமமான தரை; பக்கத்தில் வரிசை நிற்க இடம்; வெளியேற எப்போதும் காலியான வழி.',
              'எப்படியும் மக்கள் வரும் இடமாக இருக்க வேண்டும். ஞாயிறு மாலை மட்டுமல்ல, செவ்வாய்க்கிழமை மதியமும் வருபவர்களை எண்ணிப் பாருங்கள்.',
              'திரையின் மீதோ விளையாடுபவருக்குப் பின்னாலோ நேரடி வெயில் படக் கூடாது.',
              'பாதுகாப்பான மின் இணைப்பு; மின்வெட்டின்போது என்ன செய்வது என்ற திட்டம்.',
              'ஆரவாரத்தைப் பொறுத்துக்கொள்ளும் அக்கம்பக்கத்தினர். கையெழுத்திடும் முன் அவர்களிடம் பேசுங்கள்.',
            ],
          },
          'நிலையத்தைச் சுற்றி என்னென்ன வேண்டும் என்பது [நிகழ்ச்சியில் அசைவு விளையாட்டுகள்](/guides/motion-gaming-for-events/) வழிகாட்டியில் உள்ளது.',
        ],
      },
      {
        id: 'costs',
        title: 'தொடங்க எவ்வளவு செலவாகும்?',
        text: [
          'நாங்கள் தொகை எதையும் சொல்லவில்லை; ஏனென்றால் சிவகாசி வாடகையும் சென்னை வாடகையும் ஒன்றல்ல. கீழே உள்ள ஒவ்வொன்றுக்கும் உண்மையான விலைப்புள்ளி வாங்குங்கள்.',
          {
            table: {
              caption: 'நிரப்ப வேண்டிய செலவுப் பட்டியல்',
              head: ['எப்போது', 'என்னென்ன', 'யாரிடம் கேட்பது'],
              rows: [
                [
                  'ஒருமுறை',
                  'முன்பணம், தரை, வண்ணம், விளக்குகள், டிவி, Android TV சாதனம், ஃபோன், தாங்கி, காப்பு மின்சாரம் (UPS), ஒலி, பெயர்ப் பலகை',
                  'இடத்தின் உரிமையாளர், மின்பணியாளர், கடைகள்',
                ],
                [
                  'ஒவ்வொரு மாதமும்',
                  'வாடகை அல்லது உரிமையாளருக்குப் பங்கு, உங்களுடையதும் சேர்த்துச் சம்பளம், மின்சாரம், பழுதுபார்ப்பு, காப்பீடு, மென்பொருள் உரிமம், இசை உரிமம்',
                  'உரிமையாளர், காப்பீட்டு நிறுவனம், மென்பொருள் தயாரிப்பாளர்கள்',
                ],
                [
                  'எளிதில் மறந்துபோவது',
                  'திறக்கும் முன் உள்ள வாரங்களின் வாடகை, மாற்று ஃபோன், உங்கள் விடுமுறை நாளில் ஒருவர், ஆண்டுதோறும் உரிமப் புதுப்பிப்பு, வரி, கணக்காளர்',
                  'ஏற்கனவே கடை நடத்தும் ஒருவர்',
                ],
              ],
            },
          },
          'வாங்கிய விலைப்புள்ளிகளை [வருவாய்க் கணிப்பானில்](/business/calculator/) போட்டுப் பாருங்கள். முதலில் குறைந்த தேவையைப் பாருங்கள். அங்கே கணக்கு ஒத்துவரவில்லை என்றால் திட்டத்தை மாற்றுங்கள்; தேவையின் எண்ணை அல்ல.',
        ],
      },
      {
        id: 'permits',
        title: 'என்னென்ன உரிமங்களும் அனுமதிகளும் தேவை?',
        text: [
          'மாநிலத்துக்கு மாநிலம், ஊருக்கு ஊர் இது மாறும். கீழே உள்ளவை தமிழ்நாட்டு விதிகளும் மத்தியச் சட்டங்களும்; குறிப்பிட்ட பக்கங்கள் 2027 ஜனவரி 2 அன்று சொன்னபடி.',
          {
            table: {
              caption: 'என்ன கேட்க வேண்டும், எங்கே',
              head: ['எது பற்றி', 'பக்கம் சொல்வது', 'கேட்க வேண்டிய இடம்'],
              rows: [
                [
                  'தொழில் உரிமம்',
                  'மாநகராட்சிகளும் நகராட்சிகளும் விண்ணப்பத்தை இணையத்தில் பெறுகின்றன. உரிமம் ஏப்ரல் முதல் மார்ச் வரை செல்லும் [1].',
                  'மாநகராட்சி, நகராட்சி அல்லது ஊராட்சி',
                ],
                [
                  'கேளிக்கை வரி',
                  'பொழுதுபோக்கு மையத்தின் (amusement arcade) நுழைவுக் கட்டணத்தில் 10 %, விளையாட்டுக் கூடத்தில் (recreation parlour) செலுத்தும் கட்டணத்தில் 20 % என்று சட்டம் குறிப்பிடுகிறது [2].',
                  'அதே அலுவலகம்: நீங்கள் எந்த வகை, அதே விகிதம் இன்றும் உள்ளதா?',
                ],
                [
                  'பொதுமக்கள் கூடும் பொழுதுபோக்கு இடம்',
                  '500 சதுர அடி முதல் உள்ள மூடிய இடங்களுக்கு 1888-ஆம் ஆண்டுச் சட்டம் ஒன்று உரிமம் கேட்கிறது; மக்கள் விளையாட்டில் பங்கேற்றால் பல ஊர்களில் சிறிய இடங்களுக்கும் [3].',
                  'அதே அலுவலகம்; நகருக்கு வெளியே வட்டாட்சியர்',
                ],
                [
                  'கடைகள், நிறுவனங்கள் பதிவு',
                  'பத்து அல்லது அதற்கு மேற்பட்ட பணியாளர்களுக்கான படிவத்தில், இணையத்தில் பதிவு [4].',
                  'தொழிலாளர் துறை; பத்துக்கும் குறைவானவர்கள் இருந்தாலும் கேளுங்கள்',
                ],
                [
                  'GST',
                  'ஆண்டு வருவாய் 20 லட்சம் ரூபாயைத் தாண்டினால் பதிவு; சிறப்புப் பிரிவு மாநிலங்களில் 10 லட்சம் [5].',
                  'வரி ஆலோசகர்; வரி விகிதத்தையும் கேளுங்கள்',
                ],
                [
                  'தீ பாதுகாப்பு',
                  'தீயணைப்புத் துறை உரிமம் திறக்கும் முன் பெற வேண்டியது; 18.3 மீட்டர் உயரம் வரையிலான கட்டடங்களுக்கு மாவட்ட அலுவலர் தருகிறார் [6].',
                  'தீயணைப்பு, மீட்புப் பணிகள் துறை: உங்கள் இடத்துக்கு அது தேவையா?',
                ],
                [
                  'சிற்றுண்டி, பானங்கள்',
                  '2026 ஏப்ரல் 1 முதல், ஆண்டு வருவாய் 1.5 கோடி ரூபாய் வரை உள்ள உணவுத் தொழிலுக்குப் பதிவு; அதற்கு மேல் உரிமம் [7].',
                  'FSSAI, அல்லது உணவுப் பாதுகாப்பு அலுவலர்',
                ],
                [
                  'இசை',
                  'உரிமம் தேவைப்படும் இடங்களில் கேமிங் ஆர்கேடுகளையும் வணிக வளாகங்களையும் IPRS குறிப்பிடுகிறது [8].',
                  'IPRS; ஒலிப்பதிவுகளின் உரிமை யாரிடம் உள்ளதோ அவர்கள்',
                ],
              ],
            },
          },
          'சிறுதொழிலாக உத்யம் (Udyam) தளத்தில் பதிவு செய்யக் கட்டணம் இல்லை; ஆவணம் எதையும் பதிவேற்றவும் வேண்டாம் [9]. அதற்காக யாருக்கும் பணம் கொடுக்காதீர்கள்.',
          {
            note: 'இது நீங்கள் கேட்க வேண்டிய கேள்விகளின் பட்டியல் மட்டுமே; சட்ட ஆலோசனையோ வரி ஆலோசனையோ அல்ல. விதிகள் மாறக்கூடும்.',
          },
        ],
      },
      {
        id: 'safety',
        title: 'காப்பீடு, பணியாளர்கள், பாதுகாப்பு',
        text: [
          {
            list: [
              'காப்பீடு: வாடிக்கையாளருக்குக் காயம் ஏற்பட்டாலும், சாதனங்கள் சேதமடைந்தாலும் ஈடு கிடைக்குமா என்று கேளுங்கள். இங்கே மக்கள் குதிப்பார்கள் என்பதைச் சொல்லுங்கள்; எவற்றுக்கு ஈடு கிடைக்காது என்பதை எழுத்தில் காட்டச் சொல்லுங்கள்.',
              'பணியாளர்கள்: திறந்திருக்கும் நேரம் முழுவதும் ஒருவர் நிலையத்தைக் கவனிக்க வேண்டும். கூட்ட நேரத்தில் அது தனி வேலை.',
              'குழந்தைகள்: பெற்றோர் ஒருவர் உடனிருக்க வேண்டும். சம்மதம் கிடைத்த பிறகே படமும் காணொளியும்.',
              'தினமும் காலையில்: தரை, கேபிள்கள், தாங்கி, ஒரு சோதனைச் சுற்று. [தினசரிச் சரிபார்ப்புப் பட்டியலை](/safety/#daily-check) அச்சிட்டுக்கொள்ளலாம்.',
            ],
          },
        ],
      },
      {
        id: 'trial',
        title: 'வாங்கும் முன் சோதிப்பது எப்படி?',
        text: [
          {
            steps: [
              'நீங்களே விளையாடிப் பாருங்கள். வீட்டிலும் மதிப்பீட்டுக்காகவும் [செயலியை இலவசமாக முயன்று பார்க்கலாம்](/download/).',
              'எங்களுக்கு எழுதுங்கள். கட்டணம் வாங்கும் முதல் சுற்றுக்கு முன், சோதனைக் காலத்தை எழுத்து வடிவில் ஒப்புக்கொள்வோம்.',
              'சொந்தமான அல்லது வாடகைக்கு எடுத்த சாதனங்களுடன் ஒரு நிலையத்தைச் சில வாரங்கள் நடத்துங்கள்; வார நாட்களிலும்.',
              'தினமும் குறித்துவையுங்கள்: கட்டணச் சுற்றுகள், அதிகபட்சக் காத்திருப்பு நேரம், மீண்டும் வந்தவர்கள், நிலையம் எவ்வளவு நேரம், ஏன் நின்றிருந்தது.',
              'மிக மோசமான வாரத்தின் எண்களை, வாங்கிய விலைப்புள்ளிகளுடன் கணிப்பானில் போடுங்கள்.',
              'முடிவு செய்யுங்கள்: தொடர்வதா, பெரிதாக்குவதா, இடம் மாற்றுவதா, நிறுத்துவதா. சோதனைக்குப் பிறகு நிறுத்துவதும் நல்ல முடிவே; பெரிய இழப்பு இல்லாமல் தெரிந்துகொண்டீர்கள்.',
            ],
          },
          { head: '{brand} இன்று எந்த நிலையில் உள்ளது' },
          'செயலி ஒரு முன்னோட்டப் பதிப்பு. ஒரு நேரத்தில் ஒருவர் மட்டுமே விளையாடலாம். சில உண்மையான சாதனங்களில் மட்டுமே முயன்று பார்த்திருக்கிறோம்; நீங்கள் சென்று பார்க்கக்கூடிய நிலையம் இன்னும் இல்லை. வணிக உரிமமும் அதன் விலையும் தயாராகி வருகின்றன. வருமானத்துக்கு நாங்கள் உறுதி தருவதில்லை.',
          { go: '/business/calculator/', text: 'உங்கள் எண்களில் கணக்கிட' },
        ],
      },
    ],
    questions: [
      {
        q: 'இது ஃபிரான்சைஸா?',
        a: 'இல்லை. எங்கள் மாதிரிகள் எதுவும் ஃபிரான்சைஸ் அல்ல. பெயர், விலை, வசூல் எல்லாம் உங்களுடையவை. [நிலையம் நடத்துபவருடன்](/business/operator/) நாங்கள் ஒப்புக்கொள்வது உரிமமும், யார் எதைச் செய்வது என்பதும்.',
      },
      {
        q: 'முதலில் ஒரு கடையை வாடகைக்கு எடுக்கலாமா?',
        a: 'வேண்டாம் என்பதே எங்கள் கருத்து. ஏற்கனவே ஆட்கள் வரும் இடத்தில் ஒரு மூலை, குறைந்த செலவில் அதே பாடத்தைக் கற்றுத் தரும். ஆட்கள் வராவிட்டாலும் வாடகை ஒப்பந்தம் ஓடிக்கொண்டே இருக்கும்.',
      },
      {
        q: 'மற்ற நிறுவனங்களின் விளையாட்டுகளையும் வைக்கலாமா?',
        a: 'அது உங்களுக்கும் அவர்களுக்கும் இடையிலான விஷயம். பொது இடத்திலோ கட்டணத்துக்கோ பயன்படுத்தலாமா என்று ஒவ்வொரு விளையாட்டின் விதிமுறைகளையும் முதலில் பாருங்கள்; வீட்டுக்காக வாங்கிய விளையாட்டாக இருந்தாலும்.',
      },
    ],
    next: [
      ['/business/', 'ஆறு வணிக மாதிரிகள்', 'உங்கள் வேலை என்ன, எங்கள் பங்கு என்ன'],
      ['/business/operator/', 'கட்டண நிலையம் நடத்த', 'பொறுப்புகள், பணியாளர், சோதனைக் காலம், உரிமம்'],
      [
        '/guides/motion-gaming-for-events/',
        'நிகழ்ச்சியில் அசைவு விளையாட்டுகள்',
        'இடம், மின்சாரம், வரிசை, மணிக்கு எத்தனை பேர்',
      ],
      ['/solutions/play-areas/', 'இருக்கும் விளையாட்டு மையத்துக்கு', 'இன்னொரு நிலையம் எப்படி இருக்கும்'],
    ],
    sources: [
      {
        name: 'தமிழ்நாடு நகர்ப்புற உள்ளாட்சி அமைப்புகள்: தொழில் உரிமத்துக்கான பயனர் வழிகாட்டி',
        url: sources.trade,
        read: '2027-01-02',
      },
      {
        name: 'India Code: தமிழ்நாடு உள்ளாட்சி அமைப்புகள் கேளிக்கை வரிச் சட்டம் 2017',
        url: sources.tax,
        read: '2027-01-02',
      },
      {
        name: 'Places of Public Resort Act 1888: தனியார் சட்டத் தளத்தில் உள்ள உரை',
        url: sources.resort,
        read: '2027-01-02',
      },
      {
        name: 'தமிழ்நாடு தொழிலாளர் துறை: கடைகள், நிறுவனங்கள் பதிவு',
        url: sources.shops,
        read: '2027-01-02',
      },
      {
        name: 'மத்திய மறைமுக வரிகள், சுங்க வாரியம்: துறை வாரியான GST கேள்விகள்',
        url: sources.gst,
        read: '2027-01-02',
      },
      {
        name: 'தமிழ்நாடு தீயணைப்பு, மீட்புப் பணிகள் துறை: தடையின்மைச் சான்றும் தீ பாதுகாப்பு உரிமமும்',
        url: sources.fire,
        read: '2027-01-02',
      },
      {
        name: 'FSSAI: 2026 வருவாய் வரம்புகள் பற்றிய செய்திக் குறிப்பு',
        url: sources.food,
        read: '2027-01-02',
      },
      { name: 'IPRS: இசைக்கு யாருக்கு உரிமம் தேவை', url: sources.music, read: '2027-01-02' },
      { name: 'உத்யம் பதிவு, மத்திய MSME அமைச்சகம்', url: sources.udyam, read: '2027-01-02' },
    ],
  },
};
