# Setting up codes by e-mail

About an hour, and up to a day until the DNS entries are known everywhere. You need: the hosting panel, the place where the domain's DNS is kept, and the private folder `site-private`.

**Never send a password or key in a chat, a mail or a picture. They go from the panel into `config.php` only.**

The examples use `movenwow.com`. Take the real values from your own panel.

## 1. A mail account for sending

1. Hosting panel, "E-mail accounts", "Create": `no-reply@movenwow.com` with a long random password.
2. On the account's page open "Connect devices" (cPanel) or "Configuration" (hPanel). Write down the **outgoing server (SMTP)**, its **port** and whether it is **SSL/TLS (465)** or **STARTTLS (587)**.
3. Look up how many mails an hour the hosting allows. Each sign-in by e-mail is one mail. If it is less than you expect on a busy day, use a mail service (for example Amazon SES, Brevo or Zoho ZeptoMail). It gives you the same four values: server, port, user, password.

## 2. Tell the server

In `site-private/config.php`:

```php
'mail' => [
    'how' => 'smtp',
    'from' => 'no-reply@movenwow.com',
    'name' => '',                       // empty: the brand name from the dashboard
    'smtp' => [
        'host' => 'mail.movenwow.com',  // from step 1
        'port' => 465,
        'security' => 'tls',            // 465: 'tls', 587: 'starttls'
        'user' => 'no-reply@movenwow.com',
        'password' => '...',
    ],
],
```

Or the same as `SITE_MAIL_...` and `SITE_SMTP_...` in `site-private/.env` (see `.env.example`).

Then in the dashboard, Settings, E-mail: "Send a test mail".

## 3. Three DNS entries, so that mails do not land in spam

In the DNS of `movenwow.com` (many panels have a page "E-mail deliverability" that does the first two for you):

| What | Type | Name | Example value |
| --- | --- | --- | --- |
| SPF: who may send | TXT | `@` | `v=spf1 include:_spf.YOUR-HOSTING.com ~all` |
| DKIM: a signature | TXT | `default._domainkey` | `v=DKIM1; k=rsa; p=MIIBIjANBgkq...` (the panel shows it whole) |
| DMARC: what to do with false ones | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:hello@movenwow.com` |

- There may be **one** SPF entry only. If there is one already, add your `include:` to it.
- The name before `._domainkey` can be another word at your hosting.
- After two weeks without trouble, change `p=none` to `p=quarantine`.

## 4. Try it

1. Send the test mail to a Gmail address. In Gmail open it, three dots, "Show original". SPF, DKIM and DMARC have to say **PASS**.
2. In `config.php` set `accounts.on` to `true`. The website and the app show a sign-in only when they know about it, too.
3. Sign in on the website with your own address. The code has to come within a few seconds, and not in spam.
4. Try Tamil as well, and an address at another provider, such as Outlook.

## If something does not work

| You see | Look at |
| --- | --- |
| "mail is switched off" (`mail_off`) | `mail.how` in `config.php` |
| "the mail did not go out" (`mail_failed`) | the hosting's error log: a line with `Site\MailProblem` names the step, for example "sign-in" for a wrong password. It never holds a code or an address |
| the code comes late | the code has to go out while the person waits; some hostings queue mails. Use a mail service |
| it lands in spam | step 3, and `from` has to be an address of the same domain |
| "too many" (`rate_limited`) on an event with one Wi-Fi | raise `perNetworkHour` under `accounts.codes` for that day |

Mails to customers that are not codes (welcome, new device, and so on) are listed under E-mails in the dashboard, and sent again there when they failed. Their addresses show only to owners, after the second step. Codes are not listed, on purpose.

What the mails look like: open the files in [letters/](letters/) in a browser. Their data is made up.
