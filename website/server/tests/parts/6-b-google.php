<?php
use Site\{Db, Settings};
use Site\V1\{Google, Id};

// A Google that pretends, with a key of its own; and a stranger with another key.
$keyOf = static function (string $name): array {
    $key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
    openssl_x509_export(openssl_csr_sign(openssl_csr_new(['commonName' => $name], $key), null, $key, 30, serial: random_int(1, 1 << 30)), $pem);
    return [$key, $pem];
};
[$googleKey, $googlePem] = $keyOf('google.test');
[$nextKey, $nextPem] = $keyOf('google.test');
[$evilKey] = $keyOf('evil.test');
$publish = static fn(array $keys) => file_put_contents("$folder/google-certs.json", json_encode($keys));
$publish(['key-1' => $googlePem]);
$asked = static fn(): int => strlen((string) @file_get_contents("$folder/google-asked"));
$port = $free();
$there = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", __DIR__ . '/../google-server.php'], [['file', '/dev/null', 'r'], ['file', '/dev/null', 'w'], ['file', "$folder/google.log", 'w']], $pipes, null, ['GOOGLE_FOLDER' => $folder] + getenv());
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) {
    usleep(100_000);
}
$on['accounts']['google'] = [
    'web_id' => 'web.test', 'web_secret' => 'web secret', 'app_ids' => ['other.test'],
    'auth' => "http://127.0.0.1:$port/auth", 'token' => "http://127.0.0.1:$port/token", 'keys' => "http://127.0.0.1:$port/certs",
];
$write($on);
usleep(100_000);

$b64 = static fn(string $s): string => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
/** @param array<string,mixed> $claims @param array<string,mixed> $head */
$token = static function (array $claims, $key = null, array $head = []) use ($b64, $googleKey): string {
    $claims = array_filter($claims, static fn($v) => $v !== null);
    $text = $b64(json_encode($head + ['alg' => 'RS256', 'kid' => 'key-1', 'typ' => 'JWT'])) . '.' . $b64(json_encode($claims));
    openssl_sign($text, $s, $key ?? $googleKey, OPENSSL_ALGO_SHA256);
    return "$text." . $b64($s);
};
$claims = static fn(array $with = []): array => $with + [
    'iss' => 'https://accounts.google.com', 'aud' => 'web.test', 'azp' => 'android.test', 'sub' => (string) random_int(1 << 50, 1 << 60),
    'email' => 'g' . random_int(1, 1 << 40) . '@gmail.com', 'email_verified' => true, 'name' => 'Priya  S', 'iat' => time(), 'exp' => time() + 3600,
    'picture' => 'https://lh3.googleusercontent.com/a/ACg8ocK=s96-c',
];
$nonce = static fn(Player $p): string => $p->ask('POST', 'auth/google/start')['nonce'] ?? '';
$withGoogle = static fn(Player $p, array $with = []): array => $p->ask('POST', 'auth/google', ['idToken' => $token($claims($with + ['nonce' => $nonce($p)]))]);

part('Google in the app');
$g = $player();
$who = ['sub' => '110001', 'email' => 'priya.google@gmail.com'];
$a = $withGoogle($g, $who);
same([200, true, 'Priya S', ['google'], 'priya.google@gmail.com'], [$a['_'], $a['isNew'] ?? null, $a['customer']['name'] ?? '', $a['customer']['providers'] ?? '', $a['customer']['email'] ?? ''], 'a new account');
ok(isset($g->tokens['access']) && $g->ask('GET', 'account')['customer']['picture'] === 'https://lh3.googleusercontent.com/a/ACg8ocK=s96-c', 'signed in');
$b = $withGoogle($player(), ['email' => 'renamed@gmail.com'] + $who);
same([false, $a['customer']['id'], 'priya.google@gmail.com'], [$b['isNew'], $b['customer']['id'], $b['customer']['email']], 'the same person by Google\'s number, also with a new address');
same(1, $asked(), 'Google\'s keys were read once for all of that');
$b = $byMail($player(), 'priyagoogle@gmail.com');
same([200, false, $a['customer']['id'], ['email', 'google']], [$b['_'], $b['isNew'], $b['customer']['id'], $b['customer']['providers']], 'and by a code to the same mailbox');
same(1, $rows('customer_events', "what = 'linked_email' AND customer_id = (SELECT id FROM customers WHERE public_id = ?)", [$a['customer']['id']]), 'which is written into the history');
same(1, $rows('mails', "subject LIKE 'E-mail was added%' AND recipient = 'priya.google@gmail.com'"), 'and told by mail');

part('Tokens that are not good');
$p = $player();
$no = static fn(string $t): array => $p->no('POST', 'auth/google', ['idToken' => $t]);
$refused = [401, 'google_refused'];
$fine = $claims($who + ['nonce' => $nonce($p)]);
same($refused, $no($token($fine, $evilKey)), 'signed by somebody else');
$t = explode('.', $token($fine));
same($refused, $no("$t[0]." . $b64(json_encode(['email' => 'owner@gmail.com'] + $fine)) . ".$t[2]"), 'changed after it was signed');
same($refused, $no($b64('{"alg":"none"}') . ".$t[1]."), 'not signed ("none")');
same($refused, $no($b64('{"alg":"none","kid":"key-1"}') . ".$t[1].$t[2]"), 'says "none" and brings something');
$hs = $b64('{"alg":"HS256","kid":"key-1"}') . ".$t[1]";
same($refused, $no("$hs." . $b64(hash_hmac('sha256', $hs, $googlePem, true))), 'signed with the public key as if it were a password (HS256)');
same($refused, $no($token($fine, null, ['alg' => 'RS512'])), 'another way of signing');
same($refused, $no($token($fine, $evilKey, ['kid' => '../../etc/passwd'])), 'a strange key number');
same($refused, $no('x.y'), 'no token at all');
same([422, 'invalid'], $p->no('POST', 'auth/google', []), 'nothing sent');
foreach ([
    'too old' => ['exp' => time() - 120], 'no end' => ['exp' => null], 'an end that is a word' => ['exp' => 'never'], 'from the future' => ['iat' => time() + 600],
    'made out to another app' => ['aud' => 'evil.test'], 'made out to several' => ['aud' => ['web.test', 'evil.test']], 'another issuer' => ['iss' => 'https://accounts.evil.test'],
    'nobody' => ['sub' => null], 'no address' => ['email' => null], 'no nonce' => ['nonce' => null], 'a made-up nonce' => ['nonce' => Id::make() . '.x'],
    'SQL in a nonce' => ['nonce' => "' OR '1'='1"],
] as $what => $with) {
    same($refused, $no($token(array_replace($fine, $with))), "a token that is: $what");
}
same($refused, $player()->no('POST', 'auth/google', ['idToken' => $token($fine)]), 'its nonce belongs to another installation');
same(200, $p->ask('POST', 'auth/google', ['idToken' => $token($fine)])['_'], 'the good one still works after all that');
same($refused, $no($token($fine)), 'but only once');
$old = $claims($who + ['nonce' => $nonce($p)]);
$later(601, explode('.', $old['nonce'])[0]);
same($refused, $no($token($old)), 'a nonce from more than ten minutes ago');
same(200, $withGoogle($player(), ['aud' => 'other.test'] + $who)['_'], 'made out to another app of ours');
$once = $claims($who + ['nonce' => $nonce($p)]);
$all = $together($same($p, 12), static fn(Player $x) => $x->handle('POST', 'auth/google', ['idToken' => $token($once)]));
same(1, count(array_filter($all, static fn($x) => $x['_'] === 200)), 'the same token 12 times at once: one gets in');
$new2 = $claims(['sub' => '110077', 'email' => 'at.once@gmail.com']);
$six = array_map(static fn() => $player(), range(1, 6));
$toks = new SplObjectStorage();
foreach ($six as $x) {
    $toks[$x] = $token(['nonce' => $nonce($x)] + $new2);
}
$all = $together($six, static fn(Player $x) => $x->handle('POST', 'auth/google', ['idToken' => $toks[$x]]));
same([6, 1, 1], [count(array_filter($all, static fn($x) => $x['_'] === 200)), count(array_filter($all, static fn($x) => $x['isNew'] ?? false)), $rows('customer_identities', "subject = '110077'")], 'six devices register the same Google person at once: one account');

part('Google\'s keys change');
Db::run('DELETE FROM limits');
$before = $asked();
same($refused, $no($token($fine, $nextKey, ['kid' => 'key-2'])), 'a key that nobody knows yet');
same($before, $asked(), 'does not make us ask again and again');
$publish(['key-1' => $googlePem, 'key-2' => $nextPem]);
$shift = static function (array $set): void {
    Settings::forget();
    Settings::save('googleKeys', $set + Settings::get('googleKeys'));
};
$shift(['tried' => time() - 301]);
$fresh = $claims($who + ['nonce' => $nonce($p)]);
same(200, $p->ask('POST', 'auth/google', ['idToken' => $token($fresh, $nextKey, ['kid' => 'key-2'])])['_'], 'after a while it is asked for, and works');
same($before + 1, $asked(), 'with one question');
unlink("$folder/google-certs.json");
$shift(['until' => time() - 10, 'tried' => time() - 301]);
same(200, $withGoogle($player(), $who)['_'], 'Google is not to be reached: the last keys are good for another day');
$shift(['until' => time() - 90000, 'tried' => time() - 301]);
same([503, 'unavailable'], $p->no('POST', 'auth/google', ['idToken' => $token($claims($who + ['nonce' => $nonce($p)]))]), 'and no longer');
$publish(['key-1' => $googlePem]);
$shift(['tried' => 0]);
ok(!str_contains($new()->get('/api/settings')->body, 'BEGIN CERT'), 'the keys are not among the public settings');

part('Whose account is it?');
$victim = $somebody('victim');
$first = $byMail($player(), $victim);
$evil = $player();
$x = $withGoogle($evil, ['sub' => '666', 'email' => $victim]);
same([409, 'prove_email', $victim], [$x['_'], $x['error'], $x['email'] ?? ''], 'Google does not run that mailbox: its word alone opens nobody\'s account');
same([401, 'sign_in'], $evil->no('GET', 'account'), 'nobody is signed in');
$unknown = $withGoogle($player(), ['sub' => '667', 'email' => $somebody('nobody')]);
same(array_diff_key($x, ['email' => 1, 'link' => 1]), array_diff_key($unknown, ['email' => 1, 'link' => 1]), 'the same answer when there is no such account');
$x = $withGoogle($player(), ['sub' => '668', 'email' => $victim, 'hd' => 'other.test']);
same(409, $x['_'], 'a Workspace of another domain');
$x = $withGoogle($player(), ['sub' => '669', 'email' => 'priya.google@gmail.com', 'email_verified' => false]);
same(409, $x['_'], 'a Gmail address that Google itself has not checked');
$x = $withGoogle($player(), ['sub' => '670', 'email' => 'not@gmail.com.evil.test', 'hd' => 'gmail.com']);
same(409, $x['_'], 'an address that only looks like Gmail');
$boss = 'boss' . random_int(1, 1 << 30) . '@firm.test';
$f = $byMail($player(), $boss);
$x = $withGoogle($player(), ['sub' => '671', 'email' => $boss, 'hd' => 'firm.test']);
same([200, false, $f['customer']['id'], ['email', 'google']], [$x['_'], $x['isNew'] ?? null, $x['customer']['id'] ?? '', $x['customer']['providers'] ?? []], 'the Workspace of that very domain is linked at once');
same(1, $rows('mails', "recipient = ? AND subject LIKE 'Google was added%'", [$boss]), 'and the customer is told');

$me = $player();
$x = $withGoogle($me, ['sub' => '672', 'email' => $victim]);
$later(61);
same([422, 'invalid'], $me->no('POST', 'auth/email/request', ['email' => $somebody('other'), 'link' => $x['link']]), 'the link is for that address only');
same([422, 'invalid'], $player()->no('POST', 'auth/email/request', ['email' => $victim, 'link' => $x['link']]), 'and for that installation only');
same([422, 'invalid'], $me->no('POST', 'auth/email/request', ['email' => $victim, 'link' => explode('.', $x['link'])[0] . '.guess']), 'and not to be guessed');
$ch = $me->ask('POST', 'auth/email/request', ['email' => $victim, 'link' => $x['link']]);
$y = $me->ask('POST', 'auth/email/verify', ['challenge' => $ch['challenge'], 'code' => $codeFor($victim)]);
same([200, false, $first['customer']['id'], ['email', 'google']], [$y['_'], $y['isNew'], $y['customer']['id'], $y['customer']['providers']], 'with a code to the mailbox, Google is linked');
same([200, $first['customer']['id']], [($z = $withGoogle($player(), ['sub' => '672', 'email' => $victim]))['_'], $z['customer']['id']], 'from then on Google is enough');
$n1 = $player();
$fresh = $somebody('both');
$x = $withGoogle($n1, ['sub' => '673', 'email' => $fresh]);
$ch = $n1->ask('POST', 'auth/email/request', ['email' => $fresh, 'link' => $x['link']]);
$y = $n1->ask('POST', 'auth/email/verify', ['challenge' => $ch['challenge'], 'code' => $codeFor($fresh)]);
same([200, true, 'Priya S', ['email', 'google']], [$y['_'], $y['isNew'], $y['customer']['name'], $y['customer']['providers']], 'somebody new gets one account with both');
same(0, $rows('mails', "recipient = ? AND subject LIKE 'Google was added%'", [$fresh]), 'without a warning about it');
$remote(['registration_enabled' => false]);
same([403, 'registration_closed'], [($x = $withGoogle($player()))['_'], $x['error']], 'registration closed: nobody new');
same(200, $withGoogle($player(), $who)['_'], 'but those who are there');
$remote(['registration_enabled' => true]);

part('Google in a browser');
/** Goes to our door and on to Google. @return array{0:Player,1:array<string,string>} */
$door = static function (string $return = '/account/', string $more = '') use ($player): array {
    $p = $player('web');
    $p->who->ask('GET', '/api/v1/auth/google/web?return=' . urlencode($return) . "&install={$p->install}&lang=ta$more", null, ['User-Agent' => 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0']);
    parse_str((string) parse_url($p->who->head['location'] ?? '', PHP_URL_QUERY), $q);
    return [$p, $q];
};
/** What Google does when somebody says yes: a code that is good once. */
$yes = static function (array $q, array $with = []) use ($folder, $token, $claims): string {
    $code = bin2hex(random_bytes(8));
    file_put_contents("$folder/google-code-$code", json_encode([
        'code_challenge' => $q['code_challenge'], 'client_id' => $q['client_id'], 'redirect_uri' => $q['redirect_uri'], 'id_token' => $token($claims($with + ['nonce' => $q['nonce']])),
    ]));
    return $code;
};
$back = static fn(Player $p, array $q): string => $p->who->ask('GET', '/api/v1/auth/google/callback?' . http_build_query($q), null, ['User-Agent' => 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0'])->head['location'] ?? '';
[$w, $q] = $door();
ok($w->who->status === 303 && str_starts_with($w->who->head['location'], "http://127.0.0.1:$port/auth?"), 'the door sends the browser to Google');
same(['web.test', "http://127.0.0.1:$web/api/v1/auth/google/callback", 'code', 'openid email profile', 'S256', 'ta'], [$q['client_id'], $q['redirect_uri'], $q['response_type'], $q['scope'], $q['code_challenge_method'], $q['hl']], 'asking for the address and the name only, with PKCE');
ok(strlen($q['nonce']) === 64 && strlen($q['code_challenge']) === 43 && !str_contains(json_encode(Db::row('SELECT * FROM customer_challenges WHERE public_id = ?', [$q['state']])), $q['nonce']), 'nonce and verifier are not in the database');
ok(str_contains($w->who->head['set-cookie'], 'player-g=') && str_contains($w->who->head['set-cookie'], 'HttpOnly'), 'the browser keeps its half');
$code = $yes($q, $who);
$stranger = $player('web');
same('/#signin=refused', $back($stranger, ['state' => $q['state'], 'code' => $code]), 'another browser cannot finish it');
$stranger->who->cookies['player-g'] = str_repeat('a', 43);
same('/#signin=refused', $back($stranger, ['state' => $q['state'], 'code' => $code]), 'not with a made-up half either');
same('/account/#signin=ok', $back($w, ['state' => $q['state'], 'code' => $code]), 'this one comes back signed in');
$me = $w->ask('GET', 'account');
same([200, 'priya.google@gmail.com'], [$me['_'], $me['customer']['email'] ?? ''], 'as the right person');
same(['desktop-browser', 'Chrome on Windows'], array_values(Db::row('SELECT d.kind, d.name FROM customer_devices d WHERE d.public_id = ?', [$me['device']['id']])), 'the device is known by its browser');
same('/#signin=refused', $back($w, ['state' => $q['state'], 'code' => $yes($q, $who)]), 'the same visit does not work twice');
[$w, $q] = $door('/games/?x=1#old');
same('/games/?x=1#signin=cancelled', $back($w, ['state' => $q['state'], 'error' => 'access_denied']), 'somebody who says no at Google');
[$w, $q] = $door();
same('/account/#signin=refused', $back($w, ['state' => $q['state'], 'code' => 'wrong']), 'a code that Google does not know');
[$w, $q] = $door();
same('/account/#signin=refused', $back($w, ['state' => $q['state'], 'code' => $yes(['nonce' => 'another'] + $q, $who)]), 'a token with another nonce');
[$w, $q] = $door();
same('/account/#signin=refused', $back($w, ['state' => $q['state'], 'code' => $yes(['code_challenge' => 'x'] + $q, $who)]), 'a code from somebody else\'s visit (PKCE)');
[$w, $q] = $door();
$later(601, $q['state']);
same('/#signin=refused', $back($w, ['state' => $q['state'], 'code' => $yes($q, $who)]), 'too late');
[$w, $q] = $door('/account/', '&campaign=expo-1');
$l = $back($w, ['state' => $q['state'], 'code' => $yes($q, ['sub' => '680', 'email' => $mail680 = $somebody('web')])]);
parse_str(explode('#', $l)[1], $x);
same(['prove_email', $mail680], [$x['signin'], $x['email'] ?? ''], 'an address that Google does not run: back with what is needed to prove it');
$ch = $w->ask('POST', 'auth/email/request', ['email' => $mail680, 'link' => $x['link']]);
same(200, $w->ask('POST', 'auth/email/verify', ['challenge' => $ch['challenge'] ?? '', 'code' => $codeFor($mail680)])['_'], 'which then works');
[$w, $q] = $door('/account/', '&campaign=expo-1');
$back($w, ['state' => $q['state'], 'code' => $yes($q, ['sub' => '681', 'email' => 'expo.visitor@gmail.com'])]);
same(['expo-1', 'ta'], array_values(Db::row("SELECT campaign, lang FROM customers WHERE email = 'expo.visitor@gmail.com'")), 'campaign and language come along');
$remote(['registration_enabled' => false]);
[$w, $q] = $door();
same('/account/#signin=closed', $back($w, ['state' => $q['state'], 'code' => $yes($q)]), 'registration closed');
$remote(['registration_enabled' => true]);
foreach (['https://evil.test/', '//evil.test/', '/\\evil.test', "http://127.0.0.1:$web.evil.test/", "http://127.0.0.1:$web@evil.test/", 'javascript:alert(1)', '', "/a\r\nSet-Cookie: x=1", 'https://play.site.test.evil.test/'] as $to) {
    [$w] = $door($to);
    ok($w->who->status === 422 && !isset($w->who->head['location']), 'never back to a stranger: ' . json_encode($to), [$w->who->status, $w->who->head['location'] ?? '']);
}
foreach (["http://127.0.0.1:$web/account/", 'https://play.site.test/start', 'https://play.site.test'] as $to) {
    same(303, $door($to)[0]->who->status, "back to our own: $to");
}
same(400, $player('web')->who->get('/api/v1/auth/google/web?return=/')->status, 'without an installation');
$x = $on;
unset($x['accounts']['google']['web_secret']);
$write($x);
usleep(100_000);
same('/account/#signin=refused', $door()[0]->who->head['location'], 'not set up: back at once');
unset($x['accounts']['google']);
$write($x);
usleep(100_000);
same([503, 'google_off'], $player()->no('POST', 'auth/google/start'), 'and the app is told');
same(['email' => true, 'googleWeb' => false, 'googleApp' => false], json_decode((string) shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg('require "' . __DIR__ . '/../../app/boot.php"; echo json_encode(Site\V1\SignIn::ways());')), true), 'the ways that are set up');
$x['allow_http'] = false;
$x['accounts']['google'] = ['keys' => 'http://evil.test/'];
$write($x);
same('https://www.googleapis.com/oauth2/v1/certs', shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg('require "' . __DIR__ . '/../../app/boot.php"; echo Site\V1\Google::at("keys");')), 'on a real website Google is Google, whatever config.php says');
$write($on);
usleep(100_000);
