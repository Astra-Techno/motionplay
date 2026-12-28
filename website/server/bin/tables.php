<?php
/**
 * Makes or updates the tables:   php bin/tables.php
 * Shows what is open:            php bin/tables.php look
 * Takes the newest step back:    php bin/tables.php back    (DELETES the tables of that step)
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../app/boot.php';

use Site\{Config, Migrations};

try {
    switch ($argv[1] ?? 'run') {
        case 'look':
            echo 'Done: ', implode(', ', Migrations::done()) ?: 'nothing', "\n";
            echo 'Open: ', implode(', ', array_map('basename', Migrations::open())) ?: 'nothing', "\n";
            break;
        case 'back':
            $done = Migrations::done();
            $done !== [] || exit("Nothing to take back.\n");
            echo 'This DELETES the tables of step ', max($done), ' in "', Config::get('db.name'), "\" with all they hold.\n";
            echo 'Make a copy of the database first. Type the name of the database to go on: ';
            trim((string) fgets(STDIN)) === Config::get('db.name') || exit("Nothing was changed.\n");
            echo 'Taken back: ', Migrations::back(), "\n";
            break;
        case 'run':
            echo 'Run: ', implode(', ', Migrations::run()) ?: 'nothing was open', "\n";
            break;
        default:
            exit("run, look or back\n");
    }
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
