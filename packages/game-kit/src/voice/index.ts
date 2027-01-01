/** Moti's shared voice (see docs/moti-voice.md). */
export {
  localeOf,
  readClips,
  saidText,
  shownText,
  spokenIn,
  type Clips,
  type Language,
  type Mood,
  type VoiceLine,
  type VoiceLines,
} from './lines';
export { Announcer, type Level, type Said, type SayOptions } from './announcer';
export { playClip, clipEnvelope } from './clip';
export { createVoiceBox, type VoiceBox, type VoiceBoxOptions, type VoiceStatus } from './voiceBox';
export { createMoti, sharedVoice, type Moti } from './moti';
export { mouthOpen, speakingNow } from './speaking';
export { voiceSettings } from './settings';
export { TALKS, type Talk } from './chatter';
export { hushAll } from './hush';
export { LineDeck } from './deck';
