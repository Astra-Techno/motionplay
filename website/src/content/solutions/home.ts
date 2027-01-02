import type { ExperienceId } from '../../experiences';
import type { Local } from '../../i18n';
import type { PageFrame } from '../solution';

interface HomeText extends PageFrame {
  readonly start: {
    readonly title: string;
    readonly steps: readonly (readonly [string, string])[];
    readonly go: string;
  };
  readonly play: {
    readonly title: string;
    readonly text: string;
    readonly of: readonly { readonly id: ExperienceId; readonly text: string }[];
  };
  readonly room: { readonly title: string; readonly rows: readonly (readonly [string, string])[] };
  readonly private: { readonly title: string; readonly text: string; readonly go: string };
}

export const homeSolution: Local<HomeText> = {
  en: {
    hero: {
      title: 'Family evenings, played standing up',
      lead: 'Adventure, learning and dance on your own Android TV, with an Android phone as the camera.',
      alt: 'A living room with a game on the television',
      facts: [
        ['No console', 'and no controllers to buy'],
        ['3 x 3 metres', 'often only the coffee table has to move'],
        ['A minute or two', 'for most rounds, then the next one gets up'],
        ['No internet', 'needed to play, only your home Wi-Fi'],
      ],
    },
    play: {
      title: 'Start with these three',
      text: 'One plays and the others cheer.',
      of: [
        {
          id: 'skybound',
          text: 'Begin on the easy course, where obstacles come one at a time.',
        },
        {
          id: 'brain-jump',
          text: 'Numbers, letters and first words for ages three to ten, in Tamil and English.',
        },
        {
          id: 'dance-twin',
          text: 'No rules and no steps to learn, for the person who says they do not play games.',
        },
      ],
    },
    start: {
      title: 'Three steps to the first round',
      steps: [
        [
          'Put the app on the TV',
          'An Android TV, or any TV with an Android TV device on its HDMI socket.',
        ],
        ['And on a phone', 'Android 8 or newer. It stands sideways near the TV, at chest height.'],
        ['Scan, step back, play', 'The phone reads a code on the TV. Stand about 2.5 metres away.'],
      ],
      go: 'To the download',
    },
    room: {
      title: 'Before you jump',
      rows: [
        ['Floor', 'Socks slip on tiles: play barefoot or in shoes'],
        ['Light', 'A lamp in front of the player, the curtain closed behind'],
        ['Children', 'An adult is in the room. Pets and toddlers stay outside the picture'],
        [
          'Breaks',
          'Stop when somebody is tired or dizzy. Anyone with an injury or a doctor’s advice against exercise watches',
        ],
      ],
    },
    private: {
      title: 'No picture of your living room is sent',
      text: 'The phone finds the points of the body and sends only those to the TV, over your own Wi-Fi.',
      go: 'How the camera is used',
    },
    offers: {
      title: 'Three ways to have it at home',
      rows: [
        [
          'App preview',
          'The Android app for your TV and phone, without payment, installed by hand. It is not in an app store yet.',
        ],
        ['Complete set', 'Android TV device, camera and stand, with help to set them up.'],
        [
          'Day hire for a family party',
          'A larger screen and an operator for a birthday or a reunion.',
        ],
      ],
    },
    needs: {
      title: 'What families look for in an indoor game',
      list: [
        [
          'Children want to run, and outside it is hot or raining',
          'Running, batting and dancing fit into the living room once the table is moved.',
        ],
        [
          'The ages are far apart',
          'Letters and numbers for the small ones, cricket for the cousins, a dance for the grandparents who like one.',
        ],
        [
          'Games keep asking for money',
          'All {games} games are free to play today. There are no adverts, no subscription and nothing to buy inside.',
        ],
      ],
    },
    also: [
      {
        id: 'cricket',
        text: 'One over of six balls, with a light plastic bat or with empty hands.',
      },
      {
        id: 'wall-volley',
        text: 'A two-minute volleyball rally, with turns by name or in two teams.',
      },
      {
        id: 'paint-your-world',
        text: 'Paint with your hands in the air and save the picture. New, and so far tried only on computers.',
      },
      {
        id: 'ring-rivals',
        text: 'Duck, step aside and box against a robot. New, and not yet tried with a camera on real devices.',
      },
      {
        id: 'motion-warriors',
        text: 'A cartoon fight against the computer, with a level for children. As new as Ring Rivals, and not yet tried on real devices either.',
      },
    ],
    run: {
      title: 'How an evening goes',
      steps: [
        [
          'Make room',
          'Move the table, close the curtain and put the phone on its stand, with its charger.',
        ],
        [
          'Begin',
          'Stand in the picture and hold one hand up high. The game counts three, two, one.',
        ],
        [
          'Take turns',
          'If the player steps out of the picture, the round waits. Skybound’s party mode and Wall Volley have turns with names.',
        ],
        [
          'Keep it up to date',
          'With internet, the menu shows “Update ready” when there is a newer version. Your scores stay.',
        ],
      ],
      limits: [
        'One person plays at a time, in every game.',
        'The menus are in English. Brain Jump, Paint Your World and Motion Warriors can show Tamil, the other games cannot yet.',
        'We have played Skybound, Six Ball Challenge and Wall Volley on a real TV and phone, in earlier versions. The others have been tried on computers only.',
        'Not every TV and phone has been tried. Please test yours before you plan a party around it.',
      ],
    },
    related: [
      ['/demos/dance/', 'Try body tracking in the browser', 'With your camera, nothing to install'],
      ['/experiences/', 'Compare all games', 'Movement, length, space and language'],
      ['/safety/', 'Safety guidelines', 'Floor, shoes, lamps and children'],
      ['/business/', 'Earn money with it instead', 'The business models, and what they need'],
      ['/faq/#devices', 'Questions about devices', 'TVs, phones, iPhone, space'],
    ],
    guides: [
      {
        to: '/guides/active-indoor-games-for-kids/',
        title: 'Active indoor games for kids',
        line: 'Ten games by age, most without any device',
      },
      {
        to: '/guides/how-to-play-motion-games-on-tv/',
        title: 'Motion games on your TV',
        line: 'Which way suits the TV you have',
      },
      {
        to: '/guides/motion-gaming-privacy-and-safety/',
        title: 'Camera games and children',
        line: 'Ten questions to ask before they play',
      },
    ],
    faq: {
      title: 'What families ask',
      list: [
        {
          q: 'What will the finished version cost?',
          a: 'A price has not been set, and this page will say so when it is. The preview is free to play today.',
        },
        {
          q: 'We only have iPhones. Can we try it?',
          a: 'Not the app: it needs Android. The live demonstrations on this website need only a browser, but we have not tried them on an iPhone ourselves.',
        },
        {
          q: 'Is anything kept?',
          a: 'Only on your own device, and nothing of it is sent to us: settings, scores and progress, the names you enter with their results, pictures you paint and dance clips you save. Where the device has its own camera, Skybound’s party mode also takes a small photo for its scoreboard. That is switched on from the start, and you can switch it off.',
          link: { to: '/camera-privacy/', text: 'What is kept, and how long' },
        },
        {
          q: 'My phone is old. Does that matter?',
          a: 'It may. A slow phone reads fewer movements each second and misses the quick ones. More light helps, and so does the newest phone in the house.',
        },
        {
          q: 'Does it replace sport?',
          a: 'No. It gets people off the sofa for a while. We make no promise about fitness, weight or health.',
        },
      ],
    },
    form: {
      title: 'Ask about a set for home',
      lead: 'Tell us which TV and phone you have, or the date of your family party.',
    },
  },
  ta: {
    hero: {
      title: 'எழுந்து நின்று விளையாடும் குடும்ப மாலைகள்',
      lead: 'உங்கள் Android TV-யில் சாகசம், கற்றல், நடனம்; ஓர் Android ஃபோனே கேமரா.',
      alt: 'டிவியில் விளையாட்டு ஓடும் வரவேற்பறை',
      facts: [
        ['கன்சோல் வேண்டாம்', 'கன்ட்ரோலர்களும் வாங்க வேண்டாம்'],
        ['3 x 3 மீட்டர்', 'பெரும்பாலும் நடுவில் உள்ள மேசையை நகர்த்தினால் போதும்'],
        ['ஓரிரு நிமிடங்கள்', 'பெரும்பாலான சுற்றுகள்; பிறகு அடுத்தவர்'],
        ['இணையம் வேண்டாம்', 'விளையாட உங்கள் வீட்டு Wi-Fi போதும்'],
      ],
    },
    play: {
      title: 'இந்த மூன்றிலிருந்து தொடங்குங்கள்',
      text: 'ஒருவர் விளையாட, மற்றவர்கள் உற்சாகப்படுத்துகிறார்கள்.',
      of: [
        { id: 'skybound', text: 'தடைகள் ஒவ்வொன்றாக வரும் எளிய பாதையில் தொடங்குங்கள்.' },
        {
          id: 'brain-jump',
          text: 'மூன்று முதல் பத்து வயது வரை; எண்கள், எழுத்துகள், முதல் சொற்கள், தமிழிலும் ஆங்கிலத்திலும்.',
        },
        {
          id: 'dance-twin',
          text: 'விதிகள் இல்லை, கற்க வேண்டிய நடன அசைவுகளும் இல்லை. விளையாட்டுகளில் ஆர்வமில்லை என்று சொல்பவருக்கு.',
        },
      ],
    },
    start: {
      title: 'முதல் சுற்றுக்கு மூன்று படிகள்',
      steps: [
        [
          'டிவியில் செயலியை நிறுவுங்கள்',
          'Android TV, அல்லது HDMI-இல் Android TV சாதனம் இணைத்த எந்த டிவியும்.',
        ],
        [
          'ஒரு ஃபோனிலும்',
          'Android 8 அல்லது புதியது. டிவியின் அருகில், மார்பளவு உயரத்தில், பக்கவாட்டில் நிறுத்துங்கள்.',
        ],
        [
          'ஸ்கேன் செய்து, பின்னால் நகர்ந்து, விளையாடுங்கள்',
          'டிவியில் உள்ள குறியீட்டை ஃபோன் படிக்கும். சுமார் 2.5 மீட்டர் தள்ளி நில்லுங்கள்.',
        ],
      ],
      go: 'பதிவிறக்கப் பக்கத்திற்கு',
    },
    room: {
      title: 'குதிப்பதற்கு முன்',
      rows: [
        ['தரை', 'டைல்ஸ் தரையில் காலுறை வழுக்கும்; வெறுங்காலுடன் அல்லது காலணியுடன் விளையாடுங்கள்'],
        ['வெளிச்சம்', 'விளையாடுபவரின் முன்னால் ஒரு விளக்கு; பின்னால் திரைச்சீலை மூடியபடி'],
        [
          'குழந்தைகள்',
          'அறையில் பெரியவர் ஒருவர் இருக்கட்டும். செல்லப்பிராணிகளும் சிறு குழந்தைகளும் கேமராவின் பார்வைக்கு வெளியே',
        ],
        [
          'இடைவேளை',
          'யாராவது களைப்பாக அல்லது மயக்கமாக உணர்ந்தால் நிறுத்துங்கள். காயமுள்ளவர்களும், உடற்பயிற்சி வேண்டாமென மருத்துவர் சொன்னவர்களும் பார்வையாளர்களாக இருக்கட்டும்',
        ],
      ],
    },
    private: {
      title: 'உங்கள் வரவேற்பறையின் படம் அனுப்பப்படுவதில்லை',
      text: 'ஃபோன் உடலின் புள்ளிகளைக் கண்டறிந்து, அவற்றை மட்டுமே உங்கள் Wi-Fi வழியாக டிவிக்கு அனுப்புகிறது.',
      go: 'கேமரா பயன்படுத்தப்படும் விதம்',
    },
    offers: {
      title: 'வீட்டில் பயன்படுத்த மூன்று வழிகள்',
      rows: [
        [
          'செயலியின் முன்னோட்டம்',
          'உங்கள் டிவிக்கும் ஃபோனுக்குமான Android செயலி; கட்டணம் இல்லை, நீங்களே நிறுவ வேண்டும். செயலிக் கடைகளில் இன்னும் இல்லை.',
        ],
        ['முழுத் தொகுப்பு', 'Android TV சாதனம், கேமரா, தாங்கி; அமைக்க உதவியுடன்.'],
        ['குடும்ப விழாவிற்கு நாள் வாடகை', 'பிறந்தநாளுக்கோ குடும்பச் சந்திப்பிற்கோ பெரிய திரையும் ஆபரேட்டரும்.'],
      ],
    },
    needs: {
      title: 'வீட்டுக்குள் விளையாட ஒரு குடும்பம் தேடுவது',
      list: [
        [
          'குழந்தைகளுக்கு ஓட வேண்டும்; வெளியே வெயில் அல்லது மழை',
          'மேசையை நகர்த்தினால் போதும்: ஓட்டம், கிரிக்கெட், நடனம் எல்லாம் வரவேற்பறைக்குள்ளேயே.',
        ],
        [
          'வயது வித்தியாசம் அதிகம்',
          'சிறியவர்களுக்கு எழுத்துகளும் எண்களும், உறவுக்காரப் பிள்ளைகளுக்குக் கிரிக்கெட், விரும்பும் தாத்தா பாட்டிக்கு ஒரு நடனம்.',
        ],
        [
          'விளையாட்டுகள் மீண்டும் மீண்டும் பணம் கேட்கின்றன',
          '{games} விளையாட்டுகளையும் இன்று இலவசமாக விளையாடலாம். விளம்பரங்கள் இல்லை, சந்தா இல்லை, உள்ளே வாங்க எதுவும் இல்லை.',
        ],
      ],
    },
    also: [
      {
        id: 'cricket',
        text: 'ஆறு பந்துகள் கொண்ட ஓர் ஓவர்; இலேசான பிளாஸ்டிக் மட்டையுடன் அல்லது வெறும் கைகளுடன்.',
      },
      {
        id: 'wall-volley',
        text: 'இரண்டு நிமிட வாலிபால்; பெயர் வரிசையில் அல்லது இரண்டு அணிகளாக.',
      },
      {
        id: 'paint-your-world',
        text: 'காற்றில் கைகளால் வரைந்து, ஓவியத்தைச் சேமிக்கலாம். புதியது; இதுவரை கணினிகளில் மட்டுமே சோதித்துள்ளோம்.',
      },
      {
        id: 'ring-rivals',
        text: 'குனிந்து, விலகி, ரோபோவுடன் குத்துச்சண்டை. புதியது; உண்மையான சாதனங்களில் கேமராவுடன் இன்னும் சோதிக்கவில்லை.',
      },
      {
        id: 'motion-warriors',
        text: 'கணினிக்கு எதிரான கார்ட்டூன் சண்டை; குழந்தைகளுக்கான நிலையும் உண்டு. Ring Rivals போலவே புதியது; இதையும் உண்மையான சாதனங்களில் இன்னும் சோதிக்கவில்லை.',
      },
    ],
    run: {
      title: 'ஒரு மாலை நேரம் இப்படி நகரும்',
      steps: [
        ['இடம் ஒதுக்குங்கள்', 'மேசையை நகர்த்தி, திரைச்சீலையை மூடி, ஃபோனைச் சார்ஜருடன் தாங்கியில் வையுங்கள்.'],
        [
          'தொடங்குங்கள்',
          'கேமராவின் பார்வையில் நின்று ஒரு கையை உயர்த்திப் பிடியுங்கள். விளையாட்டு மூன்று, இரண்டு, ஒன்று என எண்ணும்.',
        ],
        [
          'மாறி மாறி விளையாடுங்கள்',
          'விளையாடுபவர் பார்வையிலிருந்து விலகினால் சுற்று காத்திருக்கும். Skybound பார்ட்டி முறையிலும் Wall Volley-இலும் பெயர் வரிசையில் மாறி மாறி விளையாடலாம்.',
        ],
        [
          'புதிய பதிப்பு',
          'இணையம் இருக்கும்போது, புதிய பதிப்பு வந்தால் மெனுவில் “Update ready” என்று தோன்றும். உங்கள் புள்ளிகள் அப்படியே இருக்கும்.',
        ],
      ],
      limits: [
        'எல்லா விளையாட்டுகளிலும் ஒரு நேரத்தில் ஒருவர் மட்டுமே.',
        'மெனுக்கள் ஆங்கிலத்தில் உள்ளன. Brain Jump, Paint Your World, Motion Warriors ஆகியவை தமிழிலும் உண்டு; மற்ற விளையாட்டுகள் இன்னும் இல்லை.',
        'Skybound, Six Ball Challenge, Wall Volley ஆகியவற்றின் முந்தைய பதிப்புகளை உண்மையான டிவியிலும் ஃபோனிலும் விளையாடிப் பார்த்துள்ளோம். மற்றவற்றைக் கணினிகளில் மட்டுமே சோதித்துள்ளோம்.',
        'எல்லா டிவிகளையும் ஃபோன்களையும் நாங்கள் சோதிக்கவில்லை. ஒரு விழாவைத் திட்டமிடும் முன் உங்களுடையதைச் சோதித்துப் பாருங்கள்.',
      ],
    },
    related: [
      [
        '/demos/dance/',
        'உடல் அசைவுக் கண்காணிப்பை உலாவியிலேயே முயல',
        'உங்கள் கேமராவுடன்; எதையும் நிறுவ வேண்டாம்',
      ],
      ['/experiences/', 'எல்லா விளையாட்டுகளையும் ஒப்பிட', 'அசைவு, நேரம், இடம், மொழி'],
      ['/safety/', 'பாதுகாப்பு வழிகாட்டுதல்கள்', 'தரை, காலணி, விளக்குகள், குழந்தைகள்'],
      ['/business/', 'இதைக் கொண்டு வருவாய் ஈட்ட', 'வணிக மாதிரிகளும் அவற்றுக்குத் தேவையானவையும்'],
      ['/faq/#devices', 'சாதனங்கள் பற்றிய கேள்விகள்', 'டிவி, ஃபோன், iPhone, இடம்'],
    ],
    guides: [
      {
        to: '/guides/active-indoor-games-for-kids/',
        title: 'குழந்தைகளுக்கான வீட்டு விளையாட்டுகள்',
        line: 'வயது வாரியாகப் பத்து விளையாட்டுகள்; பெரும்பாலும் சாதனம் இல்லாமல்',
      },
      {
        to: '/guides/how-to-play-motion-games-on-tv/',
        title: 'உங்கள் டிவியில் அசைவு விளையாட்டுகள்',
        line: 'உங்கள் டிவிக்கு எந்த வழி பொருந்தும்',
      },
      {
        to: '/guides/motion-gaming-privacy-and-safety/',
        title: 'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        line: 'விளையாடும் முன் கேட்க வேண்டிய பத்துக் கேள்விகள்',
      },
    ],
    faq: {
      title: 'குடும்பங்கள் கேட்பவை',
      list: [
        {
          q: 'முழுமையான பதிப்பின் விலை என்ன?',
          a: 'விலை இன்னும் முடிவாகவில்லை; முடிவானதும் இந்தப் பக்கத்தில் தெரிவிப்போம். முன்னோட்டப் பதிப்பை இன்று இலவசமாக விளையாடலாம்.',
        },
        {
          q: 'எங்களிடம் iPhone மட்டுமே உள்ளது. முயன்று பார்க்கலாமா?',
          a: 'செயலியை நிறுவ முடியாது; அதற்கு Android தேவை. இந்த இணையதளத்தின் நேரடி டெமோக்களுக்கு ஓர் உலாவி போதும்; ஆனால் iPhone-இல் அவற்றை நாங்கள் இன்னும் முயன்று பார்க்கவில்லை.',
        },
        {
          q: 'ஏதாவது சேமிக்கப்படுகிறதா?',
          a: 'உங்கள் சாதனத்தில் மட்டுமே; எதுவும் எங்களுக்கு அனுப்பப்படுவதில்லை: அமைப்புகள், புள்ளிகள், முன்னேற்றம், நீங்கள் உள்ளிடும் பெயர்களும் அவற்றின் முடிவுகளும், நீங்கள் வரையும் ஓவியங்கள், சேமிக்கும் நடனக் காணொளிகள். சொந்தக் கேமரா உள்ள சாதனத்தில் Skybound பார்ட்டி முறை தன் புள்ளிப் பலகைக்காக ஒரு சிறு படமும் எடுக்கும். அது தொடக்கத்திலிருந்தே இயங்கும்; நீங்கள் அணைத்து வைக்கலாம்.',
          link: { to: '/camera-privacy/', text: 'எது, எவ்வளவு காலம் சேமிக்கப்படுகிறது' },
        },
        {
          q: 'என் ஃபோன் பழையது. அது ஒரு தடையா?',
          a: 'இருக்கலாம். மெதுவான ஃபோன் ஒரு விநாடியில் குறைவான அசைவுகளையே கணிக்கும்; வேகமான அசைவுகளைத் தவறவிடும். கூடுதல் வெளிச்சம் உதவும்; வீட்டிலுள்ள புதிய ஃபோனைப் பயன்படுத்துவதும் உதவும்.',
        },
        {
          q: 'இது விளையாட்டுக்கும் உடற்பயிற்சிக்கும் மாற்றா?',
          a: 'இல்லை. சிறிது நேரம் சோபாவை விட்டு எழ வைக்கிறது. உடற்தகுதி, எடை, ஆரோக்கியம் பற்றி நாங்கள் எந்த உறுதியும் தருவதில்லை.',
        },
      ],
    },
    form: {
      title: 'வீட்டிற்கான தொகுப்பு பற்றிக் கேளுங்கள்',
      lead: 'உங்களிடம் உள்ள டிவி, ஃபோன் பற்றி அல்லது குடும்ப விழாவின் தேதி பற்றிச் சொல்லுங்கள்.',
    },
  },
};
