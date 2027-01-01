<?php
use Site\{Auth, Config, Db, Settings};
use Site\V1\{Cohorts, CustomerBook, Customers, Entitlements, Grants, Id, Plans, Usage};

part('The dashboard: the list of customers');
Settings::forget();
Entitlements::forget();
Db::run('DELETE FROM limits');
foreach (['customers', 'customer_deletions'] as $table) {
    Db::run("DELETE FROM $table");
}
$two = ['accounts' => ['on' => true, 'two_step' => true]] + $config;
$one9 = ['accounts' => ['on' => true, 'two_step' => false]] + $config;
$write($one9);
usleep(100_000);
$list = '/admin/?p=customers';
ok(str_contains($owner->get($list)->body, 'Nobody has opened an account yet') && str_contains($owner->body, '0 accounts, 0 of them paused. None was ever deleted.'), 'an empty start says so', strip_tags($owner->body));

$day = static fn(int $ago): string => Settings::today(-$ago);
$noon = static fn(int $ago): string => (new DateTimeImmutable("{$day($ago)} 12:00", Settings::zone()))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
$way = static fn(int $c, string $how, string $subject, string $mail) => Db::insert('customer_identities', ['customer_id' => $c, 'provider' => $how, 'subject' => $subject, 'email' => $mail, 'created_at' => Db::now(), 'last_used_at' => Db::now()]);
$mailOf = static fn(int $c): string => (string) Db::value('SELECT email FROM customers WHERE id = ?', [$c]);
$pid = static fn(int $c): string => (string) Db::value('SELECT public_id FROM customers WHERE id = ?', [$c]);
$googleId = '109876543210987654321';
$evil = '<script>alert(1)</script>"\'><img src=x onerror=alert(1)>';
$c9 = [
    'asha' => customer('Asha', ['analytics' => 1, 'analytics_at' => $noon(3), 'created_at' => $noon(3)]),
    'bala' => customer('Bala', ['created_at' => $noon(10), 'analytics' => 0]),
    'chitra' => customer('Chitra', ['created_at' => $noon(40)]),
    // An address that the sign-in would take, and a name that anybody can choose.
    'evil' => customer('Evil', ['created_at' => $noon(0), 'name' => mb_substr($evil, 0, 60), 'email' => "o'neil&co@example.test", 'email_key' => "o'neil&co@example.test", 'campaign' => 'fair']),
];
$way($c9['asha'], 'google', $googleId, 'asha.second@example.test');
$way($c9['asha'], 'email', $mailOf($c9['asha']), $mailOf($c9['asha']));
$way($c9['bala'], 'email', $mailOf($c9['bala']), $mailOf($c9['bala']));
$way($c9['chitra'], 'google', '2', $mailOf($c9['chitra']));
$tv9 = new App($new(), $c9['asha']);
$phone9 = new App($new(), $c9['asha']);
Db::update('customer_devices', $tv9->device, ['kind' => 'android-tv', 'name' => 'Hall TV', 'os' => 'Android 12', 'app_version' => '1.4', 'last_seen_at' => Db::now(-120)]);
Db::update('customer_devices', $phone9->device, ['kind' => 'android-phone', 'name' => mb_substr($evil, 0, 60), 'app_version' => '1.3', 'last_seen_at' => Db::now(-7200)]);
$balaPhone = new App($new(), $c9['bala']);
Db::update('customer_devices', $balaPhone->device, ['kind' => 'android-phone', 'last_seen_at' => Db::now(-86400)]);
// A television whose session is over, and one that was taken off.
$old9 = new App($new(), $c9['chitra']);
Db::update('customer_devices', $old9->device, ['kind' => 'tv-browser', 'last_seen_at' => Db::now(-86400 * 20)]);
Db::run('UPDATE customer_sessions SET ended_at = ? WHERE customer_id = ?', [Db::now(), $c9['chitra']]);
$boss = Db::row("SELECT * FROM users WHERE email = 'owner@example.test'");
$group9 = Cohorts::save(0, ['name' => 'Early <b>birds</b>', 'code' => 'birds', 'badge' => 'Early <i>Bird</i>'], $boss);
Cohorts::add($group9, $mailOf($c9['asha']), $boss);
$school9 = Db::insert('plans', ['code' => 'school', 'name' => 'School', 'kind' => 'school', 'all_games' => 1, 'config' => '{"players":40}', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
Db::insert('customer_plans', ['customer_id' => $c9['chitra'], 'plan_id' => $school9, 'starts_at' => Db::now(-60), 'state' => 'active', 'source' => 'admin', 'created_at' => Db::now()]);
// Over since yesterday: Bala is back on the free one. Evil has none written down, which counts as free.
Db::insert('customer_plans', ['customer_id' => $c9['bala'], 'plan_id' => $school9, 'starts_at' => Db::now(-90000), 'ends_at' => Db::now(-5), 'state' => 'active', 'source' => 'admin', 'created_at' => Db::now()]);
Db::run('DELETE FROM customer_plans WHERE customer_id = ?', [$c9['evil']]);

/** Who is on the page, in its order. */
$who = static function (string $q) use ($owner, $list, $c9): array {
    $owner->get($list . $q);
    preg_match_all('/<td class="who"><a href="\?p=customer&amp;id=(\d+)"/', $owner->body, $m);
    return array_map(static fn(string $id): string => (string) array_search((int) $id, $c9, true), $m[1]);
};
same(['evil', 'asha', 'bala', 'chitra'], $who(''), 'the newest first');
ok(str_contains($owner->body, '4 accounts, 0 of them paused'), 'counted');
foreach ([
    'sort=old' => ['chitra', 'bala', 'asha', 'evil'], 'sort=seen' => ['asha', 'bala', 'chitra', 'evil'], 'sort=name' => ['evil', 'asha', 'bala', 'chitra'],
    'find=asha' => ['asha'], 'find=ASHA.second' => ['asha'], 'find=Bal' => ['bala'], 'find=' . $pid($c9['chitra']) => ['chitra'], 'find=' . substr($pid($c9['chitra']), 0, 13) => ['chitra'],
    "find=o'neil%26co" => ['evil'], 'find=%25' => [], 'find=_' => [], "find='+OR+1=1+--+" => [], 'find=nobody' => [], 'find=' . $googleId => [], 'find=' . rawurlencode('அருண்') => [],
    'from=' . $day(3) => ['evil', 'asha'], 'to=' . $day(3) => ['asha', 'bala', 'chitra'], "from={$day(10)}&to={$day(3)}" => ['asha', 'bala'], "from={$day(2)}&to={$day(1)}" => [],
    'status=active' => ['evil', 'asha', 'bala', 'chitra'], 'status=suspended' => [],
    'provider=google' => ['asha', 'chitra'], 'provider=email' => ['asha', 'bala'], 'plan=school' => ['chitra'], 'plan=free' => ['evil', 'asha', 'bala'], 'cohort=birds' => ['asha'],
    'tv=1' => ['asha'], 'provider=google&tv=1&cohort=birds&plan=free&status=active&find=asha' => ['asha'], 'provider=email&plan=school' => [],
] as $q9 => $want) {
    same($want, $who("&$q9"), "filter: $q9");
    ok($owner->status === 200 && ($want === [] ? str_contains($owner->body, 'Nobody fits') : true), 'and the page says what it is');
}
foreach (["status=x'%20OR%201=1", 'provider=apple', 'plan=gold', 'cohort=nobody', 'tv=2', 'from=2027-02-30', 'to=soon', "from={$day(1)}&to={$day(2)}", 'sort=size', 'plan=' . rawurlencode('பள்ளி')] as $q9) {
    same([], $who("&$q9"), "a filter that cannot be read shows nobody, not everybody: $q9");
    ok($owner->status === 200 && str_contains($owner->body, 'This filter cannot be used'), 'and says so', $owner->status);
}
same(200, $owner->get("$list&find[]=x&from[]=1&n[]=3&status[]=a")->status, 'lists for words do no harm');
ok(!str_contains($who('') ? $owner->body : '', '<script>alert') && !str_contains($owner->body, '<img src=x') && str_contains($owner->body, '&lt;script&gt;alert(1)') && str_contains($owner->body, 'o&apos;neil&amp;co@example.test'), 'a hostile name is only words');
ok(str_contains($owner->body, 'Early &lt;i&gt;Bird&lt;/i&gt;') && !str_contains($owner->body, '<i>Bird'), 'and a badge too');
ok(str_contains($owner->get($list . '&find=' . rawurlencode('"><script>alert(2)</script>'))->body, 'value="&quot;&gt;&lt;script&gt;alert(2)') && !str_contains($owner->body, '<script>alert(2)'), 'what was searched for as well');
ok(!str_contains($owner->get($list)->body, $googleId), 'no number of Google\'s in the list');

foreach (range(1, 30) as $i) {
    customer("Many$i", ['created_at' => $noon(100)]);
}
same([25, 9], [substr_count($owner->get($list)->body, '?p=customer&amp;id='), substr_count($owner->get("$list&n=2")->body, '?p=customer&amp;id=')], '34 on two pages');
ok(str_contains($owner->get($list)->body, '34 accounts') && str_contains($owner->body, 'Page 1 of 2') && str_contains($owner->get("$list&n=99")->body, 'Page 2 of 2'), 'the number and the pages fit, and there is no page after the last');
ok(str_contains($owner->get("$list&find=Many&n=2")->body, '<b>30</b> fit this search') && str_contains($owner->body, 'find=Many'), 'the search goes on over the pages');
Db::run("DELETE FROM customers WHERE name LIKE 'Many%'");

part('The dashboard: one customer');
$cp9 = static fn(string $w): string => "/admin/?p=customer&id={$c9[$w]}";
$kid = Db::insert('players', ['public_id' => Id::make(), 'customer_id' => $c9['asha'], 'name' => 'Kuttychild', 'avatar' => 'fox', 'age_group' => 'under8', 'access' => '{}', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
$dad = Db::insert('players', ['public_id' => Id::make(), 'customer_id' => $c9['asha'], 'name' => 'Papagrown', 'avatar' => 'owl', 'age_group' => 'adult', 'access' => '{}', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
$round = static fn(int $c, ?int $p, string $g, int $s, string $r = 'completed') => Db::insert('play_sessions', ['event_id' => Id::make(), 'customer_id' => $c, 'player_id' => $p, 'game_id' => $g, 'started_at' => Db::now(-600), 'ended_at' => Db::now(-500), 'seconds' => $s, 'result' => $r, 'received_at' => Db::now()]);
$round($c9['asha'], $dad, 'cricket', 60);
$round($c9['asha'], null, 'cricket', 30, 'left');
$round($c9['asha'], $dad, 'skybound', 100);
$round($c9['asha'], $kid, 'brain-jump', 77);
$round($c9['bala'], null, 'cricket', 60);
$round($c9['chitra'], null, 'cricket', 60);
$owner->get($cp9('asha'));
$text = static fn(Person $p): string => html_entity_decode((string) preg_replace('/\s+/', ' ', strip_tags(str_replace('<', ' <', $p->body))), ENT_QUOTES | ENT_HTML5);
same(200, $owner->status, 'the page');
foreach (['Hall TV', 'Android TV, Android 12', '1.4', $mailOf($c9['asha']), 'asha.second@example.test', $pid($c9['asha']), 'Early <b>birds</b>', 'Players in the account 2', 'Agreed to usage figures Yes', 'Code by e-mail', 'Google', 'All games are free to play.', 'This gives no commercial rights', 'app 1.4'] as $w) {
    ok(str_contains($text($owner), $w), "it says: $w", $text($owner));
}
ok(str_contains($text($owner), '3 rounds, 2 of them played to the end, 3 min 10 s in all'), 'rounds: only the ones of grown-ups and of nobody in particular', $text($owner));
ok(!preg_match('/Kuttychild|Papagrown|under8|under 8|fox/', $owner->body), 'never a player\'s name, age or character', $owner->body);
ok(!preg_match('/[0-9a-f]{64}/', $owner->body) && !str_contains($owner->body, $googleId) && !str_contains($owner->body, $tv9->access) && !str_contains($owner->body, $tv9->install), 'no codes, no tokens, no number of Google\'s, not the installation');
ok(!str_contains($owner->body, '<script>alert') && !str_contains($owner->body, '<b>birds') && str_contains($owner->body, '&lt;script&gt;alert(1)'), 'a hostile name of a device is only words');
$doc = new DOMDocument();
libxml_use_internal_errors(true);
$doc->loadHTML($owner->body);
$ids9 = array_map(static fn($n) => $n->nodeValue, iterator_to_array((new DOMXPath($doc))->query('//@id')));
same($ids9, array_unique($ids9), 'no id twice');
ok(str_contains($text($owner->get($cp9('bala'))), 'They said no to usage figures, so nothing is shown here') && !str_contains($text($owner), '1 round'), 'a no: no figures about them');
ok(str_contains($text($owner->get($cp9('chitra'))), 'They were not asked about usage figures yet') && !str_contains($text($owner), '1 round'), 'never asked is no yes');
ok(str_contains($text($owner), 'Plan School') && str_contains($text($owner), 'Players of a family At most 40'), 'another plan, with its limit');
$remote(['analytics_enabled' => false]);
ok(str_contains($text($owner->get($cp9('asha'))), 'switched off for every app') && !str_contains($text($owner), '3 rounds'), 'nor when the figures are off for everybody');
$remote(['analytics_enabled' => true]);
$owner->get($cp9('evil'));
ok($owner->status === 200 && !str_contains($owner->body, '<script>alert') && !str_contains($owner->body, '<img src=x') && str_contains($text($owner), 'Worked out for a new app on an Android TV') && str_contains($text($owner), 'none written down'), 'without any device or plan');
same([404, 404, 404], [$owner->get('/admin/?p=customer&id=999999')->status, $owner->get('/admin/?p=customer')->status, $owner->get("/admin/?p=customer&id='%20OR%201=1")->status], 'somebody who is not there');
ok(str_contains($owner->get("/admin/?p=cohort&id=$group9")->body, "?p=customer&amp;id={$c9['asha']}"), 'the page of a group leads here');

part('The dashboard: who may do something with a customer');
$deeds = array_keys(Site\Desk\Players::ACTIONS);
$state = static fn(): string => json_encode([Db::rows('SELECT * FROM customers ORDER BY id'), Db::rows('SELECT id, revoked_at FROM customer_devices ORDER BY id'), $rows('customer_sessions', 'ended_at IS NULL'), $rows('grants', 'revoked_at IS NULL'), $rows('audit', "what NOT IN ('refused', 'signed in', 'second step refused')")]);
$gift9 = Grants::give(['customer' => $c9['asha']], ['type' => 'all_games', 'kind' => 'complimentary', 'note' => 'Thanks', 'endsAt' => Id::time(Db::now(86400))], $boss);
$before = $state();
$full = ['id' => $c9['asha'], 'why' => 'a test', 'what' => 'all_games:', 'kind' => 'complimentary', 'until' => $day(-5), 'device' => Db::value('SELECT public_id FROM customer_devices WHERE id = ?', [$tv9->device]), 'grant' => $gift9, 'email' => $mailOf($c9['asha'])];
foreach ([[$manager, 'a manager'], [$agent, 'a team member']] as [$p, $name9]) {
    same([403, 403], [$p->get($list)->status, $p->get($cp9('asha'))->status], "$name9 may not see customers");
    ok(!str_contains($p->get('/admin/')->body, '?p=customers'), 'and has no line for it in the menu');
    $t9 = $token2($p);
    foreach ($deeds as $do) {
        same(403, $try($p, ['t' => $t9, 'do' => $do] + $full), "$name9 may not: $do");
    }
}
foreach ($deeds as $do) {
    same(403, $try($owner, ['do' => $do] + $full), "without the form's token: $do");
    same(403, $try($owner, ['do' => $do, 't' => $token2($manager)] + $full), "with somebody else's: $do");
}
same(403, $owner->ask('POST', $cp9('asha'), ['t' => $token2($owner), 'do' => 'customer-delete'] + $full, ['Origin' => 'https://evil.test'])->status, 'sent by another website');
same(200, $owner->get($cp9('asha') . '&do=customer-delete&why=x&email=' . $mailOf($c9['asha']) . '&t=' . $token2($owner))->status, 'a link that tries it only shows the page');
$t9 = $token2($owner);
$write($two);
usleep(100_000);
$owner->get($list);
same([303, '?p=step&to=customers'], [$owner->status, $owner->head['location'] ?? ''], 'without the second step: no list');
$owner->get($cp9('asha'));
same([303, "?p=step&to=customer&id={$c9['asha']}"], [$owner->status, $owner->head['location'] ?? ''], 'nor one customer, and the way back is kept');
foreach ($deeds as $do) {
    $owner->ask('POST', $cp9('asha'), ['t' => $t9, 'do' => $do] + $full);
    ok($owner->status === 303 && str_starts_with($owner->head['location'] ?? '', '?p=step') && $owner->body === '', "nor: $do", [$owner->status, $owner->head['location'] ?? '']);
}
$guest9 = $new();
ok(str_contains($guest9->get($cp9('asha'))->body, 'name="password"') && !str_contains($guest9->body, 'Hall TV'), 'not signed in: only the sign-in');
$asPlayer = $new();
$asPlayer->cookies = ['player-a' => $tv9->access, 'desk' => $tv9->access];
ok(!str_contains($asPlayer->get($list)->body, '?p=customer&amp;id='), 'a customer\'s own token opens nothing');
$write($one9);
usleep(100_000);
same($before, $state(), 'none of that changed anything');

part('The dashboard: what the team does for a customer');
foreach ($deeds as $do) {
    $owner->send($cp9('asha'), ['do' => $do, 'why' => '  '] + $full);
    same([422, true], [$owner->status, str_contains($owner->body, 'Write in a few words why')], "no reason: $do");
}
same(422, $owner->send($cp9('asha'), ['do' => 'customer-pause', 'why' => str_repeat('x', 201)] + $full)->status, 'a reason that is too long');
same(422, $owner->send($cp9('asha'), ['do' => 'customer-pause', 'why' => 'wrote from ravi@home.test'] + $full)->status, 'an address in a reason');
ok(substr_count($owner->body, 'value="wrote from ravi@home.test"') === 1, 'what was typed is still in that form, and in no other');
same($before, $state(), 'nothing of that changed anything');

same(200, $tv9->ask('GET', 'account')['status'], 'the television is signed in');
$owner->send($cp9('asha'), ['do' => 'customer-pause', 'why' => 'Somebody <b>shares</b> it'] + $full);
same([303, "?p=customer&id={$c9['asha']}&said=customer-paused"], [$owner->status, $owner->head['location'] ?? ''], 'paused');
same([401, 401], [$tv9->ask('GET', 'account')['status'], $phone9->ask('POST', 'progress/sync', ['profile' => Id::make(), 'items' => []])['status']], 'it counts at once on every device');
try {
    Customers::enter(['provider' => 'google', 'subject' => $googleId, 'email' => 'asha.second@example.test'], 'en');
    ok(false, 'and nobody signs in again');
} catch (Site\Refused $e) {
    same([403, 'suspended'], [$e->status, $e->getMessage()], 'and nobody signs in again');
}
$a9 = static fn(string $what): array => Db::row('SELECT who, about, words FROM audit WHERE what = ? ORDER BY id DESC LIMIT 1', [$what]) ?? [];
same(['who' => 'Olivia Owner (owner@example.test)', 'about' => 'customer ' . $pid($c9['asha']), 'words' => 'Somebody <b>shares</b> it'], $a9('paused a customer'), 'in the activity log: who, whom, why');
$owner->get($cp9('asha'));
ok(str_contains($owner->body, 'Paused: Somebody &lt;b&gt;shares&lt;/b&gt; it') && !str_contains($owner->body, '<b>shares') && str_contains($text($owner), 'This account is paused.'), 'the page says so, and that nothing can be played with it');
same(['asha'], $who('&status=suspended'), 'the filter finds it');
ok(str_contains($owner->body, '4 accounts, 1 of them paused'), 'and it is counted');
same(1, $rows('mails', "customer_id = ? AND subject LIKE '%paused%'", [$c9['asha']]), 'the customer is told');
ok(!str_contains((string) Db::value("SELECT CONCAT(words, html) FROM mails WHERE customer_id = ? AND subject LIKE '%paused%'", [$c9['asha']]), 'shares'), 'without the reason');
$owner->send($cp9('asha'), ['do' => 'customer-pause', 'why' => 'again'] + $full);
same(["?p=customer&id={$c9['asha']}&said=customer-same", 'Somebody <b>shares</b> it'], [$owner->head['location'] ?? '', Db::value('SELECT status_why FROM customers WHERE id = ?', [$c9['asha']])], 'twice changes nothing');
same(303, $owner->send($cp9('asha'), ['do' => 'customer-open', 'why' => 'Talked to them'] + $full)->status, 'open again');
same(['active', '', 'Talked to them'], [Db::value('SELECT status FROM customers WHERE id = ?', [$c9['asha']]), Db::value('SELECT status_why FROM customers WHERE id = ?', [$c9['asha']]), $a9('opened a customer\'s account again')['words']], 'with its reason in the log, and none at the account');

$tv9 = new App($new(), $c9['asha']);
$phone9 = new App($new(), $c9['asha']);
$dev = static fn(App $a): string => (string) Db::value('SELECT public_id FROM customer_devices WHERE id = ?', [$a->device]);
$balaPhone = new App($new(), $c9['bala']);
same(404, $owner->send($cp9('asha'), ['do' => 'customer-device', 'device' => $dev($balaPhone)] + $full)->status, 'a device of somebody else is not there');
same(200, $balaPhone->ask('GET', 'account')['status'], 'and stays signed in');
same(303, $owner->send($cp9('asha'), ['do' => 'customer-device', 'device' => $dev($phone9), 'why' => 'Lost phone'] + $full)->status, 'one device removed');
same([401, 200], [$phone9->ask('GET', 'account')['status'], $tv9->ask('GET', 'account')['status']], 'that one is out, the other not');
same(['other: Lost phone', 'A device was signed out and removed by our team'], [$a9('removed a customer\'s device')['words'], Db::value('SELECT words FROM customer_events WHERE customer_id = ? ORDER BY id DESC LIMIT 1', [$c9['asha']])], 'in the log without its name, and in the customer\'s own history');
same(404, $owner->send($cp9('asha'), ['do' => 'customer-device', 'device' => $dev($phone9)] + $full)->status, 'once');
same([303, 401], [$owner->send($cp9('asha'), ['do' => 'customer-sign-out', 'why' => 'Asked us'] + $full)->status, $tv9->ask('GET', 'account')['status']], 'signed out everywhere');
same('Asked us', $a9('signed a customer out everywhere')['words'], 'with the reason');

$give = static fn(array $with) => $owner->send($cp9('asha'), $with + ['do' => 'customer-give', 'why' => 'For the long wait', 'kind' => 'promotional', 'what' => 'game:brain-jump', 'until' => $day(-7)] + $full)->status;
foreach ([
    'no end' => ['until' => ''], 'an end that is over' => ['until' => $day(1)], 'an end that is none' => ['until' => '2027-02-31'], 'a game that is not there' => ['what' => "game:x' OR 1=1"],
    'a purchase' => ['kind' => 'purchase'], 'what only a group gets' => ['kind' => 'founding'], 'nothing' => ['what' => ''],
] as $what => $with) {
    same(422, $give($with), "not given with $what");
}
$av = (int) Db::value('SELECT access_version FROM customers WHERE id = ?', [$c9['asha']]);
same(303, $give([]), 'a promotion');
$g9 = Db::row('SELECT * FROM grants ORDER BY id DESC LIMIT 1');
same([(string) $c9['asha'], 'promotional', 'brain-jump', 'admin', 'For the long wait', $day(-7), $av + 1], [(string) $g9['customer_id'], $g9['kind'], $g9['resource_id'], $g9['source'], $g9['note'], Site\Desk\Games::lastDay($g9['ends_at'] . ' UTC'), (int) Db::value('SELECT access_version FROM customers WHERE id = ?', [$c9['asha']])], 'for this customer, with its last day; their devices will notice');
ok(str_contains($a9('gave access')['words'], 'For the long wait') && $a9('gave access')['about'] === 'customer ' . $pid($c9['asha']), 'the reason is in the log too', $a9('gave access'));
Db::run("UPDATE games SET early = 1 WHERE id = 'brain-jump'");
ok(str_contains($text($owner->get($cp9('asha'))), 'Brain Jump No This game is open to early testers only'), 'a promotion opens no early game: the page says no and why', $text($owner));
same(303, $give(['kind' => 'early_access']), 'early access');
ok(str_contains($text($owner->get($cp9('asha'))), 'Brain Jump Yes All games are free to play'), 'does, and the page shows it');
$early9 = (int) Db::value('SELECT MAX(id) FROM grants');
Db::run("UPDATE games SET early = 0 WHERE id = 'brain-jump'");
$ofGroup = Grants::give(['cohort' => $group9], ['type' => 'all_games', 'kind' => 'founding'], $boss);
ok(str_contains($text($owner->get($cp9('asha'))), 'by the group Early <b>birds</b>'), 'what a group has is shown with the group');
same([404, 404], [$owner->send($cp9('asha'), ['do' => 'customer-take-back', 'grant' => $ofGroup] + $full)->status, $owner->send($cp9('bala'), ['do' => 'customer-take-back', 'grant' => $early9, 'id' => $c9['bala']] + $full)->status], 'but not taken back here, nor one of somebody else');
same(303, $owner->send($cp9('asha'), ['do' => 'customer-take-back', 'grant' => $early9, 'why' => 'Test is over'] + $full)->status, 'taken back');
ok(Db::value('SELECT revoked_at FROM grants WHERE id = ?', [$early9]) !== null && str_contains($a9('took access back')['words'], 'Test is over') && str_contains($text($owner->get($cp9('asha'))), 'Taken back'), 'with the reason, and it stays as history');

part('The dashboard: export and deletion');
$owner->send($cp9('asha'), ['do' => 'customer-export', 'why' => 'They asked by e-mail'] + $full);
$out9 = $owner->answer();
same([200, 'application/json; charset=utf-8', 'attachment; filename="customer-' . substr($pid($c9['asha']), 0, 8) . '-' . $day(0) . '.json"'], [$owner->status, $owner->head['content-type'], $owner->head['content-disposition']], 'a file');
same([$mailOf($c9['asha']), 2, 4, ['email', 'google']], [$out9['account']['email'], count($out9['players']), count($out9['rounds']), (static function ($x) { sort($x); return $x; })(array_column($out9['waysToSignIn'], 'provider'))], 'with everything about them');
ok(!preg_match('/[0-9a-f]{64}/', $owner->body) && !str_contains($owner->body, $googleId) && !str_contains($owner->body, $mailOf($c9['bala'])), 'and no code, no number of Google\'s, nobody else');
same('They asked by e-mail', $a9('exported a customer\'s data')['words'], 'in the log');
ok(str_contains((string) Db::value("SELECT words FROM customer_events WHERE customer_id = ? AND what = 'exported'", [$c9['asha']]), 'by our team'), 'and the customer can see it');

$gone9 = [$pid($c9['asha']), $mailOf($c9['asha'])];
foreach (['', 'asha', $mailOf($c9['bala'])] as $typed9) {
    same(422, $owner->send($cp9('asha'), ['do' => 'customer-delete', 'email' => $typed9, 'why' => 'Asked us'] + $full)->status, "not deleted when this is typed: '$typed9'");
}
same([1, 0], [$rows('customers', 'id = ?', [$c9['asha']]), $rows('customer_deletions')], 'still there');
$owner->send($cp9('asha'), ['do' => 'customer-delete', 'email' => strtoupper($gone9[1]), 'why' => 'Asked us by e-mail'] + $full);
same([303, '?p=customers&said=customer-deleted'], [$owner->status, $owner->head['location'] ?? ''], 'the right address deletes it');
same([0, 0, 0, 0, 0, 1], [$rows('customers', 'id = ?', [$c9['asha']]), $rows('players', 'customer_id = ?', [$c9['asha']]), $rows('customer_devices', 'customer_id = ?', [$c9['asha']]), $rows('play_sessions', 'customer_id = ?', [$c9['asha']]), $rows('grants', 'customer_id = ?', [$c9['asha']]), $rows('customer_deletions', "public_id = ? AND by_whom = 'team'", [$gone9[0]])], 'with everything in it');
same(['who' => 'Olivia Owner (owner@example.test)', 'about' => "customer $gone9[0]", 'words' => 'Asked us by e-mail'], $a9('deleted a customer\'s account'), 'the log has who, when and why');
same([0, 1], [$rows('audit', 'CONCAT(about, words) LIKE ?', ["%$gone9[1]%"]), $rows('mails', "kind = 'goodbye' AND recipient = ?", [$gone9[1]])], 'and not their address; a last mail goes out');
ok(str_contains($owner->get($list)->body, '3 accounts, 0 of them paused. 1 more was deleted.'), 'the numbers fit');
same([404, 404], [$owner->get($cp9('asha'))->status, $owner->send($list, ['do' => 'customer-delete', 'email' => $gone9[1]] + $full)->status], 'gone for good');
