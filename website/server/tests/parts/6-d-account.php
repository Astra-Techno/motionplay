<?php
use Site\{Db, Mails, Settings};
use Site\V1\{Customers, Id, Letters, Sessions};

Db::run('DELETE FROM limits');
part('The account');
[$p, $id, $mail] = $member();
$a = $p->ask('GET', 'account');
same(['_', 'ok', 'customer', 'device'], array_keys($a), 'what the contract names');
same(['id', 'email', 'name', 'picture', 'lang', 'country', 'marketing', 'analytics', 'createdAt', 'lastLoginAt', 'status', 'providers', 'plan', 'badges'], array_keys($a['customer']), 'and nothing else about the customer');
ok((bool) preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/', $a['customer']['createdAt']), 'times in UTC');
$c = $p->ask('PATCH', 'account', ['name' => "  Kavi \u{202E}<b>\n", 'lang' => 'ta', 'country' => 'IN', 'marketing' => false, 'analytics' => true])['customer'];
same(['Kavi <b>', 'ta', 'IN', false, true], [$c['name'], $c['lang'], $c['country'], $c['marketing'], $c['analytics']], 'changed');
ok(Db::value('SELECT marketing_at FROM customers WHERE id = ?', [$id]) !== null, 'with the time of the decision');
foreach ([['name' => 5], ['name' => str_repeat('x', 61)], ['lang' => 'fr'], ['country' => 'India'], ['marketing' => 'yes'], ['analytics' => null], ['picture' => 'https://evil.test/x.png']] as $wrongOne) {
    $x = $p->ask('PATCH', 'account', $wrongOne);
    same([422, [array_key_first($wrongOne)]], [$x['_'], array_keys($x['fields'])], 'refused: ' . json_encode($wrongOne));
}
$accessVersion = Db::value('SELECT access_version FROM customers WHERE id = ?', [$id]);
$p->ask('PATCH', 'account', ['email' => 'owner@example.test', 'status' => 'x', 'id' => 1, 'access_version' => 99, 'plan' => 'all']);
same([$mail, 'active', $accessVersion], array_values(Db::row('SELECT email, status, access_version FROM customers WHERE id = ?', [$id])), 'what nobody may change is not even looked at');
same([401, 'sign_in'], $player()->no('PATCH', 'account', ['name' => 'x']), 'not without signing in');
same([405, 'method'], $p->no('POST', 'account'), 'nor in another way');

part('Devices');
$tv = $player();
$later(61);
$byMail($tv, $mail, ['device' => ['name' => 'Living room', 'os' => 'Android 12']]);
$l = $p->ask('GET', 'account/devices')['items'];
same([2, ['Living room', ''], [false, true], [true, true]], [count($l), array_column($l, 'name'), array_column($l, 'current'), array_column($l, 'signedIn')], 'the list');
same(['id', 'name', 'kind', 'os', 'version', 'firstSeenAt', 'lastSeenAt', 'current', 'signedIn'], array_keys($l[0]), 'as the contract says');
ok(!str_contains(json_encode($l), Db::value('SELECT install_hash FROM customer_devices LIMIT 1')), 'without our one-way codes');
same('Hall TV', $p->ask('PATCH', "account/devices/{$l[0]['id']}", ['name' => 'Hall TV'])['device']['name'], 'a name');
same([422, 'invalid'], $p->no('PATCH', "account/devices/{$l[0]['id']}", ['name' => ' ']), 'not an empty one');
[$other] = $member();
foreach ([['PATCH', ['name' => 'Mine now']], ['DELETE', []]] as [$how, $data]) {
    same([404, 'not_found'], $other->no($how, "account/devices/{$l[0]['id']}", $data), "somebody else's device is not there: $how");
}
same([404, 'not_found'], $p->no('DELETE', "account/devices/1'%20OR%20'1'='1"), 'SQL is no device');
same([1, 1], [$rows('customer_devices', "name = 'Hall TV'"), $rows('customer_sessions s JOIN customer_devices d ON d.id = s.device_id', "d.name = 'Hall TV' AND s.ended_at IS NULL")], 'it is as it was');
same(200, $p->ask('DELETE', "account/devices/{$l[0]['id']}")['_'], 'taken off');
same([[401, 'sign_in'], 'device'], [$tv->no('GET', 'account'), $tv->ask('POST', 'auth/refresh', ['refresh' => $tv->tokens['refresh']])['why']], 'it is signed out at once, and hears why');
same(1, count($p->ask('GET', 'account/devices')['items']), 'and not on the list');
same(404, $p->ask('DELETE', "account/devices/{$l[0]['id']}")['_'], 'only once');
$later(61);
$x = $byMail($tv, $mail);
same([200, 2], [$x['_'], count($p->ask('GET', 'account/devices')['items'])], 'it can sign in again with a new code');
same(3, $rows('mails', "customer_id = ? AND (subject LIKE 'New sign-in%' OR subject LIKE '%புதிய உள்நுழைவு' OR subject LIKE 'Welcome%')", [$id]), 'and the customer hears of it again');
$w = $player('web');
$later(61);
$byMail($w, $mail);
$mineId = $w->ask('GET', 'account')['device']['id'];
$w->ask('DELETE', "account/devices/$mineId");
same(['deleted', 401], [$w->who->cookies['player-a'], $w->ask('GET', 'account')['_']], 'taking off this very device signs out here');

part('History and export');
$h = $p->ask('GET', 'account/history')['items'];
same(['what', 'words', 'at'], array_keys($h[0]), 'the history');
same(['device_removed', 'signed_in', 'signed_in', 'device_removed', 'signed_in', 'signed_in', 'registered'], array_column($h, 'what'), 'the newest first');
ok(array_intersect(array_column($other->ask('GET', 'account/history')['items'], 'at'), []) === [] && count($other->ask('GET', 'account/history')['items']) === 2, 'everybody sees their own');
$player1 = Db::insert('players', ['public_id' => Id::make(), 'customer_id' => $id, 'name' => 'Anu', 'avatar' => 'fox', 'access' => '{"seated":true}', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
Db::insert('player_progress', ['player_id' => $player1, 'game_id' => 'cricket', 'version' => 1, 'data' => '{"best":5}', 'updated_at' => Db::now()]);
Db::insert('player_achievements', ['player_id' => $player1, 'game_id' => 'cricket', 'code' => 'six', 'unlocked_at' => Db::now()]);
Db::insert('play_sessions', ['event_id' => Id::make(), 'customer_id' => $id, 'player_id' => $player1, 'device_id' => Db::value('SELECT MAX(id) FROM customer_devices WHERE customer_id = ?', [$id]), 'game_id' => 'cricket', 'started_at' => Db::now(), 'ended_at' => Db::now(), 'seconds' => 60, 'result' => 'completed', 'received_at' => Db::now()]);
$e = $p->ask('GET', 'account/export')['export'];
same([$mail, 3, 'Anu', ['seated' => true], ['best' => 5], 'six', 60], [$e['account']['email'], count($e['devices']), $e['players'][0]['name'], $e['players'][0]['access'], $e['progress'][0]['data'], $e['achievements'][0]['code'], $e['rounds'][0]['seconds']], 'everything about them');
ok(!preg_match('/hash|protected|secret|[0-9a-f]{64}/', json_encode($e)), 'without codes of ours');
ok(!str_contains(json_encode($e), (string) Db::value('SELECT email FROM customers WHERE id <> ? LIMIT 1', [$id])), 'and nobody else');

if (class_exists(Site\V1\Usage::class)) {
    // That part has tests of its own; here only that saying no and deleting reach it.
    Db::insert('usage_events', ['event_id' => Id::make(), 'kind' => 'app_open', 'who_kind' => 'customer', 'who' => Site\V1\Usage::customer($id), 'day' => gmdate('Y-m-d'), 'occurred_at' => Db::now(), 'received_at' => Db::now()]);
    same(1, count($p->ask('GET', 'account/export')['export']['usage']), 'figures are given out too');
    $p->ask('PATCH', 'account', ['analytics' => false]);
    same([0, 1], [$rows('usage_events', 'who = ?', [Site\V1\Usage::customer($id)]), $rows('usage_events', "kind = 'app_open' AND who = ''")], 'after a no nothing points to them');
}

part('Deleting the account');
same([401, 'sign_in'], $player()->no('POST', 'account/delete/request'), 'not without signing in');
$d = $p->ask('POST', 'account/delete/request');
same([200, $mail], [$d['_'], $d['email']], 'a code to the account\'s own address');
ok(str_contains($wordsOf($lastMail($mail)), 'கணக்கை நீக்கவா?'), 'that says what it is for, in the customer\'s language');
$code = $codeFor($mail);
same([410, 'code_expired'], $p->no('POST', 'auth/email/verify', ['challenge' => $d['challenge'], 'code' => $code]), 'it is no code for signing in');
$s = $player();
$later(61);
$sign = $s->ask('POST', 'auth/email/request', ['email' => $mail]);
same([410, 'code_expired'], $s->no('POST', 'auth/email/verify', ['challenge' => $d['challenge'], 'code' => $code]), 'nor on another device');
same([410, 'code_expired'], $other->no('DELETE', 'account', ['challenge' => $d['challenge'], 'code' => $code]), 'nor does it delete somebody else');
same([422, 'code_wrong'], $p->no('DELETE', 'account', ['challenge' => $d['challenge'], 'code' => $wrongCode($code)]), 'a wrong one deletes nothing');
same([422, 'invalid'], $p->no('DELETE', 'account'), 'nor none at all');
$public = $a['customer']['id'];
$later(-61, $d['challenge']);
same([200, true], [($x = $p->ask('DELETE', 'account', ['challenge' => $d['challenge'], 'code' => $code]))['_'], $x['deleted'] ?? null], 'the right one does');
/** Every place in the whole database that still holds one of these words. @param list<string> $words @return list<string> */
$whereIs = static function (array $words): array {
    $out = [];
    foreach (Db::rows("SELECT table_name AS t, column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND data_type IN ('char', 'varchar', 'text', 'mediumtext', 'longtext')") as $at) {
        foreach ($words as $word) {
            if ((int) Db::value("SELECT COUNT(*) FROM `{$at['t']}` WHERE `{$at['c']}` LIKE ?", ["%$word%"]) > 0) {
                $out[] = "{$at['t']}.{$at['c']}";
            }
        }
    }
    sort($out); // each database lists its columns in an order of its own
    return array_values(array_unique($out));
};
same(['customer_deletions.public_id', 'mails.recipient'], array_values(array_filter($whereIs([$mail, $public, Customers::key($mail), Site\Config::sign('install', $p->install), Site\Config::sign('install', $tv->install)]))), 'in the whole database only the day of it and the goodbye are left');
same([0, 0, 0, 0], [$rows('players', 'id = ?', [$player1]), $rows('player_progress', 'player_id = ?', [$player1]), $rows('play_sessions', 'customer_id = ?', [$id]), $rows('mails', 'customer_id = ?', [$id])], 'players, progress, rounds and mails are gone');
same(['self', 'goodbye', null], [Db::value('SELECT by_whom FROM customer_deletions WHERE public_id = ?', [$public]), ...array_values(Db::row('SELECT kind, customer_id FROM mails WHERE recipient = ?', [$mail]))], 'who did it');
same([401, 401], [$p->ask('GET', 'account')['_'], $tv->ask('GET', 'account')['_']], 'every device is signed out');
same('gone', $tv->ask('POST', 'auth/refresh', ['refresh' => $tv->tokens['refresh']])['why'], 'for good');
same([410, 'code_expired'], $s->no('POST', 'auth/email/verify', ['challenge' => $sign['challenge'] ?? '', 'code' => $codeFor($mail) ?: '000000']), 'a code that was on its way is worth nothing');
for ($i = 0; $i < 40 && !str_contains($wordsOf($lastMail($mail)), 'நீக்கப்பட்டன'); $i++) {
    usleep(50_000);
}
ok(str_contains($wordsOf($lastMail($mail)), 'நீக்கப்பட்டன'), 'a last mail says so');
$later(61);
$x = $byMail($player(), $mail);
same([true, false], [$x['isNew'], $x['customer']['id'] === $public], 'the same address can open a new account, which is another one');
$id = (int) Db::value('SELECT id FROM customers WHERE email = ?', [$mail]);
Customers::delete($id, 'team');
same(1, $rows('customer_deletions', "by_whom = 'team'"), 'the team can delete too');

part('Mails to customers');
$brand = Settings::get('brand');
foreach (['en', 'ta'] as $lang) {
    foreach (['code', 'delete', 'welcome', 'newDevice', 'reused', 'linked_google', 'linked_email', 'suspended', 'restored', 'goodbye'] as $what) {
        $l = Letters::make($what, $lang, ['{minutes}' => '5'], in_array($what, ['code', 'delete'], true) ? '482915' : '');
        $name = "$what ($lang)";
        ok(!preg_match('/\{\w+\}/', implode($l)) || !preg_match('/\{(brand|minutes|device|time)\}/', implode($l)), "$name: nothing is left open");
        ok(str_contains($l['subject'], 'Testbrand') && str_contains($l['html'], 'Testbrand'), "$name: has the brand's name");
        ok(!preg_match('/<(img|script|link|iframe|form)|url\(|@import/i', $l['html']), "$name: no pictures, no trackers");
        preg_match_all('/(?:href|src)="([^"]+)"/', $l['html'], $m);
        ok(array_filter($m[1], static fn($u) => !str_starts_with($u, 'https://site.test/')) === [], "$name: links to our own address only", $m[1]);
        $dom = new DOMDocument();
        libxml_use_internal_errors(true);
        $dom->loadHTML($l['html']);
        ok(array_filter(libxml_get_errors(), static fn($e) => !str_contains($e->message, 'invalid') || str_contains($e->message, 'mismatch')) === [], "$name: whole HTML", array_map(static fn($e) => $e->message, libxml_get_errors()));
        libxml_clear_errors();
        ok(strlen($l['html']) < 100_000, "$name: short enough for Gmail");
    }
}
Settings::save('brand', ['domain' => '', 'name' => 'A & <B>', 'colours' => ['accent' => '#ffcc00', 'accent2' => '']] + $brand);
$l = Letters::make('welcome', 'en');
ok(!str_contains($l['html'], 'href=') && !str_contains($l['words'], 'http'), 'without an address of the site there is no link');
ok(str_contains($l['html'], 'A &amp; &lt;B&gt;') && str_contains($l['html'], '#ffcc00'), 'name and colour from the settings, made harmless');
Settings::save('brand', ['colours' => ['accent' => '#ffcc00', 'accent2' => '']] + $brand);
ok(str_contains(Letters::make('welcome', 'en')['html'], 'color:#111827;text-decoration:none'), 'dark words on a light button');
if ($to = getenv('WRITE_LETTERS')) {
    // For docs/account-growth-platform/letters: made-up data only.
    Settings::save('brand', ['name' => 'MoveNWow', 'domain' => 'movenwow.com', 'colours' => ['accent' => '#2563EB', 'accent2' => '#38BDF8']] + $brand);
    foreach (['en' => "Android TV (Android 12)\n1 Jan 2027, 19:30 (GMT+05:30)", 'ta' => "ஆண்ட்ராய்டு டிவி (Android 12)\n01.01.2027, 19:30 (GMT+05:30)"] as $lang => $device) {
        foreach (['code' => '482915', 'delete' => '482915', 'welcome' => '', 'newDevice' => $device, 'reused' => '', 'linked_google' => '', 'linked_email' => '', 'suspended' => '', 'restored' => '', 'goodbye' => ''] as $what => $big) {
            file_put_contents("$to/$what.$lang.html", Letters::make($what, $lang, ['{minutes}' => '5'], $big)['html'] . "\n");
        }
    }
}
Settings::save('brand', $brand);
$m1 = Db::insert('mails', ['kind' => 'team', 'recipient' => 'team@example.test', 'subject' => 'x', 'words' => 'plain only', 'state' => 'waiting', 'next_at' => Db::now(-5), 'created_at' => Db::now()]);
Mails::sendDue(50);
ok(!str_contains($lastMail('team@example.test')['data'], 'multipart') && str_contains(base64_decode(explode("\r\n\r\n", $lastMail('team@example.test')['data'], 2)[1]), 'plain only'), 'mails about enquiries stay plain');

part('Deleting without the app');
$gone = 'gone' . random_int(1, 1 << 30) . '@example.test';
$x = $byMail($player(), $gone);
$away = $player('web');
$d = $away->ask('POST', 'account/delete/request', ['email' => strtoupper($gone), 'lang' => 'en']);
$n1 = $away->ask('POST', 'account/delete/request', ['email' => 'nobody-' . $gone, 'lang' => 'en']);
same([200, array_keys($d)], [$n1['_'], array_keys($n1)], 'the answer does not tell which address has an account');
same([404, 'not_found'], $away->no('DELETE', 'account', ['challenge' => $n1['challenge'], 'code' => $codeFor('nobody-' . $gone)]), 'only who reads the mailbox learns that there is none');
same([422, 'invalid'], $player('web')->no('POST', 'account/delete/request', ['email' => 'no address']), 'no address');
same([422, 'code_wrong'], $away->no('DELETE', 'account', ['challenge' => $d['challenge'], 'code' => $wrongCode($codeFor(strtoupper($gone)))]), 'a wrong code deletes nothing');
same([410, 'code_expired'], $player('web')->no('DELETE', 'account', ['challenge' => $d['challenge'], 'code' => $codeFor(strtoupper($gone))]), 'nor does the right one on another device');
same([200, 0], [$away->ask('DELETE', 'account', ['challenge' => $d['challenge'], 'code' => $codeFor(strtoupper($gone))])['_'], $rows('customers', 'email = ?', [$gone])], 'the right one deletes the account');
