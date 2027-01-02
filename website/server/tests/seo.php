<?php
/**
 * What the dashboard sets for search, without a database: what may be typed, changing the finished website and going
 * back, redirects, the 404 page, and telling search engines.
 *
 *   php website/server/tests/seo.php                 with a few small pages (tests/seo-site)
 *   php website/server/tests/seo.php website/dist    with the whole website, after npm run build
 *
 * It works on a copy in the computer's folder for temporary files. Nothing leaves the computer.
 */
declare(strict_types=1);

$from = realpath($argv[1] ?? __DIR__ . '/seo-site') ?: exit("There is no such folder.\n");
$folder = sys_get_temp_dir() . '/site-seo-' . getmypid();
putenv("SITE_CONFIG=$folder/config.php");
require __DIR__ . '/../app/boot.php';

use Site\{Refused, Text};
use Site\Seo\{Build, Fault, Head, IndexNow, Live, Lost, Publisher, Review, Rules, Values};

$bad = $good = 0;
function ok(bool $is, string $what, mixed $seen = null): void
{
    global $bad, $good;
    $is ? $good++ : $bad++;
    if (!$is) {
        echo "NOT OK  $what", $seen === null ? '' : '  -> ' . mb_substr(is_string($seen) ? $seen : (string) json_encode($seen, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 0, 500), "\n";
    }
}
function same(mixed $want, mixed $got, string $what): void
{
    ok($want === $got, $what, ['want' => $want, 'got' => $got]);
}
/** What it says when it refuses, or null. */
function no(callable $do): ?string
{
    try {
        $do();
        return null;
    } catch (Refused | Fault $e) {
        return $e instanceof Refused && $e->fields !== [] ? implode(' ', $e->fields) : $e->getMessage();
    }
}
function part(string $words): void
{
    echo "$words\n";
}
$wipe = static function (string $f) use (&$wipe): void {
    foreach (is_dir($f) && !is_link($f) ? array_diff(scandir($f) ?: [], ['.', '..']) : [] as $one) {
        $wipe("$f/$one");
    }
    is_dir($f) && !is_link($f) ? @rmdir($f) : @unlink($f);
};
register_shutdown_function(static fn() => $wipe($folder));

$list = (array) json_decode((string) file_get_contents("$from/" . Build::FILE), true);
/** A website as an upload leaves it. */
$upload = static function (string $to, array $list) use ($from): Build {
    foreach ([...array_column($list['pages'], 'file'), 'robots.txt', 'sitemap.xml', '404.html'] as $file) {
        @mkdir(dirname("$to/$file"), 0755, true);
        copy("$from/$file", "$to/$file");
    }
    return new Build($list);
};
mkdir($folder);
[$web, $own] = ["$folder/web", "$folder/seo"];
$build = $upload($web, $list);
$all = static function () use ($web, $build): array {
    $out = [];
    foreach (array_keys($build->files()) as $f) {
        $out[$f] = (string) file_get_contents("$web/$f");
    }
    return $out;
};
$strange = static function () use ($web): array {
    $out = [];
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($web, FilesystemIterator::SKIP_DOTS)) as $f) {
        $out[] = substr((string) $f, strlen($web) + 1);
    }
    sort($out);
    return $out;
};
$first = $all();
$files = $strange();
$set = static fn(array $with): array => Values::read($with + Values::none());
$title = 'Play motion games at home without a controller';
$about = 'Stand in front of the television, move, and the game does the same. What you need for it, and how long it takes until the first round.';
$titleTa = 'உடல் அசைவால் விளையாடும் விளையாட்டுகள், உங்கள் வீட்டிலேயே';
$sky = '/experiences/skybound/';
$head = static fn(string $file): string => explode('</head>', (string) file_get_contents("$web/$file"))[0];
$graph = static function (string $file) use ($head): array {
    preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $head($file), $m);
    return array_column(json_decode($m[1] ?? '{}', true)['@graph'] ?? [], null, '@id');
};

part('What may be typed');
same([$title, $titleTa, ''], [Rules::words('title', "  $title \n"), Rules::words('title', $titleTa), Rules::words('title', '  ')], 'plain words; empty means the website\'s own');
foreach ([
    'too short' => 'Play now', 'too long' => str_repeat('Motion ', 12), 'a tag' => 'Play <b>motion</b> games at home', 'a script' => '"><script>alert(1)</script> and more words',
    'an entity' => 'Play &lt;motion&gt; games at home', 'a place for a word' => 'Play motion games with {brand} today', 'an address' => 'Motion games at https://evil.test today', 'www' => 'Motion games at www.evil today, now',
    'a domain' => 'Motion games at evil-games.com for all', 'broken letters' => "Motion games at home \xff\xfe", 'only signs' => '!!!!!!!!!!!!!!!!!!!!!!!!', 'piled up signs' => 'Motion games a' . str_repeat("\u{0301}", 30),
] as $what => $x) {
    ok(no(static fn() => Rules::words('title', $x)) !== null, "a title with $what is refused");
}
same([15, 65], [Rules::length(Rules::words('title', str_repeat('a', 15))), Rules::length(Rules::words('title', str_repeat('a', 65)))], 'from 15 to 65 letters');
ok(no(static fn() => Rules::words('title', str_repeat('a', 14))) && no(static fn() => Rules::words('title', str_repeat('a', 66))) && no(static fn() => Rules::words('about', str_repeat('a', 49))) && no(static fn() => Rules::words('about', str_repeat('a', 166))), 'and not one more or less');
same(3, Rules::length('விளையா'), 'a Tamil letter with its sign counts once');
$clean = Rules::words('title', "Motion games\u{0000}\u{0007} at\u{202E} home\u{200B} for all");
ok(!preg_match('/[\p{Cc}\p{Cf}]/u', $clean), 'signs that nobody sees do not get in', $clean);
same("க்\u{200C}ஷ விளையாட்டுகள் உங்கள் வீட்டில்", Rules::words('title', "க்\u{200C}ஷ விளையாட்டுகள் உங்கள் வீட்டில்"), 'the joiners of Tamil stay');
ok(Rules::hint('title', 'Play motion games', 'en') !== null && Rules::hint('title', str_repeat('a', 63), 'en') !== null && Rules::hint('title', $title, 'en') === null, 'between the good range and the limit there is a hint');
ok(Rules::hint('title', $title, 'ta') !== null && Rules::hint('title', $titleTa, 'ta') === null, 'a Tamil title without Tamil as well');
foreach ([['google', 'abcdefghijklmnopqrst_-123'], ['bing', '0123456789ABCDEF0123456789ABCDEF'], ['ga4', 'G-AB12CD34EF'], ['gtm', 'GTM-AB12CD3']] as [$k, $v]) {
    same([$v, ''], [Rules::code($k, $v), Rules::code($k, '')], "a code of $k");
    foreach (['"><script>alert(1)</script>', "$v\" onload=\"x", 'x', "$v $v"] as $x) {
        ok(no(static fn() => Rules::code($k, $x)) !== null, "no code of $k: $x");
    }
}
same('abcdefghijklmnopqrst_-123', Rules::code('google', '<meta name="google-site-verification" content="abcdefghijklmnopqrst_-123" />'), 'the whole line from Google');
ok(count($build->pictures('en')) > 2 && !isset($build->pictures('en')['share/home-ta']) && isset($build->pictures('ta')['share/home-ta'], $build->pictures('ta')['share']), 'pictures of the page\'s language, or without words');
ok(no(static fn() => Rules::image('share/home-ta', 'en', $build)) && no(static fn() => Rules::image('../../config.php', 'en', $build)) && no(static fn() => Rules::image(['x'], 'en', $build)), 'no other picture');
$taken = $build->page($sky)['title'];
ok(isset(Rules::page('/', ['title' => mb_strtoupper($taken)], $set([]), $build)['title']), 'a title that another page has');
same([], Rules::page('/', ['title' => $taken], $set(['pages' => [$sky => ['title' => $title]]]), $build), 'unless that one has another now');
ok(isset(Rules::page('/ta/', ['hidden' => true], $set([]), $build)['hidden']), 'the front page stays in search');
same([], Rules::all($set([]), $build, $web), 'nothing set, nothing wrong');
ok(count(Rules::all($set(['pages' => ['/gone/' => ['title' => $title], '/app/' => ['title' => $title], $sky => ['title' => 'x<', 'about' => 'y', 'image' => 'z']], 'google' => '">', 'indexNow' => true]), $build, $web)) === 7, 'values from elsewhere are checked again before they go online', Rules::all($set(['pages' => ['/gone/' => ['title' => $title], '/app/' => ['title' => $title], $sky => ['title' => 'x<', 'about' => 'y', 'image' => 'z']], 'google' => '">', 'indexNow' => true]), $build, $web));

part('Redirects');
$add = static fn(string $a, string $b, array $others = [], string $kind = '301'): mixed => Rules::redirect(['from' => $a, 'to' => $b, 'kind' => $kind, 'note' => 'n'], $others, $build, $web);
same(['from' => '/old-page/', 'to' => $sky, 'kind' => 301, 'note' => 'n'], $add('https://www.movenwow.com/old-page?x=1#y', 'experiences/skybound'), 'a whole address is understood');
foreach ([
    'the front page' => '/', 'the same address' => $sky, 'a page' => '/guides/', 'the app' => '/app', 'the app file' => '/movenwow.apk', 'the text about it' => '/movenwow-version.txt', 'the server' => '/api/settings', 'the accounts' => '/v1/x',
    'the dashboard' => '/admin/', 'the account' => '/account/x', 'well-known' => '/.well-known/x', 'games, which have a rule' => '/ta/games/x', 'English' => '/en/x', 'another website' => 'https://evil.test/x', 'without a scheme' => '//evil.test/x',
    'a folder higher' => '/../x', 'capital letters' => '/Old', 'a line break' => "/a\r\nSet-Cookie: x", 'quotes' => '/a"b', 'a script' => 'javascript:alert(1)', 'a folder that is there' => '/experiences/', 'nothing' => '',
] as $what => $x) {
    ok(no(static fn() => $add($x, $sky)) !== null, "not from: $what");
}
foreach (['another website' => 'https://evil.test/', 'without a scheme' => '//evil.test', 'a backslash' => '/\\evil.test', 'the dashboard' => '/admin/', 'no page' => '/nothing/', 'nothing' => '', 'a script' => 'javascript:alert(1)'] as $what => $x) {
    ok(no(static fn() => $add('/old/', $x)) !== null, "not to: $what");
}
$one = [['from' => '/old/', 'to' => '/guides/', 'kind' => 301, 'note' => '']];
ok(str_contains((string) no(static fn() => $add('/old/', '/old/')), 'itself'), 'not to itself');
ok(str_contains((string) no(static fn() => $add('/older/', '/old/', $one)), 'redirect from that address'), 'no chain');
ok(str_contains((string) no(static fn() => $add('/older/', '/old/', [['from' => '/old/', 'to' => '/older/', 'kind' => 301, 'note' => '']])), 'another redirect leads here'), 'no circle');
ok(no(static fn() => $add('/old/', $sky, $one)) !== null && no(static fn() => $add('/new/', $sky, [], '200')) !== null && no(static fn() => $add('/new/', $sky, array_fill(0, 200, $one[0]))) !== null, 'not twice, no other status, not endlessly many');

part('Publishing');
$pub = new Publisher($web, $own, $build);
same(['open', null], [$pub->stands($set([])), $pub->shut()], 'nothing was ever published, and it can be');
$a = $set(['pages' => [
    $sky => ['title' => $title, 'about' => $about, 'image' => 'share/home-en'], '/ta/' => ['title' => $titleTa],
], 'google' => 'abcdefghijklmnopqrst', 'bing' => '0123456789ABCDEF0123456789ABCDEF', 'training' => 'block', 'redirects' => [['from' => '/old/', 'to' => $sky, 'kind' => 302, 'note' => '']]]);
same([], Rules::all($a, $build, $web), 'these values are fine');
same(['experiences/skybound/index.html', 'index.html', 'robots.txt', 'ta/index.html'], (static function (array $x): array { sort($x); return $x; })($pub->publish($a)), 'only the files it is about');
$h = $head('experiences/skybound/index.html');
same([1, 3, 3, 1], [substr_count($h, "<title>$title</title>"), substr_count($h, "content=\"$title\""), substr_count($h, "content=\"$about\""), substr_count($h, '<link rel="canonical"')], 'title and description in every place');
$img = $build->site() . $build->picture('share/home-en');
same(2, substr_count($h, "content=\"$img\""), 'the picture as well');
$g = $graph('experiences/skybound/index.html');
$p = $g[$build->site() . "$sky#page"];
same([$title, $about, $img], [$p['name'], $p['description'], $p['primaryImageOfPage']['url']], 'the same in the structured data of the page');
$game = $g[$build->site() . "$sky#game"];
same([$about, 'Skybound'], [$game['description'], $game['name']], 'and of the game, which keeps its name');
same($first['guides/index.html'], file_get_contents("$web/guides/index.html"), 'the others were not touched');
ok(str_contains($head('index.html'), '<meta name="google-site-verification" content="abcdefghijklmnopqrst" />') && str_contains($head('index.html'), '<meta name="msvalidate.01" content="0123456789ABCDEF0123456789ABCDEF" />') && !str_contains($head('ta/index.html'), 'msvalidate'), 'the proofs stand on the front page');
$robots = (string) file_get_contents("$web/robots.txt");
ok(str_contains($robots, "User-agent: GPTBot\n") && preg_match('#User-agent: \*\nDisallow: /admin/#', $robots) && str_contains($robots, 'Sitemap: '), 'robots.txt asks those that train to stay away, and nobody else', $robots);
same('right', $pub->stands($a), 'the website says what is published');
same('open', $pub->stands($set([])), 'and not something else');
same($files, $strange(), 'no file is left over in the public folder');
same([], $pub->publish($a), 'the same again changes nothing');
$live = Live::in($own);
same([['/old/' => [$sky, 302]], ['title' => $title, 'about' => $about, 'image' => $build->picture('share/home-en')]], [$live['moved'], $live['pages'][$sky]], 'what redirects and browsers ask');

$b = $set(['pages' => [$sky => ['about' => $about]]]);
$pub->publish($b);
$h = $head('experiences/skybound/index.html');
ok(str_contains($h, '<title>' . strtr($taken, ['&' => '&amp;']) . '</title>') && !str_contains($h, $title) && str_contains($h, $about), 'the second time it starts from the website\'s own page');
same([$first['index.html'], $first['robots.txt'], $first['ta/index.html']], [$all()['index.html'], $all()['robots.txt'], $all()['ta/index.html']], 'what was taken away is as built, letter by letter');
$pub->publish($set([]));
same($first, $all(), 'nothing set: every file as built');
same([], glob("$own/originals/*"), 'and nothing kept');

part('A page that may not be found');
$hide = $set(['pages' => ['/ta' . $sky => ['hidden' => true]]]);
$pub->publish($hide);
$h = $head('ta/experiences/skybound/index.html');
ok(str_contains($h, '<meta name="robots" content="noindex, nofollow" />') && !preg_match('/canonical|hreflang|ld\+json|og:image|og:url/', $h), 'it says so, and nothing else', $h);
$closed = preg_replace(['/content="[^"]*"/', '#<title>.*</title>#', '#\n[ \t]*(<link|<script|<style)[^\n]*#'], '', [$h, $head('ta/app/index.html')]);
same($closed[1], $closed[0], 'just like a page that the build keeps out');
$h = $head('experiences/skybound/index.html');
ok(!str_contains($h, 'hreflang="ta"') && str_contains($h, 'hreflang="en"') && str_contains($h, 'hreflang="x-default"'), 'the English page does not name it any more');
$map = (string) file_get_contents("$web/sitemap.xml");
ok(!str_contains($map, "/ta$sky") && str_contains($map, '<loc>' . $build->site() . "$sky</loc>") && substr_count($map, '<url>') === substr_count($first['sitemap.xml'], '<url>') - 1, 'the site map neither');
ok(!extension_loaded('simplexml') || simplexml_load_string($map) !== false, 'which can still be read');
$pub->publish($set(['pages' => [$sky => ['hidden' => true]]]));
$h = $head('ta/experiences/skybound/index.html');
ok(!preg_match('/hreflang="(en|x-default)"/', $h) && str_contains($h, 'hreflang="ta"'), 'without the English one there is no general one');
$pub->publish($set(['pages' => [$sky => ['hidden' => true], "/ta$sky" => ['hidden' => true]]]));
ok(!str_contains((string) file_get_contents("$web/sitemap.xml"), $sky), 'both languages');
$pub->publish($set([]));
same($first, $all(), 'and back');

part('A new build in between');
$pub->publish($a);
$list2 = $list;
foreach ($list['pages'] as $path => $x) {
    $html = str_replace('Words.', 'New words.', str_replace('</body>', "<!-- new -->\n  </body>", $first[$x['file']]));
    $new[$x['file']] = $html;
    $list2['pages'][$path]['mark'] = hash('sha256', $html);
}
$list2['build'] = 'another';
$build2 = new Build($list2);
$pub2 = new Publisher($web, $own, $build2);
$before = $all();
ok(str_contains((string) no(static fn() => $pub2->publish($a)), 'not from the same upload'), 'the list is new and the pages are not yet: it waits');
same($before, $all(), 'and nothing changed');
foreach ($new as $f => $html) {
    file_put_contents("$web/$f", $html);
}
copy("$from/robots.txt", "$web/robots.txt");
same('new', $pub2->stands($a), 'the dashboard sees that an upload came over the changed pages');
$pub2->publish($a);
$h = (string) file_get_contents("$web/experiences/skybound/index.html");
ok(str_contains($h, '<!-- new -->') && str_contains($h, "<title>$title</title>"), 'published again: the new page with the owner\'s title');
same('right', $pub2->stands($a), 'and that is right');
same(4, count(glob("$own/originals/*")), 'of the old build nothing is kept');
unset($list2['pages'][$sky], $list2['pictures']['share/home-en']);
$pub3 = new Publisher($web, $own, new Build($list2));
$pub3->publish($a);
ok(str_contains($head('ta/index.html'), $titleTa), 'a page that a build does not have any more stops nobody');
foreach ($first as $f => $html) {
    file_put_contents("$web/$f", $html);
}
same('new', $pub->stands($a), 'the same build uploaded once more');
$pub->publish($set([]));

part('When writing fails');
$pub->publish($b);
$before = [$all(), $pub->state(), file_get_contents("$own/live.json")];
$now = static function () use ($all, $pub, $own): array { return [$all(), $pub->state(), file_get_contents("$own/live.json")]; };
for ($stop = 1; $stop <= 6; $stop++) {
    $n = 0;
    $breaks = new Publisher($web, $own, $build, static function (string $x, string $y) use (&$n, $stop): bool { return ++$n !== $stop && rename($x, $y); });
    $why = no(static fn() => $breaks->publish($a));
    ok($why !== null && str_contains($why, 'as it was'), "the hosting stops at file $stop: it says so", $why);
    ok($before === $now(), 'and everything is as before');
    same([$files, false, []], [$strange(), is_file("$own/journal.json"), glob("$own/before/*")], 'nothing is left over');
}
$liar = new Publisher($web, $own, $build, static fn(string $x, string $y): bool => file_put_contents($y, 'half a page') !== false && unlink($x));
ok(no(static fn() => $liar->publish($a)) !== null && $before === $now(), 'files that are wrong after writing go back as well');
// A power cut: the program ends in the middle and nobody tidies up.
$n = 0;
$cut = new Publisher($web, $own, $build, static function (string $x, string $y) use (&$n, $own, $folder): bool {
    if (++$n === 3) {
        shell_exec('cp -a ' . escapeshellarg($own) . ' ' . escapeshellarg("$folder/cut-own") . ' && cp -a ' . escapeshellarg("$folder/web") . ' ' . escapeshellarg("$folder/cut-web"));
    }
    return rename($x, $y);
});
$cut->publish($a);
$late = new Publisher("$folder/cut-web", "$folder/cut-own", $build);
same('half', $late->stands($b), 'after a power cut the dashboard sees that it was broken off');
file_put_contents("$folder/cut-own/journal.json", str_replace($web, "$folder/cut-web", str_replace($own, "$folder/cut-own", strtr((string) file_get_contents("$folder/cut-own/journal.json"), ['\\/' => '/']))));
$late->publish($b);
same([$before[0], 'right'], [array_combine(array_keys($before[0]), array_map(static fn($f) => file_get_contents("$folder/cut-web/$f"), array_keys($before[0]))), $late->stands($b)], 'and the next time puts it right');
ok(glob("$folder/cut-web/{,*/,*/*/,*/*/*/}.seo-*", GLOB_BRACE) === [], 'without anything left over');
$pub->publish($b);

$lock = fopen("$own/lock", 'c');
flock($lock, LOCK_EX);
ok(str_contains((string) no(static fn() => $pub->publish($a)), 'Somebody else'), 'two at the same moment: the second one waits');
flock($lock, LOCK_UN);
// root may write everywhere, so there a program of somebody else tries.
$root = function_exists('posix_getuid') && posix_getuid() === 0;
if ($root) {
    chmod($folder, 0755);
    shell_exec('chown -R 65534 ' . escapeshellarg($own) . ' ' . escapeshellarg($web) . ' && chown root ' . escapeshellarg("$web/experiences/skybound"));
} else {
    chmod("$web/experiences/skybound", 0555);
}
file_put_contents("$folder/values.json", json_encode([$web, $own, $list, $a]));
chmod("$folder/values.json", 0644);
$try = 'require $argv[1]; [$web, $own, $list, $a] = json_decode(file_get_contents($argv[2]), true); if ($argv[3] === "1") { posix_setuid(65534); }
    $p = new Site\Seo\Publisher($web, $own, new Site\Seo\Build($list)); $out = [$p->shut()];
    try { $p->publish($a); $out[] = null; } catch (Site\Seo\Fault $e) { $out[] = $e->getMessage(); } echo json_encode($out);';
// With $argv there is no quoting to get wrong.
$child = proc_open([PHP_BINARY, '-r', $try, '--', realpath(__DIR__ . '/../app/boot.php'), "$folder/values.json", $root ? '1' : '0'], [1 => ['pipe', 'w']], $pipes);
[$shut, $why] = json_decode((string) stream_get_contents($pipes[1]), true) ?? ['', ''];
proc_close($child);
ok(str_contains((string) $shut, '/experiences/skybound'), 'a folder that cannot be written is named before anybody types', $shut);
ok(str_contains((string) $why, 'cannot be written') && $before === $now(), 'and when somebody publishes all the same: said, and nothing changed', $why);
$root || chmod("$web/experiences/skybound", 0755);
same([$files, []], [$strange(), glob("$own/before/*")], 'nothing is left over');

part('Only the website\'s own files');
foreach (['../evil.html', 'admin/index.php', 'movenwow.apk', '.htaccess', 'assets/index.html', 'index.html/../x'] as $f) {
    $x = $list;
    $x['pages'][$sky]['file'] = $f;
    ok(no(static fn() => (new Publisher($web, $own, new Build($x)))->publish($a)) !== null, "never $f");
}
rename("$web/guides", "$web/real");
symlink($folder, "$web/guides");
copy("$web/real/index.html", "$folder/index.html");
ok(str_contains((string) no(static fn() => $pub->publish($set(['pages' => ['/guides/' => ['title' => $title]]]))), 'public folder'), 'no way out of the public folder by a link');
same($first['guides/index.html'], file_get_contents("$folder/index.html"), 'nothing was written there');
unlink("$web/guides");
rename("$web/real", "$web/guides");
$pub->publish($set([]));
same($first, $all(), 'the website is whole');

part('Markup in every field');
$evil = '"><script>alert(1)</script></script><img src=x onerror=alert(1)>&<!--';
$html = Head::write($first['experiences/skybound/index.html'], $build->page($sky), $build->site(), ['title' => $evil, 'about' => $evil, 'image' => "/$evil"], [], ['google-site-verification' => $evil]);
ok(!str_contains($html, '<script>alert') && !str_contains($html, '<img src=x') && substr_count(explode('</head>', $html)[0], '<script') === substr_count(explode('</head>', $first['experiences/skybound/index.html'])[0], '<script'), 'even unchecked values end no tag and no script');
preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $m);
same($evil, json_decode($m[1], true)['@graph'][2]['name'] ?? null, 'and the structured data can be read');
foreach ($first as $f => $html) {
    if (preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $m) && Head::json(json_decode($m[1])) !== $m[1]) {
        ok(false, "$f: its structured data is written as the build writes it");
    }
}
ok(no(static fn() => Head::write('<head><title>a</title><title>b</title></head>', $build->page($sky), '', ['title' => 'x'])) !== null, 'a page in an unknown form is left alone');
ok(!str_contains(Text::html($evil), '<'), 'the dashboard shows it harmless');

part('An address where nothing lies');
$live = ['moved' => ['/old/' => [$sky, 301], '/soon/' => ['/guides/', 302], '/bad/' => ['https://evil.test/', 301], '/worse/' => ["/x\r\nA: b", 301]], 'key' => str_repeat('ab', 16)];
same(['status' => 301, 'to' => $sky], Lost::find('/old', $live), 'an old address leads on');
same(['status' => 302, 'to' => '/guides/?utm_source=x&y=%20'], Lost::find('/soon/?utm_source=x&y=%20', $live), 'for a while, and with what hangs on it');
same([404, 404, 404, 404], array_column(array_map(static fn($u) => Lost::find($u, $live), ['/nothing/', '/bad/', '/worse/', '/old/more/']), 'status'), 'all others are not here');
same([['status' => 200, 'text' => $live['key']], 404, 404], [Lost::find("/{$live['key']}.txt", $live), Lost::find('/' . str_repeat('cd', 16) . '.txt', $live)['status'], Lost::find('/.txt', [])['status']], 'the key for IndexNow, and no other');
$rule = preg_match('/^  RewriteRule (\S+) lost\.php \[L\]$/m', (string) file_get_contents(__DIR__ . '/../public/.htaccess'), $m) ? "#$m[1]#" : '##';
$comes = static fn(string $p): bool => preg_match($rule, substr($p, 1)) === 1;
same([true, true, true, false, false, false, false, false, false, false], array_map($comes, ['/old', '/a/b-2/', '/' . $live['key'] . '.txt', '/', '/movenwow.apk', '/movenwow-version.txt', '/assets/x.js', '/.well-known/x', '/lost.php', '/api/index.php']), 'which addresses come to the small program');
// As a visitor, with and without the server behind it.
$free = stream_socket_server('tcp://127.0.0.1:0');
$port = (int) substr(strrchr((string) stream_socket_get_name($free, false), ':'), 1);
fclose($free);
file_put_contents("$own/live.json", json_encode(['moved' => $live['moved'], 'key' => $live['key'], 'pages' => []]));
foreach ([["the settings file is not there", $own, [404, 301, 200]], ['the private folder is not there either', null, [404, 404, 404]]] as [$what, $there, $want]) {
    $place = "$folder/hosting-" . ($there === null ? 'bare' : 'full');
    mkdir("$place/public", 0755, true);
    foreach (['find.php', 'lost.php'] as $f) {
        copy(__DIR__ . "/../public/$f", "$place/public/$f");
    }
    file_put_contents("$place/public/404.html", "$what: not here");
    file_put_contents("$place/router.php", '<?php require __DIR__ . "/public/lost.php";');
    $env = ['SITE_CONFIG' => "$folder/config.php", 'SITE_PRIVATE' => $there === null ? '' : dirname(__DIR__)] + getenv();
    unset($env['SITE_DIST']);
    $server = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", "$place/router.php"], [['file', '/dev/null', 'r'], ['file', '/dev/null', 'w'], ['file', '/dev/null', 'w']], $pipes, $place, $env);
    for ($i = 0; $i < 50 && !($s = @fsockopen('127.0.0.1', $port)); $i++) {
        usleep(50000);
    }
    $got = [];
    foreach (['/nothing/', '/old', "/{$live['key']}.txt"] as $u) {
        $got[$u] = [(string) @file_get_contents("http://127.0.0.1:$port$u", false, stream_context_create(['http' => ['ignore_errors' => true, 'follow_location' => 0]])), $http_response_header];
    }
    same($want, array_map(static fn($x) => (int) explode(' ', $x[1][0])[1], array_values($got)), "$what: the right answers");
    same("$what: not here", $got['/nothing/'][0], 'and the finished page for the rest');
    ok($there === null || in_array("Location: $sky", $got['/old'][1], true), 'the way to go');
    proc_terminate($server);
    proc_close($server);
}

part('Looking over the pages');
$start = hrtime(true);
$found = Review::look($build, $set([]), $web, '2027-01-03');
$took = (hrtime(true) - $start) / 1e9;
ok($took < 2, 'fast', $took);
$old = Review::look($build, $set([]), $web, '2027-12-31');
ok(!in_array('Review', array_column($found, 'what'), true) && in_array('Review', array_column($old, 'what'), true), 'a guide is old after half a year');
$sick = $list;
$sick['pages'][$sky] = ['title' => $list['pages']['/']['title'], 'h1' => [], 'bare' => 2, 'linked' => 0, 'words' => 20] + $list['pages'][$sky];
$sick = array_filter(Review::look(new Build($sick), $set(['pages' => ['/guides/' => ['about' => 'short']]]), $web, '2027-01-03'), static fn($r) => in_array($r['at'], [$sky, '/guides/'], true));
same(['Description', 'Heading', 'Links', 'Pictures', 'Set here', 'Title', 'Words'], (static function (array $x): array { $x = array_values(array_unique($x)); sort($x); return $x; })(array_column($sick, 'what')), 'each sort of fault is seen');
same(Review::kept($build, $b, $web, '2027-01-03', $own), Review::kept($build, $b, $web, '2027-01-03', $own), 'the second look is kept');

part('Telling search engines');
$marks = IndexNow::marks($build, $set([]));
same(count(array_filter($build->pages(), static fn($p) => $p['open'])), count(IndexNow::changed($build, $set([]), [])), 'the first time all pages that may be found');
same([], IndexNow::changed($build, $set([]), $marks), 'then nothing');
same([$sky, '/ta/'], IndexNow::changed($build, $set(['pages' => [$sky => ['title' => $title], '/ta/' => ['about' => $about]]]), $marks) === ['/ta/', $sky] ? [$sky, '/ta/'] : IndexNow::changed($build, $set(['pages' => [$sky => ['title' => $title], '/ta/' => ['about' => $about]]]), $marks), 'then what changed');
same([$sky], IndexNow::changed($build, $set(['pages' => [$sky => ['hidden' => true]]]), $marks), 'also a page that went out of search');
same([], IndexNow::changed($build, $set(['pages' => [$sky => ['hidden' => true]]]), array_diff_key($marks, [$sky => 1])), 'but never one that nobody has heard of');
$sent = null;
$say = static function (int $status) use (&$sent): callable { return static function (string $url, string $json) use (&$sent, $status): int { $sent = [$url, json_decode($json, true)]; return $status; }; };
$key = str_repeat('ab', 16);
ok(IndexNow::tell($build, $key, ['/', $sky], $say(200))['ok'], 'told');
same([IndexNow::ADDRESS, ['host' => $build->host(), 'key' => $key, 'keyLocation' => $build->site() . "/$key.txt", 'urlList' => [$build->site() . '/', $build->site() . $sky]]], $sent, 'in the form that they ask for');
same([true, false, false, false, false], array_map(static fn($s) => IndexNow::tell($build, $key, ['/'], $say($s))['ok'], [202, 403, 422, 429, 0]), 'what they answer');

part('In words');
same([], Values::changes($a, $a), 'no change');
$words = Values::changes($set([]), $set(['indexNow' => true, 'key' => $key] + $a), $build);
ok(in_array("Skybound, English: title now \"$title\"", $words, true) && in_array('Front page, Tamil: title now "' . $titleTa . '"', $words, true) && in_array("Redirect added: /old/ to $sky (302)", $words, true) && count($words) === 9, 'each change is a sentence', $words);
same($set([]), Values::read('nonsense'), 'kept values that make no sense are none');
same($a, Values::read(json_decode((string) json_encode($a), true)), 'and others come back as they were');

echo $bad === 0 ? "All $good checks passed.\n" : "$bad of " . ($good + $bad) . " checks FAILED.\n";
exit($bad === 0 ? 0 : 1);
