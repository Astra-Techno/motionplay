/** /solutions/: the way to the right industry page, and all six side by side. */
import type { Local } from '../i18n';
import type { SolutionId } from '../nav';

export interface OverviewRow {
  /** Short, because it stands large. */
  readonly name: string;
  /** Who should open this page. One sentence. */
  readonly line: string;
  readonly alt: string;
  readonly plays: string;
  readonly space: string;
  readonly config: string;
  readonly together: string;
  readonly first: string;
}
interface OverviewText {
  readonly title: string;
  readonly lead: string;
  /** Under the pictures, once there are concept pictures. */
  readonly pictures: string;
  readonly table: {
    readonly title: string;
    readonly lead: string;
    readonly heads: Readonly<
      Record<'place' | 'plays' | 'space' | 'config' | 'together' | 'first', string>
    >;
    readonly note: string;
  };
  readonly of: Readonly<Record<SolutionId, OverviewRow>>;
  readonly end: { readonly title: string; readonly lead: string };
}

export const overview: Local<OverviewText> = {
  en: {
    title: 'What kind of place is yours?',
    lead: 'The software is the same everywhere. The screen, the floor, the staff and the agreement are planned for the place.',
    pictures: 'The pictures are concept pictures, not real installations.',
    table: {
      title: 'All six, side by side',
      lead: 'Your place may fit two rows. Then go by the space and the light you have, and by whether the installation stays or travels.',
      heads: {
        place: 'Place',
        plays: 'Who plays',
        space: 'Space and light',
        config: 'Proposed configuration',
        together: 'Working together',
        first: 'First step',
      },
      note: 'One player at a time in every configuration. Configurations and commercial models are proposals. We have tried a TV with a phone as the camera; projection and LED are checked for each site before anything is promised.',
    },
    of: {
      schools: {
        name: 'Schools',
        line: 'For principals and teachers who want maths and language practice that students do on their feet.',
        alt: 'A classroom with a learning activity on a large screen',
        plays: 'Students in turn, while the class calls out its ideas',
        space: '3 by 3 metres in a classroom or hall, daylight from the front',
        config: 'Station, on a stand or a trolley',
        together: 'Activity day, institutional licence or complete installation',
        first: 'A school demonstration',
      },
      'play-areas': {
        name: 'Play areas',
        line: 'For operators who need one more paid attraction and have a free corner for it.',
        alt: 'An indoor play area with a motion gaming station',
        plays: 'Paying guests of most ages, round by round',
        space: '3 by 3 metres, and a waiting line beside it',
        config: 'Station, fixed in place',
        together: 'Commercial licence or complete station, after a trial',
        first: 'A trial weekend',
      },
      malls: {
        name: 'Malls',
        line: 'For managers who fill an atrium, be it for one weekend, one festival or several years.',
        alt: 'A mall atrium with a large interactive cricket attraction',
        plays: 'Visitors passing by, in front of an audience',
        space: 'From about 6 by 8 metres; a first weekend needs less',
        config: 'Mega with an LED wall, or a large TV to begin with',
        together: 'Tournament, season, sponsor or permanent attraction',
        first: 'A proposal from your floor plan',
      },
      events: {
        name: 'Events',
        line: 'For hosts and planners who need entertainment that arrives, runs and leaves with the occasion.',
        alt: 'An event hall with a projected interactive game and guests around it',
        plays: 'Guests of all generations, between the programme points',
        space: '5 by 6 metres without daylight, or 3 by 3 with a TV',
        config: 'Arena with projection, or a portable TV set',
        together: 'Day hire with an operator, or cooperation with planners',
        first: 'Your date and a photo of the hall',
      },
      corporate: {
        name: 'Companies',
        line: 'For HR teams with a team day to plan, and for exhibitors with a booth to fill.',
        alt: 'An office lounge with colleagues around an interactive game',
        plays: 'Colleagues in teams, or visitors to a booth',
        space: 'A canteen that can be darkened, or 3 by 3 metres of a booth',
        config: 'Arena, or a large TV in bright rooms',
        together: 'Single event, competition series, booth or recreation room',
        first: 'A timetable for your group',
      },
      home: {
        name: 'Homes',
        line: 'For families with a TV, an Android phone and a floor that can be cleared.',
        alt: 'A living room with a game on the television',
        plays: 'The family, taking turns',
        space: '3 by 3 metres, with a lamp in front of the player',
        config: 'Your own Android TV and phone',
        together: 'App preview now; a set or a day’s hire on request',
        first: 'Download the preview',
      },
    },
    end: {
      title: 'Not in the list, or in two rows of it?',
      lead: 'Describe the room and the people in a few lines. We answer with a configuration, and say so if it is not a good fit.',
    },
  },
  ta: {
    title: 'உங்கள் இடம் எப்படிப்பட்டது?',
    lead: 'மென்பொருள் எல்லா இடத்திற்கும் ஒன்றே. திரை, தளம், பணியாளர்கள், ஒப்பந்தம் ஆகியவை இடத்திற்கு ஏற்பத் திட்டமிடப்படுகின்றன.',
    pictures: 'இவை கருத்துப் படங்கள்; உண்மையான நிறுவல்கள் அல்ல.',
    table: {
      title: 'ஆறும் ஒரே பார்வையில்',
      lead: 'உங்கள் இடம் இரண்டு வரிசைகளுக்குப் பொருந்தலாம். அப்போது இருக்கும் பரப்பையும் வெளிச்சத்தையும், அமைப்பு நிரந்தரமா எடுத்துச் செல்வதா என்பதையும் பாருங்கள்.',
      heads: {
        place: 'இடம்',
        plays: 'விளையாடுபவர்',
        space: 'பரப்பும் வெளிச்சமும்',
        config: 'முன்மொழியும் அமைப்பு',
        together: 'ஒத்துழைப்பு முறை',
        first: 'முதல் படி',
      },
      note: 'எல்லா அமைப்புகளிலும் ஒரு நேரத்தில் ஒருவர் விளையாடலாம். அமைப்புகளும் வணிக மாதிரிகளும் முன்மொழிவுகள். ஃபோனைக் கேமராவாகக் கொண்ட டிவியை நாங்கள் பயன்படுத்திப் பார்த்துள்ளோம்; புரொஜெக்டரும் LED சுவரும் ஒவ்வோர் இடத்திலும் சரிபார்த்த பிறகே உறுதி செய்யப்படும்.',
    },
    of: {
      schools: {
        name: 'பள்ளிகள்',
        line: 'மாணவர்கள் எழுந்து நின்று கணிதமும் மொழியும் பயில வேண்டும் என விரும்பும் முதல்வர்களுக்கும் ஆசிரியர்களுக்கும்.',
        alt: 'பெரிய திரையில் கற்றல் செயல்பாடு உள்ள வகுப்பறை',
        plays: 'மாணவர்கள் முறைப்படி; வகுப்பு யோசனை சொல்லும்',
        space: 'வகுப்பறையில் அல்லது அரங்கில் 3 x 3 மீட்டர்; முன்பக்கமிருந்து வெளிச்சம்',
        config: 'Station; தாங்கியில் அல்லது தள்ளுவண்டியில்',
        together: 'செயல்பாட்டு நாள், நிறுவன உரிமம் அல்லது முழுமையான நிறுவல்',
        first: 'பள்ளியில் ஒரு டெமோ',
      },
      'play-areas': {
        name: 'விளையாட்டு மையங்கள்',
        line: 'இன்னொரு கட்டண ஈர்ப்பைத் தேடும், அதற்கு ஒரு மூலை காலியாக உள்ள மைய உரிமையாளர்களுக்கு.',
        alt: 'அசைவு விளையாட்டு நிலையம் உள்ள உள்ளரங்க விளையாட்டு மையம்',
        plays: 'பல வயது வாடிக்கையாளர்கள், சுற்றுக்குக் கட்டணம் செலுத்தி',
        space: '3 x 3 மீட்டர்; பக்கத்தில் காத்திருப்பவர்களுக்கு இடம்',
        config: 'ஒரே இடத்தில் பொருத்திய Station',
        together: 'சோதனைக்குப் பிறகு வணிக உரிமம் அல்லது முழுமையான நிலையம்',
        first: 'ஒரு சோதனை வார இறுதி',
      },
      malls: {
        name: 'வணிக வளாகங்கள்',
        line: 'ஒரு வார இறுதிக்கோ, ஒரு பண்டிகைக்கோ, பல ஆண்டுகளுக்கோ மைய அரங்கை நிரப்ப வேண்டிய மேலாளர்களுக்கு.',
        alt: 'பெரிய ஊடாடும் கிரிக்கெட் திரை உள்ள வணிக வளாகம்',
        plays: 'கடந்து செல்பவர்கள், பார்வையாளர்களின் முன்னிலையில்',
        space: 'சுமார் 6 x 8 மீட்டர் முதல்; முதல் வார இறுதிக்குக் குறைவாகவே போதும்',
        config: 'LED சுவருடன் Mega; தொடக்கத்திற்கு ஒரு பெரிய டிவி',
        together: 'போட்டி, பருவகாலம், விளம்பரதாரர் அல்லது நிரந்தர ஈர்ப்பு',
        first: 'உங்கள் தள வரைபடத்திற்கு ஒரு முன்மொழிவு',
      },
      events: {
        name: 'நிகழ்ச்சிகள்',
        line: 'நிகழ்ச்சியுடன் வந்து, நடந்து, அதனுடனேயே திரும்பும் பொழுதுபோக்கைத் தேடும் விழா அமைப்பாளர்களுக்கு.',
        alt: 'திரையில் ஊடாடும் விளையாட்டும் சுற்றிலும் விருந்தினர்களும் உள்ள மண்டபம்',
        plays: 'எல்லாத் தலைமுறை விருந்தினர்களும், நிகழ்ச்சிகளுக்கு இடையில்',
        space: 'பகல் வெளிச்சம் படாத 5 x 6 மீட்டர், அல்லது டிவியுடன் 3 x 3 மீட்டர்',
        config: 'புரொஜெக்டருடன் Arena, அல்லது எடுத்துச் செல்லும் டிவி தொகுப்பு',
        together: 'இயக்குநருடன் நாள் வாடகை, அல்லது ஒருங்கிணைப்பாளர் கூட்டணி',
        first: 'உங்கள் தேதியும் மண்டபத்தின் ஒரு படமும்',
      },
      corporate: {
        name: 'நிறுவனங்கள்',
        line: 'குழு நாளைத் திட்டமிடும் மனிதவளத் துறையினருக்கும், கண்காட்சியில் அரங்கு வைப்பவர்களுக்கும்.',
        alt: 'ஊடாடும் விளையாட்டைச் சுற்றி நிற்கும் அலுவலக ஊழியர்கள்',
        plays: 'அணிகளாக ஊழியர்கள், அல்லது அரங்கிற்கு வருபவர்கள்',
        space: 'இருளாக்கக்கூடிய உணவகம், அல்லது அரங்கில் 3 x 3 மீட்டர்',
        config: 'Arena; வெளிச்சமான அறைகளில் ஒரு பெரிய டிவி',
        together: 'ஒரு நிகழ்வு, தொடர் போட்டி, கண்காட்சி அரங்கு அல்லது ஓய்வறை',
        first: 'உங்கள் குழுவிற்கு ஒரு கால அட்டவணை',
      },
      home: {
        name: 'வீடுகள்',
        line: 'டிவியும் Android ஃபோனும் காலி செய்யக்கூடிய ஒரு தரையும் உள்ள குடும்பங்களுக்கு.',
        alt: 'டிவியில் விளையாட்டு ஓடும் வரவேற்பறை',
        plays: 'குடும்பத்தினர், முறை மாற்றி',
        space: '3 x 3 மீட்டர்; விளையாடுபவரின் முன்னால் ஒரு விளக்கு',
        config: 'உங்கள் Android TV-யும் ஃபோனும்',
        together: 'இப்போது செயலி முன்னோட்டம்; கேட்டால் தொகுப்பு அல்லது நாள் வாடகை',
        first: 'முன்னோட்டத்தைப் பதிவிறக்க',
      },
    },
    end: {
      title: 'பட்டியலில் இல்லையா, அல்லது இரண்டிற்கும் பொருந்துகிறதா?',
      lead: 'இடத்தையும் மக்களையும் பற்றிச் சில வரிகள் எழுதுங்கள். ஓர் அமைப்பைப் பரிந்துரைக்கிறோம்; பொருந்தாது என்றால் அதையும் சொல்கிறோம்.',
    },
  },
};
