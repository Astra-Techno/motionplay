/**
 * The seven things the camera ever asks for, and the warm-up, in English and Tamil: shown large, and
 * said by Moti. The Tamil has not been checked by a Tamil reader yet.
 */
import type { CalibrationAdvice, WarmUpStep } from '@mp/motion-core';
import type { VoiceLine, VoiceLines } from '../voice/lines';

export const adviceWords = {
  back: { en: 'Move a little backward', ta: 'கொஞ்சம் பின்னால் செல்லுங்கள்' },
  closer: { en: 'Move closer', ta: 'அருகே வாருங்கள்' },
  centre: { en: 'Stand in the centre', ta: 'நடுவில் நில்லுங்கள்' },
  hands: { en: 'Raise your hands comfortably', ta: 'கைகளை வசதியாக உயர்த்துங்கள்' },
  light: { en: 'More light is needed', ta: 'இன்னும் வெளிச்சம் தேவை' },
  connection: { en: 'Camera connection is weak', ta: 'கேமரா இணைப்பு பலவீனமாக உள்ளது' },
  ready: { en: 'Ready to play!', ta: 'விளையாடத் தயார்!' },
} as const satisfies Record<CalibrationAdvice, VoiceLine>;

/** A seated player is asked to sit, not to stand or walk. */
export const seatedWords: Partial<Record<CalibrationAdvice, { en: string; ta: string }>> = {
  centre: { en: 'Sit in the centre', ta: 'நடுவில் அமருங்கள்' },
};

export const warmUpWords = {
  sides: { en: 'Lean to both sides', ta: 'இரு பக்கமும் சாயுங்கள்' },
  hands: { en: 'Raise both hands', ta: 'இரு கைகளையும் உயர்த்துங்கள்' },
  squat: { en: 'Bend your knees', ta: 'முழங்கால்களை மடக்குங்கள்' },
} as const satisfies Record<WarmUpStep, VoiceLine>;

export const warmUpButton = {
  start: { en: 'Fit the moves to me · 6 seconds', ta: 'எனக்கேற்ப அமை · 6 நொடிகள்' },
  stop: { en: 'Stop the warm-up', ta: 'பயிற்சியை நிறுத்து' },
} as const;

export const markWords = {
  body: { en: 'Body', ta: 'உடல்' },
  place: { en: 'Place', ta: 'இடம்' },
  light: { en: 'Light', ta: 'வெளிச்சம்' },
  camera: { en: 'Camera', ta: 'கேமரா' },
} as const;

export type GuideLine = CalibrationAdvice | `warm_${WarmUpStep}`;
/** Said as shown. No recordings yet: the device's own voice says them, where it has one. */
export const guideLines: VoiceLines<GuideLine> = {
  ...adviceWords,
  warm_sides: warmUpWords.sides,
  warm_hands: warmUpWords.hands,
  warm_squat: warmUpWords.squat,
};
