/** Everything the website says, in English. `ta.ts` says the same in Tamil. */
import type { GameId, PlaceId } from '../../games';

interface GameWords {
  readonly name: string;
  readonly kind: string;
  /** One line: what your body does. */
  readonly line: string;
  readonly about: string;
  readonly moves: readonly string[];
  readonly turn: string;
}
interface PlaceWords {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly good: readonly string[];
  readonly book: string;
}

export const en = {
  menu: {
    games: 'Games',
    places: 'For your place',
    plan: 'Plan a party',
    week: 'Game of the week',
    teachers: 'Teachers',
    room: 'See it in your room',
    party: 'Party page',
    privacy: 'Privacy',
    book: 'Book',
    open: 'Menu',
    close: 'Close',
    other: 'தமிழ்',
    otherLabel: 'Read this in Tamil',
    skip: 'Go to the page',
    home: 'Home',
  },
  hero: {
    title: 'Your body. Your controller.',
    lead: 'Games you play by moving. A TV, a phone that watches how you move, and nothing in your hands.',
    try: 'Try it with your camera',
    book: 'Book a visit',
    pick: 'Choose a game to watch',
    real: 'Filmed in the game',
    pause: 'Pause the film',
    play: 'Play the film',
    more: 'About this game',
  },
  try: {
    title: 'Dance, and she copies you',
    lead: 'Turn on your camera for 20 seconds. Your cartoon twin copies every move you make.',
    start: 'Turn on my camera',
    watch: 'Just show me',
    private: 'Your camera picture never leaves this device. It is not saved and not sent.',
    loading: 'Getting your twin ready',
    size: 'The first time, about 20 MB is loaded.',
    dance: 'Dance!',
    left: (s: number): string => `${s} s left`,
    stop: 'Stop',
    again: 'Dance again',
    done: [
      'She saw you! Next time, move your arms more.',
      'Nice moves!',
      'Wow, what a dance!',
      'You are a dance star!',
    ],
    points: 'stars',
    line: (n: number): string => (n === 1 ? 'star for my dance' : 'stars for my dance'),
    share: 'Send my score',
  },
  camera: {
    no_body: 'Step in front of the camera',
    stand_still: 'Stand still for a moment',
    step_back: 'Step back until your hips are in the picture',
    come_closer: 'Come a little closer',
    ok: 'She sees you',
    denied:
      'The camera is not allowed here. You can allow it for this page in your browser settings.',
    none: 'There is no camera on this device.',
    failed: 'The camera did not start on this device.',
    tooSlow: 'This device is a bit slow for it. Big, calm moves work best.',
    film: 'Here is the film instead.',
    retry: 'Try the camera again',
  },
  moves: {
    title: 'Or let your body run this page',
    lead: 'Stand back, lean to see the next game and raise a hand to open it.',
    start: 'Run it with my moves',
    lean: 'Lean left or right for the next game',
    raise: 'Raise a hand to open it',
    both: 'Raise both hands to go back',
    keys: 'Swipe, or use the arrow keys and Enter.',
    leave: 'Leave',
    previous: 'Previous game',
    next: 'Next game',
    open: 'Open',
    back: 'Back to the games',
  },
  places: {
    title: 'Where will you play?',
    lead: 'Choose your place, and see what fits.',
    games: 'Games that suit it',
    needs: 'What it needs',
    room: [
      'An Android TV. If you have none, ask us',
      'An Android phone that is the camera',
      'A free floor of about 3 by 3 metres',
      'One power socket, and light on the player',
    ],
    one: 'One player at a time, and everybody else cheers.',
    more: 'More about this',
    see: 'See it in your room',
  },
  place: {
    party: {
      name: 'Party',
      title: 'The part of the party they talk about',
      about:
        'Children dance, run and bat in front of the TV, and the grown-ups want a turn too. A turn takes a few minutes, so nobody waits long.',
      good: [
        'Small children and grandparents can both play',
        'You get a page with the scores to send to the guests',
        'Tamil and English',
      ],
      book: 'Birthday or family party',
    },
    school: {
      name: 'School',
      title: 'Lessons that make them jump up',
      about:
        'In Brain Jump the answers stand on three boards. A child walks to the right one and raises a hand, and the class helps.',
      good: [
        'Numbers, letters, first words and shapes, in Tamil and English',
        'Teachers can type their own five questions',
        'No accounts, and nothing is kept about a child',
      ],
      book: 'School',
    },
    'play-zone': {
      name: 'Play zone',
      title: 'A new game corner with nothing to break',
      about:
        'No controllers to lose or clean. The games start with a raised hand, so one person can look after the whole corner.',
      good: [
        'Five different games on one TV',
        'The day’s best scores stay on the screen',
        'Short turns keep the queue moving',
      ],
      book: 'Play zone',
    },
    mall: {
      name: 'Mall',
      title: 'People stop, watch and want a go',
      about:
        'Six balls of cricket in the middle of the mall. When nobody plays, the game plays itself and draws the next person in.',
      good: [
        'A six-ball turn everybody understands',
        'Your event’s name and logo on the screen',
        'Ask for one day, or for longer',
      ],
      book: 'Mall or event',
    },
  } satisfies Record<PlaceId, PlaceWords> as Record<PlaceId, PlaceWords>,
  game: {
    skybound: {
      name: 'Skybound',
      kind: 'Adventure',
      line: 'Run, jump and slide along a jungle bridge.',
      about:
        'You run on the spot in your room, and the explorer runs through the valley. Step aside for the stone heads, jump the gaps, go down for the gates.',
      moves: [
        'Step left or right to change lanes',
        'Jump over what is low',
        'Squat under what is high',
      ],
      turn: 'One minute a turn in party mode',
    },
    cricket: {
      name: 'Six Ball Challenge',
      kind: 'Cricket',
      line: 'Six balls. Swing with a light bat, or with nothing at all.',
      about:
        'The bowler runs in, a ring closes round the ball, and you swing as it closes. After six balls the board shows how you timed each one.',
      moves: ['Swing with both hands as the ring closes', 'Raise a hand to start'],
      turn: 'Six balls a turn',
    },
    'wall-volley': {
      name: 'Wall Volley',
      kind: 'Volleyball',
      line: 'Keep the ball going against the wall.',
      about:
        'The ball comes back from the wall, and you go to meet it: over your head, off your arms or with a smash. Hit the glowing rings for more points.',
      moves: ['Step to where the ball comes down', 'Hands up, arms together, or smash'],
      turn: 'Two minutes a turn',
    },
    'dance-twin': {
      name: 'Dance Twin',
      kind: 'Dance',
      line: 'A cartoon twin copies every move you make.',
      about:
        'There are no steps to learn. Whatever you do, she does too, and three arches light up as you dance.',
      moves: ['Dance the way you like'],
      turn: '40 seconds a turn',
    },
    'brain-jump': {
      name: 'Brain Jump',
      kind: 'Learning',
      line: 'Walk to the right answer and raise your hand.',
      about:
        'Moti asks in Tamil or English. A wrong answer brings a hint, never a loss, and every round ends with a cheer.',
      moves: ['Step to a board', 'Raise a hand to answer'],
      turn: 'Five questions a round',
    },
  } satisfies Record<GameId, GameWords> as Record<GameId, GameWords>,
  games: {
    how: 'How you play',
    suits: 'Good for',
    others: 'The other games',
    all: 'Five games, no controller',
  },
  how: {
    title: 'Three things, two minutes',
    steps: [
      { title: 'Turn on the TV', text: 'The games run on an Android TV.' },
      {
        title: 'Stand a phone under it',
        text: 'An Android phone is the camera. It sends only how you move, no picture.',
      },
      { title: 'Step back and raise a hand', text: 'The game sees you and starts.' },
    ],
    app: 'Get the Android app',
    appNote:
      'A test version for Android phones and Android TV. It is not in the Play Store yet, so Android asks before it installs.',
  },
  plan: {
    title: 'Plan the party',
    lead: 'Tell us who is coming. You get a list of games that gives everybody a turn.',
    youngest: 'Youngest guest',
    oldest: 'Oldest guest',
    years: 'years',
    guests: 'Players',
    hours: 'Hours',
    list: 'Your party',
    minutes: (n: number): string => `${n} min`,
    turns: (n: number): string => (n === 1 ? '1 turn' : `about ${n} turns`),
    each: (n: number): string =>
      `Everybody plays about ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}.`,
    short: (h: number): string => `Not everybody gets a turn in this time. ${h} hours would do.`,
    crowd: 'That is a lot of players for one TV. Ask us about a second one.',
    send: 'Send this plan on WhatsApp',
    start: 'Party starts',
    why: {
      open: 'Quick to learn, so it breaks the ice',
      close: 'The big one for the end',
      mid: 'Keeps the room cheering',
    },
  },
  room: {
    title: 'See it in your room',
    lead: 'Take a photo of your hall, shop or living room, and put the TV in it.',
    choose: 'Choose a photo',
    another: 'Another photo',
    sample: 'This room is only drawn. Yours goes here.',
    private: 'Your photo stays on this device. Nothing is uploaded.',
    drag: 'Drag the TV to its place.',
    size: 'Size',
    turn: 'Turn',
    stand: 'On a stand',
    game: 'On the screen',
    save: 'Send or save the picture',
    bad: 'This picture could not be opened. A JPEG or PNG works.',
    guess: 'A picture to get the idea, not an exact measurement.',
  },
  week: {
    title: 'Game of the week',
    lead: 'Half a minute. Everybody in the world gets the same stars.',
    twist: {
      classic: { name: 'Star catch', rule: 'Touch the stars with your hands. Gold counts three.' },
      chilli: {
        name: 'Mind the chillies',
        rule: 'Catch the stars, but keep your hands off the red chillies: they cost two.',
      },
      hands: {
        name: 'Left hand, right hand',
        rule: 'Blue stars are for your left hand, green stars for your right.',
      },
    },
    ends: (d: number): string => (d <= 1 ? 'Ends today' : `${d} days left`),
    moves: 'Play with my moves',
    taps: 'Play by tapping',
    ready: 'Get ready',
    result: (n: number): string => (n === 1 ? 'You caught 1 star' : `You caught ${n} stars`),
    line: (n: number): string => (n === 1 ? 'star caught in 30 s' : 'stars caught in 30 s'),
    name: 'Your nickname',
    nameHint: 'A nickname, not your real name.',
    enter: 'Put me on the list',
    top: 'Top 10 this week',
    byMoves: 'With moves',
    byTaps: 'By tapping',
    empty: 'Nobody yet. Be the first.',
    own: 'For now this list shows only scores from this device.',
    failed: 'The list cannot be reached right now. Your score is still yours to send.',
    again: 'Play again',
    share: 'Send my score',
    dare: 'Can you beat me?',
    points: 'Points',
    hold: 'Raise a hand to start',
  },
  share: {
    title: 'Your picture',
    send: 'Send or save it',
    long: 'Press and hold the picture to save or send it.',
    noAddress: 'The website has no address yet, so the picture shows only the name.',
    close: 'Close',
    failed: 'The picture could not be made on this device.',
  },
  book: {
    title: 'Book a visit',
    lead: 'Four answers, and WhatsApp opens with your message ready to send.',
    what: 'What is it for?',
    date: 'Which day?',
    where: 'Town or area',
    people: 'How many players?',
    open: 'Open WhatsApp',
    test: 'Test mode: no booking number is set yet. WhatsApp opens with the message, and you choose the chat yourself.',
    preview: 'Your message',
    email: 'Or write to',
    close: 'Close',
    message: {
      hello: (name: string): string => `Hello ${name}! I would like to book the motion games.`,
      what: 'For',
      date: 'Day',
      where: 'Place',
      people: 'Players',
      plan: 'My plan',
      ask: 'Is that day free, and what does it cost?',
    },
  },
  party: {
    title: 'A page for the birthday',
    lead: 'The scores and a thank-you in one link. Guests open it, and it is theirs to keep.',
    make: 'Make a page',
    child: 'Child’s first name',
    age: 'Turns',
    date: 'Day of the party',
    game: 'Favourite game',
    scores: 'Scores',
    player: 'Player',
    points: 'Points',
    add: 'Add a player',
    remove: 'Remove',
    thanks: 'A thank-you to the guests',
    copy: 'Copy the link',
    copied: 'Copied',
    look: 'Look at the page',
    private:
      'Private: the page is not listed anywhere, and nothing is stored on a server. The names are inside the link, so only people you send it to can see them. Use first names only.',
    parent: 'Ask the parents before you put another child’s name on it.',
    sample: 'A sample with made-up names',
    turns: (name: string, age: number): string =>
      age ? `${name} turned ${age}!` : `${name}’s party`,
    played: 'We played',
    best: 'Best of the day',
    from: 'From',
    yours: 'Your party next?',
    edit: 'Change something',
    broken: 'This link is not complete. Ask for it once more.',
    noAddress:
      'The link works once the website has its own address. Until then you can look at the page here.',
  },
  teacher: {
    title: 'Five questions, one class game',
    lead: 'Type five questions. Children walk to the right board and raise a hand, or tap it on the screen.',
    name: 'Class or topic',
    question: (n: number): string => `Question ${n}`,
    ask: 'Question',
    right: 'Right answer',
    wrong: 'Wrong answer',
    play: 'Play it now',
    copy: 'Copy the link for the class',
    sample: 'Fill in a sample',
    clear: 'Empty all',
    problem: {
      empty: 'Type the question.',
      answers: 'Needs one right and two wrong answers.',
      same: 'Two answers are the same.',
    },
    few: 'Fill in at least one question.',
    private: 'The questions are inside the link. Nothing is stored about the class.',
    moves: 'Play with the camera',
    taps: 'Play by tapping',
    walk: 'Walk to the answer and raise your hand',
    tap: 'Tap the right board',
    yes: 'Yes!',
    hint: 'Not that one. Try again.',
    show: 'Look, Moti stands at the right one.',
    done: 'Well done, everybody!',
    first: (n: number, of: number): string => `${n} of ${of} right the first time`,
    again: 'Once more',
    leave: 'Leave',
    loading: 'Moti is coming',
    noStage: 'This device cannot show the 3D class yard.',
    practice: 'First, go to the star',
  },
  end: {
    title: 'Bring it to your place',
    lead: 'Tell us the day. We answer on WhatsApp.',
  },
  foot: {
    from: 'Made in',
    camera: 'Camera pictures stay on your device.',
    seen: 'The films on this page are from the games themselves, filmed on a computer.',
  },
  privacy: {
    title: 'Privacy, in plain words',
    parts: [
      {
        title: 'Your camera',
        text: 'It starts only when you press the button. The picture is looked at on your own device to find where your arms and legs are, and thrown away at once. It is never saved and never sent.',
      },
      {
        title: 'Your room photo',
        text: 'It is drawn on your own screen only. It is never uploaded.',
      },
      {
        title: 'Party and class pages',
        text: 'What you type is packed into the link itself, in the part that browsers do not send to servers. We never see it. Whoever has the link can read it, so share it with care.',
      },
      {
        title: 'Top 10',
        text: 'Only the nickname you type and your points. Please do not use a full name.',
      },
      {
        title: 'Booking',
        text: 'Your message opens in WhatsApp, and you send it yourself. WhatsApp’s own rules apply there.',
      },
      { title: 'No tracking', text: 'No advertising, no cookies and no counting of visitors.' },
    ],
  },
  missing: { title: 'This page moved and we did not see it', back: 'Back to the games' },
  meta: {
    home: 'Games you play by moving your body. A TV and a phone, no controller. For parties, schools, play zones and malls.',
  },
};
export type Words = typeof en;
