/**
 * Every word Motion Warriors shows or says, in English and Tamil.
 *
 * `t(lang, key)` reads the string table; `motiLine(lang, kind, seedIndex)`
 * picks one of Moti's commentary variants deterministically, and
 * `warriorVoiceLines` flattens those variants into the kit's VoiceLine shape
 * so the game can hand them to `createMoti` (docs/moti-voice.md) and get
 * recordings / device voice / subtitles for free. Keys are the recording
 * file names: `art/voice/<en|ta>/mw_<kind>_<n>.mp3`.
 *
 * NOTE: the Tamil here is plausible but has NOT had a native-speaker check
 * yet. That check is outstanding before this ships to players.
 */
import type { VoiceLine } from '@mp/game-kit';
import type { RankId } from './career';
import type { Difficulty, GestureKind, Language } from './types';

export type { Language };

const STRINGS = {
  title: { en: 'Motion Warriors', ta: 'மோஷன் வாரியர்ஸ்' },
  subtitle: {
    en: 'Fight with your whole body. No controller, just you!',
    ta: 'உங்கள் முழு உடலாலும் சண்டையிடுங்கள். கண்ட்ரோலர் இல்லை, நீங்கள்தான்!',
  },

  // Modes
  modeQuickFight: { en: 'Quick Fight', ta: 'விரைவு சண்டை' },
  modeCareer: { en: 'Career', ta: 'பயணம்' },
  modeTraining: { en: 'Training', ta: 'பயிற்சி' },
  modeVenue: { en: 'Venue Play', ta: 'அரங்கு விளையாட்டு' },
  modeQuickFightHint: { en: 'One match, straight in', ta: 'ஒரே போட்டி, நேராக உள்ளே' },
  modeCareerHint: {
    en: 'Earn XP, climb ranks, unlock fighters',
    ta: 'XP சம்பாதியுங்கள், தரம் உயருங்கள், வீரர்களைத் திறங்கள்',
  },
  modeTrainingHint: { en: 'Learn the moves safely', ta: 'அசைவுகளைப் பாதுகாப்பாகக் கற்றுக்கொள்ளுங்கள்' },
  modeVenueHint: { en: 'For halls and events', ta: 'அரங்குகளுக்கும் நிகழ்ச்சிகளுக்கும்' },

  // Gestures
  gesturePunchLeft: { en: 'Left Punch', ta: 'இடது குத்து' },
  gesturePunchRight: { en: 'Right Punch', ta: 'வலது குத்து' },
  gestureGuard: { en: 'Guard', ta: 'காவல்' },
  gestureDodgeLeft: { en: 'Dodge Left', ta: 'இடதுபுறம் தவிர்' },
  gestureDodgeRight: { en: 'Dodge Right', ta: 'வலதுபுறம் தவிர்' },
  gestureDuck: { en: 'Duck', ta: 'குனி' },
  gestureCharge: { en: 'Charge Power', ta: 'சக்தி சேர்' },
  gesturePower: { en: 'Power Move', ta: 'சக்தி அசைவு' },

  // Tutorial lines, one per gesture
  tutorialPunchLeft: {
    en: 'Punch forward with your left hand!',
    ta: 'இடது கையால் முன்னோக்கிக் குத்துங்கள்!',
  },
  tutorialPunchRight: {
    en: 'Punch forward with your right hand!',
    ta: 'வலது கையால் முன்னோக்கிக் குத்துங்கள்!',
  },
  tutorialGuard: {
    en: 'Hold both hands up in front of your face to block.',
    ta: 'தடுக்க இரு கைகளையும் முகத்தின் முன் உயர்த்திப் பிடியுங்கள்.',
  },
  tutorialDodgeLeft: {
    en: 'Step or lean to your left to dodge.',
    ta: 'தவிர்க்க இடதுபுறம் நகருங்கள் அல்லது சாயுங்கள்.',
  },
  tutorialDodgeRight: {
    en: 'Step or lean to your right to dodge.',
    ta: 'தவிர்க்க வலதுபுறம் நகருங்கள் அல்லது சாயுங்கள்.',
  },
  tutorialDuck: {
    en: 'Duck down low to go under a high punch.',
    ta: 'உயரமான குத்தின் கீழ் செல்ல குனியுங்கள்.',
  },
  tutorialCharge: {
    en: 'Hold your hands together to charge your power.',
    ta: 'சக்தியைச் சேர்க்க கைகளை ஒன்றாகப் பிடியுங்கள்.',
  },
  tutorialPower: {
    en: 'When power is full, push both hands forward!',
    ta: 'சக்தி நிறைந்ததும், இரு கைகளையும் முன்னோக்கித் தள்ளுங்கள்!',
  },
  tutorialDone: { en: 'You are ready, warrior!', ta: 'நீங்கள் தயார், வீரரே!' },

  // Match flow
  round: { en: 'Round {n}', ta: 'சுற்று {n}' },
  fight: { en: 'FIGHT!', ta: 'சண்டை!' },
  ready: { en: 'Ready?', ta: 'தயாரா?' },
  youWin: { en: 'YOU WIN!', ta: 'நீங்கள் வென்றீர்கள்!' },
  youLose: { en: 'Good fight!', ta: 'நல்ல சண்டை!' },
  draw: { en: 'A draw!', ta: 'சமநிலை!' },
  ko: { en: 'K.O.!', ta: 'கே.ஓ.!' },
  timeUp: { en: 'Time up!', ta: 'நேரம் முடிந்தது!' },
  roundWon: { en: 'You take the round!', ta: 'இந்தச் சுற்று உங்களுக்கே!' },
  roundLost: { en: 'Rival takes the round', ta: 'இந்தச் சுற்று எதிரிக்கு' },
  versus: { en: 'VS', ta: 'எதிர்' },
  powerReady: { en: 'Power ready!', ta: 'சக்தி தயார்!' },
  perfectDodge: { en: 'Perfect dodge!', ta: 'சரியான தவிர்ப்பு!' },
  blocked: { en: 'Blocked!', ta: 'தடுத்தீர்கள்!' },
  combo: { en: '{n} hit combo!', ta: '{n} அடி காம்போ!' },

  // In-fight cues (big words, read from across the room)
  cueBlock: { en: 'BLOCK!', ta: 'தடு!' },
  cueDuck: { en: 'DUCK!', ta: 'குனி!' },
  cueDodgeLeft: { en: 'LEFT!', ta: 'இடது!' },
  cueDodgeRight: { en: 'RIGHT!', ta: 'வலது!' },
  cuePunch: { en: 'PUNCH!', ta: 'குத்து!' },
  cuePower: { en: 'POWER!', ta: 'சக்தி!' },

  // Choosing
  chooseFighter: { en: 'Choose your fighter', ta: 'உங்கள் வீரரைத் தேர்ந்தெடுங்கள்' },
  chooseArena: { en: 'Choose the arena', ta: 'அரங்கைத் தேர்ந்தெடுங்கள்' },
  chooseDifficulty: { en: 'How strong is your rival?', ta: 'உங்கள் எதிரி எவ்வளவு வலிமையானவர்?' },
  locked: { en: 'Locked', ta: 'பூட்டப்பட்டது' },
  unlocked: { en: 'Unlocked!', ta: 'திறக்கப்பட்டது!' },
  unlockAtRank: { en: 'Reach {rank} to unlock', ta: 'திறக்க {rank} தரத்தை அடையுங்கள்' },
  statPower: { en: 'Power', ta: 'வலிமை' },
  statSpeed: { en: 'Speed', ta: 'வேகம்' },
  statHealth: { en: 'Health', ta: 'உடல்நலம்' },
  statDefence: { en: 'Defence', ta: 'பாதுகாப்பு' },

  // Difficulties
  difficultyKids: { en: 'Kids', ta: 'குழந்தைகள்' },
  difficultyBeginner: { en: 'Beginner', ta: 'தொடக்கநிலை' },
  difficultyNormal: { en: 'Normal', ta: 'சாதாரணம்' },
  difficultyHard: { en: 'Hard', ta: 'கடினம்' },
  difficultyMaster: { en: 'Master', ta: 'மாஸ்டர்' },

  // Career ranks
  rankRookie: { en: 'Rookie', ta: 'புதியவர்' },
  rankFighter: { en: 'Fighter', ta: 'சண்டை வீரர்' },
  rankWarrior: { en: 'Warrior', ta: 'வீரர்' },
  rankChampion: { en: 'Champion', ta: 'சாம்பியன்' },
  rankMaster: { en: 'Master', ta: 'மாஸ்டர்' },
  rankLegend: { en: 'Legend', ta: 'புராண வீரர்' },
  costumeClassic: { en: 'Classic', ta: 'பாரம்பரியம்' },
  costumeFestival: { en: 'Festival', ta: 'திருவிழா' },
  costumeGolden: { en: 'Golden', ta: 'தங்கம்' },
  costumeShadow: { en: 'Shadow', ta: 'நிழல்' },
  costumeCelestial: { en: 'Celestial', ta: 'வானுலகம்' },

  // Results and career numbers
  xpEarned: { en: '+{n} XP', ta: '+{n} XP' },
  xpTotal: { en: '{n} XP', ta: '{n} XP' },
  nextRank: { en: '{n} XP to {rank}', ta: '{rank} தரத்திற்கு இன்னும் {n} XP' },
  wins: { en: 'Wins', ta: 'வெற்றிகள்' },
  losses: { en: 'Losses', ta: 'தோல்விகள்' },
  matches: { en: 'Matches', ta: 'போட்டிகள்' },
  accuracy: { en: 'Accuracy', ta: 'துல்லியம்' },
  defence: { en: 'Defence', ta: 'பாதுகாப்பு' },
  bestCombo: { en: 'Best combo', ta: 'சிறந்த காம்போ' },
  perfectDodges: { en: 'Perfect dodges', ta: 'சரியான தவிர்ப்புகள்' },
  score: { en: 'Score', ta: 'மதிப்பெண்' },
  leaderboard: { en: 'Top scores here', ta: 'இங்கு சிறந்த மதிப்பெண்கள்' },
  sessionsHere: { en: '{n} plays here', ta: 'இங்கு {n} முறை விளையாடப்பட்டது' },
  recommended: { en: 'Recommended for you', ta: 'உங்களுக்குப் பரிந்துரைக்கப்படுகிறது' },

  // Settings
  settings: { en: 'Settings', ta: 'அமைப்புகள்' },
  settingLanguage: { en: 'Language', ta: 'மொழி' },
  settingDifficulty: { en: 'Difficulty', ta: 'கடின நிலை' },
  settingSeated: { en: 'Seated play', ta: 'உட்கார்ந்து விளையாடுதல்' },
  settingReducedFlash: { en: 'Reduced flashing', ta: 'ஒளிர்வைக் குறை' },
  settingReducedMotion: { en: 'Reduced motion', ta: 'அசைவைக் குறை' },
  settingMusicVolume: { en: 'Music volume', ta: 'இசை ஒலி' },
  settingSfxVolume: { en: 'Sound effects volume', ta: 'ஒலி விளைவுகள்' },
  settingVoiceVolume: { en: "Moti's voice volume", ta: 'மோட்டியின் குரல் ஒலி' },
  on: { en: 'On', ta: 'இயக்கம்' },
  off: { en: 'Off', ta: 'அணைப்பு' },
  resetProgress: { en: 'Reset progress', ta: 'முன்னேற்றத்தை மீட்டமை' },
  resetConfirm: {
    en: 'Start again from Rookie? Your XP and unlocks will go.',
    ta: 'புதியவர் தரத்திலிருந்து மீண்டும் தொடங்கவா? உங்கள் XP-யும் திறப்புகளும் நீங்கும்.',
  },

  // General controls
  start: { en: 'Start', ta: 'தொடங்கு' },
  playAgain: { en: 'Play again', ta: 'மீண்டும் விளையாடு' },
  back: { en: 'Back', ta: 'பின்செல்' },
  pause: { en: 'Pause', ta: 'இடைநிறுத்து' },
  resume: { en: 'Resume', ta: 'தொடர்' },
  quit: { en: 'Quit match', ta: 'போட்டியை விடு' },
  standBack: {
    en: 'Stand back so the camera can see your whole body',
    ta: 'கேமரா உங்கள் முழு உடலையும் பார்க்க பின்னால் நில்லுங்கள்',
  },
  raiseHand: { en: 'Raise a hand to start', ta: 'தொடங்க கையை உயர்த்துங்கள்' },
} as const satisfies Record<string, { en: string; ta: string }>;

export type StringKey = keyof typeof STRINGS;
export const STRING_KEYS = Object.keys(STRINGS) as readonly StringKey[];

/** One UI string. `{name}` placeholders are filled from `vars`. */
export function t(
  lang: Language,
  key: StringKey,
  vars: Readonly<Record<string, string | number>> = {},
): string {
  const entry = STRINGS[key];
  let text: string = entry[lang] || entry.en;
  for (const [name, value] of Object.entries(vars))
    text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

const GESTURE_KEYS: Readonly<Record<GestureKind, StringKey>> = {
  'punch-left': 'gesturePunchLeft',
  'punch-right': 'gesturePunchRight',
  guard: 'gestureGuard',
  'dodge-left': 'gestureDodgeLeft',
  'dodge-right': 'gestureDodgeRight',
  duck: 'gestureDuck',
  charge: 'gestureCharge',
  power: 'gesturePower',
};

const TUTORIAL_KEYS: Readonly<Record<GestureKind, StringKey>> = {
  'punch-left': 'tutorialPunchLeft',
  'punch-right': 'tutorialPunchRight',
  guard: 'tutorialGuard',
  'dodge-left': 'tutorialDodgeLeft',
  'dodge-right': 'tutorialDodgeRight',
  duck: 'tutorialDuck',
  charge: 'tutorialCharge',
  power: 'tutorialPower',
};

export const gestureName = (lang: Language, gesture: GestureKind): string =>
  t(lang, GESTURE_KEYS[gesture]);

export const tutorialLine = (lang: Language, gesture: GestureKind): string =>
  t(lang, TUTORIAL_KEYS[gesture]);

const DIFFICULTY_KEYS: Readonly<Record<Difficulty, StringKey>> = {
  kids: 'difficultyKids',
  beginner: 'difficultyBeginner',
  normal: 'difficultyNormal',
  hard: 'difficultyHard',
  master: 'difficultyMaster',
};

export const difficultyName = (lang: Language, difficulty: Difficulty): string =>
  t(lang, DIFFICULTY_KEYS[difficulty]);

const RANK_KEYS: Readonly<Record<RankId, StringKey>> = {
  rookie: 'rankRookie',
  fighter: 'rankFighter',
  warrior: 'rankWarrior',
  champion: 'rankChampion',
  master: 'rankMaster',
  legend: 'rankLegend',
};

export const rankName = (lang: Language, rank: RankId): string => t(lang, RANK_KEYS[rank]);

const COSTUME_KEYS: Readonly<Record<string, StringKey>> = {
  classic: 'costumeClassic',
  festival: 'costumeFestival',
  golden: 'costumeGolden',
  shadow: 'costumeShadow',
  celestial: 'costumeCelestial',
};

/** Display name for a costume id from career.ts; unknown ids show as-is. */
export const costumeName = (lang: Language, costumeId: string): string => {
  const key = COSTUME_KEYS[costumeId];
  return key ? t(lang, key) : costumeId;
};

/** The moments Moti commentates on. */
export type MotiKind =
  | 'intro'
  | 'roundStart'
  | 'playerHit'
  | 'rivalHit'
  | 'perfectDodge'
  | 'powerReady'
  | 'victory'
  | 'defeat'
  | 'encouragement';

export const MOTI_KINDS: readonly MotiKind[] = [
  'intro',
  'roundStart',
  'playerHit',
  'rivalHit',
  'perfectDodge',
  'powerReady',
  'victory',
  'defeat',
  'encouragement',
];

interface MotiVariant {
  readonly en: string;
  readonly ta: string;
  readonly mood: NonNullable<VoiceLine['mood']>;
}

/** At least three variants per moment, so Moti does not repeat itself. */
export const MOTI_LINES: Readonly<Record<MotiKind, readonly MotiVariant[]>> = {
  intro: [
    {
      en: 'Welcome to Motion Warriors! Show me your fighting spirit!',
      ta: 'மோஷன் வாரியர்ஸுக்கு வரவேற்கிறோம்! உங்கள் சண்டை உற்சாகத்தைக் காட்டுங்கள்!',
      mood: 'excited',
    },
    {
      en: 'A new warrior steps into the arena!',
      ta: 'ஒரு புதிய வீரர் அரங்கில் நுழைகிறார்!',
      mood: 'excited',
    },
    {
      en: 'Punch, block, duck — your body is the controller!',
      ta: 'குத்துங்கள், தடுங்கள், குனியுங்கள் — உங்கள் உடல்தான் கண்ட்ரோலர்!',
      mood: 'warm',
    },
    {
      en: 'The crowd is ready. Are you ready, warrior?',
      ta: 'கூட்டம் தயார். நீங்கள் தயாரா, வீரரே?',
      mood: 'curious',
    },
  ],
  roundStart: [
    { en: 'Round start! Fight!', ta: 'சுற்று தொடங்குகிறது! சண்டையிடுங்கள்!', mood: 'excited' },
    {
      en: 'Here we go! Hands up, warrior!',
      ta: 'தொடங்கலாம்! கைகளை உயர்த்துங்கள், வீரரே!',
      mood: 'excited',
    },
    {
      en: 'The bell rings — show them what you have got!',
      ta: 'மணி ஒலிக்கிறது — உங்கள் திறமையைக் காட்டுங்கள்!',
      mood: 'encouraging',
    },
  ],
  playerHit: [
    { en: 'Ouch! Shake it off, warrior!', ta: 'ஆ! அதை மறந்துவிடுங்கள், வீரரே!', mood: 'encouraging' },
    { en: 'That one landed! Guard up!', ta: 'அது பட்டுவிட்டது! காவலை உயர்த்துங்கள்!', mood: 'excited' },
    {
      en: 'Careful! Watch the rival, then strike back!',
      ta: 'கவனம்! எதிரியைப் பார்த்து, பதிலடி கொடுங்கள்!',
      mood: 'encouraging',
    },
  ],
  rivalHit: [
    { en: 'Yes! What a punch!', ta: 'ஆம்! என்ன ஒரு குத்து!', mood: 'excited' },
    { en: 'Bang! The rival felt that one!', ta: 'படார்! எதிரி அதை உணர்ந்தார்!', mood: 'excited' },
    { en: 'Beautiful strike, warrior!', ta: 'அழகான அடி, வீரரே!', mood: 'warm' },
    { en: 'Keep going! One more like that!', ta: 'தொடருங்கள்! அதுபோல இன்னொன்று!', mood: 'encouraging' },
  ],
  perfectDodge: [
    { en: 'Perfect dodge! Like the wind!', ta: 'சரியான தவிர்ப்பு! காற்றைப் போல!', mood: 'excited' },
    { en: 'Whoosh! The rival hit only air!', ta: 'விர்ர்! எதிரி காற்றைத்தான் அடித்தார்!', mood: 'funny' },
    { en: 'So fast! Now punch back!', ta: 'எவ்வளவு வேகம்! இப்போது பதில் குத்துங்கள்!', mood: 'excited' },
  ],
  powerReady: [
    {
      en: 'Your power is full! Push both hands forward!',
      ta: 'உங்கள் சக்தி நிறைந்தது! இரு கைகளையும் முன்னோக்கித் தள்ளுங்கள்!',
      mood: 'excited',
    },
    {
      en: 'Power ready! Unleash it, warrior!',
      ta: 'சக்தி தயார்! அதை வெளியிடுங்கள், வீரரே!',
      mood: 'excited',
    },
    {
      en: 'Feel that energy? Let it fly!',
      ta: 'அந்த ஆற்றலை உணர்கிறீர்களா? அதைப் பறக்கவிடுங்கள்!',
      mood: 'encouraging',
    },
  ],
  victory: [
    { en: 'You win! Champion of the arena!', ta: 'நீங்கள் வென்றீர்கள்! அரங்கின் சாம்பியன்!', mood: 'excited' },
    {
      en: 'Victory! The crowd goes wild!',
      ta: 'வெற்றி! கூட்டம் மகிழ்ச்சியில் குதிக்கிறது!',
      mood: 'excited',
    },
    { en: 'What a warrior! Well fought!', ta: 'என்ன ஒரு வீரர்! நன்றாகச் சண்டையிட்டீர்கள்!', mood: 'warm' },
  ],
  defeat: [
    {
      en: 'Good fight, warrior. Every champion learns from a loss.',
      ta: 'நல்ல சண்டை, வீரரே. ஒவ்வொரு சாம்பியனும் தோல்வியிலிருந்து கற்றுக்கொள்கிறார்.',
      mood: 'warm',
    },
    {
      en: 'So close! One more try?',
      ta: 'மிக அருகில்! இன்னொரு முறை முயற்சிக்கலாமா?',
      mood: 'encouraging',
    },
    {
      en: 'The rival wins this time. Your rematch awaits!',
      ta: 'இம்முறை எதிரி வென்றார். உங்கள் மறுபோட்டி காத்திருக்கிறது!',
      mood: 'encouraging',
    },
  ],
  encouragement: [
    { en: 'You can do it, warrior!', ta: 'உங்களால் முடியும், வீரரே!', mood: 'encouraging' },
    { en: 'Stay light on your feet!', ta: 'கால்களில் இலகுவாக இருங்கள்!', mood: 'encouraging' },
    { en: 'Breathe, watch, strike!', ta: 'மூச்சு விடுங்கள், பாருங்கள், அடியுங்கள்!', mood: 'calm' },
    { en: 'The crowd believes in you!', ta: 'கூட்டம் உங்களை நம்புகிறது!', mood: 'warm' },
  ],
};

/** How many variants a kind has; seed indexes wrap around this. */
export const motiVariantCount = (kind: MotiKind): number => MOTI_LINES[kind].length;

const variantAt = (kind: MotiKind, seedIndex: number): MotiVariant => {
  const variants = MOTI_LINES[kind];
  const n = variants.length;
  const index = ((Math.floor(seedIndex) % n) + n) % n;
  return variants[index]!;
};

/**
 * One commentary line, chosen deterministically: pass a counter or a seeded
 * random integer and Moti varies without ever using Math.random here.
 */
export function motiLine(lang: Language, kind: MotiKind, seedIndex: number): string {
  const variant = variantAt(kind, seedIndex);
  return variant[lang] || variant.en;
}

/** The kit voice-line key for a variant; also its recording file name. */
export function motiLineKey(kind: MotiKind, seedIndex: number): string {
  const n = MOTI_LINES[kind].length;
  const index = ((Math.floor(seedIndex) % n) + n) % n;
  return `mw_${kind}_${index}`;
}

/**
 * All commentary flattened for `createMoti({ lines: warriorVoiceLines })`.
 * `motiLineKey(kind, seed)` gives the key to `say(...)` for the same variant
 * `motiLine` would show.
 */
export const warriorVoiceLines: Readonly<Record<string, VoiceLine>> = Object.fromEntries(
  MOTI_KINDS.flatMap((kind) =>
    MOTI_LINES[kind].map((variant, index) => [
      `mw_${kind}_${index}`,
      { en: variant.en, ta: variant.ta, mood: variant.mood } satisfies VoiceLine,
    ]),
  ),
);
