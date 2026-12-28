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
    faq: {
      title: 'What families ask',
      list: [
        {
          q: 'What will the finished version cost?',
          a: 'A price has not been set, and this page will say so when it is.',
        },
        {
          q: 'We only have iPhones. Can we try it?',
          a: 'The app needs Android. The live demonstrations on this website run in the browser of an iPhone.',
        },
        {
          q: 'Is anything kept?',
          a: 'Two things, on your own device: a dance clip that you save, and small photos for the scoreboard of Skybound’s party mode where the device has its own camera. The photos can be switched off.',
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
    faq: {
      title: 'குடும்பங்கள் கேட்பவை',
      list: [
        {
          q: 'முழுமையான பதிப்பின் விலை என்ன?',
          a: 'விலை இன்னும் முடிவாகவில்லை; முடிவானதும் இந்தப் பக்கத்தில் தெரிவிப்போம்.',
        },
        {
          q: 'எங்களிடம் iPhone மட்டுமே உள்ளது. முயன்று பார்க்கலாமா?',
          a: 'செயலிக்கு Android தேவை. இந்த இணையதளத்தின் நேரடி டெமோக்கள் iPhone-இன் உலாவியில் இயங்கும்.',
        },
        {
          q: 'ஏதாவது சேமிக்கப்படுகிறதா?',
          a: 'இரண்டு மட்டும், உங்கள் சாதனத்திலேயே: நீங்கள் சேமிக்கும் நடனக் காணொளி; சொந்தக் கேமரா உள்ள சாதனத்தில் Skybound பார்ட்டி முறையின் புள்ளிப் பலகைக்கான சிறு படங்கள். படங்களை அணைத்து வைக்கலாம்.',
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
