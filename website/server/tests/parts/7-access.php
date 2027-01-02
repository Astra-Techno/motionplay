<?php
use Site\{Config, Db, Migrations, Settings};
use Site\V1\{AppSettings, Caller, Cohorts, Decide, Entitlements, Games, Grants, Id, OfflinePaper, Plans};

part('The access decision: the shared cases');
// A case gives what differs from `start`; the app's own tests play the same file.
$over = static function (array $a, array $b) use (&$over): array {
    foreach ($b as $k => $v) {
        $a[$k] = is_array($v) && !array_is_list($v) && is_array($a[$k] ?? null) ? $over($a[$k], $v) : $v;
    }
    return $a;
};
$shared = json_decode((string) file_get_contents(__DIR__ . '/../../../contracts/access-cases.json'), true, 32, JSON_THROW_ON_ERROR);
$details = json_decode((string) file_get_contents(__DIR__ . '/../../../contracts/access.json'), true)['details'];
$seen = [];
foreach ($shared['cases'] as $c) {
    $facts = $over($shared['start'], $c['facts']);
    $got = isset($c['game']) ? Decide::game($facts, $c['game']) : Decide::feature($facts, $c['feature']);
    $want = $c['want'];
    ksort($got);
    ksort($want);
    same($want, $got, "case: {$c['what']}");
    $seen[$c['want']['detail']] = true;
}
ok(count($shared['cases']) >= 45, 'at least 45 cases', count($shared['cases']));
same([], array_values(array_diff(array_keys($details), array_keys($seen))), 'every detail of the contract has a case');
same('எல்லா விளையாட்டுகளும் இலவசம்.', Decide::inWords(['allowed' => true, 'code' => 'allowed', 'detail' => 'free_for_all'], 'ta')['text'], 'the reason in Tamil');

part('Settings, games and plans for the app');
$key = "$folder/offline.pem";
$made = static fn(string $args): array => [trim((string) shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/../../bin/offline-key.php') . " $args 2>$folder/key.log")), (string) file_get_contents("$folder/key.log")];
[$public, $said] = $made(escapeshellarg($key));
$on = ['accounts' => ['on' => true, 'two_step' => false, 'offline_key' => $key]] + $config;
same([503, 'accounts_off'], [($x = $new()->get('/api/v1/config'))->status, $x->answer()['error']], 'off until config.php says so');
$write($on);
AppSettings::forget();
$app = ['X-Client' => 'app', 'X-Install' => Id::make(), 'X-Device' => 'android-tv', 'X-App-Version' => '1.4'];
$get = static fn(string $path, array $head = []): Person => $new()->ask('GET', "/api/v1/$path", null, $head);
$x = $get('config');
$c1 = $x->answer();
same([200, true, false, 30], [$x->status, $c1['settings']['guest_play_enabled'], $c1['settings']['subscription_enabled'], $c1['offlineDays']], 'the settings');
same(array_keys(AppSettings::schema()), array_keys($c1['settings']), 'all ten');
same(['email', 'googleWeb', 'googleApp'], array_keys($c1['signIn']), 'and the ways to sign in');
ok(Id::when($c1['serverTime']) !== null, 'the server\'s time');
same('private, max-age=60', $x->head['cache-control'], 'kept for a minute');
same(304, ($y = $get('config', ['If-None-Match' => $x->head['etag']]))->status, 'not sent again when nothing changed');
same(['', false], [$y->body, isset($y->head['content-length']) && $y->head['content-length'] !== '0'], 'without a body');
same([304, 200], [$get('config', ['If-None-Match' => 'W/"abc", W/' . $x->head['etag']])->status, $get('config', ['If-None-Match' => '"abc"'])->status], 'weak ones and lists too, others not');
$x = $get('games')->answer();
$ids = json_decode((string) file_get_contents(__DIR__ . '/../../../contracts/games.json'), true)['ids'];
same([], array_merge(array_diff($ids, array_column($x['items'], 'id')), array_diff(array_column($x['items'], 'id'), $ids)), 'the same games as in the contract');
$first = $x['items'][0];
same(['id', 'name', 'names', 'slug', 'about', 'category', 'enabled', 'access', 'early', 'promoUntil', 'minVersion', 'devices', 'status', 'order', 'createdAt', 'updatedAt'], array_keys($first), 'what each has');
ok($first['devices'] === [] && $first['enabled'] === true && $first['minVersion'] === null && preg_match('/\p{Tamil}/u', $first['about']['ta']), 'in the right types, described in Tamil too', $first);
same([['code' => 'free', 'name' => 'Free', 'kind' => 'free', 'price' => 0, 'billingRequired' => false]], $get('plans')->answer()['items'], 'one plan, and it costs nothing');
same([405, 404], [$new()->ask('POST', '/api/v1/config')->status, $get('plans/x')->status], 'nothing else there');

part('Who may play');
Plans::free();
$born = static function (string $mail, array $with = []): int {
    return Db::insert('customers', $with + ['public_id' => Id::make(), 'email' => $mail, 'email_key' => $mail, 'email_verified_at' => Db::now(), 'name' => 'Test', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
};
/** A device with a session, and the headers that its app sends. */
$enter = static function (int $customer, string $kind = 'android-tv', string $version = '1.4'): array {
    [$install, $access] = [Id::make(), Site\Text::token()];
    $device = Db::insert('customer_devices', ['public_id' => Id::make(), 'customer_id' => $customer, 'install_hash' => Config::sign('install', $install), 'kind' => $kind, 'app_version' => $version, 'first_seen_at' => Db::now(), 'last_seen_at' => Db::now()]);
    $session = Db::insert('customer_sessions', ['customer_id' => $customer, 'device_id' => $device, 'client' => 'app', 'created_at' => Db::now(), 'last_used_at' => Db::now(), 'ends_at' => Db::now(86400), 'last_end_at' => Db::now(86400)]);
    Db::insert('customer_tokens', ['refresh_hash' => hash('sha256', Site\Text::token()), 'access_hash' => hash('sha256', $access), 'session_id' => $session, 'created_at' => Db::now(), 'access_ends_at' => Db::now(900), 'proved_at' => Db::now()]);
    return ['device' => $device, 'session' => $session, 'head' => ['X-Client' => 'app', 'X-Install' => $install, 'X-Device' => $kind, 'X-App-Version' => $version, 'Authorization' => "Bearer $access"]];
};
$x = $get('entitlements')->answer();
same([null, null, 8, 'free_for_all'], [$x['plan'], $x['document'], count($x['games']), $x['games']['cricket']['detail']], 'a guest without anything: every game, no plan, no document');
same(['not_enforced', true], [$x['features']['commercial_use']['detail'], str_contains($x['features']['commercial_use']['text'], 'no commercial rights')], 'commercial use is not enforced, which gives no right');
same('எல்லா விளையாட்டுகளும் இலவசம்.', $get('entitlements', ['X-Lang' => 'ta'])->answer()['games']['cricket']['text'], 'in Tamil');
$ada = $born('ada@example.test');
$access = static fn(int $id): int => (int) Db::value('SELECT access_version FROM customers WHERE id = ?', [$id]);
same('free', Plans::current($ada)['code'], 'without a plan somebody is treated as free');
same(1, Plans::without(), 'and is counted as having none');
Plans::assignFree($ada);
Plans::assignFree($ada);
same([1, 'registration', 2], [$rows('customer_plans', 'customer_id = ?', [$ada]), Plans::current($ada)['source'], $access($ada)], 'the free plan once, also when it is given twice');
same(0, $rows('subscriptions'), 'and nothing about a payment');
[$b1, $b2] = [$born('old1@example.test'), $born('old2@example.test')];
same([2, 0], [Plans::giveMissing(), Plans::giveMissing()], 'customers from before get it, once');
same('migration', Plans::current($b2)['source'], 'and it says where from');
$six = $born('six@example.test');
$one = 'require ' . var_export(realpath(__DIR__ . '/../../app/boot.php'), true) . "; Site\\V1\\Plans::assignFree($six);";
$all6 = array_map(static fn() => proc_open([PHP_BINARY, '-r', $one], [], $none), range(1, 6));
array_map(proc_close(...), $all6);
same(1, $rows('customer_plans', 'customer_id = ?', [$six]), 'six times at the same moment: one plan');
Db::run('DELETE FROM customers WHERE id = ?', [$six]);
same([0, 0], [Plans::limit($ada, 'players'), Plans::limit($ada, 'no-such')], 'no limits');
try {
    Plans::assignFree($ada, 'billing');
    ok(false, 'billing cannot give the free plan');
} catch (LogicException) {
    ok(true, 'billing cannot give the free plan');
}
$tv = $enter($ada);
$x = $get('entitlements', $tv['head'])->answer();
same([['code' => 'free', 'name' => 'Free'], true], [$x['plan'], is_string($x['document'])], 'signed in: the plan and a document');
ok(Entitlements::canAccessGame($ada, 'cricket') && Entitlements::canAccessGame(null, 'cricket') && !Entitlements::canAccessGame($ada, "x' OR '1'='1") && Entitlements::canAccessFeature($ada, 'commercial_use'), 'the same by the functions');
Db::run("UPDATE games SET access = 'premium'");
Entitlements::forget();
same(array_fill(0, 8, 'free_for_all'), array_column($get('entitlements')->answer()['games'], 'detail'), 'all marked premium: still free for a guest');
same(array_fill(0, 8, 'free_for_all'), array_column($get('entitlements', $tv['head'])->answer()['games'], 'detail'), 'and for somebody signed in');
Db::run("UPDATE games SET access = 'free'");
Db::run("UPDATE games SET enabled = 0 WHERE id = 'cricket'");
Db::run("UPDATE games SET devices = '[\"android-phone\"]' WHERE id = 'skybound'");
Db::run("UPDATE games SET min_version = '1.10' WHERE id = 'ring-rivals'");
Db::run("UPDATE games SET early = 1 WHERE id = 'brain-jump'");
$v1 = $x['version'];
$x = $get('entitlements', $tv['head'])->answer();
same(['switched_off', 'wrong_device', 'game_needs_update', 'early_access'], array_map(static fn($g) => $x['games'][$g]['detail'], ['cricket', 'skybound', 'ring-rivals', 'brain-jump']), 'switched off, the wrong device, an old app, early access');
ok($v1 !== $x['version'] && $x['version'] === $get('entitlements', $tv['head'])->answer()['version'], 'the version changed with it, and only then');
same('free_for_all', $get('entitlements', ['X-App-Version' => '1.10'] + $tv['head'])->answer()['games']['ring-rivals']['detail'], 'with a newer app');
same('free_for_all', $get('entitlements', array_diff_key($tv['head'], ['X-App-Version' => 1]))->answer()['games']['ring-rivals']['detail'], 'a test build is new enough');
Db::update('customers', $ada, ['status' => 'suspended']);
$x = $get('entitlements', $tv['head'])->answer();
same(['account_suspended', 'account_suspended', null], [$x['games']['dance-twin']['detail'], $x['features']['commercial_use']['detail'], $x['document']], 'a suspended account: nothing, and no document');
Db::update('customers', $ada, ['status' => 'active']);
Db::update('customer_devices', $tv['device'], ['revoked_at' => Db::now()]);
$x = $get('entitlements', $tv['head'])->answer();
same(['device_revoked', null], [$x['games']['dance-twin']['detail'], $x['document']], 'a device that was signed out');
Db::update('customer_devices', $tv['device'], ['revoked_at' => null]);

part('Groups and what is given');
$boss = Db::row("SELECT * FROM users WHERE email = 'owner@example.test'");
$refused = static function (callable $do, string $what, int $status = 422): string {
    try {
        $do();
    } catch (Site\Refused $e) {
        same($status, $e->status, $what);
        return $e->getMessage();
    }
    ok(false, $what);
    return '';
};
$group = Cohorts::save(0, ['name' => 'Founding members', 'code' => 'founding', 'badge' => 'Founding Member', 'from' => gmdate('Y-m-d', time() - 86400 * 3), 'to' => gmdate('Y-m-d', time() + 86400 * 3)], $boss);
$fair = Cohorts::save(0, ['name' => 'School fair', 'code' => 'fair', 'badge' => '', 'campaign' => 'Fair-2027'], $boss);
$hand = Cohorts::save(0, ['name' => 'Testers', 'code' => 'testers', 'badge' => 'Tester'], $boss);
$refused(static fn() => Cohorts::save(0, ['name' => 'x', 'code' => 'founding'], $boss), 'the same short name twice');
$refused(static fn() => Cohorts::save(0, ['name' => 'x', 'code' => 'y', 'badge' => 'Free for a lifetime'], $boss), 'a promise for life is refused');
$refused(static fn() => Cohorts::save(0, ['name' => 'x', 'code' => 'yy', 'from' => '2027-02-31'], $boss), 'a day that is not there');
$refused(static fn() => Cohorts::save(0, ['name' => 'x', 'code' => 'yy', 'from' => '2027-02-02', 'to' => '2027-02-01'], $boss), 'the last day before the first');
$late = $born('late@example.test', ['created_at' => Db::now(86400 * 9)]);
same([['founding'], ['founding', 'fair'], ['fair'], []], [Cohorts::join($ada), Cohorts::join($b1, 'fair-2027'), Cohorts::join($late, 'FAIR-2027'), Cohorts::join($ada)], 'by day and by campaign, and once');
same([['Founding Member'], []], [Cohorts::badges($ada), Cohorts::badges($late)], 'the badge');
same(0, $rows('grants'), 'joining gives nothing by itself: no grant, no promise');
same([1, 1], [Cohorts::waiting(Cohorts::find($group)), Cohorts::apply($group, $boss)], 'the rule for customers from before');
same([0, 0], [Cohorts::waiting(Cohorts::find($group)), Cohorts::apply($group, $boss)], 'once');
$refused(static fn() => Cohorts::apply($hand, $boss), 'a group without a rule has nobody to take in');
$refused(static fn() => Cohorts::add($hand, "' OR 1=1 -- ", $boss), 'SQL for an e-mail finds nobody');
$before = $access($ada);
Cohorts::add($hand, ' ADA@example.test ', $boss);
same([1, $before + 1], [$rows('cohort_members', 'cohort_id = ?', [$hand]), $access($ada)], 'by hand, and the devices will notice');

$early = ['type' => 'game', 'resource' => 'brain-jump', 'kind' => 'early_access'];
$grant = Grants::give(['cohort' => $hand], $early + ['note' => 'Round one'], $boss);
Entitlements::forget();
same([$before + 2, true, false, false], [$access($ada), Entitlements::canAccessGame($ada, 'brain-jump'), Entitlements::canAccessGame($b1, 'brain-jump'), Entitlements::canAccessGame(null, 'brain-jump')], 'early access for the group, and for nobody else');
same('free_for_all', $get('entitlements', $tv['head'])->answer()['games']['brain-jump']['detail'], 'also through the door');
Grants::revoke($grant, $boss);
Grants::revoke($grant, $boss);
same([$before + 3, 'early_access'], [$access($ada), Entitlements::refreshEntitlements($ada)['games']['brain-jump']['detail']], 'taken back, once');
// What a grant would do with subscriptions, which cannot be switched on: the same facts, decided with them on.
Db::run("UPDATE games SET access = 'premium' WHERE id = 'dance-twin'");
Db::run("DELETE FROM plan_games WHERE game_id = 'dance-twin'");
$later = static function (int $id): array {
    Entitlements::forget();
    $facts = Entitlements::facts($id, ['version' => null, 'device' => 'android-tv']);
    $facts['settings'] = ['subscription_enabled' => true, 'all_games_free' => false] + $facts['settings'];
    return [Decide::game($facts, 'dance-twin')['detail'], Decide::game($facts, 'dance-twin')['until'] ?? null];
};
same(['needs_plan', null], $later($ada), 'with subscriptions a premium game outside the plan would need one');
$ends = Id::time(Db::now(86400));
$g1 = Grants::give(['cohort' => $group], ['type' => 'all_games', 'resource' => 'ignored', 'kind' => 'founding', 'endsAt' => $ends], $boss);
same([['granted', $ends], ['granted', $ends], ['needs_plan', null]], [$later($ada), $later($b1), $later($late)], 'a present to the group opens it until its end');
Db::update('grants', $g1, ['starts_at' => Db::now(-9000), 'ends_at' => Db::now(-10)]);
same(['needs_plan', null], $later($ada), 'and not after it');
Db::run("UPDATE games SET promo_until = ? WHERE id = 'dance-twin'", [Db::now(600)]);
same('promotion', $later($ada)[0], 'free for a while');
Db::run("UPDATE games SET promo_until = ? WHERE id = 'dance-twin'", [Db::now(-1)]);
same('needs_plan', $later($ada)[0], 'and then not any more');
Db::insert('customer_plans', ['customer_id' => $ada, 'plan_id' => $school = Db::insert('plans', ['code' => 'school', 'name' => 'School', 'kind' => 'school', 'all_games' => 1, 'config' => '{"players":40}', 'created_at' => Db::now(), 'updated_at' => Db::now()]), 'starts_at' => Db::now(-60), 'ends_at' => Db::now(3600), 'source' => 'admin', 'created_at' => Db::now()]);
same(['in_plan', 'school', 40], [$later($ada)[0], Plans::current($ada)['code'], Plans::limit($ada, 'players')], 'a prepared plan comes before the free one');
same(['free'], array_column($get('plans')->answer()['items'], 'code'), 'but is offered to nobody');
Db::run('UPDATE customer_plans SET ends_at = ? WHERE plan_id = ?', [Db::now(-5), $school]);
same('free', Plans::current($ada)['code'], 'when it is over the free one is still there');
Db::run('DELETE FROM customer_plans WHERE plan_id = ?', [$school]);
Db::run('DELETE FROM plans WHERE id = ?', [$school]);
foreach ([
    'a kind that is not there' => ['kind' => 'forever'], 'a purchase, which only a payment makes' => ['kind' => 'purchase'], 'a game that is not there' => ['resource' => "cricket'; DROP TABLE games; --"],
    'a type that is not there' => ['type' => 'planet'], 'an end before the start' => ['endsAt' => '2020-01-01T00:00:00Z'], 'an end that is no date' => ['endsAt' => 'soon'],
] as $what => $with) {
    $refused(static fn() => Grants::give(['customer' => $ada], $with + $early, $boss), "no grant with $what");
}
$own = Grants::give(['customer' => $ada], $early, $boss);
same([$own, $g1, $grant], array_map('intval', array_column(Grants::ofCustomer($ada), 'id')), 'everything a customer was given, by themself and by groups');
$log = (string) Db::value("SELECT GROUP_CONCAT(what, '|', about, '|', words SEPARATOR '\n') FROM audit WHERE what IN ('gave access', 'took access back', 'made a group', 'added to a group', 'filled a group by its rule', 'gave the free plan')");
ok(substr_count($log, 'gave access') === 3 && str_contains($log, 'group testers') && str_contains($log, 'took access back') && str_contains($log, 'filled a group'), 'all of it is in the activity log', $log);
ok(!str_contains($log, 'example.test'), 'without anybody\'s e-mail');

part('The signed document');
same([3, 64, '0600'], [count($parts = explode('.', (string) $get('entitlements', $tv['head'])->answer()['document'])), strlen($sig = base64_decode(strtr($parts[2], '-_', '+/'))), substr(sprintf('%o', fileperms($key)), -4)], 'three parts, a bare signature, and a key file for its owner only');
$jwk = json_decode($public, true);
$head = json_decode(base64_decode(strtr($parts[0], '-_', '+/')), true);
same(['alg' => 'ES256', 'typ' => 'JWT', 'kid' => array_key_first($jwk)], $head, 'the head names the key that the helper printed');
// The public key from the printed numbers alone, as the app builds it.
$raw = static fn(string $v): string => (string) base64_decode(strtr($v, '-_', '+/'));
$k = $jwk[$head['kid']];
$pem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . "\x04" . $raw($k['x']) . $raw($k['y'])), 64, "\n") . "-----END PUBLIC KEY-----\n";
$good2 = static function (string $text, string $sig) use ($pem): bool {
    $n = static fn(string $v): string => "\x02" . chr(strlen($v = (ord($v = ltrim($v, "\0") ?: "\0") > 127 ? "\0" : '') . (ltrim($v, "\0") ?: "\0"))) . $v;
    $der = $n(substr($sig, 0, 32)) . $n(substr($sig, 32));
    return openssl_verify($text, "\x30" . chr(strlen($der)) . $der, $pem, OPENSSL_ALGO_SHA256) === 1;
};
ok($good2("$parts[0].$parts[1]", $sig), 'openssl finds the signature right');
$fake = $parts[1];
$fake[10] = $fake[10] === 'A' ? 'B' : 'A';
ok(!$good2("$parts[0].$fake", $sig), 'not with one letter changed');
$flip = $sig;
$flip[40] = chr(ord($flip[40]) ^ 1);
ok(!$good2("$parts[0].$parts[1]", $flip), 'nor with one changed byte in the signature');
$paper = json_decode($raw($parts[1]), true);
same(['iss', 'sub', 'dev', 'ver', 'games', 'features', 'iat', 'exp'], array_keys($paper), 'what it says');
same(['movenwow-access', Db::value('SELECT public_id FROM customers WHERE id = ?', [$ada]), $tv['head']['X-Install'], 30 * 86400], [$paper['iss'], $paper['sub'], $paper['dev'], $paper['exp'] - $paper['iat']], 'for whom, for which device, for 30 days');
ok(!in_array('cricket', $paper['games'], true) && in_array('dance-twin', $paper['games'], true) && in_array('brain-jump', $paper['games'], true), 'only what may be played', $paper['games']);
same([], $paper['features'], 'commercial use is in no document while nobody asks for a licence');
ok(!str_contains($raw($parts[1]), 'example.test'), 'and no e-mail');
$loop = true;
for ($i = 0; $i < 60; $i++) {
    // Short numbers in a signature come only now and then.
    $j = explode('.', OfflinePaper::sign(['i' => $i], openssl_pkey_get_private((string) file_get_contents($key))));
    $loop = $loop && strlen($raw($j[2])) === 64 && $good2("$j[0].$j[1]", $raw($j[2]));
}
ok($loop, 'sixty signatures in a row');
$has = Entitlements::refreshEntitlements($ada);
$has['games']['dance-twin']['until'] = Id::time(Db::now(3600));
putenv("SITE_CONFIG=$folder/config.php");
same(null, $get('entitlements', ['X-Install' => Id::make()] + $tv['head'])->answer()['document'], 'none for another installation than the session\'s');
same(null, $get('entitlements', array_diff_key($tv['head'], ['X-Install' => 1]))->answer()['document'], 'nor without one');
$short = static function (array $accounts) use ($write, $config, $get, $tv): ?array {
    $write(['accounts' => $accounts + ['on' => true]] + $config);
    usleep(50000);
    $x = $get('entitlements', $tv['head']);
    $d = $x->answer()['document'];
    return ['status' => $x->status, 'days' => $d === null ? null : (static fn($p) => intdiv($p['exp'] - $p['iat'], 86400))(json_decode(base64_decode(strtr(explode('.', $d)[1], '-_', '+/')), true))];
};
same(['status' => 200, 'days' => 7], $short(['offline_key' => $key, 'offline_days' => 7]), 'the owner chooses how long');
same(['status' => 200, 'days' => null], $short([]), 'without a key there is no document, and all else works');
file_put_contents("$folder/wrong.pem", 'no key');
same(['status' => 200, 'days' => null], $short(['offline_key' => "$folder/wrong.pem"]), 'nor with a broken one');
same([$public, ''], [$made(escapeshellarg($key))[0], file_get_contents("$folder/key.log")], 'the helper shows the public half again and changes nothing');
ok($made('/var/www/public_html/x.pem')[0] === '' && $made('')[0] === '', 'and writes into no public folder');
$write($on);
usleep(50000);

part('Changing the settings');
$least = AppSettings::version();
$say = static fn(array $set, bool $sure = false) => static fn() => AppSettings::change($set, $boss, 'a test', $sure);
ok(str_contains($refused($say(['subscription_enabled' => true], true), 'subscriptions cannot be switched on'), 'no billing'), 'and it says why');
$refused($say(['payment_enabled' => true], true), 'nor payments');
$refused($say(['login_required' => true], true), 'everybody signs in and guests play: a contradiction');
$refused($say(['maintenance_mode' => 'yes']), 'on and off only');
$refused($say(['minimum_app_version' => 'new']), 'a version only');
$refused($say(['no_such_thing' => true]), 'a setting that is not there');
$cfg = new ReflectionProperty(Config::class, 'all');
$kept = $cfg->getValue();
mkdir("$folder/newest");
file_put_contents("$folder/newest/movenwow.apk", str_repeat('a', 47473));
file_put_contents("$folder/newest/movenwow-version.txt", "build=1798738307\nsize=47473\nsha256=" . str_repeat('a5', 32) . "\nversion=1.5\n");
$cfg->setValue(null, ['app_folder' => "$folder/newest"] + $kept);
$refused($say(['minimum_app_version' => '1.6'], true), 'a version that nobody can download yet');
$closed = ['login_required' => true, 'guest_play_enabled' => false];
ok(str_contains($refused($say($closed), 'guests out: only after a yes'), 'children too'), 'and it says what that means');
ok(str_contains($refused($say($closed + ['registration_enabled' => false]), 'nobody new at all: only after a yes'), 'neither play nor open'), 'in plain words');
// This test's config has e-mail; a hosting without any way to sign in.
$was = $cfg->getValue();
$cfg->setValue(null, ['mail' => ['how' => 'off']] + $was);
if (!in_array(true, AppSettings::signIn(), true)) {
    ok(str_contains($refused($say($closed, true), 'no way to sign in is set up'), 'Nobody could play'), 'then guests stay in');
}
$cfg->setValue(null, $was);
same($least, AppSettings::version(), 'none of that changed anything');
same($least, AppSettings::change(['maintenance_mode' => false], $boss), 'the same again is no new version');
$v = AppSettings::change(['minimum_app_version' => '1.5'] + $closed, $boss, 'a test', true);
same([$least + 1, 'login_required: off to on'], [$v, AppSettings::history()[0]['changes'][0]], 'a new version, with what changed');
ok(str_contains((string) Db::value("SELECT words FROM audit WHERE what = 'changed the app settings' ORDER BY id DESC LIMIT 1"), 'minimum_app_version: none to 1.5'), 'in the activity log');
same(['app_too_old', 'sign_in'], [$get('entitlements', $app)->answer()['games']['dance-twin']['detail'], $get('entitlements', ['X-App-Version' => '1.5'] + $app)->answer()['games']['dance-twin']['detail']], 'it counts at once');
ok($get('config')->answer()['version'] !== $c1['version'], 'and the version of the settings is another one');
$refused(static fn() => AppSettings::change(['analytics_enabled' => false], $boss, '', false, $least), 'from an old page: somebody else was faster');
$refused(static fn() => AppSettings::back(999999, $boss), 'back to a version that is not there', 404);
same([$v + 1, $c1['settings'], "Back to version $least"], [AppSettings::back($least, $boss), AppSettings::current(), AppSettings::history()[0]['note']], 'back to the old ones, as a new version');
Db::insert('app_config', ['value' => '{"subscription_enabled":true,"login_required":"x"}', 'created_at' => Db::now()]);
AppSettings::forget();
same($c1['settings'], AppSettings::current(), 'a row written by hand cannot switch on what is locked, nor break anything');
Db::run('DELETE FROM app_config WHERE version = (SELECT v FROM (SELECT MAX(version) AS v FROM app_config) AS x)');
$cfg->setValue(null, $kept);
array_map('unlink', glob("$folder/newest/*") ?: []);
rmdir("$folder/newest");
Entitlements::forget();

part('The dashboard: games');
Db::run("UPDATE games SET enabled = 1, access = 'free', early = 0, min_version = '', devices = '[]', promo_until = NULL");
$desk = $new();
// The guesses of an earlier part count against somebody from a new browser.
Db::run('DELETE FROM limits');
$go($desk, 'owner@example.test', 'seven slow boats sail');
foreach (['games', 'game&id=cricket', 'plans', 'cohorts', 'cohort', "cohort&id=$group", 'app-settings'] as $p) {
    $desk->get("/admin/?p=$p");
    ok($desk->status === 200 && str_contains($desk->body, '<h1>') && str_contains($desk->body, 'App settings'), "page $p", $desk->status . strip_tags($desk->body));
    $doc = new DOMDocument();
    libxml_use_internal_errors(true);
    $doc->loadHTML($desk->body);
    $ids2 = array_map(static fn($n) => $n->nodeValue, iterator_to_array((new DOMXPath($doc))->query('//@id')));
    same($ids2, array_unique($ids2), "no id twice on $p");
}
same([404, 404], [$desk->get('/admin/?p=game&id=no-such')->status, $desk->get("/admin/?p=game&id='%20OR%201=1")->status], 'a game that is not there');
foreach (['games', 'plans', 'cohorts', 'app-settings'] as $p) {
    same(403, $manager->get("/admin/?p=$p")->status, "a manager may not see: $p");
}
$t = $token2($manager);
$count = [$rows('audit', "what <> 'refused'"), $rows('app_config'), $rows('grants')];
foreach (array_keys(Site\Desk\Games::ACTIONS) as $do) {
    same(403, $try($manager, ['t' => $t, 'do' => $do, 'id' => 'cricket']), "a manager may not: $do");
    same(403, $try($desk, ['do' => $do, 'id' => 'cricket']), "a forged form: $do");
}
same(403, $desk->ask('POST', '/admin/?p=games', ['do' => 'game-save', 'id' => 'cricket', 't' => $token2($desk)], ['Origin' => 'https://evil.test'])->status, 'sent by another website');
same(404, $try($desk, ['t' => $token2($desk), 'do' => 'plan-active', 'id' => 1]), 'there is no action that makes a plan active');
same($count, [$rows('audit', "what <> 'refused'"), $rows('app_config'), $rows('grants')], 'none of them did anything');
$write(['accounts' => ['on' => true]] + $config);
usleep(50000);
same(303, $desk->get('/admin/?p=games')->status, 'without the second step there is no such page');
$write($on);
usleep(50000);

$phone = $enter($b1, 'android-phone', '1.3');
$enter($b1, 'android-tv', '1.4');
$gone2 = $enter($b2, 'tv-browser', '');
Db::update('customer_devices', $gone2['device'], ['revoked_at' => Db::now()]);
$gp = '/admin/?p=game&id=cricket';
$field = static function (string $name) use ($desk): string {
    return preg_match('/name="' . $name . '" value="([^"]*)"/', $desk->body, $m) ? $m[1] : '';
};
$desk->get($gp);
$all = ['do' => 'game-save', 'id' => 'cricket', 'stamp' => $field('stamp'), 'enabled' => '1', 'access' => 'free', 'status' => 'released', 'promoUntil' => '', 'devices' => Caller::KINDS, 'minVersion' => '', 'order' => '30',
    'name' => 'Six Ball Challenge', 'nameTa' => '', 'aboutEn' => 'Swing.', 'aboutTa' => 'வீசுங்கள்.'];
same(303, $desk->send($gp, $all)->status, 'new words are saved at once');
ok(str_contains($desk->head['location'], 'said=game'), 'and it says so', $desk->head['location']);
$stamp = static fn(): string => Games::stamp((static function () { Games::forget(); return Games::find('cricket'); })());
same(['Swing.', '[]'], array_values(Db::row("SELECT about_en, devices FROM games WHERE id = 'cricket'")), 'all devices stay all devices');
ok(str_contains($desk->send($gp, ['stamp' => $stamp()] + $all)->head['location'] ?? '', 'said=same'), 'the same again changes nothing');
$all['stamp'] = $stamp();
same(303, $desk->send($gp, ['access' => 'premium'] + $all)->status, 'marking it premium takes nothing away, so nobody is asked');
ok(str_contains($desk->get('/admin/?p=games')->body, 'marked premium, but subscriptions are off') && str_contains($desk->body, 'Subscriptions are off'), 'and the list says that it stays free');
$all = ['stamp' => $stamp(), 'access' => 'premium'] + $all;
$off = array_diff_key($all, ['enabled' => 1]);
$desk->send($gp, $off + ['look' => '1']);
ok($desk->status === 200 && str_contains($desk->body, '<b>2 customers</b> of 2') && str_contains($desk->body, 'It ends on: Android phone') && str_contains($desk->body, 'Nobody can play it.'), 'the effect of switching it off, before it is saved', strip_tags($desk->body));
same(1, (int) Db::value("SELECT enabled FROM games WHERE id = 'cricket'"), 'looking changes nothing');
$code = $field('code');
same(422, $desk->send($gp, $off)->status, 'saving needs the confirmation');
ok(str_contains($desk->body, 'name="sure"') && !preg_match('/name="enabled" value="1" checked/', $desk->body), 'and keeps what was typed');
same(422, $desk->send($gp, $off + ['sure' => '1'])->status, 'a tick without the preview is no confirmation');
same(422, $desk->send($gp, ['devices' => ['android-tv']] + $off + ['sure' => '1', 'code' => $code])->status, 'nor is a tick for another change');
same(422, $desk->send($gp, $off + ['code' => $code])->status, 'nor the preview without the tick');
same(1, (int) Db::value("SELECT enabled FROM games WHERE id = 'cricket'"), 'it is still on');
same(303, $desk->send($gp, $off + ['sure' => '1', 'code' => $code])->status, 'read, ticked, saved');
same('switched_off', $get('entitlements')->answer()['games']['cricket']['detail'], 'and off for everybody');
ok(str_contains((string) Db::value("SELECT words FROM audit WHERE what = 'changed a game' ORDER BY id DESC LIMIT 1"), 'enabled: yes to no'), 'the activity log says what changed');
same(422, $desk->send($gp, $all)->status, 'from an old page: somebody else was faster');
ok(!preg_match('/name="enabled" value="1" checked/', $desk->body), 'and the page shows what holds now');
$all['stamp'] = $stamp();
same(303, $desk->send($gp, $all)->status, 'switching it on again asks nothing');
$all['stamp'] = $stamp();
$see = static function (array $with) use ($desk, $gp, &$all): string {
    $desk->send($gp, $with + $all + ['look' => '1']);
    return preg_match('#<section class="[a-z]+ effect".*?</section>#s', $desk->body, $m) ? strip_tags($m[0]) : strip_tags($desk->body);
};
$x = $see(['devices' => ['android-tv', 'android-tv-box']]);
ok(str_contains($x, '1 customer of 2') && str_contains($x, 'Android phone, Android tablet') && !str_contains($x, 'Android TV box'), 'TVs only: who has a phone loses it there', $x);
$x = $see(['minVersion' => '1.4']);
ok(str_contains($x, '1 customer of 2') && str_contains($x, 'Apps older than 1.4'), 'a least version: who has an older app', $x);
Grants::give(['customer' => $b1], ['type' => 'game', 'resource' => 'cricket', 'kind' => 'early_access'], $boss);
ok(str_contains($x = $see(['early' => '1']), '1 customer of 2'), 'early access: those who have it lose nothing', $x);
ok(str_contains($see(['status' => 'beta']), 'Nobody loses the game'), 'beta is only a word');
foreach ([
    'no device' => ['devices' => []], 'a version that is none' => ['minVersion' => 'x'], 'a place that is none' => ['order' => '-1'], 'an access that is none' => ['access' => 'gold'], 'no name' => ['name' => ''],
    'a day that is not there' => ['promoUntil' => '2027-02-30'], 'a name that is too long' => ['name' => str_repeat('x', 61)], 'a state that is none' => ['status' => "x' OR 1=1"],
] as $what => $with) {
    same(422, $desk->send($gp, $with + $all)->status, "not saved with $what");
}
same(303, $desk->send($gp, ['name' => "Robert'); DROP TABLE games; --", 'aboutEn' => '<script>alert(1)</script>', 'promoUntil' => '2027-07-31'] + $all)->status, 'SQL and a script are only words');
ok($rows('games') === 8 && str_contains($desk->get($gp)->body, '&lt;script&gt;alert(1)') && !str_contains($desk->body, '<script>alert') && str_contains($desk->body, 'value="2027-07-31"'), 'and shown as such, with the last day as it was typed');
same('2027-07-31 18:30:00', Db::value("SELECT promo_until FROM games WHERE id = 'cricket'"), 'which ends at midnight in India');

part('The dashboard: plans, groups, settings');
ok(!preg_match('/plan-(active|new)/', $desk->get('/admin/?p=plans')->body) && str_contains($desk->body, 'Not offered'), 'paid plans are only named');
same(422, $desk->send('/admin/?p=plans', ['do' => 'plan-limits', 'players' => 'many'])->status, 'a limit is a number');
Plans::setLimits(['devices' => 4], $boss);
ok(!str_contains($desk->get('/admin/?p=plans')->body, 'name="devices"') && str_contains($desk->body, 'name="players"'), 'a limit that nothing counts is not offered');
same([303, 6], [$desk->send('/admin/?p=plans', ['do' => 'plan-limits', 'players' => '6'])->status, Plans::limit($ada, 'players')], 'a limit');
same(4, Plans::limit($ada, 'devices'), 'and what the server keeps of the other one stays');
Plans::setLimits(['players' => 0, 'devices' => 0], $boss);
same([303, 0], [$desk->send('/admin/?p=plans', ['do' => 'plan-missing'])->status, Plans::without()], 'the missing plans');
$cp = "/admin/?p=cohort&id=$hand";
same(422, $desk->send('/admin/?p=cohort', ['do' => 'cohort-save', 'id' => '0', 'name' => 'Typed', 'code' => 'No Good'])->status, 'a short name with a space');
ok(str_contains($desk->body, 'value="Typed"'), 'keeps what was typed');
same(303, $desk->send('/admin/?p=cohort', ['do' => 'cohort-save', 'id' => '0', 'name' => '<b>Club</b>', 'code' => 'club', 'badge' => 'Club'])->status, 'a new group');
ok(str_contains($desk->get('/admin/?p=cohorts')->body, '&lt;b&gt;Club') && !str_contains($desk->body, '<b>Club'), 'shown as words');
same(303, $desk->send($cp, ['do' => 'cohort-add', 'id' => $hand, 'who' => 'old2@example.test'])->status, 'a member by hand');
ok(str_contains($desk->get($cp)->body, 'old2@example.test') && str_contains($desk->body, 'By hand'), 'on the page');
same(422, $desk->send($cp, ['do' => 'cohort-grant', 'id' => $hand, 'what' => 'game:nothing', 'kind' => 'founding'])->status, 'a grant for a game that is not there');
same(303, $desk->send($cp, ['do' => 'cohort-grant', 'id' => $hand, 'what' => 'game:skybound', 'kind' => 'complimentary', 'starts' => '', 'until' => Settings::today(1), 'note' => 'Thanks'])->status, 'a grant');
$g = Db::row('SELECT * FROM grants ORDER BY id DESC LIMIT 1');
same([(string) $boss['id'], 'admin', 'Thanks', Settings::today(1)], [(string) $g['made_by'], $g['source'], $g['note'], Site\Desk\Games::lastDay($g['ends_at'] . ' UTC')], 'who gave it, and its last day');
same(404, $desk->send($cp, ['do' => 'cohort-grant-back', 'id' => $hand, 'grant' => $own])->status, 'not one of somebody else');
same(303, $desk->send($cp, ['do' => 'cohort-grant-back', 'id' => $hand, 'grant' => $g['id']])->status, 'taken back');
ok(str_contains($desk->get($cp)->body, 'Taken back'), 'and it stays as history');
same([303, 1], [$desk->send($cp, ['do' => 'cohort-remove', 'id' => $hand, 'customer' => Db::value('SELECT public_id FROM customers WHERE id = ?', [$b2])])->status, $rows('cohort_members', 'cohort_id = ?', [$hand])], 'a member out again');

$sp = '/admin/?p=app-settings';
$form = ['do' => 'app-settings-save', 'registration_enabled' => '1', 'guest_play_enabled' => '1', 'all_games_free' => '1', 'analytics_enabled' => '1', 'feedback_enabled' => '1', 'voice_navigation_enabled' => '1', 'gesture_navigation_enabled' => '1', 'minimum_app_version' => '', 'note' => 'From the page'];
$version = static function (): string {
    AppSettings::forget();
    return (string) AppSettings::version();
};
ok(str_contains($desk->get($sp)->body, 'id="f-subscription-enabled" name="subscription_enabled" value="1" disabled'), 'what is not built has no switch', $desk->body);
ok(str_contains($desk->send($sp, $form + ['version' => $version()])->head['location'] ?? '', 'said=same'), 'the page as it is changes nothing');
same(422, $desk->send($sp, $form + ['version' => $version(), 'subscription_enabled' => '1', 'sure' => '1'])->status, 'nor can it be forced');
same(422, $desk->send($sp, ['maintenance_mode' => '1', 'version' => $version()] + $form)->status, 'maintenance: asked first');
ok(str_contains($desk->body, 'Nobody can sign in until') && str_contains($desk->body, 'name="sure"') && preg_match('/name="maintenance_mode" value="1" checked/', $desk->body), 'with what it takes away, and the form as typed');
same(303, $desk->send($sp, ['maintenance_mode' => '1', 'version' => $version(), 'sure' => '1'] + $form)->status, 'then saved');
same([true, 'From the page', 'Olivia Owner'], [AppSettings::current() && ($h = AppSettings::history()[0])['values']['maintenance_mode'], $h['note'], $h['by']], 'with who and why');
ok(str_contains($desk->get($sp)->body, 'Maintenance: off to on'), 'the history in plain words');
same(303, $desk->send($sp, ['do' => 'app-settings-back', 'version' => (string) $least])->status, 'back by one press');
$version();
same($c1['settings'], AppSettings::current(), 'as at the start');

// Nothing of this part stays for the others.
Db::run('DELETE FROM customers');
Db::run('DELETE FROM cohorts');
Db::run('DELETE FROM grants');
Db::run("INSERT IGNORE INTO plan_games (plan_id, game_id) SELECT p.id, g.id FROM plans p CROSS JOIN games g WHERE p.code = 'free'");
Db::run("UPDATE games SET access = 'free', promo_until = NULL, name = IF(id = 'cricket', 'Six Ball Challenge', name), about_en = IF(id = 'cricket', 'Swing.', about_en)");
Entitlements::forget();
$write($config);
usleep(50000);
