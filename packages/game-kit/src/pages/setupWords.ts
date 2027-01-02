/**
 * What a player reads while a camera is chosen or a phone is connected: written in English where it is
 * used, and here in Tamil under its English sentence. The Tamil has not been checked by a Tamil reader
 * yet. What only whoever set the computer up needs (localhost, a test of the pairing) stays English.
 */
import { language } from '../i18n';

export const TAMIL = {
  // ---- The choice.
  'How do you want to play?': 'எப்படி விளையாட விரும்புகிறீர்கள்?',
  'Connect your phone': 'உங்கள் ஃபோனை இணையுங்கள்',
  'Looking for cameras…': 'கேமராக்களைத் தேடுகிறது…',
  'Camera choices': 'கேமரா தேர்வுகள்',
  "Use this computer's camera": 'இந்தக் கணினியின் கேமரா',
  "Use this device's camera": 'இந்தச் சாதனத்தின் கேமரா',
  'No camera found on this computer': 'இந்தக் கணினியில் கேமரா இல்லை',
  'No camera found on this device': 'இந்தச் சாதனத்தில் கேமரா இல்லை',
  'Used last time': 'கடந்த முறை பயன்படுத்தியது',
  'Use my phone as camera': 'என் ஃபோனே கேமரா',
  'Scan a code, no app needed': 'குறியீட்டை ஸ்கேன் செய்யுங்கள், செயலி வேண்டாம்',
  'Needs a secure address (https)': 'பாதுகாப்பான முகவரி (https) தேவை',
  'Use the keyboard': 'விசைப்பலகை',
  'Try the game without a camera': 'கேமரா இல்லாமல் விளையாடிப் பாருங்கள்',
  'Camera pictures stay on your own devices': 'கேமராப் படங்கள் உங்கள் சாதனங்களிலேயே இருக்கும்',
  // ---- The phone that scans a code in its browser.
  'Still connecting. A server that was asleep can take up to a minute to start…':
    'இன்னும் இணைக்கிறது. இதற்கு ஒரு நிமிடம் வரை ஆகலாம்…',
  'Connecting to the pairing server…': 'இணைக்கிறது…',
  'Phone disconnected. Scan the code again to reconnect.':
    'ஃபோன் துண்டிக்கப்பட்டது. மீண்டும் இணைக்கக் குறியீட்டை ஸ்கேன் செய்யுங்கள்.',
  'Waiting for your phone': 'உங்கள் ஃபோனுக்காகக் காத்திருக்கிறது',
  'Phone connected': 'ஃபோன் இணைந்தது',
  'Your phone is tracking your moves': 'உங்கள் அசைவுகளை ஃபோன் பின்தொடர்கிறது',
  'Phone camera is on': 'ஃபோன் கேமரா இயங்குகிறது',
  'Scan with your phone camera': 'உங்கள் ஃபோன் கேமராவால் ஸ்கேன் செய்யுங்கள்',
  'Or open:': 'அல்லது இதைத் திறக்கவும்:',
  'Code renews by itself ({n}s)': 'குறியீடு தானாகப் புதுப்பிக்கப்படும் ({n} நொடி)',
  'It works best with both on the same Wi-Fi.': 'இரண்டும் ஒரே Wi-Fi-இல் இருந்தால் நன்றாக இயங்கும்.',
  'Click to start video': 'வீடியோவைத் தொடங்க அழுத்தவும்',
  'The game server does not answer. Check the internet and Wi-Fi of this screen, then try again.':
    'இணைக்க முடியவில்லை. இந்தத் திரையின் இணையத்தையும் Wi-Fi-யையும் சரிபார்த்து, மீண்டும் முயற்சி செய்யுங்கள்.',
  'Check that your phone and this computer are on the same Wi-Fi network, then try again.':
    'ஃபோனும் இந்தக் கணினியும் ஒரே Wi-Fi-இல் உள்ளனவா எனப் பார்த்து, மீண்டும் முயற்சி செய்யுங்கள்.',
  Back: 'பின்செல்',
  // ---- The app on a TV without a camera. What stands between two stars is the name of a button.
  'No camera on this TV. Use your phone as the camera':
    'இந்த TV-யில் கேமரா இல்லை. உங்கள் ஃபோனைக் கேமராவாகப் பயன்படுத்துங்கள்',
  'No code yet': 'குறியீடு இன்னும் வரவில்லை',
  'Put the phone on the same Wi-Fi as this TV.': 'ஃபோனை இந்த TV-யின் Wi-Fi-இல் இணையுங்கள்.',
  "Scan this code with the phone's camera and tap *Open {brand}*. No app on the phone? The page offers the download.":
    'ஃபோன் கேமராவால் இந்தக் குறியீட்டை ஸ்கேன் செய்து *Open {brand}* என்பதைத் தொடவும். ஃபோனில் செயலி இல்லையா? அந்தப் பக்கத்திலேயே பதிவிறக்கலாம்.',
  'Stand the phone sideways near the TV, front camera facing the players.':
    'ஃபோனை TV அருகே குறுக்காக நிறுத்துங்கள்; முன் கேமரா விளையாடுபவர்களைப் பார்க்கட்டும்.',
  'Or open {brand} on the phone, tap *TV camera* at the bottom left, and pick {tv}.':
    'அல்லது ஃபோனில் {brand}-ஐத் திறந்து, கீழே இடதுபுறம் *TV camera* என்பதைத் தொட்டு, {tv} என்பதைத் தேர்வு செய்யுங்கள்.',
  'this TV': 'இந்த TV',
  'address {n}': 'முகவரி {n}',
  Close: 'மூடு',
  "Try the TV's camera again": 'TV-யின் கேமராவை மீண்டும் முயற்சி செய்',
  'Let {n} go': '{n}-ஐ விடுவி',
  'Getting ready for your phone…': 'உங்கள் ஃபோனுக்காகத் தயாராகிறது…',
  'Your phone': 'உங்கள் ஃபோன்',
  '{n} is connected. Starting the game…': '{n} இணைந்தது. விளையாட்டு தொடங்குகிறது…',
  'Lost the phone. Keep {brand} open on it and both on the same Wi-Fi.':
    'ஃபோன் துண்டிக்கப்பட்டது. அதில் {brand} திறந்தே இருக்கட்டும்; இரண்டும் ஒரே Wi-Fi-இல் இருக்கட்டும்.',
  'Connect the TV to your home Wi-Fi or network cable.':
    'TV-யை வீட்டு Wi-Fi அல்லது நெட்வொர்க் கேபிளுடன் இணையுங்கள்.',
  'Waiting for your phone…': 'உங்கள் ஃபோனுக்காகக் காத்திருக்கிறது…',
  // ---- Another phone asks.
  'No, keep ours': 'வேண்டாம், எங்களுடையதே போதும்',
  Allow: 'அனுமதி',
  'Oops, nothing here': 'இங்கே எதுவும் இல்லை',
} as const;
export type SetupText = keyof typeof TAMIL;

export function sw(
  text: SetupText,
  values: Readonly<Record<string, string | number>> = {},
): string {
  const words: string = language.value === 'ta' ? TAMIL[text] : text;
  return words.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}
/** The same words, if they are here; what the app or a server wrote stays as it came. */
export const swMaybe = (text: string): string => (text in TAMIL ? sw(text as SetupText) : text);
/** For a template: every second part is the name of a button. */
export const swParts = (...args: Parameters<typeof sw>): readonly string[] =>
  sw(...args).split('*');
