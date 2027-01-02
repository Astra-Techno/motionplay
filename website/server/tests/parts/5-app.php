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

// The public folder as the build of the app leaves it: the app, and the text about it.
$there = "$folder/files";
mkdir($there);
$app = "$there/movenwow.apk";
$about = "$there/movenwow-version.txt";
$write(['app_folder' => $there] + $config);
$none = ['build' => null, 'size' => null, 'version' => null];
$ask = static fn(): array => $new()->get('/api/app')->answer();
same($none, $ask(), 'before the first app is there: no number');
file_put_contents($app, str_repeat('a', 47473));
same($none, $ask(), 'an app without its text: no number');
file_put_contents($about, $text(['size' => '47473']));
same(array_replace($full, ['size' => 47473]), $ask(), 'the newest app');
file_put_contents($app, str_repeat('b', 48001));
same($none, $ask(), 'a newer app whose text is still on its way: no wrong number');
file_put_contents($about, $text(['build' => '1798741907', 'size' => '48001', 'version' => '1.5']));
same(['build' => 1798741907, 'size' => 48001, 'version' => '1.5'], $ask(), 'the new build shows at once');
file_put_contents($about, str_repeat('x', 5000) . "\n" . $text(['size' => '48001']));
same($none, $ask(), 'a far too long text is not read');
same([405, 'GET'], [($x = $new()->ask('POST', '/api/app', ''))->status, $x->head['allow'] ?? ''], 'only to be read');
unlink($app);
unlink($about);
rmdir($there);
$write($config);
