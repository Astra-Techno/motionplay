<?php
declare(strict_types=1);

namespace Site;

/** So many times in so long. Counting is one step in the database, so requests at once all count. */
final class Limit
{
    /** Counts one more and refuses when it is one too many. */
    public static function hit(string $what, string $who, int $most, int $seconds): void
    {
        if (self::count($what, $who, $seconds) > $most) {
            throw new Refused(429, 'rate_limited', [], $seconds - time() % $seconds);
        }
    }

    public static function count(string $what, string $who, int $seconds): int
    {
        $from = time() - time() % $seconds;
        $bucket = Config::sign('limit', $what . '|' . $from . '|' . $who);
        // LAST_INSERT_ID(x) hands back the number that this very request made.
        Db::run(
            'INSERT INTO limits (bucket, ends_at, hits) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE hits = LAST_INSERT_ID(hits + 1)',
            [$bucket, $from + $seconds],
        );
        // A new row has no such number: it is the first.
        return max(1, (int) Db::pdo()->lastInsertId());
    }

    /** How many there are by now, without counting this look. */
    public static function soFar(string $what, string $who, int $seconds): int
    {
        $from = time() - time() % $seconds;
        return (int) Db::value('SELECT hits FROM limits WHERE bucket = ?', [Config::sign('limit', $what . '|' . $from . '|' . $who)]);
    }

    /** Forgets it, for example after a right password. */
    public static function clear(string $what, string $who, int $seconds): void
    {
        $from = time() - time() % $seconds;
        Db::run('DELETE FROM limits WHERE bucket = ?', [Config::sign('limit', $what . '|' . $from . '|' . $who)]);
    }
}
