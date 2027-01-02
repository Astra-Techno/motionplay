# Visitor statistics: switching on Google Analytics

Until you do this, the website counts nobody. It shows no question, loads nothing from Google and keeps
nothing in the visitor's browser. This page takes you through it in about half an hour. The accounts are
yours to open: nobody else can accept Google's terms for you.

Google changes its menus now and then. The links at the end lead to its own help pages (read on
2 January 2027).

## Before you start

1. Have a lawyer read the privacy page. Once an ID is set, it shows an extra part,
   "Visitor statistics, only if you allow them", in English and Tamil. Steps 3 and 4 below make two
   sentences in it true: that single entries go after two months, and that advertising functions are off.
2. Sign in to Google with the account that belongs to the business. Whoever owns it owns the figures.

## Google Analytics, step by step

### 1. Open the account and the property

1. Go to `analytics.google.com` and press **Start measuring**.
2. Account name: the name of your business. Under data sharing you can leave every box empty.
3. Property name: `movenwow.com`. Time zone: India. Currency: Indian rupee.
4. Answer the questions about your business, press **Create**, and read and accept the terms.

### 2. Add the website

1. Choose **Web** as the platform (later: **Admin**, **Data collection and modification**,
   **Data streams**, **Add stream**, **Web**).
2. Address: `https://movenwow.com`. Name: `Website`.
3. **Switch "Enhanced measurement" off**, then press **Create stream**.

The third step matters. Enhanced measurement would count pages a second time. It would also send the
whole address of every link that leads away, and our WhatsApp link holds the visitor's reference number.
The website sends what you need by itself. If the switch was left on: **Admin**, **Data streams**, your
stream, and turn it off there.

### 3. Keep single entries for two months only

**Admin**, **Data collection and modification** (or **Data settings**), **Data retention**: choose
**2 months**. The privacy page promises this. The normal reports keep their totals.

### 4. Leave advertising off

- Leave **Google signals** off. The website refuses it as well.
- Do not link Google Ads. If you want to advertise one day, the privacy page, the question to visitors
  and the website's security rules have to change first.

### 5. Give the ID to the website

1. In your stream copy the **Measurement ID**. It starts with `G-`, and ten letters or digits follow.
2. Open the dashboard of the website, **Search**, and paste it into the field for Google Analytics. Save.

It works at once, without a new build. To switch everything off again, empty the field and save.

### 6. Look whether it works

1. Open `https://movenwow.com` in a private window. A white bar asks "May we count your visit?". On a
   small phone it comes after you have scrolled a little, so that it never covers a button.
2. Press **Allow** and open two or three pages.
3. In Google Analytics open **Reports**, **Realtime**. Your visit shows within a few minutes. The other
   reports can take a day.

To see single events, and which ones to mark as important, go on with
[CONVERSION_TRACKING.md](CONVERSION_TRACKING.md).

## What the visitor sees

- Two buttons of the same weight, **No thanks** and **Allow**. Before "Allow" nothing is loaded from Google.
- The answer stays in the visitor's browser for twelve months. Then the website asks again.
- **Visitor statistics** at the foot of the page opens the question again. Who takes a yes back is no
  longer counted, and Google's cookies are deleted.
- A browser that sends "Global Privacy Control" or "Do Not Track" is never asked and never counted.
- There is nothing of all this on `/account/`, `/app/`, `/demos/class/`, `/demos/party-page/`, pages below
  them, and the dashboard.

So the figures are always lower than the real number of visits: only people who agreed are in them.
Compare month with month, not with the number of downloads on the server.

## Links for your own campaigns

Google Analytics shows which link somebody came through if you add words to it, for example
`https://movenwow.com/download/?utm_source=whatsapp&utm_medium=social&utm_campaign=diwali`.
Use short words without spaces. Never put a person's name or number in such a link: the website drops
what looks like one, but it cannot recognise every name.

## Google Tag Manager: only if you need it

Tag Manager is a second tool for people who manage many tags. For Google Analytics alone you do not need
it, so leave its field empty.

If an agency asks for it:

1. Open a **Web** container at `tagmanager.google.com` and enter its ID (`GTM-`...) in the dashboard, and
   the measurement ID (`G-`...) as well. The website then loads only the container, so nothing is counted
   twice. It uses the measurement ID to stop Analytics when somebody takes a yes back.
2. In the container make **Data Layer Variables** for `page_location`, `page_title` and `page_referrer`
   and for the values in [CONVERSION_TRACKING.md](CONVERSION_TRACKING.md).
3. Add a **Google tag** with your measurement ID and the trigger **Initialization - All Pages**. Under
   its configuration settings add:

   | Parameter | Value |
   | --- | --- |
   | `send_page_view` | `false` |
   | `allow_google_signals` | `false` |
   | `allow_ad_personalization_signals` | `false` |
   | `cookie_expires` | `7776000` |
   | `cookie_update` | `false` |
   | `cookie_domain` | `none` |

4. For each event in the table add a **Google Analytics: GA4 Event** tag with a **Custom Event** trigger of
   the same name, and give it the values of the event and the three page values from step 2. Without
   those three, Google would take the whole address, with everything that stands after the `?`.
5. In each tag, **Advanced Settings**, **Consent Settings**: require `analytics_storage`.
6. Add no tags for advertising and no "Custom HTML" tags. The website's security rules block most of them,
   and the visitors were not asked about them.
7. Press **Preview** and try it, then **Submit**.

Preview mode needs more hosts than the website allows, so its panel on the page may stay empty. The list in
the Tag Assistant window is what counts.

## For developers

- The code is in `website/src/analytics/`. `base.ts` is in every page and does nothing without an ID; the
  rest is loaded only when there is one. `events.ts` is the only list of events.
- The script is Google's own, added by our file after the yes. No code stands in the page, so the content
  policy in `website/server/public/.htaccess` needs no `'unsafe-inline'`. It names only the hosts that
  Google lists for Analytics without advertising.
- Google's script cannot be unloaded. So after a withdrawal, and on the way from a counted page to one that
  is not counted, the page is loaded anew.
- Tests: `tests/unit/websiteAnalytics.test.ts`, `website/tests/analytics.spec.ts` (Google is played there),
  `php website/server/tests/seo-ids.php`. With Google's real script it was not tried before there was an ID:
  do step 6 on the first day.

## Google's pages

- [Set up Analytics for a website](https://support.google.com/analytics/answer/14183469?hl=en)
- [Measurement ID](https://support.google.com/analytics/answer/12270356?hl=en-419)
- [Enhanced measurement](https://support.google.com/analytics/answer/9216061)
- [Data retention](https://support.google.com/analytics/answer/7667196?hl=en)
- [Privacy controls in Google Analytics](https://support.google.com/analytics/answer/9019185?hl=en)
- [Cookies of Google Analytics](https://support.google.com/analytics/answer/11397207?hl=en)
- [Set up the Google tag in Tag Manager](https://support.google.com/tagmanager/answer/15756616?hl=en)
- [Events in Tag Manager](https://support.google.com/tagmanager/answer/13034206?hl=en-GB)
- [Consent in Tag Manager](https://support.google.com/tagmanager/answer/10718549?hl=en)
- [Settings of the tag](https://developers.google.com/analytics/devguides/collection/ga4/reference/config),
  [consent mode](https://developers.google.com/tag-platform/security/guides/consent),
  [content policy](https://developers.google.com/tag-platform/security/guides/csp) (for developers)
