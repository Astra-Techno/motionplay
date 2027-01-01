<?php
/**
 * Only for a developer's own computer: is the server still quick with many people? Fills an EMPTY set of
 * accounts with invented ones and measures what the dashboard and the apps ask for.
 *   php website/server/bin/dev-speed.php fill [customers] [events]    20000 and 500000 when nothing is said
 *   php website/server/bin/dev-speed.php time [address]               `address`: of a running server, for the apps' part
 *   php website/server/bin/dev-speed.php clear
 * Needs accounts.on for the apps' part. Refuses everywhere else, and is not packed for the hosting.
 * What came out: docs/account-growth-platform/SERVER_SPEED.md
 */
declare(strict_types=1);

PHP_SAPI === 'cli' || exit;
require __DIR__ . '/../app/boot.php';

use Site\{Config, Db, Desk, Pages, Retention, Settings, V1};

if (Config::get('allow_http') !== true || !preg_match('/_(test|dev)$/D', (string) Config::get('db.name'))) {
    fwrite(STDERR, "Only for a developer's computer: allow_http has to be true in config.php, and the name of the database has to end in _test or _dev.\n");
    exit(1);
}
ini_set('memory_limit', '1G');
$what = $argv[1] ?? '';
$tables = ['usage_events', 'usage_active', 'usage_days'];
if ($what === 'clear') {
    Settings::get('inventedData') === true || exit("There are no invented figures here.\n");
    Db::run("DELETE FROM customers WHERE email_key LIKE 'invented-%@example.test'");
    Db::run("DELETE FROM audit WHERE who = 'Invented'");
    foreach ($tables as $table) {
        Db::run("DELETE FROM $table");
    }
    Settings::save('inventedData', false);
    exit("The invented figures are gone.\n");
}
/** Rows that go out many at a time. */
final class Heap
{
    /** @var array<string,list<array<string,mixed>>> */
    private array $rows = [];
    /** @var array<string,int> */
    public array $n = [];

    /** @param array<string,mixed> $row */
    public function add(string $table, array $row): void
    {
        $this->rows[$table][] = $row;
        $this->n[$table] = ($this->n[$table] ?? 0) + 1;
        // At most 65,535 values in one statement.
        if (count($this->rows[$table]) * count($row) > 20_000) {
            $this->out();
        }
    }

    /** All tables in the order in which they first got something: that is also the order of their keys. */
    public function out(): void
    {
        foreach ($this->rows as $table => $rows) {
            V1\Usage::ignore($table, $rows);
            $this->rows[$table] = [];
        }
    }
}

if ($what === 'fill') {
    [$customers, $events] = [(int) ($argv[2] ?? 20_000), (int) ($argv[3] ?? 500_000)];
    Db::value('SELECT 1 FROM customers LIMIT 1') === null && Db::value('SELECT 1 FROM usage_events LIMIT 1') === null || exit("This database has accounts or figures already.\n");
    Settings::save('inventedData', true);
    mt_srand(2027);
    $chance = static fn(int $percent): bool => mt_rand(1, 100) <= $percent;
    $one = static fn(array $of): mixed => $of[mt_rand(0, count($of) - 1)];
    $id = static fn(): string => sprintf('%08x-%04x-4%03x-8%03x-%012x', mt_rand(), mt_rand(0, 0xffff), mt_rand(0, 0xfff), mt_rand(0, 0xfff), mt_rand());
    $games = array_keys(V1\Progress::games());
    $kinds = ['android-tv', 'android-tv', 'android-tv-box', 'android-phone', 'android-phone', 'desktop-browser', 'mobile-browser'];
    $free = (int) V1\Plans::free()['id'];
    $now = time();
    $ago = static fn(int $seconds): string => gmdate('Y-m-d H:i:s', $now - $seconds);
    $group = (int) (Db::value("SELECT id FROM cohorts WHERE code = 'founding'") ?? Db::insert('cohorts', ['code' => 'founding', 'name' => 'Founding Members', 'badge' => 'Founding Member', 'rule' => '{}', 'created_at' => Db::now()]));
    Db::pdo()->beginTransaction();
    $heap = new Heap();
    $base = array_map(static fn(string $t): int => (int) Db::value("SELECT COALESCE(MAX(id), 0) FROM $t"), ['c' => 'customers', 'd' => 'customer_devices', 's' => 'customer_sessions', 'p' => 'players']);
    [$d, $s, $p] = [$base['d'], $base['s'], $base['p']];
    $people = [];
    for ($i = 1; $i <= $customers; $i++) {
        $c = $base['c'] + $i;
        // More and more of them lately.
        $age = (int) (400 * (mt_rand(0, 1000) / 1000) ** 1.7);
        $since = $ago(86400 * $age + mt_rand(0, 80_000));
        $mail = "invented-$i@example.test";
        $agrees = $one([1, 1, 1, 0, null]);
        $heap->add('customers', [
            'id' => $c, 'public_id' => $id(), 'email' => $mail, 'email_key' => $mail, 'email_verified_at' => $since, 'name' => $chance(70) ? "Invented $i" : '', 'country' => $one(['', 'IN', 'IN', 'LK']),
            'status' => $chance(1) ? 'suspended' : 'active', 'analytics' => $agrees, 'created_at' => $since, 'updated_at' => $since, 'last_login_at' => $ago(86400 * mt_rand(0, $age)),
        ]);
        $heap->add('customer_identities', ['customer_id' => $c, 'provider' => 'email', 'subject' => $mail, 'email' => $mail, 'created_at' => $since, 'last_used_at' => $since]);
        if ($chance(30)) {
            $heap->add('customer_identities', ['customer_id' => $c, 'provider' => 'google', 'subject' => (string) (10 ** 15 + $i), 'email' => $mail, 'created_at' => $since, 'last_used_at' => $since]);
        }
        $heap->add('customer_plans', ['customer_id' => $c, 'plan_id' => $free, 'starts_at' => $since, 'state' => 'active', 'source' => 'registration', 'created_at' => $since]);
        if ($chance(15)) {
            $heap->add('cohort_members', ['cohort_id' => $group, 'customer_id' => $c, 'source' => 'rule', 'created_at' => $since]);
        }
        $mine = [];
        foreach (range(1, mt_rand(1, 3)) as $ignored) {
            $seen = $ago(86400 * mt_rand(0, $age));
            $kind = $one($kinds);
            $heap->add('customer_devices', ['id' => ++$d, 'public_id' => $id(), 'customer_id' => $c, 'install_hash' => hash('sha256', "invented $d"), 'name' => 'Invented device', 'kind' => $kind, 'app_version' => $one(['1.0', '1.1', '1.2']), 'first_seen_at' => $since, 'last_seen_at' => $seen, 'revoked_at' => $chance(8) ? $seen : null]);
            $mine[] = [$d, $kind];
            $heap->add('customer_sessions', ['id' => ++$s, 'customer_id' => $c, 'device_id' => $d, 'client' => 'app', 'created_at' => $since, 'last_used_at' => $seen, 'ends_at' => $ago(-86400 * 60), 'last_end_at' => $ago(-86400 * 300), 'ended_at' => $chance(25) ? $seen : null]);
            foreach (range(1, 4) as $k) {
                $heap->add('customer_tokens', ['refresh_hash' => hash('sha256', "r $s $k"), 'access_hash' => hash('sha256', "a $s $k"), 'session_id' => $s, 'parent' => null, 'created_at' => $seen, 'access_ends_at' => $seen, 'proved_at' => $seen, 'dead_at' => $k < 4 ? $seen : null]);
            }
        }
        foreach (range(1, mt_rand(2, 8)) as $ignored) {
            $heap->add('customer_events', ['customer_id' => $c, 'what' => 'signed_in', 'words' => 'Signed in on an invented device', 'created_at' => $ago(86400 * mt_rand(0, $age))]);
        }
        $family = [];
        foreach (range(1, mt_rand(1, 4)) as $k) {
            $heap->add('players', ['id' => ++$p, 'public_id' => $id(), 'customer_id' => $c, 'name' => "Player $k", 'avatar' => $one(V1\Players::AVATARS), 'age_group' => $one(['', 'adult', '8to12']), 'access' => '{}', 'created_at' => $since, 'updated_at' => $since]);
            $family[] = $p;
            foreach (array_rand(array_flip($games), 3) as $game) {
                $heap->add('player_progress', ['player_id' => $p, 'game_id' => $game, 'version' => 3, 'data' => '{"best":{"score":' . mt_rand(1, 900) . '},"count":{"rounds":{"abcdef0123456789":' . mt_rand(1, 90) . '}}}', 'updated_at' => $since]);
            }
        }
        foreach (range(1, mt_rand(1, 20)) as $ignored) {
            $at = 86400 * mt_rand(0, min($age, 380)) + mt_rand(300, 80_000);
            $heap->add('play_sessions', ['event_id' => $id(), 'customer_id' => $c, 'player_id' => $one($family), 'device_id' => $mine[0][0], 'game_id' => $one($games), 'started_at' => $ago($at), 'ended_at' => $ago($at - 120), 'seconds' => 100, 'score' => mt_rand(0, 500), 'result' => $chance(78) ? 'completed' : 'left', 'received_at' => $ago($at - 130)]);
        }
        if ($agrees === 1) {
            $people[] = ['customer', V1\Usage::customer($c), $mine[0][1], $age];
        }
        foreach (range(1, 2) as $ignored) {
            $sent = $ago(86400 * mt_rand(0, min($age, 89)));
            $heap->add('mails', ['customer_id' => $c, 'kind' => 'account', 'recipient' => $mail, 'subject' => 'Invented', 'words' => str_repeat('Invented words. ', 40), 'html' => str_repeat('<p>Invented words.</p>', 200), 'state' => 'sent', 'next_at' => $sent, 'created_at' => $sent, 'sent_at' => $sent]);
        }
        if ($chance(10)) {
            $heap->add('audit', ['who' => 'Invented', 'what' => 'looked', 'about' => 'customer ' . $id(), 'words' => 'invented', 'created_at' => $since]);
        }
    }
    for ($i = 1; $i <= 2 * $customers; $i++) {
        $people[] = ['install', Config::sign('usage-install', "invented $i"), $one($kinds), (int) (400 * (mt_rand(0, 1000) / 1000) ** 1.7)];
    }
    $raw = [];
    foreach ($people as [$whoKind, $who, $kind, $age]) {
        $first = Settings::today(-$age);
        for ($back = $age; $back >= 0; $back -= mt_rand(1, $whoKind === 'customer' ? 12 : 40)) {
            $day = Settings::today(-$back);
            $version = str_contains($kind, 'browser') ? '' : ($back > 40 ? '1.0' : ($back > 12 ? '1.1' : '1.2'));
            $heap->add('usage_active', ['day' => $day, 'who_kind' => $whoKind, 'who' => $who, 'first_day' => $first, 'device_kind' => $kind, 'app_version' => $version]);
            if ($back <= V1\Usage::rawDays()) {
                $raw[] = [$day, $whoKind, $who, $kind, $version];
            }
        }
    }
    // As many events as asked for, spread over those who were there in the last weeks.
    for ($n = 0; $n < $events && $raw !== [];) {
        foreach ($raw as [$day, $whoKind, $who, $kind, $version]) {
            $game = $one($games);
            foreach ([
                ['app_opened', '', '{}'], ['game_loaded', $game, '{"ms":' . mt_rand(900, 9000) . '}'], ['camera_ok', $game, '{"input":"camera"}'], ['game_started', $game, '{"input":"camera"}'],
                $chance(78) ? ['game_completed', $game, '{"seconds":' . mt_rand(60, 240) . '}'] : ['game_left', $game, '{"seconds":' . mt_rand(5, 90) . '}'],
                $chance(95) ? ['performance', $game, '{"fps":' . mt_rand(20, 60) . ',"readings":24,"modelMs":21,"tier":"lite"}'] : ['app_error', '', '{"where":"game","code":"network"}'],
            ] as [$type, $of, $data]) {
                $heap->add('usage_events', ['event_id' => $id(), 'kind' => $type, 'who_kind' => $whoKind, 'who' => $who, 'game_id' => $of, 'device_kind' => $kind, 'app_version' => $version, 'data' => $data, 'day' => $day, 'occurred_at' => "$day 12:00:00", 'received_at' => "$day 12:00:00"]);
                if (++$n >= $events) {
                    break 2;
                }
            }
        }
    }
    $heap->out();
    Db::pdo()->commit();
    for ($back = 400; $back >= 0; $back--) {
        V1\Usage::sum(Settings::today(-$back));
    }
    // Days whose events are gone by now still have all their sums.
    for ($back = 400; $back > V1\Usage::rawDays(); $back--) {
        Db::run("INSERT IGNORE INTO usage_days (day, metric, part, amount) SELECT ?, metric, part, amount FROM usage_days WHERE day = ? AND metric <> 'active'", [Settings::today(-$back), Settings::today(-($back % 50) - 1)]);
    }
    foreach (array_keys($heap->n) as $table) {
        Db::pdo()->query("ANALYZE TABLE $table")->fetchAll();
    }
    echo "INVENTED. Rows:\n";
    foreach ($heap->n + ['usage_days' => 0] as $table => $ignored) {
        printf("%-22s %9d\n", $table, Db::value("SELECT COUNT(*) FROM $table"));
    }
    exit;
}
if ($what !== 'time') {
    exit("fill, time or clear\n");
}

Settings::get('inventedData') === true || exit("First: fill.\n");
/** The middle one of five, and the first, in ms; and the longest question to the database in the last run. */
$time = static function (string $name, callable $work, bool $look = true): void {
    static $before = 0;
    $ms = [];
    for ($i = 0; $i < 5; $i++) {
        if ($i === 4 && $look) {
            Db::pdo()->exec('SET profiling_history_size = 100, profiling = 1');
        }
        $from = hrtime(true);
        $work();
        $ms[] = (hrtime(true) - $from) / 1e6;
    }
    $long = '';
    if ($look) {
        Db::pdo()->exec('SET profiling = 0');
        // The list keeps those of the work before.
        $all = array_filter(Db::pdo()->query('SHOW PROFILES')->fetchAll(), static fn(array $q): bool => $q['Query_ID'] > $before);
        $before = max([$before, ...array_column($all, 'Query_ID')]);
        usort($all, static fn(array $a, array $b): int => $b['Duration'] <=> $a['Duration']);
        foreach (array_slice($all, 0, 2) as $q) {
            $long .= sprintf('  %6.1f %s', 1000 * $q['Duration'], mb_substr((string) preg_replace('/\s+/', ' ', $q['Query']), 0, 90));
        }
    }
    $first = $ms[0];
    sort($ms);
    printf("%-46s first %7.1f  middle %7.1f%s\n", $name, $first, $ms[2], $long);
};
$user = ['id' => 0, 'role' => 'owner', 'name' => 'Invented', 'email' => '', 'code' => '', 'form_token' => ''];
$some = Db::row('SELECT id, public_id, email FROM customers ORDER BY id DESC LIMIT 1 OFFSET 5000');
$group = (int) Db::value('SELECT id FROM cohorts ORDER BY id LIMIT 1');

echo "The dashboard\n";
foreach ([
    'Figures, 7 days' => [Desk\Figures::class, 'figures', []],
    'Figures, 30 days' => [Desk\Figures::class, 'figures', ['time' => '30']],
    'Figures, 400 days' => [Desk\Figures::class, 'figures', ['time' => 'own', 'from' => Settings::today(-399), 'to' => Settings::today()]],
    'Customers' => [Desk\Players::class, 'customers', []],
    'Customers, the last page' => [Desk\Players::class, 'customers', ['n' => 99999]],
    'Customers, last seen first' => [Desk\Players::class, 'customers', ['sort' => 'seen']],
    'Customers, by name' => [Desk\Players::class, 'customers', ['sort' => 'name']],
    'Customers, by e-mail' => [Desk\Players::class, 'customers', ['sort' => 'email']],
    'Customers, a part of an e-mail' => [Desk\Players::class, 'customers', ['find' => 'invented-1999']],
    'Customers, with the free plan' => [Desk\Players::class, 'customers', ['plan' => 'free']],
    'Customers, on a TV now' => [Desk\Players::class, 'customers', ['tv' => '1']],
    'Customers, with Google' => [Desk\Players::class, 'customers', ['provider' => 'google']],
    'Customers, a group' => [Desk\Players::class, 'customers', ['cohort' => 'founding']],
    'Customers, paused' => [Desk\Players::class, 'customers', ['status' => 'suspended']],
    'One customer' => [Desk\Players::class, 'customer', ['id' => $some['id']]],
    'Games' => [Desk\Games::class, 'games', []],
    'A game' => [Desk\Games::class, 'game', ['id' => 'cricket']],
    'Plans' => [Desk\Games::class, 'plans', []],
    'Groups' => [Desk\Games::class, 'cohorts', []],
    'A group' => [Desk\Games::class, 'cohort', ['id' => $group]],
    'App settings' => [Desk\Games::class, 'app-settings', []],
    'Announcements' => [Desk\News::class, 'news', []],
] as $name => [$part, $page, $q]) {
    $time($name, static fn() => $part::data($page, $q, $user));
}
$time('Overview', static fn() => Pages::data('overview', [], $user));
$time('Activity', static fn() => Pages::data('audit', [], $user));
$time('E-mails', static fn() => Pages::data('mails', [], $user));
echo "Behind the scenes\n";
$time('The sums of today made again', static fn() => V1\Usage::sum(Settings::today()));
$time('Tidying up', static fn() => Retention::run());
$time('Everything about one customer', static fn() => V1\Customers::export((int) $some['id']));
$gone = (int) Db::value('SELECT MAX(id) FROM customers') - 100;
$time('One account deleted, with everything in it', static function () use (&$gone): void {
    V1\Customers::delete($gone--, 'team');
});
$last = (int) Db::value('SELECT MAX(id) FROM customers');
$time('"No" to figures: forget one customer', static function () use (&$last): void {
    V1\Usage::forget($last--);
});

$at = rtrim($argv[2] ?? '', '/');
if ($at === '') {
    exit;
}
echo "The apps, over http at $at\n";
$install = V1\Id::make();
V1\Caller::$client = 'app';
$customer = (int) Db::value("SELECT MAX(id) FROM customers WHERE analytics = 1 AND status = 'active'");
$player = Db::value('SELECT public_id FROM players WHERE customer_id = ? LIMIT 1', [$customer]);
$device = Db::insert('customer_devices', ['public_id' => V1\Id::make(), 'customer_id' => $customer, 'install_hash' => Config::sign('install', $install), 'kind' => 'android-tv', 'first_seen_at' => Db::now(), 'last_seen_at' => Db::now()]);
$token = V1\Sessions::open($customer, $device)['tokens']['access'];
$c = curl_init();
$ask = static function (string $method, string $path, ?array $body = null, bool $guest = false) use ($c, $at, $install, $token): void {
    curl_setopt_array($c, [
        CURLOPT_URL => "$at/$path", CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '', CURLOPT_TIMEOUT => 60,
        CURLOPT_POSTFIELDS => $body === null ? '' : json_encode($body),
        CURLOPT_HTTPHEADER => ['X-Client: app', "X-Install: $install", 'X-App-Version: 1.2', 'X-Device: android-tv', 'Content-Type: application/json', ...($guest ? [] : ["Authorization: Bearer $token"])],
    ]);
    $answer = curl_exec($c);
    $status = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    $status < 300 || exit("$method $path: $status $answer\n");
};
$utc = static fn(int $ago): string => gmdate('Y-m-d\TH:i:s\Z', time() - $ago);
foreach ([
    'GET config (guest)' => static fn() => $ask('GET', 'config', null, true),
    'GET games (guest)' => static fn() => $ask('GET', 'games', null, true),
    'GET entitlements (guest)' => static fn() => $ask('GET', 'entitlements', null, true),
    'GET account' => static fn() => $ask('GET', 'account'),
    'GET profiles' => static fn() => $ask('GET', 'profiles'),
    'GET entitlements' => static fn() => $ask('GET', 'entitlements'),
    'GET announcements' => static fn() => $ask('GET', 'announcements'),
    'GET progress' => static fn() => $ask('GET', "progress?profile=$player"),
    'POST progress/sync, 4 games' => static fn() => $ask('POST', 'progress/sync', ['profile' => $player, 'items' => array_map(static fn($g) => ['game' => $g, 'data' => ['best' => ['score' => mt_rand(1, 1 << 20)]]], ['cricket', 'skybound', 'wall-volley', 'ring-rivals']), 'achievements' => [['game' => 'ring-rivals', 'code' => 'champion', 'at' => $utc(60)]]]),
    'POST game-sessions, 50 rounds' => static fn() => $ask('POST', 'game-sessions', ['items' => array_map(static fn($i) => ['id' => V1\Id::make(), 'game' => 'cricket', 'profile' => $player, 'startedAt' => $utc(300 * $i + 200), 'endedAt' => $utc(300 * $i + 100), 'seconds' => 90, 'result' => 'completed'], range(1, 50))]),
    'POST analytics/batch, 50 events' => static fn() => $ask('POST', 'analytics/batch', ['consent' => true, 'items' => array_map(static fn($i) => ['id' => V1\Id::make(), 'type' => 'game_started', 'at' => $utc(600 * $i), 'game' => 'cricket'], range(1, 50))]),
    'GET game-sessions' => static fn() => $ask('GET', 'game-sessions'),
    'GET account/devices' => static fn() => $ask('GET', 'account/devices'),
    'GET account/history' => static fn() => $ask('GET', 'account/history'),
] as $name => $work) {
    $time($name, $work, false);
}
