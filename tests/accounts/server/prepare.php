<?php
/**
 * An empty account server for the browser tests in tests/accounts:  php prepare.php FOLDER
 * The database is EMPTIED, so its name has to end in `_test`. Everything private of this server (its config.php, the
 * key of the pretended Google, the mails) lies in FOLDER and is made anew each time.
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
[, $folder] = $argv + [1 => ''];
is_dir($folder) || exit("prepare.php FOLDER\n");
$env = static fn(string $name, string $other): string => getenv($name) ?: $other;
$name = $env('TEST_DB_NAME', 'site_test');
if (!str_ends_with($name, '_test')) {
    fwrite(STDERR, "The name of the database has to end in _test: it is emptied.\n");
    exit(1);
}
$google = $env('ACCOUNTS_GOOGLE', 'http://localhost:4290');

$key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
openssl_x509_export(openssl_csr_sign(openssl_csr_new(['commonName' => 'pretended.test'], $key), null, $key, 2), $certificate);
openssl_pkey_export($key, $private);
file_put_contents("$folder/google-key.pem", $private);
file_put_contents("$folder/google-certs.json", json_encode(['key-1' => $certificate]));
mkdir("$folder/mails");

$many = 100_000;
file_put_contents("$folder/config.php", '<?php return ' . var_export([
    'db' => ['host' => $env('TEST_DB_HOST', '127.0.0.1'), 'port' => (int) $env('TEST_DB_PORT', '3306'), 'name' => $name,
        'user' => $env('TEST_DB_USER', 'site'), 'password' => $env('TEST_DB_PASSWORD', '')],
    'secret' => bin2hex(random_bytes(32)), 'setup_key' => '', 'allow_http' => true,
    'mail' => ['how' => 'file', 'folder' => "$folder/mails", 'from' => 'site@example.test'],
    'accounts' => [
        'on' => true, 'two_step' => true, 'terms' => 'test', 'origins' => [$env('ACCOUNTS_APP', 'http://localhost:4180')],
        'google' => ['web_id' => 'web.test', 'web_secret' => 'web secret', 'auth' => "$google/auth", 'token' => "$google/token", 'keys' => "$google/certs"],
        // All the tests come from one network. What one code may do stays as it is on a real server.
        'codes' => ['perNetworkHour' => $many, 'triesPerNetworkHour' => $many],
    ],
], true) . ';');

putenv("SITE_CONFIG=$folder/config.php");
require __DIR__ . '/../../../website/server/app/boot.php';
use Site\{Db, Migrations, Settings};

Db::run('SET FOREIGN_KEY_CHECKS = 0');
foreach (Db::rows('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()') as $r) {
    Db::pdo()->exec("DROP TABLE `{$r['t']}`");
}
Db::run('SET FOREIGN_KEY_CHECKS = 1');
$steps = Migrations::run();
// As the owner would type it under Settings: the same name as on the website.
preg_match("/^    name: '([^']+)'/m", (string) file_get_contents(__DIR__ . '/../../../website/site.config.ts'), $brand);
Settings::save('brand', ['name' => $brand[1] ?? 'Test'] + Settings::get('brand'));
echo Db::value('SELECT VERSION()'), ', PHP ', PHP_VERSION, ', ', count($steps), " steps of the tables\n";
