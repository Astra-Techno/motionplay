import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'Camera not tracking you? Fix motion game problems',
    answer: [
      'Most trouble has one of five causes: you stand too close, the light is weak or behind you, a second person is in the picture, the phone is slow or hot, or the TV adds a delay. Look at the phone first. If it says “1 player seen”, the camera finds you, and the cause is more likely speed, or the TV.',
    ],
    alt: 'A player in the middle of a jump, with the points and lines that the software found on the body',
    concept: true,
    parts: [
      {
        id: 'first',
        title: 'What to try first',
        text: [
          {
            steps: [
              'Look at the sign on the phone. Yellow means that it sees nobody, red that the camera is off. All signs are explained in [your phone as the camera](/guides/use-your-phone-as-a-gaming-camera/#signs).',
              'Step back until you are about 2.5 metres away and your head and feet are in the picture.',
              'Close the curtain behind you and switch on a lamp in front of you.',
              'Ask everybody else to leave the picture, those behind you too.',
              'Raise one hand high and begin again.',
            ],
          },
          'That takes a minute and solves much of it. If not, look for your case in the table.',
        ],
      },
      {
        id: 'symptoms',
        title: 'What is going wrong?',
        text: [
          {
            table: {
              caption: 'What you notice, the likely cause, and the remedy',
              head: ['What happens', 'Likely cause', 'What helps'],
              rows: [
                [
                  'Jumps or squats are missed',
                  'Hips or feet are not in the picture, or there are too few readings',
                  'Step back, or tilt the camera down a little. More light',
                ],
                [
                  'The raised hand does not start the round',
                  'The hand leaves the picture at the top, or is only half raised',
                  'Step back. Hold the hand clearly above your head for a moment',
                ],
                [
                  'Slow moves work, quick ones do not',
                  'The camera or the phone is too slow',
                  'More light, a cool phone, other apps closed, or a newer phone',
                ],
                [
                  'The figure trembles or jumps about',
                  'The phone shakes, or the light comes from behind you',
                  'Lean the phone on something firm. Move the lamp to the front',
                ],
                [
                  'The game follows somebody else',
                  'Two people are in the picture',
                  'One person in the marked place, the others beside or behind the phone',
                ],
                [
                  'Everything is right, but late',
                  'The TV works on the picture before it shows it',
                  'Switch on the game mode of the TV, see below',
                ],
                [
                  'It was good, and gets worse after a while',
                  'The phone is hot, or it has become dark outside',
                  'Unplug the phone and let it cool. Switch on more light',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'messages',
        title: 'What the messages in the app mean',
        text: [
          'The app says what it has noticed, in English. These are the sentences you may see on the TV:',
          {
            table: {
              caption: 'Messages and what they ask of you',
              head: ['Message', 'What to do'],
              rows: [
                [
                  '“Step into view with both shoulders and hips in the picture”',
                  'Stand in the middle and face the camera',
                ],
                [
                  '“I can’t see your feet. Step back or tilt the camera down.”',
                  'Most games want to see you down to the floor',
                ],
                [
                  '“Too much movement. Lean the phone on something so it cannot move, then stand still.”',
                  'Give the phone a firm hold, and stand quietly for a second',
                ],
                [
                  '“It is too dark for the camera. Turn on more light, best from in front of you.”',
                  'A lamp behind the phone is the quickest help',
                ],
                [
                  '“The phone is hot and slows down.”',
                  'Unplug it, take it out of the sun, give it air',
                ],
                ['“The Wi-Fi to the phone is slow.”', 'Bring phone, TV and router closer together'],
                [
                  '“Paused · Let the other person step aside, then return to your spot.”',
                  'In Skybound the game waits for the player who began',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'late',
        title: 'Why do my moves arrive late?',
        text: [
          'Every step takes a moment: the camera takes its picture, the phone finds your body, the Wi-Fi carries the points, the TV draws the game. Many TVs then improve the picture before they show it, and that costs time as well.',
          'Game mode is there to cut that short. Sony says that it reduces input lag, which is the time between what you do and what you see [1]. On most Android TVs of that maker it is called “Game” and stands among the picture modes [2]. With an Android TV box on another TV, switch it on for the HDMI socket of the box: on some TVs each socket has its own switch [3].',
          'If it is still late, look at the phone. A newer phone and more light often bring more than any setting.',
        ],
      },
      {
        id: 'numbers',
        title: 'How to find the slow part',
        text: [
          'Open Settings in the app on the TV and switch on “Tracking test numbers”. Play for half a minute and read them.',
          {
            list: [
              '“Tracking” under 12 readings a second: the phone or the light is the weak part. Twenty or more is good.',
              '“Body model” over 90 ms: the phone is slow. Close other apps, let it cool, or try another phone.',
              '“Camera” far below 15 pictures a second: the room is too dark.',
              '“Wi-Fi round trip” over 120 ms: the network is the weak part.',
              '“Drawing” under 25 fps: the TV has trouble with the picture. In Settings, set Picture to “TV (smooth)”.',
            ],
          },
          'The delay of the TV itself is in none of these numbers.',
        ],
      },
      {
        id: 'limits',
        title: 'What no setting can change',
        text: [
          'One camera sees a flat picture. A punch to the side is easier to read than one straight at the camera, and hands behind your back cannot be seen. Fingers are not followed at all. What one camera can and cannot do is in [how motion gaming works](/guides/what-is-motion-gaming/#limits).',
          'The app is a preview, and we have tried only some TVs and phones. If yours does not work in spite of all this, [write to us](/contact/?kind=contact) with the names of both devices and the test numbers.',
        ],
      },
    ],
    questions: [
      {
        q: 'Does it matter what I wear?',
        a: 'It can. The makers of Nex Playground advise against bold patterns, long sleeves and clothes in the colour of the wall [4]. That is worth a try with any camera game. Wide clothes that hide your hips and knees make it harder as well.',
      },
      {
        q: 'Why does the game pause by itself?',
        a: 'Because the camera has lost the player. That protects your round. In most games it goes on by itself when you are back in the picture. Skybound may ask you to raise a hand first.',
      },
      {
        q: 'It worked yesterday and is worse today. What has changed?',
        a: 'Usually the light, the place of the phone, or its temperature. Mark the places of phone and player with tape when it works well. Then you can find them again.',
      },
    ],
    next: [
      [
        '/guides/use-your-phone-as-a-gaming-camera/',
        'Your phone as the camera',
        'The right place, and pairing with the TV',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'What you need',
        'Is the phone fast enough, is the room large enough?',
      ],
      ['/faq/#help', 'Questions and answers', 'Short answers when something does not work'],
      ['/technology/', 'Our technology', 'How {brand} reads movement in detail'],
    ],
    sources: [
      {
        name: 'Sony, a BRAVIA TV for gaming',
        url: 'https://www.sony.co.uk/electronics/support/articles/00349851',
        read: '2027-01-02',
      },
      {
        name: 'Sony, less input lag with the Game setting',
        url: 'https://www.sony.com/electronics/support/televisions-projectors-lcd-tvs/kdl-55xbr8/articles/00160270',
        read: '2027-01-02',
      },
      {
        name: 'LG, how to enter the game mode',
        url: 'https://www.lg.com/us/support/help-library/lg-tv-settings-how-can-i-enter-the-game-mode--20154713392348',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, movements are not detected properly',
        url: 'https://support.nexplayground.com/en/articles/13146668-my-movements-are-not-being-detected-properly',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'கேமரா உங்கள் அசைவைக் கண்டறியவில்லையா? சரிசெய்யும் வழிகள்',
    answer: [
      'பெரும்பாலும் காரணம் இந்த ஐந்தில் ஒன்று: நீங்கள் மிக அருகில் நிற்கிறீர்கள்; வெளிச்சம் குறைவு அல்லது உங்கள் பின்னாலிருந்து வருகிறது; படத்தில் இன்னொருவரும் இருக்கிறார்; ஃபோன் மெதுவாக அல்லது சூடாக இருக்கிறது; டிவி தாமதத்தைக் கூட்டுகிறது. முதலில் ஃபோனைப் பாருங்கள். அதில் “1 player seen” என்று இருந்தால் கேமரா உங்களைக் கண்டறிகிறது; அப்போது வேகமோ டிவியோ காரணமாக இருக்கலாம்.',
    ],
    alt: 'குதித்துக்கொண்டிருக்கும் ஒருவர்; மென்பொருள் உடலில் கண்டறிந்த புள்ளிகளும் கோடுகளும் அவர் மேல் வரையப்பட்டுள்ளன',
    concept: true,
    parts: [
      {
        id: 'first',
        title: 'முதலில் இவற்றைச் செய்யுங்கள்',
        text: [
          {
            steps: [
              'ஃபோனில் உள்ள அறிவிப்பைப் பாருங்கள். மஞ்சள் என்றால் யாரும் தெரியவில்லை; சிவப்பு என்றால் கேமரா இயங்கவில்லை. எல்லா அறிவிப்புகளுக்கும் [கேமராவாக உங்கள் ஃபோன்](/guides/use-your-phone-as-a-gaming-camera/#signs) என்ற வழிகாட்டியில் விளக்கம் உண்டு.',
              'ஃபோனிலிருந்து சுமார் 2.5 மீட்டர் தூரம் வரும்வரை பின்னால் செல்லுங்கள்; தலையும் பாதங்களும் படத்துக்குள் இருக்க வேண்டும்.',
              'உங்கள் பின்னால் உள்ள திரைச்சீலையை மூடி, முன்னால் ஒரு விளக்கைப் போடுங்கள்.',
              'மற்ற அனைவரையும், உங்கள் பின்னால் நிற்பவர்களையும், படத்திலிருந்து விலகச் சொல்லுங்கள்.',
              'ஒரு கையை மேலே உயர்த்தி மீண்டும் தொடங்குங்கள்.',
            ],
          },
          'இதற்கு ஒரு நிமிடமே ஆகும்; பல சிக்கல்கள் இதிலேயே தீர்ந்துவிடும். தீரவில்லை என்றால், உங்களுக்கு நடப்பதைக் கீழே உள்ள அட்டவணையில் தேடுங்கள்.',
        ],
      },
      {
        id: 'symptoms',
        title: 'என்ன நடக்கிறது?',
        text: [
          {
            table: {
              caption: 'நீங்கள் கவனிப்பது, அதற்கான காரணம், தீர்வு',
              head: ['நடப்பது', 'காரணமாக இருக்கலாம்', 'உதவுவது'],
              rows: [
                [
                  'குதிப்பதும் குனிவதும் கவனிக்கப்படவில்லை',
                  'இடுப்போ பாதங்களோ படத்தில் இல்லை; அல்லது ஃபோன் மெதுவாகப் பின்தொடர்கிறது',
                  'பின்னால் செல்லுங்கள், அல்லது கேமராவைச் சற்றுக் கீழ்நோக்கிச் சாயுங்கள். வெளிச்சத்தைக் கூட்டுங்கள்',
                ],
                [
                  'கையை உயர்த்தியும் சுற்று தொடங்கவில்லை',
                  'கை படத்தின் மேல் விளிம்பைத் தாண்டிவிடுகிறது, அல்லது பாதிதான் உயர்ந்துள்ளது',
                  'சற்றுப் பின்னால் சென்று, கையைத் தலைக்கு மேலே தெளிவாக உயர்த்திச் சற்றுப் பிடியுங்கள்',
                ],
                [
                  'மெதுவான அசைவுகள் தெரிகின்றன, வேகமானவை தெரியவில்லை',
                  'கேமராவுக்கோ ஃபோனுக்கோ வேகம் போதவில்லை',
                  'வெளிச்சத்தைக் கூட்டுங்கள், ஃபோனை ஆறவிடுங்கள், மற்ற செயலிகளை மூடுங்கள், அல்லது புதிய ஃபோனை முயலுங்கள்',
                ],
                [
                  'பாத்திரம் நடுங்குகிறது, இங்குமங்கும் தாவுகிறது',
                  'ஃபோன் ஆடுகிறது, அல்லது வெளிச்சம் உங்கள் பின்னாலிருந்து வருகிறது',
                  'ஃபோனை உறுதியான ஒன்றில் சாய்த்து வையுங்கள். விளக்கை முன்னால் கொண்டு வாருங்கள்',
                ],
                [
                  'வேறொருவரைப் பின்தொடர்கிறது',
                  'படத்தில் இருவர் இருக்கிறார்கள்',
                  'குறித்த இடத்தில் ஒருவர் மட்டும்; மற்றவர்கள் ஃபோனின் பக்கத்திலோ பின்னாலோ',
                ],
                [
                  'எல்லாம் சரி; ஆனால் தாமதமாக நடக்கிறது',
                  'டிவி படத்தைச் செம்மைப்படுத்திய பிறகே காட்டுகிறது',
                  'டிவியின் கேம் முறையை இயக்குங்கள்; விவரம் கீழே',
                ],
                [
                  'முதலில் நன்றாக இருந்தது, போகப் போக மோசமாகிறது',
                  'ஃபோன் சூடாகிவிட்டது, அல்லது வெளியே இருட்டிவிட்டது',
                  'சார்ஜ் இணைப்பை எடுத்து ஃபோனை ஆறவிடுங்கள். இன்னொரு விளக்கைப் போடுங்கள்',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'messages',
        title: 'செயலி காட்டும் செய்திகளின் பொருள்',
        text: [
          'தான் கவனித்ததைச் செயலி ஆங்கிலத்தில் சொல்கிறது. டிவியில் இந்த வரிகளை நீங்கள் பார்க்கலாம்:',
          {
            table: {
              caption: 'செய்திகளும், அவை உங்களிடம் கேட்பதும்',
              head: ['செய்தி', 'என்ன செய்வது'],
              rows: [
                [
                  '“Step into view with both shoulders and hips in the picture”',
                  'தோள்களும் இடுப்பும் தெரியும்படி, நடுவில் நின்று கேமராவைப் பாருங்கள்',
                ],
                [
                  '“I can’t see your feet. Step back or tilt the camera down.”',
                  'பாதங்கள் தெரியவில்லை. பின்னால் செல்லுங்கள் அல்லது கேமராவைக் கீழ்நோக்கிச் சாயுங்கள்',
                ],
                [
                  '“Too much movement. Lean the phone on something so it cannot move, then stand still.”',
                  'ஃபோன் ஆடாதபடி சாய்த்து வைத்து, ஒரு விநாடி அசையாமல் நில்லுங்கள்',
                ],
                [
                  '“It is too dark for the camera. Turn on more light, best from in front of you.”',
                  'அறை இருட்டாக உள்ளது. ஃபோனின் பின்னால் ஒரு விளக்கை வைப்பதே விரைவான தீர்வு',
                ],
                [
                  '“The phone is hot and slows down.”',
                  'ஃபோன் சூடாகிவிட்டது. சார்ஜ் இணைப்பை எடுத்து, வெயில் படாமல், காற்றோட்டமாக வையுங்கள்',
                ],
                [
                  '“The Wi-Fi to the phone is slow.”',
                  'Wi-Fi மெதுவாக உள்ளது. ஃபோன், டிவி, ரூட்டர் மூன்றையும் அருகருகே கொண்டு வாருங்கள்',
                ],
                [
                  '“Paused · Let the other person step aside, then return to your spot.”',
                  'Skybound-இல், தொடங்கியவருக்காக விளையாட்டு காத்திருக்கிறது. மற்றவர் விலக, நீங்கள் உங்கள் இடத்துக்கு வாருங்கள்',
                ],
              ],
            },
          },
        ],
      },
      {
        id: 'late',
        title: 'என் அசைவுகள் ஏன் தாமதமாகத் தெரிகின்றன?',
        text: [
          'ஒவ்வொரு படிக்கும் சிறிது நேரம் ஆகிறது: கேமரா படம் எடுக்கிறது, ஃபோன் உடலைக் கண்டறிகிறது, Wi-Fi புள்ளிகளைக் கொண்டு செல்கிறது, டிவி விளையாட்டை வரைகிறது. அதன் பிறகு பல டிவிகள் படத்தைச் செம்மைப்படுத்திய பின்பே காட்டுகின்றன; அதற்கும் நேரம் ஆகும்.',
          'அந்த நேரத்தைக் குறைப்பதற்காகவே கேம் முறை உள்ளது. நீங்கள் செய்வதற்கும் திரையில் அதைப் பார்ப்பதற்கும் இடையிலான தாமதத்தை (input lag) அது குறைக்கிறது என்று Sony சொல்கிறது [1]. அந்நிறுவனத்தின் பெரும்பாலான Android TV-களில் அது “Game” என்ற பெயரில் பட முறைகளில் (picture mode) இருக்கும் [2]. வேறு டிவியில் Android TV பெட்டியை இணைத்திருந்தால், அந்தப் பெட்டியின் HDMI இணைப்புக்கு அதை இயக்குங்கள்: சில டிவிகளில் ஒவ்வோர் இணைப்புக்கும் தனி அமைப்பு உண்டு [3].',
          'அப்போதும் தாமதம் இருந்தால் ஃபோனைக் கவனியுங்கள். புதிய ஃபோனும் கூடுதல் வெளிச்சமும் பெரும்பாலும் எந்த அமைப்பையும் விட அதிகம் உதவும்.',
        ],
      },
      {
        id: 'numbers',
        title: 'எது மெதுவாக உள்ளது என்று கண்டுபிடிப்பது எப்படி?',
        text: [
          'டிவியில் செயலியின் Settings-ஐத் திறந்து “Tracking test numbers” என்பதை இயக்குங்கள். அரை நிமிடம் விளையாடி, எண்களைப் பாருங்கள்.',
          {
            list: [
              '“Tracking” விநாடிக்கு 12-க்குக் கீழே: ஃபோனோ வெளிச்சமோ போதவில்லை. இருபதும் அதற்கு மேலும் நல்லது.',
              '“Body model” 90 ms-க்கு மேல்: ஃபோன் மெதுவாக உள்ளது. பிற செயலிகளை மூடுங்கள், ஆறவிடுங்கள், அல்லது வேறு ஃபோனை முயலுங்கள்.',
              '“Camera” விநாடிக்கு 15 படங்களை விட மிகக் குறைவு: அறை இருட்டாக உள்ளது.',
              '“Wi-Fi round trip” 120 ms-க்கு மேல்: நெட்வொர்க்தான் காரணம்.',
              '“Drawing” 25 fps-க்குக் கீழே: டிவி படத்தை வரையத் திணறுகிறது. Settings-இல் Picture என்பதை “TV (smooth)” என்று மாற்றுங்கள்.',
            ],
          },
          'டிவியின் சொந்தத் தாமதம் இந்த எண்கள் எதிலும் சேராது.',
        ],
      },
      {
        id: 'limits',
        title: 'எந்த அமைப்பாலும் மாற்ற முடியாதவை',
        text: [
          'ஒரே கேமராவுக்குத் தெரிவது தட்டையான படம். பக்கவாட்டில் குத்துவதை விட, கேமராவை நோக்கி நேராகக் குத்துவதை அறிவது கடினம். முதுகுக்குப் பின்னால் உள்ள கைகள் தெரியாது. விரல்களைச் செயலி பின்தொடர்வதே இல்லை. ஒரே கேமராவால் முடிந்தவையும் முடியாதவையும் [அசைவு விளையாட்டு இயங்கும் விதம்](/guides/what-is-motion-gaming/#limits) பற்றிய வழிகாட்டியில் உள்ளன.',
          'செயலி இன்னும் முன்னோட்டப் பதிப்பு; சில டிவிகளிலும் ஃபோன்களிலும் மட்டுமே முயன்று பார்த்திருக்கிறோம். இவை அனைத்தையும் செய்தும் சரியாகவில்லை என்றால், இரண்டு சாதனங்களின் பெயர்களையும் சோதனை எண்களையும் குறிப்பிட்டு [எங்களுக்கு எழுதுங்கள்](/contact/?kind=contact).',
        ],
      },
    ],
    questions: [
      {
        q: 'நான் அணியும் உடை முக்கியமா?',
        a: 'முக்கியமாக இருக்கலாம். பெரிய வடிவங்கள் உள்ள உடை, முழுக்கைச் சட்டை, சுவரின் நிறத்திலேயே உள்ள உடை ஆகியவற்றைத் தவிர்க்கும்படி Nex Playground தயாரிப்பாளர்கள் சொல்கிறார்கள் [4]. எந்தக் கேமரா விளையாட்டிலும் இதை முயன்று பார்க்கலாம். இடுப்பையும் முழங்கால்களையும் மறைக்கும் தளர்வான உடையும் கண்டறிவதைக் கடினமாக்கும்.',
      },
      {
        q: 'விளையாட்டு ஏன் தானாக நின்றுவிடுகிறது?',
        a: 'கேமராவுக்கு நீங்கள் தெரியாமல் போனதால்தான்; உங்கள் சுற்று வீணாகாமல் இருக்க அது காத்திருக்கிறது. பெரும்பாலான விளையாட்டுகளில் நீங்கள் படத்துக்குள் திரும்பியதும் தானாகவே தொடரும். Skybound முதலில் கையை உயர்த்தச் சொல்லலாம்.',
      },
      {
        q: 'நேற்று நன்றாக இயங்கியது, இன்று இல்லை. என்ன மாறியிருக்கும்?',
        a: 'பெரும்பாலும் வெளிச்சம், ஃபோன் இருக்கும் இடம், அல்லது அதன் சூடு. நன்றாக இயங்கும்போது ஃபோனின் இடத்தையும் நீங்கள் நிற்கும் இடத்தையும் டேப்பால் குறித்து வையுங்கள்; அடுத்த முறை எளிதாக இருக்கும்.',
      },
    ],
    next: [
      [
        '/guides/use-your-phone-as-a-gaming-camera/',
        'கேமராவாக உங்கள் ஃபோன்',
        'சரியான இடமும் டிவியுடன் இணைப்பதும்',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'என்னென்ன தேவை',
        'ஃபோனின் வேகம் போதுமா, அறையின் அளவு போதுமா?',
      ],
      ['/faq/#help', 'கேள்வி பதில்', 'ஏதேனும் இயங்காதபோது சுருக்கமான பதில்கள்'],
      ['/technology/', 'எங்கள் தொழில்நுட்பம்', '{brand} அசைவை அறியும் விதம், விரிவாக'],
    ],
    sources: [
      {
        name: 'Sony, விளையாட்டுக்கு BRAVIA டிவியை அமைத்தல்',
        url: 'https://www.sony.co.uk/electronics/support/articles/00349851',
        read: '2027-01-02',
      },
      {
        name: 'Sony, Game அமைப்பால் தாமதத்தைக் குறைத்தல்',
        url: 'https://www.sony.com/electronics/support/televisions-projectors-lcd-tvs/kdl-55xbr8/articles/00160270',
        read: '2027-01-02',
      },
      {
        name: 'LG, கேம் முறையை இயக்கும் விதம்',
        url: 'https://www.lg.com/us/support/help-library/lg-tv-settings-how-can-i-enter-the-game-mode--20154713392348',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, அசைவுகள் சரியாகக் கண்டறியப்படாதபோது',
        url: 'https://support.nexplayground.com/en/articles/13146668-my-movements-are-not-being-detected-properly',
        read: '2027-01-02',
      },
    ],
  },
};
