<?php
/**
 * Finds the private folder, `site-private`, which lies OUTSIDE the public one: beside it, or up to
 * two folders higher (a second website often lives in a folder inside public_html).
 * If it lies somewhere else, write its place into `site-private-is-here.php` beside this file:
 *   <?php return '/home/me/somewhere/site-private';
 */
declare(strict_types=1);

// lost.php asks first and goes on without the server: then it gets '' in place of an end here.
if (defined('SITE_MAY_MISS') && (PHP_VERSION_ID < 80200 || !extension_loaded('mbstring'))) {
    return '';
}
if (!defined('SITE_MAY_MISS') && (PHP_VERSION_ID < 80200 || !extension_loaded('pdo_mysql') || !extension_loaded('mbstring'))) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    exit('This website needs PHP 8.2 or newer with pdo_mysql and mbstring. This hosting runs PHP '
        . PHP_VERSION . '. Change it in the hosting panel, under PHP version or PHP extensions.');
}

// The public folder, for what looks at a file in it (app/AppVersion.php).
define('SITE_PUBLIC', __DIR__);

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
    if (defined('SITE_MAY_MISS')) {
        return '';
    }
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    exit('{"ok":false,"error":"unavailable"}');
})();
