/** The guides by name, for menus, the overview and the crumbs, and the words of their frame. */
import type { GuideId, GuideTopic } from '../../guides';
import type { Local } from '../../i18n';

interface Named {
  /** Short: it stands in the line above the foot of the page. */
  readonly name: string;
  readonly line: string;
}
interface Words {
  readonly title: string;
  readonly lead: string;
  readonly topics: Readonly<Record<GuideTopic, string>>;
  readonly names: Readonly<Record<GuideId, Named>>;
  readonly contents: string;
  readonly inShort: string;
  readonly by: string;
  readonly reviewed: string;
  readonly questions: string;
  readonly next: string;
  readonly sources: string;
  readonly read: string;
  /** Said to a screen reader at a small number in the text. */
  readonly source: string;
  readonly how: string;
  readonly end: { readonly title: string; readonly lead: string };
}
export const guideWords: Local<Words> = {
  en: {
    title: 'Guides to motion gaming',
    lead: 'How it works, what you need, how to set it up and where its limits are. From the makers of {brand}, with a source for everything that is not our own.',
    topics: {
      begin: 'Before you begin',
      play: 'Set up and play',
      families: 'Children and learning',
      venues: 'Events and business',
      choose: 'Compare',
    },
    names: {
      'what-is-motion-gaming': {
        name: 'What motion gaming is',
        line: 'The three kinds, how a camera turns movement into play, and when a controller is better.',
      },
      'how-to-play-motion-games-on-tv': {
        name: 'Motion games on your TV',
        line: 'Console, camera box, phone app or Android TV: which way suits the TV you have.',
      },
      'motion-gaming-hardware-requirements': {
        name: 'What you need',
        line: 'TV, phone, free floor, light and Wi-Fi: the smallest set-up that works.',
      },
      'android-tv-motion-gaming-setup': {
        name: 'Set up on Android TV',
        line: 'Every step from the download to the first round.',
      },
      'use-your-phone-as-a-gaming-camera': {
        name: 'Your phone as the camera',
        line: 'Where it stands, how it finds the TV and what its signs mean.',
      },
      'camera-tracking-troubleshooting': {
        name: 'When tracking goes wrong',
        line: 'A missed jump, a late answer, the wrong person: causes and remedies.',
      },
      'active-indoor-games-for-kids': {
        name: 'Active indoor games for kids',
        line: 'For hot and rainy days, most of them without any device.',
      },
      'movement-based-learning': {
        name: 'Movement-based learning',
        line: 'Activities for numbers, words and shapes, with and without a screen.',
      },
      'motion-gaming-privacy-and-safety': {
        name: 'Camera games and children',
        line: 'What to ask about any camera game before children play it.',
      },
      'motion-gaming-for-events': {
        name: 'Motion games at an event',
        line: 'Queue, turns in an hour, space, power, sound and staff.',
      },
      'start-a-motion-gaming-business': {
        name: 'Start a motion gaming business',
        line: 'Model, place, costs, permits and a trial before you buy.',
      },
      'kinect-and-nex-playground-alternatives': {
        name: 'Kinect and Nex Playground alternatives',
        line: 'What each one needs, costs and allows, from the makers’ own pages.',
      },
    },
    contents: 'In this guide',
    inShort: 'In short',
    by: 'The {brand} team',
    reviewed: 'Checked on',
    questions: 'More questions',
    next: 'Read on',
    sources: 'Sources',
    read: 'read on',
    source: 'Source',
    how: 'What we say about {brand} we have checked in the app itself. What others make or found out comes from the pages named here. Something wrong or out of date? Please tell us.',
    end: {
      title: 'Try it with your own body',
      lead: 'All {games} games are free to play today, on an Android TV with your phone as the camera.',
    },
  },
  ta: {
    title: 'அசைவு விளையாட்டு வழிகாட்டிகள்',
    lead: 'எப்படி இயங்குகிறது, என்ன தேவை, எப்படி அமைப்பது, எதைச் செய்ய முடியாது என்பவை இங்கே. {brand} உருவாக்குபவர்களிடமிருந்து; எங்களுடையது அல்லாத ஒவ்வொரு தகவலுக்கும் அதன் மூலம் தரப்பட்டுள்ளது.',
    topics: {
      begin: 'தொடங்கும் முன்',
      play: 'அமைத்து விளையாட',
      families: 'குழந்தைகளும் கற்றலும்',
      venues: 'நிகழ்ச்சிகளும் தொழிலும்',
      choose: 'ஒப்பீடு',
    },
    names: {
      'what-is-motion-gaming': {
        name: 'அசைவு விளையாட்டு என்றால் என்ன',
        line: 'அதன் மூன்று வகைகள், கேமரா அசைவை விளையாட்டாக மாற்றும் விதம், கன்ட்ரோலர் எப்போது சிறந்தது.',
      },
      'how-to-play-motion-games-on-tv': {
        name: 'உங்கள் டிவியில் அசைவு விளையாட்டுகள்',
        line: 'கன்சோல், கேமராப் பெட்டி, ஃபோன் செயலி, Android TV: உங்கள் டிவிக்கு எது பொருந்தும்.',
      },
      'motion-gaming-hardware-requirements': {
        name: 'என்னென்ன தேவை',
        line: 'டிவி, ஃபோன், காலியான தரை, வெளிச்சம், Wi-Fi: குறைந்தபட்ச அமைப்பு.',
      },
      'android-tv-motion-gaming-setup': {
        name: 'Android TV-யில் அமைத்தல்',
        line: 'பதிவிறக்கம் முதல் முதல் சுற்று வரை ஒவ்வொரு படியும்.',
      },
      'use-your-phone-as-a-gaming-camera': {
        name: 'கேமராவாக உங்கள் ஃபோன்',
        line: 'அதை எங்கே வைப்பது, டிவியுடன் எப்படி இணைப்பது, அதன் அறிவிப்புகளின் பொருள்.',
      },
      'camera-tracking-troubleshooting': {
        name: 'அசைவு சரியாகத் தெரியாதபோது',
        line: 'கவனிக்கப்படாத குதிப்பு, தாமதம், தவறான நபர்: காரணங்களும் தீர்வுகளும்.',
      },
      'active-indoor-games-for-kids': {
        name: 'குழந்தைகளுக்கான வீட்டு விளையாட்டுகள்',
        line: 'வெயில், மழை நாட்களுக்கு; பெரும்பாலானவற்றுக்கு எந்தச் சாதனமும் தேவையில்லை.',
      },
      'movement-based-learning': {
        name: 'அசைவு வழிக் கற்றல்',
        line: 'எண்கள், சொற்கள், வடிவங்களுக்கான செயல்பாடுகள்; திரையுடனும் திரை இல்லாமலும்.',
      },
      'motion-gaming-privacy-and-safety': {
        name: 'கேமரா விளையாட்டுகளும் குழந்தைகளும்',
        line: 'குழந்தைகள் விளையாடும் முன் எந்தக் கேமரா விளையாட்டிடமும் கேட்க வேண்டியவை.',
      },
      'motion-gaming-for-events': {
        name: 'நிகழ்ச்சியில் அசைவு விளையாட்டுகள்',
        line: 'வரிசை, ஒரு மணி நேரத்தில் எத்தனை பேர், இடம், மின்சாரம், ஒலி, பணியாளர்கள்.',
      },
      'start-a-motion-gaming-business': {
        name: 'அசைவு விளையாட்டுத் தொழில் தொடங்க',
        line: 'தொழில் மாதிரி, இடம், செலவுகள், அனுமதிகள், வாங்கும் முன் ஒரு சோதனை.',
      },
      'kinect-and-nex-playground-alternatives': {
        name: 'Kinect, Nex Playground மாற்றுகள்',
        line: 'ஒவ்வொன்றுக்கும் என்ன தேவை, என்ன விலை, என்ன அனுமதி; தயாரிப்பாளர்களின் பக்கங்களிலிருந்தே.',
      },
    },
    contents: 'இந்த வழிகாட்டியில்',
    inShort: 'சுருக்கமாக',
    by: '{brand} குழு',
    reviewed: 'சரிபார்த்த நாள்',
    questions: 'மேலும் சில கேள்விகள்',
    next: 'தொடர்ந்து படிக்க',
    sources: 'தகவல் மூலங்கள்',
    read: 'படித்த நாள்',
    source: 'தகவல் மூலம்',
    how: '{brand} பற்றிச் சொல்பவற்றைச் செயலியிலேயே சரிபார்த்திருக்கிறோம். மற்றவர்களின் தயாரிப்புகள், ஆய்வுகள் பற்றிய தகவல்கள் இங்கே குறிப்பிட்ட பக்கங்களிலிருந்து வந்தவை. ஏதேனும் தவறாகவோ பழையதாகவோ இருந்தால் எங்களுக்குத் தெரிவியுங்கள்.',
    end: {
      title: 'நீங்களே அசைந்து விளையாடிப் பாருங்கள்',
      lead: 'எல்லா {games} விளையாட்டுகளையும் இன்று இலவசமாக விளையாடலாம்; Android TV-யில், உங்கள் ஃபோனே கேமரா.',
    },
  },
};
