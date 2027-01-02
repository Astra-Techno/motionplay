<?php
use Site\{Db, Deploy, Migrations};

part('The tables after an upload');
$put = static function (?int $age = 0) use ($folder): string {
    $key = bin2hex(random_bytes(32));
    file_put_contents("$folder/deploy-key", hash('sha256', $key) . "\n");
    touch("$folder/deploy-key", time() - $age);
    return $key;
};
$go = static fn(string $key) => $new()->ask('POST', '/api/tables', '', ['X-Deploy-Key' => $key]);
same(403, $go(str_repeat('a', 64))->status, 'no key file, no steps');
$key = $put();
same(403, $go('')->status, 'without the key');
same(403, $go(hash('sha256', $key))->status, 'what stands in the file is not the key');
same(405, $new()->get('/api/tables')->status, 'only to be sent');
same(['ok' => true, 'ran' => [], 'copy' => null], $go($key)->answer(), 'nothing open: nothing done, no copy');
same(403, $go($key)->status, 'a key works once');
same(403, $go($put(1000))->status, 'an old key does not');

$all = static fn(): array => array_column(Db::rows(
    "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' ORDER BY table_name",
), 't');
$last = max(Migrations::done());
Migrations::back();
Db::insert('audit', ['who' => "O'Neil \\ தமிழ் 😀\n;", 'what' => 'x', 'about' => '', 'words' => '', 'address' => '', 'created_at' => Db::now()]);
$sums = static fn(): array => array_map(static fn($t) => [$t, md5(json_encode(Db::rows("SELECT * FROM `$t`")))], $all());
$before = $sums();
$done = $go($put())->answer();
same([basename(Migrations::files()[$last])], $done['ran'] ?? null, 'the open step runs');
same([], Migrations::open(), 'and no step is open');
$copy = "$folder/backups/" . ($done['copy'] ?? '');
ok(is_file($copy), 'a copy was made first');

Db::run('SET FOREIGN_KEY_CHECKS = 0');
foreach ($all() as $t) {
    Db::pdo()->exec("DROP TABLE `$t`");
}
foreach (preg_split('/;\n(?=(?:INSERT|DROP|CREATE|SET|\n|$))/', (string) gzdecode((string) file_get_contents($copy))) as $one) {
    trim($one) === '' || Db::pdo()->exec($one);
}
Db::run("SET sql_mode = 'STRICT_ALL_TABLES'");
ok($before === $sums(), 'the copy brings back every table as it was');

for ($i = 0; $i < 8; $i++) {
    touch("$folder/backups/before-2020010$i.sql.gz", $i < 7 ? time() : time() - 40 * 86400);
}
Deploy::tidy();
same(4, count(glob("$folder/backups/*")), 'of the five newest copies the one older than 30 days goes too');
array_map('unlink', glob("$folder/backups/*"));
rmdir("$folder/backups");
Migrations::run();
