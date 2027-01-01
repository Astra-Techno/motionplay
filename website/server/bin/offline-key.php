<?php
/**
 * Makes the pair of keys for the offline documents (docs/account-growth-platform/OFFLINE_ACCESS.md):
 *   php bin/offline-key.php /home/YOU/site-private/offline-key.pem
 * The private key goes into that new file, which config.php names. The public half is printed, for
 * config/accounts.json in the app's repository. With a file that is there already, only the public half is printed.
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../app/boot.php';

use Site\V1\OfflinePaper;

$stop = static function (string $why): never {
    fwrite(STDERR, "$why\n");
    exit(1);
};
$file = $argv[1] ?? '';
$file !== '' || $stop('Say where the private key shall lie, for example: php bin/offline-key.php /home/YOU/site-private/offline-key.pem');
$folder = realpath(dirname($file)) ?: $stop('There is no such folder.');
!preg_match('#/(public|public_html|www|htdocs|httpdocs)(/|$)#', "$folder/") || $stop('That folder is open to everybody. Choose the private one beside it.');

if (is_file($file)) {
    $key = openssl_pkey_get_private((string) file_get_contents($file)) ?: $stop('That file holds something else. Nothing was changed.');
} else {
    $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']) ?: $stop('This PHP cannot make such a key.');
    openssl_pkey_export($key, $pem) || $stop('This PHP cannot write such a key.');
    umask(0077);
    // "x": never over a file that came there in between.
    ($to = @fopen($file, 'x')) && fwrite($to, $pem) === strlen($pem) || $stop('The file could not be written.');
    fclose($to);
    fwrite(STDERR, "The private key lies in $file. Keep a copy in a safe place, and never put it into git or the public folder.\nIn config.php: 'accounts' => ['offline_key' => '$file', ...]\nIn config/accounts.json, at \"offlineKeys\", add (older ones stay until their documents are over):\n");
}
$jwk = OfflinePaper::jwk($key);
echo json_encode([OfflinePaper::kid($jwk) => $jwk], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), "\n";
