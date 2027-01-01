/** What Skybound's screens say, in English and Tamil. The Tamil has not been read by a Tamil reader. */
export const words = {
  askName: { en: "What's your name?", ta: 'உங்க பேரு என்ன?' },
  sayName: { en: 'Say your name', ta: 'உங்க பேரைச் சொல்லுங்க' },
  hello: { en: 'Hi {name}!', ta: 'வணக்கம் {name}!' },
  missed: {
    en: "Didn't catch that. You're {name}",
    ta: 'சரியா கேக்கல. நீங்க {name}',
  },
  askPhoto: {
    en: 'A photo for the board? Raise a hand for yes.',
    ta: 'பலகைக்கு ஒரு போட்டோ? சரின்னா கையைத் தூக்குங்க.',
  },
  parent: {
    en: 'Children: only if your parent says yes. No hand, no photo.',
    ta: 'குழந்தைகள்: பெற்றோர் சரின்னு சொன்னா மட்டும். கை தூக்கலேன்னா போட்டோ இல்லை.',
  },
  photoNote: {
    en: "Your photo goes on tonight's board and stays on this device. It is deleted with the board, 12 hours after the last round.",
    ta: 'உங்க போட்டோ இன்றைய பலகையில் மட்டும், இந்தச் சாதனத்திலேயே இருக்கும். கடைசிச் சுற்றுக்கு 12 மணி நேரம் கழித்து அழிக்கப்படும்.',
  },
  smile: { en: 'Smile!', ta: 'சிரிங்க!' },
} as const;
export const fill = (text: string, name: string): string => text.replace('{name}', name);
