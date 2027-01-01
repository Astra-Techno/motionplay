<?php
/** /api/...: every address below /api/ comes here (see .htaccess one folder up). */
declare(strict_types=1);

require (require dirname(__DIR__) . '/find.php') . '/app/boot.php';

// Without rewriting, /api/index.php/enquiries works as well.
$path = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
$path = (string) preg_replace('#^.*?/api/(index\.php/?)?#', '', $path);
// An address of its own for the API (api.example.com) has /v1/... at its root.
$path = (string) preg_replace('#^/v1/#', 'v1/', $path);

Site\Api::answer(trim($path, '/'));
