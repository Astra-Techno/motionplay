# Design system

The site of a technology company that sells to businesses: cinematic pictures, large confident
type, a lot of space, exact words. Everything is in `src/style.css` (values, places, type, buttons,
forms) and the parts below. No CSS framework, no icon set, no pictures of text.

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

Space Grotesk 600 for headings, Inter for the rest, Anek Tamil for Tamil; all served from the site.
`h1` 42 to 104 px, `h2` 33 to 68, `h3` 22 to 30, text 17, `.lead` 18 to 23, `.small` 15. Tamil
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

## Motion

Films play while they are on the screen. Headings may come in once with `v-reveal` (26 px, 0.7 s).
Nothing else moves by itself. With reduced motion films stay pictures and nothing comes in.

## Parts (`src/parts`)

| Part                            | Use                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PageHero`                      | first section of an inner page: `title`, `lead`, picture by name or film, buttons in the slot                                                                |
| `PicView`                       | picture by name from `media/`; `concept` writes "Concept picture, not a real installation" beside it; `instead` is the cover shown while the file is missing |
| `FilmView`                      | silent film with poster, loads when near, always stoppable. Contains a button: never put it inside a link                                                    |
| `SpecList`                      | rows of name and text; `narrow` for a slim column                                                                                                            |
| `FaqList`                       | questions and answers on the light ground                                                                                                                    |
| `EnquirySection`, `EnquiryForm` | the form, with `kind`, `category`, `solution`, `message`, `calculator` preset. `#enquiry` leads to it                                                        |
| `EndCall`                       | blue closing section for pages without a form                                                                                                                |

## Words

`const { ui, to, words, lang } = useSite()`; page texts in `src/content/*.ts` as `Local<…>` with both
languages, shared words in `src/words/ui.ts`, links always as `:to="to('/path/')"`. Texts that may
hold `{brand}` or `{company}` go through `named()`. Voice and allowed facts: BUSINESS_REQUIREMENTS.md.
Title and description of each page: `src/content/meta/*.ts`.
