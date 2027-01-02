<?php
/**
 * An address at which nothing lies (see .htaccess): it leads on if the dashboard says so (Search, Redirects), and gets
 * 404.html otherwise. That page comes in any case, also while the server is not set up. No database in here.
 */
declare(strict_types=1);

define('SITE_MAY_MISS', true);

(static function (): void {
    header_remove('X-Powered-By');
    header('Cache-Control: no-cache');
    $is = ['status' => 404];
    try {
        $private = require __DIR__ . '/find.php';
        if ($private !== '') {
            require_once $private . '/app/boot.php';
            $is = Site\Seo\Lost::find((string) ($_SERVER['REQUEST_URI'] ?? ''), Site\Seo\Live::now());
        }
    } catch (Throwable $e) {
        error_log('[site] lost.php: ' . $e->getMessage());
    }
    http_response_code($is['status']);
    if (isset($is['to'])) {
        header('Location: ' . $is['to']);
        return;
    }
    if (isset($is['text'])) {
        header('Content-Type: text/plain; charset=utf-8');
        echo $is['text'];
        return;
    }
    header('Content-Type: text/html; charset=utf-8');
    $page = (getenv('SITE_DIST') ?: __DIR__) . '/404.html';
    if (is_file($page)) {
        readfile($page);
    } else {
        echo '<!doctype html><title>Not found</title><p>There is no page at this address.</p>';
    }
})();
