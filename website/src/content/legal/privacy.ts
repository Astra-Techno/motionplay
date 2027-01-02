import type { Local } from '../../i18n';
import type { LegalText } from '.';

export const privacy: Local<LegalText> = {
  en: {
    title: 'Privacy policy',
    lead: 'What this website and the {brand} preview app do with information about you, and what you can ask of us.',
    short: [
      {
        counted: false,
        say: 'The website shows no advertising and does not measure or follow its visitors. It sets cookies only when you sign in to an account.',
      },
      {
        counted: true,
        say: 'The website shows no advertising. With your permission, and only then, Google Analytics counts visits. You can take the permission back at any time.',
      },
      'Camera pictures are read on your own device and not sent to us. Two functions of the app can keep pictures on the device: party mode and the dance studio.',
      'When you send an enquiry, we keep what you wrote so that we can answer it.',
      'You can play every game without an account. If you open one, we keep only what it needs, and you can delete it yourself at any time.',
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
          {
            counted: false,
            say: 'We use no advertising, no tracking cookies and no visitor analytics. Typefaces, films and the body tracking software come from this website itself, so opening a page tells no other company that you were here.',
          },
          {
            counted: true,
            say: 'We use no advertising. Typefaces, films and the body tracking software come from this website itself. Only if you have allowed visitor statistics does Google learn that you were here; the next part says what it learns. Without your permission, opening a page tells no other company.',
          },
          'Your browser remembers two things until you close the tab: what you have typed into an enquiry form that is not yet sent, and the campaign or website that brought you here. Both stay in your browser. They reach us only if you send the enquiry, and the draft is then deleted from the browser.',
        ],
      },
      {
        id: 'statistics',
        title: 'Visitor statistics, only if you allow them',
        counted: true,
        text: [
          'We would like to know which pages help people and which do not. For that we use Google Analytics, a service of Google. It is loaded only after you have chosen “Allow”. If you choose “No thanks”, or nothing at all, no request goes to Google and no cookie is set. The website works the same either way.',
          { head: 'What is counted' },
          {
            rows: [
              [
                'Pages',
                'Which page was opened, its title, its language and when, and the page, website or campaign that brought you here, without anything that stands after a ? or # in an address',
              ],
              [
                'Steps',
                'That a download, a WhatsApp link, a demonstration, the calculator or a guide was used, and that an enquiry was sent, with its subject (for example a demonstration for a school)',
              ],
              [
                'Your device',
                'Kind of device, browser, operating system, screen size and language, and the rough area, which Google works out from your internet address',
              ],
              [
                'A number',
                'A random number in a cookie, which tells a second visit from a first one',
              ],
            ],
          },
          'We never send your name, your email address, your phone number, your message or the figures you enter. Camera pictures and the course of a demonstration are not part of it: only that it was started and completed.',
          { head: 'Where nothing is counted' },
          'On the account pages, on the class activity builder and the event results page, and on the pages for the app on a TV there are no statistics, also after you have allowed them elsewhere.',
          { head: 'Who receives it, and for how long' },
          'Google processes the figures on our behalf, also on servers outside India. Google states that Analytics does not store internet addresses. We have switched off advertising functions and the link with Google accounts. The cookies (_ga and one that begins with _ga_) last at most 90 days. The single entries are kept by Google for two months; after that only totals remain.',
          { head: 'Changing your mind' },
          'You can change your choice at any time, here or with “Visitor statistics” at the foot of each page that is counted. If you take a permission back, nothing more is sent and the cookies are deleted. Your browser keeps your choice, with its date, for twelve months; then we ask again. If your browser sends the signal “Global Privacy Control” or “Do Not Track”, we take it as a no and do not ask.',
          { choice: 'Change my choice' },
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
          'The app works without an account. Used that way, it sends us no scores, names or pictures. Settings and scores stay on the device and disappear when the app is removed. Clips that you saved in the gallery remain there.',
          'Today’s app sends us no usage figures. If a later version is to do so, it will ask you first. What they would be is described below.',
          'When the device has internet, the app looks on this website for a newer version. Our hosting provider then records the internet address of the device, as with every visit to the website. The same applies when you download the app here. Versions up to 1.4 look on the page of a file host instead, and that company then sees the address.',
        ],
      },
      {
        id: 'accounts',
        title: 'If you open an account',
        text: [
          'An account is optional. It keeps your players and their progress together on several devices. As long as accounts are not open yet, the website and the app show no way to sign in, and nothing described in this part takes place.',
          { head: 'What we keep' },
          {
            rows: [
              [
                'To recognise you',
                'Your email address, and how you sign in. There is no password.',
              ],
              [
                'If you sign in with Google',
                'Google tells us your email address, your name, the address of your profile picture and a number that stands for your Google account. We do not receive your password, your contacts or anything else from your Google account.',
              ],
              [
                'What you tell us',
                'Your name, your language and your country, if you enter them, and whether you want usage figures or news',
              ],
              [
                'Players',
                'For each player a nickname, a character, and if you choose it an age group. We never ask for a birthday or an email address of a player.',
              ],
              [
                'What was played',
                'Scores, progress, achievements and settings of each player, and a list of rounds with game, time, length, level and result',
              ],
              [
                'Your devices',
                'For each app or browser in which you sign in: a one-way code of a random number that it made for itself, its name and kind, the version of the app, and when it was first and last used',
              ],
              [
                'For your safety',
                'Sign-ins, devices that were signed out and similar events, which you can read in your account. Codes for signing in are kept only in a form from which they cannot be read. To stop misuse, the server counts tries with a one-way code of your internet address, for a day at most.',
              ],
              [
                'Added by us',
                'When you opened the account, which version of the terms applied, your plan (free), groups such as early customers, and the word of a campaign, if you came through a link that has one',
              ],
            ],
          },
          'We never keep camera pictures, sound, the points of your body or your location with an account.',
          { head: 'Why we keep it' },
          'To run the account that you asked for, to keep it safe and to help when you write to us. We send emails that the account needs, such as codes and notes about new sign-ins. News comes only if you have agreed, and you can stop it in your account.',
          { head: 'On this device' },
          'When you sign in on the website, it sets two cookies that only our server can read. They do nothing but keep you signed in, for at most 30 days without a visit, and go when you sign out. If you choose Google, a third one ties your visit there to this browser, for ten minutes. Your browser also keeps the random number mentioned above and a note that somebody signed in here. You can remove both by deleting the data of this website.',
          { head: 'How long' },
          {
            list: [
              'the account, its players and their progress: until you delete them',
              'the list of rounds: until you delete the account. If you delete only a player, the rounds stay without saying whose they were',
              'sign-ins: they end after 30 days without use in a browser and after 90 days in the app, and after a year at the latest. 90 days later we delete what is left of them',
              'the security events in your account: 24 months',
              'codes for signing in: they work for a few minutes, and once, and are deleted a day later',
              'copies of the emails about your account: 90 days',
            ],
          },
          { head: 'Seeing, correcting and taking it with you' },
          'On the account page you can change what you told us and download everything that we keep about your account in one file.',
          { head: 'Deleting it' },
          'You delete the account yourself on the website, also when you no longer have the app. A code to its email address proves that it is yours. Then the account, its players, their progress, the rounds, the devices and the security events are deleted at once. What stays is a note with the random number of the account, the day it was opened and the time of its deletion, without your name or address. If our team ever had to work on the account, for example to pause it, our own log says so under the same number, for 24 months. Our copy of the email that confirms the deletion is deleted within 7 days. Backups of the whole server at the hosting provider are overwritten after its usual period.',
          { go: '/account/delete/', text: 'Delete an account', account: true },
        ],
      },
      {
        id: 'usage',
        title: 'Usage figures, only if you agree',
        text: [
          'Today’s app does not ask and sends none. This part applies from the version that asks whether it may send us usage figures. If you say no, or say nothing, it sends none. You can change your answer at any time.',
          'The figures say that the app was opened, which game was started, finished or left, for how long and, in games that have levels, at which level, whether the camera worked, how smoothly the game ran, why a round was left, how long the app was in use, which command was given by voice and whether it worked (never the words), and which fault occurred. With them go the kind of device and the version of the app. They help us to repair what fails and to see which games people like. Pictures, sound, body points, names and places are never among them.',
          'Instead of your account or device we keep a code that cannot be turned back into either. For a player in an age group under 18 we keep no such code, and only the day instead of the time.',
          'We delete the single figures after 60 days and the list of which codes were active on which day after 400 days. Sums for each day, in which nobody can be found, stay. If you withdraw your consent in your account, or delete the account, we remove its code from what is already there.',
          'We collect these figures ourselves, on our own server. No other company receives them.',
        ],
      },
      {
        id: 'feedback',
        title: 'If you write to us from the app',
        text: [
          'In the app you can rate a game or send us a message. That is voluntary and works without an account. We then receive the rating, what you wrote, what it is about, the game, the language, the kind of device and the version of the app. Facts about the device, such as its screen size, go along only when you say yes after you have seen them.',
          'The message is connected with your account only when you are signed in and ask for an answer. Otherwise nobody can tell who wrote it, so please write no names, addresses or numbers in it. From a child\u2019s profile we take only the rating.',
          'Our team reads the messages and may keep notes of its own on them. We delete a message 24 months after something last happened with it, and together with the account when you delete that.',
        ],
      },
      {
        id: 'providers',
        title: 'Companies that work for us',
        text: [
          'We use a hosting provider for the website and its database, an email provider for our mailbox and for the emails about your account, and a file host from which versions of the app up to 1.4 get their update. We tell you their present names and locations when you ask. Some of them may process information outside India. We give them only what their task needs.',
          {
            counted: true,
            say: 'If you allow visitor statistics, Google also processes those for us.',
          },
          'If you choose to sign in with Google, you do that with Google LLC, under its own terms. Google then learns that you sign in with us. Without that choice, nothing for signing in is loaded from Google.',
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
          'If the General Data Protection Regulation applies to you, you also have the right to a copy of your information, to have its use restricted, to receive it in a common electronic format, and to object to its use. We rely on your consent for enquiries, usage figures, visitor statistics where we use them, and news, on our agreement with you for your account, on the steps before a contract where you ask for an offer, and on our legitimate interest in a secure website for server records and protection against misuse.',
          { head: 'How to ask' },
          'With an account you can do most of it yourself on the account page: see, correct, download and delete.',
          'Otherwise write to us in your own words. We answer within one month. We may ask for a detail that shows the request comes from you. It costs you nothing.',
        ],
      },
      {
        id: 'children',
        title: 'Children and young people',
        text: [
          'This website is written for adults: for people who run, buy or plan something, and for parents and teachers. It has no pages for children, and we do not knowingly count the visits of children.',
          'The enquiry form is meant for adults. If you are under 18, please ask a parent or teacher to write to us. Children should use the live demonstrations together with a parent or teacher.',
          'An account is opened by an adult. Children do not need one and should not open one. They can play without an account, or as a player in the account of a parent or guardian, who decides what is entered. A nickname is enough for that; please do not enter a child’s full name.',
          'Apart from such players we do not knowingly keep information about children. If something else has reached us, for example an account that a child has opened, please tell us and we delete it.',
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
      {
        counted: false,
        say: 'இந்த இணையதளம் விளம்பரம் காட்டுவதில்லை; வருபவர்களைக் கணக்கிடுவதோ பின்தொடர்வதோ இல்லை. நீங்கள் கணக்கில் உள்நுழையும்போது மட்டுமே குக்கீகளை வைக்கும்.',
      },
      {
        counted: true,
        say: 'இந்த இணையதளம் விளம்பரம் காட்டுவதில்லை. நீங்கள் அனுமதித்தால் மட்டுமே Google Analytics வருகைகளைக் கணக்கிடும். அந்த அனுமதியை எப்போது வேண்டுமானாலும் திரும்பப் பெறலாம்.',
      },
      'கேமராப் படங்கள் உங்கள் சாதனத்திலேயே கணிக்கப்படுகின்றன; எங்களுக்கு அனுப்பப்படுவதில்லை. செயலியின் இரண்டு வசதிகள் படங்களைச் சாதனத்திலேயே சேமிக்கலாம்: பார்ட்டி முறையும் நடன ஸ்டுடியோவும்.',
      'நீங்கள் ஒரு கோரிக்கை அனுப்பினால், பதிலளிப்பதற்காக நீங்கள் எழுதியதைச் சேமிக்கிறோம்.',
      'எல்லா விளையாட்டுகளையும் கணக்கு இல்லாமல் விளையாடலாம். கணக்கு தொடங்கினால், அதற்குத் தேவையானதை மட்டுமே சேமிக்கிறோம்; எப்போது வேண்டுமானாலும் நீங்களே அதை நீக்கலாம்.',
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
          {
            counted: false,
            say: 'விளம்பரங்கள், பின்தொடரும் குக்கீகள், வருகைப் பகுப்பாய்வு எதையும் நாங்கள் பயன்படுத்துவதில்லை. எழுத்துருக்களும் காட்சிகளும் உடல் அசைவு மென்பொருளும் இந்த இணையதளத்திலிருந்தே வருகின்றன. எனவே நீங்கள் ஒரு பக்கத்தைத் திறப்பது வேறு எந்த நிறுவனத்திற்கும் தெரிவதில்லை.',
          },
          {
            counted: true,
            say: 'நாங்கள் விளம்பரங்களைப் பயன்படுத்துவதில்லை. எழுத்துருக்களும் காட்சிகளும் உடல் அசைவு மென்பொருளும் இந்த இணையதளத்திலிருந்தே வருகின்றன. பார்வையாளர் புள்ளிவிவரத்தை நீங்கள் அனுமதித்திருந்தால் மட்டுமே உங்கள் வருகை Google-க்குத் தெரியும்; என்ன தெரியும் என்பதை அடுத்த பகுதி சொல்கிறது. உங்கள் அனுமதி இல்லாமல், நீங்கள் ஒரு பக்கத்தைத் திறப்பது வேறு எந்த நிறுவனத்திற்கும் தெரிவதில்லை.',
          },
          'நீங்கள் தாவலை மூடும் வரை உங்கள் உலாவி இரண்டை நினைவில் வைத்திருக்கும்: இன்னும் அனுப்பாத படிவத்தில் நீங்கள் எழுதியவை, உங்களை இங்கு அழைத்து வந்த விளம்பரம் அல்லது இணையதளம். இரண்டும் உங்கள் உலாவியிலேயே இருக்கும். கோரிக்கையை அனுப்பினால் மட்டுமே அவை எங்களுக்கு வரும்; அதன் பின் வரைவு உலாவியிலிருந்து நீக்கப்படும்.',
        ],
      },
      {
        id: 'statistics',
        title: 'பார்வையாளர் புள்ளிவிவரம்: நீங்கள் அனுமதித்தால் மட்டும்',
        counted: true,
        text: [
          'எந்தப் பக்கங்கள் மக்களுக்கு உதவுகின்றன, எவை உதவவில்லை என்பதை அறிய விரும்புகிறோம். அதற்கு Google நிறுவனத்தின் Google Analytics சேவையைப் பயன்படுத்துகிறோம். “அனுமதிக்கிறேன்” என்பதை நீங்கள் தேர்ந்தெடுத்த பிறகே அது ஏற்றப்படும். “வேண்டாம்” என்று தேர்ந்தெடுத்தாலும், எதையும் தேர்ந்தெடுக்காவிட்டாலும், Google-க்கு எந்தக் கோரிக்கையும் போகாது; குக்கீயும் வைக்கப்படாது. இணையதளம் இரு நிலைகளிலும் ஒரே மாதிரி இயங்கும்.',
          { head: 'என்ன கணக்கிடப்படுகிறது' },
          {
            rows: [
              [
                'பக்கங்கள்',
                'எந்தப் பக்கம் எப்போது திறக்கப்பட்டது, அதன் தலைப்பும் மொழியும், எந்தப் பக்கம், இணையதளம் அல்லது விளம்பரத்திலிருந்து வந்தீர்கள் என்பது. முகவரியில் ? அல்லது # குறிக்குப் பின் உள்ள எதுவும் சேர்க்கப்படாது',
              ],
              [
                'செயல்கள்',
                'பதிவிறக்கம், WhatsApp இணைப்பு, டெமோ, கணிப்பான், வழிகாட்டி ஆகியவை பயன்படுத்தப்பட்டன என்பதும், ஒரு கோரிக்கை அனுப்பப்பட்டது என்பதும் அதன் பொருளும் (எடுத்துக்காட்டாக, பள்ளிக்கான டெமோ)',
              ],
              [
                'உங்கள் சாதனம்',
                'சாதனத்தின் வகை, உலாவி, இயங்குதளம், திரையின் அளவு, மொழி, மேலும் உங்கள் இணைய முகவரியிலிருந்து Google கணிக்கும் தோராயமான பகுதி',
              ],
              [
                'ஓர் எண்',
                'குக்கீயில் உள்ள தற்செயலான ஓர் எண்; முதல் வருகையையும் மறு வருகையையும் வேறுபடுத்த உதவுகிறது',
              ],
            ],
          },
          'உங்கள் பெயர், மின்னஞ்சல், தொலைபேசி எண், செய்தி, நீங்கள் உள்ளிடும் எண்கள் ஆகியவற்றை ஒருபோதும் அனுப்புவதில்லை. கேமராப் படங்களும் டெமோ எப்படி நடந்தது என்பதும் இதில் சேராது; அது தொடங்கியது, முடிந்தது என்பது மட்டுமே கணக்கிடப்படும்.',
          { head: 'எங்கு எதுவும் கணக்கிடப்படாது' },
          'கணக்குப் பக்கங்கள், வகுப்புச் செயல்பாட்டுப் பக்கம், நிகழ்ச்சி முடிவுகள் பக்கம், டிவியில் செயலியைப் பெறுவதற்கான பக்கங்கள் ஆகியவற்றில் புள்ளிவிவரம் இல்லை; வேறு பக்கங்களில் நீங்கள் அனுமதித்திருந்தாலும் இல்லை.',
          { head: 'யாருக்குச் செல்கிறது, எவ்வளவு காலம்' },
          'Google இந்த விவரங்களை எங்கள் சார்பாக, இந்தியாவிற்கு வெளியே உள்ள சர்வர்களிலும் கையாளுகிறது. இணைய முகவரிகளை Analytics சேமிப்பதில்லை என்று Google தெரிவிக்கிறது. விளம்பர வசதிகளையும் Google கணக்குகளுடனான இணைப்பையும் நிறுத்தி வைத்திருக்கிறோம். குக்கீகள் (_ga, மேலும் _ga_ எனத் தொடங்கும் ஒன்று) அதிகபட்சம் 90 நாட்கள் இருக்கும். தனித்தனிப் பதிவுகளை Google இரண்டு மாதங்கள் வைத்திருக்கும்; அதன் பின் மொத்த எண்ணிக்கைகள் மட்டுமே இருக்கும்.',
          { head: 'முடிவை மாற்றிக்கொள்ள' },
          'உங்கள் முடிவை எப்போது வேண்டுமானாலும் இங்கேயோ, கணக்கிடப்படும் பக்கங்களின் அடியில் உள்ள “பார்வையாளர் புள்ளிவிவரம்” மூலமோ மாற்றலாம். அனுமதியைத் திரும்பப் பெற்றால், அதன் பின் எதுவும் அனுப்பப்படாது; குக்கீகள் நீக்கப்படும். உங்கள் முடிவையும் அதன் தேதியையும் உங்கள் உலாவி பன்னிரண்டு மாதங்கள் வைத்திருக்கும்; பிறகு மீண்டும் கேட்போம். உங்கள் உலாவி “Global Privacy Control” அல்லது “Do Not Track” என்ற குறிப்பை அனுப்பினால், அதை “வேண்டாம்” என்றே எடுத்துக்கொண்டு கேட்காமல் விடுவோம்.',
          { choice: 'என் முடிவை மாற்ற' },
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
          'செயலி கணக்கு இல்லாமலே இயங்கும். அப்படிப் பயன்படுத்தும்போது புள்ளிகள், பெயர்கள், படங்கள் எதையும் அது எங்களுக்கு அனுப்புவதில்லை. அமைப்புகளும் புள்ளிகளும் சாதனத்திலேயே இருக்கும்; செயலியை நீக்கினால் அவையும் நீங்கிவிடும். நீங்கள் கேலரியில் சேமித்த வீடியோக்கள் மட்டும் அங்கேயே இருக்கும்.',
          'இன்றைய செயலி பயன்பாட்டு விவரங்கள் எதையும் எங்களுக்கு அனுப்புவதில்லை. பிந்தைய பதிப்பு அனுப்புவதாக இருந்தால், முதலில் உங்களைக் கேட்கும். அவை என்னவாக இருக்கும் என்று கீழே விளக்கப்பட்டுள்ளது.',
          'சாதனத்தில் இணையம் இருந்தால், புதிய பதிப்பு உள்ளதா என்று செயலி இந்த இணையதளத்தில் பார்க்கும். இணையதளத்திற்கு வரும் எல்லா வருகைகளையும் போல, சாதனத்தின் இணைய முகவரியை எங்கள் ஹோஸ்டிங் நிறுவனம் பதிவு செய்யும். இங்கிருந்து செயலியைப் பதிவிறக்கும்போதும் அப்படியே. 1.4 வரையிலான பதிப்புகள் மட்டும் வேறொரு கோப்புச் சேவையின் பக்கத்தில் பார்க்கும்; அப்போது அந்த நிறுவனத்திற்கு அந்த முகவரி தெரியவரும்.',
        ],
      },
      {
        id: 'accounts',
        title: 'நீங்கள் கணக்கு தொடங்கினால்',
        text: [
          'கணக்கு விருப்பமானது. வீட்டில் விளையாடுபவர்களையும் அவர்களின் முன்னேற்றத்தையும் பல சாதனங்களில் ஒன்றாக வைத்திருக்க அது உதவுகிறது. கணக்குகள் தொடங்கப்படாத வரை, இணையதளமும் செயலியும் உள்நுழையும் வழியைக் காட்டாது; இந்தப் பகுதியில் சொல்லப்படும் எதுவும் நடக்காது.',
          { head: 'நாங்கள் சேமிப்பவை' },
          {
            rows: [
              ['உங்களை அடையாளம் காண', 'உங்கள் மின்னஞ்சல் முகவரி, நீங்கள் உள்நுழையும் வழி. கடவுச்சொல் கிடையாது.'],
              [
                'Google மூலம் உள்நுழைந்தால்',
                'உங்கள் மின்னஞ்சல் முகவரி, பெயர், சுயவிவரப் படத்தின் இணைய முகவரி, உங்கள் Google கணக்கைக் குறிக்கும் ஓர் எண் ஆகியவற்றை Google எங்களுக்குத் தருகிறது. உங்கள் கடவுச்சொல், தொடர்புகள், Google கணக்கில் உள்ள வேறு எதுவும் எங்களுக்கு வருவதில்லை.',
              ],
              [
                'நீங்கள் சொல்பவை',
                'உள்ளிட்டால், உங்கள் பெயர், மொழி, நாடு; பயன்பாட்டு விவரங்களும் செய்திகளும் வேண்டுமா என்பது',
              ],
              [
                'விளையாடுபவர்கள்',
                'ஒவ்வொருவருக்கும் ஒரு புனைபெயர், ஒரு கதாபாத்திரம்; நீங்கள் தேர்ந்தெடுத்தால் வயதுப் பிரிவு. விளையாடுபவரின் பிறந்த நாளையோ மின்னஞ்சல் முகவரியையோ நாங்கள் கேட்பதே இல்லை.',
              ],
              [
                'விளையாடியவை',
                'ஒவ்வொருவரின் புள்ளிகள், முன்னேற்றம், சாதனைகள், அமைப்புகள்; விளையாட்டு, நேரம், கால அளவு, கடின நிலை, முடிவு ஆகியவற்றுடன் சுற்றுகளின் பட்டியல்',
              ],
              [
                'உங்கள் சாதனங்கள்',
                'நீங்கள் உள்நுழையும் ஒவ்வொரு செயலிக்கும் உலாவிக்கும்: அது தனக்காக உருவாக்கிய தற்செயலான எண்ணின் ஒருவழிக் குறியீடு, அதன் பெயரும் வகையும், செயலியின் பதிப்பு, முதலிலும் கடைசியிலும் பயன்படுத்திய நேரம்',
              ],
              [
                'உங்கள் பாதுகாப்பிற்காக',
                'உள்நுழைவுகள், வெளியேற்றப்பட்ட சாதனங்கள் போன்ற நிகழ்வுகள்; அவற்றை உங்கள் கணக்கில் நீங்களே படிக்கலாம். உள்நுழைவுக் குறியீடுகள், திரும்பப் படிக்க முடியாத வடிவில் மட்டுமே வைக்கப்படுகின்றன. தவறான பயன்பாட்டைத் தடுக்க, உங்கள் இணைய முகவரியின் ஒருவழிக் குறியீட்டைக் கொண்டு முயற்சிகளை சர்வர் எண்ணுகிறது; அதிகபட்சம் ஒரு நாள்.',
              ],
              [
                'நாங்கள் சேர்ப்பவை',
                'கணக்கு தொடங்கிய நேரம், அப்போதைய விதிமுறைகளின் பதிப்பு, உங்கள் திட்டம் (இலவசம்), தொடக்க வாடிக்கையாளர் போன்ற குழுக்கள்; ஒரு விளம்பர இணைப்பின் மூலம் வந்திருந்தால் அதன் பெயர்ச்சொல்',
              ],
            ],
          },
          'கேமராப் படங்கள், ஒலி, உடலின் புள்ளிகள், உங்கள் இருப்பிடம் ஆகியவற்றைக் கணக்குடன் ஒருபோதும் சேமிப்பதில்லை.',
          { head: 'எதற்காகச் சேமிக்கிறோம்' },
          'நீங்கள் கேட்ட கணக்கை நடத்தவும், அதைப் பாதுகாக்கவும், நீங்கள் எழுதும்போது உதவவும். குறியீடுகள், புதிய உள்நுழைவு பற்றிய தகவல் போன்ற கணக்கிற்குத் தேவையான மின்னஞ்சல்களை அனுப்புகிறோம். நீங்கள் ஒப்புக்கொண்டால் மட்டுமே செய்திகள் வரும்; உங்கள் கணக்கில் அவற்றை நிறுத்தலாம்.',
          { head: 'இந்தச் சாதனத்தில்' },
          'இணையதளத்தில் உள்நுழையும்போது, எங்கள் சர்வர் மட்டுமே படிக்கக்கூடிய இரண்டு குக்கீகள் வைக்கப்படுகின்றன. உங்களை உள்நுழைந்த நிலையில் வைத்திருப்பது மட்டுமே அவற்றின் வேலை; வருகை இல்லாமல் அதிகபட்சம் 30 நாட்கள் இருக்கும்; வெளியேறினால் நீங்கிவிடும். Google-ஐத் தேர்ந்தெடுத்தால், அந்த வருகையை இந்த உலாவியுடன் இணைக்க மூன்றாவது குக்கீ பத்து நிமிடங்கள் இருக்கும். மேலே சொன்ன தற்செயலான எண்ணையும், இங்கே யாரோ உள்நுழைந்தார் என்ற குறிப்பையும் உலாவி வைத்திருக்கும். இந்த இணையதளத்தின் தரவை உலாவியில் அழித்தால் இரண்டும் நீங்கிவிடும்.',
          { head: 'எவ்வளவு காலம்' },
          {
            list: [
              'கணக்கு, விளையாடுபவர்கள், அவர்களின் முன்னேற்றம்: அவற்றை நீங்கள் நீக்கும் வரை',
              'சுற்றுகளின் பட்டியல்: கணக்கை நீக்கும் வரை. ஒரு விளையாடுபவரை மட்டும் நீக்கினால், யாருடையவை என்ற விவரம் இல்லாமல் சுற்றுகள் இருக்கும்',
              'உள்நுழைவுகள்: பயன்படுத்தாவிட்டால் உலாவியில் 30 நாட்களிலும் செயலியில் 90 நாட்களிலும் முடியும்; எப்படியும் ஓர் ஆண்டில் முடியும். மீதமுள்ள விவரங்கள் 90 நாட்களுக்குப் பின் நீக்கப்படும்',
              'உங்கள் கணக்கில் உள்ள பாதுகாப்பு நிகழ்வுகள்: 24 மாதங்கள்',
              'உள்நுழைவுக் குறியீடுகள்: சில நிமிடங்கள் மட்டும், ஒரே ஒரு முறை செல்லும்; ஒரு நாளுக்குப் பின் நீக்கப்படும்',
              'உங்கள் கணக்கைப் பற்றிய மின்னஞ்சல்களின் நகல்கள்: 90 நாட்கள்',
            ],
          },
          { head: 'பார்க்க, திருத்த, எடுத்துச் செல்ல' },
          'கணக்குப் பக்கத்தில் நீங்கள் சொன்னவற்றை மாற்றலாம்; உங்கள் கணக்கைப் பற்றி எங்களிடம் உள்ள அனைத்தையும் ஒரே கோப்பில் பதிவிறக்கலாம்.',
          { head: 'நீக்குதல்' },
          'செயலி உங்களிடம் இல்லாவிட்டாலும், இணையதளத்தில் நீங்களே கணக்கை நீக்கலாம். அதன் மின்னஞ்சல் முகவரிக்கு வரும் குறியீடு அது உங்களுடையது என்பதை உறுதி செய்கிறது. பின் கணக்கு, விளையாடுபவர்கள், அவர்களின் முன்னேற்றம், சுற்றுகள், சாதனங்கள், பாதுகாப்பு நிகழ்வுகள் அனைத்தும் உடனே நீக்கப்படும். கணக்கின் தற்செயலான எண், அது தொடங்கிய நாள், நீக்கப்பட்ட நேரம் ஆகியவற்றுடன் ஒரு குறிப்பு மட்டும் இருக்கும்; அதில் உங்கள் பெயரோ முகவரியோ இருக்காது. எங்கள் குழு அந்தக் கணக்கை நிறுத்தி வைத்தது போன்ற ஏதாவது செய்திருந்தால், அதே எண்ணுடன் எங்கள் பதிவேட்டில் 24 மாதங்கள் இருக்கும். நீக்கத்தை உறுதி செய்யும் மின்னஞ்சலின் எங்கள் நகல் 7 நாட்களுக்குள் நீக்கப்படும். ஹோஸ்டிங் நிறுவனத்தில் உள்ள முழு சர்வரின் காப்புப் பிரதிகளின் மேல், அதன் வழக்கமான காலத்திற்குப் பின் புதியவை எழுதப்படும்.',
          { go: '/account/delete/', text: 'கணக்கை நீக்க', account: true },
        ],
      },
      {
        id: 'usage',
        title: 'பயன்பாட்டு விவரங்கள், நீங்கள் ஒப்புக்கொண்டால் மட்டும்',
        text: [
          'இன்றைய செயலி இதைக் கேட்பதில்லை; எதையும் அனுப்புவதும் இல்லை. பயன்பாட்டு விவரங்களை அனுப்பலாமா என்று கேட்கும் பதிப்பிலிருந்து இந்தப் பகுதி பொருந்தும். நீங்கள் வேண்டாம் என்றாலோ பதில் சொல்லாவிட்டாலோ எதுவும் அனுப்பப்படாது. உங்கள் பதிலை எப்போது வேண்டுமானாலும் மாற்றலாம்.',
          'செயலி திறக்கப்பட்டது, எந்த விளையாட்டு தொடங்கப்பட்டது, முடிக்கப்பட்டது அல்லது பாதியில் நிறுத்தப்பட்டது, எவ்வளவு நேரம், நிலைகள் உள்ள விளையாட்டுகளில் எந்தக் கடின நிலையில், கேமரா இயங்கியதா, விளையாட்டு எவ்வளவு சீராக ஓடியது, ஒரு சுற்று ஏன் பாதியில் நின்றது, செயலி எவ்வளவு நேரம் பயன்படுத்தப்பட்டது, குரலில் எந்தக் கட்டளை தரப்பட்டது, அது நடந்ததா (சொன்ன சொற்கள் ஒருபோதும் இல்லை), என்ன பிழை ஏற்பட்டது என்பவற்றை அவை சொல்கின்றன. சாதனத்தின் வகையும் செயலியின் பதிப்பும் உடன் வரும். பிழைகளைச் சரிசெய்யவும் மக்கள் விரும்பும் விளையாட்டுகளை அறியவும் அவை உதவுகின்றன. படங்கள், ஒலி, உடலின் புள்ளிகள், பெயர்கள், இடங்கள் அவற்றில் ஒருபோதும் இருக்காது.',
          'உங்கள் கணக்கு அல்லது சாதனத்திற்குப் பதிலாக, அவற்றைத் திரும்ப அறிய முடியாத ஒரு குறியீட்டை வைக்கிறோம். 18 வயதிற்குக் கீழான வயதுப் பிரிவில் உள்ளவர் விளையாடினால் அந்தக் குறியீடும் இல்லை; நேரத்திற்குப் பதிலாக நாள் மட்டுமே வைக்கப்படும்.',
          'தனித்தனி விவரங்களை 60 நாட்களுக்குப் பிறகும், எந்தக் குறியீடு எந்த நாளில் பயன்பாட்டில் இருந்தது என்ற பட்டியலை 400 நாட்களுக்குப் பிறகும் நீக்குகிறோம். யாரையும் கண்டறிய முடியாத தினசரிக் கூட்டுத்தொகைகள் மட்டும் இருக்கும். உங்கள் கணக்கில் ஒப்புதலைத் திரும்பப் பெற்றாலோ கணக்கை நீக்கினாலோ, ஏற்கனவே உள்ளவற்றிலிருந்து அதன் குறியீட்டை அகற்றுவோம்.',
          'இந்த விவரங்களை நாங்களே, எங்கள் சொந்த சர்வரில் சேகரிக்கிறோம். வேறு எந்த நிறுவனத்திற்கும் அவை செல்வதில்லை.',
        ],
      },
      {
        id: 'feedback',
        title: 'செயலியிலிருந்து எங்களுக்கு எழுதினால்',
        text: [
          'செயலியில் ஒரு விளையாட்டுக்கு மதிப்பீடு தரலாம் அல்லது எங்களுக்குச் செய்தி அனுப்பலாம். இது உங்கள் விருப்பம்; கணக்கு தேவையில்லை. உங்கள் மதிப்பீடு, நீங்கள் எழுதியது, அது எதைப் பற்றியது, விளையாட்டு, மொழி, சாதனத்தின் வகை, செயலியின் பதிப்பு ஆகியவை எங்களுக்கு வரும். திரையின் அளவு போன்ற சாதன விவரங்கள், அவற்றைப் பார்த்த பிறகு நீங்கள் சம்மதித்தால் மட்டுமே உடன் வரும்.',
          'நீங்கள் உள்நுழைந்து, பதில் வேண்டும் என்று கேட்டால் மட்டுமே செய்தி உங்கள் கணக்குடன் இணைக்கப்படும். மற்றபடி யார் எழுதினார் என்று யாராலும் அறிய முடியாது; எனவே பெயர்கள், முகவரிகள், எண்களை எழுத வேண்டாம். குழந்தையின் பக்கத்திலிருந்து மதிப்பீட்டை மட்டுமே பெறுகிறோம்.',
          'எங்கள் குழு செய்திகளைப் படிக்கிறது; தனது குறிப்புகளையும் வைத்திருக்கலாம். ஒரு செய்தியில் கடைசியாக ஏதாவது நடந்து 24 மாதங்களுக்குப் பிறகு அதை நீக்குகிறோம். நீங்கள் கணக்கை நீக்கினால் அதனுடன் செய்தியும் நீக்கப்படும்.',
        ],
      },
      {
        id: 'providers',
        title: 'எங்களுக்காகச் செயல்படும் நிறுவனங்கள்',
        text: [
          'இணையதளத்திற்கும் தரவுத்தளத்திற்கும் ஒரு ஹோஸ்டிங் நிறுவனம், எங்கள் அஞ்சலுக்கும் உங்கள் கணக்கைப் பற்றிய மின்னஞ்சல்களுக்கும் ஒரு மின்னஞ்சல் சேவை, செயலிக்கு ஒரு கோப்புச் சேவை ஆகியவற்றைப் பயன்படுத்துகிறோம். அவற்றின் தற்போதைய பெயரையும் இடத்தையும் நீங்கள் கேட்டால் சொல்வோம். அவற்றில் சில, தகவல்களை இந்தியாவிற்கு வெளியே கையாளக்கூடும். அவற்றின் பணிக்குத் தேவையானதை மட்டுமே தருகிறோம்.',
          {
            counted: true,
            say: 'பார்வையாளர் புள்ளிவிவரத்தை நீங்கள் அனுமதித்தால், அந்த விவரங்களையும் Google எங்களுக்காகக் கையாளும்.',
          },
          'நீங்கள் Google மூலம் உள்நுழையத் தேர்ந்தெடுத்தால், அது Google LLC நிறுவனத்தின் விதிமுறைகளின்படி நடக்கும். நீங்கள் எங்களிடம் உள்நுழைவது அப்போது Google-க்குத் தெரியவரும். அதைத் தேர்ந்தெடுக்காவிட்டால், உள்நுழைவுக்காக Google-இலிருந்து எதுவும் ஏற்றப்படாது.',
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
          'பொதுத் தரவுப் பாதுகாப்பு ஒழுங்குமுறை (GDPR) உங்களுக்குப் பொருந்தினால், உங்கள் தகவலின் நகலைப் பெறவும், அதன் பயன்பாட்டைக் கட்டுப்படுத்தவும், வழக்கமான மின்னணு வடிவில் பெறவும், பயன்பாட்டை எதிர்க்கவும் உங்களுக்கு உரிமை உண்டு. கோரிக்கைகள், பயன்பாட்டு விவரங்கள், பயன்படுத்தும் இடங்களில் பார்வையாளர் புள்ளிவிவரம், செய்திகள் ஆகியவற்றுக்கு உங்கள் ஒப்புதலும், உங்கள் கணக்கிற்கு உங்களுடனான ஒப்பந்தமும், நீங்கள் விலைப்புள்ளி கேட்கும்போது ஒப்பந்தத்திற்கு முந்தைய நடவடிக்கைகளும், சர்வர் பதிவுகளுக்கும் தவறான பயன்பாட்டைத் தடுப்பதற்கும் பாதுகாப்பான இணையதளம் என்ற எங்கள் நியாயமான தேவையும் அடிப்படை.',
          { head: 'எப்படிக் கேட்பது' },
          'கணக்கு இருந்தால், பெரும்பாலானவற்றைக் கணக்குப் பக்கத்தில் நீங்களே செய்யலாம்: பார்க்கலாம், திருத்தலாம், பதிவிறக்கலாம், நீக்கலாம்.',
          'இல்லையென்றால் உங்கள் சொந்தச் சொற்களில் எங்களுக்கு எழுதுங்கள். ஒரு மாதத்திற்குள் பதிலளிப்போம். கோரிக்கை உங்களிடமிருந்துதான் வருகிறது என்பதைக் காட்டும் ஒரு விவரத்தைக் கேட்கலாம். இதற்குக் கட்டணம் இல்லை.',
        ],
      },
      {
        id: 'children',
        title: 'குழந்தைகளும் இளையோரும்',
        text: [
          'இந்த இணையதளம் பெரியவர்களுக்காக எழுதப்பட்டது: ஒரு தொழிலை நடத்துபவர்கள், வாங்குபவர்கள், திட்டமிடுபவர்கள், பெற்றோர், ஆசிரியர்கள். குழந்தைகளுக்கான பக்கங்கள் இதில் இல்லை; எந்தக் குழந்தையின் வருகையையும் நாங்கள் அறிந்தே கணக்கிடுவதில்லை.',
          'தொடர்புப் படிவம் பெரியவர்களுக்கானது. நீங்கள் 18 வயதிற்குக் குறைவானவர் என்றால், பெற்றோரையோ ஆசிரியரையோ எழுதச் சொல்லுங்கள். நேரடி டெமோக்களைக் குழந்தைகள் பெற்றோர் அல்லது ஆசிரியருடன் சேர்ந்து பயன்படுத்த வேண்டும்.',
          'கணக்கைப் பெரியவர் தொடங்க வேண்டும். குழந்தைகளுக்குக் கணக்கு தேவையில்லை; அவர்கள் தொடங்கவும் கூடாது. கணக்கு இல்லாமல் விளையாடலாம், அல்லது பெற்றோர் அல்லது பாதுகாவலரின் கணக்கில் சேர்ந்து விளையாடலாம்; எதை உள்ளிடுவது என்பதை அவரே முடிவு செய்கிறார். அதற்குப் புனைபெயர் போதும்; குழந்தையின் முழுப் பெயரை உள்ளிட வேண்டாம்.',
          'அப்படிச் சேர்க்கப்பட்டவர்களைத் தவிர, குழந்தைகளைப் பற்றிய தகவலை நாங்கள் அறிந்தே சேமிப்பதில்லை. ஒரு குழந்தை தொடங்கிய கணக்கு போன்ற வேறு ஏதாவது எங்களுக்கு வந்திருந்தால் தெரிவியுங்கள்; நீக்கிவிடுவோம்.',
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
