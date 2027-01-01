/** What a boxer reads, in English and Tamil. The Tamil has not been read by a Tamil reader. */
import { inWords } from '@mp/game-kit';

const table = {
  round: { en: 'ROUND {n}', ta: 'சுற்று {n}' },
  waitGlow: { en: 'Wait for the glow', ta: 'ஒளி வரும் வரை பொறுங்கள்' },
  missedYou: { en: 'MISSED YOU!', ta: 'தப்பிச்சீங்க!' },
  nowPunch: { en: 'Now punch', ta: 'இப்ப குத்துங்க' },
  ouch: { en: 'OUCH!', ta: 'அய்யோ!' },
  nextDuck: { en: 'Duck under that one', ta: 'அதுக்குக் குனியுங்க' },
  nextDodge: { en: 'Step aside for that one', ta: 'அதுக்கு விலகுங்க' },
  nextJump: { en: 'Jump over that one', ta: 'அதுக்குக் குதியுங்க' },
  hit1: { en: 'CLEAN HIT!', ta: 'நல்ல அடி!' },
  hit2: { en: 'GOOD HIT!', ta: 'சரியான அடி!' },
  hit3: { en: 'BANG!', ta: 'டமால்!' },
  hit4: { en: 'GREAT!', ta: 'அருமை!' },
  power: { en: 'POWER PUNCH!', ta: 'சக்திக் குத்து!' },
  inRow: { en: '+{points}, {n} in a row', ta: '+{points}, தொடர்ந்து {n}' },
  blocked: { en: 'BLOCKED', ta: 'தடுத்துட்டான்' },
  waitMiss: { en: 'Wait until it misses', ta: 'அது தவறும் வரை பொறுங்க' },
  knockout: { en: 'KNOCKOUT!', ta: 'நாக் அவுட்!' },
  switchesOff: { en: '{name} switches off', ta: '{name} நின்னுடுச்சு' },
  noEnergy: { en: 'NO ENERGY', ta: 'சக்தி தீர்ந்தது' },
  nextTime: { en: 'You will get it next time', ta: 'அடுத்த முறை ஜெயிப்பீங்க' },
  duck: { en: 'DUCK', ta: 'குனி' },
  duckHow: { en: 'under the hook', ta: 'கைக்குக் கீழே' },
  dodge: { en: 'STEP ASIDE', ta: 'விலகு' },
  dodgeHow: { en: 'left or right', ta: 'இடது அல்லது வலது' },
  jump: { en: 'JUMP', ta: 'குதி' },
  jumpHow: { en: 'over the sweep', ta: 'காலுக்கு மேலே' },
  holdStill: { en: 'Hold still', ta: 'அசையாம நில்லுங்க' },
  stepBack: { en: 'Step back so I see your hips', ta: 'இடுப்பு தெரிய பின்னால போங்க' },
  closer: { en: 'Come a little closer', ta: 'கொஞ்சம் பக்கம் வாங்க' },
  stepIn: { en: 'Step into the picture', ta: 'படத்துக்குள்ள வாங்க' },
  raise: { en: 'Hold one hand up high to start', ta: 'தொடங்க ஒரு கையை உயர்த்துங்க' },
  lead: {
    en: 'A glove glows: get out of its way. Then punch!',
    ta: 'கை ஒளிரும்: விலகுங்க. அப்புறம் குத்துங்க!',
  },
  choose: { en: 'Choose a robot', ta: 'ரோபோவைத் தேர்ந்தெடுங்கள்' },
  beaten: { en: 'Beaten', ta: 'ஜெயிச்சாச்சு' },
  fresh: { en: 'New', ta: 'புதுசு' },
  best: { en: 'Best:', ta: 'சிறந்தது:' },
  onlyBoxer: {
    en: 'Only the boxer in the picture, please.',
    ta: 'விளையாடுறவர் மட்டும் படத்துல இருக்கட்டும்.',
  },
  keys: {
    en: 'Arrow keys duck, dodge and jump. F punches, K kicks.',
    ta: 'அம்பு விசைகள்: குனி, விலகு, குதி. F குத்து, K உதை.',
  },
  fight: { en: 'Fight {name}', ta: '{name} உடன் மோது' },
  safe: {
    en: 'Two metres free around you. Punch the air only.',
    ta: 'சுற்றி இரண்டு மீட்டர் இடம் வேண்டும். காற்றில் மட்டும் குத்துங்க.',
  },
  gentle: {
    en: 'It fights the way you chose: {what}.',
    ta: 'நீங்கள் சொன்னபடி மோதும்: {what}.',
  },
  noJump: { en: 'no jumps', ta: 'குதிக்க வேண்டாம்' },
  noSquat: { en: 'no ducking', ta: 'குனிய வேண்டாம்' },
  calmer: { en: 'calmer', ta: 'மெதுவாக' },
  you: { en: 'YOU', ta: 'நீங்கள்' },
  roundOf: { en: 'Round {n} of {all}', ta: 'சுற்று {n} / {all}' },
  powerReady: { en: 'Power punch ready!', ta: 'சக்திக் குத்து தயார்!' },
  powerMeter: { en: 'Power punch', ta: 'சக்திக் குத்து' },
  roundDone: { en: 'Round {n} done', ta: 'சுற்று {n} முடிந்தது' },
  ahead: {
    en: 'You are ahead. Breathe, and shake your arms out.',
    ta: 'நீங்கதான் முன்னால. மூச்சு விடுங்க, கையை உதறுங்க.',
  },
  behind: {
    en: '{name} is ahead. Wait until it misses, then punch.',
    ta: '{name} முன்னால இருக்கு. அது தவறினதும் குத்துங்க.',
  },
  nextIn: { en: 'Next round in {n}', ta: 'அடுத்த சுற்று {n}' },
  paused: { en: 'Paused', ta: 'நிறுத்தப்பட்டது' },
  getReady: { en: 'Get ready', ta: 'தயாராகுங்க' },
  goesOn: { en: 'It goes on by itself.', ta: 'தானாகத் தொடரும்.' },
  youWin: { en: 'YOU WIN!', ta: 'ஜெயிச்சுட்டீங்க!' },
  itWins: { en: '{name} WINS', ta: '{name} ஜெயிச்சது' },
  wonOut: { en: 'Knockout! {name} switched off.', ta: 'நாக் அவுட்! {name} நின்னுடுச்சு.' },
  wonBell: { en: 'More energy left at the bell.', ta: 'முடிவில் உங்களுக்குச் சக்தி அதிகம்.' },
  lost: {
    en: 'So close. Move first when the glove glows, then punch.',
    ta: 'கொஞ்சத்துல போச்சு. கை ஒளிரும்போது முதல்ல நகருங்க, அப்புறம் குத்துங்க.',
  },
  newBest: { en: 'New best!', ta: 'புது சாதனை!' },
  points: { en: 'points', ta: 'புள்ளிகள்' },
  clean: { en: 'clean hits', ta: 'நல்ல அடிகள்' },
  away: { en: 'got away', ta: 'தப்பியது' },
  bestRun: { en: 'best run', ta: 'தொடர் அடி' },
  again: { en: 'Again', ta: 'மீண்டும்' },
  other: { en: 'Other robot', ta: 'வேறு ரோபோ' },
  orHand: {
    en: 'Or hold one hand up high to fight {name} again.',
    ta: '{name} உடன் மீண்டும் மோத ஒரு கையை உயர்த்துங்க.',
  },
  tinkerLine: {
    en: 'Slow and friendly. Learn the moves here.',
    ta: 'மெதுவானது, நட்பானது. இங்க கத்துக்கோங்க.',
  },
  voltLine: {
    en: 'Quick hooks, sometimes two in a row.',
    ta: 'வேகமான அடி, சில சமயம் தொடர்ந்து இரண்டு.',
  },
  anvilLine: {
    en: 'Heavy hands. Let it swing, then hit.',
    ta: 'கனமான கை. வீசட்டும், அப்புறம் அடிங்க.',
  },
  crownLine: {
    en: 'The champion. It also sweeps low: jump!',
    ta: 'சாம்பியன். காலையும் வீசும்: குதியுங்க!',
  },
} as const;
export type RingWord = keyof typeof table;
export const ringWords: Readonly<Record<RingWord, { readonly en: string; readonly ta: string }>> =
  table;

/** Reactive when read in a template: follows the language of the device. */
export const w = (key: RingWord, params: Readonly<Record<string, string | number>> = {}): string =>
  inWords(table[key]).replace(/\{(\w+)\}/g, (all, name: string) => String(params[name] ?? all));
