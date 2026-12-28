/**
 * Everything about the website that is not settled yet, in one place. Change a line, build again,
 * and it changes on every page, in the messages and on the pictures people share.
 */
export const site = {
  /** The name of the games. Not final: a new one is being chosen. */
  name: 'MotionPlay',

  /**
   * The website's own address, without a slash at the end, for example 'https://example.com'.
   * Empty until there is one: links that people share then say so instead of leading nowhere.
   */
  address: '',

  /**
   * The WhatsApp number for bookings with the country code, digits only, for example '919876543210'.
   * Empty: the site is in test mode. The button still opens WhatsApp with the message ready, but the
   * person picks the chat, and a yellow note says that no number is set.
   */
  whatsapp: '',

  /** For people who do not use WhatsApp. Empty: not shown. */
  email: '',

  /** Where the people behind the games are, shown at the bottom. */
  home: 'Sivakasi, Tamil Nadu',
  homeTamil: 'சிவகாசி, தமிழ்நாடு',

  /** The Android app for the TV and the phone. Empty: the button is not shown. */
  app: 'https://github.com/astra-techno/motionplay/releases/download/android-latest/motionplay-debug.apk',

  /**
   * Where the weekly top 10 is kept (server/api/top10.php), for example '/api/top10.php'.
   * Empty: each visitor sees only the scores made on their own device, and the page says so.
   */
  top10: '',

  /**
   * Clips of real players on the first screen, the newest first: files in `public/clips/`, for
   * example { file: 'party-1.mp4', poster: 'party-1.jpg', words: 'Cricket at a birthday' }.
   * Only people who agreed to be on the website; for a child, a parent. Empty: the games themselves.
   */
  clips: [] as readonly {
    readonly file: string;
    readonly poster: string;
    readonly words: string;
  }[],
} as const;
