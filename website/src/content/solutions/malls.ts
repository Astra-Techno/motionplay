import type { Local } from '../../i18n';
import type { SolutionText } from '../solution';

export const malls: Local<SolutionText> = {
  en: {
    hero: {
      title: 'An attraction the whole atrium can watch',
      lead: 'A visitor steps onto the marked floor and bats, dances or runs on a large screen. Installed for a weekend, for a season or as a permanent part of the mall.',
      alt: 'A mall atrium with a large interactive cricket attraction',
    },
    problem: {
      title: 'Full at Diwali. And on a Tuesday?',
      text: [
        'On festival days, stages, singers and decorations carry the atrium. On the days between, the best floor in the building is mostly a passage.',
        'Whatever stands there has to be visible from the upper levels, keep the escape routes free and make way for the next booking.',
      ],
    },
    answer: {
      title: 'One visitor plays, three levels look on',
      lead: 'The same installation carries a cricket weekend in April, a dance floor for the festival and a sponsor’s contest in between.',
      points: [
        {
          name: 'Interactive attraction',
          text: 'Between visitors the screen plays by itself, with the name of the event on it. Whoever steps in and raises a hand has the next round.',
        },
        {
          name: 'Cricket tournaments',
          text: 'Six balls for each entrant, heats through the weekend, a final on stage. Your team registers the names and draws the fixtures.',
        },
        {
          name: 'Seasonal events',
          text: 'Pongal, summer holidays, Diwali, New Year: the title on the screen, the games and the decoration change. The equipment stays.',
        },
        {
          name: 'Sponsored experiences',
          text: 'A sponsor’s logo stands on the screen in place of the mall’s. Its team can welcome visitors at the barrier.',
        },
        {
          name: 'Brand activations',
          text: 'A brand can hold a contest with prizes around the attraction. Permits, prizes and the rules of the contest remain with the brand.',
        },
        {
          name: 'A record in numbers',
          text: 'Rounds, groups and playing time are counted for each day. People walking past are not counted, and nobody is recognised.',
        },
      ],
    },
    experiences: {
      title: 'Cricket for the tournament, dance for the evening',
      lead: 'All three can be followed from the floor above without knowing the rules.',
      why: [
        'Runs appear in figures that can be read from far away, and the crowd in the stadium answers a six.',
        'For visitors who would never enter a contest. Forty seconds of dancing, a character that copies every step, and nobody has to win.',
        'Fast scenery that catches the eye from the escalator. A run is over quickly, so the next visitor soon has a turn.',
      ],
    },
    setup: {
      title: 'From a weekend stand to an LED wall',
      text: 'For a permanent place we propose {brand} Mega. A first weekend can be much smaller, with a large TV, and show how your visitors respond before anything is built.',
      alt: 'A large modular LED wall with a marked play area in front',
      rows: [
        ['Display', 'Modular LED wall, sized by the distance from which it is watched'],
        ['Area', 'From about 6 by 8 metres, with barriers and standing room'],
        [
          'Light',
          'Daylight under the roof is checked at different hours, for the screen and the camera',
        ],
        ['Power', 'Planned and connected by an electrician'],
        ['Building', 'Load, fixing and fire rules are cleared with your engineers first'],
        ['Status', 'Proposed. An LED installation has not been verified by us yet'],
      ],
    },
    running: {
      title: 'For your operations team',
      points: [
        {
          name: 'People and passages',
          text: 'Escape routes, lift lobbies and shop fronts are drawn on the plan first. The playing floor and the audience get the area that is left.',
        },
        {
          name: 'Attendants',
          text: 'One person calls the next visitor and keeps the floor clear. On tournament days a second one looks after entries and the queue.',
        },
        {
          name: 'Sound',
          text: 'A cheering stadium carries through an atrium. The level is agreed with the neighbouring shops and can be lowered at any moment.',
        },
        {
          name: 'Safety line',
          text: 'A visible edge and a barrier separate the player from the audience. The surface is level and does not slip, and real bats stay out of the mall.',
        },
        {
          name: 'Notice about the camera',
          text: 'A sign at the entrance to the floor says that a camera is used, what for, and that its picture is not stored.',
        },
        {
          name: 'Interruptions',
          text: 'For fixed dates we propose a spare camera and a spare playing device on site. A fault in the wall itself is a matter for the display supplier, whose response time belongs in the contract.',
        },
      ],
    },
    model: {
      title: 'Temporary, seasonal or permanent',
      lead: 'Proposed forms of cooperation, each quoted after we have seen the place.',
      heads: ['Form', 'What is proposed', 'When it fits'],
      rows: [
        [
          'Tournament weekend',
          'Equipment, an operator and a timetable for two or three days',
          'A first booking, or a match day',
        ],
        [
          'Seasonal installation',
          'Several weeks, with the season’s title and a changing choice of games',
          'School holidays and festivals',
        ],
        [
          'Sponsored activation',
          'The attraction as part of a sponsor’s campaign, in a place the mall provides',
          'Brands that want visitors to take part',
        ],
        [
          'Permanent attraction',
          'Site survey, installation, licence and agreed support',
          'Malls with an entertainment area of their own',
        ],
      ],
      note: 'Rent, revenue shares and support times are agreed case by case. We make no statement about visitor numbers.',
    },
    faq: {
      title: 'What mall managers ask',
      list: [
        {
          q: 'Will it bring more visitors?',
          a: 'We have no figures and will not suggest any. A weekend with a clear question tells you more: how many rounds were played, how long people stayed, what the shops nearby noticed. The first number comes from our device, the others from your own counters.',
        },
        {
          q: 'Have you built an LED wall before?',
          a: 'No. What we have tried is a TV with a phone as the camera. The LED configuration is a proposal until it has been checked with the display supplier at your site. We suggest starting at a smaller size.',
        },
        {
          q: 'Can two visitors bat against each other?',
          a: 'One after the other. The camera follows a single player, and the scores are compared. This works well for a tournament and less well for two impatient friends.',
        },
        {
          q: 'Are visitors filmed or recognised?',
          a: 'The software looks for 33 points of a body. It does not know who somebody is, keeps no picture and sends none. The mall’s own security cameras are separate from it.',
        },
        {
          q: 'Who is liable if somebody falls?',
          a: 'That has to be settled in writing between the mall, the operator and their insurers before the first day. We supply the safety rules for the playing floor. We do not give insurance or legal advice.',
        },
        {
          q: 'Can a sponsor have its own stadium or kit?',
          a: 'The event name and one logo can be set today. A branded stadium, kit or a new game is development work with its own quotation and schedule.',
        },
        {
          q: 'How long does it take to open?',
          a: 'A weekend with a TV needs little preparation. For an LED wall, the supplier and the approvals of the building decide. We name a schedule after the site survey, not before.',
        },
      ],
    },
    form: {
      title: 'Request a proposal for your mall',
      lead: 'Send us the location in the building, the free area and the dates you have in mind. The opening hours and the direction of the daylight help as well.',
    },
  },
  ta: {
    hero: {
      title: 'மைய அரங்கம் முழுவதும் பார்க்கும் ஓர் ஈர்ப்பு',
      lead: 'வருபவர் ஒருவர் குறிக்கப்பட்ட தளத்தில் நின்று, பெரிய திரையில் கிரிக்கெட் ஆடுகிறார், நடனமாடுகிறார் அல்லது ஓடுகிறார். ஒரு வார இறுதிக்கு, ஒரு பருவத்திற்கு, அல்லது வளாகத்தின் நிரந்தரப் பகுதியாக நிறுவலாம்.',
      alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
    },
    problem: {
      title: 'தீபாவளிக்கு நிறைகிறது. ஒரு செவ்வாய்க்கிழமை?',
      text: [
        'பண்டிகை நாட்களில் மேடையும் பாடகர்களும் அலங்காரமும் மைய அரங்கை நிரப்புகின்றன. இடைப்பட்ட நாட்களில் கட்டடத்தின் மிகச் சிறந்த இடம் பெரும்பாலும் ஒரு நடைபாதையாகவே இருக்கிறது.',
        'அங்கே வைக்கப்படும் எதுவும் மேல் தளங்களிலிருந்து தெரிய வேண்டும், அவசர வழிகளை மறைக்கக் கூடாது, அடுத்த நிகழ்ச்சிக்கு இடம் தர வேண்டும்.',
      ],
    },
    answer: {
      title: 'ஒருவர் விளையாடுகிறார், மூன்று தளங்கள் பார்க்கின்றன',
      lead: 'ஏப்ரலில் கிரிக்கெட் வார இறுதி, பண்டிகைக்கு நடன மேடை, இடையில் ஒரு விளம்பரதாரரின் போட்டி: எல்லாவற்றிற்கும் ஒரே நிறுவல்.',
      points: [
        {
          name: 'ஊடாடும் ஈர்ப்பு',
          text: 'யாரும் இல்லாதபோது நிகழ்ச்சியின் பெயருடன் திரை தானாகவே விளையாடிக் காட்டும். உள்ளே வந்து கையை உயர்த்துபவருக்கு அடுத்த சுற்று.',
        },
        {
          name: 'கிரிக்கெட் போட்டிகள்',
          text: 'ஒவ்வொருவருக்கும் ஆறு பந்துகள், வார இறுதி முழுவதும் தகுதிச் சுற்றுகள், மேடையில் இறுதிப் போட்டி. பெயர்ப் பதிவையும் அட்டவணையையும் உங்கள் குழு கவனிக்கும்.',
        },
        {
          name: 'பருவகால நிகழ்ச்சிகள்',
          text: 'பொங்கல், கோடை விடுமுறை, தீபாவளி, புத்தாண்டு: திரையில் உள்ள தலைப்பும் விளையாட்டுகளும் அலங்காரமும் மாறும். உபகரணங்கள் மாறாது.',
        },
        {
          name: 'விளம்பரதாரர் அனுபவங்கள்',
          text: 'வளாகத்தின் சின்னத்திற்குப் பதில் விளம்பரதாரரின் சின்னம் திரையில் இடம்பெறும். அவர்களின் குழுவே வருபவர்களை வரவேற்கலாம்.',
        },
        {
          name: 'பிராண்டு நிகழ்வுகள்',
          text: 'இந்த ஈர்ப்பைச் சுற்றி ஒரு பிராண்டு பரிசுப் போட்டி நடத்தலாம். அனுமதிகள், பரிசுகள், போட்டி விதிகள் அந்த பிராண்டின் பொறுப்பு.',
        },
        {
          name: 'எண்களில் ஒரு பதிவு',
          text: 'ஒவ்வொரு நாளும் சுற்றுகள், குழுக்கள், விளையாடிய நேரம் கணக்கிடப்படும். கடந்து செல்பவர்கள் எண்ணப்படுவதில்லை; யாரும் அடையாளம் காணப்படுவதில்லை.',
        },
      ],
    },
    experiences: {
      title: 'போட்டிக்குக் கிரிக்கெட், மாலைக்கு நடனம்',
      lead: 'விதிகள் தெரியாமலேயே மேல் தளத்திலிருந்து இவை மூன்றையும் ரசிக்கலாம்.',
      why: [
        'தொலைவிலிருந்தும் படிக்கக்கூடிய பெரிய எண்களில் ரன்கள்; சிக்ஸர் அடித்தால் அரங்கில் உள்ள கூட்டம் ஆர்ப்பரிக்கும்.',
        'போட்டிகளில் கலந்துகொள்ளத் தயங்குபவர்களுக்கு. நாற்பது விநாடி நடனம், அசைவுகளைப் பின்பற்றும் ஒரு பாத்திரம்; வெற்றி தோல்வி இல்லை.',
        'எஸ்கலேட்டரில் செல்பவர்களின் கவனத்தையும் ஈர்க்கும் வேகமான காட்சிகள். ஓட்டம் விரைவில் முடிவதால் அடுத்தவருக்கு உடனே வாய்ப்பு.',
      ],
    },
    setup: {
      title: 'வார இறுதி அரங்கிலிருந்து LED சுவர் வரை',
      text: 'நிரந்தர இடத்திற்கு {brand} Mega அமைப்பை முன்மொழிகிறோம். முதல் வார இறுதியை ஒரு பெரிய டிவியுடன் சிறிய அளவில் நடத்தலாம்; எதையும் கட்டும் முன் மக்கள் எப்படி வரவேற்கிறார்கள் என்பது தெரியும்.',
      alt: 'முன்னால் விளையாடும் பகுதி குறிக்கப்பட்ட பெரிய LED சுவர்',
      rows: [
        ['திரை', 'LED சுவர்; பார்க்கும் தொலைவைப் பொறுத்து அளவு'],
        ['பரப்பு', 'சுமார் 6 x 8 மீட்டர் முதல்; தடுப்புகளும் பார்வையாளர் இடமும் உட்பட'],
        [
          'வெளிச்சம்',
          'கூரை வழியாக வரும் பகல் வெளிச்சம் பல நேரங்களில் சரிபார்க்கப்படும்; திரைக்காகவும் கேமராவுக்காகவும்',
        ],
        ['மின்சாரம்', 'மின் பொறியாளர் திட்டமிட்டு இணைப்பார்'],
        ['கட்டடம்', 'எடை, பொருத்துதல், தீ பாதுகாப்பு விதிகள் முதலில் உங்கள் பொறியாளர்களுடன் உறுதி செய்யப்படும்'],
        ['நிலை', 'முன்மொழிவு. LED நிறுவலை நாங்கள் இன்னும் சரிபார்க்கவில்லை'],
      ],
    },
    running: {
      title: 'உங்கள் செயல்பாட்டுக் குழுவிற்கு',
      points: [
        {
          name: 'கூட்டமும் வழிகளும்',
          text: 'அவசர வழிகள், லிஃப்ட் முகப்புகள், கடை வாசல்கள் முதலில் வரைபடத்தில் குறிக்கப்படும். மீதமுள்ள பரப்பே விளையாட்டுத் தளத்திற்கும் பார்வையாளர்களுக்கும்.',
        },
        {
          name: 'பணியாளர்கள்',
          text: 'ஒருவர் அடுத்தவரை அழைத்துத் தளத்தைக் காலியாக வைத்திருப்பார். போட்டி நாட்களில் பதிவையும் வரிசையையும் கவனிக்க இன்னொருவர் தேவை.',
        },
        {
          name: 'ஒலி',
          text: 'ஆர்ப்பரிக்கும் அரங்கின் ஒலி வளாகம் முழுவதும் கேட்கும். ஒலியளவை அருகிலுள்ள கடைகளுடன் பேசி முடிவு செய்யலாம்; எந்த நேரத்திலும் குறைக்கலாம்.',
        },
        {
          name: 'பாதுகாப்புக் கோடு',
          text: 'தெளிவான எல்லையும் தடுப்பும் விளையாடுபவரைப் பார்வையாளர்களிடமிருந்து பிரிக்கும். தளம் சமமாக, வழுக்காமல் இருக்கும்; உண்மையான மட்டைக்கு அனுமதி இல்லை.',
        },
        {
          name: 'கேமரா அறிவிப்பு',
          text: 'கேமரா பயன்படுத்தப்படுவதையும், அதன் நோக்கத்தையும், படம் சேமிக்கப்படுவதில்லை என்பதையும் நுழைவில் ஓர் அறிவிப்புப் பலகை சொல்லும்.',
        },
        {
          name: 'தடங்கல்கள்',
          text: 'குறிப்பிட்ட தேதி நிகழ்ச்சிகளுக்கு மாற்றுக் கேமராவையும் மாற்றுச் சாதனத்தையும் அங்கேயே வைத்திருக்க முன்மொழிகிறோம். LED சுவரின் பழுதைத் திரை வழங்குநர் கவனிப்பார்; அவர் வரும் நேரம் ஒப்பந்தத்தில் இருக்க வேண்டும்.',
        },
      ],
    },
    model: {
      title: 'தற்காலிகம், பருவகாலம் அல்லது நிரந்தரம்',
      lead: 'முன்மொழியப்படும் ஒத்துழைப்பு முறைகள்; இடத்தைப் பார்த்த பிறகு ஒவ்வொன்றுக்கும் விலைப்புள்ளி தரப்படும்.',
      heads: ['முறை', 'முன்மொழிவு', 'எப்போது பொருந்தும்'],
      rows: [
        [
          'போட்டி வார இறுதி',
          'இரண்டு மூன்று நாட்களுக்கு உபகரணங்கள், இயக்குநர், கால அட்டவணை',
          'முதல் முயற்சி அல்லது கிரிக்கெட் ஆட்ட நாள்',
        ],
        [
          'பருவகால நிறுவல்',
          'பல வாரங்களுக்கு; பருவத்தின் தலைப்பும் மாறும் விளையாட்டுகளும்',
          'பள்ளி விடுமுறையும் பண்டிகைகளும்',
        ],
        [
          'விளம்பரதாரர் நிகழ்வு',
          'வளாகம் தரும் இடத்தில், விளம்பரதாரரின் பிரசாரத்தின் பகுதியாக',
          'மக்கள் பங்கேற்பை விரும்பும் பிராண்டுகள்',
        ],
        [
          'நிரந்தர ஈர்ப்பு',
          'இட ஆய்வு, நிறுவல், உரிமம், ஒப்புக்கொண்ட ஆதரவு',
          'சொந்தப் பொழுதுபோக்குப் பகுதி உள்ள வளாகங்கள்',
        ],
      ],
      note: 'வாடகை, வருவாய்ப் பகிர்வு, ஆதரவு நேரம் ஆகியவை ஒவ்வொன்றுக்கும் தனியாக முடிவு செய்யப்படும். வருகையாளர் எண்ணிக்கை பற்றி நாங்கள் எதுவும் உறுதி சொல்வதில்லை.',
    },
    faq: {
      title: 'வளாக மேலாளர்கள் கேட்பவை',
      list: [
        {
          q: 'இதனால் வருகை அதிகரிக்குமா?',
          a: 'எங்களிடம் புள்ளிவிவரங்கள் இல்லை; ஊகமாகவும் சொல்ல மாட்டோம். எத்தனை சுற்றுகள் விளையாடப்பட்டன, மக்கள் எவ்வளவு நேரம் நின்றார்கள், அருகிலுள்ள கடைகள் என்ன கவனித்தன என்பதை ஒரு வார இறுதி காட்டும். முதல் எண்ணை எங்கள் சாதனம் தரும்; மற்றவற்றை உங்கள் கணக்கீடுகள் தரும்.',
        },
        {
          q: 'இதற்கு முன் LED சுவர் நிறுவியுள்ளீர்களா?',
          a: 'இல்லை. ஃபோனைக் கேமராவாகக் கொண்ட டிவியில் பயன்படுத்திப் பார்த்துள்ளோம். உங்கள் இடத்தில் திரை வழங்குநருடன் சரிபார்க்கும் வரை LED அமைப்பு ஒரு முன்மொழிவு மட்டுமே. சிறிய அளவில் தொடங்கப் பரிந்துரைக்கிறோம்.',
        },
        {
          q: 'இருவர் ஒருவருக்கொருவர் எதிராக ஆடலாமா?',
          a: 'ஒருவர் பின் ஒருவராக ஆடலாம். கேமரா ஒருவரை மட்டுமே பின்தொடரும்; பிறகு புள்ளிகள் ஒப்பிடப்படும். போட்டிக்கு இது பொருந்தும்; ஒன்றாக ஆட விரும்பும் இரு நண்பர்களுக்கு அவ்வளவாகப் பொருந்தாது.',
        },
        {
          q: 'வருபவர்கள் படமெடுக்கப்படுகிறார்களா, அடையாளம் காணப்படுகிறார்களா?',
          a: 'மென்பொருள் உடலின் 33 புள்ளிகளை மட்டுமே தேடுகிறது. அவர் யார் என்பது அதற்குத் தெரியாது; படத்தைச் சேமிப்பதோ அனுப்புவதோ இல்லை. வளாகத்தின் பாதுகாப்புக் கேமராக்களுக்கும் இதற்கும் தொடர்பில்லை.',
        },
        {
          q: 'யாராவது விழுந்தால் யார் பொறுப்பு?',
          a: 'முதல் நாளுக்கு முன்பே வளாகம், இயக்குபவர், காப்பீட்டு நிறுவனங்கள் ஆகியோர் எழுத்து வடிவில் முடிவு செய்ய வேண்டும். விளையாட்டுத் தளத்திற்கான பாதுகாப்பு விதிகளை நாங்கள் தருகிறோம். காப்பீடு அல்லது சட்ட ஆலோசனை தருவதில்லை.',
        },
        {
          q: 'விளம்பரதாரருக்கென தனி அரங்கமோ சீருடையோ கிடைக்குமா?',
          a: 'நிகழ்ச்சியின் பெயரையும் ஒரு சின்னத்தையும் இன்றே அமைக்கலாம். தனி அரங்கம், சீருடை, புதிய விளையாட்டு ஆகியவை தனி விலைப்புள்ளியும் கால அட்டவணையும் கொண்ட உருவாக்கப் பணிகள்.',
        },
        {
          q: 'திறக்க எவ்வளவு காலம் ஆகும்?',
          a: 'டிவியுடன் ஒரு வார இறுதிக்குக் குறைந்த தயாரிப்பே போதும். LED சுவருக்குத் திரை வழங்குநரும் கட்டட அனுமதிகளும் தீர்மானிக்கும். இட ஆய்வுக்குப் பிறகே கால அட்டவணை தருகிறோம்.',
        },
      ],
    },
    form: {
      title: 'வளாகத்திற்கு முன்மொழிவு கேளுங்கள்',
      lead: 'கட்டடத்தில் எந்த இடம், எவ்வளவு பரப்பு, எந்தத் தேதிகள் என்பதைச் சொல்லுங்கள். திறந்திருக்கும் நேரமும் பகல் வெளிச்சம் வரும் திசையும் தெரிந்தால் உதவியாக இருக்கும்.',
    },
  },
};
