<?php
use Site\{Db, Limit, Log, Retention};
use Site\V1\{Entitlements, Games, Id};

/*
 * What the second audit missed when it opened the tests
 * (docs/account-growth-platform/IMPLEMENTATION_STATUS.md).
 */
Db::run('DELETE FROM limits');
Db::run('DELETE FROM mails');

part('Cookies over https');
$strict = ['allow_http' => false] + $on;
$write($strict);
usleep(100_000);
$w = $player('web');
$mail = $somebody('secure');
/** The same browser, as behind the hosting's https. */
$safe = static function (string $method, string $path, array $data = []) use ($w): array {
    $w->who->ask($method, "/api/v1/$path", $method === 'GET' ? null : json_encode((object) $data), ['X-Forwarded-Proto' => 'https', 'Content-Type' => 'application/json'] + $w->head());
    return ['_' => $w->who->status] + (array) $w->who->answer();
};
$ch = $safe('POST', 'auth/email/request', ['email' => $mail])['challenge'] ?? '';
$c = $w->who->handle('POST', '/api/v1/auth/email/verify', json_encode(['challenge' => $ch, 'code' => $codeFor($mail)]), ['X-Forwarded-Proto' => 'https', 'Content-Type' => 'application/json'] + $w->head());
$raw = (string) curl_exec($c);
$w->who->read($c, $raw);
preg_match_all('/^set-cookie: (.*?)\r$/mi', $raw, $m);
same([200, 2], [$w->who->status, count($m[1])], 'signing in over https sets two cookies');
foreach ($m[1] as $cookie) {
    ok((bool) preg_match('/^__Host-player-[ar]=[\w-]{43};/', $cookie) && preg_match('/; path=\//i', $cookie) && preg_match('/; secure/i', $cookie) && preg_match('/; HttpOnly/i', $cookie)
        && preg_match('/; SameSite=Lax/i', $cookie) && !preg_match('/; domain=/i', $cookie), 'each only over https, for this host, out of reach for scripts', $cookie);
}
same(200, $safe('GET', 'account')['_'], 'and they sign the browser in');
$w->who->cookies = ['player-a' => $w->who->cookies['__Host-player-a']];
same(401, $safe('GET', 'account')['_'], 'under the name for trying it out they count for nothing there');
$write($on);
usleep(100_000);

part('A ninth game');
Db::run("INSERT INTO games (id, name, slug, category, position, created_at, updated_at) VALUES ('ninth-game', 'Ninth', 'ninth-game', 'sport', 90, ?, ?)", [Db::now(), Db::now()]);
Games::forget();
Entitlements::forget();
$nine = $new()->get('/api/v1/games')->answer()['items'];
same([9, 'ninth-game'], [count($nine), end($nine)['id']], 'is one more row, and no change of the tables');
same('free_for_all', $new()->get('/api/v1/entitlements')->answer()['games']['ninth-game']['detail'] ?? null, 'free like the others');
[$fan] = $member();
$round9 = ['id' => Id::make(), 'game' => 'ninth-game', 'startedAt' => gmdate('Y-m-d\TH:i:s\Z', time() - 100), 'endedAt' => gmdate('Y-m-d\TH:i:s\Z', time() - 40), 'seconds' => 60, 'result' => 'completed'];
same(1, $fan->ask('POST', 'game-sessions', ['items' => [$round9]])['kept'] ?? null, 'its rounds are kept');
Db::run("DELETE FROM play_sessions WHERE game_id = 'ninth-game'");
Db::run("DELETE FROM games WHERE id = 'ninth-game'");
Games::forget();

part('The owners hear of errors');
[$lead, $leadId] = $staff('Nila', 'owner');
Db::run('DELETE FROM limits');
$told = static fn(): int => $rows('mails', "recipient = 'nila@staff.test' AND subject LIKE '%went wrong%'");
Retention::run();
same([0, false], [$told(), str_contains($lead->get('/admin/')->body, 'written down on the server today')], 'nothing wrong: no mail and no line');
$fan->no('POST', 'auth/google', ['idToken' => 'x.y.z']);
$out = ini_set('error_log', "$folder/quiet.log");
Log::error(new RuntimeException('a refusal of our own'));
same(0, Log::today(), 'what a stranger can bring about rings no bell');
// A table that is not there: the same as a server that was half updated.
Db::pdo()->exec('RENAME TABLE games TO games_away');
same(503, $new()->get('/api/v1/games')->status, 'the server fails');
Db::pdo()->exec('RENAME TABLE games_away TO games');
Log::error(new TypeError('about ' . $mail));
ini_set('error_log', (string) $out);
same(2, Log::today(), 'both are counted');
ok(str_contains($lead->get('/admin/')->body, '2 errors were written down on the server today'), 'the first page says so');
Retention::run();
Retention::run();
same(1, $told(), 'one mail a day, however often it is looked at');
ok(!str_contains((string) Db::value("SELECT CONCAT(subject, words) FROM mails WHERE recipient = 'nila@staff.test' AND subject LIKE '%went wrong%'"), $mail), 'without what the error said');

part('Where to look for security and versions');
$lead->get('/admin/');
foreach (['Security' => '?p=audit', 'App versions' => '?p=app-settings'] as $words => $link) {
    ok((bool) preg_match('#' . $words . '.*?' . preg_quote($link, '#') . '#s', $lead->body), "the first page leads on: $words");
}
Db::run("DELETE FROM users WHERE email LIKE '%@staff.test'");
Db::run('DELETE FROM limits');
