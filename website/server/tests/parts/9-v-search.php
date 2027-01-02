<?php
use Site\{Db, Settings};
use Site\Seo\Store;

/*
 * The area "Search" of the dashboard with a small copy of the finished website. What may be typed and how files are
 * changed is tested without a database in tests/seo.php; here: who may, saved and published, and the way through.
 */
Db::run('DELETE FROM limits');
$site = "$folder/web";
mkdir($site);
shell_exec('cp -R ' . escapeshellarg(dirname(__DIR__) . '/seo-site') . '/. ' . escapeshellarg($site));
$write(['website' => ['folder' => $site, 'pages' => "$site/seo-pages.json"]] + $on);
usleep(100_000);
[$sara] = $staff('Sara', 'owner', true);
$sky = '/experiences/skybound/';
$page = '/admin/?p=search-page&at=' . rawurlencode($sky);
$title = 'Play motion games at home without a controller';
$about = 'Stand in front of the television, move, and the game does the same. What you need for it, and how long it takes until the first round.';
$titleTa = 'உடல் அசைவால் விளையாடும் விளையாட்டுகள், உங்கள் வீட்டிலேயே';
$file = static fn(string $f): string => (string) file_get_contents("$site/$f");
$built = $file('experiences/skybound/index.html');
/** The form of the page as it stands there, with what somebody changes in it. */
$save = static function (array $with, ?Person $who = null) use (&$sara, $page, $sky): Person {
    $who ??= $sara;
    $who->get($page);
    preg_match('/name="stamp" value="([^"]+)"/', $who->body, $m);
    return $who->send($page, $with + ['do' => 'search-page-save', 'at' => $sky, 'stamp' => $m[1] ?? '', 'en-found' => '1', 'ta-found' => '1']);
};

part('Search: who may');
[$max] = $staff('Max', 'manager', true);
[$ada] = $staff('Ada', 'agent', true);
$parts = ['search', 'search-pages', 'search-page', 'search-guides', 'search-redirects', 'search-engines', 'search-history'];
foreach ([[$max, 'a manager'], [$ada, 'a team member']] as [$p, $who]) {
    same(array_fill(0, count($parts), 403), array_map(static fn($x) => $p->get("/admin/?p=$x")->status, $parts), "$who opens none of it");
    $p->get('/admin/');
    ok(!str_contains($p->body, '?p=search"'), "and has no line in the menu: $who");
    same([403, 403, 403], array_map(static fn($do) => $p->send('/admin/', ['do' => $do, 'from' => '/x/', 'n' => 1])->status, ['search-publish', 'search-back', 'search-engines-save']), "and presses nothing: $who");
}
same(array_fill(0, count($parts), 200), array_map(static fn($x) => $sara->get("/admin/?p=$x")->status, $parts), 'an owner opens all of it');
$guest = $new();
ok(str_contains($guest->get('/admin/?p=search')->body, 'name="password"'), 'somebody who is not signed in sees the door');
same(403, $sara->ask('POST', $page, ['do' => 'search-page-save', 'at' => $sky, 'en-title' => $title])->status, 'without the form\'s token');
same(403, $sara->ask('POST', '/admin/?p=search', ['do' => 'search-publish', 't' => 'x'], ['Origin' => 'https://evil.test'])->status, 'nor from another website');
same(404, $sara->get('/admin/?p=search-page&at=/app/')->status, 'a page that the website keeps out of search');
same(null, Store::get(Store::DRAFT), 'nothing of that changed anything');

part('Search: saved, then published');
ok(str_contains($sara->get('/admin/?p=search')->body, 'MoveNWow – Motion games for the living room'), 'what stood in the old settings waits as a first change');
$sara->send('/admin/?p=search', ['do' => 'search-discard']);
same([303, []], [$sara->status, Store::published()['pages']], 'and can be thrown away');
same([303, $built], [$save(['en-title' => $title, 'en-about' => $about, 'ta-title' => $titleTa])->status, $file('experiences/skybound/index.html')], 'saving changes nothing on the website');
ok(str_contains($sara->get('/admin/?p=search')->body, 'Skybound, English: title now') && str_contains($sara->body, '3 changes are'), 'the first page says what waits', $sara->body);
ok(!isset($new()->get('/api/settings')->answer()['seo']['pages']), 'a visitor gets none of it');
$sara->send('/admin/?p=search', ['do' => 'search-publish']);
same(303, $sara->status, 'published');
ok(str_contains($file('experiences/skybound/index.html'), "<title>$title</title>") && str_contains($file('ta/experiences/skybound/index.html'), "<title>$titleTa</title>"), 'now it stands in the pages');
same(['title' => $title, 'about' => $about], $new()->get('/api/settings')->answer()['seo']['pages'][$sky] ?? null, 'and the browser gets it for the way from page to page');
ok(!str_contains($sara->get('/admin/?p=settings-file')->body, $title), 'the file for the next build does not hold it');
same([1, 1], [$rows('audit', "what = 'search: saved' AND about = ?", [$sky]), $rows('audit', "what = 'search: published'")], 'both are in the activity log');
ok(str_contains((string) Db::value("SELECT words FROM audit WHERE what = 'search: published'"), $title), 'with what it was');
same('', json_decode((string) Db::value("SELECT value FROM settings WHERE name = 'seo'"), true)['title']['en'], 'the old place is empty now');

part('Search: what is refused');
$evil = '"><script>alert(1)</script>';
$save(['en-title' => $evil, 'en-about' => 'short', 'ta-title' => $titleTa]);
ok($sara->status === 422 && !str_contains($sara->body, $evil) && str_contains($sara->body, '&lt;script&gt;') && str_contains($sara->body, 'aria-invalid="true"') && str_contains($sara->body, 'id="f-en-title-wrong"') && str_contains($sara->body, 'id="f-en-about-wrong"'), 'markup and a short text: said beside each field, and what was typed stands there harmless', $sara->body);
same(422, $save(['en-image' => '../../config.php'])->status, 'no picture from elsewhere');
same(422, $save(['stamp' => 'old', 'en-title' => $title])->status, 'somebody else was faster');
foreach ([['from' => $sky, 'to' => '/guides/'], ['from' => '/admin/x', 'to' => '/guides/'], ['from' => '/old/', 'to' => 'https://evil.test/'], ['from' => $evil, 'to' => '/guides/']] as $r) {
    same(422, $sara->send('/admin/?p=search-redirects', ['do' => 'search-redirect-add', 'kind' => '301'] + $r)->status, "no redirect from {$r['from']}");
}
ok(!str_contains($sara->body, $evil), 'and harmless there as well');
same(422, $sara->send('/admin/?p=search-engines', ['do' => 'search-engines-save', 'google' => $evil, 'training' => 'allow'])->status, 'a code is only a code');
$pages = Store::published()['pages'];
same($pages, Store::draft(null)['pages'], 'nothing of that was saved');

part('Search: redirects, robots and the key');
$sara->send('/admin/?p=search-redirects', ['do' => 'search-redirect-add', 'from' => '/old-page', 'to' => $sky, 'kind' => '301', 'note' => $evil]);
same(303, $sara->status, 'a redirect');
same([404, 422], [$new()->get('/old-page/')->status, $sara->send('/admin/?p=search-redirects', ['do' => 'search-redirect-add', 'from' => '/old-page/', 'to' => '/guides/', 'kind' => '301'])->status], 'not before it is published, and not twice');
$sara->send('/admin/?p=search-engines', ['do' => 'search-engines-save', 'google' => 'abcdefghijklmnopqrstuv', 'ga4' => 'G-AB12CD34EF', 'training' => 'block', 'indexNow' => '1']);
$sara->send('/admin/?p=search', ['do' => 'search-publish']);
$x = $new()->get('/old-page?utm_source=a');
same([301, "$sky?utm_source=a"], [$x->status, $x->head['location'] ?? ''], 'then it leads on');
same(404, $new()->get('/nothing-here/')->status, 'others are not here');
ok(str_contains($file('robots.txt'), 'User-agent: GPTBot') && str_contains($file('index.html'), 'content="abcdefghijklmnopqrstuv"'), 'robots.txt and the front page have it');
same('G-AB12CD34EF', $new()->get('/api/settings')->answer()['analytics']['ga4'] ?? null, 'the browser gets the ID for the figures');
$key = Store::published()['key'];
same([200, $key], [($x = $new()->get("/$key.txt"))->status, $x->body], 'the key lies where IndexNow looks for it');
$sara->send('/admin/?p=search-engines', ['do' => 'search-tell']);
ok($sara->status === 422 && str_contains($sara->body, 'developer') && Store::get(Store::TOLD) === null, 'from a developer\'s computer nothing is ever sent', $sara->body);

part('Search: going back');
$past = Store::past();
same([2, 1], array_column($past, 'n'), 'two versions');
$save(['en-title' => 'Another title that nobody has published']);
same(422, $sara->send('/admin/?p=search-history', ['do' => 'search-back', 'n' => 1])->status, 'something waits: it asks first');
same(303, $sara->send('/admin/?p=search-history', ['do' => 'search-back', 'n' => 1, 'sure' => '1'])->status, 'back to the first');
same([3, 404, $pages], [Store::past()[0]['n'], $new()->get('/old-page/')->status, Store::published()['pages']], 'as a new version');
ok(!str_contains($file('robots.txt'), 'GPTBot') && str_contains($file('experiences/skybound/index.html'), $title), 'the files as well');
same([404, 1], [$sara->send('/admin/?p=search-history', ['do' => 'search-back', 'n' => 99])->status, $rows('audit', "what = 'search: went back'")], 'no such version; and the log has the real one');

part('Search: after an upload');
file_put_contents("$site/experiences/skybound/index.html", $built);
ok(str_contains($sara->get('/admin/?p=search')->body, 'renewed by an upload'), 'the dashboard sees it');
$deploy = bin2hex(random_bytes(32));
file_put_contents("$folder/deploy-key", hash('sha256', $deploy));
$x = $new()->ask('POST', '/api/tables', '', ['X-Deploy-Key' => $deploy]);
same([200, 'published again, 1 files'], [$x->status, $x->answer()['search'] ?? null], 'the end of an upload publishes it again');
ok(str_contains($file('experiences/skybound/index.html'), "<title>$title</title>"), 'into the new page');
file_put_contents("$site/experiences/skybound/index.html", 'half an upload');
array_map('unlink', glob("$folder/seo/originals/*"));
file_put_contents("$folder/deploy-key", hash('sha256', $deploy));
$x = $new()->ask('POST', '/api/tables', '', ['X-Deploy-Key' => $deploy]);
ok($x->status === 200 && str_starts_with((string) ($x->answer()['search'] ?? ''), 'failed: '), 'pages that do not fit stop no upload, and it says so', $x->body);

shell_exec('rm -rf ' . escapeshellarg($site) . ' ' . escapeshellarg("$folder/seo"));
Db::run("DELETE FROM settings WHERE name LIKE 'search-%' OR name = 'analytics'");
Db::run("DELETE FROM users WHERE email LIKE '%@staff.test'");
Db::run('DELETE FROM limits');
Settings::forget();
$write($on);
usleep(100_000);
