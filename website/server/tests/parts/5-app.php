<?php
use Site\{AppVersion, Db, Settings};

part('The version of the app');
$text = static fn(array $with = []) => implode('', array_map(
    static fn($k, $v) => $v === null ? '' : "$k=$v\n",
    array_keys($is = $with + ['build' => '1798738307', 'size' => '47473705', 'sha256' => str_repeat('a5', 32), 'version' => '1.4']),
    $is,
));
$full = ['build' => 1798738307, 'size' => 47473705, 'version' => '1.4'];
same($full, AppVersion::parse($text()), 'the file that the build of the app writes');
same('1.10', AppVersion::parse($text(['version' => '1.10']))['version'], '1.10 comes after 1.9 and is not 1.1');
foreach (['a build from before the numbers' => null, 'a word' => 'test', 'a page' => '<b>1.4</b>', 'one number' => '1'] as $what => $is) {
    same(array_replace($full, ['version' => null]), AppVersion::parse($text(['version' => $is])), "no version, but the app is there: $what");
}
foreach ([
    'nothing' => '', 'a page' => '<html>Not Found</html>', 'no time' => $text(['build' => null]), 'a word for a time' => $text(['build' => 'soon']),
    'no size' => $text(['size' => '0']), 'no check sum' => $text(['sha256' => 'x']), 'the future' => $text(['build' => (string) (time() + 9 * 86400)]),
    'long ago' => $text(['build' => '1000000000']),
] as $what => $file) {
    same(null, AppVersion::parse($file), "not a version: $what");
}

$file = "$folder/files/about.txt";
mkdir(dirname($file));
file_put_contents($file, $text());
$port = $free();
$there = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", '-t', dirname($file)], [['file', '/dev/null', 'r'], ['file', '/dev/null', 'w'], ['file', '/dev/null', 'w']], $pipes);
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) {
    usleep(100_000);
}
$write(['app_about' => "http://127.0.0.1:$port/about.txt"] + $config);
$older = static function (array $by): void {
    Settings::forget();
    $kept = Settings::get('appVersion');
    foreach ($by as $name => $seconds) {
        $kept[$name] = time() - $seconds;
    }
    Settings::save('appVersion', $kept);
};
$ask = static fn(): array => $new()->get('/api/app')->answer();
same($full, $ask(), 'the first visitor gets it');
file_put_contents($file, $text(['build' => '1798741907', 'version' => '1.5']));
same('1.4', $ask()['version'], 'the same for ten minutes');
$older(['read' => 601, 'tried' => 601]);
same(array_replace($full, ['build' => 1798741907, 'version' => '1.5']), $ask(), 'then a new build shows by itself');
unlink($file);
$older(['read' => 601, 'tried' => 601]);
same(1798741907, $ask()['build'], 'not to be read for a moment: the last one stands');
$older(['read' => 3601]);
same(['build' => null, 'size' => null, 'version' => null], $ask(), 'not for an hour: no number at all');
file_put_contents($file, $text());
same(null, $ask()['build'], 'and no second try within a minute');
$older(['tried' => 61]);
same(1798738307, $ask()['build'], 'back again');
file_put_contents($file, str_repeat('x', 5000) . "\n" . $text());
$older(['read' => 3601, 'tried' => 601]);
same(null, $ask()['build'], 'a far too long file is not read');
same([405, 'GET'], [($x = $new()->ask('POST', '/api/app', ''))->status, $x->head['allow'] ?? ''], 'only to be read');
ok(!str_contains($new()->get('/api/settings')->body, 'appVersion'), 'not among the public settings');
proc_terminate($there);
unlink($file);
rmdir(dirname($file));
$write($config);
