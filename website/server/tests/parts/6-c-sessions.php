<?php
use Site\{Db, Retention};
use Site\V1\Customers;

Db::run('DELETE FROM limits');
/** Somebody signed in, with their number in the database. @return array{0:Player,1:int,2:string} */
$member = static function (string $client = 'app') use ($player, $byMail, $somebody): array {
    $p = $player($client);
    $mail = $somebody('member');
    $byMail($p, $mail);
    return [$p, (int) Db::value('SELECT id FROM customers WHERE email = ?', [$mail]), $mail];
};
$with = static fn(string $access): array => ['Authorization' => "Bearer $access"];
/** What died a moment ago died longer ago than two windows need. */
$longAgo = static fn(int $customer) => Db::run('UPDATE customer_tokens t JOIN customer_sessions s ON s.id = t.session_id SET t.dead_at = t.dead_at - INTERVAL 60 SECOND WHERE s.customer_id = ?', [$customer]);

part('Staying signed in');
[$p, $id] = $member();
$t0 = $p->tokens;
$hashes = Db::row('SELECT t.* FROM customer_tokens t JOIN customer_sessions s ON s.id = t.session_id WHERE s.customer_id = ?', [$id]);
ok(!in_array($t0['access'], $hashes, true) && !in_array($t0['refresh'], $hashes, true), 'the database holds only one-way codes of the tokens');
$r = $p->ask('POST', 'auth/refresh', ['refresh' => $t0['refresh']]);
same([200, ['_', 'ok', 'tokens']], [$r['_'], array_keys($r)], 'a new pair');
$t1 = $p->tokens;
ok($t1['access'] !== $t0['access'] && $t1['refresh'] !== $t0['refresh'], 'both are new');
same(200, $p->ask('GET', 'account')['_'], 'the new one works');
same(200, $p->ask('GET', 'account', null, $with($t0['access']))['_'], 'what was on its way with the old one still arrives');
$longAgo($id);
same([401, 'sign_in'], $p->no('GET', 'account', null, $with($t0['access'])), 'a little later the old one is worth nothing');

[$p, $id] = $member();
$t0 = $p->tokens;
$p->ask('POST', 'auth/refresh', ['refresh' => $t0['refresh']]);
$lost = $p->tokens;
Db::run('UPDATE customer_tokens t JOIN customer_sessions s ON s.id = t.session_id SET t.used_at = t.used_at - INTERVAL 2 DAY WHERE s.customer_id = ?', [$id]);
$r = $p->ask('POST', 'auth/refresh', ['refresh' => $t0['refresh']]);
same(200, $r['_'], 'the answer got lost, two days ago: the old token still gives a new pair');
same(200, $p->ask('GET', 'account')['_'], 'which works');
same(0, $rows('customer_sessions', 'customer_id = ? AND ended_at IS NOT NULL', [$id]), 'and nobody is signed out');
$longAgo($id);
same([401, 'sign_in'], $p->no('GET', 'account', null, $with($lost['access'])), 'the pair that got lost is worth nothing');

part('A token that somebody copied');
[$p, $id, $mail] = $member();
$stolen = $p->tokens['refresh'];
$p->ask('POST', 'auth/refresh', ['refresh' => $stolen]);
$p->ask('GET', 'account');
$mine = $p->tokens;
$longAgo($id);
$thief = new Player($new());
$r = $thief->ask('POST', 'auth/refresh', ['refresh' => $stolen]);
same([401, 'signed_out', 'reused'], [$r['_'], $r['error'], $r['why']], 'whoever of the two comes second is refused');
same([401, 'sign_in'], $p->no('GET', 'account', null, $with($mine['access'])), 'and the session is over for both');
$r = $p->ask('POST', 'auth/refresh', ['refresh' => $mine['refresh']]);
same([401, 'reused'], [$r['_'], $r['why']], 'the other one hears why');
same([1, 1], [$rows('customer_events', "customer_id = ? AND what = 'token_reused'", [$id]), $rows('mails', "customer_id = ? AND subject LIKE 'We ended a sign-in%'", [$id])], 'it is written down once, and told by mail');
[$p, $id] = $member();
$stolen = $p->tokens['refresh'];
$thief = new Player($new());
$p->ask('POST', 'auth/refresh', ['refresh' => $stolen]);
$p->ask('GET', 'account');
$thief->ask('POST', 'auth/refresh', ['refresh' => $stolen]);
same(200, $thief->ask('GET', 'account')['_'], 'a thief within the few seconds for two windows does get in');
$longAgo($id);
same([401, 'sign_in'], $p->no('GET', 'account'), 'but then the customer\'s own pair is dead');
same('reused', $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['why'], 'and their next request shows it');
same([401, 'sign_in'], $thief->no('GET', 'account'), 'and ends it for the thief');

part('Many at the same moment');
[$p, $id] = $member();
$t0 = $p->tokens;
$windows = $same($p, 12);
foreach ($windows as $w) {
    $w->tokens = $t0;
}
$all = $together($windows, static fn(Player $x) => $x->handle('POST', 'auth/refresh', ['refresh' => $t0['refresh']]));
same(12, count(array_filter($all, static fn($x) => $x['_'] === 200)), 'twelve windows refresh at once: nobody is signed out', array_column($all, 'why'));
$all = $together($windows, static fn(Player $x) => $x->handle('GET', 'account'));
same([12, 1], [count(array_filter($all, static fn($x) => $x['_'] === 200)), $rows('customer_tokens t JOIN customer_sessions s ON s.id = t.session_id', 's.customer_id = ? AND t.dead_at IS NULL', [$id])], 'each goes on for the moment, and one pair stays');
$left = array_filter($windows, static fn(Player $x) => Db::value('SELECT 1 FROM customer_tokens WHERE refresh_hash = ? AND dead_at IS NULL', [hash('sha256', $x->tokens['refresh'])]));
$longAgo($id);
same([1, 200], [count($left), end($left)->ask('GET', 'account')['_']], 'which goes on working');

[$p, $id] = $member('web');
$second = new Player(new Person($p->who->address), 'web');
$second->install = $p->install;
$second->who->cookies = $p->who->cookies;
same(200, $p->ask('POST', 'auth/refresh')['_'], 'in a browser: by the cookie alone');
ok(!str_contains($p->who->body, 'tokens'), 'without showing a token');
$p->ask('GET', 'account');
same(200, $second->ask('POST', 'auth/refresh')['_'], 'a second window that asked a moment later stays signed in');
same(200, $second->ask('GET', 'account')['_'], 'and works');

part('The end of a session');
[$p, $id] = $member();
Db::run('UPDATE customer_tokens t JOIN customer_sessions s ON s.id = t.session_id SET t.access_ends_at = ? WHERE s.customer_id = ?', [Db::now(-1), $id]);
same([401, 'sign_in'], $p->no('GET', 'account'), 'an access token that is over');
same(200, $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['_'], 'is replaced');
Db::run('UPDATE customer_sessions SET last_end_at = ? WHERE customer_id = ?', [Db::now(3600), $id]);
$r = $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']]);
ok($r['tokens']['refreshEndsIn'] <= 3600 && $r['tokens']['refreshEndsIn'] > 3500, 'never longer than a year in all, however often it is used', $r);
Db::run('UPDATE customer_sessions SET last_end_at = ? WHERE customer_id = ?', [Db::now(300), $id]);
ok($p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['tokens']['accessEndsIn'] <= 300, 'nor does the access token outlive it');
Db::run('UPDATE customer_sessions SET ends_at = ? WHERE customer_id = ?', [Db::now(-1), $id]);
same([401, 'sign_in'], $p->no('GET', 'account'), 'a session that is over');
same('old', $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['why'], 'says that it was too long ago');
foreach (['', 'x', str_repeat('a', 43), "' OR 1=1 -- "] as $odd) {
    same('gone', $p->ask('POST', 'auth/refresh', ['refresh' => $odd])['why'] ?? '', 'no token of ours: ' . $odd);
}
[$p, $id] = $member();
$w = $player('web');
$w->who->cookies = ['player-a' => $p->tokens['access'], 'player-r' => $p->tokens['refresh']];
same([401, 'gone', 401], [($r = $w->ask('POST', 'auth/refresh'))['_'], $r['why'], $w->ask('GET', 'account')['_']], 'an app\'s tokens are no cookies');

part('Signing out');
[$p, $id, $mail] = $member();
same(200, $p->ask('POST', 'auth/logout', ['refresh' => $p->tokens['refresh']])['_'], 'signing out');
same([[401, 'sign_in'], 'out'], [$p->no('GET', 'account'), $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['why']], 'both tokens are worth nothing');
same(200, $p->ask('POST', 'auth/logout')['_'], 'twice does no harm');
[$p, $id] = $member('web');
$p->ask('POST', 'auth/logout');
same(['deleted', 'deleted', 401], [$p->who->cookies['player-a'], $p->who->cookies['player-r'], $p->ask('GET', 'account')['_']], 'in a browser the cookies go');
[$p, $id, $mail] = $member();
Db::run('UPDATE customer_tokens SET access_ends_at = ? WHERE access_hash = ?', [Db::now(-1), hash('sha256', $p->tokens['access'])]);
$p->ask('POST', 'auth/logout', ['refresh' => $p->tokens['refresh']]);
same('out', $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['why'], 'also when only the refresh token is still good');
$three = [$player(), $player(), $player('web')];
foreach ($three as $x) {
    $later(61);
    $byMail($x, $mail);
}
same(200, $three[0]->ask('POST', 'auth/logout-all', ['keepThis' => true])['_'], 'signing out everywhere else');
same([200, 401, 401], array_map(static fn($x) => $x->ask('GET', 'account')['_'], $three), 'leaves this one');
same('all', $three[1]->ask('POST', 'auth/refresh', ['refresh' => $three[1]->tokens['refresh']])['why'], 'the others hear why');
$three[0]->ask('POST', 'auth/logout-all');
same(401, $three[0]->ask('GET', 'account')['_'], 'or everywhere');

part('Paused by the team');
$team = Db::row("SELECT * FROM users WHERE role = 'owner' LIMIT 1");
[$p, $id, $mail] = $member();
Customers::suspend($id, 'Asked by <phone>', $team);
same([401, 'sign_in'], $p->no('GET', 'account'), 'signed out at once');
same('suspended', $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['why'], 'and hears why');
$later(61);
same([403, 'suspended'], [($x = $byMail($p, $mail))['_'], $x['error']], 'the right code does not help');
same([1, 1, 1], [$rows('audit', "what = 'paused a customer' AND about = ?", ['customer ' . Db::value('SELECT public_id FROM customers WHERE id = ?', [$id])]), $rows('customer_events', "customer_id = ? AND what = 'suspended'", [$id]), $rows('mails', "customer_id = ? AND subject LIKE '%is paused'", [$id])], 'written down for the team and for them');
Db::run("UPDATE customer_sessions SET ended_at = NULL WHERE customer_id = ?", [$id]);
same([403, 'suspended'], $p->no('GET', 'account'), 'also with a session that is still open');
same('suspended', $p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']])['why'], 'which is not made longer');
Customers::restore($id, $team);
$later(61);
same(200, $byMail($p, $mail)['_'], 'opened again');

part('Pages of other websites');
[$p, $id] = $member('web');
same([403, 'other_site'], $p->no('POST', 'auth/logout-all', [], ['Origin' => 'https://evil.test']), 'a stranger\'s page cannot sign anybody out');
same([403, 'other_site'], $p->no('POST', 'auth/logout-all', [], ['Sec-Fetch-Site' => 'cross-site']), 'nor one that hides where it is from');
same([403, 'other_site'], $p->no('POST', 'auth/logout-all', [], ['X-Client' => '']), 'nor a form, which cannot send our header');
same([415, 'json_only'], $p->no('POST', 'auth/logout-all', [], ['Content-Type' => 'text/plain']), 'nor words that are no JSON');
same([403, 'other_site'], $p->no('POST', 'auth/refresh', [], ['Origin' => 'null']), 'nor a page from nowhere');
same([403, 'other_site'], $p->no('DELETE', 'account', [], ['Origin' => 'https://evil.test']), 'nor delete the account');
same([403, 'other_site'], $player('web')->no('POST', 'auth/email/request', ['email' => $mail], ['Origin' => 'https://evil.test']), 'nor send codes around');
same(200, $p->ask('GET', 'account')['_'], 'nothing happened');
$p->who->ask('GET', '/api/v1/account', null, ['X-Client' => 'web', 'Origin' => 'https://evil.test']);
ok(!isset($p->who->head['access-control-allow-origin']), 'a stranger\'s page may not read the answer');
$app = $member()[0];
same([403, 'other_site'], $app->no('GET', 'account', null, ['Origin' => "http://127.0.0.1:$web"]), 'a page that pretends to be the app');
$good2 = $player('web');
$own = ['Origin' => 'https://play.site.test'];
$good2->ask('POST', 'auth/email/request', ['email' => $somebody()], $own + ['Sec-Fetch-Site' => 'same-site']);
same([200, 'https://play.site.test', 'true'], [$good2->who->status, $good2->who->head['access-control-allow-origin'] ?? '', $good2->who->head['access-control-allow-credentials'] ?? ''], 'a page of our own on another address may');
$pre = $new()->ask('OPTIONS', '/api/v1/account', null, $own);
ok($pre->status === 204 && str_contains($pre->head['access-control-allow-headers'], 'X-Install'), 'the browser is told beforehand');
same(403, $new()->ask('OPTIONS', '/api/v1/account', null, ['Origin' => 'https://play.site.test.evil.test'])->status, 'strangers are not');
ok(str_contains($pre->head['vary'] ?? '', 'Origin') && $p->who->head['cache-control'] === 'no-store', 'nothing of it is kept on the way');

part('What is left over from signing in');
[$p, $id] = $member();
$p->ask('POST', 'auth/refresh', ['refresh' => $p->tokens['refresh']]);
$p->ask('GET', 'account');
$count = static fn(): array => [$rows('customer_tokens t JOIN customer_sessions s ON s.id = t.session_id', 's.customer_id = ?', [$id]), $rows('customer_sessions', 'customer_id = ?', [$id]), $rows('customer_events', 'customer_id = ?', [$id])];
Retention::run();
same([2, 1, 2], $count(), 'what is still needed stays');
Db::run('UPDATE customer_tokens t JOIN customer_sessions s ON s.id = t.session_id SET t.dead_at = ? WHERE s.customer_id = ? AND t.dead_at IS NOT NULL', [Db::now(-31 * 86400), $id]);
Db::run('UPDATE customer_events SET created_at = ? WHERE customer_id = ? LIMIT 1', [Db::now(-740 * 86400), $id]);
$later(2 * 86400);
Db::insert('mails', ['kind' => 'goodbye', 'recipient' => 'gone@example.test', 'subject' => 'x', 'words' => 'x', 'state' => 'failed', 'next_at' => Db::now(), 'created_at' => Db::now(-8 * 86400)]);
$gone = Retention::run();
same([1, 1, 1], $count(), 'dead tokens after 30 days, history after two years');
same([0, 0], [$rows('customer_challenges'), $rows('mails', "recipient = 'gone@example.test'")], 'codes after a day, goodbyes after a week');
Db::run('UPDATE customer_sessions SET ended_at = ? WHERE customer_id = ?', [Db::now(-91 * 86400), $id]);
Retention::run();
same([0, 0, 1], $count(), 'sessions 90 days after their end');
