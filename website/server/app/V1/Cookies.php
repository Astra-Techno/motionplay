<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Config;

/** A browser's tokens: no script reads them, and no other website's page sends them along. */
final class Cookies
{
    private static function name(string $what): string
    {
        // __Host-: only over https, for this very host, all paths.
        return (Config::get('allow_http') ? '' : '__Host-') . "player-$what";
    }

    private static function get(string $what): string
    {
        $v = $_COOKIE[self::name($what)] ?? '';
        return is_string($v) && preg_match('/^[A-Za-z0-9_-]{43}$/D', $v) ? $v : '';
    }

    public static function access(): string
    {
        return self::get('a');
    }

    public static function refresh(): string
    {
        return self::get('r');
    }

    /** @param array{access:string,accessEndsIn:int,refresh:string,refreshEndsIn:int} $tokens */
    public static function put(array $tokens): void
    {
        self::send('a', $tokens['access'], time() + $tokens['accessEndsIn']);
        self::send('r', $tokens['refresh'], time() + $tokens['refreshEndsIn']);
    }

    public static function drop(): void
    {
        self::send('a', '', 1);
        self::send('r', '', 1);
    }

    /** A random text that binds a visit to Google to this browser, for as long as the visit may take. */
    public static function visit(string $own, int $seconds): void
    {
        self::send('g', $own, $own === '' ? 1 : time() + $seconds);
    }

    public static function visited(): string
    {
        return self::get('g');
    }

    private static function send(string $what, string $value, int $until): void
    {
        setcookie(self::name($what), $value, [
            'expires' => $until, 'path' => '/', 'secure' => !Config::get('allow_http'), 'httponly' => true, 'samesite' => 'Lax',
        ]);
    }
}
