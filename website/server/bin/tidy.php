<?php
/**
 * Sends waiting mails and deletes what is older than the settings allow. It also happens by itself
 * now and then; a cron job every 10 minutes makes it regular:
 *   php /home/YOU/site-private/bin/tidy.php
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../app/boot.php';

try {
    $sent = Site\Mails::sendDue(30);
    $gone = array_filter(Site\Retention::run());
    if (in_array('-v', $argv, true)) {
        echo "Sent: $sent. Deleted: ", $gone === [] ? 'nothing' : json_encode($gone), "\n";
    }
} catch (Throwable $e) {
    Site\Log::error($e);
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
