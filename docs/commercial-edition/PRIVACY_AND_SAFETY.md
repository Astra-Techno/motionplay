# Privacy and safety

What the app does with people's data and how they stay unhurt: the facts, what the studio has to do itself, and texts for the wall. Covers part 30 of the plan. State: 2 January 2027.

**No lawyer, no doctor and no Tamil reader has read any of this.** It is a description and a draft, not advice. What has to be done before the opening: [`COMMERCIAL_RELEASE_CHECKLIST.md`](COMMERCIAL_RELEASE_CHECKLIST.md#2-words-law-and-insurance).

| You look for | Here |
| --- | --- |
| What happens to the camera's picture | [The camera](#the-camera) |
| What is kept, and how it is deleted | [What the desk keeps](#what-the-desk-keeps-and-for-how-long), [Forgetting](#forgetting) |
| Children and their parents | [A guardian's yes](#a-guardians-yes) |
| Distance, movement, flashing, emergency | [Playing safely](#playing-safely) |
| Something to print | [For the wall](#for-the-wall) |

## The camera

- The camera's pictures are looked at **on the device** and thrown away at once. From each only the places of the body's joints are left, as numbers.
- With a phone as the TV's camera and the app on both, the phone sends **only those points**, encrypted, over your own Wi-Fi. No picture leaves the phone.
- In the **browser** version a phone too weak to follow the body itself sends its picture to the game's screen, and nowhere else. It is not kept there either.
- To know the player again, the app remembers the average colour of the shirt and the sizes of the body in the memory of the running page. No face is looked at. It is gone after three minutes without anybody, with "Change player" and at the end of a session.
- Nobody's age, mood or health is guessed.
- **In a studio and in an exhibition no game films, photographs or listens.**
- Which code opens a camera, and which can send anything at all, is a short list in a test (`tests/unit/waysOut.test.ts`). It fails when somebody adds one.

Body points and a shirt's colour belong to a person while they play. Whether the law counts that as personal data, although it is not kept, is one of the questions for the lawyer.

## What the desk keeps, and for how long

| What | Where | How long |
| --- | --- | --- |
| Made-up name, greeting | A table of its own, beside the record | 30 days (1, 7, 30 or 90), or until deleted |
| Visit code, only after the player's yes | The same table | A year, or until deleted |
| Sessions, rounds, scores, times | The record on this device | Until the app's data is cleared |
| Made-up names beside the best scores on the screen | The score lists on this device | 14 days, or as long as the name itself: they go together. The score stays |
| Payments, receipts, refunds, reasons | The record on this device | The same |
| Name and a hash of the PIN of each member of staff | The settings on this device | Until removed. Their name stays in the record of what they did |

Never kept by the desk: real names, phone numbers, e-mail addresses, pictures, video, card numbers. Nothing is sent over the internet.

The record can't be changed, so no name of a player is ever written into it. Names are in the separate table and can really be deleted. After that only the numbers are left. (Deleted means that the app has no copy any more. Somebody who takes the storage chip out might still find traces.)

Free text is the one place where a name could slip in: a reason, a note of a payment. These stay in the record. Staff should never write a person's name there, and the boxes say so.

## Forgetting

- By itself: names and greetings older than the chosen number of days go at every start of the app, and once a day while it stays on.
- **Delete all names now** (Settings, Privacy): every name, greeting and visit code at once.
- **Forget this player** (Settings, Privacy, when visit codes are on): everything kept under one visit code. Their made-up name goes from the score lists as well, also where somebody else used the same one.
- **Somebody asks what you have about them, or wants it deleted:** ask for their visit code or the made-up name and the day. Delete it with them watching. Without a code and without the name nothing can be found, because there is nothing that points to them. Write down that you did it, and not for whom.
- Copies and tables that you saved are yours to delete. A copy holds no names; the sessions, payments and rounds tables can, until the names are deleted.

## Asking

- **A made-up name** is offered; a player can stay without one.
- **A visit code** is off to begin with. Once on, the desk shows the sentence to read aloud, in English and Tamil, and the code is written down only after a yes. "Came again" counts nobody else.
- **No filming, no listening.** While a studio or an exhibition is on, no game films or photographs anybody, and none listens for a spoken name: the device's own speech service may send the sound to its maker. There is no switch for it. (At home Dance Twin's recorder asks for everybody's yes, and a parent's for a child, each time; Skybound's party photo needs the player's own raised hand.)

The words for players are in `venue/safety.ts`: safe play, the line for those who watch, the camera, and the visit code, in English and Tamil. **The Tamil has not been checked by a reader.**

Whether this is enough under the Digital Personal Data Protection Act, above all for children, is a question for a lawyer. Nobody has looked at it yet.

## A guardian's yes

The app asks nobody's age and can't see it. So the **staff** ask, before the session:

1. **Under 18: is a parent or guardian here?** Small children play only with one beside them. If nobody is there, they don't play.
2. Show them the notice on the wall, or read it aloud. Let them ask.
3. **Their yes, in words, before the camera sees the child.** The parent says it, and the child too. A no of either of them counts.
4. Use a made-up name, and no visit code for a child.
5. No photo or film by the staff either. A parent who films their own child keeps other children out of the picture.

The app has **no field** in which this yes is written down. If the lawyer says that it has to be proved (the Digital Personal Data Protection Act asks for a parent's yes that can be checked, for everybody under 18), use the paper below and keep it locked away, apart from the desk. Do not type the names into the app.

## At home

Not the desk's, but on the same device when it is used at home too. None of this is shown, used or written while a studio or an exhibition is on.

| What | How long |
| --- | --- |
| Players: a nickname, one of our pictures, an age group chosen by hand, how they like to play | Until they are deleted on the Players page |
| Goals: numbers under a made-up id | With the player. For an account's player: when they, or the account, are deleted. A sign-out keeps them for the next sign-in |
| Names and scores of a party | 12 hours after the last round |

**Forget all players** in the settings deletes all of it at once. The names of a studio are not in it: they are deleted at the desk.

The menu's camera for hands opens only after somebody switched it on, says so as long as it is open, and is never there in a studio or an exhibition. The same goes for the test page for two players, which keeps nothing.

## Who gets where

With a PIN set, a visitor reaches the games and nothing else: every other address, a link of the app and the remote's Back key end at the desk's door or stay in the game. An exhibition without a PIN trusts whoever stands at the device with the settings, but never shows the family's pages. Test: `tests/unit/pageDoors.test.ts`.

## Playing safely

Written for the person who runs the studio. It is no medical advice, and no doctor has read it.

**The room.** 2 metres free on every side of the player, nothing to trip over, a dry floor that is not slippery, a line for those who watch. The camera phone and its cable stand where nobody steps. Nobody but the player in the camera's picture.

**How they should move.** Say it to every new player, and show it:

- Warm up for a moment: roll the shoulders, a few small steps.
- Small and quick is enough. The camera needs no hard blow, no high jump and no deep squat.
- Land softly with bent knees, feet as wide as the shoulders. Stay on the spot that is marked.
- Hands empty, or only what the staff gave you. Shoes closed and tied, or bare feet on a clean dry floor. No socks on a smooth floor. Tuck in a dupatta or the end of a saree, take long chains off.
- Water and a break after ten minutes. Two sessions in a row only if they want to and look well.

**Who should ask a doctor first, or only watch:** pain in the heart or chest, high blood pressure, a recent operation or injury, trouble with balance, back or joints, pregnancy, epilepsy or an earlier seizure. The staff do not decide whether somebody is well enough. They say the sentence, and offer the easier ways or watching.

**Spectators.** They stand behind a line **at least 2 metres** from the player's place, and not behind the player: there an arm reaches them, and the camera sees them. Prams, bags and glasses stay behind the line too. In a corner or between two stations put a barrier. The screen asks watchers to step back when it sees somebody beside the player; the staff do not wait for it.

**Before a session.** Every session begins with the safe-play lines, large on the screen, and Moti says the most important one. At home and in an exhibition the two that count most stand on the screen while a game opens: 2 metres on every side, and stop when it hurts. Ask every new player whether something hurts or must not be done, and switch it off under the cards: no jumping, no squatting, sitting down, slower, calm effects. Small children play only with an adult beside them.

**Easier and calmer.** Under the cards, and at the desk ("Make it easier for this player"). At home: **Who is playing?**, "Make it easier".

**What the switches promise.** A game is offered only if it can be played in full without what was switched off (`suits` in its `info.ts`; the list follows what each game's code does). "Calm effects" asks every game for less movement of the picture and softer light, as a device with "reduced motion" does; a game that is already open is built again for it. The switches belong to one session and are gone with it.

| Game | No jumping | No squatting | Sitting | Slower |
| --- | --- | --- | --- | --- |
| Skybound, Wall Volley, Brain Jump, Motion Warriors, Ring Rivals, Paint Your World | yes | yes | yes | yes |
| Dance Twin | yes | yes | yes | left out |
| Six Ball Challenge | yes | yes | left out | yes |

**While they play.**

- **Emergency stop** needs no PIN: in the game's menu and at the desk. Picture and sound are gone at once, the screen says "Please stop and stand still", a reload does not end it, and only somebody with a PIN goes on. No paid time runs.
- Play/Pause on the remote stops everything too. It goes on with "Go on" on the same screen.
- When the time is up nobody is stopped in the middle of a movement: the round ends by itself, or at a moment when nobody is in the air, low down or swinging.
- When somebody stands beside the player for some seconds, the screen and Moti ask the watchers to step back. The camera can miss people: look yourself.

**Flashing.**

- The rule for every game is: no strobing. Light that follows the music swells, and bursts fade.
- A hit shows one short bright spot: on the wall in Wall Volley, at the glove in Ring Rivals, on the fighter in Motion Warriors, at the bat in cricket. Many hits in a row are many such spots, in a small part of the picture.
- **Calm effects** leaves that spot out in Ring Rivals, and makes effects fewer and paler elsewhere. It does not promise that nothing ever brightens.
- Measured was only Paint Your World, by a program: at most 1.5 changes a second in one place, where three are the usual limit ([how](../paint-your-world/PERFORMANCE_REPORT.md#flashing)). For the other games nobody has measured it.
- So: whoever had a seizure, or is sensitive to light, asks a doctor first. Lights on in the room, sit or stand far from the screen, stop at the first odd feeling.
- The studio's own screens do not flash. The sign for the time changes its colour slowly, and the paper at a birthday sinks slowly or hangs still.

**When somebody is hurt or unwell.**

1. Emergency stop, or simply step between the player and the screen.
2. Let them sit or lie down. Nobody moves somebody who fell hard. Lights on, others away.
3. Chest pain, fainting, a seizure, a blow to the head, a limb that looks wrong: call an ambulance (112 in India) at once.
4. For a child, call the parent at the same moment.
5. Write down the time, the game and what happened, on paper, not into the app. The screen stays stopped until somebody with a PIN has looked at the floor and the room.

**Not proven.** How far a player really moves, whether two metres are enough for every game, and how soon the camera sees a second person: tried with made-up players on a computer only. Watch every player.

## For the wall

Drafts. **A lawyer must read them, and a Tamil reader the Tamil, before they are printed.** Replace what stands in `[ ]`. Print them large, at the height of the eyes, where people read them **before** they pay, and the first one beside the play area too.

### 1. Play safely

| English | தமிழ் (not read by a reader) |
| --- | --- |
| **Play safely** | **பாதுகாப்பாக விளையாடுங்கள்** |
| Keep 2 metres free on every side. | எல்லா பக்கமும் 2 மீட்டர் இடம் விடுங்கள். |
| Play with empty hands and tied shoes. | கையில் எதுவும் இல்லாமல், ஷூ லேஸ் கட்டி விளையாடுங்கள். |
| Small movements are enough. | சிறிய அசைவுகளே போதும். |
| Stop at once if you feel pain or feel dizzy. | வலி அல்லது தலைசுற்றல் இருந்தால் உடனே நிறுத்துங்கள். |
| Small children play only with an adult beside them. | சிறு குழந்தைகள் பெரியவர் அருகில் இருக்கும்போது மட்டும் விளையாடலாம். |
| Heart trouble, a recent operation, a bad back or knee, pregnancy, or an earlier seizure? Ask your doctor first, and tell us: there are gentler ways to play. | இதய நோய், சமீபத்திய அறுவை சிகிச்சை, முதுகு அல்லது முழங்கால் வலி, கர்ப்பம், முன்பு வலிப்பு வந்ததுண்டா? முதலில் மருத்துவரிடம் கேளுங்கள்; எங்களிடமும் சொல்லுங்கள். மென்மையாக விளையாடும் வழிகள் உண்டு. |
| Watching? Please stay behind the line. | பார்ப்பவர்கள் கோட்டுக்குப் பின்னால் நில்லுங்கள். |

### 2. The camera and you

| English | தமிழ் (not read by a reader) |
| --- | --- |
| **The camera and you** | **கேமராவும் நீங்களும்** |
| A camera follows how you move, so that you can play. | நீங்கள் விளையாட, ஒரு கேமரா உங்கள் அசைவுகளைப் பின்தொடர்கிறது. |
| No picture or video of you is kept or sent over the internet. | உங்கள் படமோ வீடியோவோ சேமிக்கப்படாது; இணையத்தில் அனுப்பப்படாது. |
| We do not ask for your real name. The name on the screen is made up, and is deleted after [30] days. | உங்கள் உண்மையான பெயரைக் கேட்கமாட்டோம். திரையில் வரும் பெயர் கற்பனைப் பெயர்; [30] நாட்களில் நீக்கப்படும். |
| We keep: when somebody played, which game, the score, and what was paid. | நாங்கள் வைத்திருப்பது: எப்போது விளையாடினார்கள், எந்த விளையாட்டு, ஸ்கோர், செலுத்திய தொகை. |
| Under 18: only with the yes of a parent or guardian. | 18 வயதுக்குக் கீழ்: பெற்றோர் அல்லது பாதுகாவலர் சம்மதித்தால் மட்டும். |
| You may say no, and you may ask us to delete your made-up name at any time. | நீங்கள் மறுக்கலாம்; உங்கள் கற்பனைப் பெயரை நீக்கும்படி எப்போது வேண்டுமானாலும் கேட்கலாம். |
| Questions or complaints: [name of the studio, person, phone] | கேள்விகள், புகார்கள்: [ஸ்டுடியோ பெயர், நபர், ஃபோன்] |

Is there a **security camera** in the room? It keeps pictures, and belongs on a sign of its own. Otherwise the second sentence would be read as if it counted for that camera too.

### 3. A parent's yes, on paper

Only if the lawyer asks for it. One sheet for each visit.

> **I am the parent or guardian of the child who plays today.** I have read "Play safely" and "The camera and you". I agree that the camera follows my child's movements during play. No picture is kept. I stay beside my child. I can take this back at any time, and then the play ends.
>
> Date: ________ Name of the parent: ________________ Signature: ________________

> **இன்று விளையாடும் குழந்தையின் பெற்றோர் அல்லது பாதுகாவலர் நான்.** "பாதுகாப்பாக விளையாடுங்கள்", "கேமராவும் நீங்களும்" இரண்டையும் படித்தேன். விளையாடும்போது கேமரா என் குழந்தையின் அசைவுகளைப் பின்தொடர சம்மதிக்கிறேன். படம் எதுவும் சேமிக்கப்படாது. நான் குழந்தையின் அருகிலேயே இருப்பேன். இந்தச் சம்மதத்தை எப்போது வேண்டுமானாலும் திரும்பப் பெறலாம்; அப்போது விளையாட்டு முடியும்.
>
> தேதி: ________ பெற்றோர் பெயர்: ________________ கையொப்பம்: ________________

## Part 30, point by point

| Asked for | State | Where |
| --- | --- | --- |
| Safe movement instructions | On the screen before every session and between the slides; two lines while any game opens | `venue/safety.ts`, `venue/StudioLayer.vue`, `pages/GamePage.vue` |
| Distance of spectators | The line on the slide, and the strip with Moti when somebody stands beside the player | `venue/safety.ts`, `venue/studioLines.ts` |
| Comfort options | Five switches for a session; more at home | `venue/comfort.ts`, `player/style.ts`, `profiles/` |
| Flashing effects | Rule in every game, "Calm effects", the device's "reduced motion"; measured only in one game | `player/style.ts`, each game |
| Emergency pause | Menu, desk, operator's phone; only a PIN goes on | `venue/studioPlay.ts`, `venue/controller.ts` |
| Guardian's consent | By the staff, in words or on paper. **The app does not ask and does not record it** | This page |
| Deletion | By itself, all names, one visit code, all players at home | `venue/controller.ts`, `store/players.ts` |
| Privacy notice | One sentence before every session; the full text is a draft for the wall | This page |
| No unneeded data | A made-up name or none, no phone number, no picture | `venue/names.ts`, `tests/unit/waysOut.test.ts` |
