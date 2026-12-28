import type { Local } from '../i18n';

export const contact: Local<{
  title: string;
  lead: string;
  /** What happens after sending. */
  next: readonly string[];
  hello: string;
}> = {
  en: {
    title: 'Talk to us about your space',
    lead: 'A demonstration, a partnership or a question. A few lines are enough to begin.',
    next: [
      'Your enquiry is saved and you receive a reference number at once.',
      'We read it ourselves and answer in the way you choose.',
      'Together we settle the place, the configuration and a date for a demonstration.',
    ],
    hello: 'Hello, I would like to know more about {brand}.',
  },
  ta: {
    title: 'உங்கள் இடத்தைப் பற்றிப் பேசலாம்',
    lead: 'ஒரு டெமோ, ஒரு கூட்டாண்மை அல்லது ஒரு கேள்வி. தொடங்கச் சில வரிகள் போதும்.',
    next: [
      'உங்கள் கேள்வி சேமிக்கப்படும்; குறிப்பு எண் உடனே கிடைக்கும்.',
      'நாங்களே அதைப் படித்து, நீங்கள் தேர்ந்தெடுத்த வழியில் பதில் தருவோம்.',
      'இடம், அமைப்பு, டெமோவிற்கான நாள் ஆகியவற்றைச் சேர்ந்து முடிவு செய்வோம்.',
    ],
    hello: 'வணக்கம், {brand} பற்றி மேலும் அறிய விரும்புகிறேன்.',
  },
};
