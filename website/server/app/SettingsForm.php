<?php
declare(strict_types=1);

namespace Site;

/** The settings pages: which fields there are, and what may be typed into them. */
final class SettingsForm
{
    public const TABS = [
        'brand' => 'Brand', 'contact' => 'Contact', 'mail' => 'E-mail', 'enquiries' => 'Enquiries',
        'calculator' => 'Calculator', 'packages' => 'Hardware', 'quotations' => 'Quotations', 'top10' => 'Top 10', 'seo' => 'Search engines',
        'file' => 'For the next build',
    ];
    public const PACKAGES = ['station' => 'Station', 'arena' => 'Arena', 'mega' => 'Mega'];
    public const PACKAGE_FIELDS = [
        'space' => 'Space needed', 'screen' => 'Screen', 'setup' => 'Setting up', 'power' => 'Power',
        'needs' => 'Equipment, roughly',
    ];

    /** @return list<array{0:string,1:string,2:string,3?:string}> path, label, kind, help */
    public static function fields(string $tab): array
    {
        return match ($tab) {
            'brand' => [
                ['brand.name', 'Brand name', 'text:60', 'On every page, in mails and on quotations.'],
                ['brand.tagline.en', 'Tagline in English', 'text:120'],
                ['brand.tagline.ta', 'Tagline in Tamil', 'text:120'],
                ['brand.domain', 'Web address', 'domain', 'Without https://, for example example.com'],
                ['brand.logo', 'Logo', 'own', 'Address of a picture on this website, for example /logo.svg. Empty: the drawn mark.'],
                ['brand.colours.accent', 'Main colour', 'colour', 'For example #4666EB. Empty: the website\'s own.'],
                ['brand.colours.accent2', 'Second colour', 'colour', 'For example #FFE7A3.'],
                ['company.name', 'Company name', 'text:120', 'The legal name for the terms. Empty: the brand name stands there.'],
                ['company.place.en', 'Place in English', 'text:120'],
                ['company.place.ta', 'Place in Tamil', 'text:120'],
            ],
            'contact' => [
                ['contact.email', 'Public e-mail', 'email', 'On the contact page. Customers\' answers go here too.'],
                ['contact.phone', 'Public phone number', 'phone'],
                ['contact.whatsapp', 'WhatsApp number', 'whatsapp', 'With the country code, for example 91 and ten digits. Empty: no WhatsApp button.'],
                ['social.linkedin', 'LinkedIn', 'url'],
                ['social.youtube', 'YouTube', 'url'],
                ['social.instagram', 'Instagram', 'url'],
                ['social.facebook', 'Facebook', 'url'],
                ['social.x', 'X', 'url'],
                ['download.url', 'Address of the app', 'link', 'Empty: the one the website was built with.'],
                ['download.version', 'Version of the app', 'text:20'],
                ['download.preview', 'It is a preview, not yet signed for a store', 'yes', 'Used together with an address above.'],
            ],
            'mail' => [
                ['mail.to', 'Tell these people about a new enquiry', 'emails', 'One e-mail address in each line. The mail holds the name and what it is about, no phone number.'],
                ['mail.customer', 'Send the customer a confirmation with their reference', 'yes'],
                ['mail.en.subject', 'Confirmation in English: subject', 'text:150', '{reference} and {brand} are filled in.'],
                ['mail.en.words', 'Confirmation in English', 'lines:2000'],
                ['mail.ta.subject', 'Confirmation in Tamil: subject', 'text:150'],
                ['mail.ta.words', 'Confirmation in Tamil', 'lines:2000'],
            ],
            'enquiries' => [
                ['leads.prefix', 'First letters of a reference', 'prefix', 'For new enquiries only.'],
                ['leads.timezone', 'Time zone', 'zone', 'For example Asia/Kolkata'],
                ['leads.keepMonths', 'Delete an enquiry so many months after the last activity', 'number:0:120', 'Won ones stay. 0: never. The privacy page has to say the same.'],
                ['leads.keepSpamDays', 'Delete spam after so many days', 'number:1:365'],
                ['hiddenCategories', 'Not offered on the website\'s form', 'categories'],
            ],
            'quotations' => [
                ['quotes.prefix', 'First letters of a number', 'prefix'],
                ['quotes.seller', 'Your name, address and tax number', 'lines:400', 'Printed at the top of each quotation.'],
                ['quotes.taxName', 'Name of the tax', 'text:20'],
                ['quotes.taxRate', 'Tax in percent', 'percent', 'Filled into a new quotation. Ask your accountant which rate applies.'],
                ['quotes.days', 'Valid for so many days', 'number:1:365'],
                ['quotes.terms', 'Terms', 'lines:3000', 'Printed at the end.'],
            ],
            'seo' => [
                ['seo.title.en', 'Front page in English: title', 'text:70', 'The brand name stands before it. Empty: the website\'s own words.'],
                ['seo.about.en', 'Front page in English: description', 'text:170', 'Search engines and link previews get these words with the next build: see the last tab.'],
                ['seo.title.ta', 'Front page in Tamil: title', 'text:70'],
                ['seo.about.ta', 'Front page in Tamil: description', 'text:170'],
                ['seo.google', 'Code from Google Search Console', 'code', 'Only the code from content="...". It proves that the site is yours.'],
            ],
            'top10' => [
                ['top10.check', 'Show a name only after somebody has looked at it', 'yes', 'Otherwise names show at once, and you can hide them.'],
                ['top10.blocked', 'More words that no name may hold', 'words', 'One in each line. Common bad words are blocked already.'],
                ['top10.keepWeeks', 'Delete scores after so many weeks', 'number:1:52'],
            ],
            default => [],
        };
    }

    /** What a field shows. */
    public static function shown(string $path, string $kind): mixed
    {
        $v = Settings::get($path);
        return match (explode(':', $kind)[0]) {
            'emails', 'words' => implode("\n", $v),
            'percent' => rtrim(rtrim(number_format($v / 100, 2, '.', ''), '0'), '.'),
            default => $v,
        };
    }

    /** @param array<string,mixed> $post */
    public static function save(string $tab, array $post): void
    {
        if ($tab === 'calculator') {
            self::saveCalculator($post);
            return;
        }
        if ($tab === 'packages') {
            $out = [];
            foreach (array_keys(self::PACKAGES) as $id) {
                foreach (array_keys(self::PACKAGE_FIELDS) as $k) {
                    $v = Text::line($post["$id-$k"] ?? '');
                    if ($v !== '') {
                        $out[$id][$k] = mb_substr($v, 0, 200);
                    }
                }
            }
            Settings::save('packages', $out);
            return;
        }
        $fields = self::fields($tab) ?: throw new Refused(404, 'No such settings.');
        $wrong = [];
        $parts = [];
        foreach ($fields as [$path, $label, $kind]) {
            try {
                $value = self::read($kind, $post[strtr($path, '.', '-')] ?? null);
            } catch (Refused $e) {
                $wrong[] = "$label: " . $e->getMessage();
                continue;
            }
            $steps = explode('.', $path);
            $name = array_shift($steps);
            $parts[$name] ??= Settings::get($name);
            $at = &$parts[$name];
            foreach ($steps as $s) {
                $at = &$at[$s];
            }
            $at = $value;
            unset($at);
        }
        if ($wrong !== []) {
            throw new Refused(422, implode(' ', $wrong));
        }
        Db::together(static function () use ($parts): void {
            foreach ($parts as $name => $value) {
                Settings::save($name, $value);
            }
        });
    }

    private static function read(string $kind, mixed $raw): mixed
    {
        [$kind, $a, $b] = explode(':', $kind) + [1 => null, 2 => null];
        $no = static fn(string $why) => new Refused(422, $why);
        $line = Text::line($raw);
        switch ($kind) {
            case 'yes':
                return $raw === '1';
            case 'text':
                return mb_strlen($line) <= (int) $a ? $line : throw $no("at most $a letters.");
            case 'lines':
                $v = Text::lines($raw);
                return mb_strlen($v) <= (int) $a ? $v : throw $no("at most $a letters.");
            case 'number':
                return ctype_digit($line) && (int) $line >= (int) $a && (int) $line <= (int) $b
                    ? (int) $line : throw $no("a number from $a to $b.");
            case 'percent':
                return preg_match('/^\d{1,2}([.,]\d{1,2})?$/', $line)
                    ? (int) round(100 * (float) strtr($line, ',', '.')) : throw $no('a number like 18 or 2.5.');
            case 'email':
                return $line === '' || Text::isEmail($line) ? $line : throw $no('this is no e-mail address.');
            case 'emails':
                $all = array_values(array_unique(array_filter(array_map(Text::line(...), explode("\n", Text::lines($raw))))));
                foreach ($all as $one) {
                    if (!Text::isEmail($one)) {
                        throw $no("\"$one\" is no e-mail address.");
                    }
                }
                return count($all) <= 10 ? $all : throw $no('at most 10 addresses.');
            case 'words':
                return array_slice(array_values(array_unique(array_filter(
                    array_map(static fn($w) => mb_substr(Text::line($w), 0, 30), explode("\n", Text::lines($raw))),
                    static fn($w) => mb_strlen($w) >= 2,
                ))), 0, 500);
            case 'phone':
                return $line === '' || preg_match('/^\+?[\d ()-]{7,24}$/', $line) ? $line : throw $no('only digits, spaces, + ( ) and -.');
            case 'whatsapp':
                $v = (string) preg_replace('/\D/', '', $line);
                return $v === '' && $line === '' || preg_match('/^[1-9]\d{9,14}$/', $v)
                    ? $v : throw $no('the country code and the number, 10 to 15 digits.');
            case 'domain':
                $v = strtolower((string) preg_replace('#^https?://|/+$#', '', $line));
                return $v === '' || preg_match('/^([a-z0-9-]{1,63}\.)+[a-z][a-z0-9-]{1,62}$/', $v) ? $v : throw $no('an address like example.com.');
            case 'colour':
                return $line === '' || preg_match('/^#[0-9a-f]{6}$/i', $line) ? strtoupper($line) : throw $no('a colour like #4666EB.');
            case 'own':
                return $line === '' || preg_match('#^/(?!/)[\w./-]{1,150}$#', $line) && !str_contains($line, '..')
                    ? $line : throw $no('an address on this website, like /logo.svg.');
            case 'url':
            case 'link':
                $ok = $line === '' || (preg_match('#^https://[^\s"\'<>]{4,300}$#', $line) && filter_var($line, FILTER_VALIDATE_URL))
                    || ($kind === 'link' && preg_match('#^/(?!/)[\w./-]{1,150}$#', $line));
                return $ok ? $line : throw $no('an address that starts with https://');
            case 'code':
                return preg_match('/^[\w-]{0,100}$/', $line) ? $line : throw $no('only the code: letters, digits, - and _.');
            case 'prefix':
                return preg_match('/^[A-Z]{2,6}$/', strtoupper($line)) ? strtoupper($line) : throw $no('2 to 6 letters from A to Z.');
            case 'zone':
                return in_array($line, \DateTimeZone::listIdentifiers(), true) ? $line : throw $no('a zone like Asia/Kolkata.');
            case 'categories':
                return array_values(array_intersect(Contract::list('categories'), is_array($raw) ? $raw : []));
        }
        throw new \LogicException("no kind $kind");
    }

    /** @param array<string,mixed> $post */
    private static function saveCalculator(array $post): void
    {
        $currency = $post['currency'] ?? '';
        if (!in_array($currency, Contract::list('currencies'), true)) {
            throw new Refused(422, 'Choose a currency.');
        }
        $all = Settings::get('calculator');
        unset($all[$currency]);
        foreach (Contract::list('calculatorModels') as $model) {
            foreach (array_keys(Labels::INPUTS) as $k) {
                $v = str_replace([',', ' '], '', Text::line($post["$model-$k"] ?? ''));
                if ($v === '') {
                    continue;
                }
                if (!preg_match('/^\d{1,10}(\.\d{1,2})?$/', $v)) {
                    throw new Refused(422, Labels::model($model) . ', ' . Labels::INPUTS[$k] . ': write a number.');
                }
                $all[$currency][$model][$k] = $v + 0;
            }
        }
        Db::together(static function () use ($all, $post): void {
            Settings::save('calculator', $all);
            if (($post['first'] ?? '') === '1') {
                Settings::save('currency', $post['currency']);
            }
        });
    }
}
