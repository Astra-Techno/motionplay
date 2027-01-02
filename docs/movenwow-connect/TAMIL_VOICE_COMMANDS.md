# Tamil, and Tamil with English words

**No native speaker has read these yet, and no real Tamil voice was tried.** Both are needed before anybody promises Tamil voice control.

A Tamil recogniser writes English words in Tamil letters ("பாஸ் பண்ணு"), an English one the other way round. Both are brought to one form first, and endings such as பண்ணு, பண்ணுங்க, போடு and போ are left away.

| Command | Words |
| --- | --- |
| `START_GAME` | ஆரம்பி, விளையாட்டை ஆரம்பி, ஆரம்பிக்கலாம், விளையாடு, விளையாடலாம், விளையாட்டை தொடங்கு, தொடங்கு, game ஆரம்பி |
| `PAUSE_GAME` | நிறுத்து, விளையாட்டை நிறுத்து, நிறுத்துங்க, நில், இரு, game நிறுத்து, கொஞ்சம் இரு |
| `RESUME_GAME` | தொடர்ந்து விளையாடு, தொடரு, தொடர், தொடரலாம், தொடர்ந்து விளையாடலாம் |
| `RESTART_GAME` | மறுபடியும் விளையாடலாம், மறுபடியும், மீண்டும் விளையாடு, மீண்டும், திரும்ப விளையாடு, முதலிலிருந்து ஆரம்பி, மறுபடியும் ஆரம்பி |
| `END_GAME` | விளையாட்டை முடி, முடி, விளையாட்டை முடித்துவிடு, game முடி |
| `GO_HOME` | முகப்புக்குப் போ, முகப்புக்கு போ, முகப்பு, home போ |
| `GO_BACK` | பின்னால் போ, திரும்பிப் போ, பின் செல், back போ |
| `NEXT_GAME` | அடுத்த விளையாட்டு, அடுத்தது, next game போ, அடுத்த game, வேறு விளையாட்டு |
| `PREVIOUS_GAME` | முந்தைய விளையாட்டு, முந்தையது, previous game போ, முந்தைய game |
| `SHOW_GAMES` | விளையாட்டுகளைக் காட்டு, விளையாட்டுகள், எல்லா விளையாட்டுகளையும் காட்டு, games காட்டு |
| `SHOW_SCORE` | மதிப்பெண்ணைக் காட்டு, என் மதிப்பெண்ணைக் காட்டு, மதிப்பெண், score காட்டு, எத்தனை புள்ளிகள், score என்ன |
| `SHOW_HELP` | உதவி, உதவி செய், உதவி வேண்டும், என்ன சொல்லலாம் |
| `SHOW_INSTRUCTIONS` | எப்படி விளையாடுவது, எப்படி விளையாடணும், எப்படி விளையாட வேண்டும், விதிமுறைகளைக் காட்டு, விளக்கு |
| `CHANGE_PLAYER` | வேறு ஆள், அடுத்த ஆள், ஆளை மாற்று, player மாற்று, வீரரை மாற்று |
| `DECREASE_DIFFICULTY` | எளிதாக மாற்று, எளிதாக்கு, ரொம்ப கஷ்டம், சுலபமாக்கு |
| `INCREASE_DIFFICULTY` | கடினமாக மாற்று, கடினமாக்கு, ரொம்ப எளிது, கஷ்டமாக்கு |
| `SET_DIFFICULTY easy` | எளிது, எளிய நிலை, easy mode போடு |
| `SET_DIFFICULTY normal` | சாதாரண நிலை, சாதாரணம் |
| `SET_DIFFICULTY advanced` | கடினம், கடின நிலை |
| `INCREASE_VOLUME` | ஒலியை அதிகரி, சத்தத்தை கூட்டு, சத்தம் கூட்டு, volume கூட்டு, sound கூட்டு |
| `DECREASE_VOLUME` | ஒலியைக் குறை, சத்தத்தை குறை, சத்தம் குறை, volume குறை, sound குறை |
| `MUTE_AUDIO` | ஒலியை அணை, சத்தத்தை நிறுத்து |
| `UNMUTE_AUDIO` | ஒலியை இயக்கு, சத்தம் வை |
| `OPEN_SETTINGS` | அமைப்புகள், அமைப்புகளைத் திற, settings திற |
| `OPEN_CAMERA_SETUP` | கேமராவை மாற்று, கேமராவை இணை, camera மாற்று, camera இணை |
| `RECALIBRATE` | மறுபடியும் அளவெடு, அளவெடு |
| `OPEN_FEEDBACK` | கருத்து சொல்ல வேண்டும், கருத்து, feedback கொடு |
| `DISABLE_VOICE` | கேட்பதை நிறுத்து, குரல் கட்டுப்பாட்டை நிறுத்து, குரலை அணை |

**Games:**

| Game | Also called |
| --- | --- |
| Brain Jump | பிரைன் ஜம்ப், ப்ரைன் ஜம்ப், மூளை விளையாட்டு, வினாடி வினா |
| Six Ball Challenge | கிரிக்கெட், கிரிக்கட், சிக்ஸ் பால் சேலஞ்ச் |
| Dance Twin | டான்ஸ் ட்வின், டான்ஸ், நடனம் |
| Motion Warriors | மோஷன் வாரியர்ஸ், சண்டை |
| Paint Your World | பெயின்ட் யுவர் வேர்ல்ட், பெயிண்ட், ஓவியம், வரையலாம் |
| Ring Rivals | ரிங் ரைவல்ஸ், வளையம் |
| Skybound | ஸ்கைபவுண்ட், ஸ்கை பவுண்ட் |
| Wall Volley | வால் வாலி, வாலிபால், சுவர் பந்து |

"நிறுத்த வேண்டாம்" (do not stop) and "கணக்கை அழி" (delete the account) do nothing.

**Another language** needs: its words in `vocabulary.ts`, its letters in `normalise.ts`, Moti's sentences in `words.ts`, and the language in the settings and contracts.
