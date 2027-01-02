import { counted } from '../catalogue';
import type { Local } from '../i18n';
import type { DeviceKind } from '../lib/device';

type Row = readonly [string, string];
interface DownloadText {
  readonly hero: { title: string; lead: string };
  readonly get: {
    button: string;
    preview: string;
    version: string;
    /** In front of the day, as in the app's own update page; then the clock it is meant in. */
    made: string;
    clock: string;
    /** While no version can be read: still true, because the address is that of the newest build. */
    newest: string;
    file: string;
    from: string;
    /** In front of the short address (contracts/app.json), which a remote can type. */
    short: string;
    /** The size changes with each build, so only the kind of file is named. */
    kind: string;
    ask: string;
    askText: string;
  };
  /** What the preview is not, and what it cannot do yet. */
  readonly status: {
    title: string;
    text: readonly string[];
    open: string;
    list: readonly string[];
  };
  readonly free: {
    title: string;
    lead: string;
    rows: readonly Row[];
    /** Only while the server has accounts on. */
    account: Row;
    go: string;
    /** So that nobody takes it for a business. */
    business: string;
  };
  readonly needs: { title: string; rows: readonly Row[] };
  readonly install: {
    title: string;
    lead: string;
    phone: { title: string; steps: readonly string[] };
    tv: { title: string; steps: readonly string[] };
    note: string;
    /** Only while the app's name is not the brand's. */
    name: string;
  };
  readonly camera: {
    title: string;
    steps: readonly string[];
    signsTitle: string;
    /** Name on the phone's screen, what it means; in the order of the colours in the page. */
    signs: readonly Row[];
    without: string;
  };
  /** The one install path for the device that is looking (src/lib/device.ts decides which). */
  readonly smart: {
    title: string;
    /** While the browser has not said yet, and for a visitor without scripts. */
    checking: string;
    /** "This looks like …" in front of the name of the device. */
    looksLike: string;
    paths: Readonly<
      Record<DeviceKind, { name: string; title: string; text: string; steps: readonly string[] }>
    >;
    /** Under the drawn placeholder: it is not a code that can be scanned yet. */
    qrCaption: string;
    /** The short address, big, for typing with a remote. */
    typeIt: string;
    other: string;
    testTitle: string;
    testText: string;
    testGo: string;
  };
  /** /app/tv-test/: what this TV's browser can do, in words big enough for the sofa. */
  readonly tvtest: {
    title: string;
    lead: string;
    checking: string;
    labels: {
      device: string;
      verdict: string;
      chromium: string;
      webgl2: string;
      renderer: string;
      webgpu: string;
      camera: string;
      storage: string;
      screen: string;
      window: string;
      language: string;
      online: string;
      userAgent: string;
    };
    yes: string;
    no: string;
    unknown: string;
    pass: string;
    fail: string;
    unsure: string;
    floor: string;
    copy: string;
    copied: string;
    copyFail: string;
    report: string;
    send: string;
    back: string;
  };
  readonly help: { title: string; list: readonly { q: string; a: string }[] };
  readonly safety: { title: string; text: string; go: string; privacy: string; terms: string };
  readonly end: { title: string; lead: string };
}

export const download: Local<DownloadText> = {
  en: {
    hero: {
      title: 'Get the free app for Android TV and phone',
      lead: counted(
        'One app holds all {games} games. On a TV, type movenwow.com/app in the browser; on a phone or tablet, press the button. The app comes from this website and not from an app store, as a preview.',
        'en',
      ),
    },
    get: {
      button: 'Download the app',
      preview: 'Preview build for evaluation',
      version: 'Version',
      made: 'Made on',
      clock: 'India time',
      newest: 'The button always gives you the newest version.',
      file: 'File',
      from: 'Downloaded from',
      short: 'To type on a TV',
      kind: 'Android package (APK)',
      ask: 'Request the app',
      askText:
        'The app is available on request. Tell us which devices you want to use, and we send you the way to get it.',
    },
    status: {
      title: 'This is a preview, not a certified product.',
      text: [
        'The build is for people who want to evaluate {brand}. It is not a production release, it does not come from the Play Store, and no authority or store has certified it. Install it only from the button on this page, on a device that is your own or that you are allowed to change.',
        'Trying it is free. Taking money from players with it needs our written agreement first.',
      ],
      open: 'What is not finished',
      list: [
        'One person plays at a time.',
        'A slow phone or a dark room makes quick movements harder to read.',
        'Only some combinations of TV and phone have been tried so far, so please test yours.',
        'Many TVs have no Tamil voice. Tamil lines are then only shown.',
        'The Tamil texts and the learning questions have not yet been reviewed by a teacher.',
      ],
    },
    free: {
      title: 'Free to play',
      lead: 'Download the app, open it and play.',
      rows: [
        [
          'All games',
          'Every game in the app is free today. There is no subscription and nothing to buy.',
        ],
        ['No card', 'The app does not ask for a card or any other payment details.'],
        ['No account needed', 'You can play every game without signing in.'],
      ],
      account: [
        'An account is optional',
        'It is free as well, and keeps your players and their progress together on all your devices.',
      ],
      go: 'Open an account',
      business:
        'This is about playing. Earning money with the app needs our written agreement first.',
    },
    needs: {
      title: 'What you need',
      rows: [
        ['TV', 'A TV with Android TV, or an Android TV device on any TV with HDMI'],
        ['Phone', 'An Android phone with a camera, on a stand at chest height'],
        ['Android version', 'Android 8 or newer with an ARM processor, on both devices'],
        [
          'Network',
          'TV and phone in the same Wi-Fi network, not a guest network. Internet is needed only for the download',
        ],
        ['Space', 'About 3 x 3 m of free floor, with light from the front'],
        [
          'iPhone and iPad',
          'The app cannot be installed on them. The demonstrations on this website are made for current browsers, but we have not tried them on an iPhone or iPad yet',
        ],
      ],
    },
    install: {
      title: 'Install it in a few minutes',
      lead: 'To play on a TV, install the same app on the TV and on an Android phone, which becomes the camera. To play on a phone or tablet, that one device is enough.',
      phone: {
        title: 'On the phone or tablet',
        steps: [
          'Open this page in the browser of the phone and press the download button.',
          'Open the finished download.',
          'If Android asks whether this source may install apps, allow it for the browser and go back. You can switch that off again afterwards.',
          'Press Install, then Open. Allow the camera when the app asks.',
        ],
      },
      tv: {
        title: 'On the TV',
        steps: [
          'In the browser of the TV, type movenwow.com/app. The download starts at once.',
          'Open the finished download.',
          'When Android asks, allow this browser to install unknown apps. The switch is in the settings of the TV, among the apps or under security.',
          'Choose Install, then Open.',
        ],
      },
      note: 'No browser on the TV? Install one, or a file downloader, from the app store of the TV. Or copy the file to a USB stick on a computer and open it on the TV with a file manager. The wording of the menus differs a little from device to device.',
      name: 'On the TV and the phone the app is still called {app}.',
    },
    camera: {
      title: 'Connect the phone as the camera',
      steps: [
        'Open the app on the TV, choose a game and press Play. A QR code appears.',
        'Scan the code with the camera of the phone. A small page opens. Tap “Open {app}”.',
        'Stand the phone sideways near the TV, with the front camera facing the player, 2 to 3 metres away.',
        'Step into the picture and raise a hand. Leave the screen of the phone on while you play.',
      ],
      signsTitle: 'What the phone tells you',
      signs: [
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
        'Without the code: open the app on the phone and tap “Use as TV camera”, or type in the address that the TV shows.',
    },
    smart: {
      title: 'Get {brand} on this device',
      checking: 'Looking at this device…',
      looksLike: 'This looks like',
      paths: {
        'android-tv': {
          name: 'an Android TV',
          title: 'Download the app for this TV',
          text: 'This TV can install the Android app directly. It is a preview build, not from a store.',
          steps: [
            'Press the download button. The file is called MoveNWow.apk.',
            'When Android asks, allow this browser to install unknown apps. The switch is in the TV settings, among the apps or under security.',
            'Choose Install, then Open. Install the same app on an Android phone too: it becomes the camera.',
          ],
        },
        'android-phone': {
          name: 'an Android phone',
          title: 'Download the app for this phone',
          text: 'This phone can install the Android app directly. It is a preview build, not from a store. On the phone it becomes the camera for the TV.',
          steps: [
            'Press the download button, then open the finished download.',
            'If Android asks whether this source may install apps, allow it for the browser and go back. You can switch that off again afterwards.',
            'Press Install, then Open. Allow the camera when the app asks. The same app also goes on the Android TV.',
          ],
        },
        'lg-webos': {
          name: 'an LG webOS TV',
          title: 'Coming to the LG Content Store',
          text: '{brand} is not in the LG Content Store yet, and an LG TV cannot install an app from its browser. The Android file on this page would not run on this TV, so there is nothing to download here. When the LG app is approved, it will be installed from the store, like every other TV app.',
          steps: [
            'When it arrives: press Home on the remote and open the LG Content Store.',
            'Search for {brand}, then choose Install.',
            'Until then, run the TV test below and send us the result: it tells us whether this TV is new enough, and helps us get the LG app ready.',
          ],
        },
        'samsung-tizen': {
          name: 'a Samsung Tizen TV',
          title: 'Coming to Samsung Apps',
          text: '{brand} is not in Samsung Apps yet, and a Samsung TV cannot install an app from its browser. The Android file on this page would not run on this TV, so there is nothing to download here. When the Samsung app is approved, it will be installed from Samsung Apps, like every other TV app.',
          steps: [
            'When it arrives: press Home on the remote and open Apps.',
            'Search for {brand}, then choose Install.',
            'Until then, run the TV test below and send us the result: it tells us whether this TV is new enough, and helps us get the Samsung app ready.',
          ],
        },
        iphone: {
          name: 'an iPhone or iPad',
          title: 'The app cannot be installed here',
          text: 'There is no iPhone or iPad app. {brand} needs an Android TV (or an Android TV device) and an Android phone as the camera. The live demonstrations on this website do run in this browser.',
          steps: [
            'On the Android TV and the Android phone, open movenwow.com/app in the browser.',
            'The download starts there by itself. Install the same app on both devices.',
            'Or write to us below and tell us which TV you have: LG and Samsung apps are on the way.',
          ],
        },
        'pc-other': {
          name: 'a computer',
          title: 'Open the short address on your TV or phone',
          text: 'Nothing is installed on this computer. The app goes on an Android TV and an Android phone; LG and Samsung TV apps are coming to their stores.',
          steps: [
            'In the browser of the Android TV or phone, type movenwow.com/app. The download starts at once there.',
            'On an LG or Samsung TV, the same address shows the store instructions for that TV.',
            'Or download the Android file here, copy it to a USB stick, and open it on the TV with a file manager.',
          ],
        },
      },
      qrCaption:
        'A QR code for the phone will stand here. For now, type the address, or open it on the phone:',
      typeIt: 'movenwow.com/app',
      other: 'Not this device? The way for every device',
      testTitle: 'Is this TV new enough?',
      testText:
        'A one-page test of this browser: its engine, its graphics and its camera. Big words, readable from the sofa, and a report you can copy and send to us.',
      testGo: 'Run the TV test',
    },
    tvtest: {
      title: 'TV test',
      lead: 'What the browser of this TV can do. Nothing is sent anywhere: the report stays on this screen until you copy it.',
      checking: 'Testing this browser…',
      labels: {
        device: 'Device',
        verdict: 'Ready for the TV games',
        chromium: 'Chromium engine',
        webgl2: 'WebGL2 graphics',
        renderer: 'Graphics chip',
        webgpu: 'WebGPU',
        camera: 'Camera access in the browser',
        storage: 'Saving on this device',
        screen: 'Screen',
        window: 'Window',
        language: 'Language',
        online: 'Online',
        userAgent: 'Browser name (user agent)',
      },
      yes: 'Yes',
      no: 'No',
      unknown: 'Not known',
      pass: 'Yes — this TV is new enough',
      fail: 'No — this TV is too old for the TV games',
      unsure: 'Not sure — send us the report below',
      floor:
        'The TV games need Chromium 94 or newer (LG and Samsung TVs from 2023 on) and WebGL2. The camera line only says whether the browser offers one; on LG TVs the phone stays the camera.',
      copy: 'Copy the report',
      copied: 'Copied. Paste it into a message to us.',
      copyFail: 'Copying did not work. Select the report text and copy it by hand.',
      report: 'The report to send us',
      send: 'Send it with the name of your TV, for example by WhatsApp or e-mail from the contact page.',
      back: 'Back to getting the app',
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
          q: 'Android refuses to install the app, or I want to remove it.',
          a: 'An older preview may be in the way. Remove it in the settings of the device, as every other app. Settings, scores, names and party photos disappear with it. Clips that you saved in the gallery stay there.',
        },
        {
          q: 'The game does not notice my movements.',
          a: 'Step back until the phone shows your whole body, close the curtain behind you, and ask others to leave the picture.',
        },
        {
          q: 'How do I get a newer version?',
          a: 'With internet, the menu of the app shows “Update ready” when there is one. Under Settings, App you can look for it yourself. Android asks once more before it installs.',
        },
      ],
    },
    safety: {
      title: 'Before the first jump',
      text: 'Clear the floor and look up for lamps and fans. Children play only while an adult watches.',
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
      title: 'Android TV-க்கும் ஃபோனுக்கும் இலவசச் செயலி',
      lead: counted(
        '{games} விளையாட்டுகளும் ஒரே செயலியில். டிவியில் என்றால் உலாவியில் movenwow.com/app என்று தட்டச்சு செய்யுங்கள்; ஃபோனிலோ டேப்லெட்டிலோ என்றால் பொத்தானை அழுத்துங்கள். செயலி இந்த இணையதளத்திலிருந்தே வருகிறது, செயலிக் கடையிலிருந்து அல்ல; இது ஒரு முன்னோட்டப் பதிப்பு.',
        'ta',
      ),
    },
    get: {
      button: 'செயலியைப் பதிவிறக்க',
      preview: 'மதிப்பிட்டுப் பார்ப்பதற்கான முன்னோட்டப் பதிப்பு',
      version: 'பதிப்பு',
      made: 'உருவாக்கப்பட்டது:',
      clock: 'இந்திய நேரம்',
      newest: 'இந்தப் பொத்தான் எப்போதும் புதிய பதிப்பையே தரும்.',
      file: 'கோப்பு',
      from: 'பதிவிறக்கும் தளம்',
      short: 'டிவியில் தட்டச்சு செய்ய',
      kind: 'Android தொகுப்பு (APK)',
      ask: 'செயலியைக் கேட்டுப் பெற',
      askText:
        'செயலி கேட்பவர்களுக்கு வழங்கப்படுகிறது. எந்தச் சாதனங்களில் பயன்படுத்தப் போகிறீர்கள் என்று சொல்லுங்கள்; அதைப் பெறும் வழியை அனுப்புகிறோம்.',
    },
    status: {
      title: 'இது ஒரு முன்னோட்டம்; சான்றளிக்கப்பட்ட தயாரிப்பு அல்ல.',
      text: [
        '{brand}-ஐ மதிப்பிட்டுப் பார்க்க விரும்புபவர்களுக்கான பதிப்பு இது. இது இறுதி வெளியீடு அல்ல; Play Store-இலிருந்து வருவதல்ல; எந்த அரசு அமைப்பும் செயலிக் கடையும் இதற்குச் சான்றளிக்கவில்லை. இந்தப் பக்கத்தில் உள்ள பொத்தானிலிருந்து மட்டுமே நிறுவுங்கள்; உங்களுக்குச் சொந்தமான அல்லது மாற்ற அனுமதி உள்ள சாதனத்தில் மட்டும்.',
        'பயன்படுத்திப் பார்ப்பது இலவசம். இதைக் கொண்டு விளையாடுபவர்களிடம் பணம் வசூலிக்க, எங்கள் எழுத்துப்பூர்வ சம்மதம் முதலில் தேவை.',
      ],
      open: 'இன்னும் முடியாதவை',
      list: [
        'ஒரு நேரத்தில் ஒருவர் மட்டுமே விளையாடலாம்.',
        'மெதுவான ஃபோனோ இருண்ட அறையோ இருந்தால், வேகமான அசைவுகளைக் கணிப்பது கடினமாகும்.',
        'பல வகை டிவி, ஃபோன் இணைப்புகளை நாங்கள் இன்னும் முயன்று பார்க்கவில்லை; புரொஜெக்டர், LED சுவர், பிற கேமராக்களையும்.',
        'பல டிவிகளில் தமிழ்க் குரல் இல்லை. அப்போது தமிழ் வரிகள் திரையில் மட்டுமே தோன்றும்.',
        'தமிழ் உரைகளையும் கற்றல் கேள்விகளையும் இன்னும் ஓர் ஆசிரியர் சரிபார்க்கவில்லை.',
      ],
    },
    free: {
      title: 'விளையாடுவது இலவசம்',
      lead: 'செயலியைப் பதிவிறக்கி, திறந்து, விளையாடுங்கள்.',
      rows: [
        [
          'எல்லா விளையாட்டுகளும்',
          'செயலியில் உள்ள ஒவ்வொரு விளையாட்டும் இன்று இலவசம். சந்தா இல்லை; வாங்க வேண்டியது எதுவும் இல்லை.',
        ],
        ['கார்டு தேவையில்லை', 'கார்டு அல்லது வேறு கட்டண விவரங்களைச் செயலி கேட்பதில்லை.'],
        ['கணக்கு தேவையில்லை', 'உள்நுழையாமலே எல்லா விளையாட்டுகளையும் விளையாடலாம்.'],
      ],
      account: [
        'விரும்பினால் ஒரு கணக்கு',
        'அதுவும் இலவசம். வீட்டில் விளையாடுபவர்களையும் அவர்களின் முன்னேற்றத்தையும் எல்லாச் சாதனங்களிலும் ஒன்றாக வைத்திருக்கும்.',
      ],
      go: 'கணக்கு தொடங்க',
      business:
        'இது விளையாடுபவர்களுக்கானது. செயலியைக் கொண்டு பணம் ஈட்ட, எங்கள் எழுத்துப்பூர்வ சம்மதம் முதலில் தேவை.',
    },
    needs: {
      title: 'உங்களுக்குத் தேவையானவை',
      rows: [
        ['டிவி', 'Android TV உள்ள டிவி, அல்லது HDMI உள்ள எந்த டிவியிலும் ஓர் Android TV சாதனம்'],
        ['ஃபோன்', 'கேமரா உள்ள Android ஃபோன், மார்பளவு உயரத்தில் ஒரு தாங்கியில்'],
        ['Android பதிப்பு', 'இரு சாதனங்களிலும் ARM புராசசருடன் Android 8 அல்லது அதற்குப் பிந்தையது'],
        [
          'நெட்வொர்க்',
          'டிவியும் ஃபோனும் ஒரே Wi-Fi நெட்வொர்க்கில்; விருந்தினர் நெட்வொர்க்கில் அல்ல. இணையம் பதிவிறக்கத்திற்கு மட்டுமே',
        ],
        ['இடம்', 'சுமார் 3 x 3 மீ காலியான தளம், முன்பக்கமிருந்து வெளிச்சம்'],
        [
          'iPhone, iPad',
          'இவற்றில் செயலியை நிறுவ முடியாது. இந்த இணையதளத்தின் டெமோக்கள் இன்றைய உலாவிகளுக்காக உருவாக்கப்பட்டவை; ஆனால் iPhone, iPad ஆகியவற்றில் நாங்கள் இன்னும் முயன்று பார்க்கவில்லை',
        ],
      ],
    },
    install: {
      title: 'சில நிமிடங்களில் நிறுவலாம்',
      lead: 'டிவியில் விளையாட, டிவியிலும் ஓர் Android ஃபோனிலும் அதே செயலியை நிறுவுங்கள்; ஃபோன் கேமராவாகும். ஃபோனிலோ டேப்லெட்டிலோ விளையாட, அந்த ஒரு சாதனமே போதும்.',
      phone: {
        title: 'ஃபோனில் அல்லது டேப்லெட்டில்',
        steps: [
          'ஃபோனின் உலாவியில் இந்தப் பக்கத்தைத் திறந்து பதிவிறக்கப் பொத்தானை அழுத்துங்கள்.',
          'பதிவிறக்கம் முடிந்ததும் கோப்பைத் திறக்கவும்.',
          'இந்த இடத்திலிருந்து செயலிகளை நிறுவலாமா என்று Android கேட்டால், உலாவிக்கு அனுமதி தந்து திரும்பி வாருங்கள். பின்னர் அதை மீண்டும் நிறுத்திவிடலாம்.',
          'Install, பின்னர் Open அழுத்துங்கள். செயலி கேட்கும்போது கேமராவிற்கு அனுமதி தாருங்கள்.',
        ],
      },
      tv: {
        title: 'டிவியில்',
        steps: [
          'டிவியின் உலாவியில் movenwow.com/app என்று தட்டச்சு செய்யுங்கள்; பதிவிறக்கம் உடனே தொடங்கும்.',
          'பதிவிறக்கம் முடிந்ததும் கோப்பைத் திறக்கவும்.',
          'Android கேட்கும்போது, அந்த உலாவிக்கு அறியாத செயலிகளை நிறுவ அனுமதி தாருங்கள். டிவி அமைப்புகளில் செயலிகள் அல்லது பாதுகாப்பு என்ற பகுதியில் இது உள்ளது.',
          'Install, பின்னர் Open தேர்ந்தெடுங்கள்.',
        ],
      },
      note: 'டிவியில் உலாவி இல்லையா? டிவியின் செயலிக் கடையிலிருந்து ஓர் உலாவியையோ கோப்புப் பதிவிறக்கியையோ நிறுவுங்கள். அல்லது கணினியிலிருந்து கோப்பை ஒரு USB ஸ்டிக்கில் நகலெடுத்து, டிவியில் கோப்பு நிர்வாகி மூலம் திறக்கவும். மெனுவின் சொற்கள் சாதனத்திற்குச் சாதனம் சற்று மாறலாம்.',
      name: 'டிவியிலும் ஃபோனிலும் செயலியின் பெயர் இப்போதும் {app} என்றே இருக்கும்.',
    },
    camera: {
      title: 'ஃபோனைக் கேமராவாக இணைத்தல்',
      steps: [
        'டிவியில் செயலியைத் திறந்து, ஒரு விளையாட்டைத் தேர்ந்தெடுத்து, Play அழுத்துங்கள். QR குறியீடு தோன்றும்.',
        'ஃபோனின் கேமராவால் குறியீட்டை ஸ்கேன் செய்யுங்கள். ஒரு சிறிய பக்கம் திறக்கும். “Open {app}” என்பதைத் தொடுங்கள்.',
        'முன்பக்கக் கேமரா விளையாடுபவரைப் பார்க்கும்படி, ஃபோனை டிவியின் அருகில் கிடைமட்டமாக வையுங்கள்; தொலைவு 2 முதல் 3 மீட்டர்.',
        'படத்திற்குள் வந்து நின்று கையை உயர்த்துங்கள். விளையாடும்போது ஃபோனின் திரை அணையாமல் இருக்கட்டும்.',
      ],
      signsTitle: 'ஃபோன் திரை சொல்வது',
      signs: [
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
        'குறியீடு இல்லாமல்: ஃபோனில் செயலியைத் திறந்து “Use as TV camera” என்பதைத் தொடுங்கள், அல்லது டிவி காட்டும் முகவரியைத் தட்டச்சு செய்யுங்கள்.',
    },
    smart: {
      title: 'இந்தச் சாதனத்தில் {brand}-ஐப் பெறுங்கள்',
      checking: 'இந்தச் சாதனத்தைப் பார்க்கிறோம்…',
      looksLike: 'இது போலத் தெரிகிறது:',
      paths: {
        'android-tv': {
          name: 'ஒரு Android TV',
          title: 'இந்த டிவிக்கான செயலியைப் பதிவிறக்குங்கள்',
          text: 'இந்த டிவியில் Android செயலியை நேரடியாக நிறுவலாம். இது முன்னோட்டப் பதிப்பு; செயலிக் கடையிலிருந்து வருவதல்ல.',
          steps: [
            'பதிவிறக்கப் பொத்தானை அழுத்துங்கள். கோப்பின் பெயர் MoveNWow.apk.',
            'Android கேட்கும்போது, இந்த உலாவிக்கு அறியாத செயலிகளை நிறுவ அனுமதி தாருங்கள். டிவி அமைப்புகளில் செயலிகள் அல்லது பாதுகாப்பு என்ற பகுதியில் இது உள்ளது.',
            'Install, பின்னர் Open தேர்ந்தெடுங்கள். அதே செயலியை Android ஃபோனிலும் நிறுவுங்கள்: அதுவே கேமராவாகும்.',
          ],
        },
        'android-phone': {
          name: 'ஒரு Android ஃபோன்',
          title: 'இந்த ஃபோனுக்கான செயலியைப் பதிவிறக்குங்கள்',
          text: 'இந்த ஃபோனில் Android செயலியை நேரடியாக நிறுவலாம். இது முன்னோட்டப் பதிப்பு; செயலிக் கடையிலிருந்து வருவதல்ல. ஃபோனில் அது டிவிக்கான கேமராவாகும்.',
          steps: [
            'பதிவிறக்கப் பொத்தானை அழுத்தி, பதிவிறக்கம் முடிந்ததும் கோப்பைத் திறக்கவும்.',
            'இந்த இடத்திலிருந்து செயலிகளை நிறுவலாமா என்று Android கேட்டால், உலாவிக்கு அனுமதி தந்து திரும்பி வாருங்கள். பின்னர் அதை மீண்டும் நிறுத்திவிடலாம்.',
            'Install, பின்னர் Open அழுத்துங்கள். செயலி கேட்கும்போது கேமராவிற்கு அனுமதி தாருங்கள். அதே செயலி Android டிவியிலும் செல்லும்.',
          ],
        },
        'lg-webos': {
          name: 'ஒரு LG webOS டிவி',
          title: 'LG Content Store-க்கு விரைவில் வருகிறது',
          text: '{brand} இன்னும் LG Content Store-இல் இல்லை; LG டிவியில் உலாவியிலிருந்து செயலியை நிறுவவும் முடியாது. இந்தப் பக்கத்தில் உள்ள Android கோப்பு இந்த டிவியில் இயங்காது; எனவே இங்கே பதிவிறக்க எதுவும் இல்லை. LG செயலி அங்கீகரிக்கப்பட்டதும், பிற டிவி செயலிகளைப் போலவே கடையிலிருந்து நிறுவலாம்.',
          steps: [
            'அது வந்ததும்: ரிமோட்டில் Home அழுத்தி LG Content Store-ஐத் திறக்கவும்.',
            '{brand} என்று தேடி, Install தேர்ந்தெடுக்கவும்.',
            'அதுவரை, கீழே உள்ள டிவி சோதனையை இயக்கி முடிவை எங்களுக்கு அனுப்புங்கள்: இந்த டிவி போதுமான புதியதா என்பதை அது சொல்லும்; LG செயலியைத் தயார் செய்யவும் உதவும்.',
          ],
        },
        'samsung-tizen': {
          name: 'ஒரு Samsung Tizen டிவி',
          title: 'Samsung Apps-க்கு விரைவில் வருகிறது',
          text: '{brand} இன்னும் Samsung Apps-இல் இல்லை; Samsung டிவியில் உலாவியிலிருந்து செயலியை நிறுவவும் முடியாது. இந்தப் பக்கத்தில் உள்ள Android கோப்பு இந்த டிவியில் இயங்காது; எனவே இங்கே பதிவிறக்க எதுவும் இல்லை. Samsung செயலி அங்கீகரிக்கப்பட்டதும், பிற டிவி செயலிகளைப் போலவே Samsung Apps-இலிருந்து நிறுவலாம்.',
          steps: [
            'அது வந்ததும்: ரிமோட்டில் Home அழுத்தி Apps-ஐத் திறக்கவும்.',
            '{brand} என்று தேடி, Install தேர்ந்தெடுக்கவும்.',
            'அதுவரை, கீழே உள்ள டிவி சோதனையை இயக்கி முடிவை எங்களுக்கு அனுப்புங்கள்: இந்த டிவி போதுமான புதியதா என்பதை அது சொல்லும்; Samsung செயலியைத் தயார் செய்யவும் உதவும்.',
          ],
        },
        iphone: {
          name: 'ஒரு iPhone அல்லது iPad',
          title: 'இங்கே செயலியை நிறுவ முடியாது',
          text: 'iPhone, iPad-க்கான செயலி இல்லை. {brand}-க்கு Android TV (அல்லது Android TV சாதனம்) மற்றும் கேமராவாக ஒரு Android ஃபோன் தேவை. இந்த இணையதளத்தின் நேரடி டெமோக்கள் இந்த உலாவியில் இயங்கும்.',
          steps: [
            'Android டிவியிலும் Android ஃபோனிலும், உலாவியில் movenwow.com/app என்ற முகவரியைத் திறக்கவும்.',
            'பதிவிறக்கம் அங்கே தானாகவே தொடங்கும். இரு சாதனங்களிலும் அதே செயலியை நிறுவுங்கள்.',
            'அல்லது கீழே எங்களுக்கு எழுதி, உங்களிடம் உள்ள டிவி எது என்று சொல்லுங்கள்: LG, Samsung செயலிகள் வந்துகொண்டிருக்கின்றன.',
          ],
        },
        'pc-other': {
          name: 'ஒரு கணினி',
          title: 'குறுகிய முகவரியை உங்கள் டிவியில் அல்லது ஃபோனில் திறக்கவும்',
          text: 'இந்தக் கணினியில் எதுவும் நிறுவப்படுவதில்லை. செயலி Android டிவியிலும் Android ஃபோனிலும் செல்லும்; LG, Samsung டிவி செயலிகள் அவற்றின் கடைகளுக்கு வருகின்றன.',
          steps: [
            'Android டிவி அல்லது ஃபோனின் உலாவியில் movenwow.com/app என்று தட்டச்சு செய்யுங்கள். பதிவிறக்கம் அங்கே உடனே தொடங்கும்.',
            'LG அல்லது Samsung டிவியில், அதே முகவரி அந்த டிவிக்கான கடை வழிமுறைகளைக் காட்டும்.',
            'அல்லது Android கோப்பை இங்கே பதிவிறக்கி, USB ஸ்டிக்கில் நகலெடுத்து, டிவியில் கோப்பு நிர்வாகி மூலம் திறக்கவும்.',
          ],
        },
      },
      qrCaption:
        'ஃபோனுக்கான QR குறியீடு இங்கே வரும். இப்போதைக்கு முகவரியைத் தட்டச்சு செய்யுங்கள், அல்லது ஃபோனில் திறக்கவும்:',
      typeIt: 'movenwow.com/app',
      other: 'இந்தச் சாதனம் இல்லையா? ஒவ்வொரு சாதனத்திற்குமான வழி',
      testTitle: 'இந்த டிவி போதுமான புதியதா?',
      testText:
        'இந்த உலாவியின் ஒரு பக்கச் சோதனை: அதன் இயந்திரம், கிராஃபிக்ஸ், கேமரா. சோஃபாவிலிருந்து படிக்கக்கூடிய பெரிய எழுத்துகள், எங்களுக்கு நகலெடுத்து அனுப்பக்கூடிய அறிக்கை.',
      testGo: 'டிவி சோதனையை இயக்க',
    },
    tvtest: {
      title: 'டிவி சோதனை',
      lead: 'இந்த டிவியின் உலாவி என்ன செய்ய முடியும். எதுவும் எங்கும் அனுப்பப்படுவதில்லை: நீங்கள் நகலெடுக்கும் வரை அறிக்கை இந்தத் திரையிலேயே இருக்கும்.',
      checking: 'இந்த உலாவியைச் சோதிக்கிறோம்…',
      labels: {
        device: 'சாதனம்',
        verdict: 'டிவி விளையாட்டுகளுக்குத் தயாரா',
        chromium: 'Chromium இயந்திரம்',
        webgl2: 'WebGL2 கிராஃபிக்ஸ்',
        renderer: 'கிராஃபிக்ஸ் சிப்',
        webgpu: 'WebGPU',
        camera: 'உலாவியில் கேமரா அணுகல்',
        storage: 'இந்தச் சாதனத்தில் சேமிப்பு',
        screen: 'திரை',
        window: 'சாளரம்',
        language: 'மொழி',
        online: 'இணையத்தில் உள்ளது',
        userAgent: 'உலாவியின் பெயர் (user agent)',
      },
      yes: 'ஆம்',
      no: 'இல்லை',
      unknown: 'தெரியவில்லை',
      pass: 'ஆம் — இந்த டிவி போதுமான புதியது',
      fail: 'இல்லை — டிவி விளையாட்டுகளுக்கு இந்த டிவி மிகப் பழையது',
      unsure: 'உறுதியாகத் தெரியவில்லை — கீழே உள்ள அறிக்கையை எங்களுக்கு அனுப்புங்கள்',
      floor:
        'டிவி விளையாட்டுகளுக்கு Chromium 94 அல்லது அதற்குப் பிந்தையது (2023 முதல் LG, Samsung டிவிகள்) மற்றும் WebGL2 தேவை. கேமரா வரி, உலாவி கேமராவை வழங்குகிறதா என்பதை மட்டுமே சொல்கிறது; LG டிவிகளில் ஃபோனே கேமராவாக இருக்கும்.',
      copy: 'அறிக்கையை நகலெடுக்க',
      copied: 'நகலெடுக்கப்பட்டது. எங்களுக்கான செய்தியில் ஒட்டுங்கள்.',
      copyFail: 'நகலெடுக்க முடியவில்லை. அறிக்கை உரையைத் தேர்ந்தெடுத்து கையால் நகலெடுங்கள்.',
      report: 'எங்களுக்கு அனுப்ப வேண்டிய அறிக்கை',
      send: 'உங்கள் டிவியின் பெயருடன் அனுப்புங்கள்; எடுத்துக்காட்டாகத் தொடர்புப் பக்கத்திலிருந்து WhatsApp அல்லது மின்னஞ்சல் மூலம்.',
      back: 'செயலியைப் பெறுவதற்குத் திரும்ப',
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
          q: 'செயலியை நிறுவ Android மறுக்கிறது, அல்லது அதை நீக்க வேண்டும்.',
          a: 'சாதனத்தில் பழைய முன்னோட்டம் இருக்கலாம். பிற செயலிகளைப் போலவே, சாதனத்தின் அமைப்புகளில் அதை நீக்குங்கள். அமைப்புகள், புள்ளிகள், பெயர்கள், பார்ட்டிப் படங்கள் அனைத்தும் அதனுடன் நீங்கிவிடும். நீங்கள் கேலரியில் சேமித்த காணொளிகள் மட்டும் அங்கேயே இருக்கும்.',
        },
        {
          q: 'என் அசைவுகளை விளையாட்டு கவனிக்கவில்லை.',
          a: 'ஃபோனில் உங்கள் முழு உடலும் தெரியும் வரை பின்னே செல்லுங்கள்; பின்னால் உள்ள திரைச்சீலையை மூடுங்கள்; மற்றவர்களைப் படத்திற்கு வெளியே நிற்கச் சொல்லுங்கள்.',
        },
        {
          q: 'புதிய பதிப்பை எப்படிப் பெறுவது?',
          a: 'இணையம் இருக்கும்போது, புதிய பதிப்பு வந்திருந்தால் செயலியின் மெனுவில் “Update ready” தோன்றும். Settings, App பகுதியில் நீங்களே பார்க்கலாம். நிறுவும் முன் Android மீண்டும் ஒருமுறை கேட்கும்.',
        },
      ],
    },
    safety: {
      title: 'முதல் முறை குதிக்கும் முன்',
      text: 'தளத்தைக் காலி செய்யுங்கள்; மேலே விளக்குகளும் மின்விசிறிகளும் உள்ளனவா என்று பாருங்கள். பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாட வேண்டும்.',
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
