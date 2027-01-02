<?php
declare(strict_types=1);

namespace Site;

/**
 * What the owner can change in the dashboard. The public part is what GET /api/settings answers
 * (website/CONTRACTS.md, 2); the rest never leaves the server. Passwords are not here: config.php.
 */
final class Settings
{
    /** Parts that everybody may see. */
    private const PUBLIC = [
        'brand', 'company', 'contact', 'social', 'currency', 'download', 'hiddenCategories',
        'calculator', 'packages', 'seo', 'analytics',
    ];

    /** @var array<string,mixed>|null */
    private static ?array $all = null;

    /** @return array<string,mixed> */
    private static function start(): array
    {
        return [
            'brand' => [
                'name' => '', 'logo' => '', 'domain' => '', 'tagline' => ['en' => '', 'ta' => ''],
                'colours' => ['accent' => '', 'accent2' => ''],
            ],
            'company' => ['name' => '', 'place' => ['en' => '', 'ta' => '']],
            'contact' => ['email' => '', 'phone' => '', 'whatsapp' => ''],
            'social' => ['linkedin' => '', 'youtube' => '', 'instagram' => '', 'facebook' => '', 'x' => ''],
            'currency' => '',
            'download' => ['url' => '', 'version' => '', 'preview' => true],
            'hiddenCategories' => [],
            'calculator' => [],
            'packages' => [],
            'seo' => ['title' => ['en' => '', 'ta' => ''], 'about' => ['en' => '', 'ta' => ''], 'google' => ''],
            // Visitor statistics: an ID of Google Analytics or of a Tag Manager, checked by Seo\Ids. Empty: off.
            'analytics' => ['ga4' => '', 'gtm' => ''],
            'mail' => [
                'to' => [],
                'customer' => true,
                'en' => [
                    'subject' => 'We received your enquiry {reference}',
                    'words' => "Hello,\n\nThank you for contacting {brand}. Your enquiry is with our team.\n\nYour reference: {reference}\n\nWe read every enquiry ourselves and will get back to you. To add something, reply to this e-mail and keep the reference in the subject.\n\nIf you did not send this enquiry, please ignore this message.\n\n{brand}",
                ],
                'ta' => [
                    'subject' => 'உங்கள் விசாரணை பதிவு செய்யப்பட்டது: {reference}',
                    'words' => "வணக்கம்,\n\n{brand} குழுவைத் தொடர்பு கொண்டதற்கு நன்றி. உங்கள் விசாரணை எங்களிடம் பதிவாகியுள்ளது.\n\nகுறிப்பு எண்: {reference}\n\nஎங்கள் குழு உங்களைத் தொடர்பு கொள்ளும்.\n\nஇந்த விசாரணையை நீங்கள் அனுப்பவில்லை என்றால், இந்த மின்னஞ்சலைப் பொருட்படுத்த வேண்டாம்.\n\n{brand}",
                ],
            ],
            'leads' => [
                'prefix' => 'ENQ', 'timezone' => 'Asia/Kolkata', 'keepMonths' => 24, 'keepSpamDays' => 30,
            ],
            'quotes' => [
                'prefix' => 'QUO', 'seller' => '', 'taxName' => 'GST', 'taxRate' => 0, 'days' => 30, 'terms' => '',
            ],
            // Not the owner's: the public keys that Google signs with (V1\GoogleKeys).
            'googleKeys' => [],
            // Not the owner's: bin/dev-figures.php has filled the tables with invented figures.
            'inventedData' => false,
            'top10' => ['blocked' => [], 'check' => false, 'keepWeeks' => 8],
        ];
    }

    /** @return array<string,mixed> */
    public static function all(): array
    {
        if (self::$all === null) {
            $all = self::start();
            // What is set under "Search" has a class of its own (Seo\Store): too long to read for every visitor.
            foreach (Db::rows("SELECT name, value FROM settings WHERE name NOT LIKE 'search-%'") as $row) {
                if (array_key_exists($row['name'], $all)) {
                    $value = json_decode($row['value'], true);
                    $all[$row['name']] = is_array($all[$row['name']]) && is_array($value) && !array_is_list($all[$row['name']])
                        ? array_replace_recursive($all[$row['name']], $value)
                        : $value;
                }
            }
            self::$all = $all;
        }
        return self::$all;
    }

    public static function get(string $path): mixed
    {
        $at = self::all();
        foreach (explode('.', $path) as $step) {
            $at = $at[$step];
        }
        return $at;
    }

    /** The name to use in mails and on quotations. */
    public static function brand(): string
    {
        return self::get('brand.name') ?: 'Website';
    }

    public static function save(string $name, mixed $value): void
    {
        if (!array_key_exists($name, self::start())) {
            throw new \LogicException('no such setting');
        }
        Db::run(
            'INSERT INTO settings (name, value, updated_at) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = VALUES(updated_at)',
            [$name, json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), Db::now()],
        );
        self::$all = null;
    }

    /** Only what is set: the website keeps its own value for everything else. */
    public static function forTheWebsite(): object
    {
        $out = [];
        foreach (self::PUBLIC as $name) {
            $value = self::filled(self::all()[$name]);
            if ($value !== null) {
                $out[$name] = $value;
            }
        }
        // Without an address of its own, whether the app is a preview is the website's to know.
        if (!isset($out['download']['url'])) {
            unset($out['download']);
        }
        // The one thing from config.php: only then does the website show a way to sign in.
        if (Config::get('accounts.on', false)) {
            $out['accounts'] = ['on' => true];
        }
        return (object) $out;
    }

    private static function filled(mixed $v): mixed
    {
        if (is_array($v)) {
            $list = array_is_list($v);
            $v = array_filter(array_map(self::filled(...), $v), static fn(mixed $one) => $one !== null);
            return $v === [] ? null : ($list ? array_values($v) : $v);
        }
        return $v === '' ? null : $v;
    }

    /** A moment kept in UTC, written in the owner's own time. */
    public static function time(string $utc, string $form = 'j M Y, H:i'): string
    {
        return (new \DateTimeImmutable($utc, new \DateTimeZone('UTC')))->setTimezone(self::zone())->format($form);
    }

    public static function zone(): \DateTimeZone
    {
        try {
            return new \DateTimeZone((string) self::get('leads.timezone'));
        } catch (\Exception) {
            return new \DateTimeZone('Asia/Kolkata');
        }
    }

    public static function today(int $shiftDays = 0): string
    {
        return (new \DateTimeImmutable('now', self::zone()))->modify("$shiftDays days")->format('Y-m-d');
    }

    /** For tests and long runs: read them again. */
    public static function forget(): void
    {
        self::$all = null;
    }
}
