# Films and pictures of the website

Sizes and names: `../CONTRACTS.md`, part 5. The tools that made them: `../tools/media/`.

The end of a film melts into its first 0.6 seconds, so that it goes round without a jump. The pages begin after that
place (`FilmView.vue`, `begin`); only `hero` begins at its first picture, which is its poster.
`skybound.mp4` went through `mist.py` after `cut.py`: do that again when it is filmed again.

**What each one is** (the page has to say so where it is not the real thing):

- `game`: recorded from the real game, picture by picture at full detail. A program pressed the keys. The
  only change is that the product's name was taken off boards, banners and shirts, because the name
  is not final. The released games are untouched.
- `render`: a computer picture of an invented place with invented people. Not a real installation, not
  a customer, not a photo. The screens in it show pictures of the real games.
- `mixed`: a rendered player together with something real, as said beside it.

| File | What | Shows |
| --- | --- | --- |
| `skybound`, `cricket`, `wall-volley`, `brain-jump`, `dance-twin` | game | the five games being played |
| `ring-rivals`, `ring-rivals-duck`, `ring-rivals-power` | game | Ring Rivals against the robot Volt: a program pressed the keys (`film.mjs`). Nobody stood in front of a camera |
| `motion-warriors`, `motion-warriors-dodge`, `motion-warriors-plasma` | game | Motion Warriors: Agni against Cyber in the Ancient Temple, both there from the start. A program gave the moves; the guard went as a made-up player's body points through the game's own recognition. A cut of the game's picture, a quarter larger, without its bars and words. Nobody stood in front of a camera. The game's `cover.jpg` is an invented picture and is used nowhere here |
| `dance-studio` | mixed | Dance Twin's Studio, a mode inside Dance Twin: the real game screen; the dancer in front of its camera is rendered |
| `paint-…` | game | Paint Your World: the real game, painted by a simulated player (no person in front of a camera), said beside every film. `scripts/paint_world/film.mjs … site` makes the films and their posters; the pond, sea, rain and tools are pictures from its tests |
| `tracking` | mixed | a rendered player; the points and lines are what the games' own tracker found in these pictures |
| `technology` | mixed | player, points and game side by side: a rendered player goes down for a low ball, with the points the games' own tracker found in these pictures, and Wall Volley's player does the same. The game was recorded on its own, played by a program, and laid beside the player at the same moment: say that it is an illustration, not a recording of the tracking driving the game |
| `step-camera`, `step-points`, `step-gesture` | mixed | the same player in the same pose three times: as the camera sees them, with the points the games' own tracker found, and only the points with the way the hand went |
| `hero`, `hero-tall` | mixed | rendered rooms with rendered people (concept pictures, no such places exist); the screens in them show the real games. The film has five scenes: cricket in a mall, wall sport in an office, a school, Dance Twin's Studio and a gaming centre. It begins at the very picture that is its poster |
| `scene-schools`, `scene-play-areas`, `scene-malls`, `scene-events`, `scene-corporate`, `scene-home` | render | ideas for six kinds of places |
| `config-station`, `config-arena`, `config-mega` | render | the three set-ups in one view and one light, each with a rendered player and the camera on top; the screens show the real games |
| `business` | render | a gaming corner with someone who runs it |
| `play-…` (one for each experience) | render | somebody playing, from close behind, in an invented room; the screen shows the real game at that moment; for the experience gallery |
| `live` | render | a grown-up moving in front of an ordinary laptop, the real Dance Twin on its screen in the same pose; for the live demonstration |
| `share`, `share-…` | render | cuts of the pictures above, for link previews of a page that has none in `share/` |
| `share/<page>-<en or ta>.jpg` | as its picture | what chats show for each page, made by `tools/media/share.mjs` out of the pictures here, the logo and the page's own title. Rendered rooms and people are called "Concept picture" in it. `share/made.json` holds what each was made from |
| `logo.svg`, `logo-dark.svg` | drawn | the owner's logo: a ribbon folded into an N, with the name |
| `logo-mark.svg`, `logo-mark-dark.svg`, `favicon.svg`, `favicon-32.png`, `icon-180.png`, `icon-512.png` | drawn | the ribbon without the name; the favicons are flat, so that they stay clear when small |

**The pictures for link previews** follow the titles of the pages. After a change of a title or of a picture, from `website/`:
`npm run build && node tools/media/share.mjs && npm run build`. Only what has changed is made again. Which picture belongs
to which page, and shorter words for a long title, stand at the top of that script.

## To replace one

Put a file with the same name and size here and build the site again. Nothing else has to change.

- **The logo:** `logo.svg` and `logo-mark.svg` (white ribbon) are for dark ground, `logo-dark.svg` and `logo-mark-dark.svg`
  (navy ribbon) for light ground. The app's sign-in page has its own copy: `packages/game-kit/assets/brand/logo.svg`.
- **Films of real players:** `clips/` is kept for them. They come only with written consent of
  everybody in the picture, adults first, and no child can be recognised. Name them
  `clips/<game>-<number>.mp4` with a `.webp` of the same name, and say under them where and when they
  were filmed.

## Where the parts come from

For the Website part of `THIRD_PARTY_NOTICES.md`:

- The people in the rendered pictures are invented, made by `website/tools/media/` from MakeHuman's
  core assets (body, skins, clothes, shoes, hair), CC0 1.0, npm package `ara3d-data` 1.4.0, as for
  Skybound's runner. Badges on clothes were left out.
- The light around the rendered rooms comes from Poly Haven pictures, CC0 1.0, npm package
  `@pmndrs/assets` 1.7.0.
- Rooms, furniture, screens and the logo mark are our own, made in code, with Blender as the tool. No
  photographs are used.

Dance Twin's Studio is a mode inside Dance Twin (`StudioPanel.vue`, `studio.ts`), not a game of its
own. The list of games is `../src/catalogue.ts`.
