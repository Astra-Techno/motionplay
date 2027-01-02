/**
 * The overview of all games. What is seen stands beside each film (content/experiences.ts), how it runs only in the
 * table, exhibition mode in detail on the technology page. `{games}` is the number of games (catalogue.ts).
 */
import type { GroupId } from '../catalogue';
import type { ExperienceId } from '../experiences';
import type { Lang, Local } from '../i18n';
import type { DemoId } from '../nav';

interface PageText {
  readonly hero: { readonly title: string; readonly lead: string };
  readonly groups: Readonly<Record<GroupId, string>>;
  readonly more: string;
  /** Beside the name of the studio, which is no game of its own. */
  readonly mode: string;
  /** Cricket stands first, for the places that live from people who stop and watch. */
  readonly cricket: string;
  readonly table: {
    readonly title: string;
    readonly lead: string;
    readonly game: string;
    /** Round, movement, suits. The reason to choose it stands as a sentence beside its film. */
    readonly heads: readonly [string, string, string];
    /** From the catalogue. */
    readonly players: string;
    readonly one: string;
    readonly turns: string;
    readonly screen: string;
    readonly names: Readonly<Record<Lang, string>>;
    readonly seated: string;
    readonly yes: string;
    readonly no: string;
    readonly rows: Readonly<Record<ExperienceId, readonly [string, string, string, string]>>;
    readonly note: string;
  };
  readonly show: { readonly title: string; readonly text: string; readonly go: string };
  readonly demos: {
    readonly title: string;
    readonly lead: string;
    readonly needs: Readonly<Record<DemoId, string>>;
  };
  readonly end: { readonly title: string; readonly lead: string };
}

export const experiencesPage: Local<PageText> = {
  en: {
    hero: {
      title: '{Games} games that you play by moving',
      lead: 'Sport, adventure, learning, dance and art on one screen, without a controller. One person plays, the others watch. All of them are in one Android app and free to play today.',
    },
    groups: {
      sports: 'Sports',
      adventure: 'Adventure and action',
      learning: 'Learning',
      entertainment: 'Dance',
      art: 'Art',
    },
    more: 'See the game',
    mode: 'A mode of Dance Twin',
    cricket:
      'The bowler runs up, the batter swings with both hands, and the crowd in the stadium answers every four and six. It is watched as much as it is played.',
    table: {
      title: 'Side by side',
      lead: 'In every game one person plays at a time. Dance Twin Studio is a mode of Dance Twin and therefore not counted.',
      game: 'Game',
      heads: ['One round', 'Movement', 'Suited to'],
      players: 'Players',
      one: 'One',
      turns: 'One, with turns by name',
      screen: 'Language on the screen',
      names: { en: 'English', ta: 'Tamil' },
      seated: 'Also seated',
      yes: 'Yes',
      no: 'No',
      rows: {
        skybound: [
          '60 seconds in party mode',
          'Step aside, jump, squat',
          'Play areas, malls, events',
          'Understood from a distance, and every party turn lasts the same',
        ],
        'wall-volley': [
          'Two minutes, three lives',
          'Step, reach, pass, squat, smash',
          'Play areas, schools, offices',
          'The speed adjusts to each player',
        ],
        cricket: [
          'Six balls, about a minute',
          'One swing with both hands',
          'Malls, events, offices',
          'Short turns, so many people get one',
        ],
        'brain-jump': [
          'Five questions, no clock',
          'Walk and raise a hand, or seated',
          'Schools, play areas, home',
          'Learning content for three age groups',
        ],
        'dance-twin': [
          'About 40 seconds',
          'Free dance',
          'Events, malls, home',
          'It answers people who only walk past',
        ],
        'ring-rivals': [
          'Three times 45 seconds',
          'Duck, step aside, jump, punch',
          'Home, play areas, offices',
          'A glowing glove shows a newcomer what to do',
        ],
        'motion-warriors': [
          'Best of three, 60 seconds each',
          'Punch, guard, dodge, duck, push',
          'Home, events, play areas',
          'Five levels, and a training in which nothing is at stake',
        ],
        'paint-your-world': [
          'No limit, or 1, 3 or 5 minutes at events',
          'Move one raised hand or both',
          'Home, schools, events',
          'Nobody has to win anything',
        ],
        'dance-studio': [
          'No limit; clips of 15 to 60 seconds',
          'Free dance',
          'Events, home',
          'Nothing is recorded unless the dancer asks for it',
        ],
      },
      note: 'With a television each needs about 3 x 3 m of free floor; cricket with a light bat needs two metres clear on every side. Projection and LED need more and are planned for each site. The voice speaks Tamil or English as far as the device has one; Ring Rivals has no voice.',
    },
    show: {
      title: 'Several games in one day, changed by themselves',
      text: 'Exhibition mode shows the games you choose in turn and demonstrates them while nobody plays. Dance Twin Studio stays outside this mode, so that visitors are not filmed.',
      go: 'How exhibition mode works',
    },
    demos: {
      title: 'Live demonstrations',
      lead: 'They run in your browser, on a computer or a phone. Your camera picture stays on your device.',
      needs: {
        dance: 'With your camera',
        gestures: 'With your camera or arrow keys',
        challenge: 'With your camera or by tapping',
        class: 'With your camera or by tapping',
        room: 'With a photo of yours',
        planner: 'No camera',
        'party-page': 'No camera',
      },
    },
    end: {
      title: 'Play them before you choose',
      lead: 'Tell us about your place and the people who come there.',
    },
  },
  ta: {
    hero: {
      title: 'உடல் அசைவால் விளையாடும் {games} விளையாட்டுகள்',
      lead: 'ஸ்போர்ட்ஸ், சாகசம், கற்றல், நடனம், கலை: எல்லாம் ஒரே திரையில், கன்ட்ரோலர் இல்லாமல். ஒருவர் விளையாட, மற்றவர்கள் பார்க்கலாம். அனைத்தும் ஒரே Android செயலியில் உள்ளன; இன்று இலவசம்.',
    },
    groups: {
      sports: 'ஸ்போர்ட்ஸ்',
      adventure: 'சாகசமும் சண்டையும்',
      learning: 'கற்றல்',
      entertainment: 'நடனம்',
      art: 'கலை',
    },
    more: 'விளையாட்டைப் பார்க்க',
    mode: 'Dance Twin-இன் ஒரு முறை',
    cricket:
      'பந்து வீச்சாளர் ஓடி வருகிறார், ஆடுபவர் இரு கைகளையும் வீசுகிறார், ஒவ்வொரு நான்குக்கும் ஆறுக்கும் அரங்கின் கூட்டம் ஆரவாரிக்கிறது. விளையாடுபவர்களைப் போலவே பார்ப்பவர்களுக்கும் இது ஒரு நிகழ்ச்சி.',
    table: {
      title: 'ஒப்பிட்டுப் பார்க்க',
      lead: 'எல்லா விளையாட்டுகளையும் ஒரு நேரத்தில் ஒருவரே விளையாடுவார். Dance Twin Studio, Dance Twin-இன் ஒரு முறை என்பதால் தனியாக எண்ணப்படவில்லை.',
      game: 'விளையாட்டு',
      heads: ['ஒரு சுற்று', 'அசைவு', 'பொருத்தமான இடங்கள்'],
      players: 'விளையாடுபவர்',
      one: 'ஒருவர்',
      turns: 'ஒருவர்; பெயர் வரிசையில் முறை மாற்றி',
      screen: 'திரையின் மொழி',
      names: { en: 'ஆங்கிலம்', ta: 'தமிழ்' },
      seated: 'அமர்ந்தபடியும்',
      yes: 'முடியும்',
      no: 'இல்லை',
      rows: {
        skybound: [
          'பார்ட்டி முறையில் 60 விநாடிகள்',
          'நகர்தல், குதித்தல், குனிதல்',
          'விளையாட்டு மையங்கள், வணிக வளாகங்கள், நிகழ்ச்சிகள்',
          'தொலைவிலிருந்தே புரியும்; பார்ட்டி முறையில் எல்லோருக்கும் ஒரே அளவு நேரம்',
        ],
        'wall-volley': [
          'இரண்டு நிமிடங்கள், மூன்று வாய்ப்புகள்',
          'நகர்தல், எட்டுதல், தட்டுதல், குனிதல், ஓங்கி அடித்தல்',
          'விளையாட்டு மையங்கள், பள்ளிகள், அலுவலகங்கள்',
          'வேகம் ஒவ்வொருவருக்கும் ஏற்ப மாறும்',
        ],
        cricket: [
          'ஆறு பந்துகள், சுமார் ஒரு நிமிடம்',
          'இரு கைகளாலும் ஒரு வீச்சு',
          'வணிக வளாகங்கள், நிகழ்ச்சிகள், அலுவலகங்கள்',
          'குறுகிய முறைகள்; பலருக்கும் வாய்ப்புக் கிடைக்கும்',
        ],
        'brain-jump': [
          'ஐந்து கேள்விகள், நேர வரம்பு இல்லை',
          'நடந்து கையை உயர்த்துதல், அல்லது அமர்ந்தபடி',
          'பள்ளிகள், விளையாட்டு மையங்கள், வீடு',
          'மூன்று வயதுப் பிரிவுகளுக்கான கற்றல் உள்ளடக்கம்',
        ],
        'dance-twin': [
          'சுமார் 40 விநாடிகள்',
          'சுதந்திர நடனம்',
          'நிகழ்ச்சிகள், வணிக வளாகங்கள், வீடு',
          'கடந்து செல்பவர்களுக்கும் அது பதிலளிக்கும்',
        ],
        'ring-rivals': [
          '45 விநாடிகள் கொண்ட மூன்று சுற்றுகள்',
          'குனிதல், விலகுதல், குதித்தல், குத்துதல்',
          'வீடு, விளையாட்டு மையங்கள், அலுவலகங்கள்',
          'என்ன செய்ய வேண்டும் என்பதை ஒளிரும் கையுறையே புதியவருக்குக் காட்டும்',
        ],
        'motion-warriors': [
          'தலா 60 விநாடிகள்; மூன்றில் இரண்டை வென்றால் வெற்றி',
          'குத்துதல், தடுத்தல், விலகுதல், குனிதல், தள்ளுதல்',
          'வீடு, நிகழ்ச்சிகள், விளையாட்டு மையங்கள்',
          'ஐந்து கடினநிலைகள்; தோல்வி இல்லாத பயிற்சியும் உண்டு',
        ],
        'paint-your-world': [
          'வரம்பு இல்லை; நிகழ்ச்சிகளில் 1, 3 அல்லது 5 நிமிடங்கள்',
          'உயர்த்திய ஒரு கையையோ இரு கைகளையோ அசைத்தல்',
          'வீடு, பள்ளிகள், நிகழ்ச்சிகள்',
          'யாரும் எதையும் வெல்ல வேண்டியதில்லை',
        ],
        'dance-studio': [
          'வரம்பு இல்லை; காணொளி 15 முதல் 60 விநாடிகள்',
          'சுதந்திர நடனம்',
          'நிகழ்ச்சிகள், வீடு',
          'ஆடுபவர் கேட்டால் மட்டுமே பதிவாகும்',
        ],
      },
      note: 'டிவி அமைப்பில் ஒவ்வொன்றுக்கும் சுமார் 3 x 3 மீ காலி இடம் தேவை; லேசான மட்டையுடன் கிரிக்கெட் என்றால் எல்லாப் பக்கமும் இரண்டு மீட்டர். புரொஜெக்டர், LED அமைப்புகளுக்கு அதிக இடம் தேவை; அவை ஒவ்வோர் இடத்திற்கும் தனியாகத் திட்டமிடப்படும். குரல், சாதனத்தில் உள்ளபடி தமிழிலோ ஆங்கிலத்திலோ பேசும்; Ring Rivals-இல் குரல் இல்லை.',
    },
    show: {
      title: 'ஒரே நாளில் பல விளையாட்டுகள்; தானாகவே மாறும்',
      text: 'நீங்கள் தேர்ந்தெடுக்கும் விளையாட்டுகளைக் கண்காட்சி முறை மாறி மாறிக் காட்டும்; யாரும் விளையாடாதபோது அவை தானே இயங்கிக் காட்டும். வருபவர்கள் பதிவு செய்யப்படாதிருக்க, Dance Twin Studio இந்த முறையில் இடம்பெறாது.',
      go: 'கண்காட்சி முறை எப்படி இயங்குகிறது',
    },
    demos: {
      title: 'நேரடி டெமோக்கள்',
      lead: 'கணினியிலோ ஃபோனிலோ, உங்கள் உலாவியிலேயே இயங்கும். கேமராப் படம் உங்கள் சாதனத்திலேயே இருக்கும்.',
      needs: {
        dance: 'உங்கள் கேமராவுடன்',
        gestures: 'கேமராவுடன், அல்லது அம்புக்குறி விசைகளால்',
        challenge: 'கேமராவுடன், அல்லது தொட்டு',
        class: 'கேமராவுடன், அல்லது தொட்டு',
        room: 'உங்கள் புகைப்படத்துடன்',
        planner: 'கேமரா தேவையில்லை',
        'party-page': 'கேமரா தேவையில்லை',
      },
    },
    end: {
      title: 'தேர்ந்தெடுக்கும் முன் விளையாடிப் பாருங்கள்',
      lead: 'உங்கள் இடத்தையும் அங்கே வருபவர்களையும் பற்றிச் சொல்லுங்கள்.',
    },
  },
};
