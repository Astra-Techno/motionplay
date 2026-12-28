# Design system

The site of a technology company that sells to businesses: cinematic pictures, large confident
type, close-set sections, exact words. Everything is in `src/style.css` (values, places, type, buttons,
forms) and the parts below. No CSS framework, no icon set, no pictures of text. Helpers: `.tiles` (panels),
`.rail` (a row moved with the finger on a phone), `.go` (a way on with the line arrow), `.btn.light`
(main button on blue or on a picture).

## Colour

| Name                 | Value                             | For                                                                      |
| -------------------- | --------------------------------- | ------------------------------------------------------------------------ |
| `--ink`              | #090D17                           | the page itself                                                          |
| `--deep`             | #182231                           | second dark ground (`.on-deep`)                                          |
| `--paper`, `--white` | #F5F7FA, #FFFFFF                  | light grounds (`.on-light`, `.on-white`)                                 |
| `--blue`             | #2563EB                           | buttons, marks on light, the closing section. One main button per screen |
| `--sky`              | #38BDF8                           | small marks on dark only: focus, active entry, name of an industry       |
| `--mute`             | #94A3B8 on dark, #4A5768 on light | quiet words (switches by itself with the ground)                         |
| `--line`             | hairline                          | switches by itself with the ground                                       |

`--blue` and `--sky` can be changed in the settings; never write their values in a component. Colour
comes from the pictures. No gradients, except the shade under words that stand on a film.

## Type

Space Grotesk for headings (500 for `h1` and `h2`: the larger the lighter; 600 below), Inter for the
rest, Anek Tamil for Tamil; all served from the site. `h1` 40 to 96 px, `h2` 32 to 64, `h3` 22 to 30, text 17, `.lead` 18 to 23, `.small` 15. Tamil
headings are smaller with taller lines by `:lang(ta)`: a component that sets its own heading size
needs its own `:lang(ta)` rule too. Sentence case. No words in capitals, no small label above a
heading, no single word of a heading in another colour.

## Layout

- `.wrap` centres up to 1520 px; `.sec` gives a section its height; `.sec.first` when it is the first.
- `.cols` is a twelve-column grid; `.c4` to `.c8` set how wide a part is from 900 px on, `.end4` to
  `.end7` push the second part to the right edge. Below 900 px everything stands one below the other.
- Sections change their ground (ink, white, deep, light); neighbours never have the same one unless
  they belong together. Pictures go to the edge of the screen where they carry the page.
- Left-aligned. Facts are lists with hairlines (`SpecList`, `.rules`, `dl`), not cards. No boxes with
  shadows, no rounded cards (radius 4 px on buttons and fields only), no icons above short texts.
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
- "Concept picture, not a real installation" stands once with every picture or group of pictures.

## Motion

Films play while they are on the screen. Headings may come in once with `v-reveal` (26 px, 0.7 s).
Nothing else moves by itself. With reduced motion films stay pictures and nothing comes in.

## Parts (`src/parts`)

| Part                            | Use                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PageHero`                      | first section of an inner page: `title`, `lead`, picture by name or film, buttons in the slot                                                                |
| `PicView`                       | picture by name from `media/`; `concept` writes "Concept picture, not a real installation" beside it; `instead` is the cover shown while the file is missing |
| `FilmView`                      | silent film with poster, loads when near, always stoppable. Contains a button: never put it inside a link                                                    |
| `PhotoPanel`                    | a picture that is a link, with name, one sentence and way on; three to six in `.tiles` (three, two, one beside each other)                                   |
| `CompactCalculator`             | six figures and three results, with the way to the full calculator                                                                                           |
| `QuickEnquiry`                  | the short form that ends a page; the detailed one is `EnquirySection`                                                                                        |
| `SpecList`                      | rows of name and text; `narrow` for a slim column                                                                                                            |
| `FaqList`                       | questions and answers on the light ground                                                                                                                    |
| `EnquirySection`, `EnquiryForm` | the form, with `kind`, `category`, `solution`, `message`, `calculator` preset. `#enquiry` leads to it                                                        |
| `EndCall`                       | blue closing section for pages without a form                                                                                                                |

## Words

`const { ui, to, words, lang } = useSite()`; page texts in `src/content/*.ts` as `Local<…>` with both
languages, shared words in `src/words/ui.ts`, links always as `:to="to('/path/')"`. Texts that may
hold `{brand}` or `{company}` go through `named()`. Voice and allowed facts: BUSINESS_REQUIREMENTS.md.
Title and description of each page: `src/content/meta/*.ts`.
