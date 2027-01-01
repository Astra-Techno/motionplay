# Progress on several devices

Code: `website/server/app/V1/Join.php` (joining), `Progress.php` (reading, writing, rounds), `Players.php`. Shared rules and cases: `website/contracts/progress.json`; the server's tests play the cases, and the app has to play the same ones. Endpoints: [API_CONTRACTS.md](API_CONTRACTS.md).

A television loses the internet, a phone plays meanwhile, a request is sent twice because its answer got lost. So a device never says "this is the progress now". It says "this is what I know", and two such documents are joined.

## The document

One for each player and game, with up to five parts:

| Part | What it is for | Of two values stays |
| --- | --- | --- |
| `best` | scores, longest rally | the higher |
| `low` | a shortest time | the lower |
| `set` | beaten rivals, opened levels | every word, each once |
| `count` | experience, number of jumps | for each installation its higher reading; the total is the sum |
| `prefs` | the chosen runner, the pace | the newer; at the same moment the one whose JSON text sorts higher |

Joining gives the same result in any order, and the same document twice changes nothing. So there is no conflict that anybody has to decide, and a device may simply send everything again when it is unsure.

Something that goes down, such as coins that are spent, does not fit into these parts. Count what was earned and what was spent as two counts.

### Counts and installations

A count keeps one reading for each installation; otherwise the 300 points of the television and the 20 of the phone could not be added without counting something twice.

- A device writes and reads **its own count under its `X-Install` value**.
- The server keeps a short one-way code of it instead. Other devices get that code as the key, join it like any word and may send it back.
- Why not the value itself: whoever knows the `X-Install` value of a device could finish a sign-in that was begun there.
- A device cannot make the count of another one smaller, because the higher reading stays. It could write one higher, in its own account only. A score here is for fun and decides nothing.

### Limits

Unknown parts are refused, and so are texts where a number belongs, names outside `A-Z a-z 0-9 _ . : / -` and space, and documents over 24,000 bytes. At most 60 names in a part, 200 words in a list, 60 installations in a count. When joining goes over that, always the same ones stay (names and words: first of the alphabet; installations: the highest counts). Anything else would depend on the order.

A choice (`prefs`) from a clock that is more than a day ahead is left out. Otherwise one television with a wrong date would win for years.

## Two devices at the same moment

`POST /progress/sync` joins inside one transaction with the player's row locked. The second device waits for the first, reads what it wrote, and joins with that. The test sends 30 different documents of two devices at once and finds all 30.

`version` goes up only when something changed. It is for the device to see that something is new; nothing is ever refused for an old version.

A document that will not do is named under `refused`. The others in the same request are kept.

## Achievements

`{game, code, at}`. The earliest time stays. A time in the future becomes now. At most 200 for each game.

## Rounds

`POST /game-sessions` adds to the account's own history. A round counts once by its `id`, which the device makes when the round ends, so the whole offline queue can be sent again. Refused, each with a reason: a time more than 5 minutes ahead or older than 90 days, more seconds than lie between start and end, more than 4 hours, a game that is not in the catalogue, a player who is not in this account. What was refused will be refused again, so the device drops it.

## When a game is switched off

Nothing happens to the progress. The catalogue, plans and grants decide whether somebody may play now; they are not asked when progress is read or written. A round that was played before the game was switched off still counts.

## Guests

A guest plays with everything on the device and nothing on the server. After signing in, the device makes the players it has with `POST /profiles`, with the same `id` each time so that a lost answer makes no second one, and sends their progress and its queue of rounds. If the account has a player of that name already, which two belong together is for the person to say, not for the server.

## Deleting

Deleting a player deletes its progress and achievements at once. Its rounds stay in the account's history without the player. Deleting the account deletes all of it. A device that still has the deleted player must not make it again by itself: it makes only players that were never on the server.
