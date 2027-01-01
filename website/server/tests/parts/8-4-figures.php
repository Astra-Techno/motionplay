<?php
use Site\{Db, Settings};
use Site\V1\{Caller, Figures, Id, Usage};

part('Every figure against rows that were counted by hand');
Settings::forget();
foreach (['usage_events', 'usage_active', 'usage_days', 'customers'] as $table) {
    Db::run("DELETE FROM $table");
}
$d = static fn(int $ago): string => Settings::today(-$ago);
$local = static fn(int $ago, string $time): string => (new DateTimeImmutable("{$d($ago)} $time", Settings::zone()))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
same([
    [0, 0, 0, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
], [[Figures::registered(), Figures::newToday(), Figures::players(), ...array_map(static fn(string $f) => Figures::$f($d(6), $d(0)), ['guests', 'daily', 'sessions', 'duration', 'completion', 'games', 'returning', 'returningGuests', 'versions', 'kinds', 'camera', 'errors']), Figures::day($d(0)), Figures::month($d(0))]], 'an empty start: accounts 0, and no data for everything else');

// Four accounts. The two at midnight lie on the same day in UTC, but on two days in India.
$c = [
    customer('A', ['created_at' => $local(0, '00:00:00')]), customer('B', ['created_at' => $local(1, '23:59:59')]),
    customer('C', ['created_at' => $local(10, '12:00:00')]), customer('D', ['created_at' => $local(40, '05:29:59')]),
];
same([4, 1], [Figures::registered(), Figures::newToday()], 'four accounts, one of them opened today');
same([$d(2) => 0, $d(1) => 1, $d(0) => 1], Figures::registrations($d(2), $d(0)), 'by day, with the border at midnight in India');
same([$d(40) => 1], Figures::registrations($d(40), $d(40)), 'early in the morning there is the day before in UTC');
$months = Figures::months($d(0));
same([12, 4, substr($d(0), 0, 7)], [count($months), array_sum($months), array_key_last($months)], 'the last twelve months');
same((int) (substr($d(1), 0, 7) === substr($d(0), 0, 7)) + 1 + (int) (substr($d(10), 0, 7) === substr($d(0), 0, 7)), $months[substr($d(0), 0, 7)], 'and those of this month');
foreach ([[$c[0], 2], [$c[1], 1]] as [$who, $many]) {
    for ($i = 0; $i < $many; $i++) {
        Db::insert('players', ['public_id' => Id::make(), 'customer_id' => $who, 'name' => 'P', 'avatar' => 'fox', 'access' => '{}', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
    }
}
same(3, Figures::players(), 'three players');
foreach ([[0, null], [3, null], [8, null], [1, Db::now()]] as $i => [$ago, $out]) {
    Db::insert('customer_devices', ['public_id' => Id::make(), 'customer_id' => $c[0], 'install_hash' => str_repeat((string) $i, 64), 'first_seen_at' => $local(20, '10:00'), 'last_seen_at' => min(Db::now(), $local($ago, '10:00')), 'revoked_at' => $out]);
}
same([2, 3, null], [Figures::devices($d(6), $d(0)), Figures::devices($d(29), $d(0)), Figures::devices($d(6), $d(1))], 'devices: two in a week, three in a month; signed-out ones never; and not known for a past time');

// Who was active, days ago. Customers A, B, C and installations X, Y, Z.
$been = static function (string $kind, string $who, array $ago, string $version, string $device = 'android-tv') use ($d): void {
    [Caller::$version, Caller::$device] = [$version, $device];
    Usage::active($kind, str_pad($who, 64, '0'), array_map($d, $ago));
};
$been('customer', 'a', [9, 10], '1.0', 'android-phone');
$been('customer', 'a', [3, 0], '1.2');
$been('customer', 'b', [1], '1.1');
$been('customer', 'b', [8], '1.1');
$been('customer', 'c', [0], '');
$been('install', 'a1', [1, 31], '1.0');
$been('install', 'b1', [2, 1], '1.10', 'desktop-browser');
$been('install', 'c1', [9], '1.0');
same([2, 3, 3], [Figures::day($d(0)), Figures::week($d(0)), Figures::month($d(0))], 'active customers: today A and C, in 7 and 30 days all three');
same([1, 2, 2], [Figures::day($d(1)), Figures::week($d(1)), Figures::month($d(1))], 'yesterday: B; in the 7 and 30 days up to then A and B');
same([2, 3], [Figures::guests($d(6), $d(0)), Figures::guests($d(29), $d(0))], 'guests: two in a week, three in a month, never added to the customers');
Usage::settle();
same(['customer' => [$d(3) => 1, $d(2) => 0, $d(1) => 1, $d(0) => 2], 'install' => [$d(3) => 0, $d(2) => 1, $d(1) => 2, $d(0) => 0]], Figures::daily($d(3), $d(0)), 'active each day');
same([['of' => 3, 'back' => 2], ['of' => 2, 'back' => 2]], [Figures::returning($d(6), $d(0)), Figures::returningGuests($d(6), $d(0))], 'came back: A and B but not C; both guests');
same([['of' => 1, 'back' => 0], null], [Figures::returningGuests($d(9), $d(9)), Figures::returning($d(2), $d(2))], 'on one day: the guest was new; no customer at all');
same([null, ['of' => 2, 'back' => 2], null], array_map(static fn(int $n) => Figures::retention('customer', $n, $d(6), $d(0)), [1, 7, 30]), 'this week: A and B were first seen 7 days before one of its days, and both were back on it');
same([['of' => 2, 'back' => 1], ['of' => 2, 'back' => 2], null], array_map(static fn(int $n) => Figures::retention('customer', $n, $d(10), $d(1)), [1, 7, 30]), 'of A and B one the next day, both after a week, nobody that old');
same([['of' => 2, 'back' => 1], ['of' => 1, 'back' => 0], ['of' => 1, 'back' => 1]], array_map(static fn(int $n) => Figures::retention('install', $n, $d(10), $d(1)), [1, 7, 30]), 'guests: one of two the next day, none of one after a week, one of one after 30 days');
same(null, Figures::retention('customer', 1, $d(0), $d(0)), 'today is not over, so it says nothing yet');
same(['1.10' => ['customer' => 0, 'install' => 1], '1.2' => ['customer' => 1, 'install' => 0], '1.1' => ['customer' => 1, 'install' => 0], '1.0' => ['customer' => 0, 'install' => 1], '' => ['customer' => 1, 'install' => 0]], Figures::versions($d(6), $d(0)), 'versions: each one\'s last, 1.10 newer than 1.2');
same(['android-phone' => ['customer' => 1, 'install' => 0], 'android-tv' => ['customer' => 1, 'install' => 1]], (static function ($x) { ksort($x); return $x; })(Figures::kinds($d(10), $d(8))), 'devices: A\'s phone, B and a guest on televisions');
same(null, Figures::month($d(390)), 'a time whose lists are deleted: no data, not 0');

// Events of today and yesterday.
$put = static function (int $ago, string $kind, string $game = '', array $data = [], int $times = 1) use ($d): void {
    for ($i = 0; $i < $times; $i++) {
        Usage::ignore('usage_events', [['event_id' => Id::make(), 'kind' => $kind, 'who_kind' => 'install', 'who' => 'x', 'game_id' => $game, 'data' => json_encode((object) $data), 'day' => $d($ago), 'occurred_at' => "{$d($ago)} 10:00:00", 'received_at' => "{$d($ago)} 10:00:00"]]);
    }
};
$put(0, 'game_started', 'skybound', [], 3);
$put(0, 'game_completed', 'skybound', ['seconds' => 100]);
$put(0, 'game_completed', 'skybound', ['seconds' => 200]);
$put(0, 'game_left', 'skybound', ['seconds' => 30]);
$put(0, 'game_started', 'cricket');
$put(0, 'game_left', 'cricket');
$put(0, 'camera_ok', 'skybound', ['input' => 'camera'], 3);
$put(0, 'camera_failed', 'skybound', ['why' => 'no_camera']);
$put(0, 'app_error', '', ['where' => 'game', 'code' => 'timeout']);
$put(0, 'app_error', '', ['where' => 'page', 'code' => 'timeout']);
$put(1, 'game_started', 'cricket');
$put(1, 'game_completed', 'cricket', ['seconds' => 50]);
$put(1, 'app_error', '', ['where' => 'game', 'code' => 'webgpu_lost']);
Usage::sum($d(0));
Usage::sum($d(1));
same([5, 4, 1], [Figures::sessions($d(6), $d(0)), Figures::sessions($d(0), $d(0)), Figures::sessions($d(1), $d(1))], 'rounds started: 4 today, 1 yesterday');
same([95.0, 50.0], [(float) Figures::duration($d(6), $d(0)), (float) Figures::duration($d(1), $d(1))], 'average length: (100 + 200 + 30 + 50) / 4, without the round that sent none');
same([['done' => 3, 'of' => 5], ['done' => 2, 'of' => 4]], [Figures::completion($d(6), $d(0)), Figures::completion($d(0), $d(0))], 'played to the end: 3 of 5');
same([['skybound', 3, 2, 1, 110.0], ['cricket', 2, 1, 1, 50.0]], array_map(static fn(array $g) => [$g['id'], $g['started'], $g['completed'], $g['left'], (float) $g['seconds']], Figures::games($d(6), $d(0))), 'the most played game first');
same(['failed' => 1, 'of' => 4, 'why' => ['no_camera' => 1]], Figures::camera($d(6), $d(0)), 'the camera failed in 1 of 4 tries');
$x = Figures::errors($d(2), $d(0));
same([[$d(2) => 0, $d(1) => 1, $d(0) => 2], 3, ['game' => 2, 'page' => 1], ['timeout' => 2, 'webgpu_lost' => 1]], [$x['days'], $x['total'], $x['where'], $x['codes']], 'errors by day, place and name');
same([null, null, null, null], [Figures::sessions($d(5), $d(3)), Figures::duration($d(5), $d(3)), Figures::camera($d(5), $d(3)), Figures::errors($d(5), $d(3))], 'days on which nothing was sent: no data');
same([null, 0], [Figures::camera($d(1), $d(1)), (static fn() => Db::value('SELECT 0'))()], 'a day with rounds but no camera');
Db::run('DELETE FROM usage_events');
same(5, Figures::sessions($d(6), $d(0)), 'the sums go on when the events are gone');

part('The chosen time');
foreach ([['today', 0, 0], ['yesterday', 1, 1], ['7', 6, 0], ['30', 29, 0], ['x', 6, 0]] as [$k, $a, $b]) {
    same([$d($a), $d($b), null], array_slice(array_values(Figures::time(['time' => $k])), 1), "time $k");
}
same([$d(9), $d(3), null], array_slice(array_values(Figures::time(['time' => 'own', 'from' => $d(9), 'to' => $d(3)])), 1), 'own days');
foreach (['no day' => ['', $d(0)], 'the wrong way round' => [$d(1), $d(2)], 'tomorrow' => [$d(1), $d(-1)], 'too long' => [$d(400), $d(0)], 'SQL' => ["2027-01-01' OR 1=1", $d(0)]] as $what => [$a, $b]) {
    $x = Figures::time(['time' => 'own', 'from' => $a, 'to' => $b]);
    ok($x['problem'] !== null && $x['from'] === $d(6), "own days refused: $what");
}
same(array_keys(Figures::WHAT), array_keys(array_intersect_key(Figures::WHAT, array_flip([...array_filter(get_class_methods(Figures::class)), 'versions']))), 'each definition has its function of the same name');

part('The dashboard page');
$agent = $add('Selvi', 'agent');
$html = $owner->get('/admin/?p=figures')->body;
same(200, $owner->status, 'the page');
ok(str_contains($html, '>95<') || str_contains($html, '1 min 35 s'), 'with the average length');
ok(str_contains($html, '60%') && str_contains($html, '3 of 5 rounds'), 'a share says of how many');
ok(!preg_match('/\sstyle=|<style|<script(?! src="assets)|\son\w+=/i', $html), 'nothing inline that the content policy would stop');
ok(substr_count($html, 'What is counted') === 4 && str_contains($html, 'As a table'), 'definitions and tables are there');
ok(str_contains($html, '<a href="?p=figures" aria-current="page">'), 'and a line in the menu');
ok(str_contains($html, '<a href="?p=news">'), 'beside the line of another part');
ok(!str_contains($html, 'Invented test data'), 'no banner over real figures');
foreach (['today', 'yesterday', '30', "own&from={$d(5)}&to={$d(3)}", 'own&from[]=x&to=<b>', '<script>'] as $t) {
    same(200, $owner->get('/admin/?p=figures&time=' . $t)->status, "time $t");
    ok(!str_contains($owner->body, '<b>"') && !str_contains($owner->body, '<script>'), 'nothing from the address is in the page');
}
ok(str_contains($owner->get("/admin/?p=figures&time=own&from={$d(5)}&to={$d(3)}")->body, 'no data yet'), 'no data yet, in words');
same([200, 403], [$manager->get('/admin/?p=figures')->status, $agent->get('/admin/?p=figures')->status], 'managers may, team members may not');
ok(str_contains($new()->get('/admin/?p=figures')->body, 'name="password"'), 'strangers see the sign-in');
$write(['accounts' => ['on' => true]] + $config);
usleep(100000);
ok(!str_contains($owner->get('/admin/?p=figures')->body, 'Who plays'), 'without the second step nothing shows');
$write($accounts);
usleep(100000);

part('Invented figures for developers');
$run = static function (array $with, string $more = '') use ($folder, $accounts): array {
    file_put_contents("$folder/dev.php", '<?php return ' . var_export($with + $accounts, true) . ';');
    exec('SITE_CONFIG=' . escapeshellarg("$folder/dev.php") . ' ' . PHP_BINARY . ' ' . escapeshellarg(__DIR__ . '/../../bin/dev-figures.php') . " $more 2>&1", $said, $code);
    return [$code, implode("\n", $said)];
};
same(1, $run(['allow_http' => false])[0], 'refused where the website is real');
exec('SITE_CONFIG=' . escapeshellarg("$folder/dev.php") . ' ' . PHP_BINARY . ' ' . escapeshellarg(__DIR__ . '/../../bin/dev-speed.php') . ' fill 2>&1', $said, $code);
same(1, $code, 'and so is the other helper, which fills in thousands');
same(1, $run(['db' => ['name' => 'website'] + $accounts['db']])[0], 'refused for a database that is not a test one');
$put(0, 'app_opened');
same(1, $run([])[0], 'refused where figures are already');
same([4, 1], [$rows('customers'), $rows('usage_events')], 'and nothing was touched');
Db::run('DELETE FROM usage_events');
[$code, $said] = $run([]);
same(0, $code, 'runs here', $said);
ok($rows('usage_events') > 1000 && $rows('customers') === 124, 'customers and events were made up');
ok(str_contains($owner->get('/admin/?p=figures')->body, 'Invented test data') && str_contains($owner->get('/admin/')->body, 'Invented test data'), 'and every page says so');
same(0, $run([], 'clear')[0], 'taken out again');
same([4, 0, 0], [$rows('customers'), $rows('usage_events'), $rows('usage_active')], 'the others stay');
ok(!str_contains($owner->get('/admin/?p=figures')->body, 'Invented test data'), 'without the banner');
Settings::forget();

part('Quick with many people');
// With few rows the database may read all of them anyway, so this looks only whether the way is there
// (docs/account-growth-platform/SERVER_SPEED.md has the times with many).
foreach (['customer_tokens' => ['dead_at'], 'customer_sessions' => ['ended_at', 'ends_at'], 'customer_challenges' => ['expires_at'], 'customer_events' => ['created_at'], 'mails' => ['created_at', 'kind'], 'usage_events' => ['day'], 'usage_active' => ['day'], 'usage_days' => ['metric']] as $table => $columns) {
    $first = array_column(Db::rows('SELECT column_name AS c FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND seq_in_index = 1', [$table]), 'c');
    same([], array_values(array_diff($columns, $first)), "what is looked for in $table has an index that begins with it");
}
