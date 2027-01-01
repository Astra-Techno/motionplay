<?php
use Site\{Db, Retention, Settings};
use Site\V1\{Id, Usage};

part('Figures of devices: consent');
Settings::forget();
Db::run('DELETE FROM usage_events');
Db::run('DELETE FROM usage_active');
Db::run('DELETE FROM usage_days');
$at = static fn(int $ago = 60): string => gmdate('Y-m-d\TH:i:s\Z', time() - $ago);
$event = static fn(array $with = []): array => array_filter($with + ['id' => Id::make(), 'type' => 'app_opened', 'at' => $at()], static fn($v) => $v !== null);
$batch = static fn(App $a, array $items, mixed $yes = true): array => $a->ask('POST', 'analytics/batch', ['consent' => $yes, 'items' => $items]);
$guest = new App($new());
foreach (['nothing said' => null, 'no' => false, 'a word' => 'true', 'a number' => 1] as $what => $yes) {
    same([403, 'no_consent'], [($x = $batch($guest, [$event()], $yes))['status'], $x['error']], "without a clear yes: $what");
}
Db::run('UPDATE customers SET analytics = 0 WHERE id = ?', [$ravi]);
same([403, 'no_consent'], [($x = $batch($other, [$event()]))['status'], $x['error']], 'a customer who said no, whatever the device says');
$old = new App($new(), $ravi, -10);
same([401, 'sign_in'], [($x = $batch($old, [$event()]))['status'], $x['error']], 'with a token that is over, their "no" is not lost');
same(0, $rows('usage_events') + $rows('usage_active'), 'nothing was written');
$off = Db::insert('app_config', ['value' => '{"analytics_enabled":false}', 'created_at' => Db::now()]);
same([403, 'analytics_off'], [($x = $batch($guest, [$event()]))['status'], $x['error']], 'switched off for all');
Db::run('DELETE FROM app_config WHERE version = ?', [$off]);

part('What is taken');
$fine = $event(['at' => $at(130)]);
$x = $batch($guest, [$fine, $event(['type' => 'game_completed', 'game' => 'cricket', 'data' => ['seconds' => 90, 'difficulty' => 'easy']]), $fine]);
same([200, 2, 1, []], [$x['status'], $x['kept'], $x['twice'], $x['refused']], 'two events, one of them sent twice');
$row = Db::row('SELECT * FROM usage_events WHERE event_id = ?', [$fine['id']]);
same(['install', 64, 'android-tv', '1.4', '00'], [$row['who_kind'], strlen($row['who']), $row['device_kind'], $row['app_version'], substr($row['occurred_at'], -2)], 'by a one-way code, to the minute');
ok(!str_contains(json_encode($row), $guest->install), 'not by the number of the installation');
$x = $batch($guest, [$fine, $fine]);
same([0, 2], [$x['kept'], $x['twice']], 'the offline queue sent once more');
foreach ([
    'id' => ['id' => '1'], 'type' => ['type' => 'face_seen'], 'time' => ['at' => $at(-900)], 'too_old' => ['at' => $at(15 * 86400)], 'game' => ['game' => 'cricket'], 'child' => ['child' => 'yes'],
    'field' => ['place' => 'Chennai'],
] as $why => $with) {
    $one = $event($with);
    same([0, [['id' => $one['id'], 'why' => $why]]], [($x = $batch($guest, [$one]))['kept'], $x['refused']], "refused: $why");
}
foreach ([
    'a game that is not there' => [['type' => 'game_started', 'game' => 'poker'], 'game'], 'no game' => [['type' => 'game_started'], 'game'],
    'a field that is not there' => [['type' => 'game_started', 'game' => 'cricket', 'data' => ['name' => 'Meena']], 'data'],
    'a length below 0' => [['type' => 'game_completed', 'game' => 'cricket', 'data' => ['seconds' => -1]], 'data'], 'a length in words' => [['type' => 'game_completed', 'game' => 'cricket', 'data' => ['seconds' => '90']], 'data'],
    'a sentence as an error' => [['type' => 'app_error', 'data' => ['where' => 'page', 'code' => 'Meena at home']], 'data'], 'an address as an error' => [['type' => 'app_error', 'data' => ['code' => 'a@b.test']], 'data'],
    'a list' => [['data' => [['x']]], 'data'], 'SQL' => [['type' => 'app_error', 'data' => ['code' => "x'); DROP TABLE usage_events; --"]], 'data'], 'a list as a type' => [['type' => ['x']], 'type'],
] as $what => [$with, $why]) {
    same($why, $batch($guest, [$event($with)])['refused'][0]['why'] ?? null, "refused: $what");
}
$x = $batch($guest, [...array_map(static fn() => $event(), range(1, 50)), $event(), 'x']);
same([50, 'too_many', 2], [$x['kept'], $x['refused'][0]['why'] ?? null, count($x['refused'])], 'the 51st is refused, the 50 before are kept');
same(413, $batch($guest, [$event(['data' => ['x' => str_repeat('x', 24000)]])])['status'], 'too large');
same(422, $guest->ask('POST', 'analytics/batch', ['consent' => true, 'items' => 'x'])['status'], 'no list');
$none = new App($new());
$none->install = '';
same([400, 'install_missing'], [($x = $batch($none, [$event()]))['status'], $x['error']], 'without an installation');

part('Customers and children');
$x = $batch($tv, [$event(), $event(['type' => 'game_started', 'game' => 'skybound', 'child' => true, 'at' => $at(3700), 'data' => ['input' => 'camera']])]);
same(2, $x['kept'], 'a customer, and a child in the same family', $x);
same(1, $rows('usage_events', "who_kind = 'customer' AND who = ?", [Usage::customer($asha)]), 'the customer by a code');
$row = Db::row("SELECT * FROM usage_events WHERE who_kind = 'none'");
same(['', '', '00:00:00', '00:00:00'], [$row['who'], $row['app_version'], substr($row['occurred_at'], 11), substr($row['received_at'], 11)], 'of the child nobody, no version, and only the day');
same(1, $rows('usage_active', "who_kind = 'customer'"), 'the child makes nobody active');
$kid = new App($new());
$batch($kid, [$event(['child' => true])]);
same(0, $rows('usage_active', 'who = ?', [Site\Config::sign('usage-install', $kid->install)]), 'nor a guest installation');
ok(array_filter(array_column(Db::rows('SHOW COLUMNS FROM usage_events'), 'Extra')) === [], 'no running number that would tell between which events it came');

Db::run('DELETE FROM usage_active');
$rounds = static fn(App $a, ?string $profile): array => $a->ask('POST', 'game-sessions', ['items' => [['id' => Id::make(), 'game' => 'cricket', 'profile' => $profile, 'startedAt' => $at(100), 'endedAt' => $at(50), 'seconds' => 50, 'result' => 'completed']]]);
$child = $tv->ask('POST', 'profiles', ['name' => 'Little', 'avatar' => 'star', 'ageGroup' => '8to12'])['player']['id'];
$rounds($tv, $child);
same(0, $rows('usage_active'), 'a round of a child makes nobody active either');
$rounds($other, null);
same(0, $rows('usage_active'), 'nor a round of a customer who said no');
Db::run('UPDATE customers SET analytics = NULL WHERE id = ?', [$ravi]);
$rounds($other, null);
same(0, $rows('usage_active'), 'nor of one who was never asked');
$rounds($tv, null);
same([Usage::customer($asha)], array_column(Db::rows('SELECT who FROM usage_active'), 'who'), 'a round of one who agreed does');

part('Days in the owner\'s time zone');
foreach ([['2026-12-31 18:29:59', '2026-12-31'], ['2026-12-31 18:30:00', '2027-01-01']] as [$utc, $day]) {
    same($day, Usage::day($utc), "$utc in UTC is a moment of $day in India");
}

part('Many at once, and limits');
Db::run('DELETE FROM usage_events');
Db::run('DELETE FROM usage_days');
$apps = array_map(static fn() => new App($new()), range(1, 12));
$same = new App($new());
$k = 0;
$all = atOnce(array_map(static fn(App $a) => $a->person, [...$apps, ...$apps]), static function (Person $p) use (&$k, $apps, $event, $at): CurlHandle {
    $a = $apps[$k++ % 12];
    return $a->handle('POST', 'analytics/batch', ['consent' => true, 'items' => array_map(static fn($i) => $event(['type' => 'game_started', 'game' => 'skybound', 'at' => $at(86400 * $i)]), range(0, 4))]);
});
same([200 => 24], array_count_values(array_map(static fn(Person $p): int => $p->status, $all)), '24 batches over five days at the same time');
Usage::settle();
same(120, (int) Db::value("SELECT SUM(amount) FROM usage_days WHERE metric = 'started'"), 'every event is in the sums');
same(0, $rows('usage_days', "metric = 'open'"), 'and no day is left open');
$sums = Db::rows('SELECT * FROM usage_days ORDER BY day, metric, part');
Usage::sum(Settings::today());
Usage::sum(Settings::today(-1));
same($sums, Db::rows('SELECT * FROM usage_days ORDER BY day, metric, part'), 'counted again: the same');
$much = new App($new());
foreach (range(1, 120) as $i) {
    Site\Limit::count('usage-install', Site\Config::sign('install', $much->install), 3600);
}
$x = $batch($much, [$event()]);
same([429, 'rate_limited', true], [$x['status'], $x['error'], ($x['retryAfter'] ?? 0) > 0], 'too often');

Db::run('DELETE FROM usage_events');
Db::run('DELETE FROM usage_days');
$at2 = 0;
$busy = proc_open([PHP_BINARY, '-r', 'require $argv[1]; for ($end = microtime(true) + 2; microtime(true) < $end;) { Site\V1\Usage::settle(); }', __DIR__ . '/../../app/boot.php'], [1 => ['file', "$folder/busy.log", 'a'], 2 => ['file', "$folder/busy.log", 'a']], $pipes2);
$all = [];
foreach (range(1, 4) as $ignored) {
    $all = [...$all, ...atOnce(array_map(static fn(App $a) => $a->person, $apps), static function (Person $p) use (&$at2, $apps, $event, $at): CurlHandle {
        $a = $apps[$at2++ % 12];
        return $a->handle('POST', 'analytics/batch', ['consent' => true, 'items' => array_map(static fn($i) => $event(['type' => 'game_started', 'game' => 'skybound', 'at' => $at(86400 * $i)]), range(0, 9))]);
    })];
}
$code = array_count_values(array_map(static fn(Person $p): int => $p->status, $all));
while (proc_get_status($busy)['running']) {
    usleep(50_000);
}
Usage::settle();
same([[200 => 48], 480, ''], [$code, (int) Db::value("SELECT SUM(amount) FROM usage_days WHERE metric = 'started'"), (string) file_get_contents("$folder/busy.log")], 'events that come while the sums are made: none is refused, none is missing');

part('Forgetting a customer, and the time to keep');
Db::run('DELETE FROM usage_active');
$batch($tv, [$event(), $event(['at' => $at(2 * 86400)])]);
$batch($guest, [$event()]);
$n1 = $rows('usage_events');
same(2, $rows('usage_active', "who = ? AND first_day = ?", [Usage::customer($asha), Usage::day(gmdate('Y-m-d H:i:s', time() - 2 * 86400))]), 'the earlier day came later and is the first day of both rows');
Usage::forget($asha);
same([0, 0], [$rows('usage_events', 'who = ?', [Usage::customer($asha)]), $rows('usage_active', 'who = ?', [Usage::customer($asha)])], 'nothing points to them any more');
same([$n1, 1], [$rows('usage_events'), $rows('usage_active')], 'the numbers stay, and so does everybody else');

$put = static function (int $ago) use ($event): void {
    $day = Settings::today(-$ago);
    Usage::ignore('usage_events', [['event_id' => Id::make(), 'kind' => 'app_opened', 'who_kind' => 'install', 'who' => str_repeat('a', 64), 'day' => $day, 'occurred_at' => "$day 10:00:00", 'received_at' => "$day 10:00:00"]]);
    Usage::active('install', str_repeat('a', 64), [$day]);
};
foreach ([60, 61, 400, 401] as $ago) {
    $put($ago);
}
Usage::sum(Settings::today(-60));
Db::run("INSERT INTO usage_days (day, metric, part, amount) VALUES (?, 'events', 'app_opened', 77)", [Settings::today(-61)]);
Retention::run();
same([1, 0], [$rows('usage_events', 'day = ?', [Settings::today(-60)]), $rows('usage_events', 'day < ?', [Settings::today(-60)])], 'events of 60 days are kept');
same([1, 0], [$rows('usage_active', 'day = ?', [Settings::today(-400)]), $rows('usage_active', 'day < ?', [Settings::today(-400)])], 'who was active: 400 days');
// The two numbers of days come from config.php, within what the figures need.
$days = static function (mixed $is) use ($config, $folder): array {
    file_put_contents("$folder/days.php", '<?php return ' . var_export(['accounts' => ['figuresDays' => $is]] + $config, true) . ';');
    $do = 'require "' . __DIR__ . '/../../app/boot.php"; echo json_encode([Site\V1\Usage::rawDays(), Site\V1\Usage::activeDays()]);';
    $p = proc_open([PHP_BINARY, '-r', $do], [1 => ['pipe', 'w']], $pipes, null, ['SITE_CONFIG' => "$folder/days.php"] + getenv());
    return (array) json_decode((string) stream_get_contents($pipes[1]), true);
};
same([[30, 100], [60, 400], [15, 62], [400, 800], [60, 400]], [
    $days(['events' => 30, 'active' => 100]), $days(null), $days(['events' => 0, 'active' => 1]), $days(['events' => 9999, 'active' => 9999]), $days(['events' => '', 'active' => false]),
], 'how long is set in config.php; nothing said, or nonsense, deletes nothing early');
same([60, 400], array_values((require __DIR__ . '/../../config.sample.php')['accounts']['figuresDays']), 'the sample says what holds without it');
Usage::sum(Settings::today(-61));
same(77, (int) Db::value("SELECT amount FROM usage_days WHERE day = ? AND metric = 'events'", [Settings::today(-61)]), 'the sums of a day without its events stay as they were');
