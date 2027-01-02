/** /solutions/: one list that compares the six places and leads to the right page. */
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';
import type { PageLink } from './solution';

export interface OverviewRow {
  /** Short, because it stands large. */
  readonly name: string;
  /** Who should open this page. One sentence. */
  readonly line: string;
  readonly alt: string;
  readonly space: string;
  readonly config: string;
}
interface OverviewText {
  readonly title: string;
  readonly lead: string;
  readonly heads: Readonly<Record<'space' | 'config', string>>;
  /** Under the list, for all six. */
  readonly note: string;
  /** Beside it, once there are concept pictures. */
  readonly pictures: string;
  readonly of: Readonly<Record<SolutionId, OverviewRow>>;
  readonly related: readonly PageLink[];
  readonly end: { readonly title: string; readonly lead: string };
}

export const overview: Local<OverviewText> = {
  en: {
    title: 'What kind of place is yours?',
    lead: 'The motion games are the same everywhere: {games} of them, played in front of a camera without a controller. The screen, the floor, the staff and the agreement are planned for the place.',
    heads: { space: 'Space and light', config: 'We propose' },
    note: 'One player at a time in every configuration. The configurations are proposals; projection and LED are confirmed after a site check.',
    pictures: 'The pictures are concept pictures, not real installations.',
    of: {
      schools: {
        name: 'Schools',
        line: 'For principals and teachers who want maths and language practice that students do on their feet.',
        alt: 'A classroom with a learning activity on a large screen',
        space: '3 by 3 metres in a classroom or hall, daylight from the front',
        config: 'Station, on a stand or a trolley',
      },
      'play-areas': {
        name: 'Play areas',
        line: 'For operators who need one more paid attraction and have a free corner for it.',
        alt: 'An indoor play area with a motion gaming station',
        space: '3 by 3 metres, and room outside it for those who wait',
        config: 'Station, fixed in place',
      },
      malls: {
        name: 'Malls',
        line: 'For managers who fill an atrium, be it for one weekend, one festival or several years.',
        alt: 'A mall atrium with a large interactive cricket attraction',
        space: 'From about 6 by 8 metres; a first weekend needs less',
        config: 'Mega with an LED wall, or a large TV to begin with',
      },
      events: {
        name: 'Events',
        line: 'For hosts and planners who need entertainment that arrives, runs and leaves with the occasion.',
        alt: 'An event hall with a projected interactive game and guests around it',
        space: '5 by 6 metres without daylight, or 3 by 3 with a TV',
        config: 'Arena with projection, or a portable TV set',
      },
      corporate: {
        name: 'Companies',
        line: 'For HR teams with a team day to plan, and for exhibitors with a booth to fill.',
        alt: 'An office lounge with colleagues around an interactive game',
        space: 'A canteen that can be darkened, or 3 by 3 metres of a booth',
        config: 'Arena, or a large TV in bright rooms',
      },
      home: {
        name: 'Homes',
        line: 'For families with a TV, an Android phone and a floor that can be cleared.',
        alt: 'A living room with a game on the television',
        space: '3 by 3 metres, with a lamp in front of the player',
        config: 'Your own Android TV and phone',
      },
    },
    related: [
      ['/experiences/', 'Compare the games', 'Movement, length, space and language'],
      ['/business/', 'Start a business with it', 'Six models for operators and partners'],
      ['/technology/', 'How the camera reads movement', 'And what is ready today'],
      ['/faq/', 'Questions and answers', 'Devices, price, privacy and commercial use'],
    ],
    end: {
      title: 'Is your space different?',
      lead: 'Describe the room and the people in a few lines. We recommend a configuration that suits it.',
    },
  },
  ta: {
    title: 'உங்கள் இடம் எப்படிப்பட்டது?',
    lead: 'கேமராவின் முன் கன்ட்ரோலர் இல்லாமல் விளையாடும் அதே {games} அசைவு விளையாட்டுகள்தான் எல்லா இடத்திற்கும். திரை, தளம், பணியாளர்கள், ஒப்பந்தம் ஆகியவை இடத்திற்கு ஏற்பத் திட்டமிடப்படுகின்றன.',
    heads: { space: 'பரப்பும் வெளிச்சமும்', config: 'எங்கள் முன்மொழிவு' },
    note: 'எல்லா அமைப்புகளிலும் ஒரு நேரத்தில் ஒருவர் விளையாடலாம். இவை முன்மொழிவுகள்; புரொஜெக்டர், LED அமைப்புகள் இடத்தைச் சரிபார்த்த பிறகு உறுதி செய்யப்படும்.',
    pictures: 'இவை மாதிரிக் காட்சிப் படங்கள்; உண்மையான நிறுவல்கள் அல்ல.',
    of: {
      schools: {
        name: 'பள்ளிகள்',
        line: 'மாணவர்கள் எழுந்து நின்று கணிதமும் மொழியும் பயில வேண்டும் என விரும்பும் முதல்வர்களுக்கும் ஆசிரியர்களுக்கும்.',
        alt: 'பெரிய திரையில் கற்றல் செயல்பாடு உள்ள வகுப்பறை',
        space: 'வகுப்பறையில் அல்லது அரங்கில் 3 x 3 மீட்டர்; முன்பக்கமிருந்து வெளிச்சம்',
        config: 'Station; தாங்கியில் அல்லது தள்ளுவண்டியில்',
      },
      'play-areas': {
        name: 'விளையாட்டு மையங்கள்',
        line: 'இன்னொரு கட்டணப் பொழுதுபோக்கைத் தேடும், அதற்கு ஒரு மூலை காலியாக உள்ள மைய உரிமையாளர்களுக்கு.',
        alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
        space: '3 x 3 மீட்டர்; அதற்கு வெளியே காத்திருப்பவர்களுக்கு இடம்',
        config: 'ஒரே இடத்தில் பொருத்திய Station',
      },
      malls: {
        name: 'வணிக வளாகங்கள்',
        line: 'ஒரு வார இறுதிக்கோ, ஒரு பண்டிகைக்கோ, பல ஆண்டுகளுக்கோ மைய அரங்கை நிரப்ப வேண்டிய மேலாளர்களுக்கு.',
        alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
        space: 'சுமார் 6 x 8 மீட்டர் முதல்; முதல் வார இறுதிக்குக் குறைவாகவே போதும்',
        config: 'LED சுவருடன் Mega; தொடக்கத்திற்கு ஒரு பெரிய டிவி',
      },
      events: {
        name: 'நிகழ்ச்சிகள்',
        line: 'நிகழ்ச்சியுடன் வந்து, நடந்து, அதனுடனேயே திரும்பும் பொழுதுபோக்கைத் தேடும் விழா அமைப்பாளர்களுக்கு.',
        alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
        space: 'பகல் வெளிச்சம் படாத 5 x 6 மீட்டர், அல்லது டிவியுடன் 3 x 3 மீட்டர்',
        config: 'புரொஜெக்டருடன் Arena, அல்லது எடுத்துச் செல்லும் டிவி தொகுப்பு',
      },
      corporate: {
        name: 'நிறுவனங்கள்',
        line: 'குழு நாளைத் திட்டமிடும் மனிதவளத் துறையினருக்கும், கண்காட்சியில் அரங்கு வைப்பவர்களுக்கும்.',
        alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
        space: 'இருளாக்கக்கூடிய உணவகம், அல்லது அரங்கில் 3 x 3 மீட்டர்',
        config: 'Arena; வெளிச்சமான அறைகளில் ஒரு பெரிய டிவி',
      },
      home: {
        name: 'வீடுகள்',
        line: 'டிவியும் Android ஃபோனும் காலி செய்யக்கூடிய ஒரு தரையும் உள்ள குடும்பங்களுக்கு.',
        alt: 'டிவியில் விளையாட்டு ஓடும் வரவேற்பறை',
        space: '3 x 3 மீட்டர்; விளையாடுபவரின் முன்னால் ஒரு விளக்கு',
        config: 'உங்கள் Android TV-யும் ஃபோனும்',
      },
    },
    related: [
      ['/experiences/', 'விளையாட்டுகளை ஒப்பிட', 'அசைவு, நேரம், இடம், மொழி'],
      ['/business/', 'இதைக் கொண்டு தொழில் தொடங்க', 'இயக்குபவர்களுக்கும் கூட்டாளர்களுக்கும் ஆறு மாதிரிகள்'],
      ['/technology/', 'கேமரா அசைவை அறியும் விதம்', 'இன்று தயாராக உள்ளவையும்'],
      ['/faq/', 'கேள்விகளும் பதில்களும்', 'சாதனங்கள், விலை, தனியுரிமை, வணிகப் பயன்பாடு'],
    ],
    end: {
      title: 'உங்கள் இடம் இந்தப் பட்டியலில் இல்லையா?',
      lead: 'இடத்தையும் மக்களையும் பற்றிச் சில வரிகள் எழுதுங்கள். அதற்குப் பொருத்தமான அமைப்பைப் பரிந்துரைக்கிறோம்.',
    },
  },
};
