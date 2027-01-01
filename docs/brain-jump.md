# Brain Jump

A small learning game. Moti asks a question, three slates show answers, and the child steps to one and raises a hand. Folder: `apps/web/src/games/brain-jump/`. Open `/play/brain-jump` (add `?source=keyboard` to try it without a camera).

## A round

- Title: pick the language (Tamil or English), the age (3 to 5, 5 to 7, 7 to 10 or all), the questions and how to answer. **For grown-ups** opens a page of its own: which topics a mix takes, standing or sitting, how far to step, how long the hand stays up, five or ten questions, and how hard they are. Only these choices are stored, on the device; nothing about a child is. The class page there is off until a teacher switches it on, and holds counts without names (`class.ts`).
- Raise a hand, 3-2-1, then a practice: go to the star and raise a hand.
- Before some questions Moti shows the answer first: the middle slate has the letter, the word or the number alone, the sign has its picture, and Moti says it ("A for apple!"). About three seconds later the three slates turn and the child finds it again; the sign then has only the picture. This is so for A to Z, the six first words and 1 to 10.
- Five questions, or ten, without a clock. After a wrong answer that slate goes grey and the sign helps: it counts, shows the shape or shows the first letter. After two wrong answers Moti points out the right slate and the child goes there. Nobody is ever out.
- A child who walks off pauses the round; it goes on by itself where it was. After 40 seconds alone it ends and the title comes back.
- Results: a gold star for a first try, a green one for an answer with help, and what to look at again.

## Answering

`choose.ts` decides which slate counts and when. A side slate needs a step or a good lean of half a body length (shoulders to hips), coming back needs less. The hand must stay up for 0.7 seconds while the child stands at the slate; walking on with the hand up starts it again, and after every answer the hand must come down first. A jump counts only when the child lands where they stood.

- **Only what the camera saw counts.** The 0.7 seconds are the time between readings that both show the hand. A reading that is repeated because no new one came adds nothing, so a phone that stops sending can never choose an answer. After a gap or a lost child the hand starts again.
- **Step to a board** (small, normal, big) and **Hold the hand up** (shortly, normal, longer) are for the grown-up: small rooms, small steps, restless or slow hands.
- **Sitting**: nobody walks. The left hand picks the left slate, the right hand the right one and both hands the middle one. The practice asks for it, so the child learns it before the first question.
- How high a hand must be follows the child's own arm length, measured while standing still.

The numbers are first guesses: tune them in `tuning` after real children have played.

## The grown-up's remote

| Key | With the camera | With the keyboard |
| --- | --- | --- |
| OK / Enter | say it again | answer |
| Right | next question | step right |
| Left | | step left |
| Up / Space | | answer |
| R, N | | say it again, next question |

## Questions

`content.ts` puts them together from `questions/*.ts`: three answers, the right one, a picture that helps, the ages it suits, and the words in both languages. A question has either `ask` and `yes`, or `tell` (Moti shows it first) and one of the shared lines that ask for it. Puzzles and memory questions use lines that many of them share. There are 255.

`fit.ts` picks easier or harder ones from the last answers, always within the chosen age.

| Topic | Questions | What is in it |
| --- | --- | --- |
| Numbers | 38 | 1 to 10 shown first; counting; after, before, between; adding; taking away; steps of two and ten |
| English ABC | 52 | A to Z, each with its own picture; short words to read; words with a missing letter |
| Tamil letters | 43 | the 12 vowels; the 18 consonants; the first letter of a word; words to read |
| Shapes | 15 | circle, triangle, square, star, rectangle, heart, oval, hexagon, moon, diamond, pentagon; corners and sides |
| Colours | 17 | ten colours; the colour of a thing; mixing two |
| Fruits and vegetables | 16 | ten to know by sight; which one is sour, grows underground, ... |
| Animals | 22 | ten to know by sight; six sounds; which one flies, gives milk, ... |
| Things at home | 17 | ten to know by sight; what one is for |
| Puzzles | 21 | what comes next in a row; which one does not belong |
| Remember it | 14 | three pictures, then the slates turn over: where was this one? |

Letters and numbers that small children mix up (O and Q, M and W, 6 and 9 ...) never stand side by side; a test checks it. The tests check every question: one right answer, no doubles, the picture counts right, sums are right, words in both languages, a drawing for every thing. A round takes a question again only when the others of its topic have been used.

**Still to be checked by people:** the Tamil by a native speaker, and letters, words, sums and ages by a teacher. Nobody has done so yet. The animal sounds are words ("The cow says moo!"), not recordings of animals.

## Moti's voice

`words.ts` has every line; `voice.ts` puts them on the shared voice (`moti-voice.md`). English is never said in place of Tamil. There are no recordings yet: `MOTI_VOICE_ASSET_MANIFEST.md` lists them.

## Moti and the yard

Moti is Dance Twin's character (`../dance-twin/twin`), in a yellow jumper: `moti.ts` lets it copy the child while an answer is open and act by itself in between. This game therefore needs the `dance-twin` folder. The yard (`stage.ts`) is a few merged meshes with painted colours, without shadow maps.
