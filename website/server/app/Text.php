<?php
declare(strict_types=1);

namespace Site;

/** Texts from outside, made harmless to keep. Showing them is escaped where they are shown. */
final class Text
{
    /** One line: no control signs, no invisible ones that turn text around. */
    public static function line(mixed $v): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', self::clean($v)));
    }

    /** Several lines, at most one empty one in a row. */
    public static function lines(mixed $v): string
    {
        $t = str_replace(["\r\n", "\r"], "\n", self::clean($v));
        return trim((string) preg_replace('/\n{3,}/', "\n\n", $t));
    }

    private static function clean(mixed $v): string
    {
        if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) {
            return '';
        }
        // Tamil needs the joiners U+200C and U+200D; line ends and tabs become spaces later.
        return (string) preg_replace(
            '/(?![\r\n\t\x{200C}\x{200D}])[\p{Cc}\p{Cf}\p{Co}]/u',
            ' ',
            $v,
        );
    }

    public static function html(mixed $v): string
    {
        return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
    }

    /** @param int $n random bytes */
    public static function token(int $n = 32): string
    {
        return rtrim(strtr(base64_encode(random_bytes($n)), '+/', '-_'), '=');
    }

    public static function isEmail(string $v): bool
    {
        return strlen($v) <= 160 && filter_var($v, FILTER_VALIDATE_EMAIL) !== false;
    }
}
