# What Moti says: the recording list

Made by `npm run voice:manifest` from the games' own lines. Do not edit it by hand: a test compares it with the games. The same list for Excel or Google Sheets: [`moti-voice-manifest.csv`](moti-voice-manifest.csv).

**No line is recorded yet unless its row says so.** Until then the device's own voice speaks (Android's text to speech), and without a voice for the language the words are only shown.

| Game | English | Tamil | Recorded |
| --- | --- | --- | --- |
| Brain Jump | 355 | 303 | 0 |
| Wall Volley | 52 | 52 | 0 |
| Six Ball Challenge | 11 | 11 | 0 |
| Dance Twin | 10 | 10 | 0 |
| Skybound | 10 | 10 | 0 |
| Paint Your World | 49 | 49 | 0 |
| **Together** | 487 | 435 | 0 |

## How to record

- Easiest: one phone recording per set of lines, and `npm run voice:import` makes the files. See [Recording Moti](moti-voice.md#recording-moti) and the numbered [sets](moti-voice-sets.md). By hand, the rules below hold.
- One file per line, with exactly the name in the list. MP3 is best; OGG, WAV and M4A work too.
- The same person for all lines of a language, close to the microphone, in a quiet room. No music under it.
- Cut the silence at both ends to about a tenth of a second. Keep all files about equally loud.
- No names: where the screen shows a player's name, the list has the words to record without it.
- Put the files into the folders of the list and build. Nothing else has to change, and a few files at a time are fine: missing lines go on with the device's voice.
- **Needs a check** says who should read the Tamil before it is recorded. Nobody has checked it yet. Lines that teach (letters, words, numbers) also need a teacher.

| Style | How it should sound |
| --- | --- |
| warm | friendly, smiling, as to a guest at home |
| excited | loud and happy, as at a match; short |
| encouraging | kind and light; never disappointed |
| calm | slow and very clear, every sound of the word |
| funny | teasing, with a wink; never mocking the player |
| curious | a real question, the voice going up; clear |

## Brain Jump

Folder: `apps/web/src/games/brain-jump/art/voice/<en or ta>/`

| Key | Language | Spoken text | File | Style | Needs a check | Recorded |
| --- | --- | --- | --- | --- | --- | --- |
| `hello` | English | Hi! I'm Moti. Raise one hand to start! | `en/hello.mp3` | warm | no | no |
| `hello` | Tamil | வணக்கம்! நான் மோத்தி. ஆரம்பிக்க ஒரு கையை தூக்கு! | `ta/hello.mp3` | warm | native speaker | no |
| `practice` | English | Go to the star. Then raise your hand! | `en/practice.mp3` | calm | no | no |
| `practice` | Tamil | நட்சத்திரத்துக்கு போ. அப்புறம் கையை தூக்கு! | `ta/practice.mp3` | calm | native speaker | no |
| `practice_sit` | English | Where is the star? Raise the hand on that side! | `en/practice_sit.mp3` | calm | no | no |
| `practice_sit` | Tamil | நட்சத்திரம் எங்க? அந்த பக்க கையை தூக்கு! | `ta/practice_sit.mp3` | calm | native speaker | no |
| `ready` | English | Super! Now the questions! | `en/ready.mp3` | excited | no | no |
| `ready` | Tamil | சூப்பர்! இப்போ கேள்விகள்! | `ta/ready.mp3` | excited | native speaker | no |
| `hint_numbers` | English | Almost! Let's count together! | `en/hint_numbers.mp3` | encouraging | no | no |
| `hint_numbers` | Tamil | கிட்ட வந்துட்ட! சேர்ந்து எண்ணலாம்! | `ta/hint_numbers.mp3` | encouraging | native speaker and teacher | no |
| `hint_shapes` | English | Almost! Look, find this shape! | `en/hint_shapes.mp3` | encouraging | no | no |
| `hint_shapes` | Tamil | கிட்ட வந்துட்ட! இதே வடிவத்தை கண்டுபிடி! | `ta/hint_shapes.mp3` | encouraging | native speaker and teacher | no |
| `hint_letters` | English | Almost! Look at the first letter! | `en/hint_letters.mp3` | encouraging | no | no |
| `hint_letters` | Tamil | கிட்ட வந்துட்ட! முதல் எழுத்தை பாரு! | `ta/hint_letters.mp3` | encouraging | native speaker and teacher | no |
| `hint_english` | English | Almost! Look, find this one! | `en/hint_english.mp3` | encouraging | no | no |
| `hint_english` | Tamil | கிட்ட வந்துட்ட! இதையே கண்டுபிடி! | `ta/hint_english.mp3` | encouraging | native speaker and teacher | no |
| `hint_colours` | English | Almost! Look, find this colour! | `en/hint_colours.mp3` | encouraging | no | no |
| `hint_colours` | Tamil | கிட்ட வந்துட்ட! இதே நிறத்தை கண்டுபிடி! | `ta/hint_colours.mp3` | encouraging | native speaker and teacher | no |
| `hint_food` | English | Almost! Look, find this one! | `en/hint_food.mp3` | encouraging | no | no |
| `hint_food` | Tamil | கிட்ட வந்துட்ட! இதையே கண்டுபிடி! | `ta/hint_food.mp3` | encouraging | native speaker and teacher | no |
| `hint_animals` | English | Almost! Look, find this one! | `en/hint_animals.mp3` | encouraging | no | no |
| `hint_animals` | Tamil | கிட்ட வந்துட்ட! இதையே கண்டுபிடி! | `ta/hint_animals.mp3` | encouraging | native speaker and teacher | no |
| `hint_objects` | English | Almost! Look, find this one! | `en/hint_objects.mp3` | encouraging | no | no |
| `hint_objects` | Tamil | கிட்ட வந்துட்ட! இதையே கண்டுபிடி! | `ta/hint_objects.mp3` | encouraging | native speaker and teacher | no |
| `hint_puzzles` | English | Almost! Look once more! | `en/hint_puzzles.mp3` | encouraging | no | no |
| `hint_puzzles` | Tamil | கிட்ட வந்துட்ட! இன்னொரு தடவை பாரு! | `ta/hint_puzzles.mp3` | encouraging | native speaker and teacher | no |
| `hint_memory` | English | Almost! Look, here they are! | `en/hint_memory.mp3` | encouraging | no | no |
| `hint_memory` | Tamil | கிட்ட வந்துட்ட! இதோ பாரு! | `ta/hint_memory.mp3` | encouraging | native speaker and teacher | no |
| `next_one` | English | What comes next? | `en/next_one.mp3` | warm | no | no |
| `next_one` | Tamil | அடுத்து என்ன வரும்? | `ta/next_one.mp3` | warm | native speaker | no |
| `yes_next` | English | Yes! That one comes next! | `en/yes_next.mp3` | excited | no | no |
| `yes_next` | Tamil | ஆமா! அடுத்து அது தான் வரும்! | `ta/yes_next.mp3` | excited | native speaker and teacher | no |
| `odd_one` | English | Which one does not belong? | `en/odd_one.mp3` | warm | no | no |
| `odd_one` | Tamil | கூட்டத்தில் சேராதது எது? | `ta/odd_one.mp3` | warm | native speaker | no |
| `odd_food` | English | Yes! The other two are food! | `en/odd_food.mp3` | warm | no | no |
| `odd_food` | Tamil | ஆமா! மத்த ரெண்டும் சாப்பிடுறது! | `ta/odd_food.mp3` | warm | native speaker | no |
| `odd_animals` | English | Yes! The other two are animals! | `en/odd_animals.mp3` | warm | no | no |
| `odd_animals` | Tamil | ஆமா! மத்த ரெண்டும் விலங்குகள்! | `ta/odd_animals.mp3` | warm | native speaker | no |
| `odd_home` | English | Yes! The other two are things at home! | `en/odd_home.mp3` | warm | no | no |
| `odd_home` | Tamil | ஆமா! மத்த ரெண்டும் வீட்டு பொருள்கள்! | `ta/odd_home.mp3` | warm | native speaker | no |
| `odd_wings` | English | Yes! The other two have wings! | `en/odd_wings.mp3` | warm | no | no |
| `odd_wings` | Tamil | ஆமா! மத்த ரெண்டுக்கும் இறக்கை இருக்கு! | `ta/odd_wings.mp3` | warm | native speaker | no |
| `odd_wheels` | English | Yes! The other two have wheels! | `en/odd_wheels.mp3` | warm | no | no |
| `odd_wheels` | Tamil | ஆமா! மத்த ரெண்டுக்கும் சக்கரம் இருக்கு! | `ta/odd_wheels.mp3` | warm | native speaker | no |
| `odd_ground` | English | Yes! The other two grow under the ground! | `en/odd_ground.mp3` | warm | no | no |
| `odd_ground` | Tamil | ஆமா! மத்த ரெண்டும் மண்ணுக்கு அடியில விளையும்! | `ta/odd_ground.mp3` | warm | native speaker | no |
| `odd_legs` | English | Yes! The other two have four legs! | `en/odd_legs.mp3` | warm | no | no |
| `odd_legs` | Tamil | ஆமா! மத்த ரெண்டுக்கும் நாலு கால்! | `ta/odd_legs.mp3` | warm | native speaker | no |
| `look` | English | Look well, and remember! | `en/look.mp3` | warm | no | no |
| `look` | Tamil | நல்லா பாரு, ஞாபகம் வெச்சுக்கோ! | `ta/look.mp3` | warm | native speaker | no |
| `where_was` | English | Where was this one? | `en/where_was.mp3` | warm | no | no |
| `where_was` | Tamil | இது எங்க இருந்துச்சு? | `ta/where_was.mp3` | warm | native speaker | no |
| `yes_memory` | English | Yes! You remembered! | `en/yes_memory.mp3` | excited | no | no |
| `yes_memory` | Tamil | ஆமா! உனக்கு ஞாபகம் இருக்கு! | `ta/yes_memory.mp3` | excited | native speaker and teacher | no |
| `yes` | English | Yes! | `en/yes.mp3` | excited | no | no |
| `yes` | Tamil | ஆமா! | `ta/yes.mp3` | excited | native speaker | no |
| `find_number` | English | Now find that number! | `en/find_number.mp3` | curious | no | no |
| `find_number` | Tamil | அந்த எண்ணை கண்டுபிடி! | `ta/find_number.mp3` | curious | native speaker | no |
| `find_letter` | English | Now find that letter! | `en/find_letter.mp3` | curious | no | no |
| `find_letter` | Tamil | அந்த எழுத்தை கண்டுபிடி! | `ta/find_letter.mp3` | curious | native speaker | no |
| `find_word` | English | Now find that word! | `en/find_word.mp3` | curious | no | no |
| `find_word` | Tamil | அந்த சொல்லை கண்டுபிடி! | `ta/find_word.mp3` | curious | native speaker | no |
| `find_colour` | English | Now find that colour! | `en/find_colour.mp3` | curious | no | no |
| `find_colour` | Tamil | அந்த நிறத்தை கண்டுபிடி! | `ta/find_colour.mp3` | curious | native speaker | no |
| `find_it` | English | Now find it! | `en/find_it.mp3` | curious | no | no |
| `find_it` | Tamil | இப்போ அதை கண்டுபிடி! | `ta/find_it.mp3` | curious | native speaker | no |
| `show` | English | It's this one! Come here! | `en/show.mp3` | encouraging | no | no |
| `show` | Tamil | இது தான்! இங்க வா! | `ta/show.mp3` | encouraging | native speaker | no |
| `nudge` | English | Take your time. Go to an answer and raise your hand! | `en/nudge.mp3` | encouraging | no | no |
| `nudge` | Tamil | மெதுவா யோசி. பதில் கிட்ட போய் கையை தூக்கு! | `ta/nudge.mp3` | encouraging | native speaker | no |
| `nudge_sit` | English | Take your time. Raise the hand on that side, or both for the middle! | `en/nudge_sit.mp3` | encouraging | no | no |
| `nudge_sit` | Tamil | மெதுவா யோசி. அந்த பக்க கையை தூக்கு, நடுவுக்கு ரெண்டு கையும்! | `ta/nudge_sit.mp3` | encouraging | native speaker | no |
| `show_sit` | English | It's this one! Raise your hand! | `en/show_sit.mp3` | encouraging | no | no |
| `show_sit` | Tamil | இது தான்! கையை தூக்கு! | `ta/show_sit.mp3` | encouraging | native speaker | no |
| `away` | English | Where are you? Come back! | `en/away.mp3` | warm | no | no |
| `away` | Tamil | எங்க போயிட்ட? திரும்பி வா! | `ta/away.mp3` | warm | native speaker | no |
| `done` | English | Well done! You answered all five! | `en/done.mp3` | excited | no | no |
| `done` | Tamil | அருமை! அஞ்சுக்கும் பதில் சொல்லிட்ட! | `ta/done.mp3` | excited | native speaker | no |
| `done_ten` | English | Well done! You answered all ten! | `en/done_ten.mp3` | excited | no | no |
| `done_ten` | Tamil | அருமை! பத்துக்கும் பதில் சொல்லிட்ட! | `ta/done_ten.mp3` | excited | native speaker | no |
| `next` | English | Who wants to play next? | `en/next.mp3` | warm | no | no |
| `next` | Tamil | அடுத்து யாரு விளையாட போறீங்க? | `ta/next.mp3` | warm | native speaker | no |
| `tell_n1` | English | This is one! | `en/tell_n1.mp3` | calm | no | no |
| `tell_n1` | Tamil | இது ஒண்ணு! | `ta/tell_n1.mp3` | calm | native speaker and teacher | no |
| `tell_n2` | English | This is two! | `en/tell_n2.mp3` | calm | no | no |
| `tell_n2` | Tamil | இது ரெண்டு! | `ta/tell_n2.mp3` | calm | native speaker and teacher | no |
| `tell_n3` | English | This is three! | `en/tell_n3.mp3` | calm | no | no |
| `tell_n3` | Tamil | இது மூணு! | `ta/tell_n3.mp3` | calm | native speaker and teacher | no |
| `tell_n4` | English | This is four! | `en/tell_n4.mp3` | calm | no | no |
| `tell_n4` | Tamil | இது நாலு! | `ta/tell_n4.mp3` | calm | native speaker and teacher | no |
| `tell_n5` | English | This is five! | `en/tell_n5.mp3` | calm | no | no |
| `tell_n5` | Tamil | இது அஞ்சு! | `ta/tell_n5.mp3` | calm | native speaker and teacher | no |
| `tell_n6` | English | This is six! | `en/tell_n6.mp3` | calm | no | no |
| `tell_n6` | Tamil | இது ஆறு! | `ta/tell_n6.mp3` | calm | native speaker and teacher | no |
| `tell_n7` | English | This is seven! | `en/tell_n7.mp3` | calm | no | no |
| `tell_n7` | Tamil | இது ஏழு! | `ta/tell_n7.mp3` | calm | native speaker and teacher | no |
| `tell_n8` | English | This is eight! | `en/tell_n8.mp3` | calm | no | no |
| `tell_n8` | Tamil | இது எட்டு! | `ta/tell_n8.mp3` | calm | native speaker and teacher | no |
| `tell_n9` | English | This is nine! | `en/tell_n9.mp3` | calm | no | no |
| `tell_n9` | Tamil | இது ஒன்பது! | `ta/tell_n9.mp3` | calm | native speaker and teacher | no |
| `tell_n10` | English | This is ten! | `en/tell_n10.mp3` | calm | no | no |
| `tell_n10` | Tamil | இது பத்து! | `ta/tell_n10.mp3` | calm | native speaker and teacher | no |
| `ask_mangoes` | English | How many mangoes? | `en/ask_mangoes.mp3` | curious | no | no |
| `ask_mangoes` | Tamil | எத்தனை மாம்பழம்? | `ta/ask_mangoes.mp3` | curious | native speaker and teacher | no |
| `yes_mangoes` | English | Yes! Three mangoes! | `en/yes_mangoes.mp3` | excited | no | no |
| `yes_mangoes` | Tamil | ஆமா! மூணு மாம்பழம்! | `ta/yes_mangoes.mp3` | excited | native speaker and teacher | no |
| `ask_flowers` | English | How many flowers? | `en/ask_flowers.mp3` | curious | no | no |
| `ask_flowers` | Tamil | எத்தனை பூ? | `ta/ask_flowers.mp3` | curious | native speaker and teacher | no |
| `yes_flowers` | English | Yes! Five flowers! | `en/yes_flowers.mp3` | excited | no | no |
| `yes_flowers` | Tamil | ஆமா! அஞ்சு பூ! | `ta/yes_flowers.mp3` | excited | native speaker and teacher | no |
| `ask_after5` | English | What comes after five? | `en/ask_after5.mp3` | curious | no | no |
| `ask_after5` | Tamil | அஞ்சுக்கு அப்புறம் என்ன? | `ta/ask_after5.mp3` | curious | native speaker and teacher | no |
| `yes_after5` | English | Yes! Six! | `en/yes_after5.mp3` | excited | no | no |
| `yes_after5` | Tamil | ஆமா! ஆறு! | `ta/yes_after5.mp3` | excited | native speaker and teacher | no |
| `ask_after8` | English | What comes after eight? | `en/ask_after8.mp3` | curious | no | no |
| `ask_after8` | Tamil | எட்டுக்கு அப்புறம் என்ன? | `ta/ask_after8.mp3` | curious | native speaker and teacher | no |
| `yes_after8` | English | Yes! Nine! | `en/yes_after8.mp3` | excited | no | no |
| `yes_after8` | Tamil | ஆமா! ஒன்பது! | `ta/yes_after8.mp3` | excited | native speaker and teacher | no |
| `ask_before3` | English | What comes just before three? | `en/ask_before3.mp3` | curious | no | no |
| `ask_before3` | Tamil | மூணுக்கு முன்னாடி என்ன? | `ta/ask_before3.mp3` | curious | native speaker and teacher | no |
| `yes_before3` | English | Yes! Two! | `en/yes_before3.mp3` | excited | no | no |
| `yes_before3` | Tamil | ஆமா! ரெண்டு! | `ta/yes_before3.mp3` | excited | native speaker and teacher | no |
| `ask_between` | English | What comes between three and five? | `en/ask_between.mp3` | curious | no | no |
| `ask_between` | Tamil | மூணுக்கும் அஞ்சுக்கும் நடுவுல என்ன? | `ta/ask_between.mp3` | curious | native speaker and teacher | no |
| `yes_between` | English | Yes! Three, four, five! | `en/yes_between.mp3` | excited | no | no |
| `yes_between` | Tamil | ஆமா! மூணு, நாலு, அஞ்சு! | `ta/yes_between.mp3` | excited | native speaker and teacher | no |
| `ask_add32` | English | How much is three plus two? | `en/ask_add32.mp3` | curious | no | no |
| `ask_add32` | Tamil | மூணும் ரெண்டும் எவ்வளவு? | `ta/ask_add32.mp3` | curious | native speaker and teacher | no |
| `yes_add32` | English | Yes! Three and two make five! | `en/yes_add32.mp3` | excited | no | no |
| `yes_add32` | Tamil | ஆமா! மூணும் ரெண்டும் அஞ்சு! | `ta/yes_add32.mp3` | excited | native speaker and teacher | no |
| `ask_add22` | English | How much is two plus two? | `en/ask_add22.mp3` | curious | no | no |
| `ask_add22` | Tamil | ரெண்டும் ரெண்டும் எவ்வளவு? | `ta/ask_add22.mp3` | curious | native speaker and teacher | no |
| `yes_add22` | English | Yes! Two and two make four! | `en/yes_add22.mp3` | excited | no | no |
| `yes_add22` | Tamil | ஆமா! ரெண்டும் ரெண்டும் நாலு! | `ta/yes_add22.mp3` | excited | native speaker and teacher | no |
| `ask_add43` | English | How much is four plus three? | `en/ask_add43.mp3` | curious | no | no |
| `ask_add43` | Tamil | நாலும் மூணும் எவ்வளவு? | `ta/ask_add43.mp3` | curious | native speaker and teacher | no |
| `yes_add43` | English | Yes! Four and three make seven! | `en/yes_add43.mp3` | excited | no | no |
| `yes_add43` | Tamil | ஆமா! நாலும் மூணும் ஏழு! | `ta/yes_add43.mp3` | excited | native speaker and teacher | no |
| `ask_add11` | English | How much is one plus one? | `en/ask_add11.mp3` | curious | no | no |
| `ask_add11` | Tamil | ஒண்ணும் ஒண்ணும் எவ்வளவு? | `ta/ask_add11.mp3` | curious | native speaker and teacher | no |
| `yes_add11` | English | Yes! One and one make two! | `en/yes_add11.mp3` | excited | no | no |
| `yes_add11` | Tamil | ஆமா! ஒண்ணும் ஒண்ணும் ரெண்டு! | `ta/yes_add11.mp3` | excited | native speaker and teacher | no |
| `ask_add21` | English | How much is two plus one? | `en/ask_add21.mp3` | curious | no | no |
| `ask_add21` | Tamil | ரெண்டும் ஒண்ணும் எவ்வளவு? | `ta/ask_add21.mp3` | curious | native speaker and teacher | no |
| `yes_add21` | English | Yes! Two and one make three! | `en/yes_add21.mp3` | excited | no | no |
| `yes_add21` | Tamil | ஆமா! ரெண்டும் ஒண்ணும் மூணு! | `ta/yes_add21.mp3` | excited | native speaker and teacher | no |
| `ask_add53` | English | How much is five plus three? | `en/ask_add53.mp3` | curious | no | no |
| `ask_add53` | Tamil | அஞ்சும் மூணும் எவ்வளவு? | `ta/ask_add53.mp3` | curious | native speaker and teacher | no |
| `yes_add53` | English | Yes! Five and three make eight! | `en/yes_add53.mp3` | excited | no | no |
| `yes_add53` | Tamil | ஆமா! அஞ்சும் மூணும் எட்டு! | `ta/yes_add53.mp3` | excited | native speaker and teacher | no |
| `ask_add44` | English | How much is four plus four? | `en/ask_add44.mp3` | curious | no | no |
| `ask_add44` | Tamil | நாலும் நாலும் எவ்வளவு? | `ta/ask_add44.mp3` | curious | native speaker and teacher | no |
| `yes_add44` | English | Yes! Four and four make eight! | `en/yes_add44.mp3` | excited | no | no |
| `yes_add44` | Tamil | ஆமா! நாலும் நாலும் எட்டு! | `ta/yes_add44.mp3` | excited | native speaker and teacher | no |
| `ask_add55` | English | How much is five plus five? | `en/ask_add55.mp3` | curious | no | no |
| `ask_add55` | Tamil | அஞ்சும் அஞ்சும் எவ்வளவு? | `ta/ask_add55.mp3` | curious | native speaker and teacher | no |
| `yes_add55` | English | Yes! Five and five make ten! | `en/yes_add55.mp3` | excited | no | no |
| `yes_add55` | Tamil | ஆமா! அஞ்சும் அஞ்சும் பத்து! | `ta/yes_add55.mp3` | excited | native speaker and teacher | no |
| `ask_take31` | English | How much is three take away one? | `en/ask_take31.mp3` | curious | no | no |
| `ask_take31` | Tamil | மூணுல ஒண்ணு போனா மீதி எவ்வளவு? | `ta/ask_take31.mp3` | curious | native speaker and teacher | no |
| `yes_take31` | English | Yes! Three take away one is two! | `en/yes_take31.mp3` | excited | no | no |
| `yes_take31` | Tamil | ஆமா! மூணுல ஒண்ணு போனா ரெண்டு! | `ta/yes_take31.mp3` | excited | native speaker and teacher | no |
| `ask_take52` | English | How much is five take away two? | `en/ask_take52.mp3` | curious | no | no |
| `ask_take52` | Tamil | அஞ்சுல ரெண்டு போனா மீதி எவ்வளவு? | `ta/ask_take52.mp3` | curious | native speaker and teacher | no |
| `yes_take52` | English | Yes! Five take away two is three! | `en/yes_take52.mp3` | excited | no | no |
| `yes_take52` | Tamil | ஆமா! அஞ்சுல ரெண்டு போனா மூணு! | `ta/yes_take52.mp3` | excited | native speaker and teacher | no |
| `ask_take63` | English | How much is six take away three? | `en/ask_take63.mp3` | curious | no | no |
| `ask_take63` | Tamil | ஆறுல மூணு போனா மீதி எவ்வளவு? | `ta/ask_take63.mp3` | curious | native speaker and teacher | no |
| `yes_take63` | English | Yes! Six take away three is three! | `en/yes_take63.mp3` | excited | no | no |
| `yes_take63` | Tamil | ஆமா! ஆறுல மூணு போனா மூணு! | `ta/yes_take63.mp3` | excited | native speaker and teacher | no |
| `ask_take83` | English | How much is eight take away three? | `en/ask_take83.mp3` | curious | no | no |
| `ask_take83` | Tamil | எட்டுல மூணு போனா மீதி எவ்வளவு? | `ta/ask_take83.mp3` | curious | native speaker and teacher | no |
| `yes_take83` | English | Yes! Eight take away three is five! | `en/yes_take83.mp3` | excited | no | no |
| `yes_take83` | Tamil | ஆமா! எட்டுல மூணு போனா அஞ்சு! | `ta/yes_take83.mp3` | excited | native speaker and teacher | no |
| `ask_take104` | English | How much is ten take away four? | `en/ask_take104.mp3` | curious | no | no |
| `ask_take104` | Tamil | பத்துல நாலு போனா மீதி எவ்வளவு? | `ta/ask_take104.mp3` | curious | native speaker and teacher | no |
| `yes_take104` | English | Yes! Ten take away four is six! | `en/yes_take104.mp3` | excited | no | no |
| `yes_take104` | Tamil | ஆமா! பத்துல நாலு போனா ஆறு! | `ta/yes_take104.mp3` | excited | native speaker and teacher | no |
| `ask_add75` | English | How much is seven plus five? | `en/ask_add75.mp3` | curious | no | no |
| `ask_add75` | Tamil | ஏழும் அஞ்சும் எவ்வளவு? | `ta/ask_add75.mp3` | curious | native speaker and teacher | no |
| `yes_add75` | English | Yes! Seven and five make twelve! | `en/yes_add75.mp3` | excited | no | no |
| `yes_add75` | Tamil | ஆமா! ஏழும் அஞ்சும் பன்னிரண்டு! | `ta/yes_add75.mp3` | excited | native speaker and teacher | no |
| `ask_add87` | English | How much is eight plus seven? | `en/ask_add87.mp3` | curious | no | no |
| `ask_add87` | Tamil | எட்டும் ஏழும் எவ்வளவு? | `ta/ask_add87.mp3` | curious | native speaker and teacher | no |
| `yes_add87` | English | Yes! Eight and seven make fifteen! | `en/yes_add87.mp3` | excited | no | no |
| `yes_add87` | Tamil | ஆமா! எட்டும் ஏழும் பதினஞ்சு! | `ta/yes_add87.mp3` | excited | native speaker and teacher | no |
| `ask_add99` | English | How much is nine plus nine? | `en/ask_add99.mp3` | curious | no | no |
| `ask_add99` | Tamil | ஒன்பதும் ஒன்பதும் எவ்வளவு? | `ta/ask_add99.mp3` | curious | native speaker and teacher | no |
| `yes_add99` | English | Yes! Nine and nine make eighteen! | `en/yes_add99.mp3` | excited | no | no |
| `yes_add99` | Tamil | ஆமா! ஒன்பதும் ஒன்பதும் பதினெட்டு! | `ta/yes_add99.mp3` | excited | native speaker and teacher | no |
| `ask_take144` | English | How much is fourteen take away four? | `en/ask_take144.mp3` | curious | no | no |
| `ask_take144` | Tamil | பதினாலுல நாலு போனா மீதி எவ்வளவு? | `ta/ask_take144.mp3` | curious | native speaker and teacher | no |
| `yes_take144` | English | Yes! Fourteen take away four is ten! | `en/yes_take144.mp3` | excited | no | no |
| `yes_take144` | Tamil | ஆமா! பதினாலுல நாலு போனா பத்து! | `ta/yes_take144.mp3` | excited | native speaker and teacher | no |
| `ask_take157` | English | How much is fifteen take away seven? | `en/ask_take157.mp3` | curious | no | no |
| `ask_take157` | Tamil | பதினஞ்சுல ஏழு போனா மீதி எவ்வளவு? | `ta/ask_take157.mp3` | curious | native speaker and teacher | no |
| `yes_take157` | English | Yes! Fifteen take away seven is eight! | `en/yes_take157.mp3` | excited | no | no |
| `yes_take157` | Tamil | ஆமா! பதினஞ்சுல ஏழு போனா எட்டு! | `ta/yes_take157.mp3` | excited | native speaker and teacher | no |
| `ask_after12` | English | What comes after twelve? | `en/ask_after12.mp3` | curious | no | no |
| `ask_after12` | Tamil | பன்னிரண்டுக்கு அப்புறம் என்ன? | `ta/ask_after12.mp3` | curious | native speaker and teacher | no |
| `yes_after12` | English | Yes! Thirteen! | `en/yes_after12.mp3` | excited | no | no |
| `yes_after12` | Tamil | ஆமா! பதிமூணு! | `ta/yes_after12.mp3` | excited | native speaker and teacher | no |
| `ask_before20` | English | What comes just before twenty? | `en/ask_before20.mp3` | curious | no | no |
| `ask_before20` | Tamil | இருபதுக்கு முன்னாடி என்ன? | `ta/ask_before20.mp3` | curious | native speaker and teacher | no |
| `yes_before20` | English | Yes! Nineteen! | `en/yes_before20.mp3` | excited | no | no |
| `yes_before20` | Tamil | ஆமா! பத்தொன்பது! | `ta/yes_before20.mp3` | excited | native speaker and teacher | no |
| `ask_twos` | English | Count in twos! What is missing? | `en/ask_twos.mp3` | curious | no | no |
| `ask_twos` | Tamil | ரெண்டு ரெண்டா எண்ணு! நடுவுல எது இல்ல? | `ta/ask_twos.mp3` | curious | native speaker and teacher | no |
| `yes_twos` | English | Yes! Two, four, six, eight, ten! | `en/yes_twos.mp3` | excited | no | no |
| `yes_twos` | Tamil | ஆமா! ரெண்டு, நாலு, ஆறு, எட்டு, பத்து! | `ta/yes_twos.mp3` | excited | native speaker and teacher | no |
| `ask_tens` | English | Count in tens! What is missing? | `en/ask_tens.mp3` | curious | no | no |
| `ask_tens` | Tamil | பத்து பத்தா எண்ணு! நடுவுல எது இல்ல? | `ta/ask_tens.mp3` | curious | native speaker and teacher | no |
| `yes_tens` | English | Yes! Ten, twenty, thirty, forty, fifty! | `en/yes_tens.mp3` | excited | no | no |
| `yes_tens` | Tamil | ஆமா! பத்து, இருபது, முப்பது, நாப்பது, அம்பது! | `ta/yes_tens.mp3` | excited | native speaker and teacher | no |
| `tell_a` | English | A for apple! | `en/tell_a.mp3` | calm | no | no |
| `tell_b` | English | B for ball! | `en/tell_b.mp3` | calm | no | no |
| `tell_c` | English | C for cat! | `en/tell_c.mp3` | calm | no | no |
| `tell_d` | English | D for dog! | `en/tell_d.mp3` | calm | no | no |
| `tell_e` | English | E for egg! | `en/tell_e.mp3` | calm | no | no |
| `tell_f` | English | F for fish! | `en/tell_f.mp3` | calm | no | no |
| `tell_g` | English | G for grapes! | `en/tell_g.mp3` | calm | no | no |
| `tell_h` | English | H for house! | `en/tell_h.mp3` | calm | no | no |
| `tell_i` | English | I for ice cream! | `en/tell_i.mp3` | calm | no | no |
| `tell_j` | English | J for jug! | `en/tell_j.mp3` | calm | no | no |
| `tell_k` | English | K for kite! | `en/tell_k.mp3` | calm | no | no |
| `tell_l` | English | L for leaf! | `en/tell_l.mp3` | calm | no | no |
| `tell_m` | English | M for mango! | `en/tell_m.mp3` | calm | no | no |
| `tell_n` | English | N for nest! | `en/tell_n.mp3` | calm | no | no |
| `tell_o` | English | O for orange! | `en/tell_o.mp3` | calm | no | no |
| `tell_p` | English | P for pencil! | `en/tell_p.mp3` | calm | no | no |
| `tell_q` | English | Q for queen! | `en/tell_q.mp3` | calm | no | no |
| `tell_r` | English | R for ring! | `en/tell_r.mp3` | calm | no | no |
| `tell_s` | English | S for sun! | `en/tell_s.mp3` | calm | no | no |
| `tell_t` | English | T for tree! | `en/tell_t.mp3` | calm | no | no |
| `tell_u` | English | U for umbrella! | `en/tell_u.mp3` | calm | no | no |
| `tell_v` | English | V for van! | `en/tell_v.mp3` | calm | no | no |
| `tell_w` | English | W for watch! | `en/tell_w.mp3` | calm | no | no |
| `tell_x` | English | X for x-ray! | `en/tell_x.mp3` | calm | no | no |
| `tell_y` | English | Y for yo-yo! | `en/tell_y.mp3` | calm | no | no |
| `tell_z` | English | Z for zebra! | `en/tell_z.mp3` | calm | no | no |
| `tell_cat` | English | C, A, T. cat! | `en/tell_cat.mp3` | calm | no | no |
| `tell_dog` | English | D, O, G. dog! | `en/tell_dog.mp3` | calm | no | no |
| `tell_sun` | English | S, U, N. sun! | `en/tell_sun.mp3` | calm | no | no |
| `tell_egg` | English | E, G, G. egg! | `en/tell_egg.mp3` | calm | no | no |
| `tell_fish` | English | F, I, S, H. fish! | `en/tell_fish.mp3` | calm | no | no |
| `tell_van` | English | V, A, N. van! | `en/tell_van.mp3` | calm | no | no |
| `tell_cow` | English | C, O, W. cow! | `en/tell_cow.mp3` | calm | no | no |
| `tell_hen` | English | H, E, N. hen! | `en/tell_hen.mp3` | calm | no | no |
| `tell_cup` | English | C, U, P. cup! | `en/tell_cup.mp3` | calm | no | no |
| `tell_key` | English | K, E, Y. key! | `en/tell_key.mp3` | calm | no | no |
| `tell_tree` | English | T, R, E, E. tree! | `en/tell_tree.mp3` | calm | no | no |
| `tell_duck` | English | D, U, C, K. duck! | `en/tell_duck.mp3` | calm | no | no |
| `tell_frog` | English | F, R, O, G. frog! | `en/tell_frog.mp3` | calm | no | no |
| `tell_lion` | English | L, I, O, N. lion! | `en/tell_lion.mp3` | calm | no | no |
| `tell_book` | English | B, O, O, K. book! | `en/tell_book.mp3` | calm | no | no |
| `tell_bell` | English | B, E, L, L. bell! | `en/tell_bell.mp3` | calm | no | no |
| `tell_apple` | English | A, P, P, L, E. apple! | `en/tell_apple.mp3` | calm | no | no |
| `tell_house` | English | H, O, U, S, E. house! | `en/tell_house.mp3` | calm | no | no |
| `tell_mango` | English | M, A, N, G, O. mango! | `en/tell_mango.mp3` | calm | no | no |
| `tell_chair` | English | C, H, A, I, R. chair! | `en/tell_chair.mp3` | calm | no | no |
| `ask_gapcat` | English | This is a cat. Which letter is missing? | `en/ask_gapcat.mp3` | curious | no | no |
| `ask_gapcat` | Tamil | எந்த எழுத்து இல்ல? | `ta/ask_gapcat.mp3` | curious | native speaker and teacher | no |
| `yes_gapcat` | English | Yes! C, A, T. cat! | `en/yes_gapcat.mp3` | excited | no | no |
| `ask_gapdog` | English | This is a dog. Which letter is missing? | `en/ask_gapdog.mp3` | curious | no | no |
| `ask_gapdog` | Tamil | எந்த எழுத்து இல்ல? | `ta/ask_gapdog.mp3` | curious | native speaker and teacher | no |
| `yes_gapdog` | English | Yes! D, O, G. dog! | `en/yes_gapdog.mp3` | excited | no | no |
| `ask_gapsun` | English | This is a sun. Which letter is missing? | `en/ask_gapsun.mp3` | curious | no | no |
| `ask_gapsun` | Tamil | எந்த எழுத்து இல்ல? | `ta/ask_gapsun.mp3` | curious | native speaker and teacher | no |
| `yes_gapsun` | English | Yes! S, U, N. sun! | `en/yes_gapsun.mp3` | excited | no | no |
| `ask_gaphen` | English | This is a hen. Which letter is missing? | `en/ask_gaphen.mp3` | curious | no | no |
| `ask_gaphen` | Tamil | எந்த எழுத்து இல்ல? | `ta/ask_gaphen.mp3` | curious | native speaker and teacher | no |
| `yes_gaphen` | English | Yes! H, E, N. hen! | `en/yes_gaphen.mp3` | excited | no | no |
| `ask_gapring` | English | This is a ring. Which letter is missing? | `en/ask_gapring.mp3` | curious | no | no |
| `ask_gapring` | Tamil | எந்த எழுத்து இல்ல? | `ta/ask_gapring.mp3` | curious | native speaker and teacher | no |
| `yes_gapring` | English | Yes! R, I, N, G. ring! | `en/yes_gapring.mp3` | excited | no | no |
| `ask_gapball` | English | This is a ball. Which letter is missing? | `en/ask_gapball.mp3` | curious | no | no |
| `ask_gapball` | Tamil | எந்த எழுத்து இல்ல? | `ta/ask_gapball.mp3` | curious | native speaker and teacher | no |
| `yes_gapball` | English | Yes! B, A, L, L. ball! | `en/yes_gapball.mp3` | excited | no | no |
| `ask_amma` | English | This is amma, mother. Which letter comes first? | `en/ask_amma.mp3` | curious | no | no |
| `ask_amma` | Tamil | இது அம்மா. முதல் எழுத்து எது? | `ta/ask_amma.mp3` | curious | native speaker and teacher | no |
| `yes_amma` | English | Yes! amma! | `en/yes_amma.mp3` | excited | no | no |
| `yes_amma` | Tamil | ஆமா! அ, அம்மா! | `ta/yes_amma.mp3` | excited | native speaker and teacher | no |
| `ask_aamai` | English | This is aamai, a turtle. Which letter comes first? | `en/ask_aamai.mp3` | curious | no | no |
| `ask_aamai` | Tamil | இது ஆமை. முதல் எழுத்து எது? | `ta/ask_aamai.mp3` | curious | native speaker and teacher | no |
| `yes_aamai` | English | Yes! aamai! | `en/yes_aamai.mp3` | excited | no | no |
| `yes_aamai` | Tamil | ஆமா! ஆ, ஆமை! | `ta/yes_aamai.mp3` | excited | native speaker and teacher | no |
| `ask_ilai` | English | This is ilai, a leaf. Which letter comes first? | `en/ask_ilai.mp3` | curious | no | no |
| `ask_ilai` | Tamil | இது இலை. முதல் எழுத்து எது? | `ta/ask_ilai.mp3` | curious | native speaker and teacher | no |
| `yes_ilai` | English | Yes! ilai! | `en/yes_ilai.mp3` | excited | no | no |
| `yes_ilai` | Tamil | ஆமா! இ, இலை! | `ta/yes_ilai.mp3` | excited | native speaker and teacher | no |
| `ask_oonjal` | English | This is oonjal, a swing. Which letter comes first? | `en/ask_oonjal.mp3` | curious | no | no |
| `ask_oonjal` | Tamil | இது ஊஞ்சல். முதல் எழுத்து எது? | `ta/ask_oonjal.mp3` | curious | native speaker and teacher | no |
| `yes_oonjal` | English | Yes! oonjal! | `en/yes_oonjal.mp3` | excited | no | no |
| `yes_oonjal` | Tamil | ஆமா! ஊ, ஊஞ்சல்! | `ta/yes_oonjal.mp3` | excited | native speaker and teacher | no |
| `ask_eni` | English | This is aeni, a ladder. Which letter comes first? | `en/ask_eni.mp3` | curious | no | no |
| `ask_eni` | Tamil | இது ஏணி. முதல் எழுத்து எது? | `ta/ask_eni.mp3` | curious | native speaker and teacher | no |
| `yes_eni` | English | Yes! aeni! | `en/yes_eni.mp3` | excited | no | no |
| `yes_eni` | Tamil | ஆமா! ஏ, ஏணி! | `ta/yes_eni.mp3` | excited | native speaker and teacher | no |
| `ask_odam` | English | This is odam, a boat. Which letter comes first? | `en/ask_odam.mp3` | curious | no | no |
| `ask_odam` | Tamil | இது ஓடம். முதல் எழுத்து எது? | `ta/ask_odam.mp3` | curious | native speaker and teacher | no |
| `yes_odam` | English | Yes! odam! | `en/yes_odam.mp3` | excited | no | no |
| `yes_odam` | Tamil | ஆமா! ஓ, ஓடம்! | `ta/yes_odam.mp3` | excited | native speaker and teacher | no |
| `tell_vowela` | English | This is a. amma, mother! | `en/tell_vowela.mp3` | calm | no | no |
| `tell_vowela` | Tamil | அ, அம்மா! | `ta/tell_vowela.mp3` | calm | native speaker and teacher | no |
| `tell_vowelaa` | English | This is aa. aamai, a turtle! | `en/tell_vowelaa.mp3` | calm | no | no |
| `tell_vowelaa` | Tamil | ஆ, ஆமை! | `ta/tell_vowelaa.mp3` | calm | native speaker and teacher | no |
| `tell_voweli` | English | This is i. ilai, a leaf! | `en/tell_voweli.mp3` | calm | no | no |
| `tell_voweli` | Tamil | இ, இலை! | `ta/tell_voweli.mp3` | calm | native speaker and teacher | no |
| `tell_vowelii` | English | This is ee. ee, a fly! | `en/tell_vowelii.mp3` | calm | no | no |
| `tell_vowelii` | Tamil | ஈ, ஈ! | `ta/tell_vowelii.mp3` | calm | native speaker and teacher | no |
| `tell_vowelu` | English | This is u. ulagam, the world! | `en/tell_vowelu.mp3` | calm | no | no |
| `tell_vowelu` | Tamil | உ, உலகம்! | `ta/tell_vowelu.mp3` | calm | native speaker and teacher | no |
| `tell_voweluu` | English | This is oo. oonjal, a swing! | `en/tell_voweluu.mp3` | calm | no | no |
| `tell_voweluu` | Tamil | ஊ, ஊஞ்சல்! | `ta/tell_voweluu.mp3` | calm | native speaker and teacher | no |
| `tell_vowele` | English | This is e. eli, a mouse! | `en/tell_vowele.mp3` | calm | no | no |
| `tell_vowele` | Tamil | எ, எலி! | `ta/tell_vowele.mp3` | calm | native speaker and teacher | no |
| `tell_vowelee` | English | This is ay. aeni, a ladder! | `en/tell_vowelee.mp3` | calm | no | no |
| `tell_vowelee` | Tamil | ஏ, ஏணி! | `ta/tell_vowelee.mp3` | calm | native speaker and teacher | no |
| `tell_vowelai` | English | This is ai. ainthu, five! | `en/tell_vowelai.mp3` | calm | no | no |
| `tell_vowelai` | Tamil | ஐ, ஐந்து! | `ta/tell_vowelai.mp3` | calm | native speaker and teacher | no |
| `tell_vowelo` | English | This is o. ottagam, a camel! | `en/tell_vowelo.mp3` | calm | no | no |
| `tell_vowelo` | Tamil | ஒ, ஒட்டகம்! | `ta/tell_vowelo.mp3` | calm | native speaker and teacher | no |
| `tell_voweloo` | English | This is oh. odam, a boat! | `en/tell_voweloo.mp3` | calm | no | no |
| `tell_voweloo` | Tamil | ஓ, ஓடம்! | `ta/tell_voweloo.mp3` | calm | native speaker and teacher | no |
| `tell_vowelau` | English | This is au. Avvaiyar, the poet! | `en/tell_vowelau.mp3` | calm | no | no |
| `tell_vowelau` | Tamil | ஔ, ஔவையார்! | `ta/tell_vowelau.mp3` | calm | native speaker and teacher | no |
| `tell_consik` | English | This is ik. thakkaali, a tomato! | `en/tell_consik.mp3` | calm | no | no |
| `tell_consik` | Tamil | இக். தக்காளி! | `ta/tell_consik.mp3` | calm | native speaker and teacher | no |
| `tell_consing` | English | This is ing. sangu, a conch! | `en/tell_consing.mp3` | calm | no | no |
| `tell_consing` | Tamil | இங். சங்கு! | `ta/tell_consing.mp3` | calm | native speaker and teacher | no |
| `tell_consich` | English | This is ich. elumichai, a lemon! | `en/tell_consich.mp3` | calm | no | no |
| `tell_consich` | Tamil | இச். எலுமிச்சை! | `ta/tell_consich.mp3` | calm | native speaker and teacher | no |
| `tell_consinj` | English | This is inj. oonjal, a swing! | `en/tell_consinj.mp3` | calm | no | no |
| `tell_consinj` | Tamil | இஞ். ஊஞ்சல்! | `ta/tell_consinj.mp3` | calm | native speaker and teacher | no |
| `tell_consit` | English | This is it. pattam, a kite! | `en/tell_consit.mp3` | calm | no | no |
| `tell_consit` | Tamil | இட். பட்டம்! | `ta/tell_consit.mp3` | calm | native speaker and teacher | no |
| `tell_consinn` | English | This is inn. kann, an eye! | `en/tell_consinn.mp3` | calm | no | no |
| `tell_consinn` | Tamil | இண். கண்! | `ta/tell_consinn.mp3` | calm | native speaker and teacher | no |
| `tell_consith` | English | This is ith. vaathu, a duck! | `en/tell_consith.mp3` | calm | no | no |
| `tell_consith` | Tamil | இத். வாத்து! | `ta/tell_consith.mp3` | calm | native speaker and teacher | no |
| `tell_consinth` | English | This is inth. panthu, a ball! | `en/tell_consinth.mp3` | calm | no | no |
| `tell_consinth` | Tamil | இந். பந்து! | `ta/tell_consinth.mp3` | calm | native speaker and teacher | no |
| `tell_consip` | English | This is ip. aappil, an apple! | `en/tell_consip.mp3` | calm | no | no |
| `tell_consip` | Tamil | இப். ஆப்பிள்! | `ta/tell_consip.mp3` | calm | native speaker and teacher | no |
| `tell_consim` | English | This is im. maram, a tree! | `en/tell_consim.mp3` | calm | no | no |
| `tell_consim` | Tamil | இம். மரம்! | `ta/tell_consim.mp3` | calm | native speaker and teacher | no |
| `tell_consiy` | English | This is iy. naai, a dog! | `en/tell_consiy.mp3` | calm | no | no |
| `tell_consiy` | Tamil | இய். நாய்! | `ta/tell_consiy.mp3` | calm | native speaker and teacher | no |
| `tell_consir` | English | This is ir. kaar, a car! | `en/tell_consir.mp3` | calm | no | no |
| `tell_consir` | Tamil | இர். கார்! | `ta/tell_consir.mp3` | calm | native speaker and teacher | no |
| `tell_consil` | English | This is il. pal, a tooth! | `en/tell_consil.mp3` | calm | no | no |
| `tell_consil` | Tamil | இல். பல்! | `ta/tell_consil.mp3` | calm | native speaker and teacher | no |
| `tell_consiv` | English | This is iv. sevvagam, a rectangle! | `en/tell_consiv.mp3` | calm | no | no |
| `tell_consiv` | Tamil | இவ். செவ்வகம்! | `ta/tell_consiv.mp3` | calm | native speaker and teacher | no |
| `tell_consizh` | English | This is izh. magizhchi, joy! | `en/tell_consizh.mp3` | calm | no | no |
| `tell_consizh` | Tamil | இழ். மகிழ்ச்சி! | `ta/tell_consizh.mp3` | calm | native speaker and teacher | no |
| `tell_consill` | English | This is ill. mullangi, a radish! | `en/tell_consill.mp3` | calm | no | no |
| `tell_consill` | Tamil | இள். முள்ளங்கி! | `ta/tell_consill.mp3` | calm | native speaker and teacher | no |
| `tell_consitr` | English | This is itr. naarkaali, a chair! | `en/tell_consitr.mp3` | calm | no | no |
| `tell_consitr` | Tamil | இற். நாற்காலி! | `ta/tell_consitr.mp3` | calm | native speaker and teacher | no |
| `tell_consin` | English | This is in. meen, a fish! | `en/tell_consin.mp3` | calm | no | no |
| `tell_consin` | Tamil | இன். மீன்! | `ta/tell_consin.mp3` | calm | native speaker and teacher | no |
| `ask_readmaram` | English | Which word is this? | `en/ask_readmaram.mp3` | curious | no | no |
| `ask_readmaram` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readmaram.mp3` | curious | native speaker and teacher | no |
| `yes_readmaram` | English | Yes! maram, a tree! | `en/yes_readmaram.mp3` | excited | no | no |
| `yes_readmaram` | Tamil | ஆமா! மரம்! | `ta/yes_readmaram.mp3` | excited | native speaker and teacher | no |
| `ask_readmeen` | English | Which word is this? | `en/ask_readmeen.mp3` | curious | no | no |
| `ask_readmeen` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readmeen.mp3` | curious | native speaker and teacher | no |
| `yes_readmeen` | English | Yes! meen, a fish! | `en/yes_readmeen.mp3` | excited | no | no |
| `yes_readmeen` | Tamil | ஆமா! மீன்! | `ta/yes_readmeen.mp3` | excited | native speaker and teacher | no |
| `ask_readnaai` | English | Which word is this? | `en/ask_readnaai.mp3` | curious | no | no |
| `ask_readnaai` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readnaai.mp3` | curious | native speaker and teacher | no |
| `yes_readnaai` | English | Yes! naai, a dog! | `en/yes_readnaai.mp3` | excited | no | no |
| `yes_readnaai` | Tamil | ஆமா! நாய்! | `ta/yes_readnaai.mp3` | excited | native speaker and teacher | no |
| `ask_readpandhu` | English | Which word is this? | `en/ask_readpandhu.mp3` | curious | no | no |
| `ask_readpandhu` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readpandhu.mp3` | curious | native speaker and teacher | no |
| `yes_readpandhu` | English | Yes! panthu, a ball! | `en/yes_readpandhu.mp3` | excited | no | no |
| `yes_readpandhu` | Tamil | ஆமா! பந்து! | `ta/yes_readpandhu.mp3` | excited | native speaker and teacher | no |
| `ask_readveedu` | English | Which word is this? | `en/ask_readveedu.mp3` | curious | no | no |
| `ask_readveedu` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readveedu.mp3` | curious | native speaker and teacher | no |
| `yes_readveedu` | English | Yes! veedu, a house! | `en/yes_readveedu.mp3` | excited | no | no |
| `yes_readveedu` | Tamil | ஆமா! வீடு! | `ta/yes_readveedu.mp3` | excited | native speaker and teacher | no |
| `ask_readpattam` | English | Which word is this? | `en/ask_readpattam.mp3` | curious | no | no |
| `ask_readpattam` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readpattam.mp3` | curious | native speaker and teacher | no |
| `yes_readpattam` | English | Yes! pattam, a kite! | `en/yes_readpattam.mp3` | excited | no | no |
| `yes_readpattam` | Tamil | ஆமா! பட்டம்! | `ta/yes_readpattam.mp3` | excited | native speaker and teacher | no |
| `ask_readyaanai` | English | Which word is this? | `en/ask_readyaanai.mp3` | curious | no | no |
| `ask_readyaanai` | Tamil | இந்த படத்துக்கு எந்த சொல்? | `ta/ask_readyaanai.mp3` | curious | native speaker and teacher | no |
| `yes_readyaanai` | English | Yes! yaanai, an elephant! | `en/yes_readyaanai.mp3` | excited | no | no |
| `yes_readyaanai` | Tamil | ஆமா! யானை! | `ta/yes_readyaanai.mp3` | excited | native speaker and teacher | no |
| `ask_circle` | English | Find the circle! | `en/ask_circle.mp3` | curious | no | no |
| `ask_circle` | Tamil | வட்டம் எங்க இருக்கு? | `ta/ask_circle.mp3` | curious | native speaker and teacher | no |
| `yes_circle` | English | Yes! A circle, round like a ball! | `en/yes_circle.mp3` | excited | no | no |
| `yes_circle` | Tamil | ஆமா! வட்டம், பந்து மாதிரி! | `ta/yes_circle.mp3` | excited | native speaker and teacher | no |
| `ask_triangle` | English | Find the triangle! | `en/ask_triangle.mp3` | curious | no | no |
| `ask_triangle` | Tamil | முக்கோணம் எங்க இருக்கு? | `ta/ask_triangle.mp3` | curious | native speaker and teacher | no |
| `yes_triangle` | English | Yes! That is a triangle! | `en/yes_triangle.mp3` | excited | no | no |
| `yes_triangle` | Tamil | ஆமா! அது தான் முக்கோணம்! | `ta/yes_triangle.mp3` | excited | native speaker and teacher | no |
| `ask_square` | English | Find the square! | `en/ask_square.mp3` | curious | no | no |
| `ask_square` | Tamil | சதுரம் எங்க இருக்கு? | `ta/ask_square.mp3` | curious | native speaker and teacher | no |
| `yes_square` | English | Yes! Four equal sides, a square! | `en/yes_square.mp3` | excited | no | no |
| `yes_square` | Tamil | ஆமா! நாலு பக்கமும் சமம், சதுரம்! | `ta/yes_square.mp3` | excited | native speaker and teacher | no |
| `ask_star` | English | Find the star! | `en/ask_star.mp3` | curious | no | no |
| `ask_star` | Tamil | நட்சத்திரம் எங்க இருக்கு? | `ta/ask_star.mp3` | curious | native speaker and teacher | no |
| `yes_star` | English | Yes! A star, just like you! | `en/yes_star.mp3` | excited | no | no |
| `yes_star` | Tamil | ஆமா! நட்சத்திரம், உன்னை மாதிரி! | `ta/yes_star.mp3` | excited | native speaker and teacher | no |
| `ask_rectangle` | English | Find the rectangle! | `en/ask_rectangle.mp3` | curious | no | no |
| `ask_rectangle` | Tamil | செவ்வகம் எங்க இருக்கு? | `ta/ask_rectangle.mp3` | curious | native speaker and teacher | no |
| `yes_rectangle` | English | Yes! A rectangle, like a door! | `en/yes_rectangle.mp3` | excited | no | no |
| `yes_rectangle` | Tamil | ஆமா! செவ்வகம், கதவு மாதிரி! | `ta/yes_rectangle.mp3` | excited | native speaker and teacher | no |
| `ask_corners` | English | Which shape has three corners? | `en/ask_corners.mp3` | curious | no | no |
| `ask_corners` | Tamil | மூணு மூலை இருக்குற வடிவம் எது? | `ta/ask_corners.mp3` | curious | native speaker and teacher | no |
| `yes_corners` | English | Yes! Three corners, a triangle! | `en/yes_corners.mp3` | excited | no | no |
| `yes_corners` | Tamil | ஆமா! மூணு மூலை, முக்கோணம்! | `ta/yes_corners.mp3` | excited | native speaker and teacher | no |
| `ask_heart` | English | Find the heart! | `en/ask_heart.mp3` | curious | no | no |
| `ask_heart` | Tamil | இதயம் எங்க இருக்கு? | `ta/ask_heart.mp3` | curious | native speaker and teacher | no |
| `yes_heart` | English | Yes! A heart, full of love! | `en/yes_heart.mp3` | excited | no | no |
| `yes_heart` | Tamil | ஆமா! இதயம், அன்பு நிறைய! | `ta/yes_heart.mp3` | excited | native speaker and teacher | no |
| `ask_oval` | English | Find the oval! | `en/ask_oval.mp3` | curious | no | no |
| `ask_oval` | Tamil | முட்டை வடிவம் எங்க இருக்கு? | `ta/ask_oval.mp3` | curious | native speaker and teacher | no |
| `yes_oval` | English | Yes! An oval, like an egg! | `en/yes_oval.mp3` | excited | no | no |
| `yes_oval` | Tamil | ஆமா! நீள்வட்டம், முட்டை மாதிரி! | `ta/yes_oval.mp3` | excited | native speaker and teacher | no |
| `ask_noside` | English | Which shape has no corner at all? | `en/ask_noside.mp3` | curious | no | no |
| `ask_noside` | Tamil | மூலையே இல்லாத வடிவம் எது? | `ta/ask_noside.mp3` | curious | native speaker and teacher | no |
| `yes_noside` | English | Yes! A circle has no corner! | `en/yes_noside.mp3` | excited | no | no |
| `yes_noside` | Tamil | ஆமா! வட்டத்துக்கு மூலையே இல்ல! | `ta/yes_noside.mp3` | excited | native speaker and teacher | no |
| `ask_foursides` | English | Which shape has four sides? | `en/ask_foursides.mp3` | curious | no | no |
| `ask_foursides` | Tamil | நாலு பக்கம் இருக்குற வடிவம் எது? | `ta/ask_foursides.mp3` | curious | native speaker and teacher | no |
| `yes_foursides` | English | Yes! A square has four sides! | `en/yes_foursides.mp3` | excited | no | no |
| `yes_foursides` | Tamil | ஆமா! சதுரத்துக்கு நாலு பக்கம்! | `ta/yes_foursides.mp3` | excited | native speaker and teacher | no |
| `ask_hexagon` | English | Which shape has six sides? | `en/ask_hexagon.mp3` | curious | no | no |
| `ask_hexagon` | Tamil | ஆறு பக்கம் இருக்குற வடிவம் எது? | `ta/ask_hexagon.mp3` | curious | native speaker and teacher | no |
| `yes_hexagon` | English | Yes! A hexagon, like a honeycomb! | `en/yes_hexagon.mp3` | excited | no | no |
| `yes_hexagon` | Tamil | ஆமா! அறுங்கோணம், தேன்கூடு மாதிரி! | `ta/yes_hexagon.mp3` | excited | native speaker and teacher | no |
| `ask_longsides` | English | Which has two long sides and two short sides? | `en/ask_longsides.mp3` | curious | no | no |
| `ask_longsides` | Tamil | ரெண்டு நீளமான பக்கம், ரெண்டு சின்ன பக்கம். எது? | `ta/ask_longsides.mp3` | curious | native speaker and teacher | no |
| `yes_longsides` | English | Yes! That is a rectangle! | `en/yes_longsides.mp3` | excited | no | no |
| `yes_longsides` | Tamil | ஆமா! அது தான் செவ்வகம்! | `ta/yes_longsides.mp3` | excited | native speaker and teacher | no |
| `ask_moon` | English | Find the moon! | `en/ask_moon.mp3` | curious | no | no |
| `ask_moon` | Tamil | நிலா எங்க இருக்கு? | `ta/ask_moon.mp3` | curious | native speaker and teacher | no |
| `yes_moon` | English | Yes! The moon, up in the sky! | `en/yes_moon.mp3` | excited | no | no |
| `yes_moon` | Tamil | ஆமா! வானத்துல இருக்குற நிலா! | `ta/yes_moon.mp3` | excited | native speaker and teacher | no |
| `ask_diamond` | English | Find the diamond! | `en/ask_diamond.mp3` | curious | no | no |
| `ask_diamond` | Tamil | சாய்சதுரம் எங்க இருக்கு? | `ta/ask_diamond.mp3` | curious | native speaker and teacher | no |
| `yes_diamond` | English | Yes! A diamond, like a kite! | `en/yes_diamond.mp3` | excited | no | no |
| `yes_diamond` | Tamil | ஆமா! சாய்சதுரம், பட்டம் மாதிரி! | `ta/yes_diamond.mp3` | excited | native speaker and teacher | no |
| `ask_pentagon` | English | Which shape has five sides? | `en/ask_pentagon.mp3` | curious | no | no |
| `ask_pentagon` | Tamil | அஞ்சு பக்கம் இருக்குற வடிவம் எது? | `ta/ask_pentagon.mp3` | curious | native speaker and teacher | no |
| `yes_pentagon` | English | Yes! Five sides, a pentagon! | `en/yes_pentagon.mp3` | excited | no | no |
| `yes_pentagon` | Tamil | ஆமா! அஞ்சு பக்கம், ஐங்கோணம்! | `ta/yes_pentagon.mp3` | excited | native speaker and teacher | no |
| `tell_colourred` | English | Red, like a tomato! | `en/tell_colourred.mp3` | calm | no | no |
| `tell_colourred` | Tamil | சிவப்பு, தக்காளி மாதிரி! | `ta/tell_colourred.mp3` | calm | native speaker and teacher | no |
| `tell_colouryellow` | English | Yellow, like a banana! | `en/tell_colouryellow.mp3` | calm | no | no |
| `tell_colouryellow` | Tamil | மஞ்சள், வாழைப்பழம் மாதிரி! | `ta/tell_colouryellow.mp3` | calm | native speaker and teacher | no |
| `tell_colourgreen` | English | Green, like a leaf! | `en/tell_colourgreen.mp3` | calm | no | no |
| `tell_colourgreen` | Tamil | பச்சை, இலை மாதிரி! | `ta/tell_colourgreen.mp3` | calm | native speaker and teacher | no |
| `tell_colourblue` | English | Blue, like the sky! | `en/tell_colourblue.mp3` | calm | no | no |
| `tell_colourblue` | Tamil | நீலம், வானம் மாதிரி! | `ta/tell_colourblue.mp3` | calm | native speaker and teacher | no |
| `tell_colourorange` | English | Orange, like a carrot! | `en/tell_colourorange.mp3` | calm | no | no |
| `tell_colourorange` | Tamil | ஆரஞ்சு, கேரட் மாதிரி! | `ta/tell_colourorange.mp3` | calm | native speaker and teacher | no |
| `tell_colourblack` | English | Black, like a crow! | `en/tell_colourblack.mp3` | calm | no | no |
| `tell_colourblack` | Tamil | கருப்பு, காக்கா மாதிரி! | `ta/tell_colourblack.mp3` | calm | native speaker and teacher | no |
| `tell_colourwhite` | English | White, like your teeth! | `en/tell_colourwhite.mp3` | calm | no | no |
| `tell_colourwhite` | Tamil | வெள்ளை, உன் பல் மாதிரி! | `ta/tell_colourwhite.mp3` | calm | native speaker and teacher | no |
| `tell_colourpink` | English | Pink, like this flower! | `en/tell_colourpink.mp3` | calm | no | no |
| `tell_colourpink` | Tamil | ரோஸ், இந்த பூ மாதிரி! | `ta/tell_colourpink.mp3` | calm | native speaker and teacher | no |
| `tell_colourpurple` | English | Purple, like a brinjal! | `en/tell_colourpurple.mp3` | calm | no | no |
| `tell_colourpurple` | Tamil | ஊதா, கத்திரிக்காய் மாதிரி! | `ta/tell_colourpurple.mp3` | calm | native speaker and teacher | no |
| `tell_colourbrown` | English | Brown, like a coconut! | `en/tell_colourbrown.mp3` | calm | no | no |
| `tell_colourbrown` | Tamil | பழுப்பு, தேங்காய் மாதிரி! | `ta/tell_colourbrown.mp3` | calm | native speaker and teacher | no |
| `ask_colouroflemon` | English | What colour is the lemon? | `en/ask_colouroflemon.mp3` | curious | no | no |
| `ask_colouroflemon` | Tamil | எலுமிச்சை என்ன நிறம்? | `ta/ask_colouroflemon.mp3` | curious | native speaker and teacher | no |
| `yes_colouroflemon` | English | Yes! A lemon is yellow! | `en/yes_colouroflemon.mp3` | excited | no | no |
| `yes_colouroflemon` | Tamil | ஆமா! எலுமிச்சை மஞ்சள்! | `ta/yes_colouroflemon.mp3` | excited | native speaker and teacher | no |
| `ask_colourofelephant` | English | What colour is the elephant? | `en/ask_colourofelephant.mp3` | curious | no | no |
| `ask_colourofelephant` | Tamil | யானை என்ன நிறம்? | `ta/ask_colourofelephant.mp3` | curious | native speaker and teacher | no |
| `yes_colourofelephant` | English | Yes! An elephant is grey! | `en/yes_colourofelephant.mp3` | excited | no | no |
| `yes_colourofelephant` | Tamil | ஆமா! யானை சாம்பல் நிறம்! | `ta/yes_colourofelephant.mp3` | excited | native speaker and teacher | no |
| `ask_colouroffrog` | English | What colour is this frog? | `en/ask_colouroffrog.mp3` | curious | no | no |
| `ask_colouroffrog` | Tamil | இந்த தவளை என்ன நிறம்? | `ta/ask_colouroffrog.mp3` | curious | native speaker and teacher | no |
| `yes_colouroffrog` | English | Yes! The frog is green! | `en/yes_colouroffrog.mp3` | excited | no | no |
| `yes_colouroffrog` | Tamil | ஆமா! தவளை பச்சை! | `ta/yes_colouroffrog.mp3` | excited | native speaker and teacher | no |
| `ask_mixgreen` | English | Mix blue and yellow. What do you get? | `en/ask_mixgreen.mp3` | curious | no | no |
| `ask_mixgreen` | Tamil | நீலமும் மஞ்சளும் கலந்தா என்ன வரும்? | `ta/ask_mixgreen.mp3` | curious | native speaker and teacher | no |
| `yes_mixgreen` | English | Yes! Blue and yellow make green! | `en/yes_mixgreen.mp3` | excited | no | no |
| `yes_mixgreen` | Tamil | ஆமா! நீலமும் மஞ்சளும் பச்சை! | `ta/yes_mixgreen.mp3` | excited | native speaker and teacher | no |
| `ask_mixorange` | English | Mix red and yellow. What do you get? | `en/ask_mixorange.mp3` | curious | no | no |
| `ask_mixorange` | Tamil | சிவப்பும் மஞ்சளும் கலந்தா என்ன வரும்? | `ta/ask_mixorange.mp3` | curious | native speaker and teacher | no |
| `yes_mixorange` | English | Yes! Red and yellow make orange! | `en/yes_mixorange.mp3` | excited | no | no |
| `yes_mixorange` | Tamil | ஆமா! சிவப்பும் மஞ்சளும் ஆரஞ்சு! | `ta/yes_mixorange.mp3` | excited | native speaker and teacher | no |
| `ask_mixpink` | English | Mix red and white. What do you get? | `en/ask_mixpink.mp3` | curious | no | no |
| `ask_mixpink` | Tamil | சிவப்பும் வெள்ளையும் கலந்தா என்ன வரும்? | `ta/ask_mixpink.mp3` | curious | native speaker and teacher | no |
| `yes_mixpink` | English | Yes! Red and white make pink! | `en/yes_mixpink.mp3` | excited | no | no |
| `yes_mixpink` | Tamil | ஆமா! சிவப்பும் வெள்ளையும் ரோஸ்! | `ta/yes_mixpink.mp3` | excited | native speaker and teacher | no |
| `ask_mixpurple` | English | Mix red and blue. What do you get? | `en/ask_mixpurple.mp3` | curious | no | no |
| `ask_mixpurple` | Tamil | சிவப்பும் நீலமும் கலந்தா என்ன வரும்? | `ta/ask_mixpurple.mp3` | curious | native speaker and teacher | no |
| `yes_mixpurple` | English | Yes! Red and blue make purple! | `en/yes_mixpurple.mp3` | excited | no | no |
| `yes_mixpurple` | Tamil | ஆமா! சிவப்பும் நீலமும் ஊதா! | `ta/yes_mixpurple.mp3` | excited | native speaker and teacher | no |
| `tell_seebanana` | English | This is a banana! | `en/tell_seebanana.mp3` | calm | no | no |
| `tell_seebanana` | Tamil | இது வாழைப்பழம்! | `ta/tell_seebanana.mp3` | calm | native speaker and teacher | no |
| `tell_seeapple` | English | This is an apple! | `en/tell_seeapple.mp3` | calm | no | no |
| `tell_seeapple` | Tamil | இது ஆப்பிள்! | `ta/tell_seeapple.mp3` | calm | native speaker and teacher | no |
| `tell_seemango` | English | This is a mango! | `en/tell_seemango.mp3` | calm | no | no |
| `tell_seemango` | Tamil | இது மாம்பழம்! | `ta/tell_seemango.mp3` | calm | native speaker and teacher | no |
| `tell_seeorange` | English | This is an orange! | `en/tell_seeorange.mp3` | calm | no | no |
| `tell_seeorange` | Tamil | இது ஆரஞ்சு! | `ta/tell_seeorange.mp3` | calm | native speaker and teacher | no |
| `tell_seegrapes` | English | These are grapes! | `en/tell_seegrapes.mp3` | calm | no | no |
| `tell_seegrapes` | Tamil | இது திராட்சை! | `ta/tell_seegrapes.mp3` | calm | native speaker and teacher | no |
| `tell_seecoconut` | English | This is a coconut! | `en/tell_seecoconut.mp3` | calm | no | no |
| `tell_seecoconut` | Tamil | இது தேங்காய்! | `ta/tell_seecoconut.mp3` | calm | native speaker and teacher | no |
| `tell_seetomato` | English | This is a tomato! | `en/tell_seetomato.mp3` | calm | no | no |
| `tell_seetomato` | Tamil | இது தக்காளி! | `ta/tell_seetomato.mp3` | calm | native speaker and teacher | no |
| `tell_seecarrot` | English | This is a carrot! | `en/tell_seecarrot.mp3` | calm | no | no |
| `tell_seecarrot` | Tamil | இது கேரட்! | `ta/tell_seecarrot.mp3` | calm | native speaker and teacher | no |
| `tell_seebrinjal` | English | This is a brinjal! | `en/tell_seebrinjal.mp3` | calm | no | no |
| `tell_seebrinjal` | Tamil | இது கத்திரிக்காய்! | `ta/tell_seebrinjal.mp3` | calm | native speaker and teacher | no |
| `tell_seeonion` | English | This is an onion! | `en/tell_seeonion.mp3` | calm | no | no |
| `tell_seeonion` | Tamil | இது வெங்காயம்! | `ta/tell_seeonion.mp3` | calm | native speaker and teacher | no |
| `ask_vegetable` | English | Which one is a vegetable? | `en/ask_vegetable.mp3` | curious | no | no |
| `ask_vegetable` | Tamil | இதுல காய் எது? | `ta/ask_vegetable.mp3` | curious | native speaker and teacher | no |
| `yes_vegetable` | English | Yes! A brinjal is a vegetable! | `en/yes_vegetable.mp3` | excited | no | no |
| `yes_vegetable` | Tamil | ஆமா! கத்திரிக்காய் ஒரு காய்! | `ta/yes_vegetable.mp3` | excited | native speaker and teacher | no |
| `ask_fruit` | English | Which one is a fruit? | `en/ask_fruit.mp3` | curious | no | no |
| `ask_fruit` | Tamil | இதுல பழம் எது? | `ta/ask_fruit.mp3` | curious | native speaker and teacher | no |
| `yes_fruit` | English | Yes! A banana is a fruit! | `en/yes_fruit.mp3` | excited | no | no |
| `yes_fruit` | Tamil | ஆமா! வாழைப்பழம் ஒரு பழம்! | `ta/yes_fruit.mp3` | excited | native speaker and teacher | no |
| `ask_underground` | English | Which one grows under the ground? | `en/ask_underground.mp3` | curious | no | no |
| `ask_underground` | Tamil | மண்ணுக்கு அடியில விளையுறது எது? | `ta/ask_underground.mp3` | curious | native speaker and teacher | no |
| `yes_underground` | English | Yes! Carrots grow under the ground! | `en/yes_underground.mp3` | excited | no | no |
| `yes_underground` | Tamil | ஆமா! கேரட் மண்ணுக்கு அடியில விளையும்! | `ta/yes_underground.mp3` | excited | native speaker and teacher | no |
| `ask_sour` | English | Which one tastes sour? | `en/ask_sour.mp3` | curious | no | no |
| `ask_sour` | Tamil | புளிப்பா இருக்குறது எது? | `ta/ask_sour.mp3` | curious | native speaker and teacher | no |
| `yes_sour` | English | Yes! A lemon is sour! | `en/yes_sour.mp3` | excited | no | no |
| `yes_sour` | Tamil | ஆமா! எலுமிச்சை புளிக்கும்! | `ta/yes_sour.mp3` | excited | native speaker and teacher | no |
| `ask_water` | English | Which one has water inside to drink? | `en/ask_water.mp3` | curious | no | no |
| `ask_water` | Tamil | உள்ள குடிக்க தண்ணி இருக்குறது எது? | `ta/ask_water.mp3` | curious | native speaker and teacher | no |
| `yes_water` | English | Yes! There is water in a coconut! | `en/yes_water.mp3` | excited | no | no |
| `yes_water` | Tamil | ஆமா! தேங்காய்க்குள்ள தண்ணி இருக்கும்! | `ta/yes_water.mp3` | excited | native speaker and teacher | no |
| `ask_tears` | English | Which one brings tears when you cut it? | `en/ask_tears.mp3` | curious | no | no |
| `ask_tears` | Tamil | வெட்டும்போது கண்ணுல தண்ணி வர வைக்கிறது எது? | `ta/ask_tears.mp3` | curious | native speaker and teacher | no |
| `yes_tears` | English | Yes! Onions make our eyes water! | `en/yes_tears.mp3` | excited | no | no |
| `yes_tears` | Tamil | ஆமா! வெங்காயம்! | `ta/yes_tears.mp3` | excited | native speaker and teacher | no |
| `tell_seecow` | English | This is a cow! | `en/tell_seecow.mp3` | calm | no | no |
| `tell_seecow` | Tamil | இது பசு! | `ta/tell_seecow.mp3` | calm | native speaker and teacher | no |
| `tell_seedog` | English | This is a dog! | `en/tell_seedog.mp3` | calm | no | no |
| `tell_seedog` | Tamil | இது நாய்! | `ta/tell_seedog.mp3` | calm | native speaker and teacher | no |
| `tell_seecat` | English | This is a cat! | `en/tell_seecat.mp3` | calm | no | no |
| `tell_seecat` | Tamil | இது பூனை! | `ta/tell_seecat.mp3` | calm | native speaker and teacher | no |
| `tell_seeelephant` | English | This is an elephant! | `en/tell_seeelephant.mp3` | calm | no | no |
| `tell_seeelephant` | Tamil | இது யானை! | `ta/tell_seeelephant.mp3` | calm | native speaker and teacher | no |
| `tell_seelion` | English | This is a lion! | `en/tell_seelion.mp3` | calm | no | no |
| `tell_seelion` | Tamil | இது சிங்கம்! | `ta/tell_seelion.mp3` | calm | native speaker and teacher | no |
| `tell_seehen` | English | This is a hen! | `en/tell_seehen.mp3` | calm | no | no |
| `tell_seehen` | Tamil | இது கோழி! | `ta/tell_seehen.mp3` | calm | native speaker and teacher | no |
| `tell_seeduck` | English | This is a duck! | `en/tell_seeduck.mp3` | calm | no | no |
| `tell_seeduck` | Tamil | இது வாத்து! | `ta/tell_seeduck.mp3` | calm | native speaker and teacher | no |
| `tell_seemonkey` | English | This is a monkey! | `en/tell_seemonkey.mp3` | calm | no | no |
| `tell_seemonkey` | Tamil | இது குரங்கு! | `ta/tell_seemonkey.mp3` | calm | native speaker and teacher | no |
| `tell_seefrog` | English | This is a frog! | `en/tell_seefrog.mp3` | calm | no | no |
| `tell_seefrog` | Tamil | இது தவளை! | `ta/tell_seefrog.mp3` | calm | native speaker and teacher | no |
| `tell_seefish` | English | This is a fish! | `en/tell_seefish.mp3` | calm | no | no |
| `tell_seefish` | Tamil | இது மீன்! | `ta/tell_seefish.mp3` | calm | native speaker and teacher | no |
| `ask_sayscow` | English | Who says "moo"? | `en/ask_sayscow.mp3` | curious | no | no |
| `ask_sayscow` | Tamil | "ம்மா"ன்னு கத்துறது யாரு? | `ta/ask_sayscow.mp3` | curious | native speaker and teacher | no |
| `yes_sayscow` | English | Yes! The cow says moo! | `en/yes_sayscow.mp3` | excited | no | no |
| `yes_sayscow` | Tamil | ஆமா! பசு! ம்மா! | `ta/yes_sayscow.mp3` | excited | native speaker and teacher | no |
| `ask_saysdog` | English | Who says "bow-wow"? | `en/ask_saysdog.mp3` | curious | no | no |
| `ask_saysdog` | Tamil | "லொள் லொள்"னு குரைக்கிறது யாரு? | `ta/ask_saysdog.mp3` | curious | native speaker and teacher | no |
| `yes_saysdog` | English | Yes! The dog says bow-wow! | `en/yes_saysdog.mp3` | excited | no | no |
| `yes_saysdog` | Tamil | ஆமா! நாய்! லொள் லொள்! | `ta/yes_saysdog.mp3` | excited | native speaker and teacher | no |
| `ask_sayscat` | English | Who says "meow"? | `en/ask_sayscat.mp3` | curious | no | no |
| `ask_sayscat` | Tamil | "மியாவ்"னு கத்துறது யாரு? | `ta/ask_sayscat.mp3` | curious | native speaker and teacher | no |
| `yes_sayscat` | English | Yes! The cat says meow! | `en/yes_sayscat.mp3` | excited | no | no |
| `yes_sayscat` | Tamil | ஆமா! பூனை! மியாவ்! | `ta/yes_sayscat.mp3` | excited | native speaker and teacher | no |
| `ask_saysduck` | English | Who says "quack"? | `en/ask_saysduck.mp3` | curious | no | no |
| `ask_saysduck` | Tamil | "குவாக் குவாக்"னு கத்துறது யாரு? | `ta/ask_saysduck.mp3` | curious | native speaker and teacher | no |
| `yes_saysduck` | English | Yes! The duck says quack! | `en/yes_saysduck.mp3` | excited | no | no |
| `yes_saysduck` | Tamil | ஆமா! வாத்து! குவாக் குவாக்! | `ta/yes_saysduck.mp3` | excited | native speaker and teacher | no |
| `ask_sayscrow` | English | Who says "caw, caw"? | `en/ask_sayscrow.mp3` | curious | no | no |
| `ask_sayscrow` | Tamil | "கா கா"ன்னு கத்துறது யாரு? | `ta/ask_sayscrow.mp3` | curious | native speaker and teacher | no |
| `yes_sayscrow` | English | Yes! The crow says caw! | `en/yes_sayscrow.mp3` | excited | no | no |
| `yes_sayscrow` | Tamil | ஆமா! காக்கா! கா கா! | `ta/yes_sayscrow.mp3` | excited | native speaker and teacher | no |
| `ask_sayslion` | English | Who roars very loudly? | `en/ask_sayslion.mp3` | curious | no | no |
| `ask_sayslion` | Tamil | சத்தமா கர்ஜிக்கிறது யாரு? | `ta/ask_sayslion.mp3` | curious | native speaker and teacher | no |
| `yes_sayslion` | English | Yes! The lion roars! | `en/yes_sayslion.mp3` | excited | no | no |
| `yes_sayslion` | Tamil | ஆமா! சிங்கம்! கர்ர்ர்! | `ta/yes_sayslion.mp3` | excited | native speaker and teacher | no |
| `ask_inwater` | English | Who lives in the water? | `en/ask_inwater.mp3` | curious | no | no |
| `ask_inwater` | Tamil | தண்ணிக்குள்ள வாழுறது யாரு? | `ta/ask_inwater.mp3` | curious | native speaker and teacher | no |
| `yes_inwater` | English | Yes! Fish live in the water! | `en/yes_inwater.mp3` | excited | no | no |
| `yes_inwater` | Tamil | ஆமா! மீன் தண்ணிக்குள்ள வாழும்! | `ta/yes_inwater.mp3` | excited | native speaker and teacher | no |
| `ask_flies` | English | Who can fly? | `en/ask_flies.mp3` | curious | no | no |
| `ask_flies` | Tamil | வானத்துல பறக்குறது யாரு? | `ta/ask_flies.mp3` | curious | native speaker and teacher | no |
| `yes_flies` | English | Yes! The crow can fly! | `en/yes_flies.mp3` | excited | no | no |
| `yes_flies` | Tamil | ஆமா! காக்கா பறக்கும்! | `ta/yes_flies.mp3` | excited | native speaker and teacher | no |
| `ask_shell` | English | Who carries a hard shell? | `en/ask_shell.mp3` | curious | no | no |
| `ask_shell` | Tamil | முதுகுல ஓடு இருக்குறது யாருக்கு? | `ta/ask_shell.mp3` | curious | native speaker and teacher | no |
| `yes_shell` | English | Yes! The turtle has a shell! | `en/yes_shell.mp3` | excited | no | no |
| `yes_shell` | Tamil | ஆமா! ஆமைக்கு முதுகுல ஓடு இருக்கு! | `ta/yes_shell.mp3` | excited | native speaker and teacher | no |
| `ask_biggest` | English | Which is the biggest animal on land? | `en/ask_biggest.mp3` | curious | no | no |
| `ask_biggest` | Tamil | நிலத்துல வாழுற பெரிய விலங்கு எது? | `ta/ask_biggest.mp3` | curious | native speaker and teacher | no |
| `yes_biggest` | English | Yes! The elephant is the biggest! | `en/yes_biggest.mp3` | excited | no | no |
| `yes_biggest` | Tamil | ஆமா! யானை தான் ரொம்ப பெருசு! | `ta/yes_biggest.mp3` | excited | native speaker and teacher | no |
| `ask_milk` | English | Who gives us milk? | `en/ask_milk.mp3` | curious | no | no |
| `ask_milk` | Tamil | நமக்கு பால் குடுக்குறது யாரு? | `ta/ask_milk.mp3` | curious | native speaker and teacher | no |
| `yes_milk` | English | Yes! The cow gives us milk! | `en/yes_milk.mp3` | excited | no | no |
| `yes_milk` | Tamil | ஆமா! பசு பால் குடுக்கும்! | `ta/yes_milk.mp3` | excited | native speaker and teacher | no |
| `ask_stripes` | English | Who has black and white stripes? | `en/ask_stripes.mp3` | curious | no | no |
| `ask_stripes` | Tamil | கருப்பு வெள்ளை கோடு இருக்குறது யாருக்கு? | `ta/ask_stripes.mp3` | curious | native speaker and teacher | no |
| `yes_stripes` | English | Yes! The zebra has stripes! | `en/yes_stripes.mp3` | excited | no | no |
| `yes_stripes` | Tamil | ஆமா! வரிக்குதிரைக்கு! | `ta/yes_stripes.mp3` | excited | native speaker and teacher | no |
| `tell_seechair` | English | This is a chair! | `en/tell_seechair.mp3` | calm | no | no |
| `tell_seechair` | Tamil | இது நாற்காலி! | `ta/tell_seechair.mp3` | calm | native speaker and teacher | no |
| `tell_seecup` | English | This is a cup! | `en/tell_seecup.mp3` | calm | no | no |
| `tell_seecup` | Tamil | இது கப்! | `ta/tell_seecup.mp3` | calm | native speaker and teacher | no |
| `tell_seebook` | English | This is a book! | `en/tell_seebook.mp3` | calm | no | no |
| `tell_seebook` | Tamil | இது புத்தகம்! | `ta/tell_seebook.mp3` | calm | native speaker and teacher | no |
| `tell_seekey` | English | This is a key! | `en/tell_seekey.mp3` | calm | no | no |
| `tell_seekey` | Tamil | இது சாவி! | `ta/tell_seekey.mp3` | calm | native speaker and teacher | no |
| `tell_seespoon` | English | This is a spoon! | `en/tell_seespoon.mp3` | calm | no | no |
| `tell_seespoon` | Tamil | இது கரண்டி! | `ta/tell_seespoon.mp3` | calm | native speaker and teacher | no |
| `tell_seebell` | English | This is a bell! | `en/tell_seebell.mp3` | calm | no | no |
| `tell_seebell` | Tamil | இது மணி! | `ta/tell_seebell.mp3` | calm | native speaker and teacher | no |
| `tell_seeumbrella` | English | This is an umbrella! | `en/tell_seeumbrella.mp3` | calm | no | no |
| `tell_seeumbrella` | Tamil | இது குடை! | `ta/tell_seeumbrella.mp3` | calm | native speaker and teacher | no |
| `tell_seelamp` | English | This is a lamp! | `en/tell_seelamp.mp3` | calm | no | no |
| `tell_seelamp` | Tamil | இது விளக்கு! | `ta/tell_seelamp.mp3` | calm | native speaker and teacher | no |
| `tell_seewatch` | English | This is a watch! | `en/tell_seewatch.mp3` | calm | no | no |
| `tell_seewatch` | Tamil | இது கைக்கடிகாரம்! | `ta/tell_seewatch.mp3` | calm | native speaker and teacher | no |
| `tell_seepencil` | English | This is a pencil! | `en/tell_seepencil.mp3` | calm | no | no |
| `tell_seepencil` | Tamil | இது பென்சில்! | `ta/tell_seepencil.mp3` | calm | native speaker and teacher | no |
| `ask_write` | English | What do we write with? | `en/ask_write.mp3` | curious | no | no |
| `ask_write` | Tamil | எதால எழுதுவோம்? | `ta/ask_write.mp3` | curious | native speaker and teacher | no |
| `yes_write` | English | Yes! We write with a pencil! | `en/yes_write.mp3` | excited | no | no |
| `yes_write` | Tamil | ஆமா! பென்சிலால எழுதுவோம்! | `ta/yes_write.mp3` | excited | native speaker and teacher | no |
| `ask_rain` | English | What keeps us dry in the rain? | `en/ask_rain.mp3` | curious | no | no |
| `ask_rain` | Tamil | மழையில நனையாம இருக்க எது வேணும்? | `ta/ask_rain.mp3` | curious | native speaker and teacher | no |
| `yes_rain` | English | Yes! An umbrella keeps us dry! | `en/yes_rain.mp3` | excited | no | no |
| `yes_rain` | Tamil | ஆமா! குடை வேணும்! | `ta/yes_rain.mp3` | excited | native speaker and teacher | no |
| `ask_lock` | English | What opens a lock? | `en/ask_lock.mp3` | curious | no | no |
| `ask_lock` | Tamil | பூட்டை எதால திறப்போம்? | `ta/ask_lock.mp3` | curious | native speaker and teacher | no |
| `yes_lock` | English | Yes! A key opens a lock! | `en/yes_lock.mp3` | excited | no | no |
| `yes_lock` | Tamil | ஆமா! சாவியால திறப்போம்! | `ta/yes_lock.mp3` | excited | native speaker and teacher | no |
| `ask_time` | English | What tells us the time? | `en/ask_time.mp3` | curious | no | no |
| `ask_time` | Tamil | மணி என்னன்னு எது சொல்லும்? | `ta/ask_time.mp3` | curious | native speaker and teacher | no |
| `yes_time` | English | Yes! A watch tells the time! | `en/yes_time.mp3` | excited | no | no |
| `yes_time` | Tamil | ஆமா! கைக்கடிகாரம் சொல்லும்! | `ta/yes_time.mp3` | excited | native speaker and teacher | no |
| `ask_light` | English | What gives light in the dark? | `en/ask_light.mp3` | curious | no | no |
| `ask_light` | Tamil | இருட்டுல வெளிச்சம் தர்றது எது? | `ta/ask_light.mp3` | curious | native speaker and teacher | no |
| `yes_light` | English | Yes! A lamp gives light! | `en/yes_light.mp3` | excited | no | no |
| `yes_light` | Tamil | ஆமா! விளக்கு வெளிச்சம் தரும்! | `ta/yes_light.mp3` | excited | native speaker and teacher | no |
| `ask_sit` | English | What do we sit on? | `en/ask_sit.mp3` | curious | no | no |
| `ask_sit` | Tamil | எது மேல உட்காருவோம்? | `ta/ask_sit.mp3` | curious | native speaker and teacher | no |
| `yes_sit` | English | Yes! We sit on a chair! | `en/yes_sit.mp3` | excited | no | no |
| `yes_sit` | Tamil | ஆமா! நாற்காலி மேல உட்காருவோம்! | `ta/yes_sit.mp3` | excited | native speaker and teacher | no |
| `ask_story` | English | Where do we read stories? | `en/ask_story.mp3` | curious | no | no |
| `ask_story` | Tamil | கதை எதுல படிப்போம்? | `ta/ask_story.mp3` | curious | native speaker and teacher | no |
| `yes_story` | English | Yes! We read stories in a book! | `en/yes_story.mp3` | excited | no | no |
| `yes_story` | Tamil | ஆமா! புத்தகத்துல படிப்போம்! | `ta/yes_story.mp3` | excited | native speaker and teacher | no |

## Wall Volley

Folder: `apps/web/src/games/wall-volley/art/voice/<en or ta>/`

| Key | Language | Spoken text | File | Style | Needs a check | Recorded |
| --- | --- | --- | --- | --- | --- | --- |
| `stepIn` | English | Step in front of the camera! | `en/stepIn.mp3` | calm | no | no |
| `stepIn` | Tamil | கேமரா முன்னாடி வாங்க! | `ta/stepIn.mp3` | calm | native speaker | no |
| `holdStill` | English | Stand still. | `en/holdStill.mp3` | calm | no | no |
| `holdStill` | Tamil | அசையாம நில்லுங்க. | `ta/holdStill.mp3` | calm | native speaker | no |
| `stepBack` | English | Step back a little. | `en/stepBack.mp3` | calm | no | no |
| `stepBack` | Tamil | கொஞ்சம் பின்னாடி போங்க. | `ta/stepBack.mp3` | calm | native speaker | no |
| `comeCloser` | English | Come a little closer. | `en/comeCloser.mp3` | calm | no | no |
| `comeCloser` | Tamil | கொஞ்சம் கிட்ட வாங்க. | `ta/comeCloser.mp3` | calm | native speaker | no |
| `raiseHand` | English | Raise one hand to start! | `en/raiseHand.mp3` | calm | no | no |
| `raiseHand` | Tamil | ஆரம்பிக்க ஒரு கையை தூக்குங்க! | `ta/raiseHand.mp3` | calm | native speaker | no |
| `check` | English | Let's see how high you reach! | `en/check.mp3` | encouraging | no | no |
| `check` | Tamil | நீங்க எவ்ளோ உயரம்னு பார்க்கலாம்! | `ta/check.mp3` | encouraging | native speaker | no |
| `practice` | English | Let's practise first! | `en/practice.mp3` | encouraging | no | no |
| `practice` | Tamil | முதல்ல பழகலாம்! | `ta/practice.mp3` | encouraging | native speaker | no |
| `teachBump` | English | Join both hands, down low! | `en/teachBump.mp3` | calm | no | no |
| `teachBump` | Tamil | ரெண்டு கையையும் கீழ சேர்த்து வைங்க! | `ta/teachBump.mp3` | calm | native speaker | no |
| `teachSet` | English | Put both hands up high! | `en/teachSet.mp3` | calm | no | no |
| `teachSet` | Tamil | ரெண்டு கையையும் மேல தூக்குங்க! | `ta/teachSet.mp3` | calm | native speaker | no |
| `teachDig` | English | Squat down low! | `en/teachDig.mp3` | calm | no | no |
| `teachDig` | Tamil | கீழ உட்காருங்க! | `ta/teachDig.mp3` | calm | native speaker | no |
| `teachSmash` | English | Swing one hand and smash it! | `en/teachSmash.mp3` | calm | no | no |
| `teachSmash` | Tamil | ஒரு கையை வீசி அடிங்க! | `ta/teachSmash.mp3` | calm | native speaker | no |
| `teachStep` | English | Step to the glowing ring! | `en/teachStep.mp3` | calm | no | no |
| `teachStep` | Tamil | ஒளிரும் வட்டத்துக்கு நகருங்க! | `ta/teachStep.mp3` | calm | native speaker | no |
| `again` | English | Once more! | `en/again.mp3` | encouraging | no | no |
| `again` | Tamil | இன்னொரு தடவை! | `ta/again.mp3` | encouraging | native speaker | no |
| `good` | English | Super! | `en/good.mp3` | encouraging | no | no |
| `good` | Tamil | சூப்பர்! | `ta/good.mp3` | encouraging | native speaker | no |
| `realGame` | English | Now the real game! | `en/realGame.mp3` | excited | no | no |
| `realGame` | Tamil | இப்போ நிஜ ஆட்டம்! | `ta/realGame.mp3` | excited | native speaker | no |
| `callBump` | English | Hands together! | `en/callBump.mp3` | calm | no | no |
| `callBump` | Tamil | கையை சேருங்க! | `ta/callBump.mp3` | calm | native speaker | no |
| `callSet` | English | Hands up! | `en/callSet.mp3` | calm | no | no |
| `callSet` | Tamil | கை மேல! | `ta/callSet.mp3` | calm | native speaker | no |
| `callDig` | English | Squat! | `en/callDig.mp3` | calm | no | no |
| `callDig` | Tamil | உட்காருங்க! | `ta/callDig.mp3` | calm | native speaker | no |
| `goLeft` | English | Left! | `en/goLeft.mp3` | calm | no | no |
| `goLeft` | Tamil | இடது பக்கம்! | `ta/goLeft.mp3` | calm | native speaker | no |
| `goRight` | English | Right! | `en/goRight.mp3` | calm | no | no |
| `goRight` | Tamil | வலது பக்கம்! | `ta/goRight.mp3` | calm | native speaker | no |
| `perfect` | English | Perfect! | `en/perfect.mp3` | excited | no | no |
| `perfect` | Tamil | அருமை! | `ta/perfect.mp3` | excited | native speaker | no |
| `smash` | English | Power smash! | `en/smash.mp3` | excited | no | no |
| `smash` | Tamil | செம அடி! | `ta/smash.mp3` | excited | native speaker | no |
| `ring` | English | You hit the ring! | `en/ring.mp3` | excited | no | no |
| `ring` | Tamil | வளையத்துல பட்டுச்சு! | `ta/ring.mp3` | excited | native speaker | no |
| `gold` | English | Gold ring! | `en/gold.mp3` | excited | no | no |
| `gold` | Tamil | தங்க வளையம்! | `ta/gold.mp3` | excited | native speaker | no |
| `combo10` | English | Ten in a row! | `en/combo10.mp3` | excited | no | no |
| `combo10` | Tamil | தொடர்ந்து பத்து! | `ta/combo10.mp3` | excited | native speaker | no |
| `combo20` | English | Twenty in a row! Amazing! | `en/combo20.mp3` | excited | no | no |
| `combo20` | Tamil | தொடர்ந்து இருபது! கலக்குறீங்க! | `ta/combo20.mp3` | excited | native speaker | no |
| `combo30` | English | Thirty! Unbelievable! | `en/combo30.mp3` | excited | no | no |
| `combo30` | Tamil | முப்பது! நம்பவே முடியல! | `ta/combo30.mp3` | excited | native speaker | no |
| `comboMore` | English | You are unstoppable! | `en/comboMore.mp3` | excited | no | no |
| `comboMore` | Tamil | உங்களை நிறுத்தவே முடியாது! | `ta/comboMore.mp3` | excited | native speaker | no |
| `faster` | English | Faster now! | `en/faster.mp3` | excited | no | no |
| `faster` | Tamil | இப்போ வேகமா! | `ta/faster.mp3` | excited | native speaker | no |
| `best` | English | New best rally! | `en/best.mp3` | excited | no | no |
| `best` | Tamil | புது சாதனை! | `ta/best.mp3` | excited | native speaker | no |
| `useLeft` | English | Now your left arm! | `en/useLeft.mp3` | warm | no | no |
| `useLeft` | Tamil | இப்போ இடது கை! | `ta/useLeft.mp3` | warm | native speaker | no |
| `useRight` | English | Now your right arm! | `en/useRight.mp3` | warm | no | no |
| `useRight` | Tamil | இப்போ வலது கை! | `ta/useRight.mp3` | warm | native speaker | no |
| `restArms` | English | Let your arms hang for a moment! | `en/restArms.mp3` | warm | no | no |
| `restArms` | Tamil | கொஞ்சம் கைய தொங்க விடுங்க! | `ta/restArms.mp3` | warm | native speaker | no |
| `quickGo` | English | As many hits as you can! | `en/quickGo.mp3` | warm | no | no |
| `quickGo` | Tamil | எவ்ளோ முடியுமோ அவ்ளோ அடிங்க! | `ta/quickGo.mp3` | warm | native speaker | no |
| `miss` | English | No problem, next ball! | `en/miss.mp3` | encouraging | no | no |
| `miss` | Tamil | பரவாயில்ல, அடுத்த பந்து! | `ta/miss.mp3` | encouraging | native speaker | no |
| `lastLife` | English | Last chance! Watch the ball! | `en/lastLife.mp3` | encouraging | no | no |
| `lastLife` | Tamil | கடைசி வாய்ப்பு! பந்தை பாருங்க! | `ta/lastLife.mp3` | encouraging | native speaker | no |
| `tenSeconds` | English | Ten seconds left! | `en/tenSeconds.mp3` | encouraging | no | no |
| `tenSeconds` | Tamil | இன்னும் பத்து வினாடி! | `ta/tenSeconds.mp3` | encouraging | native speaker | no |
| `coconut` | English | A coconut! | `en/coconut.mp3` | funny | no | no |
| `coconut` | Tamil | தேங்காய் வருது! | `ta/coconut.mp3` | funny | native speaker | no |
| `balloon` | English | A balloon! | `en/balloon.mp3` | funny | no | no |
| `balloon` | Tamil | பலூன் வருது! | `ta/balloon.mp3` | funny | native speaker | no |
| `firework` | English | A firework ball! | `en/firework.mp3` | excited | no | no |
| `firework` | Tamil | பட்டாசு பந்து! | `ta/firework.mp3` | excited | native speaker | no |
| `dance` | English | Dance time! Show me your moves! | `en/dance.mp3` | excited | no | no |
| `dance` | Tamil | இப்போ ஆட்டம் போடலாம்! ஆடுங்க! | `ta/dance.mp3` | excited | native speaker | no |
| `danceNice` | English | Nice moves! | `en/danceNice.mp3` | encouraging | no | no |
| `danceNice` | Tamil | நல்லா ஆடுறீங்க! | `ta/danceNice.mp3` | encouraging | native speaker | no |
| `danceStar` | English | You are a dance star! | `en/danceStar.mp3` | warm | no | no |
| `danceStar` | Tamil | செம ஆட்டம்! கலக்கிட்டீங்க! | `ta/danceStar.mp3` | warm | native speaker | no |
| `wellDone` | English | Well played! | `en/wellDone.mp3` | warm | no | no |
| `wellDone` | Tamil | நல்லா விளையாடினீங்க! | `ta/wellDone.mp3` | warm | native speaker | no |
| `paused` | English | I can't see you. Come back in front of the camera! | `en/paused.mp3` | calm | no | no |
| `paused` | Tamil | உங்களைக் காணோம்! கேமரா முன்னாடி வாங்க! | `ta/paused.mp3` | calm | native speaker | no |
| `welcomeBack` | English | Welcome back! Get ready! | `en/welcomeBack.mp3` | warm | no | no |
| `welcomeBack` | Tamil | வந்துட்டீங்களா! தயாரா இருங்க! | `ta/welcomeBack.mp3` | warm | native speaker | no |
| `askName` | English | What's your name? | `en/askName.mp3` | curious | no | no |
| `askName` | Tamil | உங்க பேர் என்ன? | `ta/askName.mp3` | curious | native speaker | no |
| `hello` | English | Hi! | `en/hello.mp3` | warm | no | no |
| `hello` | Tamil | வணக்கம்! | `ta/hello.mp3` | warm | native speaker | no |
| `yourTurn` | English | Your turn! | `en/yourTurn.mp3` | warm | no | no |
| `yourTurn` | Tamil | உங்க முறை! | `ta/yourTurn.mp3` | warm | native speaker | no |
| `teamWins` | English | We have a winner! | `en/teamWins.mp3` | warm | no | no |
| `teamWins` | Tamil | ஜெயிச்சுட்டாங்க! | `ta/teamWins.mp3` | warm | native speaker | no |
| `draw` | English | It's a draw! What a match! | `en/draw.mp3` | warm | no | no |
| `draw` | Tamil | ரெண்டு அணியும் சமம்! செம போட்டி! | `ta/draw.mp3` | warm | native speaker | no |
| `topRally` | English | First place! | `en/topRally.mp3` | warm | no | no |
| `topRally` | Tamil | முதல் இடம்! | `ta/topRally.mp3` | warm | native speaker | no |

## Six Ball Challenge

Folder: `apps/web/src/games/cricket/art/voice/<en or ta>/`

| Key | Language | Spoken text | File | Style | Needs a check | Recorded |
| --- | --- | --- | --- | --- | --- | --- |
| `six` | English | Oh my! That one flew right out of town! | `en/six.mp3` | excited | no | no |
| `six` | Tamil | அடேங்கப்பா! பந்து ஊருக்கு வெளிய போயிடுச்சு! | `ta/six.mp3` | excited | native speaker | no |
| `four` | English | Super, my friend! What a shot! | `en/four.mp3` | excited | no | no |
| `four` | Tamil | சூப்பரு மச்சி! என்ன ஒரு ஷாட்டு! | `ta/four.mp3` | excited | native speaker | no |
| `miss` | English | Hey boss, are you swatting mosquitoes? | `en/miss.mp3` | funny | no | no |
| `miss` | Tamil | என்ன தலைவா, கொசு அடிக்கிறியா? | `ta/miss.mp3` | funny | native speaker | no |
| `start` | English | Six balls. Show me what you can do! | `en/start.mp3` | excited | no | no |
| `start` | Tamil | ஆறு பந்து. உங்க திறமையை காட்டுங்க! | `ta/start.mp3` | excited | native speaker | no |
| `lastBall` | English | Last ball! Give it everything! | `en/lastBall.mp3` | excited | no | no |
| `lastBall` | Tamil | கடைசி பந்து! முழு பலத்தோட அடிங்க! | `ta/lastBall.mp3` | excited | native speaker | no |
| `practice` | English | Practice time! Swing as often as you like! | `en/practice.mp3` | warm | no | no |
| `practice` | Tamil | பயிற்சி நேரம்! எத்தனை தடவை வேணும்னாலும் அடிங்க! | `ta/practice.mp3` | warm | native speaker | no |
| `chase` | English | The other team has batted. Now it is you! | `en/chase.mp3` | excited | no | no |
| `chase` | Tamil | அந்த அணி ஆடி முடிச்சாச்சு. இப்போ நீங்க! | `ta/chase.mp3` | excited | native speaker | no |
| `won` | English | You won! What a finish! | `en/won.mp3` | excited | no | no |
| `won` | Tamil | ஜெயிச்சுட்டீங்க! என்ன ஒரு முடிவு! | `ta/won.mp3` | excited | native speaker | no |
| `lost` | English | So close! Next time they are yours! | `en/lost.mp3` | encouraging | no | no |
| `lost` | Tamil | கொஞ்சத்துல போச்சு! அடுத்த தடவை ஜெயிப்பீங்க! | `ta/lost.mp3` | encouraging | native speaker | no |
| `cupWon` | English | The cup is yours! | `en/cupWon.mp3` | excited | no | no |
| `cupWon` | Tamil | கோப்பை உங்களுக்கே! | `ta/cupWon.mp3` | excited | native speaker | no |
| `done` | English | Well played! Who is next? | `en/done.mp3` | warm | no | no |
| `done` | Tamil | நல்லா ஆடினீங்க! அடுத்து யாரு? | `ta/done.mp3` | warm | native speaker | no |

## Dance Twin

Folder: `apps/web/src/games/dance-twin/art/voice/<en or ta>/`

| Key | Language | Spoken text | File | Style | Needs a check | Recorded |
| --- | --- | --- | --- | --- | --- | --- |
| `hello` | English | Hi! I'm Moti. I copy your dance! | `en/hello.mp3` | warm | no | no |
| `hello` | Tamil | வணக்கம்! நான் மோத்தி. நீங்க ஆடுறதை நானும் ஆடுவேன்! | `ta/hello.mp3` | warm | native speaker | no |
| `dance` | English | Let's dance! | `en/dance.mp3` | excited | no | no |
| `dance` | Tamil | வாங்க ஆடலாம்! | `ta/dance.mp3` | excited | native speaker | no |
| `nice` | English | Nice moves! | `en/nice.mp3` | encouraging | no | no |
| `nice` | Tamil | நல்லா ஆடுறீங்க! | `ta/nice.mp3` | encouraging | native speaker | no |
| `wow` | English | Wow! More, more! | `en/wow.mp3` | excited | no | no |
| `wow` | Tamil | அடடா! இன்னும், இன்னும்! | `ta/wow.mp3` | excited | native speaker | no |
| `star` | English | You're a dance star! | `en/star.mp3` | excited | no | no |
| `star` | Tamil | செம ஆட்டம்! கலக்கிட்டீங்க! | `ta/star.mp3` | excited | native speaker | no |
| `move` | English | Come on, move your arms! | `en/move.mp3` | encouraging | no | no |
| `move` | Tamil | வாங்க, கையை ஆட்டுங்க! | `ta/move.mp3` | encouraging | native speaker | no |
| `follow` | English | Follow me! | `en/follow.mp3` | excited | no | no |
| `follow` | Tamil | என்னை பார்த்து ஆடுங்க! | `ta/follow.mp3` | excited | native speaker | no |
| `like` | English | Yes, just like that! | `en/like.mp3` | encouraging | no | no |
| `like` | Tamil | ஆமா, அப்படித்தான்! | `ta/like.mp3` | encouraging | native speaker | no |
| `arms` | English | Look at my arms! | `en/arms.mp3` | encouraging | no | no |
| `arms` | Tamil | என் கையை பாருங்க! | `ta/arms.mp3` | encouraging | native speaker | no |
| `done` | English | That was fun! Dance again? | `en/done.mp3` | warm | no | no |
| `done` | Tamil | ரொம்ப ஜாலியா இருந்துச்சு! மறுபடி ஆடலாமா? | `ta/done.mp3` | warm | native speaker | no |

## Skybound

Folder: `apps/web/src/games/skybound/art/voice/<en or ta>/`

| Key | Language | Spoken text | File | Style | Needs a check | Recorded |
| --- | --- | --- | --- | --- | --- | --- |
| `run` | English | Run! | `en/run.mp3` | excited | no | no |
| `run` | Tamil | ஓடுங்க! | `ta/run.mp3` | excited | native speaker | no |
| `rush` | English | Rush! Nothing can stop you! | `en/rush.mp3` | excited | no | no |
| `rush` | Tamil | செம வேகம்! யாரும் நிறுத்த முடியாது! | `ta/rush.mp3` | excited | native speaker | no |
| `far` | English | Five hundred metres! | `en/far.mp3` | excited | no | no |
| `far` | Tamil | ஐநூறு மீட்டர்! | `ta/far.mp3` | excited | native speaker | no |
| `veryFar` | English | A thousand metres! Amazing! | `en/veryFar.mp3` | excited | no | no |
| `veryFar` | Tamil | ஆயிரம் மீட்டர்! கலக்குறீங்க! | `ta/veryFar.mp3` | excited | native speaker | no |
| `crash` | English | Ouch! So close! | `en/crash.mp3` | funny | no | no |
| `crash` | Tamil | அய்யோ! கொஞ்சத்துல போச்சு! | `ta/crash.mp3` | funny | native speaker | no |
| `best` | English | A new best! Super! | `en/best.mp3` | excited | no | no |
| `best` | Tamil | புது சாதனை! சூப்பர்! | `ta/best.mp3` | excited | native speaker | no |
| `checkpoint` | English | Up again! We go on from the last mark! | `en/checkpoint.mp3` | encouraging | no | no |
| `checkpoint` | Tamil | எழுந்திருங்க! கடைசி அடையாளத்துல இருந்து போவோம்! | `ta/checkpoint.mp3` | encouraging | native speaker | no |
| `mission` | English | You did it! Goal reached! | `en/mission.mp3` | excited | no | no |
| `mission` | Tamil | சாதிச்சுட்டீங்க! இலக்கு முடிஞ்சது! | `ta/mission.mp3` | excited | native speaker | no |
| `noJumpSeen` | English | I did not see a jump! Both feet off the floor! | `en/noJumpSeen.mp3` | funny | no | no |
| `noJumpSeen` | Tamil | குதிச்சது தெரியலையே! ரெண்டு காலும் மேல வரணும்! | `ta/noJumpSeen.mp3` | funny | native speaker | no |
| `again` | English | Good run! Once more? | `en/again.mp3` | warm | no | no |
| `again` | Tamil | நல்லா ஓடினீங்க! இன்னொரு தடவை? | `ta/again.mp3` | warm | native speaker | no |

## Paint Your World

Folder: `apps/web/src/games/paint-your-world/art/voice/<en or ta>/`

| Key | Language | Spoken text | File | Style | Needs a check | Recorded |
| --- | --- | --- | --- | --- | --- | --- |
| `welcome1` | English | Hello! Come, let us paint something beautiful. | `en/welcome1.mp3` | warm | no | no |
| `welcome1` | Tamil | வணக்கம்! வாங்க, அழகா ஒண்ணு வரையலாம். | `ta/welcome1.mp3` | warm | native speaker | no |
| `welcome2` | English | I am Moti. Your hands are the brushes today! | `en/welcome2.mp3` | warm | no | no |
| `welcome2` | Tamil | நான் மோத்தி. இன்னைக்கு உங்க கைதான் பிரஷ்! | `ta/welcome2.mp3` | warm | native speaker | no |
| `start1` | English | Just move your hands. The canvas is all yours. | `en/start1.mp3` | warm | no | no |
| `start1` | Tamil | கையை அசைங்க போதும். கேன்வாஸ் முழுக்க உங்களுக்குத்தான். | `ta/start1.mp3` | warm | native speaker | no |
| `start2` | English | I kept the whole canvas empty for you. I only looked at it twice! | `en/start2.mp3` | funny | no | no |
| `start2` | Tamil | கேன்வாஸை உங்களுக்காகவே காலியா வெச்சிருக்கேன். ரெண்டே தடவைதான் எட்டிப் பார்த்தேன்! | `ta/start2.mp3` | funny | native speaker | no |
| `start3` | English | Take your time. Every line is welcome here. | `en/start3.mp3` | calm | no | no |
| `start3` | Tamil | மெதுவா பண்ணுங்க. இங்க எல்லா கோடும் அழகுதான். | `ta/start3.mp3` | calm | native speaker | no |
| `startLiving` | English | Whatever you paint here comes alive. Try it! | `en/startLiving.mp3` | excited | no | no |
| `startLiving` | Tamil | இங்க நீங்க வரையறது எல்லாம் உயிரோட வரும். பாருங்க! | `ta/startLiving.mp3` | excited | native speaker | no |
| `startGalaxy` | English | A whole empty sky. Let us fill it with stars! | `en/startGalaxy.mp3` | excited | no | no |
| `startGalaxy` | Tamil | வானம் முழுக்க காலியா இருக்கு. நட்சத்திரங்களால நிரப்பலாமா! | `ta/startGalaxy.mp3` | excited | native speaker | no |
| `startKolam` | English | Draw one line, and a whole kolam will bloom. | `en/startKolam.mp3` | warm | no | no |
| `startKolam` | Tamil | ஒரே ஒரு கோடு போடுங்க, முழு கோலமே மலரும். | `ta/startKolam.mp3` | warm | native speaker | no |
| `startParty` | English | It is a celebration! Let's colour the air. | `en/startParty.mp3` | excited | no | no |
| `startParty` | Tamil | இன்னைக்கு கொண்டாட்டம்! காத்துக்கே கலர் அடிக்கலாம் வாங்க. | `ta/startParty.mp3` | excited | native speaker | no |
| `first1` | English | Look at that! You are creating magic. | `en/first1.mp3` | excited | no | no |
| `first1` | Tamil | அட, பாருங்க! நீங்க மேஜிக் பண்றீங்க. | `ta/first1.mp3` | excited | native speaker | no |
| `first2` | English | Light is coming out of your hand! | `en/first2.mp3` | excited | no | no |
| `first2` | Tamil | உங்க கையில இருந்து ஒளி வருதே! | `ta/first2.mp3` | excited | native speaker | no |
| `first3` | English | I waved at the canvas all morning. It only listens to you! | `en/first3.mp3` | funny | no | no |
| `first3` | Tamil | காலையில இருந்து நானும் கை ஆட்டுறேன். உங்க பேச்சைத்தான் கேக்குது! | `ta/first3.mp3` | funny | native speaker | no |
| `both1` | English | Two hands together. How lovely that looks! | `en/both1.mp3` | warm | no | no |
| `both1` | Tamil | ரெண்டு கையும் சேர்ந்து என்ன அழகா இருக்கு! | `ta/both1.mp3` | warm | native speaker | no |
| `both2` | English | Both hands at once! I would need four paws for that. | `en/both2.mp3` | funny | no | no |
| `both2` | Tamil | ஒரே நேரத்துல ரெண்டு கையா! எனக்கு அதுக்கு நாலு கால் வேணும். | `ta/both2.mp3` | funny | native speaker | no |
| `tryBoth1` | English | Try using both hands. | `en/tryBoth1.mp3` | encouraging | no | no |
| `tryBoth1` | Tamil | இரண்டு கையையும் பயன்படுத்திப் பாருங்க! | `ta/tryBoth1.mp3` | encouraging | native speaker | no |
| `tryBoth2` | English | Your other hand can paint too. It has its own light. | `en/tryBoth2.mp3` | encouraging | no | no |
| `tryBoth2` | Tamil | இன்னொரு கையும் வரையும். அதுக்கும் தனி ஒளி இருக்கு. | `ta/tryBoth2.mp3` | encouraging | native speaker | no |
| `praise1` | English | That looks beautiful. | `en/praise1.mp3` | warm | no | no |
| `praise1` | Tamil | ரொம்ப அழகா இருக்கு. | `ta/praise1.mp3` | warm | native speaker | no |
| `praise2` | English | Oh! How beautiful this is! | `en/praise2.mp3` | excited | no | no |
| `praise2` | Tamil | அடடா! என்ன அழகா இருக்கு! | `ta/praise2.mp3` | excited | native speaker | no |
| `praise3` | English | So wonderfully colourful! | `en/praise3.mp3` | excited | no | no |
| `praise3` | Tamil | செம்ம கலர்ஃபுல்லா இருக்கு! | `ta/praise3.mp3` | excited | native speaker | no |
| `praise4` | English | You are quite the artist! | `en/praise4.mp3` | warm | no | no |
| `praise4` | Tamil | நீங்க ஒரு பெரிய ஆர்ட்டிஸ்ட் போல! | `ta/praise4.mp3` | warm | native speaker | no |
| `praise5` | English | I could look at this for hours. | `en/praise5.mp3` | warm | no | no |
| `praise5` | Tamil | இதை மணிக்கணக்கா பார்த்துட்டே இருக்கலாம். | `ta/praise5.mp3` | warm | native speaker | no |
| `praise6` | English | If this were on my wall, I would never leave home! | `en/praise6.mp3` | funny | no | no |
| `praise6` | Tamil | இது மட்டும் என் வீட்டு சுவத்துல இருந்தா, நான் வெளியவே வர மாட்டேன்! | `ta/praise6.mp3` | funny | native speaker | no |
| `praise7` | English | Even the rainbow is taking notes! | `en/praise7.mp3` | funny | no | no |
| `praise7` | Tamil | வானவில்லே வந்து நோட்ஸ் எடுக்குது பாருங்க! | `ta/praise7.mp3` | funny | native speaker | no |
| `praise8` | English | I blinked, and it became even prettier. I will not blink again! | `en/praise8.mp3` | funny | no | no |
| `praise8` | Tamil | கண்ண மூடித் திறக்கறதுக்குள்ள இன்னும் அழகாயிடுச்சு. இனி நான் கண்ணையே மூட மாட்டேன்! | `ta/praise8.mp3` | funny | native speaker | no |
| `praise9` | English | Soft and lovely, just like that. | `en/praise9.mp3` | calm | no | no |
| `praise9` | Tamil | அப்படித்தான், மெதுவா, அழகா. | `ta/praise9.mp3` | calm | native speaker | no |
| `praise10` | English | Every movement leaves something beautiful. | `en/praise10.mp3` | calm | no | no |
| `praise10` | Tamil | ஒவ்வொரு அசைவும் ஒரு அழகை விட்டுட்டுப் போகுது. | `ta/praise10.mp3` | calm | native speaker | no |
| `living1` | English | See, your garden is waking up. | `en/living1.mp3` | warm | no | no |
| `living1` | Tamil | பாருங்க, உங்க தோட்டம் கண் விழிக்குது. | `ta/living1.mp3` | warm | native speaker | no |
| `living2` | English | The butterflies asked me who painted all this! | `en/living2.mp3` | funny | no | no |
| `living2` | Tamil | இதெல்லாம் யார் வரைஞ்சதுன்னு பட்டாம்பூச்சி என்கிட்ட கேக்குது! | `ta/living2.mp3` | funny | native speaker | no |
| `galaxy1` | English | Your universe is coming alive. | `en/galaxy1.mp3` | excited | no | no |
| `galaxy1` | Tamil | உங்க பிரபஞ்சம் உயிர் பெறுது. | `ta/galaxy1.mp3` | excited | native speaker | no |
| `galaxy2` | English | Please keep one small planet for me! | `en/galaxy2.mp3` | funny | no | no |
| `galaxy2` | Tamil | எனக்கும் ஒரு குட்டி கிரகம் ஒதுக்கி வைங்க! | `ta/galaxy2.mp3` | funny | native speaker | no |
| `kolam1` | English | One movement, and a whole kolam blooms! | `en/kolam1.mp3` | warm | no | no |
| `kolam1` | Tamil | ஒரே அசைவு, ஒரு கோலமே பூத்துடுச்சு! | `ta/kolam1.mp3` | warm | native speaker | no |
| `kolam2` | English | A kolam like this needs a very big doorstep! | `en/kolam2.mp3` | funny | no | no |
| `kolam2` | Tamil | இந்தக் கோலத்துக்கு வாசல் ரொம்ப பெருசா வேணும் போல! | `ta/kolam2.mp3` | funny | native speaker | no |
| `party1` | English | Now it really feels like a celebration! | `en/party1.mp3` | excited | no | no |
| `party1` | Tamil | இப்பதான் கொண்டாட்டம் களை கட்டுது! | `ta/party1.mp3` | excited | native speaker | no |
| `colour1` | English | Let's add a little colour. | `en/colour1.mp3` | warm | no | no |
| `colour1` | Tamil | இன்னும் கொஞ்சம் கலர் சேர்க்கலாமா? | `ta/colour1.mp3` | warm | native speaker | no |
| `colour2` | English | There are more brushes waiting for you. Open the menu and try one. | `en/colour2.mp3` | encouraging | no | no |
| `colour2` | Tamil | இன்னும் நிறைய பிரஷ் காத்துட்டு இருக்கு. மெனுவைத் திறந்து ஒண்ணு எடுங்க. | `ta/colour2.mp3` | encouraging | native speaker | no |
| `circle1` | English | A lovely circle! | `en/circle1.mp3` | warm | no | no |
| `circle1` | Tamil | அருமையான வட்டம்! | `ta/circle1.mp3` | warm | native speaker | no |
| `circle2` | English | So round! The moon wants to see it. | `en/circle2.mp3` | funny | no | no |
| `circle2` | Tamil | எவ்ளோ வட்டமா இருக்கு! நிலாவே வந்து பாக்கணுமாம். | `ta/circle2.mp3` | funny | native speaker | no |
| `idle1` | English | Whenever you like, just raise a hand and paint. | `en/idle1.mp3` | calm | no | no |
| `idle1` | Tamil | எப்ப தோணுதோ, கையைத் தூக்கி வரைய ஆரம்பிங்க. | `ta/idle1.mp3` | calm | native speaker | no |
| `idle2` | English | The canvas is waiting. So am I, with popcorn! | `en/idle2.mp3` | funny | no | no |
| `idle2` | Tamil | கேன்வாஸ் காத்துட்டு இருக்கு. நானும்தான், பாப்கார்னோட! | `ta/idle2.mp3` | funny | native speaker | no |
| `lost1` | English | I cannot see you. Come back in front of the camera, your picture is safe. | `en/lost1.mp3` | calm | no | no |
| `lost1` | Tamil | நீங்க எனக்குத் தெரியலையே. கேமரா முன்னாடி வாங்க, உங்க ஓவியம் பத்திரமா இருக்கு. | `ta/lost1.mp3` | calm | native speaker | no |
| `lost2` | English | Where did you go? I am guarding your picture! | `en/lost2.mp3` | funny | no | no |
| `lost2` | Tamil | எங்க போயிட்டீங்க? நான் உங்க ஓவியத்துக்குக் காவல் இருக்கேன்! | `ta/lost2.mp3` | funny | native speaker | no |
| `erase1` | English | Making a little space for something new. | `en/erase1.mp3` | calm | no | no |
| `erase1` | Tamil | புதுசா வரைய கொஞ்சம் இடம் பண்ணலாம். | `ta/erase1.mp3` | calm | native speaker | no |
| `erase2` | English | Careful, please do not rub me out! | `en/erase2.mp3` | funny | no | no |
| `erase2` | Tamil | பார்த்து, என்னையும் சேர்த்து அழிச்சிடாதீங்க! | `ta/erase2.mp3` | funny | native speaker | no |
| `finish1` | English | What a wonderful masterpiece! | `en/finish1.mp3` | excited | no | no |
| `finish1` | Tamil | அற்புதமான படைப்பு! | `ta/finish1.mp3` | excited | native speaker | no |
| `finish2` | English | You made this, with nothing but your hands. | `en/finish2.mp3` | warm | no | no |
| `finish2` | Tamil | இதை நீங்களே உருவாக்கியிருக்கீங்க, வெறும் கையால! | `ta/finish2.mp3` | warm | native speaker | no |
| `finish3` | English | Quick, somebody bring a golden frame. A big one! | `en/finish3.mp3` | funny | no | no |
| `finish3` | Tamil | யாராவது சீக்கிரம் ஒரு தங்க ஃபிரேம் கொண்டு வாங்க. பெருசா! | `ta/finish3.mp3` | funny | native speaker | no |
| `finish4` | English | Take a moment and look at what you made. | `en/finish4.mp3` | calm | no | no |
| `finish4` | Tamil | ஒரு நிமிஷம் நின்னு, நீங்க உருவாக்கினதைப் பாருங்க. | `ta/finish4.mp3` | calm | native speaker | no |
| `save1` | English | Your picture is saved. | `en/save1.mp3` | warm | no | no |
| `save1` | Tamil | உங்க ஓவியத்தை சேமிச்சாச்சு. | `ta/save1.mp3` | warm | native speaker | no |
| `save2` | English | Saved! Now show it to everybody. I already told the neighbours. | `en/save2.mp3` | funny | no | no |
| `save2` | Tamil | சேமிச்சாச்சு! எல்லாருக்கும் காட்டுங்க. பக்கத்து வீட்டுல நான் ஏற்கனவே சொல்லிட்டேன். | `ta/save2.mp3` | funny | native speaker | no |
