<?php
/** Every entry point starts here. Needs PHP 8.2 or newer with pdo_mysql, mbstring and openssl. */
declare(strict_types=1);

namespace Site;

const ROOT = __DIR__ . '/..';
const HOUR = 3600;
const DAY = 86400;

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('zend.exception_ignore_args', '1');
date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');

spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'Site\\')) {
        return;
    }
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, 5)) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

set_error_handler(static function (int $level, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $level)) {
        return false;
    }
    if ($level === E_DEPRECATED || $level === E_USER_DEPRECATED) {
        // A newer PHP that will drop something one day is no reason to stop today.
        error_log("[site] $message in " . basename($file) . ":$line");
        return true;
    }
    throw new \ErrorException($message, 0, $level, $file, $line);
});
