<?php
declare(strict_types=1);

namespace Site;

/** Errors go to the hosting's error log, without what people typed. */
final class Log
{
    public static function error(\Throwable $e): void
    {
        // A database error can quote a row ("Duplicate entry 'name@...'"): only its number is kept.
        $what = $e instanceof \PDOException
            ? 'database error ' . ($e->errorInfo[1] ?? $e->getCode())
            : $e->getMessage();
        error_log(sprintf('[site] %s: %s in %s:%d', $e::class, $what, basename($e->getFile()), $e->getLine()));
    }
}
