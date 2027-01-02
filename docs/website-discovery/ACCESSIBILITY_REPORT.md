# Access for everybody

Aim: WCAG 2.2 AA. Checked by program and by looking at pictures. **No person with a screen reader has tried it, and this is no certificate.**

| Point | How checked | Result, 2 January 2027 |
| --- | --- | --- |
| Contrast of words | `tools/seo/contrast.mjs`: each line of words against the colour really behind it, 118 pages at 1440 and 390 px | 71 places wrong before, none now. Words over pictures and films were looked at by eye |
| Size of links and buttons | same, 24 x 24 px | none too small |
| Focus | same, contrast of the ring | visible everywhere |
| One H1, headings in order, alternative text, language of the page | `tools/seo/check.mjs`, `tests/pages.spec.ts` | no fault |
| Nameless buttons and fields | `tests/pages.spec.ts` | none |
| Width on phones, tablets, screens | `tests/pages.spec.ts`, every page in all sizes of the test | nothing sticks out |
| Keyboard | menu, forms and the statistics bar in tests; the rest by hand in part | works where tried |
| Less motion | films stand still and nothing slides in when the device asks for that | in the code of every moving part |
| Films | no film has sound, so there is nothing to caption. Each has a name and words beside it that say what it shows, and a pause button | |
| Tables in guides | a list with the column's name on narrow screens | looked at in both languages |

**The colours:** white small words stand on darker blue #4666EB and darker red, because white on #5B7CFA and #E94B4B is enough only for large words. Navy stands on buttercream and
warm white. See `website/DESIGN_SYSTEM.md`.

**To do by people:** once through the site with TalkBack or NVDA, once with the keyboard alone, once at 200 percent.
