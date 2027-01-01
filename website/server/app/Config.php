<?php
declare(strict_types=1);

namespace Site;

/**
 * What is private to this hosting: config.php, outside the public folder. Single values can also come
 * from a file `.env` beside it, which goes before config.php, or from the server's own environment, which
 * goes before both.
 */
final class Config
{
    /** Name outside => place in config.php, and what it is. An empty one counts as not there. */
    public const OUTSIDE = [
        'SITE_DB_HOST' => ['db.host', 'text'], 'SITE_DB_PORT' => ['db.port', 'number'], 'SITE_DB_SOCKET' => ['db.socket', 'text'],
        'SITE_DB_NAME' => ['db.name', 'text'], 'SITE_DB_USER' => ['db.user', 'text'], 'SITE_DB_PASSWORD' => ['db.password', 'text'],
        'SITE_SECRET' => ['secret', 'text'], 'SITE_ADDRESS_HEADER' => ['address_header', 'text'],
        'SITE_MAIL_HOW' => ['mail.how', 'text'], 'SITE_MAIL_FROM' => ['mail.from', 'text'], 'SITE_MAIL_NAME' => ['mail.name', 'text'],
        'SITE_SMTP_HOST' => ['mail.smtp.host', 'text'], 'SITE_SMTP_PORT' => ['mail.smtp.port', 'number'],
        'SITE_SMTP_SECURITY' => ['mail.smtp.security', 'text'], 'SITE_SMTP_USER' => ['mail.smtp.user', 'text'],
        'SITE_SMTP_PASSWORD' => ['mail.smtp.password', 'text'],
        'SITE_ACCOUNTS_ON' => ['accounts.on', 'yes'], 'SITE_ACCOUNTS_ORIGINS' => ['accounts.origins', 'list'],
        'SITE_GOOGLE_WEB_ID' => ['accounts.google.web_id', 'text'], 'SITE_GOOGLE_WEB_SECRET' => ['accounts.google.web_secret', 'text'],
        'SITE_GOOGLE_APP_IDS' => ['accounts.google.app_ids', 'list'],
        'SITE_OFFLINE_KEY' => ['accounts.offline_key', 'text'],
    ];

    /** @var array<string,mixed>|null */
    private static ?array $all = null;

    /** @return array<string,mixed> */
    private static function all(): array
    {
        if (self::$all === null) {
            $file = getenv('SITE_CONFIG') ?: ROOT . '/config.php';
            $outside = self::outside(dirname($file) . '/.env');
            if (!is_file($file) && $outside === []) {
                throw new NotReady('config.php is missing');
            }
            $all = is_file($file) ? require $file : [];
            foreach (is_array($all) ? $outside : [] as $path => $value) {
                $at = &$all;
                foreach (explode('.', $path) as $step) {
                    $at = is_array($at) ? $at : [];
                    $at = &$at[$step];
                }
                $at = $value;
                unset($at);
            }
            if (!is_array($all) || strlen((string) ($all['secret'] ?? '')) < 32) {
                throw new NotReady('config.php needs a secret of 32 letters or more');
            }
            self::$all = $all;
        }
        return self::$all;
    }

    /** @return array<string,mixed> place in config.php => what the environment or the file says */
    private static function outside(string $file): array
    {
        $there = is_file($file) ? self::lines((string) file_get_contents($file)) : [];
        $out = [];
        foreach (self::OUTSIDE as $name => [$path, $kind]) {
            $own = getenv($name);
            $value = is_string($own) && $own !== '' ? $own : ($there[$name] ?? '');
            if ($value === '') {
                continue;
            }
            $out[$path] = match ($kind) {
                'number' => (int) $value,
                'yes' => in_array(strtolower($value), ['1', 'true', 'yes', 'on'], true),
                'list' => array_values(array_filter(array_map(trim(...), explode(',', $value)))),
                default => $value,
            };
        }
        return $out;
    }

    /** NAME=value, one on a line; # starts a comment line; quotes around a value are taken off. @return array<string,string> */
    public static function lines(string $text): array
    {
        $out = [];
        foreach (preg_split('/\R/', $text) ?: [] as $line) {
            if (preg_match('/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/D', $line, $m)) {
                $out[$m[1]] = preg_match('/^(["\'])(.*)\1$/D', $m[2], $q) ? $q[2] : $m[2];
            }
        }
        return $out;
    }

    public static function get(string $path, mixed $other = null): mixed
    {
        $at = self::all();
        foreach (explode('.', $path) as $step) {
            if (!is_array($at) || !array_key_exists($step, $at)) {
                return $other;
            }
            $at = $at[$step];
        }
        return $at;
    }

    /** A one-way code that cannot be made without the secret. Each use has its own key. */
    public static function sign(string $use, string $text): string
    {
        $key = hash_hmac('sha256', 'use:' . $use, (string) self::get('secret'), true);
        return hash_hmac('sha256', $text, $key);
    }
}
