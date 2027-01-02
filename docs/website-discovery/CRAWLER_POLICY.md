# Robots

Names and purposes were read in the makers' own documents on 2 January 2027. The list is in `website/tools/seo/files.mjs`.

| Kind | Examples | Today |
| --- | --- | --- |
| Search | Googlebot, Bingbot, OAI-SearchBot, PerplexityBot, Claude-SearchBot, Applebot | allowed |
| Fetches a page because somebody asked | ChatGPT-User, Perplexity-User, Claude-User | allowed |
| Collects pages to train models | GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot, meta-externalagent, Amazonbot | **allowed, the owner can change it** |

- **The switch:** dashboard, Search, Search engines, "Robots that train AI models". Blocking them does not take the website out of Google, Bing or the
  search of ChatGPT: those use other robots. It is a request; who ignores `robots.txt` is not stopped by it.
- Closed to all robots: `/admin/`, `/api/`, `/v1/`. That saves visits and protects nothing: sign-in and rights do that.
- Pages that shall not be found (`/account/`, a party's results) say `noindex` and are **not** closed in `robots.txt`, because a robot that may
  not read a page never sees the `noindex`.
- `llms.txt`: see [GEO_STRATEGY](GEO_STRATEGY.md).
