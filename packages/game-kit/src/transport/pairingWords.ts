/**
 * The pairing status line in the app's two languages: waiting for the phone,
 * connected, tracking, lost, and the ways back. Pure; the setup page picks
 * the language (today from the device language, as the home page does for
 * game descriptions).
 */
import type { LinkMode } from './localLink';
import type { HostPairingState } from './session';

export type PairingLanguage = 'en' | 'ta';

/** Host states, plus the phone-side word for a link being retried. */
export type PairingWordsState = HostPairingState | 'reconnecting';

export interface PairingWordsOptions {
  /** The phone tracks itself and sends moves (no video). */
  readonly phoneTracks?: boolean;
  /** The first room is taking a while (a hosted server starting). */
  readonly slowStart?: boolean;
}

const WORDS: Readonly<Record<PairingLanguage, Readonly<Record<string, string>>>> = {
  en: {
    connecting: 'Connecting to the pairing server…',
    slowStart: 'Still connecting. A server that was asleep can take up to a minute to start…',
    waiting: 'Waiting for your phone',
    connected: 'Phone connected',
    tracking: 'Your phone is tracking your moves',
    cameraOn: 'Phone camera is on',
    lost: 'Phone disconnected. Scan the code again to reconnect.',
    reconnecting: 'Reconnecting… keep MoveNWow open on your phone.',
    failed: 'Pairing failed. Try again.',
    closed: 'Pairing is off.',
  },
  ta: {
    connecting: 'இணைப்பு சேவையகத்துடன் இணைக்கிறோம்…',
    slowStart: 'இன்னும் இணைக்கிறோம். உறங்கிய சேவையகம் தொடங்க ஒரு நிமிடம் ஆகலாம்…',
    waiting: 'உங்கள் தொலைபேசிக்காகக் காத்திருக்கிறோம்',
    connected: 'தொலைபேசி இணைந்துவிட்டது',
    tracking: 'உங்கள் தொலைபேசி உங்கள் அசைவுகளைக் கவனிக்கிறது',
    cameraOn: 'தொலைபேசி கேமரா இயங்குகிறது',
    lost: 'தொலைபேசி துண்டிக்கப்பட்டது. மீண்டும் இணைக்க குறியீட்டை மீண்டும் ஸ்கேன் செய்யவும்.',
    reconnecting: 'மீண்டும் இணைக்கிறோம்… உங்கள் தொலைபேசியில் MoveNWow-ஐத் திறந்தே வையுங்கள்.',
    failed: 'இணைப்பு தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.',
    closed: 'இணைப்பு அணைக்கப்பட்டுள்ளது.',
  },
};

/** One clear status line for a pairing state. */
export function pairingStatusWords(
  state: PairingWordsState,
  language: PairingLanguage,
  options: PairingWordsOptions = {},
): string {
  const words = WORDS[language];
  switch (state) {
    case 'connecting':
      return options.slowStart ? words['slowStart']! : words['connecting']!;
    case 'waiting_for_phone':
      return words['waiting']!;
    case 'negotiating':
      return words['connected']!;
    case 'streaming':
      return options.phoneTracks ? words['tracking']! : words['cameraOn']!;
    case 'phone_left':
      return words['lost']!;
    case 'reconnecting':
      return words['reconnecting']!;
    case 'failed':
      return words['failed']!;
    case 'closed':
      return words['closed']!;
  }
}

const LINK_WORDS: Readonly<Record<PairingLanguage, Readonly<Record<LinkMode, string>>>> = {
  en: {
    none: '',
    connecting: 'Finding the fastest link…',
    local: 'Same Wi-Fi · direct link',
    internet: 'Internet link',
  },
  ta: {
    none: '',
    connecting: 'வேகமான இணைப்பைத் தேடுகிறோம்…',
    local: 'ஒரே Wi-Fi · நேரடி இணைப்பு',
    internet: 'இணைய இணைப்பு',
  },
};

/** How the phone's moves are reaching this screen; '' when there is no link. */
export function linkModeWords(mode: LinkMode, language: PairingLanguage): string {
  return LINK_WORDS[language][mode];
}
