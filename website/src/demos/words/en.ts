/** What the live demonstrations say, in English. `ta.ts` says the same in Tamil. */
import type { PlaceId } from '../../games';

/** What every demonstration page tells around its tool; the rest stands in the tool itself. */
export interface Around {
  readonly title: string;
  readonly lead: string;
  readonly start: string;
  readonly end: { readonly title: string; readonly lead: string };
}
export const en = {
  camera: {
    before: 'Before you begin',
    size: (mb: number): string => `About ${mb} MB are loaded the first time you start.`,
    picture:
      'The camera picture stays on this device. It is not stored and not sent, and the camera goes off when you leave.',
    place:
      'Stand two to three metres from the camera, with light from the front and free floor around you.',
    hint: {
      no_body: 'Step in front of the camera',
      move_to_middle: 'Move to the middle of the picture',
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
    notLoaded: 'This part could not be loaded. Please check your connection.',
    reload: 'Load the page again',
    copy: 'Copy the link',
    copied: 'Copied',
    byHand: 'The browser did not allow copying. Mark the link and copy it yourself.',
    broken: 'This link is not complete. Please ask the sender for it once more.',
    noAddress: 'Links work once the website has its own address.',
  },
  dance: {
    title: 'A character that follows every movement',
    lead: 'Live body tracking in the browser. It shows event planners, venues and brands what their visitors would experience in front of a screen.',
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
    end: {
      title: 'See it on a large screen',
      lead: 'In the Android app, Dance Twin runs for about 40 seconds on a full stage, with a phone as the camera.',
    },
  },
  gestures: {
    title: 'Browse a screen without touching it',
    lead: 'For exhibition stands, showrooms and lobbies, and for projections and LED walls that nobody can touch.',
    start: 'Start with my camera',
    without: 'Use keyboard or touch',
    film: 'One of the games, as it appears in the gesture navigation',
    how: 'Three gestures',
    list: [
      { name: 'Lean left or right', text: 'Shows the previous or the next game.' },
      { name: 'Raise one hand', text: 'Opens what is on the screen.' },
      { name: 'Raise both hands', text: 'Goes back to the overview.' },
    ],
    lean: 'Lean to move on. Raise a hand to open.',
    both: 'Raise both hands to go back.',
    keys: 'Arrow keys and Enter, or swipe and tap.',
    previous: 'Previous game',
    next: 'Next game',
    open: 'Open',
    back: 'Back',
    page: 'Read more about it',
    play: 'Played by',
    places: 'Suited to',
    end: {
      title: 'Plan a screen that answers to gestures',
      lead: 'On request, products, floor plans or stories take the place of these films. Tell us what your visitors should find.',
    },
  },
  week: {
    title: 'Thirty seconds, the same for every player',
    lead: 'A short contest for a mall, an office or an event, with a new rule and an empty list every Monday. The server counts the points itself, so the ranking is fair.',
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
    nameHint:
      'Up to 12 letters. Everybody who opens this page can read it. With it, only the targets you reached and their times are sent.',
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
    end: {
      title: 'A contest for your visitors',
      lead: 'On request, for a day, a weekend or a season, with your name on the screen.',
    },
  },
  room: {
    title: 'See a screen in your own space',
    lead: 'Place a screen in a photo of your hall, shop or classroom, and judge size and position before anybody comes to measure.',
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
    end: {
      title: 'Plan the installation with us',
      lead: 'The picture gives an impression. Dimensions, light and power are confirmed after a site check.',
    },
  },
  plan: {
    title: 'An order of games for your event',
    lead: 'Enter who is coming and how long you have. You get a schedule and see at once whether everybody will have a turn.',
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
      'An estimate, worked out on your device: one player at a time, games that suit the ages, and a new game about every half hour. It chooses among five of our games; the three newest join once they have been played on real devices.',
    why: {
      open: 'Understood after watching once, so it opens the event',
      mid: 'A change of pace, and new faces in front of the screen',
      close: 'The game that suits your players best, kept for the end',
    },
    send: 'Send this plan with an enquiry',
    message: (what: string): string => `Plan for: ${what}`,
    end: {
      title: 'Have it brought to your event',
      lead: 'Equipment, setup and an operator for the day are agreed for each event.',
    },
  },
  class: {
    title: 'Five questions become a class activity',
    lead: 'Students answer by walking to a board and raising a hand; a wrong answer brings another try. For any subject with short answers, in Tamil, in English or both.',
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
    warn: 'The questions stand in the link itself and are never sent to our server. Whoever has the link can open them, so leave out names of students. Results are not kept.',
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
    end: {
      title: 'Try it with one of your classes',
      lead: 'The app adds 217 ready questions for three age groups. We plan a demonstration around your timetable.',
    },
  },
  party: {
    title: 'The results of an event in one link',
    lead: 'Scores and a word of thanks for the guests, on a page that opens on every phone without an app or an account.',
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
    names: 'Use first names or nicknames only. For children, ask a parent first.',
    who: 'Whoever is given the link can read the page and pass it on, and a link that was sent cannot be taken back. What you type stands in the link itself: we never receive it, and search engines do not list it.',
    need: 'Give the event a name, and the link is ready.',
    preview: 'Preview',
    sample: 'Example with invented names',
    ranking: 'Ranking',
    played: 'Played:',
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
