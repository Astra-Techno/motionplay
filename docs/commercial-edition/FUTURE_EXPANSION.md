# Later: eight ideas and what they stand on

Phase E of the plan. **Only written, nothing of this is built** unless a line says so. No dates and no promises: what comes first is decided by what visitors of the first studio really ask for.

For each: the idea, what exists already, what is missing, what could go wrong, and a first small step that shows whether it is worth more.

| Order | Idea | Why there | Needs before it |
| --- | --- | --- | --- |
| 1 | [Motion Warriors](#1-motion-warriors) as a full game | The game is there | The device tests |
| 2 | [More Motion Zen](#5-more-motion-zen) | Smallest step, calm, for all ages | The device tests |
| 3 | [Crazy Olympics](#3-crazy-olympics) | Short turns fit a party and a studio | The device tests |
| 4 | [Full multiplayer](#6-full-multiplayer) | Everybody asks for it, and it is the hardest to get right | Two-player measurements on devices |
| 5 | [Monster Kitchen](#4-monster-kitchen) | Best with two | Hands at two heights tried; better after multiplayer |
| 6 | [Magic Mirror](#2-magic-mirror) | Shows the camera's picture: privacy has to be thought through first | A lawyer's answer |
| 7 | [Consumer subscriptions](#7-consumer-subscriptions) | Only when enough people play | Figures, accounts in real use |
| 8 | [Other countries](#8-other-countries) | Only when it runs well in one | A lawyer for each country |

**What every new game gets for nothing** from `packages/game-kit`: menu, camera and phone, calibration (`calibration/`), the player lock, hands-free buttons (`hands/`), rounds and pauses, play styles (`player/style.ts`), goals (`progress/`), Moti (`companion/`, `voice/`), studio sessions (`venue/`), picture tiers (`stage/`). How to add one: [`docs/new-game.md`](../new-game.md).

## 1. Motion Warriors

**Idea.** A fighting game against the computer where the body is the controller. Punch, guard, lean, duck, charge.

- **Exists:** `apps/web/src/games/motion-warriors/`: three fighters, two arenas, five difficulties, a small career, Tamil and English. It is in the app. Described in [`docs/motion-warriors.md`](../motion-warriors.md). Also Ring Rivals with its robots and low sweeps.
- **Missing:** people who have played it; pictures and sounds of a higher standard; more fighters; fighting for two; a career for each player and not for the device.
- **Risks.** *Space:* real punches: nobody within reach, no second player beside the first. *Children:* fighting; an age from which a studio offers it. *Rights:* the name has not been checked, and the field is crowded. *Body:* shoulders and elbows tire; rounds stay short.
- **First small step:** ten grown-ups play three matches each. Count missed and doubled punches by hand.
- **It works when** they ask for a fourth match, and fewer than one punch in ten is wrong.

## 2. Magic Mirror

**Idea.** The screen becomes a mirror: you see yourself with a costume, a crown or wings that move along. For birthdays and weddings.

- **Exists:** the picture of this device's camera behind the twin in Dance Twin's studio (`packages/game-kit/src/studio/`), the body's points (`packages/motion-core/src/body/`), saving a clip on the device only, drawn costumes on the twin.
- **Missing:** clothes that sit right on a real body, a face to hang glasses on (faces are not followed on purpose), and a picture at all when a **phone** is the camera: it sends points, no picture, so a TV would need its own camera or a new, protected way for the video.
- **Risks.** *Privacy:* this is the first thing that shows and may keep people's pictures. Today no game films in a studio, and the screen promises it to every visitor (`venue/safety.ts`, `PRIVACY`). That promise would have to change, in both languages, with a yes for each picture and a parent's yes for a child. *Rights:* no known characters, film costumes or brands. *Kindness:* nothing that judges or reshapes a body.
- **First small step:** on a computer with a webcam, one crown and one cape, nothing saved. Show it to five families.
- **It works when** it follows a turn of the head without slipping, and parents say yes to it after hearing exactly what is kept.

## 3. Crazy Olympics

**Idea.** A row of silly short disciplines: balloon hurdles, invisible weightlifting, slow-motion finish. A whole family takes turns, and the points add up.

- **Exists:** turns and names of a party (Skybound's party mode, `players/names.ts`, `store/players.ts`), boards for a day (`venue/boards.ts`), the kit's moves: jump, duck, lean, step, raised hands, invented crowds, cheering and fireworks, 30 and 60-second rounds in Wall Volley.
- **Missing:** the disciplines themselves, a running order over several of them, and a score that is fair between a child and a grown-up.
- **Risks.** *Space and floor:* running on the spot and jumps, in socks, in a hurry. *Body:* somebody who wants to win does too much; each discipline needs a way without jumping and one for a chair (`suits`). *Rights:* "Olympics" and the rings are protected words and signs. **It needs another name before anybody outside sees it.**
- **First small step:** three disciplines of 20 seconds, no new pictures, one family evening.
- **It works when** people who are not playing watch and laugh, and nobody asks what to do.

## 4. Monster Kitchen

**Idea.** Hungry monsters order dishes. You catch, stir, chop (with an empty hand) and serve before they get grumpy.

- **Exists:** both hands as pointers (Paint Your World's `tracking/`, the kit's `hands/`), things that fly to somebody (Cricket, Wall Volley), questions with pictures (Brain Jump), Moti as the head chef.
- **Missing:** the game, its pictures and sounds; reliable "take" and "let go" without fingers, since fingers are not followed: resting, or both hands together, must stand for it.
- **Risks.** *Space:* reaching wide to both sides. *Children:* chopping and heat shown as a joke, never as something to copy; no eating contest, nothing about weight. *Stress:* the clock has to be able to be switched off.
- **First small step:** one monster, four dishes, "catch and serve" only, drawn with simple shapes.
- **It works when** a six-year-old serves three dishes without a word from us.

## 5. More Motion Zen

**Idea.** Calm movement with calm pictures: slow arms, breathing, balance, a walk through a garden. For the end of a class, for older people, for a break.

- **Exists:** Paint Your World's calm modes (Living Art, Galaxy Creator) and the shelf "Relaxation" on the menu (`game/shelves.ts`), "calm effects", "slower" and "sitting down" in every game that can do it (`player/style.ts`), a measure of how far somebody moves with ease (`packages/motion-core/src/body/comfort.ts`), music made in code.
- **Missing:** the exercises, somebody who knows movement to choose them, a quiet voice in Tamil and English, a measure of "slow and even" that does not judge.
- **Risks.** *Health:* it must not sound like treatment. No word about healing, pressure or weight. Balancing on one leg needs something to hold on to. *Rights:* recorded music and names of schools of yoga.
- **First small step:** three minutes of slow arms with one garden, sitting or standing, without points.
- **It works when** people breathe out, stay to the end, and want it again the next day.

## 6. Full multiplayer

**Idea.** Two people in front of one screen, together or against each other, in real games.

- **Exists:** `MultiPlayerLock`, `TwoPlayers`, `pairScore` and `PairMeter` in `packages/motion-core/src/body/`, a test page (`packages/game-kit/src/lab/`), and the plan for a game to use it: [`TWO_PLAYER_ARCHITECTURE.md`](TWO_PLAYER_ARCHITECTURE.md).
- **Missing:** all measurements on real devices; `players: 2` in a game's info and everything GamePage needs for it; the desk's session for two; words about the distance between two people; a first game that is made for it. Playing over the internet is another thing altogether and is not planned here: a server, friends, safety of children among strangers.
- **Risks.** *Space:* two people with swinging arms hit each other: about double the width, a line between them. No fighting game and no bat for two. *Fairness:* a slow phone with two bodies may fall under 10 readings a second. *Trust:* an exchange of the two during a game is worse than no game for two.
- **First small step:** the test page on your TV and phone, 50 crossings, as its list says. No new code.
- **It works when** nobody was exchanged in 50 crossings with different shirts, and readings stay above 10 a second. Before that nobody says "two players".

## 7. Consumer subscriptions

**Idea.** Families at home pay a small amount regularly for more games, while free play stays.

- **Exists:** accounts, players, an access decision for the server and the app, plans, grants and an offline document, all built and switched off; every game is free. Read [`SUBSCRIPTION_MIGRATION_PLAN.md`](../account-growth-platform/SUBSCRIPTION_MIGRATION_PLAN.md), [`ENTITLEMENT_ENGINE.md`](../account-growth-platform/ENTITLEMENT_ENGINE.md) and [`KNOWN_LIMITATIONS.md`](../account-growth-platform/KNOWN_LIMITATIONS.md) there. The Commercial Edition's licence answers the same decision with `commercialFact()`.
- **Missing:** everything about money: a payment provider, prices, buying, invoices, taxes, refunds, and the stores' rules read on the day it is done. And the most important: enough people who play often.
- **Risks.** *Trust:* nobody is ever moved into paying silently. *Children:* they never buy, and no pressure is put on them. *Law:* recurring payments, consumer protection, taxes. *Work:* people who pay expect an answer on a Sunday.
- **First small step:** none in the program. Look at the figures of free play, and ask twenty families what they would miss.
- **It works when** enough of them come back every week without being reminded.

## 8. Other countries

**Idea.** The same app in other languages, sold by partners who know their country.

- **Exists:** two languages with one table for the kit's words (`packages/game-kit/src/i18n/`), a website with five currencies in its calculator and a page for partners abroad, licences that work without the internet, a build for app stores.
- **Missing:** every game's own words in one place (some older ones are written into the screens), languages from right to left, voices, questions of Brain Jump for another school system, money other than rupees at the desk (`₹`, paise and UPI are fixed there), receipts for other tax laws, times of support.
- **Risks.** *Children's data:* other laws (GDPR in Europe, COPPA in the United States) with other duties. *Rights:* names and marks are checked country by country. *Safety:* rules for public play equipment, and insurers, differ. *Partners:* somebody has to answer when a screen stays black far away.
- **First small step:** one person in one other country plays for a month with the English version, and writes down what they don't understand.
- **It works when** they can set it up from the guide alone.
- **About data abroad:** start with [`PRIVACY_AND_SECURITY.md`](../account-growth-platform/PRIVACY_AND_SECURITY.md).
