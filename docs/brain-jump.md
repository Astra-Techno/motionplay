# Brain Jump

A small learning game. Moti asks a question, three slates show answers, and the child steps to one and raises a hand. Folder: `apps/web/src/games/brain-jump/`. Open `/play/brain-jump` (add `?source=keyboard` to try it without a camera).

## A round

- Title: pick the language (Tamil or English), the questions (a bit of all, numbers, English ABC, Tamil letters, shapes) and how to answer (raised hand, or hand and jump). Only these choices are stored, on the device; nothing about a child is.
- Raise a hand, 3-2-1, then a practice: go to the star and raise a hand.
- Before some questions Moti shows the answer first: the middle slate has the letter, the word or the number alone, the sign has its picture, and Moti says it ("A for apple!"). About three seconds later the three slates turn and the child finds it again; the sign then has only the picture. This is so for A to Z, the six first words and 1 to 10.
- Five questions, without a clock. After a wrong answer that slate goes grey and the sign helps: it counts, shows the shape or shows the first letter. After two wrong answers Moti points out the right slate and the child goes there. Nobody is ever out.
- A child who walks off pauses the round; it goes on by itself where it was. After 40 seconds alone it ends and the title comes back.
- Results: a gold star for a first try, a green one for an answer with help, and what to look at again.

## Answering

`choose.ts` decides which slate counts and when. A side slate needs a step or a good lean of half a body length (shoulders to hips), coming back needs less. The hand must stay up for 0.7 seconds while the child stands at the slate; walking on with the hand up starts it again, and after every answer the hand must come down first. A jump counts only when the child lands where they stood. All of this works from the phone's readings, so it also works at four late readings a second. The numbers are first guesses: tune them in `tuning` after real children have played.

## The grown-up's remote

| Key | With the camera | With the keyboard |
| --- | --- | --- |
| OK / Enter | say it again | answer |
| Right | next question | step right |
| Left | | step left |
| Up / Space | | answer |
| R, N | | say it again, next question |

## Questions

`content.ts` holds them: three answers, the right one, a picture that helps, and the words in both languages. A question has either `ask` and `yes`, or `tell` (Moti shows it first) and one of the shared lines that ask for it.

| Topic | What is in it |
| --- | --- |
| Numbers | 1 to 10 shown first, then found (10); counting (2); after, before and between (4); sums (3) |
| English ABC | A to Z, each with its own picture (26); cat, dog, sun, egg, fish, van to read (6) |
| Tamil letters | the first letter of a word (6) |
| Shapes | circle, triangle, square, star, rectangle (6) |

Letters and numbers that small children mix up (O and Q, M and W, 6 and 9 …) never stand side by side; a test checks it. Add one there and nothing else needs to change; the tests check every question (one right answer, no doubles, the picture counts right, words in both languages). A round takes a question again only when the others of its topic have been used.

## Moti's voice

`words.ts` has every line. A recording is used where there is one: `art/voice/<en|ta>/<line>.mp3` (or `.ogg`, `.wav`, `.m4a`), for example `art/voice/ta/ask_mangoes.mp3`. Without one the device's own voice speaks, if it has the language. Without that the line is only shown; English is never said in place of Tamil. Lines marked `only: 'en'` ("A for apple!") are said in English in both languages, from the recording in `en`. There are no recordings yet.

## Moti and the yard

Moti is Dance Twin's character (`../dance-twin/twin`), in a yellow jumper: `moti.ts` lets it copy the child while an answer is open and act by itself in between. This game therefore needs the `dance-twin` folder. The yard (`stage.ts`) is a few merged meshes with painted colours, without shadow maps.
