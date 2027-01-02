/**
 * Why no moves come, told apart within about two seconds: the phone, its camera, this screen's own
 * camera, this screen's network, or only too little light. Pure; fed a few times a second.
 * The Tamil has not been checked by a reader yet.
 */
export type CameraTrouble =
  /** Nothing comes from the phone although this screen is online. */
  | 'phone_link'
  /** The phone answers, but its camera is off (a locked phone, a call). */
  | 'phone_camera'
  /** This screen's own camera ended or gives no pictures. */
  | 'camera_stopped'
  /** Neither the server nor the phone can be heard: it is this screen's own network. */
  | 'network'
  /** Readings come, but too few to play well. */
  | 'slow'
  /** The server is away while the phone's direct link works: nothing to do. */
  | 'internet';

export interface CameraFactsNow {
  /** This screen's own camera is being looked for (`CameraStatus.state === 'lost'`). */
  readonly cameraLost: boolean;
  /** ms since the newest reading; Infinity before the first. */
  readonly readingAgeMs: number;
  readonly readingsPerSecond: number;
  /** The paired phone; null when this screen's own camera is used. */
  readonly phone: {
    /** It is paired and sends video or moves. */
    readonly live: boolean;
    /** ms since anything came from it; it answers every second. */
    readonly quietMs: number;
    /** What it says about its camera; null when it has not said anything yet. */
    readonly camera: boolean | null;
    readonly serverUp: boolean;
  } | null;
}

/** A phone answers every second and sends moves far more often: this is not a hiccup any more. */
export const PHONE_QUIET_MS = 1500;
/** Readings that come this rarely, or stopped this long ago, lose fast moves. */
export const SLOW_READINGS_HZ = 5;
export const NO_READING_MS = 2000;

export function cameraTrouble(f: CameraFactsNow): CameraTrouble | null {
  const p = f.phone;
  if (p) {
    if (!p.live || (p.quietMs > PHONE_QUIET_MS && Number.isFinite(p.quietMs)))
      return p.serverUp ? 'phone_link' : 'network';
    if (p.camera === false) return 'phone_camera';
  } else if (f.cameraLost) return 'camera_stopped';
  // Before the first reading the game is only starting.
  if (!Number.isFinite(f.readingAgeMs)) return null;
  if (f.readingAgeMs > NO_READING_MS) return 'slow';
  if (f.readingsPerSecond > 0 && f.readingsPerSecond < SLOW_READINGS_HZ) return 'slow';
  return p && !p.serverUp ? 'internet' : null;
}

/** Nothing can be played until it is solved: said at once, in the middle of a round too. */
export const stopsPlay = (t: CameraTrouble | null): boolean =>
  t !== null && t !== 'slow' && t !== 'internet';

export interface BothLanguages {
  readonly en: string;
  readonly ta: string;
}

export const TROUBLE_WORDS: Readonly<Record<CameraTrouble, BothLanguages>> = {
  phone_link: {
    en: 'Nothing comes from the phone. Keep its camera page open, its screen on and its Wi-Fi on.',
    ta: 'ஃபோனிலிருந்து எதுவும் வரவில்லை. ஃபோனில் கேமரா பக்கம், திரை, Wi-Fi மூன்றும் இயங்கட்டும்.',
  },
  phone_camera: {
    en: 'The camera on the phone has stopped. Tap the button on the phone to turn it on again.',
    ta: 'ஃபோனின் கேமரா நின்றுவிட்டது. அதை மீண்டும் இயக்க ஃபோனில் உள்ள பொத்தானைத் தொடவும்.',
  },
  camera_stopped: {
    en: 'The camera has stopped. Check its plug, and close other programs that use it. The game waits.',
    ta: 'கேமரா நின்றுவிட்டது. அதன் இணைப்பைச் சரிபார்த்து, அதைப் பயன்படுத்தும் மற்ற செயலிகளை மூடவும். விளையாட்டு காத்திருக்கும்.',
  },
  network: {
    en: 'This screen has lost its connection. Check its Wi-Fi. The game waits.',
    ta: 'இந்தத் திரையின் இணைப்பு துண்டிக்கப்பட்டது. அதன் Wi-Fi-ஐச் சரிபார்க்கவும். விளையாட்டு காத்திருக்கும்.',
  },
  slow: {
    en: 'The camera is slow right now. Turn on more light and close other apps.',
    ta: 'கேமரா இப்போது மெதுவாக உள்ளது. கூடுதல் விளக்கைப் போட்டு, மற்ற செயலிகளை மூடவும்.',
  },
  internet: {
    en: 'The internet is away, but the phone camera works. Play on.',
    ta: 'இணையம் இல்லை, ஆனால் ஃபோன் கேமரா வேலை செய்கிறது. தொடர்ந்து விளையாடலாம்.',
  },
};

/** Words of the pairing that are neither a trouble nor a button. Tamil unchecked as well. */
export const LINK_WORDS = {
  anotherPhone: {
    en: 'Another phone wants to be the camera.',
    ta: 'வேறொரு ஃபோன் கேமராவாக இணைய விரும்புகிறது.',
  },
  askAtScreen: {
    en: 'Ask at the game screen: choose Allow there.',
    ta: 'விளையாட்டுத் திரையில் அனுமதி (Allow) என்பதைத் தேர்வு செய்யுங்கள்.',
  },
  screenAway: {
    en: 'The game screen is coming back. Keep this page open.',
    ta: 'விளையாட்டுத் திரை மீண்டும் இணைகிறது. இந்தப் பக்கத்தைத் திறந்தே வைத்திருங்கள்.',
  },
} as const satisfies Record<string, BothLanguages>;
