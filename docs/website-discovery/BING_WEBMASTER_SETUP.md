# Bing Webmaster Tools

The same for Microsoft's search engine, free as well. Do [Google Search Console](SEARCH_CONSOLE_SETUP.md) first: then it takes five
minutes.

Microsoft's help pages open only in a browser with scripts and could not be read for this guide. The steps
come from Microsoft's own blog and its documentation (links below, read on 2 January 2027). Names of buttons may
differ a little.

## 1. Sign in

Go to `www.bing.com/webmasters` and sign in with an account that belongs to the
business.

## 2. Add the website

### Way A: take it over from Google (shortest)

1. On **My Sites** press **Import**.
2. Sign in with the Google account of your Search Console and press **Allow**. Bing asks to see the list of your
   websites and their sitemaps.
3. Choose `movenwow.com` and press **Import**.

Ownership and the sitemap come along. Bing looks at Google again from time to time, so if you take the
permission back, prove it in one of the other ways. Figures can take up to 48 hours.

### Way B: a code on the front page

1. Enter `https://movenwow.com/` under **Add a site** and choose the way with the **meta tag**.
2. Copy the line. It looks like `<meta name="msvalidate.01" content="..." />`.
3. Open the dashboard of the website, **Search**, and paste it into the field for Bing. The whole line or only the
   32 signs, both work. Save.
4. The code gets into the front page when the website is built the next time with the settings from the
   dashboard. Show the source of the front page (Ctrl+U) and search for `msvalidate`.
5. Only when you have found it, press **Verify** at Bing.

### Way C: an entry in the DNS

1. Choose the way with the DNS record. Bing shows which type of record, which name and which value to enter.
2. Sign in where the domain was bought, open the DNS settings and add exactly that as a **new** record.
   Change and delete nothing else there.
3. Press **Verify** at Bing. If it says no, wait and try again: an entry can take a day or more.

Leave the code or the entry where it is afterwards.

## 3. Sitemap

Open **Sitemaps**. If the list is empty, press **Submit sitemap** and enter `https://movenwow.com/sitemap.xml`. Once is
enough.

## 4. What to look at each month

| Where | Question |
| --- | --- |
| **Search Performance** | Which words bring impressions and clicks, and on which pages? |
| **Sitemaps** | Was the file read, and without errors? |
| **URL Inspection** | Is one certain page in the index? If not, what does Bing say about it? |
| **Site Scan** | Broken links, missing or double titles. Start one yourself, now and then |
| **Recommendations** | The few things that Bing would change first |

The numbers will probably be smaller than at Google. They are useful all the same: a broken link that Bing finds is
broken for Google too.

## Microsoft's pages

- [Import from Google Search Console](https://blogs.bing.com/webmaster/september-2019/Import-sites-from-Search-Console-to-Bing-Webmaster-Tools)
- [Start using Bing Webmaster Tools, 2025](https://blogs.bing.com/webmaster/2025/6/Start-Using-Bing-Webmaster-Tools-to-Improve-Your-Site-Visibility/)
- [The meta tag, explained for WordPress](https://learn.microsoft.com/en-us/bingwebmaster/verifying-wordpress)
- [Add and verify a site](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) (opens only in a browser)
