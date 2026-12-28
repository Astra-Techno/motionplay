<?php
/**
 * Finds the private folder, `site-private`, which lies OUTSIDE the public one: beside it, or up to
 * two folders higher (a second website often lives in a folder inside public_html).
 * If it lies somewhere else, write its place into `site-private-is-here.php` beside this file:
 *   <?php return '/home/me/somewhere/site-private';
 */
declare(strict_types=1);

return (static function (): string {
    $own = __DIR__ . '/site-private-is-here.php';
    $places = [
        (string) getenv('SITE_PRIVATE'),
        is_file($own) ? (string) require $own : '',
        dirname(__DIR__) . '/site-private',
        dirname(__DIR__, 2) . '/site-private',
        dirname(__DIR__, 3) . '/site-private',
        // In the repository: website/server.
        dirname(__DIR__),
    ];
    foreach ($places as $place) {
        // A hosting may forbid even looking outside its own folders.
        if ($place !== '' && @is_file($place . '/app/boot.php')) {
            return $place;
        }
    }
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    exit('{"ok":false,"error":"unavailable"}');
})();
