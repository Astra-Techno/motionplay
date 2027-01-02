/** Everything the account part says, in English and Tamil. Plain and short: most of it is read from a sofa. */
import type { Lang } from './account';
import type { AgeGroup, Avatar } from './players';
import type { AchievementCode } from './progress/achievements';
import type { Trouble } from './signIn';

const words = {
  tagline: ['Every Move. A Wow Moment.', 'ஒவ்வொரு அசைவும் ஓர் அற்புதத் தருணம்.'],
  ready: ['Ready for some fun?', 'விளையாடத் தயாரா?'],
  oneAccount: ['One account. Endless entertainment.', 'ஒரே கணக்கு. முடிவில்லா மகிழ்ச்சி.'],
  withGoogle: ['Continue with Google', 'Google மூலம் தொடரவும்'],
  or: ['or', 'அல்லது'],
  withEmail: ['Continue with Email', 'மின்னஞ்சல் மூலம் தொடரவும்'],
  emailLabel: ['Your e-mail address', 'உங்கள் மின்னஞ்சல் முகவரி'],
  allFree: [
    'All games are free to play. No subscription. No credit card required.',
    'எல்லா விளையாட்டுகளும் இலவசம். சந்தா இல்லை. கடன் அட்டை தேவையில்லை.',
  ],
  agree: ['By going on you accept:', 'தொடர்ந்தால் இவற்றை ஏற்கிறீர்கள்:'],
  terms: ['Terms', 'விதிமுறைகள்'],
  privacyPolicy: ['Privacy', 'தனியுரிமை'],
  linksAt: ['To read them: {at}', 'படிக்க: {at}'],
  noAccount: ['Play without an account', 'கணக்கு இல்லாமல் விளையாடு'],
  forAdults: [
    'An account is for adults. Children play without one, or as players in yours.',
    'கணக்கு பெரியவர்களுக்கானது. குழந்தைகள் கணக்கு இல்லாமலோ, உங்கள் கணக்கில் ஒருவராகவோ விளையாடலாம்.',
  ],
  mustSignIn: ['Please sign in to play. It is free.', 'விளையாட உள்நுழையவும். இது இலவசம்.'],
  googleWaits: ['Choose your Google account…', 'உங்கள் Google கணக்கைத் தேர்ந்தெடுக்கவும்…'],
  cancel: ['Cancel', 'வேண்டாம்'],
  noWayIn: [
    'Signing in is not possible right now. All games work without it.',
    'இப்போது உள்நுழைய முடியாது. உள்நுழையாமலேயே எல்லா விளையாட்டுகளும் இயங்கும்.',
  ],
  signIn: ['Sign in', 'உள்நுழை'],

  codeTitle: ['Type the code', 'குறியீட்டை உள்ளிடவும்'],
  codeSent: ['We sent six digits to {to}.', '{to} முகவரிக்கு ஆறு இலக்கங்களை அனுப்பினோம்.'],
  codeLabel: ['Code from the e-mail, six digits', 'மின்னஞ்சலில் வந்த ஆறு இலக்கக் குறியீடு'],
  codeChecking: ['Checking…', 'சரிபார்க்கிறோம்…'],
  codeSending: ['Sending the code…', 'குறியீட்டை அனுப்புகிறோம்…'],
  codeSpam: ['Nothing there? Look in the spam folder too.', 'வரவில்லையா? ஸ்பேம் பகுதியிலும் பாருங்கள்.'],
  again: ['Send a new code', 'புதிய குறியீடு அனுப்பு'],
  againIn: ['New code in {s} s', 'புதிய குறியீடு {s} நொடியில்'],
  otherAddress: ['Another address', 'வேறு முகவரி'],
  deleteDigit: ['Delete the last digit', 'கடைசி இலக்கத்தை அழி'],

  account: ['Account', 'கணக்கு'],
  name: ['Name', 'பெயர்'],
  yourName: ['Your name', 'உங்கள் பெயர்'],
  email: ['E-mail', 'மின்னஞ்சல்'],
  language: ['Language', 'மொழி'],
  country: ['Country', 'நாடு'],
  noCountry: ['Not told', 'சொல்லவில்லை'],
  plan: ['Plan', 'திட்டம்'],
  planFree: ['Free', 'இலவசம்'],
  planNote: ['Every game is included.', 'எல்லா விளையாட்டுகளும் இதில் உண்டு.'],
  save: ['Save', 'சேமி'],
  saved: ['Saved', 'சேமிக்கப்பட்டது'],
  change: ['Change', 'மாற்று'],
  done: ['Done', 'முடிந்தது'],
  back: ['Back', 'பின்செல்'],
  home: ['To the games', 'விளையாட்டுகளுக்கு'],
  yes: ['Yes', 'ஆம்'],
  no: ['No', 'இல்லை'],

  players: ['Players', 'விளையாடுபவர்கள்'],
  whoPlays: ['Who is playing?', 'யார் விளையாடுகிறீர்கள்?'],
  guest: ['Guest', 'விருந்தினர்'],
  playsNow: ['Plays now', 'இப்போது இவர்'],
  achieved: ['{name} has achieved:', '{name} சாதித்தவை:'],
  achievements: ['Achievements: {n}', 'சாதனைகள்: {n}'],
  addPlayer: ['Add a player', 'புதியவரைச் சேர்'],
  changePlayer: ['Change {name}', '{name}: மாற்று'],
  editPlayers: ['Change players', 'விவரங்களை மாற்று'],
  playerNote: [
    'Each player has their own records, on every device of this account. A first name is enough.',
    'ஒவ்வொருவருக்கும் தனிச் சாதனைகள் உண்டு; இந்தக் கணக்கின் எல்லாச் சாதனங்களிலும் அவை இருக்கும். முதல் பெயர் போதும்.',
  ],
  noPlayers: [
    'Add the people who play here. They need no account of their own.',
    'இங்கே விளையாடுபவர்களைச் சேர்க்கவும். அவர்களுக்குத் தனிக் கணக்கு தேவையில்லை.',
  ],
  mostPlayers: [
    'This account has as many players as it can have.',
    'இந்தக் கணக்கில் இதற்கு மேல் யாரையும் சேர்க்க முடியாது.',
  ],
  picture: ['Picture', 'படம்'],
  age: ['Age', 'வயது'],
  ageNote: [
    'It may stay empty. For anybody under 18 we keep even less.',
    'சொல்லாமலும் விடலாம். 18 வயதுக்கு உட்பட்டவர்களைப் பற்றி இன்னும் குறைவாகவே வைத்திருப்போம்.',
  ],
  notTold: ['Not told', 'சொல்லவில்லை'],
  removePlayer: ['Remove', 'நீக்கு'],
  removeSure: [
    'Remove {name} and all their records? This cannot be undone.',
    '{name} மற்றும் அவருடைய எல்லாச் சாதனைகளையும் நீக்கவா? பிறகு மீட்க முடியாது.',
  ],
  questionTitle: ['This device has records already', 'இந்தச் சாதனத்தில் ஏற்கனவே சாதனைகள் உள்ளன'],
  question: [
    'Whose are they? They are added to what this player has; nothing is lost.',
    'அவை யாருடையவை? அவரிடம் உள்ளவற்றோடு சேர்க்கப்படும்; எதுவும் அழியாது.',
  ],
  questionGuest: ['Leave them with the guest', 'விருந்தினரிடமே இருக்கட்டும்'],

  devices: ['Devices', 'சாதனங்கள்'],
  thisDevice: ['This device', 'இந்தச் சாதனம்'],
  lastSeen: ['Last used {day}', 'கடைசியாக: {day}'],
  outAlready: ['Signed out', 'வெளியேறியுள்ளது'],
  rename: ['Rename', 'பெயர் மாற்று'],
  signOutDevice: ['Sign out', 'வெளியேற்று'],
  noDevices: ['The list could not be loaded.', 'பட்டியலைப் பெற முடியவில்லை.'],
  deviceName: ['Name of the device', 'சாதனத்தின் பெயர்'],

  privacy: ['Privacy', 'தனியுரிமை'],
  usage: ['Usage figures', 'பயன்பாட்டுத் தகவல்கள்'],
  usageNote: [
    'Which games are played, for how long, and how smoothly they run. Never pictures, sound, your movements or where you are.',
    'எந்த விளையாட்டு, எவ்வளவு நேரம், எவ்வளவு சீராக ஓடுகிறது என்பவை மட்டும். படம், ஒலி, உங்கள் அசைவுகள், நீங்கள் இருக்கும் இடம் ஒருபோதும் இல்லை.',
  ],
  usageAsk: [
    'May we see which games are played here, and how well they run? No pictures, no names.',
    'இங்கே எந்த விளையாட்டுகள் விளையாடப்படுகின்றன, எவ்வளவு நன்றாக இயங்குகின்றன என்று நாங்கள் அறியலாமா? படங்கள் இல்லை, பெயர்கள் இல்லை.',
  ],
  pictures: ['Pictures and clips', 'படங்களும் வீடியோக்களும்'],
  picturesNote: [
    'They stay on this device and never come to us. Saved ones are in the gallery of the device, in the folder MoveNWow (older ones in MotionPlay), or among the downloads of a browser; the others are in these games. You can delete them there.',
    'அவை இந்தச் சாதனத்திலேயே இருக்கும்; எங்களிடம் வருவதே இல்லை. சேமித்தவை சாதனத்தின் கேலரியில் MoveNWow என்ற கோப்புறையில் (பழையவை MotionPlay என்பதில்), அல்லது உலாவியின் பதிவிறக்கங்களில் இருக்கும்; மற்றவை இந்த விளையாட்டுகளில் இருக்கும். அங்கேயே அவற்றை நீக்கலாம்.',
  ],
  yourData: ['Your data', 'உங்கள் தரவு'],
  yourDataNote: [
    'On our website you can download everything we keep about your account in one file, and see its security history.',
    'உங்கள் கணக்கைப் பற்றி நாங்கள் வைத்திருக்கும் அனைத்தையும் ஒரே கோப்பாக எங்கள் இணையதளத்தில் பதிவிறக்கலாம்; பாதுகாப்பு வரலாற்றையும் அங்கே பார்க்கலாம்.',
  ],
  onWebsite: ['To the website', 'இணையதளத்திற்கு'],
  news: ['News by e-mail', 'மின்னஞ்சலில் செய்திகள்'],
  newsNote: [
    'New games now and then. You can stop it here at any time.',
    'அவ்வப்போது புதிய விளையாட்டுகள் பற்றி. எப்போது வேண்டுமானாலும் இங்கே நிறுத்தலாம்.',
  ],
  signOut: ['Sign out', 'வெளியேறு'],
  signOutEverywhere: ['Sign out on every device', 'எல்லாச் சாதனங்களிலும் வெளியேறு'],
  signOutNote: [
    'The players and their records stay in your account. Guests can go on playing here.',
    'விளையாடுபவர்களும் அவர்களின் சாதனைகளும் உங்கள் கணக்கில் இருக்கும். விருந்தினர்கள் தொடர்ந்து விளையாடலாம்.',
  ],
  deleteAccount: ['Delete the account', 'கணக்கை அழி'],
  deleteGoes: [
    'Gone at once, and for good: your address and name, all players with their records, the list of devices, and the rounds played.',
    'உடனடியாக, நிரந்தரமாக அழியும்: உங்கள் முகவரி, பெயர், எல்லா விளையாடுபவர்கள், அவர்களின் சாதனைகள், சாதனப் பட்டியல், விளையாடிய சுற்றுகள்.',
  ],
  deleteStays: [
    'Stays on this device: the games, and the records of whoever plays here now, as the guest’s. Boards and paintings stay too.',
    'இந்தச் சாதனத்தில் இருக்கும்: விளையாட்டுகள், இப்போது விளையாடுபவரின் சாதனைகள் (விருந்தினருடையதாக), பலகைகள், ஓவியங்கள்.',
  ],
  deleteSend: ['Send me the code', 'குறியீட்டை அனுப்பு'],
  deleteCode: [
    'With the last digit the account is deleted.',
    'கடைசி இலக்கத்தை உள்ளிட்டதும் கணக்கு அழிக்கப்படும்.',
  ],
  deleteKeep: ['Keep the account', 'கணக்கை வைத்திரு'],
  deleted: [
    'Your account is deleted. All games go on without one.',
    'உங்கள் கணக்கு அழிக்கப்பட்டது. கணக்கு இல்லாமலும் எல்லா விளையாட்டுகளும் இயங்கும்.',
  ],

  closedTitle: ['Not right now', 'இப்போது முடியாது'],
  update: ['Update the app', 'செயலியைப் புதுப்பி'],
  reload: ['Load the page again', 'பக்கத்தை மீண்டும் ஏற்று'],
  closedPictures: [
    'What this game has kept stays on this device and never comes to us. Once the game opens again, you can look at it there and delete it. Taking the app off this device, or clearing this website’s data in the browser, deletes it at once. What you saved is in the gallery, in the folder MoveNWow (older ones in MotionPlay), or among the downloads of the browser.',
    'இந்த விளையாட்டு வைத்திருப்பவை இந்தச் சாதனத்திலேயே இருக்கும்; எங்களிடம் வருவதே இல்லை. விளையாட்டு மீண்டும் திறந்ததும் அவற்றை அங்கே பார்க்கலாம், நீக்கலாம். செயலியை நீக்கினாலோ, உலாவியில் இந்த இணையதளத்தின் தரவை அழித்தாலோ அவை உடனே அழியும். நீங்கள் சேமித்தவை கேலரியில் MoveNWow கோப்புறையில் (பழையவை MotionPlay என்பதில்), அல்லது உலாவியின் பதிவிறக்கங்களில் இருக்கும்.',
  ],
  otherGames: ['Other games', 'மற்ற விளையாட்டுகள்'],
  accountPaused: ['Account paused', 'கணக்கு நிறுத்தப்பட்டுள்ளது'],
  noServer: [
    'No internet: the account waits. Every game here goes on, and so does a phone that is the camera.',
    'இணையம் இல்லை: கணக்கு காத்திருக்கும். இங்குள்ள விளையாட்டுகளும், கேமராவாக உள்ள தொலைபேசியும் தொடர்ந்து இயங்கும்.',
  ],
  close: ['Close', 'மூடு'],
} as const satisfies Record<string, readonly [string, string]>;

export type WordKey = keyof typeof words;
export const allWords: Readonly<Record<string, readonly [string, string]>> = words;

export function word(
  key: WordKey,
  lang: Lang,
  values: Readonly<Record<string, string | number>> = {},
): string {
  return words[key][lang === 'ta' ? 1 : 0].replace(/\{(\w+)\}/g, (all, name: string) =>
    name in values ? String(values[name]) : all,
  );
}

const troubles: Readonly<Record<Exclude<Trouble, ''>, readonly [string, string]>> = {
  bad_address: [
    'This does not look like an e-mail address. Please look at it once more.',
    'இது மின்னஞ்சல் முகவரி போல் இல்லை. மீண்டும் பாருங்கள்.',
  ],
  code_wrong: ['This code is not right.', 'இந்தக் குறியீடு சரியில்லை.'],
  code_expired: [
    'This code has run out. Please ask for a new one.',
    'இந்தக் குறியீட்டின் நேரம் முடிந்தது. புதியதைக் கேட்கவும்.',
  ],
  code_used: [
    'This code was used already. Please ask for a new one.',
    'இந்தக் குறியீடு ஏற்கனவே பயன்படுத்தப்பட்டது. புதியதைக் கேட்கவும்.',
  ],
  too_many_tries: [
    'That was tried too often. Please ask for a new code.',
    'பல முறை முயன்றுவிட்டீர்கள். புதிய குறியீட்டைக் கேட்கவும்.',
  ],
  rate_limited: [
    'That was a little too often. Please wait {s} seconds.',
    'சற்று அதிகமாக முயன்றுவிட்டீர்கள். {s} நொடிகள் காத்திருக்கவும்.',
  ],
  offline: [
    'The account server can’t be reached. Is this device on the internet? The games work without it.',
    'கணக்குச் சேவையகத்தை அடைய முடியவில்லை. இணையம் உள்ளதா? அது இல்லாமலும் விளையாட்டுகள் இயங்கும்.',
  ],
  timeout: [
    'The account server takes too long. Please try again.',
    'கணக்குச் சேவையகம் தாமதிக்கிறது. மீண்டும் முயலவும்.',
  ],
  mail_failed: [
    'The mail could not be sent. Please try again in a moment.',
    'மின்னஞ்சலை அனுப்ப முடியவில்லை. சிறிது நேரத்தில் மீண்டும் முயலவும்.',
  ],
  mail_off: [
    'Signing in by e-mail is not possible right now.',
    'இப்போது மின்னஞ்சல் மூலம் உள்நுழைய முடியாது.',
  ],
  maintenance: [
    'We are working on the accounts. Please come back a little later. The games go on.',
    'கணக்குகளைச் சீரமைக்கிறோம். சிறிது நேரம் கழித்து வாருங்கள். விளையாட்டுகள் தொடரும்.',
  ],
  suspended: [
    'This account is paused. Please contact us.',
    'இந்தக் கணக்கு நிறுத்தி வைக்கப்பட்டுள்ளது. எங்களைத் தொடர்பு கொள்ளவும்.',
  ],
  registration_closed: [
    'New accounts are closed at the moment. With an account you already have, you can sign in.',
    'இப்போது புதிய கணக்குகள் தொடங்க முடியாது. ஏற்கனவே கணக்கு இருந்தால் உள்நுழையலாம்.',
  ],
  google_refused: [
    'Google could not confirm this. Please try again, or use your e-mail.',
    'Google இதை உறுதிப்படுத்தவில்லை. மீண்டும் முயலவும், அல்லது மின்னஞ்சலைப் பயன்படுத்தவும்.',
  ],
  google_cancelled: ['Signing in was stopped.', 'உள்நுழைவு நிறுத்தப்பட்டது.'],
  google_missing: [
    'There is no Google account on this device. Use your e-mail instead.',
    'இந்தச் சாதனத்தில் Google கணக்கு இல்லை. மின்னஞ்சலைப் பயன்படுத்தவும்.',
  ],
  prove_email: [
    'One step more, just this once: type the code that we sent to this address.',
    'இந்த ஒரு முறை மட்டும் இன்னொரு படி: இந்த முகவரிக்கு அனுப்பிய குறியீட்டை உள்ளிடவும்.',
  ],
  other_device: ['Please start again on this device.', 'இந்தச் சாதனத்தில் மீண்டும் தொடங்கவும்.'],
  unavailable: [
    'That did not work. Please try again in a moment.',
    'இது முடியவில்லை. சிறிது நேரத்தில் மீண்டும் முயலவும்.',
  ],
};
const triesLeft = {
  none: [
    'This code is not right, and it can’t be tried again. Please ask for a new one.',
    'இந்தக் குறியீடு சரியில்லை; இனி இதை முயல முடியாது. புதியதைக் கேட்கவும்.',
  ],
  one: ['One try is left.', 'இன்னும் ஒரு முயற்சி உள்ளது.'],
  more: ['{n} tries are left.', 'இன்னும் {n} முயற்சிகள் உள்ளன.'],
} as const;

export function troubleWords(
  trouble: Trouble,
  lang: Lang,
  more: { readonly left?: number | null; readonly seconds?: number } = {},
): string {
  if (trouble === '') return '';
  const at = lang === 'ta' ? 1 : 0;
  const text = troubles[trouble][at].replace('{s}', String(more.seconds ?? 60));
  if (trouble !== 'code_wrong' || more.left === null || more.left === undefined) return text;
  // The last try is gone with this one: only a new code helps.
  if (more.left <= 0) return triesLeft.none[at];
  const left = (more.left === 1 ? triesLeft.one : triesLeft.more)[at];
  return `${text} ${left.replace('{n}', String(more.left))}`;
}
/** For a change that did not go through, from the server's word for it. */
export function errorWords(error: string, lang: Lang): string {
  if (error === 'too_many_players') return word('mostPlayers', lang);
  const known = error === '' || Object.hasOwn(troubles, error);
  return troubleWords(known ? (error as Trouble) : 'unavailable', lang);
}

/** Why somebody is signed out now: said once, on the sign-in page. */
const whys: Readonly<Record<string, readonly [string, string]>> = {
  old: [
    'You were away for a long time. Please sign in again.',
    'நீண்ட நாட்களாக வரவில்லை. மீண்டும் உள்நுழையவும்.',
  ],
  device: [
    'This device was signed out from another one.',
    'இந்தச் சாதனம் வேறொரு சாதனத்திலிருந்து வெளியேற்றப்பட்டது.',
  ],
  all: ['You signed out on every device.', 'எல்லாச் சாதனங்களிலும் வெளியேறிவிட்டீர்கள்.'],
  reused: [
    'To protect your account you were signed out. Please sign in again.',
    'உங்கள் கணக்கைப் பாதுகாக்க வெளியேற்றப்பட்டீர்கள். மீண்டும் உள்நுழையவும்.',
  ],
  deleted: words.deleted,
  suspended: troubles.suspended,
};
export const whyWords = (why: string, lang: Lang): string =>
  Object.hasOwn(whys, why) ? whys[why]![lang === 'ta' ? 1 : 0] : '';

type Pairs<T extends string> = Readonly<Record<T, readonly [string, string]>>;
export const avatarNames: Pairs<Avatar> = {
  fox: ['Fox', 'நரி'],
  tiger: ['Tiger', 'புலி'],
  elephant: ['Elephant', 'யானை'],
  peacock: ['Peacock', 'மயில்'],
  robot: ['Robot', 'ரோபோ'],
  rocket: ['Rocket', 'ராக்கெட்'],
  star: ['Star', 'நட்சத்திரம்'],
  kite: ['Kite', 'பட்டம்'],
  lotus: ['Lotus', 'தாமரை'],
  owl: ['Owl', 'ஆந்தை'],
  turtle: ['Turtle', 'ஆமை'],
  dragon: ['Dragon', 'டிராகன்'],
};
export const ageNames: Pairs<AgeGroup> = {
  under8: ['Under 8', '8 வயதுக்குள்'],
  '8to12': ['8 to 12', '8 முதல் 12'],
  '13to17': ['13 to 17', '13 முதல் 17'],
  adult: ['18 and over', '18 மற்றும் மேல்'],
};
export const achievementNames: Pairs<AchievementCode> = {
  'first-win': ['First fight won', 'முதல் வெற்றி'],
  'ten-dodges': ['Ten perfect dodges', 'பத்து சரியான விலகல்கள்'],
  'warrior-rank': ['Rank: Warrior', 'வீரர் நிலை'],
  'first-robot': ['First robot beaten', 'முதல் ரோபோ வீழ்ந்தது'],
  champion: ['Crown, the champion, beaten', 'சாம்பியன் Crown வீழ்ந்தது'],
  'all-robots': ['All four robots beaten', 'நான்கு ரோபோக்களும் வீழ்ந்தன'],
};
export const inLang = (pair: readonly [string, string], lang: Lang): string =>
  pair[lang === 'ta' ? 1 : 0];

/** Offered in the country list; the names come from the device itself. */
export const COUNTRIES = [
  'IN',
  'LK',
  'SG',
  'MY',
  'AE',
  'QA',
  'SA',
  'KW',
  'OM',
  'BH',
  'US',
  'CA',
  'GB',
  'IE',
  'DE',
  'FR',
  'CH',
  'NO',
  'AU',
  'NZ',
  'ZA',
  'MU',
] as const;
export function countryName(code: string, lang: Lang): string {
  try {
    return (
      new Intl.DisplayNames([lang === 'ta' ? 'ta-IN' : 'en-IN'], { type: 'region' }).of(code) ??
      code
    );
  } catch {
    return code;
  }
}
