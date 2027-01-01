# Speed: before and after

Measured on January 2, 2027 by the job "Speed, before and now" (`scripts/perf-accounts.mjs`) on one of GitHub's computers, without a graphics card: `main` (`d234ba6`) against this branch (`3981178`), five runs of each in turns, accounts switched off as in the app that will be published. Middle values; the lowest and highest in brackets.

| | Before | Now | Difference |
| --- | ---: | ---: | ---: |
| First visit, packed | 853 KB | 858 KB | +5.2 KB (+0.6 %) |
| First visit, files | 98 | 100 | +2 |
| All scripts, packed (most load only when needed) | 1,941 KB | 1,990 KB | +49.6 KB (+2.6 %) |
| All styles, packed | 46.3 KB | 57.9 KB | +11.6 KB (+25.1 %) |
| Menu, first picture | 624 ms (564 to 664) | 660 ms (628 to 680) | +36 ms |
| Menu, ready | 592 ms (540 to 632) | 631 ms (600 to 651) | +39 ms |
| Menu, memory | 6.3 MB | 6.3 MB | none |
| Game, ready | 1,727 ms (1,693 to 1,760) | 1,694 ms (1,680 to 1,756) | -33 ms |
| Game, time of a frame | 66.6 ms | 66.6 ms (58.3 to 66.6) | none |
| Game, slowest 5 in 100 frames from | 150 ms (150 to 167) | 150 ms (150 to 167) | none |
| Game, long tasks | 0 ms | 0 ms | none |
| Game, memory | 26.2 MB | 26.2 MB | none |

What it says: a game runs as before. The run before this one (`568b0e6`) had the menu only 3 to 8 ms later, so most of the 36 to 39 ms is the noise of a shared computer; a small cost cannot be ruled out.

The times of frames come from a computer that draws without a graphics card. They compare before and now, and do not say how smoothly a phone or TV plays.

**The server** with 20,000 customers and 500,000 events: every request of the app took 2 to 15 ms, the slowest customer list 119 ms, the figures of 30 days 485 ms. Details in [SERVER_SPEED.md](SERVER_SPEED.md).

**Not measured:** a real phone, tablet or TV; the app with accounts switched on; the owner's shared hosting; many people at once.
