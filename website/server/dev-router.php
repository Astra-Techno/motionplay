<?php
/**
 * Only for working and testing on one's own computer:
 *   php -S 127.0.0.1:8090 -t website/server/public website/server/dev-router.php
 * With SITE_DIST=website/dist it also shows the built website, as the hosting would.
 * With SITE_ALONE=1 there is no Vite in front: an app on another port is then a page of another address, as
 * https://play... is for https://api... (tests/accounts).
 */
declare(strict_types=1);

// Vite hands /api and /admin on under this server's name; the page itself came from Vite's.
$from = (string) ($_SERVER['HTTP_ORIGIN'] ?? $_SERVER['HTTP_REFERER'] ?? '');
if (getenv('SITE_ALONE') !== '1' && preg_match('#^http://((?:localhost|127\.0\.0\.1):\d+)(?:/|$)#', $from, $m)) {
    $_SERVER['HTTP_HOST'] = $m[1];
}

$path = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/(api(/|$)|v1/)#', $path)) {
    require __DIR__ . '/public/api/index.php';
    return true;
}
if ($path === '/admin' || $path === '/admin/' || $path === '/admin/index.php') {
    require __DIR__ . '/public/admin/index.php';
    return true;
}
$dist = (string) getenv('SITE_DIST');
foreach (array_filter([__DIR__ . '/public', $dist]) as $folder) {
    $file = realpath($folder . rawurldecode($path));
    if ($file && is_dir($file)) {
        $file = realpath($file . '/index.html');
    }
    if (!$file || !str_starts_with($file, (string) realpath($folder) . '/') || !is_file($file) || str_ends_with($file, '.php')
        || str_starts_with(basename($file), '.')) {
        continue;
    }
    $types = [
        'html' => 'text/html; charset=utf-8', 'css' => 'text/css', 'js' => 'text/javascript', 'woff2' => 'font/woff2',
        'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'webp' => 'image/webp',
        'mp4' => 'video/mp4', 'wasm' => 'application/wasm', 'json' => 'application/json', 'xml' => 'application/xml',
        'txt' => 'text/plain',
    ];
    header('Content-Type: ' . ($types[pathinfo($file, PATHINFO_EXTENSION)] ?? 'application/octet-stream'));
    header('Content-Length: ' . filesize($file));
    readfile($file);
    return true;
}
// As in public/.htaccess.
if (preg_match('#^/(?:(?:[a-z0-9-]+/)*[a-z0-9-]+/?|[0-9a-f]{32}\.txt)$#D', $path)) {
    require __DIR__ . '/public/lost.php';
    return true;
}
http_response_code(404);
if ($dist !== '' && is_file("$dist/404.html")) {
    header('Content-Type: text/html; charset=utf-8');
    readfile("$dist/404.html");
}
return true;
