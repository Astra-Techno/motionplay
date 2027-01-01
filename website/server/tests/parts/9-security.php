<?php
use Site\{Auth, Db, Retention};
use Site\V1\{Id, Usage};

/*
 * What a reviewer tried who had not written the accounts
 * (docs/account-growth-platform/SECURITY_REVIEW.md). Each check here failed once, or guards
 * something that nobody had tried.
 */
$on = ['accounts' => ['on' => true]] + $config;
$write($on);
usleep(100_000);
Db::run('DELETE FROM limits');

part('Security: a stranger cannot lock a customer out');
$limit = static fn(array $a): bool => $a['_'] === 429 && $a['error'] === 'rate_limited';
[$owner, $id, $mail] = $member();
$net = $new();
$asks = 0;
foreach (range(1, 8) as $_) {
    // One network, a new installation each time.
    $asks += (new Player($net))->ask('POST', 'auth/email/request', ['email' => $mail])['_'] === 200 ? 1 : 0;
}
same(4, $asks, 'one network gets four codes an hour for one address');
$fresh = $player();
$later(61);
same(200, $byMail($fresh, $mail)['_'], 'so its owner still gets one on a device that nobody knows yet');
Db::run('DELETE FROM limits');
$left = null;
for ($i = 0; $i < 5 && !$left; $i++) {
    $p = new Player($net);
    $ch = $p->ask('POST', 'auth/email/request', ['email' => $mail])['challenge'] ?? '';
    for ($k = 0; $k < 5; $k++) {
        $x = $p->ask('POST', 'auth/email/verify', ['challenge' => $ch, 'code' => $wrongCode($codeFor($mail))]);
        $left ??= $limit($x) ? 5 * $i + $k : null;
    }
}
same(15, $left, 'nor does it get more than fifteen guesses a day for one address');
$later(61);
$fresh = $player();
same(200, $byMail($fresh, $mail)['_'], 'which leaves the owner\'s own code working');
Db::run('DELETE FROM limits');

part('Security: the history cannot be washed away');
foreach (range(1, 4) as $_) {
    $fresh->ask('POST', 'auth/logout-all', ['keepThis' => true]);
}
same(1, $rows('customer_events', "customer_id = ? AND what = 'signed_out_all'", [$id]), 'signing out the others again and again is written down once');

part('Security: exchanges without end');
[$p] = $member();
$states = [];
foreach (range(1, 125) as $_) {
    $states[] = $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['_'];
}
same([120, 429], [count(array_keys($states, 200)), end($states)], 'a session can be exchanged so many times an hour');
same(200, $p->ask('GET', 'account')['_'], 'and is not over because of that');
Db::run('DELETE FROM limits');

part('Security: addresses that lead into the house');
foreach (['root@[127.0.0.1]', 'root@[IPv6:::1]'] as $odd) {
    same([422, 'invalid'], $player()->no('POST', 'auth/email/request', ['email' => $odd]), "no mail to $odd");
}

part('Security: figures need a yes, not the lack of a no');
[$p, $id] = $member();
$event = static fn(): array => ['id' => Id::make(), 'type' => 'app_opened', 'at' => gmdate('Y-m-d\TH:i:s\Z', time() - 60)];
same([403, 'no_consent'], $p->no('POST', 'analytics/batch', ['consent' => true, 'items' => [$event()]]), 'a customer who was never asked');
$p->ask('PATCH', 'account', ['analytics' => true]);
same(1, $p->ask('POST', 'analytics/batch', ['consent' => true, 'items' => [$event()]])['kept'] ?? null, 'and one who said yes');

part('Security: odd values');
$kid = $p->ask('POST', 'profiles', ['name' => 'Anu', 'avatar' => 'fox'])['player']['id'];
$x = $p->ask('POST', 'progress/sync', ['profile' => $kid, 'achievements' => [['game' => 'cricket', 'code' => 'six', 'at' => '0000-00-00T00:00:00Z']]]);
same([200, 'invalid'], [$x['_'], $x['refused'][0]['why'] ?? null], 'a time in the year 0 is refused by itself; as an error of the server it would have held up all progress for good');
[$other] = $member();
$x = $other->ask('PATCH', "profiles/$kid", ['name' => 'Mine', 'customer_id' => $id]);
same(404, $x['_'], 'somebody else\'s player is not there');
$x = $other->ask('POST', 'profiles', ['id' => $kid, 'name' => 'Same number', 'avatar' => 'owl', 'customer_id' => $id, 'public_id' => $kid, 'created_at' => '2000-01-01 00:00:00']);
same([201, 1, 1], [$x['_'], $rows('players', "customer_id = ? AND name = 'Anu'", [$id]), $rows('players', 'customer_id = ?', [$id])], 'its number in another account is another player');
same([404, 404], [$other->ask('DELETE', 'profiles/' . Id::make())['_'], $other->ask('GET', 'progress?profile=' . $p->ask('POST', 'profiles', ['name' => 'Two', 'avatar' => 'fox'])['player']['id'])['_']], 'nor can its progress be read');

part('Security: what the team sees');
/** Signed in to the dashboard. @return array{0:Person,1:int} */
$staff = static function (string $name, string $role, bool $second = false) use ($new): array {
    $id = Auth::add($name, strtolower($name) . '@staff.test', $role);
    Auth::setPassword($id, 'nine quiet rivers run');
    $p = $new();
    $p->send('/admin/', ['do' => 'sign-in', 'email' => strtolower($name) . '@staff.test', 'password' => 'nine quiet rivers run']);
    if ($second) {
        Db::run("UPDATE users SET step_secret = 'x', step_spare = '[]' WHERE id = ?", [$id]);
        Db::run('UPDATE sessions SET step_at = ? WHERE user_id = ?', [Db::now(), $id]);
    }
    return [$p, $id];
};
$token = static function (Person $p): string {
    preg_match('/name="t" value="([^"]+)"/', $p->body, $m);
    return $m[1] ?? '';
};
[, $id, $mail] = $member();
Db::insert('mails', ['kind' => 'goodbye', 'recipient' => 'left-us@example.test', 'subject' => 'x', 'words' => 'x', 'state' => 'sent', 'next_at' => Db::now(), 'created_at' => Db::now()]);
[$manager] = $staff('Mani', 'manager', true);
[$bare] = $staff('Bala', 'owner');
[$full] = $staff('Fathima', 'owner', true);
foreach (['a manager, who has no right to the customers' => $manager, 'an owner without the second step' => $bare] as $who => $p) {
    $page = $p->get('/admin/?p=mails');
    ok($page->status === 200 && !str_contains($page->body, $mail) && !str_contains($page->body, 'left-us@example.test'), "the list of mails shows no customer's address to $who");
}
ok(str_contains($full->get('/admin/?p=mails')->body, $mail) && str_contains($full->body, 'left-us@example.test'), 'an owner after the second step sees them');
[$thief, $tid] = $staff('Tara', 'owner', true);
Db::run('UPDATE sessions SET step_at = NULL WHERE user_id = ?', [$tid]);
$thief->get('/admin/?p=settings');
same([303, '?p=step&to=settings'], [$thief->status, $thief->head['location'] ?? ''], 'somebody with the password of an owner who has a second step cannot open the settings: they say where customers\' mails lead to');
$brandNow = Site\Settings::get('brand');
$thief->get('/admin/?p=account');
same(303, $thief->ask('POST', '/admin/?p=settings&tab=brand', ['do' => 'settings', 't' => $token($thief), 'domain' => 'evil.test', 'name' => 'Evil'])->status, 'nor change them');
Site\Settings::forget();
same($brandNow, Site\Settings::get('brand'), 'nothing is changed');
$last = Db::row('SELECT * FROM migrations ORDER BY name DESC LIMIT 1');
Db::run('DELETE FROM migrations WHERE name = ?', [$last['name']]);
ok(str_contains($thief->get('/admin/?p=step')->body, 'Code from the app'), 'the second step can be done while the tables wait for a step, or nobody could ever take it');
Db::insert('migrations', $last);
Db::run("DELETE FROM users WHERE email LIKE '%@staff.test'");

part('Security: switches for trying it out, and a new second step');
[$boss, $bid] = $staff('Uma', 'owner');
ok(!str_contains($boss->get('/admin/')->body, 'allow_http') && !str_contains($boss->body, 'two_step'), 'nothing to say on one\'s own computer');
$write(['accounts' => ['on' => true, 'two_step' => false]] + $config);
usleep(100_000);
$boss->ask('GET', '/admin/', null, ['Host' => 'www.site.test']);
ok(str_contains($boss->body, 'allow_http') && str_contains($boss->body, 'two_step'), 'left on at a real address, the first page of the dashboard says so');
$write($on);
usleep(100_000);
$boss->get('/admin/?p=step');
preg_match('#<code>([A-Z2-7 ]+)</code>#', $boss->body, $k);
preg_match('/name="sealed" value="([^"]+)"/', $boss->body, $s);
$code = Site\Desk\Step::totp($from32($k[1] ?? ''), intdiv(time(), 30));
same(200, $boss->ask('POST', '/admin/?p=step', ['do' => 'step-on', 't' => $token($boss), 'sealed' => $s[1] ?? '', 'code' => $code, 'old' => 'nine quiet rivers run'])->status, 'somebody sets up the second step');
same(1, $rows('mails', "recipient = 'uma@staff.test' AND subject LIKE '%second step%'"), 'and the person hears of it by mail, in case it was a thief with their password');
Db::run("DELETE FROM users WHERE email LIKE '%@staff.test'");

part('Security: nothing stays longer than promised');
$old = Db::now(-91 * 86400);
foreach (['sent', 'failed', 'waiting'] as $state) {
    Db::insert('mails', ['kind' => 'account', 'customer_id' => $id, 'recipient' => $mail, 'subject' => "old $state", 'words' => 'x', 'state' => $state, 'next_at' => Db::now(86400), 'created_at' => $old]);
}
Db::insert('mails', ['kind' => 'team', 'recipient' => 'team@example.test', 'subject' => 'old team', 'words' => 'x', 'state' => 'failed', 'next_at' => Db::now(), 'created_at' => $old]);
Retention::run();
same([0, 1], [$rows('mails', "subject IN ('old sent', 'old failed', 'old waiting')"), $rows('mails', "subject = 'old team'")], 'mails to customers go after 90 days, also those that never got out');
