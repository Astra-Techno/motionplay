import { released } from '../../catalogue';
import { whatItIs } from '../../seo/schema';
import type { FaqEntry } from '.';

const names = released.map((g) => g.name).join(', ');

/** Before an answer is changed, look into the app, the terms and the settings: no answer may be ahead of them. */
export const entries = [
  {
    id: 'what-is-it',
    topic: 'general',
    words: {
      en: {
        q: 'What is {brand}?',
        a: whatItIs.en,
        more: 'Today it is an Android app with {games} games for TV, phone and tablet, as a preview that is free to play.',
        link: { to: '/experiences/', text: 'See the games' },
      },
      ta: {
        q: '{brand} என்றால் என்ன?',
        a: whatItIs.ta,
        more: 'இன்று அது டிவி, ஃபோன், டேப்லெட்டிற்கான, {games} விளையாட்டுகள் கொண்ட ஓர் Android செயலி (ஆப்). முன்னோட்டப் பதிப்பாகக் கிடைக்கிறது; விளையாடக் கட்டணம் இல்லை.',
        link: { to: '/experiences/', text: 'விளையாட்டுகளைப் பார்க்க' },
      },
    },
  },
  {
    id: 'how-it-works',
    topic: 'general',
    words: {
      en: {
        q: 'How does it work?',
        a: 'An ordinary camera sees the player, and software on the same device finds 33 points of the body.',
        more: 'The game answers to what these points do: a step, a jump, a squat, a punch, a swing or a raised hand. The picture itself is discarded.',
        link: { to: '/technology/', text: 'From the camera to the game' },
      },
      ta: {
        q: 'இது எப்படி இயங்குகிறது?',
        a: 'ஒரு சாதாரணக் கேமரா விளையாடுபவரைப் பார்க்கிறது; அதே சாதனத்தில் உள்ள மென்பொருள் உடலின் 33 புள்ளிகளைக் கண்டறிகிறது.',
        more: 'அந்தப் புள்ளிகளின் அசைவுக்கு ஏற்ப விளையாட்டு இயங்குகிறது: நகர்தல், குதித்தல், குனிதல், குத்துதல், வீசுதல், கையை உயர்த்துதல். கேமராப் படம் உடனே நீக்கப்படுகிறது.',
        link: { to: '/technology/', text: 'கேமராவிலிருந்து விளையாட்டு வரை' },
      },
    },
  },
  {
    id: 'controller',
    topic: 'general',
    words: {
      en: {
        q: 'Do I need a controller?',
        a: 'No. You hold nothing and wear nothing, and most rounds start when you hold one hand up high.',
        more: 'The remote of the TV is only for the menus. In Six Ball Challenge you can hold a light plastic bat, but you do not need one.',
      },
      ta: {
        q: 'கன்ட்ரோலர் தேவையா?',
        a: 'தேவையில்லை. கையில் எதையும் பிடிக்கவோ அணியவோ வேண்டாம்; ஒரு கையை உயர்த்திப் பிடித்தால் பெரும்பாலான சுற்றுகள் தொடங்கிவிடும்.',
        more: 'டிவியின் ரிமோட் மெனுக்களுக்கு மட்டுமே. Six Ball Challenge-இல் இலேசான பிளாஸ்டிக் மட்டையைப் பிடிக்கலாம்; ஆனால் அது கட்டாயமில்லை.',
      },
    },
  },
  {
    id: 'free',
    topic: 'general',
    words: {
      en: {
        q: 'Is it free?',
        a: 'All {games} games are free to play today, without an account, a card or a subscription.',
        more: 'There are no adverts and nothing to buy in the app. A price for a finished version has not been set. Earning money with the app, and regular use in an institution, need an agreement with us.',
        link: { to: '/faq/#licensing', text: 'More about commercial use' },
      },
      ta: {
        q: 'இது இலவசமா?',
        a: '{games} விளையாட்டுகளையும் இன்று இலவசமாக விளையாடலாம்; கணக்கோ அட்டையோ சந்தாவோ தேவையில்லை.',
        more: 'செயலியில் விளம்பரங்கள் இல்லை; வாங்க எதுவும் இல்லை. முழுமையான பதிப்பின் விலை இன்னும் முடிவாகவில்லை. செயலியைக் கொண்டு பணம் ஈட்டவும், ஒரு நிறுவனத்தில் தொடர்ந்து பயன்படுத்தவும் எங்களுடன் ஒப்பந்தம் தேவை.',
        link: { to: '/faq/#licensing', text: 'வணிகப் பயன்பாடு பற்றி மேலும்' },
      },
    },
  },
  {
    id: 'offline',
    topic: 'general',
    words: {
      en: {
        q: 'Does it work without internet?',
        a: 'Yes, once the app is installed.',
        more: 'Phone and TV only have to be on the same Wi-Fi, and that Wi-Fi needs no internet. The download, newer versions and, on some devices, the recognition of spoken names do use it.',
      },
      ta: {
        q: 'இணையம் இல்லாமல் இயங்குமா?',
        a: 'இயங்கும்; செயலியை நிறுவிய பிறகு இணையம் தேவையில்லை.',
        more: 'ஃபோனும் டிவியும் ஒரே Wi-Fi-இல் இருந்தால் போதும்; அந்த Wi-Fi-க்கு இணைய இணைப்பு வேண்டியதில்லை. பதிவிறக்கம், புதிய பதிப்புகள், சில சாதனங்களில் பெயர்களைக் குரலால் அறிதல் ஆகியவற்றுக்கு மட்டும் இணையம் பயன்படும்.',
      },
    },
  },
  {
    id: 'download',
    topic: 'general',
    words: {
      en: {
        q: 'How do I download the app?',
        a: 'On a phone, open movenwow.com/download and press the button. On a TV, type movenwow.com/app into its browser, and the download starts.',
        more: 'It is an Android package (APK) from our own website and not in the Play Store. Android asks you to allow this source, then you press Install.',
        link: { to: '/download/', text: 'All the steps, and the button' },
      },
      ta: {
        q: 'செயலியை எப்படிப் பதிவிறக்குவது?',
        a: 'ஃபோனில் movenwow.com/download பக்கத்தைத் திறந்து பொத்தானை அழுத்துங்கள். டிவியில் அதன் உலாவியில் movenwow.com/app என்று தட்டச்சு செய்தால் பதிவிறக்கம் தொடங்கும்.',
        more: 'இது எங்கள் இணையதளத்திலிருந்து வரும் Android தொகுப்பு (APK); Play Store-இல் இல்லை. இந்த மூலத்தை அனுமதிக்கும்படி Android கேட்கும்; பிறகு Install என்பதை அழுத்துங்கள்.',
        link: { to: '/download/', text: 'எல்லாப் படிகளும் பதிவிறக்கப் பொத்தானும்' },
      },
    },
  },
  {
    id: 'tamil',
    topic: 'general',
    words: {
      en: {
        q: 'Does it support Tamil?',
        a: 'Partly. Brain Jump, Paint Your World and Motion Warriors can show Tamil on the screen, and most games speak Tamil where the device has a Tamil voice.',
        more: 'The menus of the app and the words of the other games are in English. This website is in both languages.',
      },
      ta: {
        q: 'தமிழில் விளையாட முடியுமா?',
        a: 'ஓரளவுக்கு. Brain Jump, Paint Your World, Motion Warriors ஆகியவற்றின் திரைகள் தமிழிலும் உண்டு. சாதனத்தில் தமிழ்க் குரல் இருந்தால் பெரும்பாலான விளையாட்டுகள் தமிழில் பேசும்.',
        more: 'செயலியின் மெனுக்களும் மற்ற விளையாட்டுகளின் சொற்களும் ஆங்கிலத்தில் உள்ளன. இந்த இணையதளம் இரு மொழிகளிலும் உள்ளது.',
      },
    },
  },
  {
    id: 'the-name',
    topic: 'general',
    words: {
      en: {
        q: 'How is the name written?',
        a: 'As one word: {brand}.',
        more: 'If you heard it somewhere and searched for “Move N Wow” or “Move and Wow”, you have come to the right place.',
      },
      ta: {
        q: 'பெயரை எப்படி எழுதுவது?',
        a: 'ஒரே சொல்லாக: {brand}.',
        more: 'பெயரைக் கேள்விப்பட்டு “Move N Wow” அல்லது “Move and Wow” என்று தேடியிருந்தால், சரியான இடத்திற்குத்தான் வந்திருக்கிறீர்கள்.',
      },
    },
  },

  {
    id: 'which-games',
    topic: 'games',
    words: {
      en: {
        q: 'Which games are there?',
        a: `{Games}: ${names}.`,
        more: 'They cover adventure, cricket, volleyball, boxing, fighting, learning, dance and painting. Dance Twin Studio, for dancing to your own music, is a part of Dance Twin.',
        link: { to: '/experiences/', text: 'Compare the games' },
      },
      ta: {
        q: 'என்னென்ன விளையாட்டுகள் உள்ளன?',
        a: `மொத்தம் {games}: ${names}.`,
        more: 'சாகசம், கிரிக்கெட், வாலிபால், குத்துச்சண்டை, சண்டை விளையாட்டு, கற்றல், நடனம், ஓவியம் என எல்லாம் உண்டு. உங்கள் சொந்த இசைக்கு ஆடும் Dance Twin Studio, Dance Twin விளையாட்டின் ஒரு பகுதி.',
        link: { to: '/experiences/', text: 'விளையாட்டுகளை ஒப்பிட' },
      },
    },
  },
  {
    id: 'two-players',
    topic: 'games',
    words: {
      en: {
        q: 'Can several people play together?',
        a: 'One person plays at a time, in every game.',
        more: 'You can take turns: Skybound’s party mode and Wall Volley know the players by name. In Wall Volley two teams can also play in turn, and their points are added up.',
      },
      ta: {
        q: 'பலர் சேர்ந்து விளையாட முடியுமா?',
        a: 'எல்லா விளையாட்டுகளிலும் ஒரு நேரத்தில் ஒருவர் மட்டுமே விளையாடலாம்.',
        more: 'மாறி மாறி விளையாடலாம்: Skybound பார்ட்டி முறையிலும் Wall Volley-இலும் பெயர் வரிசை உண்டு. Wall Volley-இல் இரண்டு அணிகளும் மாறி மாறி விளையாடலாம்; அவற்றின் புள்ளிகள் கூட்டப்படும்.',
      },
    },
  },
  {
    id: 'children',
    topic: 'games',
    words: {
      en: {
        q: 'Can children play?',
        a: 'Yes, on a cleared floor and with an adult watching.',
        more: 'Brain Jump has questions for three to five, five to seven and seven to ten years. For the other games we name no age. Most of them ask for quick steps, squats or jumps, so decide by the child.',
        link: { to: '/safety/', text: 'Playing safely' },
      },
      ta: {
        q: 'குழந்தைகள் விளையாடலாமா?',
        a: 'விளையாடலாம்; தரை காலியாகவும், பெரியவர் ஒருவர் உடனிருந்தும் இருக்க வேண்டும்.',
        more: 'Brain Jump-இல் மூன்று முதல் ஐந்து, ஐந்து முதல் ஏழு, ஏழு முதல் பத்து வயதினருக்கான கேள்விகள் உள்ளன. மற்ற விளையாட்டுகளுக்கு நாங்கள் வயது குறிப்பிடுவதில்லை. பெரும்பாலானவற்றில் வேகமாக நகர, குனிய, குதிக்க வேண்டும்; எனவே குழந்தையைப் பொறுத்து முடிவு செய்யுங்கள்.',
        link: { to: '/safety/', text: 'பாதுகாப்பாக விளையாட' },
      },
    },
  },
  {
    id: 'round-length',
    topic: 'games',
    words: {
      en: {
        q: 'How long does a round take?',
        a: 'In most games between forty seconds and three minutes.',
        more: 'Dance Twin takes about forty seconds, Six Ball Challenge about a minute and Wall Volley up to two. A match in Ring Rivals or Motion Warriors has up to three rounds. Paint Your World has no clock.',
      },
      ta: {
        q: 'ஒரு சுற்று எவ்வளவு நேரம்?',
        a: 'பெரும்பாலான விளையாட்டுகளில் நாற்பது விநாடி முதல் மூன்று நிமிடம் வரை.',
        more: 'Dance Twin சுமார் நாற்பது விநாடி, Six Ball Challenge சுமார் ஒரு நிமிடம், Wall Volley அதிகபட்சம் இரண்டு நிமிடம். Ring Rivals, Motion Warriors போட்டிகளில் அதிகபட்சம் மூன்று சுற்றுகள். Paint Your World-இல் நேரக் கணக்கே இல்லை.',
      },
    },
  },
  {
    id: 'seated',
    topic: 'games',
    words: {
      en: {
        q: 'Can I play sitting down?',
        a: 'Three games have a setting for it: Brain Jump, Paint Your World and Motion Warriors.',
        more: 'We have not tried it with a seated player yet, so please see for yourself how well the movements are read. The other games are made for standing.',
      },
      ta: {
        q: 'அமர்ந்தபடி விளையாட முடியுமா?',
        a: 'மூன்று விளையாட்டுகளில் அதற்கான அமைப்பு உண்டு: Brain Jump, Paint Your World, Motion Warriors.',
        more: 'அமர்ந்திருப்பவருடன் நாங்கள் இன்னும் சோதிக்கவில்லை; அசைவுகள் எவ்வளவு சரியாகக் கணிக்கப்படுகின்றன என்பதை நீங்களே முயன்று பாருங்கள். மற்ற விளையாட்டுகள் நின்று விளையாடுவதற்கானவை.',
      },
    },
  },
  {
    id: 'real-bat',
    topic: 'games',
    words: {
      en: {
        q: 'Can I swing a real bat in the cricket game?',
        a: 'A light bat of plastic or foam, yes. Never a wooden one near people or a TV.',
        more: 'The game sees the bat only with the Android app on both TV and phone, and it needs two metres of free space on every side. Empty hands work as well.',
        link: { to: '/experiences/cricket/', text: 'How Six Ball Challenge is played' },
      },
      ta: {
        q: 'கிரிக்கெட்டில் உண்மையான மட்டையைப் பயன்படுத்தலாமா?',
        a: 'இலேசான பிளாஸ்டிக் அல்லது ஃபோம் மட்டை என்றால் பயன்படுத்தலாம். மக்களுக்கோ டிவிக்கோ அருகில் மர மட்டை கூடவே கூடாது.',
        more: 'டிவி, ஃபோன் இரண்டிலும் Android செயலி இருந்தால் மட்டுமே விளையாட்டு மட்டையை அறியும். எல்லாப் பக்கமும் இரண்டு மீட்டர் காலியாக இருக்க வேண்டும். வெறும் கைகளாலும் விளையாடலாம்.',
        link: { to: '/experiences/cricket/', text: 'Six Ball Challenge விளையாடும் முறை' },
      },
    },
  },
  {
    id: 'fighting',
    topic: 'games',
    words: {
      en: {
        q: 'Is there violence in the fighting games?',
        a: 'There is no blood, and no injuries are shown.',
        more: 'In Ring Rivals you box against robots, and a beaten robot sits down. Motion Warriors has cartoon fighters and light effects. Neither has an official age rating, so look at them yourself before your children play.',
      },
      ta: {
        q: 'சண்டை விளையாட்டுகளில் வன்முறை உண்டா?',
        a: 'இரத்தமோ காயங்களோ காட்டப்படுவதில்லை.',
        more: 'Ring Rivals-இல் ரோபோக்களுடன் குத்துச்சண்டை; தோற்ற ரோபோ அமர்ந்துவிடும். Motion Warriors-இல் கார்ட்டூன் வீரர்களும் ஒளி விளைவுகளும். இரண்டுக்கும் அதிகாரப்பூர்வ வயது மதிப்பீடு இல்லை; குழந்தைகள் விளையாடும் முன் நீங்களே பாருங்கள்.',
      },
    },
  },

  {
    id: 'my-tv',
    topic: 'devices',
    words: {
      en: {
        q: 'Can I play on my TV?',
        a: 'Yes, if it is an Android TV, or any TV with an Android TV device on its HDMI socket.',
        more: 'The TV or the device needs Android 8 or newer and an ARM processor. The app does not run on other TV systems.',
        link: { to: '/download/', text: 'Put the app on the TV' },
      },
      ta: {
        q: 'என் டிவியில் விளையாட முடியுமா?',
        a: 'அது Android TV என்றால் முடியும்; அல்லது எந்த டிவியிலும் HDMI-இல் ஓர் Android TV சாதனத்தை இணைத்தால் முடியும்.',
        more: 'அந்த டிவியில் அல்லது சாதனத்தில் Android 8 அல்லது புதியதும், ARM செயலகமும் (processor) இருக்க வேண்டும். வேறு டிவி அமைப்புகளில் செயலி இயங்காது.',
        link: { to: '/download/', text: 'டிவியில் செயலியை நிறுவ' },
      },
    },
  },
  {
    id: 'phone-camera',
    topic: 'devices',
    words: {
      en: {
        q: 'Can my phone be the camera?',
        a: 'Yes, that is the usual way, with an Android phone.',
        more: 'Install the same app on TV and phone, scan the code on the TV and stand the phone beside it. The phone sends the points of your body over your own Wi-Fi, not the picture.',
      },
      ta: {
        q: 'என் ஃபோனைக் கேமராவாகப் பயன்படுத்தலாமா?',
        a: 'ஆம், அதுதான் வழக்கமான முறை; ஓர் Android ஃபோன் தேவை.',
        more: 'டிவியிலும் ஃபோனிலும் அதே செயலியை நிறுவி, டிவியில் உள்ள குறியீட்டை ஸ்கேன் செய்து, ஃபோனை டிவியின் அருகில் நிறுத்துங்கள். ஃபோன் உங்கள் Wi-Fi வழியாக உடலின் புள்ளிகளை மட்டுமே அனுப்பும்; படத்தை அல்ல.',
      },
    },
  },
  {
    id: 'supported',
    topic: 'devices',
    words: {
      en: {
        q: 'Which devices are supported?',
        a: 'Android TVs, Android TV boxes, Android phones and tablets, with Android 8 or newer and an ARM processor.',
        more: 'We have tried only a few of them ourselves, so please test yours. The app also looks for a USB camera on a TV box, but we have not tried that yet.',
      },
      ta: {
        q: 'எந்தெந்தச் சாதனங்களில் இயங்கும்?',
        a: 'Android 8 அல்லது புதியதும் ARM செயலகமும் கொண்ட Android TV, Android TV பெட்டி, Android ஃபோன், டேப்லெட்.',
        more: 'இவற்றில் சிலவற்றை மட்டுமே நாங்கள் சோதித்துள்ளோம்; எனவே உங்களுடையதைச் சோதித்துப் பாருங்கள். டிவி பெட்டியில் இணைத்த USB கேமராவையும் செயலி தேடும்; ஆனால் அதை இன்னும் முயன்று பார்க்கவில்லை.',
      },
    },
  },
  {
    id: 'iphone',
    topic: 'devices',
    words: {
      en: {
        q: 'Does it work with an iPhone or iPad?',
        a: 'No, there is no app for iPhone or iPad.',
        more: 'The live demonstrations on this website need only a browser, but we have not tried them on an iPhone.',
      },
      ta: {
        q: 'iPhone அல்லது iPad-இல் இயங்குமா?',
        a: 'இயங்காது; iPhone, iPad-க்கான செயலி இல்லை.',
        more: 'இந்த இணையதளத்தின் நேரடி டெமோக்களுக்கு ஓர் உலாவி போதும்; ஆனால் iPhone-இல் அவற்றை நாங்கள் முயன்று பார்க்கவில்லை.',
      },
    },
  },
  {
    id: 'without-tv',
    topic: 'devices',
    words: {
      en: {
        q: 'Can I play without a TV?',
        a: 'Yes. A phone or tablet can be camera and screen at the same time.',
        more: 'Stand it up with the front camera towards you. From two to three metres away a large screen is easier to follow, and some phones can be connected to a TV by cable.',
      },
      ta: {
        q: 'டிவி இல்லாமல் விளையாடலாமா?',
        a: 'விளையாடலாம். ஒரே ஃபோன் அல்லது டேப்லெட் கேமராவாகவும் திரையாகவும் இருக்க முடியும்.',
        more: 'முன் கேமரா உங்களைப் பார்க்கும்படி நிறுத்துங்கள். இரண்டு மூன்று மீட்டர் தொலைவிலிருந்து பெரிய திரையே பார்க்க எளிது; சில ஃபோன்களைக் கேபிள் மூலம் டிவியுடன் இணைக்கலாம்.',
      },
    },
  },
  {
    id: 'space',
    topic: 'devices',
    words: {
      en: {
        q: 'How much space do I need?',
        a: 'About 3 by 3 metres of free, dry, level floor, with the player about 2.5 metres from the camera.',
        more: 'Look up as well: raised arms and jumps need room below lamps and fans. With a bat in the cricket game, keep two metres clear on every side.',
        link: { to: '/safety/', text: 'The floor, with a drawing' },
      },
      ta: {
        q: 'எவ்வளவு இடம் தேவை?',
        a: 'காலியான, உலர்ந்த, சமமான சுமார் 3 x 3 மீட்டர் தரை; விளையாடுபவர் கேமராவிலிருந்து சுமார் 2.5 மீட்டர் தள்ளி.',
        more: 'மேலேயும் பாருங்கள்: உயர்த்திய கைகளுக்கும் குதிப்பதற்கும் விளக்கு, மின்விசிறிக்குக் கீழே இடம் வேண்டும். கிரிக்கெட்டில் மட்டையுடன் விளையாடினால் எல்லாப் பக்கமும் இரண்டு மீட்டர் காலியாக இருக்கட்டும்.',
        link: { to: '/safety/', text: 'விளையாடும் இடம், வரைபடத்துடன்' },
      },
    },
  },
  {
    id: 'in-the-browser',
    topic: 'devices',
    words: {
      en: {
        q: 'Can I play in the browser of my computer?',
        a: 'Not the whole games: those are in the Android app.',
        more: 'This website has short live demonstrations for the browser, for example a character that follows your movement.',
        link: { to: '/demos/dance/', text: 'Try body tracking in the browser' },
      },
      ta: {
        q: 'கணினியின் உலாவியில் விளையாடலாமா?',
        a: 'முழு விளையாட்டுகளை முடியாது; அவை Android செயலியில் உள்ளன.',
        more: 'உலாவியில் இயங்கும் சிறு நேரடி டெமோக்கள் இந்த இணையதளத்தில் உள்ளன; எடுத்துக்காட்டாக, உங்கள் அசைவைப் பின்பற்றும் ஒரு கதாபாத்திரம்.',
        link: { to: '/demos/dance/', text: 'உடல் அசைவுக் கண்காணிப்பை உலாவியில் முயல' },
      },
    },
  },
  {
    id: 'projector',
    topic: 'devices',
    words: {
      en: {
        q: 'Does it work with a projector or an LED wall?',
        a: 'It is designed for both, but we have not verified either yet.',
        more: 'Delay, light and the place of the camera have to be tried on site. What we have used on real devices ourselves is a TV with an Android phone as the camera.',
        link: { to: '/hardware/', text: 'The three configurations for venues' },
      },
      ta: {
        q: 'புரொஜெக்டர் அல்லது LED சுவருடன் இயங்குமா?',
        a: 'இரண்டுக்கும் ஏற்ப வடிவமைத்துள்ளோம்; ஆனால் இன்னும் உறுதி செய்யவில்லை.',
        more: 'தாமதம், வெளிச்சம், கேமராவின் இடம் ஆகியவற்றை அந்தந்த இடத்தில் சோதிக்க வேண்டும். உண்மையான சாதனங்களில் நாங்களே பயன்படுத்திப் பார்த்தது, Android ஃபோனைக் கேமராவாகக் கொண்ட டிவி.',
        link: { to: '/hardware/', text: 'பொது இடங்களுக்கான மூன்று அமைப்புகள்' },
      },
    },
  },

  {
    id: 'need-account',
    topic: 'account',
    words: {
      en: {
        q: 'Do I need an account?',
        a: 'No. Every game can be played without one, and signing in is not open yet.',
      },
      ta: {
        q: 'கணக்கு தேவையா?',
        a: 'தேவையில்லை. எல்லா விளையாட்டுகளையும் கணக்கு இல்லாமலே விளையாடலாம்; உள்நுழையும் வசதி இன்னும் திறக்கப்படவில்லை.',
      },
    },
  },
  {
    id: 'scores-kept',
    topic: 'account',
    words: {
      en: {
        q: 'Where are my scores kept?',
        a: 'Only on the device on which you play.',
        more: 'They do not go along to another device. If you remove the app, its scores, names, party photos and paintings are deleted with it. Clips and pictures that you saved to the gallery of the phone stay there.',
      },
      ta: {
        q: 'என் புள்ளிகள் எங்கே சேமிக்கப்படுகின்றன?',
        a: 'நீங்கள் விளையாடும் சாதனத்தில் மட்டுமே.',
        more: 'அவை வேறு சாதனத்திற்கு மாறாது. செயலியை நீக்கினால் அதிலுள்ள புள்ளிகள், பெயர்கள், பார்ட்டிப் படங்கள், ஓவியங்கள் எல்லாம் நீங்கிவிடும். ஃபோனின் கேலரியில் நீங்கள் சேமித்த காணொளிகளும் படங்களும் அங்கேயே இருக்கும்.',
      },
    },
  },

  {
    id: 'recording',
    topic: 'privacy',
    words: {
      en: {
        q: 'Does it record camera footage?',
        a: 'Not in ordinary play: the picture is read on the device and then discarded. The Android app sends no camera picture to anybody.',
        more: 'Two functions can keep pictures, on that device only. Skybound’s party mode takes small photos for its scoreboard unless you switch that off, and Dance Twin Studio records a clip when somebody starts it.',
        link: { to: '/camera-privacy/', text: 'How the camera is used' },
      },
      ta: {
        q: 'கேமராக் காட்சிகள் பதிவு செய்யப்படுகின்றனவா?',
        a: 'வழக்கமான விளையாட்டில் இல்லை: படம் சாதனத்திலேயே கணிக்கப்பட்டு, உடனே நீக்கப்படுகிறது. Android செயலி கேமராப் படத்தை யாருக்கும் அனுப்புவதில்லை.',
        more: 'இரண்டு வசதிகள் மட்டும் படங்களை வைத்திருக்கலாம்; அதுவும் அந்தச் சாதனத்திலேயே. Skybound பார்ட்டி முறை தன் புள்ளிப் பலகைக்குச் சிறு படங்களை எடுக்கும்; அதை அணைத்து வைக்கலாம். Dance Twin Studio, யாராவது தொடங்கினால் மட்டும் காணொளியைப் பதிவு செய்யும்.',
        link: { to: '/camera-privacy/', text: 'கேமரா பயன்படுத்தப்படும் விதம்' },
      },
    },
  },
  {
    id: 'face-recognition',
    topic: 'privacy',
    words: {
      en: {
        q: 'Does it recognise faces?',
        a: 'No. Nobody is recognised or identified.',
        more: 'The software looks for the position of head, arms, hips and legs. It compares no faces and does not guess age, gender or mood.',
      },
      ta: {
        q: 'முகங்களை அடையாளம் காணுமா?',
        a: 'இல்லை. யாரும் அடையாளம் காணப்படுவதில்லை.',
        more: 'தலை, கைகள், இடுப்பு, கால்கள் எங்கே உள்ளன என்பதை மட்டுமே மென்பொருள் பார்க்கிறது. முகங்களை ஒப்பிடுவதில்லை; வயது, பாலினம், மனநிலை ஆகியவற்றைக் கணிப்பதும் இல்லை.',
      },
    },
  },
  {
    id: 'what-is-kept',
    topic: 'privacy',
    words: {
      en: {
        q: 'What does the app keep?',
        a: 'Settings, scores and progress, and in some games names, photos, paintings or clips.',
        more: 'All of it stays on the device. A name in Wall Volley is kept with the figures of its body check for 30 days. Exhibition mode counts rounds for 14 days, without names.',
        link: { to: '/camera-privacy/#in-the-app', text: 'What is kept, game by game' },
      },
      ta: {
        q: 'செயலி எவற்றைச் சேமிக்கிறது?',
        a: 'அமைப்புகள், புள்ளிகள், முன்னேற்றம்; சில விளையாட்டுகளில் பெயர்கள், படங்கள், ஓவியங்கள் அல்லது காணொளிகள்.',
        more: 'எல்லாம் சாதனத்திலேயே இருக்கும். Wall Volley-இல் ஒரு பெயர், அதன் உடல் சரிபார்ப்பு அளவுகளுடன் 30 நாட்கள் வைக்கப்படும். கண்காட்சி முறை சுற்றுகளின் எண்ணிக்கையை 14 நாட்கள் வைத்திருக்கும்; பெயர்கள் இல்லை.',
        link: { to: '/camera-privacy/#in-the-app', text: 'ஒவ்வொரு விளையாட்டும் சேமிப்பவை' },
      },
    },
  },

  {
    id: 'for-schools',
    topic: 'schools',
    words: {
      en: {
        q: 'Can schools use it?',
        a: 'Yes, and trying it out is free.',
        more: 'Brain Jump has 217 questions in Tamil and English and keeps nothing about a child. Regular use needs a licence, and we make no claim about learning results.',
        link: { to: '/solutions/schools/', text: 'Movement-based learning at your school' },
      },
      ta: {
        q: 'பள்ளிகள் பயன்படுத்தலாமா?',
        a: 'பயன்படுத்தலாம்; முயன்று பார்க்கக் கட்டணம் இல்லை.',
        more: 'Brain Jump-இல் தமிழிலும் ஆங்கிலத்திலும் 217 கேள்விகள் உள்ளன; குழந்தையைப் பற்றி எதையும் அது சேமிப்பதில்லை. தொடர்ந்து பயன்படுத்த உரிமம் தேவை. கற்றல் முடிவுகள் பற்றி நாங்கள் எந்த உறுதியும் தருவதில்லை.',
        link: { to: '/solutions/schools/', text: 'உங்கள் பள்ளியில் அசைவு வழிக் கற்றல்' },
      },
    },
  },
  {
    id: 'own-questions',
    topic: 'schools',
    words: {
      en: {
        q: 'Can teachers write their own questions?',
        a: 'Yes, on this website: five questions become a round that opens in a browser.',
        more: 'The round is a link that you can keep. The Android app itself has the ready questions only.',
        link: { to: '/demos/class/', text: 'Write a round' },
      },
      ta: {
        q: 'ஆசிரியர்கள் சொந்தக் கேள்விகளை எழுதலாமா?',
        a: 'எழுதலாம், இந்த இணையதளத்தில்: ஐந்து கேள்விகள் உலாவியில் திறக்கும் ஒரு சுற்றாக மாறும்.',
        more: 'அந்தச் சுற்று ஓர் இணைப்பாகக் கிடைக்கும்; வைத்திருந்து மீண்டும் பயன்படுத்தலாம். Android செயலியில் ஆயத்தக் கேள்விகள் மட்டுமே உள்ளன.',
        link: { to: '/demos/class/', text: 'ஒரு சுற்றை எழுத' },
      },
    },
  },
  {
    id: 'smart-board',
    topic: 'schools',
    words: {
      en: {
        q: 'Does it work with our smart board?',
        a: 'We have not tried one yet. If an Android TV device can be connected to its HDMI socket, it is worth a test.',
        more: 'Nobody touches the board. The student stands about 2.5 metres from the camera and answers by moving.',
      },
      ta: {
        q: 'எங்கள் ஸ்மார்ட் போர்டில் இயங்குமா?',
        a: 'நாங்கள் இன்னும் முயன்று பார்க்கவில்லை. அதன் HDMI இணைப்பில் ஓர் Android TV சாதனத்தை இணைக்க முடிந்தால், சோதித்துப் பார்க்கலாம்.',
        more: 'பலகையை யாரும் தொட வேண்டியதில்லை. மாணவர் கேமராவிலிருந்து சுமார் 2.5 மீட்டர் தள்ளி நின்று அசைவால் பதிலளிப்பார்.',
      },
    },
  },

  {
    id: 'start-business',
    topic: 'business',
    words: {
      en: {
        q: 'Can I start a gaming business with it?',
        a: 'Yes, with a written agreement with us before you charge anybody.',
        more: 'The app is still a preview, one person plays at a time, and we promise no income. The calculator lets you try your own prices and costs first.',
        link: { to: '/business/', text: 'Compare the six business models' },
      },
      ta: {
        q: 'இதைக் கொண்டு கேமிங் தொழில் தொடங்கலாமா?',
        a: 'தொடங்கலாம்; ஆனால் யாரிடமும் கட்டணம் வாங்கும் முன் எங்களுடன் எழுத்து வடிவில் ஒப்பந்தம் தேவை.',
        more: 'செயலி இன்னும் முன்னோட்டப் பதிப்பே; ஒரு நேரத்தில் ஒருவரே விளையாடலாம்; வருமானத்திற்கு நாங்கள் உறுதி தருவதில்லை. உங்கள் விலையையும் செலவுகளையும் முதலில் கணிப்பானில் முயன்று பாருங்கள்.',
        link: { to: '/business/', text: 'ஆறு வணிக மாதிரிகளை ஒப்பிட' },
      },
    },
  },
  {
    id: 'for-my-event',
    topic: 'business',
    words: {
      en: {
        q: 'Can I have it at my wedding, birthday or company event?',
        a: 'Yes, on request. We propose a set with an operator for the day.',
        more: 'Tell us the date, the town and the number of guests. Distance, duration and the size of the screen decide the price, and each event is agreed in writing.',
        link: { to: '/solutions/events/', text: 'Motion games for your event' },
      },
      ta: {
        q: 'எங்கள் திருமணம், பிறந்தநாள் அல்லது நிறுவன விழாவிற்குக் கிடைக்குமா?',
        a: 'கேட்டால் கிடைக்கும். ஆபரேட்டருடன் ஒரு நாளுக்கான தொகுப்பை முன்மொழிகிறோம்.',
        more: 'தேதி, ஊர், விருந்தினர்களின் எண்ணிக்கை ஆகியவற்றைச் சொல்லுங்கள். தொலைவு, கால அளவு, திரையின் அளவு விலையைத் தீர்மானிக்கும்; ஒவ்வொரு நிகழ்ச்சியும் எழுத்து வடிவில் ஒப்புக்கொள்ளப்படும்.',
        link: { to: '/solutions/events/', text: 'உங்கள் நிகழ்ச்சிக்கான அசைவு விளையாட்டுகள்' },
      },
    },
  },
  {
    id: 'turns-an-hour',
    topic: 'business',
    words: {
      en: {
        q: 'How many people can play in an hour?',
        a: 'Plan for 20 to 30 short turns on one station, when the next player is always ready.',
        more: 'That is two to three minutes for each person, with the change of players. It is a planning figure and not a measurement.',
        link: { to: '/demos/planner/', text: 'Plan the games for your guests' },
      },
      ta: {
        q: 'ஒரு மணி நேரத்தில் எத்தனை பேர் விளையாடலாம்?',
        a: 'அடுத்தவர் எப்போதும் தயாராக இருந்தால், ஒரு நிலையத்தில் 20 முதல் 30 குறுகிய சுற்றுகள் என்று திட்டமிடலாம்.',
        more: 'அதாவது ஆள் மாறும் நேரத்தையும் சேர்த்து ஒருவருக்கு இரண்டு முதல் மூன்று நிமிடங்கள். இது திட்டமிடுவதற்கான எண்; அளவிடப்பட்டது அல்ல.',
        link: { to: '/demos/planner/', text: 'விருந்தினர்களுக்கான விளையாட்டுகளைத் திட்டமிட' },
      },
    },
  },
  {
    id: 'see-it-live',
    topic: 'business',
    words: {
      en: {
        q: 'Where can I see it in use?',
        a: 'There is no public station to visit yet.',
        more: 'You can ask us for a demonstration, or install the free app and try it at your own place. We are looking for our first operators now.',
        link: { to: '/contact/?kind=demo', text: 'Ask for a demonstration' },
      },
      ta: {
        q: 'இயங்குவதை எங்கே நேரில் பார்க்கலாம்?',
        a: 'பொதுமக்கள் வந்து பார்க்கக்கூடிய நிலையம் இன்னும் இல்லை.',
        more: 'எங்களிடம் டெமோ கேட்கலாம், அல்லது இலவசச் செயலியை நிறுவி உங்கள் இடத்திலேயே முயன்று பார்க்கலாம். நிலையங்களை முதலில் நடத்தப் போகிறவர்களை இப்போது தேடுகிறோம்.',
        link: { to: '/contact/?kind=demo', text: 'டெமோ கேளுங்கள்' },
      },
    },
  },

  {
    id: 'when-a-licence',
    topic: 'licensing',
    words: {
      en: {
        q: 'When do I need an agreement or a licence?',
        a: 'When you earn money with the app, use it at events for a customer, or use it regularly in an institution.',
        more: 'Playing at home, evaluating it in your institution and showing it without payment are free.',
        link: { to: '/terms/#preview-app', text: 'The terms for the preview app' },
      },
      ta: {
        q: 'எப்போது ஒப்பந்தமோ உரிமமோ தேவை?',
        a: 'செயலியைக் கொண்டு பணம் ஈட்டும்போதும், வாடிக்கையாளரின் நிகழ்ச்சிகளில் பயன்படுத்தும்போதும், ஒரு நிறுவனத்தில் தொடர்ந்து பயன்படுத்தும்போதும்.',
        more: 'வீட்டில் விளையாடுவதும், உங்கள் நிறுவனத்தில் மதிப்பிட்டுப் பார்ப்பதும், கட்டணம் இல்லாமல் காட்டுவதும் இலவசம்.',
        link: { to: '/terms/#preview-app', text: 'முன்னோட்டச் செயலிக்கான விதிமுறைகள்' },
      },
    },
  },
  {
    id: 'licence-price',
    topic: 'licensing',
    words: {
      en: {
        q: 'What does a commercial licence cost?',
        a: 'There is no fixed price yet. We agree it case by case.',
        more: 'Tell us the place, the number of stations and what you have in mind, and we answer with a proposal.',
        link: { to: '/contact/?kind=quote', text: 'Ask for a quotation' },
      },
      ta: {
        q: 'வணிக உரிமத்தின் விலை என்ன?',
        a: 'நிலையான விலை இன்னும் இல்லை; ஒவ்வொன்றும் தனியாகப் பேசி முடிவாகும்.',
        more: 'இடம், நிலையங்களின் எண்ணிக்கை, உங்கள் திட்டம் ஆகியவற்றைச் சொல்லுங்கள்; ஒரு முன்மொழிவுடன் பதிலளிக்கிறோம்.',
        link: { to: '/contact/?kind=quote', text: 'விலைப்புள்ளி கேளுங்கள்' },
      },
    },
  },
  {
    id: 'our-logo',
    topic: 'licensing',
    words: {
      en: {
        q: 'Can it show our name and logo?',
        a: 'Yes. Exhibition mode shows the name of your event and one logo.',
        more: 'More than that, such as a stadium in the colours of a brand, is developed on request. Passing the app on under another name needs our written agreement.',
        link: { to: '/technology/#exhibition', text: 'How exhibition mode works' },
      },
      ta: {
        q: 'எங்கள் பெயரையும் சின்னத்தையும் காட்ட முடியுமா?',
        a: 'முடியும். கண்காட்சி முறை உங்கள் நிகழ்ச்சியின் பெயரையும் ஒரு சின்னத்தையும் காட்டும்.',
        more: 'அதற்கு மேல், ஒரு பிராண்டின் வண்ணங்களில் அரங்கம் போன்றவை, கேட்டால் உருவாக்கப்படும். செயலியை வேறு பெயரில் வழங்க எங்கள் எழுத்துப்பூர்வ சம்மதம் தேவை.',
        link: { to: '/technology/#exhibition', text: 'கண்காட்சி முறை இயங்கும் விதம்' },
      },
    },
  },

  {
    id: 'not-seen',
    topic: 'help',
    words: {
      en: {
        q: 'The game does not notice my movements.',
        a: 'Step back until your whole body is in the picture, and bring some light from the front.',
        more: 'Close the curtain behind you and ask others to leave the picture. The screen of the phone says whether it sees a player.',
      },
      ta: {
        q: 'விளையாட்டு என் அசைவுகளைக் கவனிக்கவில்லை.',
        a: 'உங்கள் முழு உடலும் படத்தில் தெரியும் வரை பின்னால் நகருங்கள்; முன்பக்கமிருந்து வெளிச்சம் வரட்டும்.',
        more: 'உங்களுக்குப் பின்னால் உள்ள திரைச்சீலையை மூடி, மற்றவர்களை விலகச் சொல்லுங்கள். ஃபோன் யாரையாவது பார்க்கிறதா என்பது அதன் திரையிலேயே தெரியும்.',
      },
    },
  },
  {
    id: 'phone-not-found',
    topic: 'help',
    words: {
      en: {
        q: 'The phone does not find the TV.',
        a: 'Check that both are on the same Wi-Fi, and not on a guest network.',
        more: 'Some hotel and office networks keep devices apart, and a small router of your own solves that. Then scan the code on the TV again, or tap “Use as TV camera” in the app on the phone.',
      },
      ta: {
        q: 'ஃபோன் டிவியைக் கண்டுபிடிக்கவில்லை.',
        a: 'இரண்டும் ஒரே Wi-Fi-இல் உள்ளனவா, அது விருந்தினர் (guest) நெட்வொர்க் அல்லவா என்று பாருங்கள்.',
        more: 'சில ஹோட்டல், அலுவலக நெட்வொர்க்குகள் சாதனங்களை ஒன்றோடொன்று இணைய விடுவதில்லை; சொந்தமாக ஒரு சிறிய ரூட்டர் இருந்தால் போதும். பிறகு டிவியில் உள்ள குறியீட்டை மீண்டும் ஸ்கேன் செய்யுங்கள், அல்லது ஃபோனில் உள்ள செயலியில் “Use as TV camera” என்பதைத் தட்டுங்கள்.',
      },
    },
  },
  {
    id: 'late-moves',
    topic: 'help',
    words: {
      en: {
        q: 'My movements arrive late.',
        a: 'Switch the TV to its game mode and give the camera more light.',
        more: 'A slow phone reads fewer movements in a second, so try the newest phone in the house. A phone that has become hot follows at a slower rate as well: let it cool.',
      },
      ta: {
        q: 'என் அசைவுகள் தாமதமாகத் தெரிகின்றன.',
        a: 'டிவியை அதன் கேம் மோடுக்கு (game mode) மாற்றி, கேமராவுக்குக் கூடுதல் வெளிச்சம் கொடுங்கள்.',
        more: 'மெதுவான ஃபோன் ஒரு விநாடியில் குறைவான அசைவுகளையே கணிக்கும்; வீட்டிலுள்ள புதிய ஃபோனை முயன்று பாருங்கள். அதிகம் சூடான ஃபோனும் வேகம் குறையும்; அதை ஆற விடுங்கள்.',
      },
    },
  },
  {
    id: 'wrong-person',
    topic: 'help',
    words: {
      en: {
        q: 'The game follows somebody else.',
        a: 'Only the player should be in the picture. Ask the others to stand beside or behind the phone.',
        more: 'The software tries to stay with the person who began, but somebody close by, or walking past behind the player, can confuse it.',
      },
      ta: {
        q: 'விளையாட்டு வேறொருவரைப் பின்தொடர்கிறது.',
        a: 'விளையாடுபவர் மட்டுமே படத்தில் இருக்க வேண்டும். மற்றவர்களை ஃபோனின் பக்கத்திலோ பின்னாலோ நிற்கச் சொல்லுங்கள்.',
        more: 'தொடங்கியவருடனேயே இருக்க மென்பொருள் முயலும்; ஆனால் மிக அருகில் நிற்பவரோ பின்னால் நடந்து செல்பவரோ அதைக் குழப்பலாம்.',
      },
    },
  },
  {
    id: 'install-blocked',
    topic: 'help',
    words: {
      en: {
        q: 'Android does not let me install the app.',
        a: 'Allow your browser or file downloader to install unknown apps, then open the file again.',
        more: 'The switch is in the settings of the device, among the apps or under security. You can switch it off again afterwards. If an older test version is in the way, remove that first; its scores go with it.',
        link: { to: '/download/', text: 'The steps for TV and phone' },
      },
      ta: {
        q: 'செயலியை நிறுவ Android அனுமதிக்கவில்லை.',
        a: 'தெரியாத செயலிகளை நிறுவ உங்கள் உலாவிக்கோ கோப்புப் பதிவிறக்கிக்கோ அனுமதி தந்து, கோப்பை மீண்டும் திறவுங்கள்.',
        more: 'அந்த அமைப்பு சாதனத்தின் அமைப்புகளில், செயலிகள் அல்லது பாதுகாப்புப் பகுதியில் இருக்கும்; பிறகு மீண்டும் அணைத்துவிடலாம். பழைய சோதனைப் பதிப்பு தடையாக இருந்தால் முதலில் அதை நீக்குங்கள்; அதன் புள்ளிகளும் நீங்கிவிடும்.',
        link: { to: '/download/', text: 'டிவிக்கும் ஃபோனுக்குமான படிகள்' },
      },
    },
  },
  {
    id: 'newer-version',
    topic: 'help',
    words: {
      en: {
        q: 'How do I get a newer version?',
        a: 'With internet, the menu of the app shows “Update ready” when there is one.',
        more: 'You can also look under Settings, App. Android asks before it installs, and your scores stay.',
      },
      ta: {
        q: 'புதிய பதிப்பை எப்படிப் பெறுவது?',
        a: 'இணையம் இருக்கும்போது, புதிய பதிப்பு வந்திருந்தால் செயலியின் மெனுவில் “Update ready” என்று தோன்றும்.',
        more: 'Settings, App பகுதியிலும் பார்க்கலாம். நிறுவும் முன் Android அனுமதி கேட்கும்; உங்கள் புள்ளிகள் அப்படியே இருக்கும்.',
      },
    },
  },
] as const satisfies readonly FaqEntry[];
