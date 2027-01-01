<?php
/**
 * Runs the real server against a real database and plays visitors, the team and attackers.
 *
 *   TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=3306 TEST_DB_NAME=site_test TEST_DB_USER=... TEST_DB_PASSWORD=... \
 *     php website/server/tests/run.php
 *
 * The database is EMPTIED first, so its name has to end in `_test`. No mail leaves the computer.
 */
declare(strict_types=1);

$name = getenv('TEST_DB_NAME') ?: 'site_test';
str_ends_with($name, '_test') || exit("The name of the database has to end in _test: it is emptied.\n");

$folder = sys_get_temp_dir() . '/site-test-' . getmypid();
mkdir($folder);
$free = static function (): int {
    $s = stream_socket_server('tcp://127.0.0.1:0');
    $port = (int) substr(strrchr(stream_socket_get_name($s, false), ':'), 1);
    fclose($s);
    return $port;
};
[$web, $post] = [$free(), $free()];
$config = [
    'db' => ['host' => getenv('TEST_DB_HOST') ?: '127.0.0.1', 'port' => (int) (getenv('TEST_DB_PORT') ?: 3306), 'name' => $name,
        'user' => getenv('TEST_DB_USER') ?: 'site', 'password' => getenv('TEST_DB_PASSWORD') ?: ''],
    'secret' => bin2hex(random_bytes(32)), 'setup_key' => 'test setup key 123', 'allow_http' => true,
    'address_header' => 'X-Test-Address',
    'mail' => ['how' => 'smtp', 'from' => 'site@example.test', 'smtp' => ['host' => '127.0.0.1', 'port' => $post, 'security' => 'none', 'user' => 'site', 'password' => 'right']],
];
$write = static fn(array $c) => file_put_contents("$folder/config.php", '<?php return ' . var_export($c, true) . ';');
$write($config);
putenv("SITE_CONFIG=$folder/config.php");
require __DIR__ . '/../app/boot.php';

use Site\{Db};


restore_error_handler();
$bad = 0;
$good = 0;
function ok(bool $is, string $what, mixed $seen = null): void
{
    global $bad, $good;
    $is ? $good++ : $bad++;
    if (!$is) {
        echo "NOT OK  $what", $seen === null ? '' : '  -> ' . mb_substr(is_string($seen) ? $seen : json_encode($seen, JSON_UNESCAPED_UNICODE), 0, 400), "\n";
    }
}
function same(mixed $want, mixed $got, string $what): void
{
    ok($want === $got, $what, ['want' => $want, 'got' => $got]);
}
function part(string $words): void
{
    echo "$words\n";
}

// An empty database, then the server and the pretended mail server.
Db::run('SET FOREIGN_KEY_CHECKS = 0');
foreach (Db::rows('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()') as $r) {
    Db::pdo()->exec("DROP TABLE `{$r['t']}`");
}
Db::run('SET FOREIGN_KEY_CHECKS = 1');
echo 'Database: ', Db::value('SELECT VERSION()'), ', PHP ', PHP_VERSION, "\n";
$quiet = [['file', '/dev/null', 'r'], ['file', "$folder/out.log", 'a'], ['file', "$folder/server.log", 'a']];
$env = ['PHP_CLI_SERVER_WORKERS' => '8'] + getenv();
$procs = [
    proc_open([PHP_BINARY, '-d', 'opcache.enable=0', '-S', "127.0.0.1:$web", '-t', __DIR__ . '/../public', __DIR__ . '/../dev-router.php'], $quiet, $p1, null, $env),
    proc_open([PHP_BINARY, __DIR__ . '/mail-server.php', (string) $post, "$folder/mails"], $quiet, $p2),
];
register_shutdown_function(static function () use ($procs, $folder): void {
    foreach ($procs as $p) {
        // The web server's own helpers end with it.
        proc_terminate($p);
    }
    array_map('unlink', glob("$folder/*") ?: []);
    rmdir($folder);
});
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $web); $i++) {
    usleep(100000);
}

/** A person with a browser: keeps cookies, and an address of their own. */
final class Person
{
    /** @var array<string,string> */
    public array $cookies = [];
    public string $body = '';
    public int $status = 0;
    /** @var array<string,string> */
    public array $head = [];

    public function __construct(public string $address = '') {}

    public function handle(string $method, string $path, array|string|null $data = null, array $headers = []): CurlHandle
    {
        global $web;
        $c = curl_init("http://127.0.0.1:$web$path");
        $h = $headers + ['X-Test-Address' => $this->address];
        if ($this->cookies) {
            $h['Cookie'] = implode('; ', array_map(static fn($k, $v) => "$k=$v", array_keys($this->cookies), $this->cookies));
        }
        curl_setopt_array($c, [
            CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_TIMEOUT => 30, CURLOPT_PROXY => '',
            CURLOPT_HTTPHEADER => array_map(static fn($k, $v) => "$k: $v", array_keys($h), $h),
        ]);
        if ($data !== null) {
            curl_setopt($c, CURLOPT_POSTFIELDS, is_array($data) ? http_build_query($data) : $data);
        }
        return $c;
    }

    public function read(CurlHandle $c, string $raw): self
    {
        $cut = curl_getinfo($c, CURLINFO_HEADER_SIZE);
        $this->status = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        $this->body = substr($raw, $cut);
        $this->head = [];
        foreach (explode("\r\n", substr($raw, 0, $cut)) as $l) {
            [$k, $v] = explode(': ', $l, 2) + [1 => ''];
            $this->head[strtolower($k)] = $v;
            if (strtolower($k) === 'set-cookie' && preg_match('/^([^=]+)=([^;]*)/', $v, $m)) {
                $this->cookies[$m[1]] = $m[2];
            }
        }
        return $this;
    }

    public function ask(string $method, string $path, array|string|null $data = null, array $headers = []): self
    {
        $c = $this->handle($method, $path, $data, $headers);
        return $this->read($c, (string) curl_exec($c));
    }

    public function get(string $path): self
    {
        return $this->ask('GET', $path);
    }

    /** @param array<string,mixed> $data */
    public function json(string $path, array $data, array $headers = []): self
    {
        return $this->ask('POST', $path, json_encode($data), $headers + ['Content-Type' => 'application/json']);
    }

    public function answer(): mixed
    {
        return json_decode($this->body, true);
    }

    /** Loads the page, takes the form's token from it, and sends the form. */
    public function send(string $page, array $data): self
    {
        $this->get($page);
        preg_match('/name="t" value="([^"]+)"/', $this->body, $m);
        return $this->ask('POST', $page, $data + ['t' => $m[1] ?? '']);
    }
}
/** Many at the very same time. @param list<callable(CurlMultiHandle):CurlHandle> $list @return list<Person> */
function atOnce(array $people, callable $make): array
{
    $m = curl_multi_init();
    $all = [];
    foreach ($people as $p) {
        $p ??= new Person();
        $all[] = [$p, $c = $make($p)];
        curl_multi_add_handle($m, $c);
    }
    do {
        curl_multi_exec($m, $on);
        curl_multi_select($m);
    } while ($on);
    return array_map(static fn($x) => $x[0]->read($x[1], (string) curl_multi_getcontent($x[1])), $all);
}
function uuid(): string
{
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex(random_bytes(16)), 4));
}
function enquiry(array $with = []): array
{
    return $with + [
        'key' => uuid(), 'kind' => 'demo', 'name' => 'Test Person', 'category' => 'school', 'email' => 'person' . random_int(1, 1 << 40) . '@example.test',
        'country' => 'IN', 'contactBy' => 'email', 'consent' => true, 'consentVersion' => '2026-12', 'lang' => 'en',
        'page' => '/solutions/schools/', 'seconds' => 40,
    ];
}
$n = 0;
/** Somebody from an address that nobody else has. */
$new = static function () use (&$n): Person {
    $n++;
    return new Person('10.' . intdiv($n, 250) . '.' . $n % 250 . '.7');
};
$rows = static fn(string $table, string $where = '1 = 1', array $v = []): int => (int) Db::value("SELECT COUNT(*) FROM $table WHERE $where", $v);
$mails = static fn(): array => is_file("$folder/mails") ? array_map(static fn($l) => json_decode($l, true), file("$folder/mails")) : [];

// TEST_PARTS='6-' runs only the setup and the files whose names match, while working on one of them.
$only = getenv('TEST_PARTS') ?: '';
foreach (glob(__DIR__ . '/parts/*.php') as $file) {
    if ($only !== '' && !preg_match("#/(1-|$only)[^/]*$#", $file)) {
        continue;
    }
    require $file;
}

$log = (string) @file_get_contents("$folder/server.log");
ok(!preg_match('/PHP (Fatal|Warning|Notice|Deprecated)/', $log), 'no PHP warnings on the server', $log);
echo $bad === 0 ? "All $good checks passed.\n" : "$bad of " . ($good + $bad) . " checks FAILED.\n";
exit($bad === 0 ? 0 : 1);
