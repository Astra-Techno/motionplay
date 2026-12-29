/**
 * What Moti says in the studio. The key is also the name of its recording (`docs/moti-voice.md`).
 * Kind words about the picture, never about how well somebody can paint, and no promises.
 */
import type { VoiceLine } from '@mp/game-kit';

export const lines = {
  // Welcome and the beginning
  welcome1: {
    en: 'Hello! Come, let us paint something beautiful.',
    ta: 'வணக்கம்! வாங்க, அழகா ஒண்ணு வரையலாம்.',
  },
  welcome2: {
    en: 'I am Moti. Your hands are the brushes today!',
    ta: 'நான் மோத்தி. இன்னைக்கு உங்க கைதான் பிரஷ்!',
  },
  start1: {
    en: 'Just move your hands. The canvas is all yours.',
    ta: 'கையை அசைங்க போதும். கேன்வாஸ் முழுக்க உங்களுக்குத்தான்.',
  },
  start2: {
    en: 'I kept the whole canvas empty for you. I only looked at it twice!',
    ta: 'கேன்வாஸை உங்களுக்காகவே காலியா வெச்சிருக்கேன். ரெண்டே தடவைதான் எட்டிப் பார்த்தேன்!',
    mood: 'funny',
  },
  start3: {
    en: 'Take your time. Every line is welcome here.',
    ta: 'மெதுவா பண்ணுங்க. இங்க எல்லா கோடும் அழகுதான்.',
    mood: 'calm',
  },
  startLiving: {
    en: 'Whatever you paint here comes alive. Try it!',
    ta: 'இங்க நீங்க வரையறது எல்லாம் உயிரோட வரும். பாருங்க!',
    mood: 'excited',
  },
  startGalaxy: {
    en: 'A whole empty sky. Let us fill it with stars!',
    ta: 'வானம் முழுக்க காலியா இருக்கு. நட்சத்திரங்களால நிரப்பலாமா!',
    mood: 'excited',
  },
  startKolam: {
    en: 'Draw one line, and a whole kolam will bloom.',
    ta: 'ஒரே ஒரு கோடு போடுங்க, முழு கோலமே மலரும்.',
  },
  startParty: {
    en: "It is a celebration! Let's colour the air.",
    ta: 'இன்னைக்கு கொண்டாட்டம்! காத்துக்கே கலர் அடிக்கலாம் வாங்க.',
    mood: 'excited',
  },

  // The first stroke, and both hands
  first1: {
    en: 'Look at that! You are creating magic.',
    ta: 'அட, பாருங்க! நீங்க மேஜிக் பண்றீங்க.',
    mood: 'excited',
  },
  first2: {
    en: 'Light is coming out of your hand!',
    ta: 'உங்க கையில இருந்து ஒளி வருதே!',
    mood: 'excited',
  },
  first3: {
    en: 'I waved at the canvas all morning. It only listens to you!',
    ta: 'காலையில இருந்து நானும் கை ஆட்டுறேன். உங்க பேச்சைத்தான் கேக்குது!',
    mood: 'funny',
  },
  both1: {
    en: 'Two hands together. How lovely that looks!',
    ta: 'ரெண்டு கையும் சேர்ந்து என்ன அழகா இருக்கு!',
  },
  both2: {
    en: 'Both hands at once! I would need four paws for that.',
    ta: 'ஒரே நேரத்துல ரெண்டு கையா! எனக்கு அதுக்கு நாலு கால் வேணும்.',
    mood: 'funny',
  },
  tryBoth1: {
    en: 'Try using both hands.',
    ta: 'இரண்டு கையையும் பயன்படுத்திப் பாருங்க!',
    mood: 'encouraging',
  },
  tryBoth2: {
    en: 'Your other hand can paint too. It has its own light.',
    ta: 'இன்னொரு கையும் வரையும். அதுக்கும் தனி ஒளி இருக்கு.',
    mood: 'encouraging',
  },

  // While painting
  praise1: { en: 'That looks beautiful.', ta: 'ரொம்ப அழகா இருக்கு.' },
  praise2: {
    en: 'Oh! How beautiful this is!',
    ta: 'அடடா! என்ன அழகா இருக்கு!',
    mood: 'excited',
  },
  praise3: {
    en: 'So wonderfully colourful!',
    ta: 'செம்ம கலர்ஃபுல்லா இருக்கு!',
    mood: 'excited',
  },
  praise4: { en: 'You are quite the artist!', ta: 'நீங்க ஒரு பெரிய ஆர்ட்டிஸ்ட் போல!' },
  praise5: {
    en: 'I could look at this for hours.',
    ta: 'இதை மணிக்கணக்கா பார்த்துட்டே இருக்கலாம்.',
  },
  praise6: {
    en: 'If this were on my wall, I would never leave home!',
    ta: 'இது மட்டும் என் வீட்டு சுவத்துல இருந்தா, நான் வெளியவே வர மாட்டேன்!',
    mood: 'funny',
  },
  praise7: {
    en: 'Even the rainbow is taking notes!',
    ta: 'வானவில்லே வந்து நோட்ஸ் எடுக்குது பாருங்க!',
    mood: 'funny',
  },
  praise8: {
    en: 'I blinked, and it became even prettier. I will not blink again!',
    ta: 'கண்ண மூடித் திறக்கறதுக்குள்ள இன்னும் அழகாயிடுச்சு. இனி நான் கண்ணையே மூட மாட்டேன்!',
    mood: 'funny',
  },
  praise9: { en: 'Soft and lovely, just like that.', ta: 'அப்படித்தான், மெதுவா, அழகா.', mood: 'calm' },
  praise10: {
    en: 'Every movement leaves something beautiful.',
    ta: 'ஒவ்வொரு அசைவும் ஒரு அழகை விட்டுட்டுப் போகுது.',
    mood: 'calm',
  },
  living1: {
    en: 'See, your garden is waking up.',
    ta: 'பாருங்க, உங்க தோட்டம் கண் விழிக்குது.',
  },
  living2: {
    en: 'The butterflies asked me who painted all this!',
    ta: 'இதெல்லாம் யார் வரைஞ்சதுன்னு பட்டாம்பூச்சி என்கிட்ட கேக்குது!',
    mood: 'funny',
  },
  galaxy1: {
    en: 'Your universe is coming alive.',
    ta: 'உங்க பிரபஞ்சம் உயிர் பெறுது.',
    mood: 'excited',
  },
  galaxy2: {
    en: 'Please keep one small planet for me!',
    ta: 'எனக்கும் ஒரு குட்டி கிரகம் ஒதுக்கி வைங்க!',
    mood: 'funny',
  },
  kolam1: {
    en: 'One movement, and a whole kolam blooms!',
    ta: 'ஒரே அசைவு, ஒரு கோலமே பூத்துடுச்சு!',
  },
  kolam2: {
    en: 'A kolam like this needs a very big doorstep!',
    ta: 'இந்தக் கோலத்துக்கு வாசல் ரொம்ப பெருசா வேணும் போல!',
    mood: 'funny',
  },
  party1: {
    en: 'Now it really feels like a celebration!',
    ta: 'இப்பதான் கொண்டாட்டம் களை கட்டுது!',
    mood: 'excited',
  },
  colour1: { en: "Let's add a little colour.", ta: 'இன்னும் கொஞ்சம் கலர் சேர்க்கலாமா?' },
  colour2: {
    en: 'There are more brushes waiting for you. Open the menu and try one.',
    ta: 'இன்னும் நிறைய பிரஷ் காத்துட்டு இருக்கு. மெனுவைத் திறந்து ஒண்ணு எடுங்க.',
    mood: 'encouraging',
  },
  circle1: { en: 'A lovely circle!', ta: 'அருமையான வட்டம்!' },
  circle2: {
    en: 'So round! The moon wants to see it.',
    ta: 'எவ்ளோ வட்டமா இருக்கு! நிலாவே வந்து பாக்கணுமாம்.',
    mood: 'funny',
  },

  // Quiet moments
  idle1: {
    en: 'Whenever you like, just raise a hand and paint.',
    ta: 'எப்ப தோணுதோ, கையைத் தூக்கி வரைய ஆரம்பிங்க.',
    mood: 'calm',
  },
  idle2: {
    en: 'The canvas is waiting. So am I, with popcorn!',
    ta: 'கேன்வாஸ் காத்துட்டு இருக்கு. நானும்தான், பாப்கார்னோட!',
    mood: 'funny',
  },
  lost1: {
    en: 'I cannot see you. Come back in front of the camera, your picture is safe.',
    ta: 'நீங்க எனக்குத் தெரியலையே. கேமரா முன்னாடி வாங்க, உங்க ஓவியம் பத்திரமா இருக்கு.',
    mood: 'calm',
  },
  lost2: {
    en: 'Where did you go? I am guarding your picture!',
    ta: 'எங்க போயிட்டீங்க? நான் உங்க ஓவியத்துக்குக் காவல் இருக்கேன்!',
    mood: 'funny',
  },
  erase1: {
    en: 'Making a little space for something new.',
    ta: 'புதுசா வரைய கொஞ்சம் இடம் பண்ணலாம்.',
    mood: 'calm',
  },
  erase2: {
    en: 'Careful, please do not rub me out!',
    ta: 'பார்த்து, என்னையும் சேர்த்து அழிச்சிடாதீங்க!',
    mood: 'funny',
  },

  // The end
  finish1: { en: 'What a wonderful masterpiece!', ta: 'அற்புதமான படைப்பு!', mood: 'excited' },
  finish2: {
    en: 'You made this, with nothing but your hands.',
    ta: 'இதை நீங்களே உருவாக்கியிருக்கீங்க, வெறும் கையால!',
  },
  finish3: {
    en: 'Quick, somebody bring a golden frame. A big one!',
    ta: 'யாராவது சீக்கிரம் ஒரு தங்க ஃபிரேம் கொண்டு வாங்க. பெருசா!',
    mood: 'funny',
  },
  finish4: {
    en: 'Take a moment and look at what you made.',
    ta: 'ஒரு நிமிஷம் நின்னு, நீங்க உருவாக்கினதைப் பாருங்க.',
    mood: 'calm',
  },
  save1: { en: 'Your picture is saved.', ta: 'உங்க ஓவியத்தை சேமிச்சாச்சு.' },
  save2: {
    en: 'Saved! Now show it to everybody. I already told the neighbours.',
    ta: 'சேமிச்சாச்சு! எல்லாருக்கும் காட்டுங்க. பக்கத்து வீட்டுல நான் ஏற்கனவே சொல்லிட்டேன்.',
    mood: 'funny',
  },
} as const satisfies Record<string, VoiceLine>;
export type LineKey = keyof typeof lines;
