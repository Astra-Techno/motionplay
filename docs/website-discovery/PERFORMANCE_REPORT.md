# Speed

**Measured in a laboratory, 2 January 2027:** `website/tools/speed.mjs`, Chromium at phone size with a slowed line and processor, pages from a local server.
No Lighthouse score is claimed and no real visitor was measured.

| Page | | First words | Largest part (aim 2.5 s) | Shift (aim 0.1) | Before scrolling |
| --- | --- | --- | --- | --- | --- |
| `/` | before | 1.2 s | 1.2 s | 0 | 456 KB, film 980 KB |
| | after | 1.1 s | 1.1 s | 0 | 390 KB, film 780 KB |
| `/ta/` | before | 1.7 s | 1.7 s | 0 | 456 KB, film 981 KB |
| | after | 1.3 s | 1.3 s | 0 | 376 KB, film 782 KB |
| `/experiences/skybound/` | before | 1.2 s | 2.3 s | 0 | 319 KB, film 1075 KB |
| | after | 1.2 s | 2.3 s | 0 | 353 KB, film 783 KB |
| `/download/` | before | 1.2 s | 1.2 s | 0 | 238 KB |
| | after | 1.2 s | 1.2 s | 0 | 259 KB |
| `/guides/what-is-motion-gaming/` | new | 1.2 s | 1.9 s | 0 | 290 KB |
| `/ta/faq/` | new | 1.3 s | 1.3 s | 0 | 259 KB |

Runs differ by about 0.1 to 0.2 s, so smaller differences mean nothing. The home page has more sections than before: 1,001 KB instead of 826 KB when somebody scrolls to its end.

- **Response to a press (INP, aim 200 ms) was not measured.** It needs real visitors: Search Console shows it after some weeks with enough visits.
- The picture or words on the first screen load at once, everything below when it comes into sight. Films begin after the first words and only play in sight.
- The camera and body tracking software (15 to 25 MB) loads only after the press that starts a demonstration. `tests/pages.spec.ts` guards that.
- Statistics add about 1 KB while no ID is set.
- AVIF was not added: WebP pictures are small enough here, and a third copy of each would double the build's pictures.
- First byte online before the change: 247 ms in the middle, from a GitHub machine. Measure from India after going online.
