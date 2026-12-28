import type { Local } from '../i18n';

type Row = readonly [string, string];
interface DownloadText {
  readonly hero: { title: string; lead: string; alt: string };
  readonly get: {
    button: string;
    preview: string;
    version: string;
    file: string;
    from: string;
    /** The size changes with each build, so only the kind of file is named. */
    kind: string;
    ask: string;
    askText: string;
  };
  readonly status: { title: string; text: readonly string[] };
  readonly needs: { title: string; rows: readonly Row[] };
  readonly install: {
    title: string;
    lead: string;
    phone: { title: string; steps: readonly string[] };
    tv: { title: string; steps: readonly string[] };
    note: string;
  };
  readonly camera: {
    title: string;
    steps: readonly string[];
    signsTitle: string;
    /** Name on the phone's screen, what it means; in the order of the colours in the page. */
    signs: readonly Row[];
    without: string;
  };
  readonly open: { title: string; lead: string; list: readonly string[] };
  readonly help: { title: string; list: readonly { q: string; a: string }[] };
  readonly safety: { title: string; text: string; go: string; privacy: string; terms: string };
  readonly end: { title: string; lead: string };
}

export const download: Local<DownloadText> = {
  en: {
    hero: {
      title: 'The Android app for TV and phone',
      lead: 'One app holds all six experiences. On the TV it shows the game, on the phone it becomes the camera. Once installed, it plays without internet.',
      alt: 'A television on a stand with a phone as the camera beneath it',
    },
    get: {
      button: 'Download the app',
      preview: 'Preview build for evaluation',
      version: 'Version',
      file: 'File',
      from: 'Downloaded from',
      kind: 'Android package (APK)',
      ask: 'Request the app',
      askText:
        'The app is available on request. Tell us which devices you want to use, and we send you the way to get it.',
    },
    status: {
      title: 'This is a preview, not a certified product.',
      text: [
        'The build is meant for people who want to evaluate {brand}. It is not a production release, it does not come from the Play Store, and no authority or store has certified it.',
        'Android therefore asks before it installs the app, and may warn you about an unknown source. Install it only from the button on this page, on a device that is your own or that you are allowed to change.',
        'Trying it is free. Taking money from players with it needs our written agreement first.',
      ],
    },
    needs: {
      title: 'What you need',
      rows: [
        ['TV', 'A TV with Android TV, or an Android TV device on any TV with HDMI'],
        ['Phone', 'An Android phone with a camera, on a stand at chest height'],
        [
          'Android version',
          'Android 8 or newer with an ARM processor, on both devices. Most phones and TVs of recent years have one',
        ],
        [
          'Network',
          'TV and phone in the same Wi-Fi network, not a guest network. Internet only for the download',
        ],
        ['Space', 'About 3 x 3 m of free floor, with light from the front'],
        [
          'iPhone and iPad',
          'The app cannot be installed on them. The live demonstrations on this website run in their browser',
        ],
      ],
    },
    install: {
      title: 'Install the same app on both devices',
      lead: 'It takes a few minutes for each device. The menus of phones and TVs differ a little in their wording.',
      phone: {
        title: 'On the phone',
        steps: [
          'Open this page in the browser of the phone and press the download button.',
          'Open the finished download from the notification or from the Files app.',
          'If Android asks whether this source may install apps, open the setting it offers, allow it for the browser and go back.',
          'Press Install, then Open. Allow the camera when the app asks.',
          'Afterwards you can switch the permission for the browser off again.',
        ],
      },
      tv: {
        title: 'On the TV',
        steps: [
          'Open this page on the TV. If the TV has no browser, install a browser or a file downloader from the TV’s own app store first.',
          'Go to the download button with the remote and press OK.',
          'When Android asks, allow this browser or downloader to install unknown apps. The switch is in the TV’s settings, among the apps or under security.',
          'Choose Install, then Open. The app also appears among the apps of the TV.',
        ],
      },
      note: 'If the TV will not download the file, copy it to a USB stick on a computer and open it on the TV with a file manager.',
    },
    camera: {
      title: 'Connect the phone as the camera',
      steps: [
        'Put the TV and the phone into the same Wi-Fi network.',
        'Open the app on the TV, choose an experience and press Play. The TV has no camera, so it shows a QR code.',
        'Scan the code with the camera of the phone. A small page opens. Tap “Open {brand}”.',
        'Stand the phone sideways near the TV, with the front camera facing the player, 2 to 3 metres away.',
        'Step into the picture and raise a hand. Leave the screen of the phone on while you play.',
      ],
      signsTitle: 'What the phone tells you',
      signs: [
        ['STARTING', 'The camera is opening. Wait a moment.'],
        ['CAMERA ON, 1 player seen', 'Everything works. You can play.'],
        [
          'CAMERA ON, Nobody in view',
          'The camera works but sees nobody. Turn the phone or step into the picture.',
        ],
        [
          'CAMERA OFF',
          'The camera is not allowed or does not answer. Tap the button beside the message.',
        ],
      ],
      without:
        'Without the code: open the app on the phone and tap “Use as TV camera”. It looks for the TV in the same network. You can also type in the address that the TV shows.',
    },
    open: {
      title: 'What is not finished',
      lead: 'So that you can judge the preview fairly.',
      list: [
        'One person plays at a time.',
        'Speed depends on the device. A slow phone or a dark room makes quick movements harder to read.',
        'We have not tried many combinations of TV and phone yet. A TV with a phone as its camera is the only configuration tried so far.',
        'The spoken guide uses the voice of the device. Many TVs have no Tamil voice, and Tamil lines are then only shown.',
        'The Tamil texts and the learning questions have not yet been reviewed by a teacher.',
        'There are no accounts, licences or remote management. Scores stay on the device they were made on.',
      ],
    },
    help: {
      title: 'If something does not work',
      list: [
        {
          q: 'The phone does not find the TV.',
          a: 'Check that both show the same Wi-Fi name. Guest networks and some hotel or office networks keep devices apart; a small router of your own solves that. Then scan the code on the TV again.',
        },
        {
          q: 'The menu stays empty.',
          a: 'Open the Play Store on that device and update “Android System WebView” and Chrome. The app uses them to draw its screens.',
        },
        {
          q: 'Android refuses to install the app.',
          a: 'Look at the Android version in the settings: it has to be 8 or newer. If an older preview is on the device, remove it and try again. Its scores are lost.',
        },
        {
          q: 'The game does not notice my movements.',
          a: 'Step back until the phone shows your whole body. Bring light in front of you, close the curtain behind you, and ask others to leave the picture.',
        },
        {
          q: 'How do I get a newer version?',
          a: 'With internet, the menu of the app shows “Update ready” when there is one. Under Settings, App you can look for it yourself. Android asks once more before it installs.',
        },
        {
          q: 'How do I remove the app?',
          a: 'As every other app, in the settings of the device. Settings, scores, names and party photos disappear with it. Clips that you saved in the gallery stay there.',
        },
      ],
    },
    safety: {
      title: 'Before the first jump',
      text: 'Clear the floor, look up for lamps and fans, and let one person play at a time. Children play only while an adult watches.',
      go: 'Read the safety guidelines',
      privacy: 'How the camera is used',
      terms: 'Terms of use for the preview',
    },
    end: {
      title: 'Need help with the installation?',
      lead: 'Write to us with the names of your TV and phone and what you see on the screen.',
    },
  },
  ta: {
    hero: {
      title: 'டிவிக்கும் ஃபோனுக்குமான Android செயலி',
      lead: 'ஆறு அனுபவங்களும் ஒரே செயலியில். டிவியில் அது விளையாட்டைக் காட்டுகிறது; ஃபோனில் அதுவே கேமராவாகிறது. நிறுவிய பின் இணையம் இல்லாமல் இயங்கும்.',
      alt: 'தாங்கியில் ஒரு டிவியும், அதன் கீழ் கேமராவாக ஒரு ஃபோனும்',
    },
    get: {
      button: 'செயலியைப் பதிவிறக்க',
      preview: 'மதிப்பிட்டுப் பார்ப்பதற்கான முன்னோட்டப் பதிப்பு',
      version: 'பதிப்பு',
      file: 'கோப்பு',
      from: 'பதிவிறக்கும் தளம்',
      kind: 'Android தொகுப்பு (APK)',
      ask: 'செயலியைக் கேட்டுப் பெற',
      askText:
        'செயலி கேட்பவர்களுக்கு வழங்கப்படுகிறது. எந்தச் சாதனங்களில் பயன்படுத்தப் போகிறீர்கள் என்று சொல்லுங்கள்; அதைப் பெறும் வழியை அனுப்புகிறோம்.',
    },
    status: {
      title: 'இது ஒரு முன்னோட்டம்; சான்றளிக்கப்பட்ட தயாரிப்பு அல்ல.',
      text: [
        '{brand}-ஐ மதிப்பிட்டுப் பார்க்க விரும்புபவர்களுக்கான பதிப்பு இது. இது இறுதி வெளியீடு அல்ல; Play Store-இலிருந்து வருவதல்ல; எந்த அரசு அமைப்பும் செயலிக் கடையும் இதற்குச் சான்றளிக்கவில்லை.',
        'எனவே Android இதை நிறுவும் முன் உங்களிடம் கேட்கும்; அறியாத இடத்திலிருந்து வருவதாக எச்சரிக்கலாம். இந்தப் பக்கத்தில் உள்ள பொத்தானிலிருந்து மட்டுமே நிறுவுங்கள்; உங்களுக்குச் சொந்தமான அல்லது மாற்ற அனுமதி உள்ள சாதனத்தில் மட்டும்.',
        'பயன்படுத்திப் பார்ப்பது இலவசம். இதைக் கொண்டு விளையாடுபவர்களிடம் பணம் வசூலிக்க, எங்கள் எழுத்துப்பூர்வ சம்மதம் முதலில் தேவை.',
      ],
    },
    needs: {
      title: 'உங்களுக்குத் தேவையானவை',
      rows: [
        ['டிவி', 'Android TV உள்ள டிவி, அல்லது HDMI உள்ள எந்த டிவியிலும் ஓர் Android TV சாதனம்'],
        ['ஃபோன்', 'கேமரா உள்ள Android ஃபோன், மார்பளவு உயரத்தில் ஒரு தாங்கியில்'],
        [
          'Android பதிப்பு',
          'இரு சாதனங்களிலும் ARM செயலியுடன் Android 8 அல்லது அதற்குப் பிந்தையது. அண்மைக் கால ஃபோன்களிலும் டிவிகளிலும் பெரும்பாலும் இது இருக்கும்',
        ],
        [
          'நெட்வொர்க்',
          'டிவியும் ஃபோனும் ஒரே Wi-Fi நெட்வொர்க்கில்; விருந்தினர் நெட்வொர்க்கில் அல்ல. இணையம் பதிவிறக்கத்திற்கு மட்டுமே',
        ],
        ['இடம்', 'சுமார் 3 x 3 மீ காலியான தளம், முன்பக்கமிருந்து வெளிச்சம்'],
        [
          'iPhone, iPad',
          'இவற்றில் செயலியை நிறுவ முடியாது. இந்த இணையதளத்தின் நேரடி டெமோக்கள் இவற்றின் உலாவியில் இயங்கும்',
        ],
      ],
    },
    install: {
      title: 'இரு சாதனங்களிலும் அதே செயலியை நிறுவுங்கள்',
      lead: 'ஒவ்வொரு சாதனத்திற்கும் சில நிமிடங்கள் ஆகும். ஃபோனுக்கு ஃபோன், டிவிக்கு டிவி மெனுவின் சொற்கள் சற்று மாறலாம்.',
      phone: {
        title: 'ஃபோனில்',
        steps: [
          'ஃபோனின் உலாவியில் இந்தப் பக்கத்தைத் திறந்து பதிவிறக்கப் பொத்தானை அழுத்துங்கள்.',
          'பதிவிறக்கம் முடிந்ததும், அறிவிப்பிலிருந்தோ Files செயலியிலிருந்தோ கோப்பைத் திறக்கவும்.',
          'இந்த இடத்திலிருந்து செயலிகளை நிறுவலாமா என்று Android கேட்டால், அது காட்டும் அமைப்பைத் திறந்து, உலாவிக்கு அனுமதி தந்து, திரும்பி வாருங்கள்.',
          'Install, பின்னர் Open அழுத்துங்கள். செயலி கேட்கும்போது கேமராவிற்கு அனுமதி தாருங்கள்.',
          'அதன் பின் உலாவிக்குத் தந்த அனுமதியை மீண்டும் நிறுத்திவிடலாம்.',
        ],
      },
      tv: {
        title: 'டிவியில்',
        steps: [
          'டிவியில் இந்தப் பக்கத்தைத் திறக்கவும். டிவியில் உலாவி இல்லை என்றால், முதலில் டிவியின் செயலிக் கடையிலிருந்து ஓர் உலாவியையோ கோப்புப் பதிவிறக்கியையோ நிறுவுங்கள்.',
          'ரிமோட் மூலம் பதிவிறக்கப் பொத்தானுக்குச் சென்று OK அழுத்துங்கள்.',
          'Android கேட்கும்போது, அந்த உலாவிக்கு அல்லது பதிவிறக்கிக்கு, அறியாத செயலிகளை நிறுவ அனுமதி தாருங்கள். டிவி அமைப்புகளில் செயலிகள் அல்லது பாதுகாப்பு என்ற பகுதியில் இது உள்ளது.',
          'Install, பின்னர் Open தேர்ந்தெடுங்கள். டிவியின் செயலிகளிலும் இது தோன்றும்.',
        ],
      },
      note: 'டிவியில் கோப்பைப் பதிவிறக்க முடியவில்லை என்றால், கணினியிலிருந்து ஒரு USB ஸ்டிக்கில் நகலெடுத்து, டிவியில் கோப்பு நிர்வாகி மூலம் திறக்கவும்.',
    },
    camera: {
      title: 'ஃபோனைக் கேமராவாக இணைத்தல்',
      steps: [
        'டிவியையும் ஃபோனையும் ஒரே Wi-Fi நெட்வொர்க்கில் இணைக்கவும்.',
        'டிவியில் செயலியைத் திறந்து, ஓர் அனுபவத்தைத் தேர்ந்தெடுத்து, Play அழுத்துங்கள். டிவியில் கேமரா இல்லாததால் QR குறியீடு தோன்றும்.',
        'ஃபோனின் கேமராவால் குறியீட்டை ஸ்கேன் செய்யுங்கள். ஒரு சிறிய பக்கம் திறக்கும். “Open {brand}” என்பதைத் தொடுங்கள்.',
        'முன்பக்கக் கேமரா விளையாடுபவரைப் பார்க்கும்படி, ஃபோனை டிவியின் அருகில் கிடைமட்டமாக வையுங்கள்; தொலைவு 2 முதல் 3 மீட்டர்.',
        'படத்திற்குள் வந்து நின்று கையை உயர்த்துங்கள். விளையாடும்போது ஃபோனின் திரை அணையாமல் இருக்கட்டும்.',
      ],
      signsTitle: 'ஃபோன் திரை சொல்வது',
      signs: [
        ['STARTING', 'கேமரா தொடங்குகிறது. சற்றுக் காத்திருங்கள்.'],
        ['CAMERA ON, 1 player seen', 'எல்லாம் சரியாக இயங்குகிறது. விளையாடலாம்.'],
        [
          'CAMERA ON, Nobody in view',
          'கேமரா இயங்குகிறது; ஆனால் யாரும் தெரியவில்லை. ஃபோனைத் திருப்புங்கள் அல்லது படத்திற்குள் வாருங்கள்.',
        ],
        [
          'CAMERA OFF',
          'கேமராவிற்கு அனுமதி இல்லை அல்லது அது பதிலளிக்கவில்லை. செய்தியின் அருகில் உள்ள பொத்தானைத் தொடுங்கள்.',
        ],
      ],
      without:
        'குறியீடு இல்லாமல்: ஃபோனில் செயலியைத் திறந்து “Use as TV camera” என்பதைத் தொடுங்கள். அதே நெட்வொர்க்கில் உள்ள டிவியை அது தேடும். டிவி காட்டும் முகவரியை நீங்களே தட்டச்சு செய்யவும் முடியும்.',
    },
    open: {
      title: 'இன்னும் முடியாதவை',
      lead: 'முன்னோட்டத்தை நீங்கள் சரியாக மதிப்பிட உதவும் விவரங்கள்.',
      list: [
        'ஒரு நேரத்தில் ஒருவர் மட்டுமே விளையாடலாம்.',
        'வேகம் சாதனத்தைப் பொறுத்தது. மெதுவான ஃபோனோ இருண்ட அறையோ இருந்தால், வேகமான அசைவுகளைக் கணிப்பது கடினமாகும்.',
        'பல வகை டிவி, ஃபோன் இணைப்புகளை நாங்கள் இன்னும் முயன்று பார்க்கவில்லை. ஃபோனைக் கேமராவாகக் கொண்ட டிவி அமைப்பை மட்டுமே இதுவரை பயன்படுத்திப் பார்த்துள்ளோம்.',
        'குரல் வழிகாட்டல் சாதனத்தின் குரலைப் பயன்படுத்துகிறது. பல டிவிகளில் தமிழ்க் குரல் இல்லை; அப்போது தமிழ் வரிகள் திரையில் மட்டுமே தோன்றும்.',
        'தமிழ் உரைகளையும் கற்றல் கேள்விகளையும் இன்னும் ஓர் ஆசிரியர் சரிபார்க்கவில்லை.',
        'கணக்குகள், உரிமங்கள், தொலை நிர்வாகம் ஆகியவை இல்லை. புள்ளிகள் அவை பதிவான சாதனத்திலேயே இருக்கும்.',
      ],
    },
    help: {
      title: 'ஏதாவது சரியாக இயங்கவில்லை என்றால்',
      list: [
        {
          q: 'ஃபோனால் டிவியைக் கண்டறிய முடியவில்லை.',
          a: 'இரண்டிலும் ஒரே Wi-Fi பெயர் உள்ளதா என்று பாருங்கள். விருந்தினர் நெட்வொர்க்குகளும் சில விடுதி, அலுவலக நெட்வொர்க்குகளும் சாதனங்களைப் பிரித்து வைக்கும்; உங்கள் சொந்தச் சிறிய ரௌட்டர் இதைத் தீர்க்கும். பின் டிவியில் உள்ள குறியீட்டை மீண்டும் ஸ்கேன் செய்யுங்கள்.',
        },
        {
          q: 'மெனு காலியாகவே இருக்கிறது.',
          a: 'அந்தச் சாதனத்தில் Play Store-ஐத் திறந்து “Android System WebView”, Chrome ஆகியவற்றைப் புதுப்பியுங்கள். செயலி தன் திரைகளை வரைய அவற்றைப் பயன்படுத்துகிறது.',
        },
        {
          q: 'செயலியை நிறுவ Android மறுக்கிறது.',
          a: 'அமைப்புகளில் Android பதிப்பைப் பாருங்கள்: அது 8 அல்லது அதற்குப் பிந்தையதாக இருக்க வேண்டும். சாதனத்தில் பழைய முன்னோட்டம் இருந்தால், அதை நீக்கிவிட்டு மீண்டும் முயலுங்கள். அதன் புள்ளிகள் அழிந்துவிடும்.',
        },
        {
          q: 'என் அசைவுகளை விளையாட்டு கவனிக்கவில்லை.',
          a: 'ஃபோனில் உங்கள் முழு உடலும் தெரியும் வரை பின்னே செல்லுங்கள். உங்களுக்கு முன்னால் வெளிச்சம் இருக்கட்டும்; பின்னால் உள்ள திரைச்சீலையை மூடுங்கள்; மற்றவர்களைப் படத்திற்கு வெளியே நிற்கச் சொல்லுங்கள்.',
        },
        {
          q: 'புதிய பதிப்பை எப்படிப் பெறுவது?',
          a: 'இணையம் இருக்கும்போது, புதிய பதிப்பு வந்திருந்தால் செயலியின் மெனுவில் “Update ready” தோன்றும். Settings, App பகுதியில் நீங்களே பார்க்கலாம். நிறுவும் முன் Android மீண்டும் ஒருமுறை கேட்கும்.',
        },
        {
          q: 'செயலியை எப்படி நீக்குவது?',
          a: 'பிற செயலிகளைப் போலவே, சாதனத்தின் அமைப்புகளில். அமைப்புகள், புள்ளிகள், பெயர்கள், விருந்து முறைப் படங்கள் அனைத்தும் அதனுடன் நீங்கிவிடும். நீங்கள் கேலரியில் சேமித்த வீடியோக்கள் மட்டும் அங்கேயே இருக்கும்.',
        },
      ],
    },
    safety: {
      title: 'முதல் முறை குதிக்கும் முன்',
      text: 'தளத்தைக் காலி செய்யுங்கள்; மேலே விளக்குகளும் மின்விசிறிகளும் உள்ளனவா என்று பாருங்கள்; ஒரு நேரத்தில் ஒருவர் விளையாடட்டும். பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாட வேண்டும்.',
      go: 'பாதுகாப்பு வழிகாட்டுதல்களைப் படிக்க',
      privacy: 'கேமரா எப்படிப் பயன்படுத்தப்படுகிறது',
      terms: 'முன்னோட்டத்திற்கான பயன்பாட்டு விதிமுறைகள்',
    },
    end: {
      title: 'நிறுவுவதில் உதவி வேண்டுமா?',
      lead: 'உங்கள் டிவி, ஃபோன் ஆகியவற்றின் பெயரையும் திரையில் தெரிவதையும் எங்களுக்கு எழுதுங்கள்.',
    },
  },
};
