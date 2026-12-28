<?php
declare(strict_types=1);

namespace Site;

/** What is private to this hosting: config.php, outside the public folder. */
final class Config
{
    /** @var array<string,mixed>|null */
    private static ?array $all = null;

    /** @return array<string,mixed> */
    private static function all(): array
    {
        if (self::$all === null) {
            $file = getenv('SITE_CONFIG') ?: ROOT . '/config.php';
            if (!is_file($file)) {
                throw new NotReady('config.php is missing');
            }
            $all = require $file;
            if (!is_array($all) || strlen((string) ($all['secret'] ?? '')) < 32) {
                throw new NotReady('config.php needs a secret of 32 letters or more');
            }
            self::$all = $all;
        }
        return self::$all;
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
