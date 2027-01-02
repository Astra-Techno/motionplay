import type { Local } from '../../i18n';
import type { LegalText } from '.';

export const camera: Local<LegalText> = {
  en: {
    title: 'How the camera is used',
    lead: 'A camera replaces the controller. This page says what it sees, what is kept and what never leaves the device, for players, operators, schools and parents.',
    short: [
      'The picture is read on the device itself, and only to find the position of the body.',
      'In ordinary play it is not stored, and it is never sent, not to the TV and not to us.',
      'No face is recognised and nobody is identified.',
      'Photos, names, clips and paintings are kept only in party mode, in turns by name, in the dance studio and in the painting gallery. They stay on that device. Party photos are on from the start and can be switched off.',
    ],
    parts: [
      {
        id: 'picture',
        title: 'From the picture to the game',
        text: [
          {
            drawing: 'picture',
            alt: 'Three stages on the device: the camera picture, the 33 points of the body, and the game on the screen. The picture ends after the first stage.',
            legend: [
              'The camera sees the playing area.',
              'Software on the same device finds 33 points of the body. The picture is then discarded and the next one takes its place.',
              'The game uses only the points: an arm goes up, a player steps to the left.',
            ],
          },
          'When an Android phone is the camera of a TV, the first two stages happen on the phone. Only the points travel to the TV, over the local network and not over the internet. In Six Ball Challenge the position of a bat goes with them if the player holds one.',
          'The person at the phone can check this at any time. Its screen shows the live picture with the points drawn over it, and the words “CAMERA ON”.',
        ],
      },
      {
        id: 'processed',
        title: 'What is worked out, and what is not',
        text: [
          {
            rows: [
              [
                'Worked out',
                'The position of 33 points: head, shoulders, arms, hands, hips, legs and feet. From them the software reads a jump, a step, a swing or a raised hand.',
              ],
              [
                'Points on the head',
                'Some of the 33 points lie on the nose, eyes, ears and mouth. They show where the head is. They are not compared with anybody and cannot be used to recognise a person in a photo.',
              ],
              [
                'Also measured',
                'How bright the picture is and how many pictures arrive in a second, to tell the player when the room is too dark.',
              ],
              [
                'Not done',
                'No face recognition, no identification, no guess at age, gender, mood or health.',
              ],
            ],
          },
          'The software can see a second person in the picture. It uses this only to try to stay with the player who started and to ask others to step back. Somebody standing close by can still take over.',
        ],
      },
      {
        id: 'website',
        title: 'On this website',
        text: [
          {
            steps: [
              'You press the button that starts the camera. No page starts it by itself.',
              'Your browser asks whether this website may use the camera. You decide.',
              'The body tracking runs in your browser. The picture appears only on your own screen.',
              'The camera stops when you end the demonstration or leave the page. You can withdraw the permission in the settings of your browser.',
            ],
          },
          'The room visualiser works with a photo that you choose. It stays in your browser as well.',
        ],
      },
      {
        id: 'in-the-app',
        title: 'What the app keeps on the device',
        text: [
          'In ordinary play nothing of the picture is kept. The app stores settings and scores. Five functions can keep more:',
          {
            rows: [
              [
                'Party mode in Skybound',
                'Keeps a small photo and a name beside each score, for the evening’s board. The photos are on from the start; switch them off in the settings before the party if you do not want them. When the game is opened again 12 hours or more after the last round, the board and its photos are cleared. They can also be cleared at any time in the settings.',
              ],
              [
                'Taking turns in Wall Volley',
                'Keeps the names of the players and their best results for the evening, without photos. If a name is given, the measurements of the body check are kept under it for 30 days, so that the same player can start sooner.',
              ],
              [
                'Paint Your World',
                'Keeps the paintings that are saved, and films of how they appeared, in a gallery of its own on the device: at most 100 pictures. For an event it also keeps the name and the logo that the operator has entered. It keeps no camera picture, and there is no gallery in exhibition mode.',
              ],
              [
                'Dance Twin Studio',
                'Records a clip only after somebody has started it. Before each recording the screen says what will be in the clip and asks that everybody in the picture agrees. The clip is kept only when “Save” is pressed, in the gallery of that device. When a phone is the camera of a TV, the clip shows only the character.',
              ],
              [
                'Exhibition mode',
                'Counts rounds, groups and minutes and keeps the best scores, for 14 days. No names, no pictures. The studio is hidden, so visitors are not recorded.',
              ],
            ],
          },
          'None of this is sent to us or to anybody else.',
        ],
      },
      {
        id: 'voice',
        title: 'Microphone, names and voice control',
        text: [
          'Where players can give a name, the app can ask for it aloud and listen for a few seconds. It uses the speech recognition of the device. The app asks for recognition without internet, but some devices and browsers send the sound to the company that provides it, for example Google in the Chrome browser. We receive neither the sound nor the text, and the app stores no sound.',
          'Voice control is off until you switch it on in the settings. Even then the microphone opens only after you press a button, or cross your arms during a round, only for one sentence, and a red dot shows it. It closes when the app goes into the background. A phone that is your camera can listen too; only the name of the command goes from it to the game, never sound or words. The same speech recognition is used as for names.',
          'Nobody has to use this. The name can be typed with the remote or left out. Without permission for the microphone everything else works as before.',
        ],
      },
      {
        id: 'operators',
        title: 'For operators and event organisers',
        text: [
          'Whoever runs a station in a public place is responsible for informing the people there. We recommend:',
          {
            list: [
              'Point the camera at the marked playing area, not at the entrance, the queue or the seats.',
              'Put up a notice where people read it before they step into the area.',
              'Use exhibition mode. It keeps no names and no pictures.',
              'Keep party photos on, or use the studio, only when the people have been asked, and a parent for every child.',
              'Clear names and photos at the end of the event.',
              'Give security cameras and photographers a notice of their own. This text does not cover them.',
            ],
          },
          {
            ready: {
              title: 'Notice for the station',
              text: [
                'This station is played by moving. A camera sees the marked area.',
                'The picture is read on this device only, to find the position of the body. It is not stored and not sent. No faces are recognised.',
                'If you do not want to be seen by the camera, please stay outside the marked area.',
                'Questions: [name and phone number of the operator]',
              ],
            },
          },
          'The notice is correct only while party photos and the studio are switched off.',
        ],
      },
      {
        id: 'schools',
        title: 'For schools and parents',
        text: [
          'Brain Jump asks for no name, takes no photo and keeps no results of a child. The school decides by its own rules whether it asks parents for consent. We recommend informing them before the first use, and keeping party mode and the studio switched off.',
          'A child who should not stand in front of the camera can still take part: by calling out the answer, or by playing a round with the remote, without the camera.',
          {
            ready: {
              title: 'Information for parents',
              text: [
                'Dear parents,',
                'our school uses {brand}, a learning activity in which students answer questions by moving in front of a screen. A camera finds the position of the body, for example a raised hand.',
                'The camera picture is read on the device in the classroom and is not stored or sent. No faces are recognised. The activity keeps no names, photos or results of the students.',
                'If you do not want your child to stand in front of the camera, please tell us. Your child can take part by answering aloud.',
                '[Name of the school, contact person]',
              ],
            },
          },
        ],
      },
      {
        id: 'limits',
        title: 'What this text does not cover',
        text: [
          'It describes our website and the app as we publish it. It does not cover changed copies of the app, other apps on the same device, or people who film the station with their own phones.',
          'Your other rights, and how to reach us, are in the privacy policy.',
          { go: '/privacy/', text: 'Privacy policy' },
        ],
      },
    ],
  },
  ta: {
    title: 'கேமரா எப்படிப் பயன்படுத்தப்படுகிறது',
    lead: 'கன்ட்ரோலருக்குப் பதிலாக ஒரு கேமரா. அது எதைப் பார்க்கிறது, எது சேமிக்கப்படுகிறது, எது சாதனத்தை விட்டு வெளியேறுவதே இல்லை என்பதை விளையாடுபவர்கள், நிலையம் நடத்துபவர்கள், பள்ளிகள், பெற்றோருக்கு இந்தப் பக்கம் விளக்குகிறது.',
    short: [
      'படம் சாதனத்திலேயே கணிக்கப்படுகிறது; உடலின் நிலையை அறிவதற்கு மட்டுமே.',
      'வழக்கமான விளையாட்டில் அது சேமிக்கப்படுவதில்லை; டிவிக்கோ எங்களுக்கோ ஒருபோதும் அனுப்பப்படுவதில்லை.',
      'முகம் அடையாளம் காணப்படுவதில்லை; யாரும் யாரென்று கண்டறியப்படுவதில்லை.',
      'படங்கள், பெயர்கள், வீடியோக்கள், ஓவியங்கள் ஆகியவை பார்ட்டி முறை, பெயர் வரிசையில் முறை மாற்றி விளையாடுதல், நடன ஸ்டுடியோ, ஓவியக் கேலரி ஆகியவற்றில் மட்டுமே சேமிக்கப்படுகின்றன. அவை அந்தச் சாதனத்திலேயே இருக்கும். பார்ட்டிப் படங்கள் தொடக்கத்திலிருந்தே இயங்கும்; அவற்றை அணைத்து வைக்கலாம்.',
    ],
    parts: [
      {
        id: 'picture',
        title: 'படத்திலிருந்து விளையாட்டு வரை',
        text: [
          {
            drawing: 'picture',
            alt: 'சாதனத்தில் மூன்று நிலைகள்: கேமராப் படம், உடலின் 33 புள்ளிகள், திரையில் விளையாட்டு. முதல் நிலைக்குப் பின் படம் முடிவடைகிறது.',
            legend: [
              'கேமரா விளையாடும் பகுதியைப் பார்க்கிறது.',
              'அதே சாதனத்தில் உள்ள மென்பொருள் உடலின் 33 புள்ளிகளைக் கண்டறிகிறது. பின் அந்தப் படம் கைவிடப்படுகிறது; அடுத்த படம் அதன் இடத்திற்கு வருகிறது.',
              'விளையாட்டு புள்ளிகளை மட்டுமே பயன்படுத்துகிறது: கை உயர்கிறது, விளையாடுபவர் இடப்புறம் நகர்கிறார்.',
            ],
          },
          'ஓர் Android ஃபோன் டிவியின் கேமராவாக இருக்கும்போது, முதல் இரு நிலைகளும் ஃபோனிலேயே நடக்கின்றன. புள்ளிகள் மட்டும் உள்ளூர் நெட்வொர்க் வழியாக டிவிக்குச் செல்கின்றன; இணையம் வழியாக அல்ல. Six Ball Challenge விளையாட்டில் ஒருவர் மட்டை பிடித்திருந்தால், அதன் நிலையும் சேர்ந்து செல்லும்.',
          'ஃபோன் அருகில் இருப்பவர் இதை எப்போதும் சரிபார்க்கலாம். நேரடிப் படமும் அதன் மேல் வரையப்பட்ட புள்ளிகளும் “CAMERA ON” என்ற சொற்களும் ஃபோன் திரையில் தெரியும்.',
        ],
      },
      {
        id: 'processed',
        title: 'எவை கணிக்கப்படுகின்றன, எவை கணிக்கப்படுவதில்லை',
        text: [
          {
            rows: [
              [
                'கணிக்கப்படுபவை',
                '33 புள்ளிகளின் நிலை: தலை, தோள்கள், கைகள், இடுப்பு, கால்கள், பாதங்கள். அவற்றிலிருந்து குதித்தல், நகர்தல், வீசுதல், கை உயர்த்துதல் ஆகியவற்றை மென்பொருள் அறிகிறது.',
              ],
              [
                'தலையில் உள்ள புள்ளிகள்',
                '33 புள்ளிகளில் சில மூக்கு, கண்கள், காதுகள், வாய் ஆகியவற்றில் உள்ளன. தலை எங்கே இருக்கிறது என்பதை அவை காட்டுகின்றன. அவை யாருடனும் ஒப்பிடப்படுவதில்லை; ஒருவரைப் புகைப்படத்தில் அடையாளம் காண அவற்றைப் பயன்படுத்த முடியாது.',
              ],
              [
                'கூடுதலாக அளவிடப்படுபவை',
                'படத்தின் வெளிச்சமும், ஒரு விநாடியில் வரும் படங்களின் எண்ணிக்கையும். அறை மிகவும் இருட்டாக இருந்தால் விளையாடுபவருக்குத் தெரிவிக்க இவை உதவுகின்றன.',
              ],
              [
                'செய்யப்படாதவை',
                'முக அடையாளம் காணுதல் இல்லை, யாரென்று கண்டறிதல் இல்லை. வயது, பாலினம், மனநிலை, உடல்நலம் பற்றிய கணிப்பும் இல்லை.',
              ],
            ],
          },
          'படத்தில் இரண்டாவது நபர் இருப்பதையும் மென்பொருள் அறிய முடியும். தொடங்கியவரையே பின்தொடர முயலவும், மற்றவர்களை விலகி நிற்கச் சொல்லவும் மட்டுமே இது பயன்படுகிறது. மிக அருகில் நிற்பவர் சில சமயம் விளையாட்டை எடுத்துக்கொள்ளக்கூடும்.',
        ],
      },
      {
        id: 'website',
        title: 'இந்த இணையதளத்தில்',
        text: [
          {
            steps: [
              'கேமராவைத் தொடங்கும் பொத்தானை நீங்கள் அழுத்துகிறீர்கள். எந்தப் பக்கமும் தானாகக் கேமராவைத் தொடங்குவதில்லை.',
              'இந்த இணையதளம் கேமராவைப் பயன்படுத்தலாமா என்று உலாவி கேட்கும். முடிவு உங்களுடையது.',
              'உடல் அசைவுக் கணிப்பு உங்கள் உலாவியிலேயே நடக்கிறது. படம் உங்கள் திரையில் மட்டுமே தெரியும்.',
              'நீங்கள் டெமோவை முடிக்கும்போதோ பக்கத்தை விட்டு வெளியேறும்போதோ கேமரா நின்றுவிடும். அனுமதியை உலாவியின் அமைப்புகளில் திரும்பப் பெறலாம்.',
            ],
          },
          'அறைக் காட்சிப் பக்கம் நீங்கள் தேர்ந்தெடுக்கும் ஒரு படத்தைக் கொண்டு இயங்குகிறது. அதுவும் உங்கள் உலாவியிலேயே இருக்கும்.',
        ],
      },
      {
        id: 'in-the-app',
        title: 'செயலி சாதனத்தில் சேமிப்பவை',
        text: [
          'வழக்கமான விளையாட்டில் படத்திலிருந்து எதுவும் சேமிக்கப்படுவதில்லை. அமைப்புகளையும் புள்ளிகளையும் செயலி சேமிக்கிறது. ஐந்து வசதிகள் இதைவிட அதிகமாகச் சேமிக்கலாம்:',
          {
            rows: [
              [
                'Skybound: பார்ட்டி முறை (Party)',
                'அன்றைய மாலைப் பட்டியலுக்காக, ஒவ்வொரு புள்ளிக்கும் அருகில் ஒரு சிறிய படத்தையும் பெயரையும் வைக்கிறது. படங்கள் தொடக்கத்திலிருந்தே இயங்கும்; வேண்டாம் என்றால் பார்ட்டிக்கு முன் அமைப்புகளில் நிறுத்திவிடலாம். கடைசிச் சுற்றிலிருந்து 12 மணி நேரமோ அதற்கு மேலோ கழித்து விளையாட்டை மீண்டும் திறக்கும்போது, பட்டியலும் படங்களும் அழிக்கப்படும். அமைப்புகளில் எப்போது வேண்டுமானாலும் அழிக்கலாம்.',
              ],
              [
                'Wall Volley: முறை மாற்றி விளையாடுதல்',
                'விளையாடுபவர்களின் பெயர்களையும் அவர்களின் சிறந்த முடிவுகளையும் அன்றைய மாலைக்கு மட்டும் வைத்திருக்கும்; படங்கள் இல்லை. பெயர் கொடுத்தால், அதே நபர் அடுத்த முறை விரைவாகத் தொடங்க, உடல் சரிபார்ப்பின் அளவுகள் அந்தப் பெயரில் 30 நாட்கள் வைக்கப்படும்.',
              ],
              [
                'Paint Your World',
                'சேமித்த ஓவியங்களையும், அவை உருவான விதத்தைக் காட்டும் வீடியோக்களையும் சாதனத்தில் உள்ள தன் கேலரியில் வைத்திருக்கும்: அதிகபட்சம் 100 படங்கள். நிகழ்ச்சிக்காக நிலையம் நடத்துபவர் உள்ளிட்ட பெயரையும் லோகோவையும் வைத்திருக்கும். கேமராப் படம் எதையும் வைப்பதில்லை; கண்காட்சி முறையில் கேலரி இல்லை.',
              ],
              [
                'Dance Twin Studio',
                'யாராவது தொடங்கினால் மட்டுமே வீடியோ பதிவாகும். ஒவ்வொரு பதிவிற்கும் முன், அதில் எவை இருக்கும் என்பதைத் திரை சொல்லும்; படத்தில் உள்ள அனைவரின் சம்மதத்தையும் கேட்கும். “Save” அழுத்தினால் மட்டுமே அந்தச் சாதனத்தின் கேலரியில் வீடியோ சேமிக்கப்படும். ஃபோன் டிவியின் கேமராவாக இருக்கும்போது, வீடியோவில் அனிமேஷன் கதாபாத்திரம் மட்டுமே இருக்கும்.',
              ],
              [
                'கண்காட்சி முறை (Exhibition)',
                'சுற்றுகள், குழுக்கள், நிமிடங்கள் ஆகியவற்றின் எண்ணிக்கையும் சிறந்த புள்ளிகளும் 14 நாட்களுக்கு. பெயர்களோ படங்களோ இல்லை. Studio மறைக்கப்படுவதால் வருபவர்கள் பதிவு செய்யப்படுவதில்லை.',
              ],
            ],
          },
          'இவற்றில் எதுவும் எங்களுக்கோ வேறு யாருக்குமோ அனுப்பப்படுவதில்லை.',
        ],
      },
      {
        id: 'voice',
        title: 'ஒலிவாங்கி, பெயர்கள், குரல் கட்டுப்பாடு',
        text: [
          'பெயர் தரக்கூடிய இடங்களில், செயலி பெயரைக் கேட்டுச் சில விநாடிகள் கவனிக்க முடியும். அது சாதனத்தின் பேச்சறிதல் வசதியைப் பயன்படுத்துகிறது. இணையம் இல்லாத பேச்சறிதலையே செயலி கேட்கிறது. ஆனாலும் சில சாதனங்களும் உலாவிகளும் ஒலியைத் தங்கள் சேவை நிறுவனத்திற்கு அனுப்புகின்றன; எடுத்துக்காட்டாக, Chrome உலாவியில் Google நிறுவனத்திற்கு. ஒலியோ உரையோ எங்களுக்கு வருவதில்லை. செயலி எந்த ஒலியையும் சேமிப்பதில்லை.',
          'அமைப்புகளில் நீங்கள் இயக்கும் வரை குரல் கட்டுப்பாடு இயங்காது. இயக்கிய பிறகும், நீங்கள் ஒரு பொத்தானை அழுத்தினாலோ, சுற்றின்போது கைகளைக் குறுக்காக வைத்தாலோ மட்டுமே, ஒரு வாக்கியத்துக்கு மட்டும் ஒலிவாங்கி திறக்கும்; அதை ஒரு சிவப்புப் புள்ளி காட்டும். செயலி பின்னணிக்குச் சென்றால் அது மூடப்படும். உங்கள் கேமராவாக இருக்கும் போனும் கேட்க முடியும்; அதிலிருந்து கட்டளையின் பெயர் மட்டுமே விளையாட்டுக்குப் போகும், ஒலியோ சொற்களோ ஒருபோதும் போகாது. பெயர்களுக்குப் பயன்படும் அதே பேச்சறிதலே இதற்கும் பயன்படுகிறது.',
          'இதைப் பயன்படுத்துவது கட்டாயமில்லை. பெயரை ரிமோட்டில் தட்டச்சு செய்யலாம்; பெயர் இல்லாமலும் விளையாடலாம். ஒலிவாங்கிக்கு அனுமதி தராவிட்டாலும் மற்ற அனைத்தும் வழக்கம்போல் இயங்கும்.',
        ],
      },
      {
        id: 'operators',
        title: 'நிலையம் நடத்துபவர்களுக்கும் நிகழ்ச்சி அமைப்பாளர்களுக்கும்',
        text: [
          'பொது இடத்தில் ஒரு நிலையத்தை நடத்துபவரே அங்குள்ள மக்களுக்குத் தகவல் தரும் பொறுப்பு உடையவர். எங்கள் பரிந்துரைகள்:',
          {
            list: [
              'கேமரா குறிக்கப்பட்ட விளையாட்டுப் பகுதியை நோக்கி இருக்கட்டும்; நுழைவாயில், வரிசை, இருக்கைகளை நோக்கி அல்ல.',
              'மக்கள் அந்தப் பகுதிக்குள் நுழையும் முன் படிக்கும் இடத்தில் ஓர் அறிவிப்பை வையுங்கள்.',
              'கண்காட்சி முறையைப் பயன்படுத்துங்கள். அது பெயர்களையும் படங்களையும் சேமிப்பதில்லை.',
              'பார்ட்டி முறைப் படங்களையோ Studio-வையோ, உரியவர்களிடம் கேட்ட பிறகே பயன்படுத்துங்கள்; ஒவ்வொரு குழந்தைக்கும் பெற்றோரிடம் கேளுங்கள்.',
              'நிகழ்ச்சி முடிந்ததும் பெயர்களையும் படங்களையும் அழித்துவிடுங்கள்.',
              'பாதுகாப்புக் கேமராக்களுக்கும் புகைப்படக் கலைஞர்களுக்கும் தனி அறிவிப்பு வையுங்கள். இந்த உரை அவர்களுக்குப் பொருந்தாது.',
            ],
          },
          {
            ready: {
              title: 'நிலையத்தில் வைக்கும் அறிவிப்பு',
              text: [
                'இந்த நிலையம் உடல் அசைவால் இயங்குகிறது. குறிக்கப்பட்ட பகுதியைக் கேமரா பார்க்கிறது.',
                'உடலின் நிலையை அறிய, படம் இந்தச் சாதனத்திலேயே கணிக்கப்படுகிறது. அது சேமிக்கப்படுவதில்லை; அனுப்பப்படுவதில்லை. முகங்கள் அடையாளம் காணப்படுவதில்லை.',
                'கேமராவில் தெரிய விரும்பாதவர்கள் குறிக்கப்பட்ட பகுதிக்கு வெளியே நிற்கவும்.',
                'கேள்விகளுக்கு: [நிலையத்தை நடத்துபவரின் பெயரும் தொலைபேசி எண்ணும்]',
              ],
            },
          },
          'பார்ட்டி முறைப் படங்களும் Studio-வும் நிறுத்தப்பட்டிருக்கும்போது மட்டுமே இந்த அறிவிப்பு சரியானது.',
        ],
      },
      {
        id: 'schools',
        title: 'பள்ளிகளுக்கும் பெற்றோருக்கும்',
        text: [
          'Brain Jump பெயர் கேட்பதில்லை, படம் எடுப்பதில்லை, ஒரு குழந்தையின் முடிவுகளைச் சேமிப்பதில்லை. பெற்றோரிடம் ஒப்புதல் பெற வேண்டுமா என்பதைப் பள்ளி தன் விதிகளின்படி முடிவு செய்கிறது. முதல் முறை பயன்படுத்தும் முன் பெற்றோருக்குத் தெரிவிப்பதையும், பார்ட்டி முறையையும் Studio-வையும் நிறுத்தி வைப்பதையும் பரிந்துரைக்கிறோம்.',
          'கேமராவின் முன் நிற்கக்கூடாத ஒரு குழந்தையும் பங்கேற்கலாம்: பதிலை உரக்கச் சொல்லலாம், அல்லது கேமரா இல்லாமல் ரிமோட்டைக் கொண்டு ஒரு சுற்று விளையாடலாம்.',
          {
            ready: {
              title: 'பெற்றோருக்கான தகவல்',
              text: [
                'அன்புள்ள பெற்றோருக்கு,',
                'எங்கள் பள்ளி {brand} என்ற கற்றல் செயல்பாட்டைப் பயன்படுத்துகிறது. மாணவர்கள் திரையின் முன் உடல் அசைவால் கேள்விகளுக்குப் பதிலளிக்கிறார்கள். கை உயர்த்துவது போன்ற உடலின் நிலையை ஒரு கேமரா அறிகிறது.',
                'கேமராப் படம் வகுப்பறையில் உள்ள சாதனத்திலேயே கணிக்கப்படுகிறது; சேமிக்கப்படுவதோ அனுப்பப்படுவதோ இல்லை. முகங்கள் அடையாளம் காணப்படுவதில்லை. மாணவர்களின் பெயர், படம், முடிவுகள் எதையும் இந்தச் செயல்பாடு சேமிப்பதில்லை.',
                'உங்கள் குழந்தை கேமராவின் முன் நிற்க வேண்டாம் என நீங்கள் விரும்பினால் எங்களுக்குத் தெரிவியுங்கள். பதிலை உரக்கச் சொல்லி உங்கள் குழந்தை பங்கேற்கலாம்.',
                '[பள்ளியின் பெயர், தொடர்புக்குரியவர்]',
              ],
            },
          },
        ],
      },
      {
        id: 'limits',
        title: 'இந்த உரை எவற்றிற்குப் பொருந்தாது',
        text: [
          'எங்கள் இணையதளத்தையும், நாங்கள் வெளியிடும் வடிவில் உள்ள செயலியையும் இது விவரிக்கிறது. செயலியின் மாற்றப்பட்ட நகல்கள், அதே சாதனத்தில் உள்ள பிற செயலிகள், தங்கள் ஃபோனில் நிலையத்தைப் படமெடுப்பவர்கள் ஆகியோருக்கு இது பொருந்தாது.',
          'உங்கள் பிற உரிமைகளும் எங்களைத் தொடர்புகொள்ளும் வழியும் தனியுரிமைக் கொள்கையில் உள்ளன.',
          { go: '/privacy/', text: 'தனியுரிமைக் கொள்கை' },
        ],
      },
    ],
  },
};
