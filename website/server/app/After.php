<?php
declare(strict_types=1);

namespace Site;

/** Work for after the answer has gone out, so that nobody waits for a slow mail server. */
final class After
{
    public static function answer(): void
    {
        ignore_user_abort(true);
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        } else {
            // With its length known, the browser has the whole answer now.
            while (ob_get_level() > 0) {
                ob_end_flush();
            }
            flush();
        }
        try {
            Mails::sendDue();
            Retention::sometimes();
        } catch (\Throwable $e) {
            Log::error($e);
        }
    }
}
