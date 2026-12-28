/** What the live demonstrations say, in English. `ta.ts` says the same in Tamil. */
import type { PlaceId } from '../../games';

interface Named {
  readonly name: string;
  readonly text: string;
}
/** What every demonstration page tells around its tool. */
export interface Around {
  readonly title: string;
  readonly lead: string;
  readonly start: string;
  /** What it shows. */
  readonly shows: { readonly title: string; readonly list: readonly Named[] };
  /** What stays on the device. */
  readonly stays: { readonly title: string; readonly text: readonly string[] };
  readonly end: { readonly title: string; readonly lead: string };
}
const cameraStays = [
  'The camera starts only when you press the button, and goes off when you leave.',
  'The picture is read on this device to find the position of the body. It is not stored and not sent.',
];

export const en = {
  camera: {
    before: 'Before you begin',
    size: (mb: number): string => `About ${mb} MB are loaded the first time you start.`,
    picture: 'The camera picture stays on this device. It is not stored and not sent.',
    place:
      'Stand two to three metres from the camera, with light from the front and free floor around you.',
    hint: {
      no_body: 'Step in front of the camera',
      stand_still: 'Stand still for a moment',
      step_back: 'Step back until your hips are in the picture',
      come_closer: 'Come a little closer',
      ok: 'You are in the picture',
    },
    trouble: {
      denied: {
        title: 'The browser did not allow the camera',
        text: 'Open the site settings beside the address, allow the camera for this page and try again.',
      },
      none: {
        title: 'No camera was found',
        text: 'Connect a webcam, or open this page on a phone or a laptop with a camera.',
      },
      closed: {
        title: 'This browser gives web pages no camera',
        text: 'Browsers inside chat apps often do not. Open this page in Chrome or Safari.',
      },
      failed: {
        title: 'The camera did not start',
        text: 'Another program may be using it, or the connection was interrupted. Close other video calls and try again.',
      },
      away: {
        title: 'The camera was switched off',
        text: 'This page was in the background for a while. Start again when you are ready.',
      },
      lost: {
        title: 'The camera stopped',
        text: 'It was disconnected, or the permission was taken back. Check it and try again.',
      },
    },
    retry: 'Try the camera again',
    starting: 'Starting the camera',
  },
  close: 'Close',
  shared: {
    copy: 'Copy the link',
    copied: 'Copied',
    byHand: 'The browser did not allow copying. Mark the link and copy it yourself.',
    broken: 'This link is not complete. Please ask the sender for it once more.',
    noAddress: 'Links work once the website has its own address.',
  },
  dance: {
    title: 'A character that follows every movement',
    lead: 'Live body tracking in the browser, with nothing but a camera. It shows event planners, venues and brands what their visitors would experience in front of a screen.',
    start: 'Start with my camera',
    without: 'Watch without a camera',
    film: 'A character on a stage copies the movements of a dancer',
    loading: 'Preparing the stage',
    go: 'Move. The character follows.',
    alone: 'Without a camera the character moves by itself.',
    left: (s: number): string => `${s} s`,
    slow: 'This device reads the camera slowly. Large, calm movements work best.',
    lit: (n: number): string => `${n} of 3 arches lit`,
    done: 'That was twenty seconds of live tracking.',
    doneText: 'The arches light up as the dancer moves with more energy.',
    again: 'Dance again',
    save: 'Save the result as a picture',
    line: 'arches lit in 20 seconds of dance',
    shows: {
      title: 'What this demonstrates',
      list: [
        {
          name: 'No equipment on the visitor',
          text: 'Nothing to wear, hold or hand back. Whoever steps into the picture can begin.',
        },
        {
          name: 'The whole body',
          text: 'Arms, legs, turns and jumps are followed together, not one hand alone.',
        },
        {
          name: 'A lighter version of the experience',
          text: 'In the Android app, Dance Twin runs for about 40 seconds on a full stage, with a phone as the camera.',
        },
      ],
    },
    stays: { title: 'What stays on your device', text: cameraStays },
    end: {
      title: 'See it on a large screen',
      lead: 'Request a demonstration of the complete experience. We arrange it with you.',
    },
  },
  gestures: {
    title: 'Browse a screen without touching it',
    lead: 'Lean to move on, raise a hand to open. For exhibition stands, showrooms and lobbies, where a large screen is seen by many and touched by nobody.',
    start: 'Start with my camera',
    without: 'Use keyboard or touch',
    film: 'One of the experiences, as it appears in the gesture navigation',
    how: 'Three gestures',
    list: [
      { name: 'Lean left or right', text: 'Shows the previous or the next experience.' },
      { name: 'Raise one hand', text: 'Opens what is on the screen.' },
      { name: 'Raise both hands', text: 'Goes back to the overview.' },
    ],
    lean: 'Lean to move on. Raise a hand to open.',
    both: 'Raise both hands to go back.',
    keys: 'Arrow keys and Enter, or swipe and tap.',
    previous: 'Previous experience',
    next: 'Next experience',
    open: 'Open',
    back: 'Back',
    page: 'Read more about it',
    play: 'Played by',
    places: 'Suited to',
    shows: {
      title: 'Where a screen without touch helps',
      list: [
        {
          name: 'Large displays',
          text: 'A projection or an LED wall cannot be touched. The body answers it from a few metres away.',
        },
        {
          name: 'Busy places',
          text: 'Nobody has to clean a surface or replace a worn controller between two visitors.',
        },
        {
          name: 'Your own content',
          text: 'Products, floor plans or stories can take the place of these six films. We plan that with you as a project.',
        },
      ],
    },
    stays: { title: 'What stays on your device', text: cameraStays },
    end: {
      title: 'Plan a screen that answers to gestures',
      lead: 'Tell us what your visitors should find on it, and where it will stand.',
    },
  },
  week: {
    title: 'Thirty seconds, the same for every player',
    lead: 'A short contest with a new rule every Monday. It shows malls, offices and event planners how a fair ranking keeps people coming back to a screen.',
    start: 'Play with my camera',
    without: 'Play by tapping or with the keyboard',
    this: 'This week',
    twist: {
      classic: {
        name: 'Reach',
        rule: 'Touch every target with a hand. A target marked 3 counts three points.',
      },
      chilli: {
        name: 'Choose',
        rule: 'Touch the round targets and leave the crosses alone. Each cross costs two points.',
      },
      hands: {
        name: 'Left and right',
        rule: 'Targets marked L are for the left hand, targets marked R for the right hand.',
      },
    },
    left: 'L',
    right: 'R',
    map: (n: number): string =>
      `All ${n} targets of this week, as the player meets them within thirty seconds`,
    ends: (d: number): string => (d <= 1 ? 'Ends today' : `Ends in ${d} days`),
    raise: 'Raise a hand to begin',
    ready: 'Get ready',
    keys: 'Tap the targets, or steer the ring with the arrow keys.',
    points: (n: number): string => (n === 1 ? '1 point' : `${n} points`),
    line: 'points in 30 seconds',
    result: 'Your round',
    none: 'No target was reached this time.',
    name: 'Nickname for the list',
    nameHint: 'Up to 12 letters. Everybody who opens this page can read it.',
    enter: 'Add to the list',
    entered: 'Your round is on the list.',
    top: 'The ten best of the week',
    by: { moves: 'By movement', taps: 'By tapping' },
    empty: 'No rounds yet this week.',
    own: 'This list shows only the rounds played on this device.',
    fault: {
      name: 'Please choose another nickname. Phone numbers, addresses and some words are not accepted.',
      round:
        'This round can no longer be added, because it was played too long ago. A new round can.',
      offline: 'The list did not answer, so your round is not on it yet. Please try again.',
    },
    again: 'Play again',
    save: 'Save the result as a picture',
    shows: {
      title: 'How a contest like this works in a venue',
      list: [
        {
          name: 'Fair by design',
          text: 'Everybody gets the same targets at the same moments. The server counts the points itself.',
        },
        {
          name: 'Short enough for a queue',
          text: 'Half a minute of play. Whoever waits understands the rule by watching.',
        },
        {
          name: 'A reason to return',
          text: 'The list starts from zero every Monday, with one of three rules.',
        },
      ],
    },
    stays: {
      title: 'What stays on your device, and what does not',
      text: [
        ...cameraStays,
        'If you add your round to the list, the nickname, the targets you reached and their times are sent. Nothing else.',
      ],
    },
    end: {
      title: 'A contest for your visitors',
      lead: 'Daily, for a weekend or for a season, with your name on the screen.',
    },
  },
  room: {
    title: 'See a screen in your own space',
    lead: 'Take a photo of the hall, shop or classroom and place a screen in it. It helps owners and planners to judge size and position before anybody comes to measure.',
    start: 'Choose a photo',
    another: 'Choose another photo',
    sample: 'This room is a drawing. Your photo takes its place.',
    private: 'The photo stays on this device. It is not uploaded.',
    drag: 'Drag the screen to its place, or use the controls.',
    label: 'Your space with a screen in it',
    across: 'Left and right',
    height: 'Up and down',
    size: 'Size',
    turn: 'Angle',
    stand: 'On a stand, with a phone as the camera',
    game: 'On the screen',
    save: 'Save the picture',
    bad: 'This file could not be opened as a picture. JPEG and PNG work.',
    ask: 'Continue with an enquiry',
    askNote: 'The photo does not go with it. You can send it to us later if you wish.',
    message: (game: string, stand: boolean): string =>
      `I placed a screen in a photo of my space (${game}, ${stand ? 'on a stand' : 'on the wall'}) and would like to discuss an installation there.`,
    shows: {
      title: 'What to look for in your photo',
      list: [
        {
          name: 'Free floor in front',
          text: 'About 3 by 3 metres for a TV, about 5 by 6 metres for a projection.',
        },
        {
          name: 'Light',
          text: 'Light should fall on the player from the front. A bright window behind the player makes tracking harder.',
        },
        {
          name: 'Where people pass',
          text: 'The screen should be seen from the walkway, with room for those who watch.',
        },
      ],
    },
    stays: {
      title: 'What stays on your device',
      text: [
        'The photo is opened and drawn by your own browser. No part of it reaches our server.',
        'The picture gives an impression. It is no measurement and no technical plan.',
      ],
    },
    end: {
      title: 'Plan the installation with us',
      lead: 'Dimensions, light and power are checked for each site before anything is promised.',
    },
  },
  plan: {
    title: 'An order of games for your event',
    lead: 'Enter who is coming and how long you have. Event planners, companies and schools get a schedule and see at once whether everybody will have a turn.',
    start: 'Plan an event',
    what: 'Kind of event',
    place: {
      corporate: 'Company event',
      exhibition: 'Mall or exhibition',
      celebration: 'Celebration',
      school: 'School activity day',
    } satisfies Record<PlaceId, string> as Record<PlaceId, string>,
    youngest: 'Youngest player',
    oldest: 'Oldest player',
    guests: 'Number of players',
    hours: 'Duration in hours',
    from: 'Begins at',
    list: 'Proposed schedule',
    minutes: (n: number): string => `${n} minutes`,
    turns: (n: number): string => (n === 1 ? 'One turn' : `About ${n} turns`),
    each: (n: number): string =>
      n === 1
        ? 'Every player has about one turn.'
        : n === 2
          ? 'Every player has about two turns.'
          : `Every player has about ${n} turns.`,
    short: (h: number): string =>
      `Not every player has a turn in this time. About ${h} hours would be enough.`,
    crowd: 'This is more than one screen can serve. Ask us about a second one.',
    estimate:
      'An estimate: one player at a time, with an average length for each turn and the change between players.',
    why: {
      open: 'Understood after watching once, so it opens the event',
      mid: 'A change of pace, and new faces in front of the screen',
      close: 'The experience that suits your players best, kept for the end',
    },
    send: 'Send this plan with an enquiry',
    message: (what: string): string => `Plan for: ${what}`,
    shows: {
      title: 'What the plan takes into account',
      list: [
        {
          name: 'Ages',
          text: 'Each game suits some ages better than others. The mix of your players decides the choice.',
        },
        {
          name: 'Turns',
          text: 'One person plays while others watch. The plan counts how many turns fit into the time.',
        },
        {
          name: 'Variety',
          text: 'A new game about every half hour keeps those who wait interested.',
        },
      ],
    },
    stays: {
      title: 'What stays on your device',
      text: [
        'The plan is worked out by your browser. It reaches us only if you send it with an enquiry.',
      ],
    },
    end: {
      title: 'Have it brought to your event',
      lead: 'Equipment, setup and an operator for the day are agreed for each event.',
    },
  },
  class: {
    title: 'Five questions become a class activity',
    lead: 'A teacher types five questions, and students answer by walking to a board and raising a hand. For lessons, revision and activity days.',
    start: 'Write the questions',
    given:
      'An activity prepared by your teacher. Walk to the right board and raise a hand, or tap it.',
    play: 'Play with the camera',
    taps: 'Play by tapping',
    form: 'Your questions',
    sample: 'Fill in an example',
    clear: 'Empty the form',
    name: 'Class or topic',
    question: (n: number): string => `Question ${n}`,
    ask: 'Question',
    right: 'Right answer',
    wrong: 'Wrong answer',
    problem: {
      empty: 'Type the question.',
      answers: 'One right and two wrong answers are needed.',
      same: 'Two answers are the same.',
    },
    few: 'Complete at least one question to start.',
    view: 'As the class sees it',
    share: 'For the class',
    copy: 'Copy the link for the class',
    warn: 'The questions stand in the link itself. Whoever has the link can open them, so leave out names of students.',
    // Read by the children themselves, while they play.
    game: {
      loading: 'Getting the yard ready',
      practice: 'First, go to the star',
      walk: 'Walk to the answer and raise your hand',
      tap: 'Tap the right board',
      yes: 'Yes!',
      hint: 'Not that one. Try again.',
      show: 'Look, Moti is standing at the right one.',
      done: 'Well done, everybody!',
      first: (n: number, of: number): string => `${n} of ${of} right the first time`,
      again: 'Once more',
      noStage: 'This device cannot show the 3D scene. A newer browser or another device may.',
    },
    shows: {
      title: 'What it brings to a lesson',
      list: [
        {
          name: 'Today’s topic',
          text: 'Any subject with short answers: vocabulary, tables, capitals, dates. In Tamil, in English or both.',
        },
        {
          name: 'Hints instead of losses',
          text: 'A wrong answer brings another try. After that, the right board is shown.',
        },
        {
          name: 'More in the app',
          text: 'The Brain Jump experience adds 217 ready questions in two languages and three age groups.',
        },
      ],
    },
    stays: {
      title: 'What stays on your device',
      text: [
        'The questions are part of the link and are never sent to our server. Answers and results are not kept.',
        cameraStays[1]!,
      ],
    },
    end: {
      title: 'Try it with one of your classes',
      lead: 'We plan a demonstration around your timetable.',
    },
  },
  party: {
    title: 'The results of an event in one link',
    lead: 'Scores and a word of thanks on a page of their own, sent to the guests the same evening. For event planners, companies and schools.',
    start: 'Make a results page',
    form: 'Your event',
    name: 'Name of the event',
    host: 'With thanks from',
    date: 'Date',
    game: 'Game played',
    scores: 'Results',
    player: 'First name or nickname',
    points: 'Points',
    add: 'Add a player',
    remove: 'Remove line',
    thanks: 'A word to the guests',
    names:
      'Use first names or nicknames only. Everybody who has the link can read them. For children, ask a parent first.',
    need: 'Give the event a name, and the link is ready.',
    preview: 'Preview',
    sample: 'Example with invented names',
    ranking: 'Ranking',
    played: 'Played:',
    shows: {
      title: 'What guests take home',
      list: [
        {
          name: 'A page of their own',
          text: 'It opens on every phone, without an app or an account.',
        },
        {
          name: 'The ranking of the day',
          text: 'Up to ten players with their points, in the right order.',
        },
        {
          name: 'Your thanks',
          text: 'A company, a school or a family can close the event with its own words.',
        },
      ],
    },
    stays: {
      title: 'Who can see the page',
      text: [
        'Everything you type stands in the link itself, in the part that browsers do not send to servers. We never receive it.',
        'The page is not listed in search engines. Whoever is given the link can read it and pass it on, and a link that was sent cannot be taken back.',
      ],
    },
    end: {
      title: 'Plan an event with {brand}',
      lead: 'Tell us the occasion, the place and the number of guests.',
    },
  },
  picture: {
    title: 'Your result',
    send: 'Send or save the picture',
    long: 'Press and hold the picture to save it.',
    failed: 'The picture could not be made on this device.',
  },
};
export type Words = typeof en;
