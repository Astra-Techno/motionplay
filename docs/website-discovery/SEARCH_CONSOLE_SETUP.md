# Google Search Console

Search Console is free and shows how the website does in Google Search: which words people typed, which pages
appeared, and what Google could not read. It needs no script on the website and no question to visitors.

The links at the end lead to Google's own help (read on 2 January 2027).

## 1. Open it and add the website

1. Go to `search.google.com/search-console` and sign in with the Google account of the business.
2. Press **Add property**. Google offers two kinds:
   - **Domain**: enter `movenwow.com`. It covers everything under the name. Proof: an entry at the place where
     the domain was bought. **Take this one if you can sign in there.**
   - **URL prefix**: enter `https://movenwow.com/`, with the slash. Proof: a code on the front page.

## 2. Prove that it is yours

### Way A: an entry in the DNS (for "Domain")

DNS is the list that says where the name `movenwow.com` leads. It is kept where the domain was bought.

1. In Search Console choose **Any DNS provider** (or yours, if it is in the list) and copy the text that begins
   with `google-site-verification=`.
2. Sign in where the domain was bought and open the DNS settings (often "DNS", "DNS zone" or "Name servers").
3. Add a new record: type **TXT**, name `@` (or empty), value: the copied text. Save.
   **Change and delete nothing else there**: the website and its mail hang on the other entries.
4. Back in Search Console press **Verify**. If it says no, wait and try again: an entry can take up to two or
   three days until it can be seen everywhere.

### Way B: a code on the front page (for "URL prefix")

1. Choose **HTML tag** in Search Console and copy the line that it shows.
2. Open the dashboard of the website, **Search**, and paste it into the field for Google Search Console. The
   whole line or only the code, both work. Save.
3. The code gets into the front page when the website is built the next time with the settings from the
   dashboard. To see whether it is there, open `https://movenwow.com`, show the page's source (Ctrl+U) and
   search for `google-site-verification`.
4. Only when you have found it, press **Verify**.

Leave the entry or the code where it is, also afterwards. Google looks again from time to time.

## 3. Tell Google about the pages

1. In the menu open **Sitemaps**.
2. Under **Add a new sitemap** enter `https://movenwow.com/sitemap.xml` and press **Submit**.
3. The state should soon say **Success**. "Couldn't fetch" on the first day often goes away by itself; look again
   the next day.

Once is enough. The website writes this file anew with every build, and Google comes back to it.

For one important new page you can also enter its address in the search field at the top (**URL Inspection**) and
press **Request indexing**. Asking again does not make it faster.

## 4. What to look at each month

Nothing much shows in the first days. Give a new website some weeks.

| Where | Question | What to do |
| --- | --- | --- |
| **Performance**, queries | Which words bring people? Which have many impressions and few clicks? | The title and description of that page do not answer the question. Improve them |
| **Performance**, pages | Which pages are never seen? | Link to them from pages that are seen, or give them more to say |
| **Performance**, countries and devices | Does it fit the people you want to reach? | |
| **Indexing**, **Pages** | Is the number of indexed pages about right? Why are others left out? | "Excluded by noindex" is intended for `/account/`, `/app/`, `/app/tv-test/` and `/demos/party-page/`, in both languages. Errors (404, 5xx) are not |
| **Core Web Vitals** | Are pages slow on phones? | Empty while there are few visitors |
| **Security and manual actions** | Anything there? | Act the same day |
| **Links** | Which websites link to yours? | |

Google sends a mail when something serious happens. Nobody from Google calls to sell you a better place in the
results, and no such place can be bought.

## Google's pages

- [Add a website](https://support.google.com/webmasters/answer/34592?hl=en)
- [Verify your ownership](https://support.google.com/webmasters/answer/9008080?hl=en)
- [Sitemaps report](https://support.google.com/webmasters/answer/7451001?hl=en)
- [URL Inspection](https://support.google.com/webmasters/answer/9012289?hl=en)
- [Page indexing report](https://support.google.com/webmasters/answer/7440203?hl=en)
- [All reports at a glance](https://support.google.com/webmasters/answer/9133276?hl=en)
