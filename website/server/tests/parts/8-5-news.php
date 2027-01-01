<?php
use Site\{Db, Settings};
use Site\V1\{Id, News};

part('Writing an announcement');
$d = static fn(int $ago): string => Settings::today(-$ago);
Db::run("INSERT INTO cohorts (code, name, rule, created_at) VALUES ('growth-testers', 'Testers', '{}', ?)", [Db::now()]);
$form = ['kind' => 'game', 'title_en' => 'A new game', 'words_en' => "Two lines\nof text", 'title_ta' => 'புதிய விளையாட்டு', 'words_ta' => 'இப்போது கிடைக்கிறது.', 'from_day' => $d(1), 'from_time' => '09:30', 'enabled' => '1'];
$owner->send('/admin/?p=news-item', ['do' => 'news-look', 'devices' => ['android-tv']] + $form);
same([200, 0], [$owner->status, $rows('announcements')], 'looking at it first keeps nothing');
ok(str_contains($owner->body, 'It is not saved yet') && str_contains($owner->body, "Two lines<br>\nof text") && str_contains($owner->body, 'புதிய விளையாட்டு</h3>') && str_contains($owner->body, 'For: Android TV.'), 'it shows both languages and whom it is for');
ok((bool) preg_match('/value="android-tv" checked/', $owner->body) && str_contains($owner->body, 'value="A new game"'), 'and the form still holds what was typed');
$owner->send('/admin/?p=news-item', ['do' => 'news-save'] + $form);
same(303, $owner->status, 'saved');
$row = Db::row('SELECT * FROM announcements');
same([$form['title_ta'], 1, 0, null, $d(1) . ' 09:30'], [$row['title_ta'], (int) $row['enabled'], (int) $row['critical'], $row['ends_at'], Settings::time($row['starts_at'], 'Y-m-d H:i')], 'as typed, in the owner\'s time');
same(1, $rows('audit', "what = 'announcement added'"), 'in the activity log');
foreach ([
    'no title' => ['title_en' => ''], 'half the Tamil' => ['words_ta' => ''], 'too long' => ['words_en' => str_repeat('x', 401)], 'no such kind' => ['kind' => 'mail'], 'a version in words' => ['version_from' => 'new'],
    'versions the wrong way round' => ['version_from' => '1.10', 'version_to' => '1.9'], 'the end first' => ['to_day' => $d(2)], 'no date' => ['to_day' => '2027-13-01'], 'no time' => ['from_time' => '25:00'],
    'a group that is not there' => ['cohorts' => ['nobody']], 'a device as a list' => ['devices' => [['x']]],
] as $what => $with) {
    same(422, $owner->send('/admin/?p=news-item', ['do' => 'news-save'] + $with + $form)->status, "refused: $what");
}
same(1, $rows('announcements'), 'none of them was kept');
$evil = '<script>alert(1)</script>"\'><img src=x onerror=alert(1)>';
$owner->send('/admin/?p=news-item', ['do' => 'news-save', 'title_en' => $evil, 'words_en' => "$evil'); DROP TABLE announcements; --", 'title_ta' => $evil, 'words_ta' => $evil] + $form);
same(303, $owner->status, 'markup and SQL are only text');
$id = (int) Db::value('SELECT MAX(id) FROM announcements');
foreach (['news', "news-item&id=$id"] as $p) {
    $owner->get("/admin/?p=$p");
    ok($owner->status === 200 && !str_contains($owner->body, '<script>alert') && !str_contains($owner->body, '<img') && str_contains($owner->body, '&lt;script&gt;alert'), "page $p shows it harmless");
}
$guest = new App($new());
$x = $guest->ask('GET', 'announcements');
same([$evil, 2], [$x['items'][0]['title'] ?? null, count($x['items'] ?? [])], 'the app gets the text as it is');
ok(!str_contains($guest->last->body, '<script>'), 'in a form that no browser takes for markup');
Db::run('DELETE FROM announcements WHERE id = ?', [$id]);
$id = (int) $row['id'];
$owner->send('/admin/?p=news', ['do' => 'news-on', 'id' => $id, 'on' => '0']);
same([303, []], [$owner->status, $guest->ask('GET', 'announcements')['items']], 'switched off: nobody gets it');
$owner->send('/admin/?p=news', ['do' => 'news-on', 'id' => $id, 'on' => '1']);
same(1, count($guest->ask('GET', 'announcements')['items']), 'and on again');
same([404, 404], [$owner->get('/admin/?p=news-item&id=999999')->status, $owner->send('/admin/?p=news', ['do' => 'news-on', 'id' => 999999, 'on' => '1'])->status], 'one that is not there');
foreach ([[$manager, 'a manager'], [$agent, 'a team member']] as [$p, $who]) {
    same([403, 403, 403], [$p->get('/admin/?p=news')->status, $p->get("/admin/?p=news-item&id=$id")->status, $p->ask('POST', '/admin/?p=news', ['t' => $token2($p), 'do' => 'news-on', 'id' => $id, 'on' => '0'])->status], "$who may not");
}
same(403, $owner->ask('POST', '/admin/?p=news', ['do' => 'news-on', 'id' => $id, 'on' => '0'])->status, 'without the form\'s token');
same(1, (int) Db::value('SELECT enabled FROM announcements WHERE id = ?', [$id]), 'nothing of that changed it');

part('Who gets an announcement');
Db::run('DELETE FROM announcements');
$tell = static function (string $title, array $audience = [], array $with = []): void {
    Db::insert('announcements', $with + [
        'public_id' => Id::make(), 'kind' => 'game', 'title_en' => $title, 'words_en' => 'Words', 'audience' => json_encode($audience), 'enabled' => 1,
        'starts_at' => Db::now(-3600), 'created_at' => Db::now(), 'updated_at' => Db::now(),
    ]);
};
$gets = static function (App $a): array {
    $t = array_column($a->ask('GET', 'announcements')['items'], 'title');
    sort($t);
    return $t;
};
$tell('all');
$tell('new', ['versions' => ['from' => '1.10', 'to' => '']]);
$tell('old', ['versions' => ['from' => '', 'to' => '1.9']]);
$tell('tv', ['devices' => ['android-tv', 'android-tv-box']]);
$tell('off', [], ['enabled' => 0]);
$tell('later', [], ['starts_at' => Db::now(3600)]);
$tell('over', [], ['ends_at' => Db::now(-1)]);
$app = new App($new());
foreach ([['1.9', 'android-tv', ['all', 'old', 'tv']], ['1.10', 'android-phone', ['all', 'new']], ['', 'desktop-browser', ['all', 'new']], ['1.4', 'android-tv-box', ['all', 'old', 'tv']]] as [$v, $k, $want]) {
    [$app->version, $app->kind] = [$v, $k];
    same($want, $gets($app), "version '$v' on $k");
}
Db::run('DELETE FROM announcements');
$tell('tamil', ['langs' => ['ta']], ['title_ta' => 'தமிழ்', 'words_ta' => 'சொற்கள்']);
$tell('english only', []);
$app->lang = 'ta';
same([['english only', 'Words'], ['தமிழ்', 'சொற்கள்']], (static function ($x) { sort($x); return array_map(static fn($i) => [$i['title'], $i['words']], $x); })(array_map(static fn($i) => ['title' => $i['title'], 'words' => $i['words']], $app->ask('GET', 'announcements')['items'])), 'in Tamil, and in English where there is no Tamil');
$app->lang = 'en';
same(['english only'], $gets($app), 'the one for Tamil players does not come in English');

Db::run('DELETE FROM announcements');
$yes = customer('Yes', ['marketing' => 1]);
$no = customer('No', ['marketing' => 0]);
Db::run("INSERT INTO cohort_members (cohort_id, customer_id, source, created_at) SELECT id, ?, 'admin', ? FROM cohorts WHERE code = 'growth-testers'", [$no, Db::now()]);
$tell('offer', [], ['kind' => 'promotion']);
$tell('testers', ['cohorts' => ['growth-testers']]);
$tell('free plan', ['plans' => ['free']]);
$tell('plans', [], ['kind' => 'subscription']);
same(['offer'], $gets(new App($new())), 'a guest: no groups and no plans');
same(['free plan', 'offer'], $gets(new App($new(), $yes)), 'a customer who wants offers');
same(['free plan', 'testers'], $gets(new App($new(), $no)), 'one who said no gets no offer, but the rest');
same(['offer'], $gets(new App($new(), $no, -5)), 'an old token is a guest, not an error');
Db::insert('app_config', ['value' => '{"subscription_enabled":true}', 'created_at' => Db::now()]);
same(['offer', 'plans'], $gets(new App($new())), 'what is about plans comes only when there are plans');
Db::run('DELETE FROM app_config WHERE value = ?', ['{"subscription_enabled":true}']);

Db::run('DELETE FROM announcements');
foreach (range(1, 7) as $i) {
    $tell("n$i", [], ['starts_at' => Db::now(-60 * $i)]);
}
$tell('critical', [], ['critical' => 1, 'starts_at' => Db::now(-90000)]);
same(['critical', 'n1', 'n2', 'n3', 'n4'], array_column($app->ask('GET', 'announcements')['items'], 'title'), 'the critical one first, then the newest, five at most');

foreach (['announcements', 'customers', 'usage_events', 'usage_active', 'usage_days'] as $table) {
    Db::run("DELETE FROM $table");
}
Db::run("DELETE FROM cohorts WHERE code = 'growth-testers'");
$write($config);
usleep(100000);
