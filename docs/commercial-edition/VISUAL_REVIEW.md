# Visual review

Requirement 36: real pictures of every screen, looked at, and what was wrong put right, at least twice.

Everything here was seen in pictures that a computer took: Chromium, drawn in software, with made-up
bodies and a drawn camera. **No real TV, phone, camera or person was part of it.** Tamil was looked at
for its place on the screen, not for its words: no Tamil reader has checked it.

## Taking the pictures again

```
PLAYWRIGHT_BROWSERS_PATH=/root/.cache/ms-playwright node scripts/visual/shots.mjs --out /tmp/look --port 5180
node scripts/visual/shots.mjs --list                                       the screens
node scripts/visual/shots.mjs --out /tmp/look --flow home,desk --sizes app,tall --lang ta
node scripts/visual/shots.mjs --out /tmp/look --sheets                     the sheets once more
```

- It starts the dev server itself (`MP_URL` names one that runs already). The two flows with a paired
  phone (`setup`, `phonelink`) need port 5180, the only one the pairing server of a dev computer
  accepts; every other flow works on any port.
- A file that is changed while it runs is not seen by it. All flows take 30 to 60 minutes on four cores.
- `sheets/` holds sixteen pictures on each page, one set for every size and language: look at these first.
- `faults.json` lists what a program can see by itself (`scripts/visual/audit.mjs`): words under 28 px
  on a TV of 1080 lines, words that are cut off, covered, outside or on other words, buttons outside,
  the wrong language, the old name, and contrast under 4.5:1, measured against the picture that really
  lies behind the words. It is a list of hints. A moving picture, a shadow or an outline around a letter
  gives false ones.

| Name      | Size                       | What it stands for                                  |
| --------- | -------------------------- | --------------------------------------------------- |
| `app`     | 960x540, drawn twice as large | the app on a TV of 1920x1080: what players see   |
| `tv`      | 1920x1080                  | a browser on such a TV                              |
| `tv720`   | 1280x720                   | a small TV                                          |
| `tablet`  | 1280x800                   |                                                     |
| `desktop` | 1440x900                   |                                                     |
| `phone`   | 844x390                    | a phone on its side                                 |
| `tall`    | 390x844                    | a phone held upright                                |

English at every size; Tamil at `app` and `tall`.

## What was looked at

| Flow | Screens |
| ---- | ------- |
| `home` | the first visit, each kind of shelf, how hard, players, a new player, goals (four pages), a wrong address |
| `settings`, `licence` | the three pages of the settings, the update page, the licence in its three states |
| `setup`, `phonelink` | the camera choice, the phone's code, no camera, the phone's own page (connected, no link, not allowed), a phone that is lost in a game |
| `calibration` | nobody, at the side, too far, too close, ready, too dark, the warm-up |
| `hands` | the cursor and its ring on the menu, on a game's title and on the menu of a paused round |
| the eight games | nobody there, title, menu, playing, paused by the menu, player lost, result |
| `keyboard`, `party` | the titles with keys; Skybound's party with its leaderboard and settings; Dance Twin's studio |
| `switching` | change player, somebody else in the picture, the test for two players |
| `studio` | the show of an empty game and its five slides, welcome, choice, title, menu, playing, paused by staff, emergency stop, time over, thank-you |
| `desk` | first PIN, no prices, settings, staff, queue, free, start, UPI, session, more time, end, stop, money, receipt, money back, numbers, checks, locked, wrong PIN |
| `console` | the operator's phone: pairing, PIN, free, packages, payment, session, stopped, no answer |
| `exhibition` | settings, numbers, nobody, title, menu, held, goodbye |
| `trouble` | camera not allowed, no camera, starting, failed, silent, a TV without its phone, camera pulled out, a game that did not load, no 3D picture |

## First pass: found and put right

**Words on other words**

- A camera that stopped in a round: its message lay under the game's own "Paused. Step into the
  picture", and its button could not be seen. Now the message stands alone in the middle.
- "Try again" lay on the words of every camera error. It stands under them now.
- "The camera is slow" and "It is too dark" lay on the name of the game. They stand under the corner
  with the camera's picture now, where no game writes, and go away while the menu is open.
- The corner's box lay on "Motion Warriors" and on the clock of its fight; upright its words were wider
  than the box.
- Skybound said the same thing twice, one line on the other, when the player left the picture.
- Moti's words lay on the start button of a title.
- The open menu of a paused round stood half over "Get ready!". The game's own words step back now.

**Too small for a sofa** (the floor is 28 px on 1080 lines)

- All four pages of the goals, today's challenges on the home screen, the small lines of the settings,
  the licence, the demo sign, Skybound's ways to play and its party, and the small labels of Wall
  Volley, Dance Twin, Ring Rivals, Motion Warriors and Brain Jump.
- Upright phones: Dance Twin's title was drawn at 6 to 10 px, and the strip, the slides, the choice and the
  goodbye of a hall and a studio at 8 px. They go by the width now.

**Hard to read**

- White on coral (2.7:1), on orange (2.9:1) and on red (3.4:1): the start buttons of Dance Twin, Wall
  Volley and Ring Rivals. The colours are the same ones, darker or with dark letters.
- Six Ball Challenge's first tip stood on the bright pitch without a ground; the pink of Skybound's party.

**Two languages on one screen**

- On a Tamil screen, Six Ball Challenge, Wall Volley and Dance Twin were half in English. Their titles,
  rounds, pauses and results are in Tamil now (**not read by a Tamil reader**), as are "Test numbers" and
  the phone's note on the camera choice.
- "Find me again", "Change player" and the camera's messages always showed both languages. They follow
  the chosen one now.

**Unfinished next to the rest**

- The camera choice, the phone's page and the page for a wrong address still had the first look of the
  project: another font, cyan and pink. They look like the menu now, and a remote finds the way home.
- The menu in a game: links to the left, buttons in the middle, each another width, one alone in a
  second column. Now two even columns.
- While a game is still loading its menu offered "Start again", "Sound" and "Change player".
- Motion Warriors' clock stood at the right of both fighters, not between them, and its pause button
  lay under the menu button.

**One name for one thing**: "Home" for the way to the menu (it was also "Back to home" and "Back to
Home"), "To the games" after a question about players or a new version, "Try again" (it was also "Retry").

