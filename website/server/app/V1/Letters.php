<?php
declare(strict_types=1);

namespace Site\V1;

use Site\{Db, Mails, Settings, Text};

/**
 * Mails to people with an account, in English and Tamil, each as plain words and as a designed page.
 * Tables and styles on each piece, because Gmail and Outlook know little else. No pictures from
 * elsewhere, nothing that tells us who opened it, and no link but to the site's own address.
 * Names that somebody typed stay out: a mail of ours must not carry a stranger's words.
 */
final class Letters
{
    private const ACCENT = '#2563eb';

    private const KINDS = [
        'en' => ['android-phone' => 'Android phone', 'android-tablet' => 'Android tablet', 'android-tv' => 'Android TV', 'android-tv-box' => 'Android TV box',
            'desktop-browser' => 'Computer browser', 'mobile-browser' => 'Mobile browser', 'tv-browser' => 'TV browser', 'other' => 'Another device'],
        'ta' => ['android-phone' => 'ஆண்ட்ராய்டு போன்', 'android-tablet' => 'ஆண்ட்ராய்டு டேப்லெட்', 'android-tv' => 'ஆண்ட்ராய்டு டிவி', 'android-tv-box' => 'ஆண்ட்ராய்டு டிவி பாக்ஸ்',
            'desktop-browser' => 'கணினி உலாவி', 'mobile-browser' => 'மொபைல் உலாவி', 'tv-browser' => 'டிவி உலாவி', 'other' => 'வேறொரு சாதனம்'],
    ];

    /** Subject, heading, words before the big line, words after it. {device} and {time} are the big line of newDevice. */
    private const WORDS = [
        'en' => [
            'code' => ['{brand}: your sign-in code', 'Your sign-in code',
                ['Type this code in the app or on the website to sign in.'],
                ['It works once, for {minutes} minutes. Do not give it to anybody: our team will never ask for it.',
                    'You did not ask for a code? Somebody may have typed your address by mistake. You need not do anything.']],
            'delete' => ['{brand}: code to delete your account', 'Delete your account?',
                ['Type this code to delete your account and everything in it, at once and for good.'],
                ['It works once, for {minutes} minutes. Do not give it to anybody.',
                    'You did not ask for this? Do not type the code, and your account stays as it is. Somebody else may be signed in: open your account and sign out on all devices.']],
            'welcome' => ['Welcome to {brand}', 'Welcome',
                ['Your account is ready. What you play and how far you get now stay with you on every device you sign in on.',
                    'Children need no account of their own. Add them as players of your family.',
                    'We write to you about your account only, unless you say yes to news.'], []],
            'newDevice' => ['New sign-in to your {brand} account', 'New sign-in',
                ['Somebody signed in to your account on a device that we did not know before:'],
                ['Was that you? Then there is nothing to do.',
                    'It was not you? Open your account and sign out on all devices. Then make sure that nobody else can read your e-mail.']],
            'reused' => ['We ended a sign-in to your {brand} account', 'A sign-in was ended',
                ['One of your sign-ins was used from two places at once. To be safe, we ended it. Please sign in again on that device.',
                    'If you did not expect this, open your account and sign out on all devices.'], []],
            'linked_google' => ['Google was added to your {brand} account', 'A new way to sign in',
                ['From now on you can sign in to your account with Google too.',
                    'It was not you? Open your account, sign out on all devices, and write to us.'], []],
            'linked_email' => ['E-mail was added to your {brand} account', 'A new way to sign in',
                ['From now on you can sign in to your account with a code by e-mail too.',
                    'It was not you? Open your account, sign out on all devices, and write to us.'], []],
            'suspended' => ['Your {brand} account is paused', 'Your account is paused',
                ['We have paused your account and signed it out everywhere. Nothing in it is deleted.',
                    'Please reply to this e-mail if you have a question.'], []],
            'restored' => ['Your {brand} account is open again', 'Your account is open again',
                ['You can sign in again. Everything is as it was before.'], []],
            'goodbye' => ['Your {brand} account is deleted', 'Your account is deleted',
                ['Your account is deleted with everything in it: players, progress, history and devices. It cannot be brought back.',
                    'This is our last mail to you about it. We delete our copy of it, with your address, within 7 days.',
                    'You are always welcome to start again with a new account.'], []],
            'feedback' => ['{brand}: there is news about your message', 'There is news about your message',
                ['You wrote to us and asked for an answer. We have answered, or your request is solved.',
                    'To read it, open the app on a device where you are signed in, then Settings, then Help and feedback.'], []],
            'open' => 'Open your account',
            'foot' => '{brand} sent this mail because of your account.',
            'footCode' => '{brand} sent this mail because somebody typed this address.',
            'footGone' => '{brand}',
        ],
        'ta' => [
            'code' => ['{brand}: உங்கள் உள்நுழைவுக் குறியீடு', 'உங்கள் உள்நுழைவுக் குறியீடு',
                ['உள்நுழைய, இந்தக் குறியீட்டைச் செயலியிலோ இணையதளத்திலோ உள்ளிடவும்.'],
                ['இது {minutes} நிமிடங்களுக்குள், ஒரு முறை மட்டுமே பயன்படும். இதை யாரிடமும் சொல்ல வேண்டாம்; எங்கள் குழு இதை ஒருபோதும் கேட்காது.',
                    'நீங்கள் குறியீடு கேட்கவில்லையா? யாரோ தவறுதலாக உங்கள் முகவரியை உள்ளிட்டிருக்கலாம். நீங்கள் எதுவும் செய்ய வேண்டாம்.']],
            'delete' => ['{brand}: கணக்கை நீக்குவதற்கான குறியீடு', 'உங்கள் கணக்கை நீக்கவா?',
                ['இந்தக் குறியீட்டை உள்ளிட்டால், உங்கள் கணக்கும் அதில் உள்ள அனைத்தும் உடனே நிரந்தரமாக நீக்கப்படும்.'],
                ['இது {minutes} நிமிடங்களுக்குள், ஒரு முறை மட்டுமே பயன்படும். இதை யாரிடமும் சொல்ல வேண்டாம்.',
                    'நீங்கள் இதைக் கேட்கவில்லையா? குறியீட்டை உள்ளிட வேண்டாம்; உங்கள் கணக்கு அப்படியே இருக்கும். வேறு யாரோ உங்கள் கணக்கில் இருக்கலாம்: கணக்கைத் திறந்து எல்லாச் சாதனங்களிலும் வெளியேறவும்.']],
            'welcome' => ['{brand}: நல்வரவு', 'நல்வரவு',
                ['உங்கள் கணக்கு தயார். நீங்கள் விளையாடியவையும் எட்டிய நிலைகளும், நீங்கள் உள்நுழையும் எல்லாச் சாதனங்களிலும் உங்களுடன் இருக்கும்.',
                    'குழந்தைகளுக்குத் தனிக் கணக்கு தேவையில்லை. அவர்களை உங்கள் குடும்பத்தின் வீரர்களாகச் சேர்க்கலாம்.',
                    'செய்திகளுக்கு நீங்கள் சம்மதம் சொன்னால் தவிர, உங்கள் கணக்கைப் பற்றி மட்டுமே எழுதுவோம்.'], []],
            'newDevice' => ['உங்கள் {brand} கணக்கில் புதிய உள்நுழைவு', 'புதிய உள்நுழைவு',
                ['எங்களுக்குத் தெரியாத ஒரு சாதனத்தில் உங்கள் கணக்கு திறக்கப்பட்டது:'],
                ['அது நீங்கள்தானா? அப்படியென்றால் எதுவும் செய்ய வேண்டாம்.',
                    'அது நீங்கள் இல்லையா? உங்கள் கணக்கைத் திறந்து எல்லாச் சாதனங்களிலும் வெளியேறவும். உங்கள் மின்னஞ்சலை வேறு யாரும் படிக்க முடியாது என்பதை உறுதி செய்யவும்.']],
            'reused' => ['உங்கள் {brand} கணக்கின் ஓர் உள்நுழைவை முடித்துவிட்டோம்', 'ஓர் உள்நுழைவு முடிக்கப்பட்டது',
                ['உங்கள் உள்நுழைவுகளில் ஒன்று ஒரே நேரத்தில் இரண்டு இடங்களில் பயன்படுத்தப்பட்டது. பாதுகாப்புக்காக அதை முடித்துவிட்டோம். அந்தச் சாதனத்தில் மீண்டும் உள்நுழையவும்.',
                    'இதை நீங்கள் எதிர்பார்க்கவில்லை என்றால், உங்கள் கணக்கைத் திறந்து எல்லாச் சாதனங்களிலும் வெளியேறவும்.'], []],
            'linked_google' => ['உங்கள் {brand} கணக்கில் Google சேர்க்கப்பட்டது', 'உள்நுழைய ஒரு புதிய வழி',
                ['இனி Google மூலமும் உங்கள் கணக்கில் உள்நுழையலாம்.',
                    'அது நீங்கள் இல்லையா? உங்கள் கணக்கைத் திறந்து எல்லாச் சாதனங்களிலும் வெளியேறி, எங்களுக்கு எழுதவும்.'], []],
            'linked_email' => ['உங்கள் {brand} கணக்கில் மின்னஞ்சல் சேர்க்கப்பட்டது', 'உள்நுழைய ஒரு புதிய வழி',
                ['இனி மின்னஞ்சலில் வரும் குறியீடு மூலமும் உங்கள் கணக்கில் உள்நுழையலாம்.',
                    'அது நீங்கள் இல்லையா? உங்கள் கணக்கைத் திறந்து எல்லாச் சாதனங்களிலும் வெளியேறி, எங்களுக்கு எழுதவும்.'], []],
            'suspended' => ['உங்கள் {brand} கணக்கு நிறுத்தி வைக்கப்பட்டுள்ளது', 'உங்கள் கணக்கு நிறுத்தி வைக்கப்பட்டுள்ளது',
                ['உங்கள் கணக்கை நிறுத்தி வைத்து, எல்லாச் சாதனங்களிலும் வெளியேற்றியுள்ளோம். அதில் எதுவும் நீக்கப்படவில்லை.',
                    'கேள்வி இருந்தால் இந்த மின்னஞ்சலுக்குப் பதில் அனுப்பவும்.'], []],
            'restored' => ['உங்கள் {brand} கணக்கு மீண்டும் திறந்துள்ளது', 'உங்கள் கணக்கு மீண்டும் திறந்துள்ளது',
                ['நீங்கள் மீண்டும் உள்நுழையலாம். எல்லாம் முன்பு இருந்தபடியே உள்ளது.'], []],
            'goodbye' => ['உங்கள் {brand} கணக்கு நீக்கப்பட்டது', 'உங்கள் கணக்கு நீக்கப்பட்டது',
                ['உங்கள் கணக்கும் அதில் இருந்த வீரர்கள், முன்னேற்றம், வரலாறு, சாதனங்கள் அனைத்தும் நீக்கப்பட்டன. அவற்றைத் திரும்பப் பெற முடியாது.',
                    'இது பற்றி நாங்கள் அனுப்பும் கடைசி மின்னஞ்சல் இது. இதன் நகலையும் உங்கள் முகவரியையும் 7 நாட்களுக்குள் நீக்கிவிடுவோம்.',
                    'புதிய கணக்குடன் எப்போது வேண்டுமானாலும் மீண்டும் தொடங்கலாம்.'], []],
            'feedback' => ['{brand}: உங்கள் செய்திக்குப் பதில் வந்துள்ளது', 'உங்கள் செய்திக்குப் பதில் வந்துள்ளது',
                ['நீங்கள் எங்களுக்கு எழுதி, பதில் கேட்டிருந்தீர்கள். பதில் அனுப்பியுள்ளோம், அல்லது உங்கள் கோரிக்கை தீர்க்கப்பட்டது.',
                    'அதைப் படிக்க, நீங்கள் உள்நுழைந்த சாதனத்தில் செயலியைத் திறந்து, அமைப்புகளில் "உதவியும் கருத்தும்" பகுதிக்குச் செல்லவும்.'], []],
            'open' => 'உங்கள் கணக்கைத் திறக்க',
            'foot' => 'உங்கள் கணக்கு தொடர்பாக {brand} இந்த மின்னஞ்சலை அனுப்பியது.',
            'footCode' => 'யாரோ இந்த முகவரியை உள்ளிட்டதால் {brand} இந்த மின்னஞ்சலை அனுப்பியது.',
            'footGone' => '{brand}',
        ],
    ];

    /**
     * The one letter that is not kept anywhere: it goes out at once, and only its reader sees the code.
     * The subject says nothing of the code, because mail servers write subjects into their logs.
     * @return array{subject:string,words:string,html:string}
     */
    public static function code(string $code, string $lang, int $minutes, bool $delete = false): array
    {
        return self::make($delete ? 'delete' : 'code', $lang, ['{minutes}' => (string) $minutes], $code);
    }

    public static function welcome(int $customer): void
    {
        self::to($customer, 'welcome');
    }

    public static function newDevice(int $customer, string $kind, string $os = ''): void
    {
        $lang = self::lang((string) Db::value('SELECT lang FROM customers WHERE id = ?', [$customer]));
        // Only letters and numbers of what the device says about itself.
        $os = trim(mb_substr((string) preg_replace('/[^\p{L}\p{M}\p{N} .]+/u', ' ', Text::line($os)), 0, 40));
        $device = (self::KINDS[$lang][$kind] ?? self::KINDS[$lang]['other']) . ($os !== '' ? " ($os)" : '');
        $time = Settings::time(Db::now(), $lang === 'ta' ? 'd.m.Y, H:i' : 'j M Y, H:i') . ' (GMT' . Settings::time(Db::now(), 'P') . ')';
        self::to($customer, 'newDevice', "$device\n$time");
    }

    /** @param string $why reused, linked_google, linked_email, suspended or restored */
    public static function security(int $customer, string $why): void
    {
        self::to($customer, $why);
    }

    /** Says only that there is something to read: what was written stays in the app. */
    public static function feedback(int $customer): void
    {
        self::to($customer, 'feedback');
    }

    /** The account is gone already: this mail hangs on nothing and is deleted after a week (Retention). */
    public static function goodbye(string $email, string $lang): void
    {
        $l = self::make('goodbye', $lang);
        Mails::add(null, 'goodbye', $email, $l['subject'], $l['words'], $l['html']);
        Router::$after = true;
    }

    private static function to(int $customer, string $what, string $big = ''): void
    {
        $who = Db::row('SELECT email, lang FROM customers WHERE id = ?', [$customer]);
        if ($who === null) {
            return;
        }
        $l = self::make($what, $who['lang'], [], $big);
        Mails::add(null, 'account', $who['email'], $l['subject'], $l['words'], $l['html'], $customer);
        // It goes out after the answer, so that nobody waits for the mail server.
        Router::$after = true;
    }

    private static function lang(string $lang): string
    {
        return isset(self::WORDS[$lang]) ? $lang : 'en';
    }

    /**
     * @param array<string,string> $fill
     * @return array{subject:string,words:string,html:string}
     */
    public static function make(string $what, string $lang, array $fill = [], string $big = ''): array
    {
        $lang = self::lang($lang);
        $all = self::WORDS[$lang];
        $fill += ['{brand}' => Settings::brand()];
        $say = static fn(string $words): string => strtr($words, $fill);
        [$subject, $title, $before, $after] = $all[$what];
        $domain = (string) Settings::get('brand.domain');
        $code = in_array($what, ['code', 'delete'], true);
        $link = $domain === '' || $what === 'code' || $what === 'goodbye' ? '' : "https://$domain/" . ($lang === 'en' ? '' : "$lang/") . 'account/';
        $foot = $say($all[$what === 'code' ? 'footCode' : ($what === 'goodbye' ? 'footGone' : 'foot')]);
        $before = array_map($say, $before);
        $after = array_map($say, $after);

        $words = implode("\n\n", array_filter([$say($title), ...$before, $big, ...$after, $link === '' ? '' : "{$all['open']}: $link", "--\n$foot"]));
        return [
            'subject' => $say($subject),
            'words' => $words,
            'html' => self::page($lang, $say($subject), $say($title), $before, $big, $code, $after, $link, $all['open'], $foot),
        ];
    }

    /** @param list<string> $before @param list<string> $after */
    private static function page(string $lang, string $subject, string $title, array $before, string $big, bool $code, array $after, string $link, string $open, string $foot): string
    {
        $h = Text::html(...);
        $accent = (string) Settings::get('brand.colours.accent');
        $accent = preg_match('/^#[0-9a-f]{6}$/iD', $accent) ? $accent : self::ACCENT;
        [$r, $g, $b] = sscanf($accent, '#%02x%02x%02x');
        // Dark letters on a light brand colour, white ones on a dark one.
        $on = 0.299 * $r + 0.587 * $g + 0.114 * $b > 150 ? '#111827' : '#ffffff';
        $font = "font-family:'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Tamil','Nirmala UI',Latha,sans-serif";
        $row = static fn(string $in, string $pad = '0 32px 16px'): string => "<tr><td class=\"pad\" style=\"padding:$pad\">$in</td></tr>\n";
        $p = static fn(string $words): string => $row("<p class=\"ink\" style=\"margin:0;$font;font-size:16px;line-height:1.6;color:#1f2937\">" . $h($words) . '</p>');

        $rows = $row("<h1 class=\"ink\" style=\"margin:0;$font;font-size:24px;line-height:1.35;font-weight:700;color:#111827\">" . $h($title) . '</h1>', '8px 32px 16px');
        $rows .= implode('', array_map($p, $before));
        if ($big !== '') {
            $style = $code
                ? "font-family:Consolas,Menlo,'Courier New',monospace;font-size:36px;line-height:1.3;font-weight:700;letter-spacing:8px;text-align:center"
                : "$font;font-size:16px;line-height:1.6;font-weight:600";
            $rows .= $row("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td class=\"box ink\" style=\"padding:16px;border-radius:8px;background-color:#eef2f7;color:#111827;$style\">" . nl2br($h($big), false) . '</td></tr></table>', '4px 32px 20px');
        }
        $rows .= implode('', array_map($p, $after));
        if ($link !== '') {
            $rows .= $row("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td style=\"border-radius:6px;background-color:$accent;mso-padding-alt:12px 22px\"><a href=\"" . $h($link) . "\" style=\"display:inline-block;padding:12px 22px;$font;font-size:16px;font-weight:600;color:$on;text-decoration:none\">" . $h($open) . '</a></td></tr></table>', '8px 32px 20px');
        }
        $brand = $h(Settings::brand());
        $foot = $h($foot);
        return <<<HTML
            <!doctype html>
            <html lang="$lang">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta name="color-scheme" content="light dark">
            <meta name="supported-color-schemes" content="light dark">
            <title>{$h($subject)}</title>
            <style>
            :root { color-scheme: light dark; }
            @media (max-width: 480px) { .pad { padding-left: 20px !important; padding-right: 20px !important; } }
            @media (prefers-color-scheme: dark) {
              .back { background-color: #0f172a !important; }
              .card { background-color: #182231 !important; }
              .box { background-color: #0f172a !important; }
              .ink { color: #f3f4f6 !important; }
              .quiet { color: #a8b3c4 !important; }
            }
            </style>
            </head>
            <body class="back" style="margin:0;padding:0;background-color:#f3f5f8">
            <table role="presentation" class="back" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f5f8">
            <tr><td align="center" style="padding:24px 12px">
            <table role="presentation" class="card" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#ffffff;border-radius:10px;border-top:4px solid $accent">
            <tr><td class="pad quiet" style="padding:24px 32px 8px;$font;font-size:15px;font-weight:600;color:#556277">$brand</td></tr>
            $rows<tr><td class="pad quiet" style="padding:12px 32px 28px;$font;font-size:13px;line-height:1.5;color:#556277">$foot</td></tr>
            </table>
            </td></tr>
            </table>
            </body>
            </html>
            HTML;
    }
}
