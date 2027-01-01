<?php
use Site\{Auth, Db, Settings};
use Site\Desk\Step;
use Site\V1\{AppSettings, Customers, Entitlements, Games, Id, Plans};

part('The team\'s endpoints: who gets in');
/** The dashboard's own browser asking the API. @return array<string,mixed> the answer, with its status as `_` */
$api = static function (Person $p, string $method, string $path, ?array $data = null, array $head = []): array {
    $real = $method === 'PATCH' ? ['X-HTTP-Method-Override' => 'PATCH'] : [];
    $p->ask($method === 'PATCH' ? 'POST' : $method, "/api/v1/admin/$path", $data === null ? null : json_encode((object) $data), $head + $real + ($data === null ? [] : ['Content-Type' => 'application/json']));
    return ['_' => $p->status] + (array) $p->answer();
};
$no9 = static function (array $a): array {
    return [$a['_'], $a['error'] ?? null];
};
$write($one9);
usleep(100_000);
$bala = $c9['bala'];
$bid = $pid($bala);
$sees = ['customers' => 'customers', "customers/$bid" => 'customers', 'games' => 'games', 'plans' => 'games', 'analytics' => 'figures', 'settings' => 'app-settings', 'audit-logs' => 'audit'];
$does = ["customers/$bid" => ['status' => 'suspended', 'why' => 'a test'], 'games/cricket' => ['enabled' => false, 'stamp' => 'x'], 'settings' => ['settings' => ['maintenance_mode' => true], 'version' => 1, 'sure' => true]];
$player9 = new App($new(), $bala);
$web9 = $new();
$web9->cookies = ['player-a' => $player9->access];
Db::run("UPDATE customer_sessions SET client = 'web' WHERE customer_id = ? AND device_id = ?", [$bala, $player9->device]);
same(200, $web9->ask('GET', '/api/v1/account', null, ['X-Client' => 'web'])->status, 'a customer in a browser, signed in');
$app9 = new App($new(), $bala);
$state2 = static fn(): string => json_encode([Db::rows('SELECT * FROM customers ORDER BY id'), Db::rows('SELECT * FROM games ORDER BY id'), $rows('app_config'), $rows('grants', 'revoked_at IS NULL'), $rows('audit', "what NOT IN ('refused', 'signed in')")]);
$before2 = $state2();
foreach ($sees as $path => $right) {
    same([[401, 'team_sign_in'], [401, 'team_sign_in'], [401, 'team_sign_in']], [$no9($api($new(), 'GET', $path)), $no9($api($web9, 'GET', $path, null, ['X-Client' => 'web'])), [($x = $app9->ask('GET', "admin/$path"))['status'], $x['error']]], "GET $path: not for strangers, not for a customer in a browser, nor in the app");
    same([403, 'role'], $no9($api($agent, 'GET', $path)), 'nor for a team member');
    same($right === 'figures' ? 200 : 403, $api($manager, 'GET', $path)['_'], 'and for a manager only the figures');
    same(200, $api($owner, 'GET', $path)['_'], 'an owner gets it');
    same([403, 'other_site'], $no9($api($owner, 'GET', $path, null, ['Origin' => 'https://evil.test'])), 'but not a stranger\'s page with the owner\'s cookie');
}
$t2 = $token2($owner);
foreach ($does as $path => $data) {
    same([403, 'form_token'], $no9($api($owner, 'PATCH', $path, $data)), "PATCH $path: without the form token");
    same([403, 'form_token'], $no9($api($owner, 'PATCH', $path, $data, ['X-Form-Token' => $token2($manager)])), 'with somebody else\'s');
    same([403, 'role'], $no9($api($manager, 'PATCH', $path, $data, ['X-Form-Token' => $token2($manager)])), 'a manager may not');
    same([401, 'team_sign_in'], $no9($api($web9, 'PATCH', $path, $data, ['X-Form-Token' => $t2, 'X-Client' => 'web'])), 'a customer with a stolen form token neither');
    same([403, 'other_site'], $no9($api($owner, 'PATCH', $path, $data, ['X-Form-Token' => $t2, 'Origin' => 'https://evil.test'])), 'nor another website');
    same(415, $owner->ask('POST', "/api/v1/admin/$path", 'status=suspended', ['X-Form-Token' => $t2, 'X-HTTP-Method-Override' => 'PATCH', 'Content-Type' => 'application/x-www-form-urlencoded'])->status, 'nor a plain form');
    same(405, $api($owner, 'POST', $path, $data, ['X-Form-Token' => $t2])['_'], 'and only as PATCH');
}
// The games' own address is ours and may ask for a player. The team's session is none of its business.
$write(['accounts' => ['on' => true, 'two_step' => false, 'origins' => ['https://play.site.test']]] + $config);
usleep(100_000);
$x = $api($owner, 'GET', 'customers', null, ['Origin' => 'https://play.site.test']);
same([403, 'other_site', false], [$x['_'], $x['error'], isset($owner->head['access-control-allow-origin'])], 'not even for our own other address');
$write($two);
usleep(100_000);
foreach (array_keys($sees) as $path) {
    same([403, 'second_step'], $no9($api($owner, 'GET', $path)), "GET $path: not without the second step");
}
foreach ($does as $path => $data) {
    same([403, 'second_step'], $no9($api($owner, 'PATCH', $path, $data, ['X-Form-Token' => $t2])), "PATCH $path: nor this");
}
$sealed = (new ReflectionMethod(Step::class, 'seal'))->invoke(null, 'aaaaaaaaaaaaaaaaaaaa', (int) $boss['id']);
Db::run('UPDATE users SET step_secret = ? WHERE id = ?', [$sealed, $boss['id']]);
Db::run('UPDATE sessions SET step_at = ? WHERE code = ?', [Db::now(), hash('sha256', $owner->cookies['desk'])]);
same([200, 200], [$api($owner, 'GET', 'customers')['_'], $owner->get('/admin/?p=customers')->status], 'after it both open');
Db::run('UPDATE users SET step_secret = NULL WHERE id = ?', [$boss['id']]);
same([403, 'second_step'], $no9($api($owner, 'GET', 'customers')), 'and close when it is taken away');
$write(['accounts' => ['on' => false]] + $config);
usleep(100_000);
same([503, 'accounts_off'], $no9($api($owner, 'GET', 'customers')), 'switched off: nothing is there');
$write($one9);
usleep(100_000);
same($before2, $state2(), 'none of that changed anything');

part('The team\'s endpoints: customers');
$names = static fn(array $a): array => array_map(static fn(array $c): string => (string) array_search(Site\V1\CustomerBook::number($c['id']), $c9, true), $a['items'] ?? []);
$x = $api($owner, 'GET', 'customers');
same([['evil', 'bala', 'chitra'], 1, 50, 3], [$names($x), $x['page'], $x['per'], $x['total']], 'the list');
same(['id', 'email', 'name', 'status', 'createdAt', 'lastLoginAt', 'lastSeenAt', 'providers', 'plan', 'badges', 'onTv'], array_keys($x['items'][0]), 'what each has');
ok(Id::when($x['items'][0]['createdAt']) !== null && $x['items'][0]['onTv'] === false, 'in the contract\'s types');
ok(!str_contains($owner->body, '<script>') && $x['items'][0]['name'] === mb_substr($evil, 0, 60), 'a hostile name as it is, in a form that no browser takes for markup');
$x = $api($owner, 'GET', 'customers?per=2&page=2');
same([['chitra'], 2, 2, 3], [$names($x), $x['page'], $x['per'], $x['total']], 'by pages');
same(100, $api($owner, 'GET', 'customers?per=5000')['per'], 'never more than a hundred');
foreach (['find=bal' => ['bala'], 'provider=google' => ['chitra'], 'plan=school' => ['chitra'], 'status=suspended' => [], "from={$day(10)}&to={$day(10)}" => ['bala'], 'cohort=birds' => [], 'sort=old' => ['chitra', 'bala', 'evil'], 'tv=1' => []] as $q9 => $want) {
    same($want, $names($api($owner, 'GET', "customers?$q9")), "filter: $q9");
}
foreach (['status' => 'gone', 'provider' => 'apple', 'plan' => 'gold', 'cohort' => 'x', 'tv' => 'yes', 'from' => '2027-13-01', 'sort' => 'x'] as $k => $v) {
    $x = $api($owner, 'GET', "customers?$k=$v");
    same([422, 'invalid', [$k => 'invalid']], [$x['_'], $x['error'], $x['fields'] ?? null], "a filter that cannot be read: $k");
}
$x = $api($owner, 'GET', "customers/$bid");
same(['customer', 'groups', 'providers', 'devices', 'plan', 'access', 'grants', 'badges', 'players', 'play', 'team', 'events'], array_values(array_diff(array_keys($x), ['_', 'ok'])), 'one customer');
same([$mailOf($bala), 'no', 'free', 'free_for_all'], [$x['customer']['email'], $x['play']['agreed'], $x['plan']['code'], $x['access']['games']['cricket']['detail']], 'with what is on the page');
ok(!preg_match('/[0-9a-f]{64}|hash|subject|"number"|10\.\d+\.\d+\.\d+/', $owner->body) && !str_contains($owner->body, $player9->access), 'no codes, no inner numbers, no network address', $owner->body);
ok(!preg_match('/"\w*[aA]t":"\d{4}-\d\d-\d\d \d/', $owner->body), 'every time as the contract writes it');
foreach (['customers/' . Id::make(), 'customers/x', "customers/{$c9['bala']}"] as $path) {
    same([404, 'not_found'], $no9($api($owner, 'GET', $path)), "nobody there: $path");
}
$head9 = ['X-Form-Token' => $t2];
$patch = static fn(array $data, string $who = ''): array => $api($owner, 'PATCH', 'customers/' . ($who === '' ? $bid : $who), $data, $head9);
foreach ([
    'nothing' => [[], null], 'only a reason' => [['why' => 'x'], null], 'two things at once' => [['why' => 'x', 'endSessions' => true, 'status' => 'suspended'], null],
    'no reason' => [['status' => 'suspended'], 'why'], 'a state that is none' => [['status' => 'deleted', 'why' => 'x'], 'status'], 'a field that is none' => [['email' => 'x@y.test', 'why' => 'x'], 'email'],
    'endSessions false' => [['endSessions' => false, 'why' => 'x'], 'endSessions'], 'a device that is no number' => [['removeDevice' => "' OR 1=1", 'why' => 'x'], 'removeDevice'],
    'a grant without an end' => [['give' => ['type' => 'all_games', 'kind' => 'complimentary'], 'why' => 'x'], 'endsAt'], 'a grant as text' => [['give' => 'all', 'why' => 'x'], 'give'], 'a grant number as text' => [['takeBack' => '1', 'why' => 'x'], 'takeBack'],
] as $what => [$data, $field9]) {
    $x = $patch($data);
    same([422, 'invalid', $field9 === null ? null : $field9], [$x['_'], $x['error'], isset($x['fields']) ? array_key_first($x['fields']) : null], "refused: $what");
}
same($before2, $state2(), 'nothing of that changed anything');
same([404, 'not_found'], $no9($patch(['status' => 'suspended', 'why' => 'x'], Id::make())), 'somebody who is not there');
same(200, $app9->ask('GET', 'account')['status'], 'their app is signed in');
$x = $patch(['status' => 'suspended', 'why' => 'Shared <i>password</i>']);
same([200, 'suspended', 'Shared <i>password</i>'], [$x['_'], $x['customer']['status'], $x['customer']['statusWhy']], 'paused, and the answer is the new state');
same([401, [$bid, 'paused a customer']], [$app9->ask('GET', 'account')['status'], [substr((string) Db::value('SELECT about FROM audit ORDER BY id DESC LIMIT 1'), 9), Db::value('SELECT what FROM audit ORDER BY id DESC LIMIT 1')]], 'at once, and in the log');
same('active', $patch(['status' => 'active', 'why' => 'Cleared'])['customer']['status'], 'open again');
$app9 = new App($new(), $bala);
$x = $patch(['removeDevice' => $dev($app9), 'why' => 'Lost']);
same([200, 401], [$x['_'], $app9->ask('GET', 'account')['status']], 'a device');
same([404, 'not_found'], $no9($patch(['removeDevice' => $dev($app9), 'why' => 'Lost'])), 'once');
$app9 = new App($new(), $bala);
same([200, 401], [$patch(['endSessions' => true, 'why' => 'Asked'])['_'], $app9->ask('GET', 'account')['status']], 'all sessions');
$x = $patch(['give' => ['type' => 'game', 'resource' => 'cricket', 'kind' => 'complimentary', 'endsAt' => Id::time(Db::now(86400))], 'why' => 'A present']);
same([200, 'now', 'A present', 'Olivia Owner'], [$x['_'], $x['grants'][0]['state'] ?? null, $x['grants'][0]['note'] ?? null, $x['grants'][0]['by'] ?? null], 'a present');
same('back', $patch(['takeBack' => $x['grants'][0]['id'], 'why' => 'By mistake'])['grants'][0]['state'] ?? null, 'taken back');
same([404, 'not_found'], $no9($patch(['takeBack' => $ofGroup, 'why' => 'x'])), 'not what a group has');
same(405, $owner->ask('POST', "/api/v1/admin/customers/$bid", '{}', $head9 + ['X-HTTP-Method-Override' => 'DELETE', 'Content-Type' => 'application/json'])->status, 'deleting is not here, only in the dashboard');

part('The team\'s endpoints: games, plans, settings');
Entitlements::forget();
$x = $api($owner, 'GET', 'games');
same([8, true], [count($x['items']), isset($x['items'][0]['stamp'], $x['items'][0]['nameTa'])], 'the games, as they can be changed');
$cricket = array_column($x['items'], null, 'id')['cricket'];
$game9 = static fn(array $data, string $id = 'cricket'): array => $api($owner, 'PATCH', "games/$id", $data, $head9);
same([[422, 'stamp'], [422, 'slug'], [422, 'access'], [404, null]], array_map(static fn(array $a): array => [$a['_'], isset($a['fields']) ? array_key_first($a['fields']) : null], [$game9(['order' => 5]), $game9(['slug' => 'x', 'stamp' => $cricket['stamp']]), $game9(['access' => 'gold', 'stamp' => $cricket['stamp']]), $game9(['order' => 5, 'stamp' => 'x'], 'no-such')]), 'what is wrong is named');
same([409, 'changed', 'cricket'], [($x = $game9(['order' => 5, 'stamp' => 'old']))['_'], $x['error'], $x['game']['id'] ?? null], 'from an old page: the new state comes along');
$x = $game9(['enabled' => false, 'stamp' => $cricket['stamp']]);
same([409, 'confirm', true, 1], [$x['_'], $x['error'], $x['effect']['loses'] ?? null, (int) Db::value("SELECT enabled FROM games WHERE id = 'cricket'")], 'switching it off: first what it does');
same([409, 'confirm'], $no9($game9(['status' => 'retired', 'stamp' => $cricket['stamp'], 'sure' => $x['effect']['code']])), 'a yes to one change is none to another');
$x = $game9(['enabled' => false, 'stamp' => $cricket['stamp'], 'sure' => $x['effect']['code']]);
same([200, true, false, 'changed a game'], [$x['_'], $x['changed'], $x['game']['enabled'], Db::value('SELECT what FROM audit ORDER BY id DESC LIMIT 1')], 'then it is off, and in the log');
$x = $game9(['enabled' => true, 'stamp' => $x['game']['stamp']]);
same([200, true], [$x['_'], $x['game']['enabled']], 'on again needs no yes');
same(false, $game9(['enabled' => true, 'stamp' => $x['game']['stamp']])['changed'], 'the same again is no change');

$x = $api($owner, 'GET', 'plans');
same([['free', 'school'], [2, 1], 1, 40], [array_column($x['items'], 'code'), array_column($x['items'], 'customers'), $x['withoutPlan'], $x['items'][1]['limits']['players']], 'the plans with their customers, each counted once');
same(3, array_sum(array_column($x['items'], 'customers')), 'together all of them');

AppSettings::forget();
$x = $api($owner, 'GET', 'settings');
same([AppSettings::version(), ['subscription_enabled', 'payment_enabled'], 10], [$x['version'], $x['locked'], count($x['settings'])], 'the settings');
$v9 = $x['version'];
$set9 = static fn(array $data): array => $api($owner, 'PATCH', 'settings', $data, $head9);
foreach ([
    'settings' => ['version' => $v9], 'version' => ['settings' => ['all_games_free' => true]], 'subscription_enabled' => ['version' => $v9, 'settings' => ['subscription_enabled' => true], 'sure' => true],
    'no_such' => ['version' => $v9, 'settings' => ['no_such' => true]], 'login_required' => ['version' => $v9, 'settings' => ['login_required' => true], 'sure' => true], 'more' => ['more' => 1, 'version' => $v9, 'settings' => ['all_games_free' => true]],
] as $field9 => $data) {
    $x = $set9($data);
    same([422, 'invalid', $field9], [$x['_'], $x['error'], array_key_first($x['fields'] ?? [])], "refused: $field9");
}
same([409, 'changed'], $no9($set9(['version' => $v9 - 1, 'settings' => ['all_games_free' => true]])), 'from an old page');
$x = $set9(['version' => $v9, 'settings' => ['maintenance_mode' => true]]);
same([409, 'confirm', 1], [$x['_'], $x['error'], count($x['taken'] ?? [])], 'maintenance: first what it takes away');
$x = $set9(['version' => $v9, 'settings' => ['maintenance_mode' => true], 'sure' => true, 'note' => 'From the API']);
same([200, $v9 + 1, true, 'From the API'], [$x['_'], $x['version'], $x['settings']['maintenance_mode'], $x['history'][0]['note']], 'then it holds');
same(true, $new()->get('/api/v1/config')->answer()['settings']['maintenance_mode'], 'for every app');
same($v9 + 2, $set9(['version' => $v9 + 1, 'settings' => ['maintenance_mode' => false]])['version'], 'and off again');

part('The team\'s endpoints: figures and the log');
$x = $api($manager, 'GET', 'analytics');
same([200, $day(6), $day(0), 3], [$x['_'], $x['figures']['from'], $x['figures']['to'], $x['figures']['registered']], 'a manager gets the last seven days');
$x = $api($owner, 'GET', "analytics?from={$day(40)}&to={$day(40)}");
same([1, 1], [count($x['figures']['registrations']), $x['figures']['registrations'][$day(40)] ?? null], 'days of their own');
foreach (["from={$day(1)}" => ['to' => 'required'], "from={$day(1)}&to={$day(2)}" => ['to' => 'invalid'], "from=x&to={$day(2)}" => ['from' => 'invalid'], "from={$day(1)}&to=2099-01-01" => ['to' => 'invalid'], 'from[]=1&to[]=2' => ['from' => 'invalid', 'to' => 'invalid']] as $q9 => $want) {
    $x = $api($owner, 'GET', "analytics?$q9");
    same([422, $want], [$x['_'], $x['fields'] ?? null], "refused: $q9");
}
$x = $api($owner, 'GET', 'audit-logs?per=5');
same([5, 5, $rows('audit')], [count($x['items']), $x['per'], $x['total']], 'the log by pages');
same(['id', 'at', 'who', 'what', 'about', 'words'], array_keys($x['items'][0]), 'without network addresses');
ok(!preg_match('/\b10\.\d+\.\d+\.\d+\b/', $owner->body) && Id::when($x['items'][0]['at']) !== null, 'nowhere in it');

// Nothing of these parts stays.
Db::run('DELETE FROM customers');
Db::run('DELETE FROM grants');
Db::run('DELETE FROM cohorts');
Db::run("DELETE FROM plans WHERE code = 'school'");
Db::run('DELETE FROM customer_deletions');
$write($config);
usleep(100_000);
