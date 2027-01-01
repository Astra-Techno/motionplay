<?php
use Site\{Db, Settings};
use Site\V1\{AppSettings, Cohorts, Customers, Entitlements, Games, Grants, Id};

/*
 * The second security review: the pages and endpoints about customers, which were written after the
 * first one (docs/account-growth-platform/SECURITY_REVIEW.md).
 */
Db::run('DELETE FROM limits');
AppSettings::forget();
Entitlements::forget();
$write($on);
usleep(100_000);
[$chief] = $staff('Kavi', 'owner', true);
[$p, $id, $mail] = $member();
$number = (string) Db::value('SELECT public_id FROM customers WHERE id = ?', [$id]);
$desk9 = "/admin/?p=customer&id=$id";
$chief->get($desk9);
same(200, $chief->status, 'an owner after the second step sees a customer');
$t9 = $token($chief);
$json9 = ['X-Form-Token' => $t9, 'X-HTTP-Method-Override' => 'PATCH', 'Content-Type' => 'application/json'];

part('Security: many of the team at the very same moment');
/** The same request eight times at once, out of eight windows. @return array<int,int> status => how often */
$eight = static function (string $path, array|string $data, array $head = []) use ($chief): array {
    $windows = array_map(static function () use ($chief): Person {
        $w = new Person($chief->address);
        $w->cookies = $chief->cookies;
        return $w;
    }, range(1, 8));
    $states = array_count_values(array_map(static fn(Person $w): int => $w->status, atOnce($windows, static fn(Person $w) => $w->handle('POST', $path, $data, $head))));
    ksort($states);
    return $states;
};
$form9 = ['t' => $t9, 'id' => $id, 'why' => 'At once'];
$logged = static fn(string $what): int => $rows('audit', 'what = ? AND about = ?', [$what, "customer $number"]);
$eight($desk9, ['do' => 'customer-pause'] + $form9);
same([1, 1], [$logged('paused a customer'), $rows('mails', "customer_id = ? AND subject LIKE '%paused%'", [$id])], 'paused eight times at once: one line in the log, one mail');
$eight($desk9, ['do' => 'customer-open'] + $form9);
same(1, $logged('opened a customer\'s account again'), 'and opened once');
// One meeting of eight can miss the gap, so several devices.
foreach (range(1, 6) as $i) {
    $byMail($player(), $mail);
    $later(61);
}
$there = array_column(Db::rows('SELECT public_id FROM customer_devices WHERE customer_id = ? AND revoked_at IS NULL', [$id]), 'public_id');
$answers = array_map(static fn(string $d): array => $eight($desk9, ['do' => 'customer-device', 'device' => $d] + $form9), $there);
same([array_fill(0, count($there), [303 => 1, 404 => 7]), count($there)], [$answers, $logged('removed a customer\'s device')], 'each device is removed once, and is in the log once');
ok(count($there) >= 6, 'with enough devices to say so', $there);
$gift = Grants::give(['customer' => $id], ['type' => 'all_games', 'kind' => 'complimentary', 'endsAt' => Id::time(Db::now(86400))], ['id' => null, 'name' => 'x', 'email' => 'x']);
$eight($desk9, ['do' => 'customer-take-back', 'grant' => $gift] + $form9);
same(1, $logged('took access back'), 'a present is taken back once');
$stamp = Games::stamp(Games::find('cricket'));
$order = Games::find('cricket')['order'];
same(1, $eight('/api/v1/admin/games/cricket', json_encode(['order' => 77, 'stamp' => $stamp]), $json9)[200] ?? 0, 'of eight changes to one game from the same page, one is made');
Db::run("UPDATE games SET position = ? WHERE id = 'cricket'", [$order]);
Games::forget();
same(1, $eight('/api/v1/admin/settings', json_encode(['settings' => ['all_games_free' => false], 'sure' => true, 'version' => AppSettings::version()]), $json9)[200] ?? 0, 'and one to the settings');
AppSettings::forget();
AppSettings::change(['all_games_free' => true], ['id' => null, 'name' => 'x', 'email' => 'x'], '', true);

part('Security: limits and odd values at the team\'s pages');
$states = array_count_values(array_map(static fn(): int => $chief->ask('POST', $desk9, ['do' => 'customer-export'] + $form9)->status, range(1, 32)));
same([[200 => 30, 429 => 2], 30], [$states, $logged('exported a customer\'s data')], 'thirty exports an hour for one person, each in the log');
Db::run('DELETE FROM limits');
foreach (['%00', 'a%00b', '%ff%fe', '2027-01-01%00', '99999999999999999999', '-1', '%F0%9F%98%80'] as $odd) {
    $states = [];
    foreach (['find', 'status', 'plan', 'cohort', 'from', 'to', 'sort', 'page', 'per'] as $k) {
        foreach (['customers', 'analytics', 'audit-logs'] as $what) {
            $states["$what $k"] = $chief->get("/api/v1/admin/$what?$k=$odd")->status;
        }
        $states["the page, $k"] = $chief->get("/admin/?p=customers&$k=$odd")->status;
        $states["figures, $k"] = $chief->get("/admin/?p=figures&time=own&$k=$odd")->status;
    }
    same([], array_filter($states, static fn(int $s): bool => $s >= 500), "nothing breaks with $odd");
}
$give9 = static fn(array $more): array => (array) $chief->ask('POST', "/api/v1/admin/customers/$number", json_encode(['why' => 'x', 'give' => $more + ['type' => 'game', 'resource' => 'cricket', 'kind' => 'promotional', 'endsAt' => Id::time(Db::now(86400))]]), $json9)->answer();
foreach (['customer' => 1, 'cohort' => 1, 'source' => 'purchase', 'note' => 'x'] as $k => $v) {
    same(['invalid', [$k => 'invalid']], [($x = $give9([$k => $v]))['error'] ?? null, $x['fields'] ?? null], "a present with a field that nobody may set is refused, not quietly cut: $k");
}
same(0, $rows('grants', 'customer_id = ? AND revoked_at IS NULL', [$id]), 'nothing was given');

part('Security: the activity log holds the reasons for what was done with customers');
$word = 'They told us of a private matter';
Customers::endSessions($id, ['id' => null, 'name' => 'x', 'email' => 'x'], $word);
ok(str_contains($chief->get('/admin/?p=audit')->body, $word), 'an owner after the second step reads it');
[$thief, $tid] = $staff('Tara', 'owner', true);
Db::run('UPDATE sessions SET step_at = NULL WHERE user_id = ?', [$tid]);
$thief->get('/admin/?p=audit');
same([303, '?p=step&to=audit', false], [$thief->status, $thief->head['location'] ?? '', str_contains($thief->body, $word)], 'somebody with no more than the password of such an owner does not');
same([403, 'second_step'], [$thief->get('/api/v1/admin/audit-logs')->status, $thief->answer()['error'] ?? null], 'nor by the API, as before');

part('Security: hostile words in every text that is kept');
$group9 = Cohorts::save(0, ['name' => 'Hostile', 'code' => 'hostile', 'badge' => 'x'], ['id' => null, 'name' => 'x', 'email' => 'x']);
Db::insert('cohort_members', ['cohort_id' => $group9, 'customer_id' => $id, 'source' => 'rule', 'created_at' => Db::now()]);
Db::insert('announcements', [
    'public_id' => Id::make(), 'kind' => 'game', 'title_en' => 'x', 'words_en' => 'x', 'audience' => '{}', 'starts_at' => Db::now(), 'created_at' => Db::now(), 'updated_at' => Db::now(),
]);
$byMail($player(), $mail);
$evil9 = '<script>alert(1)</script>"\'><img src=x onerror=alert(1)>';
$keep = [];
foreach ([
    'customers' => ['name', 'status_why'], 'customer_identities' => ['email'], 'customer_devices' => ['name', 'os'], 'customer_events' => ['words'], 'cohorts' => ['name', 'badge'], 'grants' => ['note'],
    'audit' => ['who', 'what', 'words'], 'mails' => ['recipient', 'subject', 'problem'], 'announcements' => ['title_en', 'title_ta', 'words_en', 'words_ta'],
    'games' => ['name', 'name_ta', 'about_en', 'about_ta'], 'plans' => ['name'], 'app_config' => ['note'],
] as $table => $columns) {
    $keep[$table] = in_array($table, ['games', 'plans'], true) ? Db::rows("SELECT id, " . implode(', ', $columns) . " FROM $table") : [];
    foreach ($columns as $column) {
        // As much of it as the column takes.
        $fits = (int) Db::value('SELECT character_maximum_length FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?', [$table, $column]);
        Db::run("UPDATE $table SET $column = ?", [substr($evil9, 0, $fits)]);
    }
}
$item9 = (int) Db::value('SELECT MAX(id) FROM announcements');
foreach (['customers', "customer&id=$id", 'cohorts', "cohort&id=$group9", 'mails', 'audit', 'news', "news-item&id=$item9", 'games', 'game&id=cricket', 'plans', 'app-settings'] as $page) {
    $chief->get("/admin/?p=$page");
    same([200, 0], [$chief->status, preg_match('/<script>alert|<img src=x/', $chief->body)], "are only words on the page $page");
    ok(str_contains($chief->body, '&lt;script&gt;alert(1)'), 'and they are there', $page);
}
foreach (['customers', "customers/$number", 'games', 'plans', 'settings', 'audit-logs'] as $path) {
    $chief->get("/api/v1/admin/$path");
    same([200, false, 'application/json; charset=utf-8', 'nosniff', 'no-store'], [$chief->status, str_contains($chief->body, '<script'), $chief->head['content-type'] ?? '', $chief->head['x-content-type-options'] ?? '', $chief->head['cache-control'] ?? ''], "and no markup in $path, which nobody keeps a copy of");
}
foreach ($keep as $table => $list) {
    foreach ($list as $r) {
        $set = implode(', ', array_map(static fn(string $c): string => "$c = ?", array_keys(array_diff_key($r, ['id' => 1]))));
        Db::run("UPDATE $table SET $set WHERE id = ?", [...array_values(array_diff_key($r, ['id' => 1])), $r['id']]);
    }
}
Games::forget();

part('Security: two of the team delete the same account');
Db::run('DELETE FROM mails');
Db::update('customers', $id, ['name' => 'Plain']);
Db::run('UPDATE customer_identities SET email = ? WHERE customer_id = ?', [$mail, $id]);
same([[303 => 1, 404 => 7], 1, 1, 1], [
    $eight($desk9, ['do' => 'customer-delete', 'email' => $mail] + $form9), $rows('customer_deletions', 'public_id = ?', [$number]), $rows('mails', "kind = 'goodbye' AND recipient = ?", [$mail]), $logged('deleted a customer\'s account'),
], 'eight times at once: gone once, one last mail, one line in the log');
foreach (['cohorts', 'announcements', 'grants'] as $table) {
    Db::run("DELETE FROM $table");
}
Db::run("DELETE FROM users WHERE email LIKE '%@staff.test'");
