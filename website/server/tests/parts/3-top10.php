<?php
use Site\{Config, Db, Export, Limit, Migrations, Money, Nickname, Quotes, Retention, Settings, Stars};

part('Weekly challenge');
$want = json_decode((string) file_get_contents(__DIR__ . '/../../../contracts/stars.json'), true);
foreach ($want as $week => $w) {
    $got = Stars::of($week);
    $off = 0;
    foreach ($w['stars'] as $i => $s) {
        foreach (['x', 'y', 'from', 'until'] as $k) {
            $off = max($off, abs($s[$k] - ($got[$i][$k] ?? 1e9)));
        }
        if ([$s['id'], $s['kind'], $s['hand']] !== [$got[$i]['id'], $got[$i]['kind'], $got[$i]['hand']]) {
            $off = 1e9;
        }
    }
    ok(count($got) === count($w['stars']) && $off < 1e-6, "the same stars as the page in week $week", $off);
}
$week = Stars::week();
$token = static function (int $ago, string $how = 'moves', ?int $w = null) use ($week): string {
    $text = implode('.', [bin2hex(random_bytes(16)), $w ?? $week, $how, time() - $ago]);
    return $text . '.' . Config::sign('round', $text);
};
$stars = Stars::of($week);
$caught = static fn(array $which) => array_map(static fn($s) => [$s['id'], (int) $s['from'] + 200], $which);
$most = Stars::count($week, $caught($stars));

$x = $new()->json('/api/top10/round', ['week' => $week, 'how' => 'moves']);
same(201, $x->status, 'a round');
same([422, 'token'], [$x->json('/api/top10', ['token' => $x->answer()['token'], 'name' => 'Kavi', 'caught' => $caught($stars)])->status, $x->answer()['error']], 'handed in before it can be over');
same(422, $new()->json('/api/top10/round', ['week' => $week + 1, 'how' => 'moves'])->status, 'a round of next week');
$t = $token(60);
$x = $new()->json('/api/top10', ['token' => $t, 'name' => 'Kavi', 'caught' => $caught(array_slice($stars, 0, 10))]);
same(200, $x->status, 'a fair round');
$fair = Stars::count($week, $caught(array_slice($stars, 0, 10)));
same([['name' => 'Kavi', 'points' => $fair]], $x->answer(), 'counted by the server');
same(422, $new()->json('/api/top10', ['token' => $t, 'name' => 'Kavi', 'caught' => $caught($stars)])->status, 'the same round twice');
$t = $token(60);
$all = atOnce(array_map(static fn() => $new(), range(1, 8)), static fn(Person $p) => $p->handle('POST', '/api/top10', json_encode(['token' => $t, 'name' => 'Racer', 'caught' => $caught($stars)]), ['Content-Type' => 'application/json']));
same(1, count(array_filter($all, static fn($p) => $p->status === 200)), 'one round 8 times at the same moment counts once');
same(422, $new()->json('/api/top10', ['token' => $token(601), 'name' => 'Late', 'caught' => []])->status, 'too late');
[$a, $b, $c, $d, $sig] = explode('.', $token(60));
same(422, $new()->json('/api/top10', ['token' => "$a.$b.taps.$d.$sig", 'name' => 'Fake', 'caught' => $caught($stars)])->status, 'a changed token');
same(422, $new()->json('/api/top10', ['week' => $week, 'how' => 'moves', 'name' => 'Fake', 'points' => 9999])->status, 'only a number, as before');
$x = $new()->json('/api/top10', ['token' => $token(60, 'taps'), 'name' => 'Cheat', 'points' => 9999, 'caught' => [...$caught($stars), ...$caught($stars), [999, 5000], [0, 29000]]]);
same($most, $x->answer()[0]['points'] ?? null, 'stars twice, stars that never were and a made-up number bring nothing');
same(422, $new()->json('/api/top10', ['token' => $token(60), 'name' => 'Odd', 'caught' => [['0', 'x']]])->status, 'caught things of a wrong kind');
same(0, Stars::count($week, [[5, 100], [6, 100]]), 'stars caught before they came');
$chilli = array_values(array_filter(Stars::of(1), static fn($s) => $s['kind'] === 'chilli'))[0];
same(0, Stars::count(1, [[$chilli['id'], $chilli['from'] + 100]]), 'never below zero');

foreach (['Kavi' => true, 'கவின்' => true, 'Akshit' => true, 'Shital' => true, 'Nazia' => true, 'Pornima' => true, "O'Neil" => true, 'Team 7' => true,
    'fuck' => false, 'F.u.c.k' => false, 'FUUUCKK' => false, 'b1tch' => false, 'big sh1t' => false, '9876543210' => false, '98 76 54 32' => false, 'a 98765 43' => false,
    'me@home.in' => false, 'kavi.com' => false, '<b>hi</b>' => false, '' => false, 'Thirteensigns' => false, 'புண்ட' => false, '12' => false] as $name => $may) {
    ok((Nickname::read((string) $name) !== null) === $may, ($may ? 'a good name: ' : 'refused as a name: ') . $name);
}
$t = $token(60);
$x = $new();
same([422, 'name'], [$x->json('/api/top10', ['token' => $t, 'name' => 'fuck', 'caught' => $caught($stars)])->status, $x->answer()['error']], 'a bad name');
same(200, $x->json('/api/top10', ['token' => $t, 'name' => 'Better', 'caught' => $caught(array_slice($stars, 0, 2))])->status, 'does not cost the round');
same(422, $new()->get('/api/top10?week=999&how=moves')->status, 'a week that is not there yet');
same(200, $new()->get("/api/top10?week=$week&how=taps")->status, 'the list for everybody');
Db::run("UPDATE top10 SET hidden = 1 WHERE name = 'Better'");
$new()->json('/api/top10', ['token' => $token(60), 'name' => 'BETTER', 'caught' => $caught($stars)]);
same(2, $rows('top10', "name = 'Better' AND hidden = 1"), 'a hidden name stays hidden when it plays again');
foreach (['９９９４４３９A' => null, 'க௯௯௯௪௪௩' => null] as $name => $want) {
    same($want, Nickname::read($name), "a phone number in other digits: $name");
}
Settings::save('top10', ['blocked' => ['xxx']] + Settings::get('top10'));
same(['Max', 'Alex', null], array_map(Nickname::read(...), ['Max', 'Alex', 'Xxx rated']), 'a blocked word of one letter does not block the letter');
