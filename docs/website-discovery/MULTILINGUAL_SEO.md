# Languages

- English at `/`, Tamil at `/ta/`. Same paths, no forced change of language by place or browser.
- Each page names itself as canonical, and both languages and x-default (English) in the head and in the site map. `check.mjs` tests that both sides
  name each other. If one language is hidden in the dashboard, the other stops naming it.
- Titles, descriptions, questions, guides, share pictures and structured data are written in both languages. The checker refuses a Tamil page whose
  words are mostly English.
- **No Tamil reader has gone over the texts.** That is the most useful hour a native reader can give, the guides, the download page and the legal
  pages first.
- **Hindi or another language:** add it in `website/src/i18n.ts`. The types then ask for every text, so a half-translated language does not build. That
  is meant so: no page in a language without its words.
