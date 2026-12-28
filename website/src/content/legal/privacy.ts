import type { Local } from '../../i18n';
import type { LegalText } from '.';

export const privacy: Local<LegalText> = {
  en: {
    title: 'Privacy policy',
    lead: 'What this website and the {brand} preview app do with information about you, and what you can ask of us.',
    short: [
      'The website sets no cookies, shows no advertising and does not measure or follow its visitors.',
      'Camera pictures are read on your own device and not sent to us. Two functions of the app can keep pictures on the device: party mode and the dance studio.',
      'When you send an enquiry, we keep what you wrote so that we can answer it.',
      'You can ask what we hold about you, have it corrected or have it deleted.',
    ],
    parts: [
      {
        id: 'responsible',
        title: 'Who is responsible',
        text: [
          '{company} in {place} decides why and how the information described here is used. {founder}, the founder, answers questions and complaints about privacy.',
          { reach: true },
        ],
      },
      {
        id: 'visit',
        title: 'When you visit the website',
        text: [
          'The website runs on the server of a hosting provider. Like every web server, it records each request: the internet address (IP address) it came from, the time, the page and the way your browser describes itself. These records serve security and the search for faults. The hosting provider deletes them after its usual period. We do not combine them with other information.',
          'We use no advertising, no tracking cookies and no visitor analytics. Typefaces, films and the body tracking software come from this website itself, so opening a page tells no other company that you were here.',
          'Your browser remembers two things until you close the tab: what you have typed into an enquiry form that is not yet sent, and the campaign or website that brought you here. Both stay in your browser. They reach us only if you send the enquiry, and the draft is then deleted from the browser.',
        ],
      },
      {
        id: 'enquiries',
        title: 'When you send an enquiry',
        text: [
          'This part is the privacy information for commercial enquiries: requests for a demonstration, a quotation or a partnership, and general questions.',
          { head: 'What we keep' },
          {
            rows: [
              [
                'About you',
                'Your name, your company or institution, and what you are, for example a school or an event planner',
              ],
              [
                'To reach you',
                'Your email address, your phone number and how you want to be answered',
              ],
              ['Your place', 'Country, state or region, and city'],
              [
                'Your project',
                'What you are interested in, your present business, space, budget, time and message',
              ],
              [
                'Your calculation',
                'Only when you send it from the revenue calculator: the model, the figures you entered and the results',
              ],
              [
                'Added by the form',
                'The language, the page you wrote from, the campaign or website that brought you here, how long the form was open, and the time and version of your consent',
              ],
            ],
          },
          'We need your name, what you are, your country, and an email address or a phone number. Everything else is optional.',
          { head: 'Why we keep it' },
          'To answer you, to prepare a demonstration or a quotation, and to keep track of the project that may follow. We send no newsletters to these addresses, and we do not sell or rent them.',
          { head: 'Your consent' },
          'The form is sent only after you have agreed. You can withdraw your consent at any time by writing to us. We then delete the enquiry, except for anything that the law obliges us to keep. What was done before the withdrawal remains lawful.',
          { head: 'Who sees it' },
          'The people at {company} who answer enquiries. The enquiry is stored in the database of this website at our hosting provider, and a notice about it goes to our own mailbox by email. Both providers work on our behalf. If a partner could help you better, for example an installation company near you, we ask you before we pass anything on.',
          { head: 'How long' },
          'At most 24 months after something last happened with the enquiry, or shorter if you ask. Messages that look automatic are deleted after 30 days. When a contract follows, its documents are kept for as long as tax and commercial law require.',
          { head: 'Protection against misuse' },
          'A hidden field and the time the form was open help to recognise automatic messages. The server also limits how many enquiries one internet connection can send in a short time.',
          { head: 'WhatsApp' },
          'If you choose to continue on WhatsApp, the conversation opens in that service with your reference number in the text. WhatsApp then processes the conversation under its own terms.',
        ],
      },
      {
        id: 'camera',
        title: 'Camera, photos and voice',
        text: [
          'The live demonstrations use your camera only after you press the button and your browser has asked you. The picture is read on your device to find the position of the body, and is then discarded. It is not recorded and does not reach us.',
          'In the room visualiser you can place a screen in a photo of your own room. The photo is processed in your browser and is not uploaded.',
          'How the app uses the camera and the microphone, and what operators and schools should tell people, is explained on its own page.',
          { go: '/camera-privacy/', text: 'How the camera is used' },
        ],
      },
      {
        id: 'challenge',
        title: 'Weekly challenge and shared links',
        text: [
          'If you enter your score in the weekly challenge, our server keeps the nickname you type, the points, the week and the time. Nickname and points are public in the list of that week. Please do not use your full name. To prevent flooding, the server also keeps a code worked out from your internet address for at most a day. The address itself cannot be read from that code. Entries are deleted after eight weeks, or earlier when you ask.',
          'The event results page and the class activity builder store nothing with us. What you type is placed in the link itself, after the # sign. Browsers do not send that part to a server. Everybody who receives the link can read it, so share it only with the people it is meant for and use first names only.',
        ],
      },
      {
        id: 'the-app',
        title: 'The preview app',
        text: [
          'The app needs no account. It sends us no scores, names, pictures or usage figures. Settings and scores stay on the device and disappear when the app is removed. Clips that you saved in the gallery remain there.',
          'When the device has internet, the app looks on its download page for a newer version. The company that hosts the download then sees the internet address of the device, as with every download. The same applies when you download the app from this website. The name of that host stands beside the download button.',
        ],
      },
      {
        id: 'providers',
        title: 'Companies that work for us',
        text: [
          'We use a hosting provider for the website and its database, an email provider for our mailbox and a file host for the app. We tell you their present names and locations when you ask. Some of them may process information outside India. We give them only what their task needs.',
          'We pass information to authorities only where the law obliges us to.',
        ],
      },
      {
        id: 'your-rights',
        title: 'Your rights',
        text: [
          { head: 'In India' },
          'India’s Digital Personal Data Protection Act, 2023 comes into force in stages. We answer the requests it provides for already now, whoever they come from:',
          {
            list: [
              'to learn which information about you we hold, what we do with it and who has received it',
              'to have it corrected, completed or updated',
              'to have it erased',
              'to withdraw your consent as easily as you gave it',
              'to complain to us and receive an answer',
              'to name a person who can use these rights for you in case of death or incapacity',
            ],
          },
          { head: 'In the European Union and the United Kingdom' },
          'If the General Data Protection Regulation applies to you, you also have the right to a copy of your information, to have its use restricted, to receive it in a common electronic format, and to object to its use. We rely on your consent for enquiries, on the steps before a contract where you ask for an offer, and on our legitimate interest in a secure website for server records and protection against misuse.',
          { head: 'How to ask' },
          'Write to us in your own words. We answer within one month. We may ask for a detail that shows the request comes from you. It costs you nothing.',
        ],
      },
      {
        id: 'children',
        title: 'Children and young people',
        text: [
          'The enquiry form is meant for adults. If you are under 18, please ask a parent or teacher to write to us. Children should use the live demonstrations together with a parent or teacher.',
          'We do not knowingly keep information about children. If something has reached us, please tell us and we delete it.',
        ],
      },
      {
        id: 'complaints',
        title: 'If you are not satisfied',
        text: [
          'Please write to us first, so that we can put it right. You can also turn to the authority responsible: in India the Data Protection Board of India, in the European Union the data protection authority of your country, in the United Kingdom the Information Commissioner’s Office.',
        ],
      },
      {
        id: 'changes',
        title: 'Changes to this policy',
        text: [
          'The date at the top shows when this text was last changed. If a change concerns enquiries we already hold, we inform the people concerned before it takes effect. We send you earlier versions when you ask.',
        ],
      },
    ],
  },
  ta: {
    title: 'தனியுரிமைக் கொள்கை',
    lead: 'இந்த இணையதளமும் {brand} முன்னோட்டச் செயலியும் உங்களைப் பற்றிய தகவல்களை எப்படிக் கையாளுகின்றன, நீங்கள் எங்களிடம் எவற்றைக் கேட்கலாம் என்பது பற்றி.',
    short: [
      'இந்த இணையதளம் குக்கீகளை வைப்பதில்லை; விளம்பரம் காட்டுவதில்லை; வருபவர்களைக் கணக்கிடுவதோ பின்தொடர்வதோ இல்லை.',
      'கேமராப் படங்கள் உங்கள் சாதனத்திலேயே கணிக்கப்படுகின்றன; எங்களுக்கு அனுப்பப்படுவதில்லை. செயலியின் இரண்டு வசதிகள் படங்களைச் சாதனத்திலேயே சேமிக்கலாம்: பார்ட்டி முறையும் நடன ஸ்டுடியோவும்.',
      'நீங்கள் ஒரு கோரிக்கை அனுப்பினால், பதிலளிப்பதற்காக நீங்கள் எழுதியதைச் சேமிக்கிறோம்.',
      'உங்களைப் பற்றி எங்களிடம் உள்ளவற்றைக் கேட்டு அறியலாம்; திருத்தச் சொல்லலாம்; நீக்கச் சொல்லலாம்.',
    ],
    parts: [
      {
        id: 'responsible',
        title: 'யார் பொறுப்பு',
        text: [
          'இங்கு விவரிக்கப்படும் தகவல்கள் எதற்காக, எப்படிப் பயன்படுத்தப்படுகின்றன என்பதை {company} முடிவு செய்கிறது. இடம்: {place}. தனியுரிமை பற்றிய கேள்விகளுக்கும் புகார்களுக்கும் நிறுவனர் {founder} பதிலளிப்பார்.',
          { reach: true },
        ],
      },
      {
        id: 'visit',
        title: 'இணையதளத்தைப் பார்க்கும்போது',
        text: [
          'இந்த இணையதளம் ஒரு ஹோஸ்டிங் நிறுவனத்தின் சர்வரில் இயங்குகிறது. எல்லா இணைய சர்வர்களையும் போல, அது ஒவ்வொரு கோரிக்கையையும் பதிவு செய்கிறது: கோரிக்கை வந்த இணைய முகவரி (IP), நேரம், பக்கம், உங்கள் உலாவி தன்னைப் பற்றித் தரும் விவரம். இந்தப் பதிவுகள் பாதுகாப்பிற்கும் பிழைகளைக் கண்டறிவதற்கும் பயன்படுகின்றன. ஹோஸ்டிங் நிறுவனம் தன் வழக்கமான காலத்திற்குப் பின் அவற்றை நீக்குகிறது. நாங்கள் அவற்றை வேறு தகவல்களுடன் இணைப்பதில்லை.',
          'விளம்பரங்கள், பின்தொடரும் குக்கீகள், வருகைப் பகுப்பாய்வு எதையும் நாங்கள் பயன்படுத்துவதில்லை. எழுத்துருக்களும் காட்சிகளும் உடல் அசைவு மென்பொருளும் இந்த இணையதளத்திலிருந்தே வருகின்றன. எனவே நீங்கள் ஒரு பக்கத்தைத் திறப்பது வேறு எந்த நிறுவனத்திற்கும் தெரிவதில்லை.',
          'நீங்கள் தாவலை மூடும் வரை உங்கள் உலாவி இரண்டை நினைவில் வைத்திருக்கும்: இன்னும் அனுப்பாத படிவத்தில் நீங்கள் எழுதியவை, உங்களை இங்கு அழைத்து வந்த விளம்பரம் அல்லது இணையதளம். இரண்டும் உங்கள் உலாவியிலேயே இருக்கும். கோரிக்கையை அனுப்பினால் மட்டுமே அவை எங்களுக்கு வரும்; அதன் பின் வரைவு உலாவியிலிருந்து நீக்கப்படும்.',
        ],
      },
      {
        id: 'enquiries',
        title: 'கோரிக்கை அனுப்பும்போது',
        text: [
          'டெமோ, விலைப்புள்ளி, கூட்டாண்மை, பொதுவான விவரங்கள் ஆகியவற்றைக் கேட்டு அனுப்பும் வணிகக் கோரிக்கைகளுக்கான தனியுரிமைத் தகவல் இந்தப் பகுதியில் உள்ளது.',
          { head: 'நாங்கள் சேமிப்பவை' },
          {
            rows: [
              [
                'உங்களைப் பற்றி',
                'பெயர், நிறுவனம் அல்லது கல்வி நிலையம், உங்கள் துறை (எடுத்துக்காட்டாகப் பள்ளி அல்லது நிகழ்ச்சி ஒருங்கிணைப்பாளர்)',
              ],
              ['தொடர்புக்கு', 'மின்னஞ்சல், தொலைபேசி எண், எந்த வழியில் பதில் வேண்டும் என்பது'],
              ['இடம்', 'நாடு, மாநிலம், நகரம்'],
              ['உங்கள் திட்டம்', 'ஆர்வமுள்ள துறை, தற்போதைய தொழில், இடவசதி, முதலீடு, காலம், உங்கள் செய்தி'],
              [
                'உங்கள் கணக்கீடு',
                'வருவாய்க் கணிப்பானிலிருந்து அனுப்பினால் மட்டும்: வணிக மாதிரி, நீங்கள் இட்ட எண்கள், முடிவுகள்',
              ],
              [
                'படிவம் சேர்ப்பவை',
                'மொழி, எந்தப் பக்கத்திலிருந்து எழுதினீர்கள், உங்களை அழைத்து வந்த விளம்பரம் அல்லது இணையதளம், படிவம் திறந்திருந்த நேரம், நீங்கள் ஒப்புதல் தந்த நேரமும் அதன் பதிப்பும்',
              ],
            ],
          },
          'உங்கள் பெயர், துறை, நாடு, மின்னஞ்சல் அல்லது தொலைபேசி எண் ஆகியவை தேவை. மற்ற அனைத்தும் விருப்பமானவை.',
          { head: 'எதற்காகச் சேமிக்கிறோம்' },
          'உங்களுக்குப் பதிலளிக்கவும், டெமோ அல்லது விலைப்புள்ளியைத் தயாரிக்கவும், தொடர்ந்து வரக்கூடிய திட்டத்தைக் கவனிக்கவும். இந்த முகவரிகளுக்கு விளம்பர மடல்கள் அனுப்புவதில்லை. அவற்றை விற்பதோ வாடகைக்குத் தருவதோ இல்லை.',
          { head: 'உங்கள் ஒப்புதல்' },
          'நீங்கள் ஒப்புதல் தந்த பிறகே படிவம் அனுப்பப்படும். எப்போது வேண்டுமானாலும் எங்களுக்கு எழுதி ஒப்புதலைத் திரும்பப் பெறலாம். அப்போது உங்கள் கோரிக்கையை நீக்கிவிடுவோம்; சட்டப்படி வைத்திருக்க வேண்டியவை மட்டும் விதிவிலக்கு. ஒப்புதலைத் திரும்பப் பெறும் முன் செய்யப்பட்டவை சட்டப்படி செல்லும்.',
          { head: 'யார் பார்க்கிறார்கள்' },
          '{company} நிறுவனத்தில் கோரிக்கைகளுக்குப் பதிலளிப்பவர்கள். உங்கள் கோரிக்கை எங்கள் ஹோஸ்டிங் நிறுவனத்தில் உள்ள இந்த இணையதளத்தின் தரவுத்தளத்தில் சேமிக்கப்படுகிறது; அது பற்றிய அறிவிப்பு எங்கள் அஞ்சல் பெட்டிக்கு மின்னஞ்சலாக வருகிறது. இந்த இரு சேவை நிறுவனங்களும் எங்கள் சார்பாகவே செயல்படுகின்றன. உங்கள் அருகிலுள்ள நிறுவல் நிறுவனம் போன்ற ஒரு கூட்டாளர் உங்களுக்கு உதவக்கூடும் என்றால், எதையும் பகிரும் முன் உங்களிடம் கேட்போம்.',
          { head: 'எவ்வளவு காலம்' },
          'உங்கள் கோரிக்கை தொடர்பாகக் கடைசியாக ஏதாவது நடந்த நாளிலிருந்து அதிகபட்சம் 24 மாதங்கள்; நீங்கள் கேட்டால் அதற்கு முன்பே நீக்குவோம். தானாக அனுப்பப்பட்டவை போலத் தெரியும் செய்திகள் 30 நாட்களில் நீக்கப்படும். ஒப்பந்தம் ஏற்பட்டால், அதன் ஆவணங்கள் வரி, வணிகச் சட்டங்கள் கோரும் காலம் வரை வைக்கப்படும்.',
          { head: 'தவறான பயன்பாட்டைத் தடுத்தல்' },
          'தானியங்கிச் செய்திகளைக் கண்டறிய ஒரு மறைவான புலமும் படிவம் திறந்திருந்த நேரமும் உதவுகின்றன. ஒரே இணைய இணைப்பிலிருந்து குறுகிய நேரத்தில் வரக்கூடிய கோரிக்கைகளின் எண்ணிக்கையையும் சர்வர் கட்டுப்படுத்துகிறது.',
          { head: 'WhatsApp' },
          'நீங்கள் WhatsApp-இல் தொடரத் தேர்ந்தெடுத்தால், உங்கள் குறிப்பு எண்ணுடன் உரையாடல் அந்தச் சேவையில் திறக்கும். அதன் பின் WhatsApp தன் விதிமுறைகளின்படி அந்த உரையாடலைக் கையாளும்.',
        ],
      },
      {
        id: 'camera',
        title: 'கேமரா, படங்கள், குரல்',
        text: [
          'நேரடி டெமோக்கள், நீங்கள் பொத்தானை அழுத்தி உலாவியின் கேள்விக்கு அனுமதி தந்த பிறகே கேமராவைப் பயன்படுத்துகின்றன. உடலின் நிலையை அறிய உங்கள் சாதனத்திலேயே படம் கணிக்கப்பட்டு, உடனே கைவிடப்படுகிறது. அது பதிவு செய்யப்படுவதில்லை; எங்களுக்கு வருவதுமில்லை.',
          'அறைக் காட்சிப் பக்கத்தில் உங்கள் அறையின் படத்தில் ஒரு திரையை வைத்துப் பார்க்கலாம். அந்தப் படம் உங்கள் உலாவியிலேயே கையாளப்படுகிறது; பதிவேற்றப்படுவதில்லை.',
          'செயலி கேமராவையும் ஒலிவாங்கியையும் எப்படிப் பயன்படுத்துகிறது, நிலையம் நடத்துபவர்களும் பள்ளிகளும் மக்களுக்கு எதைத் தெரிவிக்க வேண்டும் என்பவை தனிப் பக்கத்தில் விளக்கப்பட்டுள்ளன.',
          { go: '/camera-privacy/', text: 'கேமரா எப்படிப் பயன்படுத்தப்படுகிறது' },
        ],
      },
      {
        id: 'challenge',
        title: 'வாராந்திரச் சவாலும் பகிரும் இணைப்புகளும்',
        text: [
          'வாராந்திரச் சவாலில் உங்கள் புள்ளிகளைப் பதிவு செய்தால், நீங்கள் தட்டச்சு செய்யும் புனைபெயர், புள்ளிகள், வாரம், நேரம் ஆகியவற்றை எங்கள் சர்வர் சேமிக்கிறது. புனைபெயரும் புள்ளிகளும் அந்த வாரப் பட்டியலில் எல்லோருக்கும் தெரியும். உங்கள் முழுப் பெயரைப் பயன்படுத்த வேண்டாம். மிகையான பதிவுகளைத் தடுக்க, உங்கள் இணைய முகவரியிலிருந்து கணக்கிடப்படும் ஒரு குறியீட்டை சர்வர் அதிகபட்சம் ஒரு நாள் வைத்திருக்கும்; அந்தக் குறியீட்டிலிருந்து முகவரியை அறிய முடியாது. பதிவுகள் எட்டு வாரங்களில் நீக்கப்படும்; நீங்கள் கேட்டால் அதற்கு முன்பே நீக்குவோம்.',
          'நிகழ்ச்சி முடிவுப் பக்கமும் வகுப்புச் செயல்பாடும் எங்களிடம் எதையும் சேமிப்பதில்லை. நீங்கள் எழுதுபவை இணைப்பிலேயே, # குறிக்குப் பின் வைக்கப்படுகின்றன. உலாவிகள் அந்தப் பகுதியை சர்வருக்கு அனுப்புவதில்லை. இணைப்பைப் பெறும் எவரும் அதைப் படிக்கலாம். எனவே உரியவர்களுடன் மட்டும் பகிருங்கள்; முதற்பெயர்களை மட்டும் பயன்படுத்துங்கள்.',
        ],
      },
      {
        id: 'the-app',
        title: 'முன்னோட்டச் செயலி',
        text: [
          'செயலிக்குக் கணக்கு தேவையில்லை. புள்ளிகள், பெயர்கள், படங்கள், பயன்பாட்டு விவரங்கள் எதையும் அது எங்களுக்கு அனுப்புவதில்லை. அமைப்புகளும் புள்ளிகளும் சாதனத்திலேயே இருக்கும்; செயலியை நீக்கினால் அவையும் நீங்கிவிடும். நீங்கள் கேலரியில் சேமித்த வீடியோக்கள் மட்டும் அங்கேயே இருக்கும்.',
          'சாதனத்தில் இணையம் இருந்தால், புதிய பதிப்பு உள்ளதா என்று செயலி தன் பதிவிறக்கப் பக்கத்தில் பார்க்கும். எல்லாப் பதிவிறக்கங்களையும் போல, அந்தக் கோப்பை வழங்கும் நிறுவனத்திற்குச் சாதனத்தின் இணைய முகவரி தெரியவரும். இந்த இணையதளத்திலிருந்து செயலியைப் பதிவிறக்கும்போதும் அப்படியே. அந்த நிறுவனத்தின் முகவரிப் பெயர் பதிவிறக்கப் பொத்தானின் அருகில் உள்ளது.',
        ],
      },
      {
        id: 'providers',
        title: 'எங்களுக்காகச் செயல்படும் நிறுவனங்கள்',
        text: [
          'இணையதளத்திற்கும் தரவுத்தளத்திற்கும் ஒரு ஹோஸ்டிங் நிறுவனம், அஞ்சலுக்கு ஒரு மின்னஞ்சல் சேவை, செயலிக்கு ஒரு கோப்புச் சேவை ஆகியவற்றைப் பயன்படுத்துகிறோம். அவற்றின் தற்போதைய பெயரையும் இடத்தையும் நீங்கள் கேட்டால் சொல்வோம். அவற்றில் சில, தகவல்களை இந்தியாவிற்கு வெளியே கையாளக்கூடும். அவற்றின் பணிக்குத் தேவையானதை மட்டுமே தருகிறோம்.',
          'சட்டம் கட்டாயப்படுத்தும்போது மட்டுமே அரசு அமைப்புகளுக்குத் தகவல் தருவோம்.',
        ],
      },
      {
        id: 'your-rights',
        title: 'உங்கள் உரிமைகள்',
        text: [
          { head: 'இந்தியாவில்' },
          'இந்தியாவின் டிஜிட்டல் தனிநபர் தரவுப் பாதுகாப்புச் சட்டம், 2023 (Digital Personal Data Protection Act) படிப்படியாக நடைமுறைக்கு வருகிறது. அது வழங்கும் பின்வரும் கோரிக்கைகளுக்கு, யாரிடமிருந்து வந்தாலும், இப்போதே பதிலளிக்கிறோம்:',
          {
            list: [
              'உங்களைப் பற்றி எங்களிடம் என்ன உள்ளது, அதை எப்படிப் பயன்படுத்துகிறோம், யாருக்குத் தந்துள்ளோம் என்பதை அறிதல்',
              'அதைத் திருத்துதல், முழுமையாக்குதல், புதுப்பித்தல்',
              'அதை நீக்கச் சொல்லுதல்',
              'ஒப்புதல் தந்த அதே எளிமையுடன் அதைத் திரும்பப் பெறுதல்',
              'எங்களிடம் புகார் அளித்துப் பதில் பெறுதல்',
              'இறப்பு அல்லது இயலாமையின்போது உங்களுக்காக இந்த உரிமைகளைப் பயன்படுத்த ஒருவரை நியமித்தல்',
            ],
          },
          { head: 'ஐரோப்பிய ஒன்றியத்திலும் ஐக்கிய இராச்சியத்திலும்' },
          'பொதுத் தரவுப் பாதுகாப்பு ஒழுங்குமுறை (GDPR) உங்களுக்குப் பொருந்தினால், உங்கள் தகவலின் நகலைப் பெறவும், அதன் பயன்பாட்டைக் கட்டுப்படுத்தவும், வழக்கமான மின்னணு வடிவில் பெறவும், பயன்பாட்டை எதிர்க்கவும் உங்களுக்கு உரிமை உண்டு. கோரிக்கைகளுக்கு உங்கள் ஒப்புதலும், நீங்கள் விலைப்புள்ளி கேட்கும்போது ஒப்பந்தத்திற்கு முந்தைய நடவடிக்கைகளும், சர்வர் பதிவுகளுக்கும் தவறான பயன்பாட்டைத் தடுப்பதற்கும் பாதுகாப்பான இணையதளம் என்ற எங்கள் நியாயமான தேவையும் அடிப்படை.',
          { head: 'எப்படிக் கேட்பது' },
          'உங்கள் சொந்தச் சொற்களில் எங்களுக்கு எழுதுங்கள். ஒரு மாதத்திற்குள் பதிலளிப்போம். கோரிக்கை உங்களிடமிருந்துதான் வருகிறது என்பதைக் காட்டும் ஒரு விவரத்தைக் கேட்கலாம். இதற்குக் கட்டணம் இல்லை.',
        ],
      },
      {
        id: 'children',
        title: 'குழந்தைகளும் இளையோரும்',
        text: [
          'தொடர்புப் படிவம் பெரியவர்களுக்கானது. நீங்கள் 18 வயதிற்குக் குறைவானவர் என்றால், பெற்றோரையோ ஆசிரியரையோ எழுதச் சொல்லுங்கள். நேரடி டெமோக்களைக் குழந்தைகள் பெற்றோர் அல்லது ஆசிரியருடன் சேர்ந்து பயன்படுத்த வேண்டும்.',
          'குழந்தைகளைப் பற்றிய தகவலை நாங்கள் அறிந்தே சேமிப்பதில்லை. அப்படி ஏதாவது எங்களுக்கு வந்திருந்தால் தெரிவியுங்கள்; நீக்கிவிடுவோம்.',
        ],
      },
      {
        id: 'complaints',
        title: 'எங்கள் பதில் நிறைவளிக்கவில்லை என்றால்',
        text: [
          'நாங்கள் சரிசெய்யும் வாய்ப்பிற்காக முதலில் எங்களுக்கு எழுதுங்கள். உரிய அமைப்பையும் அணுகலாம்: இந்தியாவில் இந்தியத் தரவுப் பாதுகாப்பு வாரியம் (Data Protection Board of India), ஐரோப்பிய ஒன்றியத்தில் உங்கள் நாட்டின் தரவுப் பாதுகாப்பு அமைப்பு, ஐக்கிய இராச்சியத்தில் Information Commissioner’s Office.',
        ],
      },
      {
        id: 'changes',
        title: 'இந்தக் கொள்கையில் மாற்றங்கள்',
        text: [
          'இந்த உரை கடைசியாக எப்போது மாற்றப்பட்டது என்பதை மேலே உள்ள தேதி காட்டுகிறது. ஏற்கனவே எங்களிடம் உள்ள கோரிக்கைகளை ஒரு மாற்றம் பாதித்தால், அது நடைமுறைக்கு வரும் முன் உரியவர்களுக்குத் தெரிவிப்போம். முந்தைய பதிப்புகளைக் கேட்டால் அனுப்புவோம்.',
        ],
      },
    ],
  },
};
