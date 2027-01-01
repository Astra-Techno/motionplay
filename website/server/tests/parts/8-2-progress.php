<?php
use Site\{Contract, Db, Retention, Settings};
use Site\V1\{Id, Join};

part('Joining progress');
foreach (Contract::file('progress')['cases'] as $case) {
    same($case['joined'], Join::docs($case['a'], $case['b']), $case['what']);
    same($case['joined'], Join::docs($case['b'], $case['a']), $case['what'] . ', the other way round');
    same(null, Join::wrong($case['a']) ?? Join::wrong($case['b']), $case['what'] . ': both are fine to send');
}
mt_srand(7);
$pick = static fn(array $of) => $of[mt_rand(0, count($of) - 1)];
// Few names and many clashes, more words and installations than may stay, numbers that are names.
$make = static function () use ($pick): array {
    $names = ['score', 'combo', '10', '9', 'level 2', 'a.b'];
    $some = static function (int $most, callable $one) use ($names, $pick): array {
        $out = [];
        for ($i = mt_rand(0, $most); $i > 0; $i--) {
            $out[$pick($names)] = $one();
        }
        return $out;
    };
    $doc = [
        'best' => $some(4, static fn() => $pick([0, -3, 7, 7.5, 7.0, 1e9])), 'low' => $some(4, static fn() => $pick([31.5, 29, 29.0, 0.25])),
        'set' => $some(2, static fn() => array_map(static fn() => 'w' . mt_rand(0, 300), range(1, mt_rand(1, 190)))),
        'count' => $some(3, static function () {
            $out = [];
            foreach (range(1, mt_rand(1, 50)) as $ignored) {
                $out[(string) mt_rand(1, 90)] = mt_rand(0, 12);
            }
            return $out;
        }),
        'prefs' => $some(4, static fn() => ['v' => $pick(['slow', 'fast', 'எளிது', '😀', '｡', true, false, 1, 10, 9, 0.5, '9']), 'at' => $pick(['2027-01-02T10:00:00Z', '2027-01-02T10:00:00.5Z', '2027-01-02T10:00:00.500Z', '2027-01-02T10:00:01Z', '2027-01-02T10:00:00.0Z'])]),
    ];
    return array_intersect_key($doc, array_flip(array_filter(array_keys($doc), static fn() => mt_rand(0, 4) > 0)));
};
$odd = ['order' => 0, 'twice' => 0, 'three' => 0, 'kept' => 0];
for ($i = 0; $i < 1500; $i++) {
    [$a, $b, $c] = [$make(), $make(), $make()];
    $ab = Join::json(Join::docs($a, $b));
    $odd['order'] += (int) ($ab !== Join::json(Join::docs($b, $a)));
    $odd['twice'] += (int) ($ab !== Join::json(Join::docs(Join::docs($a, $b), $b)) || $ab !== Join::json(Join::docs(json_decode($ab, true), $a)));
    $odd['three'] += (int) (Join::json(Join::docs(Join::docs($a, $b), $c)) !== Join::json(Join::docs($a, Join::docs($b, $c))) || Join::json(Join::docs(Join::docs($c, $a), $b)) !== Join::json(Join::docs(Join::docs($a, $b), $c)));
    $odd['kept'] += (int) (Join::wrong(json_decode($ab, true)) === 'invalid');
}
same(['order' => 0, 'twice' => 0, 'three' => 0, 'kept' => 0], $odd, '1500 by chance: any order, any number of times, and the result is fine to send again');
same('{"best":{"0":1,"1":2},"count":{"xp":{"0":5}}}', Join::json(Join::docs(['best' => ['0' => 1, '1' => 2], 'count' => ['xp' => ['0' => 5]]], [])), 'names that are digits stay names');
same('{}', Join::json(Join::docs(['best' => [], 'set' => ['x' => []]], [])), 'what is empty goes');
same(['v' => 'fast', 'at' => '2027-01-02T10:00:00.5Z'], Join::docs(['prefs' => ['p' => ['v' => 'slow', 'at' => '2027-01-02T10:00:00Z']]], ['prefs' => ['p' => ['v' => 'fast', 'at' => '2027-01-02T10:00:00.500Z']]])['prefs']['p'], 'half a second later is later');

foreach ([
    'an unknown part' => [['worst' => ['x' => 1]], 'invalid'], 'a text' => ['x', 'invalid'], 'a text as a score' => [['best' => ['x' => '12']], 'invalid'],
    'no number' => [['best' => ['x' => null]], 'invalid'], 'a far too big one' => [['best' => ['x' => 1e13]], 'invalid'],
    'a name with markup' => [['best' => ['<b>' => 1]], 'invalid'], 'a name of the language itself' => [['best' => ['__proto__' => 1]], 'invalid'],
    'a long name' => [['best' => [str_repeat('n', 41) => 1]], 'too_long'], 'too many names' => [['best' => array_fill_keys(array_map(static fn($i) => "n$i", range(1, 61)), 1)], 'too_long'],
    'too many words' => [['set' => ['x' => array_map(static fn($i) => "w$i", range(1, 201))]], 'too_long'], 'a word that is a text' => [['set' => ['x' => ['call me: 😀']]], 'invalid'],
    'a count below 0' => [['count' => ['xp' => ['tv' => -1]]], 'invalid'], 'a count without an installation' => [['count' => ['xp' => 5]], 'invalid'],
    'a choice without a time' => [['prefs' => ['x' => ['v' => 1]]], 'invalid'], 'a choice with more in it' => [['prefs' => ['x' => ['v' => 1, 'at' => '2027-01-01T00:00:00Z', 'who' => 'me']]], 'invalid'],
    'a list as a choice' => [['prefs' => ['x' => ['v' => [1], 'at' => '2027-01-01T00:00:00Z']]], 'invalid'],
    'too much of everything' => [['set' => array_fill_keys(array_map(static fn($i) => "n$i", range(1, 5)), array_map(static fn($i) => str_pad("w$i", 40, 'x'), range(1, 200)))], 'too_long'],
] as $what => [$doc, $why]) {
    same($why, Join::wrong($doc), "not taken: $what");
}

part('Progress of two devices');
$sync = static fn(App $a, array $items, array $done = []) => $a->ask('POST', 'progress/sync', ['profile' => $meena['id'], 'items' => $items, 'achievements' => $done]);
$x = $sync($tv, [['game' => 'skybound', 'data' => ['best' => ['score' => 40], 'count' => ['xp' => [$tv->install => 300]], 'prefs' => ['runner' => ['v' => 'man', 'at' => '2026-12-30T10:00:00Z']]]]],
    [['game' => 'skybound', 'code' => 'first-run', 'at' => '2026-12-30T10:00:00Z']]);
same([200, 1], [$x['status'], $x['items'][0]['version'] ?? null], 'the television sends');
ok(!isset($x['refused']), 'and nothing is refused');
same([$tv->install => 300], $x['items'][0]['data']['count']['xp'], 'it reads its own count under its own number');
$x = $sync($phone, [['game' => 'skybound', 'data' => ['best' => ['score' => 12, 'rally' => 9], 'count' => ['xp' => [$phone->install => 20]], 'prefs' => ['runner' => ['v' => 'woman', 'at' => '2026-12-31T10:00:00Z']]]]],
    [['game' => 'skybound', 'code' => 'first-run', 'at' => '2026-12-29T10:00:00Z']]);
$data = $x['items'][0]['data'];
same([['rally' => 9, 'score' => 40], 'woman', 2], [$data['best'], $data['prefs']['runner']['v'], $x['items'][0]['version']], 'the phone gets both joined');
same(320, array_sum($data['count']['xp']), 'the counts add up');
ok(!str_contains($phone->last->body, $tv->install), 'without the number of the television', $data['count']);
same('2026-12-29T10:00:00Z', $x['achievements'][0]['at'], 'an achievement has its first day');
$code = array_values(array_diff(array_keys($data['count']['xp']), [$phone->install]))[0];
$before = Db::value('SELECT data FROM player_progress WHERE player_id = (SELECT id FROM players WHERE public_id = ? AND customer_id = ?)', [$meena['id'], $asha]);
$x = $sync($phone, [['game' => 'skybound', 'data' => $data]]);
same([2, $before], [$x['items'][0]['version'], Db::value('SELECT data FROM player_progress WHERE player_id = (SELECT id FROM players WHERE public_id = ? AND customer_id = ?)', [$meena['id'], $asha])], 'sent once more: nothing changes, not even the version');
$sync($phone, [['game' => 'skybound', 'data' => ['count' => ['xp' => [$code => 1]]]]]);
same(300, $tv->ask('GET', "progress?profile={$meena['id']}")['items'][0]['data']['count']['xp'][$tv->install], 'one device cannot write the count of another one down');
$x = $sync($phone, [['game' => 'skybound', 'data' => ['prefs' => ['runner' => ['v' => 'robot', 'at' => '2040-01-01T00:00:00Z']]]]]);
same('woman', $x['items'][0]['data']['prefs']['runner']['v'], 'a clock that is years ahead does not win');

$x = $sync($tv, [
    ['game' => 'no-such-game', 'data' => ['best' => ['a' => 1]]], ['game' => 'cricket', 'data' => ['worst' => ['a' => 1]]], 'nonsense',
    ['game' => 'brain-jump', 'data' => ['best' => ['a' => 1]]],
], [['game' => 'cricket', 'code' => '<script>', 'at' => '2026-12-29T10:00:00Z']]);
same([['no-such-game', 'unknown_game'], ['cricket', 'invalid'], ['', 'unknown_game'], ['cricket', 'invalid']], array_map(array_values(...), $x['refused'] ?? []), 'what will not do is named');
same(['brain-jump', 'skybound'], array_column($x['items'], 'game'), 'and the rest is kept');
same(422, $sync($tv, array_fill(0, 101, []))['status'], 'far too many');
same(404, $tv->ask('POST', 'progress/sync', ['profile' => Id::make(), 'items' => []])['status'], 'a player that is not there');
same(413, $tv->ask('POST', 'progress/sync', ['profile' => $meena['id'], 'items' => [], 'x' => str_repeat('x', 400_000)])['status'], 'too large');

// Thirty requests of two devices at the very same time; each brings something that no other one has.
$jobs = [];
foreach (range(1, 15) as $i) {
    foreach ([$tv, $phone] as $k => $a) {
        $jobs[] = [$a, ['best' => ["s$i-$k" => $i], 'set' => ['beaten' => ["r$i-$k"]], 'count' => ['xp2' => [$a->install => $i * 10]]]];
    }
}
$people = array_map(static fn($i) => $new(), $jobs);
$at = 0;
$all = atOnce($people, static function (Person $p) use (&$at, $jobs, $meena): CurlHandle {
    [$a, $doc] = $jobs[$at++];
    $a = clone $a;
    $a->person = $p;
    return $a->handle('POST', 'progress/sync', ['profile' => $meena['id'], 'items' => [['game' => 'wall-volley', 'data' => $doc]]]);
});
same([200 => 30], array_count_values(array_map(static fn(Person $p): int => $p->status, $all)), 'two devices at once: every answer is fine');
$doc = array_column($tv->ask('GET', "progress?profile={$meena['id']}")['items'], null, 'game')['wall-volley'];
same([30, 30, 300, 30], [count($doc['data']['best']), count($doc['data']['set']['beaten']), array_sum($doc['data']['count']['xp2']), $doc['version']], 'and nothing of it is lost');

// The first progress of many new players at once: the database must not stop one of them for another.
$kids = [];
foreach (range(1, 24) as $i) {
    $a = new App($new(), customer("Kid$i"));
    $kids[] = [$a, $a->ask('POST', 'profiles', ['name' => "Kid $i", 'avatar' => 'fox'])['player']['id']];
}
$at = 0;
$all = atOnce(array_map(static fn(array $k) => $k[0]->person, $kids), static function (Person $p) use (&$at, $kids): CurlHandle {
    [$a, $id] = $kids[$at++];
    return $a->handle('POST', 'progress/sync', ['profile' => $id, 'items' => array_map(static fn($g) => ['game' => $g, 'data' => ['best' => ['score' => 5]]], ['cricket', 'skybound', 'ring-rivals'])]);
});
same([200 => 24], array_count_values(array_map(static fn(Person $p): int => $p->status, $all)), '24 families at once');

part('The history of rounds');
$round = static fn(array $with = []): array => $with + [
    'id' => Id::make(), 'game' => 'cricket', 'profile' => $own, 'startedAt' => gmdate('Y-m-d\TH:i:s\Z', time() - 600), 'endedAt' => gmdate('Y-m-d\TH:i:s\Z', time() - 480),
    'seconds' => 118, 'score' => 24, 'result' => 'completed', 'difficulty' => 'easy',
];
$queue = [$round(), $round(['profile' => null, 'score' => null, 'difficulty' => null, 'result' => 'left', 'seconds' => 0]), $round(['game' => 'skybound', 'profile' => $meena['id']])];
$x = $tv->ask('POST', 'game-sessions', ['items' => $queue]);
same([200, 3, 0, []], [$x['status'], $x['kept'], $x['twice'], $x['refused']], 'three rounds from the time without internet');
$x = $tv->ask('POST', 'game-sessions', ['items' => [...$queue, $queue[0], $round(['seconds' => 1])]]);
same([1, 4, []], [$x['kept'], $x['twice'], $x['refused']], 'the whole queue again with one new round: only that one counts');
$id = Id::make();
$all = atOnce(array_map($new, range(1, 10)), static function (Person $p) use ($tv, $round, $id): CurlHandle {
    $a = clone $tv;
    $a->person = $p;
    return $a->handle('POST', 'game-sessions', ['items' => [$round(['id' => $id])]]);
});
same(1, array_sum(array_map(static fn(Person $p): int => $p->answer()['kept'], $all)), 'the same round ten times at once counts once');
$ago = static fn(int $s): string => gmdate('Y-m-d\TH:i:s\Z', time() - $s);
foreach ([
    'id' => ['id' => 'x'], 'unknown_game' => ['game' => 'poker'], 'profile' => ['profile' => Id::make()], 'time' => ['endedAt' => $ago(-600)],
    'seconds' => ['seconds' => 122], 'result' => ['result' => 'won'], 'difficulty' => ['difficulty' => 'x'], 'score' => ['score' => '9 OR 1'], 'field' => ['video' => 'x'],
    'too_old' => ['startedAt' => $ago(91 * 86400), 'endedAt' => $ago(91 * 86400 - 120)],
] as $why => $with) {
    $bad1 = $round($with);
    same([0, [['id' => $bad1['id'], 'why' => $why]]], [($x = $tv->ask('POST', 'game-sessions', ['items' => [$bad1]]))['kept'], $x['refused']], "a round refused: $why");
}
foreach (['it ends before it starts' => [$ago(100), $ago(200), 0, 'time'], 'longer than four hours' => [$ago(20000), $ago(100), 14401, 'seconds'], 'below 0' => [$ago(200), $ago(100), -1, 'seconds'],
    'no time at all' => ['yesterday', $ago(100), 5, 'time']] as $what => [$s, $e, $n2, $why]) {
    same($why, $tv->ask('POST', 'game-sessions', ['items' => [$round(['startedAt' => $s, 'endedAt' => $e, 'seconds' => $n2])]])['refused'][0]['why'] ?? null, "a round refused: $what");
}
same('profile', $tv->ask('POST', 'game-sessions', ['items' => [$round(['profile' => (string) $other->ask('POST', 'profiles', ['name' => 'Kid', 'avatar' => 'owl'])['player']['id']])]])['refused'][0]['why'] ?? null, 'a round with somebody else\'s player');
same(422, $tv->ask('POST', 'game-sessions', ['items' => array_map(static fn() => $round(), range(1, 51))])['status'], 'more than 50');
Db::run("UPDATE games SET enabled = 0 WHERE id = 'cricket'");
same(1, $tv->ask('POST', 'game-sessions', ['items' => [$round()]])['kept'], 'a round of a game that was switched off meanwhile counts');
same(200, $sync($tv, [['game' => 'cricket', 'data' => ['best' => ['runs' => 30]]]])['status'], 'and its progress is kept');
Db::run("UPDATE games SET enabled = 1 WHERE id = 'cricket'");
$x = $tv->ask('GET', 'game-sessions?per=2&page=2');
same([2, 2, 2, $rows('play_sessions', 'customer_id = ?', [$asha])], [count($x['items']), $x['page'], $x['per'], $x['total']], 'the history by pages');
same(0, $other->ask('GET', 'game-sessions')['total'], 'each account sees its own');
same(200, $tv->ask('GET', 'game-sessions?per=1%20OR%201&page[]=x')['status'], 'nonsense for a page');

part('A player goes');
Settings::forget();
$n1 = $rows('play_sessions', 'customer_id = ?', [$asha]);
// A game leaving the catalogue, or the yearly tidying up, takes nobody's progress.
Retention::run();
ok($rows('player_progress') >= 4, 'tidying up leaves the progress alone');
same(true, $tv->ask('DELETE', "profiles/$own")['deleted'] ?? null, 'deleted');
same([$n1, 0], [$rows('play_sessions', 'customer_id = ?', [$asha]), $rows('players', 'public_id = ? AND customer_id = ?', [$own, $asha])], 'the rounds stay in the history');
$tv->ask('DELETE', "profiles/{$meena['id']}");
same([0, 0], [$rows('player_progress', 'player_id NOT IN (SELECT id FROM players)'), $rows('player_achievements')], 'the progress goes along');
same([null], array_values(array_unique(array_column($tv->ask('GET', 'game-sessions')['items'], 'profile'))), 'without the name');
