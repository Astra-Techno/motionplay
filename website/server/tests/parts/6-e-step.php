<?php
use Site\{Auth, Db};
use Site\Desk\Step;

Db::run('DELETE FROM limits');
part('The team\'s second step');
foreach ([59 => '287082', 1111111109 => '081804', 1234567890 => '005924', 2000000000 => '279037'] as $at => $want) {
    same($want, Step::totp('12345678901234567890', intdiv($at, 30)), "the example of RFC 6238 at $at");
}
same('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', Step::base32('12345678901234567890'), 'the key as letters');
same('MZXW6YQ', Step::base32('foob'), 'also of another length (RFC 4648)');

$person = static function (string $name, string $role) use ($new): array {
    $id = Auth::add($name, strtolower($name) . '@desk.test', $role);
    Auth::setPassword($id, 'nine quiet rivers run');
    $p = $new();
    $p->send('/admin/', ['do' => 'sign-in', 'email' => strtolower($name) . '@desk.test', 'password' => 'nine quiet rivers run']);
    return [$p, $id];
};
$from32 = static function (string $letters): string {
    $bits = '';
    foreach (str_split(str_replace(' ', '', $letters)) as $l) {
        $bits .= str_pad(decbin((int) strpos('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', $l)), 5, '0', STR_PAD_LEFT);
    }
    return implode('', array_map(static fn($b) => chr((int) bindec($b)), array_filter(str_split($bits, 8), static fn($b) => strlen($b) === 8)));
};
/** The code that the phone shows, so many half minutes from now. */
$phone = static fn(string $key, int $shift = 0): string => Step::totp($key, intdiv(time(), 30) + $shift);
$again = static fn(int $id) => Db::run('UPDATE users SET step_last = 0 WHERE id = ?', [$id]);
$stepped = static fn(int $id): int => $rows('sessions', 'user_id = ? AND step_at IS NOT NULL', [$id]);

[$o, $oid] = $person('Zara', 'owner');
ok(str_contains($o->get('/admin/?p=account')->body, 'Not set up'), 'the account page says that it is not set up');
$o->get('/admin/?p=step');
preg_match('#<code>([A-Z2-7 ]+)</code>#', $o->body, $m);
$key = $from32($m[1] ?? '');
same([200, 20], [$o->status, strlen($key)], 'a key of 160 bits to type in');
preg_match('/href="(otpauth:[^"]+)"/', $o->body, $l);
parse_str((string) parse_url(html_entity_decode($l[1] ?? ''), PHP_URL_QUERY), $q);
same([str_replace(' ', '', $m[1]), 'Testbrand'], [$q['secret'] ?? '', $q['issuer'] ?? ''], 'and the same as a link for the phone');
preg_match('/name="sealed" value="([^"]+)"/', $o->body, $s);
ok(!str_contains($s[1], str_replace(' ', '', $m[1])) && !str_contains((string) base64_decode($s[1]), $key), 'in the form it is locked');
$t = static function (Person $p): string {
    preg_match('/name="t" value="([^"]+)"/', $p->body, $m);
    return $m[1] ?? '';
};
$set = static fn(Person $p, string $sealed, string $code, string $pass = 'nine quiet rivers run') => $p->ask('POST', '/admin/?p=step', ['do' => 'step-on', 't' => $t($p), 'sealed' => $sealed, 'code' => $code, 'old' => $pass]);
same(422, $set($o, $s[1], $phone($key), 'wrong')->status, 'setting it up needs the password');
same(422, $set($o, $s[1], $wrongCode($phone($key)))->status, 'and a right code');
ok(str_contains($o->body, $m[1]), 'the key on the page stays the same after a wrong one');
preg_match('/name="sealed" value="([^"]+)"/', $o->body, $s);
[$x, $xid] = $person('Yusuf', 'owner');
$x->get('/admin/?p=step');
same(422, $set($x, $s[1], $phone($key))->status, 'somebody else\'s form is no use');
same(0, $rows('users', 'step_secret IS NOT NULL'), 'nothing is on yet');
$o->get('/admin/?p=step');
same(200, $set($o, $s[1], substr($phone($key), 0, 3) . ' ' . substr($phone($key), 3))->status, 'on');
preg_match('#<code>([^<]*(?:<br>[^<]*)*)</code>#', $o->body, $m);
$spare = preg_split('/\s*<br>\s*/', trim($m[1] ?? ''));
same([8, 8], [count($spare), count(array_unique($spare))], 'eight spare codes', $spare);
$row = Db::row('SELECT * FROM users WHERE id = ?', [$oid]);
ok(!str_contains($row['step_spare'], $spare[0]) && !str_contains((string) base64_decode($row['step_secret']), $key), 'neither they nor the key can be read in the database');
ok(!str_contains($o->get('/admin/?p=step')->body, $spare[0]) && str_contains($o->body, 'Spare codes left: <b>8</b>'), 'they are shown once');
same(1, $stepped($oid), 'done for this session');
same(200, $o->get('/admin/?p=people')->status, 'pages open');

$in = static function (string $mail) use ($new): Person {
    $p = $new();
    $p->send('/admin/', ['do' => 'sign-in', 'email' => $mail, 'password' => 'nine quiet rivers run']);
    return $p;
};
$o2 = $in('zara@desk.test');
$o2->get('/admin/?p=people');
same([303, '?p=step&to=people'], [$o2->status, $o2->head['location'] ?? ''], 'the next session has to do it again, also before it makes new owners');
$o2->get('/admin/?p=account');
same(303, $o2->ask('POST', '/admin/?p=people', ['do' => 'person-add', 't' => $t($o2), 'name' => 'Eve', 'email' => 'eve@evil.test', 'role' => 'owner'])->status, 'a stolen password alone');
same(0, $rows('users', "email = 'eve@evil.test'"), 'makes no new owner');
$do = static fn(Person $p, string $code, string $to = 'people') => $p->send("/admin/?p=step&to=$to", ['do' => 'step', 'code' => $code]);
$used = $phone($key);
Db::run('UPDATE users SET step_last = ? WHERE id = ?', [intdiv(time(), 30) + 1, $oid]);
same(422, $do($o2, $phone($key))->status, 'a code that was used already');
$again($oid);
same(422, $do($o2, $wrongCode($phone($key)))->status, 'a wrong one');
same(422, $do($o2, $phone($key, -3))->status, 'one from a minute and a half ago');
same([303, '?p=people'], [$do($o2, $phone($key))->status, $o2->head['location'] ?? ''], 'the right one leads on');
same(200, $o2->get('/admin/?p=people')->status, 'for the whole session');
same(3, $rows('audit', "what = 'second step refused' AND user_id = ?", [$oid]), 'wrong ones are written down');
foreach (['//evil.test', 'https://evil.test', 'a%0d%0ab'] as $to) {
    $p = $in('zara@desk.test');
    $again($oid);
    $do($p, $phone($key), $to);
    same('?p=account', $p->head['location'] ?? '', "never on to another website: $to");
}
Db::run('DELETE FROM limits');
$again($oid);
$two = $in('zara@desk.test');
$two->get('/admin/?p=step');
$code = $phone($key);
$list = atOnce(array_map(static function () use ($two): Person { $p = new Person($two->address); $p->cookies = $two->cookies; return $p; }, range(1, 5)), static fn(Person $p) => $p->handle('POST', '/admin/?p=step', ['do' => 'step', 't' => $t($two), 'code' => $code]));
same(1, count(array_filter($list, static fn($p) => $p->status === 303)), 'the same code five times at once counts once');
$o3 = $in('zara@desk.test');
same(303, $do($o3, strtoupper($spare[0]))->status, 'a spare code');
$o4 = $in('zara@desk.test');
same(422, $do($o4, $spare[0])->status, 'works once');
ok(str_contains($o3->get('/admin/?p=step')->body, 'Spare codes left: <b>7</b>'), 'seven are left');
Db::run('DELETE FROM limits');
$tries = array_map(static fn() => $do($o4, '000000')->status, range(1, 7));
$again($oid);
same([422, 422, 422, 422, 422, 422, 429, 429], [...$tries, $do($o4, $phone($key))->status], 'six wrong ones, then even the right one waits');
Db::run('DELETE FROM limits');

[$a, $aid] = $person('Wasim', 'agent');
same(200, $a->get('/admin/?p=step')->status, 'everybody can set up their own');
same(403, $a->ask('POST', '/admin/?p=step', ['do' => 'step-reset', 't' => $t($a), 'id' => $oid])->status, 'but not take away somebody else\'s');
$x->get('/admin/?p=people');
same([303, '?p=step&to=people'], [$x->ask('POST', '/admin/?p=people', ['do' => 'step-reset', 't' => $t($x), 'id' => $oid])->status, $x->head['location'] ?? ''], 'nor may an owner who has not done it themself');
ok(Step::isOn($oid), 'it is still on');
$o3->get('/admin/?p=people');
same(422, $o3->ask('POST', '/admin/?p=people', ['do' => 'step-reset', 't' => $t($o3), 'id' => $oid])->status, 'one\'s own goes another way');
Db::run('UPDATE users SET step_secret = ?, step_spare = ? WHERE id = ?', ['x', '[]', $xid]);
ok(str_contains($o3->get('/admin/?p=people')->body, 'Reset second step'), 'an owner sees who has it');
same(303, $o3->ask('POST', '/admin/?p=people', ['do' => 'step-reset', 't' => $t($o3), 'id' => $xid])->status, 'and resets it for somebody else');
same([false, 0], [Step::isOn($xid), $rows('sessions', 'user_id = ?', [$xid])], 'who is signed out everywhere');
same(422, $o3->send('/admin/?p=step', ['do' => 'step-off', 'old' => 'wrong'])->status, 'taking away one\'s own needs the password');
same(303, $o3->send('/admin/?p=step', ['do' => 'step-off', 'old' => 'nine quiet rivers run'])->status, 'then it is off');
same([false, 0], [Step::isOn($oid), $stepped($oid)], 'for all sessions');

Db::run('UPDATE users SET step_secret = ?, step_spare = ? WHERE id = ?', ['x', '[]', $oid]);
$write(['setup_key' => 'another setup key 9'] + $on);
usleep(100_000);
same(303, $new()->send('/admin/?p=setup', ['do' => 'setup', 'key' => 'another setup key 9', 'name' => 'Zara', 'email' => 'zara@desk.test', 'new' => 'nine quiet rivers run', 'again' => 'nine quiet rivers run'])->status, 'the only owner who lost everything');
same(false, Step::isOn($oid), 'gets in with the setup key in config.php');
$write($on);
Db::run("DELETE FROM users WHERE email LIKE '%@desk.test'");
