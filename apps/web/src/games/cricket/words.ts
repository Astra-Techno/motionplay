/** Newer words on the screens, in English and Tamil. The Tamil has not been read by a Tamil reader. */
export const words = {
  game: { en: 'Game', ta: 'ஆட்டம்' },
  six: { en: 'Six balls', ta: 'ஆறு பந்து' },
  practice: { en: 'Practice', ta: 'பயிற்சி' },
  chase: { en: 'Chase', ta: 'ரன் துரத்தல்' },
  cup: { en: 'Cup', ta: 'கோப்பை' },
  help: { en: 'Help', ta: 'உதவி' },
  on: { en: 'On', ta: 'உண்டு' },
  off: { en: 'Off', ta: 'இல்லை' },
  follows: { en: 'Follows you', ta: 'உங்கள் வேகம்' },
  stop: { en: 'Stop practice', ta: 'பயிற்சியை நிறுத்து' },
  noScore: { en: 'Practice: nothing counts', ta: 'பயிற்சி: எதுவும் கணக்கில் இல்லை' },
  balls: { en: '{n} balls', ta: '{n} பந்து' },
  need: { en: '{n} more to win', ta: 'வெல்ல இன்னும் {n}' },
  match: { en: 'Match {n} of {all}: {team} made {runs}', ta: 'ஆட்டம் {n}/{all}: {team} {runs} ரன்' },
  won: { en: 'You won the chase!', ta: 'துரத்தி ஜெயிச்சுட்டீங்க!' },
  lost: { en: '{n} short. So close!', ta: '{n} குறைவு. கொஞ்சத்துல போச்சு!' },
  through: { en: 'You are through to match {n}!', ta: 'ஆட்டம் {n}-க்குப் போயாச்சு!' },
  cupWon: { en: 'You won the cup!', ta: 'கோப்பை உங்களுக்கே!' },
  cupOut: { en: 'Out in match {n}. Try the cup again!', ta: 'ஆட்டம் {n}-ல் வெளியே. மீண்டும் முயலுங்க!' },
  nextMatch: { en: 'Next match', ta: 'அடுத்த ஆட்டம்' },
} as const;
export const fill = (text: string, values: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (all, key: string) => String(values[key] ?? all));
