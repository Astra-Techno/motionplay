/**
 * What Moti says around the games, in every one of them: short, kind, a little funny, and never
 * about how well somebody can do it or how they look. Nothing of it has been recorded. A recording is
 * used as soon as it lies in `assets/voice/companion/<en|ta>/<key>.mp3`; until then the device's own
 * voice says it where it has one, and the words are shown. The Tamil has not been checked by a Tamil
 * reader yet.
 */
import { readClips, type VoiceLines } from '../voice/lines';

export const companionLines = {
  // The menu, once after the start.
  welcome1: {
    en: 'Hello! I am Moti. I have warmed up the screen for you.',
    ta: 'வணக்கம்! நான் மோதி. உங்களுக்காகத் திரையைச் சூடாக்கி வைத்திருக்கிறேன்.',
    mood: 'warm',
  },
  welcome2: {
    en: 'There you are! The games asked about you already.',
    ta: 'வந்துவிட்டீர்களா! விளையாட்டுகள் ஏற்கனவே உங்களைக் கேட்டன.',
    mood: 'funny',
  },
  welcome3: {
    en: 'Welcome! Pick any game. I am happy with every one of them.',
    ta: 'வாருங்கள்! எந்த விளையாட்டையும் தேர்ந்தெடுங்கள். எனக்கு எல்லாமே பிடிக்கும்.',
    mood: 'warm',
  },
  // Back in the menu after a game.
  back1: {
    en: 'That was fun! Another one, or a cup of water first?',
    ta: 'செம ஜாலி! இன்னொன்றா, இல்லை முதலில் கொஞ்சம் தண்ணீரா?',
    mood: 'funny',
  },
  back2: {
    en: 'Good to see you back. What shall we play now?',
    ta: 'மீண்டும் வந்தது மகிழ்ச்சி. இப்போது என்ன விளையாடலாம்?',
    mood: 'warm',
  },
  back3: {
    en: 'I am still smiling about that one.',
    ta: 'அந்த ஆட்டத்தை நினைத்து இன்னும் சிரித்துக்கொண்டிருக்கிறேன்.',
    mood: 'funny',
  },
  // A game that this player opens for the first time.
  first1: {
    en: 'A new game! Nobody knows it at the start. Just try.',
    ta: 'புதிய விளையாட்டு! தொடக்கத்தில் யாருக்கும் தெரியாது. முயன்று பாருங்கள்.',
    mood: 'encouraging',
  },
  first2: {
    en: 'First time here? Lovely. Mistakes are free today.',
    ta: 'இங்கே முதல் முறையா? அருமை. இன்று தவறுகள் இலவசம்.',
    mood: 'funny',
  },
  // In the middle of a round, when it has been quiet for a long time.
  cheer1: {
    en: 'You are doing fine. I am right here.',
    ta: 'நன்றாகப் போகிறது. நான் இங்கேயே இருக்கிறேன்.',
    mood: 'encouraging',
  },
  cheer2: {
    en: 'Keep breathing, keep smiling!',
    ta: 'மூச்சு விடுங்கள், சிரித்துக்கொண்டே இருங்கள்!',
    mood: 'encouraging',
  },
  cheer3: {
    en: 'I would clap, but I am holding my tea.',
    ta: 'கை தட்டியிருப்பேன், ஆனால் கையில் டீ இருக்கிறது.',
    mood: 'funny',
  },
  cheer4: {
    en: 'Nice and easy. There is no hurry.',
    ta: 'நிதானமாக ஆடுங்கள். அவசரமே இல்லை.',
    mood: 'calm',
  },
  cheer5: {
    en: 'Look at you go!',
    ta: 'அடடா, கலக்குங்கள்!',
    mood: 'excited',
  },
  // A round is over, and the game itself says nothing.
  done1: {
    en: 'Well played! That was a good one.',
    ta: 'நன்றாக விளையாடினீர்கள்! அருமையான ஆட்டம்.',
    mood: 'warm',
  },
  done2: {
    en: 'Done! My tail is still wagging.',
    ta: 'முடிந்தது! என் வால் இன்னும் ஆடிக்கொண்டே இருக்கிறது.',
    mood: 'funny',
  },
  done3: {
    en: 'I enjoyed every second of that.',
    ta: 'ஒவ்வொரு நொடியையும் ரசித்தேன்.',
    mood: 'warm',
  },
  done4: {
    en: 'Lovely. Shake your arms, and smile for me.',
    ta: 'அருமை. கைகளை உதறிவிட்டு, எனக்காக ஒரு புன்னகை.',
    mood: 'calm',
  },
  // It did not work out. Never about the player, always about the next time.
  almost1: {
    en: 'So close! The next one is ours.',
    ta: 'கொஞ்சம்தான் தவறியது! அடுத்தது நமக்குத்தான்.',
    mood: 'encouraging',
  },
  almost2: {
    en: 'That one was tricky. Now we know its trick.',
    ta: 'அது கொஞ்சம் தந்திரமானது. இப்போது அதன் தந்திரம் நமக்குத் தெரியும்.',
    mood: 'encouraging',
  },
  almost3: {
    en: 'I once fell over my own feet. You are doing far better.',
    ta: 'நான் ஒருமுறை என் காலிலேயே தடுக்கி விழுந்தேன். நீங்கள் எவ்வளவோ மேல்.',
    mood: 'funny',
  },
  almost4: {
    en: 'No harm done. Again, or something calmer?',
    ta: 'ஒன்றும் ஆகவில்லை. மீண்டும் ஆடலாமா, இல்லை அமைதியான ஒன்றா?',
    mood: 'calm',
  },
  practised1: {
    en: 'Good practice! Now you know how it feels.',
    ta: 'நல்ல பயிற்சி! எப்படி இருக்கும் என்று இப்போது தெரிந்துவிட்டது.',
    mood: 'encouraging',
  },
  practised2: {
    en: 'Practice is the secret. Do not tell anybody.',
    ta: 'பயிற்சிதான் ரகசியம். யாரிடமும் சொல்லாதீர்கள்.',
    mood: 'funny',
  },
  // Something was reached.
  best1: {
    en: 'A new best of your own! I saw it all.',
    ta: 'உங்கள் சொந்தச் சாதனை! நான் எல்லாவற்றையும் பார்த்தேன்.',
    mood: 'excited',
  },
  best2: {
    en: 'Better than ever before! I need new numbers.',
    ta: 'இதுவரை இல்லாத அளவு சிறப்பு! எனக்குப் புதிய எண்கள் வேண்டும்.',
    mood: 'funny',
  },
  reached1: {
    en: 'You reached something new. It is yours now.',
    ta: 'புதிய ஒன்றை அடைந்துவிட்டீர்கள். இனி அது உங்களுடையது.',
    mood: 'excited',
  },
  reached2: {
    en: 'A new star for you! I polished it myself.',
    ta: 'உங்களுக்கு ஒரு புதிய நட்சத்திரம்! நானே துடைத்துப் பளபளப்பாக்கினேன்.',
    mood: 'funny',
  },
  challenge1: {
    en: "That was one of today's challenges. Done, just like that!",
    ta: 'அது இன்றைய சவால்களில் ஒன்று. அவ்வளவு எளிதாக முடித்துவிட்டீர்கள்!',
    mood: 'excited',
  },
  challenge2: {
    en: 'Challenge done! I put a tick on my list.',
    ta: 'சவால் முடிந்தது! என் பட்டியலில் ஒரு சரி போட்டுவிட்டேன்.',
    mood: 'funny',
  },
  // The camera or the player is gone for a moment.
  lost1: {
    en: 'Where did you go? I cannot see you. Come back to your spot.',
    ta: 'எங்கே போனீர்கள்? உங்களைக் காணவில்லை. உங்கள் இடத்துக்கு வாருங்கள்.',
    mood: 'calm',
  },
  lost2: {
    en: 'Hide and seek? You win! Step into the picture again.',
    ta: 'கண்ணாமூச்சியா? நீங்கள்தான் ஜெயித்தீர்கள்! மீண்டும் படத்துக்குள் வாருங்கள்.',
    mood: 'funny',
  },
  lost3: {
    en: 'The game waits for you. No hurry.',
    ta: 'ஆட்டம் உங்களுக்காகக் காத்திருக்கிறது. அவசரம் இல்லை.',
    mood: 'calm',
  },
  found1: {
    en: 'There you are! On we go.',
    ta: 'இதோ வந்துவிட்டீர்கள்! தொடரலாம்.',
    mood: 'warm',
  },
  found2: {
    en: 'I see you again. I had not even finished my biscuit.',
    ta: 'மீண்டும் தெரிகிறீர்கள். நான் பிஸ்கட்டைக்கூட முடிக்கவில்லை.',
    mood: 'funny',
  },
  camera1: {
    en: 'The camera blinked. I am waking it up.',
    ta: 'கேமரா கண் மூடிவிட்டது. எழுப்பிக்கொண்டிருக்கிறேன்.',
    mood: 'calm',
  },
  camera2: {
    en: 'The camera is away for a moment. Your round is safe.',
    ta: 'கேமரா சற்று நேரம் இல்லை. உங்கள் ஆட்டம் பத்திரமாக இருக்கிறது.',
    mood: 'calm',
  },
  cameraBack1: {
    en: 'The camera is back. Thank you for waiting!',
    ta: 'கேமரா திரும்ப வந்துவிட்டது. காத்திருந்ததற்கு நன்றி!',
    mood: 'warm',
  },
  // After a good while.
  rest1: {
    en: 'We have played a good while. A little water, and the arms hang loose.',
    ta: 'நிறைய நேரம் விளையாடிவிட்டோம். கொஞ்சம் தண்ணீர் குடித்து, கைகளைத் தளர்த்துங்கள்.',
    mood: 'calm',
  },
  rest2: {
    en: 'My feet say: sit down for a minute. What do yours say?',
    ta: 'ஒரு நிமிடம் உட்காரச் சொல்கின்றன என் கால்கள். உங்கள் கால்கள் என்ன சொல்கின்றன?',
    mood: 'funny',
  },
  // An evening with guests, outside the studio mode (which has its own lines).
  birthday: {
    en: 'Happy birthday! Today everybody claps for you!',
    ta: 'பிறந்தநாள் வாழ்த்துகள்! இன்று எல்லோரும் உங்களுக்காகக் கைதட்டுகிறார்கள்!',
    mood: 'excited',
  },
  goodbye1: {
    en: 'Thank you for playing! Come again soon.',
    ta: 'விளையாடியதற்கு நன்றி! மீண்டும் வாருங்கள்.',
    mood: 'warm',
  },
  goodbye2: {
    en: 'Goodbye! I will keep your spot warm.',
    ta: 'சென்று வாருங்கள்! உங்கள் இடத்தைப் பத்திரமாக வைத்திருப்பேன்.',
    mood: 'funny',
  },
} as const satisfies VoiceLines;
export type CompanionLine = keyof typeof companionLines;

export const companionClips = readClips(
  import.meta.glob<string>('../../assets/voice/companion/*/*.{mp3,ogg,m4a,wav}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  companionLines,
);
