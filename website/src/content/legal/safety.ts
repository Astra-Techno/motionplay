import type { Local } from '../../i18n';
import type { LegalText } from '.';

export const safety: Local<LegalText> = {
  en: {
    title: 'Safety and installation',
    lead: 'People jump, step and swing their arms in front of a screen. These guidelines are for everybody who sets up or runs a station, at home, in a school or in a public place.',
    short: [
      'About 3 by 3 metres of dry, level, empty floor, with free height for raised arms and jumps.',
      'One player at a time. Everybody else waits outside the marked floor, behind a line.',
      'An adult is present whenever children play.',
      'Whoever feels pain, dizziness or shortness of breath stops at once.',
      'LED walls, hanging loads and fixed power connections are work for professionals.',
    ],
    parts: [
      {
        id: 'about',
        title: 'What these guidelines are',
        text: [
          'They are our recommendations as the maker of the software. They are no certificate and follow no particular standard. The law, the rules of your building, the instructions of the equipment makers and the judgement of a qualified person on site always come first.',
          'The person who runs the station decides whether the place is suitable, and stops play when something changes.',
        ],
      },
      {
        id: 'floor',
        title: 'The floor and the distances',
        text: [
          {
            drawing: 'floor',
            alt: 'Plan seen from above: screen and camera at one end, the player in a marked square of 3 by 3 metres, others behind a line, and a free way to the exit.',
            legend: [
              'Screen, at one end of the free floor',
              'Camera on a stand near the screen, at chest height',
              'Player, about 2.5 m from the camera',
              'Playing area of about 3 x 3 m, marked on the floor',
              'Line behind which everybody else waits',
              'Way to the exit, always free',
            ],
          },
          {
            list: [
              'Choose a level, dry floor that is not slippery. Take away loose rugs, bags, toys and chairs.',
              'Look up as well. Raised arms and jumps need free height. Keep away from low lamps and ceiling fans.',
              'Keep glass, sharp edges, stairs and hot objects away from the playing area.',
              'Mark the area and the standing point with tape that lies flat.',
              'Put the light in front of the player or above. A bright window behind the player makes tracking worse.',
            ],
          },
        ],
      },
      {
        id: 'players',
        title: 'The players',
        text: [
          {
            list: [
              'One player stands in the area. Nobody else is inside it, not even behind the player: a second person can be hit by an arm and can confuse the tracking.',
              'Wear closed shoes with a good sole, or go barefoot on a clean, dry floor. Do not play in socks, sandals or high heels.',
              'Empty your pockets and take off loose jewellery. Tuck in a dupatta, a scarf or the loose end of a sari.',
              'Children play only while an adult watches. With small children the adult stands beside the area.',
              'Take breaks and drink water. Ten minutes of jumping are exercise.',
              'Do not play after drinking alcohol.',
            ],
          },
        ],
      },
      {
        id: 'health',
        title: 'Health',
        text: [
          'Please ask a doctor before playing if you have a heart condition, high blood pressure, trouble with joints, back or balance, if you have recently had an operation or an injury, or if you are pregnant.',
          'Stop at once if you feel pain, dizziness, sickness, shortness of breath or an uneven heartbeat, and get help if it does not pass quickly.',
          'There are gentler choices. Brain Jump can be played sitting. In Dance Twin everybody moves as much as they like. {brand} is entertainment and learning, not a medical or fitness treatment.',
        ],
      },
      {
        id: 'light-sound',
        title: 'Light and sound',
        text: [
          'We design the experiences without strobing light. Large moving pictures can still cause discomfort. People who have had a seizure or are sensitive to light should ask a doctor first and stop at the first sign of discomfort. If the device is set to reduced motion, the experiences show fewer moving effects.',
          'Set the sound so that people can talk beside the station. Staff should not stand next to the loudspeakers all day.',
        ],
      },
      {
        id: 'cricket',
        title: 'Cricket with a bat',
        text: [
          'Six Ball Challenge needs no bat, and for visitors we recommend empty hands. In exhibition mode a bat is therefore switched off until the organiser allows it. If you do use one:',
          {
            list: [
              'Only a light bat of plastic or foam. Never a wooden bat, a metal rod or a heavy stick.',
              'At least 2 metres free on every side of the player, and more to the screen and the audience.',
              'Hold it with both hands, with a loop around the wrist if there is one.',
              'One person in charge gives the bat out, takes it back and keeps everybody else outside.',
              'There is no real ball. Nobody throws one.',
            ],
          },
        ],
      },
      {
        id: 'equipment',
        title: 'Screens, stands and power',
        text: [
          {
            list: [
              'Use a stand or wall mount that its maker allows for the size and weight of your TV. Lock the wheels. Secure a stand in a public place against tipping over.',
              'Put the phone or camera on a stable stand outside the area where arms and feet move.',
              'Lead cables behind the screen or along the wall. Cover every cable that somebody has to cross.',
              'Add up the power of all devices and stay below the limit of the socket and the extension lead. Do not plug one extension lead into another.',
              'Use earthed sockets with a residual current device. Take damaged cables and plugs out of service at once.',
              'Leave air around devices. Do not cover a phone, a TV box or a projector that is running.',
            ],
          },
        ],
      },
      {
        id: 'large-screens',
        title: 'Projection and LED walls',
        text: [
          'LED walls and permanently mounted projection are heavy, hang high or carry strong currents. A professional company plans and installs them, with an electrician and, where a load hangs or stands high, somebody who can calculate it.',
          'A portable projection set is set up by trained operators, following the maker’s instructions.',
          {
            list: [
              'Place the projector so that nobody can look into its beam or walk into its cables.',
              'Fix a free-standing projection screen with the weights its maker asks for.',
              'Keep a barrier between visitors and an LED wall. It must not be touched.',
              'Agree in writing who may switch, open and repair the equipment.',
            ],
          },
        ],
      },
      {
        id: 'outdoors',
        title: 'Outdoors and in the rain',
        text: [
          'The configurations are planned for indoor use. Outdoors they belong under a closed roof, on a dry and level floor, with weather protection for every device and plug.',
          {
            list: [
              'Stop, switch off and cover the equipment when rain, a thunderstorm or strong wind comes near.',
              'Do not play on a wet floor. Dry it first.',
              'Direct sun makes the screen hard to see, disturbs the camera and heats up phones.',
              'Generators and temporary supplies are connected by an electrician and stand outside, away from people.',
            ],
          },
        ],
      },
      {
        id: 'public-places',
        title: 'In public places',
        text: [
          {
            list: [
              'Keep emergency exits, fire extinguishers and escape routes free. The queue counts as well.',
              'Plan where the audience stands before it gathers, and stop when it becomes too crowded.',
              'Somebody who knows how to pause the game and cut the power is present all day.',
              'Have a first aid kit at hand, and know who is trained to use it.',
              'Settle permits and insurance with the venue before the event.',
              'Put up a notice about the camera.',
            ],
          },
          { go: '/camera-privacy/#operators', text: 'Ready text for the camera notice' },
        ],
      },
      {
        id: 'daily-check',
        title: 'Every day before opening',
        text: [
          {
            check: [
              'Floor dry, level and empty. Markings in place',
              'Nothing hanging or fixed loosely above the area',
              'Screen, stand and camera steady. Wheels locked',
              'Cables covered. No damage to cables or plugs',
              'Exits and extinguishers free',
              'Test round played: picture, sound and tracking work',
              'Bat, if one is used: light, undamaged and with the person in charge',
              'Camera notice and rules of play visible',
              'First aid kit, drinking water and emergency number at hand',
              'Everybody on duty knows how to pause and how to switch off',
            ],
          },
        ],
      },
      {
        id: 'end-of-day',
        title: 'At the end of the day',
        text: [
          {
            check: [
              'Clear names and photos if party mode was used',
              'Close the app and switch the devices off',
              'Let the projector cool down before moving it',
              'Pull the plugs where the building requires it',
              'Lock away the phone, the camera and the remote',
              'Write down faults, damage and incidents for the next team',
            ],
          },
        ],
      },
      {
        id: 'accident',
        title: 'If something happens',
        text: [
          {
            steps: [
              'Stop the game and keep other people away.',
              'Help the person. In India the emergency number is 112.',
              'If power is involved, switch it off before you touch the person or the equipment.',
              'Write down what happened, when and where, and leave the equipment as it is.',
              'Tell us, so that we can warn others and improve the product.',
            ],
          },
          { reach: true },
        ],
      },
    ],
  },
  ta: {
    title: 'பாதுகாப்பும் நிறுவலும்',
    lead: 'மக்கள் திரையின் முன் குதிக்கிறார்கள், நகர்கிறார்கள், கைகளை வீசுகிறார்கள். வீட்டிலோ பள்ளியிலோ பொது இடத்திலோ ஒரு நிலையத்தை அமைப்பவர்களுக்கும் நடத்துபவர்களுக்குமான வழிகாட்டுதல்கள் இவை.',
    short: [
      'சுமார் 3 x 3 மீட்டர் உலர்ந்த, சமமான, காலியான தளம்; உயர்த்திய கைகளுக்கும் குதிப்பதற்கும் மேலே போதிய இடம்.',
      'ஒரு நேரத்தில் ஒருவர். மற்ற அனைவரும் குறிக்கப்பட்ட தளத்திற்கு வெளியே, ஒரு கோட்டிற்குப் பின்னால்.',
      'குழந்தைகள் விளையாடும்போது பெரியவர் ஒருவர் எப்போதும் உடனிருக்க வேண்டும்.',
      'வலி, தலைச்சுற்றல், மூச்சுத் திணறல் ஏற்பட்டால் உடனே நிறுத்துங்கள்.',
      'LED சுவர்கள், உயரத்தில் தொங்கும் எடைகள், நிலையான மின் இணைப்புகள் ஆகியவை தொழில்முறையாளர்களின் வேலை.',
    ],
    parts: [
      {
        id: 'about',
        title: 'இந்த வழிகாட்டுதல்கள் எவை',
        text: [
          'மென்பொருளை உருவாக்குபவர் என்ற முறையில் இவை எங்கள் பரிந்துரைகள். இவை ஒரு சான்றிதழ் அல்ல; குறிப்பிட்ட எந்தத் தரநிலையையும் சார்ந்தவை அல்ல. சட்டம், உங்கள் கட்டடத்தின் விதிகள், உபகரணத் தயாரிப்பாளர்களின் அறிவுறுத்தல்கள், இடத்தைப் பார்க்கும் தகுதி பெற்றவரின் முடிவு ஆகியவையே எப்போதும் முதன்மையானவை.',
          'இடம் பொருத்தமானதா என்பதை நிலையத்தை நடத்துபவர் முடிவு செய்கிறார். சூழ்நிலை மாறினால் விளையாட்டை நிறுத்துவதும் அவர் பொறுப்பு.',
        ],
      },
      {
        id: 'floor',
        title: 'தளமும் இடைவெளிகளும்',
        text: [
          {
            drawing: 'floor',
            alt: 'மேலிருந்து பார்க்கும் வரைபடம்: ஒரு முனையில் திரையும் கேமராவும், குறிக்கப்பட்ட 3 x 3 மீட்டர் சதுரத்தில் விளையாடுபவர், கோட்டிற்குப் பின்னால் மற்றவர்கள், வெளியேறும் வழி காலியாக.',
            legend: [
              'திரை, காலியான தளத்தின் ஒரு முனையில்',
              'திரையின் அருகில் தாங்கியில் கேமரா, மார்பளவு உயரத்தில்',
              'விளையாடுபவர், கேமராவிலிருந்து சுமார் 2.5 மீ தொலைவில்',
              'தரையில் குறிக்கப்பட்ட, சுமார் 3 x 3 மீ விளையாட்டுப் பகுதி',
              'மற்ற அனைவரும் காத்திருக்கும் கோடு',
              'வெளியேறும் வழி, எப்போதும் காலியாக',
            ],
          },
          {
            list: [
              'வழுக்காத, சமமான, உலர்ந்த தளத்தைத் தேர்ந்தெடுங்கள். தளர்வான விரிப்புகள், பைகள், பொம்மைகள், நாற்காலிகளை அகற்றுங்கள்.',
              'மேலேயும் பாருங்கள். உயர்த்திய கைகளுக்கும் குதிப்பதற்கும் உயரம் தேவை. தாழ்வான விளக்குகள், மின்விசிறிகளுக்குக் கீழே விளையாட வேண்டாம்.',
              'கண்ணாடி, கூர்மையான முனைகள், படிகள், சூடான பொருட்கள் விளையாட்டுப் பகுதிக்கு அருகில் இருக்கக் கூடாது.',
              'பகுதியையும் நிற்கும் இடத்தையும் தரையோடு ஒட்டும் டேப்பால் குறித்துவிடுங்கள்.',
              'வெளிச்சம் விளையாடுபவருக்கு முன்னாலோ மேலேயோ இருக்கட்டும். பின்னால் பிரகாசமான சன்னல் இருந்தால் கண்காணிப்பு பாதிக்கப்படும்.',
            ],
          },
        ],
      },
      {
        id: 'players',
        title: 'விளையாடுபவர்கள்',
        text: [
          {
            list: [
              'பகுதிக்குள் ஒருவர் மட்டும். வேறு யாரும், விளையாடுபவரின் பின்னாலும்கூட, அதற்குள் நிற்கக் கூடாது: இரண்டாவது நபர் மீது கை படலாம்; கண்காணிப்பும் குழம்பலாம்.',
              'நல்ல அடிப்பாகம் கொண்ட மூடிய காலணி, அல்லது சுத்தமான உலர்ந்த தரையில் வெறுங்கால். காலுறை, செருப்பு, உயர் குதிகால் காலணியுடன் விளையாட வேண்டாம்.',
              'பைகளில் உள்ளவற்றை எடுத்துவிடுங்கள்; தளர்வான நகைகளைக் கழற்றுங்கள். துப்பட்டாவையும் புடவை முந்தானையையும் இறுக்கமாகச் செருகிக்கொள்ளுங்கள்.',
              'பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாட வேண்டும். சிறு குழந்தைகளுடன், பெரியவர் பகுதியின் அருகிலேயே நிற்க வேண்டும்.',
              'இடைவெளி எடுங்கள்; தண்ணீர் குடியுங்கள். பத்து நிமிடம் குதிப்பதும் உடற்பயிற்சியே.',
              'மது அருந்திய பின் விளையாட வேண்டாம்.',
            ],
          },
        ],
      },
      {
        id: 'health',
        title: 'உடல்நலம்',
        text: [
          'இதய நோய், உயர் இரத்த அழுத்தம், மூட்டு, முதுகு அல்லது சமநிலைப் பிரச்சினை இருந்தால், அண்மையில் அறுவை சிகிச்சையோ காயமோ ஏற்பட்டிருந்தால், அல்லது கர்ப்பமாக இருந்தால், விளையாடும் முன் மருத்துவரைக் கேளுங்கள்.',
          'வலி, தலைச்சுற்றல், குமட்டல், மூச்சுத் திணறல், சீரற்ற இதயத் துடிப்பு ஏற்பட்டால் உடனே நிறுத்துங்கள். விரைவில் சரியாகவில்லை என்றால் உதவி பெறுங்கள்.',
          'மென்மையான தேர்வுகளும் உண்டு. Brain Jump விளையாட்டை அமர்ந்தபடியே விளையாடலாம். Dance Twin-இல் ஒவ்வொருவரும் தமக்கு ஏற்ற அளவில் அசையலாம். {brand} பொழுதுபோக்கிற்கும் கற்றலுக்குமானது; மருத்துவ அல்லது உடற்பயிற்சிச் சிகிச்சை அல்ல.',
        ],
      },
      {
        id: 'light-sound',
        title: 'ஒளியும் ஒலியும்',
        text: [
          'வேகமாக மின்னும் ஒளி இல்லாமல் அனுபவங்களை வடிவமைக்கிறோம். ஆனாலும் பெரிய அசையும் காட்சிகள் சிலருக்கு அசௌகரியத்தை ஏற்படுத்தலாம். முன்பு வலிப்பு ஏற்பட்டவர்களும் ஒளியால் எளிதில் பாதிக்கப்படுபவர்களும் முதலில் மருத்துவரைக் கேட்க வேண்டும்; முதல் அறிகுறியிலேயே நிறுத்த வேண்டும். சாதனத்தில் அசைவைக் குறைக்கும் அமைப்பு இயக்கப்பட்டிருந்தால், நகரும் விளைவுகள் குறைவாகவே காட்டப்படும்.',
          'நிலையத்தின் அருகில் பேசிக்கொள்ள முடியும் அளவில் ஒலியை வையுங்கள். பணியாளர்கள் நாள் முழுவதும் ஒலிபெருக்கியின் அருகிலேயே நிற்கக் கூடாது.',
        ],
      },
      {
        id: 'cricket',
        title: 'மட்டையுடன் கிரிக்கெட்',
        text: [
          'Six Ball Challenge-க்கு மட்டை தேவையில்லை. பொது மக்களுக்கு வெறுங்கையையே பரிந்துரைக்கிறோம். எனவே கண்காட்சி முறையில், அமைப்பாளர் அனுமதிக்கும் வரை மட்டை நிறுத்தப்பட்டிருக்கும். மட்டையைப் பயன்படுத்தினால்:',
          {
            list: [
              'லேசான பிளாஸ்டிக் அல்லது ஃபோம் மட்டை மட்டும். மர மட்டை, உலோகக் கம்பி, கனமான குச்சி ஒருபோதும் வேண்டாம்.',
              'விளையாடுபவரைச் சுற்றி எல்லாப் பக்கமும் குறைந்தது 2 மீட்டர் காலி இடம்; திரைக்கும் பார்வையாளர்களுக்கும் அதைவிட அதிகம்.',
              'இரு கைகளாலும் பிடியுங்கள்; கயிறு இருந்தால் மணிக்கட்டில் மாட்டுங்கள்.',
              'பொறுப்பாளர் ஒருவர் மட்டையைத் தந்து திரும்பப் பெற வேண்டும்; மற்றவர்களை வெளியே நிறுத்த வேண்டும்.',
              'உண்மையான பந்து கிடையாது. யாரும் பந்து வீசக் கூடாது.',
            ],
          },
        ],
      },
      {
        id: 'equipment',
        title: 'திரை, தாங்கி, மின்சாரம்',
        text: [
          {
            list: [
              'உங்கள் டிவியின் அளவிற்கும் எடைக்கும் ஏற்றதெனத் தயாரிப்பாளர் குறிப்பிடும் தாங்கியையோ சுவர் மவுண்டையோ பயன்படுத்துங்கள். சக்கரங்களைப் பூட்டுங்கள். பொது இடத்தில், தாங்கி சாயாதபடி பாதுகாப்பாகப் பிணைத்துவிடுங்கள்.',
              'ஃபோன் அல்லது கேமராவை, கைகளும் கால்களும் அசையும் பகுதிக்கு வெளியே உறுதியான தாங்கியில் வையுங்கள்.',
              'கேபிள்களைத் திரைக்குப் பின்னாலோ சுவரோரமாகவோ கொண்டு செல்லுங்கள். யாராவது கடக்க வேண்டிய ஒவ்வொரு கேபிளையும் மூடுங்கள்.',
              'எல்லாச் சாதனங்களின் மின் தேவையையும் கூட்டிப் பாருங்கள்; மின் இணைப்பும் எக்ஸ்டென்ஷனும் தாங்கும் அளவிற்குள் இருக்க வேண்டும். ஓர் எக்ஸ்டென்ஷனில் இன்னொன்றைச் செருக வேண்டாம்.',
              'எர்த் இணைப்பும் மின்கசிவுப் பாதுகாப்புச் சுவிட்சும் (RCCB) உள்ள இணைப்புகளைப் பயன்படுத்துங்கள். சேதமடைந்த கேபிள்களையும் பிளக்குகளையும் உடனே அகற்றுங்கள்.',
              'சாதனங்களைச் சுற்றிக் காற்றோட்டம் இருக்கட்டும். இயங்கும் ஃபோன், டிவி பாக்ஸ், புரொஜெக்டர் ஆகியவற்றை மூட வேண்டாம்.',
            ],
          },
        ],
      },
      {
        id: 'large-screens',
        title: 'புரொஜெக்டரும் LED சுவரும்',
        text: [
          'LED சுவர்களும் நிரந்தரமாகப் பொருத்தப்படும் புரொஜெக்டர்களும் கனமானவை, உயரத்தில் தொங்குபவை அல்லது அதிக மின்சாரம் எடுப்பவை. தொழில்முறை நிறுவனம் ஒன்று, எலக்ட்ரீஷியனுடன் சேர்ந்து அவற்றைத் திட்டமிட்டு நிறுவ வேண்டும். எடை உயரத்தில் தொங்கினாலோ நின்றாலோ, அதைக் கணக்கிடக்கூடியவர் ஒருவரும் தேவை.',
          'எடுத்துச் செல்லக்கூடிய புரொஜெக்டர் தொகுப்பை, தயாரிப்பாளரின் அறிவுறுத்தல்படி, பயிற்சி பெற்ற ஆபரேட்டர்கள் அமைக்கலாம்.',
          {
            list: [
              'புரொஜெக்டரின் ஒளிக்கற்றைக்குள் யாரும் பார்க்க முடியாதபடியும் அதன் கேபிள்களில் யாரும் இடறாதபடியும் வையுங்கள்.',
              'தனித்து நிற்கும் திரையை, தயாரிப்பாளர் கேட்கும் எடைகளைக் கொண்டு நிலைநிறுத்துங்கள்.',
              'வருபவர்களுக்கும் LED சுவருக்கும் இடையில் ஒரு தடுப்பு இருக்கட்டும். சுவரைத் தொடக் கூடாது.',
              'உபகரணங்களை யார் இயக்கலாம், திறக்கலாம், பழுதுபார்க்கலாம் என்பதை எழுத்தில் முடிவு செய்யுங்கள்.',
            ],
          },
        ],
      },
      {
        id: 'outdoors',
        title: 'வெளியிடங்களிலும் மழையிலும்',
        text: [
          'இந்த அமைப்புகள் உள்ளரங்கப் பயன்பாட்டிற்காகத் திட்டமிடப்பட்டவை. வெளியிடத்தில், மூடிய கூரையின் கீழ், உலர்ந்த சமமான தளத்தில், ஒவ்வொரு சாதனத்திற்கும் மின் இணைப்பிற்கும் மழைப் பாதுகாப்புடன் மட்டுமே பயன்படுத்த வேண்டும்.',
          {
            list: [
              'மழை, இடி, பலத்த காற்று நெருங்கினால் நிறுத்தி, மின்சாரத்தை அணைத்து, உபகரணங்களை மூடுங்கள்.',
              'ஈரமான தரையில் விளையாட வேண்டாம். முதலில் உலர்த்துங்கள்.',
              'நேரடி வெயிலில் திரை தெளிவாகத் தெரியாது; கேமரா பாதிக்கப்படும்; ஃபோன் சூடாகும்.',
              'ஜெனரேட்டரையும் தற்காலிக மின் இணைப்பையும் எலக்ட்ரீஷியனே இணைக்க வேண்டும். ஜெனரேட்டர் மக்களிடமிருந்து விலகி வெளியே இருக்க வேண்டும்.',
            ],
          },
        ],
      },
      {
        id: 'public-places',
        title: 'பொது இடங்களில்',
        text: [
          {
            list: [
              'அவசர வெளியேறும் வழிகள், தீயணைப்பான்கள், தப்பிக்கும் பாதைகள் எப்போதும் காலியாக இருக்க வேண்டும். வரிசையும் அவற்றை மறைக்கக் கூடாது.',
              'கூட்டம் சேரும் முன் பார்வையாளர்கள் நிற்கும் இடத்தைத் திட்டமிடுங்கள். கூட்டம் அதிகமானால் நிறுத்துங்கள்.',
              'விளையாட்டை இடைநிறுத்தவும் மின்சாரத்தைத் துண்டிக்கவும் தெரிந்த ஒருவர் நாள் முழுவதும் இருக்க வேண்டும்.',
              'முதலுதவிப் பெட்டி அருகில் இருக்கட்டும். அதைப் பயன்படுத்தப் பயிற்சி பெற்றவர் யார் என்பது தெரிந்திருக்க வேண்டும்.',
              'அனுமதிகளையும் காப்பீட்டையும் நிகழ்ச்சிக்கு முன்பே இடத்தின் உரிமையாளருடன் முடிவு செய்யுங்கள்.',
              'கேமரா பற்றிய அறிவிப்பை வையுங்கள்.',
            ],
          },
          { go: '/camera-privacy/#operators', text: 'கேமரா அறிவிப்பிற்கான ஆயத்த உரை' },
        ],
      },
      {
        id: 'daily-check',
        title: 'ஒவ்வொரு நாளும் தொடங்கும் முன்',
        text: [
          {
            check: [
              'தளம் உலர்ந்து, சமமாக, காலியாக உள்ளது; குறியீடுகள் சரியாக உள்ளன',
              'பகுதிக்கு மேலே எதுவும் தொங்கவில்லை; தளர்வாக இல்லை',
              'திரை, தாங்கி, கேமரா உறுதியாக உள்ளன; சக்கரங்கள் பூட்டப்பட்டுள்ளன',
              'கேபிள்கள் மூடப்பட்டுள்ளன; கேபிள்களிலும் பிளக்குகளிலும் சேதம் இல்லை',
              'வெளியேறும் வழிகளும் தீயணைப்பான்களும் காலியாக அணுகும்படி உள்ளன',
              'சோதனைச் சுற்று விளையாடப்பட்டது: படம், ஒலி, கண்காணிப்பு சரியாக இயங்குகின்றன',
              'மட்டை பயன்படுத்தினால்: லேசானது, சேதமில்லை, பொறுப்பாளரிடம் உள்ளது',
              'கேமரா அறிவிப்பும் விளையாட்டு விதிகளும் தெளிவாகத் தெரிகின்றன',
              'முதலுதவிப் பெட்டி, குடிநீர், அவசர எண் கைவசம் உள்ளன',
              'பணியில் உள்ள அனைவருக்கும் இடைநிறுத்தவும் அணைக்கவும் தெரியும்',
            ],
          },
        ],
      },
      {
        id: 'end-of-day',
        title: 'நாளின் முடிவில்',
        text: [
          {
            check: [
              'பார்ட்டி முறை பயன்படுத்தப்பட்டிருந்தால் பெயர்களையும் படங்களையும் அழித்தல்',
              'செயலியை மூடி, சாதனங்களை அணைத்தல்',
              'நகர்த்தும் முன் புரொஜெக்டரைக் குளிர விடுதல்',
              'கட்டடத்தின் விதி கேட்டால் பிளக்குகளை எடுத்தல்',
              'ஃபோன், கேமரா, ரிமோட்டைப் பூட்டி வைத்தல்',
              'கோளாறுகள், சேதங்கள், நடந்த சம்பவங்களை அடுத்த குழுவிற்காக எழுதி வைத்தல்',
            ],
          },
        ],
      },
      {
        id: 'accident',
        title: 'ஏதாவது நடந்தால்',
        text: [
          {
            steps: [
              'விளையாட்டை நிறுத்தி, மற்றவர்களை விலகி நிற்கச் செய்யுங்கள்.',
              'பாதிக்கப்பட்டவருக்கு உதவுங்கள். இந்தியாவில் அவசர உதவி எண் 112.',
              'மின்சாரம் தொடர்பானது என்றால், பாதிக்கப்பட்டவரையோ உபகரணத்தையோ தொடும் முன் மின்சாரத்தை அணைத்துவிடுங்கள்.',
              'என்ன, எப்போது, எங்கே நடந்தது என்பதை எழுதி வையுங்கள்; உபகரணங்களை அப்படியே விடுங்கள்.',
              'எங்களுக்குத் தெரிவியுங்கள்; மற்றவர்களை எச்சரிக்கவும் தயாரிப்பை மேம்படுத்தவும் அது உதவும்.',
            ],
          },
          { reach: true },
        ],
      },
    ],
  },
};
