/**
 * One page for each experience. Rounds, settings and limits are those of the software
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
  /** Round, movement, floor, languages. */
  readonly facts: readonly [string, string, string, string];
  readonly scene: { readonly title: string; readonly text: readonly string[] };
  /** In the order of `experienceLooks[id].poses`. */
  readonly play: { readonly title: string; readonly steps: readonly Named[] };
  readonly own: Own & { readonly title: string; readonly lead: string; readonly note?: string };
  readonly flow: {
    readonly title: string;
    readonly lead: string;
    readonly moments: readonly (Named & { readonly time?: string })[];
  };
  readonly operator: readonly (readonly [string, string])[];
  readonly limits: readonly string[];
  /** Why it fits there, in the order of `experienceLooks[id].solutions`. */
  readonly suits: { readonly title: string; readonly why: readonly string[] };
  readonly end: { readonly title: string; readonly lead: string };
}
export interface ExperienceLook {
  readonly poses: readonly PoseName[];
  readonly solutions: readonly SolutionId[];
  readonly demo?: DemoId;
}
export const experienceLooks: Readonly<Record<ExperienceId, ExperienceLook>> = {
  skybound: {
    poses: ['stand', 'raise', 'step', 'jump', 'squat'],
    solutions: ['play-areas', 'malls', 'events'],
  },
  'wall-volley': {
    poses: ['step', 'set', 'bump', 'squat', 'smash'],
    solutions: ['play-areas', 'schools', 'corporate'],
  },
  cricket: {
    poses: ['raise', 'batReady', 'batUp', 'batSwing'],
    solutions: ['malls', 'events', 'corporate'],
  },
  'brain-jump': {
    poses: ['stand', 'step', 'raise', 'sit'],
    solutions: ['schools', 'play-areas', 'home'],
    demo: 'class',
  },
  'dance-twin': {
    poses: ['danceC', 'raise', 'danceA', 'danceB'],
    solutions: ['events', 'malls', 'home'],
    demo: 'dance',
  },
  'dance-studio': {
    poses: ['stand', 'danceC', 'danceA', 'both'],
    solutions: ['events', 'home'],
    demo: 'dance',
  },
};

interface PageWords {
  readonly facts: readonly [string, string, string, string];
  readonly operator: { readonly title: string; readonly lead: string };
  readonly limits: string;
  readonly demo: string;
  readonly previous: string;
  readonly next: string;
}
export const experiencePage: Local<PageWords> = {
  en: {
    facts: ['One round', 'Movement', 'Free floor', 'Languages'],
    operator: {
      title: 'What the operator decides',
      lead: 'Set with the remote control, before opening or between two rounds.',
    },
    limits: 'What to know beforehand',
    demo: 'Try it in your browser',
    previous: 'Previous experience',
    next: 'Next experience',
  },
  ta: {
    facts: ['ஒரு சுற்று', 'அசைவு', 'காலி இடம்', 'மொழிகள்'],
    operator: {
      title: 'இயக்குநர் முடிவு செய்பவை',
      lead: 'திறப்பதற்கு முன்போ இரண்டு சுற்றுகளுக்கு இடையிலோ ரிமோட் மூலம் அமைக்கலாம்.',
    },
    limits: 'முன்கூட்டியே அறிய வேண்டியவை',
    demo: 'உங்கள் உலாவியில் முயன்று பார்க்க',
    previous: 'முந்தைய அனுபவம்',
    next: 'அடுத்த அனுபவம்',
  },
};

export const experiencePages: Local<Record<ExperienceId, ExperienceText>> = {
  en: {
    skybound: {
      line: 'A run along a jungle bridge, steered by stepping aside, jumping and squatting.',
      alt: 'The runner on a wooden bridge in a jungle valley, seen from behind, with a stone guardian ahead',
      facts: [
        '60 seconds in party mode',
        'Step aside, jump, squat',
        'About 3 by 3 metres',
        'Screen in English, spoken lines in Tamil or English',
      ],
      scene: {
        title: 'Everybody sees the next obstacle at the same time',
        text: [
          'The runner moves along a wooden bridge above a jungle valley and never stops by himself. The player decides which lane he takes, when he leaves the boards and when he goes low.',
          'Stone guardians block a lane, logs lie across the bridge and timber gates hang low. The people waiting see what is coming as early as the player does, so they shout, lean and learn the course before their own turn.',
        ],
      },
      play: {
        title: 'Three movements carry the whole run',
        steps: [
          {
            name: 'Stand in the marked place',
            text: 'The software measures where the player stands and how tall they are. Nothing is put on.',
          },
          { name: 'Raise a hand', text: 'A count of three, and the run begins.' },
          {
            name: 'Step aside',
            text: 'One step changes the lane, past a guardian or onto a trail of coins.',
          },
          {
            name: 'Jump',
            text: 'Over the logs, and in the full course over gaps in the bridge.',
          },
          { name: 'Squat', text: 'The runner slides under the gate.' },
        ],
      },
      own: {
        kind: 'table',
        title: 'Four courses for four situations',
        lead: 'The scenery stays the same. What changes is how forgiving the run is and when it ends.',
        heads: ['Course', 'How it runs', 'Suited to'],
        rows: [
          [
            'Party',
            '60 seconds, slowly getting faster. A collision costs about a second, then the run goes on',
            'Events and queues, because every turn has the same length',
          ],
          [
            'Easy',
            'One obstacle at a time at an even pace. Ends at the first collision or after 800 metres',
            'Home, and the course that exhibition mode uses',
          ],
          [
            'Full',
            'Starts faster and speeds up, with gaps and slaloms. Ends at the first collision',
            'Regular players who want a record',
          ],
          ['Practice', '600 metres of coins without an obstacle', 'A first try without pressure'],
        ],
      },
      flow: {
        title: 'How party mode keeps a queue moving',
        lead: 'The screen gives one instruction at a time. An operator watches over the floor and does not have to explain the game.',
        moments: [
          {
            name: 'Step in',
            text: 'The screen shows the camera picture, the place to stand and the next thing to do.',
          },
          {
            name: 'Name',
            text: 'The game asks for a name aloud. Without an answer it writes Player 1, Player 2 and so on.',
          },
          {
            name: 'Run',
            time: '60 seconds',
            text: 'The camera follows only the player who began.',
          },
          {
            name: 'Result',
            text: 'Score, distance, coins and the place among tonight’s best ten.',
          },
          {
            name: 'Next player',
            text: 'Whoever walks away from the result makes room. Nobody has to press anything.',
          },
        ],
      },
      operator: [
        ['Course', 'Party, Easy, Full or Practice. Exhibition mode uses Easy'],
        ['Runner', 'A man or a woman'],
        [
          'Scoreboard',
          'With names and small photos in party mode. Photos can be switched off, and the board can be cleared at any time',
        ],
        ['Feedback', 'A link of your own, shown as a QR code after the round'],
        ['Voice', 'Tamil or English, loud, soft or off'],
      ],
      limits: [
        'Players jump and squat. The floor has to be dry and level, with nothing lying in the marked place.',
        'Party mode takes a small photo for the board when the device has a camera of its own, and says so on the start screen. Photos stay on the device. With a phone as the camera there are none, because the phone sends no picture.',
        'Names are heard by the speech recognition of the device, which can depend on an internet service. The remote control works in its place.',
        'Quick movements are missed when the camera sees badly. Light from the front and the whole body in the picture matter more here than in the other experiences.',
      ],
      suits: {
        title: 'Where it works well',
        why: [
          'A picture that can be read from the entrance, and in party mode the same minute for every ticket.',
          'While nobody plays, the runner shows the course by himself and gives people a reason to come closer.',
          'The board of the best ten brings guests back for a second turn.',
        ],
      },
      end: {
        title: 'Run it once yourself',
        lead: 'Tell us where you would set it up. We bring the equipment and you play before you decide.',
      },
    },
    'wall-volley': {
      line: 'One player, one wall, two minutes. The ball comes back at three heights, and each asks for a different movement.',
      alt: 'A volleyball player in an indoor hall in front of a rebound wall with glowing rings',
      facts: [
        'Two minutes, three lives',
        'Step, reach, pass, squat, smash',
        'About 3 by 3 metres',
        'Screen in English, spoken guidance in Tamil or English',
      ],
      scene: {
        title: 'The player on the court moves like the player in the room',
        text: [
          'Arms, legs, lean and jump are carried over to the character all the time, not only when the ball is hit. Friends in the audience recognise who is playing by the way they move.',
          'A ring on the floor shows where the ball will come down. Rings on the wall are worth extra points. The speed follows the player: a little faster after every hit, slower after a miss.',
        ],
      },
      play: {
        title: 'Real volleyball movements, without the ball',
        steps: [
          { name: 'Go to the ring', text: 'A step or two to where the ball will arrive.' },
          { name: 'High ball', text: 'Both hands above the head, as in a set.' },
          { name: 'Middle ball', text: 'Forearms together and low, as in a pass.' },
          { name: 'Low ball', text: 'Go down and dig it out.' },
          { name: 'Smash', text: 'A swing of either hand: a faster ball and more points.' },
        ],
      },
      own: {
        kind: 'table',
        title: 'Three ways to organise the players',
        lead: 'There is always one player on the floor. How the turns add up is chosen on the start screen.',
        heads: ['Arrangement', 'What happens', 'Suited to'],
        rows: [
          [
            'One by one',
            'Anybody steps in and plays. The best rally stays on the device',
            'Walk-in visitors and exhibition mode',
          ],
          [
            'Taking turns',
            'Names in line, a shirt with colour and number for each, and the board after every round',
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
        title: 'A newcomer is ready before the clock starts',
        lead: 'Warm-up, music and dance can be switched off when the queue is long. The turn is then little more than the rally itself.',
        moments: [
          {
            name: 'Body check',
            text: 'Hands up, hands together, squat. The game asks less of a player who reaches less.',
          },
          { name: 'Practice', text: 'One slow ball for each movement, without a score.' },
          {
            name: 'Rally',
            time: 'Two minutes',
            text: 'Shorter when three balls have got past the player.',
          },
          { name: 'Dance', time: '10 seconds', text: 'The character copies a short dance.' },
          { name: 'Result', text: 'Score and best rally, then the next player.' },
        ],
      },
      operator: [
        ['Players', 'One by one, in turns by name, or two teams'],
        ['Warm-up', 'Body check and practice before a first round, or straight to the rally'],
        ['Music and dance', 'Both, music only, or neither'],
        ['Voice', 'Tamil, English or off'],
        ['Exhibition mode', 'Without names and without teams'],
      ],
      limits: [
        'Arms swing in every direction. The audience stands behind the line, not beside the player.',
        'One camera estimates depth. An arm stretched straight at the camera is read less exactly than one to the side.',
        'Fingers are not read. The character has hands, but they do not copy the player’s grip.',
        'When the camera loses the player, the round pauses and goes on after a count of three. No life is lost.',
      ],
      suits: {
        title: 'Where it works well',
        why: [
          'The speed adjusts to each player, so beginners and regulars can use the same station.',
          'Movements that a sports teacher knows, in rounds that fit into a period.',
          'Two teams, three rounds each: a contest between departments without a court or kit.',
        ],
      },
      end: {
        title: 'Play a rally with your team',
        lead: 'Tell us about the hall and the group. We suggest an arrangement and a day.',
      },
    },
    cricket: {
      line: 'Six deliveries under stadium lights. The player swings as the ring closes, with a light bat or with empty hands.',
      alt: 'A batter in a full cricket stadium at night, seen from behind, as the bowler runs in',
      facts: [
        'Six balls, about a minute',
        'One swing with both hands',
        'About 3 by 3 metres; more with a bat',
        'Screen in English, shouts and voice in Tamil or English',
      ],
      scene: {
        title: 'A sport that most visitors in India already know',
        text: [
          'The bowler runs in, a white ring closes on a green one, and the player swings. The batter on the screen plays a full stroke in the direction that the timing gives.',
          'After each ball the screen says whether the swing was early, late or on time, and how much power it had. The player knows what to change for the next one, and so does everybody watching.',
        ],
      },
      play: {
        title: 'One swing, six chances',
        steps: [
          { name: 'Raise a hand', text: 'The over begins after a count of three.' },
          {
            name: 'Stand side-on',
            text: 'Front shoulder to the screen, hands together. Left- or right-handed is read from the stance.',
          },
          { name: 'Watch the ring', text: 'It closes as the ball arrives.' },
          {
            name: 'Swing',
            text: 'The moment decides the direction, the speed of the hands decides the runs.',
          },
        ],
      },
      own: {
        kind: 'table',
        title: 'How a ball is judged',
        lead: 'Only the timing and the speed of the swing count, and speed is measured against the length of the player’s own arm.',
        heads: ['Timing', 'Where the ball goes', 'Runs'],
        rows: [
          [
            'On time',
            'Straight, or the way a real bat sent it',
            '6, 4 or 2, by the speed of the hands',
          ],
          ['Early', 'To the leg side', '1 or 2'],
          ['Late', 'To the off side or behind', '1 or 2'],
          ['Missed', 'Past the bat', 'None'],
        ],
        note: 'The short delay of camera, network and TV is learned from the first swings and taken into account.',
      },
      flow: {
        title: 'A turn of about a minute',
        lead: 'Every turn has six balls, so the people waiting can see how long it will take.',
        moments: [
          {
            name: 'Invitation',
            text: 'While nobody plays, the game bats an over by itself and shows the top scores of the day.',
          },
          {
            name: 'Six balls',
            time: 'About a minute',
            text: 'The player sees how many runs are missing to the top score.',
          },
          { name: 'Result', text: 'Runs, fours, sixes, best power and the place of the day.' },
          {
            name: 'Next player',
            text: 'A player who walks off in the middle ends the round, and it does not count.',
          },
        ],
      },
      operator: [
        ['Ball speed', 'Slow, medium or fast'],
        ['Batting hand', 'Read from the stance, or fixed to left or right'],
        ['Real bat', 'Off in exhibition mode unless the operator allows it'],
        ['Top scores', 'The best five of the day, as Player 1, Player 2 and so on'],
        ['Voice', 'Tamil or English, loud, soft or off'],
      ],
      limits: [
        'Only light plastic or foam bats, never wood, and two metres clear on every side of the player. For public events we recommend empty hands.',
        'Following a real bat needs the Android app on both devices, good light and a bat in one bright colour. Without it, the timing chooses the stroke.',
        'The face, the edge and the height of the bat are not read. This is entertainment and not batting practice.',
        'It is one over of batting. There is no bowling, no fielding and no match between two players at once.',
      ],
      suits: {
        title: 'Where it works well',
        why: [
          'Six balls are short enough for people who only came to shop.',
          'The name and logo of the event stand on the screen, together with the best five of the day.',
          'Colleagues can compare runs without having played before.',
        ],
      },
      end: {
        title: 'Face the first over yourself',
        lead: 'Tell us about the place and the crowd you expect. We answer with a proposal and a date for a demo.',
      },
    },
    'brain-jump': {
      line: 'Questions in Tamil and English, answered by walking to one of three boards and raising a hand.',
      alt: 'A school yard with three boards that show possible answers, and a character in front of them',
      facts: [
        'Five questions, no clock',
        'Walk and raise a hand; seated play possible',
        'About 3 by 3 metres; the step size is adjustable',
        'Tamil and English, on the screen and spoken',
      ],
      scene: {
        title: 'The answer is a place in the room',
        text: [
          'A question appears with a picture, and three boards show possible answers. The student steps to one of them and holds a hand up. Walking past a board does not count, so there is time to change one’s mind.',
          'After a wrong answer that board goes grey and a hint appears. After a second one, a character named Moti shows the right board and the student goes there. Nobody leaves the round and nobody is ranked.',
        ],
      },
      play: {
        title: 'Thinking first, then walking',
        steps: [
          {
            name: 'Listen and look',
            text: 'The question is shown and spoken. It can be repeated as often as needed.',
          },
          {
            name: 'Walk to a board',
            text: 'Left, middle or right. The teacher sets how far a step has to be.',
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
      },
      own: {
        kind: 'counts',
        title: '217 questions in eight topics',
        lead: 'Arranged for ages three to five, five to seven and seven to ten. Teachers can add a round of five questions of their own on this website.',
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
        lead: 'No question is timed. The teacher decides when the next student comes forward.',
        moments: [
          { name: 'Practice', text: 'A star on one board: go there and raise a hand.' },
          {
            name: 'Shown first',
            text: 'Letters, first words and numbers up to ten are shown before they are asked.',
          },
          {
            name: 'Questions',
            time: 'Five, no clock',
            text: 'With hints, until each one is solved.',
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
        ['Age', 'Three to five, five to seven, seven to ten, or all'],
        ['Topics', 'Each of the eight can be left out'],
        ['Answering', 'Standing or seated, how far to step, how long the hand stays up'],
        ['Remote control', 'Say it again, or go to the next question'],
      ],
      limits: [
        'We make no claim about learning results. There is no study on it yet.',
        'The questions cover general basics and follow no particular syllabus. We recommend that a teacher looks through them before the first lesson.',
        'Tamil is always shown on the screen. It is spoken only where the TV or phone has a Tamil voice.',
        'Nothing about a student is stored, so there are no progress reports either.',
      ],
      suits: {
        title: 'Where it works well',
        why: [
          'One student answers and the class calls out ideas. It fits a lesson, a break or an activity day.',
          'A quiet choice beside the sport experiences, on the same station.',
          'Parents choose the topics and the language, and the round waits while a child thinks.',
        ],
      },
      end: {
        title: 'See it with one of your classes',
        lead: 'Tell us about your school or centre. We plan the demonstration around your timetable.',
      },
    },
    'dance-twin': {
      line: 'A character on a stage copies whoever stands in front of the screen: arms, turns, jumps and raised knees.',
      alt: 'A character dancing on a lit stage with three arches',
      facts: [
        'About 40 seconds',
        'The whole body, freely',
        'About 3 by 3 metres',
        'Screen in English, spoken lines in Tamil or English',
      ],
      scene: {
        title: 'It answers before anybody has read an instruction',
        text: [
          'The character copies a visitor as soon as the camera sees them, even before a round has begun. In a hall this is the quickest way to show what the installation does.',
          'A round is about 40 seconds of music written for this stage. Lively dancing lights three arches and brings in more instruments. There are no steps to learn and no wrong moves.',
        ],
      },
      play: {
        title: 'Nothing to learn beforehand',
        steps: [
          { name: 'Step in front', text: 'The character starts to copy at once.' },
          { name: 'Raise a hand', text: 'A count of three, and the music begins.' },
          { name: 'Dance', text: 'Any style, small or large, facing the screen or turning.' },
          {
            name: 'Light the arches',
            text: 'About 20 seconds of lively dancing light all three.',
          },
        ],
      },
      own: {
        kind: 'sides',
        title: 'What is copied and what is not',
        lead: 'The camera gives points of the body, not a face. We would rather say so than let visitors look for it.',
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
              'A dance of its own while nobody is there',
              'A wave when the dancer has left the picture',
            ],
          },
        ],
      },
      flow: {
        title: 'Forty seconds, then the stage is free',
        lead: 'The short round suits a place where people walk past and decide on the spot.',
        moments: [
          {
            name: 'Invitation',
            text: 'The character dances its own steps until somebody stands in front of the camera.',
          },
          {
            name: 'Dance',
            time: 'About 40 seconds',
            text: 'A dancer who steps out pauses the round.',
          },
          { name: 'Result', text: 'Up to three stars, one for each arch.' },
          {
            name: 'Next dancer',
            text: 'Twelve seconds after the last one has gone, the stage invites again.',
          },
        ],
      },
      operator: [
        ['Look of the character', 'Nine outfits, three hairstyles, and colours for hair and skin'],
        ['Voice', 'Tamil or English, loud, soft or off'],
        ['Exhibition mode', 'Alone or in turn with other experiences'],
        ['Studio', 'Hidden in exhibition mode, so that visitors are not filmed'],
      ],
      limits: [
        'One dancer at a time. Others wait behind the line, so that the camera follows the right person.',
        'One camera estimates depth. An arm stretched straight at the camera is read less exactly than one to the side.',
        'How closely the character follows depends on the phone, the network and the light. It is best measured at the place before an event.',
        'Good sound makes a large difference. The loudspeakers of a TV are enough for a room, not for a hall.',
      ],
      suits: {
        title: 'Where it works well',
        why: [
          'Guests who do not want to compete can still take part, at a wedding as at a launch.',
          'It reacts to people who only walk past, and a round is short.',
          'For family members who prefer dancing to scoring.',
        ],
      },
      end: {
        title: 'Move, and see it answer',
        lead: 'Try the tracking in your browser first, or ask us to show it on a large screen.',
      },
    },
    'dance-studio': {
      line: 'Free dance without a score or an end, to music of your choice, with a short clip to keep.',
      alt: 'A character dancing on a lit stage with three arches',
      facts: [
        'No limit; clips of 15, 30 or 60 seconds',
        'The whole body, freely',
        'About 3 by 3 metres',
        'Screen in English, spoken lines in Tamil or English',
      ],
      scene: {
        title: 'A small recording studio in front of a screen',
        text: [
          'The studio opens from Dance Twin and uses the same stage. There are no stars and no clock. The dancer chooses how the character looks and which music plays, and practises for as long as they like.',
          'Then a clip of the performance is recorded on the device. It can be watched, saved or deleted straight away.',
        ],
      },
      play: {
        title: 'Prepare, dance, record',
        steps: [
          {
            name: 'Dress the character',
            text: 'Outfit, hair and colours, with the remote control.',
          },
          { name: 'Choose the music', text: 'Our song, or one from the device.' },
          {
            name: 'Dance',
            text: 'The character copies every step. Practise until it feels right.',
          },
          { name: 'Record', text: 'A countdown, a red dot, and a button to stop at any moment.' },
        ],
      },
      own: {
        kind: 'table',
        title: 'Two kinds of clip',
        lead: 'Before every recording the screen says what will be in the clip.',
        heads: ['Clip', 'What it shows', 'What it needs'],
        rows: [
          [
            'Only the character',
            'The character on its stage, with the music',
            'Works with every camera arrangement',
          ],
          [
            'Dancer and character',
            'The camera picture of the dancer, with the character in front',
            'The phone, tablet or computer that films the dancer. Not a TV with a phone as its camera, because the phone sends no picture',
          ],
        ],
        note: 'With the camera picture, the screen asks for the agreement of everybody in it, and of a parent for every child. The answer “Not yet” is selected until somebody changes it.',
      },
      flow: {
        title: 'For hosted moments, not for a queue',
        lead: 'We recommend a host beside the screen, who helps with the music and asks before a recording. For a fast queue, Dance Twin is the better choice.',
        moments: [
          { name: 'Prepare', text: 'Look, music, length and kind of clip.' },
          { name: 'Agree', text: 'The screen asks, every time.' },
          {
            name: 'Record',
            time: '15, 30 or 60 seconds',
            text: 'After a countdown that leaves time to step back.',
          },
          { name: 'Decide', text: 'Watch it, then save it or delete it and try again.' },
        ],
      },
      operator: [
        ['Music', 'Our song, or a song or video from the device, of which only the sound is used'],
        ['Length', '15, 30 or 60 seconds'],
        [
          'Where a clip goes',
          'Into the gallery of the Android device or the downloads of the browser. Nothing is uploaded',
        ],
        ['Look of the character', 'Nine outfits, three hairstyles, and colours for hair and skin'],
        ['Exhibition mode', 'Not available there, so that visitors are not filmed'],
      ],
      limits: [
        'Whoever shares a clip with a song of their own needs the right to that song. Protected songs cannot be opened.',
        'Whether a device can record depends on the device. Recording inside the Android app is still to be confirmed on the equipment we propose. Where it is not possible, the studio is for dancing only.',
        'On a slower device the clip is smaller and less smooth, because following the dancer comes first.',
        'Clips are not sent anywhere by the software. Guests receive theirs from the host’s device.',
      ],
      suits: {
        title: 'Where it works well',
        why: [
          'A keepsake for a birthday, a wedding or a launch, recorded only with consent.',
          'For a family that wants to practise a dance and keep it, on its own device.',
        ],
      },
      end: {
        title: 'Plan a dance corner for your event',
        lead: 'Tell us about the guests and the music. We say honestly which devices it takes.',
      },
    },
  },
  ta: {
    skybound: {
      line: 'காட்டுப் பாலத்தில் ஓர் ஓட்டம்; பக்கவாட்டில் நகர்ந்தும் குதித்தும் குனிந்தும் இயக்கப்படுகிறது.',
      alt: 'காட்டுப் பள்ளத்தாக்கில் மரப்பாலத்தில் ஓடுபவர், பின்னாலிருந்து; முன்னே ஒரு கற்காவலர்',
      facts: [
        'பார்ட்டி முறையில் 60 விநாடிகள்',
        'நகர்தல், குதித்தல், குனிதல்',
        'சுமார் 3 x 3 மீட்டர்',
        'திரை ஆங்கிலத்தில்; குரல் தமிழிலோ ஆங்கிலத்திலோ',
      ],
      scene: {
        title: 'அடுத்த தடையை எல்லோரும் ஒரே நேரத்தில் பார்க்கிறார்கள்',
        text: [
          'ஓடுபவர் காட்டுப் பள்ளத்தாக்கின் மேல் உள்ள மரப்பாலத்தில் தானாகவே ஓடிக்கொண்டிருப்பார். எந்தத் தடத்தில் செல்வது, எப்போது குதிப்பது, எப்போது குனிவது என்பதை விளையாடுபவர் முடிவு செய்கிறார்.',
          'கற்காவலர்கள் ஒரு தடத்தை மறிப்பார்கள்; மரக்கட்டைகள் குறுக்கே கிடக்கும்; மரக் கதவுகள் தாழ்வாகத் தொங்கும். வருவது என்ன என்பது காத்திருப்பவர்களுக்கும் அதே நேரத்தில் தெரிவதால், தங்கள் முறை வரும் முன்பே பாதையைக் கற்றுக்கொள்கிறார்கள்.',
        ],
      },
      play: {
        title: 'முழு ஓட்டத்திற்கும் மூன்று அசைவுகள் போதும்',
        steps: [
          {
            name: 'குறித்த இடத்தில் நிற்க',
            text: 'நிற்கும் இடத்தையும் உயரத்தையும் மென்பொருள் அளக்கிறது. எதையும் அணியத் தேவையில்லை.',
          },
          { name: 'கையை உயர்த்த', text: 'மூன்று எண்ணியதும் ஓட்டம் தொடங்கும்.' },
          {
            name: 'பக்கவாட்டில் நகர',
            text: 'ஓர் அடி நகர்ந்தால் தடம் மாறும்: காவலரைக் கடக்க, அல்லது நாணயங்களைச் சேர்க்க.',
          },
          {
            name: 'குதிக்க',
            text: 'மரக்கட்டைகளுக்கு மேல்; முழுப் பாதையில் பாலத்தின் இடைவெளிகளுக்கு மேலும்.',
          },
          { name: 'குனிய', text: 'ஓடுபவர் கதவுக்கு அடியில் சறுக்கிச் செல்வார்.' },
        ],
      },
      own: {
        kind: 'table',
        title: 'நான்கு சூழல்களுக்கு நான்கு பாதைகள்',
        lead: 'காட்சி ஒன்றுதான். தவறுகளை எவ்வளவு பொறுக்கும், எப்போது முடியும் என்பதே மாறுகிறது.',
        heads: ['பாதை', 'எப்படி இயங்கும்', 'எதற்குப் பொருத்தம்'],
        rows: [
          [
            'Party',
            '60 விநாடிகள்; வேகம் மெதுவாகக் கூடும். மோதினால் சுமார் ஒரு விநாடி தாமதம், பின் ஓட்டம் தொடரும்',
            'நிகழ்ச்சிகளுக்கும் வரிசைகளுக்கும்; ஒவ்வொருவருக்கும் ஒரே அளவு நேரம்',
          ],
          [
            'Easy',
            'சீரான வேகத்தில் ஒரு நேரத்தில் ஒரு தடை. முதல் மோதலில் அல்லது 800 மீட்டரில் முடியும்',
            'வீட்டிற்கு; கண்காட்சி முறையும் இதையே பயன்படுத்துகிறது',
          ],
          [
            'Full',
            'வேகமாகத் தொடங்கி மேலும் வேகமெடுக்கும்; இடைவெளிகளும் வளைவுகளும் உண்டு. முதல் மோதலில் முடியும்',
            'சாதனை படைக்க விரும்பும் வழக்கமான ஆட்டக்காரர்கள்',
          ],
          ['Practice', 'தடைகள் இல்லாமல் 600 மீட்டர் நாணயங்கள்', 'அழுத்தமில்லாத முதல் முயற்சி'],
        ],
      },
      flow: {
        title: 'பார்ட்டி முறை வரிசையை எப்படி நகர்த்துகிறது',
        lead: 'திரை ஒரு நேரத்தில் ஒரே ஒரு குறிப்பைத் தருகிறது. இயக்குநர் இடத்தைக் கவனித்தால் போதும்; விளையாட்டை விளக்கத் தேவையில்லை.',
        moments: [
          {
            name: 'முன்னே வருதல்',
            text: 'கேமராப் படம், நிற்க வேண்டிய இடம், அடுத்துச் செய்ய வேண்டியது ஆகியவை திரையில் தெரியும்.',
          },
          {
            name: 'பெயர்',
            text: 'விளையாட்டு பெயரைக் குரலில் கேட்கும். பதில் இல்லையென்றால் Player 1, Player 2 என எழுதிக்கொள்ளும்.',
          },
          { name: 'ஓட்டம்', time: '60 விநாடிகள்', text: 'தொடங்கியவரை மட்டுமே கேமரா பின்தொடரும்.' },
          {
            name: 'முடிவு',
            text: 'புள்ளிகள், தூரம், நாணயங்கள், இன்றைய சிறந்த பத்தில் பெற்ற இடம்.',
          },
          {
            name: 'அடுத்தவர்',
            text: 'முடிவைப் பார்த்தவர் நகர்ந்தாலே அடுத்தவருக்கு வழி. யாரும் எதையும் அழுத்தத் தேவையில்லை.',
          },
        ],
      },
      operator: [
        ['பாதை', 'Party, Easy, Full அல்லது Practice. கண்காட்சி முறையில் Easy'],
        ['ஓடுபவர்', 'ஆண் அல்லது பெண்'],
        [
          'புள்ளிப் பலகை',
          'பார்ட்டி முறையில் பெயர்களுடனும் சிறு படங்களுடனும். படங்களை நிறுத்தலாம்; பலகையை எப்போது வேண்டுமானாலும் அழிக்கலாம்',
        ],
        ['கருத்துகள்', 'உங்கள் சொந்த இணைப்பு, சுற்று முடிந்ததும் QR குறியீடாக'],
        ['குரல்', 'தமிழ் அல்லது ஆங்கிலம்; உரக்க, மெதுவாக அல்லது இல்லாமல்'],
      ],
      limits: [
        'விளையாடுபவர்கள் குதிப்பார்கள், குனிவார்கள். தரை ஈரமின்றிச் சமமாக இருக்க வேண்டும்; குறித்த இடத்தில் எதுவும் கிடக்கக் கூடாது.',
        'சாதனத்தில் சொந்தக் கேமரா இருந்தால், பார்ட்டி முறை பலகைக்காக ஒரு சிறு படம் எடுக்கும்; இதைத் தொடக்கத் திரையிலேயே தெரிவிக்கும். படங்கள் சாதனத்திலேயே இருக்கும். ஃபோன் கேமராவாக இருக்கும்போது படங்கள் இல்லை; ஃபோன் எந்தப் படத்தையும் அனுப்புவதில்லை.',
        'பெயர்களைச் சாதனத்தின் குரலறிதல் சேவை கேட்கிறது; அது இணையச் சேவையைச் சார்ந்திருக்கலாம். அதற்குப் பதிலாக ரிமோட்டையும் பயன்படுத்தலாம்.',
        'கேமரா சரியாகப் பார்க்கவில்லை என்றால் விரைவான அசைவுகள் தவறிவிடும். முன்பக்க வெளிச்சமும் முழு உடலும் படத்தில் இருப்பதும் மற்ற அனுபவங்களைவிட இங்கே முக்கியம்.',
      ],
      suits: {
        title: 'எங்கே சிறப்பாக அமையும்',
        why: [
          'நுழைவாயிலிலிருந்தே புரியும் காட்சி; பார்ட்டி முறையில் ஒவ்வொரு கட்டணத்திற்கும் ஒரே அளவு நேரம்.',
          'யாரும் விளையாடாதபோது ஓடுபவர் தானே பாதையைக் காட்டுவார்; மக்கள் நெருங்கி வர அது ஒரு காரணம்.',
          'சிறந்த பத்துப் பேரின் பலகை விருந்தினர்களை மீண்டும் வரவழைக்கும்.',
        ],
      },
      end: {
        title: 'நீங்களே ஒருமுறை ஓடிப் பாருங்கள்',
        lead: 'எங்கே அமைக்க விரும்புகிறீர்கள் என்று சொல்லுங்கள். உபகரணங்களை நாங்கள் கொண்டு வருகிறோம்; விளையாடிப் பார்த்த பின் முடிவு செய்யுங்கள்.',
      },
    },
    'wall-volley': {
      line: 'ஒரு வீரர், ஒரு சுவர், இரண்டு நிமிடங்கள். பந்து மூன்று உயரங்களில் திரும்பி வருகிறது; ஒவ்வொன்றுக்கும் ஓர் அசைவு.',
      alt: 'உள்ளரங்கில் ஒளிரும் வளையங்கள் உள்ள சுவரின் முன் ஒரு வாலிபால் வீரர்',
      facts: [
        'இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள்',
        'நகர்தல், எட்டுதல், தட்டுதல், குனிதல், ஓங்கி அடித்தல்',
        'சுமார் 3 x 3 மீட்டர்',
        'திரை ஆங்கிலத்தில்; குரல் வழிகாட்டல் தமிழிலோ ஆங்கிலத்திலோ',
      ],
      scene: {
        title: 'அறையில் இருப்பவரைப் போலவே களத்தில் உள்ள வீரரும் அசைகிறார்',
        text: [
          'கைகள், கால்கள், சாய்வு, குதிப்பு எல்லாம் பந்தை அடிக்கும்போது மட்டுமல்லாமல் எப்போதும் திரையில் உள்ள வீரரிடம் தெரியும். யார் விளையாடுகிறார் என்பதை அசைவைக் கொண்டே நண்பர்கள் அறிந்துகொள்வார்கள்.',
          'பந்து இறங்கும் இடத்தைத் தரையில் ஒரு வளையம் காட்டும். சுவரில் உள்ள வளையங்களுக்குக் கூடுதல் புள்ளிகள். வேகம் விளையாடுபவரைப் பின்பற்றும்: ஒவ்வொரு அடிக்கும் சற்று கூடும், தவறினால் குறையும்.',
        ],
      },
      play: {
        title: 'உண்மையான வாலிபால் அசைவுகள், பந்து மட்டும் இல்லை',
        steps: [
          { name: 'வளையத்திற்குச் செல்ல', text: 'பந்து வரும் இடத்திற்கு ஓரிரு அடிகள்.' },
          { name: 'உயரமான பந்து', text: 'இரு கைகளும் தலைக்கு மேல், "செட்" செய்வது போல.' },
          { name: 'நடு உயரப் பந்து', text: 'முன்கைகளைச் சேர்த்துத் தாழ்வாக, "பாஸ்" செய்வது போல.' },
          { name: 'தாழ்வான பந்து', text: 'குனிந்து எடுக்க வேண்டும்.' },
          { name: 'ஸ்மாஷ்', text: 'ஒரு கையை வீசினால் வேகமான பந்தும் கூடுதல் புள்ளிகளும்.' },
        ],
      },
      own: {
        kind: 'table',
        title: 'விளையாடுபவர்களை ஒழுங்கமைக்க மூன்று வழிகள்',
        lead: 'களத்தில் எப்போதும் ஒருவர்தான். சுற்றுகள் எப்படிக் கணக்கிடப்படும் என்பதைத் தொடக்கத் திரையில் தேர்ந்தெடுக்கலாம்.',
        heads: ['ஏற்பாடு', 'என்ன நடக்கும்', 'யாருக்குப் பொருத்தம்'],
        rows: [
          [
            'ஒவ்வொருவராக',
            'யார் வேண்டுமானாலும் வந்து விளையாடலாம். சிறந்த ஆட்டம் சாதனத்தில் இருக்கும்',
            'வந்து செல்பவர்களுக்கும் கண்காட்சி முறைக்கும்',
          ],
          [
            'முறை மாற்றி',
            'பெயர்கள் வரிசையில்; ஒவ்வொருவருக்கும் நிறமும் எண்ணும் கொண்ட சட்டை; ஒவ்வொரு சுற்றுக்குப் பின்னும் பலகை',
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
        title: 'நேரம் ஓடத் தொடங்கும் முன்பே புதியவர் தயார்',
        lead: 'வரிசை நீளமாக இருந்தால் பயிற்சி, இசை, நடனம் ஆகியவற்றை நிறுத்திவிடலாம். அப்போது ஆட்டம் மட்டுமே நடக்கும்.',
        moments: [
          {
            name: 'உடல் அளவீடு',
            text: 'கைகளை உயர்த்தி, சேர்த்து, குனிந்து. எட்டும் தூரம் குறைவாக உள்ளவரிடம் விளையாட்டும் குறைவாகவே எதிர்பார்க்கும்.',
          },
          { name: 'பயிற்சி', text: 'ஒவ்வொரு அசைவுக்கும் ஒரு மெதுவான பந்து; புள்ளிகள் இல்லை.' },
          {
            name: 'ஆட்டம்',
            time: 'இரண்டு நிமிடங்கள்',
            text: 'மூன்று பந்துகள் தவறினால் அதற்கு முன்பே முடியும்.',
          },
          { name: 'நடனம்', time: '10 விநாடிகள்', text: 'ஒரு சிறு நடனத்தைத் திரை வீரர் பின்பற்றுவார்.' },
          { name: 'முடிவு', text: 'புள்ளிகளும் சிறந்த ஆட்டமும்; பின் அடுத்தவர்.' },
        ],
      },
      operator: [
        ['விளையாடுபவர்கள்', 'ஒவ்வொருவராக, பெயர் வரிசையில், அல்லது இரண்டு அணிகளாக'],
        ['பயிற்சி', 'முதல் சுற்றுக்கு முன் அளவீடும் பயிற்சியும், அல்லது நேரடியாக ஆட்டம்'],
        ['இசையும் நடனமும்', 'இரண்டும், இசை மட்டும், அல்லது இரண்டும் இல்லாமல்'],
        ['குரல்', 'தமிழ், ஆங்கிலம், அல்லது இல்லாமல்'],
        ['கண்காட்சி முறை', 'பெயர்களும் அணிகளும் இல்லாமல்'],
      ],
      limits: [
        'கைகள் எல்லாத் திசைகளிலும் வீசப்படும். பார்ப்பவர்கள் விளையாடுபவரின் பக்கத்தில் அல்லாமல் கோட்டிற்குப் பின்னால் நிற்க வேண்டும்.',
        'ஒரே கேமரா ஆழத்தைக் கணித்தே சொல்கிறது. கேமராவை நோக்கி நேராக நீட்டிய கை, பக்கவாட்டில் நீட்டிய கையைவிடத் துல்லியம் குறைவாகவே அறியப்படும்.',
        'விரல்கள் கணிக்கப்படுவதில்லை. திரை வீரருக்குக் கைகள் உண்டு; ஆனால் விரல் அசைவுகளைப் பின்பற்றாது.',
        'கேமராவின் பார்வையிலிருந்து விலகினால் சுற்று நிற்கும்; திரும்பியதும் மூன்று எண்ணித் தொடரும். வாய்ப்பு எதுவும் குறையாது.',
      ],
      suits: {
        title: 'எங்கே சிறப்பாக அமையும்',
        why: [
          'வேகம் ஒவ்வொருவருக்கும் ஏற்ப மாறுவதால், புதியவர்களும் பழகியவர்களும் ஒரே நிலையத்தைப் பயன்படுத்தலாம்.',
          'உடற்கல்வி ஆசிரியருக்குத் தெரிந்த அசைவுகள்; ஒரு பாடவேளைக்குள் அடங்கும் சுற்றுகள்.',
          'இரண்டு அணிகள், தலா மூன்று சுற்றுகள்: மைதானமோ உபகரணமோ இல்லாமல் துறைகளுக்கிடையே ஒரு போட்டி.',
        ],
      },
      end: {
        title: 'உங்கள் குழுவுடன் ஒரு சுற்று ஆடிப் பாருங்கள்',
        lead: 'அரங்கையும் குழுவையும் பற்றிச் சொல்லுங்கள். ஏற்ற ஏற்பாட்டையும் ஒரு நாளையும் பரிந்துரைக்கிறோம்.',
      },
    },
    cricket: {
      line: 'அரங்க விளக்கொளியில் ஆறு பந்துகள். வளையம் சுருங்கும் கணத்தில் வீச வேண்டும்; லேசான மட்டையுடன், அல்லது வெறும் கைகளால்.',
      alt: 'இரவில் நிறைந்த கிரிக்கெட் அரங்கில் ஒரு மட்டையாளர், பின்னாலிருந்து; பந்துவீச்சாளர் ஓடி வருகிறார்',
      facts: [
        'ஆறு பந்துகள், சுமார் ஒரு நிமிடம்',
        'இரு கைகளாலும் ஒரு வீச்சு',
        'சுமார் 3 x 3 மீட்டர்; மட்டையுடன் இன்னும் அதிகம்',
        'திரை ஆங்கிலத்தில்; குரல் தமிழிலோ ஆங்கிலத்திலோ',
      ],
      scene: {
        title: 'இந்தியாவில் பெரும்பாலானோருக்கு ஏற்கனவே தெரிந்த விளையாட்டு',
        text: [
          'பந்துவீச்சாளர் ஓடி வருகிறார், வெள்ளை வளையம் பச்சை வளையத்தை நோக்கிச் சுருங்குகிறது, விளையாடுபவர் கைகளை வீசுகிறார். வீசிய நேரத்திற்கு ஏற்ற திசையில் திரையில் உள்ள மட்டையாளர் பந்தை அடிக்கிறார்.',
          'வீச்சு முந்தியதா, பிந்தியதா, சரியான நேரத்தில் வந்ததா, எவ்வளவு வலுவுடன் இருந்தது என்பதை ஒவ்வொரு பந்துக்குப் பின்னும் திரை சொல்லும். அடுத்த பந்தில் எதை மாற்ற வேண்டும் என்பது ஆடுபவருக்கும் பார்ப்பவருக்கும் தெரிந்துவிடும்.',
        ],
      },
      play: {
        title: 'ஒரே அசைவு, ஆறு வாய்ப்புகள்',
        steps: [
          { name: 'கையை உயர்த்த', text: 'மூன்று எண்ணியதும் ஓவர் தொடங்கும்.' },
          {
            name: 'பக்கவாட்டில் நிற்க',
            text: 'முன்தோள் திரையை நோக்கி, கைகள் சேர்ந்து. இடது கையா வலது கையா என்பது நிற்கும் விதத்திலேயே அறியப்படும்.',
          },
          { name: 'வளையத்தைக் கவனிக்க', text: 'பந்து வரும்போது அது சுருங்கும்.' },
          { name: 'வீச', text: 'நேரம் திசையை முடிவு செய்யும்; கைகளின் வேகம் ரன்களை முடிவு செய்யும்.' },
        ],
      },
      own: {
        kind: 'table',
        title: 'ஒரு பந்து எப்படி மதிப்பிடப்படுகிறது',
        lead: 'வீச்சின் நேரமும் வேகமும் மட்டுமே கணக்கில் வரும்; வேகம் ஆடுபவரின் கை நீளத்தை ஒப்பிட்டே அளக்கப்படுகிறது.',
        heads: ['நேரம்', 'பந்து செல்லும் திசை', 'ரன்கள்'],
        rows: [
          [
            'சரியான நேரம்',
            'நேராக; அல்லது உண்மையான மட்டை அனுப்பிய திசையில்',
            '6, 4 அல்லது 2; கைகளின் வேகத்தைப் பொறுத்து',
          ],
          ['முந்தியது', 'லெக் பக்கம்', '1 அல்லது 2'],
          ['பிந்தியது', 'ஆஃப் பக்கம் அல்லது பின்னால்', '1 அல்லது 2'],
          ['தவறியது', 'மட்டையைக் கடந்து செல்லும்', 'இல்லை'],
        ],
        note: 'கேமரா, நெட்வொர்க், டிவி ஆகியவற்றின் சிறு தாமதம் முதல் சில வீச்சுகளிலிருந்து அறியப்பட்டுக் கணக்கில் கொள்ளப்படுகிறது.',
      },
      flow: {
        title: 'ஒரு முறைக்குச் சுமார் ஒரு நிமிடம்',
        lead: 'ஒவ்வொருவருக்கும் ஆறு பந்துகள்; எனவே எவ்வளவு நேரம் ஆகும் என்பது காத்திருப்பவர்களுக்குத் தெரியும்.',
        moments: [
          {
            name: 'அழைப்பு',
            text: 'யாரும் ஆடாதபோது விளையாட்டு தானே ஓர் ஓவர் ஆடி, அன்றைய சிறந்த புள்ளிகளைக் காட்டும்.',
          },
          {
            name: 'ஆறு பந்துகள்',
            time: 'சுமார் ஒரு நிமிடம்',
            text: 'முதலிடத்திற்கு இன்னும் எத்தனை ரன்கள் தேவை என்பது ஆடும்போதே தெரியும்.',
          },
          { name: 'முடிவு', text: 'ரன்கள், பவுண்டரிகள், சிக்ஸர்கள், அதிகபட்ச வலு, அன்றைய இடம்.' },
          {
            name: 'அடுத்தவர்',
            text: 'நடுவில் விலகிச் சென்றால் சுற்று முடிந்துவிடும்; அது கணக்கில் சேராது.',
          },
        ],
      },
      operator: [
        ['பந்தின் வேகம்', 'மெதுவாக, நடுத்தரம், வேகமாக'],
        ['மட்டை பிடிக்கும் கை', 'நிற்கும் விதத்திலிருந்து அறியப்படும், அல்லது இடது, வலது என நிலைநிறுத்தலாம்'],
        ['உண்மையான மட்டை', 'கண்காட்சி முறையில் இயக்குநர் அனுமதித்தால் மட்டும்'],
        ['சிறந்த புள்ளிகள்', 'அன்றைய முதல் ஐந்து; Player 1, Player 2 என்ற பெயர்களில்'],
        ['குரல்', 'தமிழ் அல்லது ஆங்கிலம்; உரக்க, மெதுவாக அல்லது இல்லாமல்'],
      ],
      limits: [
        'லேசான பிளாஸ்டிக் அல்லது ஃபோம் மட்டை மட்டும்; மர மட்டை கூடாது. விளையாடுபவரைச் சுற்றி எல்லாப் பக்கமும் இரண்டு மீட்டர் காலியாக இருக்க வேண்டும். பொது நிகழ்ச்சிகளுக்கு வெறும் கைகளையே பரிந்துரைக்கிறோம்.',
        'உண்மையான மட்டையைப் பின்தொடர இரு சாதனங்களிலும் Android செயலி, நல்ல வெளிச்சம், ஒரே பிரகாசமான நிறத்தில் மட்டை ஆகியவை தேவை. இல்லையென்றால் அடியின் வகையை நேரமே முடிவு செய்யும்.',
        'மட்டையின் முகப்பு, விளிம்பு, உயரம் ஆகியவை கணிக்கப்படுவதில்லை. இது பொழுதுபோக்கு; பேட்டிங் பயிற்சி அல்ல.',
        'இது ஓர் ஓவர் பேட்டிங் மட்டுமே. பந்துவீச்சு, களத்தடுப்பு, ஒரே நேரத்தில் இருவர் மோதும் ஆட்டம் ஆகியவை இல்லை.',
      ],
      suits: {
        title: 'எங்கே சிறப்பாக அமையும்',
        why: [
          'பொருள் வாங்க வந்தவர்களும் ஆறு பந்துகளுக்கு நேரம் ஒதுக்க முடியும்.',
          'நிகழ்ச்சியின் பெயரும் சின்னமும், அன்றைய சிறந்த ஐந்து புள்ளிகளும் திரையில் தெரியும்.',
          'முன்பு விளையாடியிராத சக ஊழியர்களும் ரன்களை ஒப்பிட்டுப் போட்டியிடலாம்.',
        ],
      },
      end: {
        title: 'முதல் ஓவரை நீங்களே ஆடுங்கள்',
        lead: 'இடத்தையும் எதிர்பார்க்கும் கூட்டத்தையும் பற்றிச் சொல்லுங்கள். ஒரு முன்மொழிவுடனும் டெமோ நாளுடனும் பதில் தருகிறோம்.',
      },
    },
    'brain-jump': {
      line: 'தமிழிலும் ஆங்கிலத்திலும் கேள்விகள்; மூன்று பலகைகளில் ஒன்றுக்கு நடந்து சென்று கையை உயர்த்தினால் அதுவே பதில்.',
      alt: 'விடைகள் உள்ள மூன்று பலகைகளும் அவற்றின் முன் ஒரு பாத்திரமும் உள்ள பள்ளி முற்றம்',
      facts: [
        'ஐந்து கேள்விகள், நேரக் கட்டுப்பாடு இல்லை',
        'நடந்து கையை உயர்த்துதல்; அமர்ந்தும் விளையாடலாம்',
        'சுமார் 3 x 3 மீட்டர்; அடியின் அளவை மாற்றலாம்',
        'தமிழும் ஆங்கிலமும்; திரையிலும் குரலிலும்',
      ],
      scene: {
        title: 'பதில் என்பது அறையில் ஓர் இடம்',
        text: [
          'படத்துடன் ஒரு கேள்வி தோன்றுகிறது; மூன்று பலகைகளில் சாத்தியமான விடைகள். மாணவர் ஒன்றின் முன் சென்று கையை உயர்த்தி நிற்கிறார். பலகையைக் கடந்து சென்றால் மட்டும் அது பதிலாகாது; எனவே முடிவை மாற்ற நேரம் உண்டு.',
          'தவறான பதிலுக்குப் பின் அந்தப் பலகை மங்கி, ஒரு குறிப்பு தோன்றும். இரண்டாவது முறையும் தவறினால், Moti என்ற பாத்திரம் சரியான பலகையைக் காட்டும்; மாணவர் அங்கே செல்வார். யாரும் வெளியேற்றப்படுவதில்லை; தரவரிசையும் இல்லை.',
        ],
      },
      play: {
        title: 'முதலில் சிந்தனை, பிறகு நடை',
        steps: [
          {
            name: 'கேட்டுப் பார்க்க',
            text: 'கேள்வி திரையிலும் குரலிலும் வரும். தேவையான அளவு மீண்டும் கேட்கலாம்.',
          },
          {
            name: 'பலகைக்கு நடக்க',
            text: 'இடது, நடு, வலது. எவ்வளவு தூரம் நகர வேண்டும் என்பதை ஆசிரியர் அமைக்கலாம்.',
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
      },
      own: {
        kind: 'counts',
        title: 'எட்டுத் தலைப்புகளில் 217 கேள்விகள்',
        lead: 'மூன்று முதல் ஐந்து, ஐந்து முதல் ஏழு, ஏழு முதல் பத்து வயதினருக்காக வகைப்படுத்தப்பட்டவை. ஆசிரியர்கள் தங்கள் சொந்த ஐந்து கேள்விகள் கொண்ட சுற்றை இந்த இணையதளத்திலேயே உருவாக்கலாம்.',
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
        lead: 'எந்தக் கேள்விக்கும் நேர வரம்பு இல்லை. அடுத்த மாணவர் எப்போது வர வேண்டும் என்பதை ஆசிரியர் முடிவு செய்கிறார்.',
        moments: [
          { name: 'பயிற்சி', text: 'ஒரு பலகையில் நட்சத்திரம்: அங்கே சென்று கையை உயர்த்த வேண்டும்.' },
          {
            name: 'முதலில் அறிமுகம்',
            text: 'எழுத்துகள், முதல் சொற்கள், பத்து வரையிலான எண்கள் ஆகியவை கேட்கப்படும் முன் காட்டப்படும்.',
          },
          {
            name: 'கேள்விகள்',
            time: 'ஐந்து, நேர வரம்பின்றி',
            text: 'ஒவ்வொன்றும் விடை காணும் வரை, குறிப்புகளுடன்.',
          },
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
        ['வயது', 'மூன்று முதல் ஐந்து, ஐந்து முதல் ஏழு, ஏழு முதல் பத்து, அல்லது அனைத்தும்'],
        ['தலைப்புகள்', 'எட்டில் எதை வேண்டுமானாலும் விலக்கலாம்'],
        ['பதிலளிக்கும் முறை', 'நின்றோ அமர்ந்தோ; எவ்வளவு நகர வேண்டும், கை எவ்வளவு நேரம் உயர்ந்திருக்க வேண்டும்'],
        ['ரிமோட்', 'மீண்டும் சொல்ல, அல்லது அடுத்த கேள்விக்குச் செல்ல'],
      ],
      limits: [
        'கற்றல் முடிவுகள் பற்றி நாங்கள் எந்த உறுதியும் தரவில்லை. இதுபற்றி இன்னும் ஆய்வு எதுவும் இல்லை.',
        'கேள்விகள் பொதுவான அடிப்படைகளைப் பற்றியவை; குறிப்பிட்ட பாடத்திட்டம் எதையும் பின்பற்றுவதில்லை. முதல் வகுப்புக்கு முன் ஓர் ஆசிரியர் அவற்றைப் பார்த்துக்கொள்வது நல்லது.',
        'தமிழ் எப்போதும் திரையில் காட்டப்படும். டிவியிலோ ஃபோனிலோ தமிழ்க் குரல் வசதி இருந்தால் மட்டுமே அது பேசப்படும்.',
        'மாணவரைப் பற்றி எதுவும் சேமிக்கப்படுவதில்லை; எனவே முன்னேற்ற அறிக்கைகளும் இல்லை.',
      ],
      suits: {
        title: 'எங்கே சிறப்பாக அமையும்',
        why: [
          'ஒரு மாணவர் பதிலளிக்க, வகுப்பு யோசனை சொல்லும். பாடவேளை, இடைவேளை, செயல்பாட்டு நாள் எதற்கும் பொருந்தும்.',
          'அதே நிலையத்தில், விளையாட்டு அனுபவங்களுக்கு இடையே அமைதியான ஒரு தேர்வு.',
          'தலைப்புகளையும் மொழியையும் பெற்றோர் தேர்ந்தெடுக்கலாம்; குழந்தை யோசிக்கும் வரை சுற்று காத்திருக்கும்.',
        ],
      },
      end: {
        title: 'உங்கள் வகுப்பு ஒன்றுடன் பாருங்கள்',
        lead: 'உங்கள் பள்ளி அல்லது மையத்தைப் பற்றிச் சொல்லுங்கள். உங்கள் கால அட்டவணைக்கு ஏற்ப டெமோவைத் திட்டமிடுகிறோம்.',
      },
    },
    'dance-twin': {
      line: 'திரையின் முன் நிற்பவரை மேடையில் உள்ள பாத்திரம் பின்பற்றுகிறது: கைகள், சுழற்சிகள், குதிப்புகள், உயர்த்திய முழங்கால்கள்.',
      alt: 'மூன்று வளைவுகள் உள்ள ஒளிரும் மேடையில் ஆடும் ஒரு பாத்திரம்',
      facts: [
        'சுமார் 40 விநாடிகள்',
        'முழு உடலும், சுதந்திரமாக',
        'சுமார் 3 x 3 மீட்டர்',
        'திரை ஆங்கிலத்தில்; குரல் தமிழிலோ ஆங்கிலத்திலோ',
      ],
      scene: {
        title: 'வழிமுறையைப் படிக்கும் முன்பே அது பதிலளிக்கிறது',
        text: [
          'கேமரா பார்த்த உடனேயே, சுற்று தொடங்கும் முன்பே, வருபவரின் அசைவைப் பாத்திரம் பின்பற்றத் தொடங்கும். ஓர் அரங்கில் இந்த நிறுவல் என்ன செய்கிறது என்பதைக் காட்ட இதுவே விரைவான வழி.',
          'ஒரு சுற்று என்பது இந்த மேடைக்காகவே இயற்றப்பட்ட சுமார் 40 விநாடி இசை. உற்சாகமாக ஆடினால் மூன்று வளைவுகள் ஒளிரும்; இசைக்கருவிகளும் கூடும். கற்க வேண்டிய அடவுகளும் இல்லை, தவறான அசைவுகளும் இல்லை.',
        ],
      },
      play: {
        title: 'முன்கூட்டியே கற்க எதுவும் இல்லை',
        steps: [
          { name: 'முன்னே வந்து நிற்க', text: 'பாத்திரம் உடனே பின்பற்றத் தொடங்கும்.' },
          { name: 'கையை உயர்த்த', text: 'மூன்று எண்ணியதும் இசை தொடங்கும்.' },
          { name: 'ஆட', text: 'எந்தப் பாணியிலும்; சிறிதாகவோ பெரிதாகவோ, சுழன்றும் ஆடலாம்.' },
          {
            name: 'வளைவுகளை ஒளிரச் செய்ய',
            text: 'சுமார் 20 விநாடி உற்சாக நடனத்தில் மூன்றும் ஒளிரும்.',
          },
        ],
      },
      own: {
        kind: 'sides',
        title: 'எது பின்பற்றப்படுகிறது, எது இல்லை',
        lead: 'கேமரா தருவது உடலின் புள்ளிகளை; முகத்தை அல்ல. வருபவர்கள் தேடி ஏமாறுவதைவிட, இதை நாங்களே சொல்லிவிடுகிறோம்.',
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
            points: [
              'புன்னகை, கண்கள், இமைத்தல்',
              'விரல்கள்',
              'யாரும் இல்லாதபோது பாத்திரத்தின் சொந்த நடனம்',
              'ஆடுபவர் விலகியதும் கையசைத்து அழைத்தல்',
            ],
          },
        ],
      },
      flow: {
        title: 'நாற்பது விநாடிகள்; பிறகு மேடை காலி',
        lead: 'கடந்து செல்பவர்கள் அங்கேயே முடிவெடுக்கும் இடங்களுக்கு இந்தக் குறுகிய சுற்று பொருந்தும்.',
        moments: [
          {
            name: 'அழைப்பு',
            text: 'கேமராவின் முன் யாராவது நிற்கும் வரை பாத்திரம் தன் சொந்த அடவுகளை ஆடும்.',
          },
          {
            name: 'நடனம்',
            time: 'சுமார் 40 விநாடிகள்',
            text: 'ஆடுபவர் விலகினால் சுற்று காத்திருக்கும்.',
          },
          { name: 'முடிவு', text: 'வளைவுக்கு ஒன்றாக, மூன்று நட்சத்திரங்கள் வரை.' },
          {
            name: 'அடுத்தவர்',
            text: 'கடைசி நபர் சென்ற பன்னிரண்டு விநாடிகளில் மேடை மீண்டும் அழைக்கும்.',
          },
        ],
      },
      operator: [
        ['பாத்திரத்தின் தோற்றம்', 'ஒன்பது உடைகள், மூன்று சிகை அலங்காரங்கள், முடிக்கும் சருமத்திற்கும் நிறங்கள்'],
        ['குரல்', 'தமிழ் அல்லது ஆங்கிலம்; உரக்க, மெதுவாக அல்லது இல்லாமல்'],
        ['கண்காட்சி முறை', 'தனியாக, அல்லது மற்ற அனுபவங்களுடன் மாறி மாறி'],
        ['ஸ்டுடியோ', 'வருபவர்கள் பதிவு செய்யப்படாதிருக்க, கண்காட்சி முறையில் மறைக்கப்படும்'],
      ],
      limits: [
        'ஒரு நேரத்தில் ஒருவர். கேமரா சரியான நபரைப் பின்தொடர, மற்றவர்கள் கோட்டிற்குப் பின்னால் காத்திருக்க வேண்டும்.',
        'ஒரே கேமரா ஆழத்தைக் கணித்தே சொல்கிறது. கேமராவை நோக்கி நேராக நீட்டிய கை, பக்கவாட்டில் நீட்டிய கையைவிடத் துல்லியம் குறைவாகவே அறியப்படும்.',
        'பாத்திரம் எவ்வளவு நெருக்கமாகப் பின்பற்றும் என்பது ஃபோன், நெட்வொர்க், வெளிச்சம் ஆகியவற்றைப் பொறுத்தது. நிகழ்ச்சிக்கு முன் அந்த இடத்திலேயே சோதித்துப் பார்ப்பது நல்லது.',
        'நல்ல ஒலி பெரிய வேறுபாட்டைத் தரும். டிவியின் ஒலிபெருக்கி ஓர் அறைக்குப் போதும்; அரங்கிற்குப் போதாது.',
      ],
      suits: {
        title: 'எங்கே சிறப்பாக அமையும்',
        why: [
          'போட்டியிட விரும்பாத விருந்தினர்களும் பங்கேற்கலாம்; திருமணமானாலும் அறிமுக விழாவானாலும்.',
          'கடந்து செல்பவர்களுக்கும் அது பதிலளிக்கும்; சுற்றும் குறுகியது.',
          'புள்ளிகளைவிட நடனத்தை விரும்பும் குடும்பத்தினருக்கு.',
        ],
      },
      end: {
        title: 'நீங்கள் அசையுங்கள், அது பதிலளிக்கும்',
        lead: 'முதலில் உங்கள் உலாவியில் முயன்று பாருங்கள்; அல்லது பெரிய திரையில் காட்டும்படி எங்களைக் கேளுங்கள்.',
      },
    },
    'dance-studio': {
      line: 'புள்ளிகளோ முடிவோ இல்லாத சுதந்திர நடனம்; நீங்கள் தேர்ந்தெடுக்கும் இசைக்கு; நினைவாக ஒரு சிறு காணொளி.',
      alt: 'மூன்று வளைவுகள் உள்ள ஒளிரும் மேடையில் ஆடும் ஒரு பாத்திரம்',
      facts: [
        'வரம்பு இல்லை; காணொளி 15, 30 அல்லது 60 விநாடிகள்',
        'முழு உடலும், சுதந்திரமாக',
        'சுமார் 3 x 3 மீட்டர்',
        'திரை ஆங்கிலத்தில்; குரல் தமிழிலோ ஆங்கிலத்திலோ',
      ],
      scene: {
        title: 'திரையின் முன் ஒரு சிறிய பதிவுக் கூடம்',
        text: [
          'ஸ்டுடியோ, Dance Twin-இலிருந்து திறக்கிறது; மேடையும் அதே மேடை. நட்சத்திரங்களும் நேரக் கணக்கும் இல்லை. பாத்திரத்தின் தோற்றத்தையும் இசையையும் ஆடுபவரே தேர்ந்தெடுத்து, விரும்பும் வரை பயிற்சி செய்யலாம்.',
          'பிறகு அந்த நடனத்தின் ஒரு சிறு காணொளி சாதனத்திலேயே பதிவாகிறது. அதை உடனே பார்க்கலாம், சேமிக்கலாம், அழிக்கலாம்.',
        ],
      },
      play: {
        title: 'தயாராகி, ஆடி, பதிவு செய்ய',
        steps: [
          { name: 'தோற்றத்தைத் தேர்ந்தெடுக்க', text: 'உடை, முடி, நிறங்கள்: ரிமோட் மூலம்.' },
          { name: 'இசையைத் தேர்ந்தெடுக்க', text: 'எங்கள் பாடல், அல்லது சாதனத்தில் உள்ள ஒன்று.' },
          { name: 'ஆட', text: 'ஒவ்வோர் அசைவையும் பாத்திரம் பின்பற்றும். திருப்தியாகும் வரை பயிலலாம்.' },
          {
            name: 'பதிவு செய்ய',
            text: 'எண்ணிக்கை, சிவப்புப் புள்ளி, எந்த நேரத்திலும் நிறுத்த ஒரு பொத்தான்.',
          },
        ],
      },
      own: {
        kind: 'table',
        title: 'இரண்டு வகைக் காணொளிகள்',
        lead: 'காணொளியில் என்ன இருக்கும் என்பதை ஒவ்வொரு பதிவுக்கும் முன் திரை தெரிவிக்கும்.',
        heads: ['காணொளி', 'என்ன தெரியும்', 'என்ன தேவை'],
        rows: [
          ['பாத்திரம் மட்டும்', 'மேடையில் பாத்திரமும் இசையும்', 'எல்லாக் கேமரா ஏற்பாடுகளிலும் இயங்கும்'],
          [
            'ஆடுபவரும் பாத்திரமும்',
            'ஆடுபவரின் கேமராப் படமும் அதன் முன் பாத்திரமும்',
            'ஆடுபவரைப் படமெடுக்கும் ஃபோன், டேப்லெட் அல்லது கணினி. ஃபோனைக் கேமராவாகக் கொண்ட டிவியில் இயலாது; ஃபோன் படம் எதையும் அனுப்புவதில்லை',
          ],
        ],
        note: 'கேமராப் படம் இடம்பெறும்போது, படத்தில் உள்ள ஒவ்வொருவரின் ஒப்புதலையும், ஒவ்வொரு குழந்தைக்கும் பெற்றோரின் ஒப்புதலையும் திரை கேட்கும். யாராவது மாற்றும் வரை "இப்போது வேண்டாம்" என்ற பதிலே தேர்வில் இருக்கும்.',
      },
      flow: {
        title: 'வரிசைக்கு அல்ல, வரவேற்பாளர் உள்ள தருணங்களுக்கு',
        lead: 'இசையைத் தேர்ந்தெடுக்க உதவவும், பதிவுக்கு முன் அனுமதி கேட்கவும் திரையருகே ஒருவர் இருப்பதைப் பரிந்துரைக்கிறோம். வேகமாக நகரும் வரிசைக்கு Dance Twin ஏற்றது.',
        moments: [
          { name: 'தயாராக', text: 'தோற்றம், இசை, நீளம், காணொளியின் வகை.' },
          { name: 'ஒப்புதல்', text: 'ஒவ்வொரு முறையும் திரை கேட்கும்.' },
          {
            name: 'பதிவு',
            time: '15, 30 அல்லது 60 விநாடிகள்',
            text: 'பின்னால் சென்று நிற்க நேரம் தரும் எண்ணிக்கைக்குப் பிறகு.',
          },
          { name: 'முடிவு செய்ய', text: 'பார்த்த பின் சேமிக்கலாம்; அல்லது அழித்துவிட்டு மீண்டும் ஆடலாம்.' },
        ],
      },
      operator: [
        ['இசை', 'எங்கள் பாடல், அல்லது சாதனத்தில் உள்ள பாடலோ காணொளியோ; அதன் ஒலி மட்டும் பயன்படும்'],
        ['நீளம்', '15, 30 அல்லது 60 விநாடிகள்'],
        [
          'காணொளி சேரும் இடம்',
          'Android சாதனத்தின் கேலரி, அல்லது உலாவியின் பதிவிறக்கங்கள். எதுவும் இணையத்திற்கு அனுப்பப்படுவதில்லை',
        ],
        ['பாத்திரத்தின் தோற்றம்', 'ஒன்பது உடைகள், மூன்று சிகை அலங்காரங்கள், முடிக்கும் சருமத்திற்கும் நிறங்கள்'],
        ['கண்காட்சி முறை', 'வருபவர்கள் பதிவு செய்யப்படாதிருக்க, அங்கே கிடைக்காது'],
      ],
      limits: [
        'சொந்தப் பாடலுடன் காணொளியைப் பகிர்பவருக்கு அந்தப் பாடலைப் பயன்படுத்தும் உரிமை இருக்க வேண்டும். பாதுகாக்கப்பட்ட பாடல்களைத் திறக்க இயலாது.',
        'பதிவு செய்ய முடியுமா என்பது சாதனத்தைப் பொறுத்தது. Android செயலிக்குள் பதிவு செய்வது, நாங்கள் முன்மொழியும் சாதனங்களில் இனிமேல்தான் உறுதி செய்யப்பட வேண்டும். இயலாத சாதனத்தில் ஸ்டுடியோ நடனத்திற்கு மட்டுமே.',
        'மெதுவான சாதனத்தில் காணொளி சிறியதாகவும் சீர்மை குறைந்தும் இருக்கும்; ஆடுபவரைப் பின்தொடர்வதற்கே முன்னுரிமை.',
        'மென்பொருள் காணொளிகளை எங்கும் அனுப்புவதில்லை. விருந்தினர்கள் தங்கள் காணொளியை வரவேற்பாளரின் சாதனத்திலிருந்து பெறுவார்கள்.',
      ],
      suits: {
        title: 'எங்கே சிறப்பாக அமையும்',
        why: [
          'பிறந்தநாள், திருமணம், அறிமுக விழா ஆகியவற்றின் நினைவாக; ஒப்புதலுடன் மட்டுமே பதிவாகும்.',
          'ஒரு நடனத்தைப் பயின்று தங்கள் சாதனத்திலேயே சேமித்துக்கொள்ள விரும்பும் குடும்பத்திற்கு.',
        ],
      },
      end: {
        title: 'உங்கள் நிகழ்ச்சிக்கு ஒரு நடன மூலையைத் திட்டமிடுங்கள்',
        lead: 'விருந்தினர்களையும் இசையையும் பற்றிச் சொல்லுங்கள். எந்தச் சாதனங்கள் தேவை என்பதை வெளிப்படையாகச் சொல்கிறோம்.',
      },
    },
  },
};
