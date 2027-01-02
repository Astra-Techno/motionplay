/** What Moti says and shows while he listens, in English and Tamil. Short: it is read from a sofa. */
import type { CommandId, Words } from '../commands';

const w = (en: string, ta: string): Words => ({ en, ta });

export const assistantWords = {
  listening: w('I am listening…', 'கேட்கிறேன்…'),
  thinking: w('One moment…', 'ஒரு நொடி…'),
  talk: w('Talk to Moti', 'மோதியிடம் பேசு'),
  close: w('Close', 'மூடு'),
  yes: w('Yes', 'ஆமாம்'),
  no: w('No', 'வேண்டாம்'),
  hint: w(
    'Say “Pause”, “Next game”, “Easy mode” or “Open cricket”.',
    '“நிறுத்து”, “அடுத்த விளையாட்டு”, “எளிது” அல்லது “கிரிக்கெட் விளையாடலாம்” என்று சொல்லுங்கள்.',
  ),
  sure: w('That ends this round. Shall I?', 'இந்தச் சுற்று முடிந்துவிடும். செய்யட்டுமா?'),
  which: w('Which one do you mean?', 'எதைச் சொல்கிறீர்கள்?'),
  silence: w("I didn't hear anything.", 'எதுவும் கேட்கவில்லை.'),
  unknown: w("I didn't catch that.", 'புரியவில்லை. மறுபடியும் சொல்லுங்கள்.'),
  stays: w('All right, we go on.', 'சரி, தொடரலாம்.'),
  notNow: w("That doesn't work right now.", 'இப்போது அதைச் செய்ய முடியாது.'),
  notHere: w("That option isn't available here.", 'அது இங்கே இல்லை.'),
  denied: w(
    'The microphone is not allowed. Allow it in the settings of this device or browser.',
    'மைக்ரோஃபோனுக்கு அனுமதி இல்லை. சாதனத்தின் அமைப்புகளில் அனுமதியுங்கள்.',
  ),
  language: w(
    'This device does not understand this language. Try the other one in the settings.',
    'இந்தச் சாதனத்துக்கு இந்த மொழி புரியாது. அமைப்புகளில் மற்ற மொழியை முயலுங்கள்.',
  ),
  offline: w(
    'Without the internet I cannot understand you on this device.',
    'இணையம் இல்லாமல் இந்தச் சாதனத்தில் என்னால் புரிந்துகொள்ள முடியாது.',
  ),
  failed: w('The microphone does not answer.', 'மைக்ரோஃபோன் பதிலளிக்கவில்லை.'),
  nobody: w(
    'This device cannot listen. A phone that is your camera can.',
    'இந்தச் சாதனத்தால் கேட்க முடியாது. கேமராவாக இருக்கும் போனால் முடியும்.',
  ),
  fromPhone: w('From the phone', 'போனிலிருந்து'),
} as const;

/** After a command. What is not here is answered by what happens on the screen. */
export const doneWords: Partial<Record<CommandId, Words>> = {
  OPEN_GAME: w('Here we go!', 'வாங்க, போகலாம்!'),
  START_GAME: w('Here we go!', 'வாங்க, ஆரம்பிக்கலாம்!'),
  PAUSE_GAME: w("Game paused. Tell me when you're ready.", 'நிறுத்திவிட்டேன். தயாரானதும் சொல்லுங்கள்.'),
  RESUME_GAME: w('On we go!', 'தொடரலாம்!'),
  RESTART_GAME: w('Another chance to beat your score!', 'உங்கள் மதிப்பெண்ணை முந்த இன்னொரு வாய்ப்பு!'),
  END_GAME: w('The round is over.', 'சுற்று முடிந்தது.'),
  NEXT_GAME: w('The next one!', 'அடுத்த விளையாட்டு!'),
  PREVIOUS_GAME: w('The one before!', 'முந்தைய விளையாட்டு!'),
  CHANGE_PLAYER: w('Who plays now? Step into the middle.', 'அடுத்து யார்? நடுவில் வந்து நில்லுங்கள்.'),
  INCREASE_VOLUME: w('Louder.', 'ஒலி கூடியது.'),
  DECREASE_VOLUME: w('Quieter.', 'ஒலி குறைந்தது.'),
  MUTE_AUDIO: w('The sound is off.', 'ஒலி அணைக்கப்பட்டது.'),
  UNMUTE_AUDIO: w('The sound is on.', 'ஒலி வந்துவிட்டது.'),
  OPEN_CAMERA_SETUP: w("Let's look at the camera.", 'கேமராவைப் பார்க்கலாம்.'),
  RECALIBRATE: w(
    'I measure you again. Stand in the middle.',
    'மறுபடியும் அளக்கிறேன். நடுவில் நில்லுங்கள்.',
  ),
  SHOW_HELP: assistantWords.hint,
  DISABLE_VOICE: w(
    'Voice control is off. The settings switch it on again.',
    'குரல் கட்டுப்பாடு நிறுத்தப்பட்டது. அமைப்புகளில் மீண்டும் தொடங்கலாம்.',
  ),
};

/** For a question with more than one answer, and for what was understood. */
export const commandNames: Record<CommandId, Words> = {
  OPEN_GAME: w('Open', 'திற'),
  START_GAME: w('Start', 'ஆரம்பி'),
  PAUSE_GAME: w('Pause', 'நிறுத்து'),
  RESUME_GAME: w('Go on', 'தொடரு'),
  RESTART_GAME: w('Play again', 'மறுபடியும்'),
  END_GAME: w('End the game', 'விளையாட்டை முடி'),
  GO_HOME: w('Home', 'முகப்பு'),
  GO_BACK: w('Back', 'பின்னால்'),
  NEXT_GAME: w('Next game', 'அடுத்த விளையாட்டு'),
  PREVIOUS_GAME: w('Previous game', 'முந்தைய விளையாட்டு'),
  SHOW_GAMES: w('All games', 'எல்லா விளையாட்டுகள்'),
  SHOW_SCORE: w('My score', 'என் மதிப்பெண்'),
  SHOW_HELP: w('Help', 'உதவி'),
  SHOW_INSTRUCTIONS: w('How to play', 'எப்படி விளையாடுவது'),
  CHANGE_PLAYER: w('Change player', 'ஆளை மாற்று'),
  INCREASE_DIFFICULTY: w('Harder', 'கடினமாக'),
  DECREASE_DIFFICULTY: w('Easier', 'எளிதாக'),
  SET_DIFFICULTY: w('How hard', 'எவ்வளவு கடினம்'),
  INCREASE_VOLUME: w('Louder', 'ஒலி கூட்டு'),
  DECREASE_VOLUME: w('Quieter', 'ஒலி குறை'),
  MUTE_AUDIO: w('Sound off', 'ஒலி வேண்டாம்'),
  UNMUTE_AUDIO: w('Sound on', 'ஒலி வேண்டும்'),
  OPEN_SETTINGS: w('Settings', 'அமைப்புகள்'),
  OPEN_CAMERA_SETUP: w('Camera', 'கேமரா'),
  RECALIBRATE: w('Measure again', 'மறுபடியும் அளவெடு'),
  OPEN_FEEDBACK: w('Feedback', 'கருத்து'),
  DISABLE_VOICE: w('Voice control off', 'குரல் கட்டுப்பாடு வேண்டாம்'),
};
