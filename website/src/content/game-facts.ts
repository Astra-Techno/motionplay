/**
 * What every game page has to tell: what it is in two or three sentences, for whom, on which devices, in which
 * languages, how far it is tried, and the questions that only this game raises. What can be derived comes from
 * catalogue.ts, so that the facts stand in one place; the rest was checked in apps/web/src/games/<id>.
 */
import { gameOf } from '../catalogue';
import { gameIdOf, type ExperienceId } from '../experiences';
import type { Lang, Local } from '../i18n';

export interface GameFactsText {
  /** Directly under the name: what it is and what one does. */
  readonly answer: string;
  /** Levels to choose, or what takes their place. */
  readonly level: string;
  readonly safety: string;
  /** Only where the general words of `factWords` are not enough. */
  readonly players?: string;
  readonly ages?: string;
  readonly camera?: string;
  readonly state?: string;
  readonly faq: readonly { readonly q: string; readonly a: string }[];
}
/** Three that somebody who likes this one may like too. */
export const related: Readonly<
  Record<ExperienceId, readonly [ExperienceId, ExperienceId, ExperienceId]>
> = {
  skybound: ['ring-rivals', 'wall-volley', 'motion-warriors'],
  cricket: ['wall-volley', 'ring-rivals', 'skybound'],
  'wall-volley': ['cricket', 'skybound', 'dance-twin'],
  'ring-rivals': ['motion-warriors', 'skybound', 'cricket'],
  'motion-warriors': ['ring-rivals', 'skybound', 'paint-your-world'],
  'brain-jump': ['paint-your-world', 'dance-twin', 'skybound'],
  'dance-twin': ['dance-studio', 'paint-your-world', 'brain-jump'],
  'dance-studio': ['dance-twin', 'paint-your-world', 'brain-jump'],
  'paint-your-world': ['dance-twin', 'brain-jump', 'dance-studio'],
};

const wordsEn = {
  title: 'At a glance',
  lead: 'The same app holds every game, for the TV, the phone and the tablet.',
  play: 'Download and play free',
  safety: 'Safety guidelines',
  privacy: 'How the camera is used',
  hardware: 'Screens, cameras and space',
  questions: 'Questions about {name}',
  related: 'You may also like',
  all: 'Compare all games',
  one: 'One at a time',
  turns: 'One at a time, with turns by name',
  rows: {
    ages: 'Age',
    level: 'Difficulty',
    languages: 'Languages',
    position: 'Standing or seated',
    devices: 'Devices',
    camera: 'Camera and light',
    safety: 'Safety',
    state: 'Status',
  },
  screens: {
    en: 'The screen is in English',
    both: 'The screens are in Tamil or English',
  },
  voices: {
    none: ' and there is no voice.',
    both: ', and the voice of the device speaks Tamil or English. Many TVs have no Tamil voice; the words are then only shown.',
  },
  seated: 'Both, through a setting. Nobody has tried the seated way with us yet.',
  standing: 'Standing. There is no seated mode.',
  devices:
    'An Android TV, or any TV with an Android TV device, and an Android phone as its camera. A phone or tablet also works alone. Android 8 or newer with an ARM processor; there is no app for iPhone or iPad. Once it is installed, the game needs no internet.',
  camera:
    'The camera of the phone, 2 to 3 metres in front of you at chest height, and light from the front. The picture is read on the device and then discarded.',
  since: {
    '2026-12': 'In the app since December 2026 and free to play today, as a preview. ',
    '2027-01': 'New in the app since January 2027 and free to play today, as a preview. ',
  },
  tried: {
    owner:
      'We have played an earlier version on a TV and a phone of our own. Since then it has been tested on computers.',
    computer:
      'So far it has been tested on computers, with simulated players. A round with a real player on a TV or phone is not on record yet.',
  },
};
const wordsTa: typeof wordsEn = {
  title: 'ஒரே பார்வையில்',
  lead: 'டிவி, ஃபோன், டேப்லெட் எல்லாவற்றுக்கும் ஒரே செயலி; எல்லா விளையாட்டுகளும் அதிலேயே உள்ளன.',
  play: 'பதிவிறக்கி இலவசமாக விளையாட',
  safety: 'பாதுகாப்பு வழிகாட்டுதல்கள்',
  privacy: 'கேமரா எப்படிப் பயன்படுகிறது',
  hardware: 'திரை, கேமரா, இடம்',
  questions: '{name} பற்றிய கேள்விகள்',
  related: 'இவையும் உங்களுக்குப் பிடிக்கலாம்',
  all: 'எல்லா விளையாட்டுகளையும் ஒப்பிட',
  one: 'ஒரு நேரத்தில் ஒருவர்',
  turns: 'ஒரு நேரத்தில் ஒருவர்; பெயர் வரிசையில் முறை மாற்றி',
  rows: {
    ages: 'வயது',
    level: 'கடினநிலை',
    languages: 'மொழிகள்',
    position: 'நின்றா, அமர்ந்தா',
    devices: 'சாதனங்கள்',
    camera: 'கேமராவும் வெளிச்சமும்',
    safety: 'பாதுகாப்பு',
    state: 'தற்போதைய நிலை',
  },
  screens: {
    en: 'திரை ஆங்கிலத்தில் உள்ளது',
    both: 'திரைகளைத் தமிழிலோ ஆங்கிலத்திலோ வைத்துக்கொள்ளலாம்',
  },
  voices: {
    none: '; குரல் இல்லை.',
    both: '; சாதனத்தின் குரல் தமிழிலோ ஆங்கிலத்திலோ பேசும். பல டிவிகளில் தமிழ்க் குரல் இல்லை; அப்போது சொற்கள் திரையில் மட்டும் தோன்றும்.',
  },
  seated:
    'இரண்டும் முடியும்; அமைப்புகளில் மாற்றலாம். அமர்ந்து விளையாடும் முறையை எங்களுடன் யாரும் இன்னும் முயன்று பார்க்கவில்லை.',
  standing: 'நின்றபடி மட்டும். அமர்ந்து விளையாடும் முறை இல்லை.',
  devices:
    'Android TV, அல்லது Android TV சாதனம் இணைத்த எந்த டிவியும்; அதற்குக் கேமராவாக ஓர் Android ஃபோன். ஃபோனோ டேப்லெட்டோ தனியாகவும் போதும். ARM புராசசருடன் Android 8 அல்லது அதற்குப் பிந்தையது தேவை; iPhone, iPad ஆகியவற்றுக்குச் செயலி இல்லை. நிறுவிய பின் விளையாட இணையம் தேவையில்லை.',
  camera:
    'ஃபோனின் கேமரா, உங்களுக்கு 2 முதல் 3 மீட்டர் முன்னால், மார்பளவு உயரத்தில்; வெளிச்சம் முன்பக்கத்திலிருந்து. படம் சாதனத்திலேயே படிக்கப்பட்டு உடனே கைவிடப்படுகிறது.',
  since: {
    '2026-12': '2026 டிசம்பர் முதல் செயலியில் உள்ளது; முன்னோட்டமாக, இன்று இலவசமாக விளையாடலாம். ',
    '2027-01': '2027 ஜனவரியில் செயலிக்குப் புதிதாக வந்தது; முன்னோட்டமாக, இன்று இலவசமாக விளையாடலாம். ',
  },
  tried: {
    owner:
      'முந்தைய ஒரு பதிப்பை எங்கள் சொந்த டிவியிலும் ஃபோனிலும் விளையாடிப் பார்த்துள்ளோம். அதன் பின் வந்த மாற்றங்கள் கணினியில் சோதிக்கப்பட்டவை.',
    computer:
      'இதுவரை கணினிகளில், உருவகப்படுத்தப்பட்ட விளையாடுபவர்களுடன் சோதிக்கப்பட்டுள்ளது. உண்மையான டிவியிலோ ஃபோனிலோ ஒருவர் விளையாடிய சோதனை இன்னும் பதிவாகவில்லை.',
  },
};
/** The words that all game pages share. `{name}` is the game. */
export const factWords: Local<typeof wordsEn> = { en: wordsEn, ta: wordsTa };

const en: Record<ExperienceId, GameFactsText> = {
  skybound: {
    answer:
      'Skybound is a running game that you steer with your body. You step aside to change lanes, jump over logs and squat under gates, while an ordinary camera follows you.',
    level: 'Four courses, from Practice without an obstacle to Full with gaps and rising speed',
    camera:
      'The camera of the phone, 2 to 3 metres in front of you, with your whole body in view, and light from the front. The picture is discarded after it has been read; only party mode can keep a photo.',
    safety:
      'You jump and squat. Play on a dry, level floor with nothing lying on it, never in socks, and look up for lamps and fans. Children play while an adult watches.',
    faq: [
      {
        q: 'Can I play Skybound without jumping?',
        a: 'Only the Practice course has nothing to jump over or go under. The other three need jumps and squats. Brain Jump and Paint Your World are the calmer choices and can be played seated.',
      },
      {
        q: 'How are the points counted?',
        a: 'One point for every metre, ten for a coin and 25 for a row of obstacles. After 24 coins Sun Rush begins: for six seconds coins come to you by themselves and count double.',
      },
      {
        q: 'Does party mode take photos of the players?',
        a: 'Yes, unless you switch it off. Where the device has a camera of its own, it takes a small picture after the player has stood still, for the scoreboard. The start screen says so, and the picture stays on that device. A phone that serves as the camera of a TV sends no photo.',
      },
      {
        q: 'Can two people run at the same time?',
        a: 'No, one person runs at a time. Party mode is made for taking turns: each player has a name on the board, which keeps the best ten of the evening.',
      },
    ],
  },
  cricket: {
    answer:
      'Six Ball Challenge is a cricket game in which you only bat. You stand side-on in front of the screen and swing with both hands at six deliveries. Empty hands are enough.',
    level: 'Three ball speeds: slow, medium and fast',
    players: 'One batter at a time',
    safety:
      'With a bat, keep two metres clear on every side, and the TV and other people farther away. Only a light plastic or foam bat, held with both hands, never a wooden one. For public events we recommend empty hands.',
    faq: [
      {
        q: 'Why does the game miss my swing?',
        a: 'Most often because of the light. In a dark room a phone takes fewer pictures in a second, and a quick swing falls between two of them. Light the player from the front, stand side-on and keep both hands together.',
      },
      {
        q: 'How exact does the timing have to be?',
        a: 'Within about a tenth of a second the ball counts as hit on time and brings two, four or six runs. Up to about three tenths too early or too late still bring one or two. Anything beyond that is a miss.',
      },
      {
        q: 'Can we hold a contest with it?',
        a: 'Yes, one after the other. Everybody bats an over of their own, and the board keeps the best five scores of the day as Player 1, Player 2 and so on. It stores no names and no pictures, so write the names down yourselves.',
      },
      {
        q: 'Is it fair to somebody who has never played cricket?',
        a: 'Nobody has to know the rules. A ring shows when to swing, and the speed of the hands is measured against the length of your own arm, so strength alone does not decide.',
      },
    ],
  },
  'wall-volley': {
    answer:
      'Wall Volley is volleyball for one person. You hit the ball with bare hands in front of the screen, a wall sends it back, and the rally goes on for two minutes or until three balls are lost.',
    level: 'Nothing to choose. The ball becomes faster after a hit and slower after a miss',
    players: 'One at a time, in turns by name or in two teams',
    safety:
      'Arms swing to every side, and you squat for low balls. Keep the marked floor free of people and furniture, wear shoes with a good sole, and let children play only while an adult watches.',
    faq: [
      {
        q: 'How do I score more points?',
        a: 'A hit brings 10 points, a perfect one 40 more, a smash 60 more and a ring on the wall 100 more; gold rings count double. After ten hits in a row all points double, after twenty they triple.',
      },
      {
        q: 'How many people can take part?',
        a: 'Up to twelve names can stand in line, each with a shirt of its own, or two teams play three rounds each. In front of the camera there is always one person.',
      },
      {
        q: 'Is there a net or an opponent?',
        a: 'No. There is one way to play, an endless rally against the wall. A match of two sides is not in the game.',
      },
      {
        q: 'What does the game remember about a player?',
        a: 'The names and best results of the evening and, for a named player, the measurements of the body check for 30 days, so that the balls suit that person next time. All of it stays on the device.',
      },
    ],
  },
  'ring-rivals': {
    answer:
      'Ring Rivals is a boxing game against a robot. When its glove glows, you duck, step aside or jump. When it has missed you, you punch. You need no gloves and no controller, and you never touch anything.',
    level: 'By the robot: Tinker is the easiest, then Volt, Anvil and Crown',
    safety:
      'Keep two metres free around you and punch the air only. Play on a dry, level floor, not in socks, and let children box only while an adult watches.',
    faq: [
      {
        q: 'Do I hit anybody or anything?',
        a: 'No. You punch the air in front of the screen, and your opponent is a robot. When it has lost, it switches itself off and sits down. There is no blood.',
      },
      {
        q: 'When is the right moment to punch?',
        a: 'After the robot has missed you. It then stays open for one and a half to two seconds. Punches on its guard count only in part.',
      },
      {
        q: 'How do I get the power punch?',
        a: 'Its bar has five steps. Every blow that you avoid and every third clean hit fills one. Once the bar is full, your next punch into an opening is the power punch.',
      },
      {
        q: 'Which robot should I begin with?',
        a: 'With Tinker. It is slow and warns you early. Ring Rivals has no separate lesson, so the first fight against Tinker takes its place.',
      },
      {
        q: 'Is there a Tamil version?',
        a: 'No. Ring Rivals is in English only and has no voice; signs and short words such as DUCK lead through the fight. Motion Warriors, Brain Jump and Paint Your World have Tamil screens.',
      },
    ],
  },
  'motion-warriors': {
    answer:
      'Motion Warriors is a fighting game that you play by moving. You punch, guard, dodge, duck and charge an elemental power, and the game turns each move into an attack or a defence against one computer opponent. There is no contact and no controller.',
    level:
      'Five levels: Kids, Beginner, Normal, Hard and Master. They change how quickly and how often the rival acts and how long it warns you',
    players: 'One, against the computer',
    safety:
      'Punch the air only and keep the marked floor free of people and furniture. Play on a dry, level floor, not in socks. Flashing can be reduced in the settings. Children play while an adult watches.',
    faq: [
      {
        q: 'Can two friends fight each other?',
        a: 'No. One person fights against the computer. There is no mode for two players, neither in the same room nor online.',
      },
      {
        q: 'Is it suitable for children?',
        a: 'The fighters are cartoon figures made of simple shapes, without blood, weapons or injuries. There is no official age rating. The level called Kids is a slower rival and no advice on age, so please look at the game yourself first.',
      },
      {
        q: 'How does the power move work?',
        a: 'Hold both hands above your head until the special bar is at least half full, then push both hands forward. It is the strongest attack. Ducking does not help against such a wave; you have to dodge it.',
      },
      {
        q: 'Do fighters or places have to be unlocked?',
        a: 'No. Agni, Cyber and Titan, the Ancient Temple and Cyber City can be chosen from the start. In the career you collect experience and ranks.',
      },
    ],
  },
  'brain-jump': {
    answer:
      'Brain Jump is a quiz for children that is answered by moving. A question appears, three boards show possible answers, and the child steps to one of them and holds a hand up.',
    ages: 'Questions for 3 to 5, 5 to 7 and 7 to 10 years, or for all of them together',
    level: 'By age group and topic. There is no clock, and nobody is ever out',
    players: 'One child at a time',
    safety:
      'A few steps are enough, and the length of a step can be set. Clear the floor and stay beside small children while they play.',
    faq: [
      {
        q: 'Which age is Brain Jump for?',
        a: 'For children from about 3 to 10. An adult chooses one of three age groups or all of them. A teacher has not checked this division yet, so look at the questions before you choose.',
      },
      {
        q: 'Can my child play only in Tamil?',
        a: 'Yes. Questions, boards and hints can stay in Tamil, and so can the voice if the TV or phone has a Tamil one. The menu of the app around the game is in English.',
      },
      {
        q: 'Can I add questions of my own?',
        a: 'On this website, yes: write five questions and play them as a round in the browser, with the camera or by tapping. They cannot be put into the app.',
      },
      {
        q: 'What happens after a wrong answer?',
        a: 'The board goes grey and a hint appears. After a second wrong answer Moti stands at the right board. The child finishes every question and loses nothing.',
      },
    ],
  },
  'dance-twin': {
    answer:
      'Dance Twin is a dance game without steps to learn. You move as you like, and a cartoon character on a stage copies your arms, legs, turns and jumps like a mirror.',
    level: 'None. Every movement is right',
    players: 'One dancer at a time',
    safety:
      'Leave room to the sides and behind you for turns. Play on a dry, level floor, not in socks, and tuck in loose scarves and dupattas.',
    faq: [
      {
        q: 'What is the difference between Dance Twin and its studio?',
        a: 'Dance Twin is a round with a song of 41 seconds and up to three stars. The studio is a mode of the same game: free dance without end or score, with your own music and, where the device can record, a short clip.',
      },
      {
        q: 'Is my dance filmed?',
        a: 'Not in the game. The camera picture is read and discarded. Only the studio can record, and only after somebody has started it there.',
      },
      {
        q: 'Can we dance to our own song?',
        a: 'In the studio, yes. The round of the game has a song of its own, because the lights and the instruments are set to it.',
      },
      {
        q: 'Can the character look like me?',
        a: 'It remains a cartoon character. You can choose among nine outfits, three hairstyles, seven hair colours and five skin colours. It takes nothing from your face.',
      },
    ],
  },
  'dance-studio': {
    answer:
      'Dance Twin Studio is a mode of the game Dance Twin and no game of its own. You dance without score or clock to music that you choose, and you can record a short clip on devices that allow it.',
    level: 'None. There is nothing to win',
    players: 'One dancer at a time',
    camera:
      'The camera of the phone, 2 to 3 metres in front of you at chest height, and light from the front. The picture is read and discarded, unless you start a recording.',
    safety:
      'Leave room to the sides and behind you for turns, and play on a dry, level floor. Keep cables and the stand of the phone out of the way of the dancer.',
    faq: [
      {
        q: 'Do I have to install the studio separately?',
        a: 'No. Open the app, choose Dance Twin and press “Studio” on its title.',
      },
      {
        q: 'Why does the clip show only the character?',
        a: 'Because a phone that serves as the camera of a TV sends only points of the body and no picture. To be in the clip yourself, dance in front of the phone or tablet on which the app itself is running.',
      },
      {
        q: 'How long may my own song be?',
        a: 'Up to twelve minutes and 80 MB, as a song or a video on the device. Of a video only the sound is used.',
      },
      {
        q: 'Where do I find the clip afterwards?',
        a: 'In the gallery of the device, in a folder called MoveNWow, but only after you have pressed Save. In a browser it goes to the downloads.',
      },
    ],
  },
  'paint-your-world': {
    answer:
      'Paint Your World is an art game without a score. Stand or sit in front of a screen and lift your hands: each one becomes a brush of light. Five ways to paint lead from an empty canvas to gardens, galaxies and mandalas.',
    level: 'None. There is no clock and no way to lose, and every line can be taken back',
    players: 'One painter at a time, with one hand or both',
    camera:
      'The camera of the phone, 1.5 to 3 metres in front of you, and even light from the front. A bright window behind you makes the hands hard to see. The picture is read on the device and never stored; only the painting can be saved.',
    safety:
      'Calm movements, but both arms go out to the sides: keep an arm’s length free all round. Painting for a long time tires the shoulders, so let your hands hang now and then. Children paint while an adult watches.',
    state:
      'New in the app since January 2027 and free to try today, as a preview. So far it has been tested on computers, with simulated hands. Until trials with real players on a TV and a phone are done, we do not sell it or install it anywhere.',
    faq: [
      {
        q: 'Do I have to touch the screen?',
        a: 'No. A raised hand paints, and a hand that hangs down does not. To choose a colour or a brush, rest the hand on its button until the ring is full. Remote control, touch and mouse work as well.',
      },
      {
        q: 'Does it see my fingers?',
        a: 'No, it follows the wrists. So there is no pinching and no fist to learn.',
      },
      {
        q: 'Where is my picture kept?',
        a: 'On the device, in a gallery of at most 100 pictures, as an image file. Nothing is uploaded and there is no code to scan for guests. Save a picture elsewhere before you remove the app.',
      },
      {
        q: 'Can I use it for my event or my shop now?',
        a: 'Not yet for paying guests or as an order. We are glad to show it and to plan with you, and we say openly when its trials are finished.',
      },
    ],
  },
};

const ta: Record<ExperienceId, GameFactsText> = {
  skybound: {
    answer:
      'Skybound என்பது உங்கள் உடலால் இயக்கும் ஓட்ட விளையாட்டு. பக்கவாட்டில் நகர்ந்தால் தடம் மாறும்; மரக்கட்டைகளுக்கு மேல் குதிக்க வேண்டும், கதவுகளுக்கு அடியில் குனிய வேண்டும். சாதாரண ஒரு கேமரா உங்களைப் பின்தொடரும்.',
    level: 'நான்கு பாதைகள்: தடைகளே இல்லாத Practice முதல், இடைவெளிகளும் கூடும் வேகமும் கொண்ட Full வரை',
    camera:
      'ஃபோனின் கேமரா, உங்களுக்கு 2 முதல் 3 மீட்டர் முன்னால், முழு உடலும் தெரியும்படி; வெளிச்சம் முன்பக்கத்திலிருந்து. படித்த உடனே படம் கைவிடப்படும்; பார்ட்டி முறை மட்டுமே ஒரு புகைப்படத்தை வைத்துக்கொள்ளலாம்.',
    safety:
      'குதிக்கவும் குனியவும் வேண்டும். உலர்ந்த, சமமான, எதுவும் கிடக்காத தரையில் விளையாடுங்கள்; காலுறையுடன் வேண்டாம். மேலே விளக்கோ மின்விசிறியோ உள்ளதா என்று பாருங்கள். பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாடட்டும்.',
    faq: [
      {
        q: 'குதிக்காமல் Skybound விளையாட முடியுமா?',
        a: 'Practice பாதையில் மட்டுமே குதிக்கவோ குனியவோ எதுவும் இல்லை. மற்ற மூன்றுக்கும் இரண்டும் தேவை. அமைதியாக விளையாட Brain Jump, Paint Your World ஏற்றவை; அவற்றை அமர்ந்தபடியும் விளையாடலாம்.',
      },
      {
        q: 'புள்ளிகள் எப்படிக் கணக்கிடப்படுகின்றன?',
        a: 'ஒவ்வொரு மீட்டருக்கும் ஒரு புள்ளி, நாணயத்திற்குப் பத்து, ஒரு வரிசைத் தடையைக் கடந்தால் 25. 24 நாணயங்கள் சேர்ந்ததும் Sun Rush தொடங்கும்: ஆறு விநாடிகள் நாணயங்கள் தானாகவே உங்களிடம் வரும்; மதிப்பும் இரட்டிப்பாகும்.',
      },
      {
        q: 'பார்ட்டி முறை விளையாடுபவர்களைப் படம் எடுக்குமா?',
        a: 'ஆம், நீங்கள் அதை நிறுத்தாவிட்டால். சொந்தக் கேமரா உள்ள சாதனத்தில், விளையாடுபவர் அசையாமல் நின்றதும் புள்ளிப் பலகைக்காக ஒரு சிறு படம் எடுக்கும். தொடக்கத் திரையிலேயே அது சொல்லப்படும்; படம் அந்தச் சாதனத்திலேயே இருக்கும். டிவிக்குக் கேமராவாக இயங்கும் ஃபோன் எந்தப் புகைப்படத்தையும் அனுப்புவதில்லை.',
      },
      {
        q: 'இருவர் ஒரே நேரத்தில் ஓடலாமா?',
        a: 'இல்லை, ஒரு நேரத்தில் ஒருவர் மட்டுமே. முறை மாற்றி விளையாடவே பார்ட்டி முறை உள்ளது: ஒவ்வொருவருக்கும் பலகையில் ஒரு பெயர்; அன்றைய சிறந்த பத்துப் பேர் அதில் இருப்பார்கள்.',
      },
    ],
  },
  cricket: {
    answer:
      'Six Ball Challenge பேட்டிங் மட்டுமே உள்ள கிரிக்கெட் விளையாட்டு. திரையின் முன் பக்கவாட்டில் நின்று, வரும் ஆறு பந்துகளுக்கும் இரு கைகளையும் வீசுங்கள். வெறும் கைகளே போதும்.',
    level: 'பந்தின் வேகம் மூன்று வகை: மெதுவாக, நடுத்தரம், வேகமாக',
    players: 'ஒரு நேரத்தில் ஒரு மட்டையாளர்',
    safety:
      'மட்டையுடன் விளையாடினால் எல்லாப் பக்கமும் இரண்டு மீட்டர் காலியாக இருக்கட்டும்; டிவியும் மற்றவர்களும் இன்னும் தள்ளி. இரு கைகளாலும் பிடித்த லேசான பிளாஸ்டிக் அல்லது ஃபோம் மட்டை மட்டும்; மர மட்டை கூடாது. பொது நிகழ்ச்சிகளுக்கு வெறும் கைகளையே பரிந்துரைக்கிறோம்.',
    faq: [
      {
        q: 'நான் வீசியதை விளையாட்டு ஏன் கவனிக்கவில்லை?',
        a: 'பெரும்பாலும் வெளிச்சமே காரணம். இருண்ட அறையில் ஃபோன் ஒரு விநாடியில் எடுக்கும் படங்கள் குறையும்; வேகமான வீச்சு இரண்டு படங்களுக்கு நடுவே நழுவிவிடும். முன்பக்கத்திலிருந்து வெளிச்சம் தந்து, பக்கவாட்டில் நின்று, இரு கைகளையும் சேர்த்தே வைத்திருங்கள்.',
      },
      {
        q: 'நேரம் எவ்வளவு துல்லியமாக இருக்க வேண்டும்?',
        a: 'விநாடியில் சுமார் பத்தில் ஒரு பங்கு வரை முன்பின் இருந்தாலும் சரியான நேரமாகவே கணக்கிடப்படும்; இரண்டு, நான்கு அல்லது ஆறு ரன்கள் கிடைக்கும். பத்தில் மூன்று பங்கு வரை முந்தினாலும் பிந்தினாலும் ஒன்று அல்லது இரண்டு ரன்கள். அதற்கு மேல் என்றால் பந்து தவறியது.',
      },
      {
        q: 'இதைக் கொண்டு ஒரு போட்டி நடத்தலாமா?',
        a: 'ஆம், ஒருவர் பின் ஒருவராக. ஒவ்வொருவரும் தங்கள் ஓவரை ஆடுவார்கள்; அன்றைய சிறந்த ஐந்து புள்ளிகள் Player 1, Player 2 என்று பலகையில் இருக்கும். பெயர்களும் படங்களும் சேமிக்கப்படுவதில்லை; பெயர்களை நீங்களே குறித்துக்கொள்ளுங்கள்.',
      },
      {
        q: 'கிரிக்கெட்டே ஆடாதவரும் விளையாடலாமா?',
        a: 'விதிகள் எதுவும் தெரிந்திருக்க வேண்டியதில்லை. எப்போது வீச வேண்டும் என்பதை ஒரு வளையம் காட்டும். கைகளின் வேகம் உங்கள் சொந்தக் கை நீளத்தை ஒப்பிட்டே அளக்கப்படுவதால், வலிமை மட்டுமே முடிவு செய்வதில்லை.',
      },
    ],
  },
  'wall-volley': {
    answer:
      'Wall Volley ஒருவரே ஆடும் வாலிபால். திரையின் முன் வெறும் கைகளால் பந்தை அடியுங்கள்; சுவர் அதைத் திருப்பி அனுப்பும். இரண்டு நிமிடங்கள் முடியும் வரை, அல்லது மூன்று பந்துகளைத் தவறவிடும் வரை ஆட்டம் தொடரும்.',
    level: 'தேர்ந்தெடுக்க எதுவும் இல்லை. அடித்தால் பந்தின் வேகம் கூடும்; தவறவிட்டால் குறையும்',
    players: 'ஒரு நேரத்தில் ஒருவர்; பெயர் வரிசையில், அல்லது இரண்டு அணிகளாக',
    safety:
      'கைகள் எல்லாப் பக்கமும் வீசப்படும்; தாழ்வான பந்துகளுக்குக் குனிய வேண்டும். குறித்த இடத்தில் மற்றவர்களோ மேசை நாற்காலிகளோ இருக்கக் கூடாது. நல்ல அடிப்பாகம் உள்ள காலணி அணியுங்கள். பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாடட்டும்.',
    faq: [
      {
        q: 'அதிகப் புள்ளிகளை எப்படிப் பெறுவது?',
        a: 'ஓர் அடிக்கு 10 புள்ளிகள்; மிகச் சரியான அடிக்கு மேலும் 40, ஸ்மாஷுக்கு மேலும் 60, சுவரில் உள்ள வளையத்திற்கு மேலும் 100; தங்க வளையங்களுக்கு இரட்டிப்பு. தொடர்ந்து பத்து முறை அடித்தால் எல்லாப் புள்ளிகளும் இரட்டிப்பாகும்; இருபதுக்குப் பின் மூன்று மடங்கு.',
      },
      {
        q: 'எத்தனை பேர் பங்கேற்கலாம்?',
        a: 'பன்னிரண்டு பெயர்கள் வரை வரிசையில் நிற்கலாம்; ஒவ்வொருவருக்கும் ஒரு சட்டை. அல்லது இரண்டு அணிகள், தலா மூன்று சுற்றுகள். கேமராவின் முன் எப்போதும் ஒருவரே இருப்பார்.',
      },
      {
        q: 'வலையோ எதிரணியோ உண்டா?',
        a: 'இல்லை. சுவருக்கு எதிரான தொடர் ஆட்டம் என்ற ஒரே முறை மட்டுமே உள்ளது. இரு தரப்பு மோதும் போட்டி இந்த விளையாட்டில் இல்லை.',
      },
      {
        q: 'விளையாடியவரைப் பற்றி என்ன நினைவில் வைக்கும்?',
        a: 'அன்றைய பெயர்களும் சிறந்த முடிவுகளும். பெயர் தந்தவருக்கு, உடல் அளவீட்டின் எண்களும் 30 நாட்கள் வரை இருக்கும்; அடுத்த முறை அவருக்கு ஏற்றபடி பந்துகள் வர அவை உதவும். எல்லாமே சாதனத்திலேயே இருக்கும்.',
      },
    ],
  },
  'ring-rivals': {
    answer:
      'Ring Rivals ஒரு ரோபோவுடன் ஆடும் குத்துச்சண்டை விளையாட்டு. அதன் கையுறை ஒளிர்ந்ததும் குனியுங்கள், விலகுங்கள் அல்லது குதியுங்கள்; அதன் குறி தவறியதும் நீங்கள் குத்துங்கள். கையுறையும் கன்ட்ரோலரும் தேவையில்லை; நீங்கள் எதையும் தொடுவதே இல்லை.',
    level: 'ரோபோவைப் பொறுத்தது: மிக எளியது Tinker; பின் Volt, Anvil, Crown',
    safety:
      'உங்களைச் சுற்றி இரண்டு மீட்டர் காலியாக இருக்கட்டும்; காற்றில் மட்டுமே குத்துங்கள். உலர்ந்த, சமமான தரையில் விளையாடுங்கள்; காலுறையுடன் வேண்டாம். பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாடட்டும்.',
    faq: [
      {
        q: 'யார் மீதாவது அடி விழுமா?',
        a: 'இல்லை. திரையின் முன் காற்றில்தான் குத்துகிறீர்கள்; எதிராளி ஒரு ரோபோ. தோற்றதும் அது தன்னை அணைத்துக்கொண்டு உட்கார்ந்துவிடும். இரத்தம் எதுவும் இல்லை.',
      },
      {
        q: 'எப்போது குத்த வேண்டும்?',
        a: 'ரோபோவின் குறி தவறிய உடனே. அதன் பின் ஒன்றரை முதல் இரண்டு விநாடிகள் அது தடுப்பின்றி நிற்கும். தடுப்பின் மீது விழும் குத்துகளுக்குக் குறைந்த மதிப்பே உண்டு.',
      },
      {
        q: 'பவர் பஞ்ச் எப்படிக் கிடைக்கும்?',
        a: 'அதன் அளவுகோலில் ஐந்து படிகள். நீங்கள் தப்பும் ஒவ்வோர் அடியும், ஒவ்வொரு மூன்றாவது சரியான குத்தும் ஒரு படியை நிரப்பும். நிறைந்ததும், தடுப்பில்லாத நேரத்தில் நீங்கள் விடும் அடுத்த குத்தே பவர் பஞ்ச்.',
      },
      {
        q: 'எந்த ரோபோவுடன் தொடங்கலாம்?',
        a: 'Tinker. அது மெதுவானது; முன்கூட்டியே எச்சரிக்கும். Ring Rivals-இல் தனியான பயிற்சி இல்லை; Tinker-உடன் ஆடும் முதல் சண்டையே பாடம்.',
      },
      {
        q: 'தமிழில் விளையாட முடியுமா?',
        a: 'இல்லை. Ring Rivals ஆங்கிலத்தில் மட்டுமே உள்ளது; குரலும் இல்லை. குறியீடுகளும் DUCK (குனி) போன்ற சிறு சொற்களும் சண்டையை வழிநடத்தும். Motion Warriors, Brain Jump, Paint Your World ஆகியவற்றில் தமிழ்த் திரைகள் உண்டு.',
      },
    ],
  },
  'motion-warriors': {
    answer:
      'Motion Warriors உங்கள் அசைவுகளால் இயங்கும் சண்டை விளையாட்டு. குத்தலாம், தடுக்கலாம், விலகலாம், குனியலாம், சக்தியைச் சேர்க்கலாம்; ஒவ்வோர் அசைவும் கணினி ஆடும் எதிரிக்கு எதிரான தாக்குதலாகவோ தடுப்பாகவோ மாறும். யாரையும் தொடுவதில்லை; கன்ட்ரோலரும் இல்லை.',
    level:
      'ஐந்து நிலைகள்: குழந்தைகள், தொடக்க நிலை, சாதாரணம், கடினம், நிபுணர். எதிரி எவ்வளவு வேகமாக, எவ்வளவு அடிக்கடி செயல்படுவார், எவ்வளவு நேரம் எச்சரிப்பார் என்பது மாறும்',
    players: 'ஒருவர், கணினிக்கு எதிராக',
    safety:
      'காற்றில் மட்டுமே குத்துங்கள்; குறித்த இடத்தில் மற்றவர்களோ மேசை நாற்காலிகளோ இருக்கக் கூடாது. உலர்ந்த, சமமான தரையில், காலுறை இல்லாமல் விளையாடுங்கள். ஒளி மின்னலை அமைப்புகளில் குறைக்கலாம். பெரியவர் கவனிக்கும்போது மட்டுமே குழந்தைகள் விளையாடட்டும்.',
    faq: [
      {
        q: 'இரண்டு நண்பர்கள் மோதலாமா?',
        a: 'இல்லை. ஒருவர் கணினிக்கு எதிராக ஆடுவார். இருவர் ஆடும் முறை, ஒரே அறையிலோ இணையத்திலோ, இல்லை.',
      },
      {
        q: 'குழந்தைகளுக்கு ஏற்றதா?',
        a: 'வீரர்கள் எளிய வடிவங்களால் ஆன அனிமேஷன் உருவங்கள்; இரத்தம், ஆயுதம், காயம் எதுவும் இல்லை. அதிகாரப்பூர்வ வயது வரம்பு எதுவும் தரப்படவில்லை. “குழந்தைகள்” என்ற நிலை மெதுவான எதிரியைக் குறிக்கிறது; அது வயதுப் பரிந்துரை அல்ல. முதலில் நீங்களே விளையாட்டைப் பாருங்கள்.',
      },
      {
        q: 'சக்தி தாக்குதல் எப்படிச் செய்வது?',
        a: 'சிறப்பு சக்தி குறைந்தது பாதி நிறையும் வரை இரு கைகளையும் தலைக்கு மேல் வைத்திருங்கள்; பின் இரண்டையும் முன்னே தள்ளுங்கள். இதுவே மிக வலுவான தாக்குதல். எதிரியின் அத்தகைய அலைக்குக் குனிவது உதவாது; விலக வேண்டும்.',
      },
      {
        q: 'வீரர்களையும் களங்களையும் வென்று திறக்க வேண்டுமா?',
        a: 'தேவையில்லை. அக்னி, சைபர், டைட்டன் மூவரையும், பழமையான கோவில், சைபர் நகரம் இரண்டையும் முதலிலிருந்தே தேர்ந்தெடுக்கலாம். வீரர் பயணத்தில் அனுபவப் புள்ளிகளும் நிலைகளும் சேரும்.',
      },
    ],
  },
  'brain-jump': {
    answer:
      'Brain Jump குழந்தைகள் அசைவால் பதில் சொல்லும் வினாடி வினா. ஒரு கேள்வி தோன்றும்; மூன்று பலகைகள் சாத்தியமான விடைகளைக் காட்டும்; குழந்தை ஒன்றின் முன் சென்று கையை உயர்த்திப் பிடிக்கும்.',
    ages: '3 முதல் 5, 5 முதல் 7, 7 முதல் 10 வயதுக்கான கேள்விகள்; அல்லது எல்லாம் சேர்த்து',
    level: 'வயதுப் பிரிவையும் தலைப்பையும் பொறுத்தது. நேரக் கணக்கு இல்லை; யாரும் வெளியேற்றப்படுவதில்லை',
    players: 'ஒரு நேரத்தில் ஒரு குழந்தை',
    safety:
      'சில அடிகள் நகர்ந்தால் போதும்; அடியின் அளவையும் மாற்றலாம். தரையைக் காலி செய்யுங்கள்; சிறு குழந்தைகள் விளையாடும்போது அருகிலேயே இருங்கள்.',
    faq: [
      {
        q: 'Brain Jump எந்த வயதினருக்கு?',
        a: 'சுமார் 3 முதல் 10 வயது வரையிலான குழந்தைகளுக்கு. மூன்று வயதுப் பிரிவுகளில் ஒன்றையோ எல்லாவற்றையுமோ பெரியவர் தேர்ந்தெடுக்கலாம். இந்தப் பிரிவினையை இன்னும் ஓர் ஆசிரியர் சரிபார்க்கவில்லை; எனவே முதலில் கேள்விகளைப் பார்த்துவிட்டுத் தேர்ந்தெடுங்கள்.',
      },
      {
        q: 'தமிழில் மட்டுமே விளையாட முடியுமா?',
        a: 'முடியும். கேள்விகள், பலகைகள், குறிப்புகள் எல்லாம் தமிழிலேயே இருக்கலாம்; டிவியிலோ ஃபோனிலோ தமிழ்க் குரல் இருந்தால் பேச்சும் தமிழில். விளையாட்டுக்கு வெளியே உள்ள செயலியின் மெனு மட்டும் ஆங்கிலத்தில் உள்ளது.',
      },
      {
        q: 'என் சொந்தக் கேள்விகளைச் சேர்க்கலாமா?',
        a: 'இந்த இணையதளத்தில் சேர்க்கலாம்: ஐந்து கேள்விகளை எழுதி, கேமராவுடனோ தொட்டோ உலாவியிலேயே ஒரு சுற்றாக விளையாடலாம். அவற்றைச் செயலிக்குள் சேர்க்க இயலாது.',
      },
      {
        q: 'தவறான பதில் சொன்னால் என்ன ஆகும்?',
        a: 'அந்தப் பலகை மங்கி, ஒரு குறிப்பு தோன்றும். மீண்டும் தவறினால் சரியான பலகையின் அருகே Moti நிற்கும். குழந்தை ஒவ்வொரு கேள்வியையும் முடிக்கும்; எதையும் இழக்காது.',
      },
    ],
  },
  'dance-twin': {
    answer:
      'Dance Twin கற்க வேண்டிய அசைவுகளே இல்லாத நடன விளையாட்டு. நீங்கள் விரும்பியபடி ஆடுங்கள்; மேடையில் உள்ள அனிமேஷன் கதாபாத்திரம் உங்கள் கைகள், கால்கள், சுழற்சிகள், குதிப்புகளைக் கண்ணாடி போலப் பின்பற்றும்.',
    level: 'இல்லை. எல்லா அசைவும் சரியே',
    players: 'ஒரு நேரத்தில் ஒருவர்',
    safety:
      'சுழன்று ஆடப் பக்கங்களிலும் பின்னாலும் இடம் விடுங்கள். உலர்ந்த, சமமான தரையில், காலுறை இல்லாமல் ஆடுங்கள். துப்பட்டாவையும் தளர்வான துணிகளையும் செருகிக்கொள்ளுங்கள்.',
    faq: [
      {
        q: 'Dance Twin-க்கும் அதன் ஸ்டுடியோவுக்கும் என்ன வேறுபாடு?',
        a: 'Dance Twin என்பது 41 விநாடிப் பாடலுடன் ஒரு சுற்று; மூன்று நட்சத்திரங்கள் வரை பெறலாம். ஸ்டுடியோ அதே விளையாட்டின் ஒரு முறை: முடிவும் புள்ளிகளும் இல்லாத சுதந்திர நடனம், உங்கள் சொந்த இசையுடன்; பதிவு வசதி உள்ள சாதனத்தில் ஒரு சிறு காணொளியும்.',
      },
      {
        q: 'நான் ஆடுவது பதிவாகிறதா?',
        a: 'விளையாட்டில் இல்லை. கேமராப் படம் படிக்கப்பட்டு உடனே கைவிடப்படும். ஸ்டுடியோ மட்டுமே பதிவு செய்ய முடியும்; அதுவும் அங்கே ஒருவர் தொடங்கிய பிறகுதான்.',
      },
      {
        q: 'எங்கள் சொந்தப் பாடலுக்கு ஆடலாமா?',
        a: 'ஸ்டுடியோவில் ஆடலாம். விளையாட்டின் சுற்றுக்கு அதற்கென ஒரு பாடல் உள்ளது; விளக்குகளும் வாத்தியங்களும் அதற்கேற்ப அமைக்கப்பட்டவை.',
      },
      {
        q: 'கதாபாத்திரம் என்னைப் போலவே தோன்றுமா?',
        a: 'அது ஓர் அனிமேஷன் கதாபாத்திரமாகவே இருக்கும். ஒன்பது உடைகள், மூன்று சிகை அலங்காரங்கள், ஏழு முடி நிறங்கள், ஐந்து தோல் நிறங்களில் தேர்ந்தெடுக்கலாம். உங்கள் முகத்திலிருந்து எதையும் அது எடுப்பதில்லை.',
      },
    ],
  },
  'dance-studio': {
    answer:
      'Dance Twin Studio தனி விளையாட்டு அல்ல; Dance Twin விளையாட்டின் ஒரு முறை. புள்ளிகளும் நேரக் கணக்கும் இல்லாமல், நீங்கள் தேர்ந்தெடுக்கும் இசைக்கு ஆடலாம்; வசதி உள்ள சாதனங்களில் ஒரு சிறு காணொளியையும் பதிவு செய்யலாம்.',
    level: 'இல்லை. வெல்வதற்கு எதுவும் இல்லை',
    players: 'ஒரு நேரத்தில் ஒருவர்',
    camera:
      'ஃபோனின் கேமரா, உங்களுக்கு 2 முதல் 3 மீட்டர் முன்னால், மார்பளவு உயரத்தில்; வெளிச்சம் முன்பக்கத்திலிருந்து. நீங்கள் பதிவைத் தொடங்காத வரை படம் படிக்கப்பட்டு உடனே கைவிடப்படும்.',
    safety:
      'சுழன்று ஆடப் பக்கங்களிலும் பின்னாலும் இடம் விடுங்கள்; தரை உலர்ந்து சமமாக இருக்கட்டும். கம்பிகளும் ஃபோன் தாங்கியும் ஆடுபவரின் வழியில் இருக்கக் கூடாது.',
    faq: [
      {
        q: 'ஸ்டுடியோவைத் தனியாக நிறுவ வேண்டுமா?',
        a: 'தேவையில்லை. செயலியைத் திறந்து, Dance Twin-ஐத் தேர்ந்தெடுத்து, அதன் தொடக்கத் திரையில் “Studio” என்பதை அழுத்துங்கள்.',
      },
      {
        q: 'காணொளியில் கதாபாத்திரம் மட்டும் தெரிவது ஏன்?',
        a: 'டிவிக்குக் கேமராவாக இயங்கும் ஃபோன் உடலின் புள்ளிகளை மட்டுமே அனுப்பும்; படம் எதையும் அனுப்பாது. காணொளியில் நீங்களும் வர வேண்டும் என்றால், செயலி இயங்கும் ஃபோன் அல்லது டேப்லெட்டின் முன்னாலேயே ஆடுங்கள்.',
      },
      {
        q: 'என் பாடல் எவ்வளவு நீளமாக இருக்கலாம்?',
        a: 'பன்னிரண்டு நிமிடங்கள், 80 MB வரை; சாதனத்தில் உள்ள பாடலாகவோ காணொளியாகவோ இருக்கலாம். காணொளியிலிருந்து அதன் ஒலி மட்டுமே எடுத்துக்கொள்ளப்படும்.',
      },
      {
        q: 'பதிவான காணொளி எங்கே இருக்கும்?',
        a: 'Save அழுத்திய பிறகு மட்டும், சாதனத்தின் கேலரியில் MoveNWow என்ற கோப்புறையில் இருக்கும். உலாவியில் என்றால் பதிவிறக்கங்களில்.',
      },
    ],
  },
  'paint-your-world': {
    answer:
      'Paint Your World மதிப்பெண் இல்லாத கலை விளையாட்டு. திரையின் முன் நின்றோ அமர்ந்தோ கைகளை உயர்த்துங்கள்; ஒவ்வொரு கையும் ஓர் ஒளித் தூரிகை ஆகும். வெறும் திரையிலிருந்து தோட்டம், பிரபஞ்சம், கோலம் வரை, வரைய ஐந்து வழிகள் உள்ளன.',
    level: 'இல்லை. நேரக் கணக்கோ தோல்வியோ இல்லை; எந்தக் கோட்டையும் திரும்பப் பெறலாம்',
    players: 'ஒரு நேரத்தில் ஒருவர்; ஒரு கையாலோ இரு கைகளாலோ',
    camera:
      'ஃபோனின் கேமரா, உங்களுக்கு 1.5 முதல் 3 மீட்டர் முன்னால்; முன்பக்கத்திலிருந்து சீரான வெளிச்சம். பின்னால் பிரகாசமான சன்னல் இருந்தால் கைகள் தெளிவாகத் தெரியாது. படம் சாதனத்திலேயே படிக்கப்படும்; ஒருபோதும் சேமிக்கப்படுவதில்லை. ஓவியத்தை மட்டுமே சேமிக்க முடியும்.',
    safety:
      'அசைவுகள் நிதானமானவை; ஆனால் இரு கைகளும் பக்கங்களுக்கு நீளும், எனவே சுற்றிலும் ஒரு கை நீளம் இடம் விடுங்கள். நீண்ட நேரம் வரைந்தால் தோள்கள் சோர்வடையும்; இடையிடையே கைகளைத் தொங்கவிடுங்கள். பெரியவர் கவனிக்கும்போது குழந்தைகள் வரையட்டும்.',
    state:
      '2027 ஜனவரியில் செயலிக்குப் புதிதாக வந்தது; முன்னோட்டமாக, இன்று இலவசமாக முயன்று பார்க்கலாம். இதுவரை கணினிகளில், உருவகப்படுத்தப்பட்ட கைகளுடன் சோதிக்கப்பட்டுள்ளது. டிவியிலும் ஃபோனிலும் உண்மையானவர்களுடன் சோதனை முடியும் வரை இதை நாங்கள் விற்பதோ எங்கும் நிறுவுவதோ இல்லை.',
    faq: [
      {
        q: 'திரையைத் தொட வேண்டுமா?',
        a: 'தேவையில்லை. உயர்த்திய கை வரையும்; தொங்கும் கை வரையாது. வண்ணத்தையோ தூரிகையையோ தேர்ந்தெடுக்க, வளையம் நிறையும் வரை கையை அதன் பொத்தான் மீது நிறுத்துங்கள். ரிமோட், தொடுதிரை, மவுஸ் ஆகியவற்றாலும் இயக்கலாம்.',
      },
      {
        q: 'என் விரல்களை அது பார்க்குமா?',
        a: 'இல்லை, மணிக்கட்டுகளை மட்டுமே பின்தொடரும். எனவே விரல்களைச் சேர்ப்பது, முஷ்டி பிடிப்பது போன்ற சைகைகளைக் கற்க வேண்டியதில்லை.',
      },
      {
        q: 'என் ஓவியம் எங்கே இருக்கும்?',
        a: 'சாதனத்திலேயே, அதிகபட்சம் 100 ஓவியங்கள் கொண்ட தொகுப்பில், படக் கோப்பாக. எதுவும் இணையத்திற்கு அனுப்பப்படுவதில்லை; விருந்தினர்கள் ஸ்கேன் செய்யக் குறியீடும் இல்லை. செயலியை நீக்கும் முன் ஓவியத்தை வேறு இடத்தில் சேமித்துக்கொள்ளுங்கள்.',
      },
      {
        q: 'என் நிகழ்ச்சியிலோ கடையிலோ இப்போதே பயன்படுத்தலாமா?',
        a: 'கட்டணம் செலுத்தும் விருந்தினர்களுக்கோ ஆர்டராகவோ இன்னும் இல்லை. உங்களுக்குக் காட்டவும் உங்களுடன் திட்டமிடவும் தயாராக உள்ளோம்; சோதனைகள் முடிந்ததும் வெளிப்படையாகச் சொல்வோம்.',
      },
    ],
  },
};
export const gameFacts: Local<Record<ExperienceId, GameFactsText>> = { en, ta };

export const playersOf = (id: ExperienceId, lang: Lang): string =>
  gameFacts[lang][id].players ?? factWords[lang][gameOf(gameIdOf(id)).turns ? 'turns' : 'one'];

/** The rows of the fact part (parts/GameFacts.vue). Age stands there only where the game itself has age groups. */
export function factRows(id: ExperienceId, lang: Lang): (readonly [string, string])[] {
  const t = factWords[lang];
  const own = gameFacts[lang][id];
  const game = gameOf(gameIdOf(id));
  const { rows } = t;
  return [
    ...(game.ages && own.ages ? [[rows.ages, own.ages] as const] : []),
    [rows.level, own.level],
    [
      rows.languages,
      t.screens[game.screen.length > 1 ? 'both' : 'en'] +
        t.voices[game.voice.length ? 'both' : 'none'],
    ],
    [rows.position, game.seated ? t.seated : t.standing],
    [rows.devices, t.devices],
    [rows.camera, own.camera ?? t.camera],
    [rows.safety, own.safety],
    [rows.state, own.state ?? t.since[game.since] + t.tried[game.tried]],
  ];
}
