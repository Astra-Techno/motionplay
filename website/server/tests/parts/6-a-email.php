<?php
use Site\{Db, Mailer, Mails, Migrations, Settings};
use Site\V1\{Codes, Customers, Id};

/** An app or a browser of somebody who plays: an installation with its own number, and what it was given. */
final class Player
{
    public string $install;
    /** @var array<string,mixed> */
    public array $tokens = [];

    public function __construct(public Person $who, public string $client = 'app')
    {
        $this->install = Id::make();
    }

    /** @return array<string,string> */
    public function head(): array
    {
        return ['X-Client' => $this->client, 'X-Install' => $this->install, 'X-Device' => $this->client === 'app' ? 'android-tv' : 'desktop-browser', 'X-App-Version' => '1.4']
            + (isset($this->tokens['access']) ? ['Authorization' => "Bearer {$this->tokens['access']}"] : []);
    }

    /** @param array<string,string> $more */
    public function handle(string $method, string $path, ?array $data = null, array $more = []): CurlHandle
    {
        $real = in_array($method, ['PATCH', 'DELETE'], true) ? ['X-HTTP-Method-Override' => $method] : [];
        return $this->who->handle($real === [] ? $method : 'POST', "/api/v1/$path", $method === 'GET' ? null : (string) json_encode((object) ($data ?? [])),
            $more + $real + $this->head() + ($method === 'GET' ? [] : ['Content-Type' => 'application/json']));
    }

    /** @param array<string,string> $more @return array<string,mixed> the answer, with the status as `_` */
    public function ask(string $method, string $path, ?array $data = null, array $more = []): array
    {
        $c = $this->handle($method, $path, $data, $more);
        return $this->take($this->who->read($c, (string) curl_exec($c)));
    }

    /** @return array<string,mixed> */
    public function take(Person $p): array
    {
        $a = (array) $p->answer();
        if (isset($a['tokens'])) {
            $this->tokens = $a['tokens'];
        }
        return ['_' => $p->status] + $a;
    }

    /** @return list<mixed> status and error */
    public function no(string $method, string $path, ?array $data = null, array $more = []): array
    {
        $a = $this->ask($method, $path, $data, $more);
        return [$a['_'], $a['error'] ?? null];
    }
}

/** The plain words of a mail, whether it has a designed part or not. */
$wordsOf = static function (array $mail, string $type = 'plain'): string {
    preg_match("#Content-Type: text/$type;.*?\r\n\r\n(.*?)(\r\n--|$)#s", $mail['data'], $m);
    return (string) base64_decode($m[1] ?? '');
};
$lastMail = static function (string $to) use ($mails): ?array {
    $all = array_values(array_filter($mails(), static fn($m) => $m['to'] === $to));
    return $all === [] ? null : end($all);
};
$codeFor = static function (string $to) use ($lastMail, $wordsOf): string {
    preg_match('/^(\d{6})$/m', str_replace("\r", '', $wordsOf($lastMail($to) ?? ['data' => ''])), $m);
    return $m[1] ?? '';
};
$wrongCode = static fn(string $right): string => str_pad((string) (((int) $right + 1) % 1_000_000), 6, '0', STR_PAD_LEFT);
$somebody = static fn(string $name = 'kavi'): string => $name . random_int(1, 1 << 40) . '@example.test';
$player = static fn(string $client = 'app'): Player => new Player($new(), $client);
/** Signs in by e-mail, all the way. */
$byMail = static function (Player $p, string $email, array $with = []) use ($codeFor): array {
    $a = $p->ask('POST', 'auth/email/request', ['email' => $email]);
    return $p->ask('POST', 'auth/email/verify', ['challenge' => $a['challenge'] ?? '', 'code' => $codeFor($email)] + $with);
};
/** What the app's remote settings say from now on. */
$remote = static function (array $set): void {
    $now = json_decode((string) Db::value('SELECT value FROM app_config ORDER BY version DESC LIMIT 1'), true);
    Db::insert('app_config', ['value' => json_encode($set + $now), 'note' => 'test', 'created_at' => Db::now()]);
};
/** Lets time pass for codes: everything that was asked for is so many seconds older. */
$later = static function (int $seconds, string $challenge = '%'): void {
    Db::run('UPDATE customer_challenges SET created_at = created_at - INTERVAL ? SECOND, expires_at = expires_at - INTERVAL ? SECOND WHERE public_id LIKE ?', [$seconds, $seconds, $challenge]);
};

part('Accounts: switched off');
same([503, 'accounts_off'], $player()->no('POST', 'auth/email/request', ['email' => 'a@example.test']), 'everything is off until config.php says so');
same([503, 'accounts_off'], $player()->no('GET', 'account'), 'the account too');
$on = $config;
$on['accounts'] = ['on' => true, 'origins' => ['https://play.site.test']];
$write($on);
usleep(100_000);

part('A code by e-mail');
$mail = $somebody();
$a = $player();
$got = $a->ask('POST', 'auth/email/request', ['email' => "  $mail "]);
same([200, $mail, 300, 60, 6], [$got['_'], $got['email'], $got['expiresIn'], $got['resendIn'], $got['digits']], 'asking for a code');
same(['ok', 'challenge', 'email', 'expiresIn', 'resendIn', 'digits'], array_slice(array_keys($got), 1), 'and nothing else is said');
$code = $codeFor($mail);
ok((bool) preg_match('/^\d{6}$/', $code), 'it is in the mail', $lastMail($mail));
$raw = $lastMail($mail)['data'];
ok(str_contains($raw, 'multipart/alternative') && str_contains($raw, 'text/html') && str_contains($wordsOf($lastMail($mail), 'html'), ">$code<"), 'plain and designed');
preg_match('/^Subject: (.*?)\r\n(?! )/ms', $raw, $m);
ok(str_contains(mb_decode_mimeheader($m[1]), 'sign-in code') && !str_contains(mb_decode_mimeheader($m[1]), $code), 'the subject does not hold it: mail servers log subjects', $m);
$row = Db::row('SELECT * FROM customer_challenges WHERE public_id = ?', [$got['challenge']]);
ok(!str_contains(json_encode($row), $code) && strlen($row['protected_code']) === 64, 'the database holds only a one-way code of it');
ok($row['protected_code'] !== hash('sha256', $code) && $row['protected_code'] !== hash('sha256', $got['challenge'] . '|' . $code), 'that cannot be tried out without the secret');
same(0, $rows('mails', 'recipient = ?', [$mail]), 'it is not among the kept mails');
same(0, $rows('customers', 'email = ?', [$mail]), 'asking makes no account');

same([422, 'invalid'], $a->no('POST', 'auth/email/verify', ['challenge' => $got['challenge'], 'code' => '12ab56']), 'letters are no code');
same([422, 'invalid'], $a->no('POST', 'auth/email/verify', ['challenge' => "' OR 1=1 --", 'code' => $code]), 'SQL is no challenge');
$wrong = $a->ask('POST', 'auth/email/verify', ['challenge' => $got['challenge'], 'code' => $wrongCode($code)]);
same([422, 'code_wrong', 4], [$wrong['_'], $wrong['error'], $wrong['left']], 'a wrong code, and four tries left');
$thief = $player();
same([410, 'code_expired'], $thief->no('POST', 'auth/email/verify', ['challenge' => $got['challenge'], 'code' => $code]), 'another installation cannot finish it, even with the right code');
$in = $a->ask('POST', 'auth/email/verify', ['challenge' => $got['challenge'], 'code' => substr($code, 0, 3) . ' ' . substr($code, 3), 'device' => ['name' => "Sony <b>BRAVIA</b>\n", 'os' => 'Android 12'], 'campaign' => 'Diwali-27']);
same([200, true], [$in['_'], $in['isNew']], 'the right one opens an account');
same([$mail, 'active', ['email'], ['code' => 'free', 'name' => 'Free'], null, null], [$in['customer']['email'], $in['customer']['status'], $in['customer']['providers'], $in['customer']['plan'], $in['customer']['marketing'], $in['customer']['analytics']], 'as the contract says');
ok(Id::is($in['customer']['id']) && $in['tokens']['accessEndsIn'] === 900 && $in['tokens']['refreshEndsIn'] === 90 * 86400, 'with tokens for the app', $in);
ok(!isset($a->who->head['set-cookie']), 'and no cookie');
same([410, 'code_used'], $a->no('POST', 'auth/email/verify', ['challenge' => $got['challenge'], 'code' => $code]), 'the same code again');
$me = $a->ask('GET', 'account');
same([200, $in['customer']['id']], [$me['_'], $me['customer']['id']], 'signed in');
$row = Db::row('SELECT * FROM customers WHERE email = ?', [$mail]);
same(['diwali-27', 'en', null], [$row['campaign'], $row['lang'], $row['marketing']], 'what is kept of the sign-up');
same(['android-tv', 'Sony <b>BRAVIA</b>', 'Android 12', '1.4'], array_values(Db::row('SELECT kind, name, os, app_version FROM customer_devices WHERE customer_id = ?', [$row['id']])), 'and of the device');
same(['registered', 'signed_in'], array_column(Db::rows('SELECT what FROM customer_events WHERE customer_id = ? ORDER BY id', [$row['id']]), 'what'), 'its history');
for ($i = 0; $i < 30 && !str_contains((string) ($lastMail($mail)['data'] ?? ''), 'Welcome'); $i++) {
    usleep(50_000);
}
ok(str_contains($wordsOf($lastMail($mail)), 'Your account is ready'), 'a welcome mail goes out');
same(1, $rows('mails', "recipient = ? AND kind = 'account' AND customer_id = ? AND html IS NOT NULL", [$mail, $row['id']]), 'by way of the kept mails');

$b = $player('web');
$later(61);
$in2 = $byMail($b, strtoupper($mail));
same([200, false, $in['customer']['id']], [$in2['_'], $in2['isNew'], $in2['customer']['id']], 'the same person on another device, with capitals');
ok(!isset($in2['tokens']) && !str_contains($b->who->body, $b->who->cookies['player-a']), 'a browser sees no token');
preg_match_all('/player-[ar]=/', json_encode($b->who->cookies), $m);
ok(isset($b->who->cookies['player-a'], $b->who->cookies['player-r']) && str_contains($b->who->head['set-cookie'], 'HttpOnly') && str_contains($b->who->head['set-cookie'], 'SameSite=Lax'), 'but gets two cookies out of reach for scripts');
same(200, $b->ask('GET', 'account')['_'], 'which sign it in');
same(1, $rows('mails', "recipient = ? AND subject LIKE 'New sign-in%'", [$mail]), 'a new device is told by mail');
$later(61);
$byMail($b, $mail);
same(1, $rows('mails', "recipient = ? AND subject LIKE 'New sign-in%'", [$mail]), 'a known one is not');
same(1, $rows('customer_sessions', "device_id = (SELECT id FROM customer_devices WHERE install_hash = ?) AND ended_why = 'again'", [Site\Config::sign('install', $b->install)]), 'its session before is over');

part('Codes: wrong, late, many at once');
$c = $player();
$mail2 = $somebody('arun');
$one = $c->ask('POST', 'auth/email/request', ['email' => $mail2, 'lang' => 'ta']);
$old = $codeFor($mail2);
ok(str_contains($wordsOf($lastMail($mail2)), 'உள்நுழைவுக் குறியீடு'), 'in Tamil when asked');
$soon = $c->ask('POST', 'auth/email/request', ['email' => $mail2]);
ok($soon['_'] === 429 && $soon['error'] === 'rate_limited' && $soon['retryAfter'] > 50 && $soon['retryAfter'] <= 60 && $c->who->head['retry-after'] === (string) $soon['retryAfter'], 'a second one within a minute has to wait', $soon);
$later(61);
$two = $c->ask('POST', 'auth/email/request', ['email' => $mail2]);
same([410, 'code_expired'], $c->no('POST', 'auth/email/verify', ['challenge' => $one['challenge'], 'code' => $old]), 'a new code makes the one before worthless');
$right = $codeFor($mail2);
foreach ([4, 3, 2, 1, 0] as $left) {
    same($left, $c->ask('POST', 'auth/email/verify', ['challenge' => $two['challenge'], 'code' => $wrongCode($right)])['left'], "wrong: $left tries left");
}
same([429, 'too_many_tries'], $c->no('POST', 'auth/email/verify', ['challenge' => $two['challenge'], 'code' => $right]), 'after five even the right one is refused');
$later(61);
$three = $c->ask('POST', 'auth/email/request', ['email' => $mail2]);
$later(301, $three['challenge']);
same([410, 'code_expired'], $c->no('POST', 'auth/email/verify', ['challenge' => $three['challenge'], 'code' => $codeFor($mail2)]), 'too late');

$same = static function (Player $p, int $n): array {
    return array_map(static function () use ($p): Player {
        $x = new Player(new Person($p->who->address), $p->client);
        $x->install = $p->install;
        return $x;
    }, range(1, $n));
};
/** @param list<Player> $players @return list<array<string,mixed>> */
$together = static function (array $players, callable $make): array {
    $by = new SplObjectStorage();
    foreach ($players as $p) {
        $by[$p->who] = $p;
    }
    return array_map(static fn(Person $w): array => $by[$w]->take($w), atOnce(array_map(static fn(Player $p) => $p->who, $players), static fn(Person $w) => $make($by[$w])));
};
$d = $player();
$mail3 = $somebody('meena');
$ch = $d->ask('POST', 'auth/email/request', ['email' => $mail3])['challenge'];
$code = $codeFor($mail3);
$all = $together($same($d, 30), static fn(Player $p) => $p->handle('POST', 'auth/email/verify', ['challenge' => $ch, 'code' => $code]));
$states = array_count_values(array_column($all, '_'));
same(1, $states[200] ?? 0, '30 at once with the right code: one gets in', $states);
same([1, 1, 1], [$rows('customers', 'email = ?', [$mail3]), $rows('customer_sessions', 'customer_id = (SELECT id FROM customers WHERE email = ?)', [$mail3]), $rows('customer_devices', 'customer_id = (SELECT id FROM customers WHERE email = ?)', [$mail3])], 'one account, one session, one device');
$mail4 = $somebody('guess');
$g = $player();
$ch = $g->ask('POST', 'auth/email/request', ['email' => $mail4])['challenge'];
$code = $codeFor($mail4);
$all = $together($same($g, 30), static fn(Player $p) => $p->handle('POST', 'auth/email/verify', ['challenge' => $ch, 'code' => $wrongCode($code)]));
same([5, 25], [count(array_filter($all, static fn($x) => ($x['error'] ?? '') === 'code_wrong')), count(array_filter($all, static fn($x) => ($x['error'] ?? '') === 'too_many_tries'))], '30 wrong guesses at once: five are looked at');
$asks = $together($same($player(), 8), static fn(Player $p) => $p->handle('POST', 'auth/email/request', ['email' => 'many@example.test']));
same([1, 1], [count(array_filter($asks, static fn($x) => $x['_'] === 200)), count(array_filter($mails(), static fn($m) => $m['to'] === 'many@example.test'))], 'eight requests at once: one mail');

$mail5 = $somebody('twins');
$pair = array_map(static fn() => $player(), range(1, 10));
$open = [];
foreach ($pair as $i => $p) {
    // Each from their own device; the limit for one address is for six an hour.
    Db::run('DELETE FROM limits');
    $open[$i] = [$p, $p->ask('POST', 'auth/email/request', ['email' => $i % 2 ? $mail5 : strtoupper($mail5)])['challenge'], $codeFor($i % 2 ? $mail5 : strtoupper($mail5))];
}
$all = $together($pair, static function (Player $p) use ($open) {
    [, $ch, $code] = array_values(array_filter($open, static fn($o) => $o[0] === $p))[0];
    return $p->handle('POST', 'auth/email/verify', ['challenge' => $ch, 'code' => $code]);
});
same([10, 1, 1], [count(array_filter($all, static fn($x) => $x['_'] === 200)), count(array_filter($all, static fn($x) => $x['isNew'] ?? false)), count(array_unique(array_map(static fn($x) => $x['customer']['id'] ?? '', $all)))], 'ten devices open the same account at the same moment: one account, and everybody is in');
same([1, 1, 10], [$rows('customers', 'email_key = ?', [$mail5]), $rows('customer_identities', 'subject = ?', [$mail5]), $rows('customer_devices', 'customer_id = (SELECT id FROM customers WHERE email_key = ?)', [$mail5])], 'also in the tables');

part('The same answer for known and unknown');
$shape = static function (string $email) use ($player): array {
    $p = $player();
    $t = microtime(true);
    $a = $p->ask('POST', 'auth/email/request', ['email' => $email]);
    $time = microtime(true) - $t;
    unset($a['challenge'], $a['email'], $p->who->head['date']);
    return [$a, $p->who->head, $time];
};
Db::run('DELETE FROM limits');
[$known, $unknown] = [[], []];
foreach (range(1, 5) as $_) {
    $known[] = $shape($mail3);
    $unknown[] = $shape($somebody('new'));
}
same($known[0][0], $unknown[0][0], 'the same words');
same(array_keys($known[0][1]), array_keys($unknown[0][1]), 'the same headers');
$middle = static function (array $x): float { $t = array_column($x, 2); sort($t); return $t[2]; };
ok(abs($middle($known) - $middle($unknown)) < 0.05, 'about the same time', [$middle($known), $middle($unknown)]);
$known = $player()->ask('POST', 'auth/email/verify', ['challenge' => Id::make(), 'code' => '123456']);
same([410, 'code_expired'], [$known['_'], $known['error']], 'a challenge that never was says the same as one that is over');

part('Limits for codes');
Db::run('DELETE FROM limits');
$much = $somebody('much');
$states = [];
foreach (range(1, 7) as $_) {
    $states[] = $player()->ask('POST', 'auth/email/request', ['email' => $much])['_'];
}
same([200, 200, 200, 200, 200, 200, 429], $states, 'six an hour for one address, from wherever');
$p = $player();
$states = [];
foreach (range(1, 11) as $_) {
    $p->who = $new();
    $states[] = $p->ask('POST', 'auth/email/request', ['email' => $somebody('x')])['_'];
}
same([10, 429], [count(array_keys($states, 200)), end($states)], 'ten an hour for one installation');
$on['accounts']['codes'] = ['perNetworkHour' => 3];
$write($on);
usleep(100_000);
$net = $new();
$states = array_map(static fn() => (new Player($net))->ask('POST', 'auth/email/request', ['email' => $somebody('y')])['_'], range(1, 4));
same([200, 200, 200, 429], $states, 'a limit for one network, as config.php says');
$on['accounts']['codes'] = ['triesPerAddressDay' => 7, 'perAddressHour' => 50, 'perAddressDay' => 50];
$write($on);
usleep(100_000);
Db::run('DELETE FROM limits');
$target = $mail3;
$tries = 0;
do {
    $p = $player();
    $ch = $p->ask('POST', 'auth/email/request', ['email' => $target])['challenge'];
    for ($i = 0; $i < 5; $i++, $tries++) {
        $x = $p->ask('POST', 'auth/email/verify', ['challenge' => $ch, 'code' => $wrongCode($codeFor($target))]);
        if ($x['error'] === 'rate_limited') {
            break 2;
        }
    }
} while ($tries < 50);
same([7, 429], [$tries, $x['_']], 'wrong codes for one address have a limit for the day, over many requests and devices');
ok($x['retryAfter'] > 0, 'and it says when to come back');
$later(61);
same(200, $byMail($d, $target)['_'], 'the customer still gets in on the device they used before');
unset($on['accounts']['codes']);
$write($on);
Db::run('DELETE FROM limits');

part('When the mail does not go out');
$p = $player();
same([503, 'mail_failed'], $p->no('POST', 'auth/email/request', ['email' => 'refuse-me@example.test']), 'the mail server refuses');
same(0, $rows('customer_challenges', "email = 'refuse-me@example.test'"), 'nothing is left to be guessed at');
same([503, 'mail_failed'], $p->no('POST', 'auth/email/request', ['email' => 'refuse-me@example.test']), 'and there is no wait before the next try');
$x = $on;
$x['mail']['how'] = 'off';
$write($x);
usleep(100_000);
same([503, 'mail_off'], $player()->no('POST', 'auth/email/request', ['email' => $somebody()]), 'mail is switched off');
mkdir("$folder/outbox");
$x['mail'] = ['how' => 'file', 'folder' => "$folder/outbox"];
$write($x);
usleep(100_000);
$p = $player();
$mail6 = $somebody('dev');
$ch = $p->ask('POST', 'auth/email/request', ['email' => $mail6])['challenge'] ?? '';
preg_match('/^(\d{6})$/m', (string) file_get_contents((glob("$folder/outbox/*.txt") ?: ['/dev/null'])[0]), $m);
same(200, $p->ask('POST', 'auth/email/verify', ['challenge' => $ch, 'code' => $m[1] ?? ''])['_'], 'for developers: mails into a folder, with a real code');
ok(count(glob("$folder/outbox/*.html")) >= 1, 'also as a page');
$x['allow_http'] = false;
$write($x);
$other = (string) shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg('require "' . __DIR__ . '/../../app/boot.php"; try { Site\Mailer::send("a@example.test", "x", "y"); echo "sent"; } catch (Throwable $e) { echo get_class($e); }'));
same('Site\MailProblem', $other, 'but never on a real website');
array_map('unlink', glob("$folder/outbox/*"));
rmdir("$folder/outbox");
$write($on);
usleep(100_000);
same([422, 'invalid'], $player()->no('POST', 'auth/email/request', ['email' => "x'; DROP TABLE customers; --@example.test"]), 'SQL is no address');
foreach (['', 'nobody', 'a b@example.test', '"a"@example.test', "a@example.test\nBcc: b@example.test", str_repeat('a', 200) . '@example.test'] as $odd) {
    same(422, $player()->ask('POST', 'auth/email/request', ['email' => $odd])['_'], 'no address: ' . json_encode(substr($odd, 0, 30)));
}
same([422, 'invalid'], $player()->no('POST', 'auth/email/request', ['email' => ['a@example.test']]), 'a list is no address');

part('Closed, paused, maintenance');
$remote(['registration_enabled' => false]);
$p = $player();
$mail7 = $somebody('late');
$a1 = $p->ask('POST', 'auth/email/request', ['email' => $mail7]);
same(200, $a1['_'], 'with registration closed, asking says nothing about it');
same([403, 'registration_closed'], $p->no('POST', 'auth/email/verify', ['challenge' => $a1['challenge'], 'code' => $codeFor($mail7)]), 'it is said after the code was right');
same(0, $rows('customers', 'email = ?', [$mail7]), 'and no account is made');
$later(61);
same(200, $byMail($player(), $mail)['_'], 'whoever has one still gets in');
$remote(['registration_enabled' => true, 'maintenance_mode' => true]);
same([503, 'maintenance'], $player()->no('POST', 'auth/email/request', ['email' => $mail]), 'maintenance');
same(200, $a->ask('GET', 'account')['_'], 'whoever is signed in stays');
$remote(['maintenance_mode' => false]);

part('The same mailbox');
foreach (['Kavi.Priya+games@GMail.com' => 'kavipriya@gmail.com', 'kavipriya@googlemail.com' => 'kavipriya@gmail.com', 'A.B+c@Example.test' => 'a.b+c@example.test', '+@gmail.com' => '+@gmail.com'] as $from => $to) {
    same($to, Customers::key($from), "key of $from");
}
$x = $byMail($player(), 'rani.test.one@gmail.com');
$y = $byMail($player(), 'ranitestone+tv@googlemail.com');
same([true, false, $x['customer']['id']], [$x['isNew'], $y['isNew'], $y['customer']['id']], 'dots and +words at Gmail make no second account');

part('Only over https');
$strict = ['allow_http' => false] + $on;
$write($strict);
usleep(100_000);
$p = $player();
same([403, 'https_only'], $p->no('GET', 'config'), 'nothing is answered over http, not even what is open to all');
same([403, 'https_only'], $p->no('POST', 'auth/email/request', ['email' => $mail]), 'and no code is sent');
// Behind a proxy that config.php knows, the proxy says how the visitor came.
$by = static fn(string $how): Person => $p->who->ask('GET', '/api/v1/config', null, ['X-Forwarded-Proto' => $how] + $p->head());
same([200, 403], [$by('https')->status, $by('http')->status], 'over https it is');
$write(['address_header' => ''] + $strict);
usleep(100_000);
same(403, $by('https')->status, 'without such a proxy nobody is believed who only says so');
$write($on);
usleep(100_000);
$p->who->ask('GET', '/api/v1/config', null, $p->head());
same(['nosniff', 'no-referrer', "default-src 'none'; frame-ancestors 'none'", 'camera=(), microphone=(), geolocation=()', 'application/json; charset=utf-8'],
    array_map(static fn($h) => $p->who->head[$h] ?? '', ['x-content-type-options', 'referrer-policy', 'content-security-policy', 'permissions-policy', 'content-type']), 'the headers of every answer');
ok(!isset($p->who->head['x-powered-by']) && str_contains($p->who->head['vary'] ?? '', 'Origin'), 'nothing about the program, and no answer of one origin for another', $p->who->head);
same('no-store', $player()->who->ask('GET', '/api/v1/account', null, $player()->head())->head['cache-control'] ?? '', 'what is about somebody is kept nowhere');

part('The server\'s own log');
$log = (string) file_get_contents("$folder/server.log");
ok(!preg_match('/\b\d{6}\b/', (string) preg_replace('/^\[[^\]]+\]|:\d+/m', '', implode("\n", array_filter(explode("\n", $log), static fn($l) => str_contains($l, '[site]'))))), 'holds no code');
ok(!str_contains($log, $mail3) && !str_contains($log, $mail), 'and no address of a customer');
