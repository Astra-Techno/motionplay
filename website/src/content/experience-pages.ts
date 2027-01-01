/**
 * One page for each experience; each fact stands in one of its parts only. Rounds, settings and limits are those of the software
 * (docs/skybound.md, wall-volley.md, cricket.md, brain-jump.md, dance-twin.md): check there before
 * changing a figure.
 */
import type { ExperienceId } from '../experiences';
import type { Local } from '../i18n';
import type { DemoId, SolutionId } from '../nav';
import type { PoseName } from '../parts/poses';

interface Named {
  readonly name: string;
  readonly text: string;
}
/** What only this one has: courses, a question list, what is copied. */
type Own =
  | {
      readonly kind: 'table';
      readonly heads: readonly [string, string, string];
      readonly rows: readonly (readonly [string, string, string])[];
    }
  | { readonly kind: 'counts'; readonly rows: readonly (readonly [number, string, string])[] }
  | {
      readonly kind: 'sides';
      readonly sides: readonly { readonly name: string; readonly points: readonly string[] }[];
    };
export interface ExperienceText {
  readonly line: string;
  readonly alt: string;
  /** Round, floor, languages. */
  readonly facts: readonly [string, string, string];
  /** What is special about it; the movements stand beneath, in the order of the poses. */
  readonly scene: { readonly title: string; readonly text: string };
  readonly steps: readonly Named[];
  readonly own: Own & { readonly title: string; readonly lead?: string; readonly note?: string };
  /** What happens around the play itself, for whoever organises a queue. */
  readonly flow: {
    readonly title: string;
    /** `main`: the part that is played. */
    readonly moments: readonly (Named & { readonly main?: true })[];
  };
  readonly operator: readonly (readonly [string, string])[];
  readonly limits: readonly string[];
  /** Why it fits there, in the order of `experienceLooks[id].solutions`. */
  readonly suits: readonly string[];
  readonly end: { readonly title: string; readonly lead: string };
}
export interface ExperienceLook {
  readonly poses: readonly PoseName[];
  readonly solutions: readonly SolutionId[];
  readonly demo?: DemoId;
}
export const experienceLooks: Readonly<Record<ExperienceId, ExperienceLook>> = {
  skybound: {
    poses: ['step', 'jump', 'squat'],
    solutions: ['play-areas', 'malls', 'events'],
  },
  'wall-volley': {
    poses: ['set', 'bump', 'squat', 'smash'],
    solutions: ['play-areas', 'schools', 'corporate'],
  },
  cricket: {
    poses: ['batReady', 'batUp', 'batSwing'],
    solutions: ['malls', 'events', 'corporate'],
  },
  'brain-jump': {
    poses: ['step', 'raise', 'sit'],
    solutions: ['schools', 'play-areas', 'home'],
    demo: 'class',
  },
  'dance-twin': {
    poses: ['danceC', 'danceA', 'danceB'],
    solutions: ['events', 'malls', 'home'],
    demo: 'dance',
  },
  'dance-studio': {
    poses: ['danceC', 'danceA', 'both'],
    solutions: ['events', 'home'],
    demo: 'dance',
  },
};

interface PageWords {
  readonly facts: readonly [string, string, string];
  readonly operator: { readonly title: string; readonly lead: string };
  readonly limits: string;
  readonly suits: string;
  /** Of the picture of somebody playing it. */
  readonly played: string;
  readonly demo: string;
  readonly previous: string;
  readonly next: string;
}
export const experiencePage: Local<PageWords> = {
  en: {
    facts: ['One round', 'Free floor', 'Languages'],
    operator: {
      title: 'What the operator decides',
      lead: 'Set with the remote control, before opening or between two rounds.',
    },
    limits: 'What to know beforehand',
    suits: 'Where it works well',
    played: 'Somebody playing {name} in front of a large screen',
    demo: 'Try it in your browser',
    previous: 'Previous experience',
    next: 'Next experience',
  },
  ta: {
    facts: ['ஒரு சுற்று', 'காலி இடம்', 'மொழிகள்'],
    operator: {
      title: 'நிலையத்தை நடத்துபவர் முடிவு செய்பவை',
      lead: 'திறப்பதற்கு முன்போ இரண்டு சுற்றுகளுக்கு இடையிலோ ரிமோட் மூலம் அமைக்கலாம்.',
    },
    limits: 'முன்கூட்டியே அறிய வேண்டியவை',
    suits: 'எங்கே சிறப்பாக அமையும்',
    played: 'பெரிய திரை முன் {name} விளையாடும் ஒருவர்',
    demo: 'உங்கள் உலாவியில் முயன்று பார்க்க',
    previous: 'முந்தைய அனுபவம்',
    next: 'அடுத்த அனுபவம்',
  },
};

const voice = 'Screen in English, voice in Tamil or English';
const kural = 'திரை ஆங்கிலத்தில்; குரல் தமிழிலோ ஆங்கிலத்திலோ';

export const experiencePages: Local<Record<ExperienceId, ExperienceText>> = {
  en: {
    skybound: {
      line: 'An adventure run along a wooden bridge above a jungle valley.',
      alt: 'The runner on a wooden bridge in a jungle valley, seen from behind, with a stone guardian ahead',
      facts: ['60 seconds in party mode', 'About 3 by 3 metres', voice],
      scene: {
        title: 'Everybody sees the next obstacle at the same time',
        text: 'The run never stops by itself. The player chooses the lane, the moment to jump and the moment to go low. The people waiting see what is coming just as early, so they shout, lean and learn the course before their own turn.',
      },
      steps: [
        {
          name: 'Step aside',
          text: 'One step changes the lane, past a stone guardian or onto a trail of coins.',
        },
        { name: 'Jump', text: 'Over the logs, and in the full course over gaps in the bridge.' },
        { name: 'Squat', text: 'Under the low timber gates.' },
      ],
      own: {
        kind: 'table',
        title: 'Four courses for four situations',
        heads: ['Course', 'How it runs', 'Suited to'],
        rows: [
          [
            'Party',
            'Slowly getting faster. A collision costs about a second, then the run goes on',
            'Events and queues, because every turn has the same length',
          ],
          [
            'Easy',
            'One obstacle at a time, until the first collision or 800 metres',
            'Home and exhibition mode',
          ],
          [
            'Full',
            'Fast, with gaps and slaloms, until the first collision',
            'Regular players who want a record',
          ],
          ['Practice', '600 metres of coins without an obstacle', 'A first try without pressure'],
        ],
      },
      flow: {
        title: 'How party mode keeps a queue moving',
        moments: [
          {
            name: 'Step in',
            text: 'The screen shows where to stand and measures the player. A raised hand starts the count of three.',
          },
          {
            name: 'Name',
            text: 'The game asks for it aloud. Without an answer it writes Player 1, Player 2 and so on.',
          },
          {
            name: 'Run',
            main: true,
            text: 'The camera follows only the player who began.',
          },
          {
            name: 'Result',
            text: 'Score, distance, coins and the place among tonight’s best ten. Whoever walks away makes room for the next.',
          },
        ],
      },
      operator: [
        ['Runner', 'A man or a woman'],
        ['Scoreboard', 'With or without photos, and cleared at any time'],
        ['Feedback', 'A link of your own, as a QR code after the round'],
        ['Voice', 'Loud, soft or off'],
      ],
      limits: [
        'The floor has to be dry and level, with nothing lying in the marked place.',
        'Party photos are announced on the start screen and stay on the device. A phone used as the camera of a TV sends none.',
        'Names are heard by the speech recognition of the device, which can depend on an internet service. The remote control works in its place.',
        'Light from the front matters more here than elsewhere, because the movements are quick.',
      ],
      suits: [
        'The picture can be read from the entrance.',
        'While nobody plays, the runner shows the course and gives people a reason to come closer.',
        'The board brings guests back for a second turn.',
      ],
      end: {
        title: 'Run it once yourself',
        lead: 'Tell us where you would set it up. We bring the equipment, and you play before you decide.',
      },
    },
    'wall-volley': {
      line: 'A volleyball rally for one player against a wall that sends every ball back.',
      alt: 'A volleyball player in an indoor hall in front of a rebound wall with glowing rings',
      facts: ['Two minutes, three lives', 'About 3 by 3 metres', voice],
      scene: {
        title: 'The player on the court moves like the player in the room',
        text: 'Arms, legs, lean and jump are carried over all the time, so friends recognise who is playing. A ring on the floor shows where the ball will come down, and each height asks for a movement of its own.',
      },
      steps: [
        { name: 'High ball', text: 'Both hands above the head, as in a set.' },
        { name: 'Middle ball', text: 'Forearms together and low, as in a pass.' },
        { name: 'Low ball', text: 'Go down and dig it out.' },
        { name: 'Smash', text: 'A swing of either hand: a faster ball and more points.' },
      ],
      own: {
        kind: 'table',
        title: 'Three ways to organise the players',
        heads: ['Arrangement', 'What happens', 'Suited to'],
        rows: [
          [
            'One by one',
            'Anybody steps in. The best rally stays on the device',
            'Walk-in visitors and exhibition mode',
          ],
          [
            'Taking turns',
            'Names in line, a shirt for each, and the board after every round',
            'Birthday groups and small teams',
          ],
          [
            'Two teams',
            'Orange and Blue take turns, three rounds each, and their scores are added up',
            'Contests between classes or departments',
          ],
        ],
      },
      flow: {
        title: 'A newcomer plays from the first ball',
        moments: [
          {
            name: 'First balls',
            text: 'The round begins at once. A new player’s first balls are slow and close, each with a picture of its movement, and a miss costs no life. The game asks less of a player who reaches less.',
          },
          {
            name: 'Rally',
            main: true,
            text: 'A little faster after every hit, slower after a miss. Rings on the wall bring extra points.',
          },
          { name: 'Dance', text: 'For ten seconds the character copies a short dance.' },
          { name: 'Result', text: 'Score and best rally, then the next player.' },
        ],
      },
      operator: [
        ['Slow practice', 'A button for those who want it before a round'],
        ['Music and dance', 'Both, music only, or neither'],
        ['Voice', 'On or off'],
      ],
      limits: [
        'Arms swing in every direction. Everybody else stays behind the line, outside the marked floor.',
        'An arm stretched straight at the camera is read less exactly than one to the side. Fingers are not read.',
        'When the camera loses the player, the round pauses and goes on after a count of three. No life is lost.',
      ],
      suits: [
        'Beginners and regulars can use the same station.',
        'Movements that a sports teacher knows, in rounds that fit into a period.',
        'A contest between departments without a court or kit.',
      ],
      end: {
        title: 'Play a rally with your team',
        lead: 'Tell us about the hall and the group. We suggest an arrangement and a day.',
      },
    },
    cricket: {
      line: 'One over of batting under stadium lights, with a light bat or with empty hands.',
      alt: 'A batter in a full cricket stadium at night, seen from behind, as the bowler runs in',
      facts: ['Six balls, about a minute', 'About 3 by 3 metres; more with a bat', voice],
      scene: {
        title: 'A sport that most visitors in India already know',
        text: 'The batter on the screen plays a full stroke when the player swings. After each ball the screen says whether the swing was early, late or on time and how much power it had, so everybody watching knows what to change.',
      },
      steps: [
        {
          name: 'Stand side-on',
          text: 'Front shoulder to the screen, hands together. Left- or right-handed is read from the stance.',
        },
        { name: 'Watch the ring', text: 'A white ring closes on a green one as the ball arrives.' },
        { name: 'Swing', text: 'With both hands, at the moment the rings meet.' },
      ],
      own: {
        kind: 'table',
        title: 'How a ball is judged',
        lead: 'By the timing and the speed of the hands, measured against the length of the player’s own arm.',
        heads: ['Timing', 'Where the ball goes', 'Runs'],
        rows: [
          ['On time', 'The way of the swing: straight, left or right', '6, 4 or 2, by the speed'],
          ['Early', 'The same way, a little more to the leg side', '1 or 2'],
          ['Late', 'The same way, a little more to the off side', '1 or 2'],
          ['Missed', 'Past the bat', 'None'],
        ],
        note: 'The short delay of camera, network and TV is learned from the first swings and taken into account.',
      },
      flow: {
        title: 'Short, predictable turns',
        moments: [
          {
            name: 'Invitation',
            text: 'While nobody plays, the game bats an over by itself and shows the best five scores of the day, without names.',
          },
          {
            name: 'Six balls',
            main: true,
            text: 'A raised hand begins. The player sees how many runs are missing to the top score.',
          },
          {
            name: 'Result',
            text: 'Runs, fours, sixes, best power and the place of the day. A round that is left in the middle does not count.',
          },
        ],
      },
      operator: [
        ['Ball speed', 'Slow, medium or fast'],
        ['Batting hand', 'Read from the stance, or fixed'],
        ['Real bat', 'Off in exhibition mode unless allowed'],
        ['Voice', 'Loud, soft or off'],
      ],
      limits: [
        'Only light plastic or foam bats, never wood, and two metres clear on every side. For public events we recommend empty hands.',
        'Following a real bat needs the Android app on both devices, good light and a bat in one bright colour. Its face, edge and height are not read.',
        'This is entertainment and not batting practice. There is no bowling, no fielding and no match between two players at once.',
      ],
      suits: [
        'Short enough for people who only came to shop.',
        'The name and logo of the event stand on the screen beside the best scores.',
        'Colleagues can compare runs without having played before.',
      ],
      end: {
        title: 'Face the first over yourself',
        lead: 'Tell us about the place and the crowd you expect.',
      },
    },
    'brain-jump': {
      line: 'Questions in Tamil and English that students answer by moving.',
      alt: 'A school yard with three boards that show possible answers, and a character in front of them',
      facts: [
        'Five questions, no clock',
        'About 3 by 3 metres; the step is adjustable',
        'Tamil and English on the screen; spoken where the device has the voice',
      ],
      scene: {
        title: 'The answer is a place in the room',
        text: 'A question appears with a picture and is spoken as often as needed. Three boards show possible answers. After a wrong one that board goes grey and a hint appears; after a second, a character named Moti shows the right board. Nobody leaves the round and nobody is ranked.',
      },
      steps: [
        {
          name: 'Walk to a board',
          text: 'Left, middle or right. Walking past one does not count, so there is time to change one’s mind.',
        },
        {
          name: 'Raise a hand',
          text: 'It has to stay up for a moment, so a stray movement is no answer.',
        },
        {
          name: 'Or stay seated',
          text: 'Left hand for the left board, right hand for the right one, both for the middle.',
        },
      ],
      own: {
        kind: 'counts',
        title: '217 questions in eight topics',
        lead: 'For ages three to five, five to seven and seven to ten. Teachers can add rounds of their own on this website.',
        rows: [
          [52, 'English letters', 'A to Z with pictures, short words, missing letters'],
          [43, 'Tamil letters', 'Vowels, consonants, first letters, words to read'],
          [38, 'Numbers', 'Counting, before and after, adding, taking away'],
          [22, 'Animals', 'Names, sounds, which one flies or gives milk'],
          [17, 'Colours', 'Ten colours, the colour of a thing, mixing two'],
          [17, 'Things at home', 'Names, and what each one is for'],
          [16, 'Fruits and vegetables', 'Names, taste, and where they grow'],
          [12, 'Shapes', 'Eight shapes, their corners and sides'],
        ],
      },
      flow: {
        title: 'A round at the student’s own pace',
        moments: [
          {
            name: 'Practice',
            text: 'A star on one board. Letters, first words and numbers up to ten are shown before they are asked.',
          },
          {
            name: 'Questions',
            main: true,
            text: 'Each one goes on until it is solved.',
          },
          {
            name: 'Result',
            text: 'One star for a first try, another for an answer with help, and what to look at again.',
          },
          {
            name: 'Next student',
            text: 'When a student walks off, the round waits. After 40 seconds it ends by itself.',
          },
        ],
      },
      operator: [
        ['Language', 'Tamil or English'],
        ['Questions', 'Age group and topics'],
        ['Answering', 'Standing or seated, how far to step, how long the hand stays up'],
        ['Remote control', 'Say it again, or go to the next question'],
      ],
      limits: [
        'We make no claim about learning results. There is no study on it yet.',
        'The questions cover general basics and follow no particular syllabus. We recommend that a teacher looks through them before the first lesson.',
        'Tamil is spoken only where the TV or phone has a Tamil voice.',
        'Nothing about a student is stored, so there are no progress reports either.',
      ],
      suits: [
        'One student answers and the class calls out ideas, in a lesson, a break or on an activity day.',
        'A quiet choice beside the sport experiences, on the same station.',
        'Parents choose topics and language, and the round waits while a child thinks.',
      ],
      end: {
        title: 'See it with one of your classes',
        lead: 'Tell us about your school or centre. We plan the demonstration around your timetable.',
      },
    },
    'dance-twin': {
      line: 'A character on a stage that copies whoever stands in front of the screen.',
      alt: 'A character dancing on a lit stage with three arches',
      facts: ['About 40 seconds', 'About 3 by 3 metres', voice],
      scene: {
        title: 'It answers before anybody has read an instruction',
        text: 'The character copies a visitor as soon as the camera sees them, even before a round has begun. In a hall this is the quickest way to show what the installation does. There are no wrong moves.',
      },
      steps: [
        {
          name: 'Step in front',
          text: 'The character follows at once. A raised hand starts the music.',
        },
        { name: 'Dance', text: 'Any style, small or large, facing the screen or turning.' },
        {
          name: 'Light the arches',
          text: 'About 20 seconds of lively dancing light all three and bring in more instruments.',
        },
      ],
      own: {
        kind: 'sides',
        title: 'What is copied and what is not',
        sides: [
          {
            name: 'Follows the dancer',
            points: [
              'Arms and legs',
              'Turns of the body',
              'Leaning and squatting',
              'Jumps and raised knees',
            ],
          },
          {
            name: 'Plays by itself',
            points: [
              'Smile, eyes and blinking',
              'Fingers',
              'A wave when the dancer has left the picture',
            ],
          },
        ],
      },
      flow: {
        title: 'A short round, then the stage is free',
        moments: [
          {
            name: 'Invitation',
            text: 'The character dances its own steps until somebody stands in front of the camera.',
          },
          {
            name: 'Dance',
            main: true,
            text: 'A dancer who steps out pauses the round.',
          },
          {
            name: 'Result',
            text: 'Up to three stars, one for each arch. Twelve seconds after the dancer has gone, the stage invites again.',
          },
        ],
      },
      operator: [
        ['Character', 'Nine outfits, three hairstyles, and colours for hair and skin'],
        ['Voice', 'Loud, soft or off'],
        ['Exhibition mode', 'Alone or in turn with other experiences'],
      ],
      limits: [
        'One dancer at a time. Others wait behind the line, so that the camera follows the right person.',
        'How closely the character follows depends on the phone, the network and the light. It is best tried at the place before an event.',
        'The loudspeakers of a TV are enough for a room, not for a hall.',
      ],
      suits: [
        'Guests who do not want to compete can still take part, at a wedding as at a launch.',
        'It reacts to people who only walk past.',
        'For family members who prefer dancing to scoring.',
      ],
      end: {
        title: 'Move, and see it answer',
        lead: 'Ask us to show it on a large screen.',
      },
    },
    'dance-studio': {
      line: 'Free dance without a score, to music of your choice, with a short clip on devices that support recording.',
      alt: 'A character dancing on a lit stage with three arches',
      facts: ['No limit; clips of 15, 30 or 60 seconds', 'About 3 by 3 metres', voice],
      scene: {
        title: 'A small recording studio in front of a screen',
        text: 'The studio opens from Dance Twin and uses the same stage, without stars and without a clock. We recommend a host beside the screen, who helps with the music and asks before a recording. For a fast queue, Dance Twin is the better choice.',
      },
      steps: [
        {
          name: 'Prepare',
          text: 'Choose an outfit, hair and colours, and our song or one from the device.',
        },
        { name: 'Dance', text: 'The character copies every step. Practise until it feels right.' },
        {
          name: 'Record',
          text: 'A countdown leaves time to step back. The recording can be stopped at any moment.',
        },
      ],
      own: {
        kind: 'table',
        title: 'Two kinds of clip',
        heads: ['Clip', 'What it shows', 'What it needs'],
        rows: [
          [
            'Only the character',
            'The character on its stage, with the music',
            'Any camera arrangement',
          ],
          [
            'Dancer and character',
            'The camera picture of the dancer, with the character in front',
            'The phone, tablet or computer that films the dancer. Not a TV with a phone as its camera, because the phone sends no picture',
          ],
        ],
      },
      flow: {
        title: 'Agreement first, every time',
        moments: [
          {
            name: 'Agree',
            text: 'The screen says what will be in the clip. With the camera picture it asks for the agreement of everybody in it, and of a parent for every child. “Not yet” is selected until somebody changes it.',
          },
          {
            name: 'Record',
            main: true,
            text: 'A red dot shows that it is running.',
          },
          { name: 'Decide', text: 'Watch it, then save it, or delete it and try again.' },
        ],
      },
      operator: [
        ['Music', 'Our song, or a song or video from the device, of which only the sound is used'],
        ['Clips', 'Into the gallery of the Android device or the downloads of the browser'],
        ['Exhibition mode', 'Not available there, so that visitors are not filmed'],
      ],
      limits: [
        'Whoever shares a clip with a song of their own needs the right to that song. Protected songs cannot be opened.',
        'Whether a device can record depends on the device. Inside the Android app it is still to be confirmed on the equipment we propose. Where it is not possible, the studio is for dancing only.',
        'On a slower device the clip is smaller and less smooth.',
        'Nothing is uploaded. Guests receive their clips from the host’s device.',
      ],
      suits: [
        'A keepsake for a birthday, a wedding or a launch.',
        'For a family that wants to practise a dance and keep it.',
      ],
      end: {
        title: 'Plan a dance corner for your event',
        lead: 'Tell us about the guests and the music. We recommend the right equipment.',
      },
    },
  },
  ta: {
    skybound: {
      line: 'காட்டுப் பள்ளத்தாக்கின் மேல் ஒரு மரப்பாலத்தில் சாகச ஓட்டம்.',
      alt: 'காட்டுப் பள்ளத்தாக்கில் மரப்பாலத்தில் ஓடுபவர், பின்னாலிருந்து; முன்னே ஒரு கற்காவலர்',
      facts: ['பார்ட்டி முறையில் 60 விநாடிகள்', 'சுமார் 3 x 3 மீட்டர்', kural],
      scene: {
        title: 'அடுத்த தடையை எல்லோரும் ஒரே நேரத்தில் பார்க்கிறார்கள்',
        text: 'ஓட்டம் தானாக நிற்காது. எந்தத் தடத்தில் செல்வது, எப்போது குதிப்பது, எப்போது குனிவது என்பதை விளையாடுபவர் முடிவு செய்கிறார். வருவது என்ன என்பது காத்திருப்பவர்களுக்கும் அதே நேரத்தில் தெரிவதால், தங்கள் முறை வரும் முன்பே பாதையைக் கற்றுக்கொள்கிறார்கள்.',
      },
      steps: [
        {
          name: 'பக்கவாட்டில் நகர',
          text: 'ஓர் அடி நகர்ந்தால் தடம் மாறும்: கற்காவலரைக் கடக்க, அல்லது நாணயங்களைச் சேர்க்க.',
        },
        {
          name: 'குதிக்க',
          text: 'மரக்கட்டைகளுக்கு மேல்; முழுப் பாதையில் பாலத்தின் இடைவெளிகளுக்கு மேலும்.',
        },
        { name: 'குனிய', text: 'தாழ்வான மரக் கதவுகளுக்கு அடியில்.' },
      ],
      own: {
        kind: 'table',
        title: 'நான்கு சூழல்களுக்கு நான்கு பாதைகள்',
        heads: ['பாதை', 'எப்படி இயங்கும்', 'எதற்குப் பொருத்தம்'],
        rows: [
          [
            'Party',
            'வேகம் மெதுவாகக் கூடும். மோதினால் சுமார் ஒரு விநாடி தாமதம், பின் ஓட்டம் தொடரும்',
            'நிகழ்ச்சிகளுக்கும் வரிசைகளுக்கும்; ஒவ்வொருவருக்கும் ஒரே அளவு நேரம்',
          ],
          [
            'Easy',
            'ஒரு நேரத்தில் ஒரு தடை; முதல் மோதல் அல்லது 800 மீட்டர் வரை',
            'வீட்டிற்கும் கண்காட்சி முறைக்கும்',
          ],
          [
            'Full',
            'வேகமானது, இடைவெளிகளும் வளைவுகளும் உண்டு; முதல் மோதல் வரை',
            'சாதனை படைக்க விரும்பும் வழக்கமான ஆட்டக்காரர்கள்',
          ],
          ['Practice', 'தடைகள் இல்லாமல் 600 மீட்டர் நாணயங்கள்', 'அழுத்தமில்லாத முதல் முயற்சி'],
        ],
      },
      flow: {
        title: 'பார்ட்டி முறை வரிசையை எப்படி நகர்த்துகிறது',
        moments: [
          {
            name: 'முன்னே வருதல்',
            text: 'நிற்க வேண்டிய இடத்தைத் திரை காட்டி, விளையாடுபவரை அளக்கும். கையை உயர்த்தினால் மூன்று எண்ணித் தொடங்கும்.',
          },
          {
            name: 'பெயர்',
            text: 'விளையாட்டு அதைக் குரலில் கேட்கும். பதில் இல்லையென்றால் Player 1, Player 2 என எழுதிக்கொள்ளும்.',
          },
          { name: 'ஓட்டம்', main: true, text: 'தொடங்கியவரை மட்டுமே கேமரா பின்தொடரும்.' },
          {
            name: 'முடிவு',
            text: 'புள்ளிகள், தூரம், நாணயங்கள், இன்றைய சிறந்த பத்தில் பெற்ற இடம். விளையாடியவர் நகர்ந்தாலே அடுத்தவருக்கு வழி.',
          },
        ],
      },
      operator: [
        ['ஓடுபவர்', 'ஆண் அல்லது பெண்'],
        ['புள்ளிப் பலகை', 'படங்களுடன் அல்லது இல்லாமல்; எப்போது வேண்டுமானாலும் அழிக்கலாம்'],
        ['கருத்துகள்', 'உங்கள் சொந்த இணைப்பு, சுற்று முடிந்ததும் QR குறியீடாக'],
        ['குரல்', 'உரக்க, மெதுவாக அல்லது இல்லாமல்'],
      ],
      limits: [
        'தரை ஈரமின்றிச் சமமாக இருக்க வேண்டும்; குறித்த இடத்தில் எதுவும் கிடக்கக் கூடாது.',
        'பார்ட்டிப் படங்கள் தொடக்கத் திரையிலேயே அறிவிக்கப்படும்; சாதனத்திலேயே இருக்கும். டிவியின் கேமராவாக இயங்கும் ஃபோன் எந்தப் படத்தையும் அனுப்புவதில்லை.',
        'பெயர்களைச் சாதனத்தின் குரலறிதல் சேவை கேட்கிறது; அது இணையச் சேவையைச் சார்ந்திருக்கலாம். அதற்குப் பதிலாக ரிமோட்டையும் பயன்படுத்தலாம்.',
        'அசைவுகள் விரைவானவை என்பதால், முன்பக்க வெளிச்சம் மற்ற அனுபவங்களைவிட இங்கே முக்கியம்.',
      ],
      suits: [
        'நுழைவாயிலிலிருந்தே புரியும் காட்சி.',
        'யாரும் விளையாடாதபோது ஓடுபவர் தானே பாதையைக் காட்டுவார்; மக்கள் நெருங்கி வர அது ஒரு காரணம்.',
        'புள்ளிப் பலகை விருந்தினர்களை மீண்டும் வரவழைக்கும்.',
      ],
      end: {
        title: 'நீங்களே ஒருமுறை ஓடிப் பாருங்கள்',
        lead: 'எங்கே அமைக்க விரும்புகிறீர்கள் என்று சொல்லுங்கள். உபகரணங்களை நாங்கள் கொண்டு வருகிறோம்; விளையாடிப் பார்த்த பின் முடிவு செய்யுங்கள்.',
      },
    },
    'wall-volley': {
      line: 'ஒவ்வொரு பந்தையும் திருப்பி அனுப்பும் சுவருக்கு எதிராக, ஒருவர் ஆடும் வாலிபால்.',
      alt: 'உள்ளரங்கில் ஒளிரும் வளையங்கள் உள்ள சுவரின் முன் ஒரு வாலிபால் வீரர்',
      facts: ['இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள்', 'சுமார் 3 x 3 மீட்டர்', kural],
      scene: {
        title: 'அறையில் இருப்பவரைப் போலவே களத்தில் உள்ள வீரரும் அசைகிறார்',
        text: 'கைகள், கால்கள், சாய்வு, குதிப்பு எல்லாம் எப்போதும் திரையில் தெரிவதால், யார் விளையாடுகிறார் என்பதை நண்பர்கள் அறிந்துகொள்வார்கள். பந்து இறங்கும் இடத்தைத் தரையில் ஒரு வளையம் காட்டும்; பந்தின் ஒவ்வோர் உயரத்திற்கும் ஓர் அசைவு.',
      },
      steps: [
        { name: 'உயரமான பந்து', text: 'இரு கைகளும் தலைக்கு மேல், "செட்" செய்வது போல.' },
        { name: 'நடு உயரப் பந்து', text: 'முன்கைகளைச் சேர்த்துத் தாழ்வாக, "பாஸ்" செய்வது போல.' },
        { name: 'தாழ்வான பந்து', text: 'குனிந்து எடுக்க வேண்டும்.' },
        { name: 'ஸ்மாஷ்', text: 'ஒரு கையை வீசினால் வேகமான பந்தும் கூடுதல் புள்ளிகளும்.' },
      ],
      own: {
        kind: 'table',
        title: 'விளையாடுபவர்களை ஒழுங்கமைக்க மூன்று வழிகள்',
        heads: ['ஏற்பாடு', 'என்ன நடக்கும்', 'யாருக்குப் பொருத்தம்'],
        rows: [
          [
            'ஒவ்வொருவராக',
            'யார் வேண்டுமானாலும் வரலாம். சிறந்த ஆட்டம் சாதனத்தில் இருக்கும்',
            'வந்து செல்பவர்களுக்கும் கண்காட்சி முறைக்கும்',
          ],
          [
            'முறை மாற்றி',
            'பெயர்கள் வரிசையில், ஒவ்வொருவருக்கும் ஒரு சட்டை, ஒவ்வொரு சுற்றுக்குப் பின்னும் பலகை',
            'பிறந்தநாள் குழுக்கள், சிறு அணிகள்',
          ],
          [
            'இரண்டு அணிகள்',
            'Orange, Blue அணிகள் மாறி மாறி, தலா மூன்று சுற்றுகள்; புள்ளிகள் கூட்டப்படும்',
            'வகுப்புகளுக்கோ துறைகளுக்கோ இடையிலான போட்டிகள்',
          ],
        ],
      },
      flow: {
        title: 'புதியவரும் முதல் பந்திலிருந்தே விளையாடலாம்',
        moments: [
          {
            name: 'முதல் பந்துகள்',
            text: 'சுற்று உடனே தொடங்கும். புதியவருக்கு முதல் பந்துகள் மெதுவாகவும் அருகிலும் வரும்; ஒவ்வொன்றுக்கும் உரிய அசைவு படமாகத் தெரியும்; தவறவிட்டாலும் வாய்ப்பு குறையாது. எட்டும் தூரம் குறைவாக உள்ளவரிடம் விளையாட்டும் குறைவாகவே எதிர்பார்க்கும்.',
          },
          {
            name: 'ஆட்டம்',
            main: true,
            text: 'ஒவ்வொரு அடிக்கும் வேகம் சற்று கூடும், தவறினால் குறையும். சுவரில் உள்ள வளையங்களுக்குக் கூடுதல் புள்ளிகள்.',
          },
          { name: 'நடனம்', text: 'பத்து விநாடிகள், ஒரு சிறு நடனத்தைத் திரை வீரர் பின்பற்றுவார்.' },
          { name: 'முடிவு', text: 'புள்ளிகளும் சிறந்த ஆட்டமும்; பின் அடுத்தவர்.' },
        ],
      },
      operator: [
        ['மெதுவான பயிற்சி', 'சுற்றுக்கு முன் வேண்டுபவர்களுக்கு ஒரு பொத்தான்'],
        ['இசையும் நடனமும்', 'இரண்டும், இசை மட்டும், அல்லது இரண்டும் இல்லாமல்'],
        ['குரல்', 'இயக்கலாம் அல்லது நிறுத்தலாம்'],
      ],
      limits: [
        'கைகள் எல்லாத் திசைகளிலும் வீசப்படும். பார்ப்பவர்கள் விளையாடுபவரின் பக்கத்தில் அல்லாமல் கோட்டிற்குப் பின்னால் நிற்க வேண்டும்.',
        'கேமராவை நோக்கி நேராக நீட்டிய கை, பக்கவாட்டில் நீட்டிய கையைவிடத் துல்லியம் குறைவாகவே அறியப்படும். விரல்கள் கணிக்கப்படுவதில்லை.',
        'கேமராவின் பார்வையிலிருந்து விலகினால் சுற்று நிற்கும்; திரும்பியதும் மூன்று எண்ணித் தொடரும். வாய்ப்பு எதுவும் குறையாது.',
      ],
      suits: [
        'புதியவர்களும் பழகியவர்களும் ஒரே நிலையத்தைப் பயன்படுத்தலாம்.',
        'உடற்கல்வி ஆசிரியருக்குத் தெரிந்த அசைவுகள்; ஒரு பாடவேளைக்குள் அடங்கும் சுற்றுகள்.',
        'மைதானமோ உபகரணமோ இல்லாமல் துறைகளுக்கிடையே ஒரு போட்டி.',
      ],
      end: {
        title: 'உங்கள் குழுவுடன் ஒரு சுற்று ஆடிப் பாருங்கள்',
        lead: 'அரங்கையும் குழுவையும் பற்றிச் சொல்லுங்கள். ஏற்ற ஏற்பாட்டையும் ஒரு நாளையும் பரிந்துரைக்கிறோம்.',
      },
    },
    cricket: {
      line: 'அரங்க விளக்கொளியில் ஓர் ஓவர் பேட்டிங்; லேசான மட்டையுடன், அல்லது வெறும் கைகளால்.',
      alt: 'இரவில் நிறைந்த கிரிக்கெட் அரங்கில் ஒரு மட்டையாளர், பின்னாலிருந்து; பந்துவீச்சாளர் ஓடி வருகிறார்',
      facts: ['ஆறு பந்துகள், சுமார் ஒரு நிமிடம்', 'சுமார் 3 x 3 மீட்டர்; மட்டையுடன் இன்னும் அதிகம்', kural],
      scene: {
        title: 'இந்தியாவில் பெரும்பாலானோருக்கு ஏற்கனவே தெரிந்த விளையாட்டு',
        text: 'விளையாடுபவர் வீசும்போது திரையில் உள்ள மட்டையாளர் முழுமையாக அடிக்கிறார். வீச்சு முந்தியதா, பிந்தியதா, சரியான நேரத்தில் வந்ததா, எவ்வளவு வலுவுடன் இருந்தது என்பதை ஒவ்வொரு பந்துக்குப் பின்னும் திரை சொல்லும். எதை மாற்ற வேண்டும் என்பது பார்ப்பவர்களுக்கும் தெரிந்துவிடும்.',
      },
      steps: [
        {
          name: 'பக்கவாட்டில் நிற்க',
          text: 'முன்தோள் திரையை நோக்கி, கைகள் சேர்ந்து. இடது கையா வலது கையா என்பது நிற்கும் விதத்திலேயே அறியப்படும்.',
        },
        {
          name: 'வளையத்தைக் கவனிக்க',
          text: 'பந்து வரும்போது வெள்ளை வளையம் பச்சை வளையத்தை நோக்கிச் சுருங்கும்.',
        },
        { name: 'வீச', text: 'இரு வளையங்களும் சேரும் கணத்தில், இரு கைகளாலும்.' },
      ],
      own: {
        kind: 'table',
        title: 'ஒரு பந்து எப்படி மதிப்பிடப்படுகிறது',
        lead: 'வீச்சின் நேரத்தையும் கைகளின் வேகத்தையும் கொண்டு; வேகம் ஆடுபவரின் கை நீளத்தை ஒப்பிட்டே அளக்கப்படுகிறது.',
        heads: ['நேரம்', 'பந்து செல்லும் திசை', 'ரன்கள்'],
        rows: [
          [
            'சரியான நேரம்',
            'வீசிய திசையில்: நேராக, இடப்புறம் அல்லது வலப்புறம்',
            '6, 4 அல்லது 2; வேகத்தைப் பொறுத்து',
          ],
          ['முந்தியது', 'அதே திசை, சற்று லெக் பக்கமாக', '1 அல்லது 2'],
          ['பிந்தியது', 'அதே திசை, சற்று ஆஃப் பக்கமாக', '1 அல்லது 2'],
          ['தவறியது', 'மட்டையைக் கடந்து செல்லும்', 'இல்லை'],
        ],
        note: 'கேமரா, நெட்வொர்க், டிவி ஆகியவற்றின் சிறு தாமதம் முதல் சில வீச்சுகளிலிருந்து அறியப்பட்டுக் கணக்கில் கொள்ளப்படுகிறது.',
      },
      flow: {
        title: 'குறுகிய சுற்றுகள்; காத்திருப்பவர்களுக்குத் தங்கள் முறை எப்போது என்பது தெரியும்',
        moments: [
          {
            name: 'அழைப்பு',
            text: 'யாரும் ஆடாதபோது விளையாட்டு தானே ஓர் ஓவர் ஆடி, அன்றைய சிறந்த ஐந்து புள்ளிகளைப் பெயர்கள் இல்லாமல் காட்டும்.',
          },
          {
            name: 'ஆறு பந்துகள்',
            main: true,
            text: 'கையை உயர்த்தினால் தொடங்கும். முதலிடத்திற்கு இன்னும் எத்தனை ரன்கள் தேவை என்பது ஆடும்போதே தெரியும்.',
          },
          {
            name: 'முடிவு',
            text: 'ரன்கள், பவுண்டரிகள், சிக்ஸர்கள், அதிகபட்ச வலு, அன்றைய இடம். நடுவில் விலகிச் சென்ற சுற்று கணக்கில் சேராது.',
          },
        ],
      },
      operator: [
        ['பந்தின் வேகம்', 'மெதுவாக, நடுத்தரம், வேகமாக'],
        ['மட்டை பிடிக்கும் கை', 'நிற்கும் விதத்திலிருந்து, அல்லது நிலையாக'],
        ['உண்மையான மட்டை', 'கண்காட்சி முறையில் அனுமதித்தால் மட்டும்'],
        ['குரல்', 'உரக்க, மெதுவாக அல்லது இல்லாமல்'],
      ],
      limits: [
        'லேசான பிளாஸ்டிக் அல்லது ஃபோம் மட்டை மட்டும்; மர மட்டை கூடாது. எல்லாப் பக்கமும் இரண்டு மீட்டர் காலியாக இருக்க வேண்டும். பொது நிகழ்ச்சிகளுக்கு வெறும் கைகளையே பரிந்துரைக்கிறோம்.',
        'உண்மையான மட்டையைப் பின்தொடர இரு சாதனங்களிலும் Android செயலி, நல்ல வெளிச்சம், ஒரே பிரகாசமான நிறத்தில் மட்டை ஆகியவை தேவை. அதன் முகப்பு, விளிம்பு, உயரம் கணிக்கப்படுவதில்லை.',
        'இது பொழுதுபோக்கு; பேட்டிங் பயிற்சி அல்ல. பந்துவீச்சு, களத்தடுப்பு, ஒரே நேரத்தில் இருவர் மோதும் ஆட்டம் ஆகியவை இல்லை.',
      ],
      suits: [
        'பொருள் வாங்க வந்தவர்களும் நேரம் ஒதுக்கக்கூடிய அளவு குறுகியது.',
        'சிறந்த புள்ளிகளின் அருகில் நிகழ்ச்சியின் பெயரும் சின்னமும் தெரியும்.',
        'முன்பு விளையாடியிராத சக ஊழியர்களும் ரன்களை ஒப்பிட்டுப் போட்டியிடலாம்.',
      ],
      end: {
        title: 'முதல் ஓவரை நீங்களே ஆடுங்கள்',
        lead: 'இடத்தையும் எதிர்பார்க்கும் கூட்டத்தையும் பற்றிச் சொல்லுங்கள்.',
      },
    },
    'brain-jump': {
      line: 'மாணவர்கள் அசைவால் பதிலளிக்கும் தமிழ், ஆங்கிலக் கேள்விகள்.',
      alt: 'விடைகள் உள்ள மூன்று பலகைகளும் அவற்றின் முன் ஓர் அனிமேஷன் கதாபாத்திரமும் உள்ள பள்ளி முற்றம்',
      facts: [
        'ஐந்து கேள்விகள், நேரக் கட்டுப்பாடு இல்லை',
        'சுமார் 3 x 3 மீட்டர்; அடியின் அளவை மாற்றலாம்',
        'திரையில் தமிழும் ஆங்கிலமும்; சாதனத்தில் குரல் வசதி இருந்தால் ஒலியாகவும்',
      ],
      scene: {
        title: 'சரியான விடையை நோக்கி நடந்து சென்று பதிலளிக்கலாம்',
        text: 'படத்துடன் ஒரு கேள்வி தோன்றும்; தேவையான அளவு மீண்டும் கேட்கலாம். மூன்று பலகைகளில் சாத்தியமான விடைகள். தவறினால் அந்தப் பலகை மங்கி ஒரு குறிப்பு தோன்றும்; மீண்டும் தவறினால் Moti என்ற கதாபாத்திரம் சரியான பலகையைக் காட்டும். யாரும் வெளியேற்றப்படுவதில்லை; தரவரிசையும் இல்லை.',
      },
      steps: [
        {
          name: 'பலகைக்கு நடக்க',
          text: 'இடது, நடு, வலது. கடந்து சென்றால் மட்டும் அது பதிலாகாது; முடிவை மாற்ற நேரம் உண்டு.',
        },
        {
          name: 'கையை உயர்த்த',
          text: 'சற்று நேரம் உயர்த்தியே வைத்திருக்க வேண்டும்; தற்செயலான அசைவு பதிலாகாது.',
        },
        {
          name: 'அமர்ந்தபடியும் ஆடலாம்',
          text: 'இடது பலகைக்கு இடது கை, வலது பலகைக்கு வலது கை, நடுவுக்கு இரு கைகளும்.',
        },
      ],
      own: {
        kind: 'counts',
        title: 'எட்டுத் தலைப்புகளில் 217 கேள்விகள்',
        lead: 'மூன்று முதல் ஐந்து, ஐந்து முதல் ஏழு, ஏழு முதல் பத்து வயதினருக்காக. ஆசிரியர்கள் தங்கள் சொந்தச் சுற்றுகளை இந்த இணையதளத்திலேயே உருவாக்கலாம்.',
        rows: [
          [52, 'ஆங்கில எழுத்துகள்', 'படங்களுடன் A முதல் Z வரை, சிறு சொற்கள், விடுபட்ட எழுத்துகள்'],
          [43, 'தமிழ் எழுத்துகள்', 'உயிர், மெய், சொல்லின் முதல் எழுத்து, வாசிக்கச் சொற்கள்'],
          [38, 'எண்கள்', 'எண்ணுதல், முன்னும் பின்னும், கூட்டல், கழித்தல்'],
          [22, 'விலங்குகள்', 'பெயர்கள், ஒலிகள், எது பறக்கும், எது பால் தரும்'],
          [17, 'நிறங்கள்', 'பத்து நிறங்கள், பொருள்களின் நிறம், இரண்டைக் கலத்தல்'],
          [17, 'வீட்டுப் பொருள்கள்', 'பெயர்களும் அவற்றின் பயன்களும்'],
          [16, 'பழங்களும் காய்கறிகளும்', 'பெயர்கள், சுவை, விளையும் இடம்'],
          [12, 'வடிவங்கள்', 'எட்டு வடிவங்கள், அவற்றின் மூலைகளும் பக்கங்களும்'],
        ],
      },
      flow: {
        title: 'மாணவரின் வேகத்திலேயே ஒரு சுற்று',
        moments: [
          {
            name: 'பயிற்சி',
            text: 'ஒரு பலகையில் நட்சத்திரம். எழுத்துகள், முதல் சொற்கள், பத்து வரையிலான எண்கள் ஆகியவை கேட்கப்படும் முன் காட்டப்படும்.',
          },
          { name: 'கேள்விகள்', main: true, text: 'ஒவ்வொன்றும் விடை காணும் வரை தொடரும்.' },
          {
            name: 'முடிவு',
            text: 'முதல் முயற்சிக்கு ஒரு நட்சத்திரம், உதவியுடன் சொன்ன பதிலுக்கு வேறொன்று; மீண்டும் பார்க்க வேண்டியவையும் தெரியும்.',
          },
          {
            name: 'அடுத்த மாணவர்',
            text: 'மாணவர் விலகிச் சென்றால் சுற்று காத்திருக்கும்; 40 விநாடிகளுக்குப் பின் தானே முடியும்.',
          },
        ],
      },
      operator: [
        ['மொழி', 'தமிழ் அல்லது ஆங்கிலம்'],
        ['கேள்விகள்', 'வயதுப் பிரிவும் தலைப்புகளும்'],
        ['பதிலளிக்கும் முறை', 'நின்றோ அமர்ந்தோ; எவ்வளவு நகர வேண்டும், கை எவ்வளவு நேரம் உயர்ந்திருக்க வேண்டும்'],
        ['ரிமோட்', 'மீண்டும் சொல்ல, அல்லது அடுத்த கேள்விக்குச் செல்ல'],
      ],
      limits: [
        'கற்றல் முடிவுகள் பற்றி நாங்கள் எந்த உறுதியும் தரவில்லை. இதுபற்றி இன்னும் ஆய்வு எதுவும் இல்லை.',
        'கேள்விகள் பொதுவான அடிப்படைகளைப் பற்றியவை; குறிப்பிட்ட பாடத்திட்டம் எதையும் பின்பற்றுவதில்லை. முதல் வகுப்புக்கு முன் ஓர் ஆசிரியர் அவற்றைப் பார்த்துக்கொள்வது நல்லது.',
        'டிவியிலோ ஃபோனிலோ தமிழ்க் குரல் வசதி இருந்தால் மட்டுமே தமிழ் பேசப்படும்.',
        'மாணவரைப் பற்றி எதுவும் சேமிக்கப்படுவதில்லை; எனவே முன்னேற்ற அறிக்கைகளும் இல்லை.',
      ],
      suits: [
        'ஒரு மாணவர் பதிலளிக்க, வகுப்பு யோசனை சொல்லும்; பாடவேளை, இடைவேளை, செயல்பாட்டு நாள் எதற்கும் பொருந்தும்.',
        'அதே நிலையத்தில், விளையாட்டு அனுபவங்களுக்கு இடையே அமைதியான ஒரு தேர்வு.',
        'தலைப்புகளையும் மொழியையும் பெற்றோர் தேர்ந்தெடுக்கலாம்; குழந்தை யோசிக்கும் வரை சுற்று காத்திருக்கும்.',
      ],
      end: {
        title: 'உங்கள் வகுப்பு ஒன்றுடன் பாருங்கள்',
        lead: 'உங்கள் பள்ளி அல்லது மையத்தைப் பற்றிச் சொல்லுங்கள். உங்கள் கால அட்டவணைக்கு ஏற்ப டெமோவைத் திட்டமிடுகிறோம்.',
      },
    },
    'dance-twin': {
      line: 'திரையின் முன் நிற்பவரை அப்படியே பின்பற்றும், மேடையில் ஆடும் அனிமேஷன் கதாபாத்திரம்.',
      alt: 'மூன்று வளைவுகள் உள்ள ஒளிரும் மேடையில் ஆடும் ஓர் அனிமேஷன் கதாபாத்திரம்',
      facts: ['சுமார் 40 விநாடிகள்', 'சுமார் 3 x 3 மீட்டர்', kural],
      scene: {
        title: 'வழிமுறையைப் படிக்கும் முன்பே அது பதிலளிக்கிறது',
        text: 'கேமரா பார்த்த உடனேயே, சுற்று தொடங்கும் முன்பே, வருபவரின் அசைவைக் கதாபாத்திரம் பின்பற்றத் தொடங்கும். ஓர் அரங்கில் இந்த நிறுவல் என்ன செய்கிறது என்பதைக் காட்ட இதுவே விரைவான வழி. தவறான அசைவு என்று எதுவும் இல்லை.',
      },
      steps: [
        {
          name: 'முன்னே வந்து நிற்க',
          text: 'கதாபாத்திரம் உடனே பின்பற்றும். கையை உயர்த்தினால் இசை தொடங்கும்.',
        },
        { name: 'ஆட', text: 'எந்தப் பாணியிலும்; சிறிதாகவோ பெரிதாகவோ, சுழன்றும் ஆடலாம்.' },
        {
          name: 'வளைவுகளை ஒளிரச் செய்ய',
          text: 'சுமார் 20 விநாடி உற்சாக நடனத்தில் மூன்றும் ஒளிரும்; இசைக்கருவிகளும் கூடும்.',
        },
      ],
      own: {
        kind: 'sides',
        title: 'எது பின்பற்றப்படுகிறது, எது இல்லை',
        sides: [
          {
            name: 'ஆடுபவரைப் பின்பற்றுபவை',
            points: [
              'கைகளும் கால்களும்',
              'உடலின் சுழற்சிகள்',
              'சாய்தலும் குனிதலும்',
              'குதிப்புகளும் உயர்த்திய முழங்கால்களும்',
            ],
          },
          {
            name: 'தானாக நடப்பவை',
            points: ['புன்னகை, கண்கள், இமைத்தல்', 'விரல்கள்', 'ஆடுபவர் விலகியதும் கையசைத்து அழைத்தல்'],
          },
        ],
      },
      flow: {
        title: 'ஒரு குறுகிய சுற்று; பிறகு மேடை காலி',
        moments: [
          {
            name: 'அழைப்பு',
            text: 'கேமராவின் முன் யாராவது நிற்கும் வரை கதாபாத்திரம் தன் சொந்த நடனத்தை ஆடும்.',
          },
          {
            name: 'நடனம்',
            main: true,
            text: 'ஆடுபவர் விலகினால் சுற்று காத்திருக்கும்.',
          },
          {
            name: 'முடிவு',
            text: 'வளைவுக்கு ஒன்றாக, மூன்று நட்சத்திரங்கள் வரை. ஆடியவர் சென்ற பன்னிரண்டு விநாடிகளில் மேடை மீண்டும் அழைக்கும்.',
          },
        ],
      },
      operator: [
        ['கதாபாத்திரம்', 'ஒன்பது உடைகள், மூன்று சிகை அலங்காரங்கள், முடிக்கும் சருமத்திற்கும் நிறங்கள்'],
        ['குரல்', 'உரக்க, மெதுவாக அல்லது இல்லாமல்'],
        ['கண்காட்சி முறை', 'தனியாக, அல்லது மற்ற அனுபவங்களுடன் மாறி மாறி'],
      ],
      limits: [
        'ஒரு நேரத்தில் ஒருவர். கேமரா சரியான நபரைப் பின்தொடர, மற்றவர்கள் கோட்டிற்குப் பின்னால் காத்திருக்க வேண்டும்.',
        'கதாபாத்திரம் எவ்வளவு நெருக்கமாகப் பின்பற்றும் என்பது ஃபோன், நெட்வொர்க், வெளிச்சம் ஆகியவற்றைப் பொறுத்தது. நிகழ்ச்சிக்கு முன் அந்த இடத்திலேயே சோதித்துப் பார்ப்பது நல்லது.',
        'டிவியின் ஒலிபெருக்கி ஓர் அறைக்குப் போதும்; அரங்கிற்குப் போதாது.',
      ],
      suits: [
        'போட்டியிட விரும்பாத விருந்தினர்களும் பங்கேற்கலாம்; திருமணமானாலும் அறிமுக விழாவானாலும்.',
        'கடந்து செல்பவர்களுக்கும் அது பதிலளிக்கும்.',
        'புள்ளிகளைவிட நடனத்தை விரும்பும் குடும்பத்தினருக்கு.',
      ],
      end: {
        title: 'நீங்கள் அசையுங்கள், அது பதிலளிக்கும்',
        lead: 'பெரிய திரையில் காட்டும்படி எங்களைக் கேளுங்கள்.',
      },
    },
    'dance-studio': {
      line: 'புள்ளிகள் இல்லாத சுதந்திர நடனம்; நீங்கள் தேர்ந்தெடுக்கும் இசைக்கு; பதிவு வசதி உள்ள சாதனங்களில் ஒரு சிறு காணொளியும்.',
      alt: 'மூன்று வளைவுகள் உள்ள ஒளிரும் மேடையில் ஆடும் ஓர் அனிமேஷன் கதாபாத்திரம்',
      facts: ['வரம்பு இல்லை; காணொளி 15, 30 அல்லது 60 விநாடிகள்', 'சுமார் 3 x 3 மீட்டர்', kural],
      scene: {
        title: 'திரையின் முன் ஒரு சிறிய பதிவுக் கூடம்',
        text: 'ஸ்டுடியோ, Dance Twin-இலிருந்து திறக்கிறது; அதே மேடை, நட்சத்திரங்களும் நேரக் கணக்கும் இல்லாமல். இசைக்கு உதவவும், பதிவுக்கு முன் அனுமதி கேட்கவும் திரையருகே ஒருவர் இருப்பதைப் பரிந்துரைக்கிறோம். வேகமாக நகரும் வரிசைக்கு Dance Twin ஏற்றது.',
      },
      steps: [
        {
          name: 'தயாராக',
          text: 'உடை, முடி, நிறங்களையும், எங்கள் பாடலையோ சாதனத்தில் உள்ள ஒன்றையோ தேர்ந்தெடுங்கள்.',
        },
        { name: 'ஆட', text: 'ஒவ்வோர் அசைவையும் கதாபாத்திரம் பின்பற்றும். திருப்தியாகும் வரை பயிலலாம்.' },
        {
          name: 'பதிவு செய்ய',
          text: 'பின்னால் சென்று நிற்க எண்ணிக்கை நேரம் தரும். எந்த நேரத்திலும் நிறுத்தலாம்.',
        },
      ],
      own: {
        kind: 'table',
        title: 'இரண்டு வகைக் காணொளிகள்',
        heads: ['காணொளி', 'என்ன தெரியும்', 'என்ன தேவை'],
        rows: [
          ['கதாபாத்திரம் மட்டும்', 'மேடையில் கதாபாத்திரமும் இசையும்', 'எந்தக் கேமரா ஏற்பாடும்'],
          [
            'ஆடுபவரும் கதாபாத்திரமும்',
            'ஆடுபவரின் கேமராப் படமும் அதன் முன் கதாபாத்திரமும்',
            'ஆடுபவரைப் படமெடுக்கும் ஃபோன், டேப்லெட் அல்லது கணினி. ஃபோனைக் கேமராவாகக் கொண்ட டிவியில் இயலாது; ஃபோன் படம் எதையும் அனுப்புவதில்லை',
          ],
        ],
      },
      flow: {
        title: 'ஒவ்வொரு முறையும் முதலில் ஒப்புதல்',
        moments: [
          {
            name: 'ஒப்புதல்',
            text: 'காணொளியில் என்ன இருக்கும் என்பதைத் திரை தெரிவிக்கும். கேமராப் படம் இடம்பெறும்போது, படத்தில் உள்ள ஒவ்வொருவரின் ஒப்புதலையும், ஒவ்வொரு குழந்தைக்கும் பெற்றோரின் ஒப்புதலையும் கேட்கும். யாராவது மாற்றும் வரை "இப்போது வேண்டாம்" என்பதே தேர்வில் இருக்கும்.',
          },
          {
            name: 'பதிவு',
            main: true,
            text: 'பதிவு நடப்பதை ஒரு சிவப்புப் புள்ளி காட்டும்.',
          },
          { name: 'முடிவு செய்ய', text: 'பார்த்த பின் சேமிக்கலாம்; அல்லது அழித்துவிட்டு மீண்டும் ஆடலாம்.' },
        ],
      },
      operator: [
        ['இசை', 'எங்கள் பாடல், அல்லது சாதனத்தில் உள்ள பாடலோ காணொளியோ; அதன் ஒலி மட்டும் பயன்படும்'],
        ['காணொளிகள்', 'Android சாதனத்தின் கேலரியில், அல்லது உலாவியின் பதிவிறக்கங்களில்'],
        ['கண்காட்சி முறை', 'வருபவர்கள் பதிவு செய்யப்படாதிருக்க, அங்கே கிடைக்காது'],
      ],
      limits: [
        'சொந்தப் பாடலுடன் காணொளியைப் பகிர்பவருக்கு அந்தப் பாடலைப் பயன்படுத்தும் உரிமை இருக்க வேண்டும். பாதுகாக்கப்பட்ட பாடல்களைத் திறக்க இயலாது.',
        'பதிவு செய்ய முடியுமா என்பது சாதனத்தைப் பொறுத்தது. Android செயலிக்குள் பதிவு செய்வது, நாங்கள் முன்மொழியும் சாதனங்களில் இனிமேல்தான் உறுதி செய்யப்பட வேண்டும். இயலாத சாதனத்தில் ஸ்டுடியோ நடனத்திற்கு மட்டுமே.',
        'மெதுவான சாதனத்தில் காணொளி சிறியதாகவும் சீர்மை குறைந்தும் இருக்கும்.',
        'எதுவும் இணையத்திற்கு அனுப்பப்படுவதில்லை. விருந்தினர்கள் தங்கள் காணொளியை வரவேற்பாளரின் சாதனத்திலிருந்து பெறுவார்கள்.',
      ],
      suits: [
        'பிறந்தநாள், திருமணம், அறிமுக விழா ஆகியவற்றின் நினைவாக.',
        'ஒரு நடனத்தைப் பயின்று சேமித்துக்கொள்ள விரும்பும் குடும்பத்திற்கு.',
      ],
      end: {
        title: 'உங்கள் நிகழ்ச்சிக்கு ஒரு நடன மூலையைத் திட்டமிடுங்கள்',
        lead: 'விருந்தினர்களையும் இசையையும் பற்றிச் சொல்லுங்கள். பொருத்தமான உபகரணங்களைப் பரிந்துரைக்கிறோம்.',
      },
    },
  },
};
