<?php
declare(strict_types=1);

namespace Site;

/**
 * Errors go to the hosting's error log, without what people typed. Faults of the program or the database
 * are counted as well: the first page of the dashboard shows how many, and the owners get one mail a day.
 */
final class Log
{
    public static function error(\Throwable $e): void
    {
        // A database error can quote a row ("Duplicate entry 'name@...'"): only its number is kept.
        $what = $e instanceof \PDOException
            ? 'database error ' . ($e->errorInfo[1] ?? $e->getCode())
            : $e->getMessage();
        error_log(sprintf('[site] %s: %s in %s:%d', $e::class, $what, basename($e->getFile()), $e->getLine()));
        // Our own plain refusals, such as a forged Google token, are no fault: a stranger could ring the bell
        // with them. A mail that failed stands on the page "E-mails".
        if (!$e instanceof \RuntimeException || $e instanceof \PDOException) {
            self::count();
        }
    }

    private static function count(): void
    {
        try {
            Limit::count('server-error', '', DAY);
        } catch (\Throwable) {
            // Without a database nobody can be told from here; the line in the log is there.
        }
    }

    /** How many faults there were on this day (UTC). */
    public static function today(): int
    {
        return Limit::soFar('server-error', '', DAY);
    }

    /** One mail a day to every owner, when something was wrong. @return int how many were written */
    public static function tell(): int
    {
        $n = self::today();
        if ($n === 0 || Limit::count('server-error-told', '', DAY) > 1) {
            return 0;
        }
        $owners = array_column(Db::rows("SELECT email FROM users WHERE role = 'owner' AND active = 1 AND password_hash IS NOT NULL"), 'email');
        foreach ($owners as $to) {
            Mails::add(null, 'team', $to, Settings::brand() . ': something went wrong on the server', implode("\n\n", [
                ($n === 1 ? 'An error was' : "$n errors were") . ' written down on the server today. Somebody may have seen "something went wrong", or the app will try again by itself.',
                'The hosting\'s error log says what it was: lines that begin with [site]. There is at most one mail like this a day.',
            ]));
        }
        return count($owners);
    }
}
