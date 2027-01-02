# Plan

The owner's plan "MoveNWow Global Discovery Platform 1.0" has 47 parts. Order of work:

1. **A, technical base:** audit; one rule for what may be found; titles, canonical, hreflang, site map, robots, structured data; the app's
   addresses stay as they are.
2. **B, product:** home page, catalogue from one source, game pages, industry pages, one set of questions, colours, share pictures.
3. **C, answers:** twelve guides, brand facts, `llms.txt`, robots policy, a comparison with sources.
4. **D, measuring and administration:** statistics with consent, search codes, IndexNow, the "Search" area in the dashboard.
5. **E, release:** speed, access, tests in CI, documents, one pull request.

Decisions taken on the way:

- **Twelve guides, not fourteen.** "How motion gaming works" is the second half of "What is motion gaming"; "Motion gaming for schools" is
  split between "Movement-based learning" and the page for schools. Both pairs are answered by the same search results, and two pages for
  one question weaken each other. The comparison with Kinect and Nex Playground is the twelfth; controllers are a part of the first.
- **No new dependency, no new table, no second CMS.** The dashboard changes titles, descriptions, pictures, visibility, redirects and
  services. Texts stay in the code, where both languages are checked together.
- **Everything that needs an account of the owner is off** until they enter their own ID.
