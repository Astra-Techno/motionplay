/** What a player reads on the kit's own screens, in English. `{name}` is filled in by the caller. */
export const en = {
  // ---- What the camera needs (body/moves.ts).
  'hint.no_body': 'Step into view with both shoulders and hips in the picture',
  'hint.step_back': 'Step back so the camera sees your whole body',
  'hint.come_closer': 'Come a little closer',
  'hint.stand_still': 'Stand still while the bar fills',
  'hint.feet': "I can't see your feet. Step back or tilt the camera down.",
  'trouble.flat':
    'The phone lies flat, so its camera sees only the ceiling. Stand it up, facing you.',
  'trouble.moving':
    'Too much movement. Lean the phone on something so it cannot move, then stand still.',
  'trouble.hidden':
    'I keep losing sight of you. Step back until your shoulders and hips show, with light on you.',
  'trouble.slow': 'The camera is slow right now. Turn on more light and close other apps.',
  'help.measuring': 'Measuring',
  // ---- The camera's device (input/cameraHealth.ts writes these in English; see `inLanguage`).
  'device.paused':
    'MotionPlay is not open on the phone. Open it there again, and keep its screen on.',
  'device.hot.phone':
    'The phone is hot and slows down. Let it cool a little: no charger, no sun, some air.',
  'device.hot.here':
    'This device is hot and slows down. Let it cool a little: no charger, no sun, some air.',
  'device.dark': 'It is too dark for the camera. Turn on more light, best from in front of you.',
  'device.wifi':
    'The Wi-Fi to the phone is slow. Bring the phone, the TV and the router closer together.',
  'device.slow.phone': 'The phone is slow right now. Close other apps on it.',
  'device.slow.here': 'This device is slow right now. Close other apps on it.',
  // ---- The position strip (body/positionGuide.ts; see `inLanguage`).
  'guide.in': 'Step into the camera view',
  'guide.left.right': 'You left the camera view. Step to your right',
  'guide.left.left': 'You left the camera view. Step to your left',
  'guide.back': 'Come back into the camera view',
  'guide.edge.right': 'Step to your right, you are at the edge of the camera',
  'guide.edge.left': 'Step to your left, you are at the edge of the camera',
  'guide.hips': 'Step back so the camera sees your hips',
  'guide.head': 'Step back, your head is at the top of the camera',
  // ---- Between rounds.
  'round.ready': 'Ready?',
  'round.paused': 'Paused',
  'round.finished': 'Well done!',
  'round.hand.start': 'Raise one hand high to start',
  'round.hand.continue': 'Raise one hand high to continue',
  'round.hand.again': 'Raise one hand high to play again',
  'round.key.start': 'Press Enter to start',
  'round.key.continue': 'Press Enter to continue',
  'round.key.again': 'Press Enter to play again',
  'round.points': 'points',
  'paused.return': 'Paused · Return to your starting spot or choose Find me again.',
  'paused.aside': 'Paused · Let the other person step aside, then return to your spot.',
  'paused.findMe': 'Find me again',
  'phone.stopped':
    'The phone camera stopped. Keep {brand} open on the phone, on the same Wi-Fi as the TV.',
  'phone.lost': 'Phone disconnected. Connecting again…',
  'phone.rescan': 'Keep the camera page open on the phone, or scan this code again.',
  // ---- The game's menu.
  'menu.controls': 'Game controls',
  'menu.goOn': 'Go on',
  'menu.pauseAll': 'Pause everything',
  'menu.nextVisitor': 'Next visitor',
  'menu.nextGame': 'Next game',
  'menu.exhibition': 'Exhibition setup',
  'menu.home': 'Home',
  'menu.staff': 'Staff',
  'menu.settings': 'Settings',
  'menu.changeCamera': 'Change camera',
  'menu.changeControls': 'Change controls',
  'menu.again': 'Start again',
  'menu.soundOn': 'Sound: on',
  'menu.soundOff': 'Sound: off',
  'menu.retry': 'Try again',
  // ---- Starting, and what can go wrong.
  'start.loading': 'Loading game…',
  'start.phone': 'Starting the phone camera…',
  'start.camera': 'Starting the camera…',
  'start.allow': 'Allow the camera to play',
  'error.view': 'The 3D picture could not start.',
  'error.game': 'This game could not start.',
  'error.nextGame': 'The next game comes in a moment.',
  // startCamera in GamePage.vue writes these in English; see `inLanguage`.
  'error.blocked':
    'The camera is blocked. Allow camera access in your browser, then press Try again.',
  'error.noCamera': 'No camera found. Plug in a webcam, then press Try again.',
  'error.https': 'The camera needs a secure (HTTPS) page.',
  'error.phone':
    'Nothing arrived from the phone. Keep the camera page open on the phone, then press Try again. Phones that cannot track by themselves send video, which needs the same Wi-Fi as this computer.',
  'error.model':
    'The body-tracking model could not be loaded. Check your connection and try again.',
  'error.tracking': 'Body tracking could not start. Please try again.',
  // ---- In a hall.
  'show.thanks': 'Thank you for playing!',
  'show.thanksNext': 'Thank you for playing! Next player, please.',
  'show.next': 'Next player, please step in.',
  'show.yourScore': 'Your score',
  'show.lastRound': 'The time is up. This is the last round.',
  'show.timeUp': 'The time is up. Well played!',
  'show.comeBack': 'Come back within {seconds} seconds',
  'show.enter': 'Press Enter to play',
  'show.hand': 'Raise one hand high to play',
  'show.step': 'Step in front of the camera and raise one hand',
  // A game worked with a resting hand (handMenu).
  'show.moveHands': 'Move your hands to begin',
  'show.liftHands': 'Step in front of the camera and lift your hands',
  'show.best': 'Today’s best',
  'show.bestScores': 'Today’s best scores',
  'show.place1': 'Best of the day!',
  'show.place2': 'Second best today!',
  'show.place3': 'Third best today!',
  'show.placeN': 'Number {place} today!',
  'show.held': 'One moment, please',
  'show.heldNote': 'The game is paused.',
  // ---- The home screen.
  'home.play': 'Play',
  'home.recent': 'Played last',
  'home.controls': 'Camera or keyboard',
  'home.gaming': 'Gaming',
  'home.learning': 'Learning',
  'home.entertainment': 'Entertainment',
  'home.relaxation': 'Relaxation & Recreation',
} as const;

export type TextKey = keyof typeof en;
