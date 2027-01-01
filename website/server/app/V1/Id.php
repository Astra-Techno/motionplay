<?php
declare(strict_types=1);

namespace Site\V1;

/** Random names for things that other programs see (UUID version 4), and times as they are sent. */
final class Id
{
    public static function make(): string
    {
        $b = random_bytes(16);
        $b[6] = chr(ord($b[6]) & 0x0f | 0x40);
        $b[8] = chr(ord($b[8]) & 0x3f | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
    }

    public static function is(mixed $v): bool
    {
        return is_string($v) && preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/D', $v) === 1;
    }

    /** "2027-01-01 10:00:00" in the database is "2027-01-01T10:00:00Z" outside. */
    public static function time(?string $utc): ?string
    {
        return $utc === null ? null : str_replace(' ', 'T', $utc) . 'Z';
    }

    /** A time that a device sent, as the database wants it, or null. */
    public static function when(mixed $v): ?string
    {
        if (!is_string($v) || !preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?Z$/D', $v)) {
            return null;
        }
        $t = strtotime($v);
        // The database has no year 0, and no device was on before 1970.
        return $t === false || $t < 0 ? null : gmdate('Y-m-d H:i:s', $t);
    }
}
