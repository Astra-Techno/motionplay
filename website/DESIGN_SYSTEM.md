# Design system

The site of a technology company that sells to businesses: cinematic pictures, large confident
type, clear surfaces of colour, exact words. Everything is in `src/style.css` (values, places, type, buttons,
forms) and the parts below. No CSS framework, no icon set, no pictures of text. Helpers: `.tiles` (panels),
`.rail` (a row moved with the finger on a phone), `.go` (a way on with the line arrow), `.btn.light`
(main button on a coloured ground or a picture), `.btn.get` (the free app).

## Colour

The owner's colours: cornflower blue, coral red, buttercream, midnight navy, warm white, white. Navy is for pictures
and games, because they glow on it. Light grounds are for reading. Cornflower, buttercream and coral are whole
surfaces with large words, never small ornaments all over a page.

| Name | Value | For |
| --- | --- | --- |
| `--ink` | #172033 | midnight navy: the page itself, words on light grounds |
| `--deep` | #202C45 | second dark ground (`.on-deep`) |
| `--paper`, `--white` | #FAFAF7, #FFFFFF | light grounds (`.on-light`, `.on-white`) |
| `--cream` | #FFE7A3 | buttercream: a ground with navy words (`.on-cream`), one large line on navy |
| `--cornflower` | #5B7CFA | a large ground with **large** white words (`.on-cornflower`); thin lines on navy |
| `--coral` | #E94B4B | a ground with **large** white words (`.on-coral`), only where the free app is given |
| `--blue`, `--blue-dark` | #4666EB, #3A59DB | cornflower as dark as small white words need it: buttons and their hover, marks on light grounds |
| `--red`, `--red-dark` | #CF3535, #B32929 | coral as dark as small white words need it: the download button (`.btn.get`) and its hover |
| `--sky` | #FFE7A3 | buttercream as a mark on dark grounds: focus, active entry, name of a group. On light grounds it cannot be seen |
| `--mute` | #B4BED0 on dark, #4B566B on light | quiet words (switches by itself with the ground) |
| `--soft` | #DBE3EE | words on a picture, a little quieter than white |
| `--line` | hairline | switches by itself with the ground |

Contrast, measured (small words need 4.5; words of 24 px, or 19 px bold, and parts of controls need 3):

| On | white | navy | cream | `--mute` | `--blue` | `--red` |
| --- | --- | --- | --- | --- | --- | --- |
| navy `--ink` | 16.3 | | 13.3 | 8.7 | 3.4 | 3.3 |
| `--deep` | 13.9 | | 11.4 | 7.4 | 2.9 | 2.8 |
| `--paper` | | 15.6 | 1.2 | 7.1 | 4.6 | 4.8 |
| white | | 16.3 | 1.2 | 7.4 | 4.8 | 5.0 |
| `--cream` | 1.2 | 13.3 | | 6.1 | 4.0 | 4.1 |
| `--cornflower` | **3.7** | 4.4 | 3.0 | | | |
| `--coral` | **3.8** | 4.3 | 3.1 | | | |
| `--blue` | 4.8 | 3.4 | 4.0 | | | |
| `--red` | 5.0 | 3.3 | 4.1 | | | |

Rules:

- Words on cornflower and coral are white and large, without exception: a note or a caption there does not pass.
  Needs a section small words, its ground is `--blue`, buttercream or navy.
- On buttercream every word is navy or `--mute`; blue only as a line or a ring.
- `.btn.get` is for getting the free app and nothing else. Everything else that matters is `.btn` (blue); on a picture
  or on a coloured ground `.btn.light`.
- A dark part inside a light section gets `.on-ink`, a light one inside a dark section `.on-white`: then quiet words,
  lines, fields and the focus ring fit by themselves.
- The focus ring is light with a dark band inside on dark grounds, blue on light ones, white on cornflower and coral:
  one of its colours always has 3 to 1. Never take it away.
- `--blue` and `--sky` can be changed in the settings; never write their values in a component. No gradients, except
  the shade under words that stand on a film. The games' own pictures bring every other colour.
- `node website/tools/seo/contrast.mjs` looks at every finished page (how: its first lines) and says what does not
  pass. Run it after every change of a colour or a ground.

## Type

Space Grotesk for headings (500 for `h1` and `h2`: the larger the lighter; 600 below), Inter for the
rest, Anek Tamil for Tamil; all served from the site. `h1` 40 to 96 px, `h2` 32 to 64, `h3` 22 to 30, text 17, `.lead` 18 to 23, `.small` 15. Tamil
headings are smaller with taller lines by `:lang(ta)`: a component that sets its own heading size
needs its own `:lang(ta)` rule too. Sentence case. No words in capitals, no small label above a
heading, no single word of a heading in another colour. The title of the home page is written as the owner wrote it.

## Layout

- `.wrap` centres up to 1520 px; `.sec` gives a section its height; `.sec.first` when it is the first.
- `.cols` is a twelve-column grid; `.c4` to `.c8` set how wide a part is from 900 px on, `.end4` to
  `.end7` push the second part to the right edge. Below 900 px everything stands one below the other.
- Sections change their ground (ink, white, deep, light); neighbours never have the same one unless
  they belong together. At most one cornflower, one buttercream and one coral surface on a page; the
  buttercream `EndCall` is that one on inner pages. Pictures go to the edge of the screen where they carry the page.
- Left-aligned. Facts are lists with hairlines (`SpecList`, `.rules`, `dl`), not cards. No boxes with
  shadows, no rounded cards (radius 8 px on buttons and fields only), no icons above short texts.
- Two pages of the same kind differ in their content; two sections in a row differ in their shape.

## Pictures

- They carry the pages: full width, or in `.tiles` as `PhotoPanel`. Never small beside an icon.
- Words on a picture stand at its foot on `--shade-foot`, or at its left on `--shade-side`. No other
  overlay, no colour over a picture, no rounded corners, no border.
- Shapes: 4 / 5 for panels, 16 / 9 for films, 21 / 9 for the first picture of an inner page, 4 / 3 on
  a phone.
- Rooms, people and setups are renders of one kind: dark or evening light, one screen as the source of
  light, the play area as a thin light outline on the floor. The outline is the sign of the brand
  (`FloorLine`), whatever its name will be: it stands in the partner section of the home page, nowhere else.
- A game is shown by its own recording. A game without one gets a drawn player (`PoseFigure`), never its
  menu picture.
- "Concept picture, not a real installation" stands once with every picture or group of pictures.

## Motion

Films play while they are on the screen. Headings may come in once with `v-reveal` (26 px, 0.7 s).
Nothing else moves by itself. With reduced motion films stay pictures and nothing comes in.

## Parts (`src/parts`)

| Part                            | Use                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PageHero`                      | first section of an inner page: `title`, `lead`, picture by name or film, buttons in the slot                                                                |
| `PicView`                       | picture by name from `media/`; `concept` writes "Concept picture, not a real installation" beside it; `instead` is the cover shown while the file is missing |
| `FilmView`                      | silent film with poster, loads when near, always stoppable; with `first` only after the page is there. Contains a button: never put it inside a link                                                    |
| `PhotoPanel`                    | a picture that is a link, with name, one sentence and way on; three to six in `.tiles` (three, two, one beside each other)                                   |
| `CompactCalculator`             | six figures and three results, with the way to the full calculator                                                                                           |
| `QuickEnquiry`                  | the short form that ends a page; the detailed one is `EnquirySection`                                                                                        |
| `SpecList`                      | rows of name and text; `narrow` for a slim column                                                                                                            |
| `FaqList`                       | questions and answers on the light ground                                                                                                                    |
| `EnquirySection`, `EnquiryForm` | the form, with `kind`, `category`, `solution`, `message`, `calculator` preset. `#enquiry` leads to it                                                        |
| `EndCall`                       | buttercream closing section for pages without a form                                                                                                                |

## Words

`const { ui, to, words, lang } = useSite()`; page texts in `src/content/*.ts` as `Local<…>` with both
languages, shared words in `src/words/ui.ts`, links always as `:to="to('/path/')"`. Texts that may
hold `{brand}` or `{company}` go through `named()`. Voice and allowed facts: BUSINESS_REQUIREMENTS.md.
Title and description of each page: `src/content/meta/*.ts`.
