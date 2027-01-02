import type { GuideText } from '.';
import type { Local } from '../../i18n';

export const guide: Local<GuideText> = {
  en: {
    title: 'Kinect and Nex Playground alternatives compared',
    answer: [
      'Microsoft no longer makes Kinect, and Nex Playground is not officially sold in India. For several players at once, Nintendo Switch is another way, with controllers in the hand. Active Arcade needs only a phone or tablet. {brand} uses an Android TV and an Android phone you may already have, but one person plays at a time and the app is still a preview.',
    ],
    alt: 'Motion Warriors, one of our games: two cartoon fighters in an arena, one of them throwing fire',
    parts: [
      {
        id: 'buy',
        title: 'What do you have to buy, and what does it cost?',
        text: [
          'We make {brand}, so we are not neutral. That is why everything about the others comes from their own pages. The prices were read on 2 January 2027 and are those of the makers’ shops in the USA, unless it says otherwise. Duty, shipping and tax are not in them.',
          {
            table: {
              caption: 'If you have a TV and nothing else',
              head: ['', 'What you need to buy', 'Price', 'Players at once'],
              rows: [
                [
                  'Kinect',
                  'A sensor, most likely a used one, and the console or PC it fits',
                  'No longer made, neither for Windows [1] nor for Xbox One [19]. So there is no new price',
                  'We could not read it on Microsoft’s pages',
                ],
                [
                  'Nex Playground',
                  'The box. It comes with five games. A pass opens more than 60',
                  'US$299 [2]. The pass US$89 for 12 months or US$49 for 3 months [3]. In the UK £215 in a sale, before that £269.99 [4]',
                  'Up to 4 [5], fewer in some games [22]',
                ],
                [
                  'Active Arcade',
                  'A phone or tablet, if you have none, and a cable to the TV',
                  'Free, with no purchases in the app [6]',
                  'One, in some games two [6]',
                ],
                [
                  'Nintendo Switch with Switch Sports',
                  'The console and the game. For more players also more controllers',
                  'Console US$299.99 [7], game US$39.99 [8]',
                  '1 to 4 [8]',
                ],
                [
                  'Nintendo Switch 2 with a camera',
                  'The console, a camera, and a game that uses it, such as Super Mario Party Jamboree with Jamboree TV',
                  'Console US$499.99 [9], camera US$54.99 when it was announced in 2025 [10], game US$79.99 [11]',
                  '1 to 4 [11]',
                ],
                [
                  '{brand}',
                  'An Android TV or Android TV device, and an Android phone, if you have none',
                  'The app is free today. TV and phone are not in that price',
                  'One. The others take turns',
                ],
              ],
            },
          },
          'If you have both devices already, you can [download the app](/download/) and see for yourself before you spend anything.',
        ],
      },
      {
        id: 'use',
        title: 'India, internet, space and public use',
        text: [
          {
            table: {
              caption: 'Sold in India, and allowed in public?',
              head: ['', 'Sold in India', 'Public or commercial use'],
              rows: [
                ['Kinect', 'No longer made', 'Not found'],
                [
                  'Nex Playground',
                  'Not listed. Sold in the USA, Canada, Germany, the UK and Ireland [12]',
                  'No. “Personal, non-commercial use” only [15]',
                ],
                ['Active Arcade', 'Listed in the Indian App Store [16]', 'Not found'],
                [
                  'Nintendo Switch and Switch 2',
                  'India is not among Nintendo’s regional sites [17]. We found no word on official sellers',
                  'No. For Switch 2 in the Americas personal, non-commercial use only [18]. For Switch in Singapore no commercial purpose [21]',
                ],
                [
                  '{brand}',
                  'Yes, as a download from this website',
                  'With a written agreement first',
                ],
              ],
            },
          },
          {
            table: {
              caption: 'Internet and free floor',
              head: ['', 'Internet', 'Free floor'],
              rows: [
                ['Kinect', 'Not found', 'Not found'],
                [
                  'Nex Playground',
                  'For set-up, downloads and updates. After that it plays without [13]',
                  'About 6 x 6 feet, or 1.8 x 1.8 m [14]',
                ],
                [
                  'Active Arcade',
                  'Needed to download it. More is not stated',
                  'Not stated. The camera has to see the whole body [6]',
                ],
                [
                  'Nintendo Switch and Switch 2',
                  'For playing online, with a paid membership [8]',
                  'Not stated on the pages we read',
                ],
                ['{brand}', 'For the download and updates. The games run without', 'About 3 x 3 m'],
              ],
            },
          },
          '“Not found” means that we did not find it on the maker’s pages we could open. It does not mean that there is no answer.',
        ],
      },
      {
        id: 'better',
        title: 'Where the others are better',
        text: [
          {
            list: [
              'Nex Playground is one finished device, with a remote, a warranty where it is sold, and characters that children know, such as Bluey and Elmo [22]. Up to four can play at once, on less floor than we need. Its maker also states a child privacy certification [13].',
              'Nintendo Switch has sensors in the hand. They feel the angle of a racket, which one camera can only estimate. The choice of other games is large.',
              'Active Arcade runs on iPhone and iPad. Our app does not.',
            ],
          },
          { head: 'And where {brand} is weaker' },
          {
            list: [
              'One person plays at a time, in every game.',
              'The app is a preview. You install it by hand, and it is in no app store.',
              'It asks for more floor, about 3 by 3 metres.',
              'We have tried it on only a few TVs and phones, so yours may be the first of its kind.',
              'There are {games} games and no famous characters.',
            ],
          },
          'What speaks for it: nothing has to be imported, three of the games can show Tamil, there is a cricket game and a quiz answered by moving, and you can [ask us about use in a business](/business/).',
        ],
      },
      {
        id: 'which',
        title: 'Which one suits you?',
        text: [
          {
            table: {
              caption: 'By situation',
              head: ['Your situation', 'Look at', 'Because'],
              rows: [
                [
                  'You live where Nex Playground is sold, and two to four children want to play together',
                  'Nex Playground',
                  'Made for just that',
                ],
                [
                  'You are in India, with an Android TV and an Android phone',
                  '{brand}',
                  'Nothing to buy for a try',
                ],
                [
                  'The family has iPhones only',
                  'Active Arcade',
                  'It runs on them, and the picture goes to the TV by cable or AirPlay',
                ],
                [
                  'You also want long games with a controller',
                  'Nintendo Switch',
                  'Motion games are only a part of what it does',
                ],
                [
                  'Your old Kinect still works',
                  'Keep it',
                  'While console and sensor run, there is no need to replace them',
                ],
                [
                  'You want to charge players or run a stall',
                  '{brand}, after an agreement with us',
                  'The terms of Nex and Nintendo leave commercial use out',
                ],
              ],
            },
          },
          'Not sure about your TV? [The ways to play motion games on a TV](/guides/how-to-play-motion-games-on-tv/) sorts them by the set you have.',
        ],
      },
      {
        id: 'kinect',
        title: 'Can I still use an old Kinect?',
        text: [
          'On the console it was made for, yes, as long as both work. On a PC it has become difficult. Microsoft’s moderator wrote in December 2025 that Windows 11 does not officially support Kinect for Xbox One. It may still run, with Microsoft’s old software for it and an official adapter [19]. We would not buy one for that today.',
          {
            note: 'Kinect, Xbox, Nex Playground, Active Arcade and Nintendo Switch are names of their owners. {brand} is not connected with them. The facts come from their own pages, read on 2 January 2027.',
          },
        ],
      },
    ],
    questions: [
      {
        q: 'Should I import a Nex Playground to India?',
        a: 'Think about repairs first. Its maker ships from its own shop only within the USA, and its warranty covers purchases from official sellers in the countries where it is officially sold [20]. For anything that breaks in India you would be on your own.',
      },
      {
        q: 'Can I connect a Kinect sensor to {brand}?',
        a: 'No. The app uses the ordinary camera of an Android phone or tablet and has no support for Kinect.',
      },
      {
        q: 'Is Active Arcade still looked after?',
        a: 'We cannot tell. It is listed in the App Store, but the only year on that page is 2021 [6]. It is free, so a try costs nothing.',
      },
    ],
    next: [
      [
        '/guides/how-to-play-motion-games-on-tv/',
        'Motion games on your TV',
        'Which way works with the TV you have',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        'What you need for {brand}',
        'And how to test what you own',
      ],
      ['/experiences/', 'Our {games} games', 'Movement, length, space and language'],
      ['/business/', 'Use in a business', 'The models, and what they need'],
    ],
    sources: [
      {
        name: 'Microsoft Q&A, answer on the end of Kinect for Windows',
        url: 'https://learn.microsoft.com/en-us/answers/questions/396575/is-kinect-2-dead-is-there-any-support-will-it-work',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, shop (USA)',
        url: 'https://www.nexplayground.com/shop/nex-playground',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, Play Pass',
        url: 'https://www.nexplayground.com/play-pass',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, shop (United Kingdom)',
        url: 'https://www.nexplayground.com/en-gb/shop/nex-playground',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, how it works',
        url: 'https://www.nexplayground.com/how-it-works',
        read: '2027-01-02',
      },
      {
        name: 'Active Arcade in the App Store (USA)',
        url: 'https://apps.apple.com/us/app/id1553158383',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch, store page (USA)',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-117972-3/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch Sports, store page (USA)',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-sports-switch/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo, new price of Switch 2 in the USA',
        url: 'https://www.nintendo.com/us/whatsnew/price-revision-for-nintendo-switch-2-system/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo, prices of Switch 2 accessories, April 2025',
        url: 'https://www.nintendo.com/us/whatsnew/nintendo-maintains-nintendo-switch-2-pricing-retail-pre-orders-to-begin-april-24-in-u-s/',
        read: '2027-01-02',
      },
      {
        name: 'Super Mario Party Jamboree with Jamboree TV, store page (USA)',
        url: 'https://www.nintendo.com/us/store/products/super-mario-party-jamboree-nintendo-switch-2-edition-plus-jamboree-tv-switch-2/',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, where to buy',
        url: 'https://support.nexplayground.com/en/articles/13146847-where-can-i-buy-nex-playground',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, safety and privacy',
        url: 'https://www.nexplayground.com/safety-privacy',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, distance and play area',
        url: 'https://support.nexplayground.com/en/articles/13146545-operating-conditions-player-distance-play-area-device-placement',
        read: '2027-01-02',
      },
      {
        name: 'Nex, terms of service',
        url: 'https://www.nex.inc/content/legal/terms',
        read: '2027-01-02',
      },
      {
        name: 'Active Arcade in the App Store (India)',
        url: 'https://apps.apple.com/in/app/active-arcade/id1553158383',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo, regional sites',
        url: 'https://www.nintendo.com/region-selector/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch 2, user agreement (Americas)',
        url: 'https://en-americas-support.nintendo.com/app/answers/detail/a_id/68586/',
        read: '2027-01-02',
      },
      {
        name: 'Microsoft Q&A, Kinect for Xbox One and Windows 11',
        url: 'https://learn.microsoft.com/en-us/answers/questions/5650924/is-xbox-one-kinect-supported-in-win11',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, shipping and warranty',
        url: 'https://support.nexplayground.com/en/articles/13146901-do-you-ship-internationally',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch, software licence (Singapore)',
        url: 'https://www.nintendo.com/sg/support/switch/eula/usage_policy.html',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, games',
        url: 'https://www.nexplayground.com/games',
        read: '2027-01-02',
      },
    ],
  },
  ta: {
    title: 'Kinect, Nex Playground-க்கு மாற்று என்ன? ஓர் ஒப்பீடு',
    answer: [
      'Kinect தயாரிப்பை Microsoft நிறுத்திவிட்டது; Nex Playground இந்தியாவில் அதிகாரப்பூர்வமாக விற்கப்படுவதில்லை. பலர் ஒரே நேரத்தில் விளையாட Nintendo Switch ஒரு வழி; அதில் கையில் கன்ட்ரோலர் இருக்கும். Active Arcade-க்கு ஒரு ஃபோனோ டேப்லெட்டோ போதும். {brand} உங்களிடம் ஏற்கெனவே இருக்கக்கூடிய Android TV-யையும் ஃபோனையும் பயன்படுத்துகிறது; ஆனால் ஒரு நேரத்தில் ஒருவரே விளையாடலாம், செயலியும் இன்னும் முன்னோட்டப் பதிப்பே.',
    ],
    alt: 'எங்கள் விளையாட்டுகளில் ஒன்றான Motion Warriors: அரங்கில் இரண்டு கார்ட்டூன் வீரர்கள், ஒருவர் நெருப்பை வீசுகிறார்',
    parts: [
      {
        id: 'buy',
        title: 'எதை வாங்க வேண்டும், எவ்வளவு ஆகும்?',
        text: [
          '{brand} எங்களுடையது; அதனால் நாங்கள் நடுநிலையானவர்கள் அல்ல. எனவேதான் மற்றவற்றைப் பற்றிய எல்லாத் தகவல்களையும் அவற்றின் தயாரிப்பாளர்களின் பக்கங்களிலிருந்தே எடுத்திருக்கிறோம். விலைகள் 2027 ஜனவரி 2 அன்று பார்த்தவை; வேறு நாடு குறிப்பிடப்படாவிட்டால் அவை அமெரிக்க விலைகள். சுங்கம், அனுப்பும் செலவு, வரி இவற்றில் சேரவில்லை.',
          {
            table: {
              caption: 'உங்களிடம் டிவி மட்டுமே இருந்தால்',
              head: ['', 'வாங்க வேண்டியது', 'விலை', 'ஒரே நேரத்தில் எத்தனை பேர்'],
              rows: [
                [
                  'Kinect',
                  'ஒரு சென்சார், பெரும்பாலும் ஏற்கெனவே பயன்படுத்தியது; அதற்கேற்ற கன்சோல் அல்லது கணினி',
                  'Windows-க்கானதும் [1] Xbox One-க்கானதும் [19] இப்போது தயாரிக்கப்படுவதில்லை; அதனால் புதியதற்கு விலை இல்லை',
                  'Microsoft பக்கங்களில் எங்களால் படிக்க முடியவில்லை',
                ],
                [
                  'Nex Playground',
                  'அந்தப் பெட்டி. ஐந்து விளையாட்டுகள் அதனுடன் வரும்; சந்தா எடுத்தால் 60-க்கும் மேல்',
                  'US$299 [2]. சந்தா 12 மாதங்களுக்கு US$89, 3 மாதங்களுக்கு US$49 [3]. பிரிட்டனில் தள்ளுபடியில் £215; அதற்கு முன் £269.99 [4]',
                  'நால்வர் வரை [5]; சிலவற்றில் குறைவு [22]',
                ],
                [
                  'Active Arcade',
                  'இல்லையென்றால் ஒரு ஃபோன் அல்லது டேப்லெட்; டிவிக்கு ஒரு கேபிள்',
                  'இலவசம்; செயலிக்குள் வாங்க எதுவும் இல்லை [6]',
                  'ஒருவர்; சிலவற்றில் இருவர் [6]',
                ],
                [
                  'Nintendo Switch, Switch Sports விளையாட்டுடன்',
                  'கன்சோலும் விளையாட்டும்; பலர் விளையாடக் கூடுதல் கன்ட்ரோலர்கள்',
                  'கன்சோல் US$299.99 [7], விளையாட்டு US$39.99 [8]',
                  '1 முதல் 4 பேர் [8]',
                ],
                [
                  'Nintendo Switch 2, கேமராவுடன்',
                  'கன்சோல், ஒரு கேமரா, அதைப் பயன்படுத்தும் ஒரு விளையாட்டு; உதாரணம்: Super Mario Party Jamboree, Jamboree TV உடன்',
                  'கன்சோல் US$499.99 [9]; கேமரா 2025-இல் அறிவிக்கப்பட்டபோது US$54.99 [10]; விளையாட்டு US$79.99 [11]',
                  '1 முதல் 4 பேர் [11]',
                ],
                [
                  '{brand}',
                  'இல்லையென்றால் ஓர் Android TV அல்லது Android TV சாதனமும், ஓர் Android ஃபோனும்',
                  'செயலி இன்று இலவசம். டிவியும் ஃபோனும் அதில் சேராது',
                  'ஒருவர்; மற்றவர்கள் முறை மாற்றி',
                ],
              ],
            },
          },
          'இரண்டு சாதனங்களும் உங்களிடம் இருந்தால், எதையும் செலவழிக்கும் முன் [செயலியைப் பதிவிறக்கி](/download/) நீங்களே பார்த்துவிடலாம்.',
        ],
      },
      {
        id: 'use',
        title: 'இந்தியா, இணையம், இடம், பொதுப் பயன்பாடு',
        text: [
          {
            table: {
              caption: 'இந்தியாவில் கிடைக்குமா, பொது இடத்தில் பயன்படுத்தலாமா?',
              head: ['', 'இந்தியாவில் விற்பனை', 'பொது, வணிகப் பயன்பாடு'],
              rows: [
                ['Kinect', 'இப்போது தயாரிக்கப்படுவதில்லை', 'தகவல் கிடைக்கவில்லை'],
                [
                  'Nex Playground',
                  'பட்டியலில் இல்லை. அமெரிக்கா, கனடா, ஜெர்மனி, பிரிட்டன், அயர்லாந்து ஆகியவற்றில் விற்கப்படுகிறது [12]',
                  'முடியாது. சொந்த, வணிகம் சாராத பயன்பாட்டுக்கு மட்டுமே அனுமதி [15]',
                ],
                ['Active Arcade', 'இந்தியாவின் App Store-இல் உள்ளது [16]', 'தகவல் கிடைக்கவில்லை'],
                [
                  'Nintendo Switch, Switch 2',
                  'Nintendo-வின் நாட்டுத் தளங்களின் பட்டியலில் இந்தியா இல்லை [17]. அதிகாரப்பூர்வ விற்பனையாளர் பற்றி எதுவும் கிடைக்கவில்லை',
                  'முடியாது. அமெரிக்கக் கண்டங்களில் Switch 2: சொந்த, வணிகம் சாராத பயன்பாடு மட்டுமே [18]. சிங்கப்பூரில் Switch: வணிக நோக்கத்துக்கு அனுமதி இல்லை [21]',
                ],
                [
                  '{brand}',
                  'கிடைக்கும்; இந்த இணையதளத்திலிருந்து பதிவிறக்கலாம்',
                  'முதலில் எழுத்துப்பூர்வ ஒப்பந்தம் செய்துகொண்டு',
                ],
              ],
            },
          },
          {
            table: {
              caption: 'இணையமும் காலியான தரையும்',
              head: ['', 'இணையம்', 'காலியான தரை'],
              rows: [
                ['Kinect', 'தகவல் கிடைக்கவில்லை', 'தகவல் கிடைக்கவில்லை'],
                [
                  'Nex Playground',
                  'அமைக்கவும் பதிவிறக்கவும் புதுப்பிக்கவும். பிறகு இணையம் இல்லாமல் இயங்கும் [13]',
                  'சுமார் 6 x 6 அடி, அதாவது 1.8 x 1.8 மீ [14]',
                ],
                [
                  'Active Arcade',
                  'பதிவிறக்கத் தேவை. வேறு எதுவும் சொல்லப்படவில்லை',
                  'அளவு சொல்லப்படவில்லை. கேமராவுக்கு முழு உடலும் தெரிய வேண்டும் [6]',
                ],
                [
                  'Nintendo Switch, Switch 2',
                  'ஆன்லைனில் மற்றவர்களுடன் விளையாட; அதற்குக் கட்டணச் சந்தா உண்டு [8]',
                  'நாங்கள் படித்த பக்கங்களில் இல்லை',
                ],
                [
                  '{brand}',
                  'பதிவிறக்கவும் புதுப்பிக்கவும் மட்டும். விளையாட்டுகள் இணையம் இல்லாமல் இயங்கும்',
                  'சுமார் 3 x 3 மீ',
                ],
              ],
            },
          },
          '“தகவல் கிடைக்கவில்லை” என்றால், எங்களால் திறக்க முடிந்த தயாரிப்பாளரின் பக்கங்களில் அதைக் காணவில்லை என்று பொருள். பதிலே இல்லை என்று பொருள் அல்ல.',
        ],
      },
      {
        id: 'better',
        title: 'மற்றவை எதில் சிறந்தவை?',
        text: [
          {
            list: [
              'Nex Playground எல்லாம் சேர்ந்த ஒரே கருவி: ரிமோட், விற்கப்படும் நாடுகளில் உத்தரவாதம், குழந்தைகளுக்குத் தெரிந்த Bluey, Elmo போன்ற கதாபாத்திரங்கள் எல்லாம் உண்டு [22]. நால்வர் வரை ஒரே நேரத்தில் விளையாடலாம்; எங்களை விடக் குறைந்த இடமே போதும். குழந்தைகளின் தனியுரிமைக்கான ஒரு சான்றிதழும் இருப்பதாக அதன் தயாரிப்பாளர் சொல்கிறார் [13].',
              'Nintendo Switch-இல் சென்சார்கள் கையிலேயே உள்ளன. மட்டையின் கோணத்தை அவை உணரும்; ஒரே கேமராவால் அதை ஊகிக்க மட்டுமே முடியும். வேறு விளையாட்டுகளும் ஏராளம்.',
              'Active Arcade iPhone, iPad-இல் இயங்கும். எங்கள் செயலி இயங்காது.',
            ],
          },
          { head: '{brand} எதில் பின்தங்கியுள்ளது?' },
          {
            list: [
              'எல்லா விளையாட்டுகளிலும் ஒரு நேரத்தில் ஒருவர் மட்டுமே.',
              'செயலி ஒரு முன்னோட்டப் பதிப்பு. நீங்களே நிறுவ வேண்டும்; எந்தச் செயலிக் கடையிலும் இல்லை.',
              'அதிக இடம் தேவை: சுமார் 3 மீட்டருக்கு 3 மீட்டர்.',
              'சில டிவிகளிலும் ஃபோன்களிலும் மட்டுமே முயன்று பார்த்திருக்கிறோம்; உங்களுடையதைப் போன்ற ஒன்றில் இன்னும் யாரும் சோதிக்காமல் இருந்திருக்கலாம்.',
              'மொத்தம் {games} விளையாட்டுகள்தான்; புகழ்பெற்ற கதாபாத்திரங்கள் இல்லை.',
            ],
          },
          'எங்கள் செயலிக்குச் சாதகமானவை: எதையும் வெளிநாட்டிலிருந்து வரவழைக்கத் தேவையில்லை; மூன்று விளையாட்டுகள் தமிழிலும் உள்ளன; கிரிக்கெட்டும், உடலை அசைத்துப் பதில் சொல்லும் வினாடி வினாவும் உண்டு; [தொழிலில் பயன்படுத்துவது](/business/) பற்றி எங்களிடம் கேட்கலாம்.',
        ],
      },
      {
        id: 'which',
        title: 'உங்களுக்கு எது பொருந்தும்?',
        text: [
          {
            table: {
              caption: 'உங்கள் சூழலுக்கு ஏற்ப',
              head: ['உங்கள் சூழல்', 'இதைப் பாருங்கள்', 'காரணம்'],
              rows: [
                [
                  'Nex Playground விற்கப்படும் நாட்டில் இருக்கிறீர்கள்; இரண்டு முதல் நான்கு குழந்தைகள் சேர்ந்து விளையாட வேண்டும்',
                  'Nex Playground',
                  'அதற்காகவே உருவாக்கப்பட்டது',
                ],
                [
                  'இந்தியாவில் இருக்கிறீர்கள்; Android TV-யும் Android ஃபோனும் உள்ளன',
                  '{brand}',
                  'முயன்று பார்க்க எதையும் வாங்க வேண்டாம்',
                ],
                [
                  'வீட்டில் iPhone மட்டுமே உள்ளது',
                  'Active Arcade',
                  'அவற்றில் இயங்கும்; படத்தைக் கேபிள் அல்லது AirPlay மூலம் டிவிக்குக் கொண்டுவரலாம்',
                ],
                [
                  'கன்ட்ரோலருடன் விளையாடும் நீண்ட விளையாட்டுகளும் வேண்டும்',
                  'Nintendo Switch',
                  'அசைவு விளையாட்டுகள் அதில் ஒரு பகுதி மட்டுமே',
                ],
                [
                  'உங்கள் பழைய Kinect இன்னும் இயங்குகிறது',
                  'அதையே வைத்திருங்கள்',
                  'கன்சோலும் சென்சாரும் இயங்கும் வரை மாற்றத் தேவையில்லை',
                ],
                [
                  'கட்டணம் வாங்கி விளையாட விட வேண்டும், அல்லது ஓர் அரங்கு நடத்த வேண்டும்',
                  'எங்களுடன் ஒப்பந்தம் செய்துகொண்டு {brand}',
                  'Nex, Nintendo விதிமுறைகள் வணிகப் பயன்பாட்டை அனுமதிப்பதில்லை',
                ],
              ],
            },
          },
          'உங்கள் டிவி பற்றித் தெரியவில்லையா? [டிவியில் அசைவு விளையாட்டு விளையாடும் வழிகள்](/guides/how-to-play-motion-games-on-tv/) என்ற வழிகாட்டி, டிவியின் வகைக்கு ஏற்ப அவற்றைப் பிரித்துச் சொல்கிறது.',
        ],
      },
      {
        id: 'kinect',
        title: 'பழைய Kinect-ஐ இன்னும் பயன்படுத்தலாமா?',
        text: [
          'அது எந்தக் கன்சோலுக்காக உருவாக்கப்பட்டதோ அதில், இரண்டும் இயங்கும் வரை பயன்படுத்தலாம். கணினியில் அது கடினமாகிவிட்டது. Kinect for Xbox One-ஐ Windows 11 அதிகாரப்பூர்வமாக ஆதரிப்பதில்லை என்று Microsoft மன்றத்தின் நெறியாளர் 2025 டிசம்பரில் எழுதியிருக்கிறார். Microsoft-இன் பழைய மென்பொருளும் அதிகாரப்பூர்வ அடாப்டரும் இருந்தால் அது இயங்கக்கூடும் [19]. ஆனால் அதற்காக இன்று ஒன்றை வாங்குவதை நாங்கள் பரிந்துரைக்க மாட்டோம்.',
          {
            note: 'Kinect, Xbox, Nex Playground, Active Arcade, Nintendo Switch ஆகியவை அவரவர் உரிமையாளர்களுக்குச் சொந்தமான பெயர்கள். {brand}-க்கும் அவர்களுக்கும் எந்தத் தொடர்பும் இல்லை. தகவல்கள் அவர்களின் சொந்தப் பக்கங்களிலிருந்து, 2027 ஜனவரி 2 அன்று படித்தவை.',
          },
        ],
      },
    ],
    questions: [
      {
        q: 'Nex Playground-ஐ இந்தியாவுக்கு வரவழைக்கலாமா?',
        a: 'முதலில் பழுதானால் என்ன செய்வது என்று யோசியுங்கள். தயாரிப்பாளர் தன் கடையிலிருந்து அமெரிக்காவுக்குள் மட்டுமே அனுப்புகிறார்; அதிகாரப்பூர்வமாக விற்கப்படும் நாடுகளில், அதிகாரப்பூர்வ விற்பனையாளரிடம் வாங்கியதற்கே உத்தரவாதம் உண்டு [20]. இந்தியாவில் பழுதானால் நீங்களேதான் பார்த்துக்கொள்ள வேண்டும்.',
      },
      {
        q: '{brand} உடன் Kinect சென்சாரை இணைக்கலாமா?',
        a: 'முடியாது. செயலி ஓர் Android ஃபோன் அல்லது டேப்லெட்டின் சாதாரணக் கேமராவைப் பயன்படுத்துகிறது; Kinect-ஐ அது ஆதரிப்பதில்லை.',
      },
      {
        q: 'Active Arcade இன்னும் புதுப்பிக்கப்படுகிறதா?',
        a: 'எங்களால் உறுதியாகச் சொல்ல முடியவில்லை. App Store-இல் அது உள்ளது; ஆனால் அந்தப் பக்கத்தில் காணப்படும் ஒரே ஆண்டு 2021 [6]. இலவசம் என்பதால் முயன்று பார்ப்பதில் இழப்பு இல்லை.',
      },
    ],
    next: [
      [
        '/guides/how-to-play-motion-games-on-tv/',
        'உங்கள் டிவியில் அசைவு விளையாட்டுகள்',
        'உங்களிடம் உள்ள டிவிக்கு எந்த வழி சரிவரும்',
      ],
      [
        '/guides/motion-gaming-hardware-requirements/',
        '{brand} விளையாட என்ன தேவை',
        'உங்களிடம் உள்ளதைச் சோதிக்கும் முறையும்',
      ],
      ['/experiences/', 'எங்கள் {games} விளையாட்டுகள்', 'அசைவு, நேரம், இடம், மொழி'],
      ['/business/', 'தொழிலில் பயன்படுத்த', 'தொழில் மாதிரிகளும் அவற்றுக்குத் தேவையானவையும்'],
    ],
    sources: [
      {
        name: 'Microsoft Q&A, Kinect for Windows நிறுத்தப்பட்டது பற்றிய பதில்',
        url: 'https://learn.microsoft.com/en-us/answers/questions/396575/is-kinect-2-dead-is-there-any-support-will-it-work',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, கடை (அமெரிக்கா)',
        url: 'https://www.nexplayground.com/shop/nex-playground',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, Play Pass சந்தா',
        url: 'https://www.nexplayground.com/play-pass',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, கடை (பிரிட்டன்)',
        url: 'https://www.nexplayground.com/en-gb/shop/nex-playground',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, இயங்கும் விதம்',
        url: 'https://www.nexplayground.com/how-it-works',
        read: '2027-01-02',
      },
      {
        name: 'App Store-இல் Active Arcade (அமெரிக்கா)',
        url: 'https://apps.apple.com/us/app/id1553158383',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch, விற்பனைப் பக்கம் (அமெரிக்கா)',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-117972-3/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch Sports, விற்பனைப் பக்கம் (அமெரிக்கா)',
        url: 'https://www.nintendo.com/us/store/products/nintendo-switch-sports-switch/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo, அமெரிக்காவில் Switch 2-இன் புதிய விலை',
        url: 'https://www.nintendo.com/us/whatsnew/price-revision-for-nintendo-switch-2-system/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo, Switch 2 துணைக்கருவிகளின் விலை, ஏப்ரல் 2025',
        url: 'https://www.nintendo.com/us/whatsnew/nintendo-maintains-nintendo-switch-2-pricing-retail-pre-orders-to-begin-april-24-in-u-s/',
        read: '2027-01-02',
      },
      {
        name: 'Super Mario Party Jamboree, Jamboree TV உடன், விற்பனைப் பக்கம் (அமெரிக்கா)',
        url: 'https://www.nintendo.com/us/store/products/super-mario-party-jamboree-nintendo-switch-2-edition-plus-jamboree-tv-switch-2/',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, எங்கே வாங்கலாம்',
        url: 'https://support.nexplayground.com/en/articles/13146847-where-can-i-buy-nex-playground',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, பாதுகாப்பும் தனியுரிமையும்',
        url: 'https://www.nexplayground.com/safety-privacy',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, தூரமும் விளையாடும் இடமும்',
        url: 'https://support.nexplayground.com/en/articles/13146545-operating-conditions-player-distance-play-area-device-placement',
        read: '2027-01-02',
      },
      {
        name: 'Nex, பயன்பாட்டு விதிமுறைகள்',
        url: 'https://www.nex.inc/content/legal/terms',
        read: '2027-01-02',
      },
      {
        name: 'App Store-இல் Active Arcade (இந்தியா)',
        url: 'https://apps.apple.com/in/app/active-arcade/id1553158383',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo, நாட்டுத் தளங்கள்',
        url: 'https://www.nintendo.com/region-selector/',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch 2, பயனர் ஒப்பந்தம் (அமெரிக்கக் கண்டங்கள்)',
        url: 'https://en-americas-support.nintendo.com/app/answers/detail/a_id/68586/',
        read: '2027-01-02',
      },
      {
        name: 'Microsoft Q&A, Kinect for Xbox One-உம் Windows 11-உம்',
        url: 'https://learn.microsoft.com/en-us/answers/questions/5650924/is-xbox-one-kinect-supported-in-win11',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, அனுப்புதலும் உத்தரவாதமும்',
        url: 'https://support.nexplayground.com/en/articles/13146901-do-you-ship-internationally',
        read: '2027-01-02',
      },
      {
        name: 'Nintendo Switch, மென்பொருள் உரிமம் (சிங்கப்பூர்)',
        url: 'https://www.nintendo.com/sg/support/switch/eula/usage_policy.html',
        read: '2027-01-02',
      },
      {
        name: 'Nex Playground, விளையாட்டுகள்',
        url: 'https://www.nexplayground.com/games',
        read: '2027-01-02',
      },
    ],
  },
};
