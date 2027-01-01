<?php
use Site\{Config, Db};

part('Settings from the environment');
same(['A_B' => '1 2', 'C' => "x'y", 'D' => '', 'E' => 'a=b#c', 'F' => ' kept '], Config::lines("# a comment\nA_B = 1 2 \r\n\nexport C=\"x'y\"\nD=\nE=a=b#c\nlower=no\nnonsense\n F=' kept '\n"), 'a file .env');
/** What a fresh program sees. */
$sees = static function (string $path, array $env = []) use ($folder): mixed {
    $do = 'require "' . __DIR__ . '/../../app/boot.php"; try { echo json_encode(Site\Config::get("' . $path . '")); } catch (Throwable $e) { echo json_encode($e->getMessage()); }';
    $p = proc_open([PHP_BINARY, '-r', $do], [1 => ['pipe', 'w']], $pipes, null, $env + ['SITE_CONFIG' => "$folder/config.php"] + getenv());
    return json_decode((string) stream_get_contents($pipes[1]), true);
};
file_put_contents("$folder/.env", "SITE_MAIL_FROM=env@example.test\nSITE_SMTP_PORT=2525\nSITE_ACCOUNTS_ON=yes\nSITE_ACCOUNTS_ORIGINS=https://a.test, https://b.test\nSITE_GOOGLE_WEB_ID=from-file\nSITE_SMTP_HOST=\nSITE_ALLOW_HTTP=1\n");
same('env@example.test', $sees('mail.from'), '.env goes before config.php');
same([2525, true, ['https://a.test', 'https://b.test']], [$sees('mail.smtp.port'), $sees('accounts.on'), $sees('accounts.origins')], 'numbers, yes and lists');
same('127.0.0.1', $sees('mail.smtp.host'), 'an empty line changes nothing');
same('from-server', $sees('accounts.google.web_id', ['SITE_GOOGLE_WEB_ID' => 'from-server']), 'the server\'s own environment goes before both');
file_put_contents("$folder/.env", 'SITE_SECRET=' . str_repeat('s', 40) . "\nSITE_DB_NAME=x\n");
same('x', $sees('db.name', ['SITE_CONFIG' => "$folder/none.php"]), '.env alone is enough');
same(null, $sees('allow_http', ['SITE_CONFIG' => "$folder/none.php"]), 'without https only by config.php');
unlink("$folder/.env");
same('config.php is missing', $sees('db.name', ['SITE_CONFIG' => "$folder/none.php"]), 'neither of them');

$sample = (string) file_get_contents(__DIR__ . '/../../.env.example');
preg_match_all('/^(SITE_\w+)=(.*)$/m', $sample, $m);
sort($m[1]);
$names = array_keys(Config::OUTSIDE);
sort($names);
same($names, $m[1], '.env.example names each of them');
same(['localhost'], array_values(array_filter($m[2])), 'and holds no value of anybody');
$is = (require __DIR__ . '/../../config.sample.php');
same([false, true, false], [$is['accounts']['on'], $is['accounts']['two_step'], $is['allow_http']], 'config.sample.php starts with accounts off, the second step on and https only');
same('', implode('', [$is['secret'], $is['setup_key'], $is['mail']['smtp']['password'], $is['accounts']['google']['web_secret'], $is['accounts']['offline_key']]), 'and without secrets');

proc_terminate($there);
array_map('unlink', glob("$folder/google*") ?: []);
// What comes after starts without customers and with the first settings of the app.
foreach (['customers', 'customer_deletions', 'customer_challenges', 'limits', 'app_config WHERE version > 1'] as $table) {
    Db::run("DELETE FROM $table");
}
Db::pdo()->exec('ALTER TABLE app_config AUTO_INCREMENT = 2');
$write($config);
usleep(100_000);
