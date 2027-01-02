<?php
use Site\{Db, Retention, Settings};
use Site\V1\{AppSettings, Customers, Feedback, Figures, Id};

part('Feedback: what anybody may send');
AppSettings::forget();
$say = static fn(array $with = []): array => array_filter($with + ['id' => Id::make(), 'kind' => 'rating', 'rating' => 4], static fn($v) => $v !== null);
$send = static fn(App $a, array $with = []): array => $a->ask('POST', 'feedback', $say($with));
$reader = customer("Reader");
[$hers, $his, $guest] = [new App($new(), $reader), new App($new(), customer("Stranger")), new App($new())];
$one = Id::make();
$x = $send($guest, ['id' => $one, 'game' => 'cricket', 'category' => 'tracking', 'words' => "  It lost me.\n\n\n\nTwice. ", 'details' => ['fps' => 41, 'tier' => 'low', 'error' => 'TypeError']]);
same([200, false], [$x['status'], $x['twice']], 'a guest, without an account');
$row = Db::row('SELECT * FROM feedback WHERE public_id = ?', [$one]);
same([null, 4, 'cricket', "It lost me.\n\nTwice.", 'new', 'android-tv', '1.4', '{"fps":41,"tier":"low","error":"TypeError"}'], [$row['customer_id'], (int) $row['rating'], $row['game_id'], $row['words'], $row['state'], $row['device_kind'], $row['app_version'], $row['details']], 'as it was sent, and of nobody');
ok(!str_contains((string) json_encode($row), $guest->install) && !str_contains((string) json_encode($row), Site\Config::sign('install', $guest->install)), 'nothing of it points to the installation');
same([200, true, 1], [($x = $send($guest, ['id' => $one]))['status'], $x['twice'], $rows('feedback', 'public_id = ?', [$one])], 'sent once more by the queue: kept once');
foreach ([
    'no number' => [['id' => 'x'], 'id'], 'no kind' => [['kind' => null], 'kind'], 'a kind that is not there' => [['kind' => 'complaint'], 'kind'], 'a list as a kind' => [['kind' => ['rating']], 'kind'],
    'no stars' => [['rating' => null], 'rating'], 'six stars' => [['rating' => 6], 'rating'], 'stars in words' => [['rating' => '5'], 'rating'], 'half a star' => [['rating' => 2.5], 'rating'],
    'a game that is not there' => [['game' => 'poker'], 'game'], 'a subject that is not there' => [['category' => 'politics'], 'category'],
    'a problem without words' => [['kind' => 'problem', 'rating' => null], 'words'], 'too long' => [['words' => str_repeat('அ', 1001)], 'words'], 'words as a list' => [['words' => ['x']], 'words'],
    'a picture among the details' => [['details' => ['picture' => 'data:image/png;base64,AAAA']], 'details'], 'a name as an error' => [['details' => ['error' => 'Meena at home']], 'details'], 'details as a word' => [['details' => 'all'], 'details'],
] as $what => [$with, $field]) {
    $x = $send($guest, $with);
    same([422, true], [$x['status'], isset($x['fields'][$field])], "refused: $what", $x);
}
same(1, $rows('feedback'), 'none of them was kept');
same([401, 'sign_in'], [($x = $send($guest, ['answer' => true]))['status'], $x['error']], 'a guest cannot be answered');
same(413, $send($guest, ['words' => str_repeat('x', 9000)])['status'], 'too large');

part('Feedback: children');
$kid = Id::make();
same(422, $send($hers, ['child' => true, 'answer' => true])['status'], 'a child does not ask for an answer: a grown-up does');
$send($hers, ['id' => $kid, 'child' => true, 'rating' => 5, 'words' => 'I am Meena from Salem', 'details' => ['fps' => 30]]);
$row = Db::row('SELECT * FROM feedback WHERE public_id = ?', [$kid]);
same([5, '', null, '', '{}', '00:00:00'], [(int) $row['rating'], $row['words'], $row['customer_id'], $row['app_version'], $row['details'], substr($row['created_at'], 11)], 'only the stars and the day');

part('Feedback: with an account');
$help = Id::make();
$send($hers, ['kind' => 'idea', 'rating' => null, 'words' => 'Badminton please']);
same(0, $rows('feedback', 'customer_id IS NOT NULL'), 'signed in, but no answer wanted: it belongs to nobody');
same(200, $send($hers, ['id' => $help, 'kind' => 'problem', 'rating' => null, 'category' => 'camera', 'words' => 'The camera stays black', 'answer' => true])['status'], 'asks for an answer');
$mine = $hers->ask('GET', 'account/feedback');
same([1, $help, 'sent', 0], [count($mine['items']), $mine['items'][0]['id'], $mine['items'][0]['state'], $mine['unread']], 'it stands in their list');
same([], $his->ask('GET', 'account/feedback')['items'], 'in nobody else\'s');
foreach ([['GET', ''], ['POST', '/reply'], ['POST', '/close']] as [$how, $end]) {
    same(404, $his->ask($how, "account/feedback/$help$end", ['words' => 'x'])['status'], "somebody else's: $how $end");
    same(401, $guest->ask($how, "account/feedback/$help$end", ['words' => 'x'])['status'], "a guest: $how $end");
}

part('Feedback: the team works on it');
$id = (int) Db::value('SELECT id FROM feedback WHERE public_id = ?', [$help]);
same([403, 403], [$agent->get('/admin/?p=feedback')->status, $agent->get("/admin/?p=feedback-item&id=$id")->status], 'a team member may not');
same([200, 200, 200], [$owner->get('/admin/?p=feedback')->status, $owner->get("/admin/?p=feedback-item&id=$id")->status, $owner->get('/admin/?p=feedback-figures')->status], 'the owner may');
ok(str_contains($owner->get('/admin/?p=feedback&state=new&category=camera&text=black')->body, 'The camera stays black'), 'found by state, subject and words');
ok(!str_contains($owner->get('/admin/?p=feedback&category=voice')->body, 'The camera stays black'), 'and not where it does not belong');
same(200, $owner->get("/admin/?p=feedback&text=%25'%3B--&kind[]=x&rating=9&owner=abc")->status, 'odd filters do no harm');
$page = "/admin/?p=feedback-item&id=$id";
$boss = (int) Db::value("SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1");
$aid = (int) Db::value("SELECT id FROM users WHERE role = 'agent' ORDER BY id LIMIT 1");
same(303, $owner->send($page, ['do' => 'feedback-work', 'id' => $id, 'state' => 'new', 'owner' => $boss, 'issue' => 'https://github.com/x/y/issues/1'])->status, 'given to somebody');
same(['assigned', $boss], array_values(Db::row('SELECT state, owner_id FROM feedback WHERE id = ?', [$id])), 'then it counts as assigned');
foreach (['a state that is not there' => ['state' => 'lost'], 'somebody who may not' => ['owner' => $aid], 'a link that runs something' => ['issue' => 'javascript:alert(1)'], 'a link without https' => ['issue' => 'http://x.test/1']] as $what => $with) {
    same(422, $owner->send($page, $with + ['do' => 'feedback-work', 'id' => $id, 'state' => 'planned', 'owner' => $boss, 'issue' => ''])->status, "refused: $what");
}
$letters = static fn(): int => $rows('mails', "kind = 'account' AND subject LIKE '%your message%'");
$before = $letters();
$secret = 'Their box is the cheap one <script>alert(1)</script>';
same(303, $owner->send($page, ['do' => 'feedback-note', 'id' => $id, 'words' => $secret])->status, 'a note');
same($before, $letters(), 'of which the customer hears nothing');
same(303, $owner->send($page, ['do' => 'feedback-answer', 'id' => $id, 'words' => "Please allow the camera.\nThen start again."])->status, 'an answer');
same($before + 1, $letters(), 'a mail says that there is one');
ok(!str_contains((string) Db::value("SELECT words FROM mails WHERE kind = 'account' ORDER BY id DESC LIMIT 1"), 'allow the camera'), 'but not what it says');
$owner->send($page, ['do' => 'feedback-answer', 'id' => $id, 'words' => 'And tell us if it helped.']);
same($before + 1, $letters(), 'no second mail before they have looked');
ok(!str_contains($owner->get($page)->body, '<script>alert'), 'markup in a note is only text');
$list = $hers->ask('GET', 'account/feedback');
same([1, true, 'working'], [$list['unread'], $list['items'][0]['unread'], $list['items'][0]['state']], 'the app shows that there is news');
$x = $hers->ask('GET', "account/feedback/$help");
same(['team', 'team'], array_column($x['item']['answers'], 'by'), 'both answers are there');
ok(!str_contains($hers->last->body, 'cheap one') && !str_contains($hers->last->body, 'github.com') && !str_contains($hers->last->body, 'Olivia'), 'never the note, the issue, or who wrote it');
same(0, $hers->ask('GET', 'account/feedback')['unread'], 'read');
$owner->send($page, ['do' => 'feedback-work', 'id' => $id, 'state' => 'resolved', 'owner' => $boss, 'issue' => '']);
same([$before + 2, 'solved', 1], [$letters(), $hers->ask('GET', 'account/feedback')['items'][0]['state'], $hers->ask('GET', 'account/feedback')['unread']], 'solved: they hear of it');
$x = $hers->ask('POST', "account/feedback/$help/reply", ['words' => 'Still black']);
same([200, 'sent', 'customer'], [$x['status'], $x['item']['state'], end($x['item']['answers'])['by']], 'whoever writes again opens it again');
same(422, $hers->ask('POST', "account/feedback/$help/reply", ['words' => ' '])['status'], 'an empty one');
same('closed', $hers->ask('POST', "account/feedback/$help/close", [])['item']['state'], 'the customer closes it');
$lone = (int) Db::value('SELECT id FROM feedback WHERE customer_id IS NULL LIMIT 1');
same(422, $owner->send("/admin/?p=feedback-item&id=$lone", ['do' => 'feedback-note', 'id' => $lone, 'words' => ''])->status, 'an empty note');
same(422, $owner->ask('POST', "/admin/?p=feedback-item&id=$lone", ['t' => $token2($owner), 'do' => 'feedback-answer', 'id' => $lone, 'words' => 'Hello'])->status, 'nobody to answer');
same(403, $owner->ask('POST', $page, ['do' => 'feedback-note', 'id' => $id, 'words' => 'x'])->status, 'without the form\'s token');
same([403, 403], [$agent->ask('POST', $page, ['t' => $token2($agent), 'do' => 'feedback-note', 'id' => $id, 'words' => 'x'])->status, $agent->ask('POST', $page, ['t' => $token2($agent), 'do' => 'feedback-export'])->status], 'nor somebody whose role does not include it');

part('Feedback: as a table, and together');
$send($guest, ['rating' => 1, 'game' => 'skybound', 'category' => 'difficulty', 'words' => '=HYPERLINK("http://x.test")']);
$owner->send('/admin/?p=feedback', ['do' => 'feedback-export', 'text' => 'HYPERLINK']);
ok($owner->status === 200 && str_contains($owner->body, "'=HYPERLINK") && !str_contains($owner->body, 'camera stays black'), 'the export has what was filtered, and no formula runs', $owner->body);
same(1, $rows('audit', "what = 'exported feedback'"), 'and is in the activity log');
ok(!str_contains((string) Db::value("SELECT words FROM audit WHERE what = 'exported feedback'"), 'HYPERLINK'), 'without what was searched for');
Db::run('DELETE FROM feedback WHERE customer_id IS NULL');
$put = static fn(array $with) => Db::insert('feedback', $with + ['public_id' => Id::make(), 'kind' => 'rating', 'words' => '', 'created_at' => Db::now(), 'updated_at' => Db::now()]);
foreach ([1, 2, 2, 5, 5] as $stars) {
    $put(['rating' => $stars, 'game_id' => 'cricket', 'category' => 'tracking']);
}
$put(['rating' => 5, 'game_id' => 'skybound']);
$put(['rating' => 5, 'game_id' => 'skybound', 'created_at' => Db::now(-40 * 86400)]);
$s = Feedback::sums(Settings::today(-6), Settings::today());
same([7, 6, 3, 3.3, [1 => 1, 2, 0, 0, 3]], [$s['n'], $s['rated'], $s['low'], $s['average'], $s['stars']], 'the sums');
same([['cricket', 3.0], ['skybound', null]], array_values(array_map(static fn($r) => [$r['part'], $r['average']], array_filter($s['games'], static fn($r) => $r['part'] !== ''))), 'an average from five ratings on');
same([['cricket', 'tracking', 3]], array_map(static fn($r) => [$r['game'], $r['category'], $r['n']], $s['often']), 'what comes again and again');
ok(str_contains($owner->get('/admin/?p=feedback-figures&time=7')->body, 'too few'), 'the page says so');

part('Feedback: switched off, limits, and how long it stays');
$off = Db::insert('app_config', ['value' => '{"feedback_enabled":false}', 'created_at' => Db::now()]);
same([403, 'feedback_off', 200], [($x = $send($guest))['status'], $x['error'], $hers->ask('GET', 'account/feedback')['status']], 'nothing is taken; earlier answers can still be read');
Db::run('DELETE FROM app_config WHERE version = ?', [$off]);
$much = new App($new());
foreach (range(1, 20) as $i) {
    Site\Limit::count('feedback-install', Site\Config::sign('install', $much->install), 86400);
}
same(429, $send($much)['status'], 'too often');
$copy = Customers::export($reader);
same([$help, 3], [$copy['feedback'][0]['id'] ?? null, count($copy['feedback'][0]['answers'] ?? [])], 'it is in the copy of their data');
ok(!str_contains((string) json_encode($copy), 'cheap one'), 'without the team\'s notes');
$old = $put(['rating' => 3, 'updated_at' => gmdate('Y-m-d H:i:s', strtotime('-25 months'))]);
same([1, 0], [Retention::run()['feedback'], $rows('feedback', 'id = ?', [$old])], 'two years without anything new: gone');
$same = array_diff_key(Db::row('SELECT * FROM customers WHERE id = ?', [$reader]), ['id' => 1]);
$gone = Db::insert('customers', ['public_id' => Id::make(), 'email' => 'gone@example.test', 'email_key' => 'gone@example.test'] + $same);
$f = $put(['kind' => 'help', 'customer_id' => $gone, 'words' => 'My number is 98']);
Db::insert('feedback_words', ['feedback_id' => $f, 'by_whom' => 'note', 'words' => 'x', 'created_at' => Db::now()]);
Customers::delete($gone, 'self');
same([0, 0], [$rows('feedback', 'id = ?', [$f]), $rows('feedback_words', 'feedback_id = ?', [$f])], 'an account that is deleted takes its messages along');

part('New figures: visits, rounds and the voice');
Db::run('DELETE FROM usage_events');
Db::run('DELETE FROM usage_days');
$t = gmdate('Y-m-d\TH:i:s\Z', time() - 90);
$ev = static fn(string $type, array $data, ?string $game = null): array => ['id' => Id::make(), 'type' => $type, 'at' => $t, 'data' => $data] + ($game === null ? [] : ['game' => $game]);
$x = (new App($new()))->ask('POST', 'analytics/batch', ['consent' => true, 'items' => [
    $ev('game_started', ['nth' => 1, 'difficulty' => 'easy'], 'cricket'), $ev('game_started', ['nth' => 2, 'difficulty' => 'hard'], 'cricket'), $ev('game_started', ['nth' => 10], 'cricket'),
    $ev('game_completed', ['seconds' => 30, 'paused' => 5, 'pauses' => 1], 'cricket'), $ev('game_completed', ['seconds' => 40], 'cricket'), $ev('game_left', ['seconds' => 900, 'exit' => 'camera_lost'], 'cricket'),
    $ev('app_session', ['active' => 300, 'away' => 20, 'rounds' => 3, 'end' => 'closed']), $ev('app_session', ['active' => 60, 'end' => 'unknown']),
    $ev('voice_switched', ['to' => 'on', 'lang' => 'ta', 'engine' => 'app']),
    $ev('voice_used', ['result' => 'done', 'command' => 'PAUSE_GAME', 'lang' => 'ta', 'ms' => 200]), $ev('voice_used', ['result' => 'done', 'command' => 'GO_HOME', 'lang' => 'en', 'ms' => 400]), $ev('voice_used', ['result' => 'unknown', 'lang' => 'en']),
]]);
same([200, 12, []], [$x['status'], $x['kept'], $x['refused']], 'all kinds are taken');
$x = (new App($new()))->ask('POST', 'analytics/batch', ['consent' => true, 'items' => [$ev('voice_used', ['result' => 'unknown', 'said' => 'call my mother']), $ev('voice_used', ['result' => 'done', 'command' => 'call my mother']), $ev('game_left', ['exit' => 'bored'], 'cricket')]]);
same([0, 3], [$x['kept'], count($x['refused'])], 'what was said never is');
$f = Figures::all(Settings::today(-1), Settings::today());
same([40, ['again' => 2, 'of' => 3], ['camera_lost' => 1], ['easy' => 1, 'hard' => 1]], [$f['median'], $f['again'], $f['exits'], $f['hard']], 'the usual length, again, why, how hard');
same([2, 360], [$f['visits'], $f['appTime']], 'visits and time');
same([3, 2, 300, 1, ['PAUSE_GAME', 'GO_HOME']], [$f['voice']['of'], $f['voice']['done'], $f['voice']['ms'], $f['voice']['on'], array_reverse(array_keys($f['voice']['said']))], 'the voice');
same(null, $f['before']['sessions'], 'nothing in the time before is no data, not 0');
ok(str_contains($owner->get('/admin/?p=figures&time=90')->body, 'Voice control'), 'the page shows it');
