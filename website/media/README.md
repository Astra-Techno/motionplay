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

| File                                                                                                   | What   | Shows                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `skybound`, `cricket`, `wall-volley`, `brain-jump`, `dance-twin`                                       | game   | the five games being played                                                                                                                                                                                                                                                                          |
| `dance-studio`                                                                                         | mixed  | Dance Twin's Studio, a mode inside Dance Twin: the real game screen; the dancer in front of its camera is rendered                                                                                                                                                                                   |
| `tracking`                                                                                             | mixed  | a rendered player; the points and lines are what the games' own tracker found in these pictures                                                                                                                                                                                                      |
| `hero`, `hero-tall`                                                                                    | mixed  | rendered rooms with rendered people (concept pictures, no such places exist); the screens in them show the real games. The film has four of five scenes so far (cricket, wall sport, school, dance), the gaming centre follows under the same name. It begins at the very picture that is its poster |
| `scene-schools`, `scene-play-areas`, `scene-malls`, `scene-events`, `scene-corporate`, `scene-home`    | render | ideas for six kinds of places                                                                                                                                                                                                                                                                        |
| `config-station`, `config-arena`, `config-mega`                                                        | render | the three set-ups in one view and one light, each with a rendered player and the camera on top; the screens show the real games                                                                                                                                                                      |
| `business`                                                                                             | render | a gaming corner with someone who runs it                                                                                                                                                                                                                                                             |
| `share`, `share-…`                                                                                     | render | cuts of the pictures above, for link previews                                                                                                                                                                                                                                                        |
| `logo-mark.svg`, `logo-mark-dark.svg`, `favicon.svg`, `favicon-32.png`, `icon-180.png`, `icon-512.png` | drawn  | a sign without a name: a leaping player                                                                                                                                                                                                                                                              |

## To replace one

Put a file with the same name and size here and build the site again. Nothing else has to change.

- **The logo:** `logo-mark.svg` (white and sky blue) is for dark ground, `logo-mark-dark.svg` for light ground.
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
own: there are five games.
